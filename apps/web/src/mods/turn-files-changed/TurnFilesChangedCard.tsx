import type { MessageId, RunId } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { ChevronDownIcon, ChevronRightIcon, FileDiffIcon } from "lucide-react";
import { createContext, memo, use, useState } from "react";

import { DiffStatLabel } from "../../components/chat/DiffStatLabel";
import { TimelineRowCtx } from "../../components/chat/timelineRowContext";
import { Button } from "../../components/ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { cn } from "../../lib/utils";
import type { TurnChangedFile, TurnFilesChangedSummary } from "./deriveTurnFilesChanged";

const EMPTY_TURN_FILES_CHANGED: ReadonlyMap<RunId, TurnFilesChangedSummary> = new Map();

export const TurnFilesChangedCtx =
  createContext<ReadonlyMap<RunId, TurnFilesChangedSummary>>(EMPTY_TURN_FILES_CHANGED);

function operationBadge(operation: TurnChangedFile["operation"]) {
  switch (operation) {
    case "add":
      return { label: "A", className: "text-diff-addition-foreground" };
    case "delete":
      return { label: "D", className: "text-diff-deletion-foreground" };
    default:
      return { label: "M", className: "text-muted-foreground" };
  }
}

export const TurnFilesChangedSlot = memo(function TurnFilesChangedSlot(props: {
  runId: RunId | null | undefined;
  messageId?: MessageId | undefined;
}) {
  const summaries = use(TurnFilesChangedCtx);
  const summary = props.runId ? summaries.get(props.runId) : undefined;
  if (!summary || summary.files.length === 0) return null;
  if (
    props.messageId !== undefined &&
    summary.anchorMessageId !== undefined &&
    summary.anchorMessageId !== props.messageId
  ) {
    return null;
  }
  return <TurnFilesChangedCard summary={summary} />;
});

const TurnFilesChangedCard = memo(function TurnFilesChangedCard(props: {
  summary: TurnFilesChangedSummary;
}) {
  const { summary } = props;
  const gt = useGT();
  const ctx = use(TimelineRowCtx);
  const [expanded, setExpanded] = useState(false);

  const fileCount = summary.files.length;
  const heading = fileCount === 1 ? gt`1 file changed` : gt`${{ count: fileCount }} files changed`;
  const onOpenToolDiff = ctx.onOpenToolDiff;

  const handleReview = () => {
    const first = summary.files[0];
    if (fileCount > 1) setExpanded(true);
    if (first && onOpenToolDiff) onOpenToolDiff(first.latestTarget);
  };

  return (
    <div
      className="mt-2 mb-1 overflow-hidden rounded-lg border border-border/60 bg-card/35"
      data-mod-turn-files-changed={summary.runId}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="truncate font-medium text-foreground/90">{heading}</span>
          {summary.hasCounts ? (
            <DiffStatLabel
              additions={summary.totalAdditions}
              deletions={summary.totalDeletions}
              layout="inline"
              className="text-xs"
            />
          ) : null}
          {expanded ? (
            <ChevronDownIcon className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
          ) : (
            <ChevronRightIcon className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
          )}
        </button>
        {onOpenToolDiff ? (
          <Button size="xs" variant="outline" onClick={handleReview}>
            <FileDiffIcon className="size-3" aria-hidden="true" />
            <T>Review</T>
          </Button>
        ) : null}
      </div>

      {expanded ? (
        <ul className="divide-y divide-border/40 border-t border-border/50">
          {summary.files.map((file) => {
            const badge = operationBadge(file.operation);
            const pathLabel = (
              <>
                <span
                  aria-hidden="true"
                  className={cn("w-3.5 shrink-0 font-mono text-2xs font-medium", badge.className)}
                >
                  {badge.label}
                </span>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/90">
                        {file.displayPath}
                      </span>
                    }
                  />
                  <TooltipPopup side="top" variant="path" className="max-w-lg break-all">
                    {file.filePath}
                  </TooltipPopup>
                </Tooltip>
              </>
            );

            return (
              <li
                key={file.key}
                className="flex items-center gap-2 px-3 py-1.5 transition-colors hover:bg-muted/40"
              >
                {onOpenToolDiff ? (
                  <button
                    type="button"
                    onClick={() => onOpenToolDiff(file.latestTarget)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {pathLabel}
                  </button>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-2">{pathLabel}</div>
                )}
                {file.targets.length > 1 && onOpenToolDiff ? (
                  <span className="flex shrink-0 items-center gap-1">
                    {file.targets.map((edit, index) => (
                      <button
                        key={edit.target.itemId}
                        type="button"
                        onClick={() => onOpenToolDiff(edit.target)}
                        aria-label={gt`Open edit ${{ number: index + 1 }} of ${{ path: file.displayPath }}`}
                        className="rounded border border-border/60 px-1 py-0.5 font-mono text-2xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        #{index + 1}
                      </button>
                    ))}
                  </span>
                ) : null}
                {file.hasCounts ? (
                  <DiffStatLabel
                    additions={file.additions}
                    deletions={file.deletions}
                    layout="inline"
                    className="shrink-0 text-xs"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
});
