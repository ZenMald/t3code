import {
  clamp,
  composerTopYAtX,
  createEventDirector,
  drawSnowflakeCrystal,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  evalCatenary,
  getSideMargins,
  hash01,
  lerp,
  sampleComposerContour,
  smoothstep,
  traceCatenary,
  verticalFade,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  CHRISTMAS_BONUS_EVENTS,
  createChristmasBonusPack,
  isChristmasBonusCapEvent,
  type ChristmasBonusEventId,
} from "./events/christmasEvents";

const BASE_SNOW_COUNT = 64;
const STARLIGHT_COUNT = 14;
const MAX_SLEIGH_SPARKLES = 44;
const MAX_ELF_TINSEL = 38;
const MAX_COMET_MOTES = 56;

type ChristmasEventId =
  | "signpost"
  | "candycane_gift"
  | "snowman_or_gingerbread"
  | "sleigh"
  | "parachute_gift"
  | "sledding_elf"
  | "guiding_comet"
  | ChristmasBonusEventId;

const CHRISTMAS_EVENTS: readonly WeightedEventEntry<ChristmasEventId>[] = [
  { id: "signpost", rarity: "common" },
  { id: "candycane_gift", rarity: "common" },
  { id: "snowman_or_gingerbread", rarity: "common" },
  { id: "sleigh", rarity: "uncommon" },
  { id: "parachute_gift", rarity: "uncommon" },
  { id: "sledding_elf", rarity: "rare" },
  { id: "guiding_comet", rarity: "mythic" },
  ...CHRISTMAS_BONUS_EVENTS,
];

interface FestiveSnowflake {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  depth: number;
  phase: number;
  rot: number;
  vrot: number;
  alpha: number;
  isCrystal: boolean;
}

interface StarlightGlint {
  x: number;
  y: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
}

interface SleighSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  isStar: boolean;
}

interface SleighState {
  active: boolean;
  dir: 1 | -1;
  progress: number;
  duration: number;
  baseY: number;
  arcAmp: number;
  sparkleAcc: number;
}

type NorthPolePropKind = "signpost" | "candycane" | "friend";

interface NorthPoleCameo {
  active: boolean;
  kind: NorthPolePropKind;
  lastKind: NorthPolePropKind | null;
  friendVariant: "snowman" | "gingerbread";
  x: number;
  elapsed: number;
  enterDuration: number;
  lingerDuration: number;
  exitDuration: number;
}

interface ParachuteGiftState {
  active: boolean;
  baseX: number;
  swayAmp: number;
  phase: number;
  startY: number;
  endY: number;
  elapsed: number;
  duration: number;
  boxColor: string;
  landingSparkled: boolean;
}

interface TinselParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
}

interface SleddingElfState {
  active: boolean;
  dir: 1 | -1;
  progress: number;
  duration: number;
  tinselAcc: number;
}

interface CometMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  isStar: boolean;
}

interface GuidingCometState {
  active: boolean;
  dir: 1 | -1;
  progress: number;
  duration: number;
  baseY: number;
  arcAmp: number;
  moteAcc: number;
}

interface BulbSpec {
  readonly color: string;
  readonly glow: string;
  readonly core: string;
}

const C9_PALETTE: readonly BulbSpec[] = [
  { color: "#ef4444", glow: "#fb7185", core: "#ffe4e6" },
  { color: "#f59e0b", glow: "#fcd34d", core: "#fef3c7" },
  { color: "#16a34a", glow: "#4ade80", core: "#dcfce7" },
  { color: "#38bdf8", glow: "#7dd3fc", core: "#e0f2fe" },
  { color: "#fbbf24", glow: "#fef08a", core: "#ffffff" },
];

function createFestiveSnowflake(bgW: number, bgH: number, randomY: boolean): FestiveSnowflake {
  const depth = 0.25 + Math.random() * 0.75;
  const isCrystal = Math.random() < 0.24;
  return {
    x: Math.random() * Math.max(1, bgW),
    y: randomY ? Math.random() * Math.max(1, bgH) : -8 - Math.random() * 20,
    r: isCrystal ? 2.4 + depth * 2.5 : 0.9 + depth * 1.7,
    vx: (Math.random() - 0.5) * 9,
    vy: 16 + depth * 30,
    depth,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.95,
    alpha: 0.3 + depth * 0.55,
    isCrystal,
  };
}

function createStarlight(bgW: number, bgH: number): StarlightGlint {
  return {
    x: Math.random() * Math.max(1, bgW),
    y: Math.random() * Math.max(1, bgH * 0.85),
    vy: -(3 + Math.random() * 5),
    size: 2.0 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2,
    speed: 1.5 + Math.random() * 1.8,
  };
}

