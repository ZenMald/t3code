import { formatAaEffortBreakdown, formatAaTaskCost, type AaModelScore } from "./aaScores";
import type { OpenRouterModelMeta } from "./openrouterCatalog";

export interface ParsedPickerLabel {
  readonly primary: string;
  readonly org: string | null;
  readonly fullLabel: string;
}

const PROVIDER_PREFIX_RE = /^(?:openrouter|hermes|anthropic|openai|google|nous)\s*[·•|]\s*/iu;

export function parsePickerModelLabel(displayName: string): ParsedPickerLabel {
  const fullLabel = displayName.trim();
  const withoutProvider = fullLabel.replace(PROVIDER_PREFIX_RE, "").trim() || fullLabel;
  const slashIdx = withoutProvider.indexOf("/");
  if (slashIdx > 0 && slashIdx < withoutProvider.length - 1) {
    const org = withoutProvider.slice(0, slashIdx).trim();
    const modelPart = withoutProvider.slice(slashIdx + 1).trim();
    if (org && modelPart && !org.includes(" ")) {
      return {
        primary: modelPart,
        org,
        fullLabel,
      };
    }
  }
  return {
    primary: withoutProvider,
    org: null,
    fullLabel,
  };
}

function formatDollarAmount(usdPerM: number): string {
  if (usdPerM === 0) return "$0";
  if (usdPerM >= 10) {
    return `$${Number(usdPerM.toFixed(1))}`;
  }
  if (usdPerM >= 1) {
    return `$${Number(usdPerM.toFixed(2))}`;
  }
  if (usdPerM >= 0.01) {
    return `$${Number(usdPerM.toFixed(2))}`;
  }
  return `$${Number(usdPerM.toFixed(3))}`;
}

export function formatModelCost(meta: OpenRouterModelMeta | null): string | null {
  if (!meta) return null;
  const { promptPerM, completionPerM } = meta;
  if (promptPerM === null && completionPerM === null) return null;
  // oxlint-disable-next-line t3code/no-untranslated-copy -- personal mod, English only
  if (promptPerM === 0 && completionPerM === 0) return "Free";
  if (promptPerM !== null && completionPerM !== null) {
    return `${formatDollarAmount(promptPerM)}/${formatDollarAmount(completionPerM)}`;
  }
  if (promptPerM !== null) return `${formatDollarAmount(promptPerM)} in`;
  return `${formatDollarAmount(completionPerM!)} out`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatReleaseDateShort(createdSec: number | null): string | null {
  if (!createdSec || !Number.isFinite(createdSec)) return null;
  const date = new Date(createdSec * 1000);
  const year = date.getUTCFullYear();
  if (year < 2020 || year > 2100) return null;
  const month = SHORT_MONTHS[date.getUTCMonth()];
  const shortYear = String(year).slice(-2);
  return `${month} '${shortYear}`;
}

export function formatReleaseDateIso(createdSec: number | null): string | null {
  if (!createdSec || !Number.isFinite(createdSec)) return null;
  const date = new Date(createdSec * 1000);
  const year = date.getUTCFullYear();
  if (year < 2020 || year > 2100) return null;
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatContextLength(tokens: number | null): string | null {
  if (!tokens || !Number.isFinite(tokens) || tokens <= 0) return null;
  if (tokens >= 1_000_000) {
    return `${Number((tokens / 1_000_000).toFixed(1))}M ctx`;
  }
  return `${Math.round(tokens / 1_000)}k ctx`;
}

export function buildModelTooltip(
  fullLabel: string,
  meta: OpenRouterModelMeta | null,
  aa: AaModelScore | null = null,
  slug?: string,
): string {
  const lines = [fullLabel];
  if (meta) {
    const detailParts: string[] = [];
    const cost = formatModelCost(meta);
    if (cost) detailParts.push(cost === "Free" ? "Free" : `${cost} per 1M in/out`);
    const ctx = formatContextLength(meta.contextLength);
    if (ctx) detailParts.push(ctx);
    const iso = formatReleaseDateIso(meta.created);
    if (iso) detailParts.push(`Released ${iso}`);
    if (detailParts.length > 0) {
      lines.push(detailParts.join(" · "));
    }
  }
  if (aa) {
    const aaParts: string[] = [];
    if (aa.iq !== undefined) aaParts.push(`AA Intelligence ${aa.iq}`);
    if (aa.coding !== undefined) aaParts.push(`Coding ${aa.coding}`);
    if (aa.agentic !== undefined) aaParts.push(`Agentic ${aa.agentic}`);
    const taskCost = formatAaTaskCost(aa.costPerTask);
    if (taskCost) aaParts.push(`${taskCost}/task`);
    if (aaParts.length > 0) {
      lines.push(aaParts.join(" · "));
    }
  }
  if (slug) {
    const effortLine = formatAaEffortBreakdown(slug);
    if (effortLine) {
      lines.push(effortLine);
    }
  }
  return lines.join("\n");
}
