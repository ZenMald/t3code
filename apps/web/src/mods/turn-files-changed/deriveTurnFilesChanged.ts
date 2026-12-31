import { turnItemDetailRevision } from "@t3tools/client-runtime/work-log/item-detail";
import type { MessageId, OrchestrationV2ProjectedTurnItem, RunId } from "@t3tools/contracts";

import type { ToolCallDiffTarget } from "../../diffPanelStore";
import type { TimelineEntry } from "../../session-logic";

export type TurnChangedFileOperation = "add" | "modify" | "delete";

export interface TurnChangedFileEdit {
  readonly target: ToolCallDiffTarget;
  readonly additions: number;
  readonly deletions: number;
  readonly hasCounts: boolean;
}

export interface TurnChangedFile {
  readonly key: string;
  readonly filePath: string;
  readonly displayPath: string;
  readonly operation: TurnChangedFileOperation;
  readonly additions: number;
  readonly deletions: number;
  readonly hasCounts: boolean;
  readonly edits: number;
  readonly latestTarget: ToolCallDiffTarget;
  readonly targets: ReadonlyArray<TurnChangedFileEdit>;
}

export interface TurnFilesChangedSummary {
  readonly runId: RunId;
  readonly anchorMessageId: MessageId | undefined;
  readonly files: ReadonlyArray<TurnChangedFile>;
  readonly totalAdditions: number;
  readonly totalDeletions: number;
  readonly hasCounts: boolean;
}

const NON_FILE_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

function normalizeFilePath(raw: string): string | null {
  let trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^file:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.hostname && url.hostname !== "localhost") return null;
      trimmed = decodeURIComponent(url.pathname);
    } catch {
      return null;
    }
  } else if (NON_FILE_SCHEME_RE.test(trimmed) && !/^[a-zA-Z]:[\\/]/.test(trimmed)) {
    return null;
  }
  const normalized = trimmed.replaceAll("\\", "/");
  return /^\/[a-zA-Z]:\//.test(normalized) ? normalized.slice(1) : normalized;
}

function relativeDisplayPath(filePath: string, workspaceRoot: string | undefined): string {
  if (!workspaceRoot) return filePath;
  const normalizedRoot = normalizeFilePath(workspaceRoot);
  if (!normalizedRoot) return filePath;
  const root = normalizedRoot.replace(/\/+$/, "");
  if (!root) return filePath;
  const compareFile = /^[a-zA-Z]:\//.test(filePath) ? filePath.toLowerCase() : filePath;
  const compareRoot = /^[a-zA-Z]:\//.test(root) ? root.toLowerCase() : root;
  if (compareFile.startsWith(`${compareRoot}/`)) {
    return filePath.slice(root.length + 1);
  }
  return filePath;
}

function countDiffLines(diffStr: string): { additions: number; deletions: number } | undefined {
  if (!diffStr.includes("@@ ")) return undefined;
  let additions = 0;
  let deletions = 0;
  for (const line of diffStr.split(/\r?\n/)) {
    if (line.startsWith("+") && !line.startsWith("+++ ")) additions += 1;
    else if (line.startsWith("-") && !line.startsWith("--- ")) deletions += 1;
  }
  return { additions, deletions };
}

function operationFromString(raw: string | undefined): TurnChangedFileOperation {
  const op = raw?.toLowerCase();
  if (op === "add" || op === "create") return "add";
  if (op === "delete" || op === "remove") return "delete";
  return "modify";
}

function projectedItemOf(entry: TimelineEntry): OrchestrationV2ProjectedTurnItem | undefined {
  if (entry.kind === "work") return entry.entry.projectedItem;
  if (entry.kind === "event") return entry.projectedItem;
  return undefined;
}

interface MutableRunAccumulator {
  readonly files: Map<
    string,
    {
      filePath: string;
      displayPath: string;
      operation: TurnChangedFileOperation;
      additions: number;
      deletions: number;
      hasCounts: boolean;
      edits: number;
      latestTarget: ToolCallDiffTarget;
      targets: TurnChangedFileEdit[];
    }
  >;
  totalAdditions: number;
  totalDeletions: number;
  allItemsHaveCounts: boolean;
}

