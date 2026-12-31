import {
  AuthSettingsWriteScope,
  type EnvironmentId,
  type ProviderDriverKind,
  type ProviderInstanceId,
  type ServerProvider,
} from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { CheckIcon, ChevronDownIcon, RotateCcwIcon } from "lucide-react";
import { use, useEffect, useEffectEvent, useRef } from "react";

import { composerFloatingLayerProps } from "../../components/chat/composerEventScope";
import { DockedPickerContext } from "../../components/chat/ProviderModelPicker";
import { providerInstanceFieldsDropped } from "../../components/settings/ProviderSettingsPanel.logic";
import { Button } from "../../components/ui/button";
import {
  Menu,
  MenuItem,
  MenuItemDetail,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../components/ui/menu";
import { toastManager } from "../../components/ui/toast";
import {
  useEnvironmentSettings,
  usePersistEnvironmentProviderInstanceMutation,
} from "../../hooks/useSettings";
import { useEnvironmentScope } from "../../state/session";
import { cn } from "~/lib/utils";
import {
  EXECUTOR_CONFIG_KEY,
  type OrchestratorEffortOption,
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

const WHEEL_STEP_THRESHOLD = 24;

function formatHeaderSubtitle(modelLabel: string): string {
  const match = /^Orchestrator\s*\(([^()]+)\)\s*$/i.exec(modelLabel.trim());
  if (match?.[1]) return match[1].trim();
  const stripped = modelLabel.replace(/^Orchestrator\s*/i, "").trim();
  return stripped || modelLabel;
}

function EffortScrollPicker(props: {
  readonly role: OrchestratorRole;
  readonly efforts: ReadonlyArray<OrchestratorEffortOption>;
  readonly activeLabel: string | undefined;
  readonly disabled: boolean;
  readonly onChange: (effortLabel: string) => void;
}) {
  const gt = useGT();
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const wheelDeltaRef = useRef(0);

  const matchedIndex = props.efforts.findIndex((effort) =>
    isSameEffortLabel(props.activeLabel, effort.label),
  );
  const activeIndex = matchedIndex === -1 ? 0 : matchedIndex;
  const activeEffort = props.efforts[activeIndex] ?? props.efforts[0];
  const maxIndex = Math.max(0, props.efforts.length - 1);
  const percent = maxIndex > 0 ? (activeIndex / maxIndex) * 100 : 100;

  const commitIndex = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(maxIndex, nextIndex));
    const target = props.efforts[clamped];
    if (!target || clamped === activeIndex) return;
    props.onChange(target.label);
  };

  const commitFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track || maxIndex === 0) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    commitIndex(Math.round(ratio * maxIndex));
  };

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (props.disabled || maxIndex === 0) return;
    // Scroll up (negative deltaY) or right (positive deltaX) increases effort.
    const dominantDelta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : -event.deltaY;
    if (dominantDelta === 0) return;
    event.preventDefault();
    event.stopPropagation();
    wheelDeltaRef.current += dominantDelta;
    if (Math.abs(wheelDeltaRef.current) < WHEEL_STEP_THRESHOLD) return;
    const step = wheelDeltaRef.current > 0 ? 1 : -1;
    wheelDeltaRef.current = 0;
    commitIndex(activeIndex + step);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- attaches a non-passive wheel listener so scrolling steps effort instead of scrolling the parent column
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const listener = (event: WheelEvent) => handleWheel(event);
    node.addEventListener("wheel", listener, { passive: false });
    return () => node.removeEventListener("wheel", listener);
  }, []);

  if (!activeEffort) return null;

  return (
    <div ref={containerRef} className="flex flex-col gap-1 px-1 pt-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs text-muted-foreground">
          <T>Effort</T>
        </span>
        <span className="truncate text-xs font-medium text-foreground">{activeEffort.label}</span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={props.disabled ? -1 : 0}
        aria-label={props.role === "planner" ? gt`Planner effort` : gt`Executor effort`}
        aria-valuemin={0}
        aria-valuemax={maxIndex}
        aria-valuenow={activeIndex}
        aria-valuetext={activeEffort.label}
        aria-disabled={props.disabled || undefined}
        data-effort-level={activeEffort.label}
        className={cn(
          "relative flex h-5 w-full touch-none items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          props.disabled ? "cursor-not-allowed opacity-50" : "cursor-ew-resize",
        )}
        onPointerDown={(event) => {
          if (props.disabled) return;
          draggingRef.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          commitFromClientX(event.clientX);
        }}
        onPointerMove={(event) => {
          if (props.disabled) return;
          if (!draggingRef.current && !event.currentTarget.hasPointerCapture(event.pointerId)) {
            return;
          }
          commitFromClientX(event.clientX);
        }}
        onPointerUp={(event) => {
          draggingRef.current = false;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        onKeyDown={(event) => {
          if (props.disabled) return;
          if (event.key === "ArrowRight" || event.key === "ArrowUp") {
            event.preventDefault();
            event.stopPropagation();
            commitIndex(activeIndex + 1);
            return;
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
            if (event.key === "ArrowLeft" && activeIndex === 0) return;
            event.preventDefault();
            event.stopPropagation();
            commitIndex(activeIndex - 1);
            return;
          }
          if (event.key === "Home") {
            event.preventDefault();
            event.stopPropagation();
            commitIndex(0);
            return;
          }
          if (event.key === "End") {
            event.preventDefault();
            event.stopPropagation();
            commitIndex(maxIndex);
          }
        }}
      >
        <div className="relative h-1.5 w-full rounded-full bg-foreground/15">
          <div className="h-full rounded-full bg-foreground/75" style={{ width: `${percent}%` }} />
          {props.efforts.map((effort, index) => {
            const stopPercent = maxIndex > 0 ? (index / maxIndex) * 100 : 100;
            return (
              <span
                key={effort.id}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full",
                  index <= activeIndex ? "bg-background/70" : "bg-foreground/30",
                )}
                style={{ left: `${stopPercent}%` }}
              />
            );
          })}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-foreground shadow-xs"
            style={{ left: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1">
        {props.efforts.map((effort, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={effort.id}
              type="button"
              disabled={props.disabled}
              tabIndex={-1}
              onClick={() => commitIndex(index)}
              className={cn(
                "cursor-pointer truncate rounded px-0.5 text-3xs outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                active
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {effort.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RoleSection({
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
  const allOptions = [...primary, ...secondary];
  const matchedModel =
    selected !== null
      ? allOptions.find((option) => isSameModelName(selected.name, option.name))
      : undefined;

  const pickModel = (option: OrchestratorModelOption) => {
    const keepEffort =
      selected?.effortLabel &&
      option.efforts.some((effort) => isSameEffortLabel(effort.label, selected.effortLabel))
        ? selected.effortLabel
        : option.defaultEffortLabel;
    onSelect(formatOrchestratorChoice(option.name, keepEffort));
  };

  const renderModelItem = (option: OrchestratorModelOption) => {
    const active = selected !== null && isSameModelName(selected.name, option.name);
    return (
      <MenuItem key={option.id} onClick={() => pickModel(option)}>
        <span className="truncate">{option.name}</span>
        {active ? (
          <CheckIcon className="ms-auto size-3.5 shrink-0" />
        ) : option.defaultEffortLabel ? (
          <MenuItemDetail>{option.defaultEffortLabel}</MenuItemDetail>
        ) : null}
      </MenuItem>
    );
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1 px-1">
        <span className="text-2xs font-medium text-muted-foreground">
          {role === "planner" ? <T>Planner</T> : <T>Executor</T>}
        </span>
        {selected !== null && !disabled ? (
          <button
            type="button"
            onClick={() => onSelect("")}
            className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-3xs text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
            aria-label={
              role === "planner" ? gt`Reset planner to default` : gt`Reset executor to default`
            }
          >
            <RotateCcwIcon className="size-2.5" />
            <T>Default</T>
          </button>
        ) : null}
      </div>

      <Menu>
        <div className="flex w-full [&>button]:w-full [&>button]:justify-between">
          <MenuTrigger
            disabled={disabled}
            render={<Button variant="outline" size="compact" />}
            aria-label={role === "planner" ? gt`Planner model` : gt`Executor model`}
          >
            <span className={cn("truncate", selected === null && "text-muted-foreground")}>
              {selected ? selected.name : gt`Default`}
            </span>
            <ChevronDownIcon className="shrink-0 opacity-70" />
          </MenuTrigger>
        </div>
        <MenuPopup
          side="right"
          align="start"
          sideOffset={6}
          collisionAvoidance={{ fallbackAxisSide: "end" }}
          className="max-w-60"
          data-model-picker-option-menu
          {...composerFloatingLayerProps}
        >
          <MenuItem onClick={() => onSelect("")}>
            <span className={selected === null ? "font-medium" : undefined}>
              <T>Default</T>
            </span>
            {selected === null ? <CheckIcon className="ms-auto size-3.5 shrink-0" /> : null}
          </MenuItem>
          {primary.length > 0 ? <MenuSeparator /> : null}
          {primary.map(renderModelItem)}
          {secondary.length > 0 ? <MenuSeparator /> : null}
          {secondary.map(renderModelItem)}
        </MenuPopup>
      </Menu>

      {selected !== null && matchedModel && matchedModel.efforts.length > 0 ? (
        <EffortScrollPicker
          role={role}
          efforts={matchedModel.efforts}
          activeLabel={selected.effortLabel}
          disabled={disabled}
          onChange={(effortLabel) =>
            onSelect(formatOrchestratorChoice(matchedModel.name, effortLabel))
          }
        />
      ) : (
        <p className="px-1 text-2xs text-muted-foreground/75">
          {selected === null ? (
            <T>Uses AGY default</T>
          ) : selected.effortLabel ? (
            selected.effortLabel
          ) : (
            <T>Default effort</T>
          )}
        </p>
      )}
    </div>
  );
}

/** Docked right column inside the model picker when an Antigravity Orchestrator model is selected. */
export function AgyOrchestratorPickerColumn(props: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly driver: ProviderDriverKind;
  readonly liveModels: ServerProvider["models"] | undefined;
}) {
  const gt = useGT();
  const picker = use(DockedPickerContext);
  const settings = useEnvironmentSettings(props.environmentId);
  const canWriteSettings = useEnvironmentScope(props.environmentId, AuthSettingsWriteScope);
  const persistProviderInstance = usePersistEnvironmentProviderInstanceMutation(
    props.environmentId,
  );

  const existingInstance = settings.providerInstances?.[props.instanceId] ?? {
    driver: props.driver,
  };
  const plannerValue = readStringConfigKey(existingInstance.config, PLANNER_CONFIG_KEY);
  const executorValue = readStringConfigKey(existingInstance.config, EXECUTOR_CONFIG_KEY);

  const updateKey = async (key: string, nextValue: string) => {
    const nextConfig = nextConfigWithStringKey(existingInstance.config, key, nextValue);
    const { config: _previousConfig, ...instanceWithoutConfig } = existingInstance;
    const nextInstance = nextConfig
      ? { ...instanceWithoutConfig, config: nextConfig }
      : instanceWithoutConfig;
    const result = await persistProviderInstance({
      operation: "upsert",
      instanceId: props.instanceId,
      instance: nextInstance,
    });
    if (result._tag === "Failure") {
      toastManager.add({
        type: "error",
        title: gt`Could not update Orchestrator settings`,
        description: gt`The settings update failed.`,
      });
      return;
    }
    if (
      providerInstanceFieldsDropped(
        nextInstance,
        result.value.providerInstances?.[props.instanceId],
      )
    ) {
      toastManager.add({
        type: "error",
        title: gt`Could not update Orchestrator settings`,
        description: gt`This environment does not support this setting. Update T3 Code on it.`,
      });
    }
  };

  return (
    <>
      <div className="shrink-0 px-3 pt-2.5">
        <div className="flex h-8.25 -translate-y-px items-center gap-2 border-b border-border/70 pb-1.5 text-sm">
          <span className="text-muted-foreground">
            <T>Orchestrator</T>
          </span>
          <span className="ms-auto min-w-0 truncate text-muted-foreground text-xs">
            {formatHeaderSubtitle(picker.modelLabel)}
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-2 pt-2.5 pb-2">
        <RoleSection
          role="planner"
          value={plannerValue}
          liveModels={props.liveModels}
          disabled={!canWriteSettings}
          onSelect={(next) => void updateKey(PLANNER_CONFIG_KEY, next)}
        />
        <div className="h-px bg-border/60" />
        <RoleSection
          role="executor"
          value={executorValue}
          liveModels={props.liveModels}
          disabled={!canWriteSettings}
          onSelect={(next) => void updateKey(EXECUTOR_CONFIG_KEY, next)}
        />
        <p className="mt-auto px-1 pt-1 text-3xs leading-snug text-muted-foreground/75">
          {canWriteSettings ? (
            <T>Saved per account. Applies on next session.</T>
          ) : (
            <T>Read-only on this environment.</T>
          )}
        </p>
      </div>
    </>
  );
}
