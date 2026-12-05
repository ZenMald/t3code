import { useSyncExternalStore } from "react";
import {
  isSeasonalThemePreference,
  resolveEffectiveSeasonalTheme,
  type SeasonalThemeDefinition,
  type SeasonalThemePreference,
} from "./registry";

const PREF_STORAGE_KEY = "t3code:mod:seasonal-theme";
const TUNING_STORAGE_KEY = "t3code:mod:seasonal-theme-tuning";

export const DEFAULT_SEASONAL_THEME_PREFERENCE: SeasonalThemePreference = "auto";

export interface SeasonalThemeTuning {
  readonly intensity: number;
  readonly density: number;
  readonly bandHeight: number;
  readonly speed: number;
  readonly showGround: boolean;
  readonly showCap: boolean;
  readonly showCorners: boolean;
  readonly showQuickButton: boolean;
}

export const DEFAULT_SEASONAL_THEME_TUNING: SeasonalThemeTuning = {
  intensity: 1,
  density: 1,
  bandHeight: 340,
  speed: 1,
  showGround: true,
  showCap: true,
  showCorners: true,
  showQuickButton: true,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeTuning(raw: unknown): SeasonalThemeTuning {
  if (raw === null || typeof raw !== "object") {
    return DEFAULT_SEASONAL_THEME_TUNING;
  }
  const obj = raw as Record<string, unknown>;
  return {
    intensity:
      typeof obj.intensity === "number" && Number.isFinite(obj.intensity)
        ? clamp(Math.round(obj.intensity * 100) / 100, 0.25, 1.75)
        : DEFAULT_SEASONAL_THEME_TUNING.intensity,
    density:
      typeof obj.density === "number" && Number.isFinite(obj.density)
        ? clamp(Math.round(obj.density * 100) / 100, 0.25, 2)
        : DEFAULT_SEASONAL_THEME_TUNING.density,
    bandHeight:
      typeof obj.bandHeight === "number" && Number.isFinite(obj.bandHeight)
        ? clamp(Math.round(obj.bandHeight), 160, 480)
        : DEFAULT_SEASONAL_THEME_TUNING.bandHeight,
    speed:
      typeof obj.speed === "number" && Number.isFinite(obj.speed)
        ? clamp(Math.round(obj.speed * 100) / 100, 0.25, 2)
        : DEFAULT_SEASONAL_THEME_TUNING.speed,
    showGround:
      typeof obj.showGround === "boolean"
        ? obj.showGround
        : DEFAULT_SEASONAL_THEME_TUNING.showGround,
    showCap: typeof obj.showCap === "boolean" ? obj.showCap : DEFAULT_SEASONAL_THEME_TUNING.showCap,
    showCorners:
      typeof obj.showCorners === "boolean"
        ? obj.showCorners
        : DEFAULT_SEASONAL_THEME_TUNING.showCorners,
    showQuickButton:
      typeof obj.showQuickButton === "boolean"
        ? obj.showQuickButton
        : DEFAULT_SEASONAL_THEME_TUNING.showQuickButton,
  };
}

export function isDefaultSeasonalThemeTuning(tuning: SeasonalThemeTuning): boolean {
  return (
    tuning.intensity === DEFAULT_SEASONAL_THEME_TUNING.intensity &&
    tuning.density === DEFAULT_SEASONAL_THEME_TUNING.density &&
    tuning.bandHeight === DEFAULT_SEASONAL_THEME_TUNING.bandHeight &&
    tuning.speed === DEFAULT_SEASONAL_THEME_TUNING.speed &&
    tuning.showGround === DEFAULT_SEASONAL_THEME_TUNING.showGround &&
    tuning.showCap === DEFAULT_SEASONAL_THEME_TUNING.showCap &&
    tuning.showCorners === DEFAULT_SEASONAL_THEME_TUNING.showCorners
  );
}

let listeners: Array<() => void> = [];
let removeStorageListener: (() => void) | null = null;
let cachedTuningRaw: string | null | undefined;
let cachedTuning: SeasonalThemeTuning = DEFAULT_SEASONAL_THEME_TUNING;

function emitChange(): void {
  for (const listener of listeners) listener();
}

function readSeasonalThemePreference(): SeasonalThemePreference {
  if (typeof window === "undefined") return DEFAULT_SEASONAL_THEME_PREFERENCE;
  try {
    const raw = window.localStorage.getItem(PREF_STORAGE_KEY);
    if (raw !== null && isSeasonalThemePreference(raw)) {
      return raw;
    }
  } catch {
    return DEFAULT_SEASONAL_THEME_PREFERENCE;
  }
  return DEFAULT_SEASONAL_THEME_PREFERENCE;
}

function readSeasonalThemeTuning(): SeasonalThemeTuning {
  if (typeof window === "undefined") return DEFAULT_SEASONAL_THEME_TUNING;
  try {
    const raw = window.localStorage.getItem(TUNING_STORAGE_KEY);
    if (raw === cachedTuningRaw) {
      return cachedTuning;
    }
    cachedTuningRaw = raw;
    if (raw === null) {
      cachedTuning = DEFAULT_SEASONAL_THEME_TUNING;
      return cachedTuning;
    }
    cachedTuning = normalizeTuning(JSON.parse(raw));
    return cachedTuning;
  } catch {
    return DEFAULT_SEASONAL_THEME_TUNING;
  }
}

export function setSeasonalThemePreference(next: SeasonalThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREF_STORAGE_KEY, next);
  } catch {
    // Ignore storage write failures in restricted contexts.
  }
  emitChange();
}

