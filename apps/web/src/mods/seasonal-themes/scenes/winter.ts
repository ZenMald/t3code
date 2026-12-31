import {
  clamp,
  composerTopYAtX,
  createEventDirector,
  drawHeart,
  drawSnowflakeCrystal,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  getSideMargins,
  hash01,
  lerp,
  smoothstep,
  verticalFade,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  WINTER_BONUS_EVENTS,
  createWinterBonusPack,
  isWinterBonusCapEvent,
  type WinterBonusEventId,
} from "./events/winterEvents";

const DRIFT_BINS = 80;
const GROUND_BINS = 72;
const BASE_FLAKE_COUNT = 78;
const MAX_SNOW_SPRAY = 48;
const MAX_SMOKE_PUFFS = 14;
const PLOW_SCALE = 1.15;

type WinterEventId =
  | "snowplow"
  | "robin"
  | "penguin"
  | "snowman_juggle"
  | "arctic_fox"
  | "aurora"
  | "yeti"
  | WinterBonusEventId;

const WINTER_EVENTS: readonly WeightedEventEntry<WinterEventId>[] = [
  { id: "snowplow", rarity: "common" },
  { id: "robin", rarity: "common" },
  { id: "penguin", rarity: "common" },
  { id: "snowman_juggle", rarity: "uncommon" },
  { id: "arctic_fox", rarity: "uncommon" },
  { id: "aurora", rarity: "rare" },
  { id: "yeti", rarity: "mythic" },
  ...WINTER_BONUS_EVENTS,
];

interface Snowflake {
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

interface Icicle {
  u: number;
  len: number;
  width: number;
  phase: number;
}

interface SnowSpray {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  isSparkle: boolean;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface SnowplowState {
  active: boolean;
  dir: 1 | -1;
  x: number;
  prevBladeX: number;
  speed: number;
  wheelPhase: number;
  pushedSnow: number;
  smokeAcc: number;
  sprayAcc: number;
}

type RobinPhase = "idle" | "approach" | "perched" | "depart";

interface RobinState {
  phase: RobinPhase;
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  facing: 1 | -1;
  hopsRemaining: number;
  hopProgress: number;
  hopFromX: number;
  hopToX: number;
  nextActionIn: number;
  headTilt: number;
  puff: number;
  chirpLife: number;
}

type PenguinPhase = "idle" | "hop_in" | "dive" | "slide" | "pop_up" | "waddle_out";

interface PenguinState {
  phase: PenguinPhase;
  dir: 1 | -1;
  x: number;
  startX: number;
  endX: number;
  phaseStartX: number;
  phaseEndX: number;
  elapsed: number;
  duration: number;
  sprayAcc: number;
}

interface JuggleSnowmanState {
  active: boolean;
  x: number;
  elapsed: number;
  enterDuration: number;
  lingerDuration: number;
  exitDuration: number;
}

type ArcticFoxPhase = "idle" | "trot_in" | "pause_perk" | "pounce" | "settle" | "bound_out";

interface ArcticFoxState {
  phase: ArcticFoxPhase;
  dir: 1 | -1;
  x: number;
  phaseStartX: number;
  phaseEndX: number;
  finalEndX: number;
  elapsed: number;
  duration: number;
  stridePhase: number;
  pounceSplashed: boolean;
}

interface AuroraState {
  active: boolean;
  elapsed: number;
  duration: number;
  seed: number;
}

type YetiPhase = "idle" | "rise" | "look" | "wave" | "duck";

interface YetiState {
  phase: YetiPhase;
  x: number;
  elapsed: number;
  duration: number;
  waveHand: 1 | -1;
  blinkSeed: number;
}

function createSnowflake(bgW: number, bgH: number, randomY: boolean): Snowflake {
  const depth = 0.22 + Math.random() * 0.78;
  const isCrystal = Math.random() < 0.28;
  return {
    x: Math.random() * Math.max(1, bgW),
    y: randomY ? Math.random() * Math.max(1, bgH) : -8 - Math.random() * 24,
    r: isCrystal ? 2.6 + depth * 2.8 : 0.9 + depth * 1.85,
    vx: (Math.random() - 0.5) * 10,
    vy: 18 + depth * 36,
    depth,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 1.15,
    alpha: 0.34 + depth * 0.56,
    isCrystal,
  };
}

function buildIcicles(count: number): Icicle[] {
  const list: Icicle[] = [];
  for (let i = 0; i < count; i++) {
    // Organic clusters with subtle bare stretches so icicles feel natural rather than uniform teeth
    const baseU = (i + 0.5) / count;
    const jitter = (hash01(i * 19.3 + 4.1) - 0.5) * (0.85 / count);
    const lenFactor = Math.pow(hash01(i * 31.7 + 2.9), 1.15);
    list.push({
      u: clamp(baseU + jitter, 0.02, 0.98),
      len: 3.5 + lenFactor * 5.0,
      width: 1.45 + hash01(i * 13.1 + 9.4) * 1.55,
      phase: hash01(i * 7.7 + 1.3) * Math.PI * 2,
    });
  }
  return list;
}

function drawDistantAlpinePine(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  width: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const bodyFill = isLight ? "#94b8d3" : "#253e54";
  const mistCap = isLight ? "#dbeafe" : "#6b93b8";

  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const ratio = t / tiers;
    const tierBottom = baseY - height * 0.1 - ratio * height * 0.6;
    const tierTop = tierBottom - height * (0.42 - ratio * 0.05);
    const halfW = width * 0.5 * (1 - ratio * 0.28);

    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(baseX, tierTop);
    ctx.quadraticCurveTo(
      baseX - halfW * 0.55,
      lerp(tierTop, tierBottom, 0.58),
      baseX - halfW,
      tierBottom,
    );
    ctx.quadraticCurveTo(baseX, tierBottom + 2.4, baseX + halfW, tierBottom);
    ctx.quadraticCurveTo(baseX + halfW * 0.55, lerp(tierTop, tierBottom, 0.58), baseX, tierTop);
    ctx.closePath();
    ctx.fill();

    // Soft misty snow highlight on upper slopes
    const snowBottom = lerp(tierTop, tierBottom, 0.44);
    const snowHalfW = halfW * 0.56;
    ctx.fillStyle = mistCap;
    ctx.beginPath();
    ctx.moveTo(baseX, tierTop);
    ctx.lineTo(baseX - snowHalfW, snowBottom);
    ctx.quadraticCurveTo(baseX, snowBottom + 1.5, baseX + snowHalfW, snowBottom);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function seedSnowDrift(bins: Float32Array): void {
  const n = bins.length;
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1);
    const edge = smoothstep(0, 0.08, u) * smoothstep(1, 0.92, u);
    const wave =
      5.2 + Math.sin(u * Math.PI * 3.2 + 0.7) * 1.7 + Math.cos(u * Math.PI * 7.1 + 1.9) * 0.85;
    bins[i] = Math.max(0.8, wave * edge);
  }
}

function sampleDrift(bins: Float32Array, u: number): number {
  const clamped = clamp(u, 0, 1);
  const pos = clamped * (bins.length - 1);
  const idx = Math.floor(pos);
  const next = Math.min(bins.length - 1, idx + 1);
  const frac = pos - idx;
  return lerp(bins[idx] ?? 0, bins[next] ?? 0, frac);
}

function drawEvergreenPine(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  height: number,
  width: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const trunkW = Math.max(2.2, width * 0.14);
  const trunkH = height * 0.18;
  ctx.fillStyle = isLight ? "#475569" : "#1e293b";
  ctx.fillRect(baseX - trunkW * 0.5, baseY - trunkH, trunkW, trunkH + 2);

  const treeFill = isLight ? "#386175" : "#1d3849";
  const treeShade = isLight ? "#294b5c" : "#142937";
  const snowFill = isLight ? "#e0f2fe" : "#e8f4ff";
  const snowEdge = isLight ? "#93c5fd" : "#bae6fd";

  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const ratio = t / tiers;
    const tierBottom = baseY - trunkH * 0.75 - ratio * height * 0.62;
    const tierTop = tierBottom - height * (0.42 - ratio * 0.05);
    const halfW = width * 0.5 * (1 - ratio * 0.27);

    ctx.fillStyle = t % 2 === 0 ? treeFill : treeShade;
    ctx.beginPath();
    ctx.moveTo(baseX, tierTop);
    ctx.quadraticCurveTo(
      baseX - halfW * 0.52,
      lerp(tierTop, tierBottom, 0.58),
      baseX - halfW,
      tierBottom,
    );
    ctx.quadraticCurveTo(baseX, tierBottom + 3.2, baseX + halfW, tierBottom);
    ctx.quadraticCurveTo(baseX + halfW * 0.52, lerp(tierTop, tierBottom, 0.58), baseX, tierTop);
    ctx.closePath();
    ctx.fill();

    // Snow cap perched on each bough tier
    const snowBottom = lerp(tierTop, tierBottom, 0.52);
    const snowHalfW = halfW * 0.62;
    ctx.fillStyle = snowFill;
    ctx.beginPath();
    ctx.moveTo(baseX, tierTop);
    ctx.quadraticCurveTo(
      baseX - snowHalfW * 0.55,
      lerp(tierTop, snowBottom, 0.55),
      baseX - snowHalfW,
      snowBottom,
    );
    ctx.quadraticCurveTo(baseX - snowHalfW * 0.3, snowBottom + 2.8, baseX, snowBottom + 0.6);
    ctx.quadraticCurveTo(baseX + snowHalfW * 0.35, snowBottom + 2.6, baseX + snowHalfW, snowBottom);
    ctx.quadraticCurveTo(baseX + snowHalfW * 0.55, lerp(tierTop, snowBottom, 0.55), baseX, tierTop);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = snowEdge;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  ctx.restore();
}

function drawMiniSnowman(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  scale: number,
  time: number,
  reducedMotion: boolean,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const snowMain = isLight ? "#f8fafc" : "#f1f7ff";
  const snowShade = isLight ? "#bae6fd" : "#93c5fd";
  const outline = isLight ? "rgba(56, 118, 168, 0.55)" : "rgba(186, 230, 253, 0.35)";
  const coal = isLight ? "#1e293b" : "#0f172a";

  // Ground shadow
  ctx.fillStyle = isLight ? "rgba(71, 128, 173, 0.2)" : "rgba(15, 23, 42, 0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 10.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twig arms
  ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, -15);
  ctx.lineTo(-13.5, -19);
  ctx.moveTo(-11, -17.7);
  ctx.lineTo(-12.5, -21);
  ctx.moveTo(6, -15);
  ctx.lineTo(13.5, -18.5);
  ctx.moveTo(11, -17.3);
  ctx.lineTo(12.5, -20.5);
  ctx.stroke();

