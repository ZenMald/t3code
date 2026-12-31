import {
  clamp,
  composerTopYAtX,
  createEventDirector,
  drawSoftGlow,
  easeInOutCubic,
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
  AUTUMN_BONUS_EVENTS,
  createAutumnBonusPack,
  type AutumnBonusEventId,
} from "./events/autumnEvents";

interface AutumnLeaf {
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
  kind: "maple" | "oak";
  colorIdx: number;
  alpha: number;
  swirlVx: number;
  swirlVy: number;
}

interface HarvestFirefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  swirlAmp: number;
}

interface BreezeRibbonCameo {
  readonly kind: "breeze_ribbon";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly yRatio: number;
}

interface SquirrelCameo {
  readonly kind: "squirrel";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly targetAcornU: number;
}

interface HedgehogEvent {
  readonly kind: "hedgehog";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly pauseU: number;
}

interface GeeseEvent {
  readonly kind: "geese";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly startYRatio: number;
  readonly endYRatio: number;
}

interface BarnOwlEvent {
  readonly kind: "barn_owl";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly baseYRatio: number;
}

interface RedFoxEvent {
  readonly kind: "red_fox";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly pauseU: number;
}

interface HarvestSupermoonEvent {
  readonly kind: "harvest_supermoon";
  elapsed: number;
  readonly duration: number;
  readonly side: "left" | "right";
  readonly fireflies: HarvestFirefly[];
}

type AutumnEventId =
  | "squirrel"
  | "breeze_ribbon"
  | "hedgehog"
  | "geese"
  | "barn_owl"
  | "red_fox"
  | "harvest_supermoon"
  | AutumnBonusEventId;

type AutumnEvent =
  | SquirrelCameo
  | BreezeRibbonCameo
  | HedgehogEvent
  | GeeseEvent
  | BarnOwlEvent
  | RedFoxEvent
  | HarvestSupermoonEvent;

const AUTUMN_EVENTS: readonly WeightedEventEntry<AutumnEventId>[] = [
  { id: "squirrel", rarity: "common" },
  { id: "breeze_ribbon", rarity: "common" },
  { id: "hedgehog", rarity: "common" },
  { id: "geese", rarity: "uncommon" },
  { id: "barn_owl", rarity: "uncommon" },
  { id: "red_fox", rarity: "rare" },
  { id: "harvest_supermoon", rarity: "mythic" },
  ...AUTUMN_BONUS_EVENTS,
];

const LEAF_COLORS_DARK = [
  "#ef4444",
  "#f97316",
  "#ea580c",
  "#f59e0b",
  "#eab308",
  "#c2410c",
] as const;
const LEAF_COLORS_LIGHT = [
  "#dc2626",
  "#ea580c",
  "#c2410c",
  "#d97706",
  "#ca8a04",
  "#9a3412",
] as const;

function drawMapleLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  fill: string,
  veinColor: string,
): void {
  const s = size;
  ctx.fillStyle = fill;
  ctx.beginPath();
  // 5-pointed palmate maple silhouette
  ctx.moveTo(0, s * 0.62);
  ctx.lineTo(-s * 0.24, s * 0.48);
  ctx.lineTo(-s * 0.78, s * 0.56);
  ctx.lineTo(-s * 0.56, s * 0.2);
  ctx.lineTo(-s * 0.96, -s * 0.06);
  ctx.lineTo(-s * 0.48, -s * 0.14);
  ctx.lineTo(-s * 0.58, -s * 0.58);
  ctx.lineTo(-s * 0.22, -s * 0.38);
  ctx.lineTo(0, -s * 0.98);
  ctx.lineTo(s * 0.22, -s * 0.38);
  ctx.lineTo(s * 0.58, -s * 0.58);
  ctx.lineTo(s * 0.48, -s * 0.14);
  ctx.lineTo(s * 0.96, -s * 0.06);
  ctx.lineTo(s * 0.56, s * 0.2);
  ctx.lineTo(s * 0.78, s * 0.56);
  ctx.lineTo(s * 0.24, s * 0.48);
  ctx.closePath();
  ctx.fill();

  // Stem & radiating veins
  ctx.strokeStyle = veinColor;
  ctx.lineWidth = Math.max(0.5, s * 0.085);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, s * 1.02);
  ctx.lineTo(0, -s * 0.65);
  ctx.moveTo(0, s * 0.22);
  ctx.lineTo(-s * 0.62, -s * 0.04);
  ctx.moveTo(0, s * 0.22);
  ctx.lineTo(s * 0.62, -s * 0.04);
  ctx.moveTo(0, s * 0.35);
  ctx.lineTo(-s * 0.46, s * 0.36);
  ctx.moveTo(0, s * 0.35);
  ctx.lineTo(s * 0.46, s * 0.36);
  ctx.stroke();
}

function drawOakLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  fill: string,
  veinColor: string,
): void {
  const s = size;
  ctx.fillStyle = fill;
  ctx.beginPath();
  // Elongated 7-lobe scalloped oak leaf
  ctx.moveTo(0, s * 0.78);
  ctx.quadraticCurveTo(-s * 0.42, s * 0.62, -s * 0.36, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.16, s * 0.28, -s * 0.24, s * 0.14);
  ctx.quadraticCurveTo(-s * 0.68, s * 0.08, -s * 0.54, -s * 0.22);
  ctx.quadraticCurveTo(-s * 0.26, -s * 0.22, -s * 0.32, -s * 0.38);
  ctx.quadraticCurveTo(-s * 0.56, -s * 0.62, -s * 0.22, -s * 0.72);
  ctx.quadraticCurveTo(0, -s * 1.06, s * 0.22, -s * 0.72);
  ctx.quadraticCurveTo(s * 0.56, -s * 0.62, s * 0.32, -s * 0.38);
  ctx.quadraticCurveTo(s * 0.26, -s * 0.22, s * 0.54, -s * 0.22);
  ctx.quadraticCurveTo(s * 0.68, s * 0.08, s * 0.24, s * 0.14);
  ctx.quadraticCurveTo(s * 0.16, s * 0.28, s * 0.36, s * 0.34);
  ctx.quadraticCurveTo(s * 0.42, s * 0.62, 0, s * 0.78);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = veinColor;
  ctx.lineWidth = Math.max(0.5, s * 0.085);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, s * 1.06);
  ctx.lineTo(0, -s * 0.72);
  ctx.moveTo(0, s * 0.15);
  ctx.lineTo(-s * 0.34, -s * 0.08);
  ctx.moveTo(0, s * 0.15);
  ctx.lineTo(s * 0.34, -s * 0.08);
  ctx.stroke();
}

