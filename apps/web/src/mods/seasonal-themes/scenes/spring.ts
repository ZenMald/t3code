import {
  clamp,
  composerTopYAtX,
  createEventDirector,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutCubic,
  getSideMargins,
  hash01,
  lerp,
  sampleComposerContour,
  smoothstep,
  verticalFade,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createSpringBonusPack,
  SPRING_BONUS_EVENTS,
  type SpringBonusEventId,
} from "./events/springEvents";

interface SakuraPetal {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  flip: number;
  vflip: number;
  phase: number;
  colorIdx: number;
  alpha: number;
}

interface PollenMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface MusicalNote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  phase: number;
}

interface BeePollenSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  size: number;
}

interface DandelionSeed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  rot: number;
  vrot: number;
  phase: number;
  delay: number;
}

interface OrigamiCraneSpec {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly scale: number;
  readonly flapPhase: number;
  readonly colorIdx: number;
}

interface SunshowerDrop {
  readonly xFrac: number;
  readonly startYFrac: number;
  readonly speed: number;
  readonly len: number;
  readonly phase: number;
}

interface ButterflyCameo {
  readonly kind: "butterfly";
  elapsed: number;
  readonly duration: number;
  readonly side: -1 | 1;
  readonly variant: 0 | 1 | 2;
  readonly perchSide: "left" | "right";
}

interface SongbirdCameo {
  readonly kind: "sparrow";
  elapsed: number;
  readonly duration: number;
  readonly perchSide: "left" | "right";
  notesSpawned: number;
}

interface BumblebeeEvent {
  readonly kind: "bumblebee";
  elapsed: number;
  readonly duration: number;
  readonly startSide: "left" | "right";
  pollenBurst1: boolean;
  pollenBurst2: boolean;
}

interface DandelionFlurryEvent {
  readonly kind: "dandelion_flurry";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly seeds: DandelionSeed[];
}

interface DucklingsEvent {
  readonly kind: "ducklings";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly side: "left" | "right" | "full";
}

interface OrigamiCranesEvent {
  readonly kind: "origami_cranes";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly baseYRatio: number;
  readonly cranes: readonly OrigamiCraneSpec[];
}

interface RainbowSunshowerEvent {
  readonly kind: "rainbow_sunshower";
  elapsed: number;
  readonly duration: number;
  readonly drops: readonly SunshowerDrop[];
}

type SpringNativeEventId =
  | "butterfly"
  | "sparrow"
  | "bumblebee"
  | "dandelion_flurry"
  | "ducklings"
  | "origami_cranes"
  | "rainbow_sunshower";

type SpringEventId = SpringNativeEventId | SpringBonusEventId;

type SpringEvent =
  | ButterflyCameo
  | SongbirdCameo
  | BumblebeeEvent
  | DandelionFlurryEvent
  | DucklingsEvent
  | OrigamiCranesEvent
  | RainbowSunshowerEvent;

const SPRING_EVENTS: readonly WeightedEventEntry<SpringEventId>[] = [
  { id: "butterfly", rarity: "common" },
  { id: "sparrow", rarity: "common" },
  { id: "bumblebee", rarity: "common" },
  { id: "dandelion_flurry", rarity: "uncommon" },
  { id: "ducklings", rarity: "uncommon" },
  { id: "origami_cranes", rarity: "rare" },
  { id: "rainbow_sunshower", rarity: "mythic" },
  ...SPRING_BONUS_EVENTS,
];

function isSpringNativeEventId(id: SpringEventId): id is SpringNativeEventId {
  return (
    id === "butterfly" ||
    id === "sparrow" ||
    id === "bumblebee" ||
    id === "dandelion_flurry" ||
    id === "ducklings" ||
    id === "origami_cranes" ||
    id === "rainbow_sunshower"
  );
}

const ORIGAMI_CRANE_PALETTES_DARK = [
  { main: "#fbcfe8", shade: "#f472b6", crease: "rgba(255, 255, 255, 0.45)" },
  { main: "#fef3c7", shade: "#fcd34d", crease: "rgba(255, 255, 255, 0.42)" },
  { main: "#fde68a", shade: "#f59e0b", crease: "rgba(255, 255, 255, 0.42)" },
  { main: "#bae6fd", shade: "#38bdf8", crease: "rgba(255, 255, 255, 0.45)" },
  { main: "#f5d0fe", shade: "#d946ef", crease: "rgba(255, 255, 255, 0.42)" },
] as const;

const ORIGAMI_CRANE_PALETTES_LIGHT = [
  { main: "#f9a8d4", shade: "#db2777", crease: "rgba(131, 24, 67, 0.28)" },
  { main: "#fef3c7", shade: "#d97706", crease: "rgba(120, 53, 15, 0.28)" },
  { main: "#fde68a", shade: "#b45309", crease: "rgba(120, 53, 15, 0.28)" },
  { main: "#7dd3fc", shade: "#0284c7", crease: "rgba(12, 74, 110, 0.28)" },
  { main: "#e9d5ff", shade: "#9333ea", crease: "rgba(88, 28, 135, 0.28)" },
] as const;

const RAINBOW_BANDS = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#4ade80",
  "#38bdf8",
  "#818cf8",
  "#a78bfa",
] as const;

const PETAL_COLORS_DARK = ["#fbcfe8", "#f9a8d4", "#fce7f3", "#f472b6", "#fff1f2"] as const;
const PETAL_COLORS_LIGHT = ["#f472b6", "#ec4899", "#f9a8d4", "#fb7185", "#fda4af"] as const;

const BUTTERFLY_PALETTES = [
  { main: "#fb923c", accent: "#f59e0b", vein: "#1c1917", dot: "#fff7ed" },
  { main: "#38bdf8", accent: "#0284c7", vein: "#0f172a", dot: "#e0f2fe" },
  { main: "#fef08a", accent: "#fbcfe8", vein: "#701a75", dot: "#ffffff" },
] as const;

function drawNotchedPetal(
  ctx: CanvasRenderingContext2D,
  size: number,
  fill: string,
  veinColor?: string,
): void {
  const s = size;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.65);
  ctx.bezierCurveTo(-s * 0.68, s * 0.25, -s * 0.72, -s * 0.58, -s * 0.22, -s * 0.82);
  ctx.lineTo(0, -s * 0.52);
  ctx.lineTo(s * 0.22, -s * 0.82);
  ctx.bezierCurveTo(s * 0.72, -s * 0.58, s * 0.68, s * 0.25, 0, s * 0.65);
  ctx.closePath();
  ctx.fill();

  if (veinColor) {
    ctx.strokeStyle = veinColor;
    ctx.lineWidth = Math.max(0.45, s * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.45);
    ctx.lineTo(0, -s * 0.35);
    ctx.stroke();
  }
}

function drawSakuraBlossom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  isLight: boolean,
  alpha = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= alpha;

  const petalFill = isLight ? "#f9a8d4" : "#fbcfe8";
  const petalHighlight = isLight ? "#fce7f3" : "#fff1f2";
  const innerTint = isLight ? "#db2777" : "#f472b6";

  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -radius * 0.52);
    drawNotchedPetal(ctx, radius * 0.62, i % 2 === 0 ? petalFill : petalHighlight);
    ctx.restore();
  }

  ctx.fillStyle = innerTint;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.75)" : "rgba(253, 224, 71, 0.82)";
  ctx.fillStyle = isLight ? "#d97706" : "#fde047";
  ctx.lineWidth = 0.55;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.32;
    const len = radius * 0.42;
    const sx = Math.cos(a) * len;
    const sy = Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.65, radius * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSakuraBud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = isLight ? "#15803d" : "#4ade80";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.55, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLight ? "#ec4899" : "#f9a8d4";
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.95);
  ctx.quadraticCurveTo(size * 0.62, -size * 0.1, 0, size * 0.48);
  ctx.quadraticCurveTo(-size * 0.62, -size * 0.1, 0, -size * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpringLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = isLight ? "#22c55e" : "#86efac";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.42, -length * 0.34, length, 0);
  ctx.quadraticCurveTo(length * 0.42, length * 0.34, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(21, 128, 61, 0.65)" : "rgba(22, 101, 52, 0.55)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(length * 0.1, 0);
  ctx.lineTo(length * 0.85, 0);
  ctx.stroke();
  ctx.restore();
}

function evalQuad(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  u: number,
): { readonly x: number; readonly y: number; readonly ang: number } {
  const inv = 1 - u;
  const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
  const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
  const dx = 2 * inv * (cx - x0) + 2 * u * (x1 - cx);
  const dy = 2 * inv * (cy - y0) + 2 * u * (y1 - cy);
  return { x, y, ang: Math.atan2(dy, dx) };
}

interface BranchGeometry {
  readonly x0: number;
  readonly y0: number;
  readonly cx: number;
  readonly cy: number;
  readonly x1: number;
  readonly y1: number;
  readonly perchX: number;
  readonly perchY: number;
  readonly twig1X: number;
  readonly twig1Y: number;
  readonly twig2X: number;
  readonly twig2Y: number;
}

function computeBranchGeometry(
  side: "left" | "right",
  layout: SceneLayout,
  sway: number,
): BranchGeometry {
  const { capW, capPadX, capTopY, cornerRadius: r } = layout;
  const usableW = Math.max(120, capW - capPadX * 2);
  const span = clamp(usableW * 0.25, 72, 178);
  const dir = side === "left" ? 1 : -1;
  const swaySigned = sway * (side === "left" ? 1 : 0.88);

  const x0 = side === "left" ? capPadX : capW - capPadX;
  const y0 = capTopY + r - 3;
  const cx = x0 + dir * (r + span * 0.28) + swaySigned * 0.55;
  const cy = capTopY - (side === "left" ? 14 : 11) + swaySigned * 0.4;
  const x1 = x0 + dir * span + swaySigned * 1.45;
  const y1 = capTopY - (side === "left" ? 17 : 19) + swaySigned * 0.9;

  const pPerch = evalQuad(x0, y0, cx, cy, x1, y1, 0.72);
  const pTwig1 = evalQuad(x0, y0, cx, cy, x1, y1, 0.44);
  const pTwig2 = evalQuad(x0, y0, cx, cy, x1, y1, 0.68);

  return {
    x0,
    y0,
    cx,
    cy,
    x1,
    y1,
    perchX: pPerch.x,
    perchY: pPerch.y - 3,
    twig1X: pTwig1.x + dir * 22 + swaySigned * 0.8,
    twig1Y: pTwig1.y - 11 + swaySigned * 0.5,
    twig2X: pTwig2.x + dir * 18 + swaySigned * 1.1,
    twig2Y: pTwig2.y + 8 + swaySigned * 0.4,
  };
}