  const balls: readonly [number, number][] = [
    [-6.5, 7.6],
    [-16.2, 5.6],
    [-24.2, 4.2],
  ];
  for (const [cy, rad] of balls) {
    ctx.fillStyle = snowMain;
    ctx.beginPath();
    ctx.arc(0, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Subtle shaded crescent
    ctx.fillStyle = snowShade;
    ctx.globalAlpha = alpha * (isLight ? 0.45 : 0.34);
    ctx.beginPath();
    ctx.arc(rad * 0.24, cy + rad * 0.14, rad * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = snowMain;
    ctx.beginPath();
    ctx.arc(-rad * 0.16, cy - rad * 0.12, rad * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Coal buttons
  ctx.fillStyle = coal;
  ctx.beginPath();
  ctx.arc(0, -14.5, 0.9, 0, Math.PI * 2);
  ctx.arc(0, -17.8, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Knit scarf with gently fluttering tail
  const flutter = reducedMotion ? 0 : Math.sin(time * 2.2) * 1.2;
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(-4.6, -21.2, 9.2, 2.6, 1.2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2.4, -20.2);
  ctx.quadraticCurveTo(5.8 + flutter * 0.4, -18.2, 7.2 + flutter, -14.6);
  ctx.lineTo(4.8 + flutter * 0.7, -14.1);
  ctx.quadraticCurveTo(3.8 + flutter * 0.3, -17.2, 1.4, -18.8);
  ctx.closePath();
  ctx.fill();

  // Scarf stripe accent
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-3.2, -19.9);
  ctx.lineTo(3.2, -19.9);
  ctx.stroke();

  // Coal eyes
  ctx.fillStyle = coal;
  ctx.beginPath();
  ctx.arc(-1.5, -25.1, 0.75, 0, Math.PI * 2);
  ctx.arc(1.5, -25.1, 0.75, 0, Math.PI * 2);
  ctx.fill();

  // Orange carrot nose
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(0.2, -24.1);
  ctx.lineTo(4.6, -23.4);
  ctx.lineTo(0.2, -22.9);
  ctx.closePath();
  ctx.fill();

  // Cozy miniature beanie with pom-pom
  ctx.fillStyle = isLight ? "#0284c7" : "#38bdf8";
  ctx.beginPath();
  ctx.arc(0, -27.2, 3.8, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.roundRect(-4.2, -28.1, 8.4, 1.7, 0.8);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -31.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFrostCorner(
  ctx: CanvasRenderingContext2D,
  cornerX: number,
  cornerY: number,
  dirX: 1 | -1,
  dirY: 1 | -1,
  size: number,
  seed: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(cornerX, cornerY);
  ctx.scale(dirX, dirY);

  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, size);
  if (isLight) {
    grad.addColorStop(0, `rgba(125, 211, 252, ${clamp(0.36 * alpha, 0, 1)})`);
    grad.addColorStop(0.55, `rgba(186, 230, 253, ${clamp(0.16 * alpha, 0, 1)})`);
    grad.addColorStop(1, "rgba(186, 230, 253, 0)");
  } else {
    grad.addColorStop(0, `rgba(224, 242, 254, ${clamp(0.26 * alpha, 0, 1)})`);
    grad.addColorStop(0.55, `rgba(147, 197, 253, ${clamp(0.11 * alpha, 0, 1)})`);
    grad.addColorStop(1, "rgba(147, 197, 253, 0)");
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.arc(0, 0, size, 0, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  // Branching hoarfrost fern fronds radiating from corner
  const frondAngles = [0.16, 0.44, 0.78, 1.12, 1.4];
  ctx.strokeStyle = isLight ? "rgba(56, 152, 214, 0.58)" : "rgba(224, 242, 254, 0.52)";
  ctx.lineCap = "round";

  for (let i = 0; i < frondAngles.length; i++) {
    const a = (frondAngles[i] ?? 0.5) + (hash01(seed + i * 7.3) - 0.5) * 0.08;
    const len = size * (0.48 + hash01(seed + i * 11.9) * 0.34);
    const cos = Math.cos(a);
    const sin = Math.sin(a);

    ctx.globalAlpha = clamp(alpha * 0.65, 0, 1);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(cos * len, sin * len);
    ctx.stroke();

    ctx.lineWidth = 0.7;
    const barbs = 4;
    for (let b = 1; b <= barbs; b++) {
      const f = 0.26 + (b / (barbs + 1)) * 0.66;
      const bx = cos * len * f;
      const by = sin * len * f;
      const bLen = len * (0.28 - b * 0.04);
      const leftA = a - 0.62;
      const rightA = a + 0.62;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(leftA) * bLen, by + Math.sin(leftA) * bLen);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(rightA) * bLen, by + Math.sin(rightA) * bLen);
      ctx.stroke();
    }
  }

  // Fine crystalline hoarfrost grain & tiny edge glints
  ctx.fillStyle = isLight ? "#38bdf8" : "#f0f9ff";
  for (let g = 0; g < 16; g++) {
    const angle = hash01(seed + g * 5.7) * Math.PI * 0.48;
    const dist = 5 + Math.pow(hash01(seed + g * 13.3), 1.35) * size * 0.78;
    const gx = Math.cos(angle) * dist;
    const gy = Math.sin(angle) * dist;
    const gr = 0.6 + hash01(seed + g * 23.1) * 1.1;
    ctx.globalAlpha = clamp(alpha * (0.25 + (1 - dist / size) * 0.5), 0, 1);
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = isLight ? "#0284c7" : "#ffffff";
  ctx.globalAlpha = clamp(alpha * 0.7, 0, 1);
  drawSparkleStar(ctx, size * 0.24, size * 0.22, 3.2, 0.2);

  ctx.restore();
}

export function createWinterScene(initCtx: SceneInitContext): ThemeScene {
  const snowDrift = new Float32Array(DRIFT_BINS);
  const groundDrift = new Float32Array(GROUND_BINS);
  let flakes: Snowflake[] = [];
  let icicles: Icicle[] = [];
  const spray: SnowSpray[] = [];
  const smoke: SmokePuff[] = [];

  const director = createEventDirector<WinterEventId>("winter", WINTER_EVENTS, {
    initialMin: 3.5,
    initialMax: 7.5,
    minInterval: 18,
    maxInterval: 42,
  });
  const bonusPack = createWinterBonusPack();
  let deepSnowTimer = 0;

  const plow: SnowplowState = {
    active: false,
    dir: 1,
    x: 0,
    prevBladeX: 0,
    speed: 38,
    wheelPhase: 0,
    pushedSnow: 0,
    smokeAcc: 0,
    sprayAcc: 0,
  };

  const robin: RobinState = {
    phase: "idle",
    elapsed: 0,
    duration: 1,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    targetX: 0,
    facing: 1,
    hopsRemaining: 0,
    hopProgress: 1,
    hopFromX: 0,
    hopToX: 0,
    nextActionIn: 0,
    headTilt: 0,
    puff: 0,
    chirpLife: 0,
  };

  const penguin: PenguinState = {
    phase: "idle",
    dir: 1,
    x: 0,
    startX: 0,
    endX: 0,
    phaseStartX: 0,
    phaseEndX: 0,
    elapsed: 0,
    duration: 1,
    sprayAcc: 0,
  };

  const juggleSnowman: JuggleSnowmanState = {
    active: false,
    x: 0,
    elapsed: 0,
    enterDuration: 0.65,
    lingerDuration: 6.4,
    exitDuration: 0.6,
  };

  const arcticFox: ArcticFoxState = {
    phase: "idle",
    dir: 1,
    x: 0,
    phaseStartX: 0,
    phaseEndX: 0,
    finalEndX: 0,
    elapsed: 0,
    duration: 1,
    stridePhase: 0,
    pounceSplashed: false,
  };

  const aurora: AuroraState = {
    active: false,
    elapsed: 0,
    duration: 15,
    seed: 1.7,
  };

  const yeti: YetiState = {
    phase: "idle",
    x: 0,
    elapsed: 0,
    duration: 1,
    waveHand: 1,
    blinkSeed: 0,
  };

  function isAnyEventActive(): boolean {
    return (
      plow.active ||
      robin.phase !== "idle" ||
      penguin.phase !== "idle" ||
      juggleSnowman.active ||
      arcticFox.phase !== "idle" ||
      aurora.active ||
      yeti.phase !== "idle" ||
      bonusPack.isActive()
    );
  }

  function clearActiveEvents(): void {
    plow.active = false;
    robin.phase = "idle";
    penguin.phase = "idle";
    juggleSnowman.active = false;
    arcticFox.phase = "idle";
    aurora.active = false;
    yeti.phase = "idle";
    bonusPack.clear();
    deepSnowTimer = 0;
  }

  function syncFlakeCount(bgW: number, bgH: number, density: number, randomY: boolean): void {
    const target = clamp(Math.round(BASE_FLAKE_COUNT * density), 18, 160);
    while (flakes.length < target) {
      flakes.push(createSnowflake(bgW, bgH, randomY));
    }
    if (flakes.length > target) {
      flakes.length = target;
    }
  }

  function startPlow(layout: SceneLayout): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const startX = dir === 1 ? layout.capPadX - 22 : layout.capW - layout.capPadX + 22;
    plow.active = true;
    plow.dir = dir;
    plow.x = startX;
    plow.prevBladeX = startX + dir * (15.4 * PLOW_SCALE);
    plow.speed = 35 + Math.random() * 8;
    plow.wheelPhase = 0;
    plow.pushedSnow = 1.8;
    plow.smokeAcc = 0;
    plow.sprayAcc = 0;
  }

  function startRobin(layout: SceneLayout): void {
    const flatLeft = layout.capPadX + layout.cornerRadius + 20;
    const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 20;
    const targetX =
      flatRight > flatLeft + 10
        ? lerp(flatLeft, flatRight, 0.15 + Math.random() * 0.7)
        : layout.capW * 0.5;
    const fromLeft = Math.random() < 0.5;
    robin.phase = "approach";
    robin.elapsed = 0;
    robin.duration = 0.85;
    robin.startX = clamp(targetX + (fromLeft ? -68 : 68), 8, Math.max(12, layout.capW - 8));
    robin.startY = -8;
    robin.targetX = targetX;
    robin.x = robin.startX;
    robin.y = robin.startY;
    robin.facing = fromLeft ? 1 : -1;
    robin.hopsRemaining = 2 + Math.floor(Math.random() * 2);
    robin.hopProgress = 1;
    robin.hopFromX = targetX;
    robin.hopToX = targetX;
    robin.nextActionIn = 0.7 + Math.random() * 0.6;
    robin.headTilt = 0;
    robin.puff = 0;
    robin.chirpLife = 0;
  }

  function startPenguin(layout: SceneLayout): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const leftEdge = layout.capPadX - 10;
    const rightEdge = layout.capW - layout.capPadX + 10;
    const leftLanding = Math.min(layout.capW * 0.45, layout.capPadX + layout.cornerRadius + 16);
    const rightLanding = Math.max(
      layout.capW * 0.55,
      layout.capW - layout.capPadX - layout.cornerRadius - 16,
    );
    penguin.phase = "hop_in";
    penguin.dir = dir;
    penguin.startX = dir === 1 ? leftEdge : rightEdge;
    penguin.endX = dir === 1 ? rightEdge : leftEdge;
    penguin.phaseStartX = penguin.startX;
    penguin.phaseEndX = dir === 1 ? leftLanding : rightLanding;
    penguin.x = penguin.startX;
    penguin.elapsed = 0;
    penguin.duration = 0.82;
    penguin.sprayAcc = 0;
  }

  function startJuggleSnowman(layout: SceneLayout): void {
    const minX = layout.capPadX + layout.cornerRadius + 28;
    const maxX = layout.capW - layout.capPadX - layout.cornerRadius - 28;
    juggleSnowman.active = true;
    juggleSnowman.x =
      maxX > minX + 10 ? lerp(minX, maxX, 0.14 + Math.random() * 0.72) : layout.capW * 0.5;
    juggleSnowman.elapsed = 0;
    juggleSnowman.enterDuration = 0.65;
    juggleSnowman.lingerDuration = 6.0 + Math.random() * 1.4;
    juggleSnowman.exitDuration = 0.6;
  }

  function startArcticFox(layout: SceneLayout): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const startX = dir === 1 ? layout.capPadX - 18 : layout.capW - layout.capPadX + 18;
    const finalEndX = dir === 1 ? layout.capW - layout.capPadX + 22 : layout.capPadX - 22;
    const minPause = layout.capPadX + layout.cornerRadius + 34;
    const maxPause = layout.capW - layout.capPadX - layout.cornerRadius - 34;
    const pauseX =
      maxPause > minPause + 16
        ? lerp(minPause, maxPause, 0.25 + Math.random() * 0.5)
        : layout.capW * 0.5;
    const dist = Math.abs(pauseX - startX);

    arcticFox.phase = "trot_in";
    arcticFox.dir = dir;
    arcticFox.x = startX;
    arcticFox.phaseStartX = startX;
    arcticFox.phaseEndX = pauseX;
    arcticFox.finalEndX = finalEndX;
    arcticFox.elapsed = 0;
    arcticFox.duration = clamp(dist / 64, 0.9, 3.2);
    arcticFox.stridePhase = 0;
    arcticFox.pounceSplashed = false;
  }

  function startAurora(): void {
    aurora.active = true;
    aurora.elapsed = 0;
    aurora.duration = 14.5 + Math.random() * 2.5;
    aurora.seed = Math.random() * 100;
  }

  function startYeti(layout: SceneLayout): void {
    const minX = layout.capPadX + layout.cornerRadius + 32;
    const maxX = layout.capW - layout.capPadX - layout.cornerRadius - 32;
    yeti.phase = "rise";
    yeti.x = maxX > minX + 12 ? lerp(minX, maxX, 0.18 + Math.random() * 0.64) : layout.capW * 0.5;
    yeti.elapsed = 0;
    yeti.duration = 1.05;
    yeti.waveHand = Math.random() < 0.5 ? 1 : -1;
    yeti.blinkSeed = Math.random() * 10;
  }

  function launchEvent(id: WinterEventId, layout: SceneLayout, allowCap: boolean): void {
    switch (id) {
      case "snowplow":
        if (!allowCap) {
          startAurora();
          return;
        }
        startPlow(layout);
        break;
      case "robin":
        if (!allowCap) {
          startAurora();
          return;
        }
        startRobin(layout);
        break;
      case "penguin":
        if (!allowCap) {
          startAurora();
          return;
        }
        startPenguin(layout);
        break;
      case "snowman_juggle":
        if (!allowCap) {
          startAurora();
          return;
        }
        startJuggleSnowman(layout);
        break;
      case "arctic_fox":
        if (!allowCap) {
          startAurora();
          return;
        }
        startArcticFox(layout);
        break;
      case "aurora":
        startAurora();
        break;
      case "yeti":
        if (!allowCap) {
          startAurora();
          return;
        }
        startYeti(layout);
        break;
      default:
        if (!allowCap && isWinterBonusCapEvent(id)) {
          startAurora();
          return;
        }
        bonusPack.launch(id, layout);
        break;
    }
  }

  function snowShoulderTaperAtX(x: number, layout: SceneLayout): number {
    const leftEdge = layout.capPadX + 2;
    const rightEdge = layout.capW - layout.capPadX - 2;
    const taperSpan = layout.cornerRadius + 16;
    return (
      smoothstep(leftEdge, leftEdge + taperSpan, x) *
      smoothstep(rightEdge, rightEdge - taperSpan, x)
    );
  }

  function driftYAtCapX(x: number, layout: SceneLayout): number {
    const leftEdge = layout.capPadX + 2;
    const rightEdge = layout.capW - layout.capPadX - 2;
    const span = Math.max(1, rightEdge - leftEdge);
    const u = clamp((x - leftEdge) / span, 0, 1);
    return composerTopYAtX(x, layout) - sampleDrift(snowDrift, u) * snowShoulderTaperAtX(x, layout);
  }

  function addSnowToCap(u: number, amount: number): void {
    const center = clamp(Math.round(u * (DRIFT_BINS - 1)), 0, DRIFT_BINS - 1);
    const edgeFalloff = smoothstep(0, 0.08, u) * smoothstep(1, 0.92, u);
    const delta = amount * edgeFalloff;
    for (let offset = -2; offset <= 2; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= DRIFT_BINS) continue;
      const weight = offset === 0 ? 0.55 : Math.abs(offset) === 1 ? 0.3 : 0.12;
      const cur = snowDrift[idx] ?? 0;
      snowDrift[idx] = Math.min(15.5, cur + delta * weight);
    }
  }

  function addSnowToGround(u: number, amount: number): void {
    const center = clamp(Math.round(u * (GROUND_BINS - 1)), 0, GROUND_BINS - 1);
    for (let offset = -1; offset <= 1; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= GROUND_BINS) continue;
      const weight = offset === 0 ? 0.65 : 0.25;
      const cur = groundDrift[idx] ?? 0;
      groundDrift[idx] = Math.min(7.5, cur + amount * weight);
    }
  }

  function drawSnowplow(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (!plow.active) return;

    const leftFade = smoothstep(layout.capPadX - 20, layout.capPadX + 6, plow.x);
    const rightFade = smoothstep(
      layout.capW - layout.capPadX + 20,
      layout.capW - layout.capPadX - 6,
      plow.x,
    );
    const alpha = clamp(leftFade * rightFade * alphaBoost, 0, 1);
    if (alpha <= 0.01) return;

    const xL = clamp(plow.x - 7, layout.capPadX, layout.capW - layout.capPadX);
    const xR = clamp(plow.x + 7, layout.capPadX, layout.capW - layout.capPadX);
    const yL = composerTopYAtX(xL, layout);
    const yR = composerTopYAtX(xR, layout);
    const baseY = (yL + yR) * 0.5;
    const slope = Math.atan2(yR - yL, Math.max(1, xR - xL));
    const rumble = reducedMotion ? 0 : Math.sin(plow.wheelPhase * 4.5) * 0.28;

    ctx.save();
    ctx.translate(plow.x, baseY + rumble);
    ctx.rotate(slope);
    if (plow.dir === -1) ctx.scale(-1, 1);
    ctx.scale(PLOW_SCALE, PLOW_SCALE);
    ctx.globalAlpha = alpha;

    // Ground contact shadow
    ctx.fillStyle = isLight ? "rgba(30, 58, 95, 0.26)" : "rgba(2, 6, 23, 0.48)";
    ctx.beginPath();
    ctx.ellipse(-1, 0.3, 13.8, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden headlight cone illuminating the snowdrift right ahead of the blade
    const beamGrad = ctx.createLinearGradient(7.4, -8.3, 29.5, -3.2);
    if (isLight) {
      beamGrad.addColorStop(0, "rgba(250, 204, 21, 0.46)");
      beamGrad.addColorStop(0.55, "rgba(253, 224, 71, 0.22)");
      beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    } else {
      beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.58)");
      beamGrad.addColorStop(0.55, "rgba(253, 224, 71, 0.28)");
      beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    }
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(7.4, -9.4);
    ctx.lineTo(29.5, -13.6);
    ctx.lineTo(29.5, -0.6);
    ctx.lineTo(7.4, -6.7);
    ctx.closePath();
    ctx.fill();

    // Vertical exhaust pipe behind cab hood
    ctx.strokeStyle = isLight ? "#334155" : "#64748b";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(3.2, -10.5);
    ctx.lineTo(3.2, -16.2);
    ctx.lineTo(1.7, -17.3);
    ctx.stroke();

    // Yellow chassis & sloped engine hood
    const bodyGrad = ctx.createLinearGradient(0, -13, 0, -4.5);
    bodyGrad.addColorStop(0, "#fde047");
    bodyGrad.addColorStop(0.5, "#f59e0b");
    bodyGrad.addColorStop(1, "#d97706");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-12.2, -4.5);
    ctx.lineTo(-12.2, -10.5);
    ctx.lineTo(1.5, -10.5);
    ctx.lineTo(6.8, -9.6);
    ctx.lineTo(7.8, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Engine radiator louvers
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 0.7;
    for (let v = 0; v < 3; v++) {
      const vx = 2.2 + v * 1.5;
      ctx.beginPath();
      ctx.moveTo(vx, -9.1);
      ctx.lineTo(vx, -6.1);
      ctx.stroke();
    }

    // Rear bumper hazard diagonal stripes
    ctx.save();
    ctx.beginPath();
    ctx.rect(-12.4, -8.8, 3.2, 4.1);
    ctx.clip();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(-12.4, -8.8, 3.2, 4.1);
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 1.05;
    for (let s = -14; s <= -8; s += 2.2) {
      ctx.beginPath();
      ctx.moveTo(s, -4.4);
      ctx.lineTo(s + 3, -9.1);
      ctx.stroke();
    }
    ctx.restore();

    // Cozy cab structure
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.roundRect(-10.4, -17.8, 10.6, 7.6, [2, 2.2, 0.5, 0.5]);
    ctx.fill();
    ctx.stroke();

    // Cab roof visor
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.roundRect(-11.2, -18.5, 12.2, 1.5, 0.75);
    ctx.fill();

    // Warm glowing cabin window
    ctx.fillStyle = isLight ? "#fef9c3" : "#fde68a";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.roundRect(-9.2, -16.7, 8.2, 5.2, 1);
    ctx.fill();
    ctx.stroke();

    // Tiny cozy driver silhouette inside window
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(-5.6, -14.7, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-5.6, -11.5, 2.2, Math.PI, 0);
    ctx.fill();
    // Steering wheel silhouette
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2.5, -11.8);
    ctx.lineTo(-3.4, -13.6);
    ctx.stroke();

    // Flashing amber warning beacon on cab roof
    const beaconPulse = reducedMotion
      ? 0.75
      : 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 10.5), 2);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-6.4, -19.2, 2.8, 0.9);
    drawSoftGlow(ctx, -5.0, -20.2, 1.5, 5.8, "#fbbf24", clamp(alpha * beaconPulse, 0, 1));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(-5.0, -20.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Front headlight
    drawSoftGlow(ctx, 7.6, -8.1, 1.15, 4.2, "#fef08a", alpha * 0.95);
    ctx.globalAlpha = alpha;

    // Caterpillar treads
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(-11.8, -5.2, 18.6, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();

    // Animated tread cleats around belt
    ctx.fillStyle = "#0f172a";
    const cleatStep = 2.6;
    const cleatShift = (((plow.wheelPhase * 2.2) % cleatStep) + cleatStep) % cleatStep;
    for (let cx = -9.5 + cleatShift; cx <= 4.6; cx += cleatStep) {
      ctx.fillRect(cx, -0.5, 1.1, 0.9);
      ctx.fillRect(cx, -5.6, 1.1, 0.8);
    }

    // 4 rolling steel bogie wheels
    const wheelXs = [-9.2, -4.6, 0.0, 4.4];
    for (const wx of wheelXs) {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.arc(wx, -2.6, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(wx, -2.6, 0.75, 0, Math.PI * 2);
      ctx.fill();
      const spokeX = wx + Math.cos(plow.wheelPhase * 1.6) * 1.05;
      const spokeY = -2.6 + Math.sin(plow.wheelPhase * 1.6) * 1.05;
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(spokeX, spokeY, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hydraulic push arms
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(4.2, -4.0);
    ctx.lineTo(12.2, -3.2);
    ctx.moveTo(6.4, -7.2);
    ctx.lineTo(11.6, -7.6);
    ctx.stroke();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(6.8, -7.2);
    ctx.lineTo(11.4, -7.6);
    ctx.stroke();

    // Concave brushed-steel snowplow blade
    const bladeGrad = ctx.createLinearGradient(10.5, -10.5, 16.5, -0.5);
    bladeGrad.addColorStop(0, "#f8fafc");
    bladeGrad.addColorStop(0.55, "#cbd5e1");
    bladeGrad.addColorStop(1, "#64748b");
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(11.6, -10.8);
    ctx.quadraticCurveTo(10.4, -5.2, 15.8, -0.3);
    ctx.lineTo(13.7, -0.2);
    ctx.quadraticCurveTo(9.1, -5.0, 10.3, -10.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Yellow top safety lip on blade
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(10.1, -10.7);
    ctx.lineTo(12.0, -10.8);
    ctx.stroke();

    // Full, fluffy rolling curl of plowed snow ahead of the blade
    const waveH = clamp(3.9 + plow.pushedSnow * 0.62, 3.9, 11.4);
    const waveW = clamp(6.0 + plow.pushedSnow * 0.54, 6.0, 12.6);
    const curlWobble = reducedMotion ? 0 : Math.sin(plow.wheelPhase * 2.4) * 0.6;

    // Shaded cool ice-blue snow base mound
    ctx.fillStyle = isLight ? "#dbeafe" : "#cfe4ff";
    ctx.beginPath();
    ctx.moveTo(12.8, 0.2);
    ctx.quadraticCurveTo(12.4, -waveH * 0.98, 15.0 + waveW * 0.32, -waveH + curlWobble);
    ctx.quadraticCurveTo(17.4 + waveW * 0.8, -waveH * 0.84, 16.8 + waveW * 1.08, 0.2);
    ctx.closePath();
    ctx.fill();

    // Plump bright-white rolling snow crest billow
    ctx.fillStyle = isLight ? "#ffffff" : "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(13.5, -0.5);
    ctx.quadraticCurveTo(13.2, -waveH * 0.96, 15.6 + waveW * 0.28, -waveH * 0.98 + curlWobble);
    ctx.quadraticCurveTo(17.5 + waveW * 0.68, -waveH * 0.62, 16.4 + waveW * 0.92, -0.4);
    ctx.closePath();
    ctx.fill();

    // Fluffy curling lip puff cresting forward over the top of the blade
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(14.8 + waveW * 0.22, -waveH * 0.78 + curlWobble * 0.8, waveH * 0.27, 0, Math.PI * 2);
    ctx.arc(15.9 + waveW * 0.44, -waveH * 0.56 + curlWobble * 0.5, waveH * 0.24, 0, Math.PI * 2);
    ctx.arc(16.6 + waveW * 0.66, -waveH * 0.26, waveH * 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden headlight wash catching the fluffy snow crest
    ctx.fillStyle = isLight ? "rgba(254, 240, 138, 0.24)" : "rgba(254, 240, 138, 0.32)";
    ctx.beginPath();
    ctx.ellipse(
      15.4 + waveW * 0.34,
      -waveH * 0.62 + curlWobble * 0.5,
      waveW * 0.34,
      waveH * 0.26,
      -0.25,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Crisp icy rim highlight along breaking snow curl
    ctx.strokeStyle = isLight ? "rgba(56, 189, 248, 0.55)" : "rgba(255, 255, 255, 0.82)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(13.4, -waveH * 0.62);
    ctx.quadraticCurveTo(
      15.4 + waveW * 0.28,
      -waveH * 1.02 + curlWobble,
      17.2 + waveW * 0.72,
      -waveH * 0.46,
    );
    ctx.stroke();

    ctx.restore();
  }

  function drawRobin(
    ctx: CanvasRenderingContext2D,
    time: number,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (robin.phase === "idle") return;

    let alpha = alphaBoost;
    if (robin.phase === "approach") {
      alpha *= smoothstep(0, 0.25, robin.elapsed / robin.duration);
    } else if (robin.phase === "depart") {
      alpha *= 1 - smoothstep(0.65, 1, robin.elapsed / robin.duration);
    }
    alpha = clamp(alpha, 0, 1);
    if (alpha <= 0.01) return;

    const inFlight = robin.phase === "approach" || robin.phase === "depart";
    const flap = inFlight ? Math.sin(time * 28) * 5.2 : 0;
    const puffScale = 1 + robin.puff * 0.14;

    ctx.save();
    ctx.translate(robin.x, robin.y);
    if (robin.facing === -1) ctx.scale(-1, 1);
    ctx.globalAlpha = alpha;

    // Legs when perched
    if (!inFlight) {
      ctx.strokeStyle = isLight ? "#334155" : "#94a3b8";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-1.1, -2.5);
      ctx.lineTo(-1.3, 0.2);
      ctx.moveTo(1.2, -2.5);
      ctx.lineTo(1.5, 0.2);
      ctx.stroke();
    }

    // Cocked tail feathers
    const tailWag = inFlight ? 0 : Math.sin(time * 5.5) * 0.1;
    ctx.save();
    ctx.translate(-3.5, -4.6);
    ctx.rotate(-0.35 + tailWag);
    ctx.fillStyle = isLight ? "#475569" : "#64748b";
    ctx.beginPath();
    ctx.moveTo(0, -0.8);
    ctx.lineTo(-5.2, -2.2);
    ctx.lineTo(-4.8, 0.3);
    ctx.lineTo(0, 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Plump body
    ctx.save();
    ctx.scale(puffScale, puffScale);
    ctx.fillStyle = isLight ? "#475569" : "#64748b";
    ctx.beginPath();
    ctx.ellipse(0, -5.0, 4.6, 3.6, -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Warm robin-red breast
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.ellipse(1.5, -4.5, 2.9, 2.6, 0.15, -Math.PI * 0.45, Math.PI * 0.72);
    ctx.fill();

    // Pale belly highlight
    ctx.fillStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.ellipse(-0.4, -2.9, 2.4, 1.3, 0, 0, Math.PI);
    ctx.fill();

    // Wing (flapping in flight or folded at rest)
    ctx.fillStyle = isLight ? "#334155" : "#475569";
    if (inFlight) {
      ctx.beginPath();
      ctx.moveTo(-1.0, -5.8);
      ctx.quadraticCurveTo(-2.5, -9.5 + flap, -6.2, -7.8 + flap);
      ctx.quadraticCurveTo(-3.2, -4.5 + flap * 0.35, -0.2, -4.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-0.9, -5.3, 3.0, 1.6, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Head with curious tilt
    ctx.save();
    ctx.translate(2.7, -8.1);
    ctx.rotate(robin.headTilt);

    ctx.fillStyle = isLight ? "#334155" : "#475569";
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny orange cheek patch
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.arc(0.9, 0.8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark eye with tiny white catchlight
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0.9, -0.45, 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(1.1, -0.65, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Golden beak
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(2.1, -0.3);
    ctx.lineTo(4.1, 0.25);
    ctx.lineTo(2.1, 0.8);
    ctx.closePath();
    ctx.fill();

    // Tiny frosty breath vapor puff when chirping
    if (robin.chirpLife > 0) {
      const p = 1 - robin.chirpLife;
      ctx.fillStyle = isLight ? "#93c5fd" : "#e0f2fe";
      ctx.globalAlpha = alpha * robin.chirpLife * 0.65;
      ctx.beginPath();
      ctx.arc(5.2 + p * 4.5, -0.4 - p * 3.8, 1.0 + p * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawAuroraBorealis(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (!aurora.active) return;
    const { bgW, bgH } = layout;
    if (bgW <= 0 || bgH <= 0) return;

    const u = clamp(aurora.elapsed / aurora.duration, 0, 1);
    const env = smoothstep(0, 0.18, u) * smoothstep(1, 0.78, u);
    const masterAlpha = clamp(env * alphaBoost * (isLight ? 0.56 : 0.78), 0, 1);
    if (masterAlpha <= 0.008) return;

    const t = reducedMotion ? aurora.seed : time * 0.42 + aurora.seed;
    const skyH = clamp(bgH * 0.5, 115, 220);
    const ribbons: readonly {
      readonly yFrac: number;
      readonly heightFrac: number;
      readonly freq: number;
      readonly speed: number;
      readonly phase: number;
      readonly weight: number;
    }[] = [
      { yFrac: 0.58, heightFrac: 0.42, freq: 1.85, speed: 1.0, phase: 0.2, weight: 0.8 },
      { yFrac: 0.72, heightFrac: 0.46, freq: 2.35, speed: -0.78, phase: 2.1, weight: 0.95 },
      { yFrac: 0.86, heightFrac: 0.38, freq: 2.95, speed: 1.25, phase: 4.3, weight: 0.68 },
    ];

    ctx.save();
    if (!isLight) {
      ctx.globalCompositeOperation = "lighter";
    }

    const steps = 32;
    for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
      const rib = ribbons[rIdx];
      if (!rib) continue;
      const baseBottomY = skyH * rib.yFrac;
      const bandH = skyH * rib.heightFrac;

      const bottomPts: { x: number; y: number }[] = [];
      const topPts: { x: number; y: number }[] = [];

      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const x = frac * bgW;
        const wave1 = Math.sin(frac * Math.PI * rib.freq + t * rib.speed + rib.phase);
        const wave2 = Math.cos(frac * Math.PI * (rib.freq * 1.7) - t * 0.65 + rib.phase * 1.4);
        const arch = Math.sin(frac * Math.PI) * 18;
        const bottomY = baseBottomY + wave1 * 16 + wave2 * 7 - arch * 0.35;
        const foldStretch =
          0.74 + 0.3 * (0.5 + 0.5 * Math.sin(frac * Math.PI * 4.2 + t * 1.35 + rIdx));
        const topY = Math.max(14, bottomY - bandH * foldStretch);
        bottomPts.push({ x, y: bottomY });
        topPts.push({ x, y: topY });
      }

      const gradTop = Math.max(12, baseBottomY - bandH * 1.05);
      const grad = ctx.createLinearGradient(0, gradTop, 0, baseBottomY + 24);
      if (isLight) {
        grad.addColorStop(0, "rgba(196, 181, 253, 0)");
        grad.addColorStop(
          0.32,
          `rgba(196, 181, 253, ${clamp(0.32 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(
          0.62,
          `rgba(125, 211, 252, ${clamp(0.42 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(
          0.84,
          `rgba(110, 231, 183, ${clamp(0.48 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(1, "rgba(110, 231, 183, 0)");
      } else {
        grad.addColorStop(0, "rgba(167, 139, 250, 0)");
        grad.addColorStop(
          0.3,
          `rgba(167, 139, 250, ${clamp(0.28 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(
          0.6,
          `rgba(56, 189, 248, ${clamp(0.36 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(
          0.84,
          `rgba(52, 211, 153, ${clamp(0.44 * masterAlpha * rib.weight, 0, 1)})`,
        );
        grad.addColorStop(1, "rgba(52, 211, 153, 0)");
      }

      // Main silky undulating aurora curtain
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = topPts[i];
        if (!pt) continue;
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      for (let i = steps; i >= 0; i--) {
        const pt = bottomPts[i];
        if (!pt) continue;
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();

      // Softly feathered radial shimmer plumes along the curtain (zero hard column edges)
      const rayCount = 10;
      for (let k = 0; k < rayCount; k++) {
        const frac = (k + 0.5) / rayCount;
        const idx = clamp(Math.round(frac * steps), 0, steps);
        const bPt = bottomPts[idx];
        const tPt = topPts[idx];
        if (!bPt || !tPt) continue;
        const shimmer = 0.5 + 0.5 * Math.sin(t * 1.9 + k * 1.45 + rib.phase);
        const rayAlpha = clamp(shimmer * 0.24 * masterAlpha * rib.weight, 0, 1);
        if (rayAlpha <= 0.01) continue;

        const rx = clamp(bgW / 18, 22, 54);
        const ry = Math.max(16, (bPt.y - tPt.y) * 0.58);
        const cy = (bPt.y + tPt.y) * 0.5 + ry * 0.12;
        ctx.save();
        ctx.translate(bPt.x, cy);
        ctx.scale(1, ry / rx);
        const plumeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        if (isLight) {
          plumeGrad.addColorStop(0, `rgba(110, 231, 183, ${rayAlpha})`);
          plumeGrad.addColorStop(0.5, `rgba(125, 211, 252, ${rayAlpha * 0.5})`);
          plumeGrad.addColorStop(1, "rgba(196, 181, 253, 0)");
        } else {
          plumeGrad.addColorStop(0, `rgba(52, 211, 153, ${rayAlpha})`);
          plumeGrad.addColorStop(0.48, `rgba(56, 189, 248, ${rayAlpha * 0.55})`);
          plumeGrad.addColorStop(1, "rgba(167, 139, 250, 0)");
        }
        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Delicate high-sky arctic starlight glints twinkling softly through the aurora veil
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = isLight ? "#0284c7" : "#ecfeff";
    for (let s = 0; s < 8; s++) {
      const sx = (0.08 + hash01(aurora.seed + s * 13.7) * 0.84) * bgW;
      const sy = (0.06 + hash01(aurora.seed + s * 29.3) * 0.24) * bgH;
      const tw = reducedMotion
        ? 0.65
        : Math.pow(0.5 + 0.5 * Math.sin(time * (2.2 + hash01(s * 7.3)) + s * 1.9), 2);
      const sa = clamp(masterAlpha * tw * 0.72, 0, 1);
      if (sa <= 0.02) continue;
      ctx.globalAlpha = sa;
      drawSparkleStar(ctx, sx, sy, 2.0 + hash01(s * 17.1) * 1.5, 0);
    }

    ctx.restore();
  }

  function drawPenguin(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (penguin.phase === "idle") return;

    const leftFade = smoothstep(layout.capPadX - 10, layout.capPadX + 10, penguin.x);
    const rightFade = smoothstep(
      layout.capW - layout.capPadX + 10,
      layout.capW - layout.capPadX - 10,
      penguin.x,
    );
    const alpha = clamp(leftFade * rightFade * alphaBoost, 0, 1);
    if (alpha <= 0.01) return;

    const u = clamp(penguin.elapsed / Math.max(0.01, penguin.duration), 0, 1);
    const xL = clamp(penguin.x - 5, layout.capPadX, layout.capW - layout.capPadX);
    const xR = clamp(penguin.x + 5, layout.capPadX, layout.capW - layout.capPadX);
    const yL = driftYAtCapX(xL, layout);
    const yR = driftYAtCapX(xR, layout);
    const groundY = (yL + yR) * 0.5;
    const slope = Math.atan2(yR - yL, Math.max(1, xR - xL));

    let hopOffset = 0;
    let bodyTilt = 0;
    let isBelly = false;
    let bellyBlend = 0;
    let flapAngle = 0;
    let waddlePhase = 0;

    if (penguin.phase === "hop_in") {
      const hops = 2;
      hopOffset = Math.abs(Math.sin(u * Math.PI * hops)) * 4.5;
      bodyTilt = Math.sin(u * Math.PI * hops * 2) * 0.14;
      flapAngle = -0.35 + Math.sin(u * Math.PI * hops * 2) * 0.3;
      waddlePhase = u * Math.PI * 4;
    } else if (penguin.phase === "dive") {
      hopOffset = Math.sin(u * Math.PI) * 5.2;
      bellyBlend = easeInOutCubic(u);
      isBelly = bellyBlend > 0.45;
      bodyTilt = lerp(0.1, 0.22, u);
      flapAngle = -0.7;
    } else if (penguin.phase === "slide") {
      isBelly = true;
      bellyBlend = 1;
      hopOffset = reducedMotion ? 0 : Math.abs(Math.sin(time * 16)) * 0.55;
      flapAngle = reducedMotion ? 0 : Math.sin(time * 14) * 0.14;
    } else if (penguin.phase === "pop_up") {
      if (u < 0.34) {
        const p = easeOutBack(u / 0.34);
        bellyBlend = 1 - clamp(p, 0, 1);
        isBelly = bellyBlend > 0.5;
        hopOffset = Math.sin((u / 0.34) * Math.PI) * 4.0;
      } else {
        const celebrateU = (u - 0.34) / 0.66;
        hopOffset = Math.abs(Math.sin(celebrateU * Math.PI * 2)) * 3.8;
        flapAngle = -0.95 + Math.sin(celebrateU * Math.PI * 6) * 0.55;
        bodyTilt = Math.sin(celebrateU * Math.PI * 4) * 0.1;
      }
    } else if (penguin.phase === "waddle_out") {
      const steps = 3;
      hopOffset = Math.abs(Math.sin(u * Math.PI * steps)) * 2.8;
      bodyTilt = Math.sin(u * Math.PI * steps * 2) * 0.16;
      flapAngle = -0.25 + Math.sin(u * Math.PI * steps * 2) * 0.22;
      waddlePhase = u * Math.PI * 6;
    }

    const tuxDark = isLight ? "#0f172a" : "#111827";
    const tuxHighlight = isLight ? "#334155" : "#334155";
    const tuxRim = isLight ? "rgba(15, 23, 42, 0.3)" : "rgba(226, 232, 240, 0.42)";
    const bellyWhite = "#ffffff";
    const orange = "#f97316";
    const beakLight = "#fb923c";

    ctx.save();
    ctx.translate(penguin.x, groundY - hopOffset);
    ctx.rotate(slope);
    if (penguin.dir === -1) ctx.scale(-1, 1);
    ctx.globalAlpha = alpha;

    // Subtle snow contact shadow
    ctx.fillStyle = isLight ? "rgba(30, 58, 95, 0.22)" : "rgba(2, 6, 23, 0.38)";
    ctx.beginPath();
    ctx.ellipse(0, hopOffset + 0.5, isBelly ? 8.2 : 5.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isBelly) {
      // Sleek belly-sliding pose zipping along the snowbank!
      const kick = reducedMotion ? 0 : Math.sin(time * 22) * 1.4;
      ctx.rotate(-0.04);

      // Little kicking orange feet trailing behind
      ctx.fillStyle = orange;
      ctx.beginPath();
      ctx.ellipse(-8.6, -1.6 + kick * 0.5, 2.3, 1.1, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-7.8, -0.5 - kick * 0.5, 2.2, 1.0, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // White sliding belly underside
      ctx.fillStyle = bellyWhite;
      ctx.beginPath();
      ctx.ellipse(0.4, -2.5, 7.6, 2.9, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Glossy tuxedo black back curved smoothly along top
      ctx.fillStyle = tuxDark;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(-7.2, -2.5);
      ctx.quadraticCurveTo(-2.2, -7.2, 5.4, -5.8);
      ctx.quadraticCurveTo(8.2, -4.8, 7.4, -2.4);
      ctx.quadraticCurveTo(2.0, -3.5, -7.2, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lifted happy head looking forward
      ctx.fillStyle = tuxDark;
      ctx.beginPath();
      ctx.arc(6.6, -5.8, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White face cheek patch
      ctx.fillStyle = bellyWhite;
      ctx.beginPath();
      ctx.ellipse(7.5, -5.2, 1.9, 1.6, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Rosy cheek, bright eye & happy orange beak
      ctx.fillStyle = "#fda4af";
      ctx.beginPath();
      ctx.arc(6.8, -4.4, 0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(7.8, -6.1, 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(8.0, -6.35, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = beakLight;
      ctx.beginPath();
      ctx.moveTo(9.4, -5.8);
      ctx.lineTo(12.2, -5.2);
      ctx.lineTo(9.3, -4.5);
      ctx.closePath();
      ctx.fill();

      // Swept-back streamlined flipper
      ctx.save();
      ctx.translate(1.2, -4.2);
      ctx.rotate(-0.3 + flapAngle);
      ctx.fillStyle = tuxHighlight;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.ellipse(-2.8, 0.4, 4.1, 1.25, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Adorable upright waddling / hopping / celebrating penguin
      ctx.rotate(bodyTilt);

      // Cute orange webbed feet
      const footLift = Math.sin(waddlePhase) * 1.1;
      ctx.fillStyle = orange;
      ctx.beginPath();
      ctx.ellipse(-1.8, -0.6 + Math.max(0, -footLift), 2.3, 1.0, 0, 0, Math.PI * 2);
      ctx.ellipse(2.1, -0.6 + Math.max(0, footLift), 2.3, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back flipper (for happy double-flap celebration)
      ctx.save();
      ctx.translate(3.0, -7.8);
      ctx.rotate(-0.4 - flapAngle * 0.85);
      ctx.fillStyle = tuxDark;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.ellipse(1.6, 1.6, 1.35, 3.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Plump tuxedo body
      ctx.fillStyle = tuxDark;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, -7.0, 4.9, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright white tummy patch
      ctx.fillStyle = bellyWhite;
      ctx.beginPath();
      ctx.ellipse(0.9, -6.4, 3.2, 4.7, 0.05, 0, Math.PI * 2);
      ctx.fill();

      // Round penguin head
      ctx.fillStyle = tuxDark;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.arc(0.4, -13.4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White cheek face patch
      ctx.fillStyle = bellyWhite;
      ctx.beginPath();
      ctx.ellipse(1.7, -12.9, 1.9, 1.8, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Rosy cheek, bright eye & cheerful orange beak
      ctx.fillStyle = "#fda4af";
      ctx.beginPath();
      ctx.arc(1.1, -12.1, 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(2.0, -13.6, 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(2.2, -13.85, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = beakLight;
      ctx.beginPath();
      ctx.moveTo(3.5, -13.2);
      ctx.lineTo(6.2, -12.6);
      ctx.lineTo(3.4, -11.9);
      ctx.closePath();
      ctx.fill();

      // Front expressive flipper
      ctx.save();
      ctx.translate(-2.4, -8.2);
      ctx.rotate(0.45 + flapAngle);
      ctx.fillStyle = tuxHighlight;
      ctx.strokeStyle = tuxRim;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.ellipse(-1.2, 2.0, 1.35, 3.7, 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawJugglingSnowman(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (!juggleSnowman.active) return;

    const { enterDuration, lingerDuration, exitDuration, elapsed } = juggleSnowman;
    let popScale = 1;
    if (elapsed < enterDuration) {
      popScale = easeOutBack(elapsed / enterDuration);
    } else if (elapsed > enterDuration + lingerDuration) {
      const exitU = clamp((elapsed - enterDuration - lingerDuration) / exitDuration, 0, 1);
      popScale = 1 - easeInOutCubic(exitU);
    }
    if (popScale <= 0.02) return;

    const alpha = clamp(alphaBoost * Math.min(1, popScale * 1.35), 0, 1);
    const riseOffset = (1 - popScale) * 28;
    const lingerElapsed = Math.max(0, elapsed - enterDuration);
    const tipHatStart = Math.max(0.5, lingerDuration - 1.35);
    const isTippingHat = lingerElapsed >= tipHatStart && elapsed <= enterDuration + lingerDuration;
    const hatTipU = isTippingHat
      ? Math.sin(clamp((lingerElapsed - tipHatStart) / 1.35, 0, 1) * Math.PI)
      : 0;
    const jugglePhase = reducedMotion ? 0.3 : lingerElapsed * 3.8;
    const armPump = isTippingHat ? 0 : Math.sin(jugglePhase * 2) * 0.25;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, layout.capW, layout.capTopY + 1.5);
    ctx.clip();

    ctx.translate(juggleSnowman.x, layout.capTopY + 1 + riseOffset);
    ctx.globalAlpha = alpha;

    const snowMain = isLight ? "#f8fafc" : "#f1f7ff";
    const snowOutline = isLight ? "rgba(56, 118, 168, 0.58)" : "rgba(186, 230, 253, 0.48)";
    const coal = "#0f172a";

    // Left twig arm
    ctx.save();
    ctx.translate(-5.8, -10.5);
    ctx.rotate(-0.25 + armPump);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6.2, -4.4);
    ctx.moveTo(-4.4, -3.1);
    ctx.lineTo(-4.8, -5.6);
    ctx.stroke();
    ctx.restore();

    // Right twig arm (pumps while juggling, raises to tip top hat at finale!)
    ctx.save();
    ctx.translate(5.8, -10.5);
    ctx.rotate(isTippingHat ? -0.95 * hatTipU : 0.25 - armPump);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6.4, -4.6);
    ctx.moveTo(4.6, -3.3);
    ctx.lineTo(5.2, -5.8);
    ctx.stroke();
    ctx.restore();

    // Torso & head peeking above composer rim
    ctx.fillStyle = snowMain;
    ctx.strokeStyle = snowOutline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, -6.5, 6.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -16.4, 4.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Coal torso button
    ctx.fillStyle = coal;
    ctx.beginPath();
    ctx.arc(0, -7.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful red scarf with fluttering tail
    const scarfWave = reducedMotion ? 0 : Math.sin(time * 3.4) * 0.9;
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-5.0, -12.8, 10.0, 2.5, 1.1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2.4, -11.4);
    ctx.quadraticCurveTo(5.2 + scarfWave * 0.4, -9.2, 5.8 + scarfWave, -6.2);
    ctx.lineTo(3.6 + scarfWave * 0.7, -5.9);
    ctx.quadraticCurveTo(3.1, -8.5, 1.3, -10.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-3.4, -11.5);
    ctx.lineTo(3.4, -11.5);
    ctx.stroke();

    // Friendly face looking slightly upward at the juggling snowballs
    const lookY = isTippingHat ? 0 : -0.45;
    ctx.fillStyle = coal;
    ctx.beginPath();
    ctx.arc(-1.7, -17.3 + lookY, 0.78, 0, Math.PI * 2);
    ctx.arc(1.7, -17.3 + lookY, 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.arc(-2.8, -15.8, 0.75, 0, Math.PI * 2);
    ctx.arc(2.8, -15.8, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(0.1, -16.4);
    ctx.lineTo(4.7, -15.6);
    ctx.lineTo(0.1, -15.0);
    ctx.closePath();
    ctx.fill();

    // Classic black top hat (tips cheerfully at the end of the performance!)
    ctx.save();
    ctx.translate(hatTipU * 3.4, -20.8 - hatTipU * 2.8);
    ctx.rotate(-0.07 + hatTipU * 0.42);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = isLight ? "#0f172a" : "rgba(226, 232, 240, 0.35)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.roundRect(-5.8, -1.2, 11.6, 1.7, 0.7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-3.7, -7.2, 7.4, 6.2, [1.2, 1.2, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-3.6, -2.8, 7.2, 1.45);
    ctx.restore();

    // 3 arcing white snowballs overhead during the juggling phase
    if (
      !isTippingHat &&
      elapsed >= enterDuration * 0.6 &&
      elapsed <= enterDuration + lingerDuration
    ) {
      const ballAlpha = clamp(
        alpha *
          smoothstep(enterDuration * 0.6, enterDuration + 0.35, elapsed) *
          smoothstep(tipHatStart, tipHatStart - 0.35, lingerElapsed),
        0,
        1,
      );
      if (ballAlpha > 0.02) {
        for (let b = 0; b < 3; b++) {
          const cycle = (((jugglePhase * 0.48 + b / 3) % 1) + 1) % 1;
          const goingRight = b % 2 === 0;
          const handSpan = 10.6;
          const bx = goingRight
            ? lerp(-handSpan, handSpan, cycle)
            : lerp(handSpan, -handSpan, cycle);
          const arcH = Math.sin(cycle * Math.PI);
          const by = -15.2 - arcH * 20.5;

          ctx.globalAlpha = ballAlpha;
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = isLight ? "#38bdf8" : "#bae6fd";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.arc(bx, by, 2.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tiny sparkle glint near apex of each throw
          if (arcH > 0.88) {
            ctx.fillStyle = isLight ? "#0284c7" : "#ffffff";
            ctx.globalAlpha = ballAlpha * ((arcH - 0.88) / 0.12) * 0.85;
            drawSparkleStar(ctx, bx, by - 3.0, 2.2, time * 2 + b);
          }
        }
      }
    }

    ctx.restore();
  }

  function drawArcticFox(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (arcticFox.phase === "idle") return;

    const leftFade = smoothstep(layout.capPadX - 18, layout.capPadX + 8, arcticFox.x);
    const rightFade = smoothstep(
      layout.capW - layout.capPadX + 18,
      layout.capW - layout.capPadX - 8,
      arcticFox.x,
    );
    const alpha = clamp(leftFade * rightFade * alphaBoost, 0, 1);
    if (alpha <= 0.01) return;

    const u = clamp(arcticFox.elapsed / Math.max(0.01, arcticFox.duration), 0, 1);
    const xL = clamp(arcticFox.x - 6, layout.capPadX, layout.capW - layout.capPadX);
    const xR = clamp(arcticFox.x + 6, layout.capPadX, layout.capW - layout.capPadX);
    const yL = driftYAtCapX(xL, layout);
    const yR = driftYAtCapX(xR, layout);
    const groundY = (yL + yR) * 0.5;
    const slope = Math.atan2(yR - yL, Math.max(1, xR - xL));

    let hopY = 0;
    let bodyPitch = 0;
    let earPerk = 0;
    let tailWag = reducedMotion ? 0 : Math.sin(time * 5.2) * 0.12;
    let legSwing = 0;
    let crouch = 0;

    if (arcticFox.phase === "trot_in") {
      legSwing = Math.sin(arcticFox.stridePhase) * 3.0;
      hopY = Math.abs(Math.sin(arcticFox.stridePhase)) * 1.4;
    } else if (arcticFox.phase === "pause_perk") {
      earPerk = smoothstep(0.1, 0.5, u) * 0.18;
      crouch = smoothstep(0.55, 1, u) * 1.8;
      tailWag = reducedMotion ? 0 : Math.sin(time * 9.5) * 0.22;
    } else if (arcticFox.phase === "pounce") {
      hopY = Math.sin(u * Math.PI) * 12.5;
      bodyPitch = lerp(-0.38, 0.42, easeInOutCubic(u));
      legSwing = u < 0.5 ? 2.6 : -2.4;
      earPerk = 0.22;
      tailWag = -0.25;
    } else if (arcticFox.phase === "settle") {
      const wiggle = Math.sin(u * Math.PI * 4) * (1 - u);
      bodyPitch = wiggle * 0.1;
      earPerk = 0.12;
      tailWag = wiggle * 0.35;
    } else if (arcticFox.phase === "bound_out") {
      legSwing = Math.sin(arcticFox.stridePhase * 1.15) * 4.0;
      hopY = Math.abs(Math.sin(arcticFox.stridePhase * 1.15)) * 3.2;
      bodyPitch = -Math.cos(arcticFox.stridePhase * 1.15) * 0.12;
    }

    const furMain = isLight ? "#f8fafc" : "#f0f9ff";
    const furShade = isLight ? "#cbd5e1" : "#bae6fd";
    const furOutline = isLight ? "#475569" : "rgba(147, 197, 253, 0.65)";
    const darkTip = "#334155";

    ctx.save();
    ctx.translate(arcticFox.x, groundY - hopY + crouch);
    ctx.rotate(slope + bodyPitch);
    if (arcticFox.dir === -1) ctx.scale(-1, 1);
    ctx.globalAlpha = alpha;

    // Ground shadow
    ctx.fillStyle = isLight ? "rgba(30, 58, 95, 0.2)" : "rgba(2, 6, 23, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, hopY - crouch + 0.5, 8.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big plush bushy Arctic fox tail streaming & swishing behind
    ctx.save();
    ctx.translate(-6.2, -5.8);
    ctx.rotate(-0.22 + tailWag);
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furOutline;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-4.8, -3.4, -11.4, -2.8, -13.6, 0.4);
    ctx.bezierCurveTo(-11.2, 3.6, -4.6, 3.4, 0, 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale ice-blue underside tuft & bright snow-white tail tip
    ctx.fillStyle = furShade;
    ctx.beginPath();
    ctx.moveTo(-1.2, 1.1);
    ctx.quadraticCurveTo(-6.2, 2.7, -10.4, 1.1);
    ctx.quadraticCurveTo(-5.8, 1.3, -1.2, 1.1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-11.8, 0.3, 2.2, 1.4, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Far-side dainty legs
    ctx.strokeStyle = furShade;
    ctx.lineWidth = 1.65;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4.2, -4.2);
    ctx.lineTo(-5.0 - legSwing * 0.85, -0.3);
    ctx.moveTo(3.8, -4.2);
    ctx.lineTo(4.4 + legSwing * 0.85, -0.3);
    ctx.stroke();

    // Sleek winter-coat torso
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furOutline;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(-0.4, -5.8, 6.8, 3.2, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy chest ruff
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(4.6, -5.8, 2.6, 2.8, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Near-side dainty legs with slate paw tips
    ctx.strokeStyle = furMain;
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.moveTo(-4.8, -4.4);
    ctx.lineTo(-4.2 + legSwing, -0.3);
    ctx.moveTo(3.4, -4.4);
    ctx.lineTo(3.6 - legSwing, -0.3);
    ctx.stroke();

    ctx.fillStyle = darkTip;
    ctx.beginPath();
    ctx.arc(-4.2 + legSwing, -0.3, 0.85, 0, Math.PI * 2);
    ctx.arc(3.6 - legSwing, -0.3, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Graceful fox head & pointed snout
    ctx.save();
    ctx.translate(6.8, -9.2);
    ctx.rotate(-earPerk * 0.35);

    // Back ear with dark slate tip
    ctx.save();
    ctx.translate(-1.5, -2.0);
    ctx.rotate(-0.22 - earPerk);
    ctx.fillStyle = furShade;
    ctx.strokeStyle = furOutline;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-1.1, 0.4);
    ctx.lineTo(0.1, -4.1);
    ctx.lineTo(1.5, 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = darkTip;
    ctx.beginPath();
    ctx.moveTo(-0.35, -2.4);
    ctx.lineTo(0.1, -4.1);
    ctx.lineTo(0.65, -2.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Head & tapered snout
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furOutline;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-2.6, 0.6);
    ctx.quadraticCurveTo(-2.4, -3.2, 1.2, -2.8);
    ctx.lineTo(5.6, -0.4);
    ctx.quadraticCurveTo(5.8, 0.9, 4.4, 1.2);
    ctx.quadraticCurveTo(1.2, 2.2, -2.6, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front pointed ear with dark tip & frosty pink inner ear
    ctx.save();
    ctx.translate(-0.2, -2.2);
    ctx.rotate(0.08 + earPerk);
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furOutline;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-1.3, 0.5);
    ctx.lineTo(0.2, -4.4);
    ctx.lineTo(1.7, 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fbcfe8";
    ctx.beginPath();
    ctx.moveTo(-0.5, 0);
    ctx.lineTo(0.2, -2.5);
    ctx.lineTo(0.9, -0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darkTip;
    ctx.beginPath();
    ctx.moveTo(-0.4, -2.6);
    ctx.lineTo(0.2, -4.4);
    ctx.lineTo(0.75, -2.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Tiny black nose & bright curious eye
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(5.5, -0.1, 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(1.7, -0.7, 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(1.95, -0.95, 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawShyYeti(
    ctx: CanvasRenderingContext2D,
    layout: SceneLayout,
    time: number,
    reducedMotion: boolean,
    isLight: boolean,
    alphaBoost: number,
  ): void {
    if (yeti.phase === "idle") return;

    const u = clamp(yeti.elapsed / Math.max(0.01, yeti.duration), 0, 1);
    let rise = 1;
    let lookX = 0;
    let waveAmount = 0;
    let waveOsc = 0;
    let heartProgress = 0;

    if (yeti.phase === "rise") {
      rise = easeOutCubic(u);
    } else if (yeti.phase === "look") {
      // Shy glance left, then right, then center
      lookX = Math.sin(u * Math.PI * 2) * 1.85;
    } else if (yeti.phase === "wave") {
      waveAmount = smoothstep(0, 0.16, u) * smoothstep(1, 0.82, u);
      waveOsc = reducedMotion ? 0.3 : Math.sin(time * 9.5) * 0.42;
      heartProgress = u;
    } else if (yeti.phase === "duck") {
      rise = 1 - easeInOutCubic(u);
    }

    if (rise <= 0.02) return;
    const alpha = clamp(alphaBoost * Math.min(1, rise * 1.45), 0, 1);
    const hideY = (1 - rise) * 28;
    const blinkCycle = reducedMotion ? 0.5 : (((time * 0.45 + yeti.blinkSeed) % 1) + 1) % 1;
    const isBlinking = blinkCycle > 0.94;

    const furBase = isLight ? "#e0f2fe" : "#e8f6ff";
    const furBright = "#ffffff";
    const furShade = isLight ? "#7dd3fc" : "#93c5fd";
    const furStroke = isLight ? "#3b82f6" : "rgba(186, 230, 253, 0.65)";
    const faceTint = isLight ? "#bae6fd" : "#bfdbfe";

    ctx.save();
    // Strictly clip at capTopY + 1 so the Yeti peeks cleanly from BEHIND the composer rim
    ctx.beginPath();
    ctx.rect(0, 0, layout.capW, layout.capTopY + 1);
    ctx.clip();

    ctx.translate(yeti.x, layout.capTopY + 1 + hideY);
    ctx.globalAlpha = alpha;

    // Gentle floating icy-pink heart & mini snowflake while waving
    if (yeti.phase === "wave" && heartProgress > 0.06 && heartProgress < 0.96) {
      const hEnv = smoothstep(0.06, 0.22, heartProgress) * smoothstep(0.96, 0.72, heartProgress);
      const floatY = -27 - heartProgress * 10.5;
      const swayX = Math.sin(heartProgress * Math.PI * 2.5) * 2.6;

      ctx.save();
      ctx.globalAlpha = clamp(alpha * hEnv * 0.95, 0, 1);
      ctx.fillStyle = isLight ? "#ec4899" : "#f9a8d4";
      drawHeart(ctx, swayX - 2.2, floatY, 2.7);

      ctx.strokeStyle = isLight ? "#0284c7" : "#e0f2fe";
      ctx.lineWidth = 0.75;
      ctx.translate(swayX + 5.8, floatY + 2.4);
      ctx.rotate(reducedMotion ? 0 : time * 1.6);
      drawSnowflakeCrystal(ctx, 2.6);
      ctx.restore();
    }

    // Fluffy hunched shoulders & shaggy rounded Yeti head
    ctx.fillStyle = furBase;
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-14.5, 4);
    ctx.quadraticCurveTo(-15.5, -10.5, -10.8, -16.8);
    // Shaggy left cheek tuft
    ctx.lineTo(-13.2, -18.0);
    ctx.lineTo(-10.4, -20.2);
    // Top crown with cute shaggy tufts
    ctx.quadraticCurveTo(-6.5, -26.5, -2.4, -26.8);
    ctx.lineTo(-0.8, -29.2);
    ctx.lineTo(1.2, -26.8);
    ctx.lineTo(3.2, -28.6);
    ctx.lineTo(4.4, -26.4);
    ctx.quadraticCurveTo(8.8, -24.8, 10.6, -20.0);
    // Shaggy right cheek tuft
    ctx.lineTo(13.2, -17.8);
    ctx.lineTo(10.8, -16.6);
    ctx.quadraticCurveTo(15.5, -10.5, 14.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft bright white crown fluff highlight
    ctx.fillStyle = furBright;
    ctx.beginPath();
    ctx.ellipse(0, -22.2, 7.6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny pastel-ice yeti horns nestled in the fluff
    ctx.fillStyle = furShade;
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 0.65;
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(side * 6.4, -23.4);
      ctx.quadraticCurveTo(side * 10.2, -25.8, side * 9.0, -29.2);
      ctx.quadraticCurveTo(side * 7.2, -26.4, side * 4.4, -24.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Sweet pale-ice face oval
    ctx.save();
    ctx.translate(lookX * 0.65, 0);
    ctx.fillStyle = faceTint;
    ctx.beginPath();
    ctx.ellipse(0, -14.8, 7.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big friendly warm eyes (with gentle blink!)
    const eyeY = -16.0;
    for (const ex of [-3.1, 3.1]) {
      if (isBlinking) {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 0.4, 1.6, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(ex + lookX * 0.25, eyeY, 1.85, 0, Math.PI * 2);
        ctx.fill();
        // Warm amber-hazel lower eye warmth
        ctx.fillStyle = "#92400e";
        ctx.beginPath();
        ctx.arc(ex + lookX * 0.25, eyeY + 0.55, 0.95, 0, Math.PI);
        ctx.fill();
        // Sparkling white catchlights
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex - 0.55 + lookX * 0.25, eyeY - 0.65, 0.62, 0, Math.PI * 2);
        ctx.arc(ex + 0.65 + lookX * 0.25, eyeY + 0.35, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft rosy cheeks & tiny gentle shy smile
    ctx.fillStyle = isLight ? "rgba(244, 114, 182, 0.48)" : "rgba(249, 168, 212, 0.55)";
    ctx.beginPath();
    ctx.ellipse(-5.2, -13.6, 1.55, 0.95, 0, 0, Math.PI * 2);
    ctx.ellipse(5.2, -13.6, 1.55, 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 0.95;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -13.4, 2.0, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.restore();

    // Two fuzzy paws gripping the snowbank rim (one lifts up to wave shyly!)
    const drawPaw = (side: 1 | -1, isWaving: boolean) => {
      const rimDrift = sampleDrift(
        snowDrift,
        clamp(
          (yeti.x + side * 10.6 - (layout.capPadX + 2)) /
            Math.max(1, layout.capW - (layout.capPadX + 2) * 2),
          0,
          1,
        ),
      );
      const gripY = -clamp(rimDrift * 0.72 + 2.2, 2.6, 8.8);
      ctx.save();
      if (isWaving && waveAmount > 0.01) {
        const px = side * lerp(10.8, 15.6, waveAmount);
        const py = lerp(gripY, -15.4, waveAmount);
        ctx.translate(px, py);
        ctx.rotate(side * (0.28 + waveOsc) * waveAmount);
      } else {
        ctx.translate(side * 10.6, gripY);
      }

      ctx.fillStyle = furBright;
      ctx.strokeStyle = furStroke;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little fuzzy toe puffs / paw pads
      ctx.fillStyle = furShade;
      for (const tx of [-1.7, 0, 1.7]) {
        ctx.beginPath();
        ctx.arc(tx, isWaving && waveAmount > 0.4 ? -1.4 : 0.6, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawPaw(-1, yeti.waveHand === -1);
    drawPaw(1, yeti.waveHand === 1);

    ctx.restore();
  }

  return {
    id: "winter",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout) {
      seedSnowDrift(snowDrift);
      groundDrift.fill(0);
      flakes = [];
      syncFlakeCount(layout.bgW, layout.bgH, initCtx.tuning.density, true);
      const icicleCount = clamp(Math.round(layout.capW / 28), 14, 28);
      icicles = buildIcicles(icicleCount);
      spray.length = 0;
      smoke.length = 0;
      clearActiveEvents();
    },

    onResize(layout) {
      for (const f of flakes) {
        f.x = clamp(f.x, 0, Math.max(1, layout.bgW));
        f.y = clamp(f.y, -10, Math.max(1, layout.bgH));
      }
      const icicleCount = clamp(Math.round(layout.capW / 28), 14, 28);
      if (icicles.length !== icicleCount) {
        icicles = buildIcicles(icicleCount);
      }
      const minX = layout.capPadX + layout.cornerRadius + 28;
      const maxX = Math.max(minX, layout.capW - layout.capPadX - layout.cornerRadius - 28);
      if (juggleSnowman.active) {
        juggleSnowman.x = clamp(juggleSnowman.x, minX, maxX);
      }
      if (yeti.phase !== "idle") {
        yeti.x = clamp(yeti.x, minX, maxX);
      }
    },

    triggerRandomEvent(layout) {
      clearActiveEvents();
      const chosen = director.pickNow(true);
      launchEvent(chosen, layout, true);
    },

    update(state) {
      const { dtSeconds, time, tuning, reducedMotion, layout } = state;
      syncFlakeCount(layout.bgW, layout.bgH, tuning.density, false);

      if (reducedMotion || dtSeconds <= 0) {
        return;
      }

      const dt = Math.min(dtSeconds, 0.1) * tuning.speed;
      const windGust = Math.sin(time * 0.34) * 14 + Math.sin(time * 0.91 + 1.2) * 7.5;

      // Update falling snowflakes & snow accumulation
      const compLeft = layout.capLeftInBg + 6;
      const compRight = layout.capLeftInBg + layout.capWidthInBg - 6;
      const hasComposerLanding = layout.hasHost && compRight > compLeft + 16;

      for (const f of flakes) {
        const flutter = Math.sin(time * 1.45 + f.phase) * (9 + f.depth * 8);
        const prevY = f.y;
        f.x += (f.vx + flutter + windGust * (0.45 + f.depth * 0.55)) * dt;
        f.y += f.vy * dt;
        if (f.isCrystal) {
          f.rot += f.vrot * dt;
        }

        // Land onto composer top snowbank (or top attached banner cap when visible)
        if (
          hasComposerLanding &&
          prevY <= layout.capTopInBg + 3 &&
          f.y >= layout.capTopInBg &&
          f.x >= compLeft &&
          f.x <= compRight
        ) {
          const u = (f.x - compLeft) / Math.max(1, compRight - compLeft);
          addSnowToCap(u, 0.18 + f.depth * 0.24);
          const fresh = createSnowflake(layout.bgW, layout.bgH, false);
          f.x = fresh.x;
          f.y = fresh.y;
          f.phase = fresh.phase;
          continue;
        }

        // Land onto bottom ground snowbank
        if (f.y > layout.bgH + 6) {
          const gu = clamp(f.x / Math.max(1, layout.bgW), 0, 1);
          addSnowToGround(gu, 0.09 + f.depth * 0.1);
          const fresh = createSnowflake(layout.bgW, layout.bgH, false);
          f.x = fresh.x;
          f.y = fresh.y;
          f.phase = fresh.phase;
        }

        if (f.x < -14) f.x = layout.bgW + 12;
        else if (f.x > layout.bgW + 14) f.x = -12;
      }

      // Compute average center snow depth to keep natural deep-snow acceleration so snow never piles forever
      let centerSnowSum = 0;
      let centerSnowCount = 0;
      for (let i = 10; i < DRIFT_BINS - 10; i++) {
        centerSnowSum += snowDrift[i] ?? 0;
        centerSnowCount++;
      }
      const avgSnow = centerSnowCount > 0 ? centerSnowSum / centerSnowCount : 0;

      if (!isAnyEventActive()) {
        if (tuning.showCap && avgSnow > 10.5) {
          deepSnowTimer += dtSeconds;
          if (deepSnowTimer >= 3.5) {
            deepSnowTimer = 0;
            startPlow(layout);
            director.scheduleNext();
          }
        } else {
          deepSnowTimer = 0;
        }

        if (!isAnyEventActive()) {
          const nextEvent = director.tick(dtSeconds);
          if (nextEvent !== null) {
            launchEvent(nextEvent, layout, tuning.showCap);
          }
        }
      } else {
        deepSnowTimer = 0;
      }

      // Advance snowplow bulldozer & sweep snowDrift bins cleanly
      if (plow.active) {
        plow.x += plow.dir * plow.speed * dt;
        plow.wheelPhase += plow.speed * dt * 0.28;

        const bladeX = plow.x + plow.dir * (15.4 * PLOW_SCALE);
        const leftEdge = layout.capPadX + 2;
        const rightEdge = layout.capW - layout.capPadX - 2;
        const span = Math.max(1, rightEdge - leftEdge);

        const minX = Math.min(plow.prevBladeX, bladeX);
        const maxX = Math.max(plow.prevBladeX, bladeX);
        const minBin = clamp(
          Math.floor(((minX - leftEdge) / span) * (DRIFT_BINS - 1)),
          0,
          DRIFT_BINS - 1,
        );
        const maxBin = clamp(
          Math.ceil(((maxX - leftEdge) / span) * (DRIFT_BINS - 1)),
          0,
          DRIFT_BINS - 1,
        );

        let clearedThisFrame = 0;
        for (let b = minBin; b <= maxBin; b++) {
          const cur = snowDrift[b] ?? 0;
          const targetRim = 1.65 + hash01(b * 9.7) * 0.35;
          if (cur > targetRim) {
            clearedThisFrame += cur - targetRim;
            snowDrift[b] = targetRim;
          }
        }
        plow.prevBladeX = bladeX;

        if (clearedThisFrame > 0) {
          plow.pushedSnow = Math.min(15, plow.pushedSnow + clearedThisFrame * 0.48);
        } else {
          plow.pushedSnow = Math.max(1.2, plow.pushedSnow - dt * 2.0);
        }

        // Emit sparkling snow-spray particles arcing cleanly off the top lip of the plow blade
        plow.sprayAcc += dt * (clearedThisFrame > 0 ? 48 : 16);
        while (plow.sprayAcc >= 1 && spray.length < MAX_SNOW_SPRAY) {
          plow.sprayAcc -= 1;
          const by = composerTopYAtX(
            clamp(bladeX, layout.capPadX, layout.capW - layout.capPadX),
            layout,
          );
          const fromTopLip = Math.random() < 0.72;
          spray.push({
            x: bladeX + plow.dir * (fromTopLip ? -2.2 + Math.random() * 4.2 : Math.random() * 5.2),
            y: by - (fromTopLip ? 9.2 + Math.random() * 3.8 : 2.5 + Math.random() * 5.5),
            vx: plow.dir * (16 + Math.random() * 28) + (Math.random() - 0.5) * 12,
            vy: -(26 + Math.random() * 30),
            r: 0.85 + Math.random() * 1.5,
            life: 0,
            maxLife: 0.48 + Math.random() * 0.38,
            isSparkle: Math.random() < 0.32,
          });
        }

        // Emit rising exhaust smoke rings from vertical stack
        plow.smokeAcc += dt * 4.5;
        if (plow.smokeAcc >= 1 && smoke.length < MAX_SMOKE_PUFFS) {
          plow.smokeAcc -= 1;
          const sy = composerTopYAtX(
            clamp(plow.x, layout.capPadX, layout.capW - layout.capPadX),
            layout,
          );
          smoke.push({
            x: plow.x + plow.dir * (2.2 * PLOW_SCALE),
            y: sy - 17.5 * PLOW_SCALE,
            vx: -plow.dir * (5 + Math.random() * 5) + windGust * 0.15,
            vy: -(11 + Math.random() * 6),
            r: 1.5,
            life: 0,
            maxLife: 0.95 + Math.random() * 0.45,
          });
        }

        const exited =
          (plow.dir === 1 && plow.x > layout.capW - layout.capPadX + 28) ||
          (plow.dir === -1 && plow.x < layout.capPadX - 28);
        if (exited) {
          plow.active = false;
          director.scheduleNext();
        }
      }

      // Update snow spray particles
      for (let i = spray.length - 1; i >= 0; i--) {
        const p = spray[i];
        if (!p) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          spray.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 84 * dt;
      }

      // Update exhaust smoke rings
      for (let i = smoke.length - 1; i >= 0; i--) {
        const s = smoke[i];
        if (!s) continue;
        s.life += dt;
        if (s.life >= s.maxLife) {
          smoke.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += 3.2 * dt;
      }

      // Update Winter Robin cameo
      if (robin.phase === "approach") {
        robin.elapsed += dt;
        const u = clamp(robin.elapsed / robin.duration, 0, 1);
        const eased = easeOutCubic(u);
        const perchY = driftYAtCapX(robin.targetX, layout);
        robin.x = lerp(robin.startX, robin.targetX, eased);
        robin.y = lerp(robin.startY, perchY, eased) - Math.sin(u * Math.PI) * 7;
        if (u >= 1) {
          robin.phase = "perched";
          robin.elapsed = 0;
          robin.duration = 4.6 + Math.random() * 2.0;
          robin.x = robin.targetX;
          robin.y = perchY;
        }
      } else if (robin.phase === "perched") {
        robin.elapsed += dt;
        robin.puff = Math.max(0, robin.puff - dt * 1.4);
        robin.chirpLife = Math.max(0, robin.chirpLife - dt * 1.5);

        if (robin.hopProgress < 1) {
          robin.hopProgress = Math.min(1, robin.hopProgress + dt * 3.1);
          const u = robin.hopProgress;
          robin.x = lerp(robin.hopFromX, robin.hopToX, u);
          robin.y = driftYAtCapX(robin.x, layout) - Math.sin(u * Math.PI) * 5.8;
        } else {
          robin.y = driftYAtCapX(robin.x, layout);
          robin.nextActionIn -= dt;
          if (robin.nextActionIn <= 0) {
            if (robin.hopsRemaining > 0) {
              robin.hopsRemaining--;
              const flatLeft = layout.capPadX + layout.cornerRadius + 18;
              const flatRight = layout.capW - layout.capPadX - layout.cornerRadius - 18;
              const stepDir: 1 | -1 =
                robin.x < flatLeft + 26
                  ? 1
                  : robin.x > flatRight - 26
                    ? -1
                    : Math.random() < 0.5
                      ? 1
                      : -1;
              robin.facing = stepDir;
              robin.hopFromX = robin.x;
              robin.hopToX = clamp(
                robin.x + stepDir * (14 + Math.random() * 14),
                flatLeft,
                Math.max(flatLeft, flatRight),
              );
              robin.hopProgress = 0;
              robin.headTilt = 0;
              robin.nextActionIn = 0.85 + Math.random() * 0.7;
            } else {
              robin.headTilt = (Math.random() - 0.5) * 0.42;
              if (Math.random() < 0.55) robin.puff = 1;
              if (Math.random() < 0.6) robin.chirpLife = 1;
              robin.nextActionIn = 0.9 + Math.random() * 0.8;
            }
          }
        }

        if (robin.elapsed >= robin.duration) {
          robin.phase = "depart";
          robin.elapsed = 0;
          robin.duration = 0.85;
          robin.startX = robin.x;
          robin.startY = robin.y;
          robin.targetX = clamp(robin.x + robin.facing * 75, 4, Math.max(8, layout.capW - 4));
        }
      } else if (robin.phase === "depart") {
        robin.elapsed += dt;
        const u = clamp(robin.elapsed / robin.duration, 0, 1);
        const eased = easeInOutCubic(u);
        robin.x = lerp(robin.startX, robin.targetX, eased);
        robin.y = lerp(robin.startY, -12, eased) - Math.sin(u * Math.PI) * 9;
        if (u >= 1) {
          robin.phase = "idle";
          director.scheduleNext();
        }
      }

      // Update Belly-Sliding Penguin event
      if (penguin.phase !== "idle") {
        penguin.elapsed += dt;
        const u = clamp(penguin.elapsed / Math.max(0.01, penguin.duration), 0, 1);
        const farStopX =
          penguin.dir === 1
            ? Math.max(layout.capW * 0.55, layout.capW - layout.capPadX - layout.cornerRadius - 22)
            : Math.min(layout.capW * 0.45, layout.capPadX + layout.cornerRadius + 22);

        if (penguin.phase === "hop_in") {
          penguin.x = lerp(penguin.phaseStartX, penguin.phaseEndX, easeOutCubic(u));
          if (u >= 1) {
            penguin.phase = "dive";
            penguin.elapsed = 0;
            penguin.duration = 0.34;
            penguin.phaseStartX = penguin.x;
            penguin.phaseEndX = penguin.x + penguin.dir * 14;
          }
        } else if (penguin.phase === "dive") {
          penguin.x = lerp(penguin.phaseStartX, penguin.phaseEndX, easeInOutCubic(u));
          if (u >= 1) {
            penguin.phase = "slide";
            penguin.elapsed = 0;
            const slideDist = Math.abs(farStopX - penguin.x);
            penguin.duration = clamp(slideDist / 122, 1.5, 3.6);
            penguin.phaseStartX = penguin.x;
            penguin.phaseEndX = farStopX;
            // Small landing puff of snow powder
            const ly = driftYAtCapX(penguin.x, layout);
            for (let k = 0; k < 5 && spray.length < MAX_SNOW_SPRAY; k++) {
              spray.push({
                x: penguin.x + (Math.random() - 0.5) * 6,
                y: ly - 2,
                vx: -penguin.dir * (10 + Math.random() * 18) + (Math.random() - 0.5) * 14,
                vy: -(16 + Math.random() * 18),
                r: 0.9 + Math.random() * 1.1,
                life: 0,
                maxLife: 0.42 + Math.random() * 0.28,
                isSparkle: Math.random() < 0.4,
              });
            }
          }
        } else if (penguin.phase === "slide") {
          // Fast exhilarating glide with gentle deceleration at far end
          const eased = 1 - Math.pow(1 - u, 1.45);
          penguin.x = lerp(penguin.phaseStartX, penguin.phaseEndX, eased);
          penguin.sprayAcc += dt * (28 * (1 - u * 0.55));
          while (penguin.sprayAcc >= 1 && spray.length < MAX_SNOW_SPRAY) {
            penguin.sprayAcc -= 1;
            const sy = driftYAtCapX(penguin.x, layout);
            spray.push({
              x: penguin.x - penguin.dir * (6 + Math.random() * 4),
              y: sy - 1.5 - Math.random() * 2.5,
              vx: -penguin.dir * (14 + Math.random() * 24) + (Math.random() - 0.5) * 8,
              vy: -(14 + Math.random() * 22),
              r: 0.8 + Math.random() * 1.25,
              life: 0,
              maxLife: 0.42 + Math.random() * 0.34,
              isSparkle: Math.random() < 0.42,
            });
          }
          if (u >= 1) {
            penguin.phase = "pop_up";
            penguin.elapsed = 0;
            penguin.duration = 1.05;
          }
        } else if (penguin.phase === "pop_up") {
          if (u >= 1) {
            penguin.phase = "waddle_out";
            penguin.elapsed = 0;
            penguin.duration = 0.88;
            penguin.phaseStartX = penguin.x;
            penguin.phaseEndX = penguin.endX;
          }
        } else if (penguin.phase === "waddle_out") {
          penguin.x = lerp(penguin.phaseStartX, penguin.phaseEndX, easeInOutCubic(u));
          if (u >= 1) {
            penguin.phase = "idle";
            director.scheduleNext();
          }
        }
      }

      // Update Juggling Mini Snowman event
      if (juggleSnowman.active) {
        juggleSnowman.elapsed += dt;
        const total =
          juggleSnowman.enterDuration + juggleSnowman.lingerDuration + juggleSnowman.exitDuration;
        if (juggleSnowman.elapsed >= total) {
          juggleSnowman.active = false;
          director.scheduleNext();
        }
      }

      // Update Trotting Arctic Fox event
      if (arcticFox.phase !== "idle") {
        arcticFox.elapsed += dt;
        const u = clamp(arcticFox.elapsed / Math.max(0.01, arcticFox.duration), 0, 1);

        if (arcticFox.phase === "trot_in") {
          arcticFox.stridePhase += dt * 11.5;
          arcticFox.x = lerp(arcticFox.phaseStartX, arcticFox.phaseEndX, easeInOutCubic(u));
          if (u >= 1) {
            arcticFox.phase = "pause_perk";
            arcticFox.elapsed = 0;
            arcticFox.duration = 0.82;
          }
        } else if (arcticFox.phase === "pause_perk") {
          if (u >= 1) {
            arcticFox.phase = "pounce";
            arcticFox.elapsed = 0;
            arcticFox.duration = 0.64;
            arcticFox.phaseStartX = arcticFox.x;
            arcticFox.phaseEndX = clamp(
              arcticFox.x + arcticFox.dir * 18,
              layout.capPadX + layout.cornerRadius + 16,
              Math.max(
                layout.capPadX + layout.cornerRadius + 16,
                layout.capW - layout.capPadX - layout.cornerRadius - 16,
              ),
            );
            arcticFox.pounceSplashed = false;
          }
        } else if (arcticFox.phase === "pounce") {
          arcticFox.x = lerp(arcticFox.phaseStartX, arcticFox.phaseEndX, easeOutCubic(u));
          if (u >= 0.88 && !arcticFox.pounceSplashed) {
            arcticFox.pounceSplashed = true;
            const py = driftYAtCapX(arcticFox.x, layout);
            for (let k = 0; k < 7 && spray.length < MAX_SNOW_SPRAY; k++) {
              spray.push({
                x: arcticFox.x + arcticFox.dir * 4 + (Math.random() - 0.5) * 8,
                y: py - 1.5,
                vx: (Math.random() - 0.5) * 34 + arcticFox.dir * 8,
                vy: -(18 + Math.random() * 24),
                r: 0.9 + Math.random() * 1.2,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.32,
                isSparkle: Math.random() < 0.38,
              });
            }
          }
          if (u >= 1) {
            arcticFox.phase = "settle";
            arcticFox.elapsed = 0;
            arcticFox.duration = 0.52;
          }
        } else if (arcticFox.phase === "settle") {
          if (u >= 1) {
            arcticFox.phase = "bound_out";
            arcticFox.elapsed = 0;
            arcticFox.phaseStartX = arcticFox.x;
            arcticFox.phaseEndX = arcticFox.finalEndX;
            const outDist = Math.abs(arcticFox.finalEndX - arcticFox.x);
            arcticFox.duration = clamp(outDist / 86, 0.8, 2.8);
          }
        } else if (arcticFox.phase === "bound_out") {
          arcticFox.stridePhase += dt * 13.5;
          arcticFox.x = lerp(arcticFox.phaseStartX, arcticFox.phaseEndX, u);
          if (u >= 1) {
            arcticFox.phase = "idle";
            director.scheduleNext();
          }
        }
      }

      // Update Aurora Borealis Curtain event
      if (aurora.active) {
        aurora.elapsed += dt;
        if (aurora.elapsed >= aurora.duration) {
          aurora.active = false;
          director.scheduleNext();
        }
      }

      // Update Shy Peeking Yeti event
      if (yeti.phase !== "idle") {
        yeti.elapsed += dt;
        const u = clamp(yeti.elapsed / Math.max(0.01, yeti.duration), 0, 1);
        if (yeti.phase === "rise" && u >= 1) {
          yeti.phase = "look";
          yeti.elapsed = 0;
          yeti.duration = 2.4;
        } else if (yeti.phase === "look" && u >= 1) {
          yeti.phase = "wave";
          yeti.elapsed = 0;
          yeti.duration = 2.7;
        } else if (yeti.phase === "wave" && u >= 1) {
          yeti.phase = "duck";
          yeti.elapsed = 0;
          yeti.duration = 0.95;
        } else if (yeti.phase === "duck" && u >= 1) {
          yeti.phase = "idle";
          director.scheduleNext();
        }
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

      // Rare Aurora Borealis curtain rippling softly across the upper sky
      drawAuroraBorealis(ctx, layout, time, reducedMotion, isLight, alphaBoost);

      const dotFill = isLight ? "#7dd3fc" : "#f0f9ff";
      const crystalStroke = isLight ? "#0284c7" : "#e0f2fe";
      const coreFill = isLight ? "#38bdf8" : "#ffffff";

      ctx.save();
      ctx.lineCap = "round";

      for (const f of flakes) {
        const fade = verticalFade(f.y, layout.bgH);
        const a = clamp(f.alpha * fade * alphaBoost * (isLight ? 0.92 : 0.88), 0, 1);
        if (a <= 0.01) continue;

        if (f.isCrystal) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.strokeStyle = crystalStroke;
          ctx.lineWidth = f.r > 4 ? 0.95 : 0.78;
          ctx.globalAlpha = a;
          drawSnowflakeCrystal(ctx, f.r);
          ctx.restore();
        } else {
          ctx.fillStyle = f.depth > 0.65 ? coreFill : dotFill;
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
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

      // Far moonlit alpine snow ridge
      const farGrad = ctx.createLinearGradient(0, bgH - 46, 0, bgH);
      if (isLight) {
        farGrad.addColorStop(0, `rgba(147, 197, 253, ${clamp(0.45 * alphaBoost, 0, 1)})`);
        farGrad.addColorStop(1, `rgba(186, 230, 253, ${clamp(0.65 * alphaBoost, 0, 1)})`);
      } else {
        farGrad.addColorStop(0, `rgba(148, 189, 226, ${clamp(0.22 * alphaBoost, 0, 1)})`);
        farGrad.addColorStop(1, `rgba(96, 145, 194, ${clamp(0.34 * alphaBoost, 0, 1)})`);
      }
      ctx.fillStyle = farGrad;
      ctx.beginPath();
      ctx.moveTo(0, bgH);
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const x = u * bgW;
        const sideLift = (1 - smoothstep(0, 0.24, u)) * 18 + smoothstep(0.76, 1, u) * 20;
        const y =
          bgH -
          (15 +
            sideLift +
            Math.sin(u * Math.PI * 2.6 + 0.5) * 6.5 +
            Math.cos(u * Math.PI * 5.2) * 2.8);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(bgW, bgH);
      ctx.closePath();
      ctx.fill();

      // Layered alpine pine trees on left & right side margins (misty distant + crisp foreground)
      const distantPineAlpha = clamp((isLight ? 0.44 : 0.38) * alphaBoost, 0, 1);
      const pineAlpha = clamp(0.88 * alphaBoost, 0, 1);
      if (leftW >= 30) {
        const scale = clamp(leftW / 100, 0.58, 1.08);
        // Subtle misty distant background pine silhouettes
        if (leftW >= 42) {
          const distantSpecs: readonly [number, number, number][] = [
            [0.12, 48, 24],
            [0.42, 58, 28],
            [0.72, 42, 21],
          ];
          const distantCount = leftW >= 86 ? 3 : 2;
          for (let i = 0; i < distantCount; i++) {
            const spec = distantSpecs[i];
            if (!spec) continue;
            const [frac, h, w] = spec;
            const px = clamp(leftW * frac, 10, leftW - 8);
            const baseY = bgH - (20 + (1 - frac) * 11);
            drawDistantAlpinePine(ctx, px, baseY, h * scale, w * scale, isLight, distantPineAlpha);
          }
        }

        // Crisp foreground snow-dusted pines with varied alpine heights
        const count = leftW >= 95 ? 3 : leftW >= 58 ? 2 : 1;
        const specs: readonly [number, number, number][] = [
          [0.24, 62, 31],
          [0.57, 45, 23],
          [0.82, 31, 17],
        ];
        for (let i = 0; i < count; i++) {
          const spec = specs[i];
          if (!spec) continue;
          const [frac, h, w] = spec;
          const px = clamp(leftW * frac, 14, leftW - 10);
          const baseY = bgH - (14 + (1 - frac) * 9);
          drawEvergreenPine(ctx, px, baseY, h * scale, w * scale, isLight, pineAlpha);
        }
      }

      if (rightW >= 30) {
        const scale = clamp(rightW / 100, 0.58, 1.08);
        // Subtle misty distant background pine silhouettes
        if (rightW >= 42) {
          const distantSpecs: readonly [number, number, number][] = [
            [0.88, 50, 25],
            [0.58, 60, 29],
            [0.28, 43, 21],
          ];
          const distantCount = rightW >= 86 ? 3 : 2;
          for (let i = 0; i < distantCount; i++) {
            const spec = distantSpecs[i];
            if (!spec) continue;
            const [frac, h, w] = spec;
            const px = clamp(rightX + rightW * frac, rightX + 8, bgW - 10);
            const baseY = bgH - (20 + frac * 11);
            drawDistantAlpinePine(ctx, px, baseY, h * scale, w * scale, isLight, distantPineAlpha);
          }
        }

        // Crisp foreground snow-dusted pines with varied alpine heights
        const count = rightW >= 95 ? 3 : rightW >= 58 ? 2 : 1;
        const specs: readonly [number, number, number][] = [
          [0.77, 64, 32],
          [0.46, 47, 24],
          [0.2, 32, 18],
        ];
        for (let i = 0; i < count; i++) {
          const spec = specs[i];
          if (!spec) continue;
          const [frac, h, w] = spec;
          const px = clamp(rightX + rightW * frac, rightX + 10, bgW - 14);
          const baseY = bgH - (14 + frac * 9);
          drawEvergreenPine(ctx, px, baseY, h * scale, w * scale, isLight, pineAlpha);
        }
      }

      // Cozy miniature snowman tucked gently on a side snowdrift
      if (rightW >= 62) {
        const smX = rightX + Math.min(rightW * 0.32, 38);
        const smY = bgH - 13;
        drawMiniSnowman(
          ctx,
          smX,
          smY,
          0.92,
          time,
          reducedMotion,
          isLight,
          clamp(0.95 * alphaBoost, 0, 1),
        );
      } else if (leftW >= 62) {
        const smX = leftW - Math.min(leftW * 0.32, 38);
        const smY = bgH - 13;
        drawMiniSnowman(
          ctx,
          smX,
          smY,
          0.92,
          time,
          reducedMotion,
          isLight,
          clamp(0.95 * alphaBoost, 0, 1),
        );
      }

      // Foreground rolling snowdrift incorporating accumulated groundDrift
      const foreGrad = ctx.createLinearGradient(0, bgH - 34, 0, bgH);
      if (isLight) {
        foreGrad.addColorStop(0, `rgba(224, 242, 254, ${clamp(0.88 * alphaBoost, 0, 1)})`);
        foreGrad.addColorStop(1, `rgba(186, 230, 253, ${clamp(0.95 * alphaBoost, 0, 1)})`);
      } else {
        foreGrad.addColorStop(0, `rgba(226, 240, 255, ${clamp(0.76 * alphaBoost, 0, 1)})`);
        foreGrad.addColorStop(1, `rgba(147, 197, 253, ${clamp(0.55 * alphaBoost, 0, 1)})`);
      }

      ctx.fillStyle = foreGrad;
      ctx.beginPath();
      ctx.moveTo(0, bgH);
      for (let i = 0; i < GROUND_BINS; i++) {
        const u = i / (GROUND_BINS - 1);
        const x = u * bgW;
        const sideLift = (1 - smoothstep(0, 0.2, u)) * 12 + smoothstep(0.8, 1, u) * 13;
        const accum = groundDrift[i] ?? 0;
        const h = 8.5 + sideLift + Math.sin(u * Math.PI * 3.4 + 1.1) * 3.6 + accum;
        ctx.lineTo(x, bgH - h);
      }
      ctx.lineTo(bgW, bgH);
      ctx.closePath();
      ctx.fill();

      // Crisp moonlit ridge highlight along foreground snow crest
      ctx.strokeStyle = isLight
        ? `rgba(56, 189, 248, ${clamp(0.55 * alphaBoost, 0, 1)})`
        : `rgba(255, 255, 255, ${clamp(0.72 * alphaBoost, 0, 1)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < GROUND_BINS; i++) {
        const u = i / (GROUND_BINS - 1);
        const x = u * bgW;
        const sideLift = (1 - smoothstep(0, 0.2, u)) * 12 + smoothstep(0.8, 1, u) * 13;
        const accum = groundDrift[i] ?? 0;
        const y = bgH - (8.5 + sideLift + Math.sin(u * Math.PI * 3.4 + 1.1) * 3.6 + accum);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Subtle twinkling snow-crust diamond glints
      ctx.fillStyle = isLight ? "#0284c7" : "#ffffff";
      for (let g = 0; g < 12; g++) {
        const u = 0.04 + hash01(g * 17.3 + 5.1) * 0.92;
        const gx = u * bgW;
        const gy = bgH - (3 + hash01(g * 29.1 + 1.7) * 14);
        const twinkle = reducedMotion
          ? 0.55
          : Math.pow(0.5 + 0.5 * Math.sin(time * (1.8 + hash01(g * 7.1) * 1.6) + g * 2.1), 3);
        const a = clamp(twinkle * 0.8 * alphaBoost, 0, 1);
        if (a <= 0.04) continue;
        ctx.globalAlpha = a;
        drawSparkleStar(ctx, gx, gy, 2.2 + hash01(g * 11.3) * 1.6, 0);
      }

      ctx.restore();
    },

    drawCap(ctx, state) {
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      const { capW, capPadX, capTopY, cornerRadius } = layout;
      if (capW <= 0) return;

      const leftEdge = capPadX + 2;
      const rightEdge = capW - capPadX - 2;
      const span = Math.max(1, rightEdge - leftEdge);
      const leftCx = capPadX + cornerRadius;
      const rightCx = capW - capPadX - cornerRadius;

      // Dense sample X coordinates on both 16px rounded shoulders so the snowbank curves smoothly with zero cliff
      const sampleXs: number[] = [];
      const shoulderSegs = 10;
      for (let i = 0; i < shoulderSegs; i++) {
        sampleXs.push(lerp(leftEdge, leftCx, i / shoulderSegs));
      }
      const flatSamples = Math.max(24, DRIFT_BINS - 20);
      for (let i = 0; i <= flatSamples; i++) {
        sampleXs.push(lerp(leftCx, rightCx, i / flatSamples));
      }
      for (let i = 1; i <= shoulderSegs; i++) {
        sampleXs.push(lerp(rightCx, rightEdge, i / shoulderSegs));
      }

      ctx.save();

      // Peeking characters emerging cleanly from behind the composer rim & snowbank
      drawJugglingSnowman(ctx, layout, time, reducedMotion, isLight, alphaBoost);
      drawShyYeti(ctx, layout, time, reducedMotion, isLight, alphaBoost);

      // Delicate translucent crystalline icicles hanging sparingly beneath the snow lip (y = 42..50.5 max)
      const flatLeft = leftCx + 6;
      const flatRight = rightCx - 6;
      if (flatRight > flatLeft + 20) {
        for (const ic of icicles) {
          const ix = lerp(flatLeft, flatRight, ic.u);
          const halfW = ic.width * 0.5;
          const topY = capTopY + 0.5;
          const tipY = topY + ic.len;
          const shimmer = reducedMotion ? 0.55 : 0.45 + 0.55 * Math.sin(time * 2.1 + ic.phase);

          const icGrad = ctx.createLinearGradient(ix, topY, ix, tipY);
          if (isLight) {
            icGrad.addColorStop(0, `rgba(125, 211, 252, ${clamp(0.84 * alphaBoost, 0, 1)})`);
            icGrad.addColorStop(0.55, `rgba(186, 230, 253, ${clamp(0.62 * alphaBoost, 0, 1)})`);
            icGrad.addColorStop(1, `rgba(56, 189, 248, ${clamp(0.24 * alphaBoost, 0, 1)})`);
          } else {
            icGrad.addColorStop(0, `rgba(240, 249, 255, ${clamp(0.84 * alphaBoost, 0, 1)})`);
            icGrad.addColorStop(0.55, `rgba(186, 230, 253, ${clamp(0.56 * alphaBoost, 0, 1)})`);
            icGrad.addColorStop(1, `rgba(147, 197, 253, ${clamp(0.18 * alphaBoost, 0, 1)})`);
          }

          ctx.fillStyle = icGrad;
          ctx.beginPath();
          ctx.moveTo(ix - halfW, topY);
          ctx.lineTo(ix + halfW, topY);
          ctx.quadraticCurveTo(ix + halfW * 0.35, lerp(topY, tipY, 0.58), ix, tipY);
          ctx.quadraticCurveTo(ix - halfW * 0.35, lerp(topY, tipY, 0.58), ix - halfW, topY);
          ctx.closePath();
          ctx.fill();

          // Bright crystalline rim glint along leading edge
          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = clamp((0.45 + shimmer * 0.48) * alphaBoost, 0, 1);
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(ix - halfW * 0.45, topY + 0.5);
          ctx.lineTo(ix - halfW * 0.08, topY + ic.len * 0.78);
          ctx.stroke();

          if (ic.len >= 6.4) {
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = clamp((0.38 + shimmer * 0.55) * alphaBoost, 0, 1);
            ctx.beginPath();
            ctx.arc(ix, topY + ic.len * 0.86, 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      // Accumulating lush shaded snowbank hugging flat top & tapering smoothly onto BOTH rounded shoulders
      const snowGrad = ctx.createLinearGradient(0, capTopY - 15, 0, capTopY + 7);
      if (isLight) {
        snowGrad.addColorStop(0, `rgba(255, 255, 255, ${clamp(0.96 * alphaBoost, 0, 1)})`);
        snowGrad.addColorStop(0.68, `rgba(224, 242, 254, ${clamp(0.94 * alphaBoost, 0, 1)})`);
        snowGrad.addColorStop(1, `rgba(147, 197, 253, ${clamp(0.72 * alphaBoost, 0, 1)})`);
      } else {
        snowGrad.addColorStop(0, `rgba(255, 255, 255, ${clamp(0.94 * alphaBoost, 0, 1)})`);
        snowGrad.addColorStop(0.72, `rgba(224, 242, 254, ${clamp(0.88 * alphaBoost, 0, 1)})`);
        snowGrad.addColorStop(1, `rgba(147, 197, 253, ${clamp(0.58 * alphaBoost, 0, 1)})`);
      }

      ctx.fillStyle = snowGrad;
      ctx.beginPath();
      for (let i = 0; i < sampleXs.length; i++) {
        const x = sampleXs[i] ?? leftEdge;
        const u = clamp((x - leftEdge) / span, 0, 1);
        const baseY = composerTopYAtX(x, layout);
        const taper = snowShoulderTaperAtX(x, layout);
        const h = sampleDrift(snowDrift, u) * taper;
        const y = baseY - h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      // Trace underside lip slightly below composer contour for a natural draped edge tapering to 0 at shoulder ends
      for (let i = sampleXs.length - 1; i >= 0; i--) {
        const x = sampleXs[i] ?? leftEdge;
        const u = clamp((x - leftEdge) / span, 0, 1);
        const baseY = composerTopYAtX(x, layout);
        const lipTaper = snowShoulderTaperAtX(x, layout);
        const lipWave = (1.6 + Math.sin(u * Math.PI * 11 + 0.4) * 0.65) * lipTaper;
        ctx.lineTo(x, baseY + lipWave);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle icy-blue underside shadow along snowbank lip
      ctx.strokeStyle = isLight
        ? `rgba(56, 152, 214, ${clamp(0.45 * alphaBoost, 0, 1)})`
        : `rgba(125, 211, 252, ${clamp(0.32 * alphaBoost, 0, 1)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i < sampleXs.length; i++) {
        const x = sampleXs[i] ?? leftEdge;
        const u = clamp((x - leftEdge) / span, 0, 1);
        const baseY = composerTopYAtX(x, layout);
        const lipTaper = snowShoulderTaperAtX(x, layout);
        const lipWave = (1.6 + Math.sin(u * Math.PI * 11 + 0.4) * 0.65) * lipTaper;
        if (i === 0) ctx.moveTo(x, baseY + lipWave);
        else ctx.lineTo(x, baseY + lipWave);
      }
      ctx.stroke();

      // Crisp bright highlight along snowbank top crest
      ctx.strokeStyle = isLight
        ? `rgba(56, 189, 248, ${clamp(0.48 * alphaBoost, 0, 1)})`
        : `rgba(255, 255, 255, ${clamp(0.85 * alphaBoost, 0, 1)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < sampleXs.length; i++) {
        const x = sampleXs[i] ?? leftEdge;
        const u = clamp((x - leftEdge) / span, 0, 1);
        const baseY = composerTopYAtX(x, layout);
        const taper = snowShoulderTaperAtX(x, layout);
        const y = baseY - sampleDrift(snowDrift, u) * taper;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Exhaust smoke rings rising behind snowplow
      for (const s of smoke) {
        const progress = s.life / s.maxLife;
        const a = clamp((1 - progress) * 0.36 * alphaBoost, 0, 1);
        if (a <= 0.01) continue;
        ctx.strokeStyle = isLight ? "#64748b" : "#cbd5e1";
        ctx.globalAlpha = a;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Mini snowplow bulldozer cameo
      drawSnowplow(ctx, layout, time, reducedMotion, isLight, alphaBoost);

      // Sparkling crisp white snow spray arcing cleanly off the plow blade
      for (const p of spray) {
        const progress = p.life / p.maxLife;
        const a = clamp((1 - progress) * 0.96 * alphaBoost, 0, 1);
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        if (p.isSparkle) {
          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, p.x, p.y, p.r * 1.85, progress * 2.2);
        } else {
          ctx.fillStyle = isLight ? "#f0f9ff" : "#ffffff";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Curious Winter Robin, Belly-Sliding Penguin & Trotting Arctic Fox cameos
      drawRobin(ctx, time, isLight, alphaBoost);
      drawPenguin(ctx, layout, time, reducedMotion, isLight, alphaBoost);
      drawArcticFox(ctx, layout, time, reducedMotion, isLight, alphaBoost);
      bonusPack.drawCap(ctx, state);

      ctx.restore();
    },

    drawCorners(ctx, state) {
      const { layout, isLight, alphaBoost } = state;
      const { corW, corH } = layout;
      if (corW <= 0 || corH <= 0) return;

      const size = clamp(Math.min(corW, corH) * 0.34, 34, 62);
      drawFrostCorner(ctx, 0, corH, 1, -1, size, 11.4, isLight, alphaBoost);
      drawFrostCorner(ctx, corW, corH, -1, -1, size, 27.9, isLight, alphaBoost);
      drawFrostCorner(ctx, corW, 0, -1, 1, size * 0.72, 43.2, isLight, alphaBoost * 0.68);
    },
  };
}
