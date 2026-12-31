import {
  clamp,
  createEventDirector,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutCubic,
  evalCatenary,
  getSideMargins,
  lerp,
  sampleComposerContour,
  smoothstep,
  traceCatenary,
  verticalFade,
  type EventDirector,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createDiwaliBonusPack,
  DIWALI_BONUS_EVENTS,
  type DiwaliBonusEventId,
} from "./events/diwaliEvents";

type DiwaliParticleKind = "spark" | "marigold" | "starlight";

interface DiwaliParticle {
  kind: DiwaliParticleKind;
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  phase: number;
  rot: number;
  vrot: number;
  tumble: number;
  vtumble: number;
  alpha: number;
  colorIdx: number;
}

interface PhuljhariSpark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface SparklerCameo {
  readonly kind: "sparkler";
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  emitTimer: number;
  sparks: PhuljhariSpark[];
}

interface LotusLanternCameo {
  readonly kind: "lotusLantern";
  progress: number;
  duration: number;
  baseX: number;
  startY: number;
  endY: number;
  swayPhase: number;
  emitTimer: number;
  sparks: PhuljhariSpark[];
}

interface ChakriCameo {
  readonly kind: "chakri";
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  spinAngle: number;
  emitTimer: number;
  sparks: PhuljhariSpark[];
}

interface AnarFountainCameo {
  readonly kind: "anarFountain";
  elapsed: number;
  duration: number;
  x: number;
  baseY: number;
  emitTimer: number;
  sparks: PhuljhariSpark[];
}

interface DiyaBoatItem {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly scale: number;
  readonly phase: number;
}

interface DiyaArmadaCameo {
  readonly kind: "diyaArmada";
  progress: number;
  duration: number;
  dir: 1 | -1;
  startX: number;
  endX: number;
  baseY: number;
  boats: readonly DiyaBoatItem[];
}

interface RoyalElephantCameo {
  readonly kind: "royalElephant";
  progress: number;
  duration: number;
  dir: 1 | -1;
  startX: number;
  endX: number;
  baseY: number;
  scale: number;
}

interface PeacockCameo {
  readonly kind: "peacock";
  progress: number;
  duration: number;
  dir: 1 | -1;
  pauseFrac: number;
}

type DiwaliCameo =
  | SparklerCameo
  | LotusLanternCameo
  | ChakriCameo
  | AnarFountainCameo
  | DiyaArmadaCameo
  | RoyalElephantCameo
  | PeacockCameo;

type DiwaliEventId =
  | "sparkler"
  | "lotus_lantern"
  | "chakri"
  | "anar_fountain"
  | "diya_armada"
  | "royal_elephant"
  | "peacock"
  | DiwaliBonusEventId;

const DIWALI_EVENTS: readonly WeightedEventEntry<DiwaliEventId>[] = [
  { id: "sparkler", rarity: "common" },
  { id: "lotus_lantern", rarity: "common" },
  { id: "chakri", rarity: "common" },
  { id: "anar_fountain", rarity: "uncommon" },
  { id: "diya_armada", rarity: "uncommon" },
  { id: "royal_elephant", rarity: "rare" },
  { id: "peacock", rarity: "mythic" },
  ...DIWALI_BONUS_EVENTS,
] as const;

const MARIGOLD_COLORS_DARK = ["#f59e0b", "#fb923c", "#facc15", "#f97316", "#fde047"] as const;
const MARIGOLD_COLORS_LIGHT = ["#d97706", "#ea580c", "#ca8a04", "#f59e0b", "#c2410c"] as const;
const STARLIGHT_COLORS_DARK = ["#fde047", "#f0abfc", "#fdba74", "#fef08a"] as const;
const STARLIGHT_COLORS_LIGHT = ["#d97706", "#c026d3", "#ea580c", "#b45309"] as const;
const PHULJHARI_COLORS_DARK = ["#fde047", "#fb923c", "#e879f9", "#2dd4bf", "#fffbeb"] as const;
const PHULJHARI_COLORS_LIGHT = ["#d97706", "#ea580c", "#db2777", "#0d9488", "#b45309"] as const;

function pickColor(palette: readonly string[], idx: number): string {
  return palette[Math.abs(idx) % palette.length] ?? "#f59e0b";
}

function drawMarigoldPetal(ctx: CanvasRenderingContext2D, size: number): void {
  // Fluted scalloped marigold petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, size * 0.9);
  ctx.quadraticCurveTo(-size * 0.85, size * 0.25, -size * 0.58, -size * 0.72);
  ctx.quadraticCurveTo(-size * 0.26, -size * 0.48, 0, -size * 0.88);
  ctx.quadraticCurveTo(size * 0.26, -size * 0.48, size * 0.58, -size * 0.72);
  ctx.quadraticCurveTo(size * 0.85, size * 0.25, 0, size * 0.9);
  ctx.closePath();
  ctx.fill();
}

function drawMarigoldBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isGolden: boolean,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  const deep = isGolden ? (isLight ? "#b45309" : "#d97706") : isLight ? "#c2410c" : "#c2410c";
  const outer = isGolden ? (isLight ? "#f59e0b" : "#fbbf24") : isLight ? "#ea580c" : "#f97316";
  const mid = isGolden ? (isLight ? "#fbbf24" : "#fde047") : isLight ? "#f97316" : "#fb923c";
  const center = isGolden ? "#92400e" : "#9a3412";

  // Ruffled base shadow ring so dense puffs separate cleanly along the garland
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  ctx.fill();

  // Outer fluffy scalloped petals (10 overlapping ruffles)
  ctx.fillStyle = outer;
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * radius * 0.54,
      Math.sin(a) * radius * 0.54,
      radius * 0.44,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Mid staggered ruffled petal ring
  ctx.fillStyle = mid;
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7 + 0.34;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * radius * 0.32,
      Math.sin(a) * radius * 0.32,
      radius * 0.34,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Darker ruffled saffron center tuft with bright pollen highlights
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.5;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * radius * 0.14,
      Math.sin(a) * radius * 0.14,
      Math.max(0.45, radius * 0.1),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.restore();
}

function drawMangoLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = isLight ? "#15803d" : "#16a34a";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.42, -len * 0.34, len, 0);
  ctx.quadraticCurveTo(len * 0.42, len * 0.34, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(187, 247, 208, 0.52)" : "rgba(134, 239, 172, 0.48)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(len * 0.85, 0);
  ctx.stroke();

  ctx.restore();
}

