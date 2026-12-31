import { useSyncExternalStore } from "react";

export interface AaModelScore {
  readonly iq?: number;
  readonly coding?: number;
  readonly agentic?: number;
  readonly tps?: number;
  readonly costPerTask?: number;
}

interface AaScoresPayload {
  readonly fetchedAt?: number;
  readonly bySlug?: Record<string, AaModelScore>;
}

const SHORT_DATE_SUFFIX_RE = /-(?:\d{4}|20\d{6})$/u;
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const MIN_FOCUS_REFETCH_MS = 5 * 60 * 1000;

let scoresBySlug: Record<string, AaModelScore> = {};
let lastPayloadFetchedAt: number | null = null;
let lastCheckedAt = 0;
let version = 0;
let initialized = false;
let fetchInFlight = false;
const listeners = new Set<() => void>();

function notify() {
  version += 1;
  for (const listener of listeners) {
    listener();
  }
}

function normalizeAaKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/:free$|:beta$|:extended$/u, "")
    .replace(/(\d)-(\d)/gu, "$1.$2")
    .replace(/(\d)-(\d)/gu, "$1.$2");
}

function stripSlugPrefixes(slug: string): string {
  const trimmed = slug.trim();
  const lower = trimmed.toLowerCase();
  let withoutProvider = trimmed;
  if (lower.startsWith("openrouter:") || lower.startsWith("openrouter/")) {
    withoutProvider = trimmed.slice("openrouter:".length);
  } else if (lower.startsWith("custom:")) {
    const secondColon = trimmed.indexOf(":", "custom:".length);
    if (secondColon !== -1) {
      withoutProvider = trimmed.slice(secondColon + 1);
    }
  } else {
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx !== -1 && trimmed.slice(colonIdx + 1).includes("/")) {
      withoutProvider = trimmed.slice(colonIdx + 1);
    }
  }
  const slashIdx = withoutProvider.indexOf("/");
  return slashIdx === -1 ? withoutProvider : withoutProvider.slice(slashIdx + 1);
}

async function fetchAaScores(): Promise<void> {
  if (fetchInFlight) return;
  fetchInFlight = true;
  lastCheckedAt = Date.now();
  try {
    const scoresUrl =
      typeof window !== "undefined" && window.location.protocol === "file:"
        ? "./aa-scores.json"
        : "/aa-scores.json";
    const response = await fetch(scoresUrl, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const json = (await response.json()) as AaScoresPayload;
    if (json.bySlug && typeof json.bySlug === "object") {
      const nextFetchedAt = typeof json.fetchedAt === "number" ? json.fetchedAt : null;
      if (nextFetchedAt !== null && nextFetchedAt === lastPayloadFetchedAt) {
        return;
      }
      scoresBySlug = json.bySlug;
      lastPayloadFetchedAt = nextFetchedAt;
      notify();
    }
  } catch {
    // Missing or offline; silently omit AA scores.
  } finally {
    fetchInFlight = false;
  }
}

function maybeRefetchOnActive() {
  if (document.visibilityState === "hidden") return;
  if (Date.now() - lastCheckedAt < MIN_FOCUS_REFETCH_MS) return;
  void fetchAaScores();
}

function ensureLoaded() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  void fetchAaScores();
  window.setInterval(() => {
    if (document.visibilityState === "hidden") return;
    void fetchAaScores();
  }, REFRESH_INTERVAL_MS);
  window.addEventListener("focus", maybeRefetchOnActive);
  document.addEventListener("visibilitychange", maybeRefetchOnActive);
}

function subscribe(listener: () => void): () => void {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): number {
  ensureLoaded();
  return version;
}

export function lookupAaScore(slug: string): AaModelScore | null {
  const bare = stripSlugPrefixes(slug);
  if (!bare) return null;

  const normalized = normalizeAaKey(bare);
  const exact = scoresBySlug[normalized];
  if (exact) return exact;

  const undated = normalized.replace(SHORT_DATE_SUFFIX_RE, "");
  if (undated && undated !== normalized) {
    const undatedMatch = scoresBySlug[undated];
    if (undatedMatch) return undatedMatch;
  }

  return null;
}

