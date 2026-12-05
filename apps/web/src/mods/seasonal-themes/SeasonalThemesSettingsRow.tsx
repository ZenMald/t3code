import type { CSSProperties } from "react";
import { useState } from "react";
import { useGT, useMessages } from "gt-react";
import { ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";
import {
  Select,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Switch } from "../../components/ui/switch";
import { SettingResetButton, SettingsRow } from "../../components/settings/settingsLayout";
import {
  getSeasonalThemeById,
  isSeasonalThemePreference,
  resolveAutoSeasonalTheme,
  SEASONAL_THEMES,
} from "./registry";
import {
  DEFAULT_SEASONAL_THEME_PREFERENCE,
  isDefaultSeasonalThemeTuning,
  resetSeasonalThemeTuning,
  setSeasonalThemePreference,
  updateSeasonalThemeTuning,
  useSeasonalThemePreference,
  useSeasonalThemeTuning,
} from "./store";

const SEASON_ITEMS = SEASONAL_THEMES.filter((theme) => theme.group === "seasons");
const HOLIDAY_ITEMS = SEASONAL_THEMES.filter((theme) => theme.group === "holidays");

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const ratio = (value - min) / (max - min);
  return {
    "--settings-slider-progress": `${ratio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - ratio}rem`,
  } as CSSProperties;
}