function drawTaperedBranch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  wStart: number,
  wEnd: number,
  color: string,
  highlight: string,
): void {
  const steps = 16;
  const upperX: number[] = [];
  const upperY: number[] = [];
  const lowerX: number[] = [];
  const lowerY: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const pt = evalQuad(x0, y0, cx, cy, x1, y1, u);
    const halfW = lerp(wStart, wEnd, u) * 0.5;
    const nx = -Math.sin(pt.ang);
    const ny = Math.cos(pt.ang);
    upperX.push(pt.x + nx * halfW);
    upperY.push(pt.y + ny * halfW);
    lowerX.push(pt.x - nx * halfW);
    lowerY.push(pt.y - ny * halfW);
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const px = upperX[i] ?? x0;
    const py = upperY[i] ?? y0;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = steps; i >= 0; i--) {
    ctx.lineTo(lowerX[i] ?? x0, lowerY[i] ?? y0);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = highlight;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy - 0.8, x1, y1);
  ctx.stroke();
}

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  tilt: number,
  flap: number,
  variant: 0 | 1 | 2,
  alpha: number,
): void {
  const palette = BUTTERFLY_PALETTES[variant];
  const wingOpen = 0.2 + 0.8 * clamp(flap, 0, 1);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(facing, 1);
  ctx.globalAlpha *= alpha;

  // Back wing (slightly darker & offset for depth)
  ctx.save();
  ctx.scale(0.85, wingOpen * 0.92);
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-5, -10, -13, -7, -10, -1);
  ctx.bezierCurveTo(-11, 5, -5, 7, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Front forewing + hindwing
  ctx.save();
  ctx.scale(1, wingOpen);
  ctx.fillStyle = palette.main;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.bezierCurveTo(-2, -11, -14, -10, -12, -2);
  ctx.bezierCurveTo(-9, 1, -4, 1, 1, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, 2, -10, 7, -6, 9);
  ctx.bezierCurveTo(-2, 10, 1, 5, 1, 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = palette.vein;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, -6);
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, -2);
  ctx.moveTo(0, 1);
  ctx.lineTo(-5, 6);
  ctx.stroke();

  ctx.fillStyle = palette.dot;
  ctx.beginPath();
  ctx.arc(-10, -5, 0.9, 0, Math.PI * 2);
  ctx.arc(-10.5, -2.5, 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body & curled antennae
  ctx.fillStyle = palette.vein;
  ctx.beginPath();
  ctx.ellipse(0.5, 0.5, 3.2, 1.1, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.vein;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(3, -0.2);
  ctx.quadraticCurveTo(5.5, -3.5, 7.2, -3.2);
  ctx.moveTo(3, 0.2);
  ctx.quadraticCurveTo(5.8, -1.8, 7.4, -1.2);
  ctx.stroke();

  ctx.restore();
}

function drawSongbird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  headLift: number,
  tailBob: number,
  wingSpread: number,
  beakOpen: number,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.globalAlpha *= alpha;

  const backColor = isLight ? "#78350f" : "#b45309";
  const wingColor = isLight ? "#57260b" : "#92400e";
  const bellyColor = isLight ? "#fef3c7" : "#fde68a";

  // Tiny legs
  ctx.strokeStyle = isLight ? "#78350f" : "#d97706";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1, 3.5);
  ctx.lineTo(-1.5, 7.2);
  ctx.moveTo(1.5, 3.5);
  ctx.lineTo(1.8, 7.2);
  ctx.stroke();

  // Fanned tail feathers
  ctx.save();
  ctx.translate(-5.5, 0.5);
  ctx.rotate(-0.28 + tailBob);
  ctx.fillStyle = wingColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-7.5, -2.5);
  ctx.lineTo(-6.8, 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Plump sparrow body
  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.ellipse(0, 1, 6.2, 4.4, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = backColor;
  ctx.beginPath();
  ctx.ellipse(-0.6, -0.2, 5.8, 3.5, -0.12, Math.PI * 0.95, Math.PI * 2.08);
  ctx.closePath();
  ctx.fill();

  // Wing (folded when perched, flapping in flight)
  ctx.save();
  ctx.translate(-0.8, -0.2);
  if (wingSpread > 0.05) {
    ctx.rotate(-0.4 - wingSpread * 0.9);
    ctx.fillStyle = wingColor;
    ctx.beginPath();
    ctx.ellipse(-2.5, -3.5 * wingSpread, 5.8, 2.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = wingColor;
    ctx.beginPath();
    ctx.ellipse(-1.2, 0.8, 4.4, 2.2, 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Head + beak
  ctx.save();
  ctx.translate(4.6, -2.8);
  ctx.rotate(-headLift * 0.35);

  ctx.fillStyle = backColor;
  ctx.beginPath();
  ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.arc(0.9, 1.0, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.moveTo(2.9, -0.6);
  ctx.lineTo(6.1, -0.4 - beakOpen * 1.1);
  ctx.lineTo(3.0, 0.4);
  ctx.closePath();
  ctx.fill();

  if (beakOpen > 0.1) {
    ctx.beginPath();
    ctx.moveTo(2.9, 0.3);
    ctx.lineTo(5.6, 0.9 + beakOpen * 0.9);
    ctx.lineTo(2.8, 1.0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(1.2, -0.7, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(1.45, -0.95, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawMusicalNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  color: string,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.05;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.ellipse(0, 0, 2.2, 1.6, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(1.8, -0.2);
  ctx.lineTo(1.8, -7.2);
  ctx.quadraticCurveTo(5.2, -6.2, 4.8, -3.4);
  ctx.stroke();
  ctx.restore();
}

function drawMeadowTulip(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  sway: number,
  petalColor: string,
  stemColor: string,
): void {
  const tipX = x + sway * 3.6;
  const tipY = baseY - height;
  const midX = x + sway * 1.25;
  const midY = baseY - height * 0.5;

  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = stemColor;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 1);
  ctx.quadraticCurveTo(x - 6.8, baseY - height * 0.44, x - 4.4 + sway, baseY - height * 0.68);
  ctx.quadraticCurveTo(x - 1.4, baseY - height * 0.32, x, baseY - 1);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, baseY - 1);
  ctx.quadraticCurveTo(x + 5.4, baseY - height * 0.34, x + 3.8 + sway * 0.8, baseY - height * 0.52);
  ctx.quadraticCurveTo(x + 1.2, baseY - height * 0.24, x, baseY - 1);
  ctx.fill();

  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(sway * 0.14);
  ctx.fillStyle = petalColor;
  ctx.beginPath();
  ctx.moveTo(-4.4, -5.0);
  ctx.quadraticCurveTo(-5.2, 2.6, 0, 3.0);
  ctx.quadraticCurveTo(5.2, 2.6, 4.4, -5.0);
  ctx.lineTo(1.5, -2.0);
  ctx.lineTo(0, -5.8);
  ctx.lineTo(-1.5, -2.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
  ctx.beginPath();
  ctx.ellipse(-1.4, -1.2, 1.0, 2.4, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMeadowDaisy(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  sway: number,
  isLight: boolean,
  stemColor: string,
): void {
  const tipX = x + sway * 3.0;
  const tipY = baseY - height;

  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 1.35;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + sway, baseY - height * 0.5, tipX, tipY);
  ctx.stroke();

  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.fillStyle = isLight ? "#ffffff" : "#f8fafc";
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 1.4, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isLight ? "#d97706" : "#f59e0b";
  ctx.beginPath();
  ctx.arc(0, 0, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBumblebee(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  tilt: number,
  wingPhase: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const flutter = Math.sin(wingPhase);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(facing, 1);
  ctx.globalAlpha *= alpha;

  // Rapidly fluttering pair of translucent wings
  const wingFill = isLight ? "rgba(224, 242, 254, 0.82)" : "rgba(255, 255, 255, 0.72)";
  const wingStroke = isLight ? "rgba(71, 85, 105, 0.42)" : "rgba(226, 232, 240, 0.52)";
  for (const wIdx of [0, 1] as const) {
    ctx.save();
    ctx.translate(-0.6 - wIdx * 1.4, -2.6);
    ctx.rotate(-0.45 - wIdx * 0.28 + flutter * (wIdx === 0 ? 0.55 : -0.45));
    ctx.fillStyle = wingFill;
    ctx.strokeStyle = wingStroke;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(-1.4, -3.2, 2.2, 4.1, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Tiny stinger nub
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.moveTo(-5.8, 0.3);
  ctx.lineTo(-7.4, 0.7);
  ctx.lineTo(-5.6, 1.3);
  ctx.closePath();
  ctx.fill();

  // Plump golden-yellow fuzzy body
  ctx.fillStyle = isLight ? "#eab308" : "#facc15";
  ctx.beginPath();
  ctx.ellipse(0, 0.4, 5.6, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft sunlit highlight along upper back
  ctx.fillStyle = isLight ? "rgba(254, 249, 195, 0.55)" : "rgba(254, 249, 195, 0.65)";
  ctx.beginPath();
  ctx.ellipse(0.4, -1.2, 3.4, 1.35, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Crisp rounded black-brown stripes clipped to body ellipse
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0.4, 5.5, 3.7, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#1c1917";
  ctx.fillRect(-4.1, -4, 1.65, 9);
  ctx.fillRect(-1.1, -4, 1.75, 9);
  ctx.fillRect(2.1, -4, 1.25, 9);
  ctx.restore();

  // Cute fuzzy head & bright eye
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.arc(4.8, -0.2, 2.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(5.5, -0.8, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Curled antennae
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 0.65;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6.1, -1.4);
  ctx.quadraticCurveTo(7.6, -3.5, 8.8, -3.1);
  ctx.moveTo(6.3, -0.9);
  ctx.quadraticCurveTo(8.0, -2.4, 9.1, -1.8);
  ctx.stroke();

  ctx.restore();
}

function drawDandelionSeed(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const stemColor = isLight ? "rgba(100, 116, 139, 0.72)" : "rgba(241, 245, 249, 0.8)";
  const fluffColor = isLight ? "rgba(71, 85, 105, 0.56)" : "rgba(255, 255, 255, 0.86)";
  const puffHighlight = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 251, 235, 0.92)";

  // Slender stem connecting seed pod to gossamer umbrella
  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 0.75;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 5.2);
  ctx.lineTo(0, -3.2);
  ctx.stroke();

  // Tiny warm-brown achene seed pod at base
  ctx.fillStyle = isLight ? "#92400e" : "#d97706";
  ctx.beginPath();
  ctx.ellipse(0, 5.8, 1.05, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radial gossamer umbrella tuft
  ctx.strokeStyle = fluffColor;
  ctx.lineWidth = 0.65;
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const u = i / (rays - 1);
    const ang = lerp(-Math.PI * 0.92, -Math.PI * 0.08, u);
    const len = 5.4 + Math.sin(u * Math.PI) * 1.8;
    const rx = Math.cos(ang) * len;
    const ry = -3.2 + Math.sin(ang) * len;
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.quadraticCurveTo(rx * 0.55, -3.2 + Math.sin(ang) * len * 0.75 - 0.8, rx, ry);
    ctx.stroke();

    ctx.fillStyle = puffHighlight;
    ctx.beginPath();
    ctx.arc(rx, ry, 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous soft knot at umbrella hub
  ctx.fillStyle = puffHighlight;
  ctx.beginPath();
  ctx.arc(0, -3.2, 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMotherDuck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  waddlePhase: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const rock = Math.sin(waddlePhase) * 0.09;
  const bob = Math.abs(Math.sin(waddlePhase)) * 1.4;
  const stride = Math.sin(waddlePhase) * 2.4;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(facing, 1);
  ctx.rotate(rock);
  ctx.globalAlpha *= alpha;

  const bodyMain = isLight ? "#92400e" : "#b45309";
  const bodyCream = isLight ? "#fef3c7" : "#fffbeb";
  const wingColor = isLight ? "#78350f" : "#92400e";
  const billColor = "#f59e0b";

  // Pattering orange webbed feet
  ctx.strokeStyle = "#ea580c";
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1.5, -2.5);
  ctx.lineTo(-1.5 + stride, 0.4);
  ctx.lineTo(0.8 + stride, 0.4);
  ctx.moveTo(1.8, -2.5);
  ctx.lineTo(1.8 - stride, 0.4);
  ctx.lineTo(4.0 - stride, 0.4);
  ctx.stroke();

  // Plump rounded body + upturned tail
  ctx.fillStyle = bodyMain;
  ctx.beginPath();
  ctx.ellipse(-0.5, -6.2, 7.6, 4.6, -0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-6.2, -6.5);
  ctx.lineTo(-10.5, -9.2);
  ctx.lineTo(-7.2, -4.6);
  ctx.closePath();
  ctx.fill();

  // Warm cream breast & folded wing
  ctx.fillStyle = bodyCream;
  ctx.beginPath();
  ctx.ellipse(3.6, -5.6, 3.8, 3.2, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = wingColor;
  ctx.beginPath();
  ctx.ellipse(-1.2, -6.2, 4.8, 2.5, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Neck & head
  ctx.fillStyle = bodyMain;
  ctx.beginPath();
  ctx.ellipse(5.5, -9.2, 2.3, 3.2, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bodyCream;
  ctx.beginPath();
  ctx.arc(6.6, -12.0, 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bodyMain;
  ctx.beginPath();
  ctx.arc(6.3, -12.3, 3.05, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();

  // Orange duck bill
  ctx.fillStyle = billColor;
  ctx.beginPath();
  ctx.ellipse(10.2, -11.5, 2.4, 1.1, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Bright dark eye + catchlight
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(7.4, -12.5, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(7.65, -12.75, 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDuckling(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  waddlePhase: number,
  hopBoost: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const rock = Math.sin(waddlePhase) * 0.14;
  const bob = Math.abs(Math.sin(waddlePhase)) * 1.3 + hopBoost;
  const stride = Math.sin(waddlePhase) * 1.6;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(facing, 1);
  ctx.rotate(rock);
  ctx.globalAlpha *= alpha;

  // Tiny pattering orange feet
  ctx.strokeStyle = "#ea580c";
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-0.8, -1.6);
  ctx.lineTo(-0.8 + stride, 0.4);
  ctx.moveTo(1.0, -1.6);
  ctx.lineTo(1.0 - stride, 0.4);
  ctx.stroke();

  // Fluffy yellow body & tiny tail tuft
  ctx.fillStyle = isLight ? "#facc15" : "#fde047";
  ctx.beginPath();
  ctx.ellipse(0, -3.8, 3.8, 2.7, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-3.2, -4.0);
  ctx.lineTo(-5.0, -5.6);
  ctx.lineTo(-3.4, -2.8);
  ctx.closePath();
  ctx.fill();

  // Warm tiny wing shade
  ctx.fillStyle = isLight ? "#eab308" : "#facc15";
  ctx.beginPath();
  ctx.ellipse(-0.4, -3.7, 2.1, 1.3, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Round fluffy head
  ctx.fillStyle = isLight ? "#facc15" : "#fde047";
  ctx.beginPath();
  ctx.arc(3.0, -6.5, 2.25, 0, Math.PI * 2);
  ctx.fill();

  // Tiny orange beak
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(4.9, -6.7);
  ctx.lineTo(6.9, -6.2);
  ctx.lineTo(4.8, -5.7);
  ctx.closePath();
  ctx.fill();

  // Tiny dark eye
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(3.7, -6.9, 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawOrigamiCrane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  scale: number,
  flapPhase: number,
  colorIdx: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const palettes = isLight ? ORIGAMI_CRANE_PALETTES_LIGHT : ORIGAMI_CRANE_PALETTES_DARK;
  const pal = palettes[colorIdx % palettes.length] ?? palettes[0];
  const flap = Math.sin(flapPhase);
  const nearTipY = -3.2 + flap * 9.5;
  const farTipY = -4.6 + flap * 7.8;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  ctx.globalAlpha = alpha;

  // Far folded wing (slightly darker shade for crisp 3D depth)
  ctx.fillStyle = pal.shade;
  ctx.beginPath();
  ctx.moveTo(-2.5, -1.2);
  ctx.lineTo(-8.5, farTipY - 2.2);
  ctx.lineTo(2.4, -1.6);
  ctx.closePath();
  ctx.fill();

  // Tail triangle rising cleanly aft
  ctx.fillStyle = pal.shade;
  ctx.beginPath();
  ctx.moveTo(-4.2, 0.4);
  ctx.lineTo(-11.5, -6.8);
  ctx.lineTo(-6.2, 1.4);
  ctx.closePath();
  ctx.fill();

  // Folded diamond body
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(-6.2, 1.4);
  ctx.lineTo(0.2, -2.4);
  ctx.lineTo(5.8, 0.2);
  ctx.lineTo(-0.5, 2.8);
  ctx.closePath();
  ctx.fill();

  // Slender folded neck + pointed origami beak
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(4.0, -0.4);
  ctx.lineTo(9.4, -5.6);
  ctx.lineTo(12.2, -4.4);
  ctx.lineTo(9.2, -3.5);
  ctx.lineTo(5.8, 0.5);
  ctx.closePath();
  ctx.fill();

  // Near geometric wing with diagonal fold crease
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(-3.6, 0.5);
  ctx.lineTo(-2.0, nearTipY);
  ctx.lineTo(3.8, -0.4);
  ctx.closePath();
  ctx.fill();

  // Crisp origami paper fold lines
  ctx.strokeStyle = pal.crease;
  ctx.lineWidth = 0.7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-6.2, 1.4);
  ctx.lineTo(5.8, 0.2);
  ctx.moveTo(-3.6, 0.5);
  ctx.lineTo(-2.0, nearTipY);
  ctx.lineTo(3.8, -0.4);
  ctx.moveTo(0.2, -2.4);
  ctx.lineTo(-0.5, 2.8);
  ctx.stroke();

  ctx.restore();
}

function drawMarginSakuraBough(
  ctx: CanvasRenderingContext2D,
  side: "left" | "right",
  bgW: number,
  bgH: number,
  marginW: number,
  sway: number,
  isLight: boolean,
): void {
  if (marginW < 40) return;

  const dir = side === "left" ? 1 : -1;
  const edgeX = side === "left" ? 0 : bgW;
  const reach = clamp(marginW * 0.72, 28, Math.min(marginW - 6, 94));
  const bushFill = isLight ? "rgba(74, 222, 128, 0.42)" : "rgba(21, 128, 61, 0.44)";
  const bushHighlight = isLight ? "rgba(187, 247, 208, 0.36)" : "rgba(52, 211, 153, 0.24)";
  const barkColor = isLight ? "rgba(92, 58, 49, 0.68)" : "rgba(116, 74, 64, 0.74)";
  const barkHighlight = isLight ? "rgba(146, 98, 84, 0.36)" : "rgba(196, 146, 132, 0.34)";

  ctx.save();

  // Softly silhouetted blossom bush hugging the outer hill edge
  const bushR = clamp(reach * 0.42, 16, 30);
  ctx.fillStyle = bushFill;
  ctx.beginPath();
  ctx.arc(edgeX + dir * (bushR * 0.35), bgH - 22, bushR, 0, Math.PI * 2);
  ctx.arc(edgeX + dir * (bushR * 0.95), bgH - 16, bushR * 0.74, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bushHighlight;
  ctx.beginPath();
  ctx.arc(edgeX + dir * (bushR * 0.45), bgH - 26, bushR * 0.68, Math.PI, Math.PI * 2);
  ctx.fill();

  // Graceful weeping sakura bough arching softly inward from outer margin
  const x0 = edgeX - dir * 3;
  const y0 = bgH - clamp(marginW * 0.56, 46, 76);
  const cx = edgeX + dir * (reach * 0.54) + sway * 1.1;
  const cy = y0 - 8 + sway * 0.5;
  const x1 = edgeX + dir * reach + sway * 2.4;
  const y1 = y0 + 16 + sway * 1.1;

  drawTaperedBranch(ctx, x0, y0, cx, cy, x1, y1, 4.4, 1.1, barkColor, barkHighlight);

  const pMid = evalQuad(x0, y0, cx, cy, x1, y1, 0.52);
  const dropX = pMid.x + dir * (reach * 0.14) + sway * 2.1;
  const dropY = pMid.y + 22 + sway * 0.8;
  drawTaperedBranch(
    ctx,
    pMid.x,
    pMid.y,
    pMid.x + dir * (reach * 0.12),
    pMid.y + 10,
    dropX,
    dropY,
    2.0,
    0.75,
    barkColor,
    barkHighlight,
  );

  const pUpper = evalQuad(x0, y0, cx, cy, x1, y1, 0.32);
  drawSpringLeaf(ctx, pUpper.x, pUpper.y, 8.5, dir === 1 ? -0.65 : -2.5, isLight);
  drawSpringLeaf(ctx, x1, y1, 8.0, dir === 1 ? 0.45 : 2.7, isLight);
  drawSpringLeaf(ctx, dropX, dropY, 7.2, dir === 1 ? 1.15 : 2.0, isLight);

  const boughBlossoms = [
    { u: 0.24, ox: 2, oy: -4, r: 5.2, rot: 0.25 },
    { u: 0.42, ox: -1, oy: 4, r: 4.8, rot: 0.9 },
    { u: 0.62, ox: 2, oy: -4, r: 5.8, rot: 0.5 },
    { u: 0.82, ox: 0, oy: 2, r: 5.4, rot: 1.15 },
    { u: 1.0, ox: 0, oy: 0, r: 5.0, rot: 0.35 },
  ] as const;

  for (const spec of boughBlossoms) {
    const pt = evalQuad(x0, y0, cx, cy, x1, y1, spec.u);
    drawSakuraBlossom(ctx, pt.x + spec.ox * dir, pt.y + spec.oy, spec.r, spec.rot, isLight, 0.92);
  }

  // Weeping twig blossoms + bush blossoms
  drawSakuraBlossom(ctx, (pMid.x + dropX) * 0.5, (pMid.y + dropY) * 0.5, 4.6, 0.8, isLight, 0.88);
  drawSakuraBlossom(ctx, dropX, dropY, 4.9, 0.2, isLight, 0.9);
  drawSakuraBud(ctx, dropX + dir * 2, dropY + 5, 3.3, dir * 1.4, isLight);
  drawSakuraBlossom(ctx, edgeX + dir * (bushR * 0.62), bgH - 29, 4.4, 0.6, isLight, 0.85);
  drawSakuraBlossom(ctx, edgeX + dir * (bushR * 1.1), bgH - 21, 3.9, 1.2, isLight, 0.8);

  ctx.restore();
}

export function createSpringScene(initCtx: SceneInitContext): ThemeScene {
  let petals: SakuraPetal[] = [];
  let pollen: PollenMote[] = [];
  let notes: MusicalNote[] = [];
  let beePollen: BeePollenSparkle[] = [];
  let activeEvent: SpringEvent | null = null;
  const bonusPack = createSpringBonusPack();
  let butterflyVariant: 0 | 1 | 2 = 0;
  const director = createEventDirector("spring", SPRING_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 16,
    maxInterval: 36,
  });

  const hasActiveEvent = (): boolean => activeEvent !== null || bonusPack.isActive();
  const clearActiveEvents = (): void => {
    activeEvent = null;
    bonusPack.clear();
  };

  const spawnBeePollenBurst = (x: number, y: number): void => {
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 8 + Math.random() * 14;
      beePollen.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 6,
        age: 0,
        maxAge: 0.75 + Math.random() * 0.45,
        size: 1.5 + Math.random() * 1.4,
      });
    }
  };

  const launchEvent = (requestedId: SpringEventId, layout: SceneLayout): void => {
    const canCap = layout.hasHost && layout.capW >= 180;
    const canBg = layout.bgW >= 120 && layout.bgH >= 60;
    if (!canCap && !canBg) return;

    clearActiveEvents();

    if (!isSpringNativeEventId(requestedId)) {
      bonusPack.launch(requestedId, layout);
      return;
    }

    let id: SpringNativeEventId = requestedId;
    if ((id === "butterfly" || id === "sparrow" || id === "bumblebee") && !canCap) {
      id = canBg ? "dandelion_flurry" : requestedId;
    }

    switch (id) {
      case "butterfly": {
        const variant = butterflyVariant;
        butterflyVariant = ((butterflyVariant + 1) % 3) as 0 | 1 | 2;
        const perchSide = Math.random() < 0.5 ? "left" : "right";
        activeEvent = {
          kind: "butterfly",
          elapsed: 0,
          duration: 7.8,
          side: perchSide === "left" ? -1 : 1,
          variant,
          perchSide,
        };
        break;
      }
      case "sparrow": {
        activeEvent = {
          kind: "sparrow",
          elapsed: 0,
          duration: 6.4,
          perchSide: Math.random() < 0.5 ? "left" : "right",
          notesSpawned: 0,
        };
        break;
      }
      case "bumblebee": {
        activeEvent = {
          kind: "bumblebee",
          elapsed: 0,
          duration: 8.4,
          startSide: Math.random() < 0.5 ? "left" : "right",
          pollenBurst1: false,
          pollenBurst2: false,
        };
        break;
      }
      case "dandelion_flurry": {
        const dir: -1 | 1 = Math.random() < 0.5 ? 1 : -1;
        const seeds: DandelionSeed[] = [];
        for (let i = 0; i < 14; i++) {
          const spread = i / 14;
          seeds.push({
            x:
              dir === 1
                ? -14 - spread * 95 - Math.random() * 35
                : layout.bgW + 14 + spread * 95 + Math.random() * 35,
            y: layout.bgH * (0.14 + Math.random() * 0.62),
            vx: dir * (36 + Math.random() * 30),
            vy: (Math.random() - 0.5) * 10 - 2,
            scale: 0.72 + Math.random() * 0.45,
            rot: (Math.random() - 0.5) * 0.8,
            vrot: (Math.random() - 0.5) * 0.9,
            phase: Math.random() * Math.PI * 2,
            delay: spread * 2.2 + Math.random() * 0.35,
          });
        }
        activeEvent = {
          kind: "dandelion_flurry",
          elapsed: 0,
          duration: 10.5,
          dir,
          seeds,
        };
        break;
      }
      case "ducklings": {
        const margins = getSideMargins(layout);
        let side: "left" | "right" | "full" = "full";
        if (margins.leftW >= 105 && margins.rightW >= 105) {
          side = Math.random() < 0.5 ? "left" : "right";
        } else if (margins.leftW >= 105) {
          side = "left";
        } else if (margins.rightW >= 105) {
          side = "right";
        }
        activeEvent = {
          kind: "ducklings",
          elapsed: 0,
          duration: side === "full" ? 10.5 : 8.6,
          dir: side === "right" ? -1 : side === "left" ? 1 : Math.random() < 0.5 ? 1 : -1,
          side,
        };
        break;
      }
      case "origami_cranes": {
        const dir: -1 | 1 = Math.random() < 0.5 ? 1 : -1;
        const count = Math.random() < 0.5 ? 4 : 5;
        const cranes: OrigamiCraneSpec[] = [
          { offsetX: 0, offsetY: 0, scale: 1.04, flapPhase: 0, colorIdx: 0 },
          { offsetX: -24, offsetY: -12, scale: 0.9, flapPhase: 0.9, colorIdx: 1 },
          { offsetX: -28, offsetY: 13, scale: 0.88, flapPhase: 1.7, colorIdx: 3 },
          { offsetX: -50, offsetY: -23, scale: 0.78, flapPhase: 2.5, colorIdx: 2 },
        ];
        if (count === 5) {
          cranes.push({ offsetX: -54, offsetY: 24, scale: 0.76, flapPhase: 3.3, colorIdx: 4 });
        }
        activeEvent = {
          kind: "origami_cranes",
          elapsed: 0,
          duration: 9.6,
          dir,
          baseYRatio: 0.22 + Math.random() * 0.22,
          cranes,
        };
        break;
      }
      case "rainbow_sunshower": {
        const drops: SunshowerDrop[] = [];
        for (let i = 0; i < 30; i++) {
          drops.push({
            xFrac: hash01(i * 17 + 3) * 1.15 - 0.08,
            startYFrac: hash01(i * 23 + 7),
            speed: 140 + hash01(i * 31 + 11) * 90,
            len: 11 + hash01(i * 41 + 13) * 10,
            phase: hash01(i * 53 + 19) * Math.PI * 2,
          });
        }
        activeEvent = {
          kind: "rainbow_sunshower",
          elapsed: 0,
          duration: 14.5,
          drops,
        };
        break;
      }
    }
  };

  const getDucklingTrack = (
    ev: DucklingsEvent,
    layout: SceneLayout,
  ): { readonly startX: number; readonly endX: number } => {
    const margins = getSideMargins(layout);
    if (ev.side === "left" && margins.leftW >= 80) {
      return ev.dir === 1
        ? { startX: -18, endX: margins.leftW + 42 }
        : { startX: margins.leftW + 42, endX: -18 };
    }
    if (ev.side === "right" && margins.rightW >= 80) {
      return ev.dir === 1
        ? { startX: margins.rightX - 42, endX: layout.bgW + 18 }
        : { startX: layout.bgW + 18, endX: margins.rightX - 42 };
    }
    return ev.dir === 1
      ? { startX: -20, endX: layout.bgW + 48 }
      : { startX: layout.bgW + 20, endX: -48 };
  };

  const getBumblebeePose = (
    ev: BumblebeeEvent,
    layout: SceneLayout,
    sway: number,
  ): {
    readonly x: number;
    readonly y: number;
    readonly facing: number;
    readonly tilt: number;
    readonly alpha: number;
    readonly hovering: boolean;
  } => {
    const firstSide = ev.startSide;
    const secondSide = firstSide === "left" ? "right" : "left";
    const b1 = computeBranchGeometry(firstSide, layout, sway);
    const b2 = computeBranchGeometry(secondSide, layout, sway);
    const p1x = b1.perchX;
    const p1y = b1.perchY - 5;
    const p2x = b2.perchX;
    const p2y = b2.perchY - 5;
    const t = ev.elapsed;
    const entryX = firstSide === "left" ? -14 : layout.capW + 14;
    const exitX = secondSide === "right" ? layout.capW + 16 : -16;

    if (t < 1.35) {
      const u = easeOutCubic(t / 1.35);
      const x = lerp(entryX, p1x, u);
      const y = lerp(8, p1y, u) + Math.sin(t * 7.5) * 3.5 * (1 - u);
      return {
        x,
        y,
        facing: p1x >= entryX ? 1 : -1,
        tilt: Math.sin(t * 6) * 0.14,
        alpha: smoothstep(0, 0.25, u),
        hovering: false,
      };
    }
    if (t < 2.65) {
      const ht = t - 1.35;
      return {
        x: p1x + Math.sin(ht * 5.2) * 3.2,
        y: p1y - 2 + Math.cos(ht * 7.4) * 2.1,
        facing: firstSide === "left" ? 1 : -1,
        tilt: Math.sin(ht * 5) * 0.1,
        alpha: 1,
        hovering: true,
      };
    }
    if (t < 5.75) {
      // Gentle bobbing figure-8 path between the two blossom clusters
      const u = easeInOutCubic((t - 2.65) / 3.1);
      const baseX = lerp(p1x, p2x, u);
      const baseY = lerp(p1y, p2y, u);
      const fig8X = Math.sin(u * Math.PI * 2) * 14 * Math.sin(u * Math.PI);
      const fig8Y = Math.sin(u * Math.PI * 4) * 7.5 - Math.sin(u * Math.PI) * 7;
      const x = baseX + fig8X;
      const y = baseY + fig8Y;
      const vx = p2x - p1x + Math.cos(u * Math.PI * 2) * 24;
      return {
        x,
        y,
        facing: vx >= 0 ? 1 : -1,
        tilt: clamp(Math.cos(u * Math.PI * 4) * 0.16, -0.22, 0.22),
        alpha: 1,
        hovering: false,
      };
    }
    if (t < 7.05) {
      const ht = t - 5.75;
      return {
        x: p2x + Math.sin(ht * 5.4) * 3.0,
        y: p2y - 2 + Math.cos(ht * 7.8) * 2.0,
        facing: secondSide === "right" ? -1 : 1,
        tilt: Math.sin(ht * 5) * 0.1,
        alpha: 1,
        hovering: true,
      };
    }
    const u = easeInOutCubic((t - 7.05) / (ev.duration - 7.05));
    const x = lerp(p2x, exitX, u);
    const y = lerp(p2y, 2, u) - Math.sin(u * Math.PI) * 9;
    return {
      x,
      y,
      facing: exitX >= p2x ? 1 : -1,
      tilt: -0.15 * (exitX >= p2x ? 1 : -1),
      alpha: 1 - smoothstep(0.68, 1, u),
      hovering: false,
    };
  };

  const drawDucklingParade = (
    ctx: CanvasRenderingContext2D,
    ev: DucklingsEvent,
    layout: SceneLayout,
    isLight: boolean,
    hillYAtU: (u: number) => number,
  ): void => {
    const track = getDucklingTrack(ev, layout);
    const u = clamp(ev.elapsed / ev.duration, 0, 1);
    const leadX = lerp(track.startX, track.endX, u);
    const edgeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.92, 1, u));
    if (edgeAlpha <= 0.01) return;

    const leadHillY = hillYAtU(clamp(leadX / Math.max(1, layout.bgW), 0, 1)) + 3.5;
    drawMotherDuck(ctx, leadX, leadHillY, ev.dir, ev.elapsed * 10.5, isLight, edgeAlpha * 0.94);

    const offsets = [16.5, 29.5, 42] as const;
    for (let i = 0; i < offsets.length; i++) {
      const off = offsets[i] ?? 18;
      const dx = leadX - ev.dir * off;
      const du = clamp(dx / Math.max(1, layout.bgW), 0, 1);
      const dy = hillYAtU(du) + 4.2;
      const phase = ev.elapsed * 12.2 - (i + 1) * 1.15;
      const happyHop =
        i === 1 ? Math.pow(Math.max(0, Math.sin(ev.elapsed * 2.1 + 0.5)), 8) * 3.8 : 0;
      drawDuckling(ctx, dx, dy, ev.dir, phase, happyHop, isLight, edgeAlpha * 0.94);
    }
  };

  const spawnPetal = (bgW: number, bgH: number, randomY: boolean): SakuraPetal => {
    const depth = 0.25 + Math.random() * 0.95;
    return {
      x: randomY ? Math.random() * bgW : Math.random() * (bgW + 120) - 90,
      y: randomY ? Math.random() * bgH : -14 - Math.random() * 26,
      size: 3.4 + depth * 3.8,
      vx: 0.34 + depth * 0.54,
      vy: 0.42 + depth * 0.52,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.04,
      flip: Math.random() * Math.PI * 2,
      vflip: 0.03 + Math.random() * 0.045,
      phase: Math.random() * Math.PI * 2,
      colorIdx: Math.floor(Math.random() * PETAL_COLORS_DARK.length),
      alpha: clamp((0.52 + depth * 0.36) * initCtx.alphaBoost, 0.2, 0.96),
    };
  };

  const spawnPollen = (bgW: number, bgH: number, randomY: boolean): PollenMote => ({
    x: Math.random() * bgW,
    y: randomY ? Math.random() * bgH : bgH + 8,
    r: 0.9 + Math.random() * 1.15,
    vx: 0.1 + Math.random() * 0.22,
    vy: -(0.12 + Math.random() * 0.22),
    phase: Math.random() * Math.PI * 2,
    alpha: clamp((0.3 + Math.random() * 0.4) * initCtx.alphaBoost, 0.15, 0.85),
  });

  const seedParticles = (layout: SceneLayout): void => {
    const petalCount = Math.max(10, Math.round(38 * initCtx.tuning.density));
    const pollenCount = Math.max(5, Math.round(18 * initCtx.tuning.density));
    petals = [];
    pollen = [];
    for (let i = 0; i < petalCount; i++) {
      petals.push(spawnPetal(layout.bgW, layout.bgH, true));
    }
    for (let i = 0; i < pollenCount; i++) {
      pollen.push(spawnPollen(layout.bgW, layout.bgH, true));
    }
  };

  const drawSakuraBranchSet = (
    ctx: CanvasRenderingContext2D,
    side: "left" | "right",
    layout: SceneLayout,
    sway: number,
    isLight: boolean,
  ): void => {
    const g = computeBranchGeometry(side, layout, sway);
    const dir = side === "left" ? 1 : -1;
    const barkMain = isLight ? "#5c3a31" : "#5b3730";
    const barkHighlight = isLight ? "rgba(120, 74, 62, 0.55)" : "rgba(180, 128, 114, 0.42)";

    drawTaperedBranch(ctx, g.x0, g.y0, g.cx, g.cy, g.x1, g.y1, 5.2, 1.4, barkMain, barkHighlight);

    const p1 = evalQuad(g.x0, g.y0, g.cx, g.cy, g.x1, g.y1, 0.44);
    drawTaperedBranch(
      ctx,
      p1.x,
      p1.y,
      (p1.x + g.twig1X) * 0.5,
      p1.y - 7,
      g.twig1X,
      g.twig1Y,
      2.4,
      0.85,
      barkMain,
      barkHighlight,
    );

    const p2 = evalQuad(g.x0, g.y0, g.cx, g.cy, g.x1, g.y1, 0.68);
    drawTaperedBranch(
      ctx,
      p2.x,
      p2.y,
      (p2.x + g.twig2X) * 0.5,
      p2.y + 4,
      g.twig2X,
      g.twig2Y,
      2.0,
      0.75,
      barkMain,
      barkHighlight,
    );

    // Young spring-green leaves sprouting near base & tips
    const pBase = evalQuad(g.x0, g.y0, g.cx, g.cy, g.x1, g.y1, 0.28);
    drawSpringLeaf(ctx, pBase.x, pBase.y, 10, dir === 1 ? -0.95 : -2.2, isLight);
    drawSpringLeaf(ctx, g.twig1X, g.twig1Y, 9.5, dir === 1 ? -0.45 : -2.7, isLight);
    drawSpringLeaf(ctx, g.x1, g.y1, 9, dir === 1 ? -0.22 : -2.92, isLight);
    drawSpringLeaf(ctx, g.twig2X, g.twig2Y, 8.2, dir === 1 ? 0.35 : 2.8, isLight);

    // Unopened pink buds
    drawSakuraBud(ctx, g.twig1X + dir * 4, g.twig1Y - 2, 4.2, dir * 0.6, isLight);
    drawSakuraBud(ctx, g.twig2X + dir * 3, g.twig2Y + 1, 3.8, dir * 1.2, isLight);

    // Layered 5-petal sakura blossoms along the branch
    const blossomSpecs =
      side === "left"
        ? ([
            { u: 0.22, ox: 3, oy: -4, r: 5.4, rot: 0.2 },
            { u: 0.38, ox: -2, oy: 4, r: 4.8, rot: 0.9 },
            { u: 0.55, ox: 2, oy: -5, r: 6.4, rot: 0.45 },
            { u: 0.72, ox: 0, oy: -2, r: 6.8, rot: 1.1 },
            { u: 0.88, ox: 2, oy: -4, r: 5.2, rot: 0.15 },
            { u: 1.0, ox: 0, oy: 0, r: 5.8, rot: 0.7 },
          ] as const)
        : ([
            { u: 0.24, ox: -3, oy: -3, r: 5.2, rot: 0.5 },
            { u: 0.42, ox: 2, oy: 4, r: 5.0, rot: 1.3 },
            { u: 0.58, ox: -1, oy: -5, r: 6.5, rot: 0.8 },
            { u: 0.74, ox: 0, oy: -2, r: 6.2, rot: 0.2 },
            { u: 0.9, ox: -2, oy: -3, r: 5.5, rot: 1.0 },
            { u: 1.0, ox: 0, oy: 0, r: 5.6, rot: 0.4 },
          ] as const);

    for (const spec of blossomSpecs) {
      const pt = evalQuad(g.x0, g.y0, g.cx, g.cy, g.x1, g.y1, spec.u);
      drawSakuraBlossom(ctx, pt.x + spec.ox, pt.y + spec.oy, spec.r, spec.rot, isLight);
    }

    drawSakuraBlossom(ctx, g.twig1X - dir * 3, g.twig1Y + 1, 5.1, 0.35, isLight);
    drawSakuraBlossom(ctx, g.twig2X - dir * 2, g.twig2Y - 1, 4.7, 0.95, isLight);
  };

  return {
    id: "spring",
    animatedCap: true,
    animatedGround: true,

    init(layout) {
      seedParticles(layout);
    },

    triggerRandomEvent(layout) {
      const nextId = director.pickNow(true);
      launchEvent(nextId, layout);
    },

    onResize(layout) {
      for (const p of petals) {
        if (p.x > layout.bgW + 40) p.x = Math.random() * layout.bgW;
        if (p.y > layout.bgH + 40) p.y = Math.random() * layout.bgH;
      }
      for (const m of pollen) {
        if (m.x > layout.bgW + 20) m.x = Math.random() * layout.bgW;
        if (m.y > layout.bgH + 20) m.y = Math.random() * layout.bgH;
      }
    },

    update(state) {
      if (state.reducedMotion) return;
      const { dtSeconds, dtScale, time, layout } = state;
      const breeze = Math.sin(time * 0.55) * 0.35 + Math.cos(time * 1.15) * 0.14;

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        if (!p) continue;
        p.x += (p.vx + breeze + Math.sin(time * 1.4 + p.phase) * 0.34) * dtScale;
        p.y += (p.vy + Math.sin(time * 1.1 + p.phase) * 0.1) * dtScale;
        p.rot += p.vrot * dtScale;
        p.flip += p.vflip * dtScale;

        if (p.y > layout.bgH + 18 || p.x > layout.bgW + 36) {
          petals[i] = spawnPetal(layout.bgW, layout.bgH, false);
        }
      }

      for (let i = 0; i < pollen.length; i++) {
        const m = pollen[i];
        if (!m) continue;
        m.x += (m.vx + Math.sin(time * 0.8 + m.phase) * 0.16) * dtScale;
        m.y += m.vy * dtScale;
        if (m.y < -10 || m.x > layout.bgW + 16) {
          pollen[i] = spawnPollen(layout.bgW, layout.bgH, false);
        }
      }

      // Advance floating musical notes emitted by songbird
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        if (!n) continue;
        n.age += dtSeconds;
        n.x += (n.vx + Math.sin(n.age * 4 + n.phase) * 5.5) * dtSeconds;
        n.y += n.vy * dtSeconds;
        if (n.age >= n.maxAge) {
          notes.splice(i, 1);
        }
      }

      // Advance golden pollen sparkles puffed by bumblebee
      for (let i = beePollen.length - 1; i >= 0; i--) {
        const sp = beePollen[i];
        if (!sp) continue;
        sp.age += dtSeconds;
        sp.x += sp.vx * dtSeconds;
        sp.y += sp.vy * dtSeconds;
        sp.vy += 12 * dtSeconds;
        if (sp.age >= sp.maxAge) {
          beePollen.splice(i, 1);
        }
      }

      // Advance rarity-tiered spring event director
      if (activeEvent) {
        activeEvent.elapsed += dtSeconds;

        if (activeEvent.kind === "sparrow") {
          const sway = Math.sin(time * 0.95) * 2.1;
          const branch = computeBranchGeometry(activeEvent.perchSide, layout, sway);
          const dir = activeEvent.perchSide === "left" ? 1 : -1;
          const birdX = branch.perchX + dir * 10;
          const birdY = branch.perchY - 6;

          if (activeEvent.elapsed >= 2.6 && activeEvent.notesSpawned === 0) {
            activeEvent.notesSpawned = 1;
            notes.push({
              x: birdX + dir * 6,
              y: birdY - 6,
              vx: dir * 6,
              vy: -13,
              age: 0,
              maxAge: 2.1,
              phase: 0,
            });
          } else if (activeEvent.elapsed >= 3.55 && activeEvent.notesSpawned === 1) {
            activeEvent.notesSpawned = 2;
            notes.push({
              x: birdX + dir * 7,
              y: birdY - 7,
              vx: dir * 8,
              vy: -15,
              age: 0,
              maxAge: 2.1,
              phase: 1.8,
            });
          }
        } else if (activeEvent.kind === "bumblebee") {
          const sway = Math.sin(time * 0.95) * 2.1;
          if (!activeEvent.pollenBurst1 && activeEvent.elapsed >= 1.95) {
            activeEvent.pollenBurst1 = true;
            const b1 = computeBranchGeometry(activeEvent.startSide, layout, sway);
            spawnBeePollenBurst(b1.perchX, b1.perchY - 4);
          }
          if (!activeEvent.pollenBurst2 && activeEvent.elapsed >= 6.35) {
            activeEvent.pollenBurst2 = true;
            const secondSide = activeEvent.startSide === "left" ? "right" : "left";
            const b2 = computeBranchGeometry(secondSide, layout, sway);
            spawnBeePollenBurst(b2.perchX, b2.perchY - 4);
          }
        } else if (activeEvent.kind === "dandelion_flurry") {
          for (const seed of activeEvent.seeds) {
            if (activeEvent.elapsed < seed.delay) continue;
            seed.x += (seed.vx + Math.sin(time * 1.4 + seed.phase) * 14) * dtSeconds;
            seed.y += (seed.vy + Math.cos(time * 1.2 + seed.phase) * 9) * dtSeconds;
            seed.rot += seed.vrot * dtSeconds;
          }
        }

        if (activeEvent.elapsed >= activeEvent.duration) {
          activeEvent = null;
        }
      } else if (bonusPack.isActive()) {
        bonusPack.update(state);
      } else if (!hasActiveEvent() && layout.bgW > 120) {
        const nextId = director.tick(dtSeconds);
        if (nextId !== null) {
          launchEvent(nextId, layout);
        }
      }
    },

    drawBg(ctx, state) {
      const { layout, isLight, time, reducedMotion, alphaBoost } = state;
      const { bgW, bgH } = layout;
      const palette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;
      const veinColor = isLight ? "rgba(190, 24, 93, 0.26)" : "rgba(244, 114, 182, 0.3)";

      // Mythic event: Spring Sunshower & Pastel Rainbow Arch (behind particles & composer)
      if (activeEvent?.kind === "rainbow_sunshower" && !reducedMotion && bgW > 80 && bgH > 50) {
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;

        // 1. Pastel 7-band rainbow arch (blooms 2.4s -> 4.4s, lingers ~10s, fades 12.0s -> 14.5s)
        const bloomIn = smoothstep(2.4, 4.5, t);
        const fadeOut = 1 - smoothstep(11.8, dur, t);
        const archStrength = bloomIn * fadeOut;
        if (archStrength > 0.005) {
          const cx = bgW * 0.5;
          const baseRadius = clamp(Math.min(bgW * 0.44, bgH * 0.86), 88, Math.max(120, bgW * 0.48));
          const cy = bgH + baseRadius * 0.14;
          const bandW = clamp(baseRadius * 0.036, 4.2, 8.5);
          const sweepEnd = lerp(Math.PI * 1.06, Math.PI * 1.94, easeOutCubic(bloomIn));
          const baseBandAlpha = (isLight ? 0.24 : 0.21) * clamp(alphaBoost, 1, 1.35) * archStrength;

          ctx.save();
          ctx.lineCap = "round";
          for (let i = 0; i < RAINBOW_BANDS.length; i++) {
            const color = RAINBOW_BANDS[i];
            if (!color) continue;
            const rad = baseRadius - i * (bandW * 0.88);
            if (rad <= 20) continue;
            const shimmer = 0.88 + 0.12 * Math.sin(time * 1.3 + i * 0.65);

            // Soft outer halo stroke + crisp pastel ribbon core
            ctx.strokeStyle = color;
            ctx.globalAlpha = baseBandAlpha * 0.38 * shimmer;
            ctx.lineWidth = bandW * 2.1;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, Math.PI * 1.06, sweepEnd);
            ctx.stroke();

            ctx.globalAlpha = baseBandAlpha * shimmer;
            ctx.lineWidth = bandW;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, Math.PI * 1.06, sweepEnd);
            ctx.stroke();
          }

          // Delicate prismatic sparkles twinkling near the rainbow crest
          const sparkleColor = isLight ? "#fef08a" : "#ffffff";
          for (let i = 0; i < 6; i++) {
            const a = lerp(Math.PI * 1.18, Math.PI * 1.82, i / 5);
            if (a > sweepEnd) continue;
            const rSp = baseRadius - (i % 4) * bandW;
            const sx = cx + Math.cos(a) * rSp;
            const sy = cy + Math.sin(a) * rSp;
            const tw = Math.pow(Math.max(0, Math.sin(time * 2.6 + i * 1.7)), 3);
            if (tw > 0.08 && sy > 6 && sy < bgH - 12) {
              ctx.fillStyle = sparkleColor;
              ctx.globalAlpha = archStrength * tw * 0.72 * verticalFade(sy, bgH);
              drawSparkleStar(ctx, sx, sy, 3.2 + (i % 2) * 1.1, time * 0.5 + i);
            }
          }
          ctx.restore();
        }

        // 2. Sparkling diagonal sunlit raindrops (0s -> 3.4s)
        const rainEnv = smoothstep(0, 0.45, t) * (1 - smoothstep(2.6, 3.45, t));
        if (rainEnv > 0.01) {
          ctx.save();
          ctx.lineCap = "round";
          const dropRgb = isLight ? "14, 165, 233" : "224, 242, 254";
          const glintColor = isLight ? "#f59e0b" : "#fef08a";
          for (let i = 0; i < activeEvent.drops.length; i++) {
            const drop = activeEvent.drops[i];
            if (!drop) continue;
            const travel = t * drop.speed;
            const y = ((drop.startYFrac * (bgH + 40) + travel) % (bgH + 40)) - 20;
            const x =
              drop.xFrac * bgW +
              travel * 0.24 -
              Math.floor((drop.startYFrac * (bgH + 40) + travel) / (bgH + 40)) * (bgH + 40) * 0.24;
            const fade = verticalFade(y, bgH) * rainEnv;
            if (fade <= 0.01) continue;

            ctx.strokeStyle = `rgba(${dropRgb}, ${(fade * (isLight ? 0.52 : 0.48) * alphaBoost).toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + drop.len * 0.24, y + drop.len);
            ctx.stroke();

            const glint = Math.pow(Math.max(0, Math.sin(time * 6 + drop.phase)), 6);
            if (glint > 0.25) {
              ctx.fillStyle = glintColor;
              ctx.globalAlpha = fade * glint * 0.8;
              drawSparkleStar(ctx, x + drop.len * 0.12, y + drop.len * 0.5, 2.3);
              ctx.globalAlpha = 1;
            }
          }
          ctx.restore();
        }
      }

      // Warm sunlit pollen motes
      const pollenColor = isLight ? "#f59e0b" : "#fef08a";
      for (const m of pollen) {
        const fade = verticalFade(m.y, layout.bgH);
        const pulse = 0.55 + 0.45 * Math.sin(time * 2.2 + m.phase);
        drawSoftGlow(ctx, m.x, m.y, m.r, m.r * 3.2, pollenColor, m.alpha * fade * pulse * 0.72);
      }

      // Falling notched sakura petals with 3D flip tumble
      for (const p of petals) {
        const fade = verticalFade(p.y, layout.bgH);
        const alpha = p.alpha * fade;
        if (alpha <= 0.01) continue;
        const color = palette[p.colorIdx % palette.length] ?? "#f9a8d4";
        const flipScale = 0.24 + 0.76 * Math.abs(Math.cos(p.flip));

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, flipScale);
        ctx.globalAlpha = alpha;
        drawNotchedPetal(ctx, p.size, color, veinColor);
        ctx.restore();
      }

      // Uncommon event: Dandelion Seed Flurry
      if (activeEvent?.kind === "dandelion_flurry" && !reducedMotion) {
        const globalEnv =
          smoothstep(0, 0.5, activeEvent.elapsed) *
          (1 - smoothstep(activeEvent.duration - 1.2, activeEvent.duration, activeEvent.elapsed));
        for (const seed of activeEvent.seeds) {
          if (activeEvent.elapsed < seed.delay) continue;
          if (seed.x < -24 || seed.x > bgW + 24) continue;
          const seedIn = smoothstep(seed.delay, seed.delay + 0.5, activeEvent.elapsed);
          const fade = verticalFade(seed.y, bgH) * globalEnv * seedIn;
          drawDandelionSeed(
            ctx,
            seed.x,
            seed.y,
            seed.scale,
            seed.rot,
            isLight,
            clamp(fade * 0.9 * alphaBoost, 0, 0.96),
          );
        }
      }

      // Rare event: Origami Paper Crane Flock
      if (activeEvent?.kind === "origami_cranes" && !reducedMotion) {
        const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
        const startX = activeEvent.dir === 1 ? -40 : bgW + 40;
        const endX = activeEvent.dir === 1 ? bgW + 90 : -90;
        const leadX = lerp(startX, endX, u);
        const leadY = bgH * activeEvent.baseYRatio + Math.sin(u * Math.PI * 2.2) * 14;
        const edgeAlpha = smoothstep(0, 0.09, u) * (1 - smoothstep(0.88, 1, u));

        for (const crane of activeEvent.cranes) {
          const cx = leadX + activeEvent.dir * crane.offsetX;
          const cy =
            leadY + crane.offsetY + Math.sin(activeEvent.elapsed * 1.4 + crane.flapPhase) * 3;
          const fade = verticalFade(cy, bgH) * edgeAlpha;
          drawOrigamiCrane(
            ctx,
            cx,
            cy,
            activeEvent.dir,
            crane.scale,
            activeEvent.elapsed * 4.2 + crane.flapPhase,
            crane.colorIdx,
            isLight,
            clamp(fade * 0.92 * alphaBoost, 0, 0.96),
          );
        }
      }

      // Fallback draw for ducklings when ground diorama is toggled off
      if (activeEvent?.kind === "ducklings" && !reducedMotion && !state.tuning.showGround) {
        drawDucklingParade(ctx, activeEvent, layout, isLight, () => bgH - 6);
      }

      bonusPack.drawBg(ctx, state);
    },

    drawGround(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { bgW, bgH } = layout;
      if (bgW < 20 || bgH < 20) return;

      const sway = reducedMotion ? 0 : Math.sin(time * 1.15);
      const margins = getSideMargins(layout);

      const backHillY = (u: number): number => {
        const sideLift = Math.pow(Math.cos(u * Math.PI), 2) * 29;
        return bgH - 12 - sideLift - Math.sin(u * Math.PI * 3 + 0.5) * 4.5;
      };
      const frontHillY = (u: number): number => {
        const sideLift = Math.pow(Math.cos(u * Math.PI), 2) * 20;
        return bgH - 7 - sideLift - Math.cos(u * Math.PI * 4) * 2.8;
      };

      // Silhouetted blossom bushes & weeping sakura boughs peeking from outer margins
      drawMarginSakuraBough(ctx, "left", bgW, bgH, margins.leftW, sway, isLight);
      drawMarginSakuraBough(ctx, "right", bgW, bgH, margins.rightW, sway * 0.92 + 0.25, isLight);

      // Back rolling sage-spring meadow hill (tall on outer margins, gentle center)
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        ctx.lineTo(u * bgW, backHillY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      const backGrad = ctx.createLinearGradient(0, bgH - 46, 0, bgH + 2);
      if (isLight) {
        backGrad.addColorStop(0, "rgba(110, 231, 183, 0.54)");
        backGrad.addColorStop(1, "rgba(52, 211, 153, 0.34)");
      } else {
        backGrad.addColorStop(0, "rgba(52, 211, 153, 0.36)");
        backGrad.addColorStop(1, "rgba(16, 185, 129, 0.18)");
      }
      ctx.fillStyle = backGrad;
      ctx.fill();

      // Soft crest highlight along back hill
      ctx.strokeStyle = isLight ? "rgba(236, 253, 245, 0.45)" : "rgba(167, 243, 208, 0.26)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        const x = u * bgW;
        const y = backHillY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Front richer meadow bank
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        ctx.lineTo(u * bgW, frontHillY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      const frontGrad = ctx.createLinearGradient(0, bgH - 32, 0, bgH + 2);
      if (isLight) {
        frontGrad.addColorStop(0, "rgba(74, 222, 128, 0.64)");
        frontGrad.addColorStop(1, "rgba(22, 163, 74, 0.44)");
      } else {
        frontGrad.addColorStop(0, "rgba(34, 197, 94, 0.44)");
        frontGrad.addColorStop(1, "rgba(21, 128, 61, 0.28)");
      }
      ctx.fillStyle = frontGrad;
      ctx.fill();

      ctx.strokeStyle = isLight ? "rgba(187, 247, 208, 0.48)" : "rgba(134, 239, 172, 0.30)";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        const x = u * bgW;
        const y = frontHillY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Side-margin grass tufts, taller tulips & white daisies rooted on the lifted hill
      const stemColor = isLight ? "rgba(21, 128, 61, 0.86)" : "rgba(74, 222, 128, 0.82)";
      const grassColor = isLight ? "rgba(22, 163, 74, 0.62)" : "rgba(110, 231, 183, 0.52)";
      const tulipColors = isLight
        ? (["#f43f5e", "#ec4899", "#f59e0b", "#fb7185"] as const)
        : (["#fb7185", "#f9a8d4", "#fde047", "#f472b6"] as const);

      const drawMarginFlora = (startX: number, width: number, seedBase: number): void => {
        if (width < 26) return;

        // Soft swaying meadow grass blades
        const tuftCount = clamp(Math.floor(width / 28), 2, 6);
        ctx.strokeStyle = grassColor;
        ctx.lineWidth = 1.15;
        ctx.lineCap = "round";
        for (let i = 0; i < tuftCount; i++) {
          const tx = startX + ((i + 0.5) / tuftCount) * width;
          const hillY = frontHillY(clamp(tx / bgW, 0, 1));
          const ty = hillY + 4 + hash01(seedBase + i * 5) * 6;
          for (let b = -1; b <= 1; b++) {
            const bh = 11 + hash01(seedBase + i * 11 + b) * 7;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.quadraticCurveTo(
              tx + b * 2.5 + sway * 1.4,
              ty - bh * 0.55,
              tx + b * 5.2 + sway * 2.4,
              ty - bh,
            );
            ctx.stroke();
          }
        }

        // Larger, clearer tulips & daisies
        const flowerCount = clamp(Math.floor(width / 26), 2, 7);
        for (let i = 0; i < flowerCount; i++) {
          const frac = (i + 0.5) / flowerCount;
          const fx = startX + frac * width + (hash01(seedBase + i * 7) - 0.5) * 9;
          const hillY = frontHillY(clamp(fx / bgW, 0, 1));
          const baseY = hillY + 2 + hash01(seedBase + i * 13) * 8;
          const h = 18 + hash01(seedBase + i * 19) * 16;
          const localSway = sway * (0.75 + hash01(seedBase + i * 23) * 0.5);
          if (i % 2 === 0) {
            const col = tulipColors[i % tulipColors.length] ?? "#fb7185";
            drawMeadowTulip(ctx, fx, baseY, h, localSway, col, stemColor);
          } else {
            drawMeadowDaisy(ctx, fx, baseY, h * 0.88, localSway * 1.1, isLight, stemColor);
          }
        }
      };

      drawMarginFlora(6, Math.max(0, margins.leftW - 14), 101);
      drawMarginFlora(margins.rightX + 8, Math.max(0, margins.rightW - 14), 211);

      // Uncommon event: Waddling Duckling Parade along the front meadow hill
      if (activeEvent?.kind === "ducklings" && !reducedMotion) {
        drawDucklingParade(ctx, activeEvent, layout, isLight, frontHillY);
      }

      // Scattered fallen sakura petals resting along the meadow hills
      const petalPalette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;
      for (let i = 0; i < 16; i++) {
        const isLeft = i < 8;
        const px = isLeft
          ? hash01(i + 5) * Math.max(bgW * 0.28, margins.leftW)
          : bgW - hash01(i + 29) * Math.max(bgW * 0.28, margins.rightW);
        const hillY = frontHillY(clamp(px / bgW, 0, 1));
        const py = clamp(hillY + 3 + hash01(i + 47) * 12, hillY + 1, bgH - 2);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(hash01(i + 71) * Math.PI);
        ctx.scale(1, 0.55);
        ctx.globalAlpha = isLight ? 0.72 : 0.62;
        drawNotchedPetal(
          ctx,
          3.9 + hash01(i + 83) * 1.8,
          petalPalette[i % petalPalette.length] ?? "#f9a8d4",
        );
        ctx.restore();
      }
    },

    drawCap(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { capW, capPadX, cornerRadius: r } = layout;
      if (capW < 80) return;

      const sway = reducedMotion ? 0 : Math.sin(time * 0.95) * 2.1;

      // Delicate fallen petals resting along center rim & shoulders
      const petalPalette = isLight ? PETAL_COLORS_LIGHT : PETAL_COLORS_DARK;
      const flatStart = capPadX + r + 14;
      const flatEnd = capW - capPadX - r - 14;
      const flatSpan = Math.max(20, flatEnd - flatStart);
      for (let i = 0; i < 11; i++) {
        const u = 0.14 + (i / 10) * 0.72 + (hash01(i * 11 + 3) - 0.5) * 0.04;
        const px = flatStart + clamp(u, 0.02, 0.98) * flatSpan;
        const py = composerTopYAtX(px, layout) - 1.2 + (i % 3) * 0.8;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((hash01(i * 17 + 9) - 0.5) * 1.4);
        ctx.scale(1, 0.5);
        ctx.globalAlpha = isLight ? 0.82 : 0.72;
        drawNotchedPetal(
          ctx,
          3.6 + (i % 3) * 0.7,
          petalPalette[i % petalPalette.length] ?? "#f9a8d4",
        );
        ctx.restore();
      }

      // Soft petal accents hugging both rounded shoulders
      for (const sampleT of [0.04, 0.09, 0.91, 0.96] as const) {
        const pt = sampleComposerContour(sampleT, layout, 4);
        ctx.save();
        ctx.translate(pt.x + pt.nx * 2, pt.y + pt.ny * 2);
        ctx.rotate(Math.atan2(pt.ny, pt.nx) + Math.PI * 0.5);
        ctx.scale(1, 0.55);
        ctx.globalAlpha = isLight ? 0.75 : 0.65;
        drawNotchedPetal(ctx, 3.4, petalPalette[0]);
        ctx.restore();
      }

      // Left & right blooming sakura branches wrapping over the 16px shoulders
      drawSakuraBranchSet(ctx, "left", layout, sway, isLight);
      drawSakuraBranchSet(ctx, "right", layout, sway, isLight);

      // Floating musical notes from the songbird
      const noteColor = isLight ? "#be185d" : "#fbcfe8";
      for (const n of notes) {
        const life = n.age / n.maxAge;
        const alpha = smoothstep(0, 0.18, life) * (1 - smoothstep(0.62, 1, life)) * 0.9;
        drawMusicalNote(ctx, n.x, n.y, alpha, noteColor);
      }

      // Golden pollen sparkles puffed by bumblebee
      const beePollenColor = isLight ? "#d97706" : "#fde047";
      for (const sp of beePollen) {
        const life = sp.age / sp.maxAge;
        const alpha = smoothstep(0, 0.12, life) * (1 - smoothstep(0.55, 1, life)) * 0.92;
        if (alpha <= 0.01) continue;
        ctx.save();
        ctx.fillStyle = beePollenColor;
        ctx.globalAlpha = alpha;
        drawSparkleStar(ctx, sp.x, sp.y, sp.size, life * 1.4);
        ctx.restore();
      }

      // Bonus cap events
      if (!reducedMotion) {
        bonusPack.drawCap(ctx, state);
      }

      // Signature top-cap events: Fluttering Butterfly, Singing Sparrow, or Fuzzy Pollinating Bumblebee
      if (!activeEvent || reducedMotion) return;

      if (activeEvent.kind === "butterfly") {
        const branch = computeBranchGeometry(activeEvent.perchSide, layout, sway);
        const perchX = branch.perchX;
        const perchY = branch.perchY - 4;
        const t = activeEvent.elapsed;

        let bx = perchX;
        let by = perchY;
        let facing = activeEvent.perchSide === "left" ? 1 : -1;
        let tilt = 0;
        let flap = 0.5;
        let alpha = 1;

        if (t < 2.2) {
          const u = easeOutCubic(t / 2.2);
          const startX = activeEvent.perchSide === "left" ? capPadX + 10 : capW - capPadX - 10;
          const startY = 4;
          const midX = lerp(startX, perchX, 0.55) + activeEvent.side * -24;
          const midY = 12;
          const inv = 1 - u;
          bx = inv * inv * startX + 2 * inv * u * midX + u * u * perchX;
          by =
            inv * inv * startY +
            2 * inv * u * midY +
            u * u * perchY +
            Math.sin(t * 7.5) * 3.5 * (1 - u);
          facing = perchX >= startX ? 1 : -1;
          tilt = Math.sin(t * 6) * 0.16 * (1 - u);
          flap = 0.5 + 0.5 * Math.sin(t * 24);
          alpha = smoothstep(0, 0.22, u);
        } else if (t < 5.7) {
          const pt = t - 2.2;
          bx = perchX;
          by = perchY;
          facing = activeEvent.perchSide === "left" ? 1 : -1;
          tilt = -0.14 * facing;
          flap = 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(pt * 2.5));
        } else {
          const u = easeInOutCubic((t - 5.7) / 2.1);
          const endX = perchX + (activeEvent.perchSide === "left" ? 110 : -110);
          const endY = -6;
          bx = lerp(perchX, endX, u) + Math.sin(u * Math.PI * 2.5) * 14;
          by = lerp(perchY, endY, u) - Math.sin(u * Math.PI) * 10;
          facing = endX >= perchX ? 1 : -1;
          tilt = -0.22 * facing;
          flap = 0.5 + 0.5 * Math.sin(t * 26);
          alpha = 1 - smoothstep(0.65, 1, u);
        }

        drawButterfly(ctx, bx, by, facing, tilt, flap, activeEvent.variant, alpha);
      } else if (activeEvent.kind === "sparrow") {
        const branch = computeBranchGeometry(activeEvent.perchSide, layout, sway);
        const dir = activeEvent.perchSide === "left" ? 1 : -1;
        const landX = branch.perchX - dir * 10;
        const landY = branch.perchY - 5;
        const singX = branch.perchX + dir * 10;
        const singY = branch.perchY - 6;
        const t = activeEvent.elapsed;

        let sx = singX;
        let sy = singY;
        const facing = dir;
        let headLift = 0;
        let tailBob = 0;
        let wingSpread = 0;
        let beakOpen = 0;
        let alpha = 1;

        if (t < 1.35) {
          const u = easeOutCubic(t / 1.35);
          const startX = activeEvent.perchSide === "left" ? -12 : capW + 12;
          const startY = 8;
          sx = lerp(startX, landX, u);
          sy = lerp(startY, landY, u) - Math.sin(u * Math.PI) * 10;
          wingSpread = Math.abs(Math.sin(t * 22)) * (1 - u * 0.5);
          alpha = smoothstep(0, 0.2, u);
        } else if (t < 2.25) {
          const u = (t - 1.35) / 0.9;
          const hopBounce = Math.abs(Math.sin(u * Math.PI * 2)) * 5.2;
          sx = lerp(landX, singX, u);
          sy = lerp(landY, singY, u) - hopBounce;
          tailBob = Math.sin(u * Math.PI * 4) * 0.24;
        } else if (t < 5.05) {
          const st = t - 2.25;
          sx = singX;
          sy = singY;
          const chirp1 = Math.exp(-Math.pow((st - 0.5) / 0.22, 2));
          const chirp2 = Math.exp(-Math.pow((st - 1.45) / 0.24, 2));
          const chirp = Math.max(chirp1, chirp2);
          headLift = 0.25 + chirp * 0.85;
          beakOpen = chirp;
          tailBob = Math.sin(st * 6.5) * 0.22;
        } else {
          const u = easeInOutCubic((t - 5.05) / 1.35);
          const endX = singX + dir * 95;
          const endY = -8;
          sx = lerp(singX, endX, u);
          sy = lerp(singY, endY, u) - Math.sin(u * Math.PI) * 12;
          wingSpread = Math.abs(Math.sin(t * 25));
          alpha = 1 - smoothstep(0.65, 1, u);
        }

        drawSongbird(ctx, sx, sy, facing, headLift, tailBob, wingSpread, beakOpen, isLight, alpha);
      } else if (activeEvent.kind === "bumblebee") {
        const pose = getBumblebeePose(activeEvent, layout, sway);
        const wingSpeed = pose.hovering ? 46 : 38;
        drawBumblebee(
          ctx,
          pose.x,
          pose.y,
          pose.facing,
          pose.tilt,
          activeEvent.elapsed * wingSpeed,
          isLight,
          pose.alpha,
        );
      }
    },

    drawCorners(ctx, state) {
      const { layout, isLight } = state;
      const { corW, corH } = layout;
      if (corW < 40 || corH < 40) return;

      const mistRgb = isLight ? "244, 114, 182" : "249, 168, 212";

      // Soft rose-mist glow at bottom corners
      for (const cx of [0, corW] as const) {
        const g = ctx.createRadialGradient(cx, corH, 2, cx, corH, 74);
        g.addColorStop(0, `rgba(${mistRgb}, ${isLight ? 0.19 : 0.17})`);
        g.addColorStop(0.55, `rgba(${mistRgb}, ${isLight ? 0.05 : 0.05})`);
        g.addColorStop(1, `rgba(${mistRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx === 0 ? 0 : corW - 74, corH - 74, 74, 74);
      }

      // Compact sakura corner twigs hugging the 16px corner rim (kept within ~20px)
      const drawCornerSprig = (
        originX: number,
        originY: number,
        dirX: number,
        dirY: number,
      ): void => {
        ctx.save();
        ctx.translate(originX, originY);
        ctx.scale(dirX, dirY);

        ctx.strokeStyle = isLight ? "rgba(109, 63, 52, 0.36)" : "rgba(196, 148, 134, 0.34)";
        ctx.lineWidth = 1.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(3, 2);
        ctx.quadraticCurveTo(9, 6, 17.5, 5);
        ctx.moveTo(7.5, 5);
        ctx.quadraticCurveTo(5, 11, 7, 16.5);
        ctx.stroke();

        ctx.globalAlpha = isLight ? 0.68 : 0.6;
        drawSpringLeaf(ctx, 10, 5.5, 5.2, -0.45, isLight);
        drawSpringLeaf(ctx, 5.5, 10.5, 4.8, 1.15, isLight);
        drawSakuraBlossom(ctx, 15.5, 5.5, 3.3, 0.3, isLight, 0.9);
        drawSakuraBlossom(ctx, 7, 15, 2.9, 1.1, isLight, 0.84);
        drawSakuraBud(ctx, 12, 9, 2.2, 0.85, isLight);
        ctx.restore();
      };

      drawCornerSprig(0, corH, 1, -1);
      drawCornerSprig(corW, corH, -1, -1);
    },
  };
}
