// oxlint-disable t3code/no-untranslated-copy -- agy settings.json stores English model/effort labels verbatim
import type { ServerProviderModel } from "@t3tools/contracts";

export const PLANNER_CONFIG_KEY = "orchestratorPlanner";
export const EXECUTOR_CONFIG_KEY = "orchestratorExecutor";

export type OrchestratorRole = "planner" | "executor";

export interface OrchestratorEffortOption {
  readonly id: string;
  readonly label: string;
}

export interface OrchestratorModelOption {
  readonly id: string;
  readonly name: string;
  readonly efforts: ReadonlyArray<OrchestratorEffortOption>;
  readonly defaultEffortLabel: string | undefined;
}

export interface ParsedOrchestratorChoice {
  readonly name: string;
  readonly effortLabel: string | undefined;
}

const FOUR_LEVELS: ReadonlyArray<OrchestratorEffortOption> = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "xhigh", label: "Extra High" },
];

const THREE_LEVELS: ReadonlyArray<OrchestratorEffortOption> = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

const TWO_LEVELS: ReadonlyArray<OrchestratorEffortOption> = [
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

const FALLBACK_MODELS: Record<OrchestratorRole, ReadonlyArray<OrchestratorModelOption>> = {
  planner: [
    {
      id: "gemini-4-neon",
      name: "Gemini Neon",
      efforts: FOUR_LEVELS,
      defaultEffortLabel: "Medium",
    },
    {
      id: "gemini-4-carbon",
      name: "Gemini Carbon",
      efforts: THREE_LEVELS,
      defaultEffortLabel: "High",
    },
    {
      id: "claude-opus-5-5",
      name: "Claude Opus 5.5",
      efforts: TWO_LEVELS,
      defaultEffortLabel: "Medium",
    },
  ],
  executor: [
    {
      id: "gemini-4-neon",
      name: "Gemini Neon",
      efforts: FOUR_LEVELS,
      defaultEffortLabel: "Medium",
    },
    {
      id: "gemini-helium",
      name: "Gemini Helium",
      efforts: FOUR_LEVELS,
      defaultEffortLabel: "High",
    },
    {
      id: "gemini-4-hydrogen",
      name: "Gemini Hydrogen",
      efforts: FOUR_LEVELS,
      defaultEffortLabel: "Medium",
    },
    {
      id: "claude-sonnet-5-5",
      name: "Claude Sonnet 5.5",
      efforts: TWO_LEVELS,
      defaultEffortLabel: "Medium",
    },
  ],
};

const ROLE_PRIORITY: Record<OrchestratorRole, ReadonlyArray<RegExp>> = {
  planner: [/neon/i, /carbon/i, /opus/i],
  executor: [/neon/i, /helium/i, /hydrogen/i, /sonnet/i],
};

const FAMILY_FALLBACK_EFFORTS: ReadonlyArray<{
  readonly match: RegExp;
  readonly efforts: ReadonlyArray<OrchestratorEffortOption>;
  readonly defaultEffortLabel: string;
}> = [
  { match: /\b(neon|helium|hydrogen)\b/i, efforts: FOUR_LEVELS, defaultEffortLabel: "High" },
  { match: /\b(carbon|argon)\b/i, efforts: THREE_LEVELS, defaultEffortLabel: "High" },
  { match: /\b(opus|sonnet)\b/i, efforts: TWO_LEVELS, defaultEffortLabel: "Medium" },
];

function stripTrailingEffort(name: string): ParsedOrchestratorChoice {
  const match = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(name.trim());
  if (!match) return { name: name.trim(), effortLabel: undefined };
  const base = match[1]?.trim() ?? "";
  const effort = match[2]?.trim() ?? "";
  if (!base || !effort) return { name: name.trim(), effortLabel: undefined };
  return { name: base, effortLabel: effort };
}

export function parseOrchestratorChoice(
  value: string | undefined,
): ParsedOrchestratorChoice | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  return stripTrailingEffort(trimmed);
}

export function formatOrchestratorChoice(name: string, effortLabel?: string): string {
  const cleanName = name.trim();
  const cleanEffort = effortLabel?.trim();
  if (!cleanName) return "";
  return cleanEffort ? `${cleanName} (${cleanEffort})` : cleanName;
}

export function isSameModelName(left: string, right: string): boolean {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replaceAll(/\bgemini\s+4\s+/g, "gemini ")
      .replaceAll(/\s+/g, " ")
      .trim();
  return normalize(left) === normalize(right);
}

