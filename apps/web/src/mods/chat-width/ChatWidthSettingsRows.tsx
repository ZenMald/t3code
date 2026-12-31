import type { CSSProperties } from "react";
import { useGT } from "gt-react";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { SettingResetButton, SettingsRow } from "../../components/settings/settingsLayout";
import {
  DEFAULT_CHAT_WIDTH_MOD_SETTINGS,
  MAX_CHAT_WIDTH_REM,
  MIN_CHAT_WIDTH_REM,
  type TableBreakoutMode,
  updateChatWidthModSettings,
  useChatWidthModSettings,
} from "./store";

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const ratio = (value - min) / (max - min);
  return {
    "--settings-slider-progress": `${ratio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - ratio}rem`,
  } as CSSProperties;
}

export function ChatWidthSettingsRows() {
  const gt = useGT();
  const settings = useChatWidthModSettings();
  const sliderValue = settings.customWidthRem ?? MIN_CHAT_WIDTH_REM;

  const tableModeLabel =
    settings.tableMode === "auto"
      ? gt`Auto-expand`
      : settings.tableMode === "full"
        ? gt`Full available width`
        : gt`Keep inline`;

  return (
    <>
      <SettingsRow
        id="mod-chat-width-custom"
        devicePreference
        title={gt`Custom chat width`}
        description={gt`Override the chat column width with a slider (or drag the vertical edges of the chat).`}
        resetAction={
          settings.customWidthRem !== DEFAULT_CHAT_WIDTH_MOD_SETTINGS.customWidthRem ? (
            <SettingResetButton
              ariaLabel={gt`Reset custom chat width`}
              onClick={() => updateChatWidthModSettings({ customWidthRem: null })}
            />
          ) : null
        }
        control={
          <div className="flex w-full items-center gap-3 sm:w-56">
            <input
              aria-label={gt`Custom chat width`}
              className="settings-slider flex-1"
              max={MAX_CHAT_WIDTH_REM}
              min={MIN_CHAT_WIDTH_REM}
              step={2}
              style={sliderStyle(sliderValue, MIN_CHAT_WIDTH_REM, MAX_CHAT_WIDTH_REM)}
              type="range"
              value={sliderValue}
              onChange={(event) => {
                const next = Number(event.currentTarget.value);
                if (Number.isFinite(next)) {
                  updateChatWidthModSettings({ customWidthRem: next });
                }
              }}
            />
            <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {settings.customWidthRem === null ? gt`Auto` : `${settings.customWidthRem}rem`}
            </span>
          </div>
        }
      />

      <SettingsRow
        id="mod-chat-width-tables"
        devicePreference
        title={gt`Wide markdown tables`}
        description={gt`Let tables wider than the prose column expand into empty canvas space without stretching paragraphs.`}
        resetAction={
          settings.tableMode !== DEFAULT_CHAT_WIDTH_MOD_SETTINGS.tableMode ? (
            <SettingResetButton
              ariaLabel={gt`Reset table width mode`}
              onClick={() =>
                updateChatWidthModSettings({
                  tableMode: DEFAULT_CHAT_WIDTH_MOD_SETTINGS.tableMode,
                })
              }
            />
          ) : null
        }
        control={
          <div className="w-full sm:w-44">
            <Select
              value={settings.tableMode}
              onValueChange={(value) => {
                if (value === "inline" || value === "auto" || value === "full") {
                  updateChatWidthModSettings({ tableMode: value as TableBreakoutMode });
                }
              }}
            >
              <SelectTrigger size="sm" className="w-full min-w-0" aria-label={gt`Table width mode`}>
                <SelectValue>{tableModeLabel}</SelectValue>
              </SelectTrigger>
              <SelectPopup align="end" alignItemWithTrigger={false}>
                <SelectItem value="auto">{gt`Auto-expand`}</SelectItem>
                <SelectItem value="full">{gt`Full available width`}</SelectItem>
                <SelectItem value="inline">{gt`Keep inline`}</SelectItem>
              </SelectPopup>
            </Select>
          </div>
        }
      />
    </>
  );
}