const EFFORT_ALIAS_MAP: Record<string, ReadonlyArray<string>> = {
  none: ["non-reasoning", "none", "minimal"],
  off: ["non-reasoning", "none", "minimal"],
  minimal: ["minimal", "non-reasoning", "low"],
  low: ["low"],
  medium: ["medium"],
  med: ["medium"],
  high: ["high"],
  xhigh: ["xhigh", "max"],
  extra: ["xhigh", "max"],
  extra_high: ["xhigh", "max"],
  "extra high": ["xhigh", "max"],
  max: ["max", "xhigh"],
  ultrathink: ["max", "xhigh"],
};

export function lookupAaScoreForEffort(
  slug: string | null | undefined,
  effortIdOrLabel: string,
): AaModelScore | null {
  if (!slug) return null;
  const bare = stripSlugPrefixes(slug);
  if (!bare) return null;
  const normalized = normalizeAaKey(bare);
  const undated = normalized.replace(SHORT_DATE_SUFFIX_RE, "");
  const bases = undated && undated !== normalized ? [normalized, undated] : [normalized];

  const effortKey = effortIdOrLabel.trim().toLowerCase();
  const suffixes = EFFORT_ALIAS_MAP[effortKey] ?? [effortKey];

  for (const base of bases) {
    for (const suffix of suffixes) {
      const hit = scoresBySlug[`${base}-${suffix}`];
      if (hit?.iq !== undefined) return hit;
    }
  }

  // Max / Extra / XHigh falls back to the model's top-level AA entry when no explicit suffix exists.
  if (
    effortKey === "max" ||
    effortKey === "extra" ||
    effortKey === "xhigh" ||
    effortKey === "extra_high" ||
    effortKey === "extra high"
  ) {
    for (const base of bases) {
      const top = scoresBySlug[base];
      const high = scoresBySlug[`${base}-high`];
      if (top?.iq !== undefined && (high?.iq === undefined || top.iq >= high.iq)) {
        return top;
      }
    }
  }

  return null;
}

const TOOLTIP_EFFORT_LEVELS: ReadonlyArray<readonly [string, string]> = [
  ["low", "Low"],
  ["medium", "Med"],
  ["high", "High"],
  ["xhigh", "XHigh"],
  ["max", "Max"],
];

export function formatAaTaskCost(costPerTask: number | undefined): string | null {
  if (costPerTask === undefined || !Number.isFinite(costPerTask) || costPerTask <= 0) {
    return null;
  }
  if (costPerTask < 0.01) return "<$0.01";
  if (costPerTask < 10) return `$${costPerTask.toFixed(2)}`;
  return `$${Number(costPerTask.toFixed(1))}`;
}

export function formatAaEffortBadge(score: AaModelScore | null | undefined): string | undefined {
  if (!score) return undefined;
  const iq = score.iq !== undefined ? `AA ${score.iq}` : null;
  const cost = formatAaTaskCost(score.costPerTask);
  if (iq && cost) return `${iq} · ${cost}`;
  return iq ?? cost ?? undefined;
}

export function formatAaEffortBreakdown(slug: string): string | null {
  const parts: string[] = [];
  let lastIq: number | null = null;
  for (const [key, label] of TOOLTIP_EFFORT_LEVELS) {
    const score = lookupAaScoreForEffort(slug, key);
    if (score?.iq === undefined) continue;
    if (key === "max" && score.iq === lastIq) continue;
    const cost = formatAaTaskCost(score.costPerTask);
    parts.push(cost ? `${label} ${score.iq} (${cost})` : `${label} ${score.iq}`);
    lastIq = score.iq;
  }
  return parts.length >= 2 ? `AA by effort: ${parts.join(" · ")}` : null;
}

const RANGE_EFFORT_KEYS = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

export function lookupAaScoreRange(slug: string): { min: number; max: number } | null {
  const scores: number[] = [];
  const top = lookupAaScore(slug);
  if (top?.iq !== undefined) scores.push(top.iq);
  for (const key of RANGE_EFFORT_KEYS) {
    const score = lookupAaScoreForEffort(slug, key);
    if (score?.iq !== undefined) scores.push(score.iq);
  }
  if (scores.length === 0) return null;
  return {
    min: Math.min(...scores),
    max: Math.max(...scores),
  };
}

export function useAaScore(slug: string): AaModelScore | null {
  useSyncExternalStore(subscribe, getSnapshot, () => 0);
  return lookupAaScore(slug);
}

export function useAaScoresVersion(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
