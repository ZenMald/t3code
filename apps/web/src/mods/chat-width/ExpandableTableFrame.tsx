import { useGT } from "gt-react";
import { FoldHorizontalIcon, Maximize2Icon, UnfoldHorizontalIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useChatCanvas } from "../../components/chat/ChatCanvasContext";
import { DETAILS_CARD_CLEARANCE } from "../../components/chat/chatCanvasLayout";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogViewport,
} from "../../components/ui/dialog";
import { ScrollArea } from "../../components/ui/scroll-area";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { observeResize } from "~/lib/observeResize";
import { useChatWidthModSettings } from "./store";

const ROW_INLINE_PADDING_PX = 8; // px-1 on both sides of AssistantTimelineRow
const PREVIEW_GAP_PX = 12;

function measureTableNaturalWidth(table: HTMLTableElement): number {
  const prevWidth = table.style.width;
  table.style.width = "max-content";
  const measured = Math.ceil(table.getBoundingClientRect().width);
  table.style.width = prevWidth;
  return measured;
}

export function ExpandableTableFrame({
  containerRef,
  scrollArea,
  actions,
  renderDialogTable,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrollArea: ReactNode;
  actions: ReactNode;
  renderDialogTable: () => ReactNode;
}) {
  const gt = useGT();
  const canvas = useChatCanvas();
  const { tableMode } = useChatWidthModSettings();
  const [naturalWidth, setNaturalWidth] = useState(0);
  const [widthOverride, setWidthOverride] = useState<"inline" | "expanded" | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const lastMeasuredRef = useRef(0);

  const canBreakout = canvas !== null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the rendered table's natural max-content width to expand into free canvas margin without clipping
  useLayoutEffect(() => {
    if (!canBreakout || tableMode === "full") return;
    const container = containerRef.current;
    if (!container) return;
    const table = container.querySelector("table");
    if (!table) return;

    let frameId: number | null = null;
    const measure = () => {
      const next = measureTableNaturalWidth(table);
      if (Math.abs(next - lastMeasuredRef.current) > 2) {
        lastMeasuredRef.current = next;
        setNaturalWidth(next);
      }
    };
    const scheduleMeasure = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        measure();
      });
    };

    measure();
    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(table, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    const stopObservingResize = observeResize([document.documentElement], scheduleMeasure);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
      stopObservingResize();
    };
  }, [canBreakout, containerRef, tableMode]);

  let breakoutStyle: CSSProperties | undefined;
  let canWidenInline = false;
  let isCurrentlyWidened = false;
  let stillOverflows = false;
  let baseWidth = 0;

  if (canvas) {
    const chat = canvas.layout.chat;
    const padding = Math.max(12, canvas.lane.padding);
    const frame = canvas.layout.overlapsChat ? null : canvas.layout.frame;
    const detailsCard = canvas.detailsCardPlacement;
    const laneRight = detailsCard
      ? detailsCard.x - DETAILS_CARD_CLEARANCE
      : canvas.container.width - padding;
    const playerOnLeft = frame !== null && frame.x + frame.width + PREVIEW_GAP_PX <= chat.left;
    const laneStart = frame && playerOnLeft ? frame.x + frame.width + PREVIEW_GAP_PX : padding;
    const laneEnd =
      frame && !playerOnLeft ? Math.min(laneRight, frame.x - PREVIEW_GAP_PX) : laneRight;
    const maxAvailableWidth = Math.max(chat.width, laneEnd - laneStart);
    baseWidth = Math.max(0, chat.width - ROW_INLINE_PADDING_PX);

    canWidenInline = maxAvailableWidth > chat.width + 8;

    const effectiveMode =
      widthOverride === "inline"
        ? "inline"
        : widthOverride === "expanded"
          ? tableMode === "inline"
            ? "full"
            : tableMode
          : tableMode;
    const desiredOuterWidth =
      effectiveMode === "full"
        ? maxAvailableWidth
        : effectiveMode === "auto"
          ? Math.min(maxAvailableWidth, Math.max(chat.width, naturalWidth + ROW_INLINE_PADDING_PX))
          : chat.width;

    if (desiredOuterWidth > chat.width + 2) {
      const centeredLeft = Math.max(
        laneStart,
        Math.min(chat.left + (chat.width - desiredOuterWidth) / 2, laneEnd - desiredOuterWidth),
      );
      const offsetPx = centeredLeft - chat.left;
      const innerWidth = Math.max(baseWidth, desiredOuterWidth - ROW_INLINE_PADDING_PX);
      breakoutStyle = {
        width: `${innerWidth}px`,
        marginInlineStart: `${offsetPx}px`,
      };
      isCurrentlyWidened = true;
      stillOverflows = naturalWidth > innerWidth + 4;
    } else {
      stillOverflows = naturalWidth > baseWidth + 4;
    }
  }

  const canExpandBack =
    canWidenInline &&
    !isCurrentlyWidened &&
    (widthOverride === "inline" || (tableMode === "inline" && naturalWidth > baseWidth + 4));
  const showWidthToggle = isCurrentlyWidened || canExpandBack;
  const widthToggleLabel = isCurrentlyWidened ? gt`Collapse to chat width` : gt`Expand table width`;
  const dialogTriggerLabel = gt`Open wide table view`;

  const handleToggleWidth = () => {
    setWidthOverride(isCurrentlyWidened ? "inline" : "expanded");
  };

  return (
    <div
      ref={containerRef}
      className="chat-markdown-table-container transition-[width,margin] duration-150 ease-out"
      style={breakoutStyle}
    >
      {scrollArea}
      <div className="mt-0.5 -mx-1 flex items-center justify-end gap-0.5 select-none">
        {showWidthToggle ? (
          <SharedTooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                aria-label={widthToggleLabel}
                onClick={handleToggleWidth}
              />
            }
            label={widthToggleLabel}
          >
            {isCurrentlyWidened ? (
              <FoldHorizontalIcon className="size-3" />
            ) : (
              <UnfoldHorizontalIcon className="size-3" />
            )}
          </SharedTooltipTrigger>
        ) : null}
        {stillOverflows || isCurrentlyWidened || canvas !== null ? (
          <SharedTooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                aria-label={dialogTriggerLabel}
                onClick={() => setDialogOpen(true)}
              />
            }
            label={dialogTriggerLabel}
          >
            <Maximize2Icon className="size-3" />
          </SharedTooltipTrigger>
        ) : null}
        {actions}
      </div>

      {dialogOpen ? (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogPortal>
            <DialogBackdrop />
            <DialogViewport>
              <DialogPopup className="max-h-[90vh] w-[96vw] max-w-[min(96vw,140rem)] overflow-hidden">
                <DialogHeader>
                  <DialogTitle>{gt`Table view`}</DialogTitle>
                </DialogHeader>
                <DialogPanel className="max-h-[calc(90vh-4rem)]">
                  <ScrollArea radius="none" scrollFade className="w-full max-w-full">
                    <div className="chat-markdown">{renderDialogTable()}</div>
                  </ScrollArea>
                </DialogPanel>
              </DialogPopup>
            </DialogViewport>
          </DialogPortal>
        </Dialog>
      ) : null}
    </div>
  );
}