function drawC9Bulb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  spec: BulbSpec,
  twinkle: number,
  isLight: boolean,
  alpha: number,
  maxHaloRadius?: number,
): void {
  if (alpha <= 0.01) return;

  const bulbTipDist = 4.4;
  const gx = x + Math.cos(angle) * bulbTipDist;
  const gy = y + Math.sin(angle) * bulbTipDist;

  // Warm, smooth radial halo tuned to glow softly without muddy overlap or edge clipping
  const baseHalo = isLight ? 7.4 : 9.6;
  const haloRadius = maxHaloRadius !== undefined ? Math.min(baseHalo, maxHaloRadius) : baseHalo;
  const haloAlpha = clamp(alpha * (0.48 + twinkle * 0.44) * (isLight ? 0.58 : 0.9), 0, 1);
  drawSoftGlow(ctx, gx, gy, 1.5, haloRadius, spec.glow, haloAlpha);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle - Math.PI * 0.5);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Snug dark-green & warm-brass socket joined directly onto the garland wire
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.roundRect(-1.45, -0.9, 2.9, 2.3, 0.5);
  ctx.fill();
  ctx.fillStyle = "#ca8a04";
  ctx.fillRect(-1.3, 1.15, 2.6, 0.85);

  // Classic vintage C9 faceted teardrop glass bulb
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.moveTo(-1.35, 1.95);
  ctx.bezierCurveTo(-2.35, 3.55, -2.05, 6.05, 0, 7.15);
  ctx.bezierCurveTo(2.05, 6.05, 2.35, 3.55, 1.35, 1.95);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.2)" : "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 0.45;
  ctx.stroke();

  // Warm glowing inner incandescent filament core
  ctx.fillStyle = spec.core;
  ctx.globalAlpha = clamp(alpha * (0.55 + twinkle * 0.42), 0, 1);
  ctx.beginPath();
  ctx.ellipse(0, 4.35, 0.92, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white glass specular highlight along upper-left curve
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = clamp(alpha * 0.95, 0, 1);
  ctx.beginPath();
  ctx.ellipse(-0.72, 3.55, 0.34, 0.92, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-0.45, 5.1, 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHollyRibbonBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Glossy dark-green holly leaves fanning behind bow
  const leafAngles = [-2.55, -0.58, 0.95];
  for (const a of leafAngles) {
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = isLight ? "#15803d" : "#166534";
    ctx.strokeStyle = isLight ? "#14532d" : "#4ade80";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3.5, -3.4, 7.2, -1.6);
    ctx.quadraticCurveTo(9.4, -0.6, 10.6, 0);
    ctx.quadraticCurveTo(9.4, 0.6, 7.2, 1.6);
    ctx.quadraticCurveTo(3.5, 3.4, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Notched crimson velvet ribbon tails
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.moveTo(-1.2, 1.2);
  ctx.lineTo(-5.8, 10.6);
  ctx.lineTo(-3.2, 8.8);
  ctx.lineTo(-1.6, 11.4);
  ctx.lineTo(0.8, 1.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.moveTo(1.2, 1.2);
  ctx.lineTo(5.8, 10.6);
  ctx.lineTo(3.2, 8.8);
  ctx.lineTo(1.6, 11.4);
  ctx.lineTo(-0.8, 1.6);
  ctx.closePath();
  ctx.fill();

  // Left & right crimson velvet bow loops
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(side * 4.5, -5.8, side * 9.8, -3.2, side * 8.6, 1.0);
    ctx.bezierCurveTo(side * 7.6, 4.2, side * 3.0, 2.8, 0, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft velvet sheen inside loop
    ctx.strokeStyle = "#fca5a5";
    ctx.globalAlpha = clamp(alpha * 0.55, 0, 1);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(side * 1.8, -0.4);
    ctx.quadraticCurveTo(side * 5.2, -2.5, side * 6.5, -0.2);
    ctx.stroke();
    ctx.globalAlpha = clamp(alpha, 0, 1);
  }

  // Center velvet knot
  ctx.fillStyle = "#b91c1c";
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.roundRect(-2.3, -2.0, 4.6, 4.0, 1.6);
  ctx.fill();
  ctx.stroke();

  // Trio of glossy crimson holly berries
  const berries: readonly [number, number][] = [
    [-1.6, 2.0],
    [1.6, 2.0],
    [0, 3.3],
  ];
  for (const [bx, by] of berries) {
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(bx, by, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx - 0.4, by - 0.4, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPineNeedleCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  seed: number,
  layer: "deep" | "spruce" | "highlight",
  isLight: boolean,
  alpha: number,
): void {
  const len = Math.hypot(tx, ty);
  if (len < 0.001) return;
  const ux = tx / len;
  const uy = ty / len;
  const nx = -uy;
  const ny = ux;

  const color =
    layer === "deep"
      ? isLight
        ? "#0f3d21"
        : "#052e16"
      : layer === "spruce"
        ? isLight
          ? "#166534"
          : "#15803d"
        : isLight
          ? "#22c55e"
          : "#4ade80";

  const needles = layer === "highlight" ? 2 : 3;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";

  for (let i = 0; i < needles; i++) {
    const s = seed + i * 13.7;
    const side = i % 2 === 0 ? -1 : 1;
    // Slight organic base offset so bough reads plush rather than stiff chevron ticks
    const ox = x + (hash01(s + 1.3) - 0.5) * 2.2 * ux + (hash01(s + 2.9) - 0.5) * 1.9 * nx;
    const oy = y + (hash01(s + 1.3) - 0.5) * 2.2 * uy + (hash01(s + 2.9) - 0.5) * 1.9 * ny;
    const alongBias = (hash01(s + 4.7) - 0.22) * 1.25;
    const perpBias = side * (0.42 + hash01(s + 6.1) * 0.78);
    const dx = ux * alongBias + nx * perpBias;
    const dy = uy * alongBias + ny * perpBias;
    const dNorm = Math.hypot(dx, dy) || 1;

    const nLen =
      layer === "deep"
        ? 3.4 + hash01(s + 8.3) * 3.1
        : layer === "spruce"
          ? 2.8 + hash01(s + 9.7) * 3.0
          : 2.0 + hash01(s + 11.1) * 2.2;

    ctx.lineWidth = layer === "deep" ? 1.45 : layer === "spruce" ? 1.15 : 0.85;
    const layerAlpha =
      layer === "highlight" ? 0.48 + hash01(s + 12.7) * 0.34 : 0.76 + hash01(s + 12.7) * 0.22;
    ctx.globalAlpha = clamp(alpha * layerAlpha, 0, 1);

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + (dx / dNorm) * nLen, oy + (dy / dNorm) * nLen);
    ctx.stroke();
  }
}

function drawNorthPoleSignpost(
  ctx: CanvasRenderingContext2D,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  // Little snow mound base
  ctx.fillStyle = isLight ? "#e0f2fe" : "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5, 2.6, 0, Math.PI, 0);
  ctx.fill();

  // Barber-pole candy-striped post
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-2.1, -27, 4.2, 27, 1.2);
  ctx.clip();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-2.5, -27, 5, 27);
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2.0;
  for (let sy = -30; sy <= 4; sy += 5.2) {
    ctx.beginPath();
    ctx.moveTo(-4, sy);
    ctx.lineTo(4, sy + 4.4);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = isLight ? "#991b1b" : "rgba(15, 23, 42, 0.35)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.roundRect(-2.1, -27, 4.2, 27, 1.2);
  ctx.stroke();

  // Brass collar & glowing glass globe finial
  ctx.fillStyle = "#ca8a04";
  ctx.fillRect(-2.6, -28.2, 5.2, 1.6);
  const pulse = reducedMotion ? 0.82 : 0.72 + 0.28 * Math.sin(time * 2.8);
  drawSoftGlow(ctx, 0, -31.2, 3.0, 9.5, "#fde047", clamp(alpha * pulse * 0.9, 0, 1));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#fef9c3";
  ctx.beginPath();
  ctx.arc(0, -31.2, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-0.9, -32.0, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Snow-dusted wooden arrow plaque
  ctx.save();
  ctx.translate(0, -19.5);
  ctx.rotate(-0.07);
  ctx.fillStyle = "#92400e";
  ctx.strokeStyle = "#451a03";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-16.5, -4.4);
  ctx.lineTo(12.2, -4.4);
  ctx.lineTo(17.2, 0);
  ctx.lineTo(12.2, 4.4);
  ctx.lineTo(-16.5, 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp snow frosting along top rim of sign
  ctx.fillStyle = isLight ? "#e0f2fe" : "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-16.2, -4.4);
  ctx.quadraticCurveTo(-7, -6.2, 2, -4.7);
  ctx.quadraticCurveTo(9, -6.0, 12.6, -4.2);
  ctx.lineTo(11.6, -2.9);
  ctx.quadraticCurveTo(3, -3.5, -6, -2.8);
  ctx.lineTo(-16.0, -3.1);
  ctx.closePath();
  ctx.fill();

  // Crisp micro-lettering
  ctx.fillStyle = "#fef3c7";
  ctx.font = "700 5.4px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("NORTH POLE", -1.2, 0.5);
  ctx.restore();

  ctx.restore();
}

function drawCandyCaneAndGift(
  ctx: CanvasRenderingContext2D,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  const drawSingleCane = (offsetX: number, rot: number, scaleX: number) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    ctx.rotate(rot);
    ctx.scale(scaleX, 1);

    // Base white peppermint cane
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18.5);
    ctx.arc(4.2, -18.5, 4.2, Math.PI, 0, false);
    ctx.stroke();

    // Red peppermint stripes via dashed stroke
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "butt";
    ctx.setLineDash([3.2, 3.4]);
    ctx.beginPath();
    ctx.moveTo(0, -0.5);
    ctx.lineTo(0, -18.5);
    ctx.arc(4.2, -18.5, 4.2, Math.PI, 0, false);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp rim outline
    ctx.strokeStyle = isLight ? "rgba(153, 27, 27, 0.4)" : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-1.7, 0);
    ctx.lineTo(-1.7, -18.5);
    ctx.stroke();

    ctx.restore();
  };

  // Pair of crossed peppermint candy canes
  drawSingleCane(-6.5, -0.22, -1);
  drawSingleCane(-3.2, 0.16, 1);

  // Mini emerald & gold ribbon-wrapped present box beside canes
  ctx.save();
  ctx.translate(9.5, 0);
  ctx.fillStyle = "#15803d";
  ctx.strokeStyle = "#14532d";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(-6.5, -11.2, 13, 11.2, 1.3);
  ctx.fill();
  ctx.stroke();

  // Box lid overhang
  ctx.fillStyle = "#16a34a";
  ctx.beginPath();
  ctx.roundRect(-7.2, -12.4, 14.4, 2.6, 0.8);
  ctx.fill();
  ctx.stroke();

  // Shimmering gold ribbon cross
  ctx.fillStyle = "#facc15";
  ctx.fillRect(-1.3, -12.4, 2.6, 12.4);
  ctx.fillRect(-6.5, -6.9, 13, 2.1);

  // Ribbon bow on top
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-2.3, -13.6, 2.3, 1.3, -0.35, 0, Math.PI * 2);
  ctx.ellipse(2.3, -13.6, 2.3, 1.3, 0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Hopping golden sparkle star above gift
  const hop = reducedMotion ? 0 : Math.abs(Math.sin(time * 3.4)) * 4.5;
  const sparkleAlpha = clamp(
    alpha * (0.65 + (reducedMotion ? 0.25 : Math.sin(time * 5.2) * 0.35)),
    0,
    1,
  );
  ctx.fillStyle = "#fde047";
  ctx.globalAlpha = sparkleAlpha;
  drawSparkleStar(ctx, 0.5, -18.5 - hop, 3.4, reducedMotion ? 0 : time * 1.4);

  ctx.restore();
  ctx.restore();
}

function drawFestiveFriend(
  ctx: CanvasRenderingContext2D,
  variant: "snowman" | "gingerbread",
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  const sway = reducedMotion ? 0 : Math.sin(time * 2.6) * 0.08;
  const wave = reducedMotion ? 0 : Math.sin(time * 6.2) * 0.36;

  ctx.save();
  ctx.rotate(sway);
  ctx.globalAlpha = alpha;

  if (variant === "snowman") {
    const snow = isLight ? "#f8fafc" : "#f1f7ff";
    const stroke = isLight ? "#60a5fa" : "#bae6fd";

    // Waving right twig arm
    ctx.save();
    ctx.translate(5.2, -9.8);
    ctx.rotate(-0.45 + wave);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6.2, -4.0);
    ctx.moveTo(4.2, -2.7);
    ctx.lineTo(4.5, -5.5);
    ctx.stroke();
    ctx.restore();

    // Left resting twig arm
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5.2, -9.8);
    ctx.lineTo(-10.5, -12.6);
    ctx.stroke();

    // Torso & head peeking above garland
    ctx.fillStyle = snow;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, -6.5, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -16.2, 4.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Festive red scarf
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-5.0, -12.4, 10.0, 2.5, 1.1);
    ctx.fill();
    ctx.fillRect(2.2, -10.8, 2.1, 4.8);

    // Coal eyes & orange carrot nose
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-1.7, -17.0, 0.8, 0, Math.PI * 2);
    ctx.arc(1.7, -17.0, 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(0.2, -16.1);
    ctx.lineTo(5.0, -15.3);
    ctx.lineTo(0.2, -14.8);
    ctx.closePath();
    ctx.fill();

    // Snow-capped top hat with crimson band
    ctx.save();
    ctx.translate(0, -20.5);
    ctx.rotate(-0.08);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-5.8, -1.3, 11.6, 1.8);
    ctx.fillRect(-3.7, -7.2, 7.4, 6.2);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-3.7, -2.8, 7.4, 1.5);
    // Tiny snow cap on hat crown
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, -7.2, 3.6, 1.1, 0, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  } else {
    // Cheerful waving Gingerbread Friend
    const cookie = "#b45309";
    const cookieOutline = "#78350f";

    // Waving right cookie arm
    ctx.save();
    ctx.translate(4.5, -10.2);
    ctx.rotate(-0.4 + wave);
    ctx.fillStyle = cookie;
    ctx.strokeStyle = cookieOutline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-1.2, -2.0, 7.6, 4.0, 2.0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(4.2, -1.3);
    ctx.lineTo(4.2, 1.3);
    ctx.stroke();
    ctx.restore();

    // Left arm
    ctx.fillStyle = cookie;
    ctx.strokeStyle = cookieOutline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-10.2, -11.4, 6.8, 3.8, 1.9);
    ctx.fill();
    ctx.stroke();

    // Body & round cookie head
    ctx.beginPath();
    ctx.roundRect(-5.5, -12.6, 11, 13.0, 3.8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -17.2, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White icing eyes, rosy cheeks & cheerful smile
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-1.9, -18.2, 0.95, 0, Math.PI * 2);
    ctx.arc(1.9, -18.2, 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-1.8, -18.2, 0.45, 0, Math.PI * 2);
    ctx.arc(1.8, -18.2, 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(-3.2, -16.6, 0.9, 0, Math.PI * 2);
    ctx.arc(3.2, -16.6, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 0.95;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -16.7, 2.2, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Red & green gumdrop buttons
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -9.2, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(0, -5.6, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDecoratedTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  width: number,
  seed: number,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const trunkW = Math.max(2.4, width * 0.15);
  const trunkH = height * 0.16;
  ctx.fillStyle = "#78350f";
  ctx.fillRect(baseX - trunkW * 0.5, baseY - trunkH, trunkW, trunkH + 2);

  const boughMain = isLight ? "#15803d" : "#14532d";
  const boughDeep = isLight ? "#166534" : "#0b3b24";
  const snowCap = isLight ? "#e0f2fe" : "#f1f5f9";

  const tiers = 3;
  let apexY = baseY - height;
  for (let t = 0; t < tiers; t++) {
    const ratio = t / tiers;
    const tierBottom = baseY - trunkH * 0.72 - ratio * height * 0.6;
    const tierTop = tierBottom - height * (0.44 - ratio * 0.05);
    if (t === tiers - 1) apexY = tierTop;
    const halfW = width * 0.5 * (1 - ratio * 0.26);

    ctx.fillStyle = t % 2 === 0 ? boughMain : boughDeep;
    ctx.beginPath();
    ctx.moveTo(baseX, tierTop);
    ctx.quadraticCurveTo(
      baseX - halfW * 0.55,
      lerp(tierTop, tierBottom, 0.58),
      baseX - halfW,
      tierBottom,
    );
    ctx.quadraticCurveTo(baseX, tierBottom + 3.4, baseX + halfW, tierBottom);
    ctx.quadraticCurveTo(baseX + halfW * 0.55, lerp(tierTop, tierBottom, 0.58), baseX, tierTop);
    ctx.closePath();
    ctx.fill();

    // Subtle snow dusting along bough edge
    ctx.strokeStyle = snowCap;
    ctx.globalAlpha = alpha * (isLight ? 0.75 : 0.55);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(baseX - halfW * 0.85, tierBottom - 0.5);
    ctx.quadraticCurveTo(baseX, tierBottom + 2.6, baseX + halfW * 0.85, tierBottom - 0.5);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  // Softly twinkling ornaments scattered across tree silhouette
  const ornamentPositions: readonly [number, number][] = [
    [-0.24, 0.24],
    [0.2, 0.28],
    [-0.1, 0.42],
    [0.24, 0.48],
    [-0.22, 0.6],
    [0.08, 0.66],
    [-0.06, 0.78],
  ];
  for (let i = 0; i < ornamentPositions.length; i++) {
    const pos = ornamentPositions[i];
    if (!pos) continue;
    const [fx, fy] = pos;
    const ox = baseX + fx * width;
    const oy = baseY - trunkH - fy * (height - trunkH);
    const spec = C9_PALETTE[(i + Math.floor(seed)) % C9_PALETTE.length] ?? C9_PALETTE[0]!;
    const twinkle = reducedMotion
      ? 0.82
      : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.5 + seed + i * 1.4));
    drawSoftGlow(ctx, ox, oy, 1.35, 3.8, spec.glow, clamp(alpha * twinkle * 0.85, 0, 1));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(ox, oy, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing golden star topper
  const starPulse = reducedMotion ? 0.9 : 0.72 + 0.28 * Math.sin(time * 3.1 + seed);
  drawSoftGlow(ctx, baseX, apexY - 1.5, 1.8, 6.2, "#fde047", clamp(alpha * starPulse * 0.85, 0, 1));
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = "#fef08a";
  drawSparkleStar(ctx, baseX, apexY - 1.5, 4.4, 0);

  ctx.restore();
}

function drawGroundGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  boxColor: string,
  ribbonColor: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.globalAlpha = alpha;

  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h, w, h, 1.2);
  ctx.fill();

  ctx.fillStyle = ribbonColor;
  ctx.fillRect(-1.1, -h, 2.2, h);
  ctx.fillRect(-w * 0.5, -h * 0.56, w, 1.8);

  ctx.strokeStyle = ribbonColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-1.8, -h - 1.1, 1.8, 1.0, -0.35, 0, Math.PI * 2);
  ctx.ellipse(1.8, -h - 1.1, 1.8, 1.0, 0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawSleighAndReindeer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  slope: number,
  time: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;

  // Luminous silver-slate on dark bg; rich twilight-navy on light bg so it reads cleanly on both
  const silhouette = isLight ? "#1e293b" : "#e2e8f0";
  const accentGold = isLight ? "#b45309" : "#fcd34d";
  const reinStroke = isLight ? "rgba(180, 83, 9, 0.52)" : "rgba(252, 211, 77, 0.55)";

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slope);
  if (dir === -1) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;

  // Classic sleigh with curved golden runners
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-24, 3.8);
  ctx.lineTo(-4.5, 3.8);
  ctx.quadraticCurveTo(-1.2, 3.6, -0.6, 0.8);
  ctx.moveTo(-20.5, 3.8);
  ctx.lineTo(-19.5, 0.5);
  ctx.moveTo(-9.5, 3.8);
  ctx.lineTo(-9.0, 0.5);
  ctx.stroke();

  // Sleigh body silhouette
  ctx.fillStyle = silhouette;
  ctx.beginPath();
  ctx.moveTo(-22.5, 1.2);
  ctx.lineTo(-6.5, 1.2);
  ctx.quadraticCurveTo(-3.8, -2.5, -5.8, -4.6);
  ctx.quadraticCurveTo(-8.5, -2.4, -12.8, -2.2);
  ctx.lineTo(-17.8, -2.2);
  ctx.quadraticCurveTo(-22.5, -3.4, -23.5, -6.2);
  ctx.quadraticCurveTo(-24.2, -1.6, -22.5, 1.2);
  ctx.closePath();
  ctx.fill();

  // Bulging toy sack behind Santa
  ctx.beginPath();
  ctx.ellipse(-18.6, -4.6, 3.6, 3.1, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Santa silhouette with iconic tilted pom-pom hat
  ctx.beginPath();
  ctx.ellipse(-12.8, -4.5, 2.6, 3.0, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-12.2, -8.1, 1.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13.8, -9.0);
  ctx.lineTo(-10.5, -9.2);
  ctx.lineTo(-15.5, -11.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accentGold;
  ctx.beginPath();
  ctx.arc(-15.8, -11.4, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Reins stretching from Santa to the bounding reindeer team
  const teamOffsets: readonly [number, number][] = [
    [10, -1.2],
    [22, -2.4],
    [34, -3.2],
    [46, -3.6],
  ];

  ctx.strokeStyle = reinStroke;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-9.5, -5.2);
  for (let i = 0; i < teamOffsets.length; i++) {
    const pos = teamOffsets[i];
    if (!pos) continue;
    const [rx, ry] = pos;
    const bob = Math.sin(time * 8.5 - i * 1.15) * 1.6;
    ctx.lineTo(rx + 2.5, ry + bob - 2.6);
  }
  ctx.stroke();

  // 4 tiny bounding reindeer silhouettes
  ctx.fillStyle = silhouette;
  ctx.strokeStyle = silhouette;
  for (let i = 0; i < teamOffsets.length; i++) {
    const pos = teamOffsets[i];
    if (!pos) continue;
    const [rx, ry] = pos;
    const phase = time * 8.5 - i * 1.15;
    const bob = Math.sin(phase) * 1.6;
    const stride = Math.sin(phase) * 2.1;

    ctx.save();
    ctx.translate(rx, ry + bob);

    // Sleek bounding body
    ctx.beginPath();
    ctx.ellipse(0, -1.4, 4.0, 1.55, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Neck & head
    ctx.beginPath();
    ctx.moveTo(2.4, -2.2);
    ctx.lineTo(4.6, -4.6);
    ctx.lineTo(6.5, -4.0);
    ctx.lineTo(5.8, -2.8);
    ctx.lineTo(3.4, -1.2);
    ctx.closePath();
    ctx.fill();

    // Tiny branching antlers
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(4.4, -4.6);
    ctx.lineTo(3.8, -7.2);
    ctx.moveTo(4.1, -5.8);
    ctx.lineTo(5.4, -6.8);
    ctx.stroke();

    // Bounding front & hind legs
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(2.4, -0.6);
    ctx.lineTo(4.4 + stride, 2.2);
    ctx.moveTo(-2.6, -0.4);
    ctx.lineTo(-4.8 - stride, 2.0);
    ctx.stroke();

    // Glowing red Rudolph nose on the lead reindeer!
    if (i === teamOffsets.length - 1) {
      drawSoftGlow(ctx, 6.8, -3.7, 1.15, 4.6, "#ef4444", clamp(alpha * 0.95, 0, 1));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#fecaca";
      ctx.beginPath();
      ctx.arc(6.8, -3.7, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = silhouette;
      ctx.strokeStyle = silhouette;
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawFestiveCorner(
  ctx: CanvasRenderingContext2D,
  cornerX: number,
  cornerY: number,
  dirX: 1 | -1,
  dirY: 1 | -1,
  size: number,
  withPineSpray: boolean,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(cornerX, cornerY);
  ctx.scale(dirX, dirY);

  // Frosted crystalline base veil
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, size);
  if (isLight) {
    grad.addColorStop(0, `rgba(186, 230, 253, ${clamp(0.32 * alpha, 0, 1)})`);
    grad.addColorStop(0.6, `rgba(220, 252, 231, ${clamp(0.14 * alpha, 0, 1)})`);
    grad.addColorStop(1, "rgba(220, 252, 231, 0)");
  } else {
    grad.addColorStop(0, `rgba(224, 242, 254, ${clamp(0.22 * alpha, 0, 1)})`);
    grad.addColorStop(0.6, `rgba(134, 239, 172, ${clamp(0.08 * alpha, 0, 1)})`);
    grad.addColorStop(1, "rgba(134, 239, 172, 0)");
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.arc(0, 0, size, 0, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  if (withPineSpray) {
    // Two compact evergreen pine boughs hugging tightly within ~21px of the corner rim
    const boughLen = Math.min(18.5, size * 0.62);
    const boughs: readonly [number, number, number][] = [
      [0.18, boughLen, 6],
      [1.38, boughLen * 0.94, 6],
    ];
    for (let b = 0; b < boughs.length; b++) {
      const spec = boughs[b];
      if (!spec) continue;
      const [baseAngle, len, needlePairs] = spec;
      const cos = Math.cos(baseAngle);
      const sin = Math.sin(baseAngle);

      ctx.strokeStyle = isLight ? "#14532d" : "#166534";
      ctx.globalAlpha = clamp(alpha * 0.82, 0, 1);
      ctx.lineWidth = 1.35;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(2 + cos * len, 2 + sin * len);
      ctx.stroke();

      for (let i = 1; i <= needlePairs; i++) {
        const f = i / (needlePairs + 0.4);
        const bx = 2 + cos * len * f;
        const by = 2 + sin * len * f;
        const nLen = (1 - f * 0.38) * 4.4;
        ctx.strokeStyle = i % 2 === 0 ? "#15803d" : isLight ? "#166534" : "#22c55e";
        ctx.lineWidth = 0.95;
        for (const side of [-1, 1] as const) {
          const na = baseAngle + side * 0.58;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(na) * nLen, by + Math.sin(na) * nLen);
          ctx.stroke();
        }
      }
    }

    // Crimson holly berry cluster tucked neatly in the corner pocket
    const berries: readonly [number, number][] = [
      [6.4, 6.4],
      [9.8, 7.2],
      [7.2, 9.8],
    ];
    ctx.globalAlpha = clamp(alpha * 0.92, 0, 1);
    for (const [bx, by] of berries) {
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx - 0.45, by - 0.45, 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle golden starlight accents tucked close to the corner
  ctx.fillStyle = isLight ? "#d97706" : "#fde047";
  ctx.globalAlpha = clamp(alpha * 0.72, 0, 1);
  drawSparkleStar(ctx, Math.min(16, size * 0.46), Math.min(9, size * 0.25), 2.4, 0.15);
  drawSparkleStar(ctx, Math.min(9, size * 0.24), Math.min(16, size * 0.48), 2.0, 0.4);

  ctx.restore();
}

function drawParachuteGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  canopySquash: number,
  boxColor: string,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const canopyY = -16 + (1 - canopySquash) * 5;
  const canopyR = 13.2;
  const canopyH = 10.5 * canopySquash;

  // 4 thin suspension cords converging from scalloped canopy hem to miniature gift box
  ctx.strokeStyle = isLight ? "rgba(71, 85, 105, 0.72)" : "rgba(226, 232, 240, 0.72)";
  ctx.lineWidth = 0.75;
  const cordAnchors = [-11.5, -4.4, 4.4, 11.5];
  ctx.beginPath();
  for (const ax of cordAnchors) {
    ctx.moveTo(ax, canopyY + 1.0);
    ctx.lineTo(ax * 0.28, 0.5);
  }
  ctx.stroke();

  // Scalloped red-and-white alternating parachute canopy
  const panelCount = 5;
  for (let p = 0; p < panelCount; p++) {
    const a0 = Math.PI + (p / panelCount) * Math.PI;
    const a1 = Math.PI + ((p + 1) / panelCount) * Math.PI;
    const x0 = Math.cos(a0) * canopyR;
    const x1 = Math.cos(a1) * canopyR;
    const xm = (x0 + x1) * 0.5;
    const isRed = p % 2 === 0;

    ctx.fillStyle = isRed ? "#dc2626" : "#f8fafc";
    ctx.strokeStyle = isRed ? "#991b1b" : isLight ? "#94a3b8" : "#cbd5e1";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, canopyY - canopyH);
    ctx.quadraticCurveTo(x0 * 0.88, canopyY - canopyH * 0.55, x0, canopyY + 1.1);
    ctx.quadraticCurveTo(xm, canopyY - 1.2, x1, canopyY + 1.1);
    ctx.quadraticCurveTo(x1 * 0.88, canopyY - canopyH * 0.55, 0, canopyY - canopyH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Tiny gold pom-pom apex finial
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(0, canopyY - canopyH - 0.8, 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Miniature golden-ribboned gift box suspended below
  const bw = 10.6;
  const bh = 9.0;
  ctx.fillStyle = boxColor;
  ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5, 0.4, bw, bh, 1.2);
  ctx.fill();
  ctx.stroke();

  // Lid lip
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.56, -0.4, bw * 1.12, 2.3, 0.8);
  ctx.fill();
  ctx.stroke();

  // Shimmering gold ribbon cross & top bow
  ctx.fillStyle = "#facc15";
  ctx.fillRect(-1.15, -0.4, 2.3, bh + 0.8);
  ctx.fillRect(-bw * 0.5, 3.8, bw, 1.85);

  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(-2.0, -1.5, 2.0, 1.15, -0.35, 0, Math.PI * 2);
  ctx.ellipse(2.0, -1.5, 2.0, 1.15, 0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawSleddingElf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  slope: number,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;

  const bounce = reducedMotion ? 0 : Math.sin(time * 24) * 0.55;
  const scarfFlutter = reducedMotion ? 0 : Math.sin(time * 18) * 1.4;
  const tossWave = reducedMotion ? 0 : Math.sin(time * 13) * 0.32;

  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.rotate(slope);
  if (dir === -1) ctx.scale(-1, 1);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Contact shadow on garland
  ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.22)" : "rgba(2, 6, 23, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 0.6, 12.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic curved wooden toboggan sled with curled front prow
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11.5, -0.3);
  ctx.lineTo(8.2, -0.3);
  ctx.quadraticCurveTo(13.2, -0.5, 13.0, -5.2);
  ctx.quadraticCurveTo(12.6, -7.8, 9.8, -7.2);
  ctx.stroke();

  ctx.fillStyle = "#92400e";
  ctx.strokeStyle = "#451a03";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-12.2, -1.0);
  ctx.lineTo(8.5, -1.0);
  ctx.quadraticCurveTo(12.8, -1.2, 12.4, -5.6);
  ctx.quadraticCurveTo(11.8, -8.4, 9.4, -7.4);
  ctx.lineTo(10.0, -5.8);
  ctx.quadraticCurveTo(10.6, -6.2, 10.6, -4.6);
  ctx.quadraticCurveTo(10.4, -2.6, 7.6, -2.6);
  ctx.lineTo(-12.2, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm cedar plank highlight
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-10.8, -1.9);
  ctx.lineTo(7.4, -1.9);
  ctx.stroke();

  // Fluttering crimson scarf tail streaming behind elf
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-1.2, -9.2);
  ctx.quadraticCurveTo(-7.2, -10.8 + scarfFlutter * 0.5, -12.6, -8.4 + scarfFlutter);
  ctx.lineTo(-11.8, -6.4 + scarfFlutter * 0.8);
  ctx.quadraticCurveTo(-6.6, -8.4 + scarfFlutter * 0.4, -0.8, -7.4);
  ctx.closePath();
  ctx.fill();

  // Elf tucked boots & emerald tunic seated on toboggan
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.ellipse(4.8, -3.5, 2.4, 1.35, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#16a34a";
  ctx.strokeStyle = "#14532d";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.roundRect(-3.6, -9.8, 6.8, 7.0, [2.4, 2.4, 1.2, 1.2]);
  ctx.fill();
  ctx.stroke();

  // Little black belt & gold buckle
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-3.5, -5.6, 6.6, 1.35);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0.6, -5.8, 1.8, 1.75);

  // Red scarf collar
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(-3.3, -10.4, 6.4, 2.0, 0.9);
  ctx.fill();

  // Forward arm holding toboggan rope
  ctx.strokeStyle = "#15803d";
  ctx.lineWidth = 1.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(2.4, -8.2);
  ctx.lineTo(6.2, -6.8);
  ctx.stroke();
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(6.2, -6.8);
  ctx.lineTo(10.0, -6.4);
  ctx.stroke();

  // Raised back arm happily tossing sparkling tinsel stars!
  ctx.save();
  ctx.translate(-2.4, -8.6);
  ctx.rotate(-0.5 + tossWave);
  ctx.strokeStyle = "#15803d";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-4.4, -3.6);
  ctx.stroke();
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(-4.7, -3.8, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cheerful elf head, rosy cheek & pointed elf ear
  ctx.fillStyle = "#fed7aa";
  ctx.strokeStyle = isLight ? "#9a3412" : "rgba(154, 52, 18, 0.45)";
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.arc(0.4, -12.6, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute pointed ear
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.moveTo(-2.3, -12.8);
  ctx.lineTo(-4.4, -13.6);
  ctx.lineTo(-2.1, -11.4);
  ctx.closePath();
  ctx.fill();

  // Rosy cheek & bright happy eye
  ctx.fillStyle = "#fb7185";
  ctx.beginPath();
  ctx.arc(1.7, -11.9, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(1.8, -13.1, 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Bright emerald pointed elf hat streaming back with white trim & bouncy pom-pom
  ctx.fillStyle = "#16a34a";
  ctx.strokeStyle = "#14532d";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-2.8, -14.4);
  ctx.quadraticCurveTo(-5.8, -19.2, -10.4, -17.2 + scarfFlutter * 0.35);
  ctx.quadraticCurveTo(-4.5, -14.8, 3.4, -14.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fluffy white hat cuff & pom-pom
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(-3.4, -15.4, 7.2, 1.8, 0.9);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-10.8, -17.1 + scarfFlutter * 0.35, 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGuidingComet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  slope: number,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;

  const pulse = reducedMotion ? 0.92 : 0.84 + 0.16 * Math.sin(time * 5.2);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slope);
  if (dir === -1) ctx.scale(-1, 1);

  // Shimmering multi-ribbon celestial stardust tail stretching gracefully behind head
  const ribbons: readonly {
    readonly len: number;
    readonly width: number;
    readonly waveAmp: number;
    readonly phase: number;
    readonly colorStart: string;
    readonly colorMid: string;
    readonly alphaMul: number;
  }[] = isLight
    ? [
        {
          len: 155,
          width: 9.5,
          waveAmp: 4.5,
          phase: 0.4,
          colorStart: "rgba(217, 119, 6, 0.62)",
          colorMid: "rgba(245, 158, 11, 0.24)",
          alphaMul: 0.92,
        },
        {
          len: 120,
          width: 5.5,
          waveAmp: 3.0,
          phase: 1.9,
          colorStart: "rgba(245, 158, 11, 0.8)",
          colorMid: "rgba(253, 224, 71, 0.34)",
          alphaMul: 0.95,
        },
        {
          len: 85,
          width: 2.6,
          waveAmp: 1.5,
          phase: 3.1,
          colorStart: "rgba(255, 251, 235, 0.95)",
          colorMid: "rgba(254, 240, 138, 0.42)",
          alphaMul: 1,
        },
      ]
    : [
        {
          len: 168,
          width: 10.5,
          waveAmp: 5.0,
          phase: 0.4,
          colorStart: "rgba(245, 158, 11, 0.52)",
          colorMid: "rgba(251, 191, 36, 0.18)",
          alphaMul: 0.92,
        },
        {
          len: 132,
          width: 5.8,
          waveAmp: 3.2,
          phase: 1.9,
          colorStart: "rgba(253, 224, 71, 0.78)",
          colorMid: "rgba(254, 240, 138, 0.28)",
          alphaMul: 0.96,
        },
        {
          len: 92,
          width: 2.8,
          waveAmp: 1.4,
          phase: 3.1,
          colorStart: "rgba(255, 255, 255, 0.96)",
          colorMid: "rgba(254, 249, 195, 0.45)",
          alphaMul: 1,
        },
      ];

  for (const rib of ribbons) {
    const tShift = reducedMotion ? 0 : time * 3.2;
    const grad = ctx.createLinearGradient(0, 0, -rib.len, 0);
    grad.addColorStop(0, rib.colorStart);
    grad.addColorStop(0.45, rib.colorMid);
    grad.addColorStop(1, "rgba(254, 240, 138, 0)");

    ctx.fillStyle = grad;
    ctx.globalAlpha = clamp(alpha * rib.alphaMul, 0, 1);
    ctx.beginPath();
    ctx.moveTo(0, -rib.width * 0.48);
    const segs = 12;
    for (let i = 1; i <= segs; i++) {
      const f = i / segs;
      const rx = -f * rib.len;
      const halfW = rib.width * (1 - f) * 0.55;
      const wy = Math.sin(f * Math.PI * 2.2 - tShift + rib.phase) * rib.waveAmp * f;
      ctx.lineTo(rx, wy - halfW);
    }
    for (let i = segs; i >= 1; i--) {
      const f = i / segs;
      const rx = -f * rib.len;
      const halfW = rib.width * (1 - f) * 0.55;
      const wy = Math.sin(f * Math.PI * 2.2 - tShift + rib.phase) * rib.waveAmp * f;
      ctx.lineTo(rx, wy + halfW);
    }
    ctx.lineTo(0, rib.width * 0.48);
    ctx.closePath();
    ctx.fill();
  }

  // Radiant incandescent Bethlehem star head (layered soft glow + elongated 4-point star cross)
  drawSoftGlow(
    ctx,
    0,
    0,
    4.5,
    isLight ? 22 : 28,
    isLight ? "#f59e0b" : "#fde047",
    clamp(alpha * (isLight ? 0.65 : 0.85) * pulse, 0, 1),
  );
  drawSoftGlow(ctx, 0, 0, 2.6, 12, "#fef9c3", clamp(alpha * 0.95 * pulse, 0, 1));

  // Diagonal delicate inner sparkle cross
  ctx.globalAlpha = clamp(alpha * 0.82 * pulse, 0, 1);
  ctx.fillStyle = isLight ? "#f59e0b" : "#fef08a";
  drawSparkleStar(ctx, 0, 0, 7.6 * pulse, Math.PI * 0.25);

  // Crisp elongated incandescent Bethlehem 4-point star core
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = "#ffffff";
  const rayH = 14.5 * pulse;
  const rayV = 12.2 * pulse;
  const waist = 1.9;
  ctx.beginPath();
  ctx.moveTo(0, -rayV);
  ctx.quadraticCurveTo(waist * 0.45, -waist * 0.45, rayH, 0);
  ctx.quadraticCurveTo(waist * 0.45, waist * 0.45, 0, rayV);
  ctx.quadraticCurveTo(-waist * 0.45, waist * 0.45, -rayH, 0);
  ctx.quadraticCurveTo(-waist * 0.45, -waist * 0.45, 0, -rayV);
  ctx.closePath();
  ctx.fill();

  if (isLight) {
    ctx.strokeStyle = "rgba(217, 119, 6, 0.45)";
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  ctx.restore();
}

export function createChristmasScene(initCtx: SceneInitContext): ThemeScene {
  let flakes: FestiveSnowflake[] = [];
  let starlights: StarlightGlint[] = [];
  const sleighSparkles: SleighSparkle[] = [];
  const elfTinsel: TinselParticle[] = [];
  const cometMotes: CometMote[] = [];

  const director = createEventDirector<ChristmasEventId>("christmas", CHRISTMAS_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 18,
    maxInterval: 42,
  });
  const bonusPack = createChristmasBonusPack();

  const sleigh: SleighState = {
    active: false,
    dir: 1,
    progress: 0,
    duration: 9.5,
    baseY: 60,
    arcAmp: 24,
    sparkleAcc: 0,
  };

  const propCameo: NorthPoleCameo = {
    active: false,
    kind: "signpost",
    lastKind: null,
    friendVariant: "snowman",
    x: 120,
    elapsed: 0,
    enterDuration: 0.65,
    lingerDuration: 11.5,
    exitDuration: 0.6,
  };

  const parachute: ParachuteGiftState = {
    active: false,
    baseX: 80,
    swayAmp: 16,
    phase: 0,
    startY: -28,
    endY: 200,
    elapsed: 0,
    duration: 10.5,
    boxColor: "#b91c1c",
    landingSparkled: false,
  };

  const sleddingElf: SleddingElfState = {
    active: false,
    dir: 1,
    progress: 0,
    duration: 3.0,
    tinselAcc: 0,
  };

  const comet: GuidingCometState = {
    active: false,
    dir: 1,
    progress: 0,
    duration: 11.0,
    baseY: 60,
    arcAmp: 26,
    moteAcc: 0,
  };

  function isAnyEventActive(): boolean {
    return (
      sleigh.active ||
      propCameo.active ||
      parachute.active ||
      sleddingElf.active ||
      comet.active ||
      bonusPack.isActive()
    );
  }

  function clearActiveEvents(): void {
    sleigh.active = false;
    propCameo.active = false;
    parachute.active = false;
    sleddingElf.active = false;
    comet.active = false;
    bonusPack.clear();
  }

  function syncSnowCount(bgW: number, bgH: number, density: number, randomY: boolean): void {
    const target = clamp(Math.round(BASE_SNOW_COUNT * density), 16, 130);
    while (flakes.length < target) {
      flakes.push(createFestiveSnowflake(bgW, bgH, randomY));
    }
    if (flakes.length > target) {
      flakes.length = target;
    }
  }

  function startSleigh(layout: SceneLayout): void {
    sleigh.active = true;
    sleigh.dir = Math.random() < 0.5 ? 1 : -1;
    sleigh.progress = 0;
    sleigh.duration = 8.5 + Math.random() * 2.5;
    sleigh.baseY = clamp(
      layout.bgH * (0.18 + Math.random() * 0.18),
      32,
      Math.max(40, layout.bgH * 0.42),
    );
    sleigh.arcAmp = 18 + Math.random() * 14;
    sleigh.sparkleAcc = 0;
  }

  function startNorthPoleProp(layout: SceneLayout, kind: NorthPolePropKind): void {
    const minX = layout.capPadX + layout.cornerRadius + 40;
    const maxX = layout.capW - layout.capPadX - layout.cornerRadius - 40;

    propCameo.active = true;
    propCameo.kind = kind;
    propCameo.lastKind = kind;
    propCameo.friendVariant = Math.random() < 0.52 ? "snowman" : "gingerbread";
    propCameo.x =
      maxX > minX + 12 ? lerp(minX, maxX, 0.12 + Math.random() * 0.76) : layout.capW * 0.5;
    propCameo.elapsed = 0;
    propCameo.enterDuration = 0.65;
    propCameo.lingerDuration = 10 + Math.random() * 4;
    propCameo.exitDuration = 0.6;
  }

  function startParachuteGift(layout: SceneLayout): void {
    const { leftW, rightX, rightW } = getSideMargins(layout);
    let baseX: number;
    let swayAmp: number;
    const canLeft = leftW >= 46;
    const canRight = rightW >= 46;
    if (canLeft && (!canRight || Math.random() < 0.5)) {
      baseX = clamp(leftW * (0.35 + Math.random() * 0.35), 24, Math.max(24, leftW - 22));
      swayAmp = Math.min(18, Math.max(8, leftW * 0.18));
    } else if (canRight) {
      baseX = clamp(
        rightX + rightW * (0.3 + Math.random() * 0.35),
        rightX + 22,
        Math.max(rightX + 22, layout.bgW - 24),
      );
      swayAmp = Math.min(18, Math.max(8, rightW * 0.18));
    } else {
      baseX = layout.bgW * (0.2 + Math.random() * 0.6);
      swayAmp = clamp(layout.bgW * 0.05, 10, 22);
    }

    const boxPalette = ["#b91c1c", "#15803d", "#1d4ed8"] as const;
    parachute.active = true;
    parachute.baseX = baseX;
    parachute.swayAmp = swayAmp;
    parachute.phase = Math.random() * Math.PI * 2;
    parachute.startY = -28;
    parachute.endY = Math.max(80, layout.bgH - 22);
    parachute.elapsed = 0;
    parachute.duration = 9.5 + Math.random() * 2.5;
    parachute.boxColor = boxPalette[Math.floor(Math.random() * boxPalette.length)] ?? "#b91c1c";
    parachute.landingSparkled = false;
  }

  function startSleddingElf(layout: SceneLayout): void {
    sleddingElf.active = true;
    sleddingElf.dir = Math.random() < 0.5 ? 1 : -1;
    sleddingElf.progress = 0;
    sleddingElf.duration = clamp(layout.capW / 162, 2.2, 4.2);
    sleddingElf.tinselAcc = 0;
  }

  function startGuidingComet(layout: SceneLayout): void {
    comet.active = true;
    comet.dir = Math.random() < 0.5 ? 1 : -1;
    comet.progress = 0;
    comet.duration = 10.5 + Math.random() * 1.5;
    comet.baseY = clamp(
      layout.bgH * (0.17 + Math.random() * 0.13),
      34,
      Math.max(48, layout.bgH * 0.34),
    );
    comet.arcAmp = clamp(layout.bgH * 0.08, 18, 38);
    comet.moteAcc = 0;
  }

  function launchEvent(id: ChristmasEventId, layout: SceneLayout, allowCap: boolean): void {
    switch (id) {
      case "signpost":
        if (!allowCap) {
          startParachuteGift(layout);
          return;
        }
        startNorthPoleProp(layout, "signpost");
        break;
      case "candycane_gift":
        if (!allowCap) {
          startParachuteGift(layout);
          return;
        }
        startNorthPoleProp(layout, "candycane");
        break;
      case "snowman_or_gingerbread":
        if (!allowCap) {
          startParachuteGift(layout);
          return;
        }
        startNorthPoleProp(layout, "friend");
        break;
      case "sleigh":
        startSleigh(layout);
        break;
      case "parachute_gift":
        startParachuteGift(layout);
        break;
      case "sledding_elf":
        if (!allowCap) {
          startParachuteGift(layout);
          return;
        }
        startSleddingElf(layout);
        break;
      case "guiding_comet":
        startGuidingComet(layout);
        break;
      default:
        if (!allowCap && isChristmasBonusCapEvent(id)) {
          startParachuteGift(layout);
          return;
        }
        bonusPack.launch(id, layout);
        break;
    }
  }

  function evalCometPose(layout: SceneLayout): {
    readonly x: number;
    readonly y: number;
    readonly slope: number;
    readonly edgeFade: number;
    readonly waveU: number;
  } {
    const span = layout.bgW + 120;
    const u = comet.progress;
    const x = comet.dir === 1 ? -60 + u * span : layout.bgW + 60 - u * span;
    const y = comet.baseY - Math.sin(u * Math.PI) * comet.arcAmp;
    const dyDu = -Math.cos(u * Math.PI) * Math.PI * comet.arcAmp;
    const dxDu = comet.dir * span;
    const slope = Math.atan2(dyDu, Math.abs(dxDu)) * comet.dir;
    const edgeFade = smoothstep(0, 0.1, u) * smoothstep(1, 0.88, u);
    const waveU = comet.dir === 1 ? u : 1 - u;
    return { x, y, slope, edgeFade, waveU };
  }

  function evalElfPose(layout: SceneLayout): {
    readonly x: number;
    readonly y: number;
    readonly slope: number;
    readonly edgeFade: number;
  } {
    const startX = sleddingElf.dir === 1 ? layout.capPadX - 18 : layout.capW - layout.capPadX + 18;
    const endX = sleddingElf.dir === 1 ? layout.capW - layout.capPadX + 18 : layout.capPadX - 18;
    const x = lerp(startX, endX, sleddingElf.progress);
    const xL = clamp(x - 6, layout.capPadX, layout.capW - layout.capPadX);
    const xR = clamp(x + 6, layout.capPadX, layout.capW - layout.capPadX);
    const yL = composerTopYAtX(xL, layout);
    const yR = composerTopYAtX(xR, layout);
    const y = (yL + yR) * 0.5 - 1.6;
    const slope = Math.atan2(yR - yL, Math.max(1, xR - xL));
    const leftFade = smoothstep(layout.capPadX - 16, layout.capPadX + 6, x);
    const rightFade = smoothstep(
      layout.capW - layout.capPadX + 16,
      layout.capW - layout.capPadX - 6,
      x,
    );
    return { x, y, slope, edgeFade: leftFade * rightFade };
  }

  function evalSleighPose(layout: SceneLayout): {
    readonly x: number;
    readonly y: number;
    readonly slope: number;
    readonly edgeFade: number;
  } {
    const span = layout.bgW + 150;
    const u = sleigh.progress;
    const x = sleigh.dir === 1 ? -75 + u * span : layout.bgW + 75 - u * span;
    const y = sleigh.baseY - Math.sin(u * Math.PI) * sleigh.arcAmp;
    const dyDu = -Math.cos(u * Math.PI) * Math.PI * sleigh.arcAmp;
    const dxDu = sleigh.dir * span;
    const slope = Math.atan2(dyDu, Math.abs(dxDu)) * sleigh.dir;
    const edgeFade = smoothstep(0, 0.1, u) * smoothstep(1, 0.9, u);
    return { x, y, slope, edgeFade };
  }

  return {
    id: "christmas",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout) {
      flakes = [];
      syncSnowCount(layout.bgW, layout.bgH, initCtx.tuning.density, true);
      starlights = [];
      for (let i = 0; i < STARLIGHT_COUNT; i++) {
        starlights.push(createStarlight(layout.bgW, layout.bgH));
      }
      sleighSparkles.length = 0;
      elfTinsel.length = 0;
      cometMotes.length = 0;
      clearActiveEvents();
    },

    onResize(layout) {
      for (const f of flakes) {
        f.x = clamp(f.x, 0, Math.max(1, layout.bgW));
        f.y = clamp(f.y, -10, Math.max(1, layout.bgH));
      }
      for (const s of starlights) {
        s.x = clamp(s.x, 0, Math.max(1, layout.bgW));
        s.y = clamp(s.y, 0, Math.max(1, layout.bgH * 0.85));
      }
      if (propCameo.active) {
        const minX = layout.capPadX + layout.cornerRadius + 40;
        const maxX = Math.max(minX, layout.capW - layout.capPadX - layout.cornerRadius - 40);
        propCameo.x = clamp(propCameo.x, minX, maxX);
      }
      if (parachute.active) {
        parachute.baseX = clamp(parachute.baseX, 20, Math.max(20, layout.bgW - 20));
        parachute.endY = Math.max(80, layout.bgH - 22);
      }
    },

    triggerRandomEvent(layout) {
      clearActiveEvents();
      const chosen = director.pickNow(true);
      launchEvent(chosen, layout, true);
    },

    update(state) {
      const { dtSeconds, time, tuning, reducedMotion, layout } = state;
      syncSnowCount(layout.bgW, layout.bgH, tuning.density, false);

      if (reducedMotion || dtSeconds <= 0) {
        return;
      }

      const dt = Math.min(dtSeconds, 0.1) * tuning.speed;
      const breeze = Math.sin(time * 0.42) * 10;

      // Update snowfall
      for (const f of flakes) {
        const sway = Math.sin(time * 1.3 + f.phase) * (8 + f.depth * 7);
        f.x += (f.vx + sway + breeze * (0.4 + f.depth * 0.5)) * dt;
        f.y += f.vy * dt;
        if (f.isCrystal) f.rot += f.vrot * dt;

        if (f.y > layout.bgH + 8) {
          const fresh = createFestiveSnowflake(layout.bgW, layout.bgH, false);
          f.x = fresh.x;
          f.y = fresh.y;
          f.phase = fresh.phase;
        }
        if (f.x < -12) f.x = layout.bgW + 10;
        else if (f.x > layout.bgW + 12) f.x = -10;
      }

      // Update gentle drifting golden starlight glints
      for (const s of starlights) {
        s.y += s.vy * dt;
        s.x += Math.sin(time * 0.8 + s.phase) * 3.5 * dt;
        if (s.y < -8) {
          s.y = layout.bgH * 0.82;
          s.x = Math.random() * Math.max(1, layout.bgW);
        }
      }

      // Rarity-tiered event director scheduling (single active surprise at a time)
      if (!isAnyEventActive() && layout.bgW > 120) {
        const nextEvent = director.tick(dtSeconds);
        if (nextEvent !== null) {
          launchEvent(nextEvent, layout, tuning.showCap);
        }
      }

      // Update Santa's sleigh cameo
      if (sleigh.active) {
        sleigh.progress += dt / sleigh.duration;
        const pose = evalSleighPose(layout);

        sleigh.sparkleAcc += dt * 22;
        while (sleigh.sparkleAcc >= 1 && sleighSparkles.length < MAX_SLEIGH_SPARKLES) {
          sleigh.sparkleAcc -= 1;
          const tailOffset = -18 + Math.random() * 58;
          sleighSparkles.push({
            x: pose.x + sleigh.dir * tailOffset + (Math.random() - 0.5) * 6,
            y: pose.y + (Math.random() - 0.5) * 7,
            vx: -sleigh.dir * (6 + Math.random() * 10),
            vy: 6 + Math.random() * 11,
            size: 1.4 + Math.random() * 2.0,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.65,
            isStar: Math.random() < 0.48,
          });
        }

        if (sleigh.progress >= 1) {
          sleigh.active = false;
          director.scheduleNext();
        }
      }

      // Update sleigh stardust trail
      for (let i = sleighSparkles.length - 1; i >= 0; i--) {
        const sp = sleighSparkles[i];
        if (!sp) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sleighSparkles.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      // Update North Pole cap prop cameo
      if (propCameo.active) {
        propCameo.elapsed += dt;
        const total = propCameo.enterDuration + propCameo.lingerDuration + propCameo.exitDuration;
        if (propCameo.elapsed >= total) {
          propCameo.active = false;
          director.scheduleNext();
        }
      }

      // Update Parachuting Gift Drop event
      if (parachute.active) {
        parachute.elapsed += dt;
        const u = clamp(parachute.elapsed / parachute.duration, 0, 1);
        if (u >= 0.88 && !parachute.landingSparkled) {
          parachute.landingSparkled = true;
          const landX =
            parachute.baseX +
            Math.sin(parachute.elapsed * 1.45 + parachute.phase) * parachute.swayAmp;
          const landY = lerp(parachute.startY, parachute.endY, u);
          for (let k = 0; k < 6 && sleighSparkles.length < MAX_SLEIGH_SPARKLES; k++) {
            sleighSparkles.push({
              x: landX + (Math.random() - 0.5) * 14,
              y: landY + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 20,
              vy: -(10 + Math.random() * 16),
              size: 1.8 + Math.random() * 1.4,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.4,
              isStar: true,
            });
          }
        }
        if (u >= 1) {
          parachute.active = false;
          director.scheduleNext();
        }
      }

      // Update Tobogganing Christmas Elf event
      if (sleddingElf.active) {
        sleddingElf.progress += dt / sleddingElf.duration;
        const pose = evalElfPose(layout);
        sleddingElf.tinselAcc += dt * 32;
        const tinselColors = ["#fde047", "#f59e0b", "#ef4444", "#fb7185", "#fef08a"] as const;
        while (sleddingElf.tinselAcc >= 1 && elfTinsel.length < MAX_ELF_TINSEL) {
          sleddingElf.tinselAcc -= 1;
          const color = tinselColors[Math.floor(Math.random() * tinselColors.length)] ?? "#fde047";
          elfTinsel.push({
            x: pose.x - sleddingElf.dir * (6 + Math.random() * 5),
            y: pose.y - (8 + Math.random() * 6),
            vx: -sleddingElf.dir * (14 + Math.random() * 24) + (Math.random() - 0.5) * 12,
            vy: -(16 + Math.random() * 24),
            size: 1.8 + Math.random() * 1.8,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.4,
            color,
            rot: Math.random() * Math.PI,
          });
        }

        if (sleddingElf.progress >= 1) {
          sleddingElf.active = false;
          director.scheduleNext();
        }
      }

      // Update elf tinsel stars
      for (let i = elfTinsel.length - 1; i >= 0; i--) {
        const tp = elfTinsel[i];
        if (!tp) continue;
        tp.life += dt;
        if (tp.life >= tp.maxLife) {
          elfTinsel.splice(i, 1);
          continue;
        }
        tp.x += tp.vx * dt;
        tp.y += tp.vy * dt;
        tp.vy += 42 * dt;
        tp.rot += 2.6 * dt;
      }

      // Update Christmas Guiding Star / Comet event
      if (comet.active) {
        comet.progress += dt / comet.duration;
        const pose = evalCometPose(layout);
        comet.moteAcc += dt * 30;
        while (comet.moteAcc >= 1 && cometMotes.length < MAX_COMET_MOTES) {
          comet.moteAcc -= 1;
          const trailDist = Math.random() * 72;
          cometMotes.push({
            x: pose.x - comet.dir * trailDist + (Math.random() - 0.5) * 8,
            y: pose.y + (Math.random() - 0.5) * 8,
            vx: -comet.dir * (4 + Math.random() * 10) + (Math.random() - 0.5) * 6,
            vy: 8 + Math.random() * 16,
            size: 1.6 + Math.random() * 2.2,
            life: 0,
            maxLife: 1.0 + Math.random() * 0.85,
            isStar: Math.random() < 0.62,
          });
        }

        if (comet.progress >= 1) {
          comet.active = false;
          director.scheduleNext();
        }
      }

      // Update falling golden comet star-motes
      for (let i = cometMotes.length - 1; i >= 0; i--) {
        const m = cometMotes[i];
        if (!m) continue;
        m.life += dt;
        if (m.life >= m.maxLife) {
          cometMotes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }

      const wasBonusActive = bonusPack.isActive();
      bonusPack.update(state);
      if (wasBonusActive && !bonusPack.isActive()) {
        director.scheduleNext();
      }

      return { capDirty: true, groundDirty: true };
    },

    drawBg(ctx, state) {
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      if (layout.bgW <= 0 || layout.bgH <= 0) return;

      ctx.save();

      // Soft festive snowfall
      const dotFill = isLight ? "#93c5fd" : "#f8fafc";
      const crystalStroke = isLight ? "#0284c7" : "#e0f2fe";
      ctx.lineCap = "round";

      for (const f of flakes) {
        const fade = verticalFade(f.y, layout.bgH);
        const a = clamp(f.alpha * fade * alphaBoost * 0.88, 0, 1);
        if (a <= 0.01) continue;

        if (f.isCrystal) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.strokeStyle = crystalStroke;
          ctx.lineWidth = 0.82;
          ctx.globalAlpha = a;
          drawSnowflakeCrystal(ctx, f.r);
          ctx.restore();
        } else {
          ctx.fillStyle = dotFill;
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Gentle golden starlight glints
      ctx.fillStyle = isLight ? "#d97706" : "#fde68a";
      for (const s of starlights) {
        const fade = verticalFade(s.y, layout.bgH);
        const pulse = reducedMotion
          ? 0.55
          : 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(time * s.speed + s.phase), 2);
        const a = clamp(fade * pulse * 0.65 * alphaBoost, 0, 1);
        if (a <= 0.02) continue;
        ctx.globalAlpha = a;
        drawSparkleStar(ctx, s.x, s.y, s.size, s.phase);
      }

      // Fading golden stardust trail behind Santa's sleigh
      for (const sp of sleighSparkles) {
        const lifeFrac = 1 - sp.life / sp.maxLife;
        const fade = Math.max(0.5, verticalFade(sp.y, layout.bgH));
        const a = clamp(lifeFrac * fade * 0.88 * alphaBoost, 0, 1);
        if (a <= 0.01) continue;
        if (sp.isStar) {
          ctx.fillStyle = isLight ? "#d97706" : "#fde047";
          ctx.globalAlpha = a;
          drawSparkleStar(ctx, sp.x, sp.y, sp.size * (0.6 + lifeFrac * 0.5), sp.life * 2);
        } else {
          drawSoftGlow(ctx, sp.x, sp.y, sp.size * 0.45, sp.size * 1.4, "#fcd34d", a * 0.8);
        }
      }

      // Santa's Sleigh & bounding reindeer silhouette gliding across upper sky
      if (sleigh.active) {
        const pose = evalSleighPose(layout);
        const skyVis = Math.max(0.58, verticalFade(pose.y, layout.bgH));
        const a = clamp(pose.edgeFade * skyVis * 0.9 * alphaBoost, 0, 1);
        drawSleighAndReindeer(ctx, pose.x, pose.y, sleigh.dir, pose.slope, time, isLight, a);
      }

      // Parachuting Gift Drop swaying gently down toward the snowbank
      if (parachute.active) {
        const u = clamp(parachute.elapsed / parachute.duration, 0, 1);
        const px =
          parachute.baseX +
          Math.sin(parachute.elapsed * 1.45 + parachute.phase) * parachute.swayAmp;
        const py = lerp(parachute.startY, parachute.endY, u);
        const tilt = reducedMotion
          ? 0
          : Math.cos(parachute.elapsed * 1.45 + parachute.phase) *
            0.16 *
            (1 - smoothstep(0.84, 1, u));
        const enterFade = smoothstep(-20, 26, py);
        const landFade = 1 - smoothstep(0.84, 1, u);
        const canopySquash = 1 - smoothstep(0.82, 1, u) * 0.45;
        drawParachuteGift(
          ctx,
          px,
          py,
          tilt,
          canopySquash,
          parachute.boxColor,
          isLight,
          clamp(enterFade * landFade * 0.94 * alphaBoost, 0, 1),
        );
      }

      // Falling sparkling golden star-motes shed by the Guiding Comet
      for (const m of cometMotes) {
        const lifeFrac = 1 - m.life / m.maxLife;
        const tw = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(time * 9 + m.x * 0.2);
        const a = clamp(lifeFrac * tw * 0.92 * alphaBoost, 0, 1);
        if (a <= 0.01) continue;
        if (m.isStar) {
          ctx.fillStyle = isLight ? "#d97706" : "#fef08a";
          ctx.globalAlpha = a;
          drawSparkleStar(ctx, m.x, m.y, m.size * (0.55 + lifeFrac * 0.55), m.life * 2.2);
        } else {
          drawSoftGlow(
            ctx,
            m.x,
            m.y,
            m.size * 0.42,
            m.size * 1.6,
            isLight ? "#f59e0b" : "#fde047",
            a * 0.85,
          );
        }
      }

      // Mythic Christmas Guiding Star / Bethlehem Comet arcing across the upper sky
      if (comet.active) {
        const pose = evalCometPose(layout);
        const a = clamp(pose.edgeFade * 0.96 * alphaBoost, 0, 1);
        drawGuidingComet(
          ctx,
          pose.x,
          pose.y,
          comet.dir,
          pose.slope,
          time,
          reducedMotion,
          isLight,
          a,
        );
      }

      ctx.restore();

      bonusPack.drawBg(ctx, state);
    },

    drawGround(ctx, state) {
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      const { bgW, bgH } = layout;
      if (bgW <= 0 || bgH <= 0) return;

      const { leftW, rightX, rightW } = getSideMargins(layout);

      ctx.save();

      // Warm cozy holiday bokeh dots glowing near bottom margins
      const bokehColors = ["#fcd34d", "#f87171", "#4ade80", "#fef08a"] as const;
      for (let i = 0; i < 10; i++) {
        const onLeft = i % 2 === 0;
        const marginW = onLeft ? leftW : rightW;
        if (marginW < 28) continue;
        const frac = 0.14 + hash01(i * 19.7 + 3.3) * 0.72;
        const bx = onLeft ? leftW * frac : rightX + rightW * frac;
        const by = bgH - (16 + hash01(i * 13.1 + 7.7) * 44);
        const pulse = reducedMotion ? 0.7 : 0.45 + 0.55 * Math.sin(time * 1.4 + i * 1.9);
        const color = bokehColors[i % bokehColors.length] ?? "#fcd34d";
        drawSoftGlow(
          ctx,
          bx,
          by,
          2.2,
          8.5 + hash01(i * 5.3) * 5,
          color,
          clamp(pulse * (isLight ? 0.34 : 0.44) * alphaBoost, 0, 1),
        );
      }
      ctx.globalAlpha = 1;

      // Soft far snowdrift
      const farGrad = ctx.createLinearGradient(0, bgH - 42, 0, bgH);
      if (isLight) {
        farGrad.addColorStop(0, `rgba(186, 230, 253, ${clamp(0.45 * alphaBoost, 0, 1)})`);
        farGrad.addColorStop(1, `rgba(224, 242, 254, ${clamp(0.75 * alphaBoost, 0, 1)})`);
      } else {
        farGrad.addColorStop(0, `rgba(186, 214, 240, ${clamp(0.24 * alphaBoost, 0, 1)})`);
        farGrad.addColorStop(1, `rgba(147, 197, 253, ${clamp(0.32 * alphaBoost, 0, 1)})`);
      }
      ctx.fillStyle = farGrad;
      ctx.beginPath();
      ctx.moveTo(0, bgH);
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const x = u * bgW;
        const sideLift = (1 - smoothstep(0, 0.22, u)) * 16 + smoothstep(0.78, 1, u) * 18;
        const y = bgH - (13 + sideLift + Math.sin(u * Math.PI * 2.8 + 0.6) * 5.5);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH);
      ctx.closePath();
      ctx.fill();

      // Decorated evergreen pine trees & mini gift boxes in left/right margins
      const treeAlpha = clamp(0.92 * alphaBoost, 0, 1);
      if (leftW >= 36) {
        const scale = clamp(leftW / 96, 0.62, 1.08);
        drawDecoratedTree(
          ctx,
          clamp(leftW * 0.34, 18, leftW - 14),
          bgH - 13,
          56 * scale,
          30 * scale,
          1,
          time,
          reducedMotion,
          isLight,
          treeAlpha,
        );
        if (leftW >= 78) {
          drawDecoratedTree(
            ctx,
            leftW * 0.72,
            bgH - 11,
            40 * scale,
            22 * scale,
            4,
            time,
            reducedMotion,
            isLight,
            treeAlpha,
          );
        }
        if (leftW >= 58) {
          drawGroundGift(
            ctx,
            clamp(leftW * 0.56, 20, leftW - 12),
            bgH - 11,
            10,
            8.5,
            "#dc2626",
            "#fde047",
            treeAlpha,
          );
        }
      }

      if (rightW >= 36) {
        const scale = clamp(rightW / 96, 0.62, 1.08);
        drawDecoratedTree(
          ctx,
          clamp(rightX + rightW * 0.66, rightX + 14, bgW - 18),
          bgH - 13,
          58 * scale,
          31 * scale,
          7,
          time,
          reducedMotion,
          isLight,
          treeAlpha,
        );
        if (rightW >= 78) {
          drawDecoratedTree(
            ctx,
            rightX + rightW * 0.3,
            bgH - 11,
            42 * scale,
            23 * scale,
            11,
            time,
            reducedMotion,
            isLight,
            treeAlpha,
          );
        }
        if (rightW >= 58) {
          drawGroundGift(
            ctx,
            clamp(rightX + rightW * 0.45, rightX + 12, bgW - 22),
            bgH - 11,
            10.5,
            9,
            "#2563eb",
            "#f8fafc",
            treeAlpha,
          );
          drawGroundGift(
            ctx,
            clamp(rightX + rightW * 0.45 + 11, rightX + 20, bgW - 10),
            bgH - 10,
            8,
            7,
            "#dc2626",
            "#facc15",
            treeAlpha,
          );
        }
      }

      // Foreground snowy drift
      const foreGrad = ctx.createLinearGradient(0, bgH - 26, 0, bgH);
      if (isLight) {
        foreGrad.addColorStop(0, `rgba(240, 249, 255, ${clamp(0.92 * alphaBoost, 0, 1)})`);
        foreGrad.addColorStop(1, `rgba(186, 230, 253, ${clamp(0.95 * alphaBoost, 0, 1)})`);
      } else {
        foreGrad.addColorStop(0, `rgba(241, 245, 249, ${clamp(0.74 * alphaBoost, 0, 1)})`);
        foreGrad.addColorStop(1, `rgba(186, 230, 253, ${clamp(0.48 * alphaBoost, 0, 1)})`);
      }
      ctx.fillStyle = foreGrad;
      ctx.beginPath();
      ctx.moveTo(0, bgH);
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const x = u * bgW;
        const sideLift = (1 - smoothstep(0, 0.18, u)) * 10 + smoothstep(0.82, 1, u) * 11;
        const y = bgH - (8 + sideLift + Math.sin(u * Math.PI * 3.5 + 1.2) * 3.2);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },

    drawCap(ctx, state) {
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      const { capW, capH, capPadX, capTopY, cornerRadius: r } = layout;
      if (capW <= 0) return;

      const leftCx = capPadX + r;
      const rightCx = capW - capPadX - r;
      const arcCy = capTopY + r;
      const flatLen = Math.max(1, rightCx - leftCx);
      // Wrap shoulder cord cleanly down the 16px rounded shoulder to y ≈ 56.5 (tucked into side edge, well inside capH = 68)
      const sideDrop = 0;
      const arcLen = Math.PI * 0.5 * r;
      const totalContourLen = arcLen + flatLen + arcLen;
      const leftShoulderStartT = (arcLen * 0.06) / totalContourLen;
      const leftShoulderEndT = arcLen / totalContourLen;
      const rightShoulderStartT = (arcLen + flatLen) / totalContourLen;
      const rightShoulderEndT = 1 - (arcLen * 0.06) / totalContourLen;

      const swagCount = clamp(Math.round(flatLen / 108), 3, 7);
      const swagSpan = flatLen / swagCount;
      const wireSag = 3.2;

      ctx.save();

      // 1. Random North Pole cameo rising cleanly from behind the evergreen garland
      if (propCameo.active) {
        const { enterDuration, lingerDuration, exitDuration, elapsed } = propCameo;
        let popScale = 1;
        if (elapsed < enterDuration) {
          popScale = easeOutBack(elapsed / enterDuration);
        } else if (elapsed > enterDuration + lingerDuration) {
          const exitU = clamp((elapsed - enterDuration - lingerDuration) / exitDuration, 0, 1);
          popScale = 1 - easeInOutCubic(exitU);
        }

        if (popScale > 0.02) {
          ctx.save();
          // Clip right along composer top edge so props emerge naturally behind the garland
          ctx.beginPath();
          ctx.rect(0, 0, capW, capTopY + 1.5);
          ctx.clip();

          const riseOffset = (1 - popScale) * 28;
          ctx.translate(propCameo.x, capTopY + 1 + riseOffset);
          const cameoAlpha = clamp(alphaBoost * Math.min(1, popScale * 1.4), 0, 1);

          if (propCameo.kind === "signpost") {
            drawNorthPoleSignpost(ctx, time, reducedMotion, isLight, cameoAlpha);
          } else if (propCameo.kind === "candycane") {
            drawCandyCaneAndGift(ctx, time, reducedMotion, isLight, cameoAlpha);
          } else {
            drawFestiveFriend(
              ctx,
              propCameo.friendVariant,
              time,
              reducedMotion,
              isLight,
              cameoAlpha,
            );
          }
          ctx.restore();
        }
      }

      // 2. Lush evergreen pine bough centered tightly along y = capTopY (42) so it seamlessly masks the composer top border
      ctx.strokeStyle = isLight ? "#0f3d21" : "#052e16";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = clamp(0.96 * alphaBoost, 0, 1);

      ctx.beginPath();
      const shoulderSteps = 14;
      for (let i = 0; i <= shoulderSteps; i++) {
        const t = lerp(leftShoulderStartT, leftShoulderEndT, i / shoulderSteps);
        const p = sampleComposerContour(t, layout, sideDrop);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(rightCx, capTopY);
      for (let i = 1; i <= shoulderSteps; i++) {
        const t = lerp(rightShoulderStartT, rightShoulderEndT, i / shoulderSteps);
        const p = sampleComposerContour(t, layout, sideDrop);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();

      // 3. Multi-layered organic pine needles (deep forest -> fresh spruce -> bright highlight tips)
      const layers = ["deep", "spruce", "highlight"] as const;
      const shoulderClusters = 11;
      const flatClusters = clamp(Math.round(flatLen / 4.2), 36, 180);

      for (const layer of layers) {
        const layerSeedOffset = layer === "deep" ? 0 : layer === "spruce" ? 103.5 : 219.7;

        for (let i = 0; i < shoulderClusters; i++) {
          const u = (i + 0.5) / shoulderClusters;
          const tL = lerp(leftShoulderStartT, leftShoulderEndT, u);
          const pL = sampleComposerContour(tL, layout, sideDrop);
          const pLNext = sampleComposerContour(
            Math.min(leftShoulderEndT, tL + 0.008),
            layout,
            sideDrop,
          );
          drawPineNeedleCluster(
            ctx,
            pL.x,
            pL.y,
            pLNext.x - pL.x,
            pLNext.y - pL.y,
            i * 13.7 + 1.1 + layerSeedOffset,
            layer,
            isLight,
            alphaBoost,
          );

          const tR = lerp(rightShoulderStartT, rightShoulderEndT, u);
          const pR = sampleComposerContour(tR, layout, sideDrop);
          const pRNext = sampleComposerContour(
            Math.min(rightShoulderEndT, tR + 0.008),
            layout,
            sideDrop,
          );
          drawPineNeedleCluster(
            ctx,
            pR.x,
            pR.y,
            pRNext.x - pR.x,
            pRNext.y - pR.y,
            i * 17.3 + 4.9 + layerSeedOffset,
            layer,
            isLight,
            alphaBoost,
          );
        }

        for (let k = 0; k < flatClusters; k++) {
          const u = (k + 0.5) / flatClusters;
          const x = leftCx + u * flatLen;
          // Gentle ±0.8px organic bough fullness right over capTopY
          const y = capTopY + Math.sin(u * Math.PI * swagCount * 2) * 0.65;
          drawPineNeedleCluster(
            ctx,
            x,
            y,
            1,
            0,
            k * 7.9 + 3.1 + layerSeedOffset,
            layer,
            isLight,
            alphaBoost,
          );
        }
      }

      // Subtle snow frosting flecks nestled inside the evergreen pine bough
      ctx.fillStyle = isLight ? "#e0f2fe" : "#f8fafc";
      ctx.globalAlpha = clamp(0.62 * alphaBoost, 0, 1);
      const frostCount = clamp(Math.round(flatLen / 22), 10, 32);
      for (let i = 0; i < frostCount; i++) {
        const u = (i + 0.35 + hash01(i * 11.3) * 0.4) / frostCount;
        const fx = leftCx + clamp(u, 0.02, 0.98) * flatLen;
        const fy = capTopY - 1.6 + hash01(i * 7.7) * 2.4;
        ctx.beginPath();
        ctx.arc(fx, fy, 0.75 + hash01(i * 5.1) * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Snug dark-green fairy light wire draping gracefully across the lower rim of the garland
      ctx.strokeStyle = isLight ? "#0f3d21" : "#064e3b";
      ctx.lineWidth = 1.45;
      ctx.lineCap = "round";
      ctx.globalAlpha = clamp(0.92 * alphaBoost, 0, 1);
      ctx.beginPath();
      for (let s = 0; s < swagCount; s++) {
        const x0 = leftCx + s * swagSpan;
        const x1 = x0 + swagSpan;
        traceCatenary(ctx, x0, capTopY + 0.4, x1, capTopY + 0.4, wireSag, s === 0);
      }
      ctx.stroke();

      // 5. Vintage C9 Teardrop Fairy Lights mounted continuously along BOTH shoulders AND swags
      // When the mythic Guiding Comet arcs overhead, ripple a warm synchronized golden wave across the bulbs!
      const cometPose = comet.active ? evalCometPose(layout) : null;
      const cometWaveIntensity = cometPose ? cometPose.edgeFade : 0;
      const cometWaveU = cometPose ? cometPose.waveU : 0;
      const capSpanX = Math.max(1, capW - capPadX * 2);

      const computeCometBulbBoost = (bx: number): number => {
        if (cometWaveIntensity <= 0.01) return 0;
        const bulbU = clamp((bx - capPadX) / capSpanX, 0, 1);
        const dist = (bulbU - cometWaveU) * 4.2;
        const crest = Math.exp(-dist * dist);
        return cometWaveIntensity * (0.28 + crest * 0.95);
      };

      const drawCometGoldenRipple = (
        bx: number,
        by: number,
        angle: number,
        boost: number,
        maxHaloRadius?: number,
      ) => {
        if (boost <= 0.15) return;
        const gx = bx + Math.cos(angle) * 4.4;
        const gy = by + Math.sin(angle) * 4.4;
        const baseHalo = isLight ? 9.5 : 12.2;
        const haloR = maxHaloRadius !== undefined ? Math.min(baseHalo, maxHaloRadius) : baseHalo;
        drawSoftGlow(ctx, gx, gy, 1.8, haloR, "#fef08a", clamp(boost * 0.58 * alphaBoost, 0, 0.95));
        if (boost > 0.72) {
          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = clamp((boost - 0.72) * 2.4 * alphaBoost, 0, 0.95);
          drawSparkleStar(ctx, gx, gy, 3.2, time * 2.4);
          ctx.restore();
        }
      };

      let bulbIdx = 0;

      // Left shoulder bulbs: lowest bulb sits at y <= 52.5 (haloRadius <= 9.6) so zero glow clips at capH = 68
      const shoulderArcFracs = [0.38, 0.8];
      for (const f of shoulderArcFracs) {
        const a = Math.PI + f * Math.PI * 0.5;
        const bx = leftCx + Math.cos(a) * r;
        const by = arcCy + Math.sin(a) * r;
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        const angle = Math.atan2(ny * 0.35 + 0.92, nx * 0.65);
        const spec = C9_PALETTE[bulbIdx % C9_PALETTE.length] ?? C9_PALETTE[0]!;
        const baseTwinkle = reducedMotion
          ? 0.85
          : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(time * 2.4 - bulbIdx * 0.72));
        const cometBoost = computeCometBulbBoost(bx);
        const twinkle = clamp(baseTwinkle + cometBoost * 0.45, 0, 1.35);
        const maxHalo = Math.min(10.5, Math.max(5.5, capH - (by + 4.4 * Math.sin(angle)) - 2));
        drawC9Bulb(ctx, bx, by, angle, spec, twinkle, isLight, alphaBoost, maxHalo);
        drawCometGoldenRipple(bx, by, angle, cometBoost, maxHalo);
        bulbIdx++;
      }

      // Catenary swag bulbs joined directly onto the fairy light wire across flat top
      const bulbsPerSwag = swagSpan >= 92 ? 4 : 3;
      for (let s = 0; s < swagCount; s++) {
        const x0 = leftCx + s * swagSpan;
        const x1 = x0 + swagSpan;
        for (let b = 0; b < bulbsPerSwag; b++) {
          const u = (b + 0.5) / bulbsPerSwag;
          const pt = evalCatenary(x0, capTopY + 0.4, x1, capTopY + 0.4, wireSag, u);
          const tangentSlope = Math.atan2(pt.dy, pt.dx);
          const angle = Math.PI * 0.5 + tangentSlope * 0.34;
          const spec = C9_PALETTE[bulbIdx % C9_PALETTE.length] ?? C9_PALETTE[0]!;
          const baseTwinkle = reducedMotion
            ? 0.85
            : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(time * 2.4 - bulbIdx * 0.72));
          const cometBoost = computeCometBulbBoost(pt.x);
          const twinkle = clamp(baseTwinkle + cometBoost * 0.45, 0, 1.35);
          drawC9Bulb(ctx, pt.x, pt.y, angle, spec, twinkle, isLight, alphaBoost);
          drawCometGoldenRipple(pt.x, pt.y, angle, cometBoost);
          bulbIdx++;
        }
      }

      // Right shoulder bulbs mirroring left shoulder cleanly (lowest bulb y <= 52.5, zero clipping)
      for (let i = shoulderArcFracs.length - 1; i >= 0; i--) {
        const f = shoulderArcFracs[i] ?? 0.5;
        const a = Math.PI * 2 - f * Math.PI * 0.5;
        const bx = rightCx + Math.cos(a) * r;
        const by = arcCy + Math.sin(a) * r;
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        const angle = Math.atan2(ny * 0.35 + 0.92, nx * 0.65);
        const spec = C9_PALETTE[bulbIdx % C9_PALETTE.length] ?? C9_PALETTE[0]!;
        const baseTwinkle = reducedMotion
          ? 0.85
          : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(time * 2.4 - bulbIdx * 0.72));
        const cometBoost = computeCometBulbBoost(bx);
        const twinkle = clamp(baseTwinkle + cometBoost * 0.45, 0, 1.35);
        const maxHalo = Math.min(10.5, Math.max(5.5, capH - (by + 4.4 * Math.sin(angle)) - 2));
        drawC9Bulb(ctx, bx, by, angle, spec, twinkle, isLight, alphaBoost, maxHalo);
        drawCometGoldenRipple(bx, by, angle, cometBoost, maxHalo);
        bulbIdx++;
      }

      // Small crimson holly berry accents pinned at interior swag peaks
      ctx.globalAlpha = clamp(alphaBoost * 0.95, 0, 1);
      for (let s = 1; s < swagCount; s++) {
        const px = leftCx + s * swagSpan;
        const py = capTopY;
        const berryPts: readonly [number, number][] = [
          [px - 1.7, py - 0.8],
          [px + 1.7, py - 0.8],
          [px, py + 0.9],
        ];
        for (const [bx, by] of berryPts) {
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(bx - 0.4, by - 0.4, 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Festive crimson velvet ribbon bows with holly leaves anchored at BOTH shoulders
      drawHollyRibbonBow(ctx, capPadX + 7.5, capTopY + 3.2, -0.32, isLight, alphaBoost);
      drawHollyRibbonBow(ctx, capW - capPadX - 7.5, capTopY + 3.2, 0.32, isLight, alphaBoost);

      // 7. Tobogganing Christmas Elf & sparkling gold/crimson tinsel star trail
      for (const tp of elfTinsel) {
        const lifeFrac = 1 - tp.life / tp.maxLife;
        const a = clamp(lifeFrac * 0.95 * alphaBoost, 0, 1);
        if (a <= 0.01) continue;
        ctx.fillStyle = tp.color;
        ctx.globalAlpha = a;
        drawSparkleStar(ctx, tp.x, tp.y, tp.size * (0.55 + lifeFrac * 0.55), tp.rot);
      }
      ctx.globalAlpha = 1;

      if (sleddingElf.active) {
        const pose = evalElfPose(layout);
        drawSleddingElf(
          ctx,
          pose.x,
          pose.y,
          sleddingElf.dir,
          pose.slope,
          time,
          reducedMotion,
          isLight,
          clamp(pose.edgeFade * alphaBoost, 0, 1),
        );
      }

      bonusPack.drawCap(ctx, state);

      ctx.restore();
    },

    drawCorners(ctx, state) {
      const { layout, isLight, alphaBoost } = state;
      const { corW, corH } = layout;
      if (corW <= 0 || corH <= 0) return;

      const size = clamp(Math.min(corW, corH) * 0.24, 24, 34);
      drawFestiveCorner(ctx, 0, corH, 1, -1, size, true, isLight, alphaBoost);
      drawFestiveCorner(ctx, corW, corH, -1, -1, size, true, isLight, alphaBoost);
      drawFestiveCorner(ctx, corW, 0, -1, 1, size * 0.72, false, isLight, alphaBoost * 0.62);
    },
  };
}