function drawAcorn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tilt: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Plump glossy chestnut nut
  ctx.fillStyle = isLight ? "#92400e" : "#b45309";
  ctx.beginPath();
  ctx.moveTo(-3.4, -0.5);
  ctx.quadraticCurveTo(-3.6, 4.4, 0, 5.5);
  ctx.quadraticCurveTo(3.6, 4.4, 3.4, -0.5);
  ctx.closePath();
  ctx.fill();

  // Gloss highlight on nut
  ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.45)" : "rgba(254, 240, 138, 0.42)";
  ctx.beginPath();
  ctx.ellipse(-1.2, 1.8, 0.85, 1.8, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Textured acorn cap
  ctx.fillStyle = isLight ? "#57260b" : "#78350f";
  ctx.beginPath();
  ctx.ellipse(0, -1.0, 4.3, 2.5, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(4.3, -0.2);
  ctx.quadraticCurveTo(0, 0.8, -4.3, -0.2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(254, 215, 170, 0.32)" : "rgba(253, 186, 116, 0.3)";
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(-2.6, -2.2);
  ctx.lineTo(-1.2, -0.4);
  ctx.moveTo(0, -2.8);
  ctx.lineTo(1.4, -0.4);
  ctx.moveTo(2.4, -2.2);
  ctx.lineTo(1.0, -0.4);
  ctx.stroke();

  // Tiny stem
  ctx.strokeStyle = isLight ? "#451a03" : "#78350f";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -3.2);
  ctx.quadraticCurveTo(0.8, -5.0, 1.8, -5.2);
  ctx.stroke();

  ctx.restore();
}

function drawToadstool(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // Cozy ground shadow nestling the stalk into the fallen leaf bank
  ctx.fillStyle = isLight ? "rgba(92, 42, 16, 0.22)" : "rgba(0, 0, 0, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 0.4, 4.8, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream stalk
  ctx.fillStyle = isLight ? "#fef3c7" : "#fde68a";
  ctx.beginPath();
  ctx.moveTo(-2.7, 0);
  ctx.quadraticCurveTo(-2.2, -6.5, -1.9, -10.6);
  ctx.lineTo(1.9, -10.6);
  ctx.quadraticCurveTo(2.2, -6.5, 2.7, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle underside gill shadow
  ctx.fillStyle = isLight ? "rgba(120, 53, 15, 0.30)" : "rgba(69, 26, 3, 0.46)";
  ctx.beginPath();
  ctx.ellipse(0, -9.8, 7.6, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scarlet-red mushroom cap
  ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
  ctx.beginPath();
  ctx.moveTo(-8.5, -9.6);
  ctx.bezierCurveTo(-8.5, -19.0, 8.5, -19.0, 8.5, -9.6);
  ctx.quadraticCurveTo(0, -8.1, -8.5, -9.6);
  ctx.closePath();
  ctx.fill();

  // Cream polka dots
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(-3.8, -12.8, 1.45, 0, Math.PI * 2);
  ctx.arc(0.4, -15.6, 1.3, 0, Math.PI * 2);
  ctx.arc(4.1, -12.3, 1.35, 0, Math.PI * 2);
  ctx.arc(-0.5, -11.5, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSquirrel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  pitch: number,
  sitting: number,
  tailTwitch: number,
  holdingAcorn: boolean,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * 1.26, 1.26);
  ctx.rotate(pitch);
  ctx.globalAlpha *= alpha;

  const furMain = isLight ? "#c2410c" : "#ea580c";
  const furShadow = isLight ? "#9a3412" : "#c2410c";
  const furHighlight = isLight ? "#ea580c" : "#fb923c";
  const tailTip = isLight ? "#fed7aa" : "#ffedd5";
  const belly = isLight ? "#fef3c7" : "#fff7ed";
  const earInner = isLight ? "#fdba74" : "#fed7aa";

  // Unmistakably fluffy S-curved tail anchored at rump with warm lighter tip
  ctx.save();
  ctx.translate(-5.0, -3.6);
  ctx.rotate(tailTwitch * 0.24);
  ctx.fillStyle = furShadow;
  ctx.beginPath();
  ctx.moveTo(0.4, 1.2);
  ctx.bezierCurveTo(-9.8, 1.4, -14.2, -8.6, -8.6, -15.6);
  ctx.bezierCurveTo(-4.6, -20.2, 2.4, -17.8, 0.0, -12.0);
  ctx.bezierCurveTo(-1.8, -8.2, -6.4, -9.2, -5.4, -4.0);
  ctx.bezierCurveTo(-4.4, -0.8, -1.8, 0.2, 0.4, 1.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = furHighlight;
  ctx.beginPath();
  ctx.moveTo(-1.8, -0.8);
  ctx.bezierCurveTo(-9.0, -1.8, -11.4, -9.0, -7.4, -14.0);
  ctx.bezierCurveTo(-5.0, -16.8, -1.4, -15.4, -2.4, -12.2);
  ctx.bezierCurveTo(-3.8, -8.4, -7.2, -7.8, -5.2, -2.8);
  ctx.closePath();
  ctx.fill();

  // Subtle fluffy cream-peach tail tip curl
  ctx.fillStyle = tailTip;
  ctx.beginPath();
  ctx.ellipse(-2.8, -15.2, 2.4, 1.65, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (sitting > 0.5) {
    // Cozy upright haunch & warm russet body
    ctx.fillStyle = furShadow;
    ctx.beginPath();
    ctx.ellipse(-2.2, -4.4, 4.0, 4.4, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(-0.8, -5.8, 4.5, 5.9, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Soft cream chest & belly highlight
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(1.6, -5.4, 2.35, 4.3, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Hind foot
    ctx.fillStyle = furShadow;
    ctx.beginPath();
    ctx.ellipse(0.6, -0.6, 4.0, 1.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rounded head & cute cheek
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(2.3, -12.6, 3.9, 3.3, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = furHighlight;
    ctx.beginPath();
    ctx.ellipse(3.6, -11.8, 1.8, 1.4, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Pointed ear with warm inner tint
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.moveTo(-0.5, -14.6);
    ctx.lineTo(0.2, -18.8);
    ctx.lineTo(2.6, -15.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.moveTo(0.1, -15.2);
    ctx.lineTo(0.5, -17.5);
    ctx.lineTo(1.8, -15.5);
    ctx.closePath();
    ctx.fill();

    // Crisp dark eye with tiny white catchlight & dark nose dot
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(3.8, -13.2, 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4.1, -13.5, 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.arc(6.0, -12.0, 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Twin tiny front paws cradling & nibbling the acorn
    const nibbleBob = Math.sin(tailTwitch * 6) * 0.75;
    if (holdingAcorn) {
      drawAcorn(ctx, 6.5, -9.4 + nibbleBob, 0.74, 0.45, isLight);
    }
    ctx.strokeStyle = furShadow;
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(2.6, -7.8);
    ctx.lineTo(5.6, -8.3 + nibbleBob);
    ctx.stroke();

    ctx.strokeStyle = furMain;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2.4, -9.2);
    ctx.lineTo(5.8, -9.7 + nibbleBob);
    ctx.stroke();

    ctx.fillStyle = furHighlight;
    ctx.beginPath();
    ctx.arc(5.8, -9.7 + nibbleBob, 0.95, 0, Math.PI * 2);
    ctx.arc(5.6, -8.3 + nibbleBob, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bounding / leaping posture on all fours
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(0, -4.5, 6.4, 3.6, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(1.0, -2.7, 4.0, 1.6, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Bounding legs
    ctx.strokeStyle = furShadow;
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4.2, -2.5);
    ctx.lineTo(-6.8, 0.4);
    ctx.moveTo(3.8, -2.5);
    ctx.lineTo(6.6, 0.2);
    ctx.stroke();

    // Head
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(6.2, -7.4, 3.8, 3.0, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Pointed ear with warm inner tint
    ctx.beginPath();
    ctx.moveTo(3.4, -9.4);
    ctx.lineTo(4.0, -13.1);
    ctx.lineTo(6.2, -9.9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.moveTo(3.9, -9.9);
    ctx.lineTo(4.3, -11.9);
    ctx.lineTo(5.5, -10.2);
    ctx.closePath();
    ctx.fill();

    // Crisp eye + white catchlight + nose dot
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(7.6, -7.9, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(7.9, -8.2, 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.arc(9.8, -6.9, 0.55, 0, Math.PI * 2);
    ctx.fill();

    if (holdingAcorn) {
      drawAcorn(ctx, 10.6, -6.3, 0.72, 0.55, isLight);
    }
  }

  ctx.restore();
}

function evalBreezePoint(
  u: number,
  bgW: number,
  baseY: number,
  dir: -1 | 1,
): { readonly x: number; readonly y: number } {
  const linearX = dir === 1 ? lerp(-40, bgW + 40, u) : lerp(bgW + 40, -40, u);
  let x = linearX;
  let y = baseY + Math.sin(u * Math.PI * 3.2) * 18;

  // Classic graceful loop-de-loop spiral curl around u = 0.52
  const loopCenter = 0.52;
  const loopWidth = 0.14;
  if (Math.abs(u - loopCenter) < loopWidth) {
    const local = (u - loopCenter) / loopWidth;
    const theta = (local + 1) * Math.PI;
    const env = Math.pow(Math.cos(local * Math.PI * 0.5), 1.4);
    x += -dir * Math.sin(theta) * 26 * env;
    y += (Math.cos(theta) - 1) * 18 * env;
  }

  return { x, y };
}

function drawHedgehog(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  surfAngle: number,
  stepPhase: number,
  sniff: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const waddleBob = Math.abs(Math.sin(stepPhase)) * 0.9;
  const stride = Math.sin(stepPhase) * 1.9;

  ctx.save();
  ctx.translate(x, y - waddleBob);
  ctx.rotate(surfAngle);
  ctx.scale(facing, 1);
  ctx.globalAlpha *= alpha;

  const spineDark = isLight ? "#57260b" : "#78350f";
  const spineMid = isLight ? "#78350f" : "#92400e";
  const spineTip = isLight ? "#b45309" : "#d97706";
  const faceFill = isLight ? "#fed7aa" : "#fde68a";

  // 4 tiny pattering dark-brown feet
  ctx.fillStyle = spineDark;
  ctx.beginPath();
  ctx.ellipse(-4.6 + stride, -0.5, 1.4, 0.9, 0, 0, Math.PI * 2);
  ctx.ellipse(-1.4 - stride, -0.5, 1.4, 0.9, 0, 0, Math.PI * 2);
  ctx.ellipse(2.2 + stride, -0.5, 1.4, 0.9, 0, 0, Math.PI * 2);
  ctx.ellipse(4.6 - stride, -0.5, 1.3, 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plump rounded spiny coat with layered jagged bristles
  ctx.fillStyle = spineDark;
  ctx.beginPath();
  ctx.moveTo(-8.5, -1.8);
  const spinePts = [
    [-9.6, -4.6],
    [-7.8, -5.2],
    [-8.6, -7.8],
    [-6.2, -7.6],
    [-6.0, -10.2],
    [-3.6, -9.2],
    [-2.6, -11.4],
    [-0.4, -9.8],
    [1.2, -11.2],
    [2.8, -9.0],
    [4.4, -9.4],
  ] as const;
  for (const [sx, sy] of spinePts) {
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(4.6, -2.2);
  ctx.closePath();
  ctx.fill();

  // Warm mid-tone textured spine arcs
  ctx.fillStyle = spineMid;
  ctx.beginPath();
  ctx.ellipse(-2.0, -5.2, 6.2, 4.1, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = spineTip;
  ctx.lineWidth = 0.75;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const sx = -6.2 + i * 1.9;
    const sy = -4.2 - (i % 2) * 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 1.8, sy - 2.2);
    ctx.stroke();
  }

  // Soft cream-tan face & pointy sniffing snout
  ctx.fillStyle = faceFill;
  ctx.beginPath();
  ctx.moveTo(2.4, -7.8);
  ctx.quadraticCurveTo(6.8, -7.2 - sniff * 0.8, 10.6, -4.4 - sniff * 0.9);
  ctx.quadraticCurveTo(6.8, -1.6, 2.0, -1.8);
  ctx.closePath();
  ctx.fill();

  // Cute tiny rounded ear
  ctx.fillStyle = spineMid;
  ctx.beginPath();
  ctx.arc(3.4, -7.8, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = faceFill;
  ctx.beginPath();
  ctx.arc(3.6, -7.8, 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Bright dark eye + catchlight + dark button nose
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(6.2, -5.4, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(6.48, -5.68, 0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.arc(10.5, -4.5 - sniff * 0.9, 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy tiny crimson apple balanced right on its spines!
  const appleBob = Math.sin(stepPhase * 2) * 0.35;
  ctx.save();
  ctx.translate(-2.0, -12.6 + appleBob);
  ctx.rotate(-0.14 + Math.sin(stepPhase) * 0.05);

  ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
  ctx.beginPath();
  ctx.arc(-1.1, 0, 2.6, 0, Math.PI * 2);
  ctx.arc(1.1, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glossy highlight crescent
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-1.4, -0.9, 0.75, 1.3, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Tiny brown stem & fresh green leaf
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -2.2);
  ctx.lineTo(0.4, -4.4);
  ctx.stroke();

  ctx.fillStyle = isLight ? "#16a34a" : "#4ade80";
  ctx.beginPath();
  ctx.ellipse(2.0, -3.7, 1.9, 0.95, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawMigratingGoose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  scale: number,
  flapPhase: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const beat = Math.sin(flapPhase);
  const wingY = -beat * 6.8;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  ctx.globalAlpha = alpha;

  const col = isLight ? "rgba(67, 20, 7, 0.76)" : "rgba(254, 215, 170, 0.78)";
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Slender extended neck, small head & tapered body
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6.2, 0.6);
  ctx.quadraticCurveTo(0, -0.4, 7.6, -1.2);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-1.2, 0.2, 3.6, 1.25, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Staggered angular beating wings
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(-0.2, -0.2);
  ctx.quadraticCurveTo(-2.6, wingY * 0.55 - 1.2, -5.8, wingY);
  ctx.moveTo(0.8, -0.4);
  ctx.quadraticCurveTo(-1.0, wingY * 0.45 - 1.8, -3.4, wingY * 0.82 - 1.6);
  ctx.stroke();

  ctx.restore();
}

function drawBarnOwl(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  bankAngle: number,
  wingLift: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bankAngle);
  ctx.scale(facing, 1);
  ctx.globalAlpha = alpha;

  const wingTop = isLight ? "#b45309" : "#d97706";
  const wingGold = isLight ? "#d97706" : "#f59e0b";
  const cream = "#fffbeb";
  const featherTip = isLight ? "#78350f" : "#92400e";

  // Far sweeping hushed wing
  ctx.fillStyle = wingTop;
  ctx.beginPath();
  ctx.moveTo(2, -1.5);
  ctx.quadraticCurveTo(-4, -12.5 - wingLift * 7, -18, -7.5 - wingLift * 9);
  ctx.quadraticCurveTo(-10, -2.5 - wingLift * 2, -2, 0.2);
  ctx.closePath();
  ctx.fill();

  // Fanned barred tail
  ctx.fillStyle = wingGold;
  ctx.beginPath();
  ctx.moveTo(-6, 1.5);
  ctx.lineTo(-15.5, 4.8);
  ctx.lineTo(-13.8, 0.2);
  ctx.closePath();
  ctx.fill();

  // Plump cream underside body
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.ellipse(0.5, 1.4, 7.2, 3.6, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Near sweeping tawny-gold wing with cream underside edge
  ctx.fillStyle = wingGold;
  ctx.beginPath();
  ctx.moveTo(3.5, 0.4);
  ctx.bezierCurveTo(
    -1.5,
    -10.5 - wingLift * 8,
    -14,
    -11.5 - wingLift * 10,
    -22,
    -2.5 - wingLift * 7,
  );
  ctx.bezierCurveTo(-13, 0.8 - wingLift * 2, -4, 3.2, 3.5, 0.4);
  ctx.closePath();
  ctx.fill();

  // Delicate dark wingtip feathers
  ctx.strokeStyle = featherTip;
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-19.5, -3.5 - wingLift * 7.2);
  ctx.lineTo(-22.5, -2.4 - wingLift * 7);
  ctx.moveTo(-17.8, -5.8 - wingLift * 8);
  ctx.lineTo(-20.8, -5.0 - wingLift * 7.8);
  ctx.stroke();

  // Iconic heart-shaped cream barn owl facial disc
  ctx.fillStyle = wingTop;
  ctx.beginPath();
  ctx.arc(6.4, -1.0, 4.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(7.4, 1.8);
  ctx.bezierCurveTo(4.0, 0.8, 4.0, -4.0, 7.2, -3.6);
  ctx.bezierCurveTo(10.6, -4.0, 10.8, 0.8, 7.4, 1.8);
  ctx.closePath();
  ctx.fill();

  // Dark soulful eyes & tiny hooked golden beak
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(6.4, -1.4, 0.85, 0, Math.PI * 2);
  ctx.arc(8.8, -1.3, 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.moveTo(7.5, -0.7);
  ctx.lineTo(8.3, 0.7);
  ctx.lineTo(6.9, 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRedFox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  surfAngle: number,
  stridePhase: number,
  paused: boolean,
  headTilt: number,
  earTwitch: number,
  tailSwish: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const bounce = paused ? 0 : Math.abs(Math.sin(stridePhase)) * 1.6;
  const legSwing = paused ? 0 : Math.sin(stridePhase) * 3.8;

  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.rotate(surfAngle);
  ctx.scale(facing, 1);
  ctx.globalAlpha *= alpha;

  const coat = isLight ? "#c2410c" : "#ea580c";
  const coatBright = isLight ? "#ea580c" : "#f97316";
  const cream = "#fff7ed";
  const darkStocking = "#1c1917";

  // Long sweeping white-tipped bushy tail
  ctx.save();
  ctx.translate(-7.2, -6.2);
  ctx.rotate((paused ? 0.12 : -0.1) + tailSwish * 0.22);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(0.8, 0.4);
  ctx.bezierCurveTo(-5.5, -3.5, -13.5, -2.5, -18.2, 2.0);
  ctx.bezierCurveTo(-13.2, 5.2, -5.2, 3.8, 0.8, 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(-13.2, -0.4);
  ctx.quadraticCurveTo(-16.5, 0.2, -18.5, 2.0);
  ctx.quadraticCurveTo(-15.5, 3.8, -12.6, 3.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Far legs with black stockings
  ctx.strokeStyle = darkStocking;
  ctx.lineWidth = 1.65;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4.8, -5.2);
  ctx.lineTo(-5.6 - legSwing * 0.8, 0.2);
  ctx.moveTo(4.2, -5.2);
  ctx.lineTo(4.6 + legSwing * 0.8, 0.2);
  ctx.stroke();

  // Sleek rust-orange torso & fluffy white chest ruff
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(-0.4, -6.8, 8.2, 3.6, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = coatBright;
  ctx.beginPath();
  ctx.ellipse(0.4, -7.6, 6.2, 2.1, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.ellipse(6.0, -6.6, 3.2, 2.6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Near legs (orange upper thigh + black stockings)
  ctx.strokeStyle = coat;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-5.4, -5.6);
  ctx.lineTo(-5.2 + legSwing * 0.5, -2.8);
  ctx.moveTo(4.8, -5.6);
  ctx.lineTo(4.8 - legSwing * 0.5, -2.8);
  ctx.stroke();

  ctx.strokeStyle = darkStocking;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-5.2 + legSwing * 0.5, -2.8);
  ctx.lineTo(-4.6 + legSwing, 0.2);
  ctx.moveTo(4.8 - legSwing * 0.5, -2.8);
  ctx.lineTo(5.2 - legSwing, 0.2);
  ctx.stroke();

  // Expressive head with tilting curiosity & twitching pointed ears
  ctx.save();
  ctx.translate(7.4, -10.8);
  ctx.rotate(headTilt);

  // Far pointed ear
  ctx.save();
  ctx.translate(-1.8, -2.6);
  ctx.rotate(-0.18 + earTwitch * 0.24);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-1.4, 0.6);
  ctx.lineTo(-0.4, -4.4);
  ctx.lineTo(1.6, 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = darkStocking;
  ctx.beginPath();
  ctx.moveTo(-0.8, -2.2);
  ctx.lineTo(-0.4, -4.4);
  ctx.lineTo(0.4, -2.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Head + slender pointed snout + white cheeks
  ctx.fillStyle = coatBright;
  ctx.beginPath();
  ctx.ellipse(0.2, 0, 4.0, 3.1, 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2.4, -1.8);
  ctx.lineTo(7.4, 0.2);
  ctx.lineTo(2.0, 2.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(1.0, 0.6);
  ctx.lineTo(6.6, 0.5);
  ctx.quadraticCurveTo(2.5, 3.2, -1.2, 2.1);
  ctx.closePath();
  ctx.fill();

  // Near pointed ear
  ctx.save();
  ctx.translate(0.4, -2.8);
  ctx.rotate(0.1 - earTwitch * 0.18);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-1.6, 0.8);
  ctx.lineTo(0.2, -4.6);
  ctx.lineTo(1.8, 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(-0.6, 0.2);
  ctx.lineTo(0.2, -2.6);
  ctx.lineTo(0.9, 0.0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = darkStocking;
  ctx.beginPath();
  ctx.moveTo(-0.4, -2.6);
  ctx.lineTo(0.2, -4.6);
  ctx.lineTo(0.8, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp bright eye & dark nose tip
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(1.9, -0.6, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(2.15, -0.85, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = darkStocking;
  ctx.beginPath();
  ctx.arc(7.4, 0.2, 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawHarvestSupermoon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Warm atmospheric copper-amber halo (zero shadowBlur)
  const haloR = radius * 2.45;
  const haloGrad = ctx.createRadialGradient(x, y, radius * 0.55, x, y, haloR);
  if (isLight) {
    haloGrad.addColorStop(0, "rgba(251, 146, 60, 0.42)");
    haloGrad.addColorStop(0.42, "rgba(234, 88, 12, 0.16)");
    haloGrad.addColorStop(1, "rgba(234, 88, 12, 0)");
  } else {
    haloGrad.addColorStop(0, "rgba(253, 186, 116, 0.44)");
    haloGrad.addColorStop(0.42, "rgba(234, 88, 12, 0.18)");
    haloGrad.addColorStop(1, "rgba(194, 65, 12, 0)");
  }
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Luminous warm copper-gold lunar disc
  const moonGrad = ctx.createRadialGradient(
    x - radius * 0.28,
    y - radius * 0.28,
    radius * 0.08,
    x,
    y,
    radius,
  );
  if (isLight) {
    moonGrad.addColorStop(0, "#fff7ed");
    moonGrad.addColorStop(0.48, "#fdba74");
    moonGrad.addColorStop(0.84, "#ea580c");
    moonGrad.addColorStop(1, "#c2410c");
  } else {
    moonGrad.addColorStop(0, "#fef3c7");
    moonGrad.addColorStop(0.45, "#fdba74");
    moonGrad.addColorStop(0.82, "#f97316");
    moonGrad.addColorStop(1, "#c2410c");
  }
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Soft translucent maria / crater shading clipped cleanly to lunar disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();

  const craterFill = isLight ? "rgba(154, 52, 18, 0.18)" : "rgba(124, 45, 18, 0.22)";
  const craters = [
    [-0.28, -0.18, 0.26],
    [0.22, -0.26, 0.19],
    [0.14, 0.18, 0.28],
    [-0.32, 0.3, 0.16],
    [-0.02, -0.02, 0.14],
    [0.42, 0.02, 0.12],
  ] as const;
  ctx.fillStyle = craterFill;
  for (const [ox, oy, sr] of craters) {
    ctx.beginPath();
    ctx.arc(x + ox * radius, y + oy * radius, sr * radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

export function createAutumnScene(initCtx: SceneInitContext): ThemeScene {
  let leaves: AutumnLeaf[] = [];
  let activeEvent: AutumnEvent | null = null;
  const bonusPack = createAutumnBonusPack();
  const director = createEventDirector("autumn", AUTUMN_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 16,
    maxInterval: 36,
  });

  const launchEvent = (requestedId: AutumnEventId, layout: SceneLayout): void => {
    const canCap = layout.hasHost && layout.capW >= 180;
    const canBg = layout.bgW >= 120 && layout.bgH >= 60;
    let id = requestedId;
    if ((id === "squirrel" || id === "hedgehog" || id === "red_fox") && !canCap) {
      id = canBg ? "breeze_ribbon" : requestedId;
    }
    if (!canCap && !canBg) return;

    activeEvent = null;
    bonusPack.clear();

    switch (id) {
      case "squirrel": {
        activeEvent = {
          kind: "squirrel",
          elapsed: 0,
          duration: 7.8,
          dir: Math.random() < 0.5 ? 1 : -1,
          targetAcornU: 0.52,
        };
        break;
      }
      case "breeze_ribbon": {
        activeEvent = {
          kind: "breeze_ribbon",
          elapsed: 0,
          duration: 4.2,
          dir: Math.random() < 0.5 ? 1 : -1,
          yRatio: 0.32 + Math.random() * 0.28,
        };
        break;
      }
      case "hedgehog": {
        activeEvent = {
          kind: "hedgehog",
          elapsed: 0,
          duration: 8.8,
          dir: Math.random() < 0.5 ? 1 : -1,
          pauseU: 0.44 + Math.random() * 0.14,
        };
        break;
      }
      case "geese": {
        const dir: -1 | 1 = Math.random() < 0.5 ? 1 : -1;
        activeEvent = {
          kind: "geese",
          elapsed: 0,
          duration: 9.4,
          dir,
          startYRatio: 0.32 + Math.random() * 0.16,
          endYRatio: 0.16 + Math.random() * 0.12,
        };
        break;
      }
      case "barn_owl": {
        activeEvent = {
          kind: "barn_owl",
          elapsed: 0,
          duration: 6.6,
          dir: Math.random() < 0.5 ? 1 : -1,
          baseYRatio: 0.2 + Math.random() * 0.16,
        };
        break;
      }
      case "red_fox": {
        activeEvent = {
          kind: "red_fox",
          elapsed: 0,
          duration: 8.4,
          dir: Math.random() < 0.5 ? 1 : -1,
          pauseU: 0.44 + Math.random() * 0.12,
        };
        break;
      }
      case "harvest_supermoon": {
        const margins = getSideMargins(layout);
        const side: "left" | "right" = margins.rightW >= margins.leftW ? "right" : "left";
        const fireflies: HarvestFirefly[] = [];
        for (let i = 0; i < 18; i++) {
          fireflies.push({
            x: Math.random() * Math.max(80, layout.bgW),
            y: layout.bgH - 8 - Math.random() * 34,
            vx: (Math.random() - 0.5) * 14,
            vy: -(10 + Math.random() * 14),
            r: 1.3 + Math.random() * 1.4,
            phase: Math.random() * Math.PI * 2,
            swirlAmp: 8 + Math.random() * 14,
          });
        }
        activeEvent = {
          kind: "harvest_supermoon",
          elapsed: 0,
          duration: 14.5,
          side,
          fireflies,
        };
        break;
      }
      default: {
        bonusPack.launch(id, layout);
        break;
      }
    }
  };

  const spawnLeaf = (bgW: number, bgH: number, randomY: boolean): AutumnLeaf => {
    const depth = 0.25 + Math.random() * 0.95;
    return {
      x: randomY ? Math.random() * bgW : Math.random() * (bgW + 100) - 70,
      y: randomY ? Math.random() * bgH : -16 - Math.random() * 28,
      size: 5.2 + depth * 4.4,
      vx: 0.24 + depth * 0.42,
      vy: 0.42 + depth * 0.56,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.045,
      flip: Math.random() * Math.PI * 2,
      vflip: 0.028 + Math.random() * 0.04,
      phase: Math.random() * Math.PI * 2,
      kind: Math.random() < 0.62 ? "maple" : "oak",
      colorIdx: Math.floor(Math.random() * LEAF_COLORS_DARK.length),
      alpha: clamp((0.58 + depth * 0.34) * initCtx.alphaBoost, 0.24, 0.96),
      swirlVx: 0,
      swirlVy: 0,
    };
  };

  return {
    id: "autumn",
    animatedCap: true,
    animatedGround: true,

    init(layout) {
      const count = Math.max(10, Math.round(36 * initCtx.tuning.density));
      leaves = [];
      for (let i = 0; i < count; i++) {
        leaves.push(spawnLeaf(layout.bgW, layout.bgH, true));
      }
    },

    triggerRandomEvent(layout) {
      const nextId = director.pickNow(true);
      launchEvent(nextId, layout);
    },

    onResize(layout) {
      for (const leaf of leaves) {
        if (leaf.x > layout.bgW + 40) leaf.x = Math.random() * layout.bgW;
        if (leaf.y > layout.bgH + 40) leaf.y = Math.random() * layout.bgH;
      }
    },

    update(state) {
      if (state.reducedMotion) return;
      const { dtSeconds, dtScale, time, layout } = state;

      // Periodic ambient breeze surge
      const ambientGust =
        Math.sin(time * 0.45) * 0.42 + Math.pow(Math.max(0, Math.sin(time * 0.22)), 3) * 0.85;

      // Advance rarity-tiered autumn event director & compute breeze ribbon gust head
      let gustHeadX = -9999;
      let gustHeadY = -9999;
      let gustDir: -1 | 1 = 1;
      let breezeActive = false;

      if (activeEvent) {
        activeEvent.elapsed += dtSeconds;

        if (activeEvent.kind === "breeze_ribbon") {
          breezeActive = true;
          const headU = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const headPt = evalBreezePoint(
            headU,
            layout.bgW,
            layout.bgH * activeEvent.yRatio,
            activeEvent.dir,
          );
          gustHeadX = headPt.x;
          gustHeadY = headPt.y;
          gustDir = activeEvent.dir;
        } else if (activeEvent.kind === "harvest_supermoon") {
          for (const ff of activeEvent.fireflies) {
            ff.x += (ff.vx + Math.sin(time * 1.5 + ff.phase) * ff.swirlAmp) * dtSeconds;
            ff.y += (ff.vy + Math.cos(time * 1.2 + ff.phase) * 5) * dtSeconds;
            if (ff.y < 10) {
              ff.y = layout.bgH - 8 - Math.random() * 18;
              ff.x = Math.random() * Math.max(80, layout.bgW);
            }
            if (ff.x < -12) ff.x = layout.bgW + 8;
            else if (ff.x > layout.bgW + 12) ff.x = -8;
          }
        }

        if (activeEvent.elapsed >= activeEvent.duration) {
          activeEvent = null;
        }
      } else if (bonusPack.isActive()) {
        bonusPack.update(state);
      } else if (layout.bgW > 120) {
        const nextId = director.tick(dtSeconds);
        if (nextId !== null) {
          launchEvent(nextId, layout);
        }
      }

      for (let i = 0; i < leaves.length; i++) {
        const leaf = leaves[i];
        if (!leaf) continue;

        // Give nearby leaves a brief swirling whirl as the breeze ribbon sweeps past
        if (breezeActive) {
          const dx = leaf.x - gustHeadX;
          const dy = leaf.y - gustHeadY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 85 * 85) {
            const strength = (1 - Math.sqrt(distSq) / 85) * 0.32 * dtScale;
            leaf.swirlVx += (gustDir * 1.4 - dy * 0.015) * strength;
            leaf.swirlVy += (-0.85 + dx * 0.012) * strength;
            leaf.vrot += gustDir * 0.008 * strength;
          }
        }

        const decay = Math.pow(0.94, dtScale);
        leaf.swirlVx *= decay;
        leaf.swirlVy *= decay;
        leaf.vrot = clamp(leaf.vrot * Math.pow(0.99, dtScale), -0.14, 0.14);

        leaf.x +=
          (leaf.vx + ambientGust + Math.sin(time * 1.3 + leaf.phase) * 0.45 + leaf.swirlVx) *
          dtScale;
        leaf.y += (leaf.vy + Math.cos(time * 1.0 + leaf.phase) * 0.12 + leaf.swirlVy) * dtScale;
        leaf.rot += leaf.vrot * dtScale;
        leaf.flip += leaf.vflip * dtScale;

        if (leaf.y > layout.bgH + 22 || leaf.x > layout.bgW + 45 || leaf.x < -60) {
          leaves[i] = spawnLeaf(layout.bgW, layout.bgH, false);
        }
      }
    },

    drawBg(ctx, state) {
      const { layout, isLight, time, reducedMotion, alphaBoost } = state;
      const { bgW, bgH } = layout;
      if (bgW < 20 || bgH < 20) return;

      // Mythic event: Harvest Copper Supermoon & Dusk Fireflies (behind leaves)
      if (activeEvent?.kind === "harvest_supermoon" && !reducedMotion) {
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;
        const riseU = smoothstep(0, 3.2, t);
        const fadeOut = 1 - smoothstep(11.6, dur, t);
        const moonAlpha = riseU * fadeOut;

        const margins = getSideMargins(layout);
        const useRight = activeEvent.side === "right" && margins.rightW >= 62;
        const useLeft = activeEvent.side === "left" && margins.leftW >= 62;
        const moonR = clamp(
          Math.min(
            (useRight ? margins.rightW : useLeft ? margins.leftW : bgW * 0.25) * 0.36,
            bgH * 0.22,
          ),
          28,
          50,
        );
        const moonX = useRight
          ? clamp(
              margins.rightX + margins.rightW * 0.56,
              margins.rightX + moonR + 8,
              bgW - moonR - 10,
            )
          : useLeft
            ? clamp(
                margins.leftW * 0.44,
                moonR + 10,
                Math.max(moonR + 12, margins.leftW - moonR - 8),
              )
            : bgW * 0.84;
        const targetY = clamp(bgH - 76 - moonR * 0.5, moonR + 18, bgH - 42);
        const moonY = lerp(bgH - 10, targetY, easeInOutCubic(riseU));

        drawHarvestSupermoon(
          ctx,
          moonX,
          moonY,
          moonR,
          isLight,
          clamp(moonAlpha * (isLight ? 0.78 : 0.88) * alphaBoost, 0, 0.96),
        );

        // ~18 glowing golden autumn fireflies swirling up from the leaf carpet
        const ffEnv = smoothstep(0.4, 2.2, t) * (1 - smoothstep(12.2, dur, t));
        const ffColor = isLight ? "#f59e0b" : "#fde047";
        for (const ff of activeEvent.fireflies) {
          const pulse = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(time * 2.4 + ff.phase)), 1.5);
          const fade = verticalFade(ff.y, bgH) * ffEnv * pulse;
          if (fade <= 0.01) continue;
          drawSoftGlow(
            ctx,
            ff.x,
            ff.y,
            ff.r,
            ff.r * 3.8,
            ffColor,
            clamp(fade * 0.88 * alphaBoost, 0, 0.96),
          );
        }
      }

      // Swirling translucent breeze ribbon cameo
      if (activeEvent?.kind === "breeze_ribbon" && !reducedMotion) {
        const progress = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
        const tailSpan = 0.28;
        const uEnd = progress;
        const uStart = Math.max(0, progress - tailSpan);
        const baseY = bgH * activeEvent.yRatio;
        const steps = 36;

        ctx.save();
        ctx.lineCap = "round";
        const ribbonRgb = isLight ? "217, 119, 6" : "253, 224, 171";

        for (const offset of [0, 8] as const) {
          const ribbonAlpha = (offset === 0 ? 0.34 : 0.18) * alphaBoost;
          for (let i = 0; i < steps; i++) {
            const frac0 = i / steps;
            const frac1 = (i + 1) / steps;
            const u0 = lerp(uStart, uEnd, frac0);
            const u1 = lerp(uStart, uEnd, frac1);
            const p0 = evalBreezePoint(u0, bgW, baseY + offset, activeEvent.dir);
            const p1 = evalBreezePoint(u1, bgW, baseY + offset, activeEvent.dir);
            const fade =
              smoothstep(0, 0.25, frac0) *
              (1 - smoothstep(0.75, 1, frac1)) *
              verticalFade(p0.y, bgH) *
              (1 - smoothstep(0.85, 1, progress));
            if (fade <= 0.01) continue;

            ctx.strokeStyle = `rgba(${ribbonRgb}, ${(ribbonAlpha * fade).toFixed(3)})`;
            ctx.lineWidth = (offset === 0 ? 2.0 : 1.25) * (0.4 + 0.6 * Math.sin(frac0 * Math.PI));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Uncommon event: V-Formation Migrating Geese (7 geese gliding diagonally across dusk sky)
      if (activeEvent?.kind === "geese" && !reducedMotion) {
        const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
        const startX = activeEvent.dir === 1 ? -34 : bgW + 34;
        const endX = activeEvent.dir === 1 ? bgW + 96 : -96;
        const leadX = lerp(startX, endX, u);
        const leadY =
          lerp(bgH * activeEvent.startYRatio, bgH * activeEvent.endYRatio, u) +
          Math.sin(u * Math.PI * 2) * 8;
        const edgeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.88, 1, u));

        const formation = [
          { ox: 0, oy: 0, s: 1.0, p: 0 },
          { ox: -16, oy: -9, s: 0.92, p: 0.8 },
          { ox: -18, oy: 9, s: 0.9, p: 1.5 },
          { ox: -33, oy: -18, s: 0.84, p: 2.2 },
          { ox: -35, oy: 19, s: 0.82, p: 2.9 },
          { ox: -50, oy: -26, s: 0.76, p: 3.6 },
          { ox: -54, oy: 28, s: 0.74, p: 4.3 },
        ] as const;

        for (const g of formation) {
          const gx = leadX + activeEvent.dir * g.ox;
          const gy = leadY + g.oy + Math.sin(activeEvent.elapsed * 1.4 + g.p) * 1.6;
          const fade = verticalFade(gy, bgH) * edgeAlpha;
          drawMigratingGoose(
            ctx,
            gx,
            gy,
            activeEvent.dir,
            g.s,
            activeEvent.elapsed * 4.6 + g.p,
            isLight,
            clamp(fade * 0.88 * alphaBoost, 0, 0.95),
          );
        }
      }

      // Uncommon event: Silent Barn Owl Swoop
      if (activeEvent?.kind === "barn_owl" && !reducedMotion) {
        const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
        const startX = activeEvent.dir === 1 ? -28 : bgW + 28;
        const endX = activeEvent.dir === 1 ? bgW + 28 : -28;
        const ox = lerp(startX, endX, u);
        const swoopDip = Math.sin(u * Math.PI) * 34;
        const oy = bgH * activeEvent.baseYRatio + swoopDip;
        const dy = Math.cos(u * Math.PI) * Math.PI * 34;
        const dx = endX - startX;
        const bankAngle = clamp(Math.atan2(dy, Math.abs(dx)) * activeEvent.dir * 0.55, -0.26, 0.26);
        // Two slow hushed wingbeats early, then serene silent glide through the swoop
        const wingLift =
          u < 0.32
            ? Math.sin((u / 0.32) * Math.PI * 2) * 0.85
            : u > 0.72
              ? Math.sin(((u - 0.72) / 0.28) * Math.PI * 2) * 0.75
              : 0.15 + Math.sin(u * Math.PI * 2) * 0.12;
        const edgeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.9, 1, u));
        const fade = verticalFade(oy, bgH);
        drawBarnOwl(
          ctx,
          ox,
          oy,
          activeEvent.dir,
          bankAngle,
          wingLift,
          isLight,
          clamp(edgeAlpha * fade * 0.94 * alphaBoost, 0, 0.98),
        );
      }

      // Tumbling 5-pointed maple & lobed oak leaves
      const palette = isLight ? LEAF_COLORS_LIGHT : LEAF_COLORS_DARK;
      const veinColor = isLight ? "rgba(69, 26, 3, 0.45)" : "rgba(254, 215, 170, 0.38)";
      for (const leaf of leaves) {
        const fade = verticalFade(leaf.y, bgH);
        const alpha = leaf.alpha * fade;
        if (alpha <= 0.01) continue;
        const fill = palette[leaf.colorIdx % palette.length] ?? "#f97316";
        const flipScale = 0.26 + 0.74 * Math.abs(Math.cos(leaf.flip));

        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.rot);
        ctx.scale(1, flipScale);
        ctx.globalAlpha = alpha;
        if (leaf.kind === "maple") {
          drawMapleLeaf(ctx, leaf.size, fill, veinColor);
        } else {
          drawOakLeaf(ctx, leaf.size, fill, veinColor);
        }
        ctx.restore();
      }

      bonusPack.drawBg(ctx, state);
    },

    drawGround(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { bgW, bgH } = layout;
      if (bgW < 20 || bgH < 20) return;

      const sway = reducedMotion ? 0 : Math.sin(time * 1.1);
      const margins = getSideMargins(layout);
      const palette = isLight ? LEAF_COLORS_LIGHT : LEAF_COLORS_DARK;
      const veinColor = isLight ? "rgba(69, 26, 3, 0.38)" : "rgba(254, 215, 170, 0.34)";

      const backHillY = (u: number): number => {
        const sideLift = Math.pow(Math.cos(u * Math.PI), 2) * 28;
        return bgH - 12 - sideLift - Math.sin(u * Math.PI * 3.5 + 0.4) * 3.8;
      };
      const frontHillY = (u: number): number => {
        const sideLift = Math.pow(Math.cos(u * Math.PI), 2) * 18;
        return bgH - 6.5 - sideLift - Math.cos(u * Math.PI * 4.5) * 2.5;
      };

      // Graceful silhouetted autumn maple sapling rising naturally from outer margin hillside
      const drawMapleSapling = (side: "left" | "right", width: number, tall: boolean): void => {
        if (width < 44) return;
        const dir = side === "left" ? 1 : -1;
        const baseX =
          side === "left"
            ? clamp(width * 0.22, 12, Math.max(14, width - 22))
            : clamp(
                bgW - width * 0.22,
                margins.rightX + 22,
                Math.max(margins.rightX + 24, bgW - 12),
              );
        const hillBaseY = backHillY(clamp(baseX / bgW, 0, 1)) + 8;
        const trunkH = clamp(width * (tall ? 0.72 : 0.54), tall ? 46 : 36, tall ? 84 : 62);
        const reach = clamp(width * 0.42, 20, Math.min(width - 14, 52));
        const tipX = baseX + dir * (reach * 0.55) + sway * 2.2;
        const tipY = hillBaseY - trunkH + sway * 0.6;
        const midX = baseX + dir * (reach * 0.14) + sway * 0.8;
        const midY = hillBaseY - trunkH * 0.52;

        const barkMain = isLight ? "rgba(92, 42, 18, 0.74)" : "rgba(120, 56, 26, 0.82)";
        const barkRim = isLight ? "rgba(180, 83, 9, 0.34)" : "rgba(251, 146, 60, 0.38)";

        ctx.save();
        // Tapered curving sapling trunk rooted inside the hillside
        ctx.fillStyle = barkMain;
        ctx.beginPath();
        ctx.moveTo(baseX - 3.6, hillBaseY);
        ctx.quadraticCurveTo(midX - 2.0, midY, tipX - 0.9, tipY);
        ctx.lineTo(tipX + 0.9, tipY);
        ctx.quadraticCurveTo(midX + 2.0, midY, baseX + 3.6, hillBaseY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = barkRim;
        ctx.lineWidth = 1.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(baseX + dir * 2.8, hillBaseY - 2);
        ctx.quadraticCurveTo(midX + dir * 1.6, midY, tipX + dir * 0.6, tipY);
        ctx.stroke();

        // Natural forked boughs curving outward & inward
        const b1StartX = lerp(baseX, tipX, 0.48);
        const b1StartY = lerp(hillBaseY, tipY, 0.48);
        const b1EndX = b1StartX + dir * (reach * 0.68) + sway * 2.4;
        const b1EndY = b1StartY - trunkH * 0.24 + sway * 0.9;

        const b2StartX = lerp(baseX, tipX, 0.72);
        const b2StartY = lerp(hillBaseY, tipY, 0.72);
        const b2EndX = b2StartX - dir * (reach * 0.38) + sway * 1.6;
        const b2EndY = b2StartY - trunkH * 0.2 + sway * 0.7;

        const b3EndX = tipX + dir * (reach * 0.28) + sway * 2.6;
        const b3EndY = tipY - trunkH * 0.14 + sway * 0.8;

        ctx.strokeStyle = barkMain;
        ctx.lineCap = "round";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(b1StartX, b1StartY);
        ctx.quadraticCurveTo((b1StartX + b1EndX) * 0.5, b1StartY - 8, b1EndX, b1EndY);
        ctx.stroke();

        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(b2StartX, b2StartY);
        ctx.quadraticCurveTo((b2StartX + b2EndX) * 0.5, b2StartY - 6, b2EndX, b2EndY);
        ctx.stroke();

        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.quadraticCurveTo((tipX + b3EndX) * 0.5, tipY - 5, b3EndX, b3EndY);
        ctx.stroke();

        // Clinging warm crimson, copper & gold maple leaf clusters anchored to twig tips
        const leafClusters = [
          { x: b1EndX, y: b1EndY, size: 7.4, rot: dir * 0.35, c: 0 },
          { x: b1EndX - dir * 5, y: b1EndY - 4, size: 6.2, rot: -dir * 0.25, c: 3 },
          {
            x: lerp(b1StartX, b1EndX, 0.62),
            y: lerp(b1StartY, b1EndY, 0.62) - 4,
            size: 5.8,
            rot: 0.15,
            c: 1,
          },
          { x: b2EndX, y: b2EndY, size: 6.8, rot: -dir * 0.4, c: 4 },
          { x: b2EndX + dir * 4, y: b2EndY - 4, size: 5.6, rot: dir * 0.2, c: 0 },
          { x: tipX, y: tipY, size: 7.2, rot: 0.1, c: 1 },
          { x: b3EndX, y: b3EndY, size: 6.4, rot: dir * 0.5, c: 3 },
          { x: b3EndX - dir * 4, y: b3EndY + 3, size: 5.4, rot: -0.2, c: 2 },
        ] as const;

        for (let i = 0; i < leafClusters.length; i++) {
          const cl = leafClusters[i];
          if (!cl) continue;
          ctx.save();
          ctx.translate(cl.x, cl.y);
          ctx.rotate(cl.rot + sway * 0.12 * (i % 2 === 0 ? 1 : -0.8));
          ctx.globalAlpha = isLight ? 0.88 : 0.86;
          drawMapleLeaf(ctx, cl.size, palette[cl.c] ?? "#ea580c", veinColor);
          ctx.restore();
        }
        ctx.restore();
      };

      // Draw taller maple sapling on wider margin, plus a companion sapling on the other margin if space allows
      if (margins.rightW >= margins.leftW) {
        drawMapleSapling("right", margins.rightW, true);
        if (margins.leftW >= 58) drawMapleSapling("left", margins.leftW, false);
      } else {
        drawMapleSapling("left", margins.leftW, true);
        if (margins.rightW >= 58) drawMapleSapling("right", margins.rightW, false);
      }

      // Back warm copper-amber twilight hillside
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        ctx.lineTo(u * bgW, backHillY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      const backCarpet = ctx.createLinearGradient(0, bgH - 44, 0, bgH + 2);
      if (isLight) {
        backCarpet.addColorStop(0, "rgba(194, 65, 12, 0.44)");
        backCarpet.addColorStop(1, "rgba(124, 45, 18, 0.28)");
      } else {
        backCarpet.addColorStop(0, "rgba(217, 119, 6, 0.32)");
        backCarpet.addColorStop(1, "rgba(154, 52, 18, 0.20)");
      }
      ctx.fillStyle = backCarpet;
      ctx.fill();

      ctx.strokeStyle = isLight ? "rgba(254, 215, 170, 0.36)" : "rgba(251, 191, 36, 0.24)";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        const x = u * bgW;
        const y = backHillY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Front warm burnt-amber fallen-leaf bank
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 44; i++) {
        const u = i / 44;
        ctx.lineTo(u * bgW, frontHillY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      const frontCarpet = ctx.createLinearGradient(0, bgH - 28, 0, bgH + 2);
      if (isLight) {
        frontCarpet.addColorStop(0, "rgba(234, 88, 12, 0.52)");
        frontCarpet.addColorStop(1, "rgba(180, 83, 9, 0.34)");
      } else {
        frontCarpet.addColorStop(0, "rgba(234, 88, 12, 0.40)");
        frontCarpet.addColorStop(1, "rgba(154, 52, 18, 0.26)");
      }
      ctx.fillStyle = frontCarpet;
      ctx.fill();

      // Warm golden grass tufts & cozier red-capped toadstool mushrooms nestled in leaf bank
      const drawMarginDetails = (startX: number, width: number, seedBase: number): void => {
        if (width < 26) return;
        const grassColor = isLight ? "rgba(180, 83, 9, 0.72)" : "rgba(251, 191, 36, 0.66)";

        const tuftCount = clamp(Math.floor(width / 30), 2, 6);
        ctx.strokeStyle = grassColor;
        ctx.lineWidth = 1.25;
        ctx.lineCap = "round";
        for (let i = 0; i < tuftCount; i++) {
          const tx = startX + ((i + 0.5) / tuftCount) * width;
          const hillY = frontHillY(clamp(tx / bgW, 0, 1));
          const ty = hillY + 4 + hash01(seedBase + i * 7) * 6;
          for (let b = -1; b <= 1; b++) {
            const bh = 12 + hash01(seedBase + i * 13 + b) * 8;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.quadraticCurveTo(
              tx + b * 3.2 + sway * 1.5,
              ty - bh * 0.55,
              tx + b * 6.8 + sway * 2.6,
              ty - bh,
            );
            ctx.stroke();
          }
        }

        // Larger, cozier red-capped white-spotted toadstool mushrooms nestled in the leaf bank
        const mushX = startX + width * 0.56;
        const mushHillY = frontHillY(clamp(mushX / bgW, 0, 1));
        const mushY = clamp(mushHillY + 7, mushHillY + 2, bgH - 4);
        drawToadstool(ctx, mushX, mushY, 1.18, isLight);
        if (width >= 60) {
          drawToadstool(ctx, mushX + 15, mushY + 2, 0.82, isLight);
        }
        if (width >= 90) {
          drawToadstool(ctx, mushX - 13, mushY + 3, 0.62, isLight);
        }
      };

      drawMarginDetails(6, Math.max(0, margins.leftW - 14), 307);
      drawMarginDetails(margins.rightX + 8, Math.max(0, margins.rightW - 14), 419);

      // Crisp scattered fallen maple & oak leaves resting atop the leaf bank
      for (let i = 0; i < 20; i++) {
        const isLeft = i < 10;
        const lx = isLeft
          ? hash01(i * 5 + 1) * Math.max(bgW * 0.28, margins.leftW)
          : bgW - hash01(i * 7 + 17) * Math.max(bgW * 0.28, margins.rightW);
        const hillY = frontHillY(clamp(lx / bgW, 0, 1));
        const ly = clamp(hillY + 3 + hash01(i * 11 + 29) * 11, hillY + 1, bgH - 2);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(hash01(i * 13 + 41) * Math.PI);
        ctx.scale(1, 0.55);
        ctx.globalAlpha = isLight ? 0.76 : 0.68;
        const fill = palette[i % palette.length] ?? "#f97316";
        if (i % 2 === 0) {
          drawMapleLeaf(ctx, 5.2 + (i % 3) * 0.9, fill, veinColor);
        } else {
          drawOakLeaf(ctx, 5.4 + (i % 3) * 0.8, fill, veinColor);
        }
        ctx.restore();
      }
    },

    drawCap(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { capW, capPadX, cornerRadius: r } = layout;
      if (capW < 80) return;

      const rustle = reducedMotion ? 0 : Math.sin(time * 1.4);
      const palette = isLight ? LEAF_COLORS_LIGHT : LEAF_COLORS_DARK;
      const veinColor = isLight ? "rgba(69, 26, 3, 0.4)" : "rgba(254, 215, 170, 0.34)";

      // Drifted clusters of overlapping maple & oak leaves wrapping smoothly around both 16px shoulders
      const shoulderClusterSamples = [
        { t: 0.015, off: 2.5, size: 6.2, rot: -0.9, kind: "oak" as const, c: 2 },
        { t: 0.04, off: 4.5, size: 7.4, rot: -0.5, kind: "maple" as const, c: 0 },
        { t: 0.075, off: 5.5, size: 8.0, rot: -0.15, kind: "maple" as const, c: 1 },
        { t: 0.115, off: 4.2, size: 6.8, rot: 0.35, kind: "oak" as const, c: 3 },
        { t: 0.155, off: 2.8, size: 6.2, rot: 0.65, kind: "maple" as const, c: 4 },
        { t: 0.06, off: 1.5, size: 6.4, rot: 0.25, kind: "oak" as const, c: 5 },
        { t: 0.985, off: 2.5, size: 6.2, rot: 0.9, kind: "oak" as const, c: 2 },
        { t: 0.96, off: 4.5, size: 7.4, rot: 0.5, kind: "maple" as const, c: 1 },
        { t: 0.925, off: 5.5, size: 8.2, rot: 0.15, kind: "maple" as const, c: 0 },
        { t: 0.885, off: 4.2, size: 6.8, rot: -0.35, kind: "oak" as const, c: 4 },
        { t: 0.845, off: 2.8, size: 6.2, rot: -0.65, kind: "maple" as const, c: 3 },
        { t: 0.94, off: 1.5, size: 6.4, rot: -0.25, kind: "oak" as const, c: 5 },
      ] as const;

      for (let i = 0; i < shoulderClusterSamples.length; i++) {
        const spec = shoulderClusterSamples[i];
        if (!spec) continue;
        const pt = sampleComposerContour(spec.t, layout, 5);
        const flutter = i % 3 === 0 ? rustle * 0.07 : 0;
        ctx.save();
        ctx.translate(pt.x + pt.nx * spec.off, pt.y + pt.ny * spec.off);
        ctx.rotate(spec.rot + flutter);
        ctx.globalAlpha = isLight ? 0.92 : 0.88;
        const fill = palette[spec.c % palette.length] ?? "#ea580c";
        if (spec.kind === "maple") {
          drawMapleLeaf(ctx, spec.size, fill, veinColor);
        } else {
          drawOakLeaf(ctx, spec.size, fill, veinColor);
        }
        ctx.restore();
      }

      // Scattered resting autumn leaves lightly dotting y = capTopY across the center
      const flatStart = capPadX + r + 28;
      const flatEnd = capW - capPadX - r - 28;
      const flatSpan = Math.max(20, flatEnd - flatStart);
      for (let i = 0; i < 8; i++) {
        const u = 0.08 + (i / 7) * 0.84;
        const lx = flatStart + u * flatSpan;
        const ly = composerTopYAtX(lx, layout) - 1.5;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate((hash01(i * 17 + 5) - 0.5) * 1.6);
        ctx.scale(1, 0.58);
        ctx.globalAlpha = isLight ? 0.85 : 0.78;
        const fill = palette[(i + 1) % palette.length] ?? "#f97316";
        if (i % 2 === 0) {
          drawMapleLeaf(ctx, 5.2 + (i % 2) * 1.1, fill, veinColor);
        } else {
          drawOakLeaf(ctx, 5.4, fill, veinColor);
        }
        ctx.restore();
      }

      // 3 cute tiny acorns nestled on the rim; hide the target acorn as soon as the squirrel picks it up
      const targetAcornPickedUp =
        activeEvent?.kind === "squirrel" && !reducedMotion && activeEvent.elapsed >= 2.75;
      const acornCoords = [
        { u: 0.24, tilt: -0.35, scale: 0.92, isTarget: false },
        { u: 0.52, tilt: 0.22, scale: 1.0, isTarget: true },
        { u: 0.78, tilt: -0.25, scale: 0.88, isTarget: false },
      ] as const;

      for (const ac of acornCoords) {
        if (ac.isTarget && targetAcornPickedUp) continue;
        const pt = sampleComposerContour(ac.u, layout, 5);
        drawAcorn(ctx, pt.x, pt.y - 3.6, ac.scale, ac.tilt, isLight);
      }

      bonusPack.drawCap(ctx, state);

      if (!activeEvent || reducedMotion) return;

      // Acorn-hunting little squirrel cameo
      if (activeEvent.kind === "squirrel") {
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;
        const inEnd = 2.4;
        const nibbleEnd = 4.9;
        const startU = activeEvent.dir === 1 ? 0.02 : 0.98;
        const endU = activeEvent.dir === 1 ? 0.98 : 0.02;
        const stopU = activeEvent.targetAcornU - activeEvent.dir * 0.025;

        let contourU = stopU;
        let hopLift = 0;
        let pitch = 0;
        let sitting = 0;
        let tailTwitch = 0;
        let holdingAcorn = false;
        let alpha = 1;

        if (t < inEnd) {
          const u = easeInOutCubic(t / inEnd);
          contourU = lerp(startU, stopU, u);
          const hopWave = Math.sin(u * Math.PI * 5);
          hopLift = Math.abs(hopWave) * 7.5;
          pitch = -activeEvent.dir * Math.cos(u * Math.PI * 5) * 0.18;
          tailTwitch = Math.sin(t * 10) * 0.6;
          alpha = smoothstep(0, 0.12, u);
        } else if (t < nibbleEnd) {
          const nt = t - inEnd;
          contourU = stopU;
          sitting = 1;
          holdingAcorn = nt >= 0.35;
          tailTwitch = Math.sin(nt * 7.5);
        } else {
          const u = easeInOutCubic((t - nibbleEnd) / (dur - nibbleEnd));
          contourU = lerp(stopU, endU, u);
          const hopWave = Math.sin(u * Math.PI * 5);
          hopLift = Math.abs(hopWave) * 8.2;
          pitch = -activeEvent.dir * Math.cos(u * Math.PI * 5) * 0.2;
          tailTwitch = Math.sin(t * 11) * 0.7;
          holdingAcorn = true;
          alpha = 1 - smoothstep(0.86, 1, u);
        }

        const sample = sampleComposerContour(contourU, layout, 6);
        const surfAngle = Math.atan2(sample.ny, sample.nx) + Math.PI * 0.5;
        drawSquirrel(
          ctx,
          sample.x + sample.nx * hopLift,
          sample.y + sample.ny * hopLift,
          activeEvent.dir,
          surfAngle + pitch,
          sitting,
          tailTwitch,
          holdingAcorn,
          isLight,
          alpha,
        );
      } else if (activeEvent.kind === "hedgehog") {
        // Common event: Waddling Hedgehog with an Apple
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;
        const startU = activeEvent.dir === 1 ? 0.02 : 0.98;
        const endU = activeEvent.dir === 1 ? 0.98 : 0.02;
        const pauseStart = 3.8;
        const pauseEnd = 4.65;

        let contourU = activeEvent.pauseU;
        let stepPhase = 0;
        let sniff = 0;
        let alpha = 1;

        if (t < pauseStart) {
          const u = t / pauseStart;
          contourU = lerp(startU, activeEvent.pauseU, u);
          stepPhase = t * 18;
          alpha = smoothstep(0, 0.1, u);
        } else if (t < pauseEnd) {
          const pt = t - pauseStart;
          contourU = activeEvent.pauseU;
          stepPhase = 0;
          sniff = Math.abs(Math.sin(pt * 14));
        } else {
          const u = (t - pauseEnd) / (dur - pauseEnd);
          contourU = lerp(activeEvent.pauseU, endU, u);
          stepPhase = t * 18;
          alpha = 1 - smoothstep(0.88, 1, u);
        }

        const sample = sampleComposerContour(contourU, layout, 6);
        const surfAngle = Math.atan2(sample.ny, sample.nx) + Math.PI * 0.5;
        drawHedgehog(
          ctx,
          sample.x,
          sample.y,
          activeEvent.dir,
          surfAngle,
          stepPhase,
          sniff,
          isLight,
          alpha,
        );
      } else if (activeEvent.kind === "red_fox") {
        // Rare event: Trotting Autumn Red Fox
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;
        const inEnd = 2.8;
        const pauseEnd = 5.2;
        const startU = activeEvent.dir === 1 ? 0.02 : 0.98;
        const endU = activeEvent.dir === 1 ? 0.98 : 0.02;

        let contourU = activeEvent.pauseU;
        let stridePhase = 0;
        let paused = false;
        let headTilt = 0;
        let earTwitch = 0;
        let tailSwish = 0;
        let boundLift = 0;
        let alpha = 1;

        if (t < inEnd) {
          const u = easeInOutCubic(t / inEnd);
          contourU = lerp(startU, activeEvent.pauseU, u);
          stridePhase = t * 14;
          tailSwish = Math.sin(t * 6) * 0.35;
          alpha = smoothstep(0, 0.12, u);
        } else if (t < pauseEnd) {
          const pt = t - inEnd;
          contourU = activeEvent.pauseU;
          paused = true;
          headTilt = Math.sin(pt * 2.2) * 0.24;
          earTwitch = Math.pow(Math.max(0, Math.sin(pt * 5.8)), 4);
          tailSwish = Math.sin(pt * 3.4);
        } else {
          const u = easeInOutCubic((t - pauseEnd) / (dur - pauseEnd));
          contourU = lerp(activeEvent.pauseU, endU, u);
          stridePhase = t * 17;
          boundLift = Math.abs(Math.sin(u * Math.PI * 4)) * 5.5;
          tailSwish = Math.sin(t * 7.5) * 0.45;
          alpha = 1 - smoothstep(0.86, 1, u);
        }

        const sample = sampleComposerContour(contourU, layout, 6);
        const surfAngle = Math.atan2(sample.ny, sample.nx) + Math.PI * 0.5;
        drawRedFox(
          ctx,
          sample.x + sample.nx * boundLift,
          sample.y + sample.ny * boundLift,
          activeEvent.dir,
          surfAngle,
          stridePhase,
          paused,
          headTilt,
          earTwitch,
          tailSwish,
          isLight,
          alpha,
        );
      }
    },

    drawCorners(ctx, state) {
      const { layout, isLight } = state;
      const { corW, corH } = layout;
      if (corW < 40 || corH < 40) return;

      const glowRgb = isLight ? "234, 88, 12" : "251, 146, 60";
      for (const cx of [0, corW] as const) {
        const g = ctx.createRadialGradient(cx, corH, 2, cx, corH, 74);
        g.addColorStop(0, `rgba(${glowRgb}, ${isLight ? 0.18 : 0.17})`);
        g.addColorStop(0.55, `rgba(${glowRgb}, ${isLight ? 0.05 : 0.05})`);
        g.addColorStop(1, `rgba(${glowRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx === 0 ? 0 : corW - 74, corH - 74, 74, 74);
      }

      // Compact curling autumn corner vine tucked cleanly within ~20px of bottom corners
      const drawAutumnCornerVine = (
        originX: number,
        originY: number,
        dirX: number,
        dirY: number,
      ): void => {
        ctx.save();
        ctx.translate(originX, originY);
        ctx.scale(dirX, dirY);

        ctx.strokeStyle = isLight ? "rgba(154, 52, 18, 0.36)" : "rgba(251, 146, 60, 0.34)";
        ctx.lineWidth = 1.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(3, 2);
        ctx.bezierCurveTo(8, 8, 12, 4, 17, 6);
        ctx.moveTo(7, 6);
        ctx.bezierCurveTo(5, 11, 9, 13, 7, 16.5);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(12, 9, 1.9, 0, Math.PI * 1.65);
        ctx.stroke();

        ctx.globalAlpha = isLight ? 0.62 : 0.56;
        ctx.save();
        ctx.translate(15.8, 5.8);
        ctx.rotate(0.45);
        drawMapleLeaf(
          ctx,
          3.6,
          isLight ? "#ea580c" : "#fb923c",
          isLight ? "rgba(69, 26, 3, 0.4)" : "rgba(254, 215, 170, 0.35)",
        );
        ctx.restore();

        drawAcorn(ctx, 7.5, 15.2, 0.52, -0.35, isLight);
        ctx.restore();
      };

      drawAutumnCornerVine(0, corH, 1, -1);
      drawAutumnCornerVine(corW, corH, -1, -1);
    },
  };
}
