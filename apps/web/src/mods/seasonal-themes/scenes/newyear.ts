import {
  clamp,
  createEventDirector,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutCubic,
  evalCatenary,
  getSideMargins,
  hash01,
  lerp,
  sampleComposerContour,
  traceCatenary,
  verticalFade,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneFrameState, SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createNewYearBonusPack,
  NEWYEAR_BONUS_EVENTS,
  type NewYearBonusEventId,
} from "./events/newyearEvents";

type NewYearCoreEventId =
  | "finale_volley"
  | "champagne_cork"
  | "toast_clink"
  | "novelty_firework"
  | "parade_blimp"
  | "shooting_star"
  | "ball_drop";

type NewYearEventId = NewYearCoreEventId | NewYearBonusEventId;

const NEWYEAR_EVENTS: readonly WeightedEventEntry<NewYearEventId>[] = [
  { id: "finale_volley", rarity: "common" },
  { id: "champagne_cork", rarity: "common" },
  { id: "toast_clink", rarity: "common" },
  { id: "novelty_firework", rarity: "uncommon" },
  { id: "parade_blimp", rarity: "uncommon" },
  { id: "shooting_star", rarity: "rare" },
  { id: "ball_drop", rarity: "mythic" },
  ...NEWYEAR_BONUS_EVENTS,
];

interface ChampagneBubble {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  driftFreq: number;
  alpha: number;
  isSparkle: boolean;
}

type FireworkStyle = "chrysanthemum" | "willow" | "doubleRing" | "heart" | "star5";

interface RocketTrailPoint {
  x: number;
  y: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  style: FireworkStyle;
  primaryColor: string;
  secondaryColor: string;
  trail: RocketTrailPoint[];
}

interface FireworkSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  glitter: boolean;
  glitterPhase: number;
}

interface FireworkBurst {
  cx: number;
  cy: number;
  age: number;
  primaryColor: string;
  flashColor: string;
  sparks: FireworkSpark[];
}

interface QueuedRocket {
  delay: number;
  xFrac: number;
  targetYFrac: number;
  style: FireworkStyle;
  paletteIndex: number;
  customPalette?: FireworkPalette;
}

interface ToastSparkle {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
}

interface ToastClinkCameo {
  active: boolean;
  elapsed: number;
  duration: number;
  clinkTriggered: boolean;
  sparkles: ToastSparkle[];
}

interface ParadeBlimpCameo {
  active: boolean;
  progress: number;
  duration: number;
  dir: 1 | -1;
  baseY: number;
  lightPhase: number;
}

interface StardustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  color: string;
}

interface ShootingStarCameo {
  active: boolean;
  elapsed: number;
  flightDuration: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  arcLift: number;
  moteAccum: number;
  trail: RocketTrailPoint[];
  motes: StardustMote[];
}

interface BallDropSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface BallDropCameo {
  active: boolean;
  elapsed: number;
  riseDuration: number;
  dropDuration: number;
  celebrateDuration: number;
  fadeDuration: number;
  side: "left" | "right";
  erupted: boolean;
  sparks: BallDropSpark[];
  confetti: ConfettiPiece[];
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  flipPhase: number;
  flipSpeed: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
  color: string;
}

interface CorkCameo {
  active: boolean;
  corkAlive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  popAge: number;
  originX: number;
  originY: number;
  confetti: ConfettiPiece[];
}

interface BuildingSpec {
  readonly xOffset: number;
  readonly width: number;
  readonly height: number;
  readonly setback: boolean;
  readonly spire: number;
  readonly layer: 0 | 1;
  readonly seed: number;
}

interface FireworkPalette {
  readonly primary: string;
  readonly secondary: string;
}

const DARK_FIREWORK_PALETTES: readonly FireworkPalette[] = [
  { primary: "#fcd34d", secondary: "#fef9c3" },
  { primary: "#60a5fa", secondary: "#fde68a" },
  { primary: "#f472b6", secondary: "#fef08a" },
  { primary: "#34d399", secondary: "#f8fafc" },
  { primary: "#c084fc", secondary: "#fcd34d" },
];

const LIGHT_FIREWORK_PALETTES: readonly FireworkPalette[] = [
  { primary: "#b45309", secondary: "#f59e0b" },
  { primary: "#e11d48", secondary: "#b45309" },
  { primary: "#2563eb", secondary: "#b45309" },
  { primary: "#059669", secondary: "#b45309" },
  { primary: "#7c3aed", secondary: "#e11d48" },
];

function getPalette(isLight: boolean, idx: number): FireworkPalette {
  const list = isLight ? LIGHT_FIREWORK_PALETTES : DARK_FIREWORK_PALETTES;
  return list[Math.abs(idx) % list.length] ?? { primary: "#fcd34d", secondary: "#fef3c7" };
}

function createBubble(layout: SceneLayout, randomY: boolean): ChampagneBubble {
  const depth = 0.25 + Math.random() * 0.75;
  const isSparkle = Math.random() < 0.34;
  return {
    x: Math.random() * Math.max(1, layout.bgW),
    y: randomY ? Math.random() * Math.max(1, layout.bgH) : layout.bgH + 6 + Math.random() * 18,
    r: isSparkle ? 1.4 + depth * 1.9 : 1.5 + depth * 2.8,
    vx: (Math.random() - 0.5) * 8,
    vy: -(18 + depth * 32),
    phase: Math.random() * Math.PI * 2,
    driftFreq: 1.0 + Math.random() * 1.6,
    alpha: isSparkle ? 0.38 + depth * 0.45 : 0.26 + depth * 0.42,
    isSparkle,
  };
}

function createSkyline(seedOffset: number): readonly BuildingSpec[] {
  const specs: BuildingSpec[] = [];
  // Back layer taller silhouettes, front layer crisp stepped Art Deco towers
  const configs: readonly { off: number; w: number; h: number; layer: 0 | 1; spire: number }[] = [
    { off: 0.04, w: 22, h: 78, layer: 0, spire: 18 },
    { off: 0.28, w: 26, h: 96, layer: 0, spire: 24 },
    { off: 0.56, w: 24, h: 68, layer: 0, spire: 10 },
    { off: 0.14, w: 20, h: 64, layer: 1, spire: 12 },
    { off: 0.42, w: 24, h: 82, layer: 1, spire: 20 },
    { off: 0.72, w: 18, h: 52, layer: 1, spire: 6 },
  ];
  for (let i = 0; i < configs.length; i++) {
    const cfg = configs[i];
    if (!cfg) continue;
    const seed = seedOffset + i * 17.3;
    specs.push({
      xOffset: cfg.off,
      width: cfg.w + (hash01(seed) - 0.5) * 4,
      height: cfg.h + (hash01(seed + 5) - 0.5) * 14,
      setback: hash01(seed + 11) > 0.32,
      spire: cfg.spire,
      layer: cfg.layer,
      seed,
    });
  }
  return specs;
}

function drawArtDecoSkyline(
  ctx: CanvasRenderingContext2D,
  startX: number,
  width: number,
  bgH: number,
  buildings: readonly BuildingSpec[],
  mirror: boolean,
  time: number,
  isLight: boolean,
  reducedMotion: boolean,
  alphaBoost: number,
): void {
  if (width < 32) return;
  const heightScale = clamp(width / 120, 0.55, 1.12);
  const backCol = isLight ? "rgba(30, 41, 59, 0.20)" : "rgba(15, 23, 42, 0.58)";
  const frontCol = isLight ? "rgba(15, 23, 42, 0.34)" : "rgba(10, 15, 30, 0.84)";
  const edgeCol = isLight ? "rgba(180, 83, 9, 0.30)" : "rgba(252, 211, 77, 0.24)";
  const winWarm = isLight ? "#b45309" : "#fde68a";
  const winGold = isLight ? "#d97706" : "#fbbf24";

  for (const pass of [0, 1] as const) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b || b.layer !== pass) continue;
      const bw = Math.min(b.width * clamp(width / 115, 0.65, 1.05), width * 0.44);
      const bh = Math.min(b.height * heightScale, bgH * 0.44);
      const localX = b.xOffset * Math.max(8, width - bw);
      const bx = mirror ? startX + width - localX - bw : startX + localX;
      const topY = bgH - bh;

      ctx.save();
      ctx.globalAlpha = clamp(alphaBoost, 0, 1);
      ctx.fillStyle = pass === 0 ? backCol : frontCol;

      // Stepped Art Deco ziggurat silhouette
      ctx.beginPath();
      ctx.moveTo(bx, bgH + 2);
      if (b.setback && bw >= 14) {
        const stepH = bh * 0.16;
        const inset = bw * 0.18;
        ctx.lineTo(bx, topY + stepH);
        ctx.lineTo(bx + inset, topY + stepH);
        ctx.lineTo(bx + inset, topY);
        ctx.lineTo(bx + bw - inset, topY);
        ctx.lineTo(bx + bw - inset, topY + stepH);
        ctx.lineTo(bx + bw, topY + stepH);
      } else {
        ctx.lineTo(bx, topY);
        ctx.lineTo(bx + bw, topY);
      }
      ctx.lineTo(bx + bw, bgH + 2);
      ctx.closePath();
      ctx.fill();

      // Subtle golden architectural rim highlight on front buildings
      if (pass === 1) {
        ctx.strokeStyle = edgeCol;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Tapered Art Deco spire
      if (b.spire > 0) {
        const spireH = b.spire * heightScale;
        const cx = bx + bw * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx - 1.6, topY);
        ctx.lineTo(cx, topY - spireH);
        ctx.lineTo(cx + 1.6, topY);
        ctx.closePath();
        ctx.fill();

        // Tiny glowing spire beacon dot
        const beaconPulse = reducedMotion
          ? 0.6
          : 0.4 + 0.6 * Math.abs(Math.sin(time * 1.6 + b.seed));
        ctx.fillStyle = winGold;
        ctx.globalAlpha = clamp(beaconPulse * 0.75 * alphaBoost, 0, 0.95);
        ctx.beginPath();
        ctx.arc(cx, topY - spireH, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Neatly gridded warm glowing windows with gentle twinkle
      const cols = Math.max(2, Math.floor((bw - 5) / 5));
      const rows = Math.max(3, Math.floor((bh - 14) / 7));
      const colStep = (bw - 6) / Math.max(1, cols);
      const startWinY = topY + (b.setback ? bh * 0.22 : 6);
      for (let r = 0; r < rows; r++) {
        const wy = startWinY + r * 6.5;
        if (wy > bgH - 9) break;
        for (let c = 0; c < cols; c++) {
          const hVal = hash01(b.seed + r * 13.7 + c * 29.1);
          if (hVal < 0.44) continue;
          const wx = bx + 3.2 + c * colStep;
          const tw =
            reducedMotion || hVal < 0.78
              ? 0.72
              : 0.42 + 0.58 * Math.sin(time * (1.2 + (hVal - 0.78) * 6) + b.seed + r + c);
          ctx.fillStyle = hVal > 0.7 ? winGold : winWarm;
          ctx.globalAlpha = clamp((pass === 0 ? 0.34 : 0.64) * tw * alphaBoost, 0, 0.9);
          ctx.fillRect(wx, wy, 2.0, 3.0);
        }
      }

      ctx.restore();
    }
  }
}