export function SeasonalThemesSettingsRow() {
  const gt = useGT();
  const m = useMessages();
  const preference = useSeasonalThemePreference();
  const tuning = useSeasonalThemeTuning();
  const [tuningOpen, setTuningOpen] = useState(false);

  const autoTheme = getSeasonalThemeById(resolveAutoSeasonalTheme());
  const autoThemeName = m(autoTheme.name);
  const autoThemeWindow = m(autoTheme.windowLabel);
  const autoThemeDescription = m(autoTheme.description);

  const activeLabel =
    preference === "off"
      ? gt`Off`
      : preference === "auto"
        ? gt`Auto (${autoThemeName})`
        : m(getSeasonalThemeById(preference).name);

  const description =
    preference === "off"
      ? gt`Subtle bottom-footer seasonal and holiday effects behind the composer are disabled.`
      : preference === "auto"
        ? gt`Automatically matches the calendar: currently ${autoThemeName} (${autoThemeWindow}). ${autoThemeDescription}`
        : m(getSeasonalThemeById(preference).description);

  const hasCustomTuning = !isDefaultSeasonalThemeTuning(tuning);

  return (
    <SettingsRow
      id="mod-seasonal-composer-theme"
      devicePreference
      title={gt`Seasonal composer theme`}
      description={description}
      resetAction={
        preference !== DEFAULT_SEASONAL_THEME_PREFERENCE ? (
          <SettingResetButton
            ariaLabel={gt`Reset seasonal composer theme to Auto`}
            onClick={() => setSeasonalThemePreference(DEFAULT_SEASONAL_THEME_PREFERENCE)}
          />
        ) : null
      }
      control={
        <div className="w-full sm:w-48">
          <Select
            value={preference}
            onValueChange={(value) => {
              if (typeof value === "string" && isSeasonalThemePreference(value)) {
                setSeasonalThemePreference(value);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-full min-w-0"
              aria-label={gt`Seasonal composer theme`}
            >
              <SelectValue>{activeLabel}</SelectValue>
            </SelectTrigger>
            <SelectPopup align="end" alignItemWithTrigger={false}>
              <SelectItem value="off">{gt`Off`}</SelectItem>
              <SelectItem value="auto">{gt`Auto (by date: ${autoThemeName})`}</SelectItem>
              <SelectGroup>
                <SelectGroupLabel>{gt`Seasons`}</SelectGroupLabel>
                {SEASON_ITEMS.map((theme) => (
                  <SelectItem key={theme.id} value={theme.id}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: theme.dot }}
                      />
                      <span>{m(theme.name)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
              <SelectGroup>
                <SelectGroupLabel>{gt`Holidays`}</SelectGroupLabel>
                {HOLIDAY_ITEMS.map((theme) => (
                  <SelectItem key={theme.id} value={theme.id}>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: theme.dot }}
                      />
                      <span>{m(theme.name)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectPopup>
          </Select>
        </div>
      }
    >
      <div className="mt-3 border-t border-border/60 pt-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-foreground">
              {gt`Show quick-customize icon in chat`}
            </span>
            <span className="text-xs text-muted-foreground">
              {gt`Place a subtle button in the bottom-right corner of the chat pane to switch themes and adjust sliders live.`}
            </span>
          </div>
          <Switch
            checked={tuning.showQuickButton}
            onCheckedChange={(checked) =>
              updateSeasonalThemeTuning({ showQuickButton: Boolean(checked) })
            }
            aria-label={gt`Show quick-customize icon in chat`}
          />
        </div>
      </div>
      {preference !== "off" ? (
        <div className="mt-3 border-t border-border/60 pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTuningOpen((open) => !open)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <SlidersHorizontalIcon className="size-3.5" />
              <span>{gt`Customize intensity, density & layers`}</span>
              <ChevronDownIcon
                className={`size-3.5 transition-transform ${tuningOpen ? "rotate-180" : ""}`}
              />
            </button>
            {hasCustomTuning ? (
              <SettingResetButton
                ariaLabel={gt`Reset seasonal effect tuning to defaults`}
                onClick={resetSeasonalThemeTuning}
              />
            ) : null}
          </div>

          {tuningOpen ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="seasonal-intensity" className="text-muted-foreground">
                    {gt`Intensity`}
                  </label>
                  <output
                    htmlFor="seasonal-intensity"
                    className="font-mono text-xs tabular-nums text-foreground"
                  >
                    {Math.round(tuning.intensity * 100)}%
                  </output>
                </div>
                <input
                  id="seasonal-intensity"
                  type="range"
                  min={25}
                  max={175}
                  step={5}
                  value={Math.round(tuning.intensity * 100)}
                  style={sliderStyle(Math.round(tuning.intensity * 100), 25, 175)}
                  className="settings-slider w-full"
                  onChange={(event) =>
                    updateSeasonalThemeTuning({
                      intensity: Number(event.currentTarget.value) / 100,
                    })
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="seasonal-density" className="text-muted-foreground">
                    {gt`Particle density`}
                  </label>
                  <output
                    htmlFor="seasonal-density"
                    className="font-mono text-xs tabular-nums text-foreground"
                  >
                    {Math.round(tuning.density * 100)}%
                  </output>
                </div>
                <input
                  id="seasonal-density"
                  type="range"
                  min={25}
                  max={200}
                  step={5}
                  value={Math.round(tuning.density * 100)}
                  style={sliderStyle(Math.round(tuning.density * 100), 25, 200)}
                  className="settings-slider w-full"
                  onChange={(event) =>
                    updateSeasonalThemeTuning({ density: Number(event.currentTarget.value) / 100 })
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="seasonal-band-height" className="text-muted-foreground">
                    {gt`Band height`}
                  </label>
                  <output
                    htmlFor="seasonal-band-height"
                    className="font-mono text-xs tabular-nums text-foreground"
                  >
                    {tuning.bandHeight} px
                  </output>
                </div>
                <input
                  id="seasonal-band-height"
                  type="range"
                  min={160}
                  max={480}
                  step={20}
                  value={tuning.bandHeight}
                  style={sliderStyle(tuning.bandHeight, 160, 480)}
                  className="settings-slider w-full"
                  onChange={(event) =>
                    updateSeasonalThemeTuning({ bandHeight: Number(event.currentTarget.value) })
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="seasonal-speed" className="text-muted-foreground">
                    {gt`Animation speed`}
                  </label>
                  <output
                    htmlFor="seasonal-speed"
                    className="font-mono text-xs tabular-nums text-foreground"
                  >
                    {Math.round(tuning.speed * 100)}%
                  </output>
                </div>
                <input
                  id="seasonal-speed"
                  type="range"
                  min={25}
                  max={200}
                  step={5}
                  value={Math.round(tuning.speed * 100)}
                  style={sliderStyle(Math.round(tuning.speed * 100), 25, 200)}
                  className="settings-slider w-full"
                  onChange={(event) =>
                    updateSeasonalThemeTuning({ speed: Number(event.currentTarget.value) / 100 })
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={tuning.showGround}
                    onCheckedChange={(checked) =>
                      updateSeasonalThemeTuning({ showGround: Boolean(checked) })
                    }
                    aria-label={gt`Side ground effects`}
                  />
                  <span>{gt`Side ground`}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={tuning.showCap}
                    onCheckedChange={(checked) =>
                      updateSeasonalThemeTuning({ showCap: Boolean(checked) })
                    }
                    aria-label={gt`Composer top cap`}
                  />
                  <span>{gt`Top cap`}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={tuning.showCorners}
                    onCheckedChange={(checked) =>
                      updateSeasonalThemeTuning({ showCorners: Boolean(checked) })
                    }
                    aria-label={gt`Composer corner accents`}
                  />
                  <span>{gt`Corners`}</span>
                </label>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </SettingsRow>
  );
}
