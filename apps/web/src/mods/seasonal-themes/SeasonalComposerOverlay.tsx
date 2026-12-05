import { useEffect, useRef } from "react";
import { useRenderedAppearance } from "../../hooks/useTheme";
import { mountSeasonalRenderer } from "./renderer";
import { SeasonalQuickPopover } from "./SeasonalQuickPopover";
import "./seasonal.css";
import { useResolvedSeasonalTheme, useSeasonalThemeTuning } from "./store";

export function SeasonalComposerOverlay() {
  const theme = useResolvedSeasonalTheme();
  const tuning = useSeasonalThemeTuning();
  const appearance = useRenderedAppearance();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const capCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cornerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isLight = appearance === "light";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Synchronizes the imperative Canvas2D seasonal animation loop and DOM observers with the active theme, tuning, and appearance.
  useEffect(() => {
    if (!theme) return;
    const overlayEl = overlayRef.current;
    const bgCanvas = bgCanvasRef.current;
    const capCanvas = capCanvasRef.current;
    const cornerCanvas = cornerCanvasRef.current;
    if (!overlayEl || !bgCanvas || !capCanvas || !cornerCanvas) return;

    return mountSeasonalRenderer(
      { overlayEl, bgCanvas, capCanvas, cornerCanvas },
      { theme, isLight, tuning },
    );
  }, [theme, isLight, tuning]);

  if (!theme && !tuning.showQuickButton) {
    return null;
  }

  const ambientHeight = Math.max(140, tuning.bandHeight - 40);
  const layerOpacity = Math.min(1, tuning.intensity);

  return (
    <>
      {theme ? (
        <div
          ref={overlayRef}
          aria-hidden="true"
          data-mod-seasonal-theme={theme.id}
          className="pointer-events-none absolute inset-0"
        >
          {/* Full-width bottom scrim keeps the transparent context strip legible over scrolled messages */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-20"
            style={{
              background:
                "linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--background) 82%, transparent) 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-0 transition-[background,opacity] duration-500"
            style={{
              height: `${ambientHeight}px`,
              opacity: layerOpacity,
              background: isLight ? theme.lightAmbient : theme.darkAmbient,
            }}
          />
          {/* Animated canvas sits at z-20 (above composer-host) and punches out composer-host via evenodd clip
              so per-frame animation never invalidates composer-host's backdrop-filter blur shader. */}
          <canvas
            ref={bgCanvasRef}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 w-full"
            style={{
              height: `${tuning.bandHeight}px`,
              opacity: layerOpacity,
              contain: "strict",
            }}
          />
          <canvas
            ref={capCanvasRef}
            className="pointer-events-none absolute z-20"
            style={{ opacity: layerOpacity, contain: "strict" }}
          />
          <canvas
            ref={cornerCanvasRef}
            className="pointer-events-none absolute z-20 rounded-2xl"
            style={{ opacity: layerOpacity, contain: "strict" }}
          />
        </div>
      ) : null}
      {tuning.showQuickButton ? <SeasonalQuickPopover /> : null}
    </>
  );
}
