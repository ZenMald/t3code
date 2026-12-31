import type { SeasonalThemeDefinition, SeasonalThemeId } from "./registry";
import type { SeasonalThemeTuning } from "./store";

export const CAP_SIDE_PAD = 16;
export const CAP_TOP_OFFSET = 42;
export const CAP_HEIGHT = 68;
export const COMPOSER_CORNER_RADIUS = 16;

export interface SceneLayout {
  readonly bgW: number;
  readonly bgH: number;
  readonly capW: number;
  readonly capH: number;
  readonly corW: number;
  readonly corH: number;
  readonly hasHost: boolean;
  readonly compLeftInBg: number;
  readonly compTopInBg: number;
  readonly compWidthInBg: number;
  readonly compHeightInBg: number;
  /** Top-cap anchor rect in `bgCanvas` coordinates (matches top attached banner when present, else main card). */
  readonly capLeftInBg: number;
  readonly capTopInBg: number;
  readonly capWidthInBg: number;
  readonly capPadX: number;
  readonly capTopY: number;
  readonly cornerRadius: number;
}

export interface SceneInitContext {
  readonly theme: SeasonalThemeDefinition;
  readonly isLight: boolean;
  readonly tuning: SeasonalThemeTuning;
  readonly alphaBoost: number;
}

export interface SceneFrameState {
  readonly time: number;
  readonly dtSeconds: number;
  readonly dtScale: number;
  readonly isLight: boolean;
  readonly reducedMotion: boolean;
  readonly tuning: SeasonalThemeTuning;
  readonly alphaBoost: number;
  readonly layout: SceneLayout;
}

export interface ThemeScene {
  readonly id: SeasonalThemeId;
  /** Whether the cap canvas should redraw on every animated frame (vs only when dirty). */
  readonly animatedCap: boolean;
  /** Whether the ground layer animates every frame (vs cached statically). */
  readonly animatedGround: boolean;
  /** Optional: set true when corner canvas needs per-frame updates (e.g. cobweb spider). */
  readonly animatedCorners?: boolean;
  /** Initialize or re-seed particles & state after layout is ready. */
  init(layout: SceneLayout): void;
  /** Optional hook when canvas dimensions change after init. */
  onResize?(layout: SceneLayout): void;
  /** Optional: immediately trigger a random unseen event (used by the quick-popover sparkle button). */
  triggerRandomEvent?(layout: SceneLayout): void;
  /** Advance simulation by one frame. Return `{ capDirty?, groundDirty?, cornersDirty? }`. */
  update(state: SceneFrameState): {
    capDirty?: boolean;
    groundDirty?: boolean;
    cornersDirty?: boolean;
  } | void;
  /** Draw atmospheric particles & background cameos (clipped around composer host). */
  drawBg(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
  /** Draw bottom-edge and side-margin ground diorama (clipped around composer host). */
  drawGround(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
  /** Draw composer top-edge cap & shoulder decorations. */
  drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
  /** Draw composer rounded-card corner illustrations (already clipped to rounded-2xl). */
  drawCorners(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
}

export type ThemeSceneFactory = (initCtx: SceneInitContext) => ThemeScene;
