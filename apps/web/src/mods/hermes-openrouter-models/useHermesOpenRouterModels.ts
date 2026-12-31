import { useAtomValue } from "@effect/atom-react";
import {
  TrimmedNonEmptyString,
  type EnvironmentId,
  type ProviderInstanceConfig,
  type ProviderInstanceId,
  type ServerProviderSubProvider,
  type ServerSettings,
} from "@t3tools/contracts";
import { readCustomModelEntries, toCustomModelSetting } from "@t3tools/shared/model";
import { Atom } from "effect/reactivity";
import { createElement, useState, type ReactNode } from "react";
import type { ModelEsque } from "~/components/chat/providerIconUtils";
import { useEnvironmentModelPreferences } from "~/hooks/useSettings";
import { providerModelKey } from "~/modelOrdering";
import type { ProviderInstanceEntry } from "~/providerInstances";
import { serverEnvironment } from "~/state/server";
import { useAtomCommand } from "~/state/use-atom-command";
import { useAaScoresVersion } from "../model-picker-meta/aaScores";
import {
  useOpenRouterLiveToolModels,
  type OpenRouterModelMeta,
} from "../model-picker-meta/openrouterCatalog";
import { HermesOpenRouterFilterBar } from "./HermesOpenRouterFilterBar";
import {
  compareLabNames,
  DEFAULT_HERMES_FILTER_STATE,
  extractLabName,
  hasActiveHermesFilter,
  matchesHermesFilter,
  sortHermesModels,
  type HermesOpenRouterFilterState,
} from "./hermesOpenRouterFilters";

const OPENROUTER_PREFIX = "openrouter:";
const OPENCODE_OPENROUTER_PREFIX = "openrouter/";
const noEnvironmentSettingsAtom = Atom.make<ServerSettings | null>(null);

export function isHermesOpenRouterInstance(
  entry: Pick<ProviderInstanceEntry, "driverKind">,
  options: ReadonlyArray<Pick<ModelEsque, "slug">>,
): boolean {
  return (
    entry.driverKind === "acpRegistry" &&
    options.some((option) => option.slug.toLowerCase().startsWith(OPENROUTER_PREFIX))
  );
}

export function isOpenCodeOpenRouterInstance(
  entry: Pick<ProviderInstanceEntry, "driverKind">,
  options: ReadonlyArray<Pick<ModelEsque, "slug">>,
): boolean {
  return (
    entry.driverKind === "opencode" &&
    options.some((option) => option.slug.toLowerCase().startsWith(OPENCODE_OPENROUTER_PREFIX))
  );
}

export function augmentHermesOpenRouterModels(input: {
  readonly baseMap: ReadonlyMap<ProviderInstanceId, ReadonlyArray<ModelEsque>>;
  readonly instanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  readonly liveToolModels: ReadonlyArray<OpenRouterModelMeta>;
  readonly filterState: HermesOpenRouterFilterState;
  readonly favoriteKeys: ReadonlySet<string>;
}): {
  readonly modelOptionsByInstance: ReadonlyMap<ProviderInstanceId, ReadonlyArray<ModelEsque>>;
  readonly hermesSubProvidersByInstance: ReadonlyMap<
    ProviderInstanceId,
    ReadonlyArray<ServerProviderSubProvider>
  >;
  readonly hermesInstanceIds: ReadonlySet<ProviderInstanceId>;
} {
  const { baseMap, instanceEntries, liveToolModels, filterState, favoriteKeys } = input;
  const hermesInstanceIds = new Set<ProviderInstanceId>();
  const hermesSubProvidersByInstance = new Map<
    ProviderInstanceId,
    ReadonlyArray<ServerProviderSubProvider>
  >();
  let nextMap: Map<ProviderInstanceId, ReadonlyArray<ModelEsque>> | null = null;
  const isFiltered = hasActiveHermesFilter(filterState);

  for (const entry of instanceEntries) {
    const existing = baseMap.get(entry.instanceId);
    if (!existing) continue;
    const isHermes = isHermesOpenRouterInstance(entry, existing);
    const isOpenCode = !isHermes && isOpenCodeOpenRouterInstance(entry, existing);
    if (!isHermes && !isOpenCode) {
      continue;
    }
    hermesInstanceIds.add(entry.instanceId);

    const combined: ModelEsque[] = [...existing];
    if (isHermes) {
      const existingSlugs = new Set<string>();
      for (const option of existing) {
        const lower = option.slug.toLowerCase();
        existingSlugs.add(lower);
        if (lower.startsWith(OPENROUTER_PREFIX)) {
          existingSlugs.add(lower.slice(OPENROUTER_PREFIX.length));
        }
      }

      for (const meta of liveToolModels) {
        const bareLower = meta.id.toLowerCase();
        const slug = `${OPENROUTER_PREFIX}${meta.id}`;
        if (existingSlugs.has(slug.toLowerCase()) || existingSlugs.has(bareLower)) {
          continue;
        }
        existingSlugs.add(slug.toLowerCase());
        existingSlugs.add(bareLower);
        combined.push({
          slug,
          name: `OpenRouter · ${meta.id}`,
        });
      }
    }

    let processed: ReadonlyArray<ModelEsque>;
    if (isFiltered) {
      const filtered = combined
        .filter((option) => matchesHermesFilter(option.slug, filterState))
        .map((option) => {
          if (!option.subProvider) return option;
          const { subProvider: _subProvider, ...rest } = option;
          return rest;
        });
      processed =
        filterState.sortBy !== "default"
          ? sortHermesModels(filtered, filterState.sortBy)
          : filtered;
    } else {
      const labs = new Set<string>();
      processed = combined.map((option) => {
        // Keep starred favorites ungrouped so they stay pinned at the top.
        if (favoriteKeys.has(providerModelKey(entry.instanceId, option.slug))) {
          if (!option.subProvider) return option;
          const { subProvider: _subProvider, ...rest } = option;
          return rest;
        }
        const lab = extractLabName(option.slug);
        labs.add(lab);
        return { ...option, subProvider: lab };
      });
      if (labs.size > 1) {
        const sortedLabs = [...labs].toSorted(compareLabNames);
        hermesSubProvidersByInstance.set(
          entry.instanceId,
          sortedLabs.map((lab) => ({ name: TrimmedNonEmptyString.make(lab) })),
        );
      }
    }

    if (nextMap === null) {
      nextMap = new Map(baseMap);
    }
    nextMap.set(entry.instanceId, processed);
  }

  return {
    modelOptionsByInstance: nextMap ?? baseMap,
    hermesSubProvidersByInstance,
    hermesInstanceIds,
  };
}

