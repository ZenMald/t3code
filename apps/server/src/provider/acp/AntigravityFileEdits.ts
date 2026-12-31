// oxlint-disable effecttsgo/node-builtin-import -- synchronous pre/post command snapshots read local files directly.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

import type { OrchestrationV2FileChangeDetail } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import { isBinaryFilePath } from "../../orchestration-v2/fileChangeCounts.ts";
import { antigravityManagedPath, antigravityProfileRoot } from "./AntigravityProfilePaths.ts";

const NATIVE_SESSION_ID = /^[\w-]+$/;
const TOOL_STEP_TYPE = 132;
const MAX_STEP_SCAN_ROWS = 1_000;
const MAX_STEP_PAYLOAD_BYTES = 8 * 1024 * 1024;
const MAX_DIFF_BYTES = 200 * 1024;
const MAX_CACHED_FILE_BYTES = 256 * 1024;
const MAX_CACHED_SESSIONS = 32;
const MAX_CACHED_FILES_PER_SESSION = 128;
const MAX_SHARED_READ_FILES = 256;
const MAX_PENDING_COMMAND_SNAPSHOTS = 64;
const DIFF_CONTEXT_LINES = 3;
const TRANSPORT_TRUNCATION_SUFFIX = "\n… output truncated for transport";

const FILE_EDIT_TYPE_SUFFIX = "exa.cortex.core.tools.FileEdit";
const ACTION_CREATE = 1;
const LINE_ADDED = 1;
const LINE_REMOVED = 2;
const LINE_UNCHANGED = 3;

const utf8Decoder = new TextDecoder("utf-8", { fatal: false });

type ProtoEntry =
  | { readonly field: number; readonly wire: 0; readonly value: number }
  | { readonly field: number; readonly wire: 2; readonly bytes: Uint8Array };

function readProtoEntries(bytes: Uint8Array): ReadonlyArray<ProtoEntry> {
  const entries: ProtoEntry[] = [];
  let offset = 0;
  const readVarint = (): number => {
    let value = 0;
    for (let shift = 0; shift < 64; shift += 7) {
      const byte = bytes[offset++];
      if (byte === undefined) throw new Error("Truncated varint");
      value += (byte & 0x7f) * 2 ** shift;
      if (byte < 0x80) return value;
    }
    throw new Error("Overlong varint");
  };
  while (offset < bytes.length) {
    const key = readVarint();
    const wire = key % 8;
    const field = Math.floor(key / 8);
    if (wire === 0) {
      entries.push({ field, wire: 0, value: readVarint() });
    } else if (wire === 1) {
      offset += 8;
    } else if (wire === 5) {
      offset += 4;
    } else if (wire === 2) {
      const length = readVarint();
      if (offset + length > bytes.length) throw new Error("Truncated field");
      entries.push({ field, wire: 2, bytes: bytes.subarray(offset, offset + length) });
      offset += length;
    } else {
      throw new Error("Unsupported wire type");
    }
  }
  return entries;
}

function firstBytes(entries: ReadonlyArray<ProtoEntry>, field: number): Uint8Array | undefined {
  for (const entry of entries) {
    if (entry.field === field && entry.wire === 2) return entry.bytes;
  }
  return undefined;
}

function firstVarint(entries: ReadonlyArray<ProtoEntry>, field: number): number | undefined {
  for (const entry of entries) {
    if (entry.field === field && entry.wire === 0) return entry.value;
  }
  return undefined;
}

function decodeString(bytes: Uint8Array | undefined): string | undefined {
  return bytes === undefined ? undefined : utf8Decoder.decode(bytes);
}

function extractToolCallId(metadata: Uint8Array): string | undefined {
  const f4 = firstBytes(readProtoEntries(metadata), 4);
  if (f4 === undefined) return undefined;
  return decodeString(firstBytes(readProtoEntries(f4), 1));
}

function normalizePathSlashes(filePath: string): string {
  const trimmed = filePath.trim().replaceAll("\\", "/");
  return /^\/[a-zA-Z]:\//.test(trimmed) ? trimmed.slice(1) : trimmed;
}

function pathCacheKey(filePath: string): string {
  const normalized = normalizePathSlashes(filePath);
  return /^[a-zA-Z]:\//.test(normalized) ? normalized.toLowerCase() : normalized;
}

interface DiffLine {
  readonly kind: typeof LINE_ADDED | typeof LINE_REMOVED | typeof LINE_UNCHANGED;
  readonly text: string;
}

