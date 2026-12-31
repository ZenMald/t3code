import {
  clamp,
  composerTopYAtX,
  createEventDirector,
  drawSoftGlow,
  drawSparkleStar,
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
  createSummerBonusPack,
  SUMMER_BONUS_EVENTS,
  type SummerBonusEventId,
} from "./events/summerEvents";

interface SunMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  colorIdx: number;
  alpha: number;
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  r: number;
  bio?: boolean;
}

interface SeagullCameo {
  readonly kind: "seagulls";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly baseYRatio: number;
}

interface DolphinCameo {
  readonly kind: "dolphin";
  elapsed: number;
  readonly duration: number;
  readonly side: "left" | "right";
  readonly dir: -1 | 1;
  exitSplashed: boolean;
  entrySplashed: boolean;
}

interface CrabCameo {
  readonly kind: "crab";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly pauseT: number;
}

interface HotAirBalloonEvent {
  readonly kind: "hot_air_balloon";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly baseYRatio: number;
  readonly burnerPhase: number;
}

interface SurferEvent {
  readonly kind: "surfer";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly side: "left" | "right" | "full";
  sprayAcc: number;
}

interface MessageBottleEvent {
  readonly kind: "message_bottle";
  elapsed: number;
  readonly duration: number;
  readonly dir: -1 | 1;
  readonly side: "left" | "right" | "full";
  readonly glintPhase: number;
}

interface BioluminescentWhaleEvent {
  readonly kind: "bioluminescent_whale";
  elapsed: number;
  readonly duration: number;
  readonly side: "left" | "right";
  readonly dir: -1 | 1;
  exitSplashed: boolean;
  entrySplashed: boolean;
  trailAcc: number;
}

type SummerNativeEventId =
  | "crab"
  | "seagulls"
  | "dolphin"
  | "hot_air_balloon"
  | "surfer"
  | "message_bottle"
  | "bioluminescent_whale";

type SummerEventId = SummerNativeEventId | SummerBonusEventId;

type SummerEvent =
  | CrabCameo
  | SeagullCameo
  | DolphinCameo
  | HotAirBalloonEvent
  | SurferEvent
  | MessageBottleEvent
  | BioluminescentWhaleEvent;

const SUMMER_EVENTS: readonly WeightedEventEntry<SummerEventId>[] = [
  { id: "crab", rarity: "common" },
  { id: "seagulls", rarity: "common" },
  { id: "dolphin", rarity: "common" },
  { id: "hot_air_balloon", rarity: "uncommon" },
  { id: "surfer", rarity: "uncommon" },
  { id: "message_bottle", rarity: "rare" },
  { id: "bioluminescent_whale", rarity: "mythic" },
  ...SUMMER_BONUS_EVENTS,
];

function isSummerNativeEventId(id: SummerEventId): id is SummerNativeEventId {
  return (
    id === "crab" ||
    id === "seagulls" ||
    id === "dolphin" ||
    id === "hot_air_balloon" ||
    id === "surfer" ||
    id === "message_bottle" ||
    id === "bioluminescent_whale"
  );
}

const MOTE_COLORS_DARK = ["#fde047", "#fdba74", "#fef9c3", "#fbbf24"] as const;
const MOTE_COLORS_LIGHT = ["#f59e0b", "#ea580c", "#eab308", "#fb923c"] as const;

function getSunPosition(layout: SceneLayout): { readonly x: number; readonly y: number } {
  const margins = getSideMargins(layout);
  const x =
    margins.rightW >= 54
      ? Math.min(layout.bgW - 28, margins.rightX + margins.rightW * 0.62)
      : layout.bgW * 0.89;
  return { x, y: layout.bgH - 76 };
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  leanDir: number,
  sway: number,
  sunX: number,
  isLight: boolean,
  alpha = 1,
): void {
  const tipX = baseX + leanDir * height * 0.27 + sway * 4.4;
  const tipY = baseY - height;
  const ctrlX = baseX + leanDir * height * 0.09 + sway * 1.5;
  const ctrlY = baseY - height * 0.54;
  const sunDir = sunX >= baseX ? 1 : -1;

  const trunkColor = isLight ? "rgba(120, 68, 36, 0.58)" : "rgba(92, 58, 38, 0.84)";
  const ringColor = isLight ? "rgba(69, 26, 3, 0.34)" : "rgba(251, 191, 36, 0.28)";
  const frondColor = isLight ? "rgba(21, 128, 61, 0.54)" : "rgba(21, 128, 61, 0.78)";
  const frondHighlight = isLight ? "rgba(34, 197, 94, 0.42)" : "rgba(74, 222, 128, 0.46)";
  const coconutColor = isLight ? "rgba(120, 53, 15, 0.80)" : "rgba(124, 58, 22, 0.90)";

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Tapered curved trunk
  ctx.fillStyle = trunkColor;
  ctx.beginPath();
  ctx.moveTo(baseX - 4.2, baseY);
  ctx.quadraticCurveTo(ctrlX - 2.4, ctrlY, tipX - 1.4, tipY);
  ctx.lineTo(tipX + 1.4, tipY);
  ctx.quadraticCurveTo(ctrlX + 2.4, ctrlY, baseX + 4.2, baseY);
  ctx.closePath();
  ctx.fill();

  // Warm golden sunset rim-highlight along sun-facing edge of trunk in dark mode
  if (!isLight) {
    ctx.strokeStyle = "rgba(253, 224, 71, 0.48)";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(baseX + sunDir * 3.9, baseY - 2);
    ctx.quadraticCurveTo(ctrlX + sunDir * 2.2, ctrlY, tipX + sunDir * 1.2, tipY + 1);
    ctx.stroke();
  }

  // Subtle horizontal trunk bark segments
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 0.8;
  const rings = 9;
  for (let i = 1; i < rings; i++) {
    const u = i / rings;
    const inv = 1 - u;
    const rx = inv * inv * baseX + 2 * inv * u * ctrlX + u * u * tipX;
    const ry = inv * inv * baseY + 2 * inv * u * ctrlY + u * u * tipY;
    const halfW = lerp(3.6, 1.5, u);
    ctx.beginPath();
    ctx.moveTo(rx - halfW, ry);
    ctx.lineTo(rx + halfW, ry);
    ctx.stroke();
  }

  // Lush 7-frond arching palm crown
  const frondAngles = [-2.75, -2.25, -1.7, -1.15, -0.58, -0.08, 0.38] as const;
  for (let i = 0; i < frondAngles.length; i++) {
    const angle = (frondAngles[i] ?? 0) + sway * 0.065;
    const len = height * (0.4 + (i % 2) * 0.085);
    const fx = tipX + Math.cos(angle) * len;
    const fy = tipY + Math.sin(angle) * len + len * 0.3;
    const midX = tipX + Math.cos(angle) * (len * 0.55);
    const midY = tipY + Math.sin(angle) * (len * 0.55) - 5.5;

    ctx.fillStyle = i % 2 === 0 ? frondColor : frondHighlight;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY - 4.8, fx, fy);
    ctx.quadraticCurveTo(midX, midY + 4.6, tipX, tipY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = frondColor;
    ctx.lineWidth = 1.15;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, fx, fy);
    ctx.stroke();

    if (!isLight) {
      const sunFacing = Math.cos(angle) * sunDir > -0.25;
      ctx.strokeStyle = sunFacing ? "rgba(253, 224, 71, 0.46)" : "rgba(251, 191, 36, 0.24)";
      ctx.lineWidth = sunFacing ? 1.05 : 0.75;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(midX, midY - 4.4, fx, fy);
      ctx.stroke();
    }
  }

  // Tiny cluster of 3 coconuts tucked beneath crown
  ctx.fillStyle = coconutColor;
  ctx.beginPath();
  ctx.arc(tipX - 2.3, tipY + 2.6, 2.3, 0, Math.PI * 2);
  ctx.arc(tipX + 2.2, tipY + 2.9, 2.2, 0, Math.PI * 2);
  ctx.arc(tipX, tipY + 4.6, 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (!isLight) {
    ctx.strokeStyle = "rgba(253, 224, 71, 0.42)";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(tipX + sunDir * 2.1, tipY + 2.8, 2.1, -Math.PI * 0.5, Math.PI * 0.35);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSailboat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bobAngle: number,
  dir: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bobAngle);
  ctx.scale(dir, 1);

  // Soft water reflection beneath hull
  ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.32)" : "rgba(254, 240, 138, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 3.2, 11, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden mahogany hull
  ctx.fillStyle = isLight ? "#92400e" : "#b45309";
  ctx.beginPath();
  ctx.moveTo(-11, -1.2);
  ctx.lineTo(12, -1.2);
  ctx.lineTo(8.5, 2.6);
  ctx.lineTo(-8.5, 2.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isLight ? "#fef3c7" : "#fde68a";
  ctx.fillRect(-9.2, -1.2, 19.2, 0.9);

  // Mast
  ctx.strokeStyle = isLight ? "#78350f" : "#d97706";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-0.5, -1.2);
  ctx.lineTo(-0.5, -19.5);
  ctx.stroke();

  // Billowing main sail
  ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 251, 235, 0.88)";
  ctx.beginPath();
  ctx.moveTo(-0.2, -18.5);
  ctx.quadraticCurveTo(9.8, -11, 8.8, -2.5);
  ctx.lineTo(-0.2, -2.5);
  ctx.closePath();
  ctx.fill();

  // Jib sail
  ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.88)" : "rgba(254, 249, 195, 0.78)";
  ctx.beginPath();
  ctx.moveTo(-1.1, -16.5);
  ctx.quadraticCurveTo(-7.2, -9.5, -9.2, -2.5);
  ctx.lineTo(-1.1, -2.5);
  ctx.closePath();
  ctx.fill();

  // Tiny coral pennant at masthead
  ctx.fillStyle = "#f43f5e";
  ctx.beginPath();
  ctx.moveTo(-0.5, -19.5);
  ctx.lineTo(-5.5, -18.2);
  ctx.lineTo(-0.5, -17.0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSeagull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flapPhase: number,
  isLight: boolean,
  alpha: number,
): void {
  const lift = Math.sin(flapPhase) * 4.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = isLight ? "rgba(71, 85, 105, 0.72)" : "rgba(241, 245, 249, 0.78)";
  ctx.lineWidth = 1.65;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-10, -2 + lift);
  ctx.quadraticCurveTo(-5, -6.5 + lift * 0.4, 0, -1.5);
  ctx.quadraticCurveTo(5, -6.5 + lift * 0.4, 10, -2 + lift);
  ctx.stroke();
  ctx.restore();
}