export function updateSeasonalThemeTuning(patch: Partial<SeasonalThemeTuning>): void {
  if (typeof window === "undefined") return;
  const next = normalizeTuning({ ...readSeasonalThemeTuning(), ...patch });
  const serialized = JSON.stringify(next);
  cachedTuningRaw = serialized;
  cachedTuning = next;
  try {
    window.localStorage.setItem(TUNING_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write failures in restricted contexts.
  }
  emitChange();
}

export function resetSeasonalThemeTuning(): void {
  if (typeof window === "undefined") return;
  cachedTuningRaw = null;
  cachedTuning = DEFAULT_SEASONAL_THEME_TUNING;
  try {
    window.localStorage.removeItem(TUNING_STORAGE_KEY);
  } catch {
    // Ignore storage write failures in restricted contexts.
  }
  emitChange();
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === PREF_STORAGE_KEY || event.key === TUNING_STORAGE_KEY || event.key === null) {
    cachedTuningRaw = undefined;
    emitChange();
  }
}

function subscribe(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  listeners.push(listener);

  if (!removeStorageListener) {
    window.addEventListener("storage", handleStorageEvent);
    removeStorageListener = () => {
      window.removeEventListener("storage", handleStorageEvent);
    };
  }

  return () => {
    listeners = listeners.filter((candidate) => candidate !== listener);
    if (listeners.length === 0) {
      removeStorageListener?.();
      removeStorageListener = null;
    }
  };
}

function getServerPreferenceSnapshot(): SeasonalThemePreference {
  return DEFAULT_SEASONAL_THEME_PREFERENCE;
}

function getServerTuningSnapshot(): SeasonalThemeTuning {
  return DEFAULT_SEASONAL_THEME_TUNING;
}

export function useSeasonalThemePreference(): SeasonalThemePreference {
  return useSyncExternalStore(subscribe, readSeasonalThemePreference, getServerPreferenceSnapshot);
}

export function useSeasonalThemeTuning(): SeasonalThemeTuning {
  return useSyncExternalStore(subscribe, readSeasonalThemeTuning, getServerTuningSnapshot);
}

export function useResolvedSeasonalTheme(): SeasonalThemeDefinition | null {
  const preference = useSeasonalThemePreference();
  return resolveEffectiveSeasonalTheme(preference);
}
