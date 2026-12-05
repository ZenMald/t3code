import { observeResize } from "../../lib/observeResize";
import type { SeasonalThemeDefinition, SeasonalThemeId } from "./registry";
import { DEFAULT_SEASONAL_THEME_TUNING, type SeasonalThemeTuning } from "./store";

const DRIFT_BINS = 72;
const GROUND_BINS = 96;
const CAP_HEIGHT = 36;
const CAP_TOP_OFFSET = 22;
const CAP_SIDE_PAD = 4;
const FOCUSED_FRAME_MS = 1000 / 20;
const UNFOCUSED_FRAME_MS = 1000 / 8;

// Matches the previous CSS mask-image fade without an extra GPU compositor mask pass.
function verticalFade(y: number, height: number): number {
  if (height <= 0) return 1;
  const u = y / height;
  if (u <= 0) return 0;
  if (u >= 0.72) return 1;
  if (u < 0.26) return (u / 0.26) * 0.45;
  if (u < 0.52) return 0.45 + ((u - 0.26) / 0.26) * 0.45;
  return 0.9 + ((u - 0.52) / 0.2) * 0.1;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  rot?: number;
  vrot?: number;
  color?: string;
  isHeart?: boolean;
  isLantern?: boolean;
  isBat?: boolean;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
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

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(x, y, x - size, y, x - size, y + size * 0.45);
  ctx.bezierCurveTo(x - size, y + size * 0.9, x, y + size * 1.25, x, y + size * 1.5);
  ctx.bezierCurveTo(x, y + size * 1.25, x + size, y + size * 0.9, x + size, y + size * 0.45);
  ctx.bezierCurveTo(x + size, y, x, y, x, y + size * 0.3);
  ctx.fill();
}

function drawBat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flap: number,
): void {
  const wingY = Math.sin(flap) * size * 0.55;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - size * 0.6, y - size * 0.6 + wingY, x - size * 1.4, y + wingY);
  ctx.quadraticCurveTo(x - size * 0.6, y + size * 0.2, x, y + size * 0.25);
  ctx.quadraticCurveTo(x + size * 0.6, y + size * 0.2, x + size * 1.4, y + wingY);
  ctx.quadraticCurveTo(x + size * 0.6, y - size * 0.6 + wingY, x, y);
  ctx.fill();
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  leanDir: number,
  sway: number,
  color: string,
): void {
  const tipX = baseX + leanDir * height * 0.28 + sway * 4.5;
  const tipY = baseY - height;
  const ctrlX = baseX + leanDir * height * 0.08 + sway * 1.5;
  const ctrlY = baseY - height * 0.52;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  // Tapered curved trunk
  ctx.beginPath();
  ctx.moveTo(baseX - 3.6, baseY);
  ctx.quadraticCurveTo(ctrlX - 2.1, ctrlY, tipX - 1.2, tipY);
  ctx.lineTo(tipX + 1.2, tipY);
  ctx.quadraticCurveTo(ctrlX + 2.1, ctrlY, baseX + 3.6, baseY);
  ctx.closePath();
  ctx.fill();

  // Arching palm fronds fanning from crown
  const frondAngles = [-2.55, -2.0, -1.35, -0.75, -0.2, 0.35] as const;
  for (let i = 0; i < frondAngles.length; i++) {
    const baseAngle = (frondAngles[i] ?? 0) + sway * 0.06;
    const len = height * (0.42 + (i % 2) * 0.08);
    const fx = tipX + Math.cos(baseAngle) * len;
    const fy = tipY + Math.sin(baseAngle) * len + len * 0.28;
    const midX = tipX + Math.cos(baseAngle) * (len * 0.55);
    const midY = tipY + Math.sin(baseAngle) * (len * 0.55) - 5;

    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, fx, fy);
    ctx.stroke();

    // Soft frond leaf blade fill
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY - 4.5, fx, fy);
    ctx.quadraticCurveTo(midX, midY + 4.5, tipX, tipY);
    ctx.fill();
  }
  ctx.restore();
}

function spawnParticle(id: SeasonalThemeId, bgW: number, bgH: number, randomY: boolean): Particle {
  const x = Math.random() * bgW;
  const rises =
    id === "summer" || id === "valentines" || id === "lunar" || id === "diwali" || id === "newyear";
  const y = randomY ? Math.random() * bgH : rises ? bgH + 10 : -12;
  const depth = 0.25 + Math.random() * 0.95;

  if (id === "winter" || id === "christmas") {
    return {
      x,
      y,
      r: 0.9 + depth * 1.7,
      vy: 0.38 + depth * 0.72,
      vx: (Math.random() - 0.5) * 0.32,
      phase: Math.random() * 6.28,
      alpha: 0.28 + depth * 0.58,
    };
  }
  if (id === "spring") {
    return {
      x,
      y,
      r: 3.2 + depth * 3.4,
      vy: 0.5 + depth * 0.55,
      vx: 0.32 + Math.random() * 0.52,
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 0.04,
      phase: Math.random() * 6.28,
      alpha: 0.5 + depth * 0.35,
    };
  }
  if (id === "summer") {
    return {
      x,
      y,
      r: 1.4 + depth * 2.5,
      vy: -(0.2 + depth * 0.35),
      vx: (Math.random() - 0.5) * 0.3,
      phase: Math.random() * 6.28,
      alpha: 0.25 + Math.random() * 0.65,
    };
  }
  if (id === "autumn") {
    const colors = ["#f97316", "#ea580c", "#dc2626", "#eab308", "#d97706"] as const;
    return {
      x,
      y,
      r: 4.2 + depth * 3.4,
      vy: 0.48 + depth * 0.62,
      vx: 0.2 + Math.random() * 0.4,
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 0.045,
      phase: Math.random() * 6.28,
      color: colors[Math.floor(Math.random() * colors.length)] ?? "#f97316",
      alpha: 0.6 + depth * 0.3,
    };
  }
  if (id === "newyear") {
    return {
      x,
      y,
      r: 1.2 + depth * 1.8,
      vy: -(0.35 + depth * 0.55),
      vx: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * 6.28,
      color: Math.random() > 0.3 ? "#fcd34d" : "#fef3c7",
      alpha: 0.4 + Math.random() * 0.55,
    };
  }
  if (id === "valentines") {
    return {
      x,
      y,
      r: 3 + depth * 3.4,
      vy: -(0.35 + depth * 0.45),
      vx: (Math.random() - 0.5) * 0.3,
      phase: Math.random() * 6.28,
      isHeart: Math.random() > 0.35,
      alpha: 0.35 + depth * 0.45,
    };
  }
  if (id === "lunar") {
    const isLantern = Math.random() < 0.22;
    return {
      x,
      y: randomY ? Math.random() * bgH : bgH + 18,
      r: isLantern ? 6.5 + depth * 4 : 1.2 + depth * 1.4,
      vy: isLantern ? -(0.28 + depth * 0.28) : -(0.45 + depth * 0.4),
      vx: (Math.random() - 0.5) * 0.2,
      phase: Math.random() * 6.28,
      isLantern,
      alpha: isLantern ? 0.85 : 0.45 + depth * 0.4,
    };
  }
  if (id === "halloween") {
    const isBat = Math.random() < 0.1;
    const fromLeft = Math.random() < 0.5;
    return {
      x: isBat ? (fromLeft ? -20 : bgW + 20) : x,
      y: isBat ? 44 + Math.random() * (bgH * 0.42) : randomY ? Math.random() * bgH : bgH + 10,
      r: isBat ? 6 + depth * 3 : 1.3 + depth * 2,
      vy: isBat ? (Math.random() - 0.5) * 0.2 : -(0.3 + depth * 0.45),
      vx: isBat ? (fromLeft ? 1.1 : -1.1) : (Math.random() - 0.5) * 0.3,
      phase: Math.random() * 6.28,
      isBat,
      color: Math.random() > 0.45 ? "#fb923c" : "#c084fc",
      alpha: isBat ? 0.65 : 0.4 + depth * 0.45,
    };
  }
  return {
    x,
    y,
    r: 1.4 + depth * 2.4,
    vy: -(0.32 + depth * 0.48),
    vx: (Math.random() - 0.5) * 0.28,
    phase: Math.random() * 6.28,
    color: Math.random() > 0.25 ? "#fbbf24" : Math.random() > 0.5 ? "#fb923c" : "#f472b6",
    alpha: 0.45 + depth * 0.5,
  };
}

