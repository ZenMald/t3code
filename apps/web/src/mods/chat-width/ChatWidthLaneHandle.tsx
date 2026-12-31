import { useGT } from "gt-react";
import { useRef, useState } from "react";
import { useChatCanvas } from "../../components/chat/ChatCanvasContext";
import { cn } from "~/lib/utils";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import {
  clampChatWidthRem,
  resetChatWidthModSettings,
  updateChatWidthModSettings,
  useChatWidthModSettings,
} from "./store";

const MIN_CANVAS_WIDTH_FOR_HANDLES = 900;
const HANDLE_OFFSET_PX = 16;

function rootFontSizePx(): number {
  if (typeof window === "undefined") return 16;
  const parsed = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 16;
}

export function ChatWidthLaneHandle() {
  const gt = useGT();
  const canvas = useChatCanvas();
  const settings = useChatWidthModSettings();
  const [draggingSide, setDraggingSide] = useState<"left" | "right" | null>(null);
  const [activeRem, setActiveRem] = useState<number | null>(null);
  const dragCenterXRef = useRef<number>(0);

  if (!canvas || canvas.container.width < MIN_CANVAS_WIDTH_FOR_HANDLES) {
    return null;
  }

  const chat = canvas.layout.chat;
  const startDrag = (side: "left" | "right", event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const parentRect = target.parentElement?.getBoundingClientRect();
    const originX = parentRect ? parentRect.left : 0;
    dragCenterXRef.current = originX + chat.left + chat.width / 2;
    const rem = clampChatWidthRem(chat.width / rootFontSizePx());
    setDraggingSide(side);
    setActiveRem(rem);
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSide === null) return;
    const halfWidthPx = Math.abs(event.clientX - dragCenterXRef.current);
    const nextRem = clampChatWidthRem((halfWidthPx * 2) / rootFontSizePx());
    setActiveRem(nextRem);
    updateChatWidthModSettings({ customWidthRem: nextRem });
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (draggingSide === null) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDraggingSide(null);
    setActiveRem(null);
  };

  const handleDoubleClick = () => {
    if (settings.customWidthRem !== null) {
      updateChatWidthModSettings({ customWidthRem: null });
    } else {
      resetChatWidthModSettings();
    }
  };

  const title = gt`Drag to resize chat width (double-click to reset)`;
  const displayRem = activeRem ?? settings.customWidthRem;

  const leftEdge = Math.max(0, chat.left - HANDLE_OFFSET_PX);
  const rightEdge = Math.min(canvas.container.width - 12, chat.left + chat.width + 4);

  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      {(["left", "right"] as const).map((side) => {
        const isDragging = draggingSide === side;
        const left = side === "left" ? leftEdge : rightEdge;
        return (
          <SharedTooltipTrigger
            key={side}
            label={title}
            side={side === "left" ? "right" : "left"}
            render={
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={title}
                onPointerDown={(event) => startDrag(side, event)}
                onPointerMove={handleMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onDoubleClick={handleDoubleClick}
                style={{ left: `${left}px` }}
                className="group/width-handle pointer-events-auto absolute top-16 bottom-36 flex w-3 cursor-ew-resize touch-none items-center justify-center select-none"
              />
            }
          >
            <div
              className={cn(
                "h-24 w-[3px] rounded-full bg-border/0 transition-all duration-150",
                "group-hover/width-handle:bg-muted-foreground/35",
                isDragging && "h-32 bg-primary/70",
              )}
            />
            {isDragging && displayRem !== null ? (
              <div
                className={cn(
                  "pointer-events-none absolute top-1/2 z-50 -translate-y-1/2 rounded-md border border-border bg-popover px-2 py-0.5 text-xs font-medium tabular-nums text-popover-foreground shadow-md",
                  side === "left" ? "left-5" : "right-5",
                )}
              >
                {`${displayRem}rem`}
              </div>
            ) : null}
          </SharedTooltipTrigger>
        );
      })}
    </div>
  );
}