function drawSearchlights(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  time: number,
  isLight: boolean,
  reducedMotion: boolean,
  alphaBoost: number,
): void {
  const { bgW, bgH } = layout;
  const margins = getSideMargins(layout);
  const beamColor = isLight ? "rgba(217, 119, 6, 0.14)" : "rgba(253, 224, 71, 0.14)";
  const beamMid = isLight ? "rgba(245, 158, 11, 0.05)" : "rgba(254, 240, 138, 0.05)";

  const drawBeam = (
    originX: number,
    baseAngle: number,
    sweepAmp: number,
    freq: number,
    phase: number,
  ): void => {
    const angle = baseAngle + (reducedMotion ? 0 : Math.sin(time * freq + phase) * sweepAmp);
    const len = bgH * 0.92;
    const spread = 0.075;
    const tipX1 = originX + Math.cos(angle - spread) * len;
    const tipY1 = bgH + Math.sin(angle - spread) * len;
    const tipX2 = originX + Math.cos(angle + spread) * len;
    const tipY2 = bgH + Math.sin(angle + spread) * len;
    const midX = (tipX1 + tipX2) * 0.5;
    const midY = (tipY1 + tipY2) * 0.5;

    const grad = ctx.createLinearGradient(originX, bgH, midX, midY);
    grad.addColorStop(0, beamColor);
    grad.addColorStop(0.5, beamMid);
    grad.addColorStop(1, "transparent");

    ctx.save();
    ctx.globalAlpha = clamp(alphaBoost, 0, 1.25);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(originX - 2, bgH);
    ctx.lineTo(tipX1, tipY1);
    ctx.lineTo(tipX2, tipY2);
    ctx.lineTo(originX + 2, bgH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (margins.leftW >= 34) {
    drawBeam(margins.leftW * 0.35, -Math.PI * 0.38, 0.22, 0.42, 0.3);
    if (margins.leftW >= 90) {
      drawBeam(margins.leftW * 0.72, -Math.PI * 0.56, 0.18, 0.35, 2.1);
    }
  }
  if (margins.rightW >= 34) {
    drawBeam(bgW - margins.rightW * 0.35, -Math.PI * 0.62, 0.22, 0.39, 1.5);
    if (margins.rightW >= 90) {
      drawBeam(bgW - margins.rightW * 0.72, -Math.PI * 0.44, 0.18, 0.33, 3.8);
    }
  }
}

function drawMidnightClock(
  ctx: CanvasRenderingContext2D,
  x: number,
  rimY: number,
  time: number,
  isLight: boolean,
  reducedMotion: boolean,
  alphaBoost: number,
): void {
  const r = 11.2;
  const cy = rimY - r - 2.2;

  ctx.save();
  ctx.globalAlpha = clamp(alphaBoost, 0, 1);

  const gold = isLight ? "#b45309" : "#fcd34d";
  const brightGold = isLight ? "#d97706" : "#fef08a";
  const faceFill = isLight ? "#fffbeb" : "#0f172a";

  // Cycle: ticks gently from 11:57 -> 12:00 over 16s, sparkles right at midnight!
  const cycle = reducedMotion ? 0.92 : (time % 16) / 16;
  const midnightPulse = cycle > 0.88 ? Math.sin(((cycle - 0.88) / 0.12) * Math.PI) : 0;

  if (midnightPulse > 0.02) {
    drawSoftGlow(ctx, x, cy, r * 0.9, r * 2.15, brightGold, midnightPulse * 0.48 * alphaBoost);
  }

  // Ornate Art Deco base pedestal anchoring onto the composer rim
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(x - 6.5, rimY + 0.5);
  ctx.lineTo(x - 3.6, cy + r - 1.5);
  ctx.lineTo(x + 3.6, cy + r - 1.5);
  ctx.lineTo(x + 6.5, rimY + 0.5);
  ctx.closePath();
  ctx.fill();

  // Subtle 12-ray sunburst crown notches around bezel
  ctx.strokeStyle = gold;
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const outLen = i % 3 === 0 ? r + 2.7 : r + 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 0.4), cy + Math.sin(a) * (r - 0.4));
    ctx.lineTo(x + Math.cos(a) * outLen, cy + Math.sin(a) * outLen);
    ctx.stroke();
  }

  // Dial face & double gold Art Deco bezel
  ctx.fillStyle = faceFill;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(x, cy, r - 2.1, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp Art Deco cardinal ticks (12, 3, 6, 9)
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.05;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 4.4), cy + Math.sin(a) * (r - 4.4));
    ctx.lineTo(x + Math.cos(a) * (r - 2.4), cy + Math.sin(a) * (r - 2.4));
    ctx.stroke();
  }

  // Stepped minute hand approaching 12:00 (11:57 -> 12:00)
  const minutesBeforeMidnight = cycle < 0.88 ? (1 - cycle / 0.88) * 3.0 : 0;
  const minAngle = -Math.PI * 0.5 - (minutesBeforeMidnight / 60) * Math.PI * 2;
  const hourAngle = -Math.PI * 0.5 - (minutesBeforeMidnight / 720) * Math.PI * 2 - 0.06;

  // Hour hand
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + Math.cos(hourAngle) * (r * 0.44), cy + Math.sin(hourAngle) * (r * 0.44));
  ctx.stroke();

  // Minute hand
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + Math.cos(minAngle) * (r * 0.66), cy + Math.sin(minAngle) * (r * 0.66));
  ctx.stroke();

  // Center jewel pin
  ctx.fillStyle = brightGold;
  ctx.beginPath();
  ctx.arc(x, cy, 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Sparkle burst right at 12:00 crown
  if (midnightPulse > 0.08) {
    ctx.fillStyle = brightGold;
    ctx.globalAlpha = clamp(midnightPulse * alphaBoost, 0, 1);
    drawSparkleStar(ctx, x, cy - r - 3.5, 4.2 * midnightPulse, time * 1.4);
  }

  ctx.restore();
}

