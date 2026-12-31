import {
  clamp,
  createEventDirector,
  drawHeart,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  getSideMargins,
  hash01,
  lerp,
  sampleComposerContour,
  smoothstep,
  verticalFade,
  type EventDirector,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createValentinesBonusPack,
  VALENTINES_BONUS_EVENTS,
  type ValentinesBonusEventId,
} from "./events/valentinesEvents";

type ValentineParticleKind = "petal" | "heart" | "bokeh";

interface ValentineParticle {
  kind: ValentineParticleKind;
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

interface TrailHeart {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  isStar: boolean;
  color: string;
}

interface LoveLetterCameo {
  readonly kind: "letter";
  progress: number;
  duration: number;
  dir: 1 | -1;
  startX: number;
  endX: number;
  baseY: number;
  ampY: number;
  waveFreq: number;
  wingPhase: number;
  trailTimer: number;
}

interface CupidArrowCameo {
  readonly kind: "arrow";
  progress: number;
  duration: number;
  dir: 1 | -1;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  trailTimer: number;
}

interface HeartBalloonsCameo {
  readonly kind: "balloons";
  progress: number;
  duration: number;
  baseX: number;
  startY: number;
  endY: number;
  swayPhase: number;
  swayAmp: number;
}

interface LovebirdsCameo {
  readonly kind: "lovebirds";
  progress: number;
  duration: number;
  meetX: number;
  leftStartX: number;
  rightStartX: number;
  wingPhase: number;
}

interface VortexPetalItem {
  readonly offset: number;
  readonly phase: number;
  readonly size: number;
  readonly colorIdx: number;
  readonly radialScale: number;
  readonly isSparkle: boolean;
}

interface PetalVortexCameo {
  readonly kind: "petalVortex";
  progress: number;
  duration: number;
  baseX: number;
  radius: number;
  spinDir: 1 | -1;
  items: readonly VortexPetalItem[];
}

interface SwanPairCameo {
  readonly kind: "swanPair";
  progress: number;
  duration: number;
  centerX: number;
  baseY: number;
  scale: number;
}

interface StarConstellationCameo {
  readonly kind: "starConstellation";
  progress: number;
  duration: number;
  cx: number;
  cy: number;
  scale: number;
}

type ValentineCameo =
  | LoveLetterCameo
  | CupidArrowCameo
  | HeartBalloonsCameo
  | LovebirdsCameo
  | PetalVortexCameo
  | SwanPairCameo
  | StarConstellationCameo;

type ValentinesEventId =
  | "love_letter"
  | "cupid_arrow"
  | "balloon_cluster"
  | "lovebirds"
  | "petal_vortex"
  | "swan_pair"
  | "star_constellation"
  | ValentinesBonusEventId;

const VALENTINES_EVENTS: readonly WeightedEventEntry<ValentinesEventId>[] = [
  { id: "love_letter", rarity: "common" },
  { id: "cupid_arrow", rarity: "common" },
  { id: "balloon_cluster", rarity: "common" },
  { id: "lovebirds", rarity: "uncommon" },
  { id: "petal_vortex", rarity: "uncommon" },
  { id: "swan_pair", rarity: "rare" },
  { id: "star_constellation", rarity: "mythic" },
  ...VALENTINES_BONUS_EVENTS,
] as const;

const CONSTELLATION_HEART_STARS: readonly (readonly [number, number, number])[] = [
  [0, -0.46, 1.1],
  [0.44, -0.84, 1.0],
  [0.92, -0.62, 1.15],
  [0.96, -0.08, 0.95],
  [0.54, 0.44, 1.0],
  [0, 0.96, 1.25],
  [-0.54, 0.44, 1.0],
  [-0.96, -0.08, 0.95],
  [-0.92, -0.62, 1.15],
  [-0.44, -0.84, 1.0],
] as const;

const PETAL_COLORS_DARK = ["#fb7185", "#f43f5e", "#fda4af", "#e11d48", "#fecdd3"] as const;
const PETAL_COLORS_LIGHT = ["#e11d48", "#be123c", "#f43f5e", "#db2777", "#fb7185"] as const;
const HEART_COLORS_DARK = ["#fb7185", "#fda4af", "#f43f5e", "#fbcfe8"] as const;
const HEART_COLORS_LIGHT = ["#e11d48", "#db2777", "#be123c", "#f43f5e"] as const;
const BOKEH_COLORS_DARK = ["#fda4af", "#fde68a", "#f9a8d4", "#fecdd3"] as const;
const BOKEH_COLORS_LIGHT = ["#f43f5e", "#f59e0b", "#ec4899", "#fb7185"] as const;

function pickColor(palette: readonly string[], idx: number): string {
  return palette[Math.abs(idx) % palette.length] ?? "#f43f5e";
}

function drawRosePetal(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(
    -size * 0.95,
    size * 0.55,
    -size * 1.05,
    -size * 0.45,
    -size * 0.28,
    -size * 0.85,
  );
  ctx.quadraticCurveTo(0, -size * 0.55, size * 0.28, -size * 0.85);
  ctx.bezierCurveTo(size * 1.05, -size * 0.45, size * 0.95, size * 0.55, 0, size * 0.85);
  ctx.closePath();
  ctx.fill();
}

function drawSpiralRose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isBlush: boolean,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  const deepColor = isBlush ? (isLight ? "#be185d" : "#e11d48") : isLight ? "#881337" : "#9f1239";
  const outerColor = isBlush ? (isLight ? "#ec4899" : "#fb7185") : isLight ? "#be123c" : "#e11d48";
  const midColor = isBlush ? (isLight ? "#f472b6" : "#fda4af") : isLight ? "#e11d48" : "#f43f5e";
  const innerColor = isBlush ? (isLight ? "#fce7f3" : "#fff1f2") : isLight ? "#fda4af" : "#fecdd3";
  const edgeHighlight = isBlush
    ? isLight
      ? "rgba(255, 241, 242, 0.85)"
      : "rgba(255, 255, 255, 0.78)"
    : isLight
      ? "rgba(255, 228, 230, 0.78)"
      : "rgba(255, 241, 242, 0.72)";
  const spiralStroke = isBlush
    ? isLight
      ? "rgba(157, 23, 77, 0.62)"
      : "rgba(190, 18, 60, 0.56)"
    : isLight
      ? "rgba(136, 19, 55, 0.68)"
      : "rgba(136, 19, 55, 0.64)";

  // Deep velvet base shadow for crisp petal separation
  ctx.fillStyle = deepColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // 5 outer scalloped velvet petals with luminous outer-lip highlights
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.18;
    const px = Math.cos(a) * radius * 0.45;
    const py = Math.sin(a) * radius * 0.45;
    const pr = radius * 0.58;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = edgeHighlight;
    ctx.lineWidth = Math.max(0.6, radius * 0.12);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.88, a - 0.85, a + 0.85);
    ctx.stroke();
  }

  // 4 inner overlapping cupped petals with crisp bright petal rims
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4 + 0.68;
    const px = Math.cos(a) * radius * 0.25;
    const py = Math.sin(a) * radius * 0.25;
    const pr = radius * 0.44;
    ctx.fillStyle = midColor;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = edgeHighlight;
    ctx.lineWidth = Math.max(0.55, radius * 0.11);
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.85, a - 0.8, a + 0.8);
    ctx.stroke();
  }

  // Luminous bud core
  ctx.fillStyle = innerColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Tight crimson spiral center stroke
  ctx.strokeStyle = spiralStroke;
  ctx.lineWidth = Math.max(0.7, radius * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 15; i++) {
    const t = i / 15;
    const angle = t * Math.PI * 3.2;
    const r = t * radius * 0.58;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.restore();
}

