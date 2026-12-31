import type { ReactNode } from "react";
import { cn } from "~/lib/utils";
import { parsePickerModelLabel } from "./formatModelRow";

const ORG_TO_LOGO: Record<string, string> = {
  anthropic: "anthropic",
  openai: "openai",
  google: "google",
  "google-vertex": "vertex",
  vertex: "vertex",
  deepseek: "deepseek",
  moonshotai: "moonshotai",
  "moonshot (kimi)": "moonshotai",
  qwen: "qwen",
  alibaba: "alibaba",
  mistral: "mistral",
  mistralai: "mistral",
  "z-ai": "z-ai",
  "z.ai (glm)": "z-ai",
  zhipuai: "zhipuai",
  minimax: "minimax",
  meta: "meta",
  "meta-llama": "meta",
  "x-ai": "xai",
  xai: "xai",
  xiaomi: "xiaomi",
  stepfun: "stepfun",
  tencent: "tencent",
  baidu: "baidu",
  baiduai: "baidu",
  upstage: "upstage",
  nvidia: "nvidia",
  amazon: "amazon",
  "amazon-bedrock": "bedrock",
  bedrock: "bedrock",
  openrouter: "openrouter",
  opencode: "opencode",
  "opencode-go": "opencode",
  "opencode-zen": "opencode",
  cohere: "cohere",
  perplexity: "perplexity",
  nousresearch: "nousresearch",
  "nous research": "nousresearch",
  ai21: "ai21",
  ibm: "ibm",
  "ibm-granite": "ibm",
  microsoft: "microsoft",
  azure: "azure",
  "aion-labs": "aion-labs",
  "aion labs": "aion-labs",
  allenai: "allenai",
  arcee: "arcee",
  "arcee-ai": "arcee",
  baseten: "baseten",
  bytedance: "bytedance",
  "bytedance-seed": "bytedance",
  cerebras: "cerebras",
  chutes: "chutes",
  deepinfra: "deepinfra",
  fireworks: "fireworks",
  "fireworks-ai": "fireworks",
  friendli: "friendli",
  "github-copilot": "github-copilot",
  groq: "groq",
  huggingface: "huggingface",
  inception: "inception",
  inclusionai: "inclusionai",
  inflection: "inflection",
  liquid: "liquid",
  lmstudio: "lmstudio",
  morph: "morph",
  nebius: "nebius",
  novita: "novita",
  ollama: "ollama",
  reka: "reka",
  rekaai: "reka",
  relace: "relace",
  sakana: "sakana",
  sambanova: "sambanova",
  scaleway: "scaleway",
  siliconflow: "siliconflow",
  synthetic: "synthetic",
  together: "togetherai",
  togetherai: "togetherai",
  venice: "venice",
  vercel: "vercel",
  wandb: "wandb",
  writer: "writer",
};

const LOGO_BRAND_COLORS: Record<string, string> = {
  anthropic: "#D97757",
  openai: "#10A37F",
  google: "#4285F4",
  vertex: "#4285F4",
  deepseek: "#7492FF",
  moonshotai: "#8B7CFF",
  qwen: "#7C6CF6",
  alibaba: "#FF6A00",
  mistral: "#FA520F",
  "z-ai": "#3B82F6",
  zhipuai: "#3B82F6",
  minimax: "#F43F5E",
  meta: "#1877F2",
  xiaomi: "#FF6900",
  stepfun: "#38BDF8",
  tencent: "#00A4FF",
  baidu: "#4E6EF2",
  upstage: "#8B5CF6",
  nvidia: "#76B900",
  amazon: "#FF9900",
  bedrock: "#FF9900",
  openrouter: "#6366F1",
  opencode: "#E2E8F0",
  cohere: "#4EA885",
  perplexity: "#20B8CD",
  nousresearch: "#A78BFA",
  ai21: "#EC4899",
  ibm: "#3B82F6",
  microsoft: "#00A4EF",
  azure: "#0089D6",
  "aion-labs": "#818CF8",
  allenai: "#F472B6",
  arcee: "#34D399",
  baseten: "#4ADE80",
  bytedance: "#38BDF8",
  cerebras: "#F97316",
  chutes: "#A78BFA",
  deepinfra: "#60A5FA",
  fireworks: "#F97316",
  friendli: "#38BDF8",
  "github-copilot": "#A78BFA",
  groq: "#F55036",
  huggingface: "#FFD21E",
  inception: "#38BDF8",
  inclusionai: "#60A5FA",
  inflection: "#34D399",
  liquid: "#38BDF8",
  lmstudio: "#818CF8",
  morph: "#A855F7",
  nebius: "#60A5FA",
  novita: "#A78BFA",
  reka: "#F472B6",
  relace: "#34D399",
  sakana: "#F43F5E",
  sambanova: "#FB923C",
  scaleway: "#A855F7",
  siliconflow: "#818CF8",
  synthetic: "#22D3EE",
  togetherai: "#60A5FA",
  venice: "#F43F5E",
  wandb: "#FFBE00",
  writer: "#A78BFA",
};

