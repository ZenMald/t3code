import {
  clamp,
  composerTopYAtX,
  createCameoTimer,
  createEventDirector,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  getSideMargins,
  hash01,
  lerp,
  sampleComposerContour,
  verticalFade,
  type CameoTimer,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneFrameState, SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createHalloweenBonusPack,
  HALLOWEEN_BONUS_EVENTS,
  type HalloweenBonusEventId,
} from "./events/halloweenEvents";

type HalloweenEventId =
  | "ghost"
  | "witch"
  | "spider_drop"
  | "glowing_eyes"
  | "spellbook"
  | "cauldron"
  | "ufo_pumpkin"
  | HalloweenBonusEventId;

const HALLOWEEN_EVENTS: readonly WeightedEventEntry<HalloweenEventId>[] = [
  { id: "ghost", rarity: "common" },
  { id: "witch", rarity: "common" },
  { id: "spider_drop", rarity: "common" },
  { id: "glowing_eyes", rarity: "uncommon" },
  { id: "spellbook", rarity: "uncommon" },
  { id: "cauldron", rarity: "rare" },
  { id: "ufo_pumpkin", rarity: "mythic" },
  ...HALLOWEEN_BONUS_EVENTS,
];

interface Bat {
  x: number;
  y: number;
  baseY: number;
  dir: 1 | -1;
  cruiseSpeed: number;
  flapFreq: number;
  flapPhase: number;
  swoopFreq: number;
  swoopAmp: number;
  swoopPhase: number;
  depth: number;
  size: number;
  bankAngle: number;
  prevY: number;
  respawnCooldown: number;
}

interface Ember {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  driftFreq: number;
  alpha: number;
  color: string;
  isWisp: boolean;
}

interface WitchTrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface WitchCameo {
  active: boolean;
  progress: number;
  duration: number;
  dir: 1 | -1;
  startY: number;
  endY: number;
  arcLift: number;
  sparkAccum: number;
  trail: WitchTrailSpark[];
}

interface GhostCameo {
  active: boolean;
  elapsed: number;
  riseDuration: number;
  holdDuration: number;
  fadeDuration: number;
  uPos: number;
  swayPhase: number;
  wigglePhase: number;
}

interface SpiderState {
  phase: "idle" | "descending" | "dangling" | "ascending";
  elapsed: number;
  dropDepth: number;
  maxDrop: number;
  holdDuration: number;
  legPhase: number;
  justFinished: boolean;
}

interface CatState {
  blinkTimer: number;
  blinkProgress: number;
  isBlinking: boolean;
  tailPhase: number;
}

interface GlowingEyePair {
  side: "left" | "right";
  uX: number;
  uY: number;
  scale: number;
  darkColor: string;
  lightColor: string;
  glowColor: string;
  delay: number;
  tilt: number;
}

interface GlowingEyesCameo {
  active: boolean;
  elapsed: number;
  duration: number;
  pairs: GlowingEyePair[];
}

interface SpellbookRune {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 0 | 1 | 2;
  rot: number;
}

interface SpellbookCameo {
  active: boolean;
  progress: number;
  duration: number;
  dir: 1 | -1;
  startY: number;
  endY: number;
  bobAmp: number;
  flapPhase: number;
  pageTurnPhase: number;
  runeAccum: number;
  runes: SpellbookRune[];
}

interface PotionBubble {
  dx: number;
  dy: number;
  r: number;
  vy: number;
  wobblePhase: number;
  wobbleAmp: number;
  maxHeight: number;
  color: string;
  rimColor: string;
}

interface PotionPopRing {
  dx: number;
  dy: number;
  age: number;
  maxAge: number;
  radius: number;
  color: string;
}

interface CauldronCameo {
  active: boolean;
  elapsed: number;
  riseDuration: number;
  holdDuration: number;
  fadeDuration: number;
  side: "left" | "right";
  bubbleAccum: number;
  bubbles: PotionBubble[];
  popRings: PotionPopRing[];
}

interface UfoPumpkinCameo {
  active: boolean;
  elapsed: number;
  duration: number;
  dir: 1 | -1;
  targetU: number;
  lightPhase: number;
}

function pickEmberColor(isLight: boolean, r: number): { color: string; isWisp: boolean } {
  if (r < 0.16) {
    return { color: isLight ? "#0d9488" : "#5eead4", isWisp: true };
  }
  if (r < 0.58) {
    return { color: isLight ? "#ea580c" : "#fb923c", isWisp: false };
  }
  if (r < 0.8) {
    return { color: isLight ? "#d97706" : "#fbbf24", isWisp: false };
  }
  return { color: isLight ? "#7e22ce" : "#c084fc", isWisp: false };
}

function createBat(layout: SceneLayout, initialSpread: boolean, index: number): Bat {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  const depth = 0.35 + Math.random() * 0.65;
  const size = clamp(7.5 + depth * 5.0, 7.5, 12.5);
  const minY = Math.max(28, layout.bgH * 0.18);
  const maxY = Math.max(minY + 24, layout.bgH * 0.58);
  const baseY = lerp(minY, maxY, Math.random());
  const swoopAmp = 9 + Math.random() * 17;
  const swoopPhase = Math.random() * Math.PI * 2;
  const startY = baseY + Math.sin(swoopPhase) * swoopAmp;

  let x: number;
  let respawnCooldown = 0;
  if (initialSpread) {
    // Stagger across the sky and off-screen so bats never enter in lockstep
    const lane = (index + Math.random() * 0.7) / 5;
    if (lane < 0.65) {
      x = layout.bgW * (0.08 + Math.random() * 0.84);
    } else {
      x = dir === 1 ? -size * 2.5 : layout.bgW + size * 2.5;
      respawnCooldown = 0.7 + Math.random() * 3.4;
    }
  } else {
    x = dir === 1 ? -size * 2.6 : layout.bgW + size * 2.6;
    respawnCooldown = 0.8 + Math.random() * 3.8;
  }

  return {
    x,
    y: startY,
    baseY,
    dir,
    cruiseSpeed: 0.65 + Math.random() * 1.2, // 0.65 - 1.85 px/frame-unit (scaled to px/s in update)
    flapFreq: 6.5 + Math.random() * 6.0, // 6.5 - 12.5 rad/s independent per bat
    flapPhase: Math.random() * Math.PI * 2,
    swoopFreq: 0.55 + Math.random() * 0.95,
    swoopAmp,
    swoopPhase,
    depth,
    size,
    bankAngle: 0,
    prevY: startY,
    respawnCooldown,
  };
}

function createEmber(layout: SceneLayout, isLight: boolean, randomY: boolean): Ember {
  const depth = 0.25 + Math.random() * 0.75;
  const picked = pickEmberColor(isLight, Math.random());
  return {
    x: Math.random() * Math.max(1, layout.bgW),
    y: randomY ? Math.random() * Math.max(1, layout.bgH) : layout.bgH + 6 + Math.random() * 20,
    r: picked.isWisp ? 2.1 + depth * 1.9 : 1.1 + depth * 1.8,
    vx: (Math.random() - 0.5) * 10,
    vy: -(14 + depth * 26),
    phase: Math.random() * Math.PI * 2,
    driftFreq: 0.8 + Math.random() * 1.4,
    alpha: picked.isWisp ? 0.34 + depth * 0.32 : 0.38 + depth * 0.48,
    color: picked.color,
    isWisp: picked.isWisp,
  };
}

function drawCrescentPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  cutOffsetX: number,
  cutOffsetY: number,
  cutRadius: number,
): void {
  const d = Math.hypot(cutOffsetX, cutOffsetY);
  if (d <= Math.abs(radius - cutRadius) || d >= radius + cutRadius) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    return;
  }
  const a = (radius * radius - cutRadius * cutRadius + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, radius * radius - a * a));
  const mx = cx + (a * cutOffsetX) / d;
  const my = cy + (a * cutOffsetY) / d;
  const rx = (-cutOffsetY * h) / d;
  const ry = (cutOffsetX * h) / d;

  const p1x = mx + rx;
  const p1y = my + ry;
  const p2x = mx - rx;
  const p2y = my - ry;

  const outerStart = Math.atan2(p1y - cy, p1x - cx);
  const outerEnd = Math.atan2(p2y - cy, p2x - cx);

  const cutCx = cx + cutOffsetX;
  const cutCy = cy + cutOffsetY;
  const innerStart = Math.atan2(p2y - cutCy, p2x - cutCx);
  const innerEnd = Math.atan2(p1y - cutCy, p1x - cutCx);

  // Pick the long outer arc away from the cut center (phi + PI)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, outerStart, outerEnd, false);
  ctx.arc(cutCx, cutCy, cutRadius, innerStart, innerEnd, true);
  ctx.closePath();
}

function drawDetailedBat(
  ctx: CanvasRenderingContext2D,
  bat: Bat,
  isLight: boolean,
  alpha: number,
): void {
  const s = bat.size;
  const flap = Math.sin(bat.flapPhase);
  const flapDeriv = Math.cos(bat.flapPhase);
  // Wing-coupled bob: body dips slightly on downstroke, lifts on upstroke
  const bodyBob = -flap * s * 0.2;

  // Dynamic wing articulation
  const shoulderLift = -flap * s * 0.58 - s * 0.14;
  const tipLift = -flap * s * 0.92 + flapDeriv * s * 0.14;
  const wingSpread = s * (1.28 - Math.abs(flap) * 0.22);

  ctx.save();
  ctx.translate(bat.x, bat.y + bodyBob);
  ctx.rotate(clamp(bat.bankAngle, -0.34, 0.34));
  ctx.scale(bat.dir, 1);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const bodyCol = isLight
    ? bat.depth > 0.68
      ? "#1e1b4b"
      : "#4c1d95"
    : bat.depth > 0.68
      ? "#1e1b38"
      : "#2d2654";
  const wingEdgeCol = isLight ? "rgba(88, 28, 135, 0.22)" : "rgba(196, 181, 253, 0.34)";
  const rimCol = isLight
    ? "rgba(126, 34, 206, 0.36)"
    : bat.depth > 0.65
      ? "rgba(203, 213, 225, 0.86)"
      : "rgba(196, 181, 253, 0.80)";

  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = wingEdgeCol;
  ctx.lineWidth = 0.75;

  // Scalloped bat wings (left & right drawn symmetrically in bat-local space)
  for (const side of [-1, 1] as const) {
    const elbowX = side * wingSpread * 0.52;
    const elbowY = shoulderLift;
    const tipX = side * wingSpread;
    const tipY = tipLift;

    const finger1X = side * wingSpread * 0.72;
    const finger1Y = lerp(elbowY, tipY, 0.5) + s * 0.36;
    const finger2X = side * wingSpread * 0.38;
    const finger2Y = elbowY * 0.35 + s * 0.42;

    ctx.beginPath();
    ctx.moveTo(side * s * 0.16, -s * 0.08);
    // Leading edge to elbow then wingtip
    ctx.quadraticCurveTo(side * wingSpread * 0.28, elbowY - s * 0.16, elbowX, elbowY);
    ctx.quadraticCurveTo(side * wingSpread * 0.8, lerp(elbowY, tipY, 0.35) - s * 0.12, tipX, tipY);
    // 3 scalloped trailing membrane curves
    ctx.quadraticCurveTo(
      side * wingSpread * 0.82,
      lerp(tipY, finger1Y, 0.42) - s * 0.06,
      finger1X,
      finger1Y,
    );
    ctx.quadraticCurveTo(
      side * wingSpread * 0.55,
      lerp(finger1Y, finger2Y, 0.48) - s * 0.14,
      finger2X,
      finger2Y,
    );
    ctx.quadraticCurveTo(
      side * wingSpread * 0.22,
      finger2Y * 0.68 - s * 0.08,
      side * s * 0.12,
      s * 0.26,
    );
    ctx.closePath();
    ctx.fill();
    if (!isLight) {
      ctx.stroke();
    }
  }

  // Plump teardrop torso
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.22, s * 0.29, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny round head + two pointed ears
  const headY = -s * 0.18;
  const headR = s * 0.17;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  // Left & right pointed ears
  ctx.beginPath();
  ctx.moveTo(-headR * 0.85, headY - headR * 0.3);
  ctx.lineTo(-headR * 1.15, headY - headR * 1.75);
  ctx.lineTo(-headR * 0.15, headY - headR * 0.82);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(headR * 0.85, headY - headR * 0.3);
  ctx.lineTo(headR * 1.15, headY - headR * 1.75);
  ctx.lineTo(headR * 0.15, headY - headR * 0.82);
  ctx.closePath();
  ctx.fill();

  // Moonlit silver-lavender top rim highlight on wing leading edges & ear tips
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = isLight ? 0.75 : 1.25;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-wingSpread, tipLift);
  ctx.quadraticCurveTo(-wingSpread * 0.52, shoulderLift - s * 0.12, -s * 0.14, -s * 0.14);
  ctx.moveTo(s * 0.14, -s * 0.14);
  ctx.quadraticCurveTo(wingSpread * 0.52, shoulderLift - s * 0.12, wingSpread, tipLift);
  ctx.stroke();

  if (!isLight) {
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-headR * 1.12, headY - headR * 1.72);
    ctx.lineTo(-headR * 0.15, headY - headR * 0.84);
    ctx.quadraticCurveTo(0, headY - headR * 1.05, headR * 0.15, headY - headR * 0.84);
    ctx.lineTo(headR * 1.12, headY - headR * 1.72);
    ctx.stroke();
  }

  // Tiny glowing amber eyes on closer bats
  if (bat.depth > 0.52) {
    ctx.fillStyle = isLight ? "#fbbf24" : "#fde047";
    ctx.beginPath();
    ctx.arc(-headR * 0.34, headY - headR * 0.05, Math.max(0.7, s * 0.06), 0, Math.PI * 2);
    ctx.arc(headR * 0.34, headY - headR * 0.05, Math.max(0.7, s * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWitchOnBroom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  tilt: number,
  time: number,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(tilt);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const silColor = isLight ? "#2e1065" : "#0f0a1e";
  const rimColor = isLight ? "rgba(147, 51, 234, 0.45)" : "rgba(216, 180, 254, 0.52)";
  const capeFlutter = Math.sin(time * 9.5) * 2.4;

  // Broomstick shaft (angled slightly forward-up)
  ctx.strokeStyle = silColor;
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-22, 5);
  ctx.lineTo(19, -2.5);
  ctx.stroke();

  // Bristled broom tail flaring behind
  ctx.fillStyle = silColor;
  ctx.beginPath();
  ctx.moveTo(-18, 4);
  ctx.lineTo(-30, 0.5 + capeFlutter * 0.25);
  ctx.lineTo(-28, 4.5);
  ctx.lineTo(-31, 8.2 + capeFlutter * 0.2);
  ctx.lineTo(-27, 9.8);
  ctx.lineTo(-29.5, 12.2);
  ctx.lineTo(-17, 7.2);
  ctx.closePath();
  ctx.fill();

  // Twine binding band
  ctx.strokeStyle = isLight ? "#d97706" : "#fbbf24";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-18.5, 3.2);
  ctx.lineTo(-17.5, 7.6);
  ctx.stroke();

  // Flowing cape streaming behind witch
  ctx.fillStyle = silColor;
  ctx.beginPath();
  ctx.moveTo(-1, -8);
  ctx.quadraticCurveTo(-12, -8 + capeFlutter * 0.7, -23, -3 + capeFlutter);
  ctx.quadraticCurveTo(-15, 2 + capeFlutter * 0.4, -5, 2.5);
  ctx.closePath();
  ctx.fill();

  // Seated witch torso & legs
  ctx.beginPath();
  ctx.moveTo(-3.5, -10.5);
  ctx.quadraticCurveTo(3.5, -9, 5, -2);
  ctx.lineTo(7, 4.5);
  ctx.lineTo(3.5, 4.8);
  ctx.lineTo(1, 0.5);
  ctx.lineTo(-5.5, 2);
  ctx.closePath();
  ctx.fill();

  // Reaching arm holding broom
  ctx.strokeStyle = silColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(1.5, -7);
  ctx.lineTo(8.5, -1.5);
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(2.5, -12.8, 3.0, 0, Math.PI * 2);
  ctx.fill();

  // Classic tall crooked pointed witch hat + wide brim
  ctx.beginPath();
  ctx.moveTo(-5.5, -13.4);
  ctx.quadraticCurveTo(2.5, -15.4, 10.5, -14.2);
  ctx.quadraticCurveTo(2.5, -12.6, -5.5, -13.4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-1.2, -14.2);
  ctx.quadraticCurveTo(-0.5, -21, -5.5, -23.5);
  ctx.quadraticCurveTo(2.8, -21.5, 5.8, -14.3);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight silhouette highlight
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-5.5, -23.5);
  ctx.quadraticCurveTo(2.8, -21.5, 5.8, -14.3);
  ctx.moveTo(-1, -8);
  ctx.quadraticCurveTo(-12, -8 + capeFlutter * 0.7, -23, -3 + capeFlutter);
  ctx.stroke();

  // Tiny glowing lantern dangling from front tip of broom
  const lanternX = 18.2;
  const lanternY = 1.6;
  ctx.strokeStyle = silColor;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(18.5, -2.4);
  ctx.lineTo(lanternX, lanternY - 1.5);
  ctx.stroke();

  drawSoftGlow(ctx, lanternX, lanternY, 1.5, 6.2, "#fbbf24", alpha * 0.9);
  ctx.restore();
}

function drawJackOLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  rx: number,
  ry: number,
  flicker: number,
  variant: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  const cy = baseY - ry * 0.92;
  ctx.save();

  // Soft warm candlelight ambient bloom
  drawSoftGlow(
    ctx,
    x,
    cy,
    rx * 0.7,
    rx * 2.15,
    isLight ? "#f97316" : "#fb923c",
    clamp((isLight ? 0.24 : 0.34) * flicker * alphaBoost, 0, 0.65),
  );

  ctx.globalAlpha = clamp((isLight ? 0.96 : 0.94) * alphaBoost, 0, 1);

  // Curved little green-brown stem on top
  ctx.strokeStyle = isLight ? "#3f6212" : "#65a30d";
  ctx.lineWidth = Math.max(1.5, rx * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, cy - ry * 0.88);
  ctx.quadraticCurveTo(x + rx * 0.1, cy - ry * 1.38, x + rx * 0.36, cy - ry * 1.44);
  ctx.stroke();

  // Outer ribbed lobes
  const darkOrange = isLight ? "#c2410c" : "#b45309";
  const midOrange = isLight ? "#ea580c" : "#ea580c";
  const brightOrange = isLight ? "#f97316" : "#fb923c";

  ctx.fillStyle = darkOrange;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.44, cy + ry * 0.04, rx * 0.56, ry * 0.9, -0.1, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.44, cy + ry * 0.04, rx * 0.56, ry * 0.9, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Mid lobes
  ctx.fillStyle = midOrange;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.22, cy + ry * 0.02, rx * 0.52, ry * 0.96, -0.04, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.22, cy + ry * 0.02, rx * 0.52, ry * 0.96, 0.04, 0, Math.PI * 2);
  ctx.fill();

  // Center front lobe
  ctx.fillStyle = brightOrange;
  ctx.beginPath();
  ctx.ellipse(x, cy, rx * 0.46, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rib crease strokes
  ctx.strokeStyle = isLight ? "rgba(124, 45, 18, 0.36)" : "rgba(67, 20, 7, 0.48)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.ellipse(x, cy, rx * 0.44, ry * 0.98, 0, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.moveTo(x - rx * 0.44, cy - ry * 0.88);
  ctx.ellipse(x, cy, rx * 0.44, ry * 0.98, 0, Math.PI * 0.58, Math.PI * 1.42);
  ctx.stroke();

  // Glowing carved face
  const glowInner = flicker > 0.88 ? "#fef9c3" : "#fde047";
  ctx.fillStyle = glowInner;
  ctx.globalAlpha = clamp((0.78 + 0.22 * flicker) * alphaBoost, 0, 1);

  // Triangular glowing eyes (slightly tilted for mischievous charm)
  const eyeY = cy - ry * 0.16;
  const eyeDx = rx * 0.34;
  const eyeW = rx * 0.22;
  const eyeH = ry * 0.28;
  const tilt = variant % 2 === 0 ? 0.08 : -0.06;

  // Left eye
  ctx.beginPath();
  ctx.moveTo(x - eyeDx - eyeW, eyeY + eyeH * 0.45);
  ctx.lineTo(x - eyeDx + eyeW * tilt, eyeY - eyeH * 0.65);
  ctx.lineTo(x - eyeDx + eyeW * 0.9, eyeY + eyeH * 0.5);
  ctx.closePath();
  ctx.fill();

  // Right eye
  ctx.beginPath();
  ctx.moveTo(x + eyeDx + eyeW, eyeY + eyeH * 0.45);
  ctx.lineTo(x + eyeDx - eyeW * tilt, eyeY - eyeH * 0.65);
  ctx.lineTo(x + eyeDx - eyeW * 0.9, eyeY + eyeH * 0.5);
  ctx.closePath();
  ctx.fill();

  // Tiny nose triangle
  ctx.beginPath();
  ctx.moveTo(x, cy + ry * 0.04);
  ctx.lineTo(x - rx * 0.09, cy + ry * 0.2);
  ctx.lineTo(x + rx * 0.09, cy + ry * 0.2);
  ctx.closePath();
  ctx.fill();

  // Cheerful/mischievous jagged grin
  const mouthY = cy + ry * 0.34;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.52, mouthY - ry * 0.06);
  ctx.lineTo(x - rx * 0.28, mouthY + ry * 0.16);
  ctx.lineTo(x - rx * 0.14, mouthY + ry * 0.04);
  ctx.lineTo(x, mouthY + ry * 0.2);
  ctx.lineTo(x + rx * 0.14, mouthY + ry * 0.04);
  ctx.lineTo(x + rx * 0.28, mouthY + ry * 0.16);
  ctx.lineTo(x + rx * 0.52, mouthY - ry * 0.06);
  ctx.quadraticCurveTo(x, mouthY + ry * 0.44, x - rx * 0.52, mouthY - ry * 0.06);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPerchedBlackCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  cat: CatState,
  isLight: boolean,
  alphaBoost: number,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.globalAlpha = clamp((isLight ? 0.94 : 0.95) * alphaBoost, 0, 1);

  const sil = isLight ? "#1e1b2e" : "#0d0a18";
  const rim = isLight ? "rgba(126, 34, 206, 0.35)" : "rgba(196, 181, 253, 0.42)";

  // Sleek swishing curved tail curling lazily beside & slightly down the shoulder
  const swish = Math.sin(cat.tailPhase) * 4.2;
  ctx.strokeStyle = sil;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6.5, -2.5);
  ctx.bezierCurveTo(15.5, -1.5, 17.5 + swish * 0.45, -11.5, 13.2 + swish, -16.5);
  ctx.stroke();

  // Subtle moonlight highlight along tail
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(8, -2.8);
  ctx.bezierCurveTo(15.2, -2.4, 17.2 + swish * 0.45, -11.5, 13.2 + swish, -16.5);
  ctx.stroke();

  ctx.fillStyle = sil;

  // Seated body & arched back
  ctx.beginPath();
  ctx.moveTo(-6.2, 0.5);
  ctx.quadraticCurveTo(-7.2, -9.5, -2.8, -14.5);
  ctx.quadraticCurveTo(3.5, -14.2, 7.2, -6.5);
  ctx.quadraticCurveTo(8.5, -1.2, 5.2, 0.5);
  ctx.closePath();
  ctx.fill();

  // Neat front paws perched on the rim
  ctx.beginPath();
  ctx.ellipse(-4.4, 0.1, 2.3, 1.35, 0, 0, Math.PI * 2);
  ctx.ellipse(-0.4, 0.1, 2.3, 1.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const hx = -2.2;
  const hy = -17.8;
  ctx.beginPath();
  ctx.arc(hx, hy, 5.3, 0, Math.PI * 2);
  ctx.fill();

  // Pointed triangular ears
  ctx.beginPath();
  ctx.moveTo(hx - 4.7, hy - 2.4);
  ctx.lineTo(hx - 5.2, hy - 9.4);
  ctx.lineTo(hx - 0.8, hy - 4.8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(hx + 0.8, hy - 4.8);
  ctx.lineTo(hx + 4.8, hy - 9.4);
  ctx.lineTo(hx + 4.7, hy - 2.4);
  ctx.closePath();
  ctx.fill();

  // Subtle moonlight rim outline on back & ears
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(hx - 5.2, hy - 9.4);
  ctx.lineTo(hx - 0.8, hy - 4.8);
  ctx.moveTo(hx + 0.8, hy - 4.8);
  ctx.lineTo(hx + 4.8, hy - 9.4);
  ctx.quadraticCurveTo(5.6, -15, 7.2, -6.5);
  ctx.stroke();

  // Glowing golden eyes with occasional blink
  const eyeOpen = cat.isBlinking ? Math.max(0.08, 1 - Math.sin(cat.blinkProgress * Math.PI)) : 1;
  const eyeY = hy - 0.4;
  ctx.fillStyle = "#fde047";
  if (eyeOpen > 0.22) {
    ctx.beginPath();
    ctx.ellipse(hx - 2.0, eyeY, 1.35, 1.15 * eyeOpen, -0.18, 0, Math.PI * 2);
    ctx.ellipse(hx + 1.8, eyeY, 1.35, 1.15 * eyeOpen, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Tiny vertical slit pupils
    ctx.fillStyle = "#090710";
    ctx.fillRect(hx - 2.25, eyeY - 0.8 * eyeOpen, 0.5, 1.6 * eyeOpen);
    ctx.fillRect(hx + 1.55, eyeY - 0.8 * eyeOpen, 0.5, 1.6 * eyeOpen);
  } else {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(hx - 3.2, eyeY);
    ctx.lineTo(hx - 0.9, eyeY);
    ctx.moveTo(hx + 0.7, eyeY);
    ctx.lineTo(hx + 3.0, eyeY);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPeekingGhost(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  ghost: GhostCameo,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!ghost.active) return;

  const totalDur = ghost.riseDuration + ghost.holdDuration + ghost.fadeDuration;
  let liftT = 1;
  let fadeAlpha = 1;

  if (ghost.elapsed < ghost.riseDuration) {
    const t = ghost.elapsed / ghost.riseDuration;
    liftT = easeOutBack(t);
    fadeAlpha = easeOutCubic(Math.min(1, t * 1.4));
  } else if (ghost.elapsed > ghost.riseDuration + ghost.holdDuration) {
    const t = (ghost.elapsed - ghost.riseDuration - ghost.holdDuration) / ghost.fadeDuration;
    liftT = 1 - easeInOutCubic(t) * 1.15;
    fadeAlpha = 1 - easeInOutCubic(t);
  } else if (ghost.elapsed >= totalDur) {
    return;
  }

  const flatLeft = layout.capPadX + layout.cornerRadius + 30;
  const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 30;
  if (flatRight <= flatLeft) return;

  const sway = Math.sin(ghost.swayPhase) * 4.5;
  const bob = Math.sin(ghost.swayPhase * 1.7) * 2.0;
  const gx = lerp(flatLeft, flatRight, ghost.uPos) + sway;
  const rimY = composerTopYAtX(gx, layout);
  const fullHeight = 25;
  const gy = rimY + 14 - liftT * fullHeight + bob;

  ctx.save();
  // Clip cleanly at the composer top edge so the ghost emerges from BEHIND the rim!
  ctx.beginPath();
  ctx.rect(0, 0, layout.capW, rimY + 1);
  ctx.clip();

  const bodyAlpha = clamp(fadeAlpha * (isLight ? 0.86 : 0.88) * alphaBoost, 0, 0.96);

  // Ethereal lavender-white glow behind ghost
  drawSoftGlow(
    ctx,
    gx,
    gy + 4,
    9,
    20,
    isLight ? "#a855f7" : "#e9d5ff",
    bodyAlpha * (isLight ? 0.22 : 0.28),
  );

  ctx.globalAlpha = bodyAlpha;

  const armWave = Math.sin(ghost.wigglePhase * 2.3) * 2.2;
  const w = 10.5;
  const h = 15.5;

  // Translucent ghost body with waving scalloped bottom hem
  const bodyGrad = ctx.createLinearGradient(gx, gy - 11, gx, gy + h);
  if (isLight) {
    bodyGrad.addColorStop(0, "rgba(245, 243, 255, 0.98)");
    bodyGrad.addColorStop(0.65, "rgba(233, 213, 255, 0.94)");
    bodyGrad.addColorStop(1, "rgba(192, 132, 252, 0.78)");
  } else {
    bodyGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    bodyGrad.addColorStop(0.65, "rgba(233, 213, 255, 0.88)");
    bodyGrad.addColorStop(1, "rgba(192, 132, 252, 0.45)");
  }

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  // Rounded head dome
  ctx.arc(gx, gy - 1.5, w * 0.88, Math.PI, 0, false);
  // Right flank flaring gently
  ctx.quadraticCurveTo(gx + w * 1.02, gy + h * 0.48, gx + w * 1.08, gy + h);
  // Waving scalloped sheet hem (3 ripples)
  const wave1 = Math.sin(ghost.wigglePhase) * 1.8;
  const wave2 = Math.sin(ghost.wigglePhase + 2.1) * 1.8;
  const wave3 = Math.sin(ghost.wigglePhase + 4.2) * 1.8;
  ctx.quadraticCurveTo(gx + w * 0.72, gy + h - 3.6 + wave1, gx + w * 0.36, gy + h + wave2 * 0.5);
  ctx.quadraticCurveTo(gx, gy + h - 3.6 + wave2, gx - w * 0.36, gy + h + wave3 * 0.5);
  ctx.quadraticCurveTo(gx - w * 0.72, gy + h - 3.6 + wave3, gx - w * 1.08, gy + h);
  // Left flank back up
  ctx.quadraticCurveTo(gx - w * 1.02, gy + h * 0.48, gx - w * 0.88, gy - 1.5);
  ctx.closePath();
  ctx.fill();

  // Subtle violet outline in light mode so white ghost pops cleanly
  ctx.strokeStyle = isLight ? "rgba(109, 40, 217, 0.52)" : "rgba(233, 213, 255, 0.32)";
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Cute raised little "boo!" stubby arms
  ctx.fillStyle = isLight ? "rgba(248, 244, 255, 0.96)" : "rgba(248, 244, 255, 0.9)";
  ctx.beginPath();
  ctx.ellipse(gx - w * 0.98, gy + 1.8 - armWave, 3.2, 2.0, -0.55, 0, Math.PI * 2);
  ctx.ellipse(gx + w * 0.98, gy + 1.8 + armWave, 3.2, 2.0, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive wide dark eyes + little eye sparkle
  ctx.fillStyle = "#1e1b4b";
  ctx.beginPath();
  ctx.ellipse(gx - 3.1, gy - 2.0, 1.45, 1.85, 0, 0, Math.PI * 2);
  ctx.ellipse(gx + 3.1, gy - 2.0, 1.45, 1.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(gx - 3.5, gy - 2.6, 0.52, 0, Math.PI * 2);
  ctx.arc(gx + 2.7, gy - 2.6, 0.52, 0, Math.PI * 2);
  ctx.fill();

  // Tiny rosy cheeks
  ctx.fillStyle = isLight ? "rgba(244, 114, 182, 0.52)" : "rgba(244, 114, 182, 0.45)";
  ctx.beginPath();
  ctx.ellipse(gx - 5.2, gy + 0.1, 1.4, 0.85, 0, 0, Math.PI * 2);
  ctx.ellipse(gx + 5.2, gy + 0.1, 1.4, 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute surprised "boo" oval mouth
  ctx.fillStyle = "#312e81";
  ctx.beginPath();
  ctx.ellipse(gx, gy + 1.3, 1.25, 1.65, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCatenaryCobweb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  startAng: number,
  endAng: number,
  radius: number,
  spokes: number,
  rings: number,
  strokeColor: string,
  dewColor: string,
): void {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 0.8;
  ctx.lineCap = "round";

  const angles: number[] = [];
  for (let i = 0; i <= spokes; i++) {
    const u = i / spokes;
    // Slight organic angular variation on interior spokes
    const jitter =
      i === 0 || i === spokes ? 0 : (hash01(cx * 0.13 + cy * 0.07 + i * 7.1) - 0.5) * 0.05;
    angles.push(lerp(startAng, endAng, u) + jitter);
  }

  // Radial spokes
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    if (a === undefined) continue;
    const spokeLen =
      radius * (i === 0 || i === angles.length - 1 ? 1.02 : 0.92 + hash01(i * 19.3) * 0.12);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * spokeLen, cy + Math.sin(a) * spokeLen);
    ctx.stroke();
  }

  // Sagging catenary concentric silk rings
  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const frac = Math.pow(rIdx / rings, 1.12);
    const r = 8 + frac * (radius - 10);
    ctx.lineWidth = rIdx === rings ? 0.85 : 0.68;
    ctx.beginPath();
    for (let i = 0; i < angles.length - 1; i++) {
      const a0 = angles[i];
      const a1 = angles[i + 1];
      if (a0 === undefined || a1 === undefined) continue;
      const x0 = cx + Math.cos(a0) * r;
      const y0 = cy + Math.sin(a0) * r;
      const x1 = cx + Math.cos(a1) * r;
      const y1 = cy + Math.sin(a1) * r;

      // Pull control point inward toward corner anchor for authentic catenary silk sag
      const midA = (a0 + a1) * 0.5;
      const sagR = r * 0.82;
      const ctrlX = cx + Math.cos(midA) * sagR;
      const ctrlY = cy + Math.sin(midA) * sagR;

      if (i === 0) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(ctrlX, ctrlY, x1, y1);
    }
    ctx.stroke();
  }

  // Subtle glistening dewdrop glints at a few intersections
  ctx.fillStyle = dewColor;
  for (let i = 1; i < angles.length - 1; i += 2) {
    const a = angles[i];
    if (a === undefined) continue;
    const r = radius * (0.45 + (i % 3) * 0.16);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawRappellingSpider(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  spider: SpiderState,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (spider.phase === "idle" || spider.dropDepth <= 0.5) return;

  const sway = Math.sin(spider.legPhase * 0.45) * 1.4;
  const sx = anchorX + sway;
  const sy = anchorY + spider.dropDepth;

  ctx.save();
  ctx.globalAlpha = clamp((isLight ? 0.88 : 0.9) * alphaBoost, 0, 1);

  // Gossamer vertical silk thread
  ctx.strokeStyle = isLight ? "rgba(88, 28, 135, 0.38)" : "rgba(226, 232, 240, 0.44)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.quadraticCurveTo(anchorX + sway * 0.35, (anchorY + sy) * 0.5, sx, sy - 3);
  ctx.stroke();

  const bodyCol = isLight ? "#1e1b2e" : "#0b0914";
  const legCol = isLight ? "#2e1065" : "#1e1b2e";

  // 8 wiggling bent spider legs (4 per side)
  ctx.strokeStyle = legCol;
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const side of [-1, 1] as const) {
    for (let leg = 0; leg < 4; leg++) {
      const wiggle = Math.sin(spider.legPhase * 3.8 + leg * 1.45 + (side === 1 ? 0.9 : 0)) * 1.3;
      const baseAngle = -0.75 + leg * 0.52 + wiggle * 0.08;
      const kneeX = sx + side * (3.6 + (leg === 1 || leg === 2 ? 1.4 : 0.4));
      const kneeY = sy + Math.sin(baseAngle) * 3.8 - 1.2 + wiggle * 0.45;
      const footX = kneeX + side * 2.5;
      const footY = kneeY + 2.4 + Math.cos(baseAngle) * 0.9 + wiggle * 0.35;

      ctx.beginPath();
      ctx.moveTo(sx + side * 1.2, sy + (leg - 1.5) * 0.7);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }

  // Round abdomen (top, hanging upside-down) + smaller cephalothorax (bottom)
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.arc(sx, sy - 1.4, 2.75, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sx, sy + 1.8, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Tiny specular highlight on abdomen
  ctx.fillStyle = isLight ? "rgba(196, 181, 253, 0.55)" : "rgba(226, 232, 240, 0.45)";
  ctx.beginPath();
  ctx.arc(sx - 0.85, sy - 2.2, 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Two tiny glowing violet/red eyes facing down
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.arc(sx - 0.65, sy + 2.55, 0.45, 0, Math.PI * 2);
  ctx.arc(sx + 0.65, sy + 2.55, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGnarledTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  leanDir: number,
  color: string,
  rimColor?: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const midX = baseX + leanDir * height * 0.12;
  const midY = baseY - height * 0.52;
  const topX = baseX + leanDir * height * 0.24;
  const topY = baseY - height;

  // Gnarled tapered trunk
  ctx.beginPath();
  ctx.moveTo(baseX - 4.8, baseY);
  ctx.quadraticCurveTo(midX - 2.4, midY, topX - 1.1, topY + 6);
  ctx.lineTo(topX + 1.1, topY + 6);
  ctx.quadraticCurveTo(midX + 2.6, midY, baseX + 4.4, baseY);
  ctx.closePath();
  ctx.fill();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(baseX + 4.4, baseY);
    ctx.quadraticCurveTo(midX + 2.6, midY, topX + 1.1, topY + 6);
    ctx.stroke();
    ctx.strokeStyle = color;
  }

  // Crooked bare branches
  const branches: readonly {
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    ex: number;
    ey: number;
    w: number;
  }[] = [
    {
      sx: midX,
      sy: midY + 4,
      cx: midX + leanDir * 16,
      cy: midY - 8,
      ex: midX + leanDir * 30,
      ey: midY - 22,
      w: 2.0,
    },
    {
      sx: midX + leanDir * 18,
      sy: midY - 10,
      cx: midX + leanDir * 24,
      cy: midY - 22,
      ex: midX + leanDir * 20,
      ey: midY - 31,
      w: 1.2,
    },
    {
      sx: midX + leanDir * 2,
      sy: midY - 12,
      cx: midX - leanDir * 12,
      cy: midY - 24,
      ex: midX - leanDir * 24,
      ey: midY - 30,
      w: 1.7,
    },
    {
      sx: topX,
      sy: topY + 8,
      cx: topX + leanDir * 12,
      cy: topY - 4,
      ex: topX + leanDir * 24,
      ey: topY - 10,
      w: 1.5,
    },
    {
      sx: topX,
      sy: topY + 8,
      cx: topX - leanDir * 6,
      cy: topY - 8,
      ex: topX - leanDir * 15,
      ey: topY - 16,
      w: 1.3,
    },
  ];

  for (const b of branches) {
    if (rimColor) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = b.w + 0.7;
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy - 0.5);
      ctx.quadraticCurveTo(b.cx, b.cy - 0.5, b.ex, b.ey - 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(b.sx, b.sy);
    ctx.quadraticCurveTo(b.cx, b.cy, b.ex, b.ey);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTombstone(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  tilt: number,
  hasCross: boolean,
  color: string,
  rimColor: string,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(tilt);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 2);
  ctx.lineTo(-w * 0.46, -h + w * 0.45);
  ctx.arc(0, -h + w * 0.45, w * 0.46, Math.PI, 0, false);
  ctx.lineTo(w * 0.5, 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  if (hasCross) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.78);
    ctx.lineTo(0, -h * 0.36);
    ctx.moveTo(-w * 0.22, -h * 0.64);
    ctx.lineTo(w * 0.22, -h * 0.64);
    ctx.stroke();
  }

  ctx.restore();
}

function drawGlowingEyesCameo(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  cameo: GlowingEyesCameo,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!cameo.active || cameo.pairs.length === 0) return;

  const margins = getSideMargins(layout);

  for (let i = 0; i < cameo.pairs.length; i++) {
    const pair = cameo.pairs[i];
    if (!pair) continue;

    const localElapsed = cameo.elapsed - pair.delay;
    const localDur = Math.max(1.5, cameo.duration - pair.delay);
    if (localElapsed <= 0 || localElapsed >= localDur) continue;

    const u = clamp(localElapsed / localDur, 0, 1);

    // Smooth open -> glance left -> glance right -> blink once -> fade back into shadows
    let openAmt = 1;
    let fadeAmt = 1;
    let glanceX = 0;

    if (u < 0.16) {
      const t = u / 0.16;
      openAmt = easeOutCubic(t);
      fadeAmt = easeOutCubic(Math.min(1, t * 1.3));
    } else if (u < 0.34) {
      const t = (u - 0.16) / 0.18;
      glanceX = lerp(0, -1.65, easeInOutCubic(t));
    } else if (u < 0.56) {
      const t = (u - 0.34) / 0.22;
      glanceX = lerp(-1.65, 1.65, easeInOutCubic(t));
    } else if (u < 0.68) {
      const t = (u - 0.56) / 0.12;
      glanceX = lerp(1.65, 0, easeInOutCubic(t));
      openAmt = Math.max(0.06, 1 - Math.sin(t * Math.PI) * 0.94);
    } else if (u > 0.82) {
      const t = (u - 0.82) / 0.18;
      openAmt = Math.max(0.04, 1 - easeInOutCubic(t));
      fadeAmt = 1 - easeInOutCubic(t);
    }

    const cx =
      pair.side === "left"
        ? margins.leftW >= 46
          ? lerp(18, margins.leftW - 18, pair.uX)
          : 18
        : margins.rightW >= 46
          ? lerp(margins.rightX + 18, layout.bgW - 18, pair.uX)
          : layout.bgW - 18;
    const cy = lerp(layout.bgH * 0.36, layout.bgH * 0.72, pair.uY);
    const vFade = Math.max(0.55, verticalFade(cy, layout.bgH));
    const finalAlpha = clamp(fadeAmt * vFade * (isLight ? 0.92 : 0.95) * alphaBoost, 0, 1);
    if (finalAlpha <= 0.02) continue;

    const s = pair.scale;
    const halfSpacing = 6.2 * s;
    const eyeW = 4.6 * s;
    const eyeH = 2.65 * s * openAmt;
    const eyeCol = isLight ? pair.lightColor : pair.darkColor;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(pair.tilt);

    // Subtle dark shadow mist cushion behind the eyes so they pop cleanly in both Light & Dark Mode
    const mistR = 19 * s;
    const mistGrad = ctx.createRadialGradient(0, 0, 2 * s, 0, 0, mistR);
    if (isLight) {
      mistGrad.addColorStop(0, "rgba(46, 16, 101, 0.34)");
      mistGrad.addColorStop(0.58, "rgba(59, 7, 100, 0.16)");
      mistGrad.addColorStop(1, "rgba(59, 7, 100, 0)");
    } else {
      mistGrad.addColorStop(0, "rgba(7, 4, 18, 0.56)");
      mistGrad.addColorStop(0.6, "rgba(15, 10, 34, 0.24)");
      mistGrad.addColorStop(1, "rgba(15, 10, 34, 0)");
    }
    ctx.globalAlpha = clamp(fadeAmt * vFade * alphaBoost, 0, 1);
    ctx.fillStyle = mistGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, mistR * 1.15, mistR * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1] as const) {
      const ex = side * halfSpacing;
      const slant = side * -0.18;

      drawSoftGlow(
        ctx,
        ex,
        0,
        eyeW * 0.52,
        eyeW * 2.1,
        pair.glowColor,
        finalAlpha * (isLight ? 0.42 : 0.58) * Math.max(0.25, openAmt),
      );

      ctx.save();
      ctx.translate(ex, 0);
      ctx.rotate(slant);
      ctx.globalAlpha = finalAlpha;

      // Mischievous pointed almond eye silhouette
      ctx.beginPath();
      ctx.moveTo(-eyeW, 0);
      ctx.quadraticCurveTo(0, -eyeH * 1.55, eyeW, 0);
      ctx.quadraticCurveTo(0, eyeH * 1.45, -eyeW, 0);
      ctx.closePath();

      ctx.fillStyle = eyeCol;
      ctx.fill();

      if (isLight) {
        ctx.strokeStyle = "rgba(30, 14, 58, 0.45)";
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }

      // Vertical feline slit pupil glancing left & right
      if (openAmt > 0.24) {
        ctx.save();
        ctx.clip();
        const px = glanceX * s;
        ctx.fillStyle = "#090612";
        ctx.beginPath();
        ctx.ellipse(px, 0, 0.95 * s, Math.max(0.8, eyeH * 0.95), 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp specular glint
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = finalAlpha * 0.85;
        ctx.beginPath();
        ctx.arc(px - 0.9 * s, -eyeH * 0.35, 0.65 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    ctx.restore();
  }
}

function drawHauntedSpellbook(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  book: SpellbookCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  // Draw lingering shimmering rune sparkles even slightly after book exits
  if (book.runes.length > 0) {
    ctx.save();
    for (let i = 0; i < book.runes.length; i++) {
      const rn = book.runes[i];
      if (!rn) continue;
      const lifeFrac = 1 - rn.life / rn.maxLife;
      const vFade = Math.max(0.45, verticalFade(rn.y, layout.bgH));
      const a = clamp(lifeFrac * (isLight ? 0.9 : 0.94) * vFade * alphaBoost, 0, 0.98);
      if (a <= 0.02) continue;

      ctx.save();
      ctx.translate(rn.x, rn.y);
      ctx.rotate(rn.rot + rn.life * 1.4);
      ctx.globalAlpha = a;
      ctx.fillStyle = rn.color;
      ctx.strokeStyle = rn.color;
      ctx.lineWidth = 0.95;

      const sz = rn.size * (0.65 + 0.45 * lifeFrac);
      if (rn.kind === 0) {
        drawSparkleStar(ctx, 0, 0, sz, 0);
      } else if (rn.kind === 1) {
        // Arcane diamond rune
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.68, 0);
        ctx.lineTo(0, sz);
        ctx.lineTo(-sz * 0.68, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tiny mystic crescent-cross rune
        ctx.beginPath();
        ctx.moveTo(-sz * 0.7, 0);
        ctx.lineTo(sz * 0.7, 0);
        ctx.moveTo(0, -sz * 0.85);
        ctx.lineTo(0, sz * 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  if (!book.active) return;

  const u = clamp(book.progress, 0, 1);
  const bx = book.dir === 1 ? lerp(-38, layout.bgW + 38, u) : lerp(layout.bgW + 38, -38, u);
  const by = lerp(book.startY, book.endY, u) + Math.sin(u * Math.PI * 3.5) * book.bobAmp;
  const edgeFade = Math.min(1, u * 6.5, (1 - u) * 6.5);
  const vFade = Math.max(0.52, verticalFade(by, layout.bgH));
  const alpha = clamp(edgeFade * vFade * (isLight ? 0.94 : 0.96) * alphaBoost, 0, 1);
  if (alpha <= 0.02) return;

  const flap = Math.sin(book.flapPhase);
  const wingTilt = flap * 0.14;
  const pitch = Math.cos(u * Math.PI * 3.5) * 0.08 * book.dir;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(pitch);

  // Glowing violet-gold magical aura behind the floating grimoire
  const auraPulse = 0.82 + 0.18 * Math.sin(time * 4.2);
  drawSoftGlow(
    ctx,
    0,
    -1,
    11,
    28,
    isLight ? "#7e22ce" : "#a855f7",
    alpha * (isLight ? 0.26 : 0.42) * auraPulse,
  );
  drawSoftGlow(
    ctx,
    0,
    -3,
    6,
    16,
    isLight ? "#d97706" : "#fde047",
    alpha * (isLight ? 0.34 : 0.48) * auraPulse,
  );

  ctx.globalAlpha = alpha;

  const leatherCol = isLight ? "#4c1d95" : "#3b1240";
  const leatherDark = isLight ? "#2e1065" : "#1f0928";
  const goldTrim = isLight ? "#d97706" : "#fcd34d";
  const parchment = isLight ? "#fffbeb" : "#fef3c7";
  const parchmentShade = isLight ? "#fde68a" : "#d97706";
  const glyphCol = isLight ? "rgba(126, 34, 206, 0.55)" : "rgba(168, 85, 247, 0.65)";

  // Antique leather covers angled outward in a winged V-shape
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.rotate(side * (0.2 + wingTilt));

    // Outer leather board
    ctx.fillStyle = leatherCol;
    ctx.strokeStyle = leatherDark;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 3.5);
    ctx.lineTo(side * 16.5, -1.5);
    ctx.lineTo(side * 15.2, 6.2);
    ctx.lineTo(0, 8.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Antique gold corner trim accent
    ctx.strokeStyle = goldTrim;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(side * 12.2, -0.3);
    ctx.lineTo(side * 16.2, -1.3);
    ctx.lineTo(side * 15.1, 2.8);
    ctx.stroke();

    // Stacked parchment page block
    ctx.fillStyle = parchmentShade;
    ctx.beginPath();
    ctx.moveTo(0, 2.2);
    ctx.quadraticCurveTo(side * 7.5, -3.2, side * 14.5, -2.5);
    ctx.lineTo(side * 14.2, 3.8);
    ctx.lineTo(0, 6.4);
    ctx.closePath();
    ctx.fill();

    // Softly flapping top parchment page leaf
    const leafLift = flap * 2.1;
    ctx.fillStyle = parchment;
    ctx.strokeStyle = isLight ? "rgba(180, 83, 9, 0.42)" : "rgba(217, 119, 6, 0.45)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, 1.5);
    ctx.quadraticCurveTo(side * 7.2, -6.2 - leafLift, side * 14.8, -3.8 - leafLift * 0.7);
    ctx.lineTo(side * 13.8, 1.6 - leafLift * 0.3);
    ctx.quadraticCurveTo(side * 6.8, -0.6, 0, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delicate glowing arcane script lines on the open page
    ctx.strokeStyle = glyphCol;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(side * 3.2, -1.4 - leafLift * 0.25);
    ctx.lineTo(side * 10.6, -2.4 - leafLift * 0.55);
    ctx.moveTo(side * 3.4, 0.6 - leafLift * 0.15);
    ctx.lineTo(side * 9.5, -0.2 - leafLift * 0.42);
    ctx.stroke();

    ctx.restore();
  }

  // Animated single page turning periodically from right to left across the spine
  const turnCycle = book.pageTurnPhase % 2.4;
  if (turnCycle < 0.9) {
    const t = easeInOutCubic(turnCycle / 0.9);
    const angle = lerp(0.92, -0.92, t);
    const px = Math.sin(angle) * 12.5;
    const py = -Math.cos(angle) * 9.8;
    ctx.fillStyle = parchment;
    ctx.strokeStyle = isLight ? "rgba(146, 64, 14, 0.5)" : "rgba(252, 211, 77, 0.6)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, 1.6);
    ctx.quadraticCurveTo(px * 0.55, py - 2.2, px, py);
    ctx.lineTo(px * 0.9, py + 4.4);
    ctx.quadraticCurveTo(px * 0.45, py + 2.8, 0, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Embossed leather & gold central spine cap
  ctx.fillStyle = leatherDark;
  ctx.beginPath();
  ctx.ellipse(0, 5.5, 2.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = goldTrim;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1.4, 3.2);
  ctx.lineTo(1.4, 3.2);
  ctx.moveTo(-1.4, 6.2);
  ctx.lineTo(1.4, 6.2);
  ctx.stroke();

  ctx.restore();
}

function drawBubblingCauldron(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  cauldron: CauldronCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!cauldron.active) return;

  const totalDur = cauldron.riseDuration + cauldron.holdDuration + cauldron.fadeDuration;
  if (cauldron.elapsed >= totalDur) return;

  let popT = 1;
  let fadeAlpha = 1;
  if (cauldron.elapsed < cauldron.riseDuration) {
    const t = cauldron.elapsed / cauldron.riseDuration;
    popT = easeOutBack(t);
    fadeAlpha = easeOutCubic(Math.min(1, t * 1.4));
  } else if (cauldron.elapsed > cauldron.riseDuration + cauldron.holdDuration) {
    const t =
      (cauldron.elapsed - cauldron.riseDuration - cauldron.holdDuration) / cauldron.fadeDuration;
    popT = 1 - easeInOutCubic(t);
    fadeAlpha = 1 - easeInOutCubic(t);
  }

  const margins = getSideMargins(layout);
  const cx =
    cauldron.side === "left"
      ? margins.leftW >= 54
        ? margins.leftW * 0.54
        : 28
      : margins.rightW >= 54
        ? margins.rightX + margins.rightW * 0.46
        : layout.bgW - 28;
  // Perched nicely along the upper side-margin mist ridge so it stays crisp above ground hills
  const settledY = layout.bgH - clamp(layout.bgH * 0.16, 26, 46);
  const baseY = settledY + (1 - popT) * 26;

  const alpha = clamp(fadeAlpha * (isLight ? 0.94 : 0.96) * alphaBoost, 0, 1);
  if (alpha <= 0.02) return;

  const emberPulse = 0.78 + 0.22 * (0.6 * Math.sin(time * 7.4) + 0.4 * Math.sin(time * 13.2));

  ctx.save();
  ctx.translate(cx, baseY);

  // 1. Glowing orange embers & crossed logs underneath the cauldron
  drawSoftGlow(
    ctx,
    0,
    2.5,
    9.5,
    26,
    isLight ? "#ea580c" : "#fb923c",
    alpha * (isLight ? 0.34 : 0.48) * emberPulse,
  );

  ctx.globalAlpha = alpha;
  // Crossed charred firewood logs
  ctx.strokeStyle = isLight ? "#451a03" : "#1c1210";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-13, 3.5);
  ctx.lineTo(11, -0.5);
  ctx.moveTo(-10, -0.5);
  ctx.lineTo(13, 3.8);
  ctx.stroke();

  // Flickering glowing orange-gold ember coals
  const emberCoords: readonly { x: number; y: number; r: number }[] = [
    { x: -6.5, y: 2.2, r: 2.0 },
    { x: 0.5, y: 2.8, r: 2.3 },
    { x: 6.2, y: 2.0, r: 1.8 },
  ];
  for (let i = 0; i < emberCoords.length; i++) {
    const ec = emberCoords[i];
    if (!ec) continue;
    const flick = 0.72 + 0.28 * Math.sin(time * (8 + i * 2.7) + i);
    drawSoftGlow(ctx, ec.x, ec.y, ec.r * 0.75, ec.r * 2.5, "#fde047", alpha * flick * 0.85);
    ctx.fillStyle = "#f97316";
    ctx.globalAlpha = alpha * flick;
    ctx.beginPath();
    ctx.arc(ec.x, ec.y, ec.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Emerald-purple potion aura glowing above the cauldron mouth
  drawSoftGlow(
    ctx,
    0,
    -20,
    9,
    24,
    isLight ? "#10b981" : "#34d399",
    alpha * (isLight ? 0.26 : 0.38) * (0.85 + 0.15 * Math.sin(time * 4.5)),
  );

  // 3. Cute round cast-iron cauldron silhouette
  const ironFill = isLight ? "#2b1d3d" : "#140f24";
  const ironRim = isLight ? "#4c1d95" : "#3b2c5c";
  const ironHighlight = isLight ? "rgba(196, 181, 253, 0.32)" : "rgba(216, 180, 254, 0.36)";

  ctx.globalAlpha = alpha;
  ctx.fillStyle = ironFill;

  // Stubby cauldron legs
  ctx.beginPath();
  ctx.moveTo(-9.5, -3);
  ctx.lineTo(-11.2, 2.2);
  ctx.lineTo(-7.2, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9.5, -3);
  ctx.lineTo(11.2, 2.2);
  ctx.lineTo(7.2, 1.5);
  ctx.closePath();
  ctx.fill();

  // Side iron ring handles
  ctx.strokeStyle = ironRim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-13.8, -11.5, 3.0, Math.PI * 0.45, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(13.8, -11.5, 3.0, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.stroke();

  // Plump rounded cauldron belly
  ctx.fillStyle = ironFill;
  ctx.beginPath();
  ctx.ellipse(0, -10.2, 14.2, 11.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ironRim;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Warm orange firelight bounce along the bottom curve of the iron belly
  ctx.strokeStyle = isLight ? "rgba(234, 88, 12, 0.55)" : "rgba(251, 146, 60, 0.65)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, -10.2, 12.6, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();

  // Curved metallic specular highlight crescent on left belly
  ctx.strokeStyle = ironHighlight;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-2.5, -10.6, 8.8, Math.PI * 0.85, Math.PI * 1.28);
  ctx.stroke();

  // Flared cast-iron collar & rolled top rim
  ctx.fillStyle = ironFill;
  ctx.beginPath();
  ctx.roundRect(-12.8, -21.2, 25.6, 3.8, 1.9);
  ctx.fill();
  ctx.strokeStyle = ironRim;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Vivid bubbling emerald potion surface brimming across the rim
  const potionGrad = ctx.createLinearGradient(-10, -21.5, 10, -19.5);
  if (isLight) {
    potionGrad.addColorStop(0, "#059669");
    potionGrad.addColorStop(0.5, "#65a30d");
    potionGrad.addColorStop(1, "#7e22ce");
  } else {
    potionGrad.addColorStop(0, "#10b981");
    potionGrad.addColorStop(0.5, "#a3e635");
    potionGrad.addColorStop(1, "#c084fc");
  }
  ctx.fillStyle = potionGrad;
  ctx.beginPath();
  ctx.ellipse(0, -20.8, 10.6, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Simmering surface bubbles along the rim
  const simmer1 = 1.8 + 0.6 * Math.sin(time * 5.6);
  const simmer2 = 1.5 + 0.5 * Math.cos(time * 6.8 + 1.1);
  ctx.fillStyle = isLight ? "#10b981" : "#6ee7b7";
  ctx.beginPath();
  ctx.arc(-4.2, -21.6, simmer1, 0, Math.PI * 2);
  ctx.arc(3.8, -21.4, simmer2, 0, Math.PI * 2);
  ctx.fill();

  // 4. Rising wobbling neon-emerald & purple translucent potion bubbles
  for (let i = 0; i < cauldron.bubbles.length; i++) {
    const b = cauldron.bubbles[i];
    if (!b) continue;
    const progress = clamp(-b.dy / Math.max(1, b.maxHeight), 0, 1);
    const bx = b.dx + Math.sin(b.wobblePhase) * b.wobbleAmp;
    const by = -21.5 + b.dy;
    const r = b.r * (0.72 + 0.36 * progress);
    const bAlpha = clamp(alpha * (0.78 - progress * 0.2), 0, 0.92);

    ctx.save();
    ctx.globalAlpha = bAlpha * 0.42;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = bAlpha;
    ctx.strokeStyle = b.rimColor;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Crisp glossy specular dot on bubble
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = bAlpha * 0.85;
    ctx.beginPath();
    ctx.arc(bx - r * 0.34, by - r * 0.34, Math.max(0.55, r * 0.25), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Crisp popping bubble sparkle rings
  for (let i = 0; i < cauldron.popRings.length; i++) {
    const pr = cauldron.popRings[i];
    if (!pr) continue;
    const t = clamp(pr.age / pr.maxAge, 0, 1);
    const ringAlpha = clamp((1 - t) * alpha * 0.95, 0, 1);
    const curR = pr.radius * (0.9 + t * 1.45);
    const py = -21.5 + pr.dy;

    ctx.save();
    ctx.globalAlpha = ringAlpha;
    ctx.strokeStyle = pr.color;
    ctx.lineWidth = Math.max(0.5, 1.1 * (1 - t));
    ctx.beginPath();
    ctx.arc(pr.dx, py, curR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pr.color;
    for (let s = 0; s < 3; s++) {
      const a = (s * Math.PI * 2) / 3 + t * 0.6;
      drawSparkleStar(
        ctx,
        pr.dx + Math.cos(a) * (curR + 1.5),
        py + Math.sin(a) * (curR + 1.5),
        1.8 * (1 - t * 0.65),
        a,
      );
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawUfoPumpkinCameo(
  ctx: CanvasRenderingContext2D,
  layout: SceneLayout,
  ufo: UfoPumpkinCameo,
  time: number,
  isLight: boolean,
  alphaBoost: number,
): void {
  if (!ufo.active || ufo.elapsed >= ufo.duration) return;

  const flatLeft = layout.capPadX + layout.cornerRadius + 24;
  const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 24;
  if (flatRight <= flatLeft + 40) return;

  const targetX = lerp(flatLeft, flatRight, ufo.targetU);
  const rimY = composerTopYAtX(targetX, layout) + 0.5;
  const hoverY = Math.max(12, rimY - 28.5);
  const entryX = ufo.dir === 1 ? -30 : layout.capW + 30;
  const exitX = ufo.dir === 1 ? layout.capW + 34 : -34;

  const t = ufo.elapsed;

  // Compute UFO position, bank tilt, tractor beam strength, and pumpkin levitation
  let ufoX = targetX;
  let ufoY = hoverY;
  let ufoBank = 0;
  let ufoVisible = true;
  let beamStrength = 0;
  let beamReach = 0;
  let pumpkinLift = 0;
  let pumpkinTilt = 0;
  let pumpkinAlpha = 1;
  let zipOutFrac = 0;

  if (t < 1.1) {
    // Phase 1: Zip cleanly into upper cap canvas
    const p = t / 1.1;
    const ease = easeOutCubic(p);
    ufoX = lerp(entryX, targetX, ease);
    ufoY = lerp(8, hoverY, ease) - Math.sin(p * Math.PI) * 3.5;
    ufoBank = ufo.dir * (1 - ease) * 0.24;
    pumpkinAlpha = easeOutCubic(clamp(t / 0.45, 0, 1));
  } else if (t < 2.7) {
    // Phase 2: Shine mint-green conical tractor beam & levitate mini pumpkin ~12px!
    const p = (t - 1.1) / 1.6;
    beamStrength = easeOutCubic(clamp(p * 3.2, 0, 1));
    beamReach = easeOutCubic(clamp(p * 3.6, 0, 1));
    const liftT = easeInOutCubic(clamp((p - 0.14) / 0.86, 0, 1));
    pumpkinLift = liftT * 12.2;
    pumpkinTilt = Math.sin(p * Math.PI * 3) * 0.14 * liftT;
    ufoY = hoverY + Math.sin(t * 4.5) * 0.9;
  } else if (t < 4.2) {
    // Phase 3: Comical pause hovering with levitating mini pumpkin
    const p = (t - 2.7) / 1.5;
    beamStrength = 1;
    beamReach = 1;
    pumpkinLift = 12.2 + Math.sin(p * Math.PI * 3.2) * 1.15;
    pumpkinTilt = Math.sin(p * Math.PI * 2.4) * 0.12;
    ufoY = hoverY + Math.sin(t * 5.2) * 1.05;
    ufoBank = Math.sin(p * Math.PI * 2) * 0.04;
  } else if (t < 5.5) {
    // Phase 4: Politely set mini pumpkin back down on the composer rim
    const p = (t - 4.2) / 1.3;
    beamStrength = 1;
    beamReach = 1;
    const dropT = 1 - easeInOutCubic(p);
    pumpkinLift = dropT * 12.2;
    pumpkinTilt = Math.sin(p * Math.PI * 2) * 0.08 * dropT;
    ufoY = hoverY + Math.sin(t * 4.5) * 0.8;
  } else if (t < 6.1) {
    // Phase 5: Switch off tractor beam
    const p = (t - 5.5) / 0.6;
    beamStrength = 1 - easeInOutCubic(clamp(p * 1.5, 0, 1));
    beamReach = 1 - easeInOutCubic(clamp(p * 1.4, 0, 1));
    ufoY = hoverY - Math.sin(p * Math.PI) * 1.8;
  } else if (t < 7.15) {
    // Phase 6: Zip rapidly off-screen!
    const p = (t - 6.1) / 1.05;
    zipOutFrac = p;
    const accel = p * p * p;
    ufoX = lerp(targetX, exitX, accel);
    ufoY = lerp(hoverY, 7, accel);
    ufoBank = ufo.dir * clamp(p * 0.34, 0, 0.3);
    pumpkinAlpha = 1 - easeInOutCubic(clamp((t - 6.65) / 0.95, 0, 1));
  } else {
    ufoVisible = false;
    pumpkinAlpha = 1 - easeInOutCubic(clamp((t - 6.65) / 0.95, 0, 1));
  }

  const baseAlpha = clamp(alphaBoost, 0, 1);

  // 1. Translucent mint-green conical tractor beam (drawn behind pumpkin & UFO hull)
  if (beamStrength > 0.02 && beamReach > 0.02) {
    const beamTopY = ufoY + 3.2;
    const beamBottomY = lerp(beamTopY + 2, rimY + 0.5, beamReach);
    const topHalfW = 4.6;
    const botHalfW = lerp(5.2, 13.5, beamReach);

    const beamGrad = ctx.createLinearGradient(ufoX, beamTopY, ufoX, beamBottomY);
    if (isLight) {
      beamGrad.addColorStop(0, "rgba(16, 185, 129, 0.52)");
      beamGrad.addColorStop(0.55, "rgba(52, 211, 153, 0.28)");
      beamGrad.addColorStop(1, "rgba(16, 185, 129, 0.08)");
    } else {
      beamGrad.addColorStop(0, "rgba(110, 231, 183, 0.54)");
      beamGrad.addColorStop(0.55, "rgba(52, 211, 153, 0.26)");
      beamGrad.addColorStop(1, "rgba(16, 185, 129, 0.06)");
    }

    ctx.save();
    ctx.globalAlpha = clamp(beamStrength * baseAlpha, 0, 1);
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(ufoX - topHalfW, beamTopY);
    ctx.lineTo(ufoX + topHalfW, beamTopY);
    ctx.lineTo(ufoX + botHalfW, beamBottomY);
    ctx.lineTo(ufoX - botHalfW, beamBottomY);
    ctx.closePath();
    ctx.fill();

    // Animated rising translucent mint energy rings inside the tractor beam
    ctx.strokeStyle = isLight ? "rgba(5, 150, 105, 0.58)" : "rgba(167, 243, 208, 0.72)";
    ctx.lineWidth = 0.85;
    for (let r = 0; r < 3; r++) {
      const ringPhase = (1 - ((time * 1.45 + r / 3) % 1)) * beamReach;
      const ry = lerp(beamTopY + 2, beamBottomY - 1, ringPhase);
      const rw = lerp(topHalfW + 0.5, botHalfW - 1, ringPhase);
      ctx.globalAlpha = clamp(
        beamStrength * Math.sin(ringPhase * Math.PI) * 0.8 * baseAlpha,
        0,
        0.9,
      );
      ctx.beginPath();
      ctx.ellipse(ufoX, ry, rw, 1.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Cute mini round pumpkin being abducted & politely set back down
  if (pumpkinAlpha > 0.02) {
    const px = targetX + (pumpkinLift > 0.2 ? Math.sin(time * 5.8) * 0.9 : 0);
    const py = rimY - pumpkinLift;

    ctx.save();
    ctx.translate(px, py - 4.8);
    ctx.rotate(pumpkinTilt);
    ctx.translate(-px, -(py - 4.8));

    if (pumpkinLift > 0.5) {
      drawSoftGlow(
        ctx,
        px,
        py - 4.6,
        5.2,
        11.5,
        isLight ? "#10b981" : "#6ee7b7",
        clamp(0.32 * beamStrength * pumpkinAlpha * baseAlpha, 0, 0.6),
      );
    }

    drawJackOLantern(ctx, px, py, 6.4, 5.1, 0.92, 2, isLight, pumpkinAlpha * alphaBoost);
    ctx.restore();
  }

  // 3. Charming retro miniature metallic silver UFO saucer
  if (ufoVisible) {
    ctx.save();

    // Warp speed streaks during rapid zip-away
    if (zipOutFrac > 0.12) {
      const streakAlpha = clamp((1 - zipOutFrac) * 0.85 * baseAlpha, 0, 0.9);
      ctx.strokeStyle = isLight ? "#059669" : "#67e8f9";
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      ctx.globalAlpha = streakAlpha;
      for (let s = -1; s <= 1; s++) {
        const sy = ufoY + s * 3.0;
        const tailLen = 10 + zipOutFrac * 20;
        ctx.beginPath();
        ctx.moveTo(ufoX - ufo.dir * 10, sy);
        ctx.lineTo(ufoX - ufo.dir * (10 + tailLen), sy);
        ctx.stroke();
      }
    }

    ctx.translate(ufoX, ufoY);
    ctx.rotate(ufoBank);
    ctx.globalAlpha = clamp((isLight ? 0.96 : 0.98) * baseAlpha, 0, 1);

    // Subtle underside emitter glow
    if (beamStrength > 0.05) {
      drawSoftGlow(
        ctx,
        0,
        3.2,
        3.2,
        8.5,
        isLight ? "#10b981" : "#6ee7b7",
        beamStrength * 0.72 * baseAlpha,
      );
    }

    // Domed translucent cyan cockpit
    const domeGrad = ctx.createRadialGradient(-2, -4.8, 0.8, 0, -2.5, 6.8);
    if (isLight) {
      domeGrad.addColorStop(0, "#ecfeff");
      domeGrad.addColorStop(0.55, "#67e8f9");
      domeGrad.addColorStop(1, "#0891b2");
    } else {
      domeGrad.addColorStop(0, "#ffffff");
      domeGrad.addColorStop(0.5, "#a5f3fc");
      domeGrad.addColorStop(1, "#06b6d4");
    }
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, -1.5, 5.6, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isLight ? "#0e7490" : "rgba(207, 250, 254, 0.78)";
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Crisp white specular glint on cockpit glass
    ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
    ctx.lineWidth = 0.95;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -1.6, 3.9, Math.PI * 1.15, Math.PI * 1.44);
    ctx.stroke();

    // Metallic dark underside saucer belly
    ctx.fillStyle = isLight ? "#475569" : "#334155";
    ctx.beginPath();
    ctx.ellipse(0, 1.4, 8.6, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main brushed metallic silver flying saucer hull
    const hullGrad = ctx.createLinearGradient(0, -3.2, 0, 3.2);
    if (isLight) {
      hullGrad.addColorStop(0, "#f1f5f9");
      hullGrad.addColorStop(0.5, "#94a3b8");
      hullGrad.addColorStop(1, "#475569");
    } else {
      hullGrad.addColorStop(0, "#f8fafc");
      hullGrad.addColorStop(0.5, "#cbd5e1");
      hullGrad.addColorStop(1, "#64748b");
    }
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isLight ? "#334155" : "#e2e8f0";
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Blinking cyan & lime perimeter rim lights
    const lightCount = 5;
    const chaseSpeed = beamStrength > 0.5 ? 10.5 : 5.8;
    const activeIndex = Math.floor(ufo.lightPhase * chaseSpeed) % lightCount;
    for (let i = 0; i < lightCount; i++) {
      const frac = i / (lightCount - 1);
      const lx = lerp(-9.4, 9.4, frac);
      const ly = Math.sin(frac * Math.PI) * 1.35 + 0.1;
      const isBright = i === activeIndex || (i + 2) % lightCount === activeIndex;
      const col = i % 2 === 0 ? "#22d3ee" : "#a3e635";
      if (isBright) {
        drawSoftGlow(ctx, lx, ly, 1.15, 3.4, col, 0.92 * baseAlpha);
      } else {
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.42 * baseAlpha;
        ctx.beginPath();
        ctx.arc(lx, ly, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = clamp((isLight ? 0.96 : 0.98) * baseAlpha, 0, 1);
      }
    }

    ctx.restore();
  }
}

export function createHalloweenScene(initCtx: SceneInitContext): ThemeScene {
  let bats: Bat[] = [];
  let embers: Ember[] = [];
  let lastIsLight = initCtx.isLight;
  let forceCornersDirty = false;

  const director = createEventDirector<HalloweenEventId>("halloween", HALLOWEEN_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 16,
    maxInterval: 38,
  });
  // Natural independent cobweb spider corner cycle (in addition to EventDirector triggers)
  const spiderTimer: CameoTimer = createCameoTimer(9, 16);

  const witch: WitchCameo = {
    active: false,
    progress: 0,
    duration: 7.2,
    dir: -1,
    startY: 50,
    endY: 70,
    arcLift: 24,
    sparkAccum: 0,
    trail: [],
  };

  const ghost: GhostCameo = {
    active: false,
    elapsed: 0,
    riseDuration: 1.25,
    holdDuration: 3.4,
    fadeDuration: 1.35,
    uPos: 0.36,
    swayPhase: 0,
    wigglePhase: 0,
  };

  const spider: SpiderState = {
    phase: "idle",
    elapsed: 0,
    dropDepth: 0,
    maxDrop: 26,
    holdDuration: 3.1,
    legPhase: 0,
    justFinished: false,
  };

  const cat: CatState = {
    blinkTimer: 2.8 + Math.random() * 2.5,
    blinkProgress: 0,
    isBlinking: false,
    tailPhase: Math.random() * Math.PI * 2,
  };

  const glowingEyes: GlowingEyesCameo = {
    active: false,
    elapsed: 0,
    duration: 5.8,
    pairs: [],
  };

  const spellbook: SpellbookCameo = {
    active: false,
    progress: 0,
    duration: 7.6,
    dir: 1,
    startY: 60,
    endY: 70,
    bobAmp: 10,
    flapPhase: 0,
    pageTurnPhase: 0,
    runeAccum: 0,
    runes: [],
  };

  const cauldron: CauldronCameo = {
    active: false,
    elapsed: 0,
    riseDuration: 0.9,
    holdDuration: 5.4,
    fadeDuration: 1.2,
    side: "left",
    bubbleAccum: 0,
    bubbles: [],
    popRings: [],
  };

  const ufoPumpkin: UfoPumpkinCameo = {
    active: false,
    elapsed: 0,
    duration: 7.6,
    dir: 1,
    targetU: 0.7,
    lightPhase: 0,
  };

  const seedScene = (layout: SceneLayout, isLight: boolean, density: number): void => {
    lastIsLight = isLight;

    const batCount = clamp(Math.round(4 * density), 3, 6);
    bats = [];
    for (let i = 0; i < batCount; i++) {
      bats.push(createBat(layout, true, i));
    }
    bats.sort((a, b) => a.depth - b.depth);

    const emberCount = Math.max(10, Math.round(34 * density));
    embers = [];
    for (let i = 0; i < emberCount; i++) {
      embers.push(createEmber(layout, isLight, true));
    }
  };

  const startWitchCameo = (layout: SceneLayout): void => {
    witch.active = true;
    witch.progress = 0;
    witch.duration = 6.4 + Math.random() * 2.2;
    // Alternate flight direction, biased slightly to sweep across the right-side moon
    witch.dir = Math.random() < 0.65 ? -1 : 1;
    const upperBand = Math.max(38, layout.bgH * 0.24);
    witch.startY = upperBand + (Math.random() - 0.3) * 26;
    witch.endY = upperBand + (Math.random() - 0.5) * 32;
    witch.arcLift = 18 + Math.random() * 20;
    witch.sparkAccum = 0;
  };

  const startGhostCameo = (): void => {
    ghost.active = true;
    ghost.elapsed = 0;
    ghost.riseDuration = 1.2;
    ghost.holdDuration = 3.2 + Math.random() * 1.4;
    ghost.fadeDuration = 1.3;
    // Choose a playful spot along the flat rim between pumpkins & right-shoulder cat
    const spots = [0.28, 0.42, 0.64, 0.74] as const;
    ghost.uPos = spots[Math.floor(Math.random() * spots.length)] ?? 0.42;
    ghost.swayPhase = Math.random() * Math.PI * 2;
    ghost.wigglePhase = Math.random() * Math.PI * 2;
  };

  const startSpiderDrop = (): void => {
    spider.phase = "descending";
    spider.elapsed = 0;
    spider.dropDepth = 0;
    spider.maxDrop = 22 + Math.random() * 8;
    spider.holdDuration = 2.6 + Math.random() * 1.4;
    spiderTimer.nextDelay(18, 28);
    forceCornersDirty = true;
  };

  const startGlowingEyesCameo = (layout: SceneLayout): void => {
    const margins = getSideMargins(layout);
    const palettes: readonly { dark: string; light: string; glow: string }[] = [
      { dark: "#fbbf24", light: "#d97706", glow: "#f59e0b" },
      { dark: "#a3e635", light: "#65a30d", glow: "#84cc16" },
      { dark: "#c084fc", light: "#7e22ce", glow: "#a855f7" },
    ];
    const count = Math.random() < 0.55 ? 3 : 2;
    const preferRight = margins.rightW > margins.leftW + 16;
    const bothWide = margins.leftW >= 46 && margins.rightW >= 46;

    const pairs: GlowingEyePair[] = [];
    for (let i = 0; i < count; i++) {
      const pal = palettes[(i + Math.floor(Math.random() * palettes.length)) % palettes.length] ?? {
        dark: "#fbbf24",
        light: "#d97706",
        glow: "#f59e0b",
      };
      const side: "left" | "right" = bothWide
        ? i % 2 === 0
          ? "left"
          : "right"
        : preferRight
          ? "right"
          : "left";
      pairs.push({
        side,
        uX: 0.25 + Math.random() * 0.5,
        uY: clamp((i + 0.35 + Math.random() * 0.35) / count, 0.1, 0.9),
        scale: 0.88 + Math.random() * 0.3,
        darkColor: pal.dark,
        lightColor: pal.light,
        glowColor: pal.glow,
        delay: i * 0.26,
        tilt: (Math.random() - 0.5) * 0.14,
      });
    }

    glowingEyes.active = true;
    glowingEyes.elapsed = 0;
    glowingEyes.duration = 5.6 + Math.random() * 0.8;
    glowingEyes.pairs = pairs;
  };

  const startSpellbookCameo = (layout: SceneLayout): void => {
    spellbook.active = true;
    spellbook.progress = 0;
    spellbook.duration = 7.4 + Math.random() * 1.6;
    spellbook.dir = Math.random() < 0.5 ? 1 : -1;
    const midBand = clamp(layout.bgH * 0.32, 42, Math.max(54, layout.bgH * 0.44));
    spellbook.startY = midBand + (Math.random() - 0.5) * 18;
    spellbook.endY = midBand + (Math.random() - 0.5) * 22;
    spellbook.bobAmp = 7 + Math.random() * 6;
    spellbook.flapPhase = Math.random() * Math.PI * 2;
    spellbook.pageTurnPhase = 0.2;
    spellbook.runeAccum = 0;
  };

  const startCauldronCameo = (layout: SceneLayout): void => {
    const margins = getSideMargins(layout);
    const side: "left" | "right" =
      margins.leftW > margins.rightW + 14
        ? "left"
        : margins.rightW > margins.leftW + 14
          ? "right"
          : Math.random() < 0.5
            ? "left"
            : "right";

    cauldron.active = true;
    cauldron.elapsed = 0;
    cauldron.riseDuration = 0.9;
    cauldron.holdDuration = 5.4 + Math.random() * 1.0;
    cauldron.fadeDuration = 1.2;
    cauldron.side = side;
    cauldron.bubbleAccum = 0;
    cauldron.bubbles = [];
    cauldron.popRings = [];
  };

  const startUfoPumpkinCameo = (): void => {
    ufoPumpkin.active = true;
    ufoPumpkin.elapsed = 0;
    ufoPumpkin.duration = 7.6;
    ufoPumpkin.dir = Math.random() < 0.5 ? 1 : -1;
    // Open spots along the flat rim away from the permanent jack-o'-lanterns & right-shoulder cat
    const spots = [0.3, 0.68, 0.74] as const;
    ufoPumpkin.targetU = spots[Math.floor(Math.random() * spots.length)] ?? 0.7;
    ufoPumpkin.lightPhase = 0;
  };

  const bonusPack = createHalloweenBonusPack();

  const clearActiveCameos = (): void => {
    witch.active = false;
    ghost.active = false;
    glowingEyes.active = false;
    glowingEyes.pairs = [];
    spellbook.active = false;
    cauldron.active = false;
    cauldron.bubbles = [];
    cauldron.popRings = [];
    ufoPumpkin.active = false;
    bonusPack.clear();
    if (spider.phase !== "idle") {
      spider.phase = "idle";
      spider.dropDepth = 0;
      forceCornersDirty = true;
    }
  };

  const hasActiveDirectorCameo = (): boolean =>
    witch.active ||
    ghost.active ||
    glowingEyes.active ||
    spellbook.active ||
    cauldron.active ||
    ufoPumpkin.active ||
    bonusPack.isActive();

  const launchEvent = (eventId: HalloweenEventId, layout: SceneLayout): void => {
    switch (eventId) {
      case "ghost":
        startGhostCameo();
        break;
      case "witch":
        startWitchCameo(layout);
        break;
      case "spider_drop":
        startSpiderDrop();
        break;
      case "glowing_eyes":
        startGlowingEyesCameo(layout);
        break;
      case "spellbook":
        startSpellbookCameo(layout);
        break;
      case "cauldron":
        startCauldronCameo(layout);
        break;
      case "ufo_pumpkin":
        startUfoPumpkinCameo();
        break;
      default:
        bonusPack.launch(eventId, layout);
        break;
    }
  };

  return {
    id: "halloween",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: true,

    init(layout: SceneLayout): void {
      seedScene(layout, initCtx.isLight, initCtx.tuning.density);
    },

    triggerRandomEvent(layout: SceneLayout): void {
      clearActiveCameos();
      const eventId = director.pickNow(true);
      launchEvent(eventId, layout);
    },

    onResize(layout: SceneLayout): void {
      // Keep bats & embers gently within updated bounds
      for (let i = 0; i < bats.length; i++) {
        const b = bats[i];
        if (!b) continue;
        b.baseY = clamp(b.baseY, 24, Math.max(40, layout.bgH * 0.6));
      }
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        if (!e) continue;
        if (e.x > layout.bgW) e.x = Math.random() * layout.bgW;
        if (e.y > layout.bgH) e.y = Math.random() * layout.bgH;
      }
    },

    update(state: SceneFrameState) {
      const { layout, isLight, reducedMotion, tuning } = state;

      if (lastIsLight !== isLight) {
        lastIsLight = isLight;
        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          if (!e) continue;
          const picked = pickEmberColor(isLight, e.isWisp ? 0.05 : Math.random() * 0.8 + 0.18);
          e.color = picked.color;
        }
      }

      // Sync counts cleanly if density changes
      const targetBats = clamp(Math.round(4 * tuning.density), 3, 6);
      while (bats.length < targetBats) {
        bats.push(createBat(layout, false, bats.length));
      }
      if (bats.length > targetBats) {
        bats.length = targetBats;
      }

      const targetEmbers = Math.max(10, Math.round(34 * tuning.density));
      while (embers.length < targetEmbers) {
        embers.push(createEmber(layout, isLight, true));
      }
      if (embers.length > targetEmbers) {
        embers.length = targetEmbers;
      }

      if (reducedMotion) {
        return { capDirty: false, groundDirty: false, cornersDirty: false };
      }

      const dt = Math.min(0.1, Math.max(0, state.dtSeconds)) * tuning.speed;

      // 1. Update independent swooping bats
      for (let i = 0; i < bats.length; i++) {
        const bat = bats[i];
        if (!bat) continue;

        if (bat.respawnCooldown > 0) {
          bat.respawnCooldown -= dt;
          continue;
        }

        bat.prevY = bat.y;
        const speedPxPerSec = bat.cruiseSpeed * 56;
        bat.x += bat.dir * speedPxPerSec * dt;
        bat.flapPhase += bat.flapFreq * dt;
        bat.swoopPhase += bat.swoopFreq * dt;

        // Smooth swooping altitude + gentle secondary harmonic
        bat.y =
          bat.baseY +
          Math.sin(bat.swoopPhase) * bat.swoopAmp +
          Math.cos(bat.swoopPhase * 0.53 + i) * (bat.swoopAmp * 0.25);

        const vy = dt > 0.0001 ? (bat.y - bat.prevY) / dt : 0;
        const targetBank = clamp(Math.atan2(vy, speedPxPerSec) * 0.45, -0.32, 0.32);
        bat.bankAngle = lerp(bat.bankAngle, targetBank, clamp(dt * 7, 0, 1));

        // Respawn independently with fresh randomized speed, flap frequency, phase & altitude
        const offMargin = bat.size * 3.2 + 12;
        if (
          (bat.dir === 1 && bat.x > layout.bgW + offMargin) ||
          (bat.dir === -1 && bat.x < -offMargin)
        ) {
          bats[i] = createBat(layout, false, i);
          bats.sort((a, b) => a.depth - b.depth);
        }
      }

      // 2. Update rising eerie embers
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        if (!e) continue;
        e.phase += e.driftFreq * dt;
        e.x += (e.vx + Math.sin(e.phase) * (e.isWisp ? 16 : 9)) * dt;
        e.y += e.vy * dt;

        if (e.y < -14 || e.x < -16 || e.x > layout.bgW + 16) {
          embers[i] = createEmber(layout, isLight, false);
        }
      }

      // 3. Rarity-tiered EventDirector (30 distinct Halloween surprises)
      if (!hasActiveDirectorCameo() && layout.bgW > 100) {
        const nextEvent = director.tick(dt);
        if (nextEvent !== null) {
          launchEvent(nextEvent, layout);
        }
      }
      bonusPack.update(state);

      // 4. Update Witch on Broomstick cameo + stardust trail
      if (witch.active) {
        witch.progress += dt / witch.duration;
        witch.sparkAccum += dt;
        if (witch.sparkAccum >= 0.065 && witch.trail.length < 30) {
          witch.sparkAccum = 0;
          const u = clamp(witch.progress, 0, 1);
          const wx =
            witch.dir === 1 ? lerp(-42, layout.bgW + 42, u) : lerp(layout.bgW + 42, -42, u);
          const wy = lerp(witch.startY, witch.endY, u) - Math.sin(u * Math.PI) * witch.arcLift;
          witch.trail.push({
            x: wx - witch.dir * 24 + (Math.random() - 0.5) * 5,
            y: wy + 5 + (Math.random() - 0.5) * 5,
            vx: -witch.dir * (6 + Math.random() * 10),
            vy: 4 + Math.random() * 10,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.55,
            size: 1.4 + Math.random() * 2.1,
            color:
              Math.random() < 0.5
                ? isLight
                  ? "#9333ea"
                  : "#d8b4fe"
                : isLight
                  ? "#d97706"
                  : "#fde047",
          });
        }
        if (witch.progress >= 1.05) {
          witch.active = false;
        }
      }

      for (let i = witch.trail.length - 1; i >= 0; i--) {
        const sp = witch.trail[i];
        if (!sp) continue;
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife) {
          witch.trail.splice(i, 1);
        }
      }

      // 5. Update Friendly Peeking Ghost cameo
      if (ghost.active) {
        ghost.elapsed += dt;
        ghost.swayPhase += dt * 2.3;
        ghost.wigglePhase += dt * 4.6;
        const total = ghost.riseDuration + ghost.holdDuration + ghost.fadeDuration;
        if (ghost.elapsed >= total) {
          ghost.active = false;
        }
      }

      // 6. Update Glowing Eyes in the Dark Mist cameo
      if (glowingEyes.active) {
        glowingEyes.elapsed += dt;
        if (glowingEyes.elapsed >= glowingEyes.duration) {
          glowingEyes.active = false;
          glowingEyes.pairs = [];
        }
      }

      // 7. Update Floating Haunted Spellbook cameo + ascending rune sparkles
      if (spellbook.active) {
        spellbook.progress += dt / spellbook.duration;
        spellbook.flapPhase += dt * 4.2;
        spellbook.pageTurnPhase += dt;
        spellbook.runeAccum += dt;
        if (spellbook.runeAccum >= 0.085 && spellbook.runes.length < 28) {
          spellbook.runeAccum = 0;
          const u = clamp(spellbook.progress, 0, 1);
          const bx =
            spellbook.dir === 1 ? lerp(-38, layout.bgW + 38, u) : lerp(layout.bgW + 38, -38, u);
          const by =
            lerp(spellbook.startY, spellbook.endY, u) +
            Math.sin(u * Math.PI * 3.5) * spellbook.bobAmp;
          const kindRoll = Math.floor(Math.random() * 3);
          const kind: 0 | 1 | 2 = kindRoll === 1 ? 1 : kindRoll === 2 ? 2 : 0;
          spellbook.runes.push({
            x: bx + (Math.random() - 0.5) * 10,
            y: by - 2 + (Math.random() - 0.5) * 4,
            vx: -spellbook.dir * (4 + Math.random() * 8) + (Math.random() - 0.5) * 10,
            vy: -(16 + Math.random() * 18),
            life: 0,
            maxLife: 0.9 + Math.random() * 0.65,
            size: 1.8 + Math.random() * 1.9,
            color:
              Math.random() < 0.52
                ? isLight
                  ? "#7e22ce"
                  : "#d8b4fe"
                : isLight
                  ? "#d97706"
                  : "#fde047",
            kind,
            rot: Math.random() * Math.PI * 2,
          });
        }
        if (spellbook.progress >= 1.04) {
          spellbook.active = false;
        }
      }

      for (let i = spellbook.runes.length - 1; i >= 0; i--) {
        const rn = spellbook.runes[i];
        if (!rn) continue;
        rn.life += dt;
        rn.x += rn.vx * dt;
        rn.y += rn.vy * dt;
        if (rn.life >= rn.maxLife) {
          spellbook.runes.splice(i, 1);
        }
      }

      // 8. Update Bubbling Witch's Cauldron cameo
      if (cauldron.active) {
        cauldron.elapsed += dt;
        const totalDur = cauldron.riseDuration + cauldron.holdDuration + cauldron.fadeDuration;
        const activelyBubbling =
          cauldron.elapsed > cauldron.riseDuration * 0.45 &&
          cauldron.elapsed < cauldron.riseDuration + cauldron.holdDuration;

        if (activelyBubbling) {
          cauldron.bubbleAccum += dt;
          if (cauldron.bubbleAccum >= 0.18 && cauldron.bubbles.length < 14) {
            cauldron.bubbleAccum = 0;
            const isEmerald = Math.random() < 0.62;
            cauldron.bubbles.push({
              dx: (Math.random() - 0.5) * 14,
              dy: 0,
              r: 2.1 + Math.random() * 2.4,
              vy: -(22 + Math.random() * 18),
              wobblePhase: Math.random() * Math.PI * 2,
              wobbleAmp: 2.0 + Math.random() * 3.0,
              maxHeight: 34 + Math.random() * 38,
              color: isEmerald
                ? isLight
                  ? "#10b981"
                  : "#34d399"
                : isLight
                  ? "#9333ea"
                  : "#c084fc",
              rimColor: isEmerald
                ? isLight
                  ? "#047857"
                  : "#a7f3d0"
                : isLight
                  ? "#6b21a8"
                  : "#e9d5ff",
            });
          }
        }

        for (let i = cauldron.bubbles.length - 1; i >= 0; i--) {
          const b = cauldron.bubbles[i];
          if (!b) continue;
          b.dy += b.vy * dt;
          b.wobblePhase += dt * 4.5;
          if (-b.dy >= b.maxHeight) {
            cauldron.popRings.push({
              dx: b.dx + Math.sin(b.wobblePhase) * b.wobbleAmp,
              dy: b.dy,
              age: 0,
              maxAge: 0.42,
              radius: b.r * 1.15,
              color: b.rimColor,
            });
            cauldron.bubbles.splice(i, 1);
          }
        }

        for (let i = cauldron.popRings.length - 1; i >= 0; i--) {
          const pr = cauldron.popRings[i];
          if (!pr) continue;
          pr.age += dt;
          if (pr.age >= pr.maxAge) {
            cauldron.popRings.splice(i, 1);
          }
        }

        if (cauldron.elapsed >= totalDur) {
          cauldron.active = false;
          cauldron.bubbles = [];
          cauldron.popRings = [];
        }
      }

      // 9. Update Tiny UFO Abducting a Mini Pumpkin cameo
      if (ufoPumpkin.active) {
        ufoPumpkin.elapsed += dt;
        ufoPumpkin.lightPhase += dt;
        if (ufoPumpkin.elapsed >= ufoPumpkin.duration) {
          ufoPumpkin.active = false;
        }
      }

      // 10. Update perched cat blink & tail swish
      cat.tailPhase += dt * 1.85;
      if (cat.isBlinking) {
        cat.blinkProgress += dt / 0.17;
        if (cat.blinkProgress >= 1) {
          cat.isBlinking = false;
          cat.blinkProgress = 0;
          cat.blinkTimer = 3.2 + Math.random() * 3.8;
        }
      } else {
        cat.blinkTimer -= dt;
        if (cat.blinkTimer <= 0) {
          cat.isBlinking = true;
          cat.blinkProgress = 0;
        }
      }

      // 11. Update rappelling cobweb spider (natural corner cycle + EventDirector triggers)
      let cornersDirty = forceCornersDirty;
      forceCornersDirty = false;
      if (spider.justFinished) {
        spider.justFinished = false;
      }
      if (spider.phase === "idle") {
        if (spiderTimer.tick(dt) && layout.corW > 100 && layout.corH > 60) {
          startSpiderDrop();
          cornersDirty = true;
        }
      } else {
        cornersDirty = true;
        spider.elapsed += dt;
        spider.legPhase += dt * 3.2;

        if (spider.phase === "descending") {
          const t = clamp(spider.elapsed / 1.6, 0, 1);
          spider.dropDepth = easeInOutCubic(t) * spider.maxDrop;
          if (t >= 1) {
            spider.phase = "dangling";
            spider.elapsed = 0;
          }
        } else if (spider.phase === "dangling") {
          spider.dropDepth = spider.maxDrop + Math.sin(spider.elapsed * 2.4) * 1.4;
          if (spider.elapsed >= spider.holdDuration) {
            spider.phase = "ascending";
            spider.elapsed = 0;
          }
        } else if (spider.phase === "ascending") {
          const t = clamp(spider.elapsed / 1.45, 0, 1);
          spider.dropDepth = (1 - easeInOutCubic(t)) * spider.maxDrop;
          if (t >= 1) {
            spider.phase = "idle";
            spider.dropDepth = 0;
            spider.justFinished = true;
            spiderTimer.nextDelay(18, 28);
          }
        }
      }

      return { capDirty: true, groundDirty: true, cornersDirty };
    },

    drawBg(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.bgW < 20 || layout.bgH < 20) return;

      const margins = getSideMargins(layout);

      // 1. Soft glowing crescent harvest moon peeking through twilight mist on right margin
      const moonR = clamp(Math.min(layout.bgH * 0.11, 24), 13, 24);
      const moonX =
        margins.rightW >= 74
          ? margins.rightX + margins.rightW * 0.56
          : layout.bgW - Math.max(30, moonR * 1.7);
      const moonY = clamp(layout.bgH * 0.24, moonR + 18, layout.bgH * 0.42);
      const moonFade = verticalFade(moonY, layout.bgH);

      ctx.save();
      // Twilight halo around the moon
      const moonHaloAlpha = clamp((isLight ? 0.24 : 0.32) * moonFade * alphaBoost, 0, 0.55);
      drawSoftGlow(
        ctx,
        moonX,
        moonY,
        moonR * 1.05,
        moonR * 2.8,
        isLight ? "#f59e0b" : "#fde68a",
        moonHaloAlpha,
      );

      // Crisp exact crescent moon silhouette
      ctx.globalAlpha = clamp((isLight ? 0.62 : 0.78) * moonFade * alphaBoost, 0, 0.92);
      ctx.fillStyle = isLight ? "#f59e0b" : "#fef3c7";
      drawCrescentPath(ctx, moonX, moonY, moonR, moonR * 0.44, -moonR * 0.16, moonR * 0.86);
      ctx.fill();

      // Gentle drifting twilight mist wisp across the moon's lower edge
      const mistDrift = reducedMotion ? 0 : Math.sin(time * 0.45) * 14;
      ctx.globalAlpha = clamp((isLight ? 0.14 : 0.16) * moonFade * alphaBoost, 0, 0.35);
      ctx.fillStyle = isLight ? "#c4b5fd" : "#6d28d9";
      ctx.beginPath();
      ctx.ellipse(
        moonX - 8 + mistDrift,
        moonY + moonR * 0.72,
        moonR * 1.9,
        moonR * 0.34,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      // 2. Rising eerie embers & ectoplasm wisps
      ctx.save();
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        if (!e) continue;
        const vFade = verticalFade(e.y, layout.bgH);
        if (vFade <= 0.02) continue;
        const twinkle = reducedMotion ? 0.85 : 0.65 + 0.35 * Math.sin(time * 3.1 + e.phase);
        const a = clamp(e.alpha * vFade * twinkle * alphaBoost, 0, 0.95);
        if (e.isWisp) {
          drawSoftGlow(ctx, e.x, e.y, e.r * 0.75, e.r * 2.6, e.color, a);
        } else {
          drawSoftGlow(ctx, e.x, e.y, e.r * 0.65, e.r * 2.0, e.color, a);
        }
      }
      ctx.restore();

      // 3. Witch on broomstick cameo & stardust sparkle trail
      if (witch.trail.length > 0) {
        ctx.save();
        for (let i = 0; i < witch.trail.length; i++) {
          const sp = witch.trail[i];
          if (!sp) continue;
          const lifeFrac = 1 - sp.life / sp.maxLife;
          const vFade = verticalFade(sp.y, layout.bgH);
          ctx.globalAlpha = clamp(lifeFrac * 0.85 * vFade * alphaBoost, 0, 0.95);
          ctx.fillStyle = sp.color;
          drawSparkleStar(ctx, sp.x, sp.y, sp.size * (0.5 + 0.5 * lifeFrac), sp.life * 3);
        }
        ctx.restore();
      }

      if (witch.active) {
        const u = clamp(witch.progress, 0, 1);
        const wx = witch.dir === 1 ? lerp(-42, layout.bgW + 42, u) : lerp(layout.bgW + 42, -42, u);
        const wy = lerp(witch.startY, witch.endY, u) - Math.sin(u * Math.PI) * witch.arcLift;
        const slopeY = witch.endY - witch.startY - Math.cos(u * Math.PI) * Math.PI * witch.arcLift;
        const slopeX = layout.bgW + 84;
        const tilt = clamp(Math.atan2(slopeY, slopeX) * 0.9, -0.28, 0.28);
        const edgeFade = Math.min(1, u * 6, (1 - u) * 6);
        const vFade = Math.max(0.45, verticalFade(wy, layout.bgH));
        drawWitchOnBroom(
          ctx,
          wx,
          wy,
          witch.dir,
          tilt,
          time,
          isLight,
          edgeFade * vFade * (isLight ? 0.85 : 0.92) * alphaBoost,
        );
      }

      // 4. Glowing Eyes in the Dark Mist (side margins)
      drawGlowingEyesCameo(ctx, layout, glowingEyes, isLight, alphaBoost);

      // 5. Floating Haunted Spellbook & shimmering rune sparkles
      drawHauntedSpellbook(ctx, layout, spellbook, time, isLight, alphaBoost);

      // 6. Bubbling Witch's Cauldron (side margin)
      drawBubblingCauldron(ctx, layout, cauldron, time, isLight, alphaBoost);

      // 6b. Bonus Halloween background events
      bonusPack.drawBg(ctx, state);

      // 7. Independent swooping bats (sorted back-to-front by depth for subtle parallax)
      for (let i = 0; i < bats.length; i++) {
        const bat = bats[i];
        if (!bat || bat.respawnCooldown > 0) continue;
        const vFade = isLight
          ? Math.max(0.48, verticalFade(bat.y, layout.bgH))
          : Math.max(0.84, verticalFade(bat.y, layout.bgH));
        const depthAlpha = isLight ? lerp(0.56, 0.88, bat.depth) : lerp(0.78, 0.95, bat.depth);
        drawDetailedBat(ctx, bat, isLight, depthAlpha * vFade * alphaBoost);
      }
    },

    drawGround(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.bgW < 20 || layout.bgH < 20) return;

      const { bgW, bgH } = layout;
      const margins = getSideMargins(layout);

      ctx.save();

      // 1. Haunted hillside silhouettes & diorama props on side margins
      const hillColor = isLight ? "rgba(59, 7, 100, 0.22)" : "rgba(28, 19, 54, 0.84)";
      const hillRim = isLight ? "rgba(126, 34, 206, 0.20)" : "rgba(167, 139, 250, 0.28)";
      const propColor = isLight ? "rgba(46, 16, 101, 0.44)" : "rgba(18, 12, 36, 0.94)";
      const propRim = isLight ? "rgba(126, 34, 206, 0.34)" : "rgba(196, 181, 253, 0.46)";
      const treeRim = isLight ? undefined : "rgba(196, 181, 253, 0.34)";

      // Left margin haunted hill + violet-indigo mist backlight + gnarled tree + fence posts
      if (margins.leftW >= 42) {
        const lw = Math.min(margins.leftW + 18, bgW * 0.34);
        const treeX = clamp(margins.leftW * 0.34, 20, 74);
        const treeH = clamp(margins.leftW * 0.72, 46, 86);

        // Subtle violet-indigo mist backlight behind the gnarled tree & left hillside in Dark Mode
        if (!isLight) {
          const glowCx = treeX + 10;
          const glowCy = bgH - treeH * 0.44;
          const glowR = Math.max(64, treeH * 1.18);
          const mistGrad = ctx.createRadialGradient(glowCx, glowCy, 6, glowCx, glowCy, glowR);
          mistGrad.addColorStop(0, "rgba(139, 92, 246, 0.28)");
          mistGrad.addColorStop(0.45, "rgba(99, 102, 241, 0.14)");
          mistGrad.addColorStop(1, "rgba(30, 27, 75, 0)");
          ctx.save();
          ctx.globalAlpha = clamp(alphaBoost, 0, 1.2);
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.arc(glowCx, glowCy, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = hillColor;
        ctx.beginPath();
        ctx.moveTo(0, bgH + 2);
        ctx.lineTo(0, bgH - 22);
        ctx.quadraticCurveTo(lw * 0.48, bgH - 34, lw, bgH - 6);
        ctx.lineTo(lw, bgH + 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = hillRim;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, bgH - 22);
        ctx.quadraticCurveTo(lw * 0.48, bgH - 34, lw, bgH - 6);
        ctx.stroke();

        drawGnarledTree(ctx, treeX, bgH - 14, treeH, 1, propColor, treeRim);

        if (margins.leftW >= 82) {
          // Crooked wrought-iron fence posts + tiny tilted tombstone
          const fenceStart = treeX + 22;
          const fenceCount = Math.min(4, Math.floor((margins.leftW - fenceStart - 10) / 14));
          ctx.strokeStyle = propColor;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < fenceCount; i++) {
            const px = fenceStart + i * 13;
            const tilt = (hash01(i * 11 + 3) - 0.5) * 3;
            const ph = 15 + (i % 2) * 3;
            ctx.beginPath();
            ctx.moveTo(px, bgH - 10);
            ctx.lineTo(px + tilt, bgH - 10 - ph);
            ctx.stroke();
          }
          if (fenceCount >= 2) {
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(fenceStart - 2, bgH - 18);
            ctx.lineTo(fenceStart + (fenceCount - 1) * 13 + 3, bgH - 17);
            ctx.stroke();
          }

          drawTombstone(
            ctx,
            Math.min(margins.leftW - 18, fenceStart + fenceCount * 13 + 6),
            bgH - 10,
            12,
            17,
            -0.11,
            true,
            propColor,
            propRim,
          );
        }
      }

      // Right margin haunted hill + tilted tombstones + glowing mini pumpkin in mist
      if (margins.rightW >= 42) {
        const rw = Math.min(margins.rightW + 18, bgW * 0.34);
        const rxStart = bgW - rw;

        if (!isLight) {
          const glowCx = bgW - clamp(margins.rightW * 0.36, 26, 74);
          const glowCy = bgH - 28;
          const glowR = Math.max(54, Math.min(margins.rightW * 0.8, 92));
          const mistGrad = ctx.createRadialGradient(glowCx, glowCy, 4, glowCx, glowCy, glowR);
          mistGrad.addColorStop(0, "rgba(124, 58, 237, 0.22)");
          mistGrad.addColorStop(0.5, "rgba(79, 70, 229, 0.10)");
          mistGrad.addColorStop(1, "rgba(30, 27, 75, 0)");
          ctx.save();
          ctx.globalAlpha = clamp(alphaBoost, 0, 1.2);
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.arc(glowCx, glowCy, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = hillColor;
        ctx.beginPath();
        ctx.moveTo(bgW, bgH + 2);
        ctx.lineTo(bgW, bgH - 24);
        ctx.quadraticCurveTo(bgW - rw * 0.52, bgH - 35, rxStart, bgH - 7);
        ctx.lineTo(rxStart, bgH + 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = hillRim;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(bgW, bgH - 24);
        ctx.quadraticCurveTo(bgW - rw * 0.52, bgH - 35, rxStart, bgH - 7);
        ctx.stroke();

        const t1X = bgW - clamp(margins.rightW * 0.32, 22, 66);
        drawTombstone(ctx, t1X, bgH - 14, 13, 19, 0.12, false, propColor, propRim);

        if (margins.rightW >= 78) {
          drawTombstone(ctx, t1X - 24, bgH - 12, 10.5, 15, -0.14, true, propColor, propRim);
        }

        // Glowing mini pumpkin nestled in the mist
        const pumpX =
          margins.rightW >= 88
            ? margins.rightX + clamp(margins.rightW * 0.36, 20, 56)
            : bgW - clamp(margins.rightW * 0.62, 20, 44);
        const mistFlicker = reducedMotion
          ? 0.88
          : 0.74 + 0.26 * (0.6 * Math.sin(time * 5.2 + 1.3) + 0.4 * Math.sin(time * 11.4));
        drawJackOLantern(
          ctx,
          pumpX,
          bgH - 11,
          7.2,
          5.6,
          mistFlicker,
          1,
          isLight,
          alphaBoost * 0.92,
        );
      }

      // 2. Rolling purple-indigo haunted ground fog ribbons along the bottom edge
      const drift1 = reducedMotion ? 0 : time * 0.42;
      const drift2 = reducedMotion ? 0 : time * -0.28;
      const fogLayers: readonly {
        yOffset: number;
        amp: number;
        freq: number;
        phase: number;
        col: string;
      }[] = [
        {
          yOffset: 20,
          amp: 4.5,
          freq: Math.PI * 3.2,
          phase: drift1,
          col: isLight ? "rgba(126, 34, 206, 0.11)" : "rgba(109, 40, 217, 0.16)",
        },
        {
          yOffset: 13,
          amp: 3.4,
          freq: Math.PI * 4.6,
          phase: drift2 + 1.4,
          col: isLight ? "rgba(147, 51, 234, 0.13)" : "rgba(139, 92, 246, 0.18)",
        },
        {
          yOffset: 7,
          amp: 2.3,
          freq: Math.PI * 6.0,
          phase: drift1 * 1.35 + 2.8,
          col: isLight ? "rgba(88, 28, 135, 0.10)" : "rgba(196, 181, 253, 0.12)",
        },
      ];

      for (const layer of fogLayers) {
        ctx.fillStyle = layer.col;
        ctx.globalAlpha = clamp(alphaBoost, 0, 1.25);
        ctx.beginPath();
        ctx.moveTo(0, bgH + 2);
        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * bgW;
          const sideBoost = 0.72 + 0.55 * Math.pow(Math.cos(u * Math.PI), 2);
          const y =
            bgH -
            layer.yOffset * sideBoost -
            Math.sin(u * layer.freq + layer.phase) * layer.amp -
            Math.cos(u * layer.freq * 0.55 - layer.phase * 0.7) * (layer.amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(bgW, bgH + 2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    },

    drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, time, alphaBoost, reducedMotion } = state;
      if (layout.capW < 60) return;

      // 1. Friendly Peeking Ghost (drawn first so it rises from behind the rim & wrought-iron rail!)
      drawPeekingGhost(ctx, layout, ghost, isLight, alphaBoost);

      ctx.save();
      ctx.globalAlpha = clamp(alphaBoost, 0, 1);

      const ironColor = isLight ? "#3b2454" : "#1c152e";
      const ironHighlight = isLight ? "rgba(126, 34, 206, 0.45)" : "rgba(196, 181, 253, 0.45)";
      const vineColor = isLight ? "#4c1d95" : "#3b2459";
      const thornColor = isLight ? "#7e22ce" : "#a855f7";

      // 2. Gothic wrought-iron rail hugging the flat top & curving seamlessly around BOTH 16px shoulders
      const samples = Math.max(44, Math.round(layout.capW / 10));
      const contourPts: Array<ReturnType<typeof sampleComposerContour>> = [];
      for (let i = 0; i <= samples; i++) {
        contourPts.push(sampleComposerContour(i / samples, layout, 6));
      }

      // Main wrought-iron rail stroke along contour
      ctx.strokeStyle = ironColor;
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < contourPts.length; i++) {
        const pt = contourPts[i];
        if (!pt) continue;
        const px = pt.x + pt.nx * 0.8;
        const py = pt.y + pt.ny * 0.8;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Delicate top moonlight rail highlight
      ctx.strokeStyle = ironHighlight;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let i = 0; i < contourPts.length; i++) {
        const pt = contourPts[i];
        if (!pt) continue;
        const px = pt.x + pt.nx * 1.6;
        const py = pt.y + pt.ny * 1.6;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Twisted thorny vine undulating subtly around the wrought-iron rail
      ctx.strokeStyle = vineColor;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      for (let i = 0; i < contourPts.length; i++) {
        const pt = contourPts[i];
        if (!pt) continue;
        const u = i / (contourPts.length - 1);
        const wave = Math.sin(u * Math.PI * 18) * 2.1;
        const px = pt.x + pt.nx * (2.2 + wave * 0.55);
        const py = pt.y + pt.ny * (2.2 + wave * 0.55);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Tiny gothic picket spear-finials & thorns along the rail
      const flatLeft = layout.capPadX + layout.cornerRadius + 6;
      const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 6;
      const picketSpacing = 28;
      ctx.strokeStyle = ironColor;
      ctx.fillStyle = ironColor;
      ctx.lineWidth = 1.1;
      for (let px = flatLeft + 14; px <= flatRight - 14; px += picketSpacing) {
        const py = layout.capTopY;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - 6.5);
        ctx.stroke();

        // Tiny gothic diamond spear tip
        ctx.beginPath();
        ctx.moveTo(px, py - 9.2);
        ctx.lineTo(px + 2.0, py - 6.2);
        ctx.lineTo(px, py - 4.4);
        ctx.lineTo(px - 2.0, py - 6.2);
        ctx.closePath();
        ctx.fill();
      }

      // Small curled thorns peeking off the vine
      ctx.strokeStyle = thornColor;
      ctx.lineWidth = 0.9;
      for (let i = 4; i < contourPts.length - 4; i += 6) {
        const pt = contourPts[i];
        if (!pt) continue;
        const side = i % 12 === 0 ? 1 : -1;
        const bx = pt.x + pt.nx * 2.4;
        const by = pt.y + pt.ny * 2.4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + pt.nx * 3.2 - pt.ny * side * 2.4, by + pt.ny * 3.2 + pt.nx * side * 2.4);
        ctx.stroke();
      }

      // Scrolled wrought-iron finials terminating cleanly at left & right shoulder drops
      const leftEnd = contourPts[0];
      const rightEnd = contourPts[contourPts.length - 1];
      const drawScrollFinial = (x: number, y: number, dir: -1 | 1): void => {
        ctx.strokeStyle = ironColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + dir * 5.5, y + 3.5, x + dir * 8.5, y - 3.5, x + dir * 4.2, y - 5.2);
        ctx.bezierCurveTo(x + dir * 1.8, y - 6.0, x + dir * 1.8, y - 2.8, x + dir * 3.8, y - 2.8);
        ctx.stroke();

        ctx.strokeStyle = ironHighlight;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      };

      if (leftEnd) drawScrollFinial(leftEnd.x - 0.8, leftEnd.y, -1);
      if (rightEnd) drawScrollFinial(rightEnd.x + 0.8, rightEnd.y, 1);

      ctx.restore();

      // 3. Carved Glowing Mini Jack-o'-Lanterns resting right on y = 42
      const flatSpan = Math.max(0, flatRight - flatLeft);
      if (flatSpan > 90) {
        const pumpkinSpecs: Array<{
          x: number;
          rx: number;
          ry: number;
          f1: number;
          f2: number;
          p: number;
          v: number;
        }> =
          flatSpan >= 340
            ? [
                { x: flatLeft + 34, rx: 10.5, ry: 8.2, f1: 5.1, f2: 11.7, p: 0.4, v: 0 },
                { x: flatLeft + 54, rx: 7.4, ry: 5.9, f1: 6.4, f2: 13.1, p: 2.1, v: 1 },
                {
                  x: flatLeft + flatSpan * 0.52,
                  rx: 9.6,
                  ry: 7.6,
                  f1: 4.5,
                  f2: 10.3,
                  p: 4.0,
                  v: 0,
                },
              ]
            : [
                { x: flatLeft + 32, rx: 10.0, ry: 7.8, f1: 5.1, f2: 11.7, p: 0.4, v: 0 },
                {
                  x: flatLeft + flatSpan * 0.48,
                  rx: 8.4,
                  ry: 6.7,
                  f1: 4.5,
                  f2: 10.3,
                  p: 4.0,
                  v: 1,
                },
              ];

        for (let i = 0; i < pumpkinSpecs.length; i++) {
          const spec = pumpkinSpecs[i];
          if (!spec) continue;
          const flicker = reducedMotion
            ? 0.9
            : 0.74 +
              0.26 *
                (0.58 * Math.sin(time * spec.f1 + spec.p) +
                  0.42 * Math.sin(time * spec.f2 + spec.p * 1.7));
          drawJackOLantern(
            ctx,
            spec.x,
            layout.capTopY + 0.5,
            spec.rx,
            spec.ry,
            flicker,
            spec.v,
            isLight,
            alphaBoost,
          );
        }
      }

      // 4. Perched Black Cat Silhouette sitting gracefully near the right shoulder
      if (flatSpan > 60) {
        const catX = flatRight - Math.min(28, flatSpan * 0.14);
        drawPerchedBlackCat(ctx, catX, layout.capTopY + 0.5, cat, isLight, alphaBoost);
      }

      // 5. Mythic Cameo — Tiny UFO Abducting a Mini Pumpkin
      drawUfoPumpkinCameo(ctx, layout, ufoPumpkin, time, isLight, alphaBoost);

      // 6. Bonus Halloween composer-cap events
      bonusPack.drawCap(ctx, state);
    },

    drawCorners(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      const { layout, isLight, alphaBoost } = state;
      if (layout.corW < 40 || layout.corH < 40) return;

      const webStroke = isLight
        ? `rgba(88, 28, 135, ${(0.26 * clamp(alphaBoost, 0.6, 1.3)).toFixed(3)})`
        : `rgba(226, 232, 240, ${(0.25 * clamp(alphaBoost, 0.6, 1.3)).toFixed(3)})`;
      const dewColor = isLight ? "rgba(147, 51, 234, 0.42)" : "rgba(233, 213, 255, 0.46)";

      const webR = clamp(Math.min(layout.corW, layout.corH) * 0.36, 34, 62);
      const bottomLeftWebR = clamp(Math.min(layout.corW, layout.corH) * 0.26, 36, 42);

      // Top-right delicate catenary cobweb
      drawCatenaryCobweb(
        ctx,
        layout.corW,
        0,
        Math.PI * 0.52,
        Math.PI * 0.98,
        webR,
        6,
        5,
        webStroke,
        dewColor,
      );

      // Bottom-left compact catenary cobweb hugging corner cleanly clear of controls
      drawCatenaryCobweb(
        ctx,
        0,
        layout.corH,
        -Math.PI * 0.48,
        -Math.PI * 0.02,
        bottomLeftWebR,
        6,
        4,
        webStroke,
        dewColor,
      );

      // Rappelling little spider hanging from top-right cobweb
      drawRappellingSpider(
        ctx,
        layout.corW - Math.min(20, webR * 0.36),
        10,
        spider,
        isLight,
        alphaBoost,
      );
    },
  };
}