export function useHermesOpenRouterModels(input: {
  readonly environmentId: EnvironmentId | null;
  readonly instanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  readonly baseModelOptionsByInstance: ReadonlyMap<ProviderInstanceId, ReadonlyArray<ModelEsque>>;
}) {
  const [filterState, setFilterState] = useState<HermesOpenRouterFilterState>(
    DEFAULT_HERMES_FILTER_STATE,
  );
  const { favorites } = useEnvironmentModelPreferences(input.environmentId);
  const favoriteKeys = new Set(favorites.map((fav) => providerModelKey(fav.provider, fav.model)));
  const liveToolModels = useOpenRouterLiveToolModels();
  useAaScoresVersion();

  const { modelOptionsByInstance, hermesSubProvidersByInstance, hermesInstanceIds } =
    augmentHermesOpenRouterModels({
      baseMap: input.baseModelOptionsByInstance,
      instanceEntries: input.instanceEntries,
      liveToolModels,
      filterState,
      favoriteKeys,
    });

  const serverSettings = useAtomValue(
    input.environmentId
      ? serverEnvironment.settingsValueAtom(input.environmentId)
      : noEnvironmentSettingsAtom,
  );
  const mutateProviderInstance = useAtomCommand(serverEnvironment.mutateProviderInstance, {
    reportFailure: false,
  });

  // ACP rejects models outside the agent's advertised catalog unless registered in customModels.
  const ensureModelRegistered = (instanceId: ProviderInstanceId, modelSlug: string) => {
    const environmentId = input.environmentId;
    if (!environmentId || !modelSlug.toLowerCase().startsWith(OPENROUTER_PREFIX)) {
      return;
    }
    const baseOptions = input.baseModelOptionsByInstance.get(instanceId);
    if (!baseOptions || baseOptions.some((option) => option.slug === modelSlug)) {
      return;
    }
    const instance = serverSettings?.providerInstances?.[instanceId];
    if (!instance) {
      return;
    }

    const rawConfig =
      instance.config !== null && typeof instance.config === "object"
        ? (instance.config as Record<string, unknown>)
        : {};
    const existingCustom = readCustomModelEntries(rawConfig.customModels);
    if (existingCustom.some((entry) => entry.slug === modelSlug)) {
      return;
    }

    const bareId = modelSlug.slice(OPENROUTER_PREFIX.length);
    const nextCustom = [
      ...existingCustom,
      { slug: modelSlug, name: `OpenRouter · ${bareId}`, capabilities: null },
    ];
    const nextInstance: ProviderInstanceConfig = {
      ...instance,
      config: {
        ...rawConfig,
        customModels: nextCustom.map(toCustomModelSetting),
      },
    };
    void mutateProviderInstance({
      environmentId,
      input: {
        patch: {},
        providerInstanceMutation: {
          operation: "upsert",
          instanceId,
          instance: nextInstance,
        },
      },
    });
  };

  const mergeSubProviders = (
    base: ReadonlyMap<ProviderInstanceId, ReadonlyArray<ServerProviderSubProvider>>,
  ): ReadonlyMap<ProviderInstanceId, ReadonlyArray<ServerProviderSubProvider>> => {
    if (hermesInstanceIds.size === 0) return base;
    const merged = new Map(base);
    for (const instanceId of hermesInstanceIds) {
      const subProviders = hermesSubProvidersByInstance.get(instanceId);
      if (subProviders) {
        merged.set(instanceId, subProviders);
      } else {
        merged.delete(instanceId);
      }
    }
    return merged;
  };

  const renderFilterBar = (selectedInstanceId: ProviderInstanceId | "favorites"): ReactNode => {
    if (selectedInstanceId === "favorites" || !hermesInstanceIds.has(selectedInstanceId)) {
      return null;
    }
    return createElement(HermesOpenRouterFilterBar, {
      state: filterState,
      onChange: setFilterState,
    });
  };

  return { modelOptionsByInstance, mergeSubProviders, ensureModelRegistered, renderFilterBar };
}
