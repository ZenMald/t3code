import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import {
  reorderPickerHarnesses,
  reorderPickerTabModels,
  type DropPosition,
} from "./pickerOrderStore";

const DRAG_THRESHOLD_PX = 5;

export interface DndItemBindings {
  readonly draggable: boolean;
  readonly isDragging: boolean;
  readonly dropIndicator: DropPosition | null;
  readonly "data-picker-dnd-group": string;
  readonly "data-picker-dnd-id": string;
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onClickCapture: (event: MouseEvent<HTMLElement>) => void;
}

function createFloatingCard(sourceEl: HTMLElement, doc: Document, rect: DOMRect): HTMLElement {
  const ghost = sourceEl.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-picker-dnd-group");
  ghost.removeAttribute("data-picker-dnd-id");
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.position = "fixed";
  ghost.style.left = "0px";
  ghost.style.top = "0px";
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.margin = "0";
  ghost.style.pointerEvents = "none";
  ghost.style.zIndex = "99999";
  ghost.style.background = "var(--popover)";
  ghost.style.color = "var(--popover-foreground)";
  ghost.style.border = "1px solid color-mix(in srgb, var(--primary) 50%, var(--border))";
  ghost.style.borderRadius = "0.5rem";
  ghost.style.boxShadow =
    "0 14px 32px -8px rgb(0 0 0 / 0.5), 0 0 0 1px color-mix(in srgb, var(--primary) 22%, transparent)";
  ghost.style.opacity = "0.96";
  ghost.style.willChange = "transform";
  ghost.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0) scale(1.02)`;
  doc.body.appendChild(ghost);
  return ghost;
}

function findDropTargetAtY(
  doc: Document,
  group: string,
  clientY: number,
): { readonly id: string; readonly position: DropPosition } | null {
  const nodes = Array.from(
    doc.querySelectorAll<HTMLElement>(`[data-picker-dnd-group="${CSS.escape(group)}"]`),
  );
  if (nodes.length === 0) return null;

  let closest: { readonly id: string; readonly rect: DOMRect; readonly dist: number } | null = null;
  for (const node of nodes) {
    const id = node.dataset.pickerDndId;
    if (!id) continue;
    const rect = node.getBoundingClientRect();
    if (rect.height <= 0) continue;
    if (clientY >= rect.top && clientY <= rect.bottom) {
      return {
        id,
        position: clientY < rect.top + rect.height / 2 ? "before" : "after",
      };
    }
    const dist = clientY < rect.top ? rect.top - clientY : clientY - rect.bottom;
    if (!closest || dist < closest.dist) {
      closest = { id, rect, dist };
    }
  }
  if (!closest) return null;
  return {
    id: closest.id,
    position: clientY < closest.rect.top + closest.rect.height / 2 ? "before" : "after",
  };
}

function useListDnd(input: {
  readonly group: string;
  readonly visibleIds: ReadonlyArray<string>;
  readonly enabled: boolean;
  readonly ignoreInnerButtons?: boolean;
  readonly onReorder: (fromId: string, toId: string, position: DropPosition) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    readonly id: string;
    readonly position: DropPosition;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const getItemBindings = (id: string): DndItemBindings | undefined => {
    if (!input.enabled || input.visibleIds.length <= 1) {
      return undefined;
    }
    return {
      draggable: true,
      isDragging: draggingId === id,
      dropIndicator: dropTarget?.id === id && draggingId !== id ? dropTarget.position : null,
      "data-picker-dnd-group": input.group,
      "data-picker-dnd-id": id,
      onClickCapture: (event) => {
        if (!suppressClickRef.current) return;
        suppressClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
      onPointerDown: (event) => {
        if (event.button !== 0) return;
        if (input.ignoreInnerButtons) {
          const target = event.target as HTMLElement | null;
          const innerButton = target?.closest("button");
          if (innerButton && innerButton !== event.currentTarget) {
            return;
          }
        }

        const sourceEl = event.currentTarget;
        const doc = sourceEl.ownerDocument;
        const win = doc.defaultView ?? window;
        const startX = event.clientX;
        const startY = event.clientY;
        const pointerId = event.pointerId;
        const initialRect = sourceEl.getBoundingClientRect();
        const offsetX = startX - initialRect.left;
        const offsetY = startY - initialRect.top;

        let active = false;
        let ghost: HTMLElement | null = null;
        let currentDrop: { readonly id: string; readonly position: DropPosition } | null = null;
        let previousUserSelect = "";
        let previousCursor = "";

        const cleanup = () => {
          win.removeEventListener("pointermove", handleMove, true);
          win.removeEventListener("pointerup", handleUp, true);
          win.removeEventListener("pointercancel", handleCancel, true);
          if (ghost) {
            ghost.remove();
            ghost = null;
          }
          if (active) {
            doc.body.style.userSelect = previousUserSelect;
            doc.body.style.cursor = previousCursor;
          }
        };

        const handleMove = (moveEvent: globalThis.PointerEvent) => {
          if (moveEvent.pointerId !== pointerId) return;
          if (!active) {
            const distance = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
            if (distance < DRAG_THRESHOLD_PX) return;
            active = true;
            previousUserSelect = doc.body.style.userSelect;
            previousCursor = doc.body.style.cursor;
            doc.body.style.userSelect = "none";
            doc.body.style.cursor = "grabbing";
            ghost = createFloatingCard(sourceEl, doc, initialRect);
            setDraggingId(id);
          }
          moveEvent.preventDefault();
          if (ghost) {
            const x = moveEvent.clientX - offsetX;
            const y = moveEvent.clientY - offsetY;
            ghost.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.02)`;
          }
          const hit = findDropTargetAtY(doc, input.group, moveEvent.clientY);
          const nextDrop = hit && hit.id !== id ? hit : null;
          if (currentDrop?.id !== nextDrop?.id || currentDrop?.position !== nextDrop?.position) {
            currentDrop = nextDrop;
            setDropTarget(nextDrop);
          }
        };

        const handleUp = (upEvent: globalThis.PointerEvent) => {
          if (upEvent.pointerId !== pointerId) return;
          cleanup();
          if (active) {
            upEvent.preventDefault();
            upEvent.stopPropagation();
            upEvent.stopImmediatePropagation();
            suppressClickRef.current = true;
            const swallowEvent = (ev: Event) => {
              ev.preventDefault();
              ev.stopPropagation();
              ev.stopImmediatePropagation();
            };
            const swallowClick = (clickEvent: globalThis.MouseEvent) => {
              suppressClickRef.current = false;
              swallowEvent(clickEvent);
            };
            win.addEventListener("mouseup", swallowEvent, { capture: true, once: true });
            win.addEventListener("click", swallowClick, { capture: true, once: true });
            win.setTimeout(() => {
              suppressClickRef.current = false;
              win.removeEventListener("mouseup", swallowEvent, true);
              win.removeEventListener("click", swallowClick, true);
            }, 250);
            if (currentDrop && currentDrop.id !== id) {
              input.onReorder(id, currentDrop.id, currentDrop.position);
            }
          }
          setDraggingId(null);
          setDropTarget(null);
        };

        const handleCancel = (cancelEvent: globalThis.PointerEvent) => {
          if (cancelEvent.pointerId !== pointerId) return;
          cleanup();
          setDraggingId(null);
          setDropTarget(null);
        };

        win.addEventListener("pointermove", handleMove, true);
        win.addEventListener("pointerup", handleUp, true);
        win.addEventListener("pointercancel", handleCancel, true);
      },
    };
  };

  return {
    getItemBindings,
    dndState: `${draggingId ?? ""}|${dropTarget?.id ?? ""}:${dropTarget?.position ?? ""}`,
  };
}

export function useHarnessRailDnd(visibleIds: ReadonlyArray<string>, enabled = true) {
  return useListDnd({
    group: "picker-harness",
    visibleIds,
    enabled,
    onReorder: (fromId, toId, position) =>
      reorderPickerHarnesses(visibleIds, fromId, toId, position),
  });
}

export function useTabModelsDnd(
  tabId: string,
  visibleKeys: ReadonlyArray<string>,
  enabled: boolean,
) {
  return useListDnd({
    group: `picker-models:${tabId}`,
    visibleIds: visibleKeys,
    enabled,
    ignoreInnerButtons: true,
    onReorder: (fromKey, toKey, position) =>
      reorderPickerTabModels(tabId, visibleKeys, fromKey, toKey, position),
  });
}

export function useFavoritesListDnd(visibleKeys: ReadonlyArray<string>, enabled: boolean) {
  return useTabModelsDnd("favorites", visibleKeys, enabled);
}
