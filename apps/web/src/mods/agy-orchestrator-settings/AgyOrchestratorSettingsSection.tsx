import type { ServerProvider } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { SettingsRow, SettingsSection } from "../../components/settings/settingsLayout";
import { Button } from "../../components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../../components/ui/menu";
import {
  EXECUTOR_CONFIG_KEY,
  type OrchestratorModelOption,
  type OrchestratorRole,
  PLANNER_CONFIG_KEY,
  buildOrchestratorModelOptions,
  formatOrchestratorChoice,
  isSameEffortLabel,
  isSameModelName,
  nextConfigWithStringKey,
  parseOrchestratorChoice,
  readStringConfigKey,
} from "./modelOptions";

function RoleModelMenu({
  role,
  value,
  liveModels,
  disabled,
  onSelect,
}: {
  readonly role: OrchestratorRole;
  readonly value: string;
  readonly liveModels: ServerProvider["models"] | undefined;
  readonly disabled: boolean;
  readonly onSelect: (nextValue: string) => void;
}) {
  const gt = useGT();
  const selected = parseOrchestratorChoice(value);
  const { primary, secondary } = buildOrchestratorModelOptions(role, liveModels);

  const renderOption = (option: OrchestratorModelOption) => {
    const isModelSelected = selected !== null && isSameModelName(selected.name, option.name);
    const displayEffort = isModelSelected ? selected.effortLabel : option.defaultEffortLabel;

    if (option.efforts.length === 0) {
      return (
        <MenuItem key={option.id} onClick={() => onSelect(formatOrchestratorChoice(option.name))}>
          <span className="truncate">{option.name}</span>
          {isModelSelected ? <CheckIcon className="ms-auto size-4" /> : null}
        </MenuItem>
      );
    }

    return (
      <MenuSub key={option.id}>
        <MenuSubTrigger>
          <span className="truncate">{option.name}</span>
          {displayEffort ? (
            <span className="shrink-0 text-muted-foreground">{displayEffort}</span>
          ) : null}
        </MenuSubTrigger>
        <MenuSubPopup>
          {option.efforts.map((effort) => {
            const isActive =
              isModelSelected && isSameEffortLabel(selected.effortLabel, effort.label);
            return (
              <MenuItem
                key={effort.id}
                onClick={() => onSelect(formatOrchestratorChoice(option.name, effort.label))}
              >
                <span>{effort.label}</span>
                {isActive ? <CheckIcon className="ms-auto size-4" /> : null}
              </MenuItem>
            );
          })}
        </MenuSubPopup>
      </MenuSub>
    );
  };

  return (
    <Menu>
      <MenuTrigger
        disabled={disabled}
        render={<Button variant="outline" size="sm" />}
        aria-label={role === "planner" ? gt`Orchestrator model` : gt`Executor model`}
      >
        {selected ? (
          <>
            <span>{selected.name}</span>
            {selected.effortLabel ? (
              <span className="text-muted-foreground">{selected.effortLabel}</span>
            ) : null}
          </>
        ) : (
          <span className="text-muted-foreground">
            <T>Default</T>
          </span>
        )}
        <ChevronDownIcon className="opacity-70" />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuItem onClick={() => onSelect("")}>
          <span className={selected === null ? "font-medium" : undefined}>
            <T>Default</T>
          </span>
          {selected === null ? <CheckIcon className="ms-auto size-4" /> : null}
        </MenuItem>
        {primary.length > 0 ? <MenuSeparator /> : null}
        {primary.map(renderOption)}
        {secondary.length > 0 ? <MenuSeparator /> : null}
        {secondary.map(renderOption)}
      </MenuPopup>
    </Menu>
  );
}

export function AgyOrchestratorSettingsSection({
  config,
  liveProvider,
  readOnly = false,
  onChange,
}: {
  readonly config: unknown;
  readonly liveProvider: ServerProvider | undefined;
  readonly readOnly?: boolean;
  readonly onChange: (nextConfig: Record<string, unknown> | undefined) => void;
}) {
  const gt = useGT();
  const plannerValue = readStringConfigKey(config, PLANNER_CONFIG_KEY);
  const executorValue = readStringConfigKey(config, EXECUTOR_CONFIG_KEY);

  return (
    <SettingsSection
      title={gt`Orchestrator Settings`}
      inert={readOnly}
      aria-disabled={readOnly || undefined}
      className={readOnly ? "opacity-50 select-none" : undefined}
    >
      <SettingsRow
        title={gt`Orchestrator Model`}
        description={gt`Plans the work, makes design decisions, and reviews the result. Pick a top-tier model.`}
        control={
          <RoleModelMenu
            role="planner"
            value={plannerValue}
            liveModels={liveProvider?.models}
            disabled={readOnly}
            onSelect={(next) => onChange(nextConfigWithStringKey(config, PLANNER_CONFIG_KEY, next))}
          />
        }
      />
      <SettingsRow
        title={gt`Executor Model`}
        description={gt`Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.`}
        control={
          <RoleModelMenu
            role="executor"
            value={executorValue}
            liveModels={liveProvider?.models}
            disabled={readOnly}
            onSelect={(next) =>
              onChange(nextConfigWithStringKey(config, EXECUTOR_CONFIG_KEY, next))
            }
          />
        }
      />
    </SettingsSection>
  );
}
