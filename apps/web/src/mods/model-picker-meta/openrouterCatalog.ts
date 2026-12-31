import { useSyncExternalStore } from "react";

export interface OpenRouterModelMeta {
  readonly id: string;
  readonly promptPerM: number | null;
  readonly completionPerM: number | null;
  readonly created: number | null;
  readonly contextLength: number | null;
  readonly toolCapable?: boolean;
  readonly supportsReasoning?: boolean;
}

interface CachedCatalog {
  readonly fetchedAt: number;
  readonly byId: Record<string, OpenRouterModelMeta>;
}

const STORAGE_KEY = "t3mod:openrouter-model-meta:v3";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const VARIANT_SUFFIX_RE = /:(?:batch|tee|nitro|floor|online|exacto)$/iu;
const ISO_DATE_SNAPSHOT_RE = /-20\d{6}$/u;

let catalogById: Record<string, OpenRouterModelMeta> = {};
let byShortSlug: Map<string, OpenRouterModelMeta> = new Map();
let liveToolModels: ReadonlyArray<OpenRouterModelMeta> = [];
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

function normalizeModelKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/:free$|:beta$|:extended$/u, "")
    .replace(/(\d)-(\d)/gu, "$1.$2");
}

function rebuildIndexes(byId: Record<string, OpenRouterModelMeta>) {
  catalogById = byId;
  const nextShort = new Map<string, OpenRouterModelMeta>();
  for (const entry of Object.values(byId)) {
    const slashIdx = entry.id.indexOf("/");
    if (slashIdx === -1) continue;
    const bare = entry.id.slice(slashIdx + 1);
    const bareLower = bare.toLowerCase();
    const bareNorm = normalizeModelKey(bare);
    if (!nextShort.has(bareLower)) {
      nextShort.set(bareLower, entry);
    }
    if (!nextShort.has(bareNorm)) {
      nextShort.set(bareNorm, entry);
    }
  }
  byShortSlug = nextShort;

  const toolCandidates: OpenRouterModelMeta[] = [];
  for (const entry of Object.values(byId)) {
    if (!entry.toolCapable) continue;
    if (entry.id.startsWith("~")) continue;
    if (VARIANT_SUFFIX_RE.test(entry.id)) continue;
    if (ISO_DATE_SNAPSHOT_RE.test(entry.id)) {
      const undatedLower = entry.id.replace(ISO_DATE_SNAPSHOT_RE, "").toLowerCase();
      if (byId[undatedLower]) continue;
    }
    toolCandidates.push(entry);
  }
  toolCandidates.sort((a, b) => {
    const createdDiff = (b.created ?? 0) - (a.created ?? 0);
    return createdDiff !== 0 ? createdDiff : a.id.localeCompare(b.id);
  });
  liveToolModels = toolCandidates;
}

function parsePerMillion(raw: unknown): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed * 1_000_000;
}

function loadFromStorage(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<CachedCatalog>;
    if (
      typeof parsed.fetchedAt !== "number" ||
      typeof parsed.byId !== "object" ||
      parsed.byId === null
    ) {
      return false;
    }
    rebuildIndexes(parsed.byId);
    return Date.now() - parsed.fetchedAt < CACHE_TTL_MS;
  } catch {
    return false;
  }
}

function saveToStorage(byId: Record<string, OpenRouterModelMeta>) {
  try {
    const payload: CachedCatalog = { fetchedAt: Date.now(), byId };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

async function fetchOpenRouterCatalog(): Promise<void> {
  if (fetchInFlight) return;
  fetchInFlight = true;
  try {
    const response = await fetch(OPENROUTER_MODELS_URL, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const json = (await response.json()) as { data?: ReadonlyArray<Record<string, unknown>> };
    if (!Array.isArray(json.data)) return;

    const nextById: Record<string, OpenRouterModelMeta> = {};
    for (const item of json.data) {
      const id = typeof item.id === "string" ? item.id.trim() : "";
      if (!id) continue;
      const pricing =
        typeof item.pricing === "object" && item.pricing !== null
          ? (item.pricing as Record<string, unknown>)
          : null;
      const created =
        typeof item.created === "number" && Number.isFinite(item.created) && item.created > 0
          ? item.created
          : null;
      const contextLength =
        typeof item.context_length === "number" &&
        Number.isFinite(item.context_length) &&
        item.context_length > 0
          ? item.context_length
          : null;

      const supportedParams = Array.isArray(item.supported_parameters)
        ? item.supported_parameters
        : null;
      const supportsTools = supportedParams !== null && supportedParams.includes("tools");
      const supportsReasoning =
        supportedParams !== null &&
        (supportedParams.includes("reasoning") || supportedParams.includes("include_reasoning"));
      const arch =
        typeof item.architecture === "object" && item.architecture !== null
          ? (item.architecture as Record<string, unknown>)
          : null;
      const outputModalities =
        arch && Array.isArray(arch.output_modalities) ? arch.output_modalities : null;
      const outputsText = outputModalities === null || outputModalities.includes("text");

      nextById[id.toLowerCase()] = {
        id,
        promptPerM: pricing ? parsePerMillion(pricing.prompt) : null,
        completionPerM: pricing ? parsePerMillion(pricing.completion) : null,
        created,
        contextLength,
        toolCapable: supportsTools && outputsText,
        supportsReasoning,
      };
    }

    if (Object.keys(nextById).length > 0) {
      rebuildIndexes(nextById);
      saveToStorage(nextById);
      notify();
    }
  } catch {
    // Offline or blocked; silently fall back to cached/empty metadata.
  } finally {
    fetchInFlight = false;
  }
}

function ensureCatalogLoaded() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const fresh = loadFromStorage();
  if (!fresh) {
    void fetchOpenRouterCatalog();
  }
}

function subscribe(listener: () => void): () => void {
  ensureCatalogLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): number {
  ensureCatalogLoaded();
  return version;
}

function stripProviderPrefix(slug: string): string {
  const trimmed = slug.trim();
  // Hermes ACP uses `openrouter:org/model`, OpenCode uses `openrouter/org/model`.
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("openrouter:") || lower.startsWith("openrouter/")) {
    return trimmed.slice("openrouter:".length);
  }
  if (lower.startsWith("custom:")) {
    const secondColon = trimmed.indexOf(":", "custom:".length);
    if (secondColon !== -1) {
      return trimmed.slice(secondColon + 1);
    }
  }
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx !== -1 && trimmed.slice(colonIdx + 1).includes("/")) {
    return trimmed.slice(colonIdx + 1);
  }
  return trimmed;
}

export function lookupOpenRouterModelMeta(slug: string): OpenRouterModelMeta | null {
  const cleaned = stripProviderPrefix(slug);
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  const exact = catalogById[lower];
  if (exact) return exact;

  const normalized = normalizeModelKey(cleaned);
  const exactNormalized = catalogById[normalized];
  if (exactNormalized) return exactNormalized;

  const slashIdx = cleaned.indexOf("/");
  const bare = slashIdx === -1 ? cleaned : cleaned.slice(slashIdx + 1);
  return byShortSlug.get(bare.toLowerCase()) ?? byShortSlug.get(normalizeModelKey(bare)) ?? null;
}

export function useOpenRouterModelMeta(slug: string): OpenRouterModelMeta | null {
  useSyncExternalStore(subscribe, getSnapshot, () => 0);
  return lookupOpenRouterModelMeta(slug);
}

export function useOpenRouterLiveToolModels(): ReadonlyArray<OpenRouterModelMeta> {
  useSyncExternalStore(subscribe, getSnapshot, () => 0);
  return liveToolModels;
}