function drawRoseLeaf(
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

  ctx.fillStyle = isLight ? "#15803d" : "#228b54";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -len * 0.36, len, 0);
  ctx.quadraticCurveTo(len * 0.45, len * 0.36, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(187, 247, 208, 0.55)" : "rgba(134, 239, 172, 0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(len * 0.8, 0);
  ctx.stroke();

  ctx.restore();
}

function drawWingedLoveLetter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  wingPhase: number,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft romantic halo behind letter
  drawSoftGlow(ctx, 0, 0, 8, 22, isLight ? "#fb7185" : "#fda4af", alpha * (isLight ? 0.24 : 0.32));

  const flap = Math.sin(wingPhase);
  const flapLift = flap * 7.5;
  const wingFill = isLight ? "#ffe4e6" : "#fff5f7";
  const wingTint = isLight ? "rgba(190, 18, 60, 0.52)" : "rgba(251, 113, 133, 0.42)";

  // Left & right feathered wings
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = wingFill;
    ctx.strokeStyle = wingTint;
    ctx.lineWidth = 0.85;

    ctx.beginPath();
    ctx.moveTo(7, -1);
    ctx.quadraticCurveTo(15, -10 + flapLift * 0.65, 24, -7 + flapLift);
    ctx.quadraticCurveTo(21, -2 + flapLift * 0.8, 17.5, -1.5 + flapLift * 0.72);
    ctx.quadraticCurveTo(20.5, 1 + flapLift * 0.6, 15.5, 2.2 + flapLift * 0.5);
    ctx.quadraticCurveTo(17.5, 4.5 + flapLift * 0.35, 11, 3.8 + flapLift * 0.22);
    ctx.quadraticCurveTo(9, 2.5, 7, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Feather vane lines
    ctx.strokeStyle = isLight ? "rgba(244, 63, 94, 0.26)" : "rgba(253, 164, 175, 0.42)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.quadraticCurveTo(15, -4 + flapLift * 0.6, 21, -5.5 + flapLift * 0.85);
    ctx.moveTo(9, 1.4);
    ctx.quadraticCurveTo(13, 0 + flapLift * 0.4, 16.5, 0.5 + flapLift * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // Cream/blush parchment envelope body
  const ew = 21;
  const eh = 14;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = isLight ? "#ffe4e6" : "#fff1f2";
  ctx.strokeStyle = isLight ? "#9f1239" : "#fb7185";
  ctx.lineWidth = isLight ? 1.25 : 1.05;
  ctx.beginPath();
  ctx.roundRect(-ew * 0.5, -eh * 0.5, ew, eh, 2.2);
  ctx.fill();
  ctx.stroke();

  // Subtle gold inner border
  ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.45)" : "rgba(253, 224, 71, 0.55)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.roundRect(-ew * 0.5 + 1.4, -eh * 0.5 + 1.4, ew - 2.8, eh - 2.8, 1.4);
  ctx.stroke();

  // Envelope side & bottom folds
  ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.35)" : "rgba(244, 63, 94, 0.38)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-ew * 0.5 + 1, eh * 0.5 - 1);
  ctx.lineTo(-2.5, 0.5);
  ctx.moveTo(ew * 0.5 - 1, eh * 0.5 - 1);
  ctx.lineTo(2.5, 0.5);
  ctx.stroke();

  // Top triangular flap
  ctx.fillStyle = isLight ? "#ffe4e6" : "#ffe4e6";
  ctx.beginPath();
  ctx.moveTo(-ew * 0.5 + 0.8, -eh * 0.5 + 0.8);
  ctx.lineTo(0, 1.8);
  ctx.lineTo(ew * 0.5 - 0.8, -eh * 0.5 + 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.45)" : "rgba(244, 63, 94, 0.48)";
  ctx.stroke();

  // Gleaming crimson wax heart seal
  ctx.fillStyle = "#e11d48";
  drawHeart(ctx, 0, -1.6, 3.1);
  ctx.fillStyle = "rgba(255, 241, 242, 0.72)";
  ctx.beginPath();
  ctx.arc(-1.1, -0.3, 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCupidArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  drawSoftGlow(ctx, 14, 0, 4, 14, "#fde047", alpha * (isLight ? 0.28 : 0.42));

  // Feathered rose-white fletching at tail
  ctx.globalAlpha = alpha * 0.95;
  ctx.fillStyle = isLight ? "#fda4af" : "#fff1f2";
  ctx.strokeStyle = isLight ? "#e11d48" : "#fb7185";
  ctx.lineWidth = 0.75;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(-17, side * 5.2, -10, side * 3.8);
    ctx.lineTo(-12.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Burnished gold shaft
  ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
  ctx.lineWidth = 1.75;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-21, 0);
  ctx.lineTo(13, 0);
  ctx.stroke();

  // Bright gold highlight along shaft
  ctx.strokeStyle = isLight ? "#f59e0b" : "#fef9c3";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-18, -0.45);
  ctx.lineTo(11, -0.45);
  ctx.stroke();

  // Faceted heart-tipped golden arrowhead pointing +X
  ctx.save();
  ctx.translate(14.5, 0);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
  drawHeart(ctx, 0, -4.4, 4.6);
  ctx.fillStyle = isLight ? "#fbbf24" : "#fef08a";
  drawHeart(ctx, -0.6, -3.5, 2.4);
  ctx.restore();

  ctx.restore();
}

function drawHeartBalloonCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const balloons = [
    {
      dx: -9.5,
      dy: -6,
      size: 7.4,
      rot: -0.18,
      color: isLight ? "#e11d48" : "#f43f5e",
      shine: "#ffe4e6",
    },
    {
      dx: 9.5,
      dy: -4,
      size: 6.8,
      rot: 0.2,
      color: isLight ? "#db2777" : "#fb7185",
      shine: "#fce7f3",
    },
    {
      dx: 0,
      dy: -13,
      size: 8.2,
      rot: 0.03,
      color: isLight ? "#be123c" : "#fda4af",
      shine: "#fff1f2",
    },
  ] as const;

  ctx.save();
  ctx.translate(x, y);

  // Delicate curling satin ribbons meeting at knot
  const knotY = 14;
  ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.58)" : "rgba(253, 164, 175, 0.65)";
  ctx.lineWidth = 0.9;
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    if (!b) continue;
    const sway = Math.sin(time * 2.1 + i * 1.3) * 1.8;
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.moveTo(b.dx, b.dy + b.size * 1.45);
    ctx.quadraticCurveTo(b.dx * 0.4 + sway, (b.dy + knotY) * 0.55, 0, knotY);
    ctx.stroke();
  }

  // Trailing curling ribbon tails below knot
  ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.62)" : "rgba(253, 224, 71, 0.68)";
  ctx.lineWidth = 0.85;
  for (const side of [-1, 1] as const) {
    const wave = Math.sin(time * 2.6 + side) * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, knotY);
    ctx.bezierCurveTo(
      side * 4 + wave,
      knotY + 7,
      -side * 3 + wave,
      knotY + 14,
      side * 3.5 + wave,
      knotY + 22,
    );
    ctx.stroke();
  }

  // Glossy translucent heart balloons
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    if (!b) continue;
    const bob = Math.sin(time * 2.4 + i * 1.7) * 1.4;
    ctx.save();
    ctx.translate(b.dx, b.dy + bob);
    ctx.rotate(b.rot + Math.sin(time * 1.6 + i) * 0.04);

    drawSoftGlow(ctx, 0, b.size * 0.55, b.size * 0.5, b.size * 1.5, b.color, alpha * 0.25);

    ctx.globalAlpha = alpha * 0.84;
    ctx.fillStyle = b.color;
    drawHeart(ctx, 0, 0, b.size);

    // Subtle rim outline
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Specular highlight arc
    ctx.globalAlpha = alpha * 0.65;
    ctx.fillStyle = b.shine;
    ctx.beginPath();
    ctx.ellipse(-b.size * 0.38, b.size * 0.42, b.size * 0.16, b.size * 0.3, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Tiny knot triangle
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(0, b.size * 1.45);
    ctx.lineTo(-1.8, b.size * 1.72);
    ctx.lineTo(1.8, b.size * 1.72);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

function drawParisianFenceSection(
  ctx: CanvasRenderingContext2D,
  startX: number,
  width: number,
  baseY: number,
  height: number,
  alpha: number,
  isLight: boolean,
): void {
  if (width < 28) return;
  const ironColor = isLight ? "rgba(88, 28, 56, 0.56)" : "rgba(92, 42, 68, 0.68)";
  const highlightColor = isLight ? "rgba(225, 29, 72, 0.24)" : "rgba(253, 164, 175, 0.34)";
  const spacing = 12;
  const count = Math.max(2, Math.floor(width / spacing));
  const actualW = count * spacing;
  const topRailY = baseY - height + 7;
  const midRailY = baseY - height * 0.32;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = ironColor;
  ctx.fillStyle = ironColor;
  ctx.lineWidth = 1.35;

  // Horizontal rails
  ctx.beginPath();
  ctx.moveTo(startX, topRailY);
  ctx.lineTo(startX + actualW, topRailY);
  ctx.moveTo(startX, midRailY);
  ctx.lineTo(startX + actualW, midRailY);
  ctx.moveTo(startX, baseY - 2);
  ctx.lineTo(startX + actualW, baseY - 2);
  ctx.stroke();

  // Vertical pickets with spearhead finials & scroll filigree
  for (let i = 0; i <= count; i++) {
    const px = startX + i * spacing;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(px, baseY);
    ctx.lineTo(px, baseY - height + 3);
    ctx.stroke();

    // Fleur-de-lis / spear finial
    ctx.beginPath();
    ctx.moveTo(px, baseY - height - 3);
    ctx.quadraticCurveTo(px + 2.4, baseY - height + 1, px, baseY - height + 5);
    ctx.quadraticCurveTo(px - 2.4, baseY - height + 1, px, baseY - height - 3);
    ctx.fill();

    // Decorative iron C-scroll ring between pickets
    if (i < count) {
      const cx = px + spacing * 0.5;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(cx, topRailY + 5.5, 3.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Subtle romantic rim highlight along top rail
  ctx.strokeStyle = highlightColor;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(startX, topRailY - 0.8);
  ctx.lineTo(startX + actualW, topRailY - 0.8);
  ctx.stroke();

  ctx.restore();
}

function drawParisianStreetlamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const lampY = baseY - height;
  const breath = 0.88 + Math.sin(time * 1.7 + x * 0.05) * 0.12;
  const ironColor = isLight ? "rgba(74, 24, 48, 0.74)" : "rgba(32, 14, 26, 0.9)";

  ctx.save();

  // Warm golden-rose streetlamp light pool on ground
  const poolGrad = ctx.createRadialGradient(x, baseY - 2, 2, x, baseY - 2, height * 0.78);
  poolGrad.addColorStop(0, isLight ? "rgba(251, 146, 60, 0.24)" : "rgba(253, 186, 116, 0.26)");
  poolGrad.addColorStop(0.45, isLight ? "rgba(244, 63, 94, 0.11)" : "rgba(251, 113, 133, 0.13)");
  poolGrad.addColorStop(1, "rgba(251, 113, 133, 0)");
  ctx.globalAlpha = alpha * breath;
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(x, baseY - 2, height * 0.76, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm lantern aura
  drawSoftGlow(ctx, x, lampY + 7, 6, 32 * breath, "#fde68a", alpha * (isLight ? 0.34 : 0.44));
  drawSoftGlow(ctx, x, lampY + 7, 4, 18 * breath, "#fda4af", alpha * (isLight ? 0.22 : 0.3));

  // Cast-iron fluted pedestal & slender post
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ironColor;
  ctx.strokeStyle = ironColor;

  ctx.beginPath();
  ctx.moveTo(x - 6, baseY);
  ctx.lineTo(x - 4.2, baseY - 12);
  ctx.lineTo(x - 2.3, baseY - 24);
  ctx.lineTo(x - 1.5, lampY + 14);
  ctx.lineTo(x + 1.5, lampY + 14);
  ctx.lineTo(x + 2.3, baseY - 24);
  ctx.lineTo(x + 4.2, baseY - 12);
  ctx.lineTo(x + 6, baseY);
  ctx.closePath();
  ctx.fill();

  // Decorative collar & wrought-iron scroll brackets under lantern
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x - 5.5, lampY + 15.5);
  ctx.lineTo(x + 5.5, lampY + 15.5);
  ctx.stroke();

  ctx.lineWidth = 1.05;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(x + side * 1.5, lampY + 22);
    ctx.quadraticCurveTo(x + side * 9, lampY + 19, x + side * 6.5, lampY + 14.5);
    ctx.stroke();
  }

  // Glowing hexagonal glass lantern pane
  ctx.fillStyle = "#fef3c7";
  ctx.globalAlpha = alpha * (0.85 + breath * 0.15);
  ctx.beginPath();
  ctx.moveTo(x - 5.5, lampY + 2);
  ctx.lineTo(x + 5.5, lampY + 2);
  ctx.lineTo(x + 3.8, lampY + 14);
  ctx.lineTo(x - 3.8, lampY + 14);
  ctx.closePath();
  ctx.fill();

  // Bright warm filament center
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, lampY + 7.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Iron lantern cage ribs & finial roof cap
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = ironColor;
  ctx.fillStyle = ironColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - 5.8, lampY + 2);
  ctx.lineTo(x - 3.8, lampY + 14);
  ctx.lineTo(x + 3.8, lampY + 14);
  ctx.lineTo(x + 5.8, lampY + 2);
  ctx.moveTo(x, lampY + 2);
  ctx.lineTo(x, lampY + 14);
  ctx.stroke();

  // Roof dome + finial spire
  ctx.beginPath();
  ctx.moveTo(x - 7.5, lampY + 2.5);
  ctx.quadraticCurveTo(x, lampY - 5.5, x + 7.5, lampY + 2.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, lampY - 2.5);
  ctx.lineTo(x, lampY - 7.5);
  ctx.stroke();

  ctx.restore();
}

interface LovebirdPalette {
  readonly body: string;
  readonly belly: string;
  readonly wing: string;
  readonly cheek: string;
  readonly outline: string;
}

function drawLovebird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  palette: LovebirdPalette,
  wingOpen: number,
  wingFlap: number,
  headTilt: number,
  eyesHappy: boolean,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.globalAlpha = alpha;

  // Delicate perched feet
  ctx.strokeStyle = isLight ? "#b45309" : "#fbbf24";
  ctx.lineWidth = 1.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1.8, -3.5);
  ctx.lineTo(-2.4, 0);
  ctx.moveTo(1.6, -3.5);
  ctx.lineTo(1.4, 0);
  ctx.stroke();

  // Cute upturned tail feathers
  ctx.fillStyle = palette.wing;
  ctx.beginPath();
  ctx.moveTo(-4.5, -5.8);
  ctx.lineTo(-10.5, -8.8);
  ctx.lineTo(-9.2, -5.2);
  ctx.lineTo(-11.2, -4.4);
  ctx.lineTo(-5.2, -3.6);
  ctx.closePath();
  ctx.fill();

  // Plump pastel body
  ctx.fillStyle = palette.body;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.ellipse(-0.5, -6.4, 6.2, 4.6, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft lighter belly patch
  ctx.fillStyle = palette.belly;
  ctx.beginPath();
  ctx.ellipse(1.2, -5.2, 3.8, 3.1, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Folded or fluttering wing
  ctx.save();
  ctx.translate(-1.2, -7.2);
  const flapAngle = wingOpen > 0.02 ? -0.45 - wingFlap * 0.75 * wingOpen : 0.14;
  ctx.rotate(flapAngle);
  ctx.fillStyle = palette.wing;
  ctx.beginPath();
  ctx.ellipse(-1.8, 0.4, 4.8 + wingOpen * 2.4, 2.5 + wingOpen * 0.9, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.belly;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-4.2, 0.6);
  ctx.quadraticCurveTo(-1.6, -0.5, 1.4, 0.3);
  ctx.stroke();
  ctx.restore();

  // Tilted affectionate head
  ctx.save();
  ctx.translate(3.6, -10.6);
  ctx.rotate(headTilt);

  ctx.fillStyle = palette.body;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.arc(0, 0, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy blush cheek
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = alpha * 0.65;
  ctx.beginPath();
  ctx.arc(1.2, 1.1, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // Expressive eye or happy curved nuzzle eye
  if (eyesHappy) {
    ctx.strokeStyle = isLight ? "#4c0519" : "#1f2937";
    ctx.lineWidth = 1.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(1.3, -0.3, 1.15, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = isLight ? "#4c0519" : "#1f2937";
    ctx.beginPath();
    ctx.arc(1.4, -0.5, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(1.05, -0.85, 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny warm amber beak
  ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(3.5, -0.9);
  ctx.lineTo(6.1, 0.2);
  ctx.lineTo(3.4, 1.1);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawLovebirdsCameo(
  ctx: CanvasRenderingContext2D,
  cameo: LovebirdsCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const perchY = layout.capTopY - 2;
  const meetX = cameo.meetX;

  let leftX: number;
  let rightX: number;
  let leftY: number;
  let rightY: number;
  let wingOpen = 0;
  let headTilt = 0;
  let eyesHappy = false;
  let fade = 1;

  if (u < 0.22) {
    const t = easeOutCubic(u / 0.22);
    leftX = lerp(cameo.leftStartX, meetX - 24, t);
    rightX = lerp(cameo.rightStartX, meetX + 24, t);
    leftY = lerp(perchY - 32, perchY, t) - Math.sin(t * Math.PI) * 5;
    rightY = lerp(perchY - 32, perchY, t) - Math.sin(t * Math.PI) * 5;
    wingOpen = 1 - smoothstep(0.75, 1, t);
    fade = smoothstep(0, 0.25, u / 0.22);
  } else if (u < 0.42) {
    const t = (u - 0.22) / 0.2;
    const hopCount = 2;
    const hopStep = t * hopCount;
    const hopPhase = hopStep - Math.floor(hopStep);
    const hopArc = Math.sin(hopPhase * Math.PI) * 6.5;
    const closeFrac = easeInOutCubic(t);
    leftX = lerp(meetX - 24, meetX - 7.8, closeFrac);
    rightX = lerp(meetX + 24, meetX + 7.8, closeFrac);
    leftY = perchY - hopArc;
    rightY = perchY - Math.sin(clamp((hopPhase + 0.12) % 1, 0, 1) * Math.PI) * 5.8;
    wingOpen = hopArc > 2 ? 0.35 : 0;
  } else if (u < 0.78) {
    const t = (u - 0.42) / 0.36;
    const nuzzleEnv = Math.sin(clamp(t, 0, 1) * Math.PI);
    leftX = meetX - 7.6 + nuzzleEnv * 0.9;
    rightX = meetX + 7.6 - nuzzleEnv * 0.9;
    leftY = perchY;
    rightY = perchY;
    headTilt = 0.22 * nuzzleEnv + Math.sin(time * 3.2) * 0.04;
    eyesHappy = t > 0.14 && t < 0.88;
  } else {
    const t = easeInOutCubic((u - 0.78) / 0.22);
    leftX = lerp(meetX - 7.8, cameo.leftStartX - 10, t);
    rightX = lerp(meetX + 7.8, cameo.rightStartX + 10, t);
    leftY = lerp(perchY, perchY - 36, t);
    rightY = lerp(perchY, perchY - 36, t);
    wingOpen = smoothstep(0, 0.22, t);
    fade = 1 - smoothstep(0.65, 1, t);
  }

  const a = clamp(alpha * fade, 0, 0.98);
  if (a <= 0.01) return;

  const wingFlap = Math.sin(cameo.wingPhase);
  const rosyPalette: LovebirdPalette = isLight
    ? {
        body: "#fb7185",
        belly: "#fff1f2",
        wing: "#e11d48",
        cheek: "#be123c",
        outline: "rgba(136, 19, 55, 0.52)",
      }
    : {
        body: "#fda4af",
        belly: "#fff1f2",
        wing: "#f43f5e",
        cheek: "#fb7185",
        outline: "rgba(190, 18, 60, 0.48)",
      };
  const peachPalette: LovebirdPalette = isLight
    ? {
        body: "#fb923c",
        belly: "#fffbeb",
        wing: "#ea580c",
        cheek: "#f43f5e",
        outline: "rgba(154, 52, 18, 0.5)",
      }
    : {
        body: "#fed7aa",
        belly: "#fffbeb",
        wing: "#fb923c",
        cheek: "#fb7185",
        outline: "rgba(180, 83, 9, 0.46)",
      };

  // Warm romantic aura & 3 tiny rising pink hearts during the nuzzle phase
  if (u >= 0.42 && u <= 0.84) {
    const nuzzleT = (u - 0.42) / 0.42;
    const glowStrength = Math.sin(clamp(nuzzleT, 0, 1) * Math.PI);
    drawSoftGlow(
      ctx,
      meetX,
      perchY - 12,
      5,
      18,
      isLight ? "#f43f5e" : "#fda4af",
      a * glowStrength * 0.34,
    );

    const heartStarts = [0.06, 0.28, 0.52] as const;
    for (let i = 0; i < heartStarts.length; i++) {
      const start = heartStarts[i] ?? 0;
      const ht = clamp((nuzzleT - start) / 0.46, 0, 1);
      if (ht <= 0 || ht >= 1) continue;
      const hx = meetX + Math.sin(ht * Math.PI * 2.2 + i * 1.9) * 4.2 + (i - 1) * 2.8;
      const hy = perchY - 14 - ht * 22;
      const hAlpha = Math.sin(ht * Math.PI) * a;
      const hSize = lerp(2.2, 3.0, Math.sin(ht * Math.PI));
      const hColor = i === 1 ? (isLight ? "#db2777" : "#fbcfe8") : isLight ? "#e11d48" : "#fb7185";
      drawSoftGlow(ctx, hx, hy + hSize * 0.5, hSize * 0.45, hSize * 2.0, hColor, hAlpha * 0.42);
      ctx.save();
      ctx.globalAlpha = hAlpha;
      ctx.fillStyle = hColor;
      drawHeart(ctx, hx, hy, hSize);
      ctx.restore();
    }
  }

  drawLovebird(
    ctx,
    leftX,
    leftY,
    1,
    rosyPalette,
    wingOpen,
    wingFlap,
    headTilt,
    eyesHappy,
    a,
    isLight,
  );
  drawLovebird(
    ctx,
    rightX,
    rightY,
    -1,
    peachPalette,
    wingOpen,
    Math.sin(cameo.wingPhase + 0.7),
    headTilt,
    eyesHappy,
    a,
    isLight,
  );
}

function drawPetalVortexCameo(
  ctx: CanvasRenderingContext2D,
  cameo: PetalVortexCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const env = Math.min(smoothstep(0, 0.12, u), 1 - smoothstep(0.84, 1, u));
  if (env <= 0.01) return;

  const { bgH } = layout;
  const bottomY = bgH - 12;
  const topY = bgH * 0.14;
  const headY = lerp(bottomY, topY, easeOutCubic(clamp(u * 1.18, 0, 1)));
  const tailY = lerp(bottomY + 18, topY - 14, smoothstep(0.22, 1, u));
  const petalPalette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;

  ctx.save();

  // Luminous translucent blush-gold wind ribbon twisting upward
  const ribbonSteps = 34;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= ribbonSteps; i++) {
      const f = i / ribbonSteps;
      const py = lerp(tailY, headY, f);
      const heightFrac = clamp((bottomY - py) / Math.max(1, bottomY - topY), 0, 1);
      const rad = cameo.radius * (0.42 + heightFrac * 0.65);
      const theta = heightFrac * Math.PI * 5.2 * cameo.spinDir - time * 3.4 + pass * Math.PI;
      const px = cameo.baseX + Math.cos(theta) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle =
      pass === 0
        ? isLight
          ? "rgba(225, 29, 72, 0.24)"
          : "rgba(253, 164, 175, 0.28)"
        : isLight
          ? "rgba(217, 119, 6, 0.2)"
          : "rgba(253, 224, 71, 0.22)";
    ctx.lineWidth = pass === 0 ? 1.8 : 1.05;
    ctx.lineCap = "round";
    ctx.globalAlpha = clamp(alpha * env * 0.85, 0, 0.9);
    ctx.stroke();
  }

  // Rising helical rose petals & golden sparkles
  for (const item of cameo.items) {
    const localU = clamp((u * 1.38 - item.offset) / 0.82, 0, 1);
    if (localU <= 0 || localU >= 1) continue;
    const py = lerp(bottomY + 10, topY - 12, localU);
    const rad = cameo.radius * item.radialScale * (0.38 + localU * 0.72);
    const theta = localU * Math.PI * 5.8 * cameo.spinDir + item.phase - time * 1.8;
    const depth = 0.5 + 0.5 * Math.sin(theta);
    const px = cameo.baseX + Math.cos(theta) * rad;
    const itemEnv = Math.sin(localU * Math.PI);
    const a = clamp(alpha * env * itemEnv * (0.55 + depth * 0.45) * verticalFade(py, bgH), 0, 0.96);
    if (a <= 0.01) continue;

    if (item.isSparkle) {
      const col = isLight ? "#d97706" : "#fde047";
      drawSoftGlow(ctx, px, py, item.size * 0.4, item.size * 1.8, col, a * 0.45);
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      drawSparkleStar(ctx, px, py, item.size * (0.75 + depth * 0.35), time * 2.2 + item.phase);
    } else {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(theta * 0.65 + item.phase);
      const scale = 0.76 + depth * 0.34;
      ctx.scale(scale, scale * (0.48 + Math.abs(Math.cos(theta * 1.4)) * 0.52));
      ctx.globalAlpha = a;
      ctx.fillStyle = pickColor(petalPalette, item.colorIdx);
      drawRosePetal(ctx, item.size);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawSwan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  scale: number,
  leanForward: number,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  ctx.globalAlpha = alpha;

  const bodyFill = isLight ? "#fff1f2" : "#fff7ed";
  const wingShade = isLight ? "#fecdd3" : "#fde4e8";
  const outline = isLight ? "rgba(159, 18, 57, 0.68)" : "rgba(253, 164, 175, 0.62)";

  // Shimmering water reflection ripple under swan
  ctx.strokeStyle = isLight ? "rgba(225, 29, 72, 0.34)" : "rgba(253, 164, 175, 0.42)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(-2, 2.2, 16.5, 2.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Graceful floating body silhouette
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-15.5, -2.5);
  ctx.quadraticCurveTo(-11.5, -10.5, -1.5, -9.5);
  ctx.quadraticCurveTo(7.5, -8.5, 9.2, -1.8);
  ctx.quadraticCurveTo(2.5, 2.4, -12.5, 1.5);
  ctx.quadraticCurveTo(-16.2, 0.6, -15.5, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sculpted scalloped folded wing plume
  ctx.fillStyle = wingShade;
  ctx.beginPath();
  ctx.moveTo(-13.8, -3.4);
  ctx.bezierCurveTo(-10.5, -12.6, -2.2, -13.2, 3.8, -7.2);
  ctx.quadraticCurveTo(-1.5, -4.4, -5.8, -4.8);
  ctx.quadraticCurveTo(-9.6, -2.6, -13.8, -3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Graceful S-curved neck arching up and curving forward to form half a heart
  const headX = 11.2 + leanForward * 2.5;
  const headY = -20.8 + leanForward * 0.6;
  const crestX = 8.4 + leanForward * 0.5;
  const crestY = -26.4;

  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6.2, -4.4);
  ctx.bezierCurveTo(3.2, -12.8, 3.4, -24.8, crestX, crestY);
  ctx.quadraticCurveTo(11.6, -26.8, headX, headY);
  ctx.stroke();

  ctx.strokeStyle = bodyFill;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(6.2, -4.4);
  ctx.bezierCurveTo(3.2, -12.8, 3.4, -24.8, crestX, crestY);
  ctx.quadraticCurveTo(11.6, -26.8, headX, headY);
  ctx.stroke();

  // Dainty swan head & coral-gold bill
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 2.7, 2.1, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isLight ? "#ea580c" : "#fb923c";
  ctx.beginPath();
  ctx.moveTo(headX + 1.8, headY - 0.6);
  ctx.lineTo(headX + 5.2, headY + 1.4);
  ctx.lineTo(headX + 1.4, headY + 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(headX + 0.9, headY - 0.35, 0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSwanPairCameo(
  ctx: CanvasRenderingContext2D,
  cameo: SwanPairCameo,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const fade = Math.min(smoothstep(0, 0.14, u), 1 - smoothstep(0.84, 1, u));
  const a = clamp(alpha * fade, 0, 0.96);
  if (a <= 0.01) return;

  const { centerX, baseY, scale } = cameo;
  const approach = smoothstep(0, 0.3, u);
  const depart = smoothstep(0.78, 1, u);
  const embrace = clamp(approach * (1 - depart), 0, 1);

  const sep = lerp(36 * scale, 18.8 * scale, embrace);
  const lean = smoothstep(0.22, 0.38, u) * (1 - smoothstep(0.74, 0.86, u));
  const bob = Math.sin(time * 2.1) * 0.9 * scale;

  // Soft twilight water sheen beneath the pair
  const waterGrad = ctx.createRadialGradient(centerX, baseY + 2, 2, centerX, baseY + 2, 46 * scale);
  waterGrad.addColorStop(0, isLight ? "rgba(244, 63, 94, 0.2)" : "rgba(253, 164, 175, 0.24)");
  waterGrad.addColorStop(1, "rgba(253, 164, 175, 0)");
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(centerX, baseY + 2, 46 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glowing rose-gold heart shimmer blooming inside their touching S-curved necks
  if (lean > 0.05) {
    const heartY = baseY - 19 * scale + bob;
    const pulse = 0.86 + Math.sin(time * 4.4) * 0.14;
    drawSoftGlow(
      ctx,
      centerX,
      heartY,
      5.5 * scale,
      20 * scale * pulse,
      isLight ? "#f43f5e" : "#fda4af",
      a * lean * 0.45,
    );
    drawSoftGlow(
      ctx,
      centerX,
      heartY - 1 * scale,
      2.5 * scale,
      10 * scale,
      "#fde047",
      a * lean * 0.48,
    );

    ctx.save();
    ctx.globalAlpha = a * lean * 0.82;
    ctx.fillStyle = isLight ? "#fb7185" : "#ffe4e6";
    drawHeart(ctx, centerX, heartY - 4.2 * scale, 4.6 * scale * pulse);

    // Shimmering sparkles around the heart-neck embrace
    for (let i = 0; i < 4; i++) {
      const ang = time * 1.5 + (i * Math.PI) / 2;
      const sx = centerX + Math.cos(ang) * 12 * scale;
      const sy = heartY - 1 * scale + Math.sin(ang) * 8 * scale;
      const tw = 0.45 + 0.55 * Math.sin(time * 5.2 + i * 1.7);
      ctx.globalAlpha = a * lean * tw * 0.9;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : isLight ? "#e11d48" : "#fff1f2";
      drawSparkleStar(ctx, sx, sy, 2.8 * scale * tw, time * 1.4 + i);
    }
    ctx.restore();
  }

  drawSwan(ctx, centerX - sep, baseY + bob, 1, scale, lean, a, isLight);
  drawSwan(ctx, centerX + sep, baseY - bob * 0.6, -1, scale, lean, a, isLight);
}

function drawStarConstellationCameo(
  ctx: CanvasRenderingContext2D,
  cameo: StarConstellationCameo,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const fadeOut = 1 - smoothstep(0.84, 1, u);
  const aBase = clamp(alpha * fadeOut, 0, 0.98);
  if (aBase <= 0.01) return;

  const { cx, cy, scale } = cameo;
  const starCount = CONSTELLATION_HEART_STARS.length;
  const stars: Array<{ x: number; y: number; weight: number }> = [];
  for (let i = 0; i < starCount; i++) {
    const pt = CONSTELLATION_HEART_STARS[i];
    if (!pt) continue;
    stars.push({
      x: cx + pt[0] * scale,
      y: cy + pt[1] * scale,
      weight: pt[2],
    });
  }

  ctx.save();

  // Serene celestial rose-silver nebula glow once constellation forms
  const completeGlow = smoothstep(0.54, 0.72, u);
  if (completeGlow > 0.01) {
    const pulse = 0.88 + Math.sin(time * 2.6) * 0.12;
    drawSoftGlow(
      ctx,
      cx,
      cy + scale * 0.06,
      scale * 0.24,
      scale * 1.38 * pulse,
      isLight ? "#f43f5e" : "#fda4af",
      aBase * completeGlow * (isLight ? 0.18 : 0.24),
    );
  }

  // Sequential gossamer constellation lines tracing between stars (u: 0.34 -> 0.64)
  if (u > 0.34) {
    const linePhase = clamp((u - 0.34) / 0.3, 0, 1);
    const totalEdges = starCount;
    const edgeProgress = linePhase * totalEdges;

    ctx.lineCap = "round";
    for (let i = 0; i < totalEdges; i++) {
      const segT = clamp(edgeProgress - i, 0, 1);
      if (segT <= 0) continue;
      const p0 = stars[i];
      const p1 = stars[(i + 1) % starCount];
      if (!p0 || !p1) continue;

      const ex = lerp(p0.x, p1.x, segT);
      const ey = lerp(p0.y, p1.y, segT);

      // Soft outer gossamer glow stroke
      ctx.globalAlpha = aBase * (isLight ? 0.26 : 0.34);
      ctx.strokeStyle = isLight ? "#e11d48" : "#fda4af";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Crisp silver-rose filament core
      ctx.globalAlpha = aBase * 0.88;
      ctx.strokeStyle = isLight ? "#be123c" : "#fff1f2";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Traveling bright star-tip spark on currently drawing segment
      if (segT > 0.02 && segT < 0.98) {
        drawSoftGlow(ctx, ex, ey, 2.2, 8.5, "#fde047", aBase * 0.8);
      }
    }
  }

  // 10 delicate silver-rose stars twinkling into existence one-by-one (u: 0.0 -> 0.36)
  for (let i = 0; i < starCount; i++) {
    const s = stars[i];
    if (!s) continue;
    const appearStart = (i / starCount) * 0.28;
    const localAppear = clamp((u - appearStart) / 0.09, 0, 1);
    if (localAppear <= 0) continue;

    const popScale = easeOutBack(localAppear);
    const twinkle = 0.72 + 0.28 * Math.sin(time * 3.8 + i * 1.45);
    const starAlpha = clamp(aBase * Math.min(1, localAppear * 1.5) * twinkle, 0, 0.98);
    const size = (4.2 + s.weight * 2.2) * clamp(popScale, 0, 1.25);

    drawSoftGlow(
      ctx,
      s.x,
      s.y,
      size * 0.34,
      size * 2.4,
      i % 3 === 0 ? "#fde047" : isLight ? "#e11d48" : "#fda4af",
      starAlpha * (isLight ? 0.45 : 0.62),
    );
    ctx.globalAlpha = starAlpha;
    ctx.fillStyle = isLight ? "#9f1239" : "#fff1f2";
    drawSparkleStar(ctx, s.x, s.y, size, time * 0.45 + i * 0.6);

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1.1, size * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function createValentinesScene(_initCtx: SceneInitContext): ThemeScene {
  let particles: ValentineParticle[] = [];
  let trailHearts: TrailHeart[] = [];
  let activeCameo: ValentineCameo | null = null;
  const bonusPack = createValentinesBonusPack();
  let lastDensity = -1;
  const director: EventDirector<ValentinesEventId> = createEventDirector(
    "valentines",
    VALENTINES_EVENTS,
    { initialMin: 3.5, initialMax: 7.0, minInterval: 16, maxInterval: 38 },
  );

  function hasActiveEvent(): boolean {
    return activeCameo !== null || bonusPack.isActive();
  }

  function clearActiveEvents(): void {
    activeCameo = null;
    bonusPack.clear();
  }

  function spawnParticle(layout: SceneLayout, randomY: boolean): ValentineParticle {
    const roll = Math.random();
    const kind: ValentineParticleKind = roll < 0.44 ? "petal" : roll < 0.78 ? "heart" : "bokeh";
    const depth = 0.25 + Math.random() * 0.85;
    const x = Math.random() * Math.max(1, layout.bgW);
    const y = randomY
      ? Math.random() * Math.max(1, layout.bgH)
      : layout.bgH + 10 + Math.random() * 18;

    if (kind === "petal") {
      return {
        kind,
        x,
        y,
        size: 3.4 + depth * 3.4,
        vx: (Math.random() - 0.5) * 14,
        vy: -(16 + depth * 18),
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 1.9,
        tumble: Math.random() * Math.PI * 2,
        vtumble: 1.6 + Math.random() * 1.9,
        alpha: 0.48 + depth * 0.36,
        colorIdx: Math.floor(Math.random() * 5),
      };
    }

    if (kind === "heart") {
      return {
        kind,
        x,
        y,
        size: 2.6 + depth * 2.9,
        vx: (Math.random() - 0.5) * 10,
        vy: -(18 + depth * 20),
        phase: Math.random() * Math.PI * 2,
        rot: (Math.random() - 0.5) * 0.35,
        vrot: (Math.random() - 0.5) * 0.5,
        tumble: 0,
        vtumble: 0,
        alpha: 0.42 + depth * 0.4,
        colorIdx: Math.floor(Math.random() * 4),
      };
    }

    return {
      kind: "bokeh",
      x,
      y,
      size: 2.2 + depth * 3.8,
      vx: (Math.random() - 0.5) * 6,
      vy: -(8 + depth * 10),
      phase: Math.random() * Math.PI * 2,
      rot: 0,
      vrot: 0,
      tumble: 0,
      vtumble: 0,
      alpha: 0.24 + depth * 0.3,
      colorIdx: Math.floor(Math.random() * 4),
    };
  }

  function seedParticles(layout: SceneLayout, density: number): void {
    const baseCount = Math.round(clamp((layout.bgW * layout.bgH) / 9500, 26, 72) * density);
    particles = [];
    for (let i = 0; i < baseCount; i++) {
      particles.push(spawnParticle(layout, true));
    }
    lastDensity = density;
  }

  function pickSideMarginCenter(layout: SceneLayout): { x: number; width: number } {
    const margins = getSideMargins(layout);
    const useRight = margins.rightW >= margins.leftW ? Math.random() < 0.72 : Math.random() < 0.28;
    if (useRight && margins.rightW >= 34) {
      return {
        x: margins.rightX + clamp(margins.rightW * 0.5, 22, margins.rightW - 22),
        width: margins.rightW,
      };
    }
    if (!useRight && margins.leftW >= 34) {
      return {
        x: clamp(margins.leftW * 0.5, 22, margins.leftW - 22),
        width: margins.leftW,
      };
    }
    return { x: useRight ? layout.bgW - 36 : 36, width: 64 };
  }

  function startEvent(eventId: ValentinesEventId, layout: SceneLayout): void {
    const { bgW, bgH, capW, capPadX, cornerRadius } = layout;
    clearActiveEvents();

    switch (eventId) {
      case "love_letter": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "letter",
          progress: 0,
          duration: 8.5 + Math.random() * 2.5,
          dir,
          startX: dir === 1 ? -38 : bgW + 38,
          endX: dir === 1 ? bgW + 38 : -38,
          baseY: bgH * (0.26 + Math.random() * 0.26),
          ampY: 14 + Math.random() * 14,
          waveFreq: 2.2 + Math.random() * 1.1,
          wingPhase: 0,
          trailTimer: 0,
        };
        return;
      }

      case "cupid_arrow": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        const startY = bgH * (0.48 + Math.random() * 0.22);
        const endY = bgH * (0.18 + Math.random() * 0.22);
        activeCameo = {
          kind: "arrow",
          progress: 0,
          duration: 3.4 + Math.random() * 0.9,
          dir,
          x0: dir === 1 ? -32 : bgW + 32,
          y0: startY,
          cx: bgW * (0.42 + Math.random() * 0.16),
          cy: Math.min(startY, endY) - (36 + Math.random() * 28),
          x1: dir === 1 ? bgW + 36 : -36,
          y1: endY,
          trailTimer: 0,
        };
        return;
      }

      case "balloon_cluster": {
        const margin = pickSideMarginCenter(layout);
        activeCameo = {
          kind: "balloons",
          progress: 0,
          duration: 9.5 + Math.random() * 2.5,
          baseX: margin.x,
          startY: bgH + 34,
          endY: -36,
          swayPhase: Math.random() * Math.PI * 2,
          swayAmp: 7 + Math.random() * 6,
        };
        return;
      }

      case "lovebirds": {
        const leftFlatX = capPadX + cornerRadius;
        const rightFlatX = capW - capPadX - cornerRadius;
        const span = Math.max(40, rightFlatX - leftFlatX);
        const meetX = leftFlatX + span * (0.3 + Math.random() * 0.4);
        activeCameo = {
          kind: "lovebirds",
          progress: 0,
          duration: 9.4 + Math.random() * 1.4,
          meetX,
          leftStartX: Math.max(leftFlatX, meetX - 78),
          rightStartX: Math.min(rightFlatX, meetX + 78),
          wingPhase: 0,
        };
        return;
      }

      case "petal_vortex": {
        const margin = pickSideMarginCenter(layout);
        const items: VortexPetalItem[] = [];
        for (let i = 0; i < 28; i++) {
          const isSparkle = i >= 18;
          items.push({
            offset: (i / 28) * 0.42 + Math.random() * 0.08,
            phase: Math.random() * Math.PI * 2,
            size: isSparkle ? 2.2 + Math.random() * 2.0 : 3.8 + Math.random() * 3.2,
            colorIdx: Math.floor(Math.random() * 5),
            radialScale: 0.72 + Math.random() * 0.48,
            isSparkle,
          });
        }
        activeCameo = {
          kind: "petalVortex",
          progress: 0,
          duration: 7.6 + Math.random() * 1.4,
          baseX: margin.x,
          radius: clamp(margin.width * 0.28, 16, 38),
          spinDir: Math.random() < 0.5 ? 1 : -1,
          items,
        };
        return;
      }

      case "swan_pair": {
        const margins = getSideMargins(layout);
        const useRight = margins.rightW >= margins.leftW;
        const chosenW = useRight ? margins.rightW : margins.leftW;
        const centerX =
          chosenW >= 68
            ? useRight
              ? margins.rightX + chosenW * 0.5
              : chosenW * 0.5
            : useRight
              ? bgW - 58
              : 58;
        activeCameo = {
          kind: "swanPair",
          progress: 0,
          duration: 10.4 + Math.random() * 1.6,
          centerX,
          baseY: bgH - 16,
          scale: clamp(chosenW / 128, 0.72, 1.08),
        };
        return;
      }

      case "star_constellation": {
        const margin = pickSideMarginCenter(layout);
        const useUpperCenter = !layout.hasHost || layout.compTopInBg > bgH * 0.46;
        const cx = useUpperCenter
          ? bgW * (0.28 + Math.random() * 0.44)
          : clamp(margin.x, 70, Math.max(70, bgW - 70));
        const cy = clamp(bgH * (0.26 + Math.random() * 0.1), 64, Math.max(80, bgH * 0.38));
        activeCameo = {
          kind: "starConstellation",
          progress: 0,
          duration: 11.4 + Math.random() * 1.4,
          cx,
          cy,
          scale: clamp(Math.min(bgW, bgH) * 0.11, 44, 72),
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
    id: "valentines",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout) {
      seedParticles(layout, 1);
      trailHearts = [];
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
      const { layout, dtSeconds, time, tuning, reducedMotion, isLight } = state;
      if (Math.abs(tuning.density - lastDensity) > 0.04) {
        seedParticles(layout, tuning.density);
      }
      if (reducedMotion) return;

      const dt = Math.min(dtSeconds, 0.1) * tuning.speed;

      for (const p of particles) {
        const sway = Math.sin(time * 1.15 + p.phase) * (p.kind === "bokeh" ? 8 : 16);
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

      // Advance trail sparks & mini-hearts
      for (let i = trailHearts.length - 1; i >= 0; i--) {
        const th = trailHearts[i];
        if (!th) continue;
        th.life += dt;
        th.x += th.vx * dt;
        th.y += th.vy * dt;
        th.vy -= 4 * dt;
        if (th.life >= th.maxLife) {
          trailHearts.splice(i, 1);
        }
      }

      // Cameo lifecycle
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
        activeCameo.progress += dt / activeCameo.duration;
        if (activeCameo.kind === "letter") {
          activeCameo.wingPhase += dt * 11.5;
          activeCameo.trailTimer += dt;
          if (activeCameo.trailTimer >= 0.14 && trailHearts.length < 36) {
            activeCameo.trailTimer = 0;
            const u = clamp(activeCameo.progress, 0, 1);
            const lx = lerp(activeCameo.startX, activeCameo.endX, u);
            const ly =
              activeCameo.baseY + Math.sin(u * Math.PI * activeCameo.waveFreq) * activeCameo.ampY;
            trailHearts.push({
              x: lx - activeCameo.dir * 10 + (Math.random() - 0.5) * 4,
              y: ly + (Math.random() - 0.5) * 4,
              vx: -activeCameo.dir * (6 + Math.random() * 8),
              vy: -(6 + Math.random() * 10),
              size: 2.1 + Math.random() * 1.8,
              life: 0,
              maxLife: 1.2 + Math.random() * 0.6,
              isStar: Math.random() < 0.35,
              color: Math.random() < 0.65 ? (isLight ? "#e11d48" : "#fda4af") : "#fde047",
            });
          }
        } else if (activeCameo.kind === "arrow") {
          activeCameo.trailTimer += dt;
          if (activeCameo.trailTimer >= 0.045 && trailHearts.length < 44) {
            activeCameo.trailTimer = 0;
            const u = easeInOutCubic(clamp(activeCameo.progress, 0, 1));
            const inv = 1 - u;
            const ax =
              inv * inv * activeCameo.x0 + 2 * inv * u * activeCameo.cx + u * u * activeCameo.x1;
            const ay =
              inv * inv * activeCameo.y0 + 2 * inv * u * activeCameo.cy + u * u * activeCameo.y1;
            trailHearts.push({
              x: ax + (Math.random() - 0.5) * 4,
              y: ay + (Math.random() - 0.5) * 4,
              vx: (Math.random() - 0.5) * 14,
              vy: -(4 + Math.random() * 12),
              size: 2.2 + Math.random() * 2.2,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.45,
              isStar: Math.random() < 0.75,
              color: Math.random() < 0.7 ? "#fcd34d" : "#fda4af",
            });
          }
        } else if (activeCameo.kind === "lovebirds") {
          activeCameo.wingPhase += dt * 16;
        }

        if (activeCameo.progress >= 1) {
          activeCameo = null;
          director.scheduleNext();
        }
      }
    },

    drawBg(ctx, state) {
      const { layout, time, isLight, alphaBoost } = state;
      const petalPalette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;
      const heartPalette = isLight ? HEART_COLORS_LIGHT : HEART_COLORS_DARK;
      const bokehPalette = isLight ? BOKEH_COLORS_LIGHT : BOKEH_COLORS_DARK;

      ctx.save();

      // Atmospheric rose petals, mini hearts & bokeh
      for (const p of particles) {
        const fade = verticalFade(p.y, layout.bgH);
        const a = clamp(p.alpha * fade * alphaBoost, 0, 0.95);
        if (a <= 0.01) continue;

        if (p.kind === "bokeh") {
          const pulse = 0.78 + Math.sin(time * 1.9 + p.phase) * 0.22;
          drawSoftGlow(
            ctx,
            p.x,
            p.y,
            p.size * 0.48,
            p.size * 2.1,
            pickColor(bokehPalette, p.colorIdx),
            a * pulse,
          );
          continue;
        }

        if (p.kind === "heart") {
          const col = pickColor(heartPalette, p.colorIdx);
          drawSoftGlow(ctx, p.x, p.y + p.size * 0.55, p.size * 0.35, p.size * 1.8, col, a * 0.28);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + Math.sin(time * 1.8 + p.phase) * 0.14);
          ctx.globalAlpha = a;
          ctx.fillStyle = col;
          drawHeart(ctx, 0, 0, p.size);
          ctx.restore();
          continue;
        }

        // Tumbling notched velvet rose petal
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const squash = 0.42 + Math.abs(Math.cos(p.tumble)) * 0.58;
        ctx.scale(1, squash);
        ctx.globalAlpha = a;
        ctx.fillStyle = pickColor(petalPalette, p.colorIdx);
        drawRosePetal(ctx, p.size);
        ctx.restore();
      }

      // Cameo sparkle & mini-heart trail
      for (const th of trailHearts) {
        const u = clamp(th.life / th.maxLife, 0, 1);
        const fade = (1 - u) * verticalFade(th.y, layout.bgH);
        const a = clamp(fade * 0.85 * alphaBoost, 0, 0.95);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = th.color;
        if (th.isStar) {
          drawSparkleStar(ctx, th.x, th.y, th.size * (1 - u * 0.35), u * 1.8);
        } else {
          drawHeart(ctx, th.x, th.y, th.size * (1 - u * 0.25));
        }
      }

      // Active cameo
      if (activeCameo !== null) {
        if (activeCameo.kind === "letter") {
          const u = clamp(activeCameo.progress, 0, 1);
          const lx = lerp(activeCameo.startX, activeCameo.endX, u);
          const ly =
            activeCameo.baseY + Math.sin(u * Math.PI * activeCameo.waveFreq) * activeCameo.ampY;
          const dx = activeCameo.endX - activeCameo.startX;
          const dy =
            Math.cos(u * Math.PI * activeCameo.waveFreq) *
            activeCameo.ampY *
            Math.PI *
            activeCameo.waveFreq;
          const tilt = clamp(dy / Math.max(200, Math.abs(dx)), -0.22, 0.22) * activeCameo.dir;
          const edgeFade = Math.min(u * 10, (1 - u) * 10, 1);
          const a = clamp(edgeFade * verticalFade(ly, layout.bgH) * 0.95 * alphaBoost, 0, 0.98);
          if (a > 0.01) {
            drawWingedLoveLetter(ctx, lx, ly, tilt, activeCameo.wingPhase, a, isLight);
          }
        } else if (activeCameo.kind === "arrow") {
          const u = easeInOutCubic(clamp(activeCameo.progress, 0, 1));
          const inv = 1 - u;
          const ax =
            inv * inv * activeCameo.x0 + 2 * inv * u * activeCameo.cx + u * u * activeCameo.x1;
          const ay =
            inv * inv * activeCameo.y0 + 2 * inv * u * activeCameo.cy + u * u * activeCameo.y1;
          const vx =
            2 * inv * (activeCameo.cx - activeCameo.x0) + 2 * u * (activeCameo.x1 - activeCameo.cx);
          const vy =
            2 * inv * (activeCameo.cy - activeCameo.y0) + 2 * u * (activeCameo.y1 - activeCameo.cy);
          const angle = Math.atan2(vy, vx);
          const edgeFade = Math.min(activeCameo.progress * 8, (1 - activeCameo.progress) * 8, 1);
          const a = clamp(edgeFade * verticalFade(ay, layout.bgH) * 0.95 * alphaBoost, 0, 0.98);
          if (a > 0.01) {
            drawCupidArrow(ctx, ax, ay, angle, a, isLight);
          }
        } else if (activeCameo.kind === "balloons") {
          const u = clamp(activeCameo.progress, 0, 1);
          const bx =
            activeCameo.baseX +
            Math.sin(u * Math.PI * 3 + activeCameo.swayPhase) * activeCameo.swayAmp;
          const by = lerp(activeCameo.startY, activeCameo.endY, u);
          const edgeFade = Math.min(u * 6, (1 - u) * 5, 1);
          const a = clamp(edgeFade * verticalFade(by, layout.bgH) * 0.92 * alphaBoost, 0, 0.96);
          if (a > 0.01) {
            drawHeartBalloonCluster(ctx, bx, by, time, a, isLight);
          }
        } else if (activeCameo.kind === "petalVortex") {
          drawPetalVortexCameo(
            ctx,
            activeCameo,
            layout,
            time,
            clamp(0.95 * alphaBoost, 0, 0.98),
            isLight,
          );
        } else if (activeCameo.kind === "swanPair") {
          drawSwanPairCameo(ctx, activeCameo, time, clamp(0.95 * alphaBoost, 0, 0.98), isLight);
        } else if (activeCameo.kind === "starConstellation") {
          drawStarConstellationCameo(
            ctx,
            activeCameo,
            time,
            clamp(0.96 * alphaBoost, 0, 0.98),
            isLight,
          );
        }
      }

      bonusPack.drawBg(ctx, state);

      ctx.restore();
    },

    drawGround(ctx, state) {
      const { layout, time, isLight, alphaBoost } = state;
      const { bgW, bgH } = layout;
      const margins = getSideMargins(layout);
      const petalPalette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;

      ctx.save();

      // Soft twilight ground blush haze along bottom edge
      const hazeGrad = ctx.createLinearGradient(0, bgH - 42, 0, bgH);
      hazeGrad.addColorStop(0, "rgba(244, 63, 94, 0)");
      hazeGrad.addColorStop(1, isLight ? "rgba(244, 63, 94, 0.14)" : "rgba(190, 18, 60, 0.22)");
      ctx.globalAlpha = clamp(alphaBoost, 0, 1);
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, bgH - 42, bgW, 42);

      // Parisian wrought-iron garden fence & glowing vintage streetlamp on wide margins
      const fenceAlpha = clamp(0.86 * alphaBoost, 0, 0.95);
      if (margins.leftW >= 52) {
        const fenceW = Math.min(margins.leftW - 14, 108);
        drawParisianFenceSection(ctx, 6, fenceW, bgH - 2, 34, fenceAlpha, isLight);
      }
      if (margins.rightW >= 52) {
        const fenceW = Math.min(margins.rightW - 14, 108);
        drawParisianFenceSection(ctx, bgW - fenceW - 6, fenceW, bgH - 2, 34, fenceAlpha, isLight);
      }

      const lampAlpha = clamp(0.92 * alphaBoost, 0, 0.98);
      if (margins.rightW >= 74) {
        const lampX = margins.rightX + Math.min(margins.rightW * 0.56, margins.rightW - 26);
        drawParisianStreetlamp(
          ctx,
          lampX,
          bgH - 2,
          Math.min(96, bgH * 0.34),
          time,
          lampAlpha,
          isLight,
        );
        if (margins.leftW >= 96) {
          const leftLampX = Math.max(28, margins.leftW * 0.42);
          drawParisianStreetlamp(
            ctx,
            leftLampX,
            bgH - 2,
            Math.min(82, bgH * 0.28),
            time + 1.4,
            lampAlpha * 0.88,
            isLight,
          );
        }
      } else if (margins.leftW >= 74) {
        const lampX = Math.max(26, margins.leftW * 0.46);
        drawParisianStreetlamp(
          ctx,
          lampX,
          bgH - 2,
          Math.min(94, bgH * 0.34),
          time,
          lampAlpha,
          isLight,
        );
      }

      // Deterministic scattered velvet rose-petal carpet along bottom margins
      const petalCount = clamp(Math.floor(bgW / 14), 24, 96);
      for (let i = 0; i < petalCount; i++) {
        const h1 = hash01(i * 17.3 + 3.1);
        const h2 = hash01(i * 31.7 + 9.4);
        const h3 = hash01(i * 53.1 + 1.7);
        const px = h1 * bgW;
        const py = bgH - 2 - h2 * 13;
        const size = 2.8 + h3 * 3.4;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((h2 - 0.5) * 2.2);
        ctx.scale(1.15, 0.48 + h3 * 0.22);
        ctx.globalAlpha = clamp((0.46 + h3 * 0.36) * alphaBoost, 0, 0.9);
        ctx.fillStyle = pickColor(petalPalette, i);
        drawRosePetal(ctx, size);
        ctx.restore();
      }

      ctx.restore();
    },

    drawCap(ctx, state) {
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { capW } = layout;
      const aBase = clamp(0.95 * alphaBoost, 0, 1);

      ctx.save();
      ctx.globalAlpha = aBase;

      // 1. Intertwined dark-emerald rose vine & lustrous satin ribbon along composer contour
      const steps = clamp(Math.floor(capW / 5), 64, 180);
      const vineColor = isLight ? "#166534" : "#15803d";
      const ribbonColor = isLight ? "#be123c" : "#fb7185";
      const ribbonShine = isLight ? "#fda4af" : "#ffe4e6";

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Main rose vine stem hugging contour slightly outward
      ctx.strokeStyle = vineColor;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = sampleComposerContour(t, layout, 6);
        const wave = Math.sin(t * Math.PI * 16) * 1.3;
        const px = pt.x + pt.nx * (2.2 + wave);
        const py = pt.y + pt.ny * (2.2 + wave);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Braided satin ribbon weaving around vine
      ctx.strokeStyle = ribbonColor;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = sampleComposerContour(t, layout, 6);
        const weave = Math.cos(t * Math.PI * 16) * 2.4;
        const px = pt.x + pt.nx * (2.6 + weave);
        const py = pt.y + pt.ny * (2.6 + weave);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Delicate satin sheen highlight
      ctx.strokeStyle = ribbonShine;
      ctx.globalAlpha = aBase * 0.45;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      ctx.globalAlpha = aBase;

      // 2. Paired rose leaves sprouting along vine & shoulders
      const leafSteps = clamp(Math.floor(capW / 24), 14, 38);
      for (let i = 1; i < leafSteps; i++) {
        const t = i / leafSteps;
        const pt = sampleComposerContour(t, layout, 5);
        const prev = sampleComposerContour(Math.max(0, t - 0.01), layout, 5);
        const next = sampleComposerContour(Math.min(1, t + 0.01), layout, 5);
        const tangentAngle = Math.atan2(next.y - prev.y, next.x - prev.x);
        const lx = pt.x + pt.nx * 2.5;
        const ly = pt.y + pt.ny * 2.5;
        const dir = i % 2 === 0 ? -1 : 1;
        drawRoseLeaf(
          ctx,
          lx,
          ly,
          tangentAngle + dir * 0.55 - Math.PI * 0.5 * (dir < 0 ? 0.35 : -0.35),
          7.2,
          isLight,
        );
        if (i % 3 === 0) {
          drawRoseLeaf(ctx, lx, ly, tangentAngle - dir * 0.45 + Math.PI, 5.8, isLight);
        }
      }

      // 3. Gold-rimmed hanging heart charms (tiny 4-7px drop so composer text stays spotless)
      const charmCount = capW >= 540 ? 5 : capW >= 340 ? 3 : 2;
      for (let i = 0; i < charmCount; i++) {
        const t = lerp(0.18, 0.82, i / (charmCount - 1));
        const anchor = sampleComposerContour(t, layout, 0);
        const chainLen = i % 2 === 0 ? 3.4 : 2.6;
        const sway = reducedMotion ? 0 : Math.sin(time * 2.1 + i * 1.45) * 0.18;

        ctx.save();
        ctx.translate(anchor.x, anchor.y + 0.5);
        ctx.rotate(sway);

        // Fine gold chain
        ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, chainLen);
        ctx.stroke();

        // Tiny gold-rimmed ruby heart charm
        ctx.fillStyle = isLight ? "#d97706" : "#fde047";
        drawHeart(ctx, 0, chainLen - 0.4, 2.35);
        ctx.fillStyle = i % 2 === 0 ? "#e11d48" : "#fb7185";
        drawHeart(ctx, 0, chainLen + 0.1, 1.65);
        ctx.restore();
      }

      // 4. Plump blooming crimson & blush spiral roses along top edge & rounded shoulder crests
      const roseCount = clamp(Math.floor(capW / 54), 6, 15);
      for (let i = 0; i < roseCount; i++) {
        const t = lerp(0.05, 0.95, roseCount === 1 ? 0.5 : i / (roseCount - 1));
        const pt = sampleComposerContour(t, layout, 5);
        const prev = sampleComposerContour(Math.max(0, t - 0.01), layout, 5);
        const next = sampleComposerContour(Math.min(1, t + 0.01), layout, 5);
        const tangentAngle = Math.atan2(next.y - prev.y, next.x - prev.x);
        const isShoulder = i === 0 || i === roseCount - 1;
        const radius = isShoulder ? 4.6 : i % 2 === 0 ? 4.3 : 3.7;
        const rx = pt.x + pt.nx * (radius * 0.72);
        const ry = pt.y + pt.ny * (radius * 0.72);

        // Tiny flanking emerald calyx leaves cradling each bloom
        drawRoseLeaf(ctx, rx, ry, tangentAngle + 0.42, radius * 1.45, isLight);
        drawRoseLeaf(ctx, rx, ry, tangentAngle + Math.PI - 0.42, radius * 1.45, isLight);
        drawSpiralRose(ctx, rx, ry, radius, i % 2 === 1, isLight);

        // Gentle gold sparkle twinkle on alternate roses
        if (!reducedMotion && i % 2 === 0) {
          const twinkle = Math.max(0, Math.sin(time * 2.4 + i * 1.9) - 0.55) / 0.45;
          if (twinkle > 0.05) {
            ctx.save();
            ctx.globalAlpha = aBase * twinkle * 0.85;
            ctx.fillStyle = isLight ? "#f59e0b" : "#fef08a";
            drawSparkleStar(ctx, rx + 3.6, ry - 4.0, 2.5 * twinkle, time * 0.8 + i);
            ctx.restore();
          }
        }
      }

      if (activeCameo !== null && activeCameo.kind === "lovebirds") {
        drawLovebirdsCameo(ctx, activeCameo, layout, time, aBase, isLight);
      }

      bonusPack.drawCap(ctx, state);

      ctx.restore();
    },

    drawCorners(ctx, state) {
      const { layout, isLight, alphaBoost } = state;
      const { corW, corH } = layout;
      const aBase = clamp(0.88 * alphaBoost, 0, 0.96);

      ctx.save();

      // Super-delicate hairline blush glow only at the top corners so prompt text stays spotless
      for (const [cx, sx] of [
        [0, 1],
        [corW, -1],
      ] as const) {
        const topGlow = ctx.createRadialGradient(cx, 0, 1, cx, 0, 26);
        topGlow.addColorStop(0, isLight ? "rgba(244, 63, 94, 0.09)" : "rgba(251, 113, 133, 0.11)");
        topGlow.addColorStop(1, "rgba(251, 113, 133, 0)");
        ctx.globalAlpha = aBase;
        ctx.fillStyle = topGlow;
        ctx.fillRect(cx - (sx < 0 ? 28 : 0), 0, 28, 28);

        ctx.save();
        ctx.translate(cx, 0);
        ctx.scale(sx, 1);
        ctx.globalAlpha = aBase * 0.42;
        ctx.strokeStyle = isLight ? "rgba(225, 29, 72, 0.35)" : "rgba(253, 164, 175, 0.45)";
        ctx.lineWidth = 0.85;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(2.5, 16);
        ctx.quadraticCurveTo(2.5, 2.5, 16, 2.5);
        ctx.stroke();
        ctx.restore();
      }

      // Compact ~22px botanical rose-vine & rosebud filigree cleanly on bottom corners only
      const bottomCorners = [
        [0, corH, 1, -1],
        [corW, corH, -1, -1],
      ] as const;

      for (const [cx, cy, sx, sy] of bottomCorners) {
        const vig = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        vig.addColorStop(0, isLight ? "rgba(244, 63, 94, 0.13)" : "rgba(251, 113, 133, 0.15)");
        vig.addColorStop(1, "rgba(251, 113, 133, 0)");
        ctx.globalAlpha = aBase;
        ctx.fillStyle = vig;
        ctx.fillRect(cx - (sx < 0 ? 36 : 0), cy - 36, 36, 36);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);

        ctx.globalAlpha = aBase * 0.82;
        ctx.strokeStyle = isLight ? "#be123c" : "#fda4af";
        ctx.lineWidth = 1.05;
        ctx.lineCap = "round";

        // Compact curved vine hugging the 16px rounded corner rim
        ctx.beginPath();
        ctx.moveTo(4.2, 22);
        ctx.quadraticCurveTo(4.6, 8.2, 8.8, 8.8);
        ctx.quadraticCurveTo(8.2, 4.6, 22, 4.2);
        ctx.stroke();

        // Delicate filigree curls
        ctx.lineWidth = 0.78;
        ctx.beginPath();
        ctx.moveTo(7.5, 15.5);
        ctx.bezierCurveTo(11.5, 15.5, 13, 12.2, 10.2, 10.6);
        ctx.moveTo(15.5, 7.5);
        ctx.bezierCurveTo(15.5, 11.5, 12.2, 13, 10.6, 10.2);
        ctx.stroke();

        // Tiny paired leaves hugging the rim
        drawRoseLeaf(ctx, 6.2, 17, 0.42, 4.4, isLight);
        drawRoseLeaf(ctx, 17, 6.2, 1.12, 4.4, isLight);

        // Compact corner spiral rosebud & tiny gold-accented heart
        drawSpiralRose(ctx, 8.8, 8.8, 3.1, false, isLight);
        ctx.fillStyle = isLight ? "#d97706" : "#fde047";
        drawHeart(ctx, 14.4, 13.4, 1.45);

        ctx.restore();
      }

      ctx.restore();
    },
  };
}
