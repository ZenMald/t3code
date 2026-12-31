import { lookupAaScore } from "../model-picker-meta/aaScores";
import {
  lookupOpenRouterModelMeta,
  type OpenRouterModelMeta,
} from "../model-picker-meta/openrouterCatalog";

export type OpenRouterPriceTier = "all" | "free" | "budget" | "mid" | "frontier";
export type OpenRouterSortMode = "default" | "smartest" | "fastest" | "newest" | "cheapest";

export interface HermesOpenRouterFilterState {
  readonly priceTier: OpenRouterPriceTier;
  readonly fastOnly: boolean;
  readonly reasoningOnly: boolean;
  readonly sortBy: OpenRouterSortMode;
}

export const DEFAULT_HERMES_FILTER_STATE: HermesOpenRouterFilterState = {
  priceTier: "all",
  fastOnly: false,
  reasoningOnly: false,
  sortBy: "default",
};

const HERMES_OPENROUTER_PREFIX = "openrouter:";
const OPENCODE_OPENROUTER_PREFIX = "openrouter/";
const FAST_MODEL_RE =
  /(?:^|[-_/])(?:flash|flashx|mini|haiku|nano|lite|fast|lightning|turbo|air|ultraspeed|small|swift|instant)(?:[-_/.:]|$)/iu;

const LAB_DISPLAY_NAMES: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  deepseek: "DeepSeek",
  moonshotai: "Moonshot (Kimi)",
  qwen: "Qwen",
  mistralai: "Mistral",
  "z-ai": "Z.ai (GLM)",
  minimax: "MiniMax",
  meta: "Meta",
  "meta-llama": "Meta",
  "x-ai": "xAI",
  xiaomi: "Xiaomi",
  stepfun: "StepFun",
  tencent: "Tencent",
  baidu: "Baidu",
  upstage: "Upstage",
  nvidia: "Nvidia",
  amazon: "Amazon",
  sakana: "Sakana",
  cohere: "Cohere",
  perplexity: "Perplexity",
  openrouter: "OpenRouter",
  opencode: "OpenCode",
  nousresearch: "Nous Research",
  ai21: "AI21",
  allenai: "AllenAI",
  arcee: "Arcee",
  "arcee-ai": "Arcee",
  baiduai: "Baidu",
  bytedance: "ByteDance",
  "bytedance-seed": "ByteDance",
  ibm: "IBM",
  "ibm-granite": "IBM",
  inception: "Inception",
  inclusionai: "InclusionAI",
  inflection: "Inflection",
  liquid: "Liquid",
  microsoft: "Microsoft",
  morph: "Morph",
  rekaai: "Reka",
  relace: "Relace",
  switchpoint: "Switchpoint",
  thedrummer: "TheDrummer",
  thinkingmachines: "Thinking Machines",
};

const LAB_PRIORITY: ReadonlyArray<string> = [
  "Anthropic",
  "OpenAI",
  "Google",
  "DeepSeek",
  "Moonshot (Kimi)",
  "Qwen",
  "Mistral",
  "Z.ai (GLM)",
  "MiniMax",
  "Meta",
  "xAI",
  "Xiaomi",
  "StepFun",
  "Tencent",
  "Baidu",
  "Upstage",
  "Nvidia",
  "Amazon",
  "Sakana",
  "OpenRouter",
  "OpenCode",
];

const LAB_PRIORITY_INDEX = new Map(LAB_PRIORITY.map((lab, idx) => [lab, idx]));

export function hasActiveHermesFilter(state: HermesOpenRouterFilterState): boolean {
  return (
    state.priceTier !== "all" || state.fastOnly || state.reasoningOnly || state.sortBy !== "default"
  );
}

export function extractLabName(slug: string): string {
  const lower = slug.toLowerCase();
  const cleaned =
    lower.startsWith(HERMES_OPENROUTER_PREFIX) || lower.startsWith(OPENCODE_OPENROUTER_PREFIX)
      ? slug.slice(HERMES_OPENROUTER_PREFIX.length)
      : slug;
  const slashIdx = cleaned.indexOf("/");
  if (slashIdx <= 0) {
    // oxlint-disable-next-line t3code/no-untranslated-copy -- personal mod, English only
    return "Other";
  }
  const org = cleaned.slice(0, slashIdx).trim().toLowerCase();
  const known = LAB_DISPLAY_NAMES[org];
  if (known) return known;
  return org
    .split(/[-_]+/u)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function compareLabNames(a: string, b: string): number {
  if (a === "Other" && b !== "Other") return 1;
  if (b === "Other" && a !== "Other") return -1;
  const idxA = LAB_PRIORITY_INDEX.get(a);
  const idxB = LAB_PRIORITY_INDEX.get(b);
  if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
  if (idxA !== undefined) return -1;
  if (idxB !== undefined) return 1;
  return a.localeCompare(b);
}

export function matchesHermesFilter(
  slug: string,
  state: HermesOpenRouterFilterState,
  meta: OpenRouterModelMeta | null = lookupOpenRouterModelMeta(slug),
): boolean {
  if (state.priceTier !== "all") {
    if (!meta || meta.promptPerM === null) return false;
    const prompt = meta.promptPerM;
    const completion = meta.completionPerM ?? prompt;
    if (state.priceTier === "free") {
      if (prompt !== 0 || completion !== 0) return false;
    } else if (state.priceTier === "budget") {
      if (prompt <= 0 || prompt > 0.5) return false;
    } else if (state.priceTier === "mid") {
      if (prompt <= 0.5 || prompt > 3) return false;
    } else if (state.priceTier === "frontier") {
      if (prompt <= 3) return false;
    }
  }

  if (state.fastOnly && !FAST_MODEL_RE.test(slug)) {
    return false;
  }

  if (state.reasoningOnly && meta?.supportsReasoning !== true) {
    return false;
  }

  return true;
}

export function sortHermesModels<T extends { readonly slug: string }>(
  models: ReadonlyArray<T>,
  sortBy: OpenRouterSortMode,
): Array<T> {
  const copy = [...models];
  if (sortBy === "smartest") {
    copy.sort((a, b) => {
      const iqA = lookupAaScore(a.slug)?.iq ?? -1;
      const iqB = lookupAaScore(b.slug)?.iq ?? -1;
      return iqB - iqA;
    });
  } else if (sortBy === "fastest") {
    copy.sort((a, b) => {
      const tpsA = lookupAaScore(a.slug)?.tps ?? -1;
      const tpsB = lookupAaScore(b.slug)?.tps ?? -1;
      return tpsB - tpsA;
    });
  } else if (sortBy === "newest") {
    copy.sort((a, b) => {
      const createdA = lookupOpenRouterModelMeta(a.slug)?.created ?? 0;
      const createdB = lookupOpenRouterModelMeta(b.slug)?.created ?? 0;
      return createdB - createdA;
    });
  } else if (sortBy === "cheapest") {
    copy.sort((a, b) => {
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
      return costA - costB;
    });
  }
  return copy;
}