export function deriveTurnFilesChanged(
  timelineEntries: ReadonlyArray<TimelineEntry>,
  workspaceRoot: string | undefined,
): ReadonlyMap<RunId, TurnFilesChangedSummary> {
  const anchorMessageByRun = new Map<RunId, MessageId>();
  const byRun = new Map<RunId, MutableRunAccumulator>();

  for (const entry of timelineEntries) {
    if (entry.kind === "message" && entry.message.role === "assistant" && entry.message.runId) {
      anchorMessageByRun.set(entry.message.runId, entry.message.id);
      continue;
    }

    const projected = projectedItemOf(entry);
    if (!projected) continue;
    const item = projected.item;
    if (
      item.type !== "file_change" ||
      item.status !== "completed" ||
      item.toolNonExecutionKind !== undefined ||
      item.runId === null
    ) {
      continue;
    }

    let additions = 0;
    let deletions = 0;
    let itemHasCounts = false;
    if (item.additions !== undefined || item.deletions !== undefined) {
      additions = item.additions ?? 0;
      deletions = item.deletions ?? 0;
      itemHasCounts = true;
    } else if (item.diffStr) {
      const counted = countDiffLines(item.diffStr);
      if (counted !== undefined) {
        additions = counted.additions;
        deletions = counted.deletions;
        itemHasCounts = true;
      }
    }

    const recordedEntries =
      item.changes && item.changes.length > 0
        ? item.changes.flatMap((change) => {
            const filePath = normalizeFilePath(change.path);
            if (!filePath) return [];
            const oldPath = change.oldPath ? normalizeFilePath(change.oldPath) : null;
            return [
              {
                filePath,
                oldPath: oldPath && oldPath !== filePath ? oldPath : undefined,
                operation: operationFromString(change.operation),
              },
            ];
          })
        : (() => {
            const filePath = normalizeFilePath(item.fileName);
            return filePath ? [{ filePath, oldPath: undefined, operation: "modify" as const }] : [];
          })();
    if (recordedEntries.length === 0) continue;

    let runAcc = byRun.get(item.runId);
    if (!runAcc) {
      runAcc = {
        files: new Map(),
        totalAdditions: 0,
        totalDeletions: 0,
        allItemsHaveCounts: true,
      };
      byRun.set(item.runId, runAcc);
    }

    if (itemHasCounts) {
      runAcc.totalAdditions += additions;
      runAcc.totalDeletions += deletions;
    } else {
      runAcc.allItemsHaveCounts = false;
    }

    const multiFileItem = recordedEntries.length > 1;
    const perFileHasCounts = itemHasCounts && !multiFileItem;
    const perFileAdditions = perFileHasCounts ? additions : 0;
    const perFileDeletions = perFileHasCounts ? deletions : 0;

    const target: ToolCallDiffTarget = {
      threadId: projected.sourceThreadId,
      itemId: projected.sourceItemId,
      revision: turnItemDetailRevision(item),
    };
    const editRecord: TurnChangedFileEdit = {
      target,
      additions: perFileAdditions,
      deletions: perFileDeletions,
      hasCounts: perFileHasCounts,
    };

    for (const { filePath, oldPath, operation } of recordedEntries) {
      const key = /^[a-zA-Z]:\//.test(filePath) ? filePath.toLowerCase() : filePath;
      const displayPath =
        oldPath !== undefined
          ? `${relativeDisplayPath(oldPath, workspaceRoot)} → ${relativeDisplayPath(filePath, workspaceRoot)}`
          : relativeDisplayPath(filePath, workspaceRoot);
      const existing = runAcc.files.get(key);
      if (existing) {
        existing.additions += perFileAdditions;
        existing.deletions += perFileDeletions;
        existing.hasCounts = existing.hasCounts && perFileHasCounts;
        existing.edits += 1;
        existing.latestTarget = target;
        existing.targets.push(editRecord);
        if (operation === "delete") existing.operation = "delete";
      } else {
        runAcc.files.set(key, {
          filePath,
          displayPath,
          operation,
          additions: perFileAdditions,
          deletions: perFileDeletions,
          hasCounts: perFileHasCounts,
          edits: 1,
          latestTarget: target,
          targets: [editRecord],
        });
      }
    }
  }

  const summaries = new Map<RunId, TurnFilesChangedSummary>();
  for (const [runId, runAcc] of byRun) {
    const files: TurnChangedFile[] = [];
    for (const [key, file] of runAcc.files) {
      files.push({ key, ...file });
    }
    if (files.length > 0) {
      summaries.set(runId, {
        runId,
        anchorMessageId: anchorMessageByRun.get(runId),
        files,
        totalAdditions: runAcc.totalAdditions,
        totalDeletions: runAcc.totalDeletions,
        hasCounts: runAcc.allItemsHaveCounts,
      });
    }
  }
  return summaries;
}