function drawDolphin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  dir: number,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (dir < 0) ctx.scale(1, -1);
  ctx.globalAlpha = alpha;

  // Sleek silhouetted dolphin body
  ctx.fillStyle = isLight ? "#0e7490" : "#38bdf8";
  ctx.beginPath();
  ctx.moveTo(13, 0.5);
  ctx.quadraticCurveTo(8, -4.2, -1, -3.5);
  ctx.quadraticCurveTo(-8.5, -2.5, -12.5, 0.5);
  ctx.lineTo(-16.5, -3.2);
  ctx.lineTo(-14.5, 0.8);
  ctx.lineTo(-16.8, 4.2);
  ctx.lineTo(-11.8, 1.8);
  ctx.quadraticCurveTo(-4, 3.2, 5.5, 2.2);
  ctx.quadraticCurveTo(10.5, 1.8, 13, 0.5);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.beginPath();
  ctx.moveTo(0.5, -3.3);
  ctx.quadraticCurveTo(-2.2, -7.8, -4.4, -7.2);
  ctx.quadraticCurveTo(-2.8, -4.8, -3.5, -2.8);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit belly sheen
  ctx.fillStyle = isLight ? "rgba(224, 242, 254, 0.55)" : "rgba(224, 242, 254, 0.48)";
  ctx.beginPath();
  ctx.ellipse(3, 1.2, 5.5, 1.1, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBeachUmbrella(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  sway: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(anchorX, anchorY);

  // Subtle soft cast shadow on the composer rim beneath umbrella
  ctx.fillStyle = isLight ? "rgba(120, 53, 15, 0.16)" : "rgba(0, 0, 0, 0.34)";
  ctx.beginPath();
  ctx.ellipse(2.5, 1.3, 15.5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny warm sand mound anchoring the pole
  ctx.fillStyle = isLight ? "#f59e0b" : "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 9, 2.6, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.rotate(-0.22 + sway * 0.03);

  // Wooden pole
  ctx.strokeStyle = isLight ? "#92400e" : "#d97706";
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -24);
  ctx.stroke();

  // Underside depth shadow
  const rx = 21;
  const cy = -21;
  ctx.fillStyle = isLight ? "rgba(120, 53, 15, 0.24)" : "rgba(15, 23, 42, 0.42)";
  ctx.beginPath();
  ctx.ellipse(0, cy + 1.5, rx * 0.92, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scalloped alternating coral & cream canopy panels
  const panelXs = [-rx, -rx * 0.62, -rx * 0.2, rx * 0.2, rx * 0.62, rx] as const;
  const apexY = cy - 11.5;
  const coral = isLight ? "#ef4444" : "#fb7185";
  const cream = isLight ? "#fffbeb" : "#fef3c7";

  for (let i = 0; i < 5; i++) {
    const xL = panelXs[i] ?? -rx;
    const xR = panelXs[i + 1] ?? rx;
    const midX = (xL + xR) * 0.5;
    const archL = cy - (1 - Math.abs(xL) / rx) * 1.4;
    const archR = cy - (1 - Math.abs(xR) / rx) * 1.4;

    ctx.fillStyle = i % 2 === 0 ? coral : cream;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.quadraticCurveTo(xL * 0.72, apexY + 2.5, xL, archL + 1.8);
    ctx.quadraticCurveTo(midX, cy - 0.8, xR, archR + 1.8);
    ctx.quadraticCurveTo(xR * 0.72, apexY + 2.5, 0, apexY);
    ctx.closePath();
    ctx.fill();
  }

  // Tiny white scalloped fringe ticks along bottom rim of the canopy
  ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 251, 235, 0.88)";
  ctx.lineWidth = 0.95;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const xL = panelXs[i] ?? -rx;
    const xR = panelXs[i + 1] ?? rx;
    const archL = cy - (1 - Math.abs(xL) / rx) * 1.4 + 1.8;
    const archR = cy - (1 - Math.abs(xR) / rx) * 1.4 + 1.8;
    for (let k = 0; k < 3; k++) {
      const u = (k + 0.5) / 3;
      const inv = 1 - u;
      const fx = lerp(xL, xR, u);
      const fy = inv * inv * archL + 2 * inv * u * (cy - 0.8) + u * u * archR;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 0.2);
      ctx.lineTo(fx, fy + 2.1);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = isLight ? "rgba(185, 28, 28, 0.35)" : "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-rx, cy + 1.8);
  ctx.quadraticCurveTo(0, apexY - 8, rx, cy + 1.8);
  ctx.stroke();

  // Golden finial tip
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(0, apexY - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawStarfish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Subtle soft cast shadow on composer rim beneath starfish
  ctx.fillStyle = isLight ? "rgba(120, 53, 15, 0.16)" : "rgba(0, 0, 0, 0.32)";
  ctx.beginPath();
  ctx.ellipse(0.6, 3.1, radius * 0.85, 1.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(-0.18);
  ctx.fillStyle = isLight ? "#f97316" : "#fb7185";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.42;
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isLight ? "#ffedd5" : "#ffe4e6";
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeashell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = isLight ? "#fde68a" : "#fef3c7";
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.arc(0, 1, size, Math.PI * 1.08, Math.PI * 1.92);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(180, 83, 9, 0.5)" : "rgba(217, 119, 6, 0.55)";
  ctx.lineWidth = 0.65;
  for (let i = -2; i <= 2; i++) {
    const a = -Math.PI * 0.5 + i * 0.34;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(Math.cos(a) * size * 0.92, 1 + Math.sin(a) * size * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeachCrab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  legPhase: number,
  waveAmount: number,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y - 5.2);
  ctx.rotate(angle);
  ctx.globalAlpha *= alpha;

  const shell = isLight ? "#dc2626" : "#ef4444";
  const highlight = isLight ? "#fca5a5" : "#fda4af";
  const claw = isLight ? "#b91c1c" : "#f87171";

  // 3 pairs of articulated scuttling legs
  ctx.strokeStyle = claw;
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const stride = Math.sin(legPhase + i * 1.8 + (side === 1 ? Math.PI : 0)) * 2.0;
      const baseX = side * (4.2 + i * 1.3);
      const kneeX = side * (8.5 + i * 1.1);
      const kneeY = -0.5 + i * 0.8 - Math.max(0, stride) * 0.8;
      const footX = side * (9.8 + i * 1.4) + stride * 0.6;
      const footY = 4.6 + (i === 1 ? 0.3 : 0);
      ctx.beginPath();
      ctx.moveTo(baseX, 0.8);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    }
  }

  // Raised waving pincers
  for (const side of [-1, 1] as const) {
    ctx.save();
    const lift = waveAmount * 4.5;
    const snap = Math.abs(Math.sin(waveAmount * Math.PI * 2)) * 0.35;
    ctx.strokeStyle = claw;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(side * 5.2, -1.2);
    ctx.quadraticCurveTo(side * 9.5, -4.5 - lift * 0.5, side * 8.2, -6.5 - lift);
    ctx.stroke();

    ctx.translate(side * 8.2, -6.8 - lift);
    ctx.rotate(side * (-0.35 - waveAmount * 0.25));
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0.4 + snap, Math.PI * 2 - 0.4 - snap);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Rounded crab carapace
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.8, 4.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = highlight;
  ctx.globalAlpha *= 0.45;
  ctx.beginPath();
  ctx.ellipse(-1.4, -1.4, 3.2, 1.4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Twin stalked eyes
  ctx.strokeStyle = claw;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2.4, -3.5);
  ctx.lineTo(-2.8, -6.2);
  ctx.moveTo(2.4, -3.5);
  ctx.lineTo(2.8, -6.2);
  ctx.stroke();

  for (const ex of [-2.8, 2.8] as const) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex, -6.5, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(ex, -6.6, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHotAirBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swayAngle: number,
  burnerGlow: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swayAngle);
  ctx.globalAlpha *= alpha;

  // Suspension ropes from balloon skirt down to wicker basket
  ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.78)" : "rgba(253, 224, 71, 0.62)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2.6, 5.2);
  ctx.lineTo(-2.3, 10.6);
  ctx.moveTo(2.6, 5.2);
  ctx.lineTo(2.3, 10.6);
  ctx.stroke();

  // Woven wicker basket
  ctx.fillStyle = isLight ? "#92400e" : "#b45309";
  ctx.beginPath();
  ctx.roundRect(-3.4, 10.4, 6.8, 4.8, 1.1);
  ctx.fill();
  ctx.strokeStyle = isLight ? "rgba(254, 243, 199, 0.48)" : "rgba(253, 186, 116, 0.52)";
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(-3.2, 12.2);
  ctx.lineTo(3.2, 12.2);
  ctx.moveTo(-3.2, 13.8);
  ctx.lineTo(3.2, 13.8);
  ctx.moveTo(0, 10.5);
  ctx.lineTo(0, 15.0);
  ctx.stroke();

  // Occasional warm burner flame glow above basket
  if (burnerGlow > 0.05) {
    drawSoftGlow(ctx, 0, 5.4, 1.8, 7.5, "#fb923c", burnerGlow * 0.82 * alpha);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(-1.3, 8.2);
    ctx.quadraticCurveTo(0, 4.6 - burnerGlow * 1.4, 1.3, 8.2);
    ctx.closePath();
    ctx.fill();
  }

  // Teardrop balloon envelope silhouette + striped colorful gore panels
  const traceEnvelope = (): void => {
    ctx.beginPath();
    ctx.moveTo(-3.4, 5.2);
    ctx.bezierCurveTo(-11.5, 0.5, -13.2, -13.5, 0, -18.2);
    ctx.bezierCurveTo(13.2, -13.5, 11.5, 0.5, 3.4, 5.2);
    ctx.closePath();
  };

  ctx.save();
  traceEnvelope();
  ctx.fillStyle = isLight ? "#fffbeb" : "#fef3c7";
  ctx.fill();
  ctx.clip();

  // Left coral gore, turquoise center-left, gold center-right, right coral gore
  ctx.fillStyle = isLight ? "#f43f5e" : "#fb7185";
  ctx.beginPath();
  ctx.moveTo(-14, -19);
  ctx.lineTo(-4.8, -19);
  ctx.quadraticCurveTo(-8.8, -6, -2.5, 6);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isLight ? "#0d9488" : "#2dd4bf";
  ctx.beginPath();
  ctx.moveTo(-4.8, -19);
  ctx.lineTo(0.2, -19);
  ctx.quadraticCurveTo(-1.2, -6, -0.4, 6);
  ctx.lineTo(-2.5, 6);
  ctx.quadraticCurveTo(-8.8, -6, -4.8, -19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isLight ? "#f59e0b" : "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(4.8, -19);
  ctx.lineTo(14, -19);
  ctx.lineTo(14, 6);
  ctx.lineTo(2.5, 6);
  ctx.quadraticCurveTo(8.8, -6, 4.8, -19);
  ctx.closePath();
  ctx.fill();

  // Warm interior illumination when burner fires
  if (burnerGlow > 0.05) {
    const innerGlow = ctx.createRadialGradient(0, 4.5, 1, 0, 1, 14);
    innerGlow.addColorStop(0, `rgba(254, 240, 138, ${(burnerGlow * 0.72).toFixed(3)})`);
    innerGlow.addColorStop(0.55, `rgba(251, 146, 60, ${(burnerGlow * 0.34).toFixed(3)})`);
    innerGlow.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = innerGlow;
    ctx.fillRect(-14, -19, 28, 26);
  }
  ctx.restore();

  // Crisp envelope contour + skirt band
  traceEnvelope();
  ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.32)" : "rgba(255, 255, 255, 0.3)";
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.fillStyle = isLight ? "#b45309" : "#d97706";
  ctx.fillRect(-3.4, 4.6, 6.8, 1.3);

  ctx.restore();
}