export interface AntigravityFileEditRecord {
  readonly fileName: string;
  readonly operation: "add" | "modify" | "delete";
  readonly additions?: number | undefined;
  readonly deletions?: number | undefined;
  readonly diffStr: string | undefined;
  readonly changes: ReadonlyArray<OrchestrationV2FileChangeDetail>;
  readonly postContent?: string | undefined;
}

function formatUnifiedDiff(
  filePath: string,
  operation: "add" | "modify",
  lines: ReadonlyArray<DiffLine>,
): string | undefined {
  if (lines.length === 0) return undefined;
  const changedIndices: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i]!.kind !== LINE_UNCHANGED) changedIndices.push(i);
  }
  if (changedIndices.length === 0) return undefined;

  const hunks: Array<{ readonly start: number; readonly end: number }> = [];
  for (const idx of changedIndices) {
    const start = Math.max(0, idx - DIFF_CONTEXT_LINES);
    const end = Math.min(lines.length, idx + DIFF_CONTEXT_LINES + 1);
    const previous = hunks.at(-1);
    if (previous !== undefined && start <= previous.end) {
      hunks[hunks.length - 1] = { start: previous.start, end: Math.max(previous.end, end) };
    } else {
      hunks.push({ start, end });
    }
  }

  const normalized = normalizePathSlashes(filePath);
  const oldLinesBefore: number[] = new Array(lines.length + 1).fill(0);
  const newLinesBefore: number[] = new Array(lines.length + 1).fill(0);
  for (let i = 0; i < lines.length; i += 1) {
    const kind = lines[i]!.kind;
    oldLinesBefore[i + 1] = oldLinesBefore[i]! + (kind !== LINE_ADDED ? 1 : 0);
    newLinesBefore[i + 1] = newLinesBefore[i]! + (kind !== LINE_REMOVED ? 1 : 0);
  }

  const oldHeader = JSON.stringify(`a/${normalized}`);
  const newHeader = JSON.stringify(`b/${normalized}`);
  const parts: string[] =
    operation === "add"
      ? [
          `diff --git ${oldHeader} ${newHeader}`,
          "new file mode 100644",
          "--- /dev/null",
          `+++ ${newHeader}`,
        ]
      : [`diff --git ${oldHeader} ${newHeader}`, `--- ${oldHeader}`, `+++ ${newHeader}`];
  const headerCount = parts.length;
  let byteLength = Buffer.byteLength(parts.join("\n"), "utf8");
  let truncated = false;

  for (const hunk of hunks) {
    const oldCount = oldLinesBefore[hunk.end]! - oldLinesBefore[hunk.start]!;
    const newCount = newLinesBefore[hunk.end]! - newLinesBefore[hunk.start]!;
    const oldStart = oldCount === 0 ? 0 : oldLinesBefore[hunk.start]! + 1;
    const newStart = newCount === 0 ? 0 : newLinesBefore[hunk.start]! + 1;
    const header = `@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`;
    const bodyLines: string[] = [header];
    for (let i = hunk.start; i < hunk.end; i += 1) {
      const line = lines[i]!;
      const prefix = line.kind === LINE_ADDED ? "+" : line.kind === LINE_REMOVED ? "-" : " ";
      bodyLines.push(`${prefix}${line.text.replace(/\r$/, "")}`);
    }
    const chunk = bodyLines.join("\n");
    const chunkBytes = Buffer.byteLength(chunk, "utf8") + 1;
    if (byteLength + chunkBytes > MAX_DIFF_BYTES) {
      truncated = true;
      break;
    }
    parts.push(chunk);
    byteLength += chunkBytes;
  }

  if (parts.length <= headerCount) return undefined;
  return truncated ? `${parts.join("\n")}${TRANSPORT_TRUNCATION_SUFFIX}` : `${parts.join("\n")}\n`;
}

