import { observeResize } from "../../lib/observeResize";
import type { SeasonalThemeDefinition } from "./registry";
import { createThemeScene } from "./scenes";
import { DEFAULT_SEASONAL_THEME_TUNING, type SeasonalThemeTuning } from "./store";
import {
  CAP_HEIGHT,
  CAP_SIDE_PAD,
  CAP_TOP_OFFSET,
  COMPOSER_CORNER_RADIUS,
  type SceneFrameState,
  type SceneLayout,
} from "./types";

const FOCUSED_FRAME_MS = 1000 / 24;

interface CutoutRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly radii: number | [number, number, number, number];
}

export interface SeasonalRendererTargets {
  readonly overlayEl: HTMLElement;
  readonly bgCanvas: HTMLCanvasElement;
  readonly capCanvas: HTMLCanvasElement;
  readonly cornerCanvas: HTMLCanvasElement;
}

export interface SeasonalRendererOptions {
  readonly theme: SeasonalThemeDefinition;
  readonly isLight: boolean;
  readonly tuning?: SeasonalThemeTuning;
}

export function mountSeasonalRenderer(
  targets: SeasonalRendererTargets,
  options: SeasonalRendererOptions,
): () => void {
  const { overlayEl, bgCanvas, capCanvas, cornerCanvas } = targets;
  const bgCtx = bgCanvas.getContext("2d");
  const capCtx = capCanvas.getContext("2d");
  const cornerCtx = cornerCanvas.getContext("2d");
  if (!bgCtx || !capCtx || !cornerCtx) {
    return () => {};
  }

  const theme = options.theme;
  const isLight = options.isLight;
  const tuning = options.tuning ?? DEFAULT_SEASONAL_THEME_TUNING;
  const alphaBoost = Math.max(1, tuning.intensity);

  const scene = createThemeScene({ theme, isLight, tuning, alphaBoost });

  let disposed = false;
  let rafId: number | null = null;
  let syncRafId: number | null = null;
  let lastTimestamp: number | null = null;
  let lastRenderTimestamp = 0;
  let time = 0;
  let windowFocused = typeof document.hasFocus === "function" ? document.hasFocus() : true;

  let bgW = 0;
  let bgH = 0;
  let capW = 0;
  let capH = CAP_HEIGHT;
  let corW = 0;
  let corH = 0;
  let hasHost = false;
  let compLeftInBg = 0;
  let compTopInBg = 0;
  let compWidthInBg = 0;
  let compHeightInBg = 0;
  let capLeftInBg = 0;
  let capTopInBg = 0;
  let capWidthInBg = 0;
  let extraCutouts: CutoutRect[] = [];

  let initialized = false;
  let capDirty = true;
  let groundDirty = true;
  let cornersDirty = true;

  const groundCacheCanvas = document.createElement("canvas");
  const groundCacheCtx = groundCacheCanvas.getContext("2d");

  let lastCapLeft = "";
  let lastCapTop = "";
  let lastCapWStyle = "";
  let lastCapHStyle = "";
  let lastCorLeft = "";
  let lastCorTop = "";
  let lastCorWStyle = "";
  let lastCorHStyle = "";
  let lastHostDisplay = "";
  let lastOverlayLeft = Number.NaN;
  let lastOverlayTop = Number.NaN;
  let lastBgLeft = Number.NaN;
  let lastBgTop = Number.NaN;
  let lastHostRectLeft = Number.NaN;
  let lastHostRectTop = Number.NaN;
  let lastHostRectW = Number.NaN;
  let lastHostRectH = Number.NaN;
  let lastMainRectTop = Number.NaN;
  let lastMainRectLeft = Number.NaN;
  let lastBannerCount = -1;
  let lastHostRef: HTMLElement | null = null;

  const reducedMotionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let reducedMotion = reducedMotionQuery?.matches ?? false;

  const isPaused = (): boolean => reducedMotion || document.hidden || !windowFocused;

  const findHostElement = (): HTMLElement | null =>
    overlayEl.parentElement?.querySelector<HTMLElement>('[data-slot="composer-host"]') ?? null;

  const findMainSurfaceElement = (hostEl: HTMLElement): HTMLElement | null =>
    hostEl.querySelector<HTMLElement>('[data-chat-composer-main-surface="true"]');

  const findAttachedBannerElements = (hostEl: HTMLElement): HTMLElement[] =>
    Array.from(hostEl.querySelectorAll<HTMLElement>('[data-composer-banner-surface="attached"]'));

  const getLayout = (): SceneLayout => ({
    bgW,
    bgH,
    capW,
    capH,
    corW,
    corH,
    hasHost,
    compLeftInBg,
    compTopInBg,
    compWidthInBg,
    compHeightInBg,
    capLeftInBg,
    capTopInBg,
    capWidthInBg,
    capPadX: CAP_SIDE_PAD,
    capTopY: CAP_TOP_OFFSET,
    cornerRadius: COMPOSER_CORNER_RADIUS,
  });

  const makeFrameState = (dtSeconds: number, dtScale: number): SceneFrameState => ({
    time,
    dtSeconds,
    dtScale,
    isLight,
    reducedMotion,
    tuning,
    alphaBoost,
    layout: getLayout(),
  });

  const beginHostCutoutClip = (): boolean => {
    if (!hasHost || compWidthInBg <= 2 || compHeightInBg <= 2) return false;
    bgCtx.save();
    bgCtx.beginPath();
    bgCtx.rect(0, 0, bgW, bgH);
    bgCtx.roundRect(
      compLeftInBg,
      compTopInBg,
      compWidthInBg,
      compHeightInBg,
      COMPOSER_CORNER_RADIUS,
    );
    for (const cutout of extraCutouts) {
      if (cutout.w > 2 && cutout.h > 1) {
        bgCtx.roundRect(cutout.x, cutout.y, cutout.w, cutout.h, cutout.radii);
      }
    }
    bgCtx.clip("evenodd");
    return true;
  };

  const renderGround = (state: SceneFrameState): void => {
    if (!tuning.showGround || bgW < 20 || bgH < 20) return;
    if (scene.animatedGround || !groundCacheCtx) {
      bgCtx.save();
      scene.drawGround(bgCtx, state);
      bgCtx.restore();
      return;
    }
    if (groundDirty || groundCacheCanvas.width !== bgW || groundCacheCanvas.height !== bgH) {
      if (groundCacheCanvas.width !== bgW || groundCacheCanvas.height !== bgH) {
        groundCacheCanvas.width = bgW;
        groundCacheCanvas.height = bgH;
      } else {
        groundCacheCtx.clearRect(0, 0, bgW, bgH);
      }
      groundCacheCtx.save();
      scene.drawGround(groundCacheCtx, state);
      groundCacheCtx.restore();
      groundDirty = false;
    }
    bgCtx.drawImage(groundCacheCanvas, 0, 0);
  };

  const renderCorners = (state: SceneFrameState): void => {
    cornerCtx.clearRect(0, 0, corW, corH);
    if (!tuning.showCorners || !hasHost || corW < 2 || corH < 2) return;

    cornerCtx.save();
    cornerCtx.beginPath();
    cornerCtx.roundRect(0, 0, corW, corH, COMPOSER_CORNER_RADIUS);
    cornerCtx.clip();

    // Subtle thematic border tint aligned with the visible composer card's rounded-2xl edge
    cornerCtx.save();
    cornerCtx.strokeStyle = isLight ? theme.composerBorderLight : theme.composerBorderDark;
    cornerCtx.lineWidth = 1;
    cornerCtx.beginPath();
    cornerCtx.roundRect(0.5, 0.5, corW - 1, corH - 1, COMPOSER_CORNER_RADIUS);
    cornerCtx.stroke();
    cornerCtx.restore();

    scene.drawCorners(cornerCtx, state);
    cornerCtx.restore();
  };

  const renderCap = (state: SceneFrameState): void => {
    capCtx.clearRect(0, 0, capW, capH);
    if (!tuning.showCap || !hasHost || capW < 40) return;
    capCtx.save();
    scene.drawCap(capCtx, state);
    capCtx.restore();
  };

  const renderStaticScene = (): void => {
    const state = makeFrameState(0, 0);
    bgCtx.clearRect(0, 0, bgW, bgH);
    const clipped = beginHostCutoutClip();
    renderGround(state);
    if (clipped) bgCtx.restore();
    renderCap(state);
    capDirty = false;
    renderCorners(state);
    cornersDirty = false;
  };

  const syncGeometry = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const bgRect = bgCanvas.getBoundingClientRect();
    const nextBgW = Math.max(1, Math.round(bgRect.width));
    const nextBgH = Math.max(1, Math.round(bgRect.height));
    let anyResized = false;
    if (nextBgW !== bgW || nextBgH !== bgH) {
      bgW = nextBgW;
      bgH = nextBgH;
      // 1x CSS-pixel resolution on the soft particle canvas cuts GPU fill-rate by up to 4x on HiDPI displays.
      bgCanvas.width = bgW;
      bgCanvas.height = bgH;
      bgCtx.setTransform(1, 0, 0, 1, 0, 0);
      groundDirty = true;
      anyResized = true;
    }

    const hostEl = findHostElement();
    lastHostRef = hostEl;
    if (!hostEl) {
      hasHost = false;
      extraCutouts = [];
      lastHostRectLeft = Number.NaN;
      lastHostRectTop = Number.NaN;
      lastHostRectW = Number.NaN;
      lastHostRectH = Number.NaN;
      lastBannerCount = 0;
      if (lastHostDisplay !== "none") {
        lastHostDisplay = "none";
        capCanvas.style.display = "none";
        cornerCanvas.style.display = "none";
      }
      if (initialized && anyResized) {
        scene.onResize?.(getLayout());
      }
      return;
    }

    const overlayRect = overlayEl.getBoundingClientRect();
    const hostRect = hostEl.getBoundingClientRect();
    lastBgLeft = bgRect.left;
    lastBgTop = bgRect.top;
    lastOverlayLeft = overlayRect.left;
    lastOverlayTop = overlayRect.top;
    lastHostRectLeft = hostRect.left;
    lastHostRectTop = hostRect.top;
    lastHostRectW = hostRect.width;
    lastHostRectH = hostRect.height;
    if (hostRect.width < 2 || hostRect.height < 2) {
      hasHost = false;
      extraCutouts = [];
      lastBannerCount = 0;
      if (lastHostDisplay !== "none") {
        lastHostDisplay = "none";
        capCanvas.style.display = "none";
        cornerCanvas.style.display = "none";
      }
      return;
    }

    const mainSurfaceEl = findMainSurfaceElement(hostEl);
    const mainRect = mainSurfaceEl ? mainSurfaceEl.getBoundingClientRect() : null;
    const hasValidMainRect = mainRect !== null && mainRect.width >= 2 && mainRect.height >= 2;
    lastMainRectLeft = mainRect ? mainRect.left : Number.NaN;
    lastMainRectTop = mainRect ? mainRect.top : Number.NaN;

    const visibleBanners: Array<{
      readonly el: HTMLElement;
      readonly rect: DOMRect;
      readonly isWide: boolean;
    }> = [];
    for (const bannerEl of findAttachedBannerElements(hostEl)) {
      const rect = bannerEl.getBoundingClientRect();
      if (rect.width >= 2 && rect.height >= 2) {
        const refWidth = hasValidMainRect ? mainRect.width : hostRect.width;
        const isContentTab =
          bannerEl.getAttribute("data-composer-banner-width") === "content" ||
          bannerEl.hasAttribute("data-composer-shoulder-tab");
        const isWide = !isContentTab && rect.width >= refWidth * 0.5;
        visibleBanners.push({ el: bannerEl, rect, isWide });
      }
    }
    lastBannerCount = visibleBanners.length;

    // When an attached banner (usage limit warning, error, approval, reply, etc.) is present,
    // ComposerSurface.Host hides its own glass/border and ComposerMainSurface becomes the
    // visible rounded-2xl writing box, while the attached banner sits inset above it.
    const cardRect = visibleBanners.length > 0 && hasValidMainRect ? mainRect : hostRect;

    let topWideBannerRect: DOMRect | null = null;
    for (const banner of visibleBanners) {
      if (!banner.isWide) continue;
      if (topWideBannerRect === null || banner.rect.top < topWideBannerRect.top) {
        topWideBannerRect = banner.rect;
      }
    }
    const capAnchorRect = topWideBannerRect ?? cardRect;

    // Build non-overlapping evenodd cutouts above cardRect so particles never clip in the
    // 22px empty air beside an inset banner, and never double-overlap cardRect (which would
    // invert Canvas2D evenodd winding).
    const nextExtraCutouts: CutoutRect[] = [];
    if (visibleBanners.length > 0) {
      let colMinLeft = Number.POSITIVE_INFINITY;
      let colMinTop = Number.POSITIVE_INFINITY;
      let colMaxRight = Number.NEGATIVE_INFINITY;
      let hasWideCol = false;
      const sideTabs: DOMRect[] = [];

      for (const banner of visibleBanners) {
        if (banner.rect.top >= cardRect.top - 1) continue;
        if (banner.isWide) {
          hasWideCol = true;
          colMinLeft = Math.min(colMinLeft, banner.rect.left);
          colMinTop = Math.min(colMinTop, banner.rect.top);
          colMaxRight = Math.max(colMaxRight, banner.rect.right);
        } else {
          sideTabs.push(banner.rect);
        }
      }

      if (hasWideCol && colMaxRight > colMinLeft + 2) {
        const cutH = Math.max(0, cardRect.top - colMinTop);
        if (cutH > 1) {
          const r = Math.min(COMPOSER_CORNER_RADIUS, cutH, (colMaxRight - colMinLeft) * 0.5);
          nextExtraCutouts.push({
            x: colMinLeft - bgRect.left,
            y: colMinTop - bgRect.top,
            w: colMaxRight - colMinLeft,
            h: cutH,
            radii: [r, r, 0, 0],
          });
        }
      }

      for (const tab of sideTabs) {
        const clampedLeft = hasWideCol ? Math.max(tab.left, colMaxRight) : tab.left;
        const cutW = tab.right - clampedLeft;
        const cutH = Math.max(0, cardRect.top - tab.top);
        if (cutW > 2 && cutH > 1) {
          const r = Math.min(COMPOSER_CORNER_RADIUS, cutH, cutW * 0.5);
          nextExtraCutouts.push({
            x: clampedLeft - bgRect.left,
            y: tab.top - bgRect.top,
            w: cutW,
            h: cutH,
            radii: [r, r, 0, 0],
          });
        }
      }
    }
    extraCutouts = nextExtraCutouts;

    hasHost = true;
    if (lastHostDisplay !== "block") {
      lastHostDisplay = "block";
      capCanvas.style.display = "block";
      cornerCanvas.style.display = "block";
    }

    const corLeft = cardRect.left - overlayRect.left;
    const corTop = cardRect.top - overlayRect.top;
    const nextCorW = Math.max(1, Math.round(cardRect.width));
    const nextCorH = Math.max(1, Math.round(cardRect.height));

    const capLeft = capAnchorRect.left - overlayRect.left;
    const capTop = capAnchorRect.top - overlayRect.top;
    const nextCapW = Math.max(1, Math.round(capAnchorRect.width)) + CAP_SIDE_PAD * 2;

    const nextCapLeft = `${capLeft - CAP_SIDE_PAD}px`;
    const nextCapTop = `${capTop - CAP_TOP_OFFSET}px`;
    const nextCapWStyle = `${nextCapW}px`;
    const nextCapHStyle = `${CAP_HEIGHT}px`;
    if (nextCapLeft !== lastCapLeft) {
      lastCapLeft = nextCapLeft;
      capCanvas.style.left = nextCapLeft;
    }
    if (nextCapTop !== lastCapTop) {
      lastCapTop = nextCapTop;
      capCanvas.style.top = nextCapTop;
    }
    if (nextCapWStyle !== lastCapWStyle) {
      lastCapWStyle = nextCapWStyle;
      capCanvas.style.width = nextCapWStyle;
    }
    if (nextCapHStyle !== lastCapHStyle) {
      lastCapHStyle = nextCapHStyle;
      capCanvas.style.height = nextCapHStyle;
    }

    const nextCorLeft = `${corLeft}px`;
    const nextCorTop = `${corTop}px`;
    const nextCorWStyle = `${nextCorW}px`;
    const nextCorHStyle = `${nextCorH}px`;
    if (nextCorLeft !== lastCorLeft) {
      lastCorLeft = nextCorLeft;
      cornerCanvas.style.left = nextCorLeft;
    }
    if (nextCorTop !== lastCorTop) {
      lastCorTop = nextCorTop;
      cornerCanvas.style.top = nextCorTop;
    }
    if (nextCorWStyle !== lastCorWStyle) {
      lastCorWStyle = nextCorWStyle;
      cornerCanvas.style.width = nextCorWStyle;
    }
    if (nextCorHStyle !== lastCorHStyle) {
      lastCorHStyle = nextCorHStyle;
      cornerCanvas.style.height = nextCorHStyle;
    }

    const nextCompLeftInBg = cardRect.left - bgRect.left;
    const nextCompTopInBg = cardRect.top - bgRect.top;
    const nextCapLeftInBg = capAnchorRect.left - bgRect.left;
    const nextCapTopInBg = capAnchorRect.top - bgRect.top;
    if (
      Math.abs(nextCompLeftInBg - compLeftInBg) > 0.5 ||
      Math.abs(nextCompTopInBg - compTopInBg) > 0.5 ||
      Math.abs(cardRect.width - compWidthInBg) > 0.5 ||
      Math.abs(cardRect.height - compHeightInBg) > 0.5 ||
      Math.abs(nextCapLeftInBg - capLeftInBg) > 0.5 ||
      Math.abs(nextCapTopInBg - capTopInBg) > 0.5 ||
      Math.abs(capAnchorRect.width - capWidthInBg) > 0.5
    ) {
      groundDirty = true;
      anyResized = true;
    }
    compLeftInBg = nextCompLeftInBg;
    compTopInBg = nextCompTopInBg;
    compWidthInBg = cardRect.width;
    compHeightInBg = cardRect.height;
    capLeftInBg = nextCapLeftInBg;
    capTopInBg = nextCapTopInBg;
    capWidthInBg = capAnchorRect.width;

    let capResized = false;
    if (nextCapW !== capW || capH !== CAP_HEIGHT) {
      capW = nextCapW;
      capH = CAP_HEIGHT;
      capCanvas.width = Math.round(capW * dpr);
      capCanvas.height = Math.round(capH * dpr);
      capCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      capResized = true;
      anyResized = true;
    }

    let cornersResized = false;
    if (nextCorW !== corW || nextCorH !== corH) {
      corW = nextCorW;
      corH = nextCorH;
      cornerCanvas.width = Math.round(corW * dpr);
      cornerCanvas.height = Math.round(corH * dpr);
      cornerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cornersResized = true;
      anyResized = true;
    }

    if (initialized && anyResized) {
      scene.onResize?.(getLayout());
    }

    if (initialized) {
      const state = makeFrameState(0, 0);
      if (cornersResized || cornersDirty) {
        renderCorners(state);
        cornersDirty = false;
      }
      if (capResized || capDirty) {
        renderCap(state);
        capDirty = false;
      }
      if (isPaused()) {
        bgCtx.clearRect(0, 0, bgW, bgH);
        const clipped = beginHostCutoutClip();
        renderGround(state);
        if (clipped) bgCtx.restore();
      }
    }
  };

  const scheduleSyncGeometry = (): void => {
    if (disposed || syncRafId !== null) return;
    syncRafId = requestAnimationFrame(() => {
      syncRafId = null;
      if (disposed) return;
      attachHostObservers();
      syncGeometry();
    });
  };

  const stopLoop = (): void => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTimestamp = null;
  };

  const needsGeometrySync = (): boolean => {
    const bgRect = bgCanvas.getBoundingClientRect();
    if (
      Math.abs(bgRect.left - lastBgLeft) >= 0.5 ||
      Math.abs(bgRect.top - lastBgTop) >= 0.5 ||
      Math.abs(Math.round(bgRect.width) - bgW) >= 1 ||
      Math.abs(Math.round(bgRect.height) - bgH) >= 1
    ) {
      return true;
    }
    const overlayRect = overlayEl.getBoundingClientRect();
    if (
      Math.abs(overlayRect.left - lastOverlayLeft) >= 0.5 ||
      Math.abs(overlayRect.top - lastOverlayTop) >= 0.5
    ) {
      return true;
    }
    const hostEl = findHostElement();
    if (hostEl !== lastHostRef) return true;
    if (!hostEl) return false;
    const hostRect = hostEl.getBoundingClientRect();
    if (
      Math.abs(hostRect.left - lastHostRectLeft) >= 0.5 ||
      Math.abs(hostRect.top - lastHostRectTop) >= 0.5 ||
      Math.abs(hostRect.width - lastHostRectW) >= 0.5 ||
      Math.abs(hostRect.height - lastHostRectH) >= 0.5
    ) {
      return true;
    }
    if (lastBannerCount > 0) {
      const mainEl = findMainSurfaceElement(hostEl);
      const mainRect = mainEl ? mainEl.getBoundingClientRect() : null;
      if (
        mainRect &&
        (Math.abs(mainRect.left - lastMainRectLeft) >= 0.5 ||
          Math.abs(mainRect.top - lastMainRectTop) >= 0.5)
      ) {
        return true;
      }
    }
    return false;
  };

  const step = (timestamp: number): void => {
    rafId = null;
    if (disposed || isPaused()) {
      return;
    }

    if (lastRenderTimestamp !== 0 && timestamp - lastRenderTimestamp < FOCUSED_FRAME_MS) {
      rafId = requestAnimationFrame(step);
      return;
    }
    lastRenderTimestamp = timestamp;

    // Catch pure position shifts (e.g., --chat-lane-inset changes or draft-hero FLIP transforms)
    // where ResizeObserver does not fire because element width/height stayed unchanged.
    if (needsGeometrySync()) {
      attachHostObservers();
      syncGeometry();
    }

    const dtSeconds =
      lastTimestamp === null ? 1 / 24 : Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;
    const effectiveDt = dtSeconds * tuning.speed;
    const dtScale = effectiveDt * 60;
    time += effectiveDt;

    const state = makeFrameState(effectiveDt, dtScale);
    const flags = scene.update(state);
    if (flags?.capDirty) capDirty = true;
    if (flags?.groundDirty) groundDirty = true;
    if (flags?.cornersDirty) cornersDirty = true;

    bgCtx.clearRect(0, 0, bgW, bgH);
    const clipped = beginHostCutoutClip();
    bgCtx.save();
    scene.drawBg(bgCtx, state);
    bgCtx.restore();
    renderGround(state);
    if (clipped) {
      bgCtx.restore();
    }

    if (capDirty || scene.animatedCap) {
      renderCap(state);
      capDirty = false;
    }

    if (cornersDirty || scene.animatedCorners) {
      renderCorners(state);
      cornersDirty = false;
    }

    rafId = requestAnimationFrame(step);
  };

  const updatePlayback = (): void => {
    if (disposed) return;
    if (isPaused()) {
      stopLoop();
      renderStaticScene();
      return;
    }
    if (rafId === null) {
      lastTimestamp = null;
      lastRenderTimestamp = 0;
      rafId = requestAnimationFrame(step);
    }
  };

  const handleVisibilityChange = (): void => {
    if (typeof document.hasFocus === "function") {
      windowFocused = document.hasFocus();
    }
    updatePlayback();
  };

  const handleWindowFocus = (): void => {
    windowFocused = true;
    updatePlayback();
  };

  const handleWindowBlur = (): void => {
    windowFocused = false;
    updatePlayback();
  };

  const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
    reducedMotion = event.matches;
    updatePlayback();
  };

  const handleManualTriggerEvent = (): void => {
    if (disposed || !initialized) return;
    scene.triggerRandomEvent?.(getLayout());
    capDirty = true;
    groundDirty = true;
    cornersDirty = true;
    if (isPaused()) {
      renderStaticScene();
    }
  };

  let observedDynamicKey = "";
  let observedDynamicTargets: Element[] = [];
  let disconnectDynamicResize: (() => void) | null = null;
  const baseTargets: Element[] = overlayEl.parentElement
    ? [overlayEl, overlayEl.parentElement]
    : [overlayEl];
  const disconnectBaseResize = observeResize(baseTargets, scheduleSyncGeometry);

  const attachHostObservers = (): void => {
    const hostEl = findHostElement();
    const targetsToWatch: Element[] = [];
    if (hostEl) {
      targetsToWatch.push(hostEl);
      const mainSurface = findMainSurfaceElement(hostEl);
      if (mainSurface) targetsToWatch.push(mainSurface);
      for (const banner of findAttachedBannerElements(hostEl)) {
        targetsToWatch.push(banner);
      }
    }
    const nextKey = String(targetsToWatch.length);
    if (
      disconnectDynamicResize !== null &&
      nextKey === observedDynamicKey &&
      targetsToWatch.every((el, idx) => el === observedDynamicTargets[idx])
    ) {
      return;
    }
    disconnectDynamicResize?.();
    disconnectDynamicResize = null;
    observedDynamicTargets = targetsToWatch;
    observedDynamicKey = nextKey;
    if (targetsToWatch.length > 0) {
      disconnectDynamicResize = observeResize(targetsToWatch, scheduleSyncGeometry);
    }
  };
  attachHostObservers();

  const mutationObserver = new MutationObserver((records) => {
    for (const record of records) {
      if (!overlayEl.contains(record.target)) {
        scheduleSyncGeometry();
        return;
      }
    }
  });
  if (overlayEl.parentElement) {
    mutationObserver.observe(overlayEl.parentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-composer-banner-surface", "data-chat-composer-mobile-collapsed"],
    });
  }

  const chatCanvasEl = overlayEl.closest<HTMLElement>("[data-chat-canvas]");
  const canvasStyleObserver = new MutationObserver(() => {
    scheduleSyncGeometry();
  });
  if (chatCanvasEl) {
    canvasStyleObserver.observe(chatCanvasEl, {
      attributes: true,
      attributeFilter: ["style", "class", "data-preview-overlaps-chat"],
    });
  }

  const handleLayoutTransition = (event: Event): void => {
    if (event.target instanceof Node && !overlayEl.contains(event.target)) {
      scheduleSyncGeometry();
    }
  };
  const transitionRoot = chatCanvasEl ?? overlayEl.parentElement;
  transitionRoot?.addEventListener("transitionend", handleLayoutTransition, true);
  transitionRoot?.addEventListener("animationend", handleLayoutTransition, true);

  window.addEventListener("resize", scheduleSyncGeometry);
  window.addEventListener("focus", handleWindowFocus);
  window.addEventListener("blur", handleWindowBlur);
  window.addEventListener("t3code:seasonal-trigger-event", handleManualTriggerEvent);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  reducedMotionQuery?.addEventListener("change", handleReducedMotionChange);

  syncGeometry();
  scene.init(getLayout());
  initialized = true;
  renderStaticScene();
  updatePlayback();

  return () => {
    disposed = true;
    stopLoop();
    if (syncRafId !== null) {
      cancelAnimationFrame(syncRafId);
      syncRafId = null;
    }
    disconnectBaseResize();
    disconnectDynamicResize?.();
    mutationObserver.disconnect();
    canvasStyleObserver.disconnect();
    transitionRoot?.removeEventListener("transitionend", handleLayoutTransition, true);
    transitionRoot?.removeEventListener("animationend", handleLayoutTransition, true);
    window.removeEventListener("resize", scheduleSyncGeometry);
    window.removeEventListener("focus", handleWindowFocus);
    window.removeEventListener("blur", handleWindowBlur);
    window.removeEventListener("t3code:seasonal-trigger-event", handleManualTriggerEvent);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    reducedMotionQuery?.removeEventListener("change", handleReducedMotionChange);
    bgCtx.clearRect(0, 0, bgW, bgH);
    capCtx.clearRect(0, 0, capW, capH);
    cornerCtx.clearRect(0, 0, corW, corH);
  };
}
