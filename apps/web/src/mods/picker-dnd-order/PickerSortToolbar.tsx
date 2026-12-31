import { T, useGT } from "gt-react";
import { ArrowUpDownIcon, CheckIcon, RotateCcwIcon } from "lucide-react";

import { composerFloatingLayerProps } from "../../components/chat/composerEventScope";
import { Button } from "../../components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../../components/ui/menu";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import {
  type PickerSortMode,
  resetAllPickerOrders,
  resetPickerTabOrder,
  setPickerTabSortMode,
  useHasAnyCustomPickerOrder,
  usePickerTabOrder,
  usePickerTabSortMode,
} from "./pickerOrderStore";

export function PickerSortToolbar(props: { readonly tabId: string; readonly hidden?: boolean }) {
  const gt = useGT();
  const sortMode = usePickerTabSortMode(props.tabId);
  const tabOrder = usePickerTabOrder(props.tabId);
  const hasAnyCustom = useHasAnyCustomPickerOrder();

  if (props.hidden) return null;

  const hasTabCustom = tabOrder.length > 0 || sortMode !== "default";
  const sortOptions: ReadonlyArray<{
    readonly mode: PickerSortMode;
    readonly label: string;
    readonly shortLabel: string;
  }> = [
    {
      mode: "default",
      label: tabOrder.length > 0 ? gt`Custom order` : gt`Default`,
      shortLabel: gt`Default`,
    },
    { mode: "smartest", label: gt`Smartest (AA)`, shortLabel: gt`AA` },
    { mode: "fastest", label: gt`Fastest (t/s)`, shortLabel: gt`Speed` },
    { mode: "cheapest", label: gt`Cheapest`, shortLabel: gt`Price` },
    { mode: "newest", label: gt`Newest`, shortLabel: gt`New` },
    { mode: "name", label: gt`Name (A–Z)`, shortLabel: gt`A–Z` },
  ];

  const activeOption = sortOptions.find((option) => option.mode === sortMode) ?? sortOptions[0]!;

  return (
    <div
      className="absolute top-2.5 right-3 z-10 flex h-6.5 items-center gap-0.5"
      onMouseDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
    >
      {hasTabCustom ? (
        <SharedTooltipTrigger
          render={
            <Button
              type="button"
              size="icon-xs"
              variant="ghost-muted"
              aria-label={gt`Reset model order to default`}
              onClick={() => resetPickerTabOrder(props.tabId)}
            >
              <RotateCcwIcon />
            </Button>
          }
          label={gt`Reset to default`}
          align="end"
        />
      ) : null}

      <Menu>
        <MenuTrigger
          render={
            <Button
              type="button"
              size={sortMode === "default" ? "icon-xs" : "xs"}
              variant="ghost-muted"
              aria-label={gt`Sort models`}
            />
          }
        >
          <ArrowUpDownIcon />
          {sortMode !== "default" ? <span>{activeOption.shortLabel}</span> : null}
        </MenuTrigger>
        <MenuPopup
          align="end"
          sideOffset={6}
          data-model-picker-option-menu
          {...composerFloatingLayerProps}
        >
          {sortOptions.map((option) => (
            <MenuItem
              key={option.mode}
              onClick={() => setPickerTabSortMode(props.tabId, option.mode)}
            >
              <span>{option.label}</span>
              {option.mode === sortMode ? (
                <CheckIcon className="ms-auto size-3.5 shrink-0" />
              ) : null}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem disabled={!hasTabCustom} onClick={() => resetPickerTabOrder(props.tabId)}>
            <RotateCcwIcon className="size-3.5 shrink-0" />
            <T>Reset to default</T>
          </MenuItem>
          {hasAnyCustom ? (
            <MenuItem onClick={() => resetAllPickerOrders()}>
              <T>Reset all tabs &amp; providers</T>
            </MenuItem>
          ) : null}
        </MenuPopup>
      </Menu>
    </div>
  );
}