const MONOGRAM_PALETTE = [
  "#60A5FA",
  "#34D399",
  "#F472B6",
  "#A78BFA",
  "#FB923C",
  "#22D3EE",
  "#FBBF24",
  "#818CF8",
] as const;

function hashColor(label: string): string {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) | 0;
  }
  return MONOGRAM_PALETTE[Math.abs(hash) % MONOGRAM_PALETTE.length]!;
}

function monogramLetters(label: string): string {
  const words = label
    .trim()
    .split(/[\s\-_/]+/u)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
  }
  const clean = (words[0] ?? "").replace(/[^a-zA-Z0-9]/gu, "");
  return clean.slice(0, 2).toUpperCase() || "?";
}

export function resolveLabLogoKey(orgOrLab: string | null | undefined): string | null {
  if (!orgOrLab) return null;
  return ORG_TO_LOGO[orgOrLab.trim().toLowerCase()] ?? null;
}

export function extractOrgFromModelSlug(modelSlug: string | null | undefined): string | null {
  if (!modelSlug) return null;
  const trimmed = modelSlug.trim();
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
  if (slashIdx <= 0) return null;
  return withoutProvider.slice(0, slashIdx).trim();
}

export function formatCompactTriggerModelLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return label;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("openrouter:") || lower.startsWith("openrouter/")) {
    const bare = trimmed.slice("openrouter:".length);
    const slashIdx = bare.indexOf("/");
    return slashIdx > 0 ? bare.slice(slashIdx + 1) : bare;
  }
  return parsePickerModelLabel(trimmed).primary;
}

export function LabIcon(props: {
  readonly orgOrLab: string | null | undefined;
  readonly className?: string;
}) {
  const raw = props.orgOrLab?.trim();
  if (!raw) return null;
  const key = resolveLabLogoKey(raw);
  if (!key) {
    if (raw.toLowerCase() === "other") return null;
    const color = hashColor(raw.toLowerCase());
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xs text-5xs font-bold leading-none tracking-tighter",
          props.className,
        )}
        style={{
          color,
          backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`,
        }}
      >
        {monogramLetters(raw)}
      </span>
    );
  }
  const logoBase =
    typeof window !== "undefined" && window.location.protocol === "file:" ? "./" : "/";
  const maskUrl = `url("${logoBase}lab-logos/${key}.svg")`;
  const color = LOGO_BRAND_COLORS[key];
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0 bg-current", props.className)}
      style={{
        ...(color ? { color } : {}),
        maskImage: maskUrl,
        WebkitMaskImage: maskUrl,
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
        maskSize: "contain",
        WebkitMaskSize: "contain",
      }}
    />
  );
}

/** Renders the colored lab logo as the primary icon with the harness icon in a small translucent bottom-right pill. */
export function HarnessModelIcon(props: {
  readonly modelSlug: string | null | undefined;
  readonly children: ReactNode;
  readonly compact?: boolean;
}) {
  const org = extractOrgFromModelSlug(props.modelSlug);
  const logoKey = resolveLabLogoKey(org);
  if (!logoKey) {
    return props.children;
  }
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-visible">
      <LabIcon orgOrLab={org} className={props.compact ? "size-3.5" : "size-4"} />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-1 -bottom-0.5 z-40 flex items-center justify-center rounded-sm bg-background/65 px-px backdrop-blur-xs",
          props.compact ? "h-2" : "h-2.5",
        )}
      >
        <span className="inline-flex origin-center scale-[0.6] items-center justify-center">
          {props.children}
        </span>
      </span>
    </span>
  );
}
