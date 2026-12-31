import type { ServerProviderModel } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  buildOrchestratorModelOptions,
  formatOrchestratorChoice,
  isAgyOrchestratorSelection,
  isSameEffortLabel,
  isSameModelName,
  nextConfigWithStringKey,
  parseOrchestratorChoice,
} from "./modelOptions";

const makeModel = (
  slug: string,
  name: string,
  efforts?: ReadonlyArray<{ id: string; label: string }>,
  currentValue?: string,
): ServerProviderModel => ({
  slug,
  name,
  isCustom: false,
  capabilities: {
    optionDescriptors: efforts
      ? [
          {
            id: "thought_level",
            label: "Thinking level",
            type: "select",
            role: "reasoning",
            options: efforts,
            ...(currentValue ? { currentValue } : {}),
          },
        ]
      : [],
  },
});

describe("agy-orchestrator-settings modelOptions", () => {
  it("parses and formats model + effort labels", () => {
    expect(parseOrchestratorChoice("Gemini Helium (High)")).toEqual({
      name: "Gemini Helium",
      effortLabel: "High",
    });
    expect(parseOrchestratorChoice("  ")).toBeNull();
    expect(formatOrchestratorChoice("Gemini Neon", "Medium")).toBe("Gemini Neon (Medium)");
    expect(formatOrchestratorChoice("Gemini Helium")).toBe("Gemini Helium");
  });

  it("matches renamed Gemini 4 labels and Extra / Extra High effort aliases", () => {
    expect(isSameModelName("Gemini 4 Neon", "Gemini Neon")).toBe(true);
    expect(isSameEffortLabel("Extra", "Extra High")).toBe(true);
    expect(isSameEffortLabel("xhigh", "Extra High")).toBe(true);
    expect(isSameEffortLabel("Medium", "High")).toBe(false);
  });

  it("excludes Orchestrator meta-models and falls back to family efforts when unobserved", () => {
    const liveModels = [
      makeModel("gemini-pro-orchestrator-neon", "Orchestrator (Neon)"),
      makeModel("gemini-helium", "Gemini Helium"),
      makeModel(
        "gemini-4-neon",
        "Gemini Neon",
        [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
          { id: "high", label: "High" },
          { id: "xhigh", label: "Extra High" },
        ],
        "medium",
      ),
      makeModel("gpt-oss-120b", "GPT-OSS 120B"),
    ];

    const { primary, secondary } = buildOrchestratorModelOptions("executor", liveModels);
    expect(primary.map((model) => model.name)).toEqual(["Gemini Neon", "Gemini Helium"]);
    expect(primary[0]?.defaultEffortLabel).toBe("Medium");
    expect(primary[1]?.efforts.map((effort) => effort.label)).toEqual([
      "Low",
      "Medium",
      "High",
      "Extra High",
    ]);
    expect(secondary.map((model) => model.name)).toEqual(["GPT-OSS 120B"]);
  });

  it("falls back to curated planner/executor lists when live models are unavailable", () => {
    expect(buildOrchestratorModelOptions("planner", []).primary.map((m) => m.name)).toEqual([
      "Gemini Neon",
      "Gemini Carbon",
      "Claude Opus 5.5",
    ]);
    expect(buildOrchestratorModelOptions("executor", undefined).primary.map((m) => m.name)).toEqual(
      ["Gemini Neon", "Gemini Helium", "Gemini Hydrogen", "Claude Sonnet 5.5"],
    );
  });

  it("sets and clears string config keys without dropping sibling keys", () => {
    const updated = nextConfigWithStringKey(
      { authMethod: "oauth-personal" },
      "orchestratorExecutor",
      "  Gemini Helium (High)  ",
    );
    expect(updated).toEqual({
      authMethod: "oauth-personal",
      orchestratorExecutor: "Gemini Helium (High)",
    });
    expect(nextConfigWithStringKey(updated, "orchestratorExecutor", "")).toEqual({
      authMethod: "oauth-personal",
    });
    expect(
      nextConfigWithStringKey(
        { orchestratorExecutor: "Gemini Helium (High)" },
        "orchestratorExecutor",
        "",
      ),
    ).toBeUndefined();
  });

  it("detects Antigravity Orchestrator selections by slug or live model name", () => {
    const liveModels = [makeModel("custom-orch-id", "Orchestrator (Carbon)")];
    expect(isAgyOrchestratorSelection("antigravity", "gemini-pro-orchestrator-neon", [])).toBe(
      true,
    );
    expect(isAgyOrchestratorSelection("antigravity", "custom-orch-id", liveModels)).toBe(true);
    expect(isAgyOrchestratorSelection("antigravity", "gemini-helium", liveModels)).toBe(false);
    expect(isAgyOrchestratorSelection("codex", "gemini-pro-orchestrator-neon", [])).toBe(false);
  });
});