function drawSurfer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  carveAngle: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(carveAngle);
  ctx.globalAlpha *= alpha;

  // Curled white seafoam roostertail spray behind the board
  ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(224, 242, 254, 0.85)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-10, 0.6);
  ctx.quadraticCurveTo(-16.5, -2.5, -20.5, -6.2);
  ctx.moveTo(-8.5, 1.2);
  ctx.quadraticCurveTo(-14, -0.4, -17.5, -2.2);
  ctx.stroke();

  // Bright cream & coral surfboard
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.moveTo(-11, 0.8);
  ctx.quadraticCurveTo(0, -1.8, 12.5, -1.5);
  ctx.quadraticCurveTo(4, 2.2, -11, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-8.8, 0.6);
  ctx.quadraticCurveTo(1, -0.5, 10.6, -1.2);
  ctx.stroke();

  // Dynamic crouching surfer silhouette
  const silhouette = isLight ? "#0f172a" : "#1e293b";
  ctx.fillStyle = silhouette;
  ctx.strokeStyle = silhouette;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Bent legs planted firmly on the board
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.moveTo(-3.4, -0.2);
  ctx.lineTo(-1.4, -4.4);
  ctx.lineTo(0.2, -6.8);
  ctx.moveTo(3.6, -0.7);
  ctx.lineTo(2.4, -4.4);
  ctx.lineTo(0.4, -6.8);
  ctx.stroke();

  // Leaning torso & balancing arms
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0.2, -6.6);
  ctx.lineTo(2.0, -11.4);
  ctx.stroke();

  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(1.8, -10.8);
  ctx.lineTo(7.4, -12.6);
  ctx.moveTo(1.4, -10.6);
  ctx.lineTo(-4.6, -11.8);
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(3.0, -13.6, 1.85, 0, Math.PI * 2);
  ctx.fill();

  // Subtle golden sunset rim accent in dark mode so silhouette pops crisply
  if (!isLight) {
    ctx.strokeStyle = "rgba(253, 224, 71, 0.65)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(3.3, -13.6, 1.9, -Math.PI * 0.5, Math.PI * 0.4);
    ctx.stroke();
  }

  ctx.restore();
}

function drawMessageBottle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bobAngle: number,
  glint: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42 + bobAngle);
  ctx.globalAlpha *= alpha;

  // Soft water ripple beneath bottle
  ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.65)" : "rgba(186, 230, 253, 0.45)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 3.8, 7.5, 1.4, 0.4, 0, Math.PI * 2);
  ctx.stroke();

  // Translucent sea-glass bottle body + neck
  ctx.fillStyle = isLight ? "rgba(13, 148, 136, 0.46)" : "rgba(45, 212, 191, 0.44)";
  ctx.strokeStyle = isLight ? "rgba(15, 118, 110, 0.72)" : "rgba(153, 246, 228, 0.78)";
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.roundRect(-7.5, -3.4, 11.4, 6.8, 2.2);
  ctx.fill();
  ctx.stroke();

  // Bottle neck
  ctx.fillStyle = isLight ? "rgba(13, 148, 136, 0.5)" : "rgba(45, 212, 191, 0.48)";
  ctx.beginPath();
  ctx.roundRect(3.6, -1.7, 4.4, 3.4, 0.8);
  ctx.fill();
  ctx.stroke();

  // Tiny rolled cream parchment scroll inside with crimson tie
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.roundRect(-5.6, -1.6, 7.4, 3.2, 0.9);
  ctx.fill();
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-2.0, -1.7);
  ctx.lineTo(-2.0, 1.7);
  ctx.stroke();

  // Cork stopper
  ctx.fillStyle = isLight ? "#92400e" : "#d97706";
  ctx.beginPath();
  ctx.roundRect(7.4, -1.5, 2.5, 3.0, 0.6);
  ctx.fill();

  // Crisp glass specular highlight streak
  ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5.4, -2.3);
  ctx.lineTo(1.6, -2.3);
  ctx.stroke();

  // Periodic crisp golden sparkle glint
  if (glint > 0.12) {
    drawSoftGlow(ctx, 2.4, -2.4, 1.3, 4.6, "#fde047", glint * 0.75 * alpha);
    ctx.fillStyle = isLight ? "#f59e0b" : "#fef08a";
    ctx.globalAlpha = glint * 0.95 * alpha;
    drawSparkleStar(ctx, 2.4, -2.4, 3.6 * glint, glint * 0.6);
  }

  ctx.restore();
}

