import type { CSSProperties } from "react";
import { useGT, useMessages } from "gt-react";
import { DicesIcon, EyeOffIcon, PaletteIcon, RotateCcwIcon } from "lucide-react";
import { Popover, PopoverPopup, PopoverTrigger } from "../../components/ui/popover";
import { Switch } from "../../components/ui/switch";
import {
  getSeasonalThemeById,
  resolveAutoSeasonalTheme,
  SEASONAL_THEMES,
  type SeasonalThemePreference,
} from "./registry";
import {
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

export function SeasonalQuickPopover() {
  const gt = useGT();
  const m = useMessages();
  const preference = useSeasonalThemePreference();
  const tuning = useSeasonalThemeTuning();

  const autoTheme = getSeasonalThemeById(resolveAutoSeasonalTheme());
  const autoThemeName = m(autoTheme.name);
  const activeDot =
    preference === "off"
      ? null
      : preference === "auto"
        ? autoTheme.dot
        : getSeasonalThemeById(preference).dot;
  const hasCustomTuning = !isDefaultSeasonalThemeTuning(tuning);

  const selectButtonClass = (selected: boolean) =>
    `inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs font-medium transition-colors ${
      selected
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border/80 bg-secondary/50 text-foreground/85 hover:bg-accent hover:text-foreground"
    }`;

  const renderPill = (value: SeasonalThemePreference, label: string, dot?: string) => (
    <button
      key={value}
      type="button"
      onClick={() => setSeasonalThemePreference(value)}
      className={selectButtonClass(preference === value)}
    >
      {dot ? (
        <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
      ) : null}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="pointer-events-auto absolute right-3 bottom-3 z-30">
      <Popover>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={gt`Customize seasonal theme`}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-background/60 text-muted-foreground opacity-60 shadow-xs backdrop-blur-md transition-all hover:border-border hover:bg-background/90 hover:text-foreground hover:opacity-100 data-popup-open:opacity-100"
            />
          }
        >
          <span className="relative inline-flex items-center justify-center">
            <PaletteIcon className="size-3.5" />
            {activeDot ? (
              <span
                className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full"
                style={{ backgroundColor: activeDot }}
              />
            ) : null}
          </span>
        </PopoverTrigger>
        <PopoverPopup side="top" align="end" sideOffset={8} width="md" padding="compact">
          <div className="flex flex-col gap-3 py-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">{gt`Seasonal theme`}</span>
              <div className="flex items-center gap-1">
                {preference !== "off" ? (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("t3code:seasonal-trigger-event"))
                    }
                    aria-label={gt`Trigger a random seasonal event`}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <DicesIcon className="size-3" />
                    <span>{gt`Event`}</span>
                  </button>
                ) : null}
                {hasCustomTuning ? (
                  <button
                    type="button"
                    onClick={resetSeasonalThemeTuning}
                    aria-label={gt`Reset sliders to defaults`}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <RotateCcwIcon className="size-3" />
                    <span>{gt`Reset`}</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => updateSeasonalThemeTuning({ showQuickButton: false })}
                  aria-label={gt`Hide seasonal theme quick icon`}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <EyeOffIcon className="size-3" />
                  <span>{gt`Hide`}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap gap-1">
                {renderPill("off", gt`Off`)}
                {renderPill("auto", gt`Auto (${autoThemeName})`)}
                {SEASON_ITEMS.map((theme) => renderPill(theme.id, m(theme.name), theme.dot))}
              </div>
              <div className="flex flex-wrap gap-1">
                {HOLIDAY_ITEMS.map((theme) => renderPill(theme.id, m(theme.name), theme.dot))}
              </div>
            </div>

            {preference !== "off" ? (
              <div className="flex flex-col gap-2.5 border-t border-border/60 pt-2.5">
                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-2xs">
                      <label htmlFor="quick-seasonal-intensity" className="text-muted-foreground">
                        {gt`Intensity`}
                      </label>
                      <output
                        htmlFor="quick-seasonal-intensity"
                        className="font-mono text-2xs tabular-nums text-foreground"
                      >
                        {Math.round(tuning.intensity * 100)}%
                      </output>
                    </div>
                    <input
                      id="quick-seasonal-intensity"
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

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-2xs">
                      <label htmlFor="quick-seasonal-density" className="text-muted-foreground">
                        {gt`Density`}
                      </label>
                      <output
                        htmlFor="quick-seasonal-density"
                        className="font-mono text-2xs tabular-nums text-foreground"
                      >
                        {Math.round(tuning.density * 100)}%
                      </output>
                    </div>
                    <input
                      id="quick-seasonal-density"
                      type="range"
                      min={25}
                      max={200}
                      step={5}
                      value={Math.round(tuning.density * 100)}
                      style={sliderStyle(Math.round(tuning.density * 100), 25, 200)}
                      className="settings-slider w-full"
                      onChange={(event) =>
                        updateSeasonalThemeTuning({
                          density: Number(event.currentTarget.value) / 100,
                        })
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-2xs">
                      <label htmlFor="quick-seasonal-height" className="text-muted-foreground">
                        {gt`Band height`}
                      </label>
                      <output
                        htmlFor="quick-seasonal-height"
                        className="font-mono text-2xs tabular-nums text-foreground"
                      >
                        {tuning.bandHeight} px
                      </output>
                    </div>
                    <input
                      id="quick-seasonal-height"
                      type="range"
                      min={160}
                      max={480}
                      step={20}
                      value={tuning.bandHeight}
                      style={sliderStyle(tuning.bandHeight, 160, 480)}
                      className="settings-slider w-full"
                      onChange={(event) =>
                        updateSeasonalThemeTuning({
                          bandHeight: Number(event.currentTarget.value),
                        })
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-2xs">
                      <label htmlFor="quick-seasonal-speed" className="text-muted-foreground">
                        {gt`Speed`}
                      </label>
                      <output
                        htmlFor="quick-seasonal-speed"
                        className="font-mono text-2xs tabular-nums text-foreground"
                      >
                        {Math.round(tuning.speed * 100)}%
                      </output>
                    </div>
                    <input
                      id="quick-seasonal-speed"
                      type="range"
                      min={25}
                      max={200}
                      step={5}
                      value={Math.round(tuning.speed * 100)}
                      style={sliderStyle(Math.round(tuning.speed * 100), 25, 200)}
                      className="settings-slider w-full"
                      onChange={(event) =>
                        updateSeasonalThemeTuning({
                          speed: Number(event.currentTarget.value) / 100,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5">
                  <label className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground">
                    <Switch
                      checked={tuning.showGround}
                      onCheckedChange={(checked) =>
                        updateSeasonalThemeTuning({ showGround: Boolean(checked) })
                      }
                      aria-label={gt`Side ground effects`}
                    />
                    <span>{gt`Ground`}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground">
                    <Switch
                      checked={tuning.showCap}
                      onCheckedChange={(checked) =>
                        updateSeasonalThemeTuning({ showCap: Boolean(checked) })
                      }
                      aria-label={gt`Composer top cap`}
                    />
                    <span>{gt`Top cap`}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground">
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
        </PopoverPopup>
      </Popover>
    </div>
  );
}