function drawClayDiya(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  time: number,
  phase: number,
  alpha: number,
  isLight: boolean,
  reducedMotion: boolean,
): void {
  const flicker1 = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 7.8 + phase);
  const flicker2 = reducedMotion ? 0 : Math.sin(time * 13.4 + phase * 1.9);
  const swayX = reducedMotion ? 0 : Math.sin(time * 5.2 + phase) * 0.9 * scale;
  const flameH = (11.2 + flicker1 * 2.4 + flicker2 * 0.55) * scale;
  const flameW = (4.1 + flicker1 * 0.45) * scale;
  const flameBaseY = baseY - 5.2 * scale;

  ctx.save();

  // 1. Soft warm ambient candlelight halo (no shadowBlur)
  drawSoftGlow(
    ctx,
    x + swayX * 0.4,
    flameBaseY - flameH * 0.42,
    5.5 * scale,
    (22 + flicker1 * 4) * scale,
    "#f59e0b",
    alpha * (isLight ? 0.24 : 0.38),
  );

  // 2. Sculpted terracotta clay half-moon bowl with pointed spout
  ctx.globalAlpha = alpha;
  const clayGrad = ctx.createLinearGradient(x, baseY - 6 * scale, x, baseY);
  clayGrad.addColorStop(0, isLight ? "#c2410c" : "#ea580c");
  clayGrad.addColorStop(1, isLight ? "#7c2d12" : "#9a3412");
  ctx.fillStyle = clayGrad;

  ctx.beginPath();
  ctx.moveTo(x - 9.2 * scale, baseY - 5.2 * scale);
  ctx.quadraticCurveTo(x - 7.8 * scale, baseY + 0.6 * scale, x, baseY + 0.4 * scale);
  ctx.quadraticCurveTo(x + 7.8 * scale, baseY + 0.6 * scale, x + 9.6 * scale, baseY - 5.4 * scale);
  ctx.quadraticCurveTo(x + 4.5 * scale, baseY - 3.6 * scale, x, baseY - 4.2 * scale);
  ctx.quadraticCurveTo(x - 4.5 * scale, baseY - 3.6 * scale, x - 9.2 * scale, baseY - 5.2 * scale);
  ctx.closePath();
  ctx.fill();

  // Warm golden oil shimmer rim
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(x, baseY - 5.1 * scale, 6.2 * scale, 1.45 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny painted gold decorative dots along clay belly
  ctx.fillStyle = "#fde68a";
  for (const dx of [-4.5, 0, 4.5] as const) {
    ctx.beginPath();
    ctx.arc(x + dx * scale, baseY - 2.3 * scale, 0.72 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Multi-layered flickering teardrop flame
  // Outer saffron-orange flame
  ctx.fillStyle = "#f97316";
  ctx.globalAlpha = alpha * 0.92;
  ctx.beginPath();
  ctx.moveTo(x, flameBaseY);
  ctx.bezierCurveTo(
    x - flameW,
    flameBaseY - flameH * 0.28,
    x - flameW * 0.72 + swayX * 0.5,
    flameBaseY - flameH * 0.72,
    x + swayX,
    flameBaseY - flameH,
  );
  ctx.bezierCurveTo(
    x + flameW * 0.72 + swayX * 0.5,
    flameBaseY - flameH * 0.72,
    x + flameW,
    flameBaseY - flameH * 0.28,
    x,
    flameBaseY,
  );
  ctx.closePath();
  ctx.fill();

  // Mid golden-yellow teardrop
  ctx.fillStyle = "#facc15";
  ctx.globalAlpha = alpha * 0.96;
  ctx.beginPath();
  ctx.moveTo(x, flameBaseY - 0.6 * scale);
  ctx.bezierCurveTo(
    x - flameW * 0.65,
    flameBaseY - flameH * 0.26,
    x - flameW * 0.42 + swayX * 0.4,
    flameBaseY - flameH * 0.62,
    x + swayX * 0.72,
    flameBaseY - flameH * 0.78,
  );
  ctx.bezierCurveTo(
    x + flameW * 0.42 + swayX * 0.4,
    flameBaseY - flameH * 0.62,
    x + flameW * 0.65,
    flameBaseY - flameH * 0.26,
    x,
    flameBaseY - 0.6 * scale,
  );
  ctx.closePath();
  ctx.fill();

  // Bright incandescent white-hot inner core
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.ellipse(
    x + swayX * 0.25,
    flameBaseY - flameH * 0.28,
    flameW * 0.28,
    flameH * 0.22,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.restore();
}

function drawLotusSkyLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const pulse = 0.88 + Math.sin(time * 4.4) * 0.12;
  ctx.save();
  ctx.translate(x, y);

  drawSoftGlow(ctx, 0, 0, 9, 28 * pulse, "#f59e0b", alpha * (isLight ? 0.28 : 0.42));
  drawSoftGlow(ctx, 0, -2, 6, 18 * pulse, "#e879f9", alpha * (isLight ? 0.16 : 0.24));

  // Outer magenta-saffron fluted lotus petals
  const outerAngles = [-0.62, -0.32, 0, 0.32, 0.62] as const;
  for (let i = 0; i < outerAngles.length; i++) {
    const a = outerAngles[i] ?? 0;
    ctx.save();
    ctx.rotate(a);
    ctx.globalAlpha = alpha * 0.88;
    const petalGrad = ctx.createLinearGradient(0, -14, 0, 8);
    petalGrad.addColorStop(0, i % 2 === 0 ? "#d946ef" : "#f97316");
    petalGrad.addColorStop(0.55, "#fb923c");
    petalGrad.addColorStop(1, "#fef08a");
    ctx.fillStyle = petalGrad;
    ctx.strokeStyle = isLight ? "rgba(180, 83, 9, 0.55)" : "rgba(254, 240, 138, 0.65)";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-5.5, 2, -5.2, -9, 0, -14.5);
    ctx.bezierCurveTo(5.2, -9, 5.5, 2, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Luminous golden lotus heart
  ctx.globalAlpha = alpha * (0.88 + pulse * 0.12);
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(0, 2, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Golden base ring & tiny hanging tassel
  ctx.fillStyle = "#d97706";
  ctx.beginPath();
  ctx.ellipse(0, 8.2, 6.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 9.5);
  ctx.lineTo(0, 14.5);
  ctx.stroke();

  ctx.restore();
}

function drawRangoliHalfMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  alpha: number,
  isLight: boolean,
  reducedMotion: boolean,
): void {
  if (radius < 18) return;
  const breath = reducedMotion ? 1 : 0.88 + Math.sin(time * 1.8 + cx * 0.02) * 0.12;
  const rotSlow = reducedMotion ? 0 : Math.sin(time * 0.35) * 0.06;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft warm candlelight base glow under rangoli
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 1.25);
  glow.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.22)" : "rgba(251, 191, 36, 0.26)");
  glow.addColorStop(0.55, isLight ? "rgba(217, 70, 239, 0.11)" : "rgba(217, 70, 239, 0.15)");
  glow.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.globalAlpha = alpha * breath;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.25, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  // Clip cleanly to upper semicircle above bottom edge
  ctx.beginPath();
  ctx.rect(-radius * 1.3, -radius * 1.3, radius * 2.6, radius * 1.32);
  ctx.clip();

  ctx.rotate(rotSlow);

  // Outer turquoise & gold beaded dot ring
  const dotCount = 16;
  for (let i = 0; i <= dotCount; i++) {
    const a = Math.PI + (i / dotCount) * Math.PI;
    const dx = Math.cos(a) * radius * 0.96;
    const dy = Math.sin(a) * radius * 0.96;
    ctx.globalAlpha = alpha * 0.78 * breath;
    ctx.fillStyle = i % 2 === 0 ? (isLight ? "#0d9488" : "#2dd4bf") : "#fde047";
    ctx.beginPath();
    ctx.arc(dx, dy, i % 2 === 0 ? 1.85 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer pointed saffron & magenta lotus petals
  const outerPetals = 10;
  for (let i = 0; i < outerPetals; i++) {
    const a = Math.PI + ((i + 0.5) / outerPetals) * Math.PI;
    ctx.save();
    ctx.rotate(a);
    ctx.globalAlpha = alpha * (isLight ? 0.55 : 0.62) * breath;
    ctx.fillStyle =
      i % 2 === 0 ? (isLight ? "#ea580c" : "#fb923c") : isLight ? "#c026d3" : "#e879f9";
    ctx.strokeStyle = isLight ? "#b45309" : "#fde047";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(radius * 0.34, 0);
    ctx.quadraticCurveTo(radius * 0.64, -radius * 0.14, radius * 0.88, 0);
    ctx.quadraticCurveTo(radius * 0.64, radius * 0.14, radius * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Scalloped golden inner lotus ring
  const innerPetals = 8;
  for (let i = 0; i < innerPetals; i++) {
    const a = Math.PI + ((i + 0.5) / innerPetals) * Math.PI;
    ctx.save();
    ctx.rotate(a);
    ctx.globalAlpha = alpha * 0.78 * breath;
    ctx.fillStyle = isLight ? "#f59e0b" : "#fcd34d";
    ctx.beginPath();
    ctx.moveTo(radius * 0.16, 0);
    ctx.quadraticCurveTo(radius * 0.38, -radius * 0.12, radius * 0.56, 0);
    ctx.quadraticCurveTo(radius * 0.38, radius * 0.12, radius * 0.16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Luminous mandala center rings
  ctx.globalAlpha = alpha * 0.86;
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = isLight ? "#c026d3" : "#f0abfc";
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.12, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawChakriCameo(
  ctx: CanvasRenderingContext2D,
  cameo: ChakriCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const activeT = clamp(cameo.elapsed / Math.max(0.1, cameo.duration - 0.55), 0, 1);
  const wheelFade =
    cameo.elapsed < cameo.duration - 0.55
      ? Math.min(cameo.elapsed * 5, 1)
      : clamp((cameo.duration - cameo.elapsed) / 0.55, 0, 1);
  const baseA = clamp(wheelFade * alpha, 0, 0.98);

  // Fiery tangential spiraling sparks
  for (const sp of cameo.sparks) {
    const u = clamp(sp.life / sp.maxLife, 0, 1);
    const a = clamp((1 - u) * verticalFade(sp.y, layout.bgH) * alpha, 0, 0.98);
    if (a <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = a * 0.78;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sp.px, sp.py);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();

    ctx.globalAlpha = a;
    ctx.fillStyle = sp.color;
    drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - u * 0.35), u * 3.4);
    ctx.restore();
  }

  if (baseA <= 0.01) return;

  const pulse = 0.85 + 0.15 * Math.sin(time * 26);
  const spinIntensity = Math.sin(activeT * Math.PI);

  ctx.save();
  // Warm ground glow pool under whirling chakri
  drawSoftGlow(
    ctx,
    cameo.x,
    cameo.y,
    5.5 * pulse,
    26 * (0.7 + spinIntensity * 0.45),
    "#f59e0b",
    baseA * (isLight ? 0.38 : 0.58),
  );
  drawSoftGlow(ctx, cameo.x, cameo.y, 3.2, 13, "#e879f9", baseA * 0.34);

  // Spinning coiled chakri wheel (foreshortened slightly on ground plane)
  ctx.translate(cameo.x, cameo.y);
  ctx.scale(1, 0.62);
  ctx.rotate(cameo.spinAngle);
  ctx.globalAlpha = baseA;

  // Metallic crimson & gold disc body
  ctx.fillStyle = isLight ? "#c2410c" : "#ea580c";
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing incandescent spiral arms
  ctx.strokeStyle = "#fffbeb";
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  for (let arm = 0; arm < 2; arm++) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const a = arm * Math.PI + f * Math.PI * 1.4;
      const rad = 1.4 + f * 6.2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnarFountainCameo(
  ctx: CanvasRenderingContext2D,
  cameo: AnarFountainCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const burnEnd = cameo.duration - 0.95;
  const eruptEnv =
    cameo.elapsed < 0.45
      ? easeOutCubic(cameo.elapsed / 0.45)
      : cameo.elapsed < burnEnd - 0.55
        ? 1
        : clamp((burnEnd - cameo.elapsed) / 0.55, 0, 1);
  const potFade =
    cameo.elapsed < cameo.duration - 0.55
      ? Math.min(cameo.elapsed * 5, 1)
      : clamp((cameo.duration - cameo.elapsed) / 0.55, 0, 1);

  const nozzleY = cameo.baseY - 14.5;

  // Glittering golden-white conical fountain embers
  for (const sp of cameo.sparks) {
    const u = clamp(sp.life / sp.maxLife, 0, 1);
    const a = clamp((1 - u) * verticalFade(sp.y, layout.bgH) * alpha, 0, 0.98);
    if (a <= 0.01) continue;
    ctx.save();
    ctx.globalAlpha = a * 0.72;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 1.15;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sp.px, sp.py);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();

    ctx.globalAlpha = a;
    ctx.fillStyle = sp.color;
    drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - u * 0.3), u * 2.5);
    ctx.restore();
  }

  if (potFade <= 0.01) return;
  const potA = clamp(potFade * alpha, 0, 0.98);

  // Luminous conical jet plume rising from clay pot nozzle
  if (eruptEnv > 0.02) {
    const flicker = 0.88 + 0.12 * Math.sin(time * 28);
    const coneH = (44 + eruptEnv * 36) * flicker;
    const coneW = 14 + eruptEnv * 12;

    drawSoftGlow(
      ctx,
      cameo.x,
      nozzleY - coneH * 0.28,
      7 * eruptEnv,
      30 * eruptEnv,
      "#fde047",
      potA * eruptEnv * (isLight ? 0.34 : 0.52),
    );

    const plumeGrad = ctx.createLinearGradient(cameo.x, nozzleY, cameo.x, nozzleY - coneH);
    plumeGrad.addColorStop(0, "rgba(255, 251, 235, 0.95)");
    plumeGrad.addColorStop(0.38, "rgba(253, 224, 71, 0.65)");
    plumeGrad.addColorStop(0.75, "rgba(251, 146, 60, 0.25)");
    plumeGrad.addColorStop(1, "rgba(251, 146, 60, 0)");

    ctx.save();
    ctx.globalAlpha = potA * eruptEnv;
    ctx.fillStyle = plumeGrad;
    ctx.beginPath();
    ctx.moveTo(cameo.x - 2.2, nozzleY);
    ctx.quadraticCurveTo(
      cameo.x - coneW * 0.55,
      nozzleY - coneH * 0.52,
      cameo.x - coneW,
      nozzleY - coneH,
    );
    ctx.lineTo(cameo.x + coneW, nozzleY - coneH);
    ctx.quadraticCurveTo(cameo.x + coneW * 0.55, nozzleY - coneH * 0.52, cameo.x + 2.2, nozzleY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Conical terracotta & gold-foil clay Anar base sitting on the margin ledge
  ctx.save();
  ctx.globalAlpha = potA;
  const coneGrad = ctx.createLinearGradient(cameo.x - 7, cameo.baseY, cameo.x + 7, nozzleY);
  coneGrad.addColorStop(0, isLight ? "#9a3412" : "#c2410c");
  coneGrad.addColorStop(0.55, isLight ? "#dc2626" : "#ea580c");
  coneGrad.addColorStop(1, "#fbbf24");
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(cameo.x - 7.5, cameo.baseY);
  ctx.lineTo(cameo.x - 2.2, nozzleY);
  ctx.lineTo(cameo.x + 2.2, nozzleY);
  ctx.lineTo(cameo.x + 7.5, cameo.baseY);
  ctx.closePath();
  ctx.fill();

  // Decorative festive gold stripes across the Anar foil wrap
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cameo.x - 5.6, cameo.baseY - 4.2);
  ctx.lineTo(cameo.x + 5.6, cameo.baseY - 4.2);
  ctx.moveTo(cameo.x - 3.9, cameo.baseY - 9.0);
  ctx.lineTo(cameo.x + 3.9, cameo.baseY - 9.0);
  ctx.stroke();

  if (eruptEnv > 0.05) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cameo.x, nozzleY, 2.5 * eruptEnv, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDiyaArmadaCameo(
  ctx: CanvasRenderingContext2D,
  cameo: DiyaArmadaCameo,
  time: number,
  alpha: number,
  isLight: boolean,
  reducedMotion: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const edgeFade = Math.min(smoothstep(0, 0.1, u), 1 - smoothstep(0.9, 1, u));
  const aBase = clamp(alpha * edgeFade, 0, 0.96);
  if (aBase <= 0.01) return;

  const leadX = lerp(cameo.startX, cameo.endX, u);

  for (const boat of cameo.boats) {
    const bx = leadX + boat.offsetX * cameo.dir;
    const bob = Math.sin(time * 2.2 + boat.phase) * 1.4;
    const by = cameo.baseY + boat.offsetY + bob;
    const s = boat.scale;

    ctx.save();

    // Expanding concentric warm golden river ripples trailing beneath each lotus leaf
    for (let r = 0; r < 2; r++) {
      const ripplePhase = (time * 0.55 + boat.phase * 0.25 + r * 0.5) % 1;
      const rx = lerp(12 * s, 28 * s, ripplePhase);
      const ry = lerp(2.2 * s, 5.2 * s, ripplePhase);
      ctx.globalAlpha = aBase * (1 - ripplePhase) * (isLight ? 0.36 : 0.44);
      ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(bx - cameo.dir * 3 * ripplePhase, by + 2.2 * s, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft warm golden water reflection under floating lotus pad
    drawSoftGlow(ctx, bx, by + 1 * s, 5 * s, 20 * s, "#f59e0b", aBase * (isLight ? 0.2 : 0.3));

    // Scalloped emerald lotus-leaf pad
    ctx.globalAlpha = aBase * 0.95;
    ctx.fillStyle = isLight ? "#15803d" : "#10b981";
    ctx.strokeStyle = isLight ? "#14532d" : "#6ee7b7";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(bx, by + 1.2 * s, 12.5 * s, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny pink lotus petals cradling the miniature diya
    ctx.fillStyle = isLight ? "#db2777" : "#f472b6";
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.ellipse(bx + side * 7.8 * s, by - 0.6 * s, 3.2 * s, 1.7 * s, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    drawClayDiya(ctx, bx, by + 0.5 * s, s * 0.78, time, boat.phase, aBase, isLight, reducedMotion);
  }
}

function drawRoyalElephantCameo(
  ctx: CanvasRenderingContext2D,
  cameo: RoyalElephantCameo,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const fade = Math.min(smoothstep(0, 0.14, u), 1 - smoothstep(0.86, 1, u));
  const a = clamp(alpha * fade, 0, 0.96);
  if (a <= 0.01) return;

  const ex = lerp(cameo.startX, cameo.endX, u);
  const stride = u * Math.PI * 10;
  const bodyBob = Math.abs(Math.sin(stride)) * 1.4 * cameo.scale;
  const trunkSwing = Math.sin(time * 2.4) * 3.2;
  const earFlap = Math.sin(time * 3.1) * 0.1;

  const bodyCol = isLight ? "#312e81" : "#1e1b4b";
  const rimCol = isLight ? "rgba(217, 119, 6, 0.65)" : "rgba(253, 224, 71, 0.52)";
  const crimson = isLight ? "#b91c1c" : "#dc2626";
  const gold = isLight ? "#d97706" : "#fcd34d";
  const brightGold = "#fef08a";

  ctx.save();
  ctx.translate(ex, cameo.baseY - bodyBob);
  ctx.scale(cameo.dir * cameo.scale, cameo.scale);

  // Subtle warm royal candlelight aura behind the elephant silhouette
  drawSoftGlow(ctx, 0, -22, 10, 38, "#f59e0b", a * (isLight ? 0.16 : 0.24));

  ctx.globalAlpha = a;

  // Far pair of sturdy legs
  const legA = Math.sin(stride) * 3.2;
  const legB = Math.sin(stride + Math.PI) * 3.2;
  ctx.fillStyle = isLight ? "#1e1b4b" : "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-14 + legB, -16, 6.2, 16.5, 2.2);
  ctx.roundRect(6 + legA, -16, 6.2, 16.5, 2.2);
  ctx.fill();

  // Gentle swishing tail with golden tassel tip
  const tailSway = Math.sin(time * 4.2) * 2.0;
  ctx.strokeStyle = bodyCol;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-18.5, -24);
  ctx.quadraticCurveTo(-23, -18, -22 + tailSway, -11);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(-22 + tailSway, -10.4, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Dignified curved Indian elephant torso
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.ellipse(-2, -24.5, 17.5, 12.2, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Near pair of legs with golden ceremonial anklets
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.roundRect(-16 + legA, -16.5, 6.8, 17, 2.4);
  ctx.roundRect(8.5 + legB, -16.5, 6.8, 17, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-15.5 + legA, -2.5);
  ctx.lineTo(-9.7 + legA, -2.5);
  ctx.moveTo(9.0 + legB, -2.5);
  ctx.lineTo(14.8 + legB, -2.5);
  ctx.stroke();

  // Rich crimson-and-gold jeweled ceremonial caparison blanket (jhul)
  ctx.fillStyle = crimson;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-13.5, -34.2);
  ctx.quadraticCurveTo(-2, -37.2, 8.5, -33.2);
  ctx.lineTo(9.2, -17.8);
  ctx.quadraticCurveTo(-2, -14.8, -14.2, -17.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Scalloped golden fringe border & jeweled medallions along jhul
  ctx.fillStyle = brightGold;
  for (let i = 0; i < 6; i++) {
    const fx = lerp(-12.5, 7.5, i / 5);
    ctx.beginPath();
    ctx.arc(fx, -16.6, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ornate central diamond jewel on blanket
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.moveTo(-2.5, -29.5);
  ctx.lineTo(1.5, -25.2);
  ctx.lineTo(-2.5, -20.8);
  ctx.lineTo(-6.5, -25.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2dd4bf";
  ctx.beginPath();
  ctx.arc(-2.5, -25.2, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Domed head & gently swinging curved trunk
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.arc(15.5, -29.5, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Graceful S-curved swinging trunk
  ctx.strokeStyle = bodyCol;
  ctx.lineWidth = 4.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(22.2, -26.5);
  ctx.bezierCurveTo(
    27.5,
    -20,
    25.5 + trunkSwing * 0.5,
    -10,
    31.5 + trunkSwing,
    -13.5 + Math.abs(trunkSwing) * 0.4,
  );
  ctx.stroke();
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Tiny glowing marigold bloom held delicately at trunk tip
  drawMarigoldBloom(ctx, 32.2 + trunkSwing, -14.2 + Math.abs(trunkSwing) * 0.4, 2.6, true, isLight);

  // Curved ivory tusk with golden ceremonial rings
  ctx.strokeStyle = "#fffbeb";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(20.5, -23.8);
  ctx.quadraticCurveTo(26.2, -21.8, 28.6, -25.2);
  ctx.stroke();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(24.2, -22.4);
  ctx.lineTo(24.8, -24.0);
  ctx.stroke();

  // Gently flapping ceremonial ear
  ctx.save();
  ctx.translate(12.2, -31.5);
  ctx.rotate(earFlap);
  ctx.fillStyle = isLight ? "#3730a3" : "#312e81";
  ctx.strokeStyle = gold;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(-2.5, 3.8, 5.2, 7.2, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Ornate crimson-and-gold forehead head-cloth & sparkling tikka jewel
  ctx.fillStyle = crimson;
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(13, -37.2);
  ctx.quadraticCurveTo(19, -38.4, 22.8, -32.2);
  ctx.lineTo(17.5, -31.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawSoftGlow(ctx, 21.8, -32.5, 1.4, 5.2, "#fde047", a * 0.72);
  ctx.fillStyle = "#e879f9";
  ctx.beginPath();
  ctx.arc(21.8, -32.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Expressive gentle eye
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(19.2, -29.8, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPeacockCameo(
  ctx: CanvasRenderingContext2D,
  cameo: PeacockCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const { capW, capPadX, capTopY, cornerRadius } = layout;
  const leftX = capPadX + cornerRadius + 16;
  const rightX = capW - capPadX - cornerRadius - 16;
  const startX = cameo.dir === 1 ? leftX : rightX;
  const endX = cameo.dir === 1 ? rightX : leftX;
  const pauseX = lerp(startX, endX, cameo.pauseFrac);
  const u = clamp(cameo.progress, 0, 1);

  let px: number;
  let fanOpen = 0;
  let walkPhase = 0;
  let fade = 1;
  let proudBob = 0;

  if (u < 0.24) {
    const t = u / 0.24;
    px = lerp(startX, pauseX, easeOutCubic(t));
    walkPhase = t * Math.PI * 10;
    fade = smoothstep(0, 0.18, t);
  } else if (u < 0.42) {
    const t = (u - 0.24) / 0.18;
    px = pauseX;
    fanOpen = easeInOutCubic(t);
    proudBob = Math.sin(t * Math.PI) * 1.2;
  } else if (u < 0.68) {
    const t = (u - 0.42) / 0.26;
    px = pauseX;
    fanOpen = 1;
    proudBob = Math.sin(t * Math.PI * 4) * 1.0;
  } else if (u < 0.8) {
    const t = (u - 0.68) / 0.12;
    px = pauseX;
    fanOpen = 1 - easeInOutCubic(t);
  } else {
    const t = (u - 0.8) / 0.2;
    px = lerp(pauseX, endX, easeInOutCubic(t));
    walkPhase = t * Math.PI * 9;
    fade = 1 - smoothstep(0.82, 1, t);
  }

  const a = clamp(alpha * fade, 0, 0.98);
  if (a <= 0.01) return;

  const baseY = capTopY - 1;
  const stepLift = walkPhase > 0 ? Math.abs(Math.sin(walkPhase)) * 1.2 : 0;

  ctx.save();
  ctx.translate(px, baseY - stepLift);

  // 1. Breathtaking semicircular iridescent plumage fan behind the peacock!
  if (fanOpen > 0.02) {
    const fanCy = -9;
    const outerRadius = lerp(10, 30.5, fanOpen);
    const spreadSpan = lerp(0.24, Math.PI * 0.96, fanOpen);
    const shimmerWave = Math.sin(time * 3.4);

    // Iridescent emerald-turquoise backlight glow
    drawSoftGlow(
      ctx,
      0,
      fanCy - outerRadius * 0.42,
      8 * fanOpen,
      outerRadius * 1.12,
      isLight ? "#0d9488" : "#2dd4bf",
      a * fanOpen * (isLight ? 0.2 : 0.3),
    );

    // Outer semicircular plumage veil connecting plumes
    ctx.save();
    ctx.translate(0, fanCy);
    const fanGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, outerRadius);
    fanGrad.addColorStop(0, isLight ? "rgba(6, 95, 70, 0.88)" : "rgba(13, 148, 136, 0.84)");
    fanGrad.addColorStop(0.55, isLight ? "rgba(13, 148, 136, 0.72)" : "rgba(16, 185, 129, 0.68)");
    fanGrad.addColorStop(1, isLight ? "rgba(29, 78, 216, 0.32)" : "rgba(56, 189, 248, 0.28)");
    ctx.globalAlpha = a * fanOpen * 0.86;
    ctx.fillStyle = fanGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(
      0,
      0,
      outerRadius * 0.94,
      -Math.PI * 0.5 - spreadSpan * 0.5,
      -Math.PI * 0.5 + spreadSpan * 0.5,
    );
    ctx.closePath();
    ctx.fill();

    // 11 radiating iridescent outer plumes with shimmering gold/emerald/sapphire eye-spots (ocelli)
    const plumeCount = 11;
    for (let i = 0; i < plumeCount; i++) {
      const frac = i / (plumeCount - 1);
      const breathe = Math.sin(time * 2.8 + i * 0.65) * 0.025 * fanOpen;
      const ang = -Math.PI * 0.5 + (frac - 0.5) * spreadSpan + breathe;
      const len = outerRadius * (0.9 + Math.sin(frac * Math.PI) * 0.12);
      const tx = Math.cos(ang) * len;
      const ty = Math.sin(ang) * len;

      // Golden-emerald feather rachis shaft
      ctx.globalAlpha = a * fanOpen * 0.9;
      ctx.strokeStyle = i % 2 === 0 ? "#fde047" : "#34d399";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Layered iridescent eye-spot (ocellus) at feather tip
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(ang + Math.PI * 0.5);

      const glint = 0.72 + 0.28 * Math.sin(time * 4.2 + i * 1.15);
      ctx.globalAlpha = a * fanOpen * glint;

      // Outer shimmering gold halo
      ctx.fillStyle = isLight ? "#f59e0b" : "#fde047";
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.75 * fanOpen, 3.65 * fanOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vibrant turquoise-emerald middle iris
      ctx.fillStyle = i % 2 === 0 ? "#10b981" : "#06b6d4";
      ctx.beginPath();
      ctx.ellipse(0, 0.25, 1.95 * fanOpen, 2.55 * fanOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep royal-blue sapphire pupil
      ctx.fillStyle = "#1d4ed8";
      ctx.beginPath();
      ctx.ellipse(0, 0.45, 1.1 * fanOpen, 1.45 * fanOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp iridescent specular glint
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.arc(-0.4, -0.45, 0.48 * fanOpen, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Inner tier of 7 shorter turquoise-gold plumes for lush depth
    const innerCount = 7;
    for (let i = 0; i < innerCount; i++) {
      const frac = i / (innerCount - 1);
      const ang = -Math.PI * 0.5 + (frac - 0.5) * spreadSpan * 0.82;
      const len = outerRadius * 0.6;
      const ix = Math.cos(ang) * len;
      const iy = Math.sin(ang) * len;

      ctx.globalAlpha = a * fanOpen * (0.78 + shimmerWave * 0.14);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(ix, iy, 1.65 * fanOpen, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1d4ed8";
      ctx.beginPath();
      ctx.arc(ix, iy, 0.85 * fanOpen, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional twinkling golden star glints across the full fanned display
    if (fanOpen > 0.85) {
      for (let g = 0; g < 3; g++) {
        const ga = -Math.PI * 0.5 + (g - 1) * 0.72 + Math.sin(time * 1.4 + g) * 0.15;
        const gr = outerRadius * (0.72 + (g % 2) * 0.22);
        const tw = Math.max(0, Math.sin(time * 5.2 + g * 2.1));
        if (tw > 0.25) {
          ctx.globalAlpha = a * tw * 0.9;
          ctx.fillStyle = "#fffbeb";
          drawSparkleStar(ctx, Math.cos(ga) * gr, Math.sin(ga) * gr, 2.8 * tw, time * 1.6 + g);
        }
      }
    }

    ctx.restore();
  }

  // 2. Graceful royal-blue & teal peacock body (facing movement dir)
  ctx.scale(cameo.dir, 1);
  ctx.globalAlpha = a;

  // Slender golden-amber stepping legs
  const leg1 = walkPhase > 0 ? Math.sin(walkPhase) * 2.4 : 0;
  const leg2 = walkPhase > 0 ? Math.sin(walkPhase + Math.PI) * 2.4 : 0;
  ctx.strokeStyle = isLight ? "#b45309" : "#fbbf24";
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1.5, -5.2);
  ctx.lineTo(-2.2 + leg1, 0.4);
  ctx.moveTo(1.8, -5.2);
  ctx.lineTo(1.6 + leg2, 0.4);
  ctx.stroke();

  // Folded trailing emerald-teal train when fan is closed
  if (fanOpen < 0.85) {
    const trainScale = 1 - fanOpen;
    ctx.save();
    ctx.globalAlpha = a * trainScale;
    const trainGrad = ctx.createLinearGradient(-4, -7, -24, -2);
    trainGrad.addColorStop(0, "#0d9488");
    trainGrad.addColorStop(0.65, "#10b981");
    trainGrad.addColorStop(1, "#fbbf24");
    ctx.fillStyle = trainGrad;
    ctx.beginPath();
    ctx.moveTo(-3.5, -8.5);
    ctx.quadraticCurveTo(-15, -7.8, -24.5, -2.2);
    ctx.quadraticCurveTo(-15.5, -1.6, -4.5, -4.2);
    ctx.closePath();
    ctx.fill();
    // Tiny folded golden eye-dots along train
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(-13.5, -4.8, 1.1, 0, Math.PI * 2);
    ctx.arc(-19.5, -3.2, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sculpted royal-blue & iridescent teal torso
  const bodyGrad = ctx.createLinearGradient(5, -10, -6, -4);
  bodyGrad.addColorStop(0, "#1d4ed8");
  bodyGrad.addColorStop(0.55, "#0284c7");
  bodyGrad.addColorStop(1, "#0d9488");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -7.4, 6.4, 4.0, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // Folded iridescent wing highlight
  ctx.fillStyle = isLight ? "#0f766e" : "#14b8a6";
  ctx.beginPath();
  ctx.ellipse(-1.4, -7.6, 4.2, 2.2, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Slender S-curved royal-blue neck & proud head
  const headX = 5.4 + proudBob * 0.35;
  const headY = -16.8 - proudBob * 0.45;
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(3.8, -8.8);
  ctx.bezierCurveTo(6.8, -11.4, 3.6, -14.2, headX, headY);
  ctx.stroke();

  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(headX, headY, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Tiny 3-plume golden crown crest (aigrette)
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.75;
  for (const dx of [-1.8, -0.4, 1.0] as const) {
    ctx.beginPath();
    ctx.moveTo(headX - 0.5, headY - 2.2);
    ctx.lineTo(headX - 1.2 + dx, headY - 5.8);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(headX - 1.2 + dx, headY - 6.0, 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // White cheek accent, bright eye & dainty golden beak
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(headX + 0.7, headY - 0.2, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(headX + 0.9, headY - 0.25, 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(headX + 2.2, headY - 0.6);
  ctx.lineTo(headX + 5.2, headY + 0.3);
  ctx.lineTo(headX + 2.1, headY + 0.9);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function createDiwaliScene(_initCtx: SceneInitContext): ThemeScene {
  let particles: DiwaliParticle[] = [];
  let activeCameo: DiwaliCameo | null = null;
  const bonusPack = createDiwaliBonusPack();
  let lastDensity = -1;
  const director: EventDirector<DiwaliEventId> = createEventDirector("diwali", DIWALI_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 16,
    maxInterval: 38,
  });

  function hasActiveEvent(): boolean {
    return activeCameo !== null || bonusPack.isActive();
  }

  function clearActiveEvents(): void {
    activeCameo = null;
    bonusPack.clear();
  }

  function spawnParticle(layout: SceneLayout, randomY: boolean): DiwaliParticle {
    const roll = Math.random();
    const kind: DiwaliParticleKind = roll < 0.42 ? "spark" : roll < 0.76 ? "marigold" : "starlight";
    const depth = 0.25 + Math.random() * 0.85;
    const x = Math.random() * Math.max(1, layout.bgW);
    const y = randomY
      ? Math.random() * Math.max(1, layout.bgH)
      : layout.bgH + 10 + Math.random() * 18;

    if (kind === "spark") {
      return {
        kind,
        x,
        y,
        size: 1.2 + depth * 1.9,
        vx: (Math.random() - 0.5) * 14,
        vy: -(22 + depth * 26),
        phase: Math.random() * Math.PI * 2,
        rot: 0,
        vrot: 0,
        tumble: 0,
        vtumble: 0,
        alpha: 0.5 + depth * 0.42,
        colorIdx: Math.floor(Math.random() * 5),
      };
    }

    if (kind === "marigold") {
      return {
        kind,
        x,
        y,
        size: 3.1 + depth * 3.1,
        vx: (Math.random() - 0.5) * 12,
        vy: -(13 + depth * 15),
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 1.8,
        tumble: Math.random() * Math.PI * 2,
        vtumble: 1.7 + Math.random() * 1.8,
        alpha: 0.48 + depth * 0.36,
        colorIdx: Math.floor(Math.random() * 5),
      };
    }

    return {
      kind: "starlight",
      x,
      y,
      size: 1.5 + depth * 2.1,
      vx: (Math.random() - 0.5) * 8,
      vy: -(10 + depth * 12),
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.9,
      tumble: 0,
      vtumble: 0,
      alpha: 0.36 + depth * 0.44,
      colorIdx: Math.floor(Math.random() * 4),
    };
  }

  function seedParticles(layout: SceneLayout, density: number): void {
    const count = Math.round(clamp((layout.bgW * layout.bgH) / 9000, 28, 72) * density);
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push(spawnParticle(layout, true));
    }
    lastDensity = density;
  }

  function pickSideMargin(layout: SceneLayout): {
    x: number;
    leftEdge: number;
    rightEdge: number;
    width: number;
    isRight: boolean;
  } {
    const margins = getSideMargins(layout);
    const useRight = margins.rightW >= margins.leftW ? Math.random() < 0.72 : Math.random() < 0.28;
    if (useRight && margins.rightW >= 36) {
      return {
        x: margins.rightX + clamp(margins.rightW * 0.5, 22, margins.rightW - 22),
        leftEdge: margins.rightX,
        rightEdge: layout.bgW,
        width: margins.rightW,
        isRight: true,
      };
    }
    if (!useRight && margins.leftW >= 36) {
      return {
        x: clamp(margins.leftW * 0.5, 22, margins.leftW - 22),
        leftEdge: 0,
        rightEdge: margins.leftW,
        width: margins.leftW,
        isRight: false,
      };
    }
    return {
      x: useRight ? layout.bgW - 32 : 32,
      leftEdge: useRight ? layout.bgW - 88 : 0,
      rightEdge: useRight ? layout.bgW : 88,
      width: 88,
      isRight: useRight,
    };
  }

  function startEvent(eventId: DiwaliEventId, layout: SceneLayout): void {
    const { bgW, bgH } = layout;
    clearActiveEvents();

    switch (eventId) {
      case "sparkler": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "sparkler",
          elapsed: 0,
          duration: 3.5,
          x: margin.x,
          y: bgH * (0.38 + Math.random() * 0.24),
          emitTimer: 0,
          sparks: [],
        };
        return;
      }

      case "lotus_lantern": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "lotusLantern",
          progress: 0,
          duration: 9.2 + Math.random() * 2.2,
          baseX: margin.x,
          startY: bgH + 26,
          endY: -28,
          swayPhase: Math.random() * Math.PI * 2,
          emitTimer: 0,
          sparks: [],
        };
        return;
      }

      case "chakri": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "chakri",
          elapsed: 0,
          duration: 4.5,
          x: margin.x,
          y: bgH - 18,
          spinAngle: 0,
          emitTimer: 0,
          sparks: [],
        };
        return;
      }

      case "anar_fountain": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "anarFountain",
          elapsed: 0,
          duration: 5.4,
          x: margin.x,
          baseY: bgH - 8,
          emitTimer: 0,
          sparks: [],
        };
        return;
      }

      case "diya_armada": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "diyaArmada",
          progress: 0,
          duration: 12.2 + Math.random() * 1.8,
          dir,
          startX: dir === 1 ? -110 : bgW + 110,
          endX: dir === 1 ? bgW + 135 : -135,
          baseY: bgH - 14,
          boats: [
            { offsetX: 0, offsetY: -1.5, scale: 0.92, phase: 0.4 },
            { offsetX: -32, offsetY: 2.2, scale: 0.82, phase: 1.8 },
            { offsetX: -62, offsetY: -2.4, scale: 0.88, phase: 3.1 },
            { offsetX: -94, offsetY: 1.6, scale: 0.78, phase: 4.5 },
            { offsetX: -124, offsetY: -0.8, scale: 0.85, phase: 5.7 },
          ],
        };
        return;
      }

      case "royal_elephant": {
        const margins = getSideMargins(layout);
        const useRight = margins.rightW >= margins.leftW;
        const chosenW = useRight ? margins.rightW : margins.leftW;
        const leftEdge = useRight ? margins.rightX : 0;
        const rightEdge = useRight ? bgW : margins.leftW;
        const dir: 1 | -1 = useRight ? -1 : 1;
        const hasWideMargin = chosenW >= 96;
        const startX = hasWideMargin
          ? dir === 1
            ? leftEdge - 24
            : rightEdge + 24
          : dir === 1
            ? -36
            : bgW + 36;
        const endX = hasWideMargin
          ? dir === 1
            ? rightEdge + 24
            : leftEdge - 24
          : dir === 1
            ? bgW + 36
            : -36;
        activeCameo = {
          kind: "royalElephant",
          progress: 0,
          duration: 10.4 + Math.random() * 1.6,
          dir,
          startX,
          endX,
          baseY: bgH - 5,
          scale: clamp(chosenW / 145, 0.76, 1.06),
        };
        return;
      }

      case "peacock": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "peacock",
          progress: 0,
          duration: 11.4 + Math.random() * 1.4,
          dir,
          pauseFrac: 0.44 + Math.random() * 0.12,
        };
        return;
      }

      default: {
        bonusPack.launch(eventId, layout);
        return;
      }
    }
  }

  return {
    id: "diwali",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout) {
      seedParticles(layout, 1);
      clearActiveEvents();
    },

    triggerRandomEvent(layout) {
      const eventId = director.pickNow(true);
      startEvent(eventId, layout);
    },

    onResize(layout) {
      if (particles.length === 0) {
        seedParticles(layout, lastDensity > 0 ? lastDensity : 1);
      } else {
        for (const p of particles) {
          p.x = clamp(p.x, 0, Math.max(1, layout.bgW));
          p.y = clamp(p.y, 0, Math.max(1, layout.bgH));
        }
      }
    },

    update(state) {
      const { layout, dtSeconds, time, tuning, reducedMotion } = state;
      if (Math.abs(tuning.density - lastDensity) > 0.04) {
        seedParticles(layout, tuning.density);
      }
      if (reducedMotion) return;

      const dt = Math.min(dtSeconds, 0.1) * tuning.speed;

      for (const p of particles) {
        const sway =
          Math.sin(time * (p.kind === "spark" ? 2.4 : 1.2) + p.phase) *
          (p.kind === "spark" ? 10 : 14);
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.tumble += p.vtumble * dt;

        if (p.y < -18 || p.x < -28 || p.x > layout.bgW + 28) {
          const next = spawnParticle(layout, false);
          p.kind = next.kind;
          p.x = next.x;
          p.y = next.y;
          p.size = next.size;
          p.vx = next.vx;
          p.vy = next.vy;
          p.phase = next.phase;
          p.rot = next.rot;
          p.vrot = next.vrot;
          p.tumble = next.tumble;
          p.vtumble = next.vtumble;
          p.alpha = next.alpha;
          p.colorIdx = next.colorIdx;
        }
      }

      if (!hasActiveEvent()) {
        const nextEvent = director.tick(dt);
        if (nextEvent !== null) {
          startEvent(nextEvent, layout);
        }
      } else if (bonusPack.isActive()) {
        bonusPack.update(state);
        if (!bonusPack.isActive()) {
          director.scheduleNext();
        }
      } else if (activeCameo !== null) {
        if (activeCameo.kind === "sparkler") {
          activeCameo.elapsed += dt;
          if (activeCameo.elapsed < activeCameo.duration - 0.55) {
            activeCameo.emitTimer += dt;
            while (activeCameo.emitTimer >= 0.032 && activeCameo.sparks.length < 72) {
              activeCameo.emitTimer -= 0.032;
              const angle = Math.random() * Math.PI * 2;
              const speed = 34 + Math.random() * 68;
              const sparkPalette = state.isLight ? PHULJHARI_COLORS_LIGHT : PHULJHARI_COLORS_DARK;
              const color = pickColor(
                sparkPalette,
                Math.floor(Math.random() * sparkPalette.length),
              );
              activeCameo.sparks.push({
                x: activeCameo.x,
                y: activeCameo.y,
                px: activeCameo.x,
                py: activeCameo.y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 10,
                life: 0,
                maxLife: 0.42 + Math.random() * 0.42,
                color,
                size: 1.8 + Math.random() * 1.9,
              });
            }
          }

          for (let i = activeCameo.sparks.length - 1; i >= 0; i--) {
            const sp = activeCameo.sparks[i];
            if (!sp) continue;
            sp.px = sp.x;
            sp.py = sp.y;
            sp.life += dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vx *= Math.pow(0.32, dt);
            sp.vy += 68 * dt;
            if (sp.life >= sp.maxLife) {
              activeCameo.sparks.splice(i, 1);
            }
          }

          if (activeCameo.elapsed >= activeCameo.duration && activeCameo.sparks.length === 0) {
            activeCameo = null;
            director.scheduleNext();
          }
        } else if (activeCameo.kind === "lotusLantern") {
          activeCameo.progress += dt / activeCameo.duration;
          activeCameo.emitTimer += dt;
          if (activeCameo.emitTimer >= 0.16 && activeCameo.sparks.length < 28) {
            activeCameo.emitTimer = 0;
            const u = clamp(activeCameo.progress, 0, 1);
            const lx = activeCameo.baseX + Math.sin(u * Math.PI * 3 + activeCameo.swayPhase) * 8;
            const ly = lerp(activeCameo.startY, activeCameo.endY, u);
            activeCameo.sparks.push({
              x: lx + (Math.random() - 0.5) * 10,
              y: ly + 8,
              px: lx,
              py: ly + 8,
              vx: (Math.random() - 0.5) * 10,
              vy: 6 + Math.random() * 10,
              life: 0,
              maxLife: 0.9 + Math.random() * 0.4,
              color: Math.random() < 0.7 ? "#fde047" : "#f0abfc",
              size: 2.1 + Math.random() * 1.4,
            });
          }

          for (let i = activeCameo.sparks.length - 1; i >= 0; i--) {
            const sp = activeCameo.sparks[i];
            if (!sp) continue;
            sp.life += dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            if (sp.life >= sp.maxLife) {
              activeCameo.sparks.splice(i, 1);
            }
          }

          if (activeCameo.progress >= 1 && activeCameo.sparks.length === 0) {
            activeCameo = null;
            director.scheduleNext();
          }
        } else if (activeCameo.kind === "chakri") {
          activeCameo.elapsed += dt;
          const burnEnd = activeCameo.duration - 0.65;
          const spinT = clamp(activeCameo.elapsed / Math.max(0.1, burnEnd), 0, 1);
          const omega = 8 + Math.sin(spinT * Math.PI) * 24;
          activeCameo.spinAngle += omega * dt;

          if (activeCameo.elapsed < burnEnd) {
            activeCameo.emitTimer += dt;
            const chakriPalette = state.isLight
              ? (["#d97706", "#ea580c", "#db2777", "#f59e0b"] as const)
              : (["#fde047", "#fb923c", "#e879f9", "#fffbeb"] as const);
            while (activeCameo.emitTimer >= 0.028 && activeCameo.sparks.length < 84) {
              activeCameo.emitTimer -= 0.028;
              for (const arm of [0, Math.PI] as const) {
                const nozzleA = activeCameo.spinAngle + arm;
                const tangentA = nozzleA + Math.PI * 0.5 + (Math.random() - 0.5) * 0.25;
                const speed = (58 + Math.random() * 54) * (0.45 + 0.55 * Math.sin(spinT * Math.PI));
                const ox = activeCameo.x + Math.cos(nozzleA) * 6.5;
                const oy = activeCameo.y + Math.sin(nozzleA) * 4.0;
                activeCameo.sparks.push({
                  x: ox,
                  y: oy,
                  px: ox,
                  py: oy,
                  vx: Math.cos(tangentA) * speed,
                  vy: Math.sin(tangentA) * speed * 0.52 - (8 + Math.random() * 14),
                  life: 0,
                  maxLife: 0.36 + Math.random() * 0.3,
                  color: pickColor(chakriPalette, Math.floor(Math.random() * chakriPalette.length)),
                  size: 1.7 + Math.random() * 1.6,
                });
              }
            }
          }

          for (let i = activeCameo.sparks.length - 1; i >= 0; i--) {
            const sp = activeCameo.sparks[i];
            if (!sp) continue;
            sp.px = sp.x;
            sp.py = sp.y;
            sp.life += dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vx *= Math.pow(0.24, dt);
            sp.vy += 42 * dt;
            if (sp.life >= sp.maxLife) {
              activeCameo.sparks.splice(i, 1);
            }
          }

          if (activeCameo.elapsed >= activeCameo.duration && activeCameo.sparks.length === 0) {
            activeCameo = null;
            director.scheduleNext();
          }
        } else if (activeCameo.kind === "anarFountain") {
          activeCameo.elapsed += dt;
          const burnEnd = activeCameo.duration - 0.95;
          const eruptEnv =
            activeCameo.elapsed < 0.45
              ? easeOutCubic(activeCameo.elapsed / 0.45)
              : activeCameo.elapsed < burnEnd - 0.55
                ? 1
                : clamp((burnEnd - activeCameo.elapsed) / 0.55, 0, 1);

          if (eruptEnv > 0.05) {
            activeCameo.emitTimer += dt;
            const anarColors = state.isLight
              ? (["#d97706", "#f59e0b", "#ea580c", "#b45309", "#0d9488"] as const)
              : (["#fffbeb", "#fde047", "#fbbf24", "#fb923c", "#2dd4bf"] as const);
            while (activeCameo.emitTimer >= 0.022 && activeCameo.sparks.length < 96) {
              activeCameo.emitTimer -= 0.022;
              const spreadA = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.52;
              const speed = (115 + Math.random() * 92) * (0.45 + eruptEnv * 0.65);
              const sx = activeCameo.x + (Math.random() - 0.5) * 3.5;
              const sy = activeCameo.baseY - 14.5;
              activeCameo.sparks.push({
                x: sx,
                y: sy,
                px: sx,
                py: sy,
                vx: Math.cos(spreadA) * speed,
                vy: Math.sin(spreadA) * speed,
                life: 0,
                maxLife: 0.72 + Math.random() * 0.58,
                color:
                  Math.random() < 0.09
                    ? (anarColors[4] ?? "#2dd4bf")
                    : pickColor(anarColors, Math.floor(Math.random() * 4)),
                size: 1.7 + Math.random() * 1.9,
              });
            }
          }

          for (let i = activeCameo.sparks.length - 1; i >= 0; i--) {
            const sp = activeCameo.sparks[i];
            if (!sp) continue;
            sp.px = sp.x;
            sp.py = sp.y;
            sp.life += dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vx *= Math.pow(0.58, dt);
            sp.vy += 155 * dt;
            if (sp.life >= sp.maxLife || sp.y > layout.bgH + 8) {
              activeCameo.sparks.splice(i, 1);
            }
          }

          if (activeCameo.elapsed >= activeCameo.duration && activeCameo.sparks.length === 0) {
            activeCameo = null;
            director.scheduleNext();
          }
        } else {
          activeCameo.progress += dt / activeCameo.duration;
          if (activeCameo.progress >= 1) {
            activeCameo = null;
            director.scheduleNext();
          }
        }
      }
    },

    drawBg(ctx, state) {
      const { layout, time, isLight, alphaBoost } = state;
      const marigoldPalette = isLight ? MARIGOLD_COLORS_LIGHT : MARIGOLD_COLORS_DARK;
      const starPalette = isLight ? STARLIGHT_COLORS_LIGHT : STARLIGHT_COLORS_DARK;

      ctx.save();

      for (const p of particles) {
        const fade = verticalFade(p.y, layout.bgH);
        const a = clamp(p.alpha * fade * alphaBoost, 0, 0.96);
        if (a <= 0.01) continue;

        if (p.kind === "spark") {
          const flicker = 0.65 + 0.35 * Math.sin(time * 6.2 + p.phase);
          drawSoftGlow(ctx, p.x, p.y, p.size * 0.65, p.size * 2.5, "#f59e0b", a * 0.65 * flicker);
          ctx.globalAlpha = a * flicker;
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (p.kind === "starlight") {
          const twinkle = 0.4 + 0.6 * Math.sin(time * 3.6 + p.phase);
          ctx.globalAlpha = a * twinkle;
          ctx.fillStyle = pickColor(starPalette, p.colorIdx);
          drawSparkleStar(ctx, p.x, p.y, p.size * 1.45, p.rot + time * 0.7);
          continue;
        }

        // Tumbling fluted marigold petal
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const squash = 0.44 + Math.abs(Math.cos(p.tumble)) * 0.56;
        ctx.scale(1, squash);
        ctx.globalAlpha = a;
        ctx.fillStyle = pickColor(marigoldPalette, p.colorIdx);
        drawMarigoldPetal(ctx, p.size);
        ctx.restore();
      }

      // Active cameo
      if (activeCameo !== null) {
        if (activeCameo.kind === "sparkler") {
          const burning = activeCameo.elapsed < activeCameo.duration - 0.45;
          const coreFade = burning
            ? Math.min(activeCameo.elapsed * 5, 1)
            : clamp((activeCameo.duration - activeCameo.elapsed) / 0.45, 0, 1);
          const baseA = clamp(
            coreFade * verticalFade(activeCameo.y, layout.bgH) * alphaBoost,
            0,
            0.98,
          );

          if (baseA > 0.01) {
            const pulse = 0.8 + 0.2 * Math.sin(time * 28);
            drawSoftGlow(
              ctx,
              activeCameo.x,
              activeCameo.y,
              4.5 * pulse,
              22 * pulse,
              "#fde047",
              baseA * 0.72,
            );

            // Crisp crackling phuljhari needles radiating from sparkler head
            ctx.save();
            ctx.translate(activeCameo.x, activeCameo.y);
            ctx.strokeStyle = "#fffbeb";
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = baseA * 0.92;
            for (let n = 0; n < 8; n++) {
              const a = (n * Math.PI) / 4 + time * 5.2;
              const len = 6 + ((n * 19 + Math.floor(time * 24)) % 7);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
              ctx.stroke();
            }
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Radiating gold, saffron, magenta & turquoise star-sparks
          for (const sp of activeCameo.sparks) {
            const u = clamp(sp.life / sp.maxLife, 0, 1);
            const a = clamp((1 - u) * verticalFade(sp.y, layout.bgH) * 0.96 * alphaBoost, 0, 0.98);
            if (a <= 0.01) continue;
            ctx.globalAlpha = a * 0.72;
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(sp.px, sp.py);
            ctx.lineTo(sp.x, sp.y);
            ctx.stroke();

            ctx.globalAlpha = a;
            ctx.fillStyle = sp.color;
            drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - u * 0.35), u * 2.8);
          }
        } else if (activeCameo.kind === "lotusLantern") {
          for (const sp of activeCameo.sparks) {
            const u = clamp(sp.life / sp.maxLife, 0, 1);
            const a = clamp((1 - u) * verticalFade(sp.y, layout.bgH) * 0.85 * alphaBoost, 0, 0.95);
            if (a <= 0.01) continue;
            ctx.globalAlpha = a;
            ctx.fillStyle = sp.color;
            drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - u * 0.4), u * 2.2);
          }

          if (activeCameo.progress < 1) {
            const u = clamp(activeCameo.progress, 0, 1);
            const lx = activeCameo.baseX + Math.sin(u * Math.PI * 3 + activeCameo.swayPhase) * 8;
            const ly = lerp(activeCameo.startY, activeCameo.endY, u);
            const edgeFade = Math.min(u * 6, (1 - u) * 5, 1);
            const a = clamp(edgeFade * verticalFade(ly, layout.bgH) * 0.94 * alphaBoost, 0, 0.98);
            if (a > 0.01) {
              drawLotusSkyLantern(ctx, lx, ly, time, a, isLight);
            }
          }
        } else if (activeCameo.kind === "chakri") {
          drawChakriCameo(
            ctx,
            activeCameo,
            layout,
            time,
            clamp(0.96 * alphaBoost, 0, 0.98),
            isLight,
          );
        } else if (activeCameo.kind === "anarFountain") {
          drawAnarFountainCameo(
            ctx,
            activeCameo,
            layout,
            time,
            clamp(0.96 * alphaBoost, 0, 0.98),
            isLight,
          );
        } else if (activeCameo.kind === "diyaArmada") {
          drawDiyaArmadaCameo(
            ctx,
            activeCameo,
            time,
            clamp(0.95 * alphaBoost, 0, 0.98),
            isLight,
            state.reducedMotion,
          );
        } else if (activeCameo.kind === "royalElephant") {
          drawRoyalElephantCameo(
            ctx,
            activeCameo,
            time,
            clamp(0.95 * alphaBoost, 0, 0.98),
            isLight,
          );
        }
      }

      bonusPack.drawBg(ctx, state);

      ctx.restore();
    },

    drawGround(ctx, state) {
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { bgW, bgH } = layout;
      const margins = getSideMargins(layout);
      const aBase = clamp(0.92 * alphaBoost, 0, 0.98);

      ctx.save();

      // Warm golden-saffron ground candlelight wash
      const groundGlow = ctx.createLinearGradient(0, bgH - 42, 0, bgH);
      groundGlow.addColorStop(0, "rgba(245, 158, 11, 0)");
      groundGlow.addColorStop(1, isLight ? "rgba(245, 158, 11, 0.16)" : "rgba(245, 158, 11, 0.24)");
      ctx.globalAlpha = aBase;
      ctx.fillStyle = groundGlow;
      ctx.fillRect(0, bgH - 42, bgW, 42);

      // Symmetrical glowing Rangoli / Lotus Mandala half-medallions on left & right margins
      if (margins.leftW >= 44) {
        const rad = clamp(margins.leftW * 0.44, 22, 66);
        drawRangoliHalfMedallion(
          ctx,
          margins.leftW * 0.5,
          bgH - 2,
          rad,
          time,
          aBase,
          isLight,
          reducedMotion,
        );
      }
      if (margins.rightW >= 44) {
        const rad = clamp(margins.rightW * 0.44, 22, 66);
        drawRangoliHalfMedallion(
          ctx,
          margins.rightX + margins.rightW * 0.5,
          bgH - 2,
          rad,
          time + 0.9,
          aBase,
          isLight,
          reducedMotion,
        );
      }

      // Row of glowing clay diyas lined along the bottom side ledges
      const drawMarginDiyas = (startX: number, width: number, seedOffset: number): void => {
        if (width < 32) return;
        const count = width >= 120 ? 3 : width >= 68 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const frac = count === 1 ? 0.5 : lerp(0.24, 0.76, i / (count - 1));
          const dx = startX + width * frac;
          const dy = bgH - 4;

          // Warm elliptical candlelight pool under each diya
          const pool = ctx.createRadialGradient(dx, dy, 2, dx, dy, 28);
          pool.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.24)" : "rgba(251, 191, 36, 0.30)");
          pool.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.globalAlpha = aBase;
          ctx.fillStyle = pool;
          ctx.beginPath();
          ctx.ellipse(dx, dy, 28, 8, 0, 0, Math.PI * 2);
          ctx.fill();

          drawClayDiya(
            ctx,
            dx,
            dy,
            0.88,
            time,
            seedOffset + i * 2.3,
            aBase,
            isLight,
            reducedMotion,
          );
        }
      };

      drawMarginDiyas(0, margins.leftW, 0.6);
      drawMarginDiyas(margins.rightX, margins.rightW, 4.1);

      ctx.restore();
    },

    drawCap(ctx, state) {
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { capW, capPadX, capTopY, cornerRadius: r } = layout;
      const aBase = clamp(0.96 * alphaBoost, 0, 1);

      ctx.save();
      ctx.globalAlpha = aBase;

      const leftFlatX = capPadX + r;
      const rightFlatX = capW - capPadX - r;
      const flatW = Math.max(40, rightFlatX - leftFlatX);
      const swagCount = clamp(Math.round(flatW / 128), 2, 6);
      const swagW = flatW / swagCount;
      const swagSag = 3.2;

      // 1. Lush marigold & pointed emerald mango-leaf garlands wrapping both 16px rounded shoulders
      const shoulderDrop = Math.max(0, Math.min(7, layout.capH - (capTopY + r) - 1));
      const shoulderArcLen = Math.PI * 0.5 * r;
      const totalContourLen = shoulderDrop + shoulderArcLen + flatW + shoulderArcLen + shoulderDrop;
      const tShoulder = (shoulderDrop + shoulderArcLen) / Math.max(1, totalContourLen);

      for (const side of ["left", "right"] as const) {
        const tStart = side === "left" ? 0.0 : 1 - tShoulder;
        const tEnd = side === "left" ? tShoulder : 1.0;

        ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const pt = sampleComposerContour(lerp(tStart, tEnd, i / 14), layout, shoulderDrop);
          const px = pt.x + pt.nx * 2.1;
          const py = pt.y + pt.ny * 2.1;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Pointed emerald mango leaves tucked behind the shoulder puffs
        for (let i = 1; i <= 4; i++) {
          const t = lerp(tStart, tEnd, i / 5);
          const pt = sampleComposerContour(t, layout, shoulderDrop);
          const px = pt.x + pt.nx * 2.2;
          const py = pt.y + pt.ny * 2.2;
          const outwardAngle = Math.atan2(pt.ny, pt.nx);
          drawMangoLeaf(
            ctx,
            px,
            py,
            outwardAngle + (side === "left" ? -0.42 : 0.42) + (i % 2 === 0 ? 0.22 : -0.22),
            7.6,
            isLight,
          );
        }

        // Dense alternating saffron-orange & marigold-gold puffs hugging the shoulder curve
        for (let i = 0; i <= 4; i++) {
          const t = lerp(tStart, tEnd, i / 4);
          const pt = sampleComposerContour(t, layout, shoulderDrop);
          const px = pt.x + pt.nx * 2.3;
          const py = pt.y + pt.ny * 2.3;
          drawMarigoldBloom(ctx, px, py, i % 2 === 0 ? 4.1 : 3.6, i % 2 === 1, isLight);
        }
      }

      // 2. Lush Scalloped Toran doorway garland swags across the flat top edge
      ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let s = 0; s < swagCount; s++) {
        const x0 = leftFlatX + s * swagW;
        const x1 = x0 + swagW;
        traceCatenary(ctx, x0, capTopY + 0.5, x1, capTopY + 0.5, swagSag, s === 0);
      }
      ctx.stroke();

      // First pass: crisp pointed emerald mango leaves fanning gracefully behind each swag
      for (let s = 0; s < swagCount; s++) {
        const x0 = leftFlatX + s * swagW;
        const x1 = x0 + swagW;
        const leafCount = clamp(Math.floor(swagW / 15), 6, 11);
        for (let i = 1; i < leafCount; i++) {
          const u = i / leafCount;
          const pt = evalCatenary(x0, capTopY + 0.5, x1, capTopY + 0.5, swagSag, u);
          const tangent = Math.atan2(pt.dy, pt.dx);
          const leafAngle = tangent + (u < 0.5 ? 0.48 : Math.PI - 0.48);
          drawMangoLeaf(ctx, pt.x, pt.y - 0.3, leafAngle, 7.4, isLight);
        }
      }

      // Second pass: continuous fluffy alternating saffron-orange & marigold-gold puffs
      for (let s = 0; s < swagCount; s++) {
        const x0 = leftFlatX + s * swagW;
        const x1 = x0 + swagW;
        const puffCount = clamp(Math.round(swagW / 8.8), 10, 18);

        for (let i = 1; i < puffCount; i++) {
          const u = i / puffCount;
          const pt = evalCatenary(x0, capTopY + 0.5, x1, capTopY + 0.5, swagSag, u);
          const isGolden = (s + i) % 2 === 0;
          const radius = i % 2 === 0 ? 4.2 : 3.5;
          drawMarigoldBloom(ctx, pt.x, pt.y, radius, isGolden, isLight);
        }

        // Lush tie-point marigold rosette with twin mango leaves & gold bead at swag junctions
        if (s > 0) {
          drawMangoLeaf(ctx, x0, capTopY + 0.8, Math.PI * 0.72, 7.6, isLight);
          drawMangoLeaf(ctx, x0, capTopY + 0.8, Math.PI * 0.28, 7.6, isLight);
          drawMarigoldBloom(ctx, x0, capTopY + 0.5, 4.4, s % 2 === 0, isLight);
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(x0, capTopY + 5.2, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Corner anchor rosettes where shoulders meet flat top
      drawMarigoldBloom(ctx, leftFlatX, capTopY + 0.5, 4.5, false, isLight);
      drawMarigoldBloom(ctx, rightFlatX, capTopY + 0.5, 4.5, false, isLight);

      // 3. Glowing Clay Diya Oil Lamps resting proudly along y = capTopY (42)
      const diyaCount = capW >= 540 ? 5 : capW >= 340 ? 3 : 2;
      for (let i = 0; i < diyaCount; i++) {
        const frac = lerp(0.14, 0.86, i / (diyaCount - 1));
        const dx = leftFlatX + flatW * frac;
        drawClayDiya(ctx, dx, capTopY, 0.92, time, i * 2.1 + 0.7, aBase, isLight, reducedMotion);
      }

      if (activeCameo !== null && activeCameo.kind === "peacock") {
        drawPeacockCameo(ctx, activeCameo, layout, time, aBase, isLight);
      }

      bonusPack.drawCap(ctx, state);

      ctx.restore();
    },

    drawCorners(ctx, state) {
      const { layout, isLight, alphaBoost } = state;
      const { corW, corH } = layout;
      const aBase = clamp(0.9 * alphaBoost, 0, 0.96);

      ctx.save();

      // Subtle warm golden corner rim glow only at the top corners so prompt text stays spotless
      for (const [cx, sx] of [
        [0, 1],
        [corW, -1],
      ] as const) {
        const topGlow = ctx.createRadialGradient(cx, 0, 1, cx, 0, 26);
        topGlow.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.1)" : "rgba(251, 191, 36, 0.12)");
        topGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.globalAlpha = aBase;
        ctx.fillStyle = topGlow;
        ctx.fillRect(cx - (sx < 0 ? 28 : 0), 0, 28, 28);

        ctx.save();
        ctx.translate(cx, 0);
        ctx.scale(sx, 1);
        ctx.globalAlpha = aBase * 0.45;
        ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.36)" : "rgba(252, 211, 77, 0.45)";
        ctx.lineWidth = 0.85;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(2.5, 16);
        ctx.quadraticCurveTo(2.5, 2.5, 16, 2.5);
        ctx.stroke();
        ctx.restore();
      }

      // Compact ~24px golden paisley & lotus mehndi corner filigree on bottom corners only
      const bottomCorners = [
        [0, corH, 1, -1],
        [corW, corH, -1, -1],
      ] as const;

      for (const [cx, cy, sx, sy] of bottomCorners) {
        const vig = ctx.createRadialGradient(cx, cy, 2, cx, cy, 36);
        vig.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.15)" : "rgba(251, 191, 36, 0.17)");
        vig.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.globalAlpha = aBase;
        ctx.fillStyle = vig;
        ctx.fillRect(cx - (sx < 0 ? 38 : 0), cy - 38, 38, 38);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);

        const gold = isLight ? "#b45309" : "#fcd34d";
        const goldBright = isLight ? "#d97706" : "#fef08a";
        ctx.globalAlpha = aBase * 0.86;
        ctx.strokeStyle = gold;
        ctx.lineWidth = 1.05;
        ctx.lineCap = "round";

        // Compact mehndi corner arch hugging the 16px rounded corner
        ctx.beginPath();
        ctx.moveTo(4.5, 24);
        ctx.quadraticCurveTo(4.8, 8.5, 9, 9);
        ctx.quadraticCurveTo(8.5, 4.8, 24, 4.5);
        ctx.stroke();

        // Compact ornate golden paisley (ambi) teardrop nestled into the corner elbow
        ctx.fillStyle = isLight ? "rgba(217, 119, 6, 0.22)" : "rgba(251, 191, 36, 0.2)";
        ctx.strokeStyle = goldBright;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(7.5, 7.5);
        ctx.bezierCurveTo(13.5, 6.8, 18.2, 11.2, 16.8, 16.8);
        ctx.bezierCurveTo(11.2, 18.2, 6.8, 13.5, 7.5, 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner lotus-petal mehndi scroll inside paisley
        ctx.lineWidth = 0.72;
        ctx.beginPath();
        ctx.moveTo(9.5, 9.5);
        ctx.quadraticCurveTo(13.6, 10.6, 14, 14);
        ctx.quadraticCurveTo(10.6, 13.6, 9.5, 9.5);
        ctx.stroke();

        // Delicate scalloped mehndi lace dots along both arms
        ctx.fillStyle = goldBright;
        for (const offset of [17, 20.5, 24] as const) {
          ctx.beginPath();
          ctx.arc(6.8, offset, 0.92, 0, Math.PI * 2);
          ctx.arc(offset, 6.8, 0.92, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tiny jeweled bindi dots (magenta & turquoise)
        ctx.fillStyle = isLight ? "#c026d3" : "#e879f9";
        ctx.beginPath();
        ctx.arc(11.8, 11.8, 1.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isLight ? "#0d9488" : "#2dd4bf";
        ctx.beginPath();
        ctx.arc(18, 9.8, 1.0, 0, Math.PI * 2);
        ctx.arc(9.8, 18, 1.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
    },
  };
}