function drawBioluminescentWhale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  dir: number,
  breachU: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1.28, dir < 0 ? -1.28 : 1.28);
  ctx.globalAlpha *= alpha;

  const bodyFill = isLight ? "#0c4a6e" : "#0f172a";
  const bellyFill = isLight ? "#0e7490" : "#164e63";
  const bioBright = isLight ? "#06b6d4" : "#67e8f9";
  const bioCore = isLight ? "#22d3ee" : "#a5f3fc";

  // Soft bioluminescent aura enveloping the breaching whale
  drawSoftGlow(ctx, 0, -2, 6, 26, bioBright, (isLight ? 0.34 : 0.46) * alpha);

  // Broad graceful tail fluke + arching humpback silhouette
  const flukeFlex = Math.sin(breachU * Math.PI * 1.5) * 2.2;
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(22, -1.0);
  ctx.bezierCurveTo(17, -7.8, 3, -9.2, -11, -5.2);
  ctx.bezierCurveTo(-18, -3.2, -23, -1.2, -26.5, 0.2 + flukeFlex * 0.4);
  // Upper tail fluke lobe
  ctx.lineTo(-34.5, -6.2 + flukeFlex);
  ctx.quadraticCurveTo(-30.5, -1.0 + flukeFlex * 0.5, -29.2, 0.8 + flukeFlex * 0.4);
  // Lower tail fluke lobe
  ctx.quadraticCurveTo(-31.0, 3.6 + flukeFlex * 0.4, -34.2, 7.6 + flukeFlex);
  ctx.lineTo(-24.8, 2.8 + flukeFlex * 0.3);
  // Ventral curve toward rostrum
  ctx.bezierCurveTo(-16, 4.4, -4, 7.2, 9.5, 5.4);
  ctx.bezierCurveTo(16.5, 4.5, 21.5, 2.2, 22, -1.0);
  ctx.closePath();
  ctx.fill();

  // Subtle dorsal hump
  ctx.beginPath();
  ctx.moveTo(-4, -7.0);
  ctx.quadraticCurveTo(-7.2, -10.0, -9.8, -6.1);
  ctx.closePath();
  ctx.fill();

  // Throat pleat belly band
  ctx.fillStyle = bellyFill;
  ctx.beginPath();
  ctx.moveTo(20.5, 0.4);
  ctx.quadraticCurveTo(12, 5.4, 0, 5.6);
  ctx.quadraticCurveTo(11, 2.8, 20.5, 0.4);
  ctx.closePath();
  ctx.fill();

  // Long sweeping humpback pectoral fin
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(6.5, 3.2);
  ctx.bezierCurveTo(3.5, 11.2, -4.5, 16.5, -9.5, 17.8);
  ctx.bezierCurveTo(-6.2, 12.6, -2.5, 8.2, 0.8, 4.4);
  ctx.closePath();
  ctx.fill();

  // Bioluminescent turquoise-cyan rim & glowing flank speckles
  ctx.strokeStyle = bioCore;
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(21.4, -1.0);
  ctx.bezierCurveTo(16.5, -7.2, 3, -8.5, -11, -4.8);
  ctx.moveTo(6.2, 3.4);
  ctx.bezierCurveTo(3.0, 10.8, -4.5, 15.8, -9.2, 17.4);
  ctx.stroke();

  ctx.fillStyle = bioCore;
  const spots = [
    [12, -2.2, 1.0],
    [6, -3.5, 0.85],
    [-1, -2.4, 0.95],
    [-8, -1.2, 0.8],
    [1.5, 8.2, 0.85],
    [-3.8, 12.5, 0.75],
  ] as const;
  for (const [sx, sy, sr] of spots) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function createSummerScene(initCtx: SceneInitContext): ThemeScene {
  let motes: SunMote[] = [];
  let splashes: SplashDroplet[] = [];
  let sailboatX = 90;
  let sailboatDir: -1 | 1 = 1;

  let activeEvent: SummerEvent | null = null;
  const bonusPack = createSummerBonusPack();
  const director = createEventDirector("summer", SUMMER_EVENTS, {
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

  const spawnMote = (bgW: number, bgH: number, randomY: boolean): SunMote => {
    const depth = 0.25 + Math.random() * 0.95;
    return {
      x: Math.random() * bgW,
      y: randomY ? Math.random() * bgH : bgH + 8,
      r: 1.1 + depth * 1.9,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -(0.16 + depth * 0.3),
      phase: Math.random() * Math.PI * 2,
      colorIdx: Math.floor(Math.random() * MOTE_COLORS_DARK.length),
      alpha: clamp((0.32 + Math.random() * 0.52) * initCtx.alphaBoost, 0.16, 0.92),
    };
  };

  const spawnSplashBurst = (x: number, y: number, count: number, bio = false): void => {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.16 + Math.random() * 0.68);
      const speed = (bio ? 26 : 18) + Math.random() * (bio ? 42 : 28);
      splashes.push({
        x: x + (Math.random() - 0.5) * (bio ? 18 : 8),
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        age: 0,
        maxAge: (bio ? 0.85 : 0.55) + Math.random() * 0.45,
        r: (bio ? 1.5 : 1.2) + Math.random() * 1.5,
        bio,
      });
    }
  };

  const pickWaterSide = (layout: SceneLayout): "left" | "right" | "full" => {
    const margins = getSideMargins(layout);
    if (margins.leftW >= 100 && margins.rightW >= 100) {
      return Math.random() < 0.5 ? "left" : "right";
    }
    if (margins.rightW >= 100) return "right";
    if (margins.leftW >= 100) return "left";
    return "full";
  };

  const getWaterTrack = (
    side: "left" | "right" | "full",
    dir: -1 | 1,
    layout: SceneLayout,
  ): { readonly startX: number; readonly endX: number } => {
    const margins = getSideMargins(layout);
    if (side === "left" && margins.leftW >= 72) {
      return dir === 1
        ? { startX: -18, endX: margins.leftW + 18 }
        : { startX: margins.leftW + 18, endX: -18 };
    }
    if (side === "right" && margins.rightW >= 72) {
      return dir === 1
        ? { startX: margins.rightX - 18, endX: layout.bgW + 18 }
        : { startX: layout.bgW + 18, endX: margins.rightX - 18 };
    }
    return dir === 1
      ? { startX: -22, endX: layout.bgW + 22 }
      : { startX: layout.bgW + 22, endX: -22 };
  };

  const getWhaleArc = (
    ev: BioluminescentWhaleEvent,
    layout: SceneLayout,
  ): {
    readonly startX: number;
    readonly endX: number;
    readonly baseY: number;
    readonly peakH: number;
  } => {
    const margins = getSideMargins(layout);
    const useRight = ev.side === "right" && margins.rightW >= 70;
    const useLeft = ev.side === "left" && margins.leftW >= 70;
    let centerX = layout.bgW * 0.5;
    let span = clamp(layout.bgW * 0.24, 72, 130);
    if (useLeft) {
      centerX = margins.leftW * 0.56;
      span = clamp(margins.leftW * 0.72, 64, 138);
    } else if (useRight) {
      centerX = margins.rightX + margins.rightW * 0.46;
      span = clamp(margins.rightW * 0.68, 64, 132);
    }
    return {
      startX: centerX - ev.dir * span * 0.5,
      endX: centerX + ev.dir * span * 0.5,
      baseY: layout.bgH - 18,
      peakH: clamp(layout.bgH * 0.42, 62, 112),
    };
  };

  const launchEvent = (requestedId: SummerEventId, layout: SceneLayout): void => {
    const canCap = layout.hasHost && layout.capW >= 180;
    const canBg = layout.bgW >= 120 && layout.bgH >= 60;
    if (!canCap && !canBg) return;

    clearActiveEvents();

    if (!isSummerNativeEventId(requestedId)) {
      bonusPack.launch(requestedId, layout);
      return;
    }

    let id: SummerNativeEventId = requestedId;
    if (id === "crab" && !canCap) {
      id = canBg ? "seagulls" : requestedId;
    }

    switch (id) {
      case "crab": {
        activeEvent = {
          kind: "crab",
          elapsed: 0,
          duration: 7.4,
          dir: Math.random() < 0.5 ? 1 : -1,
          pauseT: 0.44 + Math.random() * 0.14,
        };
        break;
      }
      case "seagulls": {
        activeEvent = {
          kind: "seagulls",
          elapsed: 0,
          duration: 8.5,
          dir: Math.random() < 0.5 ? 1 : -1,
          baseYRatio: 0.24 + Math.random() * 0.2,
        };
        break;
      }
      case "dolphin": {
        const margins = getSideMargins(layout);
        const side: "left" | "right" =
          margins.rightW >= margins.leftW
            ? margins.rightW >= 54 || margins.leftW < 54
              ? "right"
              : "left"
            : "left";
        activeEvent = {
          kind: "dolphin",
          elapsed: 0,
          duration: 1.55,
          side,
          dir: side === "right" ? -1 : 1,
          exitSplashed: false,
          entrySplashed: false,
        };
        break;
      }
      case "hot_air_balloon": {
        activeEvent = {
          kind: "hot_air_balloon",
          elapsed: 0,
          duration: 12.2,
          dir: Math.random() < 0.5 ? 1 : -1,
          baseYRatio: 0.24 + Math.random() * 0.18,
          burnerPhase: Math.random() * Math.PI * 2,
        };
        break;
      }
      case "surfer": {
        const side = pickWaterSide(layout);
        activeEvent = {
          kind: "surfer",
          elapsed: 0,
          duration: side === "full" ? 7.6 : 5.2,
          dir: side === "right" ? -1 : side === "left" ? 1 : Math.random() < 0.5 ? 1 : -1,
          side,
          sprayAcc: 0,
        };
        break;
      }
      case "message_bottle": {
        const side = pickWaterSide(layout);
        activeEvent = {
          kind: "message_bottle",
          elapsed: 0,
          duration: side === "full" ? 12.0 : 9.4,
          dir: side === "right" ? -1 : side === "left" ? 1 : Math.random() < 0.5 ? 1 : -1,
          side,
          glintPhase: Math.random() * Math.PI * 2,
        };
        break;
      }
      case "bioluminescent_whale": {
        const margins = getSideMargins(layout);
        // Prefer the open left ocean margin (clear of the right-side sun & twin palms)
        const side: "left" | "right" = margins.leftW >= 70 ? "left" : "right";
        activeEvent = {
          kind: "bioluminescent_whale",
          elapsed: 0,
          duration: 6.4,
          side,
          dir: side === "left" ? 1 : -1,
          exitSplashed: false,
          entrySplashed: false,
          trailAcc: 0,
        };
        break;
      }
    }
  };

  const getDolphinArc = (
    cameo: DolphinCameo,
    layout: SceneLayout,
  ): {
    readonly startX: number;
    readonly endX: number;
    readonly baseY: number;
    readonly peakH: number;
  } => {
    const margins = getSideMargins(layout);
    const useRight = cameo.side === "right" && margins.rightW >= 54;
    const useLeft = cameo.side === "left" && margins.leftW >= 54;
    let centerX = layout.bgW * 0.82;
    let span = 46;
    if (useRight) {
      centerX = margins.rightX + margins.rightW * 0.5;
      span = clamp(margins.rightW * 0.48, 30, 68);
    } else if (useLeft) {
      centerX = margins.leftW * 0.5;
      span = clamp(margins.leftW * 0.48, 30, 68);
    } else if (margins.rightW >= margins.leftW) {
      centerX = Math.max(40, layout.bgW - Math.max(38, margins.rightW * 0.5));
      span = 34;
    } else {
      centerX = Math.max(38, margins.leftW * 0.5);
      span = 34;
    }
    return {
      startX: centerX - cameo.dir * span * 0.5,
      endX: centerX + cameo.dir * span * 0.5,
      baseY: layout.bgH - 21,
      peakH: 30,
    };
  };

  return {
    id: "summer",
    animatedCap: true,
    animatedGround: true,

    init(layout) {
      const count = Math.max(10, Math.round(34 * initCtx.tuning.density));
      motes = [];
      for (let i = 0; i < count; i++) {
        motes.push(spawnMote(layout.bgW, layout.bgH, true));
      }
      const margins = getSideMargins(layout);
      sailboatX = margins.leftW > 60 ? margins.leftW * 0.45 : layout.bgW * 0.14;
      sailboatDir = 1;
    },

    triggerRandomEvent(layout) {
      const nextId = director.pickNow(true);
      launchEvent(nextId, layout);
    },

    onResize(layout) {
      for (const m of motes) {
        if (m.x > layout.bgW + 20) m.x = Math.random() * layout.bgW;
        if (m.y > layout.bgH + 20) m.y = Math.random() * layout.bgH;
      }
      sailboatX = clamp(sailboatX, 12, Math.max(20, layout.bgW - 12));
    },

    update(state) {
      if (state.reducedMotion) return;
      const { dtSeconds, dtScale, time, layout } = state;

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        if (!m) continue;
        m.x += (m.vx + Math.sin(time * 0.9 + m.phase) * 0.24) * dtScale;
        m.y += m.vy * dtScale;
        if (m.y < -10) {
          motes[i] = spawnMote(layout.bgW, layout.bgH, false);
        } else if (m.x < -12) {
          m.x = layout.bgW + 8;
        } else if (m.x > layout.bgW + 12) {
          m.x = -8;
        }
      }

      // Gentle continuous sailboat cruise across the horizon
      if (layout.bgW > 60) {
        sailboatX += sailboatDir * 8.5 * dtSeconds;
        if (sailboatX > layout.bgW + 24) {
          sailboatDir = -1;
          sailboatX = layout.bgW + 22;
        } else if (sailboatX < -24) {
          sailboatDir = 1;
          sailboatX = -22;
        }
      }

      // Advance splash & bioluminescent spray droplets
      for (let i = splashes.length - 1; i >= 0; i--) {
        const d = splashes[i];
        if (!d) continue;
        d.age += dtSeconds;
        d.x += d.vx * dtSeconds;
        d.y += d.vy * dtSeconds;
        d.vy += (d.bio ? 56 : 88) * dtSeconds;
        if (d.age >= d.maxAge) {
          splashes.splice(i, 1);
        }
      }

      // Advance rarity-tiered summer event director
      if (activeEvent) {
        activeEvent.elapsed += dtSeconds;

        if (activeEvent.kind === "dolphin") {
          const arc = getDolphinArc(activeEvent, layout);
          const u = activeEvent.elapsed / activeEvent.duration;
          if (!activeEvent.exitSplashed && u >= 0.05) {
            activeEvent.exitSplashed = true;
            spawnSplashBurst(arc.startX, arc.baseY, 7);
          }
          if (!activeEvent.entrySplashed && u >= 0.92) {
            activeEvent.entrySplashed = true;
            spawnSplashBurst(arc.endX, arc.baseY, 8);
          }
        } else if (activeEvent.kind === "surfer") {
          const track = getWaterTrack(activeEvent.side, activeEvent.dir, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const sx = lerp(track.startX, track.endX, u);
          const uWave = clamp(sx / Math.max(1, layout.bgW), 0, 1);
          const sy =
            layout.bgH -
            21 -
            Math.sin(uWave * Math.PI * 5 + time * 1.1 * 0.85) * 2.8 -
            Math.cos(uWave * Math.PI * 2) * 2.4;
          activeEvent.sprayAcc += dtSeconds;
          if (activeEvent.sprayAcc >= 0.08 && u > 0.06 && u < 0.94) {
            activeEvent.sprayAcc = 0;
            splashes.push({
              x: sx - activeEvent.dir * 10,
              y: sy + 1,
              vx: -activeEvent.dir * (18 + Math.random() * 18),
              vy: -(16 + Math.random() * 18),
              age: 0,
              maxAge: 0.42 + Math.random() * 0.25,
              r: 1.0 + Math.random() * 1.2,
            });
          }
        } else if (activeEvent.kind === "bioluminescent_whale") {
          const arc = getWhaleArc(activeEvent, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          if (!activeEvent.exitSplashed && u >= 0.04) {
            activeEvent.exitSplashed = true;
            spawnSplashBurst(arc.startX, arc.baseY, 16, true);
          }
          if (!activeEvent.entrySplashed && u >= 0.92) {
            activeEvent.entrySplashed = true;
            spawnSplashBurst(arc.endX, arc.baseY, 20, true);
          }
          activeEvent.trailAcc += dtSeconds;
          if (activeEvent.trailAcc >= 0.07 && u > 0.08 && u < 0.92) {
            activeEvent.trailAcc = 0;
            const wx = lerp(arc.startX, arc.endX, u);
            const wy = arc.baseY - 4 * arc.peakH * u * (1 - u);
            splashes.push({
              x: wx + (Math.random() - 0.5) * 14,
              y: wy + (Math.random() - 0.5) * 8,
              vx: -activeEvent.dir * (8 + Math.random() * 14) + (Math.random() - 0.5) * 10,
              vy: -(6 + Math.random() * 18),
              age: 0,
              maxAge: 0.75 + Math.random() * 0.45,
              r: 1.3 + Math.random() * 1.5,
              bio: true,
            });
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
      if (bgW < 20 || bgH < 20) return;

      // Softly feathered golden-hour radial haze & tapered beams (zero hard edges or top-edge clipping)
      const sun = getSunPosition(layout);
      const sunX = sun.x;
      const sunY = sun.y;
      const beamBreath = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(time * 0.55);
      const rMax = clamp(Math.min(215, sunY - 14), 110, 215);
      const beamAlpha = (isLight ? 0.095 : 0.085) * alphaBoost * beamBreath;

      ctx.save();
      const hazeR = rMax * 0.92;
      const hazeGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, hazeR);
      hazeGrad.addColorStop(0, `rgba(254, 240, 138, ${(beamAlpha * 1.15).toFixed(3)})`);
      hazeGrad.addColorStop(0.45, `rgba(251, 191, 36, ${(beamAlpha * 0.42).toFixed(3)})`);
      hazeGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = hazeGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, hazeR, 0, Math.PI * 2);
      ctx.fill();

      const beamSpecs = [
        { angle: -2.58, reach: 0.92, width: 0.17 },
        { angle: -2.28, reach: 1.0, width: 0.2 },
        { angle: -1.94, reach: 0.96, width: 0.18 },
        { angle: -1.62, reach: 0.86, width: 0.16 },
      ] as const;

      for (let i = 0; i < beamSpecs.length; i++) {
        const spec = beamSpecs[i];
        if (!spec) continue;
        const a = spec.angle + (reducedMotion ? 0 : Math.sin(time * 0.35 + i * 1.3) * 0.025);
        const len = rMax * spec.reach;
        const cx = len * 0.42;
        const rad = len * 0.58;

        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(a);
        ctx.scale(1, spec.width);

        const grad = ctx.createRadialGradient(len * 0.16, 0, 3, cx, 0, rad);
        grad.addColorStop(0, `rgba(254, 249, 195, ${(beamAlpha * 1.25).toFixed(3)})`);
        grad.addColorStop(0.38, `rgba(253, 224, 71, ${(beamAlpha * 0.55).toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(251, 191, 36, ${(beamAlpha * 0.14).toFixed(3)})`);
        grad.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Warm golden sun-motes / dusk fireflies
      const palette = isLight ? MOTE_COLORS_LIGHT : MOTE_COLORS_DARK;
      for (const m of motes) {
        const fade = verticalFade(m.y, bgH);
        const pulse = reducedMotion ? 0.75 : 0.38 + 0.62 * Math.abs(Math.sin(time * 1.9 + m.phase));
        const col = palette[m.colorIdx % palette.length] ?? "#fde047";
        drawSoftGlow(ctx, m.x, m.y, m.r * 0.85, m.r * 2.9, col, m.alpha * fade * pulse);
      }

      // Peaceful white-sailed wooden sailboat bobbing along the back wave line
      const wavePhase = reducedMotion ? 0 : time * 1.1;
      const uBoat = clamp(sailboatX / Math.max(1, bgW), 0, 1);
      const boatY =
        bgH -
        22 -
        Math.sin(uBoat * Math.PI * 5 + wavePhase * 0.85) * 2.6 -
        Math.cos(uBoat * Math.PI * 2) * 2.2;
      const bobAngle = reducedMotion ? 0 : Math.cos(uBoat * Math.PI * 5 + wavePhase * 0.85) * 0.08;
      drawSailboat(ctx, sailboatX, boatY, bobAngle, sailboatDir, isLight);

      // Background summer events
      if (activeEvent && !reducedMotion) {
        if (activeEvent.kind === "seagulls") {
          const u = activeEvent.elapsed / activeEvent.duration;
          const startX = activeEvent.dir === 1 ? -24 : bgW + 24;
          const endX = activeEvent.dir === 1 ? bgW + 24 : -24;
          const leadX = lerp(startX, endX, u);
          const leadY = bgH * activeEvent.baseYRatio + Math.sin(u * Math.PI * 2.5) * 14;
          const edgeAlpha = smoothstep(0, 0.1, u) * (1 - smoothstep(0.9, 1, u));
          const fade1 = verticalFade(leadY, bgH);
          const glideCycle =
            Math.sin(activeEvent.elapsed * 0.9) > -0.25 ? activeEvent.elapsed * 5.2 : 0.4;

          drawSeagull(ctx, leadX, leadY, 0.95, glideCycle, isLight, edgeAlpha * fade1 * 0.82);

          const trailX = leadX - activeEvent.dir * 26;
          const trailY = leadY + 11 + Math.cos(u * Math.PI * 3) * 4;
          const fade2 = verticalFade(trailY, bgH);
          drawSeagull(
            ctx,
            trailX,
            trailY,
            0.76,
            glideCycle + 1.4,
            isLight,
            edgeAlpha * fade2 * 0.72,
          );
        } else if (activeEvent.kind === "dolphin") {
          const arc = getDolphinArc(activeEvent, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const x = lerp(arc.startX, arc.endX, u);
          const y = arc.baseY - 4 * arc.peakH * u * (1 - u);
          const dx = arc.endX - arc.startX;
          const dy = -4 * arc.peakH * (1 - 2 * u);
          const ang = Math.atan2(dy, dx);
          const alpha = smoothstep(0, 0.14, u) * (1 - smoothstep(0.86, 1, u));
          drawDolphin(ctx, x, y, ang, activeEvent.dir, isLight, alpha * 0.88);
        } else if (activeEvent.kind === "hot_air_balloon") {
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const startX = activeEvent.dir === 1 ? -24 : bgW + 24;
          const endX = activeEvent.dir === 1 ? bgW + 24 : -24;
          const bx = lerp(startX, endX, u);
          const by = bgH * activeEvent.baseYRatio + Math.sin(activeEvent.elapsed * 0.9) * 8;
          const swayAngle = Math.sin(activeEvent.elapsed * 0.75) * 0.06;
          const burnerPulse = Math.pow(
            Math.max(0, Math.sin(activeEvent.elapsed * 1.8 + activeEvent.burnerPhase)),
            6,
          );
          const edgeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.92, 1, u));
          const fade = verticalFade(by, bgH);
          drawHotAirBalloon(
            ctx,
            bx,
            by,
            swayAngle,
            burnerPulse,
            isLight,
            clamp(edgeAlpha * fade * 0.92 * alphaBoost, 0, 0.96),
          );
        } else if (activeEvent.kind === "surfer") {
          const track = getWaterTrack(activeEvent.side, activeEvent.dir, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const sx = lerp(track.startX, track.endX, u);
          const uWave = clamp(sx / Math.max(1, bgW), 0, 1);
          const sy =
            bgH -
            21.5 -
            Math.sin(uWave * Math.PI * 5 + wavePhase * 0.85) * 2.8 -
            Math.cos(uWave * Math.PI * 2) * 2.4 +
            Math.sin(u * Math.PI * 4) * 1.4;
          const carveAngle = Math.cos(uWave * Math.PI * 5 + wavePhase * 0.85) * 0.12 - 0.06;
          const edgeAlpha = smoothstep(0, 0.09, u) * (1 - smoothstep(0.91, 1, u));
          drawSurfer(ctx, sx, sy, activeEvent.dir, carveAngle, isLight, edgeAlpha * 0.94);
        } else if (activeEvent.kind === "message_bottle") {
          const track = getWaterTrack(activeEvent.side, activeEvent.dir, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const bx = lerp(track.startX, track.endX, u);
          const uWave = clamp(bx / Math.max(1, bgW), 0, 1);
          const by =
            bgH -
            19.5 -
            Math.sin(uWave * Math.PI * 5 + wavePhase * 0.85) * 2.8 -
            Math.cos(uWave * Math.PI * 2) * 2.2 +
            Math.sin(activeEvent.elapsed * 2.2) * 1.2;
          const bobAngle =
            Math.cos(uWave * Math.PI * 5 + wavePhase * 0.85) * 0.14 +
            Math.sin(activeEvent.elapsed * 1.8) * 0.08;
          const glint = Math.pow(
            Math.max(0, Math.sin(activeEvent.elapsed * 2.6 + activeEvent.glintPhase)),
            8,
          );
          const edgeAlpha = smoothstep(0, 0.1, u) * (1 - smoothstep(0.9, 1, u));
          drawMessageBottle(ctx, bx, by, bobAngle, glint, isLight, edgeAlpha * 0.95);
        } else if (activeEvent.kind === "bioluminescent_whale") {
          const arc = getWhaleArc(activeEvent, layout);
          const u = clamp(activeEvent.elapsed / activeEvent.duration, 0, 1);
          const wx = lerp(arc.startX, arc.endX, u);
          const wy = arc.baseY - 4 * arc.peakH * u * (1 - u);
          const dx = arc.endX - arc.startX;
          const dy = -4 * arc.peakH * (1 - 2 * u);
          const ang = Math.atan2(dy, dx);
          const alpha = smoothstep(0, 0.14, u) * (1 - smoothstep(0.86, 1, u));

          // Luminous turquoise-cyan glow rising from the breach water surface
          const waterGlowAlpha = Math.sin(u * Math.PI) * (isLight ? 0.36 : 0.5) * alphaBoost;
          drawSoftGlow(
            ctx,
            lerp(arc.startX, arc.endX, 0.5),
            arc.baseY + 2,
            10,
            46,
            isLight ? "#06b6d4" : "#22d3ee",
            waterGlowAlpha,
          );

          drawBioluminescentWhale(
            ctx,
            wx,
            wy,
            ang,
            activeEvent.dir,
            u,
            isLight,
            clamp(alpha * 0.94 * alphaBoost, 0, 0.98),
          );
        }
      }

      // Seafoam & bioluminescent splash droplets
      for (const d of splashes) {
        const life = d.age / d.maxAge;
        const a = (1 - life) * (isLight ? 0.8 : 0.88);
        if (a <= 0.02) continue;
        if (d.bio) {
          const bioCol = isLight ? "#06b6d4" : "#67e8f9";
          drawSoftGlow(ctx, d.x, d.y, d.r * 0.8, d.r * 3.2, bioCol, a * 0.85 * alphaBoost);
          if (d.r > 2.1 && life < 0.65) {
            ctx.save();
            ctx.fillStyle = isLight ? "#ffffff" : "#cffafe";
            ctx.globalAlpha = a * 0.85;
            drawSparkleStar(ctx, d.x, d.y, d.r * 1.15, life * 1.6);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = isLight
            ? `rgba(255, 255, 255, ${a.toFixed(3)})`
            : `rgba(224, 242, 254, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      bonusPack.drawBg(ctx, state);
    },

    drawGround(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { bgW, bgH } = layout;
      if (bgW < 20 || bgH < 20) return;

      const sway = reducedMotion ? 0 : Math.sin(time * 0.85);
      const wavePhase = reducedMotion ? 0 : time * 1.1;
      const margins = getSideMargins(layout);

      // Glowing warm horizon sun peeking on the right margin with subtle animated corona rays
      const sun = getSunPosition(layout);
      const sunX = sun.x;
      const sunY = sun.y;

      const sunHalo = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 118);
      sunHalo.addColorStop(0, isLight ? "rgba(251, 191, 36, 0.48)" : "rgba(253, 224, 71, 0.38)");
      sunHalo.addColorStop(0.36, isLight ? "rgba(251, 146, 60, 0.18)" : "rgba(251, 146, 60, 0.15)");
      sunHalo.addColorStop(1, "transparent");
      ctx.fillStyle = sunHalo;
      ctx.fillRect(sunX - 118, sunY - 118, 236, 236);

      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(reducedMotion ? 0 : time * 0.08);
      ctx.strokeStyle = isLight ? "rgba(245, 158, 11, 0.28)" : "rgba(254, 240, 138, 0.26)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const rInner = 19;
        const rOuter = i % 2 === 0 ? 31 : 26;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
        ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = isLight ? "rgba(251, 191, 36, 0.68)" : "rgba(254, 240, 138, 0.72)";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 15.5, 0, Math.PI * 2);
      ctx.fill();

      // Back deeper turquoise ocean wave
      const backOceanGrad = ctx.createLinearGradient(0, bgH - 30, 0, bgH);
      backOceanGrad.addColorStop(
        0,
        isLight ? "rgba(6, 182, 212, 0.28)" : "rgba(14, 165, 233, 0.28)",
      );
      backOceanGrad.addColorStop(
        1,
        isLight ? "rgba(14, 116, 144, 0.15)" : "rgba(2, 132, 199, 0.12)",
      );

      const backWaveY = (u: number): number =>
        bgH -
        21 -
        Math.sin(u * Math.PI * 5 + wavePhase * 0.85) * 2.8 -
        Math.cos(u * Math.PI * 2) * 2.6;
      const frontWaveY = (u: number): number =>
        bgH -
        14 -
        Math.sin(u * Math.PI * 6 - wavePhase * 1.15 + 1.2) * 2.6 -
        Math.cos(u * Math.PI * 2) * 2.2;

      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        ctx.lineTo(u * bgW, backWaveY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      ctx.fillStyle = backOceanGrad;
      ctx.fill();

      ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.44)" : "rgba(186, 230, 253, 0.30)";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const y = backWaveY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Front brighter cerulean-turquoise wave + luminous seafoam crest
      const frontOceanGrad = ctx.createLinearGradient(0, bgH - 22, 0, bgH);
      frontOceanGrad.addColorStop(
        0,
        isLight ? "rgba(14, 165, 233, 0.34)" : "rgba(56, 189, 248, 0.32)",
      );
      frontOceanGrad.addColorStop(
        1,
        isLight ? "rgba(2, 132, 199, 0.16)" : "rgba(14, 165, 233, 0.12)",
      );

      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        ctx.lineTo(u * bgW, frontWaveY(u));
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      ctx.fillStyle = frontOceanGrad;
      ctx.fill();

      // Soft turquoise-white seafoam halo + crisp crest line
      ctx.strokeStyle = isLight ? "rgba(186, 230, 253, 0.42)" : "rgba(125, 211, 252, 0.28)";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const y = frontWaveY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.82)" : "rgba(224, 242, 254, 0.66)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const y = frontWaveY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Crisp golden sun-reflection dashes dancing on the water beneath the sun
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const depthU = i / 11;
        const spread =
          (hash01(i * 19 + 3) - 0.5) * lerp(22, 54, depthU) +
          (reducedMotion ? 0 : Math.sin(time * 1.9 + i * 1.1) * 3.2);
        const sx = clamp(sunX + spread, 8, bgW - 8);
        const sy = lerp(bgH - 22, bgH - 10.5, depthU);
        const halfLen = lerp(3.2, 7.2, depthU) * (0.75 + hash01(i * 13 + 5) * 0.45);
        const shimmer = reducedMotion
          ? 0.68
          : 0.38 + 0.62 * Math.pow(Math.abs(Math.sin(time * 2.5 + i * 1.35)), 1.6);
        ctx.strokeStyle = isLight
          ? `rgba(255, 251, 235, ${(shimmer * 0.88).toFixed(3)})`
          : `rgba(254, 240, 138, ${(shimmer * 0.84).toFixed(3)})`;
        ctx.lineWidth = lerp(1.15, 1.85, depthU);
        ctx.beginPath();
        ctx.moveTo(sx - halfLen, sy);
        ctx.lineTo(sx + halfLen, sy);
        ctx.stroke();
      }
      ctx.restore();

      // Curved golden sandy shore
      const sandGrad = ctx.createLinearGradient(0, bgH - 18, 0, bgH + 2);
      if (isLight) {
        sandGrad.addColorStop(0, "rgba(253, 224, 71, 0.52)");
        sandGrad.addColorStop(1, "rgba(245, 158, 11, 0.36)");
      } else {
        sandGrad.addColorStop(0, "rgba(251, 191, 36, 0.34)");
        sandGrad.addColorStop(1, "rgba(180, 83, 9, 0.24)");
      }
      ctx.beginPath();
      ctx.moveTo(0, bgH + 2);
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * bgW;
        const shoreLift = Math.pow(Math.cos(u * Math.PI), 2) * 8.5;
        const y = bgH - 5.5 - shoreLift - Math.sin(u * Math.PI * 3) * 1.6;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH + 2);
      ctx.closePath();
      ctx.fillStyle = sandGrad;
      ctx.fill();

      // Swaying coconut palm trees on left & right margins with warm sunset rim-lighting
      if (margins.leftW >= 36) {
        const lx = clamp(margins.leftW * 0.38, 18, Math.max(20, margins.leftW - 18));
        const lh = clamp(margins.leftW * 0.95, 62, 98);
        drawPalmTree(ctx, lx, bgH - 5, lh, 1, sway, sunX, isLight, 0.94);
        if (margins.leftW >= 96) {
          drawPalmTree(
            ctx,
            lx + 28,
            bgH - 4,
            lh * 0.68,
            0.75,
            sway * 1.1 + 0.3,
            sunX,
            isLight,
            0.68,
          );
        }
      }
      if (margins.rightW >= 36) {
        const rx = clamp(
          bgW - margins.rightW * 0.36,
          margins.rightX + 18,
          Math.max(margins.rightX + 20, bgW - 18),
        );
        const rh = clamp(margins.rightW * 1.0, 66, 106);
        drawPalmTree(ctx, rx, bgH - 5, rh, -1, sway * 0.92 + 0.2, sunX, isLight, 0.94);
        if (margins.rightW >= 96) {
          drawPalmTree(ctx, rx - 32, bgH - 4, rh * 0.66, -0.78, sway * 1.08, sunX, isLight, 0.68);
        }
      }
    },

    drawCap(ctx, state) {
      const { layout, isLight, time, reducedMotion } = state;
      const { capW, capPadX, capTopY, cornerRadius: r } = layout;
      if (capW < 80) return;

      const sway = reducedMotion ? 0 : Math.sin(time * 0.9);

      // Sun-warmed sandy-gold coastal rim smoothly tapering down both 16px shoulders
      const samples = 56;
      const upperX: number[] = [];
      const upperY: number[] = [];
      const lowerX: number[] = [];
      const lowerY: number[] = [];

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const pt = sampleComposerContour(u, layout, 6);
        const edgeFade = smoothstep(0, 0.08, u) * (1 - smoothstep(0.92, 1, u));
        const thick = (2.6 + Math.sin(u * Math.PI * 9) * 0.45) * edgeFade;
        upperX.push(pt.x + pt.nx * thick);
        upperY.push(pt.y + pt.ny * thick);
        lowerX.push(pt.x - pt.nx * 0.5);
        lowerY.push(pt.y - pt.ny * 0.5);
      }

      const rimGrad = ctx.createLinearGradient(capPadX, capTopY - 3, capW - capPadX, capTopY + 12);
      if (isLight) {
        rimGrad.addColorStop(0, "rgba(245, 158, 11, 0.72)");
        rimGrad.addColorStop(0.5, "rgba(251, 191, 36, 0.88)");
        rimGrad.addColorStop(1, "rgba(245, 158, 11, 0.72)");
      } else {
        rimGrad.addColorStop(0, "rgba(251, 191, 36, 0.55)");
        rimGrad.addColorStop(0.5, "rgba(254, 240, 138, 0.74)");
        rimGrad.addColorStop(1, "rgba(251, 191, 36, 0.55)");
      }

      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const px = upperX[i] ?? capPadX;
        const py = upperY[i] ?? capTopY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = samples; i >= 0; i--) {
        ctx.lineTo(lowerX[i] ?? capPadX, lowerY[i] ?? capTopY);
      }
      ctx.closePath();
      ctx.fill();

      // Coral starfish near left shoulder & spiral seashell near right shoulder
      const starX = capPadX + r + 24;
      drawStarfish(ctx, starX, composerTopYAtX(starX, layout) - 2.2, 6.2, isLight);

      const shellX = capPadX + r + 42;
      drawSeashell(ctx, shellX, composerTopYAtX(shellX, layout) - 1, 4.8, isLight);

      // Miniature coral-and-cream striped beach umbrella near the right shoulder
      const umbX = Math.max(capPadX + r + 70, capW - capPadX - r - 34);
      drawBeachUmbrella(ctx, umbX, composerTopYAtX(umbX, layout), sway, isLight);

      // Bonus cap events
      if (!reducedMotion) {
        bonusPack.drawCap(ctx, state);
      }

      // Scuttling mini beach crab cameo
      if (activeEvent?.kind === "crab" && !reducedMotion) {
        const t = activeEvent.elapsed;
        const dur = activeEvent.duration;
        const inEnd = 2.6;
        const waveEnd = 4.8;
        const startU = activeEvent.dir === 1 ? 0.02 : 0.98;
        const endU = activeEvent.dir === 1 ? 0.98 : 0.02;

        let contourU = activeEvent.pauseT;
        let legPhase = 0;
        let waveAmt = 0;
        let alpha = 1;

        if (t < inEnd) {
          const u = easeInOutCubic(t / inEnd);
          contourU = lerp(startU, activeEvent.pauseT, u);
          legPhase = t * 24;
          alpha = smoothstep(0, 0.14, u);
        } else if (t < waveEnd) {
          const wt = (t - inEnd) / (waveEnd - inEnd);
          contourU = activeEvent.pauseT;
          legPhase = 0;
          waveAmt = Math.sin(wt * Math.PI);
        } else {
          const u = easeInOutCubic((t - waveEnd) / (dur - waveEnd));
          contourU = lerp(activeEvent.pauseT, endU, u);
          legPhase = t * 26;
          alpha = 1 - smoothstep(0.86, 1, u);
        }

        const sample = sampleComposerContour(contourU, layout, 6);
        const tangentAngle = Math.atan2(sample.ny, sample.nx) + Math.PI * 0.5;
        drawBeachCrab(ctx, sample.x, sample.y, tangentAngle, legPhase, waveAmt, isLight, alpha);
      }
    },

    drawCorners(ctx, state) {
      const { layout, isLight } = state;
      const { corW, corH } = layout;
      if (corW < 40 || corH < 40) return;

      // Top-right warm golden sunlit flare
      const topRight = ctx.createRadialGradient(corW, 0, 2, corW, 0, 104);
      topRight.addColorStop(0, isLight ? "rgba(251, 191, 36, 0.24)" : "rgba(254, 240, 138, 0.20)");
      topRight.addColorStop(
        0.55,
        isLight ? "rgba(251, 146, 60, 0.07)" : "rgba(251, 191, 36, 0.06)",
      );
      topRight.addColorStop(1, "transparent");
      ctx.fillStyle = topRight;
      ctx.fillRect(corW - 104, 0, 104, 104);

      // Bottom-left turquoise-water sheen
      const botLeft = ctx.createRadialGradient(0, corH, 2, 0, corH, 76);
      botLeft.addColorStop(0, isLight ? "rgba(14, 165, 233, 0.19)" : "rgba(56, 189, 248, 0.17)");
      botLeft.addColorStop(0.6, isLight ? "rgba(6, 182, 212, 0.05)" : "rgba(14, 165, 233, 0.05)");
      botLeft.addColorStop(1, "transparent");
      ctx.fillStyle = botLeft;
      ctx.fillRect(0, corH - 76, 76, 76);

      // Bottom-right warm sand glow
      const botRight = ctx.createRadialGradient(corW, corH, 2, corW, corH, 76);
      botRight.addColorStop(0, isLight ? "rgba(245, 158, 11, 0.19)" : "rgba(251, 191, 36, 0.16)");
      botRight.addColorStop(1, "transparent");
      ctx.fillStyle = botRight;
      ctx.fillRect(corW - 76, corH - 76, 76, 76);

      // Compact coastal wave & tiny seashell tucked cleanly within ~20px of bottom-left corner
      ctx.save();
      ctx.strokeStyle = isLight ? "rgba(14, 116, 144, 0.34)" : "rgba(125, 211, 252, 0.30)";
      ctx.lineWidth = 0.95;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(4, corH - 6);
      ctx.quadraticCurveTo(11, corH - 12, 20, corH - 8);
      ctx.moveTo(5, corH - 13);
      ctx.quadraticCurveTo(10, corH - 18, 16, corH - 15);
      ctx.stroke();

      ctx.globalAlpha = isLight ? 0.56 : 0.5;
      drawSeashell(ctx, 11, corH - 5, 4.4, isLight);
      ctx.restore();

      // Compact hibiscus flourish tucked cleanly within ~19px of bottom-right corner
      ctx.save();
      ctx.translate(corW - 11, corH - 10);
      ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.36)" : "rgba(253, 224, 71, 0.32)";
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -4.2, 2.0, 3.3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = isLight ? "rgba(245, 158, 11, 0.52)" : "rgba(253, 224, 71, 0.48)";
      ctx.beginPath();
      ctx.arc(0, 0, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  };
}
