import { useSyncExternalStore } from "react";

export type TableBreakoutMode = "inline" | "auto" | "full";

export interface ChatWidthModSettings {
  /** Custom prose/composer max-width in rem (null = use Settings -> Chat width). */
  readonly customWidthRem: number | null;
  /** How markdown tables use horizontal canvas space outside the prose lane. */
  readonly tableMode: TableBreakoutMode;
}

export const MIN_CHAT_WIDTH_REM = 46;
export const MAX_CHAT_WIDTH_REM = 120;
export const CHAT_WIDTH_CSS_VAR = "--chat-content-max-width";

const STORAGE_KEY = "t3code:mod:chat-width:v1";

export const DEFAULT_CHAT_WIDTH_MOD_SETTINGS: ChatWidthModSettings = {
  customWidthRem: null,
  tableMode: "auto",
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSettings: ChatWidthModSettings = DEFAULT_CHAT_WIDTH_MOD_SETTINGS;

export function clampChatWidthRem(rem: number): number {
  return Math.max(MIN_CHAT_WIDTH_REM, Math.min(MAX_CHAT_WIDTH_REM, Math.round(rem)));
}

function isTableBreakoutMode(value: unknown): value is TableBreakoutMode {
  return value === "inline" || value === "auto" || value === "full";
}

function normalizeSettings(raw: unknown): ChatWidthModSettings {
  if (typeof raw !== "object" || raw === null) {
    return DEFAULT_CHAT_WIDTH_MOD_SETTINGS;
  }
  const candidate = raw as Record<string, unknown>;
  const customWidthRem =
    typeof candidate.customWidthRem === "number" && Number.isFinite(candidate.customWidthRem)
      ? clampChatWidthRem(candidate.customWidthRem)
      : null;
  const tableMode = isTableBreakoutMode(candidate.tableMode)
    ? candidate.tableMode
    : DEFAULT_CHAT_WIDTH_MOD_SETTINGS.tableMode;
  return { customWidthRem, tableMode };
}

function readSettings(): ChatWidthModSettings {
  if (typeof window === "undefined") {
    return DEFAULT_CHAT_WIDTH_MOD_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSettings;
    }
    cachedRaw = raw;
    if (raw === null) {
      cachedSettings = DEFAULT_CHAT_WIDTH_MOD_SETTINGS;
      return cachedSettings;
    }
    cachedSettings = normalizeSettings(JSON.parse(raw));
    return cachedSettings;
  } catch {
    return DEFAULT_CHAT_WIDTH_MOD_SETTINGS;
  }
}

export function applyChatWidthOverride(customWidthRem: number | null): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (customWidthRem === null) {
    root.style.removeProperty(CHAT_WIDTH_CSS_VAR);
  } else {
    root.style.setProperty(CHAT_WIDTH_CSS_VAR, `${clampChatWidthRem(customWidthRem)}rem`);
  }
}

function writeSettings(next: ChatWidthModSettings): void {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSettings = next;
  applyChatWidthOverride(next.customWidthRem);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // ignore quota/private-mode errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function updateChatWidthModSettings(patch: Partial<ChatWidthModSettings>): void {
  const current = readSettings();
  writeSettings(normalizeSettings({ ...current, ...patch }));
}

export function resetChatWidthModSettings(): void {
  writeSettings(DEFAULT_CHAT_WIDTH_MOD_SETTINGS);
}

export function isDefaultChatWidthModSettings(settings: ChatWidthModSettings): boolean {
  return (
    settings.customWidthRem === DEFAULT_CHAT_WIDTH_MOD_SETTINGS.customWidthRem &&
    settings.tableMode === DEFAULT_CHAT_WIDTH_MOD_SETTINGS.tableMode
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cachedRaw = null;
    const next = readSettings();
    applyChatWidthOverride(next.customWidthRem);
    listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getServerSnapshot(): ChatWidthModSettings {
  return DEFAULT_CHAT_WIDTH_MOD_SETTINGS;
}

export function useChatWidthModSettings(): ChatWidthModSettings {
  return useSyncExternalStore(subscribe, readSettings, getServerSnapshot);
}

// Apply any persisted width override before the first chat canvas measures its probe.
if (typeof document !== "undefined") {
  applyChatWidthOverride(readSettings().customWidthRem);
}
