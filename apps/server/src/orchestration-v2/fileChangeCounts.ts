import type { OrchestrationV2TurnItem } from "@t3tools/contracts";

type FileChangeItem = Extract<OrchestrationV2TurnItem, { readonly type: "file_change" }>;

const MAX_FALLBACK_TEXT_BYTES = 64 * 1024;
const HUNK_HEADER_RE = /^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/;
const BINARY_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".bmp",
  ".tif",
  ".tiff",
  ".avif",
  ".heic",
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".m4a",
  ".mp4",
  ".mov",
  ".webm",
  ".mkv",
  ".zip",
  ".tar",
  ".gz",
  ".bz2",
  ".xz",
  ".7z",
  ".rar",
  ".wasm",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".node",
  ".bin",
  ".dat",
  ".db",
  ".sqlite",
  ".sqlite3",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".class",
  ".jar",
  ".pyc",
  ".o",
  ".a",
  ".lib",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
]);

export function isBinaryFilePath(filePath: string): boolean {
  const normalized = filePath.trim().replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  const base = slash >= 0 ? normalized.slice(slash + 1) : normalized;
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return false;
  return BINARY_EXTENSIONS.has(base.slice(dot).toLowerCase());
}

function countContentLines(text: string): number {
  if (text.length === 0) return 0;
  const normalized = text.replaceAll("\r\n", "\n");
  const lines = normalized.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines.length;
}

function countUnifiedDiffLines(
  diffStr: string,
): { readonly additions: number; readonly deletions: number } | undefined {
  let sawHunk = false;
  let inHunk = false;
  let additions = 0;
  let deletions = 0;
  for (const line of diffStr.split(/\r?\n/)) {
    if (
      line.startsWith("diff --git ") ||
      line.startsWith("Index: ") ||
      line.startsWith("--- ") ||
      line.startsWith("+++ ")
    ) {
      inHunk = false;
      continue;
    }
    if (HUNK_HEADER_RE.test(line)) {
      sawHunk = true;
      inHunk = true;
      continue;
    }
    if (!inHunk) continue;
    if (line.startsWith("+")) additions += 1;
    else if (line.startsWith("-")) deletions += 1;
  }
  return sawHunk ? { additions, deletions } : undefined;
}

/**
 * Fills missing `additions` / `deletions` on completed `file_change` items before
 * `projectTurnItemForWire` strips `diffStr`, so providers that only emit patches or raw
 * added/deleted file bodies (e.g. Codex, Claude) still surface line counts in the timeline.
 */
export function deriveFileChangeLineCounts(
  item: FileChangeItem,
): { readonly additions: number; readonly deletions: number } | undefined {
  if (
    item.status !== "completed" ||
    item.toolNonExecutionKind !== undefined ||
    item.additions !== undefined ||
    item.deletions !== undefined
  ) {
    return undefined;
  }
  const paths =
    item.changes && item.changes.length > 0
      ? item.changes.map((change) => change.path)
      : [item.fileName];
  if (paths.length > 0 && paths.every(isBinaryFilePath)) {
    return undefined;
  }
  if (item.diffStr) {
    const unified = countUnifiedDiffLines(item.diffStr);
    if (unified !== undefined) return unified;
    if ((item.changes?.length ?? 0) === 1) {
      const op = item.changes?.[0]?.operation?.toLowerCase();
      if (op === "add" || op === "create") {
        return { additions: countContentLines(item.diffStr), deletions: 0 };
      }
      if (op === "delete" || op === "remove") {
        return { additions: 0, deletions: countContentLines(item.diffStr) };
      }
    }
  }
  if (
    item.oldStr !== undefined &&
    item.newStr !== undefined &&
    item.oldStr.length <= MAX_FALLBACK_TEXT_BYTES &&
    item.newStr.length <= MAX_FALLBACK_TEXT_BYTES
  ) {
    if (item.oldStr === "" && item.newStr !== "") {
      return { additions: countContentLines(item.newStr), deletions: 0 };
    }
    if (item.newStr === "" && item.oldStr !== "") {
      return { additions: 0, deletions: countContentLines(item.oldStr) };
    }
  }
  return undefined;
}