function drawClinkingFlutes(
  ctx: CanvasRenderingContext2D,
  x: number,
  rimY: number,
  time: number,
  isLight: boolean,
  reducedMotion: boolean,
  alphaBoost: number,
  toast: ToastClinkCameo,
): void {
  const clinkCycle = reducedMotion ? 0.5 : (Math.sin(time * 1.35) + 1) * 0.5;
  let toastTilt = lerp(0.14, 0.25, clinkCycle);
  let kissMoment = clinkCycle > 0.84 ? (clinkCycle - 0.84) / 0.16 : 0;
  let ringProgress = -1;

  if (toast.active) {
    const t = toast.elapsed;
    if (t < 0.16) {
      // Gentle wind-up lean back before the celebratory clink
      toastTilt = lerp(0.16, 0.07, easeOutCubic(t / 0.16));
      kissMoment = 0;
    } else if (t < 0.42) {
      // Lean cleanly inward to clink!
      const p = easeInOutCubic((t - 0.16) / 0.26);
      toastTilt = lerp(0.07, 0.34, p);
      kissMoment = p > 0.8 ? (p - 0.8) / 0.2 : 0;
    } else if (t < 1.15) {
      const p = easeOutCubic((t - 0.42) / 0.73);
      toastTilt = lerp(0.34, 0.16, p);
      kissMoment = Math.max(0, 1 - p * 1.7);
      ringProgress = clamp((t - 0.42) / 0.62, 0, 1);
    }
  }

  const glassStroke = isLight ? "rgba(180, 83, 9, 0.78)" : "rgba(254, 243, 199, 0.82)";
  const liquidFill = isLight ? "rgba(245, 158, 11, 0.46)" : "rgba(252, 211, 77, 0.52)";
  const sparkleCol = isLight ? "#d97706" : "#fef08a";
  const brightCol = isLight ? "#f59e0b" : "#ffffff";

  const drawFlute = (side: -1 | 1): void => {
    ctx.save();
    ctx.translate(x + side * 8.2, rimY);
    ctx.rotate(-side * toastTilt);
    ctx.globalAlpha = clamp(alphaBoost, 0, 1);

    // Base & slender stem
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3.4, -0.3);
    ctx.lineTo(3.4, -0.3);
    ctx.moveTo(0, -0.3);
    ctx.lineTo(0, -9.2);
    ctx.stroke();

    // Champagne liquid inside slender tulip bowl
    ctx.fillStyle = liquidFill;
    ctx.beginPath();
    ctx.moveTo(-2.7, -18.2);
    ctx.lineTo(2.7, -18.2);
    ctx.quadraticCurveTo(2.6, -10.4, 0, -9.2);
    ctx.quadraticCurveTo(-2.6, -10.4, -2.7, -18.2);
    ctx.closePath();
    ctx.fill();

    // Flute glass rim & sides
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-2.9, -21.2);
    ctx.quadraticCurveTo(-3.0, -10.8, 0, -9.2);
    ctx.quadraticCurveTo(3.0, -10.8, 2.9, -21.2);
    ctx.stroke();

    // Rim ellipse highlight
    ctx.beginPath();
    ctx.ellipse(0, -21.2, 2.9, 0.75, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny rising fizz dots inside liquid
    ctx.fillStyle = sparkleCol;
    const fizzOffset = reducedMotion ? 0 : (time * 8 + (side === 1 ? 2.5 : 0)) % 6;
    ctx.beginPath();
    ctx.arc(-0.7, -11.5 - fizzOffset, 0.55, 0, Math.PI * 2);
    ctx.arc(0.8, -14.2 - ((fizzOffset + 3) % 6), 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  drawFlute(-1);
  drawFlute(1);

  const clinkY = rimY - 22.5;

  // Celebratory starburst radial ring on Toast Clink Wave
  if (ringProgress >= 0 && ringProgress < 1) {
    const ringFade = 1 - ringProgress;
    const ringR = 2.5 + easeOutCubic(ringProgress) * 14.5;
    ctx.save();
    drawSoftGlow(
      ctx,
      x,
      clinkY,
      2.6,
      11.5,
      sparkleCol,
      clamp(ringFade * 0.65 * alphaBoost, 0, 0.9),
    );
    ctx.strokeStyle = sparkleCol;
    ctx.lineWidth = Math.max(0.55, 1.45 * ringFade);
    ctx.globalAlpha = clamp(ringFade * 0.95 * alphaBoost, 0, 1);
    ctx.beginPath();
    ctx.arc(x, clinkY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = sparkleCol;
    drawSparkleStar(ctx, x, clinkY, 6.2 * ringFade, time * 2.2);
    ctx.fillStyle = brightCol;
    drawSparkleStar(ctx, x, clinkY, 4.0 * ringFade, time * 2.2 + Math.PI * 0.25);
    ctx.restore();
  } else if (kissMoment > 0.05) {
    ctx.save();
    ctx.fillStyle = sparkleCol;
    ctx.globalAlpha = clamp(kissMoment * 0.95 * alphaBoost, 0, 1);
    drawSparkleStar(ctx, x, rimY - 23.5, 3.8 * kissMoment, time * 2);
    ctx.restore();
  }

  // 12 rising golden fizz sparkles bursting up from the clinking rims
  if (toast.sparkles.length > 0) {
    ctx.save();
    for (let i = 0; i < toast.sparkles.length; i++) {
      const sp = toast.sparkles[i];
      if (!sp || sp.life >= sp.maxLife) continue;
      const lifeFrac = 1 - sp.life / sp.maxLife;
      const tw = 0.55 + 0.45 * Math.sin(sp.life * 14 + sp.phase);
      const a = clamp(lifeFrac * tw * alphaBoost, 0, 1);
      if (a <= 0.02) continue;

      const sx = x + sp.dx;
      const sy = clinkY + sp.dy;
      ctx.globalAlpha = a;
      ctx.fillStyle = i % 3 === 0 ? brightCol : sparkleCol;
      if (i % 2 === 0) {
        drawSparkleStar(ctx, sx, sy, sp.size * (0.55 + 0.45 * lifeFrac), sp.phase + sp.life * 3);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.7, sp.size * 0.45 * lifeFrac), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawParadeBlimp(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  blimp: ParadeBlimpCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!blimp.active) return;

  const u = clamp(blimp.progress, 0, 1);
  const bx = blimp.dir === 1 ? lerp(-56, layout.bgW + 56, u) : lerp(layout.bgW + 56, -56, u);
  const by = blimp.baseY + Math.sin(u * Math.PI * 2.6 + time * 0.6) * 4.2;
  const edgeFade = Math.min(1, u * 7, (1 - u) * 7);
  const vFade = Math.max(0.64, verticalFade(by, layout.bgH));
  const alpha = clamp(edgeFade * vFade * (isLight ? 0.94 : 0.96) * alphaBoost, 0, 1);
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(blimp.dir, 1);
  ctx.globalAlpha = alpha;

  const hullRx = 29;
  const hullRy = 10.5;
  const finCol = isLight ? "#92400e" : "#b45309";
  const finTrim = isLight ? "#f59e0b" : "#fcd34d";
  const cabinCol = isLight ? "#334155" : "#1e293b";
  const ribCol = isLight ? "rgba(120, 53, 15, 0.34)" : "rgba(120, 53, 15, 0.44)";

  // 1. Curved Art Deco tail fins (top & bottom dorsal/ventral stabilizers)
  ctx.fillStyle = finCol;
  ctx.strokeStyle = finTrim;
  ctx.lineWidth = 0.85;

  // Top curved fin
  ctx.beginPath();
  ctx.moveTo(-14, -hullRy * 0.72);
  ctx.quadraticCurveTo(-24, -hullRy * 1.48, -32, -hullRy * 1.25);
  ctx.lineTo(-27, -hullRy * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bottom curved fin
  ctx.beginPath();
  ctx.moveTo(-14, hullRy * 0.72);
  ctx.quadraticCurveTo(-24, hullRy * 1.48, -32, hullRy * 1.25);
  ctx.lineTo(-27, hullRy * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Tiny illuminated gondola cabin suspended beneath hull
  ctx.strokeStyle = finTrim;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-4, hullRy * 0.88);
  ctx.lineTo(-3, hullRy + 2.6);
  ctx.moveTo(7, hullRy * 0.88);
  ctx.lineTo(6, hullRy + 2.6);
  ctx.stroke();

  // Soft warm ambient glow radiating from cabin windows
  drawSoftGlow(
    ctx,
    1.5,
    hullRy + 5.2,
    4.5,
    13,
    isLight ? "#f59e0b" : "#fde68a",
    alpha * (isLight ? 0.25 : 0.38),
  );

  ctx.globalAlpha = alpha;
  ctx.fillStyle = cabinCol;
  ctx.strokeStyle = finTrim;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(-7.5, hullRy + 1.8, 17, 5.2, 2.2);
  ctx.fill();
  ctx.stroke();

  // Four illuminated cabin porthole windows
  ctx.fillStyle = isLight ? "#fbbf24" : "#fef08a";
  for (let w = 0; w < 4; w++) {
    ctx.fillRect(-5.4 + w * 3.6, hullRy + 3.4, 2.1, 2.0);
  }

  // 3. Sleek metallic champagne-gold Zeppelin hull
  const hullGrad = ctx.createLinearGradient(0, -hullRy, 0, hullRy);
  if (isLight) {
    hullGrad.addColorStop(0, "#fffbeb");
    hullGrad.addColorStop(0.32, "#fde68a");
    hullGrad.addColorStop(0.68, "#d97706");
    hullGrad.addColorStop(1, "#78350f");
  } else {
    hullGrad.addColorStop(0, "#fef9c3");
    hullGrad.addColorStop(0.35, "#fcd34d");
    hullGrad.addColorStop(0.72, "#d97706");
    hullGrad.addColorStop(1, "#78350f");
  }

  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, hullRx, hullRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isLight ? "#92400e" : "#fef3c7";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Longitudinal Art Deco hull ribbing curves
  ctx.strokeStyle = ribCol;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.ellipse(0, 0, hullRx * 0.96, hullRy * 0.56, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp Art Deco nose chevron accent
  ctx.strokeStyle = isLight ? "#92400e" : "#fffbeb";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(15, -hullRy * 0.72);
  ctx.lineTo(20.5, 0);
  ctx.lineTo(15, hullRy * 0.72);
  ctx.stroke();

  // Horizontal side stabilizer fin on tail
  ctx.fillStyle = finCol;
  ctx.strokeStyle = finTrim;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-17, -1.5);
  ctx.lineTo(-31, -2.2);
  ctx.lineTo(-31, 2.2);
  ctx.lineTo(-17, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Twinkling Art Deco marquee running lights along the flank
  const bulbCount = 6;
  const chaseIdx = Math.floor(blimp.lightPhase * 5.2) % bulbCount;
  for (let i = 0; i < bulbCount; i++) {
    const lx = lerp(-12, 13, i / (bulbCount - 1));
    const isLit = i === chaseIdx || (i + 3) % bulbCount === chaseIdx;
    const col = i % 2 === 0 ? "#fef9c3" : "#fbbf24";
    if (isLit) {
      drawSoftGlow(ctx, lx, 0, 1.25, 4.2, col, alpha * 0.95);
    } else {
      ctx.fillStyle = isLight ? "#92400e" : "#fde68a";
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(lx, 0, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
    }
  }

  // Warm nose beacon dot
  const beaconPulse = 0.65 + 0.35 * Math.sin(time * 7);
  drawSoftGlow(ctx, hullRx, 0, 1.1, 4.0, "#f43f5e", alpha * beaconPulse * 0.9);

  ctx.restore();
}

function drawShootingStar(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  star: ShootingStarCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!star.active && star.motes.length === 0) return;

  // 1. Glittering stardust motes trailing behind
  if (star.motes.length > 0) {
    ctx.save();
    for (let i = 0; i < star.motes.length; i++) {
      const m = star.motes[i];
      if (!m || m.life >= m.maxLife) continue;
      const lifeFrac = 1 - m.life / m.maxLife;
      const tw = 0.5 + 0.5 * Math.sin(time * 12 + m.phase);
      const vFade = Math.max(0.55, verticalFade(m.y, layout.bgH));
      const a = clamp(lifeFrac * tw * (isLight ? 0.92 : 0.96) * vFade * alphaBoost, 0, 1);
      if (a <= 0.02) continue;

      ctx.globalAlpha = a;
      ctx.fillStyle = m.color;
      if (i % 2 === 0) {
        drawSparkleStar(ctx, m.x, m.y, m.size * (0.5 + 0.5 * lifeFrac), m.phase + m.life * 2);
      } else {
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.65, m.size * 0.4 * lifeFrac), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Tapering glowing ionized meteor tail & blazing silver-gold star head
  if (star.trail.length >= 2 && star.elapsed <= star.flightDuration + 0.25) {
    const flightFade =
      star.elapsed <= star.flightDuration
        ? Math.min(1, star.elapsed / 0.16, (star.flightDuration - star.elapsed) / 0.24 + 0.15)
        : clamp(1 - (star.elapsed - star.flightDuration) / 0.25, 0, 1);

    ctx.save();
    ctx.lineCap = "round";

    for (let i = 1; i < star.trail.length; i++) {
      const p0 = star.trail[i - 1];
      const p1 = star.trail[i];
      if (!p0 || !p1) continue;
      const frac = i / (star.trail.length - 1);
      const vFade = Math.max(0.65, verticalFade(p1.y, layout.bgH));
      const segAlpha = clamp(frac * frac * flightFade * vFade * alphaBoost, 0, 1);
      if (segAlpha <= 0.015) continue;

      // Outer golden-silver ionized bloom stroke
      ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
      ctx.lineWidth = 0.8 + frac * 3.8;
      ctx.globalAlpha = clamp(segAlpha * (isLight ? 0.45 : 0.52), 0, 0.85);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // Inner incandescent silver-white core streak
      ctx.strokeStyle = isLight ? "#fffbeb" : "#ffffff";
      ctx.lineWidth = 0.4 + frac * 1.65;
      ctx.globalAlpha = clamp(segAlpha * 0.96, 0, 1);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    const head = star.trail[star.trail.length - 1];
    if (head && star.elapsed <= star.flightDuration) {
      const headVFade = Math.max(0.7, verticalFade(head.y, layout.bgH));
      const headAlpha = clamp(flightFade * headVFade * alphaBoost, 0, 1);
      drawSoftGlow(
        ctx,
        head.x,
        head.y,
        2.6,
        14.5,
        isLight ? "#d97706" : "#fde68a",
        headAlpha * 0.85,
      );
      drawSoftGlow(ctx, head.x, head.y, 1.5, 6.5, "#ffffff", headAlpha * 0.96);
      ctx.fillStyle = isLight ? "#b45309" : "#ffffff";
      ctx.globalAlpha = headAlpha;
      drawSparkleStar(ctx, head.x, head.y, 6.2, time * 5.2);
    }

    ctx.restore();
  }
}

function getBallDropAnchor(
  layout: SceneLayout,
  side: "left" | "right",
): {
  readonly x: number;
  readonly topY: number;
  readonly baseY: number;
  readonly ballRadius: number;
} {
  const margins = getSideMargins(layout);
  const marginW = side === "right" ? margins.rightW : margins.leftW;
  const x =
    side === "right"
      ? margins.rightW >= 46
        ? margins.rightX + margins.rightW * 0.5
        : layout.bgW - 28
      : margins.leftW >= 46
        ? margins.leftW * 0.5
        : 28;
  const topY = clamp(layout.bgH * 0.16, 26, Math.max(36, layout.bgH * 0.28));
  // Pedestal base sits cleanly above the Art Deco skyline rooftops
  const baseY = Math.max(topY + 64, layout.bgH - clamp(layout.bgH * 0.26, 36, 66));
  const ballRadius = clamp(marginW * 0.12, 8.2, 11.5);
  return { x, topY, baseY, ballRadius };
}

function drawMidnightBallDrop(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  ballDrop: BallDropCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!ballDrop.active) return;

  const { riseDuration, dropDuration, celebrateDuration, fadeDuration, elapsed } = ballDrop;
  const totalDur = riseDuration + dropDuration + celebrateDuration + fadeDuration;
  if (elapsed >= totalDur) return;

  const anchor = getBallDropAnchor(layout, ballDrop.side);
  const { x, topY, baseY, ballRadius } = anchor;

  let spireAlpha = 1;
  let riseFrac = 1;
  if (elapsed < riseDuration) {
    riseFrac = easeOutCubic(elapsed / riseDuration);
    spireAlpha = riseFrac;
  } else if (elapsed > riseDuration + dropDuration + celebrateDuration) {
    const fadeT = (elapsed - riseDuration - dropDuration - celebrateDuration) / fadeDuration;
    spireAlpha = 1 - easeInOutCubic(fadeT);
    riseFrac = 1 - easeInOutCubic(fadeT) * 0.25;
  }

  const dropT = clamp((elapsed - riseDuration) / dropDuration, 0, 1);
  const currentTopY = lerp(baseY, topY, riseFrac);
  const ballStartY = currentTopY + ballRadius + 5;
  const ballEndY = baseY - ballRadius - 9;
  const ballY = lerp(ballStartY, ballEndY, dropT);
  const isCelebrating = elapsed >= riseDuration + dropDuration;
  const celebrateAge = isCelebrating ? elapsed - (riseDuration + dropDuration) : 0;

  const goldDark = isLight ? "#92400e" : "#d97706";
  const goldMid = isLight ? "#d97706" : "#fcd34d";
  const goldBright = isLight ? "#f59e0b" : "#fef9c3";
  const a = clamp(spireAlpha * (isLight ? 0.94 : 0.96) * alphaBoost, 0, 1);

  ctx.save();

  // 1. Slender illuminated golden Art Deco spire & ziggurat pedestal
  if (a > 0.02) {
    // Vertical glowing mast pole
    ctx.globalAlpha = a;
    const poleGrad = ctx.createLinearGradient(x - 2, currentTopY, x + 2, currentTopY);
    poleGrad.addColorStop(0, goldDark);
    poleGrad.addColorStop(0.5, goldBright);
    poleGrad.addColorStop(1, goldDark);
    ctx.strokeStyle = poleGrad;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, currentTopY);
    ctx.stroke();

    // Subtle illuminated countdown tick marks descending along the spire
    const ticks = 7;
    for (let i = 0; i < ticks; i++) {
      const ty = lerp(ballStartY, ballEndY, i / (ticks - 1));
      const passed = ballY >= ty - 2;
      ctx.strokeStyle = passed ? goldBright : goldDark;
      ctx.lineWidth = passed ? 1.1 : 0.75;
      ctx.globalAlpha = clamp(a * (passed ? 0.85 : 0.42), 0, 1);
      ctx.beginPath();
      ctx.moveTo(x - 3.6, ty);
      ctx.lineTo(x + 3.6, ty);
      ctx.stroke();
    }

    // Gleaming Art Deco finial crown at top of mast
    ctx.globalAlpha = a;
    ctx.fillStyle = goldBright;
    drawSparkleStar(ctx, x, currentTopY - 2, 4.2, time * 1.6);

    // Stepped Art Deco ziggurat pedestal base
    ctx.fillStyle = isLight ? "#78350f" : "#1e1b2e";
    ctx.strokeStyle = goldMid;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x - 13, baseY + 5);
    ctx.lineTo(x - 13, baseY + 1);
    ctx.lineTo(x - 9, baseY + 1);
    ctx.lineTo(x - 9, baseY - 3.5);
    ctx.lineTo(x - 5.2, baseY - 3.5);
    ctx.lineTo(x - 5.2, baseY - 7.5);
    ctx.lineTo(x + 5.2, baseY - 7.5);
    ctx.lineTo(x + 5.2, baseY - 3.5);
    ctx.lineTo(x + 9, baseY - 3.5);
    ctx.lineTo(x + 9, baseY + 1);
    ctx.lineTo(x + 13, baseY + 1);
    ctx.lineTo(x + 13, baseY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing gold chevron accent on pedestal
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY + 1.5);
    ctx.lineTo(x, baseY - 3.5);
    ctx.lineTo(x + 6, baseY + 1.5);
    ctx.stroke();

    // 2. Gleaming faceted crystal-gold Times-Square sphere
    const pulse = isCelebrating
      ? 1.15 + 0.2 * Math.sin(time * 12)
      : 0.9 + 0.14 * Math.sin(time * 5.2 + dropT * 6);
    const haloBoost = isCelebrating ? 1.4 : 0.85 + dropT * 0.4;

    drawSoftGlow(
      ctx,
      x,
      ballY,
      ballRadius * 1.1,
      ballRadius * 2.8 * haloBoost,
      isLight ? "#f59e0b" : "#fcd34d",
      clamp(a * (isLight ? 0.36 : 0.56) * pulse, 0, 0.9),
    );
    drawSoftGlow(
      ctx,
      x,
      ballY,
      ballRadius * 0.55,
      ballRadius * 1.45,
      "#fffbeb",
      clamp(a * (isLight ? 0.4 : 0.62) * pulse, 0, 0.95),
    );

    ctx.save();
    ctx.translate(x, ballY);
    ctx.globalAlpha = a;

    // Luminous faceted sphere fill
    const sphereGrad = ctx.createRadialGradient(
      -ballRadius * 0.3,
      -ballRadius * 0.3,
      ballRadius * 0.1,
      0,
      0,
      ballRadius,
    );
    if (isLight) {
      sphereGrad.addColorStop(0, "#ffffff");
      sphereGrad.addColorStop(0.38, "#fef08a");
      sphereGrad.addColorStop(0.76, "#f59e0b");
      sphereGrad.addColorStop(1, "#92400e");
    } else {
      sphereGrad.addColorStop(0, "#ffffff");
      sphereGrad.addColorStop(0.42, "#fef9c3");
      sphereGrad.addColorStop(0.78, "#f59e0b");
      sphereGrad.addColorStop(1, "#b45309");
    }

    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ballRadius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rotating geometric diamond crystal facets clipped inside sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ballRadius, 0, Math.PI * 2);
    ctx.clip();

    const rotShift = ((time * 0.45) % 1) * (ballRadius * 0.9);
    ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.46)" : "rgba(255, 255, 255, 0.64)";
    ctx.lineWidth = 0.7;
    for (let k = -2; k <= 2; k++) {
      const ox = k * ballRadius * 0.62 + rotShift - ballRadius * 0.45;
      ctx.beginPath();
      ctx.moveTo(ox - ballRadius, -ballRadius);
      ctx.lineTo(ox + ballRadius, ballRadius);
      ctx.moveTo(ox + ballRadius, -ballRadius);
      ctx.lineTo(ox - ballRadius, ballRadius);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp crystal gold bezel ring
    ctx.strokeStyle = isLight ? "#92400e" : "#fef9c3";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, ballRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Prismatic diamond facet specular glints dancing across the crystal ball
    const glintCount = 4;
    for (let g = 0; g < glintCount; g++) {
      const ga = time * 1.4 + (g * Math.PI * 2) / glintCount;
      const gr = ballRadius * (0.48 + 0.34 * Math.sin(time * 2.5 + g * 1.9));
      const gx = Math.cos(ga) * gr;
      const gy = Math.sin(ga) * gr;
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 7 + g * 2.3));
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = clamp(a * twinkle, 0, 1);
      drawSparkleStar(ctx, gx, gy, 2.5 * twinkle, ga);
    }

    ctx.restore();

    // Celebratory radial midnight flash right as ball reaches base!
    if (isCelebrating && celebrateAge < 0.7) {
      const flashFade = 1 - celebrateAge / 0.7;
      drawSoftGlow(
        ctx,
        x,
        ballEndY,
        8 + celebrateAge * 24,
        24 + celebrateAge * 64,
        goldBright,
        clamp(flashFade * flashFade * 0.85 * alphaBoost, 0, 0.95),
      );
      ctx.fillStyle = goldBright;
      ctx.globalAlpha = clamp(flashFade * alphaBoost, 0, 1);
      drawSparkleStar(ctx, x, ballEndY, 16 * flashFade + 4, celebrateAge * 2.8);
    }
  }

  // 3. Dazzling celebratory multi-color starburst fountain sparks
  if (ballDrop.sparks.length > 0) {
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < ballDrop.sparks.length; i++) {
      const sp = ballDrop.sparks[i];
      if (!sp || sp.life >= sp.maxLife) continue;
      const lifeFrac = 1 - sp.life / sp.maxLife;
      const vFade = Math.max(0.6, verticalFade(sp.y, layout.bgH));
      const spAlpha = clamp(Math.pow(lifeFrac, 1.25) * 0.96 * vFade * alphaBoost, 0, 1);
      if (spAlpha <= 0.02) continue;

      const tailDx = (sp.x - sp.prevX) * 3.0;
      const tailDy = (sp.y - sp.prevY) * 3.0;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = clamp(sp.size * (0.75 + 0.25 * lifeFrac), 1.3, 2.2);
      ctx.globalAlpha = spAlpha * 0.88;
      ctx.beginPath();
      ctx.moveTo(sp.x - tailDx, sp.y - tailDy);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();

      ctx.fillStyle = isLight ? sp.color : "#ffffff";
      ctx.globalAlpha = spAlpha;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Celebratory fluttering metallic confetti shower around the spire
  if (ballDrop.confetti.length > 0) {
    ctx.save();
    for (let i = 0; i < ballDrop.confetti.length; i++) {
      const cf = ballDrop.confetti[i];
      if (!cf || cf.life >= cf.maxLife) continue;
      const lifeFrac = 1 - cf.life / cf.maxLife;
      const vFade = Math.max(0.45, verticalFade(cf.y, layout.bgH));
      const cfAlpha = clamp(Math.min(1, lifeFrac * 2.2) * 0.92 * vFade * alphaBoost, 0, 0.98);
      if (cfAlpha <= 0.02) continue;

      const twistScale = Math.max(0.22, Math.abs(Math.cos(cf.flipPhase)));
      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.scale(1, twistScale);
      ctx.globalAlpha = cfAlpha;
      ctx.fillStyle = cf.color;
      ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawArtDecoCornerFan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  startAng: number,
  endAng: number,
  radius: number,
  primaryStroke: string,
  accentStroke: string,
  fillTint: string,
  rays: number,
): void {
  ctx.save();

  // Soft warm metallic fan wash
  ctx.fillStyle = fillTint;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, radius * 0.78, startAng, endAng, false);
  ctx.closePath();
  ctx.fill();

  // Radiating Art Deco sunburst rays
  const innerRayR = Math.max(3, radius * 0.22);
  ctx.strokeStyle = primaryStroke;
  for (let i = 0; i <= rays; i++) {
    const a = lerp(startAng, endAng, i / rays);
    const isMajor = i % 2 === 0;
    const len = isMajor ? radius : radius * 0.74;
    ctx.lineWidth = isMajor ? 0.95 : 0.65;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerRayR, cy + Math.sin(a) * innerRayR);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  // Geometric double-line concentric arcs
  ctx.strokeStyle = primaryStroke;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.52, startAng, endAng, false);
  ctx.stroke();

  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, startAng, endAng, false);
  ctx.stroke();

  ctx.strokeStyle = primaryStroke;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.92, startAng + 0.08, endAng - 0.08, false);
  ctx.stroke();

  // Diamond keystone along the 45° diagonal
  const midA = (startAng + endAng) * 0.5;
  const dx = cx + Math.cos(midA) * (radius * 0.76);
  const dy = cy + Math.sin(midA) * (radius * 0.76);
  const dHalf = clamp(radius * 0.075, 1.35, 2.2);
  ctx.fillStyle = primaryStroke;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(midA + Math.PI * 0.25);
  ctx.fillRect(-dHalf, -dHalf, dHalf * 2, dHalf * 2);
  ctx.restore();

  ctx.restore();
}

export function createNewYearScene(initCtx: SceneInitContext): ThemeScene {
  let bubbles: ChampagneBubble[] = [];
  let rockets: FireworkRocket[] = [];
  let bursts: FireworkBurst[] = [];
  let queuedRockets: QueuedRocket[] = [];
  let ambientFireworkCooldown = 1.2 + Math.random() * 1.4;
  let paletteCounter = Math.floor(Math.random() * 5);
  let lastIsLight = initCtx.isLight;

  const director = createEventDirector<NewYearEventId>("newyear", NEWYEAR_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 16,
    maxInterval: 38,
  });
  const bonusPack = createNewYearBonusPack();

  const leftSkyline = createSkyline(11);
  const rightSkyline = createSkyline(97);

  const cork: CorkCameo = {
    active: false,
    corkAlive: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    popAge: 0,
    originX: 0,
    originY: 0,
    confetti: [],
  };

  const toast: ToastClinkCameo = {
    active: false,
    elapsed: 0,
    duration: 3.1,
    clinkTriggered: false,
    sparkles: [],
  };

  const blimp: ParadeBlimpCameo = {
    active: false,
    progress: 0,
    duration: 12.0,
    dir: 1,
    baseY: 60,
    lightPhase: 0,
  };

  const shootingStar: ShootingStarCameo = {
    active: false,
    elapsed: 0,
    flightDuration: 1.85,
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
    arcLift: 24,
    moteAccum: 0,
    trail: [],
    motes: [],
  };

  const ballDrop: BallDropCameo = {
    active: false,
    elapsed: 0,
    riseDuration: 1.0,
    dropDuration: 7.0,
    celebrateDuration: 2.2,
    fadeDuration: 1.2,
    side: "right",
    erupted: false,
    sparks: [],
    confetti: [],
  };

  const launchRocket = (
    layout: SceneLayout,
    isLight: boolean,
    xFrac: number,
    targetYFrac: number,
    style: FireworkStyle,
    paletteIdx: number,
    customPalette?: FireworkPalette,
  ): void => {
    const startX = clamp(xFrac * layout.bgW, 24, Math.max(24, layout.bgW - 24));
    const startY = layout.bgH - 4;
    const targetY = clamp(
      targetYFrac * layout.bgH,
      Math.max(28, layout.bgH * 0.26),
      Math.max(54, layout.bgH * 0.58),
    );
    const riseDist = Math.max(48, startY - targetY);
    const gravity = 155;
    // Choose upward initial velocity so rocket reaches apex near targetY
    const vy = -Math.sqrt(2 * gravity * riseDist) * (0.98 + Math.random() * 0.06);
    const vx = (Math.random() - 0.5) * (style === "heart" || style === "star5" ? 12 : 30);
    const pal = customPalette ?? getPalette(isLight, paletteIdx);

    rockets.push({
      x: startX,
      y: startY,
      vx,
      vy,
      targetY,
      style,
      primaryColor: pal.primary,
      secondaryColor: pal.secondary,
      trail: [{ x: startX, y: startY }],
    });
  };

  const detonateRocket = (rocket: FireworkRocket): void => {
    const sparks: FireworkSpark[] = [];

    if (rocket.style === "heart") {
      // Sparkling Ruby-Rose Heart-Shaped Firework (parametric heart curve)
      const outerCount = 32;
      const scale = 5.6;
      for (let i = 0; i < outerCount; i++) {
        const t = (i / outerCount) * Math.PI * 2;
        const sinT = Math.sin(t);
        const hx = 16 * sinT * sinT * sinT;
        const hy = -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        );
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: hx * scale,
          vy: hy * scale,
          gravity: 16,
          drag: 0.946,
          life: 0,
          maxLife: 1.45 + Math.random() * 0.24,
          size: 1.9 + Math.random() * 0.3,
          color: i % 4 === 0 ? rocket.secondaryColor : rocket.primaryColor,
          glitter: i % 2 === 0,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
      // Subtle nested inner shimmer heart
      const innerCount = 14;
      for (let i = 0; i < innerCount; i++) {
        const t = (i / innerCount) * Math.PI * 2;
        const sinT = Math.sin(t);
        const hx = 16 * sinT * sinT * sinT;
        const hy = -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        );
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: hx * (scale * 0.56),
          vy: hy * (scale * 0.56),
          gravity: 14,
          drag: 0.946,
          life: 0,
          maxLife: 1.2 + Math.random() * 0.2,
          size: 1.55,
          color: rocket.secondaryColor,
          glitter: true,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
    } else if (rocket.style === "star5") {
      // Shimmering Champagne-Gold 5-Point Starburst Firework
      const outerR = 104;
      const innerR = 44;
      const vertices: Array<{ x: number; y: number; isTip: boolean }> = [];
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI * 0.5 + (k * Math.PI) / 5;
        const r = k % 2 === 0 ? outerR : innerR;
        vertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, isTip: k % 2 === 0 });
      }
      const perEdge = 4;
      for (let e = 0; e < vertices.length; e++) {
        const v0 = vertices[e];
        const v1 = vertices[(e + 1) % vertices.length];
        if (!v0 || !v1) continue;
        for (let s = 0; s < perEdge; s++) {
          const frac = s / perEdge;
          const vx = lerp(v0.x, v1.x, frac);
          const vy = lerp(v0.y, v1.y, frac);
          const isVertexTip = s === 0 && v0.isTip;
          sparks.push({
            x: rocket.x,
            y: rocket.y,
            prevX: rocket.x,
            prevY: rocket.y,
            vx,
            vy,
            gravity: 16,
            drag: 0.946,
            life: 0,
            maxLife: 1.45 + Math.random() * 0.22,
            size: isVertexTip ? 2.15 : 1.75,
            color: isVertexTip ? rocket.secondaryColor : rocket.primaryColor,
            glitter: true,
            glitterPhase: Math.random() * Math.PI * 2,
          });
        }
      }
    } else if (rocket.style === "chrysanthemum") {
      const count = 28;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const speed = 74 + Math.random() * 44;
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 54,
          drag: 0.962,
          life: 0,
          maxLife: 1.15 + Math.random() * 0.45,
          size: 1.65 + Math.random() * 0.55,
          color: i % 4 === 0 ? rocket.secondaryColor : rocket.primaryColor,
          glitter: false,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
    } else if (rocket.style === "willow") {
      const count = 26;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
        const speed = 52 + Math.random() * 30;
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 10,
          gravity: 84,
          drag: 0.974,
          life: 0,
          maxLife: 1.5 + Math.random() * 0.45,
          size: 1.6 + Math.random() * 0.5,
          color: i % 3 === 0 ? rocket.secondaryColor : rocket.primaryColor,
          glitter: true,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
    } else {
      // Double Ring / Starburst: inner bright ring + outer contrasting jewel-tone ring
      const outerCount = 20;
      const innerCount = 12;
      for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2;
        const speed = 104 + (Math.random() - 0.5) * 12;
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 46,
          drag: 0.96,
          life: 0,
          maxLife: 1.2 + Math.random() * 0.3,
          size: 1.85 + Math.random() * 0.3,
          color: rocket.primaryColor,
          glitter: i % 2 === 0,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
      for (let i = 0; i < innerCount; i++) {
        const angle = (i / innerCount) * Math.PI * 2 + Math.PI / innerCount;
        const speed = 64 + (Math.random() - 0.5) * 8;
        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 44,
          drag: 0.96,
          life: 0,
          maxLife: 1.0 + Math.random() * 0.28,
          size: 1.65 + Math.random() * 0.25,
          color: rocket.secondaryColor,
          glitter: false,
          glitterPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Cap concurrent bursts at 5 for clean visual clarity & fast frame times
    if (bursts.length >= 5) {
      bursts.shift();
    }
    bursts.push({
      cx: rocket.x,
      cy: rocket.y,
      age: 0,
      primaryColor: rocket.primaryColor,
      flashColor: rocket.secondaryColor,
      sparks,
    });
  };

  const triggerChampagneCork = (layout: SceneLayout, isLight: boolean): void => {
    const margins = getSideMargins(layout);
    const useRight =
      margins.rightW > margins.leftW + 12
        ? true
        : margins.leftW > margins.rightW + 12
          ? false
          : Math.random() < 0.5;

    const originX = useRight
      ? margins.rightW >= 44
        ? margins.rightX + margins.rightW * 0.45
        : layout.bgW - 26
      : margins.leftW >= 44
        ? margins.leftW * 0.55
        : 26;
    const originY = layout.bgH - 18;
    const inwardDir = useRight ? -1 : 1;

    cork.active = true;
    cork.corkAlive = true;
    cork.originX = originX;
    cork.originY = originY;
    cork.x = originX;
    cork.y = originY;
    cork.vx = inwardDir * (26 + Math.random() * 24);
    cork.vy = -(165 + Math.random() * 45);
    cork.rot = 0;
    cork.vrot = inwardDir * (7 + Math.random() * 5);
    cork.popAge = 0;
    cork.confetti = [];

    const confettiCols = isLight
      ? ["#d97706", "#f59e0b", "#e11d48", "#64748b", "#b45309"]
      : ["#fcd34d", "#fef3c7", "#f472b6", "#e2e8f0", "#fbbf24"];

    const count = 24;
    for (let i = 0; i < count; i++) {
      const spreadAngle = -Math.PI * 0.5 + inwardDir * 0.2 + (Math.random() - 0.5) * 0.9;
      const spd = 75 + Math.random() * 95;
      cork.confetti.push({
        x: originX,
        y: originY,
        vx: Math.cos(spreadAngle) * spd,
        vy: Math.sin(spreadAngle) * spd,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 5 + Math.random() * 6,
        w: 4.0 + Math.random() * 3.0,
        h: 1.8 + Math.random() * 1.4,
        life: 0,
        maxLife: 2.8 + Math.random() * 1.6,
        color: confettiCols[i % confettiCols.length] ?? "#fcd34d",
      });
    }
  };

  const startFinaleVolley = (): void => {
    queuedRockets.push(
      { delay: 0, xFrac: 0.16, targetYFrac: 0.42, style: "doubleRing", paletteIndex: 2 },
      { delay: 0.22, xFrac: 0.84, targetYFrac: 0.38, style: "chrysanthemum", paletteIndex: 1 },
      { delay: 0.46, xFrac: 0.5, targetYFrac: 0.3, style: "willow", paletteIndex: 0 },
    );
  };

  const startNoveltyFireworks = (layout: SceneLayout, isLight: boolean): void => {
    const margins = getSideMargins(layout);
    const leftFrac =
      margins.leftW >= 64
        ? clamp((margins.leftW * 0.5) / Math.max(1, layout.bgW), 0.1, 0.34)
        : 0.28;
    const rightFrac =
      margins.rightW >= 64
        ? clamp((margins.rightX + margins.rightW * 0.5) / Math.max(1, layout.bgW), 0.66, 0.9)
        : 0.72;
    const swapSides = Math.random() < 0.5;

    const heartPalette: FireworkPalette = isLight
      ? { primary: "#e11d48", secondary: "#f43f5e" }
      : { primary: "#fb7185", secondary: "#fda4af" };
    const starPalette: FireworkPalette = isLight
      ? { primary: "#b45309", secondary: "#f59e0b" }
      : { primary: "#fcd34d", secondary: "#fef9c3" };

    queuedRockets.push(
      {
        delay: 0,
        xFrac: swapSides ? rightFrac : leftFrac,
        targetYFrac: 0.34,
        style: "heart",
        paletteIndex: 2,
        customPalette: heartPalette,
      },
      {
        delay: 0.34,
        xFrac: swapSides ? leftFrac : rightFrac,
        targetYFrac: 0.32,
        style: "star5",
        paletteIndex: 0,
        customPalette: starPalette,
      },
    );
  };

  const startToastClink = (): void => {
    toast.active = true;
    toast.elapsed = 0;
    toast.duration = 3.1;
    toast.clinkTriggered = false;
    toast.sparkles = [];
  };

  const startParadeBlimp = (layout: SceneLayout): void => {
    blimp.active = true;
    blimp.progress = 0;
    blimp.duration = 11.4 + Math.random() * 2.2;
    blimp.dir = Math.random() < 0.5 ? 1 : -1;
    blimp.baseY = clamp(
      layout.bgH * (0.24 + Math.random() * 0.12),
      38,
      Math.max(52, layout.bgH * 0.4),
    );
    blimp.lightPhase = 0;
  };

  const startShootingStar = (layout: SceneLayout): void => {
    const leftToRight = Math.random() < 0.5;
    shootingStar.active = true;
    shootingStar.elapsed = 0;
    shootingStar.flightDuration = 1.65 + Math.random() * 0.35;
    shootingStar.startX = leftToRight
      ? layout.bgW * (0.08 + Math.random() * 0.14)
      : layout.bgW * (0.78 + Math.random() * 0.14);
    shootingStar.endX = leftToRight
      ? layout.bgW * (0.76 + Math.random() * 0.16)
      : layout.bgW * (0.08 + Math.random() * 0.16);
    shootingStar.startY = clamp(
      layout.bgH * (0.14 + Math.random() * 0.1),
      22,
      Math.max(36, layout.bgH * 0.28),
    );
    shootingStar.endY = clamp(
      shootingStar.startY + layout.bgH * (0.2 + Math.random() * 0.14),
      shootingStar.startY + 34,
      Math.max(shootingStar.startY + 40, layout.bgH * 0.56),
    );
    shootingStar.arcLift = 18 + Math.random() * 14;
    shootingStar.moteAccum = 0;
    shootingStar.trail = [];
    shootingStar.motes = [];
  };

  const startBallDrop = (layout: SceneLayout): void => {
    const margins = getSideMargins(layout);
    const side: "left" | "right" = margins.rightW >= margins.leftW ? "right" : "left";
    ballDrop.active = true;
    ballDrop.elapsed = 0;
    ballDrop.riseDuration = 1.0;
    ballDrop.dropDuration = 7.0;
    ballDrop.celebrateDuration = 2.2;
    ballDrop.fadeDuration = 1.2;
    ballDrop.side = side;
    ballDrop.erupted = false;
    ballDrop.sparks = [];
    ballDrop.confetti = [];
  };

  const eruptBallDropCelebration = (layout: SceneLayout, isLight: boolean): void => {
    const anchor = getBallDropAnchor(layout, ballDrop.side);
    const burstY = anchor.baseY - anchor.ballRadius - 9;
    const sparkCols = isLight
      ? ["#b45309", "#e11d48", "#2563eb", "#059669", "#7c3aed", "#f59e0b"]
      : ["#fcd34d", "#fb7185", "#60a5fa", "#34d399", "#c084fc", "#fef08a"];

    const sparkCount = 34;
    for (let i = 0; i < sparkCount; i++) {
      const a =
        -Math.PI * 0.95 + (i / (sparkCount - 1)) * Math.PI * 0.9 + (Math.random() - 0.5) * 0.12;
      const spd = 68 + Math.random() * 88;
      ballDrop.sparks.push({
        x: anchor.x,
        y: burstY,
        prevX: anchor.x,
        prevY: burstY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        life: 0,
        maxLife: 1.45 + Math.random() * 0.55,
        size: 1.65 + Math.random() * 0.55,
        color: sparkCols[i % sparkCols.length] ?? "#fcd34d",
      });
    }

    const confettiCols = isLight
      ? ["#d97706", "#e11d48", "#2563eb", "#059669", "#7c3aed"]
      : ["#fcd34d", "#fef3c7", "#f472b6", "#38bdf8", "#a78bfa"];

    const confettiCount = 26;
    for (let i = 0; i < confettiCount; i++) {
      const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.35;
      const spd = 62 + Math.random() * 94;
      ballDrop.confetti.push({
        x: anchor.x,
        y: burstY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6.5,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 5.5 + Math.random() * 6,
        w: 4.0 + Math.random() * 2.8,
        h: 1.8 + Math.random() * 1.4,
        life: 0,
        maxLife: 2.3 + Math.random() * 1.2,
        color: confettiCols[i % confettiCols.length] ?? "#fcd34d",
      });
    }
  };

  const clearActiveCameos = (): void => {
    queuedRockets = [];
    cork.active = false;
    cork.corkAlive = false;
    cork.confetti = [];
    toast.active = false;
    toast.sparkles = [];
    blimp.active = false;
    shootingStar.active = false;
    shootingStar.trail = [];
    shootingStar.motes = [];
    ballDrop.active = false;
    ballDrop.sparks = [];
    ballDrop.confetti = [];
    bonusPack.clear();
  };

  const hasActiveDirectorCameo = (): boolean =>
    queuedRockets.length > 0 ||
    cork.active ||
    toast.active ||
    blimp.active ||
    shootingStar.active ||
    ballDrop.active ||
    bonusPack.isActive();

  const launchEvent = (eventId: NewYearEventId, layout: SceneLayout, isLight: boolean): void => {
    switch (eventId) {
      case "finale_volley":
        startFinaleVolley();
        break;
      case "champagne_cork":
        triggerChampagneCork(layout, isLight);
        break;
      case "toast_clink":
        startToastClink();
        break;
      case "novelty_firework":
        startNoveltyFireworks(layout, isLight);
        break;
      case "parade_blimp":
        startParadeBlimp(layout);
        break;
      case "shooting_star":
        startShootingStar(layout);
        break;
      case "ball_drop":
        startBallDrop(layout);
        break;
      default:
        bonusPack.launch(eventId, layout);
        break;
    }
  };

  const seedScene = (layout: SceneLayout, density: number): void => {
    const count = Math.max(12, Math.round(38 * density));
    bubbles = [];
    for (let i = 0; i < count; i++) {
      bubbles.push(createBubble(layout, true));
    }
    rockets = [];
    bursts = [];
    queuedRockets = [];
    ambientFireworkCooldown = 0.45 + Math.random() * 0.65;
  };

  return {
    id: "newyear",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout: SceneLayout): void {
      seedScene(layout, initCtx.tuning.density);
    },

    triggerRandomEvent(layout: SceneLayout): void {
      clearActiveCameos();
      const eventId = director.pickNow(true);
      launchEvent(eventId, layout, lastIsLight);
    },

    onResize(layout: SceneLayout): void {
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (!b) continue;
        if (b.x > layout.bgW) b.x = Math.random() * layout.bgW;
        if (b.y > layout.bgH) b.y = Math.random() * layout.bgH;
      }
    },

    update(state: SceneFrameState) {
      const { layout, isLight, reducedMotion, tuning } = state;
      lastIsLight = isLight;

      // Keep champagne bubble count aligned with density tuning
      const targetBubbles = Math.max(12, Math.round(38 * tuning.density));
      while (bubbles.length < targetBubbles) {
        bubbles.push(createBubble(layout, true));
      }
      if (bubbles.length > targetBubbles) {
        bubbles.length = targetBubbles;
      }

      if (reducedMotion) {
        return { capDirty: false, groundDirty: false, cornersDirty: false };
      }

      const dt = Math.min(0.1, Math.max(0, state.dtSeconds)) * tuning.speed;

      // 1. Update rising champagne bubbles & micro-sparkles
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (!b) continue;
        b.phase += b.driftFreq * dt;
        b.x += (b.vx + Math.sin(b.phase) * 11) * dt;
        b.y += b.vy * dt;
        if (b.y < -12 || b.x < -12 || b.x > layout.bgW + 12) {
          bubbles[i] = createBubble(layout, false);
        }
      }

      // 2. Ambient periodic firework launches
      ambientFireworkCooldown -= dt;
      if (
        ambientFireworkCooldown <= 0 &&
        rockets.length < 2 &&
        bursts.length < 3 &&
        layout.bgW > 80 &&
        layout.bgH > 80
      ) {
        const margins = getSideMargins(layout);
        // Bias launches toward visible open sky (wide side margins or prime sky above composer)
        const roll = Math.random();
        let xFrac: number;
        let targetYFrac: number;
        if (roll < 0.4 && margins.leftW > 36) {
          xFrac = (margins.leftW * (0.25 + Math.random() * 0.55)) / Math.max(1, layout.bgW);
          targetYFrac = 0.28 + Math.random() * 0.28;
        } else if (roll < 0.8 && margins.rightW > 36) {
          xFrac =
            (margins.rightX + margins.rightW * (0.2 + Math.random() * 0.55)) /
            Math.max(1, layout.bgW);
          targetYFrac = 0.28 + Math.random() * 0.28;
        } else {
          xFrac = 0.18 + Math.random() * 0.64;
          targetYFrac = 0.28 + Math.random() * 0.16;
        }
        const styles: readonly FireworkStyle[] = ["chrysanthemum", "willow", "doubleRing"];
        const style = styles[paletteCounter % styles.length] ?? "chrysanthemum";
        launchRocket(layout, isLight, xFrac, targetYFrac, style, paletteCounter);
        paletteCounter++;
        const densityScale = clamp(1 / Math.max(0.4, tuning.density), 0.55, 1.8);
        ambientFireworkCooldown = (2.1 + Math.random() * 1.8) * densityScale;
      }

      // 3. Rarity-tiered EventDirector (7 distinct New Year surprises)
      if (!hasActiveDirectorCameo() && layout.bgW > 100 && layout.bgH > 80) {
        const nextEvent = director.tick(dt);
        if (nextEvent !== null) {
          launchEvent(nextEvent, layout, isLight);
        }
      }

      for (let i = queuedRockets.length - 1; i >= 0; i--) {
        const qr = queuedRockets[i];
        if (!qr) continue;
        qr.delay -= dt;
        if (qr.delay <= 0) {
          launchRocket(
            layout,
            isLight,
            qr.xFrac,
            qr.targetYFrac,
            qr.style,
            qr.paletteIndex,
            qr.customPalette,
          );
          queuedRockets.splice(i, 1);
        }
      }

      // 4. Advance ascending rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        if (!r) continue;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 155 * dt;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) {
          r.trail.shift();
        }
        if (r.vy >= -12 || r.y <= r.targetY) {
          detonateRocket(r);
          rockets.splice(i, 1);
        }
      }

      // 5. Advance firework burst sparks
      const dragPow = dt * 60;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i];
        if (!burst) continue;
        burst.age += dt;
        let aliveCount = 0;
        for (let j = 0; j < burst.sparks.length; j++) {
          const sp = burst.sparks[j];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) continue;
          aliveCount++;
          sp.prevX = sp.x;
          sp.prevY = sp.y;
          const damp = Math.pow(sp.drag, dragPow);
          sp.vx *= damp;
          sp.vy = sp.vy * damp + sp.gravity * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
        }
        if (aliveCount === 0 && burst.age > 0.4) {
          bursts.splice(i, 1);
        }
      }

      // 6. Popping Champagne Cork & Confetti Fountain
      if (cork.active) {
        cork.popAge += dt;
        if (cork.corkAlive) {
          cork.x += cork.vx * dt;
          cork.y += cork.vy * dt;
          cork.vy += 260 * dt;
          cork.rot += cork.vrot * dt;
          if (cork.y > layout.bgH + 18 || cork.popAge > 2.2) {
            cork.corkAlive = false;
          }
        }

        let confettiAlive = 0;
        for (let i = 0; i < cork.confetti.length; i++) {
          const cf = cork.confetti[i];
          if (!cf) continue;
          cf.life += dt;
          if (cf.life >= cf.maxLife) continue;
          confettiAlive++;
          const airDamp = Math.pow(0.955, dragPow);
          cf.vx *= airDamp;
          cf.vy = cf.vy * airDamp + 52 * dt;
          // Gentle fluttering terminal drift
          if (cf.vy > 36) cf.vy = lerp(cf.vy, 36, clamp(dt * 4, 0, 1));
          cf.flipPhase += cf.flipSpeed * dt;
          cf.rot += cf.vrot * dt;
          cf.x += (cf.vx + Math.sin(cf.flipPhase * 0.7) * 14) * dt;
          cf.y += cf.vy * dt;
        }

        if (!cork.corkAlive && confettiAlive === 0) {
          cork.active = false;
        }
      }

      // 7. Clinking Champagne Toast Wave (cap canvas)
      if (toast.active) {
        toast.elapsed += dt;
        if (!toast.clinkTriggered && toast.elapsed >= 0.42) {
          toast.clinkTriggered = true;
          toast.sparkles = [];
          for (let i = 0; i < 12; i++) {
            const fanAngle =
              -Math.PI * 0.5 + ((i - 5.5) / 5.5) * 0.92 + (Math.random() - 0.5) * 0.14;
            const spd = 14 + Math.random() * 18;
            toast.sparkles.push({
              dx: (Math.random() - 0.5) * 4,
              dy: (Math.random() - 0.5) * 2,
              vx: Math.cos(fanAngle) * spd,
              vy: Math.sin(fanAngle) * spd,
              life: 0,
              maxLife: 1.5 + Math.random() * 0.9,
              size: 1.9 + Math.random() * 1.4,
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
        for (let i = toast.sparkles.length - 1; i >= 0; i--) {
          const sp = toast.sparkles[i];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            toast.sparkles.splice(i, 1);
            continue;
          }
          sp.vx *= Math.pow(0.95, dragPow);
          sp.vy = sp.vy * Math.pow(0.96, dragPow) - 4.5 * dt;
          sp.dx += (sp.vx + Math.sin(sp.life * 6 + sp.phase) * 4.5) * dt;
          sp.dy += sp.vy * dt;
        }
        if (toast.elapsed >= toast.duration && toast.sparkles.length === 0) {
          toast.active = false;
        }
      }

      // 8. Art Deco Midnight Parade Blimp
      if (blimp.active) {
        blimp.progress += dt / blimp.duration;
        blimp.lightPhase += dt;
        if (blimp.progress >= 1.04) {
          blimp.active = false;
        }
      }

      // 9. Wish-Upon-a-Star Meteor Streak & glittering stardust motes
      if (shootingStar.active) {
        shootingStar.elapsed += dt;
        if (shootingStar.elapsed <= shootingStar.flightDuration) {
          const u = clamp(shootingStar.elapsed / shootingStar.flightDuration, 0, 1);
          const easeU = easeInOutCubic(u * 0.85 + 0.15 * u);
          const sx = lerp(shootingStar.startX, shootingStar.endX, easeU);
          const sy =
            lerp(shootingStar.startY, shootingStar.endY, easeU) -
            Math.sin(easeU * Math.PI) * shootingStar.arcLift;
          shootingStar.trail.push({ x: sx, y: sy });
          if (shootingStar.trail.length > 22) {
            shootingStar.trail.shift();
          }

          shootingStar.moteAccum += dt;
          if (shootingStar.moteAccum >= 0.04 && shootingStar.motes.length < 34) {
            shootingStar.moteAccum = 0;
            shootingStar.motes.push({
              x: sx + (Math.random() - 0.5) * 6,
              y: sy + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 14,
              vy: 4 + Math.random() * 14,
              life: 0,
              maxLife: 0.85 + Math.random() * 0.75,
              size: 1.6 + Math.random() * 1.9,
              phase: Math.random() * Math.PI * 2,
              color:
                Math.random() < 0.5
                  ? isLight
                    ? "#d97706"
                    : "#fde68a"
                  : isLight
                    ? "#64748b"
                    : "#f8fafc",
            });
          }
        } else if (shootingStar.trail.length > 0) {
          shootingStar.trail.shift();
        }

        for (let i = shootingStar.motes.length - 1; i >= 0; i--) {
          const m = shootingStar.motes[i];
          if (!m) continue;
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life >= m.maxLife) {
            shootingStar.motes.splice(i, 1);
          }
        }

        if (
          shootingStar.elapsed > shootingStar.flightDuration + 0.3 &&
          shootingStar.motes.length === 0
        ) {
          shootingStar.active = false;
          shootingStar.trail = [];
        }
      }

      // 10. Mythic Cameo — Midnight Crystal Ball Drop & Celebratory Eruption
      if (ballDrop.active) {
        ballDrop.elapsed += dt;
        const totalDur =
          ballDrop.riseDuration +
          ballDrop.dropDuration +
          ballDrop.celebrateDuration +
          ballDrop.fadeDuration;

        if (
          !ballDrop.erupted &&
          ballDrop.elapsed >= ballDrop.riseDuration + ballDrop.dropDuration
        ) {
          ballDrop.erupted = true;
          eruptBallDropCelebration(layout, isLight);
        }

        for (let i = ballDrop.sparks.length - 1; i >= 0; i--) {
          const sp = ballDrop.sparks[i];
          if (!sp) continue;
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            ballDrop.sparks.splice(i, 1);
            continue;
          }
          sp.prevX = sp.x;
          sp.prevY = sp.y;
          const damp = Math.pow(0.96, dragPow);
          sp.vx *= damp;
          sp.vy = sp.vy * damp + 78 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
        }

        for (let i = ballDrop.confetti.length - 1; i >= 0; i--) {
          const cf = ballDrop.confetti[i];
          if (!cf) continue;
          cf.life += dt;
          if (cf.life >= cf.maxLife) {
            ballDrop.confetti.splice(i, 1);
            continue;
          }
          const airDamp = Math.pow(0.955, dragPow);
          cf.vx *= airDamp;
          cf.vy = cf.vy * airDamp + 52 * dt;
          if (cf.vy > 36) cf.vy = lerp(cf.vy, 36, clamp(dt * 4, 0, 1));
          cf.flipPhase += cf.flipSpeed * dt;
          cf.rot += cf.vrot * dt;
          cf.x += (cf.vx + Math.sin(cf.flipPhase * 0.7) * 14) * dt;
          cf.y += cf.vy * dt;
        }

        if (
          ballDrop.elapsed >= totalDur &&
          ballDrop.sparks.length === 0 &&
          ballDrop.confetti.length === 0
        ) {
          ballDrop.active = false;
        }
      }

      // 11. Bonus New Year event pack (23 additional handcrafted events)
      bonusPack.update(state);

      return { capDirty: true, groundDirty: true, cornersDirty: false };
    },

    drawBg(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.bgW < 20 || layout.bgH < 20) return;

      // 1. Effervescent rising champagne bubbles & micro-sparkles
      ctx.save();
      const bubbleRim = isLight ? "#b45309" : "#fde68a";
      const bubbleSpec = isLight ? "#fffbeb" : "#ffffff";
      const sparkleFill = isLight ? "#d97706" : "#fcd34d";

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (!b) continue;
        const vFade = verticalFade(b.y, layout.bgH);
        if (vFade <= 0.02) continue;

        if (b.isSparkle) {
          const tw = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(time * 4.2 + b.phase);
          ctx.globalAlpha = clamp(b.alpha * vFade * tw * alphaBoost, 0, 0.95);
          ctx.fillStyle = sparkleFill;
          drawSparkleStar(ctx, b.x, b.y, b.r * (0.75 + 0.35 * tw), b.phase * 0.4);
        } else {
          ctx.globalAlpha = clamp(b.alpha * vFade * alphaBoost, 0, 0.85);
          ctx.strokeStyle = bubbleRim;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.stroke();

          // Tiny bright specular highlight dot on upper-left rim
          ctx.fillStyle = bubbleSpec;
          ctx.globalAlpha = clamp(b.alpha * 1.15 * vFade * alphaBoost, 0, 0.95);
          ctx.beginPath();
          ctx.arc(b.x - b.r * 0.36, b.y - b.r * 0.36, Math.max(0.55, b.r * 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // 2. Ascending firework rockets with crisp fading golden comet tails
      if (rockets.length > 0) {
        ctx.save();
        ctx.lineCap = "round";
        for (let i = 0; i < rockets.length; i++) {
          const r = rockets[i];
          if (!r) continue;
          const vFade = Math.max(0.68, verticalFade(r.y, layout.bgH));
          for (let t = 1; t < r.trail.length; t++) {
            const p0 = r.trail[t - 1];
            const p1 = r.trail[t];
            if (!p0 || !p1) continue;
            const frac = t / r.trail.length;
            ctx.strokeStyle = isLight ? "#b45309" : "#fde68a";
            ctx.lineWidth = 1.0 + frac * 1.4;
            ctx.globalAlpha = clamp(frac * 0.88 * vFade * alphaBoost, 0, 0.96);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          drawSoftGlow(
            ctx,
            r.x,
            r.y,
            2.0,
            6.8,
            isLight ? "#d97706" : "#fffbeb",
            clamp(0.95 * vFade * alphaBoost, 0, 1),
          );
        }
        ctx.restore();
      }

      // 3. Multi-stage firework bursts (chrysanthemum streaks, drooping golden willows, double rings)
      if (bursts.length > 0) {
        ctx.save();
        ctx.lineCap = "round";
        for (let i = 0; i < bursts.length; i++) {
          const burst = bursts[i];
          if (!burst) continue;
          const burstFade = Math.max(0.75, verticalFade(burst.cy, layout.bgH));

          // Luminous radial burst flash right at detonation
          if (burst.age < 0.44) {
            const flashT = 1 - burst.age / 0.44;
            const easeFlash = flashT * flashT;
            drawSoftGlow(
              ctx,
              burst.cx,
              burst.cy,
              5 + (1 - flashT) * 10,
              24 + (1 - flashT) * 34,
              burst.primaryColor,
              clamp(easeFlash * (isLight ? 0.56 : 0.78) * burstFade * alphaBoost, 0, 0.92),
            );
            drawSoftGlow(
              ctx,
              burst.cx,
              burst.cy,
              2.8 + (1 - flashT) * 5,
              12 + (1 - flashT) * 18,
              isLight ? burst.flashColor : "#fffbeb",
              clamp(easeFlash * (isLight ? 0.65 : 0.92) * burstFade * alphaBoost, 0, 0.98),
            );
          }

          for (let j = 0; j < burst.sparks.length; j++) {
            const sp = burst.sparks[j];
            if (!sp || sp.life >= sp.maxLife) continue;
            const lifeFrac = 1 - sp.life / sp.maxLife;
            const vFade = Math.max(0.68, verticalFade(sp.y, layout.bgH));
            let strobe = 1;
            if (sp.glitter && lifeFrac < 0.55) {
              strobe = 0.45 + 0.55 * Math.abs(Math.sin(sp.life * 22 + sp.glitterPhase));
            }
            const fadeCurve = Math.pow(lifeFrac, 1.35);
            const a = clamp(fadeCurve * 0.98 * strobe * vFade * alphaBoost, 0, 1);
            if (a <= 0.02) continue;

            // Thick sweeping luminous spark trail
            const tailDx = (sp.x - sp.prevX) * 3.4;
            const tailDy = (sp.y - sp.prevY) * 3.4;
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = clamp(sp.size * (0.85 + 0.18 * lifeFrac), 1.6, 2.1);
            ctx.globalAlpha = clamp(a * (isLight ? 0.9 : 0.88), 0, 0.96);
            ctx.beginPath();
            ctx.moveTo(sp.x - tailDx, sp.y - tailDy);
            ctx.lineTo(sp.x, sp.y);
            ctx.stroke();

            // Vivid spark tip + hot-white / champagne incandescent core
            const tipR = clamp(sp.size * (0.85 + 0.2 * lifeFrac), 1.6, 2.2);
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, tipR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = isLight ? "#fffbeb" : "#ffffff";
            ctx.globalAlpha = clamp(a * (isLight ? 0.65 : 0.94), 0, 1);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, tipR * (isLight ? 0.45 : 0.58), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 4. Champagne cork pop & twisting metallic confetti fountain
      if (cork.active) {
        ctx.save();

        // Brief golden effervescent pop burst at launch origin
        if (cork.popAge < 0.35) {
          const popFade = 1 - cork.popAge / 0.35;
          drawSoftGlow(
            ctx,
            cork.originX,
            cork.originY - 4,
            3 + cork.popAge * 14,
            10 + cork.popAge * 36,
            isLight ? "#f59e0b" : "#fef08a",
            clamp(popFade * 0.55 * alphaBoost, 0, 0.8),
          );
        }

        // Tumbling sculpted champagne cork silhouette
        if (cork.corkAlive) {
          const vFade = Math.max(0.3, verticalFade(cork.y, layout.bgH));
          ctx.save();
          ctx.translate(cork.x, cork.y);
          ctx.rotate(cork.rot);
          ctx.globalAlpha = clamp(0.92 * vFade * alphaBoost, 0, 1);

          // Tapered cork shank
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.fillRect(-2.4, -0.5, 4.8, 5.2);
          // Rounded mushroom cap
          ctx.fillStyle = isLight ? "#92400e" : "#f59e0b";
          ctx.beginPath();
          ctx.ellipse(0, -1.6, 3.6, 2.3, 0, 0, Math.PI * 2);
          ctx.fill();
          // Gold foil muselet band
          ctx.fillStyle = "#fde68a";
          ctx.fillRect(-2.6, -0.4, 5.2, 1.1);
          ctx.restore();
        }

        // Twisting metallic confetti ribbons
        for (let i = 0; i < cork.confetti.length; i++) {
          const cf = cork.confetti[i];
          if (!cf || cf.life >= cf.maxLife) continue;
          const lifeFrac = 1 - cf.life / cf.maxLife;
          const vFade = verticalFade(cf.y, layout.bgH);
          const a = clamp(Math.min(1, lifeFrac * 2.2) * 0.9 * vFade * alphaBoost, 0, 0.95);
          if (a <= 0.02) continue;

          const twistScale = Math.max(0.22, Math.abs(Math.cos(cf.flipPhase)));
          ctx.save();
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.rot);
          ctx.scale(1, twistScale);
          ctx.globalAlpha = a;
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
          ctx.restore();
        }

        ctx.restore();
      }

      // 5. Art Deco Midnight Parade Blimp cruising above the skyline
      drawParadeBlimp(ctx, layout, blimp, time, isLight, alphaBoost);

      // 6. Wish-Upon-a-Star Meteor Streak & glittering stardust motes
      drawShootingStar(ctx, layout, shootingStar, time, isLight, alphaBoost);

      // 7. Mythic Cameo — Midnight Crystal Ball Drop on the widest side margin
      drawMidnightBallDrop(ctx, layout, ballDrop, time, isLight, alphaBoost);

      // 8. Bonus New Year event pack
      bonusPack.drawBg(ctx, state);
    },

    drawGround(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.bgW < 20 || layout.bgH < 20) return;

      const { bgW, bgH } = layout;
      const margins = getSideMargins(layout);

      // 1. Slowly sweeping warm golden searchlight beams rising behind the skyline
      drawSearchlights(ctx, layout, time, isLight, reducedMotion, alphaBoost);

      // 2. Layered Art Deco midnight city skyline silhouettes on left & right margins
      if (margins.leftW >= 34) {
        drawArtDecoSkyline(
          ctx,
          0,
          margins.leftW,
          bgH,
          leftSkyline,
          false,
          time,
          isLight,
          reducedMotion,
          alphaBoost,
        );
      }
      if (margins.rightW >= 34) {
        drawArtDecoSkyline(
          ctx,
          margins.rightX,
          margins.rightW,
          bgH,
          rightSkyline,
          true,
          time,
          isLight,
          reducedMotion,
          alphaBoost,
        );
      }

      // 3. Golden water / floor reflection shimmer along the bottom edge
      ctx.save();
      const reflGrad = ctx.createLinearGradient(0, bgH - 12, 0, bgH);
      if (isLight) {
        reflGrad.addColorStop(0, "transparent");
        reflGrad.addColorStop(1, "rgba(217, 119, 6, 0.16)");
      } else {
        reflGrad.addColorStop(0, "transparent");
        reflGrad.addColorStop(1, "rgba(252, 211, 77, 0.15)");
      }
      ctx.globalAlpha = clamp(alphaBoost, 0, 1.2);
      ctx.fillStyle = reflGrad;
      ctx.fillRect(0, bgH - 12, bgW, 12);

      // Delicate horizontal shimmering water reflection ripples
      const rippleCol = isLight ? "#d97706" : "#fde68a";
      ctx.fillStyle = rippleCol;
      for (let i = 0; i < 18; i++) {
        const u = hash01(i * 19.7 + 4);
        const rx = u * bgW;
        const ry = bgH - 2 - hash01(i * 31.3 + 9) * 7.5;
        const rw = 8 + hash01(i * 7.1 + 1) * 18;
        const shimmer = reducedMotion
          ? 0.55
          : 0.22 + 0.58 * Math.abs(Math.sin(time * (1.4 + (i % 4) * 0.35) + i * 1.9));
        ctx.globalAlpha = clamp(shimmer * (isLight ? 0.26 : 0.34) * alphaBoost, 0, 0.6);
        ctx.fillRect(rx - rw * 0.5, ry, rw, 1.0);
      }
      ctx.restore();
    },

    drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.capW < 60) return;

      const goldDark = isLight ? "#92400e" : "#d97706";
      const goldMid = isLight ? "#d97706" : "#fcd34d";
      const goldBright = isLight ? "#f59e0b" : "#fef9c3";
      const ivory = isLight ? "#fffbeb" : "#fef3c7";

      // Travelling metallic shimmer wave position in [0, 1]
      const shimmerU = reducedMotion ? 0.5 : ((time * 0.24) % 1.4) - 0.2;

      ctx.save();
      ctx.globalAlpha = clamp(alphaBoost, 0, 1);

      // 1. Double delicate Art Deco metallic trim hugging BOTH 16px rounded shoulders cleanly
      const samples = Math.max(48, Math.round(layout.capW / 10));
      const pts: Array<ReturnType<typeof sampleComposerContour>> = [];
      for (let i = 0; i <= samples; i++) {
        pts.push(sampleComposerContour(i / samples, layout, 6));
      }

      ctx.strokeStyle = goldDark;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!p) continue;
        const px = p.x + p.nx * 0.8;
        const py = p.y + p.ny * 0.8;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = goldMid;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (!p) continue;
        const px = p.x + p.nx * 2.2;
        const py = p.y + p.ny * 2.2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Tiny Art Deco gold end-beads terminating cleanly down each shoulder
      const firstPt = pts[0];
      const lastPt = pts[pts.length - 1];
      ctx.fillStyle = goldMid;
      if (firstPt) {
        ctx.beginPath();
        ctx.arc(firstPt.x - 1.0, firstPt.y + 1.0, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (lastPt) {
        ctx.beginPath();
        ctx.arc(lastPt.x + 1.0, lastPt.y + 1.0, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Scalloped Art Deco bunting swags with alternating metallic pennants & diamond beads
      const flatLeft = layout.capPadX + layout.cornerRadius + 2;
      const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 2;
      const flatSpan = Math.max(0, flatRight - flatLeft);

      if (flatSpan > 60) {
        const swagCount = clamp(Math.round(flatSpan / 62), 3, 12);
        const swagW = flatSpan / swagCount;
        const swagSag = 2.8; // Keeps drapes & pennants within 6-7px below y = 42 so composer text stays clean

        for (let s = 0; s < swagCount; s++) {
          const x0 = flatLeft + s * swagW;
          const x1 = x0 + swagW;
          const y0 = layout.capTopY - 0.5;

          // Scalloped gold catenary cord
          ctx.strokeStyle = goldMid;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          traceCatenary(ctx, x0, y0, x1, y0, swagSag, true);
          ctx.stroke();

          // Alternating metallic gold / ivory / bronze pennant triangles along each swag
          const pennantsPerSwag = 5;
          for (let p = 1; p <= pennantsPerSwag; p++) {
            const u = p / (pennantsPerSwag + 1);
            const sample = evalCatenary(x0, y0, x1, y0, swagSag, u);
            const globalU = (sample.x - flatLeft) / Math.max(1, flatSpan);
            const shimmerDist = Math.abs(globalU - shimmerU);
            const shimmerBoost = clamp(1 - shimmerDist / 0.14, 0, 1);

            const tangentAngle = Math.atan2(sample.dy, sample.dx);
            const idx = s * pennantsPerSwag + p;
            const baseCol =
              shimmerBoost > 0.55
                ? goldBright
                : idx % 3 === 0
                  ? ivory
                  : idx % 3 === 1
                    ? goldMid
                    : goldDark;

            ctx.save();
            ctx.translate(sample.x, sample.y);
            ctx.rotate(tangentAngle);
            ctx.fillStyle = baseCol;
            ctx.beginPath();
            ctx.moveTo(-2.8, 0);
            ctx.lineTo(2.8, 0);
            ctx.lineTo(0, 4.2);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = goldDark;
            ctx.lineWidth = 0.45;
            ctx.stroke();
            ctx.restore();
          }

          // Diamond sparkle bead anchored at each swag knot
          if (s > 0) {
            const knotU = (x0 - flatLeft) / Math.max(1, flatSpan);
            const knotShimmer = clamp(1 - Math.abs(knotU - shimmerU) / 0.12, 0, 1);
            ctx.save();
            ctx.translate(x0, y0 - 0.5);
            ctx.rotate(Math.PI * 0.25);
            ctx.fillStyle = knotShimmer > 0.35 ? goldBright : goldMid;
            ctx.fillRect(-2.1, -2.1, 4.2, 4.2);
            ctx.restore();

            if (knotShimmer > 0.35) {
              ctx.fillStyle = goldBright;
              ctx.globalAlpha = clamp(knotShimmer * alphaBoost, 0, 1);
              drawSparkleStar(ctx, x0, y0 - 2.2, 3.8 * knotShimmer, time * 2);
              ctx.globalAlpha = clamp(alphaBoost, 0, 1);
            }
          }
        }
      }

      ctx.restore();

      // 3. Art Deco Midnight Clock Medallion near left shoulder
      if (flatSpan > 110) {
        const clockX = flatLeft + Math.min(28, flatSpan * 0.14);
        drawMidnightClock(ctx, clockX, layout.capTopY, time, isLight, reducedMotion, alphaBoost);
      }

      // 4. Miniature Clinking Champagne Flutes tucked gracefully near right shoulder
      if (flatSpan > 150) {
        const flutesX = flatRight - Math.min(28, flatSpan * 0.14);
        drawClinkingFlutes(
          ctx,
          flutesX,
          layout.capTopY,
          time,
          isLight,
          reducedMotion,
          alphaBoost,
          toast,
        );
      }

      // 5. Bonus New Year cap events
      bonusPack.drawCap(ctx, state);
    },

    drawCorners(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, alphaBoost } = state;
      if (layout.corW < 40 || layout.corH < 40) return;

      const a = clamp(alphaBoost, 0.6, 1.3);
      const primary = isLight
        ? `rgba(180, 83, 9, ${(0.4 * a).toFixed(3)})`
        : `rgba(252, 211, 77, ${(0.4 * a).toFixed(3)})`;
      const accent = isLight
        ? `rgba(217, 119, 6, ${(0.28 * a).toFixed(3)})`
        : `rgba(254, 243, 199, ${(0.28 * a).toFixed(3)})`;
      const wash = isLight
        ? `rgba(245, 158, 11, ${(0.08 * a).toFixed(3)})`
        : `rgba(252, 211, 77, ${(0.08 * a).toFixed(3)})`;

      const bottomR = clamp(Math.min(layout.corW, layout.corH) * 0.2, 26, 30);
      const topR = clamp(bottomR * 0.56, 15, 17);

      // Bottom-left Art Deco sunburst fan & geometric double-line gold filigree
      drawArtDecoCornerFan(
        ctx,
        0,
        layout.corH,
        -Math.PI * 0.5,
        0,
        bottomR,
        primary,
        accent,
        wash,
        8,
      );

      // Bottom-right Art Deco sunburst fan & geometric double-line gold filigree
      drawArtDecoCornerFan(
        ctx,
        layout.corW,
        layout.corH,
        Math.PI,
        Math.PI * 1.5,
        bottomR,
        primary,
        accent,
        wash,
        8,
      );

      // Subtle Art Deco top-left & top-right corner filigree fans
      drawArtDecoCornerFan(ctx, 0, 0, 0, Math.PI * 0.5, topR, accent, primary, wash, 6);
      drawArtDecoCornerFan(
        ctx,
        layout.corW,
        0,
        Math.PI * 0.5,
        Math.PI,
        topR,
        accent,
        primary,
        wash,
        6,
      );
    },
  };
}