function splitContentLines(content: string): ReadonlyArray<string> {
  if (content.length === 0) return [];
  const normalized = content.replaceAll("\r\n", "\n");
  const lines = normalized.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

export function formatDeletedFileEdit(
  filePath: string,
  content: string,
): AntigravityFileEditRecord {
  const normalized = normalizePathSlashes(filePath);
  const lines = splitContentLines(content);
  const oldHeader = JSON.stringify(`a/${normalized}`);
  const newHeader = JSON.stringify(`b/${normalized}`);
  const headerLines = [
    `diff --git ${oldHeader} ${newHeader}`,
    "deleted file mode 100644",
    `--- ${oldHeader}`,
    "+++ /dev/null",
  ];
  let diffStr: string | undefined;
  if (lines.length > 0) {
    const out: string[] = [...headerLines, `@@ -1,${lines.length} +0,0 @@`];
    let byteLength = Buffer.byteLength(out.join("\n"), "utf8");
    let truncated = false;
    for (const line of lines) {
      const entry = `-${line.replace(/\r$/, "")}`;
      const entryBytes = Buffer.byteLength(entry, "utf8") + 1;
      if (byteLength + entryBytes > MAX_DIFF_BYTES) {
        truncated = true;
        break;
      }
      out.push(entry);
      byteLength += entryBytes;
    }
    diffStr = truncated ? `${out.join("\n")}${TRANSPORT_TRUNCATION_SUFFIX}` : `${out.join("\n")}\n`;
  }
  return {
    fileName: normalized,
    operation: "delete",
    additions: 0,
    deletions: lines.length,
    diffStr,
    changes: [{ operation: "delete", path: normalized }],
  };
}

export function decodeAntigravityFileEditPayload(
  payload: Uint8Array,
): AntigravityFileEditRecord | undefined {
  try {
    const top = readProtoEntries(payload);
    const f140 = firstBytes(top, 140);
    if (f140 === undefined) return undefined;
    const f140_2 = firstBytes(readProtoEntries(f140), 2);
    if (f140_2 === undefined) return undefined;
    const f6 = firstBytes(readProtoEntries(f140_2), 6);
    if (f6 === undefined) return undefined;
    const anyEntries = readProtoEntries(f6);
    const typeUrl = decodeString(firstBytes(anyEntries, 1));
    if (typeUrl === undefined || !typeUrl.endsWith(FILE_EDIT_TYPE_SUFFIX)) return undefined;
    const valueBytes = firstBytes(anyEntries, 2);
    if (valueBytes === undefined) return undefined;

    const fe = readProtoEntries(valueBytes);
    const action = firstVarint(fe, 1) ?? 3;
    const filePath = decodeString(firstBytes(fe, 2))?.trim();
    if (!filePath) return undefined;
    const operation: "add" | "modify" = action === ACTION_CREATE ? "add" : "modify";
    if (isBinaryFilePath(filePath)) {
      return {
        fileName: filePath,
        operation,
        diffStr: undefined,
        changes: [{ operation, path: filePath }],
      };
    }

    const statsBytes = firstBytes(fe, 4);
    const stats = statsBytes === undefined ? [] : readProtoEntries(statsBytes);
    const statAdditions = firstVarint(stats, 1) ?? 0;
    const statDeletions = firstVarint(stats, 2) ?? 0;

    const lines: DiffLine[] = [];
    const postLines: string[] = [];
    let postBytes = 0;
    let postExceeded = false;
    let countedAdditions = 0;
    let countedDeletions = 0;
    const diffContainer = firstBytes(fe, 3);
    if (diffContainer !== undefined) {
      const lineList = firstBytes(readProtoEntries(diffContainer), 3);
      if (lineList !== undefined) {
        for (const entry of readProtoEntries(lineList)) {
          if (entry.field !== 3 || entry.wire !== 2) continue;
          const fields = readProtoEntries(entry.bytes);
          const text = decodeString(firstBytes(fields, 1)) ?? "";
          const kind = firstVarint(fields, 2);
          if (kind === LINE_ADDED) {
            lines.push({ kind: LINE_ADDED, text });
            countedAdditions += 1;
            if (!postExceeded) {
              postBytes += text.length + 1;
              if (postBytes > MAX_CACHED_FILE_BYTES) postExceeded = true;
              else postLines.push(text);
            }
          } else if (kind === LINE_REMOVED) {
            lines.push({ kind: LINE_REMOVED, text });
            countedDeletions += 1;
          } else if (kind === LINE_UNCHANGED) {
            lines.push({ kind: LINE_UNCHANGED, text });
            if (!postExceeded) {
              postBytes += text.length + 1;
              if (postBytes > MAX_CACHED_FILE_BYTES) postExceeded = true;
              else postLines.push(text);
            }
          }
        }
      }
    }

    const additions = statsBytes !== undefined ? statAdditions : countedAdditions;
    const deletions = statsBytes !== undefined ? statDeletions : countedDeletions;
    const diffStr = formatUnifiedDiff(filePath, operation, lines);
    const postContent = lines.length > 0 && !postExceeded ? `${postLines.join("\n")}\n` : undefined;

    return {
      fileName: filePath,
      operation,
      additions,
      deletions,
      diffStr,
      changes: [{ operation, path: filePath }],
      ...(postContent === undefined ? {} : { postContent }),
    };
  } catch {
    return undefined;
  }
}

export const readAntigravityFileEdit = Effect.fn("AntigravityFileEdits.read")(function* (input: {
  readonly profileDirectory: string;
  readonly sessionId: string;
  readonly toolCallId: string;
}): Effect.fn.Return<AntigravityFileEditRecord | undefined> {
  if (!NATIVE_SESSION_ID.test(input.sessionId) || !input.toolCallId.trim()) {
    return undefined;
  }
  return yield* Effect.tryPromise({
    try: async () => {
      const root = await antigravityProfileRoot(input.profileDirectory);
      if (root === undefined) return undefined;
      const databaseFile = await antigravityManagedPath(
        root,
        ["antigravity-acp", "conversations", `${input.sessionId}.db`],
        "file",
      );
      if (databaseFile === undefined) return undefined;
      const database = new NodeSqlite.DatabaseSync(databaseFile.path, { readOnly: true });
      try {
        database.exec("PRAGMA busy_timeout = 100");
        const candidates = database
          .prepare("SELECT idx, metadata FROM steps WHERE step_type = ? ORDER BY idx DESC LIMIT ?")
          .all(TOOL_STEP_TYPE, MAX_STEP_SCAN_ROWS);
        let matchedIdx: number | undefined;
        for (const row of candidates) {
          if (typeof row.idx !== "number" || !(row.metadata instanceof Uint8Array)) continue;
          try {
            if (extractToolCallId(row.metadata) === input.toolCallId) {
              matchedIdx = row.idx;
              break;
            }
          } catch {
            continue;
          }
        }
        if (matchedIdx === undefined) return undefined;
        const payloadRow = database
          .prepare("SELECT step_payload FROM steps WHERE idx = ? AND length(step_payload) <= ?")
          .get(matchedIdx, MAX_STEP_PAYLOAD_BYTES);
        if (!(payloadRow?.step_payload instanceof Uint8Array)) return undefined;
        return decodeAntigravityFileEditPayload(payloadRow.step_payload);
      } finally {
        database.close();
      }
    },
    catch: () => undefined,
  }).pipe(Effect.orElseSucceed(() => undefined));
});

const DELETE_COMMANDS = new Set(["rm", "remove-item", "ri", "del", "erase", "unlink"]);
const VALUE_FLAGS = new Set([
  "-erroraction",
  "-ea",
  "-include",
  "-exclude",
  "-filter",
  "-warningaction",
]);

function tokenizeShellSegment(segment: string): ReadonlyArray<string> {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else if (quote === '"' && ch === "\\" && i + 1 < segment.length) {
        current += segment[++i]!;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

export function extractDeleteCommandPaths(
  command: string,
  cwd: string | undefined,
): ReadonlyArray<string> {
  const paths: string[] = [];
  const seen = new Set<string>();
  for (const segment of command.split(/(?:&&|\|\||;|\r?\n)+/)) {
    const tokens = tokenizeShellSegment(segment.trim());
    if (tokens.length < 2) continue;
    const head = tokens[0]!.toLowerCase();
    if (!DELETE_COMMANDS.has(head)) continue;

    let skipNext = false;
    for (let i = 1; i < tokens.length; i += 1) {
      const token = tokens[i]!;
      if (skipNext) {
        skipNext = false;
        continue;
      }
      const lower = token.toLowerCase();
      if (lower === "-path" || lower === "-literalpath" || lower === "--") continue;
      if (VALUE_FLAGS.has(lower)) {
        skipNext = true;
        continue;
      }
      if (token.startsWith("-") || (head === "del" && token.startsWith("/"))) continue;
      if (/[*?$`%]/.test(token)) continue;
      // Split comma-separated PowerShell path lists (e.g. Remove-Item a.ts,b.ts).
      for (const rawTarget of token.split(",")) {
        const cleaned = rawTarget.trim().replace(/^['"]|['"]$/g, "");
        if (!cleaned) continue;
        const resolved = NodePath.isAbsolute(cleaned)
          ? NodePath.resolve(cleaned)
          : cwd
            ? NodePath.resolve(cwd, cleaned)
            : undefined;
        if (!resolved) continue;
        const key = pathCacheKey(resolved);
        if (seen.has(key)) continue;
        seen.add(key);
        paths.push(normalizePathSlashes(resolved));
      }
    }
  }
  return paths;
}

function readSmallTextFile(filePath: string): string | undefined {
  if (isBinaryFilePath(filePath)) return undefined;
  try {
    const stat = NodeFS.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_CACHED_FILE_BYTES) return undefined;
    const content = NodeFS.readFileSync(filePath, "utf8");
    return content.includes("\0") ? undefined : content;
  } catch {
    return undefined;
  }
}

function fileExistsOnDisk(filePath: string): boolean {
  try {
    NodeFS.lstatSync(filePath);
    return true;
  } catch {
    return false;
  }
}

interface CachedFile {
  readonly path: string;
  readonly content: string;
}

function setBoundedMap<K, V>(map: Map<K, V>, key: K, value: V, limit: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function makeAntigravityFileTracker() {
  const sessionFiles = new Map<string, Map<string, CachedFile>>();
  const sharedReadFiles = new Map<string, CachedFile>();
  const pendingCommandSnapshots = new Map<string, Map<string, CachedFile>>();

  const getSessionMap = (sessionId: string): Map<string, CachedFile> => {
    let files = sessionFiles.get(sessionId);
    if (files === undefined) {
      files = new Map();
      setBoundedMap(sessionFiles, sessionId, files, MAX_CACHED_SESSIONS);
    }
    return files;
  };

  const rememberRead = (filePath: string, content: string, cwd?: string | undefined): void => {
    if (content.length > MAX_CACHED_FILE_BYTES || content.includes("\0")) return;
    const cleaned = normalizePathSlashes(filePath);
    const resolved = NodePath.isAbsolute(cleaned)
      ? cleaned
      : cwd
        ? normalizePathSlashes(NodePath.resolve(cwd, cleaned))
        : cleaned;
    if (isBinaryFilePath(resolved)) return;
    setBoundedMap(
      sharedReadFiles,
      pathCacheKey(resolved),
      { path: resolved, content },
      MAX_SHARED_READ_FILES,
    );
  };

  const rememberSessionFile = (sessionId: string, filePath: string, content: string): void => {
    if (content.length > MAX_CACHED_FILE_BYTES || content.includes("\0")) return;
    const normalized = normalizePathSlashes(filePath);
    if (isBinaryFilePath(normalized)) return;
    const key = pathCacheKey(normalized);
    const entry: CachedFile = { path: normalized, content };
    setBoundedMap(getSessionMap(sessionId), key, entry, MAX_CACHED_FILES_PER_SESSION);
    setBoundedMap(sharedReadFiles, key, entry, MAX_SHARED_READ_FILES);
  };

  const onCommandStart = (input: {
    readonly toolCallId: string;
    readonly command: string | undefined;
    readonly cwd: string | undefined;
  }): void => {
    if (!input.command) return;
    const targets = extractDeleteCommandPaths(input.command, input.cwd);
    if (targets.length === 0) return;
    const snapshots = new Map<string, CachedFile>();
    for (const target of targets) {
      const content = readSmallTextFile(target);
      if (content !== undefined) {
        snapshots.set(pathCacheKey(target), { path: target, content });
      }
    }
    if (snapshots.size > 0) {
      setBoundedMap(
        pendingCommandSnapshots,
        input.toolCallId,
        snapshots,
        MAX_PENDING_COMMAND_SNAPSHOTS,
      );
    }
  };

  const detectCommandDeletes = (input: {
    readonly sessionId: string;
    readonly toolCallId: string;
    readonly command: string | undefined;
    readonly cwd: string | undefined;
  }): ReadonlyArray<AntigravityFileEditRecord> => {
    const snapshots = pendingCommandSnapshots.get(input.toolCallId);
    pendingCommandSnapshots.delete(input.toolCallId);
    const sessionMap = sessionFiles.get(input.sessionId);

    const candidates = new Map<string, CachedFile>();
    if (snapshots !== undefined) {
      for (const [key, entry] of snapshots) candidates.set(key, entry);
    }
    if (input.command) {
      for (const target of extractDeleteCommandPaths(input.command, input.cwd)) {
        const key = pathCacheKey(target);
        if (candidates.has(key)) continue;
        const cached = sessionMap?.get(key) ?? sharedReadFiles.get(key);
        if (cached !== undefined) candidates.set(key, cached);
      }
    }
    if (sessionMap !== undefined) {
      for (const [key, entry] of sessionMap) {
        if (!candidates.has(key)) candidates.set(key, entry);
      }
    }

    const deleted: AntigravityFileEditRecord[] = [];
    for (const [key, entry] of candidates) {
      if (fileExistsOnDisk(entry.path)) continue;
      sessionMap?.delete(key);
      sharedReadFiles.delete(key);
      deleted.push(formatDeletedFileEdit(entry.path, entry.content));
    }
    return deleted;
  };

  return {
    rememberRead,
    rememberSessionFile,
    onCommandStart,
    detectCommandDeletes,
  };
}