export function isSameEffortLabel(left: string | undefined, right: string | undefined): boolean {
  if (!left && !right) return true;
  if (!left || !right) return false;
  const normalize = (value: string) => {
    const lowered = value.toLowerCase().trim();
    if (lowered === "extra" || lowered === "extra high" || lowered === "xhigh") return "xhigh";
    return lowered;
  };
  return normalize(left) === normalize(right);
}

function readLiveEfforts(model: ServerProviderModel): {
  readonly efforts: ReadonlyArray<OrchestratorEffortOption>;
  readonly defaultEffortLabel: string | undefined;
} {
  const descriptor = model.capabilities?.optionDescriptors?.find(
    (option) =>
      option.type === "select" && (option.role === "reasoning" || option.id === "thought_level"),
  );
  if (descriptor?.type === "select" && descriptor.options.length > 0) {
    const efforts = descriptor.options.map((choice) => ({
      id: choice.id,
      label: choice.label,
    }));
    const current = descriptor.currentValue
      ? efforts.find((choice) => choice.id === descriptor.currentValue)?.label
      : undefined;
    return { efforts, defaultEffortLabel: current ?? efforts[0]?.label };
  }
  const family = FAMILY_FALLBACK_EFFORTS.find((entry) => entry.match.test(model.name));
  if (family) {
    return {
      efforts: family.efforts,
      defaultEffortLabel: family.defaultEffortLabel,
    };
  }
  return { efforts: [], defaultEffortLabel: undefined };
}

function priorityIndex(role: OrchestratorRole, name: string): number {
  const index = ROLE_PRIORITY[role].findIndex((pattern) => pattern.test(name));
  return index === -1 ? ROLE_PRIORITY[role].length : index;
}

export function buildOrchestratorModelOptions(
  role: OrchestratorRole,
  liveModels: ReadonlyArray<ServerProviderModel> | undefined,
): {
  readonly primary: ReadonlyArray<OrchestratorModelOption>;
  readonly secondary: ReadonlyArray<OrchestratorModelOption>;
} {
  if (!liveModels || liveModels.length === 0) {
    return { primary: FALLBACK_MODELS[role], secondary: [] };
  }

  const seen = new Set<string>();
  const primary: OrchestratorModelOption[] = [];
  const secondary: OrchestratorModelOption[] = [];

  for (const model of liveModels) {
    if (/orchestrator/i.test(model.slug) || /orchestrator/i.test(model.name)) continue;
    const baseName = stripTrailingEffort(model.name).name;
    const key = baseName.toLowerCase().replaceAll(/\bgemini\s+4\s+/g, "gemini ");
    if (!baseName || seen.has(key)) continue;
    seen.add(key);

    const { efforts, defaultEffortLabel } = readLiveEfforts(model);
    const entry: OrchestratorModelOption = {
      id: model.slug,
      name: baseName,
      efforts,
      defaultEffortLabel,
    };
    if (priorityIndex(role, baseName) < ROLE_PRIORITY[role].length) {
      primary.push(entry);
    } else {
      secondary.push(entry);
    }
  }

  if (primary.length === 0 && secondary.length === 0) {
    return { primary: FALLBACK_MODELS[role], secondary: [] };
  }

  primary.sort((left, right) => priorityIndex(role, left.name) - priorityIndex(role, right.name));
  return { primary, secondary };
}

function asConfigRecord(config: unknown): Record<string, unknown> | undefined {
  return typeof config === "object" && config !== null && !Array.isArray(config)
    ? (config as Record<string, unknown>)
    : undefined;
}

export function readStringConfigKey(config: unknown, key: string): string {
  const value = asConfigRecord(config)?.[key];
  return typeof value === "string" ? value.trim() : "";
}

export function isAgyOrchestratorSelection(
  driver: string | null | undefined,
  modelSlug: string | null | undefined,
  liveModels: ReadonlyArray<ServerProviderModel> | undefined,
): boolean {
  if (driver !== "antigravity" || !modelSlug) return false;
  if (/orchestrator/i.test(modelSlug)) return true;
  const match = liveModels?.find((model) => model.slug === modelSlug);
  return match !== undefined && /orchestrator/i.test(match.name);
}

export function nextConfigWithStringKey(
  config: unknown,
  key: string,
  value: string,
): Record<string, unknown> | undefined {
  const next: Record<string, unknown> = { ...asConfigRecord(config) };
  const trimmed = value.trim();
  if (trimmed) {
    next[key] = trimmed;
  } else {
    delete next[key];
  }
  return Object.keys(next).length > 0 ? next : undefined;
}