function snowCapEnvelope(u: number): number {
  const edgeDist = Math.min(u, 1 - u);
  const t = Math.min(1, Math.max(0, edgeDist / 0.14));
  return t * t * (3 - 2 * t);
}

function snowCapMaxAt(u: number): number {
  const wave = 10.5 + Math.sin(u * 11 + 0.4) * 1.8 + Math.cos(u * 23) * 0.85;
  return snowCapEnvelope(u) * wave;
}

function createInitialSnowDrift(): number[] {
  const drift: number[] = [];
  for (let i = 0; i < DRIFT_BINS; i++) {
    const u = i / (DRIFT_BINS - 1);
    const wave = 5.4 + Math.sin(u * 11 + 0.4) * 1.25 + Math.cos(u * 23) * 0.55;
    drift.push(snowCapEnvelope(u) * wave);
  }
  return drift;
}

function createInitialGroundDrift(): number[] {
  const drift: number[] = [];
  for (let i = 0; i < GROUND_BINS; i++) {
    const u = i / (GROUND_BINS - 1);
    // Gentle rolling drifts that mound subtly toward the left & right side margins
    const sideLift = 0.65 + 0.55 * Math.pow(Math.cos(u * Math.PI), 2);
    const wave = 5.5 + Math.sin(u * 17 + 0.7) * 2.1 + Math.cos(u * 31) * 1.1;
    drift.push(wave * sideLift);
  }
  return drift;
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
  const themeId = theme.id;
  const isLight = options.isLight;
  const tuning = options.tuning ?? DEFAULT_SEASONAL_THEME_TUNING;
  const alphaBoost = Math.max(1, tuning.intensity);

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
  let capDirty = true;
  let groundDirty = true;
  let cornersDrawn = false;
  const groundCacheCanvas = document.createElement("canvas");
  const groundCacheCtx = groundCacheCanvas.getContext("2d");
  const isGroundContinuouslyAnimated = themeId === "summer" || themeId === "christmas";
  let lastCapLeft = "";
  let lastCapTop = "";
  let lastCapWStyle = "";
  let lastCapHStyle = "";
  let lastCorLeft = "";
  let lastCorTop = "";
  let lastCorWStyle = "";
  let lastCorHStyle = "";
  let lastHostDisplay = "";
  let cachedGroundGrad: CanvasGradient | null = null;
  let cachedGroundGradH = -1;
  let cachedOceanGrad: CanvasGradient | null = null;
  let cachedSandGrad: CanvasGradient | null = null;
  let cachedSummerGradH = -1;
  let cachedCapSnowGrad: CanvasGradient | null = null;

  const isCapContinuouslyAnimated =
    themeId === "christmas" ||
    themeId === "spring" ||
    themeId === "summer" ||
    themeId === "newyear" ||
    themeId === "valentines" ||
    themeId === "halloween" ||
    themeId === "lunar" ||
    themeId === "diwali";

  let particles: Particle[] = [];
  let fireworks: FireworkSpark[][] = [];
  let snowDrift = createInitialSnowDrift();
  let groundDrift = createInitialGroundDrift();

  const reducedMotionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let reducedMotion = reducedMotionQuery?.matches ?? false;

  const findHostElement = (): HTMLElement | null =>
    overlayEl.parentElement?.querySelector<HTMLElement>('[data-slot="composer-host"]') ?? null;

  const initParticles = (): void => {
    particles = [];
    fireworks = [];
    const baseCount =
      themeId === "winter" || themeId === "christmas"
        ? 68
        : themeId === "autumn" || themeId === "spring"
          ? 40
          : 48;
    const count = Math.max(4, Math.round(baseCount * tuning.density));
    for (let i = 0; i < count; i++) {
      const particle = spawnParticle(themeId, bgW, bgH, true);
      particle.alpha = Math.min(1, particle.alpha * alphaBoost);
      particles.push(particle);
    }
    snowDrift = createInitialSnowDrift();
    groundDrift = createInitialGroundDrift();
  };

  const drawGroundEffectsTo = (ctx: CanvasRenderingContext2D): void => {
    if (!tuning.showGround || bgW < 20 || bgH < 20) return;

    if (themeId === "winter" || themeId === "christmas") {
      // Soft rolling snowbank along the bottom edge of the chat pane (visible on the left & right sides)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i < GROUND_BINS; i++) {
        const x = (i / (GROUND_BINS - 1)) * bgW;
        const y = bgH - (groundDrift[i] ?? 0);
        if (i === 0) {
          ctx.lineTo(x, y);
        } else {
          const prevX = ((i - 1) / (GROUND_BINS - 1)) * bgW;
          const prevY = bgH - (groundDrift[i - 1] ?? 0);
          ctx.quadraticCurveTo(prevX, prevY, (prevX + x) * 0.5, (prevY + y) * 0.5);
        }
      }
      ctx.lineTo(bgW, bgH - (groundDrift[GROUND_BINS - 1] ?? 0));
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();

      if (!cachedGroundGrad || cachedGroundGradH !== bgH) {
        const grad = ctx.createLinearGradient(0, bgH - 18, 0, bgH + 2);
        if (isLight) {
          grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
          grad.addColorStop(1, "rgba(207, 231, 247, 0.85)");
        } else {
          grad.addColorStop(0, "rgba(232, 242, 252, 0.42)");
          grad.addColorStop(0.55, "rgba(186, 214, 240, 0.24)");
          grad.addColorStop(1, "rgba(148, 184, 218, 0.14)");
        }
        cachedGroundGrad = grad;
        cachedGroundGradH = bgH;
      }
      ctx.fillStyle = cachedGroundGrad;
      ctx.fill();

      // Crisp soft rim highlight along top of the ground drift
      ctx.strokeStyle = isLight ? "rgba(147, 197, 253, 0.35)" : "rgba(241, 245, 249, 0.34)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < GROUND_BINS; i++) {
        const x = (i / (GROUND_BINS - 1)) * bgW;
        const y = bgH - (groundDrift[i] ?? 0);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (themeId === "christmas") {
        // Subtle warm festive ground bokeh along left & right sides
        const bokehCols = ["#ef4444", "#fbbf24", "#22c55e", "#38bdf8"] as const;
        for (let i = 0; i < 10; i++) {
          const side = i % 2 === 0 ? hash01(i + 3) * 0.24 : 0.76 + hash01(i + 11) * 0.24;
          const bx = side * bgW;
          const by = bgH - 6 - hash01(i + 23) * 14;
          const col = bokehCols[i % bokehCols.length] ?? "#fbbf24";
          const pulse = reducedMotion ? 0.35 : 0.18 + 0.25 * Math.abs(Math.sin(time * 1.4 + i));
          ctx.globalAlpha = pulse;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (themeId === "spring") {
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const isLeft = i < 9;
        const u = isLeft ? hash01(i + 1) * 0.28 : 0.72 + hash01(i + 19) * 0.28;
        const x = u * bgW;
        const y = bgH - 3 - hash01(i + 37) * 9;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(hash01(i + 53) * Math.PI);
        ctx.globalAlpha = isLight ? 0.55 : 0.42;
        ctx.fillStyle = i % 2 === 0 ? "#f9a8d4" : "#fbcfe8";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (themeId === "autumn") {
      const cols = ["#f97316", "#dc2626", "#eab308", "#ea580c"] as const;
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const isLeft = i < 9;
        const u = isLeft ? hash01(i + 2) * 0.28 : 0.72 + hash01(i + 21) * 0.28;
        const x = u * bgW;
        const y = bgH - 3 - hash01(i + 41) * 10;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(hash01(i + 61) * Math.PI);
        ctx.globalAlpha = isLight ? 0.6 : 0.48;
        ctx.fillStyle = cols[i % cols.length] ?? "#f97316";
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.4, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (themeId === "summer") {
      ctx.save();
      const sway = reducedMotion ? 0 : Math.sin(time * 0.85);
      const wavePhase = reducedMotion ? 0 : time * 1.1;

      // Soft warm sun peeking on the right side near the horizon
      const sunX = bgW * 0.88;
      const sunY = bgH - 76;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
      sunHalo.addColorStop(0, isLight ? "rgba(251, 191, 36, 0.45)" : "rgba(253, 224, 71, 0.34)");
      sunHalo.addColorStop(0.35, isLight ? "rgba(251, 146, 60, 0.18)" : "rgba(251, 146, 60, 0.14)");
      sunHalo.addColorStop(1, "transparent");
      ctx.fillStyle = sunHalo;
      ctx.fillRect(sunX - 120, sunY - 120, 240, 240);

      ctx.fillStyle = isLight ? "rgba(251, 191, 36, 0.55)" : "rgba(254, 240, 138, 0.52)";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 16, 0, Math.PI * 2);
      ctx.fill();

      if (!cachedOceanGrad || !cachedSandGrad || cachedSummerGradH !== bgH) {
        const oceanGrad = ctx.createLinearGradient(0, bgH - 26, 0, bgH);
        oceanGrad.addColorStop(
          0,
          isLight ? "rgba(14, 165, 233, 0.24)" : "rgba(56, 189, 248, 0.20)",
        );
        oceanGrad.addColorStop(1, isLight ? "rgba(2, 132, 199, 0.12)" : "rgba(14, 165, 233, 0.08)");
        cachedOceanGrad = oceanGrad;

        const sandGrad = ctx.createLinearGradient(0, bgH - 18, 0, bgH + 2);
        if (isLight) {
          sandGrad.addColorStop(0, "rgba(253, 224, 71, 0.42)");
          sandGrad.addColorStop(1, "rgba(245, 158, 11, 0.30)");
        } else {
          sandGrad.addColorStop(0, "rgba(251, 191, 36, 0.28)");
          sandGrad.addColorStop(1, "rgba(180, 83, 9, 0.20)");
        }
        cachedSandGrad = sandGrad;
        cachedSummerGradH = bgH;
      }

      // Gentle ocean wave layer behind the sandy shore
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const y =
          bgH - 16 - Math.sin(u * Math.PI * 5 + wavePhase) * 3.2 - Math.cos(u * Math.PI * 2) * 3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      ctx.fillStyle = cachedOceanGrad;
      ctx.fill();

      // Subtle seafoam wave crest
      ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.45)" : "rgba(224, 242, 254, 0.26)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const y =
          bgH - 16 - Math.sin(u * Math.PI * 5 + wavePhase) * 3.2 - Math.cos(u * Math.PI * 2) * 3;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Golden sandy beach foreground curving gently along the left & right shores
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const shoreLift = Math.pow(Math.cos(u * Math.PI), 2) * 8;
        const y = bgH - 6 - shoreLift - Math.sin(u * Math.PI * 3) * 1.6;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      ctx.fillStyle = cachedSandGrad;
      ctx.fill();

      // Swaying palm tree silhouettes on the left & right side margins when space allows
      if (compLeftInBg > 48 || !hasHost) {
        const palmColor = isLight ? "rgba(15, 23, 42, 0.22)" : "rgba(12, 16, 28, 0.55)";
        const palmColorBack = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(12, 16, 28, 0.36)";
        const leftX = Math.max(26, Math.min(bgW * 0.06, compLeftInBg * 0.45));
        const rightMargin = Math.max(48, bgW - (compLeftInBg + compWidthInBg));
        const rightX = Math.min(bgW - 26, Math.max(bgW * 0.94, bgW - rightMargin * 0.45));

        drawPalmTree(ctx, leftX, bgH - 6, 94, 1, sway, palmColor);
        drawPalmTree(ctx, rightX, bgH - 6, 104, -1, sway * 0.9 + 0.2, palmColor);
        if (rightMargin > 95) {
          drawPalmTree(ctx, rightX - 36, bgH - 5, 68, -0.8, sway * 1.1, palmColorBack);
        }
      }

      ctx.restore();
      return;
    }

    // Subtle side-floor ambient shimmer for New Year, Valentine's, Lunar, Halloween, Diwali
    const sideGlowMap: Partial<Record<SeasonalThemeId, string>> = {
      newyear: isLight ? "rgba(217, 119, 6, 0.13)" : "rgba(252, 211, 77, 0.14)",
      valentines: isLight ? "rgba(244, 63, 94, 0.12)" : "rgba(251, 113, 133, 0.13)",
      lunar: isLight ? "rgba(220, 38, 38, 0.13)" : "rgba(239, 68, 68, 0.16)",
      halloween: isLight ? "rgba(147, 51, 234, 0.14)" : "rgba(168, 85, 247, 0.18)",
      diwali: isLight ? "rgba(245, 158, 11, 0.15)" : "rgba(251, 191, 36, 0.16)",
    };
    const sideCol = sideGlowMap[themeId];
    if (sideCol) {
      const r = Math.min(220, bgW * 0.28);
      const gl = ctx.createRadialGradient(0, bgH, 4, 0, bgH, r);
      gl.addColorStop(0, sideCol);
      gl.addColorStop(1, "transparent");
      ctx.fillStyle = gl;
      ctx.fillRect(0, bgH - r, r, r);

      const gr = ctx.createRadialGradient(bgW, bgH, 4, bgW, bgH, r);
      gr.addColorStop(0, sideCol);
      gr.addColorStop(1, "transparent");
      ctx.fillStyle = gr;
      ctx.fillRect(bgW - r, bgH - r, r, r);
    }
  };

  const drawGroundEffects = (): void => {
    if (!tuning.showGround || bgW < 20 || bgH < 20) return;
    if (isGroundContinuouslyAnimated || !groundCacheCtx) {
      drawGroundEffectsTo(bgCtx);
      return;
    }
    if (groundDirty || groundCacheCanvas.width !== bgW || groundCacheCanvas.height !== bgH) {
      if (groundCacheCanvas.width !== bgW || groundCacheCanvas.height !== bgH) {
        groundCacheCanvas.width = bgW;
        groundCacheCanvas.height = bgH;
      } else {
        groundCacheCtx.clearRect(0, 0, bgW, bgH);
      }
      drawGroundEffectsTo(groundCacheCtx);
      groundDirty = false;
    }
    bgCtx.drawImage(groundCacheCanvas, 0, 0);
  };

  const beginHostCutoutClip = (): boolean => {
    if (!hasHost || compWidthInBg <= 2 || compHeightInBg <= 2) return false;
    bgCtx.save();
    bgCtx.beginPath();
    bgCtx.rect(0, 0, bgW, bgH);
    bgCtx.roundRect(compLeftInBg, compTopInBg, compWidthInBg, compHeightInBg, 16);
    bgCtx.clip("evenodd");
    return true;
  };

  const drawCorners = (): void => {
    cornerCtx.clearRect(0, 0, corW, corH);
    if (!tuning.showCorners || !hasHost || corW < 2 || corH < 2) return;

    const ctx = cornerCtx;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, corW, corH, 16);
    ctx.clip();

    // Subtle thematic border tint aligned with composer-host's rounded-2xl (16px) edge
    ctx.save();
    ctx.strokeStyle = isLight ? theme.composerBorderLight : theme.composerBorderDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(0.5, 0.5, corW - 1, corH - 1, 16);
    ctx.stroke();
    ctx.restore();

    if (themeId === "winter" || themeId === "christmas") {
      // Refined frosted-glass crystalline corners (soft mist + fine frost grain + delicate filaments)
      const frostRgb = isLight ? "56, 189, 248" : "219, 234, 254";
      const crystalRgb = isLight ? "14, 165, 233" : "241, 245, 249";

      const drawFrostedCorner = (
        cx: number,
        cy: number,
        dirX: number,
        dirY: number,
        seedOffset: number,
      ): void => {
        const radius = 108;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
        g.addColorStop(0, `rgba(${frostRgb}, ${isLight ? 0.22 : 0.22})`);
        g.addColorStop(0.42, `rgba(${frostRgb}, ${isLight ? 0.1 : 0.1})`);
        g.addColorStop(0.75, `rgba(${frostRgb}, ${isLight ? 0.03 : 0.03})`);
        g.addColorStop(1, `rgba(${frostRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, corW, corH);

        // Fine crystalline frost grain speckles (like frosted glass in AGY)
        for (let i = 0; i < 64; i++) {
          const ang = hash01(seedOffset + i * 3.1) * (Math.PI * 0.5);
          const dist = Math.pow(hash01(seedOffset + i * 7.3), 1.35) * (radius * 0.82);
          const sx = cx + Math.cos(ang) * dist * dirX;
          const sy = cy + Math.sin(ang) * dist * dirY;
          const fade = 1 - dist / (radius * 0.85);
          const sz = 0.6 + hash01(seedOffset + i * 11.7) * 1.1;
          ctx.fillStyle = `rgba(${crystalRgb}, ${(fade * (isLight ? 0.34 : 0.36)).toFixed(3)})`;
          ctx.fillRect(sx, sy, sz, sz);
        }

        // Delicate, short gossamer frost veins near the outer corner
        ctx.lineWidth = 0.65;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 11) * (Math.PI * 0.46) + 0.02;
          const len = 14 + hash01(seedOffset + i * 19.3) * 28;
          const ex = cx + Math.cos(ang) * len * dirX;
          const ey = cy + Math.sin(ang) * len * dirY;
          const lg = ctx.createLinearGradient(cx, cy, ex, ey);
          lg.addColorStop(0, `rgba(${crystalRgb}, ${isLight ? 0.26 : 0.28})`);
          lg.addColorStop(1, `rgba(${crystalRgb}, 0)`);
          ctx.strokeStyle = lg;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
      };

      // Anchor frost to the full shell's bottom corners so the Local checkout bar blends seamlessly
      drawFrostedCorner(0, corH, 1, -1, 10);
      drawFrostedCorner(corW, corH, -1, -1, 200);

      // Subtle frosted sheen along the top-right corner of the composer card
      const topRightMist = ctx.createRadialGradient(corW, 0, 2, corW, 0, 88);
      topRightMist.addColorStop(0, `rgba(${frostRgb}, ${isLight ? 0.14 : 0.14})`);
      topRightMist.addColorStop(1, `rgba(${frostRgb}, 0)`);
      ctx.fillStyle = topRightMist;
      ctx.fillRect(corW - 90, 0, 90, 90);

      if (themeId === "christmas") {
        ctx.strokeStyle = isLight ? "rgba(21, 128, 61, 0.24)" : "rgba(74, 222, 128, 0.22)";
        ctx.lineWidth = 1.0;
        for (let i = 0; i < 10; i++) {
          const a = Math.PI * 0.55 + i * 0.09;
          ctx.beginPath();
          ctx.moveTo(corW, 0);
          ctx.lineTo(corW + Math.cos(a) * 40, Math.sin(a) * 40);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (themeId === "halloween") {
      const webStroke = isLight ? "rgba(88, 28, 135, 0.22)" : "rgba(226, 232, 240, 0.22)";
      const drawWeb = (
        cx: number,
        cy: number,
        startAng: number,
        endAng: number,
        radius: number,
      ): void => {
        ctx.strokeStyle = webStroke;
        ctx.lineWidth = 0.85;
        const spokes = 6;
        for (let i = 0; i <= spokes; i++) {
          const a = startAng + (endAng - startAng) * (i / spokes);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
          ctx.stroke();
        }
        for (let r = 14; r <= radius; r += 14) {
          ctx.beginPath();
          for (let i = 0; i <= spokes; i++) {
            const a = startAng + (endAng - startAng) * (i / spokes);
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      };
      drawWeb(corW, 0, Math.PI * 0.5, Math.PI, 68);
      drawWeb(0, corH, -Math.PI * 0.5, 0, 56);
      ctx.restore();
      return;
    }

    if (themeId === "lunar" || themeId === "diwali") {
      const col =
        themeId === "lunar"
          ? isLight
            ? "rgba(185, 28, 28, 0.26)"
            : "rgba(251, 191, 36, 0.34)"
          : isLight
            ? "rgba(217, 119, 6, 0.28)"
            : "rgba(251, 191, 36, 0.35)";
      const glow = ctx.createRadialGradient(corW, corH, 2, corW, corH, 96);
      glow.addColorStop(
        0,
        themeId === "lunar" ? "rgba(239, 68, 68, 0.16)" : "rgba(245, 158, 11, 0.18)",
      );
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, corW, corH);

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.25;
      const drawBracket = (x: number, y: number, dx: number, dy: number): void => {
        ctx.beginPath();
        ctx.moveTo(x + dx * 10, y + dy * 28);
        ctx.lineTo(x + dx * 10, y + dy * 10);
        ctx.lineTo(x + dx * 28, y + dy * 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + dx * 16, y + dy * 16, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      };
      drawBracket(0, corH, 1, -1);
      drawBracket(corW, corH, -1, -1);
      ctx.restore();
      return;
    }

    if (themeId === "summer") {
      // Warm sunlit corner flare (top-right) + soft ocean-sand warmth at bottom corners
      const sunCorner = ctx.createRadialGradient(corW, 0, 2, corW, 0, 120);
      sunCorner.addColorStop(0, isLight ? "rgba(251, 191, 36, 0.20)" : "rgba(253, 224, 71, 0.18)");
      sunCorner.addColorStop(1, "transparent");
      ctx.fillStyle = sunCorner;
      ctx.fillRect(0, 0, corW, corH);

      const oceanCorner = ctx.createRadialGradient(0, corH, 2, 0, corH, 110);
      oceanCorner.addColorStop(
        0,
        isLight ? "rgba(14, 165, 233, 0.14)" : "rgba(56, 189, 248, 0.14)",
      );
      oceanCorner.addColorStop(1, "transparent");
      ctx.fillStyle = oceanCorner;
      ctx.fillRect(0, 0, corW, corH);

      const sandCorner = ctx.createRadialGradient(corW, corH, 2, corW, corH, 110);
      sandCorner.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.15)" : "rgba(251, 191, 36, 0.15)");
      sandCorner.addColorStop(1, "transparent");
      ctx.fillStyle = sandCorner;
      ctx.fillRect(0, 0, corW, corH);

      ctx.restore();
      return;
    }

    const glowMap: Partial<Record<SeasonalThemeId, string>> = {
      spring: isLight ? "rgba(244, 114, 182, 0.16)" : "rgba(244, 114, 182, 0.18)",
      autumn: isLight ? "rgba(234, 88, 12, 0.14)" : "rgba(249, 115, 22, 0.18)",
      newyear: isLight ? "rgba(217, 119, 6, 0.14)" : "rgba(252, 211, 77, 0.18)",
      valentines: isLight ? "rgba(244, 63, 94, 0.15)" : "rgba(251, 113, 133, 0.20)",
    };
    const glowColor = glowMap[themeId];
    if (glowColor) {
      const g1 = ctx.createRadialGradient(0, corH, 2, 0, corH, 110);
      g1.addColorStop(0, glowColor);
      g1.addColorStop(1, "transparent");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, corW, corH);

      const g2 = ctx.createRadialGradient(corW, corH, 2, corW, corH, 110);
      g2.addColorStop(0, glowColor);
      g2.addColorStop(1, "transparent");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, corW, corH);
    }
    ctx.restore();
  };

  const drawCap = (): void => {
    capCtx.clearRect(0, 0, capW, capH);
    if (!tuning.showCap || !hasHost || capW < 40) return;

    const ctx = capCtx;
    const baseY = 23;
    const padX = 14;
    const span = capW - padX * 2;

    if (themeId === "winter") {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(padX, baseY + 0.5);
      for (let i = 0; i < DRIFT_BINS; i++) {
        const x = padX + (i / (DRIFT_BINS - 1)) * span;
        const y = baseY - (snowDrift[i] ?? 0);
        if (i === 0) {
          ctx.lineTo(x, y);
        } else {
          const prevX = padX + ((i - 1) / (DRIFT_BINS - 1)) * span;
          const prevY = baseY - (snowDrift[i - 1] ?? 0);
          ctx.quadraticCurveTo(prevX, prevY, (prevX + x) * 0.5, (prevY + y) * 0.5);
        }
      }
      ctx.lineTo(padX + span, baseY + 0.5);
      ctx.closePath();

      if (!cachedCapSnowGrad) {
        const grad = ctx.createLinearGradient(0, baseY - 14, 0, baseY + 2);
        if (isLight) {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(1, "#cfe7f7");
        } else {
          grad.addColorStop(0, "#f8fbff");
          grad.addColorStop(1, "#c8dcf0");
        }
        cachedCapSnowGrad = grad;
      }
      ctx.fillStyle = cachedCapSnowGrad;
      ctx.fill();
      ctx.restore();
      return;
    }

    if (themeId === "christmas") {
      const bulbs = 18;
      ctx.strokeStyle = isLight ? "rgba(21, 128, 61, 0.55)" : "rgba(74, 222, 128, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = padX + u * span;
        const sag = Math.abs(Math.sin(u * Math.PI * 5)) * 4.5;
        const y = baseY - 4 + sag;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const palette = ["#ef4444", "#fbbf24", "#22c55e", "#38bdf8", "#f472b6"] as const;
      for (let i = 0; i < bulbs; i++) {
        const u = (i + 0.5) / bulbs;
        const x = padX + u * span;
        const sag = Math.abs(Math.sin(u * Math.PI * 5)) * 4.5;
        const y = baseY - 1 + sag;
        const col = palette[i % palette.length] ?? "#ef4444";
        const pulse = reducedMotion ? 0.85 : 0.55 + 0.45 * Math.sin(time * 2.4 + i * 1.1);
        ctx.fillStyle = col;
        ctx.globalAlpha = pulse * 0.24;
        ctx.beginPath();
        ctx.arc(x, y, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (themeId === "spring") {
      const spots = [0.08, 0.14, 0.27, 0.44, 0.58, 0.72, 0.81, 0.91] as const;
      for (let i = 0; i < spots.length; i++) {
        const x = padX + (spots[i] ?? 0) * span;
        const y = baseY - 1 - (i % 3);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i * 0.9 - 0.5 + (reducedMotion ? 0 : Math.sin(time + i) * 0.05));
        ctx.fillStyle = i % 2 === 0 ? "#f9a8d4" : "#fbcfe8";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (themeId === "autumn") {
      const spots = [0.07, 0.16, 0.31, 0.52, 0.69, 0.83, 0.92] as const;
      const cols = ["#f97316", "#dc2626", "#eab308", "#ea580c"] as const;
      for (let i = 0; i < spots.length; i++) {
        const x = padX + (spots[i] ?? 0) * span;
        const y = baseY - 1.5;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i % 2 === 0 ? 1 : -1) * (0.2 + (i % 3) * 0.15));
        ctx.fillStyle = cols[i % cols.length] ?? "#f97316";
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.5, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    const shimmerColors: Partial<Record<SeasonalThemeId, readonly [string, string]>> = {
      summer: ["#fde047", "#fb923c"],
      newyear: ["#fef08a", "#f59e0b"],
      valentines: ["#fda4af", "#f43f5e"],
      halloween: ["#f97316", "#a855f7"],
      lunar: ["#ef4444", "#fbbf24"],
      diwali: ["#fbbf24", "#f97316"],
    };
    const [c1, c2] = shimmerColors[themeId] ?? ["#ffffff", "#ffffff"];
    const shift = reducedMotion ? 0.5 : (Math.sin(time * 0.8) + 1) * 0.5;
    const grad = ctx.createLinearGradient(padX, 0, padX + span, 0);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(Math.max(0.15, shift * 0.5), c1);
    grad.addColorStop(Math.min(0.85, 0.5 + shift * 0.35), c2);
    grad.addColorStop(1, "transparent");

    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(padX + 10, baseY);
    ctx.lineTo(padX + span - 10, baseY);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(padX + 10, baseY);
    ctx.lineTo(padX + span - 10, baseY);
    ctx.stroke();
    ctx.restore();

    if (themeId === "newyear" || themeId === "diwali") {
      for (let i = 0; i < 9; i++) {
        const u = 0.1 + (i / 8) * 0.8;
        const x = padX + u * span;
        const tw = reducedMotion ? 0.8 : 0.35 + 0.65 * Math.abs(Math.sin(time * 2 + i * 1.3));
        ctx.fillStyle =
          themeId === "diwali" ? `rgba(251, 191, 36, ${tw})` : `rgba(254, 240, 138, ${tw})`;
        ctx.beginPath();
        ctx.arc(x, baseY - 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const syncGeometry = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const bgRect = bgCanvas.getBoundingClientRect();
    const nextBgW = Math.max(1, Math.round(bgRect.width));
    const nextBgH = Math.max(1, Math.round(bgRect.height));
    if (nextBgW !== bgW || nextBgH !== bgH) {
      bgW = nextBgW;
      bgH = nextBgH;
      // 1x CSS-pixel resolution on the soft particle canvas cuts GPU fill-rate by up to 4x on HiDPI displays.
      bgCanvas.width = bgW;
      bgCanvas.height = bgH;
      bgCtx.setTransform(1, 0, 0, 1, 0, 0);
      groundDirty = true;
    }

    const hostEl = findHostElement();
    if (!hostEl) {
      hasHost = false;
      if (lastHostDisplay !== "none") {
        lastHostDisplay = "none";
        capCanvas.style.display = "none";
        cornerCanvas.style.display = "none";
      }
      return;
    }

    const overlayRect = overlayEl.getBoundingClientRect();
    const hostRect = hostEl.getBoundingClientRect();
    if (hostRect.width < 2 || hostRect.height < 2) {
      hasHost = false;
      if (lastHostDisplay !== "none") {
        lastHostDisplay = "none";
        capCanvas.style.display = "none";
        cornerCanvas.style.display = "none";
      }
      return;
    }

    hasHost = true;
    if (lastHostDisplay !== "block") {
      lastHostDisplay = "block";
      capCanvas.style.display = "block";
      cornerCanvas.style.display = "block";
    }

    const compLeft = hostRect.left - overlayRect.left;
    const compTop = hostRect.top - overlayRect.top;
    const nextCorW = Math.max(1, Math.round(hostRect.width));
    const nextCorH = Math.max(1, Math.round(hostRect.height));
    const nextCapW = nextCorW + CAP_SIDE_PAD * 2;

    const nextCapLeft = `${compLeft - CAP_SIDE_PAD}px`;
    const nextCapTop = `${compTop - CAP_TOP_OFFSET}px`;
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

    const nextCorLeft = `${compLeft}px`;
    const nextCorTop = `${compTop}px`;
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

    compLeftInBg = hostRect.left - bgRect.left;
    compTopInBg = hostRect.top - bgRect.top;
    compWidthInBg = hostRect.width;
    compHeightInBg = hostRect.height;

    let capResized = false;
    if (nextCapW !== capW || capH !== CAP_HEIGHT) {
      capW = nextCapW;
      capH = CAP_HEIGHT;
      capCanvas.width = Math.round(capW * dpr);
      capCanvas.height = Math.round(capH * dpr);
      capCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      capResized = true;
    }

    let cornersResized = false;
    if (nextCorW !== corW || nextCorH !== corH) {
      corW = nextCorW;
      corH = nextCorH;
      cornerCanvas.width = Math.round(corW * dpr);
      cornerCanvas.height = Math.round(corH * dpr);
      cornerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cornersResized = true;
    }

    if (cornersResized || !cornersDrawn) {
      drawCorners();
      cornersDrawn = true;
    }
    if (capResized || capDirty) {
      drawCap();
      capDirty = false;
    }
    if (reducedMotion) {
      bgCtx.clearRect(0, 0, bgW, bgH);
      const clipped = beginHostCutoutClip();
      drawGroundEffects();
      if (clipped) bgCtx.restore();
    }
  };

  const scheduleSyncGeometry = (): void => {
    if (disposed || syncRafId !== null) return;
    syncRafId = requestAnimationFrame(() => {
      syncRafId = null;
      if (disposed) return;
      attachHostObserver();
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

  const snowBuckets: Particle[][] = [[], [], [], []];
  const snowBucketAlphas = [0.22, 0.44, 0.68, 0.9] as const;

  const step = (timestamp: number): void => {
    rafId = null;
    if (disposed || reducedMotion || document.hidden) {
      return;
    }

    const minFrameMs = windowFocused ? FOCUSED_FRAME_MS : UNFOCUSED_FRAME_MS;
    if (lastRenderTimestamp !== 0 && timestamp - lastRenderTimestamp < minFrameMs) {
      rafId = requestAnimationFrame(step);
      return;
    }
    lastRenderTimestamp = timestamp;

    const dtSeconds =
      lastTimestamp === null ? 1 / 30 : Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;
    const dtScale = dtSeconds * 60 * tuning.speed;
    time += dtSeconds * tuning.speed;

    bgCtx.clearRect(0, 0, bgW, bgH);
    const clipped = beginHostCutoutClip();

    if (themeId === "newyear" && Math.random() < 0.022 * dtScale && fireworks.length < 3) {
      const fx = bgW * (0.12 + Math.random() * 0.76);
      const fy = bgH * (0.24 + Math.random() * 0.28);
      const cols = ["#fcd34d", "#f472b6", "#60a5fa", "#fef08a"] as const;
      const color = cols[Math.floor(Math.random() * cols.length)] ?? "#fcd34d";
      const sparks: FireworkSpark[] = [];
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const sp = 0.8 + Math.random() * 1.6;
        sparks.push({
          x: fx,
          y: fy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1,
          color,
        });
      }
      fireworks.push(sparks);
    }

    for (let f = fireworks.length - 1; f >= 0; f--) {
      const group = fireworks[f];
      if (!group) continue;
      let alive = false;
      for (const s of group) {
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.vy += 0.02 * dtScale;
        s.life -= 0.018 * dtScale;
        if (s.life > 0) {
          alive = true;
          const fade = verticalFade(s.y, bgH);
          if (fade > 0.01) {
            bgCtx.globalAlpha = s.life * fade * (isLight ? 0.75 : 0.85);
            bgCtx.fillStyle = s.color;
            bgCtx.beginPath();
            bgCtx.arc(s.x, s.y, 1.5, 0, Math.PI * 2);
            bgCtx.fill();
          }
        }
      }
      if (!alive) fireworks.splice(f, 1);
    }

    if (themeId === "winter" || themeId === "christmas") {
      for (const bucket of snowBuckets) {
        bucket.length = 0;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p) continue;
        p.phase += 0.025 * dtScale;
        p.x += (p.vx + Math.sin(p.phase) * 0.35) * dtScale;
        p.y += p.vy * dtScale;

        if (
          themeId === "winter" &&
          hasHost &&
          compWidthInBg > 32 &&
          p.y >= compTopInBg - 4 &&
          p.y <= compTopInBg + 6 &&
          p.x >= compLeftInBg + 16 &&
          p.x <= compLeftInBg + compWidthInBg - 16
        ) {
          const u = (p.x - (compLeftInBg + 16)) / (compWidthInBg - 32);
          const bin = Math.min(DRIFT_BINS - 1, Math.max(0, Math.floor(u * DRIFT_BINS)));
          const kernel = [
            [-2, 0.03],
            [-1, 0.07],
            [0, 0.11],
            [1, 0.07],
            [2, 0.03],
          ] as const;
          for (const [offset, delta] of kernel) {
            const idx = bin + offset;
            if (idx <= 0 || idx >= DRIFT_BINS - 1) continue;
            const binU = idx / (DRIFT_BINS - 1);
            const maxH = snowCapMaxAt(binU);
            const current = snowDrift[idx] ?? 0;
            if (current < maxH) {
              snowDrift[idx] = Math.min(maxH, current + delta * snowCapEnvelope(binU));
              capDirty = true;
            }
          }
          particles[i] = spawnParticle(themeId, bgW, bgH, false);
          continue;
        }

        if (p.y >= bgH - 4) {
          const gBin = Math.min(
            GROUND_BINS - 1,
            Math.max(0, Math.floor((p.x / bgW) * GROUND_BINS)),
          );
          const curGround = groundDrift[gBin] ?? 0;
          if (curGround < 16) {
            groundDrift[gBin] = curGround + 0.08;
            if (gBin > 0) groundDrift[gBin - 1] = (groundDrift[gBin - 1] ?? 0) + 0.03;
            if (gBin < GROUND_BINS - 1) groundDrift[gBin + 1] = (groundDrift[gBin + 1] ?? 0) + 0.03;
            groundDirty = true;
          }
          particles[i] = spawnParticle(themeId, bgW, bgH, false);
          continue;
        }

        const effAlpha = p.alpha * verticalFade(p.y, bgH);
        if (effAlpha > 0.03) {
          const bucketIdx = Math.min(3, Math.floor(effAlpha * 4));
          snowBuckets[bucketIdx]?.push(p);
        }
      }

      bgCtx.fillStyle = isLight ? "#60a5fa" : "#f1f5f9";
      const lightScale = isLight ? 0.75 : 1;
      for (let b = 0; b < snowBuckets.length; b++) {
        const bucket = snowBuckets[b];
        if (!bucket || bucket.length === 0) continue;
        bgCtx.globalAlpha = (snowBucketAlphas[b] ?? 0.5) * lightScale;
        bgCtx.beginPath();
        for (let j = 0; j < bucket.length; j++) {
          const p = bucket[j];
          if (!p) continue;
          bgCtx.moveTo(p.x + p.r, p.y);
          bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        }
        bgCtx.fill();
      }
      bgCtx.globalAlpha = 1;
    } else {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p) continue;
        p.phase += 0.025 * dtScale;

        if (themeId === "spring") {
          p.x += (p.vx + Math.sin(p.phase) * 0.45) * dtScale;
          p.y += p.vy * dtScale;
          p.rot = (p.rot ?? 0) + (p.vrot ?? 0) * dtScale;
          if (p.y > bgH + 12 || p.x > bgW + 16) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          bgCtx.globalAlpha = p.alpha * fade;
          bgCtx.fillStyle = isLight ? "#f472b6" : "#fbcfe8";
          bgCtx.beginPath();
          bgCtx.ellipse(p.x, p.y, p.r, p.r * 0.52, p.rot, 0, Math.PI * 2);
          bgCtx.fill();
        } else if (themeId === "summer") {
          p.x += (p.vx + Math.sin(p.phase) * 0.25) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y < -10) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          const glow = (0.3 + 0.7 * Math.abs(Math.sin(p.phase * 1.3))) * fade;
          bgCtx.fillStyle = "#facc15";
          bgCtx.globalAlpha = p.alpha * glow * 0.22;
          bgCtx.beginPath();
          bgCtx.arc(p.x, p.y, p.r * 2.5, 0, Math.PI * 2);
          bgCtx.fill();
          bgCtx.fillStyle = isLight ? "#d97706" : "#fef08a";
          bgCtx.globalAlpha = p.alpha * glow;
          bgCtx.beginPath();
          bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          bgCtx.fill();
        } else if (themeId === "autumn") {
          p.x += (p.vx + Math.sin(p.phase) * 0.65) * dtScale;
          p.y += p.vy * dtScale;
          p.rot = (p.rot ?? 0) + (p.vrot ?? 0) * dtScale;
          if (p.y > bgH + 14 || p.x > bgW + 18) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          bgCtx.globalAlpha = p.alpha * fade;
          bgCtx.fillStyle = p.color ?? "#f97316";
          bgCtx.beginPath();
          bgCtx.ellipse(p.x, p.y, p.r, p.r * 0.55, p.rot, 0, Math.PI * 2);
          bgCtx.fill();
        } else if (themeId === "newyear") {
          p.x += (p.vx + Math.sin(p.phase) * 0.18) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y < -10) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          const tw = (0.35 + 0.65 * Math.abs(Math.sin(p.phase * 1.8))) * fade;
          bgCtx.globalAlpha = p.alpha * tw;
          bgCtx.fillStyle = isLight ? "#b45309" : (p.color ?? "#fcd34d");
          bgCtx.beginPath();
          bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          bgCtx.fill();
        } else if (themeId === "valentines") {
          p.x += (p.vx + Math.sin(p.phase) * 0.3) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y < -16) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          bgCtx.globalAlpha = p.alpha * fade * (isLight ? 0.65 : 0.75);
          bgCtx.fillStyle = p.isHeart ? "#fb7185" : "#fda4af";
          if (p.isHeart) {
            drawHeart(bgCtx, p.x, p.y, p.r);
          } else {
            bgCtx.beginPath();
            bgCtx.ellipse(p.x, p.y, p.r * 0.9, p.r * 0.5, p.phase, 0, Math.PI * 2);
            bgCtx.fill();
          }
        } else if (themeId === "lunar") {
          p.x += (p.vx + Math.sin(p.phase) * 0.22) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y < -24) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          const effAlpha = p.alpha * fade;
          if (p.isLantern) {
            bgCtx.fillStyle = "#ef4444";
            bgCtx.globalAlpha = effAlpha * 0.22;
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.r * 1.5, 0, Math.PI * 2);
            bgCtx.fill();
            bgCtx.globalAlpha = effAlpha;
            bgCtx.fillStyle = "#dc2626";
            bgCtx.beginPath();
            bgCtx.roundRect(p.x - p.r * 0.65, p.y - p.r * 0.8, p.r * 1.3, p.r * 1.5, 4);
            bgCtx.fill();
            bgCtx.fillStyle = "#fde047";
            bgCtx.fillRect(p.x - p.r * 0.35, p.y - p.r * 0.85, p.r * 0.7, 2);
            bgCtx.fillRect(p.x - p.r * 0.35, p.y + p.r * 0.65, p.r * 0.7, 2);
          } else {
            bgCtx.globalAlpha = effAlpha;
            bgCtx.fillStyle = isLight ? "#d97706" : "#fcd34d";
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            bgCtx.fill();
          }
        } else if (themeId === "halloween") {
          p.x += (p.vx + (p.isBat ? 0 : Math.sin(p.phase) * 0.3)) * dtScale;
          p.y += p.vy * dtScale;
          if ((p.isBat && (p.x < -30 || p.x > bgW + 30)) || (!p.isBat && p.y < -12)) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          const effAlpha = p.alpha * fade;
          if (p.isBat) {
            bgCtx.globalAlpha = effAlpha;
            bgCtx.fillStyle = isLight ? "#3b0764" : "#e2e8f0";
            drawBat(bgCtx, p.x, p.y, p.r, p.phase * 5);
          } else {
            const emberColor = p.color ?? "#fb923c";
            bgCtx.fillStyle = emberColor;
            bgCtx.globalAlpha = effAlpha * 0.24;
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.r * 2.3, 0, Math.PI * 2);
            bgCtx.fill();
            bgCtx.globalAlpha = effAlpha;
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            bgCtx.fill();
          }
        } else {
          p.x += (p.vx + Math.sin(p.phase) * 0.25) * dtScale;
          p.y += p.vy * dtScale;
          if (p.y < -12) {
            particles[i] = spawnParticle(themeId, bgW, bgH, false);
            continue;
          }
          const fade = verticalFade(p.y, bgH);
          if (fade <= 0.01) continue;
          const flick = (0.5 + 0.5 * Math.sin(p.phase * 2.2)) * fade;
          const diyaColor = p.color ?? "#fbbf24";
          bgCtx.fillStyle = diyaColor;
          bgCtx.globalAlpha = p.alpha * flick * 0.24;
          bgCtx.beginPath();
          bgCtx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
          bgCtx.fill();
          bgCtx.globalAlpha = p.alpha * flick;
          bgCtx.beginPath();
          bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }
      bgCtx.globalAlpha = 1;
    }

    drawGroundEffects();
    if (clipped) {
      bgCtx.restore();
    }
    if (capDirty || isCapContinuouslyAnimated) {
      drawCap();
      capDirty = false;
    }
    rafId = requestAnimationFrame(step);
  };

  const updatePlayback = (): void => {
    if (disposed) return;
    if (reducedMotion || document.hidden) {
      stopLoop();
      if (reducedMotion) {
        bgCtx.clearRect(0, 0, bgW, bgH);
        const clipped = beginHostCutoutClip();
        drawGroundEffects();
        if (clipped) bgCtx.restore();
        drawCap();
        drawCorners();
      }
      return;
    }
    if (rafId === null) {
      lastTimestamp = null;
      lastRenderTimestamp = 0;
      rafId = requestAnimationFrame(step);
    }
  };

  const handleVisibilityChange = (): void => {
    updatePlayback();
  };

  const handleWindowFocus = (): void => {
    windowFocused = true;
  };

  const handleWindowBlur = (): void => {
    windowFocused = false;
  };

  const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
    reducedMotion = event.matches;
    updatePlayback();
  };

  let observedHost: HTMLElement | null = null;
  let disconnectHostResize: (() => void) | null = null;
  const baseTargets: Element[] = overlayEl.parentElement
    ? [overlayEl, overlayEl.parentElement]
    : [overlayEl];
  const disconnectBaseResize = observeResize(baseTargets, scheduleSyncGeometry);

  const attachHostObserver = (): void => {
    const nextHost = findHostElement();
    if (nextHost === observedHost) return;
    disconnectHostResize?.();
    disconnectHostResize = null;
    observedHost = nextHost;
    if (observedHost) {
      disconnectHostResize = observeResize(observedHost, scheduleSyncGeometry);
    }
  };
  attachHostObserver();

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
    });
  }

  window.addEventListener("resize", scheduleSyncGeometry);
  window.addEventListener("focus", handleWindowFocus);
  window.addEventListener("blur", handleWindowBlur);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  reducedMotionQuery?.addEventListener("change", handleReducedMotionChange);

  syncGeometry();
  initParticles();
  if (!cornersDrawn) {
    drawCorners();
    cornersDrawn = true;
  }
  drawCap();
  capDirty = false;
  const initialClipped = beginHostCutoutClip();
  drawGroundEffects();
  if (initialClipped) bgCtx.restore();
  updatePlayback();

  return () => {
    disposed = true;
    stopLoop();
    if (syncRafId !== null) {
      cancelAnimationFrame(syncRafId);
      syncRafId = null;
    }
    disconnectBaseResize();
    disconnectHostResize?.();
    mutationObserver.disconnect();
    window.removeEventListener("resize", scheduleSyncGeometry);
    window.removeEventListener("focus", handleWindowFocus);
    window.removeEventListener("blur", handleWindowBlur);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    reducedMotionQuery?.removeEventListener("change", handleReducedMotionChange);
    bgCtx.clearRect(0, 0, bgW, bgH);
    capCtx.clearRect(0, 0, capW, capH);
    cornerCtx.clearRect(0, 0, corW, corH);
  };
}
