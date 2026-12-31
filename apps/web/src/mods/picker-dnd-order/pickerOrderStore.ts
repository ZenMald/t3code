import { useSyncExternalStore } from "react";
import { lookupAaScore } from "../model-picker-meta/aaScores";
import { lookupOpenRouterModelMeta } from "../model-picker-meta/openrouterCatalog";

const HARNESS_ORDER_KEY = "t3mod:picker-harness-order:v1";
const FAVORITES_ORDER_KEY = "t3mod:picker-favorites-order:v1";
const TAB_ORDERS_KEY = "t3mod:picker-tab-orders:v1";
const TAB_SORT_MODES_KEY = "t3mod:picker-tab-sort-modes:v1";

export type DropPosition = "before" | "after";
export type PickerSortMode = "default" | "smartest" | "fastest" | "cheapest" | "newest" | "name";

export const HARNESS_DND_MIME = "application/x-t3mod-picker-harness";
export const FAVORITE_DND_MIME = "application/x-t3mod-picker-favorite";
export const MODEL_DND_MIME = "application/x-t3mod-picker-model";

const VALID_SORT_MODES = new Set<PickerSortMode>([
  "default",
  "smartest",
  "fastest",
  "cheapest",
  "newest",
  "name",
]);

let harnessOrder: ReadonlyArray<string> = [];
let tabOrders: Readonly<Record<string, ReadonlyArray<string>>> = {};
let tabSortModes: Readonly<Record<string, PickerSortMode>> = {};
let initialized = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function readStringArray(key: string): ReadonlyArray<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function readStringArrayMap(key: string): Record<string, ReadonlyArray<string>> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, ReadonlyArray<string>> = {};
    for (const [entryKey, value] of Object.entries(parsed)) {
      if (!Array.isArray(value)) continue;
      const items = value.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      );
      if (items.length > 0) {
        result[entryKey] = items;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function readSortModeMap(key: string): Record<string, PickerSortMode> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, PickerSortMode> = {};
    for (const [entryKey, value] of Object.entries(parsed)) {
      if (typeof value === "string" && VALID_SORT_MODES.has(value as PickerSortMode)) {
        if (value !== "default") {
          result[entryKey] = value as PickerSortMode;
        }
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy errors.
  }
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  harnessOrder = readStringArray(HARNESS_ORDER_KEY);
  const storedMap = readStringArrayMap(TAB_ORDERS_KEY);
  const legacyFavorites = readStringArray(FAVORITES_ORDER_KEY);
  if (!storedMap.favorites && legacyFavorites.length > 0) {
    storedMap.favorites = legacyFavorites;
  }
  tabOrders = storedMap;
  tabSortModes = readSortModeMap(TAB_SORT_MODES_KEY);
}

function subscribe(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY_ORDER: ReadonlyArray<string> = [];
const EMPTY_RECORD: Readonly<Record<string, ReadonlyArray<string>>> = {};
const EMPTY_SORT_MODES: Readonly<Record<string, PickerSortMode>> = {};

function getHarnessOrderSnapshot(): ReadonlyArray<string> {
  ensureInitialized();
  return harnessOrder;
}

function getTabOrdersSnapshot(): Readonly<Record<string, ReadonlyArray<string>>> {
  ensureInitialized();
  return tabOrders;
}

function getTabSortModesSnapshot(): Readonly<Record<string, PickerSortMode>> {
  ensureInitialized();
  return tabSortModes;
}

export function usePickerHarnessOrder(): ReadonlyArray<string> {
  return useSyncExternalStore(subscribe, getHarnessOrderSnapshot, () => EMPTY_ORDER);
}

export function usePickerTabOrder(tabId: string): ReadonlyArray<string> {
  const allOrders = useSyncExternalStore(subscribe, getTabOrdersSnapshot, () => EMPTY_RECORD);
  return allOrders[tabId] ?? EMPTY_ORDER;
}

export function usePickerFavoritesOrder(): ReadonlyArray<string> {
  return usePickerTabOrder("favorites");
}

export function usePickerTabSortMode(tabId: string): PickerSortMode {
  const allModes = useSyncExternalStore(subscribe, getTabSortModesSnapshot, () => EMPTY_SORT_MODES);
  return allModes[tabId] ?? "default";
}

export function useHasAnyCustomPickerOrder(): boolean {
  const harnesses = usePickerHarnessOrder();
  const orders = useSyncExternalStore(subscribe, getTabOrdersSnapshot, () => EMPTY_RECORD);
  const modes = useSyncExternalStore(subscribe, getTabSortModesSnapshot, () => EMPTY_SORT_MODES);
  return (
    harnesses.length > 0 ||
    Object.values(orders).some((list) => list.length > 0) ||
    Object.values(modes).some((mode) => mode !== "default")
  );
}

export function applyCustomOrder<T>(
  items: ReadonlyArray<T>,
  getId: (item: T) => string,
  customOrder: ReadonlyArray<string>,
): T[] {
  if (customOrder.length === 0 || items.length <= 1) {
    return [...items];
  }
  const rankById = new Map(customOrder.map((id, index) => [id, index] as const));
  const originalRank = new Map(items.map((item, index) => [getId(item), index] as const));
  return [...items].toSorted((a, b) => {
    const idA = getId(a);
    const idB = getId(b);
    const rankA = rankById.get(idA) ?? Number.POSITIVE_INFINITY;
    const rankB = rankById.get(idB) ?? Number.POSITIVE_INFINITY;
    if (rankA !== rankB) return rankA - rankB;
    return (originalRank.get(idA) ?? 0) - (originalRank.get(idB) ?? 0);
  });
}

export function sortPickerModels<T extends { readonly slug: string; readonly name: string }>(
  items: ReadonlyArray<T>,
  sortMode: PickerSortMode,
  customOrder: ReadonlyArray<string>,
  getId: (item: T) => string,
): T[] {
  if (sortMode === "default") {
    return applyCustomOrder(items, getId, customOrder);
  }
  const originalRank = new Map(items.map((item, index) => [getId(item), index] as const));
  const tieBreak = (a: T, b: T) =>
    (originalRank.get(getId(a)) ?? 0) - (originalRank.get(getId(b)) ?? 0);

  return [...items].toSorted((a, b) => {
    let diff = 0;
    if (sortMode === "smartest") {
      const iqA = lookupAaScore(a.slug)?.iq ?? -1;
      const iqB = lookupAaScore(b.slug)?.iq ?? -1;
      diff = iqB - iqA;
    } else if (sortMode === "fastest") {
      const tpsA = lookupAaScore(a.slug)?.tps ?? -1;
      const tpsB = lookupAaScore(b.slug)?.tps ?? -1;
      diff = tpsB - tpsA;
    } else if (sortMode === "newest") {
      const createdA = lookupOpenRouterModelMeta(a.slug)?.created ?? 0;
      const createdB = lookupOpenRouterModelMeta(b.slug)?.created ?? 0;
      diff = createdB - createdA;
    } else if (sortMode === "cheapest") {
      const metaA = lookupOpenRouterModelMeta(a.slug);
      const metaB = lookupOpenRouterModelMeta(b.slug);
      const costA =
        metaA?.promptPerM !== null && metaA?.promptPerM !== undefined
          ? metaA.promptPerM + (metaA.completionPerM ?? metaA.promptPerM)
          : Number.POSITIVE_INFINITY;
      const costB =
        metaB?.promptPerM !== null && metaB?.promptPerM !== undefined
          ? metaB.promptPerM + (metaB.completionPerM ?? metaB.promptPerM)
          : Number.POSITIVE_INFINITY;
      diff = costA - costB;
    } else if (sortMode === "name") {
      diff = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    }
    return diff !== 0 ? diff : tieBreak(a, b);
  });
}

function moveInList(
  visibleIds: ReadonlyArray<string>,
  fromId: string,
  toId: string,
  position: DropPosition,
): string[] | null {
  if (fromId === toId) return null;
  const deduped = [...new Set(visibleIds)];
  const fromIndex = deduped.indexOf(fromId);
  if (fromIndex === -1 || !deduped.includes(toId)) return null;
  deduped.splice(fromIndex, 1);
  const targetIndex = deduped.indexOf(toId);
  if (targetIndex === -1) return null;
  const insertAt = position === "after" ? targetIndex + 1 : targetIndex;
  deduped.splice(insertAt, 0, fromId);
  return deduped;
}

export function reorderPickerHarnesses(
  visibleIds: ReadonlyArray<string>,
  fromId: string,
  toId: string,
  position: DropPosition,
) {
  ensureInitialized();
  const reorderedVisible = moveInList(visibleIds, fromId, toId, position);
  if (!reorderedVisible) return;
  // Preserve any currently hidden/disabled harness IDs at the end so they don't lose their rank.
  const visibleSet = new Set(reorderedVisible);
  const next = [...reorderedVisible, ...harnessOrder.filter((id) => !visibleSet.has(id))];
  harnessOrder = next;
  writeJson(HARNESS_ORDER_KEY, next);
  notify();
}

export function reorderPickerTabModels(
  tabId: string,
  visibleKeys: ReadonlyArray<string>,
  fromKey: string,
  toKey: string,
  position: DropPosition,
) {
  ensureInitialized();
  const reorderedVisible = moveInList(visibleKeys, fromKey, toKey, position);
  if (!reorderedVisible) return;
  const visibleSet = new Set(reorderedVisible);
  const existing = tabOrders[tabId] ?? [];
  const nextForTab = [...reorderedVisible, ...existing.filter((key) => !visibleSet.has(key))];
  tabOrders = { ...tabOrders, [tabId]: nextForTab };
  writeJson(TAB_ORDERS_KEY, tabOrders);
  if (tabId === "favorites") {
    writeJson(FAVORITES_ORDER_KEY, nextForTab);
  }
  // Switch back to manual order so dragging while a sort mode is active immediately sticks.
  if (tabSortModes[tabId] && tabSortModes[tabId] !== "default") {
    const nextModes = { ...tabSortModes };
    delete nextModes[tabId];
    tabSortModes = nextModes;
    writeJson(TAB_SORT_MODES_KEY, tabSortModes);
  }
  notify();
}

export function reorderPickerFavorites(
  visibleKeys: ReadonlyArray<string>,
  fromKey: string,
  toKey: string,
  position: DropPosition,
) {
  reorderPickerTabModels("favorites", visibleKeys, fromKey, toKey, position);
}

export function setPickerTabSortMode(tabId: string, mode: PickerSortMode) {
  ensureInitialized();
  const current = tabSortModes[tabId] ?? "default";
  if (current === mode) return;
  const nextModes = { ...tabSortModes };
  if (mode === "default") {
    delete nextModes[tabId];
  } else {
    nextModes[tabId] = mode;
  }
  tabSortModes = nextModes;
  writeJson(TAB_SORT_MODES_KEY, tabSortModes);
  notify();
}

export function resetPickerTabOrder(tabId: string) {
  ensureInitialized();
  const hasOrder = (tabOrders[tabId]?.length ?? 0) > 0;
  const hasMode = (tabSortModes[tabId] ?? "default") !== "default";
  if (!hasOrder && !hasMode) return;
  if (hasOrder) {
    const nextOrders = { ...tabOrders };
    delete nextOrders[tabId];
    tabOrders = nextOrders;
    writeJson(TAB_ORDERS_KEY, tabOrders);
    if (tabId === "favorites") {
      writeJson(FAVORITES_ORDER_KEY, []);
    }
  }
  if (hasMode) {
    const nextModes = { ...tabSortModes };
    delete nextModes[tabId];
    tabSortModes = nextModes;
    writeJson(TAB_SORT_MODES_KEY, tabSortModes);
  }
  notify();
}

export function resetAllPickerOrders() {
  ensureInitialized();
  harnessOrder = [];
  tabOrders = {};
  tabSortModes = {};
  writeJson(HARNESS_ORDER_KEY, []);
  writeJson(FAVORITES_ORDER_KEY, []);
  writeJson(TAB_ORDERS_KEY, {});
  writeJson(TAB_SORT_MODES_KEY, {});
  notify();
}
