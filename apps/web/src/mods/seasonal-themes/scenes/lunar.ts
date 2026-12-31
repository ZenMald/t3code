import {
  clamp,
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
  type EventDirector,
  type WeightedEventEntry,
} from "../drawUtils";
import type { SceneInitContext, SceneLayout, ThemeScene } from "../types";
import {
  createLunarBonusPack,
  LUNAR_BONUS_EVENTS,
  type LunarBonusEventId,
} from "./events/lunarEvents";

interface LunarParticle {
  kind: "lantern" | "goldDust";
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  phase: number;
  flickerPhase: number;
  alpha: number;
}

interface DragonCameo {
  readonly kind: "dragon";
  progress: number;
  duration: number;
  dir: 1 | -1;
  startX: number;
  endX: number;
  baseY: number;
  ampY: number;
  waveFreq: number;
}

interface HongbaoItem {
  offsetX: number;
  offsetY: number;
  swayPhase: number;
  scale: number;
}

interface HongbaoCameo {
  readonly kind: "hongbao";
  progress: number;
  duration: number;
  baseX: number;
  startY: number;
  endY: number;
  envelopes: readonly HongbaoItem[];
}

interface CrackleSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface CracklerCameo {
  readonly kind: "cracklers";
  elapsed: number;
  duration: number;
  popIndex: number;
  nextPopAt: number;
  baseX: number;
  baseY: number;
  sparks: CrackleSpark[];
}

interface LionSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface DancingLionCameo {
  readonly kind: "dancingLion";
  progress: number;
  duration: number;
  dir: 1 | -1;
  pauseFrac: number;
  burstStage: number;
  sparkles: LionSparkle[];
}

interface KoiDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gold: boolean;
}

interface LeapingKoiCameo {
  readonly kind: "leapingKoi";
  progress: number;
  duration: number;
  startX: number;
  endX: number;
  baseY: number;
  leapHeight: number;
  dir: 1 | -1;
  emitTimer: number;
  droplets: KoiDroplet[];
}

interface SilkFanSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface SilkFanCameo {
  readonly kind: "silkFan";
  progress: number;
  duration: number;
  x: number;
  y: number;
  radius: number;
  tilt: number;
  emitTimer: number;
  sparkles: SilkFanSparkle[];
}

interface PhoenixEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface GoldenPhoenixCameo {
  readonly kind: "goldenPhoenix";
  progress: number;
  duration: number;
  dir: 1 | -1;
  startX: number;
  endX: number;
  baseY: number;
  ampY: number;
  wingPhase: number;
  emitTimer: number;
  embers: PhoenixEmber[];
}

type LunarCameo =
  | DragonCameo
  | HongbaoCameo
  | CracklerCameo
  | DancingLionCameo
  | LeapingKoiCameo
  | SilkFanCameo
  | GoldenPhoenixCameo;

type LunarCoreEventId =
  | "dragon"
  | "hongbao"
  | "firecrackers"
  | "dancing_lion"
  | "leaping_koi"
  | "silk_fan"
  | "golden_phoenix";

type LunarEventId = LunarCoreEventId | LunarBonusEventId;

const LUNAR_EVENTS: readonly WeightedEventEntry<LunarEventId>[] = [
  { id: "dragon", rarity: "common" },
  { id: "hongbao", rarity: "common" },
  { id: "firecrackers", rarity: "common" },
  { id: "dancing_lion", rarity: "uncommon" },
  { id: "leaping_koi", rarity: "uncommon" },
  { id: "silk_fan", rarity: "rare" },
  { id: "golden_phoenix", rarity: "mythic" },
  ...LUNAR_BONUS_EVENTS,
] as const;

function drawKongmingLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flicker: number,
  alpha: number,
  isLight: boolean,
): void {
  const wTop = size * 1.0;
  const wBot = size * 0.62;
  const h = size * 1.54;

  ctx.save();
  ctx.translate(x, y);

  drawSoftGlow(
    ctx,
    0,
    -h * 0.06,
    size * 0.78,
    size * (2.9 + flicker * 0.35),
    isLight ? "#f59e0b" : "#fbbf24",
    alpha * (isLight ? 0.28 : 0.46),
  );

  // Translucent warm amber-crimson paper dome
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.72, 0, h * 0.52);
  bodyGrad.addColorStop(0, isLight ? "#dc2626" : "#ef4444");
  bodyGrad.addColorStop(0.45, isLight ? "#f97316" : "#fb923c");
  bodyGrad.addColorStop(0.82, isLight ? "#fbbf24" : "#fde047");
  bodyGrad.addColorStop(1, "#fffbeb");

  ctx.globalAlpha = alpha * 0.96;
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-wBot, h * 0.45);
  ctx.quadraticCurveTo(-wTop * 1.08, -h * 0.12, -wTop * 0.74, -h * 0.62);
  ctx.quadraticCurveTo(0, -h * 0.84, wTop * 0.74, -h * 0.62);
  ctx.quadraticCurveTo(wTop * 1.08, -h * 0.12, wBot, h * 0.45);
  ctx.closePath();
  ctx.fill();

  // Crisp dark bamboo ribs for paper-lantern structure
  ctx.strokeStyle = isLight ? "rgba(127, 29, 29, 0.44)" : "rgba(124, 45, 18, 0.56)";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-wBot * 0.48, h * 0.44);
  ctx.quadraticCurveTo(-wTop * 0.46, -h * 0.12, -wTop * 0.32, -h * 0.68);
  ctx.moveTo(0, h * 0.44);
  ctx.lineTo(0, -h * 0.72);
  ctx.moveTo(wBot * 0.48, h * 0.44);
  ctx.quadraticCurveTo(wTop * 0.46, -h * 0.12, wTop * 0.32, -h * 0.68);
  ctx.stroke();

  // Crisp silhouette outline so the dome glows cleanly against dark skies
  ctx.strokeStyle = isLight ? "rgba(153, 27, 27, 0.32)" : "rgba(254, 215, 170, 0.32)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-wBot, h * 0.45);
  ctx.quadraticCurveTo(-wTop * 1.08, -h * 0.12, -wTop * 0.74, -h * 0.62);
  ctx.quadraticCurveTo(0, -h * 0.84, wTop * 0.74, -h * 0.62);
  ctx.quadraticCurveTo(wTop * 1.08, -h * 0.12, wBot, h * 0.45);
  ctx.stroke();

  // Dark bottom bamboo collar
  ctx.fillStyle = isLight ? "rgba(69, 26, 3, 0.78)" : "rgba(67, 20, 7, 0.88)";
  ctx.beginPath();
  ctx.ellipse(0, h * 0.45, wBot, size * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright flickering golden inner flame core
  const flameR = size * (0.31 + flicker * 0.08);
  drawSoftGlow(ctx, 0, h * 0.28, flameR * 0.75, flameR * 2.2, "#fde047", alpha * 0.65);
  ctx.fillStyle = "#fffbeb";
  ctx.globalAlpha = alpha * (0.9 + flicker * 0.1);
  ctx.beginPath();
  ctx.arc(0, h * 0.3, flameR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGoldenDragon(
  ctx: CanvasRenderingContext2D,
  cameo: DragonCameo,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const { progress, dir, startX, endX, baseY, ampY, waveFreq } = cameo;
  const segCount = 25;
  const segSpacing = 6.2;
  const bodySpan = (segCount - 1) * segSpacing;
  const waveK = (Math.PI * 2 * waveFreq) / bodySpan;
  const swimPhase = time * 4.4;

  const headX = lerp(startX, endX, progress);
  const flightBaseY = baseY + Math.sin(progress * Math.PI * 2.1) * (ampY * 0.55);

  // Uniform arc-length sampling along the sinuous S-curve so segments never gap on steep bends
  const segs: Array<{ x: number; y: number; r: number }> = [];
  let horizDist = 0;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const localAmp = ampY * lerp(0.88, 1.12, t);
    const theta = horizDist * waveK - swimPhase;
    const x = headX - dir * horizDist;
    const y = flightBaseY + Math.sin(theta) * localAmp;
    const radius = i === 0 ? 6.6 : lerp(6.8, 1.6, Math.pow(t, 0.85));
    segs.push({ x, y, r: radius });

    const slope = Math.cos(theta) * localAmp * waveK;
    horizDist += segSpacing / Math.hypot(1, slope);
  }

  const head = segs[0];
  const neck = segs[1];
  if (!head || !neck) return;

  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);

  ctx.save();

  // 1. Luminous golden pearl hovering ~18px ahead of the dragon's open snout
  const pearlDist = 18.5;
  const pearlX = head.x + Math.cos(headAngle) * pearlDist;
  const pearlY = head.y + Math.sin(headAngle) * pearlDist * 0.72 + Math.sin(time * 4.6) * 2.4;
  const pearlPulse = 0.88 + Math.sin(time * 5.2) * 0.12;
  drawSoftGlow(
    ctx,
    pearlX,
    pearlY,
    4.6 * pearlPulse,
    20 * pearlPulse,
    "#fde047",
    alpha * (isLight ? 0.52 : 0.68),
  );
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(pearlX, pearlY, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fef08a";
  drawSparkleStar(ctx, pearlX, pearlY, 6.6 * pearlPulse, time * 1.4);

  // 2. Soft continuous golden aura tracing the entire S-curve spine
  ctx.save();
  ctx.globalAlpha = alpha * (isLight ? 0.14 : 0.22);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (!s) continue;
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Continuous flowing crimson-and-gold translucent dorsal silk ribbon along the upper curve
  const dorsalOuter: Array<{ x: number; y: number }> = [];
  const dorsalInner: Array<{ x: number; y: number }> = [];
  for (let i = 1; i < segs.length; i++) {
    const seg = segs[i];
    const prev = segs[i - 1];
    if (!seg || !prev) continue;
    const t = i / (segs.length - 1);
    const tx = prev.x - seg.x;
    const ty = prev.y - seg.y;
    const len = Math.hypot(tx, ty) || 1;
    // Choose the upward-facing normal so the silk mane ribbon drapes along the upper back
    let nx = -ty / len;
    let ny = tx / len;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const flutter = Math.sin(i * 0.55 - time * 5.8) * 1.8;
    const ribbonH = lerp(6.8, 2.2, t) + flutter;
    dorsalInner.push({ x: seg.x + nx * (seg.r * 0.55), y: seg.y + ny * (seg.r * 0.55) });
    dorsalOuter.push({
      x: seg.x + nx * (seg.r * 0.65 + ribbonH),
      y: seg.y + ny * (seg.r * 0.65 + ribbonH),
    });
  }

  if (dorsalOuter.length >= 2) {
    ctx.save();
    ctx.globalAlpha = alpha * (isLight ? 0.52 : 0.62);
    ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
    ctx.beginPath();
    const firstOut = dorsalOuter[0];
    if (firstOut) ctx.moveTo(firstOut.x, firstOut.y);
    for (let i = 1; i < dorsalOuter.length; i++) {
      const p = dorsalOuter[i];
      if (p) ctx.lineTo(p.x, p.y);
    }
    for (let i = dorsalInner.length - 1; i >= 0; i--) {
      const p = dorsalInner[i];
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();

    // Shimmering translucent gold crest highlight along the dorsal silk edge
    ctx.globalAlpha = alpha * 0.78;
    ctx.strokeStyle = isLight ? "#f59e0b" : "#fde047";
    ctx.lineWidth = 1.45;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < dorsalOuter.length; i++) {
      const p = dorsalOuter[i];
      if (!p) continue;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 4. Flowing crimson-gold silk tail plume behind final segment
  const tail = segs[segCount - 1];
  const beforeTail = segs[segCount - 2];
  if (tail && beforeTail) {
    const tailAngle = Math.atan2(tail.y - beforeTail.y, tail.x - beforeTail.x);
    const tailWhip = Math.sin(time * 5.4) * 2.2;
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(tailAngle);
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(9, -6.5 + tailWhip * 0.4, 19, -3.5 + tailWhip);
    ctx.quadraticCurveTo(11, 0.5, 17.5, 4.8 + tailWhip * 0.7);
    ctx.quadraticCurveTo(7, 4.5, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.quadraticCurveTo(8, -2.8 + tailWhip * 0.3, 14.5, -0.8 + tailWhip * 0.6);
    ctx.quadraticCurveTo(8, 2.2, 1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. Smooth overlapping silk-and-gold body segments drawn tail -> head
  for (let i = segCount - 1; i >= 1; i--) {
    const seg = segs[i];
    const prev = segs[i - 1];
    if (!seg || !prev) continue;
    const angle = Math.atan2(prev.y - seg.y, prev.x - seg.x);

    ctx.save();
    ctx.translate(seg.x, seg.y);
    ctx.rotate(angle);
    if (dir === -1) {
      ctx.scale(1, -1);
    }
    ctx.globalAlpha = alpha * 0.96;

    // Tucked golden claw legs at shoulder & hip
    if (i === 6 || i === 15) {
      const legWave = Math.sin(time * 4.4 + i) * 1.8;
      ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
      ctx.lineWidth = 1.35;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, seg.r * 0.55);
      ctx.quadraticCurveTo(-3.2, seg.r + 4.5, -5.8, seg.r + 5.2 + legWave);
      ctx.stroke();
    }

    // Crimson-vermilion silk body core
    ctx.fillStyle = isLight ? "#b91c1c" : "#dc2626";
    ctx.beginPath();
    ctx.ellipse(0, 0, seg.r * 1.28, seg.r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Burnished gold underbelly shimmer
    ctx.fillStyle = isLight ? "#f59e0b" : "#fcd34d";
    ctx.beginPath();
    ctx.ellipse(0, seg.r * 0.38, seg.r * 0.98, seg.r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smooth overlapping golden scale crescent
    ctx.strokeStyle = isLight ? "#fde68a" : "#fef08a";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(seg.r * 0.16, -seg.r * 0.04, seg.r * 0.56, -1.05, 1.05);
    ctx.stroke();

    ctx.restore();
  }

  // 6. Sculpted horned imperial dragon head with open snout & trailing whiskers
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  if (dir === -1) {
    ctx.scale(1, -1);
  }
  ctx.globalAlpha = alpha;

  // Flowing crimson-gold mane ruff sweeping back around neck
  ctx.fillStyle = isLight ? "#991b1b" : "#ef4444";
  for (let m = -2; m <= 2; m++) {
    ctx.beginPath();
    ctx.ellipse(-4.5, m * 2.7, 5.4, 2.2, m * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2, -4.5);
  ctx.quadraticCurveTo(-7.5, -6.2, -10.5, -3.5);
  ctx.moveTo(-2, 4.2);
  ctx.quadraticCurveTo(-7.2, 5.8, -10, 3.2);
  ctx.stroke();

  // Swept-back branched golden antler horns
  ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1, -4.6);
  ctx.quadraticCurveTo(-7.5, -12.5, -14.5, -11.2);
  ctx.moveTo(-8, -9.8);
  ctx.lineTo(-10.2, -14.2);
  ctx.stroke();

  // Sculpted expressive open snout & lower jaw
  ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
  ctx.beginPath();
  ctx.moveTo(-5.5, -5.6);
  ctx.quadraticCurveTo(2.5, -6.8, 12.2, -3.6);
  ctx.quadraticCurveTo(14.2, -2.0, 11.4, -0.2);
  ctx.lineTo(4.2, 0.8);
  ctx.lineTo(10.4, 3.6);
  ctx.quadraticCurveTo(3.5, 6.2, -5.5, 4.8);
  ctx.closePath();
  ctx.fill();

  // Warm golden glow inside open mouth
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.moveTo(4.6, 0.6);
  ctx.lineTo(9.8, -0.3);
  ctx.lineTo(8.8, 2.4);
  ctx.closePath();
  ctx.fill();

  // Golden snout bridge & upturned imperial nose crest
  ctx.fillStyle = "#fcd34d";
  ctx.beginPath();
  ctx.ellipse(4.8, -3.4, 5.6, 1.85, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Bright golden eye with crisp pupil
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.arc(2.6, -2.0, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(2.2, -2.4, 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.arc(3.1, -1.9, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Two long graceful curling golden whiskers trailing far behind the snout
  const whiskWave = Math.sin(time * 5.6) * 3.0;
  ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(10.2, -1.8);
  ctx.bezierCurveTo(16, -8 + whiskWave, 4, -17 - whiskWave, -12, -13 + whiskWave * 0.8);
  ctx.moveTo(9.2, 1.8);
  ctx.bezierCurveTo(15, 7 - whiskWave, 3, 15 + whiskWave, -13, 11 - whiskWave * 0.8);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawHongbaoEnvelope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tilt: number,
  alpha: number,
  isLight: boolean,
): void {
  const w = 13 * scale;
  const h = 18.5 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  drawSoftGlow(ctx, 0, 0, 6 * scale, 16 * scale, "#f59e0b", alpha * 0.24);

  ctx.globalAlpha = alpha;
  ctx.fillStyle = isLight ? "#dc2626" : "#e11d2a";
  ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 1.8);
  ctx.fill();
  ctx.stroke();

  // Curved golden top flap
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5 + 0.8, -h * 0.22);
  ctx.quadraticCurveTo(0, h * 0.04, w * 0.5 - 0.8, -h * 0.22);
  ctx.stroke();

  // Centered gold diamond emblem
  const d = 3.4 * scale;
  ctx.fillStyle = "#fcd34d";
  ctx.beginPath();
  ctx.moveTo(0, -d + 1.5);
  ctx.lineTo(d, 1.5);
  ctx.lineTo(0, d + 1.5);
  ctx.lineTo(-d, 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.arc(0, 1.5, 1.1 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPalaceLantern(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  scale: number,
  sway: number,
  flicker: number,
  alpha: number,
  isLight: boolean,
): void {
  const cordLen = 2.6 * scale;
  const rx = 5.6 * scale;
  const ry = 6.2 * scale;
  const bodyCy = cordLen + ry;

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(sway);

  // Soft warm glow around silk lantern
  drawSoftGlow(
    ctx,
    0,
    bodyCy,
    rx * 0.75,
    rx * (2.6 + flicker * 0.28),
    "#fb923c",
    alpha * (isLight ? 0.22 : 0.34),
  );

  // Gold hanging cord
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, cordLen);
  ctx.stroke();

  // Plump ribbed crimson silk lantern body
  const bodyGrad = ctx.createRadialGradient(0, bodyCy, 1, 0, bodyCy, ry * 1.15);
  bodyGrad.addColorStop(0, "#fef08a");
  bodyGrad.addColorStop(0.42, "#ef4444");
  bodyGrad.addColorStop(1, "#991b1b");

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, bodyCy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved gold meridian silk ribs
  ctx.strokeStyle = isLight ? "rgba(253, 224, 71, 0.72)" : "rgba(254, 240, 138, 0.65)";
  ctx.lineWidth = 0.75;
  for (const ribScale of [-0.52, 0, 0.52] as const) {
    ctx.beginPath();
    ctx.ellipse(0, bodyCy, Math.abs(rx * ribScale) || 0.6, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gold top & bottom collars
  ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
  ctx.fillRect(-rx * 0.48, cordLen - 1.2, rx * 0.96, 2.4 * scale);
  ctx.fillRect(-rx * 0.44, bodyCy + ry - 1.2, rx * 0.88, 2.2 * scale);

  // Swinging gold silk tassel + tiny bead
  const tasselTop = bodyCy + ry + 1.2 * scale;
  ctx.save();
  ctx.translate(0, tasselTop);
  ctx.rotate(sway * 0.65);

  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(0, 1.2, 1.45 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
  ctx.lineWidth = 0.9;
  for (const tx of [-1.4, 0, 1.4] as const) {
    ctx.beginPath();
    ctx.moveTo(0, 2.0);
    ctx.lineTo(tx * scale, (5.2 + (tx === 0 ? 1.1 : 0)) * scale);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawAuspiciousCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.fillStyle = isLight ? "rgba(217, 119, 6, 0.16)" : "rgba(253, 224, 71, 0.13)";
  ctx.strokeStyle = isLight ? "rgba(180, 83, 9, 0.44)" : "rgba(252, 211, 77, 0.42)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-18, 3);
  ctx.quadraticCurveTo(-20, -4, -12, -4);
  ctx.quadraticCurveTo(-10, -10, -2, -9);
  ctx.quadraticCurveTo(5, -12, 10, -5);
  ctx.quadraticCurveTo(18, -6, 19, 1);
  ctx.quadraticCurveTo(18, 5, 11, 4.5);
  ctx.lineTo(-14, 4.5);
  ctx.quadraticCurveTo(-18, 4.5, -18, 3);
  ctx.fill();
  ctx.stroke();

  // Inner cloud scroll curl
  ctx.beginPath();
  ctx.arc(-6, -1.5, 2.8, Math.PI * 0.2, Math.PI * 1.75);
  ctx.stroke();

  ctx.restore();
}

function drawPagodaMarginDiorama(
  ctx: CanvasRenderingContext2D,
  side: "left" | "right",
  marginX: number,
  marginW: number,
  baseY: number,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  if (marginW < 58) return;

  const px = side === "left" ? marginX + marginW * 0.42 : marginX + marginW * 0.58;
  const scale = clamp(marginW / 115, 0.65, 1.05);
  const silColor = isLight ? "rgba(88, 22, 22, 0.62)" : "rgba(28, 10, 12, 0.88)";
  const rimColor = isLight ? "rgba(217, 119, 6, 0.45)" : "rgba(251, 191, 36, 0.36)";
  const glowPulse = 0.86 + Math.sin(time * 2.1 + (side === "left" ? 0 : 1.7)) * 0.14;

  ctx.save();

  // Warm crimson-gold lantern mist behind pagoda
  const mist = ctx.createRadialGradient(
    px,
    baseY - 26 * scale,
    4,
    px,
    baseY - 26 * scale,
    64 * scale,
  );
  mist.addColorStop(0, isLight ? "rgba(239, 68, 68, 0.22)" : "rgba(220, 38, 38, 0.32)");
  mist.addColorStop(0.55, isLight ? "rgba(245, 158, 11, 0.12)" : "rgba(245, 158, 11, 0.16)");
  mist.addColorStop(1, "rgba(220, 38, 38, 0)");
  ctx.globalAlpha = alpha * glowPulse;
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(px, baseY - 26 * scale, 64 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = alpha;
  ctx.fillStyle = silColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.9;

  // 2-tier traditional pagoda silhouette with upturned flying eaves
  const tiers = [
    { y: baseY - 22 * scale, halfW: 28 * scale, bodyW: 16 * scale, bodyH: 22 * scale },
    { y: baseY - 46 * scale, halfW: 21 * scale, bodyW: 12 * scale, bodyH: 18 * scale },
  ] as const;

  for (const tier of tiers) {
    // Pagoda wall
    ctx.fillRect(px - tier.bodyW, tier.y, tier.bodyW * 2, tier.bodyH);

    // Glowing amber window lattice
    ctx.fillStyle = "#fde68a";
    ctx.globalAlpha = alpha * (0.65 + glowPulse * 0.25);
    ctx.fillRect(px - 2.6 * scale, tier.y + 4.5 * scale, 5.2 * scale, 7.5 * scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = silColor;

    // Sweeping upturned roof eaves
    ctx.beginPath();
    ctx.moveTo(px - tier.halfW - 4 * scale, tier.y - 3 * scale);
    ctx.quadraticCurveTo(px - tier.halfW * 0.55, tier.y + 3 * scale, px, tier.y - 10 * scale);
    ctx.quadraticCurveTo(
      px + tier.halfW * 0.55,
      tier.y + 3 * scale,
      px + tier.halfW + 4 * scale,
      tier.y - 3 * scale,
    );
    ctx.quadraticCurveTo(
      px + tier.halfW * 0.65,
      tier.y + 5.5 * scale,
      px + tier.bodyW + 2 * scale,
      tier.y + 3 * scale,
    );
    ctx.lineTo(px - tier.bodyW - 2 * scale, tier.y + 3 * scale);
    ctx.quadraticCurveTo(
      px - tier.halfW * 0.65,
      tier.y + 5.5 * scale,
      px - tier.halfW - 4 * scale,
      tier.y - 3 * scale,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tiny glowing eave lanterns dangling from roof tips
    for (const s of [-1, 1] as const) {
      const lx = px + s * (tier.halfW - 1 * scale);
      const ly = tier.y + 4 * scale;
      drawSoftGlow(ctx, lx, ly, 1.8 * scale, 6.5 * scale, "#fb923c", alpha * 0.65 * glowPulse);
    }
  }

  // Finial spire atop upper roof
  ctx.fillStyle = silColor;
  ctx.beginPath();
  ctx.moveTo(px - 2 * scale, baseY - 56 * scale);
  ctx.lineTo(px, baseY - 68 * scale);
  ctx.lineTo(px + 2 * scale, baseY - 56 * scale);
  ctx.closePath();
  ctx.fill();

  // Gnarled bonsai pine branch arching from outer edge
  const edgeX = side === "left" ? marginX : marginX + marginW;
  const dir = side === "left" ? 1 : -1;
  ctx.strokeStyle = silColor;
  ctx.lineWidth = 2.6 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(edgeX, baseY - 12 * scale);
  ctx.quadraticCurveTo(
    edgeX + dir * 16 * scale,
    baseY - 26 * scale,
    edgeX + dir * 28 * scale,
    baseY - 22 * scale,
  );
  ctx.stroke();

  // Layered bonsai pine needle pads
  ctx.fillStyle = silColor;
  const pads = [
    [14, 24, 11, 4.5],
    [25, 22, 9.5, 4],
    [18, 30, 8.5, 3.6],
  ] as const;
  for (const [dx, dy, rx, ry] of pads) {
    ctx.beginPath();
    ctx.ellipse(
      edgeX + dir * dx * scale,
      baseY - dy * scale,
      rx * scale,
      ry * scale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.restore();
}

function computeDancingLionPose(
  cameo: DancingLionCameo,
  layout: SceneLayout,
): {
  readonly x: number;
  readonly y: number;
  readonly bounceY: number;
  readonly rearTilt: number;
  readonly mouthOpen: number;
  readonly stepPhase: number;
  readonly fade: number;
} {
  const { capW, capPadX, capTopY, cornerRadius } = layout;
  const leftX = capPadX + cornerRadius + 10;
  const rightX = capW - capPadX - cornerRadius - 10;
  const startX = cameo.dir === 1 ? leftX : rightX;
  const endX = cameo.dir === 1 ? rightX : leftX;
  const pauseX = lerp(startX, endX, cameo.pauseFrac);
  const u = clamp(cameo.progress, 0, 1);

  if (u < 0.36) {
    const t = u / 0.36;
    const x = lerp(startX, pauseX, easeInOutCubic(t));
    const hops = t * 4;
    const bounceY = Math.abs(Math.sin(hops * Math.PI)) * 6.2;
    return {
      x,
      y: capTopY - 1,
      bounceY,
      rearTilt: -bounceY * 0.025,
      mouthOpen: 0.25 + Math.abs(Math.sin(hops * Math.PI)) * 0.65,
      stepPhase: hops * Math.PI * 2,
      fade: smoothstep(0, 0.16, t),
    };
  }

  if (u < 0.68) {
    const t = (u - 0.36) / 0.32;
    // Two joyful celebratory upright bounces
    const bouncePhase = t * 2;
    const localBounce = bouncePhase - Math.floor(bouncePhase);
    const jumpArc = Math.sin(clamp(localBounce, 0, 1) * Math.PI);
    return {
      x: pauseX + cameo.dir * Math.sin(t * Math.PI * 4) * 2.2,
      y: capTopY - 1,
      bounceY: jumpArc * 9.8,
      rearTilt: -0.14 - jumpArc * 0.32,
      mouthOpen: 0.35 + jumpArc * 0.65,
      stepPhase: t * Math.PI * 8,
      fade: 1,
    };
  }

  const t = (u - 0.68) / 0.32;
  const x = lerp(pauseX, endX, easeInOutCubic(t));
  const hops = t * 3.5;
  const bounceY = Math.abs(Math.sin(hops * Math.PI)) * 6.2;
  return {
    x,
    y: capTopY - 1,
    bounceY,
    rearTilt: -bounceY * 0.025,
    mouthOpen: 0.25 + Math.abs(Math.sin(hops * Math.PI)) * 0.6,
    stepPhase: hops * Math.PI * 2,
    fade: 1 - smoothstep(0.82, 1, t),
  };
}

function drawDancingLionCameo(
  ctx: CanvasRenderingContext2D,
  cameo: DancingLionCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const pose = computeDancingLionPose(cameo, layout);
  const a = clamp(alpha * pose.fade, 0, 0.98);

  // Shed celebratory golden sparkles
  for (const sp of cameo.sparkles) {
    const su = clamp(sp.life / sp.maxLife, 0, 1);
    const sa = clamp((1 - su) * alpha, 0, 0.96);
    if (sa <= 0.01) continue;
    drawSoftGlow(ctx, sp.x, sp.y, sp.size * 0.4, sp.size * 1.8, sp.color, sa * 0.55);
    ctx.save();
    ctx.globalAlpha = sa;
    ctx.fillStyle = sp.color;
    drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - su * 0.35), su * 3.2);
    ctx.restore();
  }

  if (a <= 0.01) return;

  const crimson = isLight ? "#dc2626" : "#ef4444";
  const deepRed = isLight ? "#991b1b" : "#b91c1c";
  const gold = isLight ? "#d97706" : "#fcd34d";
  const brightGold = isLight ? "#f59e0b" : "#fef08a";
  const fluff = isLight ? "#fffbeb" : "#fff7ed";
  const fluffStroke = isLight ? "rgba(180, 83, 9, 0.45)" : "rgba(253, 224, 71, 0.5)";

  ctx.save();
  ctx.translate(pose.x, pose.y - pose.bounceY);
  ctx.scale(cameo.dir, 1);
  ctx.globalAlpha = a;

  const tailWave = Math.sin(time * 9.2) * 2.8;
  const bodyUndulate = Math.sin(pose.stepPhase) * 1.4;

  // Prancing dancer legs underneath silk cape
  const leg1 = Math.sin(pose.stepPhase) * 2.6;
  const leg2 = Math.sin(pose.stepPhase + Math.PI) * 2.6;
  ctx.strokeStyle = deepRed;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11, -3.5);
  ctx.lineTo(-12.5 + leg1, 0.6);
  ctx.moveTo(-3.5, -3.5);
  ctx.lineTo(-2.5 + leg2, 0.6);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(-12.5 + leg1, 0.6, 1.3, 0, Math.PI * 2);
  ctx.arc(-2.5 + leg2, 0.6, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Flowing crimson-and-gold brocade silk body & swishing pom-pom tail
  ctx.fillStyle = crimson;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-15.5, -6.5 + bodyUndulate);
  ctx.quadraticCurveTo(-8.5, -13.2 - bodyUndulate * 0.5, 2.5, -10.5);
  ctx.lineTo(1.8, -3.2);
  ctx.quadraticCurveTo(-7.5, -1.6 + bodyUndulate * 0.4, -15.5, -3.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden dorsal brocade wave trim along silk back
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-14, -7.8 + bodyUndulate * 0.6);
  ctx.quadraticCurveTo(-7.5, -10.4, -1, -8.5);
  ctx.stroke();

  // Swishing curved tail with fluffy pom-pom tip
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-15.2, -5.8);
  ctx.quadraticCurveTo(-20.5, -9.8 + tailWave * 0.5, -21.5, -13.5 + tailWave);
  ctx.stroke();
  ctx.fillStyle = fluff;
  ctx.strokeStyle = fluffStroke;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(-21.6, -13.8 + tailWave, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive oversized Chinese Lion Dance head
  ctx.save();
  ctx.translate(3.5, -10.2);
  ctx.rotate(pose.rearTilt);

  // Warm golden aura around lion head
  drawSoftGlow(ctx, 2, -2, 4.5, 14, "#fbbf24", a * (isLight ? 0.16 : 0.28));

  // Hinged lower jaw opening/closing rhythmically + fluffy white beard
  const jawDrop = pose.mouthOpen * 3.4;
  ctx.fillStyle = deepRed;
  ctx.beginPath();
  ctx.ellipse(4.8, 2.5 + jawDrop, 5.2, 2.3, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fluff;
  ctx.beginPath();
  ctx.arc(3.0, 4.2 + jawDrop, 1.9, 0, Math.PI * 2);
  ctx.arc(6.0, 4.3 + jawDrop, 1.8, 0, Math.PI * 2);
  ctx.arc(8.4, 3.6 + jawDrop, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Vibrant crimson & gold sculpted upper lion head dome
  ctx.fillStyle = crimson;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-4.8, 2.2);
  ctx.quadraticCurveTo(-5.8, -7.8, 2.4, -8.8);
  ctx.quadraticCurveTo(9.8, -8.5, 10.6, -1.2);
  ctx.quadraticCurveTo(10.8, 2.4, 5.5, 2.0);
  ctx.lineTo(-4.8, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden forehead horn & auspicious mirror crest
  ctx.fillStyle = brightGold;
  ctx.beginPath();
  ctx.moveTo(1.2, -8.5);
  ctx.lineTo(3.2, -13.0);
  ctx.lineTo(5.2, -8.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(4.8, -6.2, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy white-and-gold fur pom-pom collar & brow trim
  ctx.fillStyle = fluff;
  ctx.strokeStyle = fluffStroke;
  ctx.lineWidth = 0.7;
  const collarPuffs = [
    [-4.2, -5.2, 2.3],
    [-4.8, -2.0, 2.4],
    [-4.0, 1.2, 2.2],
    [-1.2, -7.6, 2.0],
    [7.2, -6.4, 1.9],
  ] as const;
  for (const [px, py, pr] of collarPuffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Expressive blinking eye with gold eyebrow rim
  const blinkCycle = Math.sin(time * 2.8);
  const blinking = blinkCycle > 0.94;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(4.8, -2.6, 2.4, blinking ? 0.55 : 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!blinking) {
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(5.4, -2.5, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4.9, -3.0, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ornate gold brow arch & upturned snout pom-pom
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(4.8, -3.1, 2.8, Math.PI * 1.15, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(9.8, -0.4, 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawLeapingKoi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  tailWag: number,
  alpha: number,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  drawSoftGlow(ctx, 2, 0, 5, 16, "#fbbf24", alpha * (isLight ? 0.24 : 0.36));

  // Translucent flowing golden-orange pectoral & dorsal fins
  ctx.fillStyle = isLight ? "rgba(251, 146, 60, 0.56)" : "rgba(253, 224, 71, 0.52)";
  ctx.beginPath();
  ctx.moveTo(2, 3.2);
  ctx.quadraticCurveTo(-2, 11.5, -8.5, 8.2);
  ctx.quadraticCurveTo(-4, 5.2, -2, 2.6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2.5, -3.5);
  ctx.quadraticCurveTo(-3, -9.8, -9.5, -6.2);
  ctx.quadraticCurveTo(-5, -3.6, -2.5, -2.8);
  ctx.closePath();
  ctx.fill();

  // Flowing forked silk-like koi tail fin
  ctx.save();
  ctx.translate(-12.5, 0);
  ctx.rotate(tailWag * 0.32);
  ctx.fillStyle = isLight ? "rgba(234, 88, 12, 0.8)" : "rgba(251, 146, 60, 0.85)";
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-7, -7.8, -14.5, -5.8);
  ctx.quadraticCurveTo(-9.5, -0.8, -8.2, 0);
  ctx.quadraticCurveTo(-9.5, 0.8, -14.5, 5.8);
  ctx.quadraticCurveTo(-7, 7.8, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Gleaming vermilion-orange & pearl-gold streamlined koi body
  const bodyGrad = ctx.createLinearGradient(13, -5, -13, 5);
  bodyGrad.addColorStop(0, isLight ? "#dc2626" : "#ef4444");
  bodyGrad.addColorStop(0.5, isLight ? "#ea580c" : "#f97316");
  bodyGrad.addColorStop(1, "#fbbf24");

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(14.5, 0);
  ctx.bezierCurveTo(10, -6.4, -3.5, -6.2, -13.2, 0);
  ctx.bezierCurveTo(-3.5, 6.2, 10, 6.4, 14.5, 0);
  ctx.closePath();
  ctx.fill();

  // Pearl-cream Kohaku belly & gleaming gold dorsal patches
  ctx.fillStyle = "#fffbeb";
  ctx.globalAlpha = alpha * 0.82;
  ctx.beginPath();
  ctx.ellipse(2.5, 2.1, 6.2, 2.2, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fde047";
  ctx.globalAlpha = alpha * 0.76;
  ctx.beginPath();
  ctx.ellipse(-2.5, -1.6, 4.4, 1.9, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Crisp eye & delicate flowing barbels (whiskers)
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#18181b";
  ctx.beginPath();
  ctx.arc(9.8, -1.2, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(10.1, -1.5, 0.38, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13.5, 0.6);
  ctx.quadraticCurveTo(17.5, 3.2, 15.2, 5.8);
  ctx.moveTo(13.2, -0.8);
  ctx.quadraticCurveTo(17.2, -3.4, 14.8, -5.6);
  ctx.stroke();

  ctx.restore();
}

function drawLeapingKoiCameo(
  ctx: CanvasRenderingContext2D,
  cameo: LeapingKoiCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);

  // Glowing golden Dragon-Gate ring crest blooming around the apex of the leap
  if (u > 0.24 && u < 0.86) {
    const crestT = clamp((u - 0.24) / 0.62, 0, 1);
    const crestAlpha = Math.sin(crestT * Math.PI) * alpha;
    const apexX = (cameo.startX + cameo.endX) * 0.5;
    const apexY = cameo.baseY - cameo.leapHeight;
    const ringR = lerp(10, 32, easeOutCubic(crestT));

    drawSoftGlow(ctx, apexX, apexY, 6, ringR * 1.15, "#fde047", crestAlpha * 0.34);

    ctx.save();
    ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
    ctx.lineWidth = lerp(2.2, 0.8, crestT);
    ctx.globalAlpha = crestAlpha * 0.86;
    ctx.beginPath();
    ctx.arc(apexX, apexY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 0.85;
    ctx.globalAlpha = crestAlpha * 0.6;
    ctx.beginPath();
    ctx.arc(apexX, apexY, ringR * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Shimmering water droplets & golden splash arcs
  for (const d of cameo.droplets) {
    const du = clamp(d.life / d.maxLife, 0, 1);
    const da = clamp((1 - du) * verticalFade(d.y, layout.bgH) * alpha, 0, 0.95);
    if (da <= 0.01) continue;
    const col = d.gold ? "#fde047" : isLight ? "#fb923c" : "#fffbeb";
    drawSoftGlow(ctx, d.x, d.y, d.size * 0.55, d.size * 2.1, col, da * 0.52);
    ctx.save();
    ctx.globalAlpha = da;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size * (1 - du * 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Leaping koi fish along smooth parabolic arc
  if (u < 0.96) {
    const ku = clamp(u / 0.96, 0, 1);
    const kx = lerp(cameo.startX, cameo.endX, ku);
    const ky = cameo.baseY - Math.sin(ku * Math.PI) * cameo.leapHeight;
    const dx = cameo.endX - cameo.startX;
    const dy = -Math.cos(ku * Math.PI) * Math.PI * cameo.leapHeight;
    const angle = Math.atan2(dy, dx);
    const koiFade = Math.min(smoothstep(0, 0.1, ku), 1 - smoothstep(0.86, 1, ku));
    const koiAlpha = clamp(koiFade * verticalFade(ky, layout.bgH) * alpha, 0, 0.98);
    if (koiAlpha > 0.01) {
      drawLeapingKoi(ctx, kx, ky, angle, Math.sin(time * 13.5), koiAlpha, isLight);
    }
  }
}

function drawSilkFanCameo(
  ctx: CanvasRenderingContext2D,
  cameo: SilkFanCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  const u = clamp(cameo.progress, 0, 1);
  const openT =
    u < 0.22 ? easeInOutCubic(u / 0.22) : u < 0.78 ? 1 : 1 - easeInOutCubic((u - 0.78) / 0.22);
  const fade = Math.min(smoothstep(0, 0.08, u), 1 - smoothstep(0.92, 1, u));
  const a = clamp(alpha * fade * verticalFade(cameo.y, layout.bgH), 0, 0.96);

  // Drifting gold-leaf sparkles around the fan
  for (const sp of cameo.sparkles) {
    const su = clamp(sp.life / sp.maxLife, 0, 1);
    const sa = clamp((1 - su) * verticalFade(sp.y, layout.bgH) * alpha, 0, 0.96);
    if (sa <= 0.01) continue;
    drawSoftGlow(ctx, sp.x, sp.y, sp.size * 0.45, sp.size * 1.9, "#fde047", sa * 0.5);
    ctx.save();
    ctx.globalAlpha = sa;
    ctx.fillStyle = isLight ? "#d97706" : "#fde047";
    drawSparkleStar(ctx, sp.x, sp.y, sp.size * (1 - su * 0.3), time * 2.2 + sp.x);
    ctx.restore();
  }

  if (a <= 0.01) return;

  const maxSpread = (140 * Math.PI) / 180;
  const spread = maxSpread * openT;
  const half = spread * 0.5;
  const r = cameo.radius;
  const innerR = r * 0.26;
  const bob = Math.sin(time * 1.9) * 2.4;

  ctx.save();
  ctx.translate(cameo.x, cameo.y + bob);
  ctx.rotate(cameo.tilt + Math.sin(time * 1.3) * 0.03);

  // Warm golden-crimson backlight halo when open
  if (openT > 0.08) {
    drawSoftGlow(ctx, 0, -r * 0.52, r * 0.2, r * 1.1, "#f59e0b", a * openT * 0.26);
  }

  // Crimson silk canopy & painted golden plum-blossom branch clipped to opening fan sector
  if (spread > 0.02) {
    const startA = -Math.PI * 0.5 - half;
    const endA = -Math.PI * 0.5 + half;

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, startA, endA);
    ctx.arc(0, 0, innerR, endA, startA, true);
    ctx.closePath();

    const silkGrad = ctx.createRadialGradient(0, 0, innerR, 0, 0, r);
    silkGrad.addColorStop(0, isLight ? "#991b1b" : "#b91c1c");
    silkGrad.addColorStop(0.65, isLight ? "#dc2626" : "#ef4444");
    silkGrad.addColorStop(1, isLight ? "#b91c1c" : "#dc2626");
    ctx.globalAlpha = a * 0.94;
    ctx.fillStyle = silkGrad;
    ctx.fill();

    ctx.clip();

    // Subtle pleated shading bands & shimmer sweep across silk
    const ribs = 10;
    for (let i = 0; i < ribs; i++) {
      const a0 = lerp(startA, endA, i / ribs);
      const a1 = lerp(startA, endA, (i + 1) / ribs);
      const shimmer = 0.06 + 0.08 * Math.max(0, Math.sin(time * 2.4 - i * 0.55));
      ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${shimmer})` : "rgba(69, 10, 10, 0.14)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fill();
    }

    // Painted golden plum-blossom branch & delicate 5-petal blossoms across the silk
    ctx.strokeStyle = isLight ? "#fde68a" : "#fcd34d";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.34);
    ctx.quadraticCurveTo(-r * 0.12, -r * 0.64, r * 0.44, -r * 0.54);
    ctx.moveTo(-r * 0.16, -r * 0.52);
    ctx.quadraticCurveTo(r * 0.04, -r * 0.78, r * 0.24, -r * 0.78);
    ctx.stroke();

    const blossoms = [
      [-0.36, -0.5, 3.6],
      [-0.08, -0.62, 4.2],
      [0.2, -0.74, 3.3],
      [0.36, -0.54, 3.8],
      [0.06, -0.46, 2.9],
    ] as const;
    for (const [bx, by, br] of blossoms) {
      const px = bx * r;
      const py = by * r;
      ctx.fillStyle = "#fff1f2";
      for (let p = 0; p < 5; p++) {
        const pa = (p * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(
          px + Math.cos(pa) * br * 0.48,
          py + Math.sin(pa) * br * 0.48,
          br * 0.44,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(px, py, br * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate golden rim border along silk edge
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.2, startA, endA);
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.4, startA, endA);
    ctx.stroke();

    ctx.restore();
  }

  // 11 radiating golden bamboo ribs from pivot to fan edge
  const ribCount = 11;
  ctx.globalAlpha = a;
  ctx.lineCap = "round";
  for (let i = 0; i < ribCount; i++) {
    const frac = i / (ribCount - 1);
    const ang = -Math.PI * 0.5 - half + spread * frac;
    const isGuard = i === 0 || i === ribCount - 1;
    ctx.strokeStyle = isGuard ? (isLight ? "#b45309" : "#fcd34d") : isLight ? "#d97706" : "#fde68a";
    ctx.lineWidth = isGuard ? 2.2 : 0.95;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(
      Math.cos(ang) * (r + (isGuard ? 1.5 : 0)),
      Math.sin(ang) * (r + (isGuard ? 1.5 : 0)),
    );
    ctx.stroke();
  }

  // Golden pivot rivet & swaying silk tassel below
  const tasselSway = Math.sin(time * 2.5) * 0.14;
  ctx.save();
  ctx.rotate(tasselSway);
  ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 9);
  ctx.stroke();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(0, 10, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 0.95;
  for (const tx of [-2.2, -0.7, 0.7, 2.2] as const) {
    ctx.beginPath();
    ctx.moveTo(0, 11.5);
    ctx.lineTo(tx, 19.5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#fde047";
  ctx.strokeStyle = isLight ? "#92400e" : "#78350f";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawGoldenPhoenixCameo(
  ctx: CanvasRenderingContext2D,
  cameo: GoldenPhoenixCameo,
  layout: SceneLayout,
  time: number,
  alpha: number,
  isLight: boolean,
): void {
  // Trailing golden-rose embers
  for (const em of cameo.embers) {
    const eu = clamp(em.life / em.maxLife, 0, 1);
    const ea = clamp((1 - eu) * verticalFade(em.y, layout.bgH) * alpha, 0, 0.96);
    if (ea <= 0.01) continue;
    drawSoftGlow(ctx, em.x, em.y, em.size * 0.45, em.size * 2.1, em.color, ea * 0.56);
    ctx.save();
    ctx.globalAlpha = ea;
    ctx.fillStyle = em.color;
    drawSparkleStar(ctx, em.x, em.y, em.size * (1 - eu * 0.32), eu * 2.8);
    ctx.restore();
  }

  const u = clamp(cameo.progress, 0, 1);
  if (u >= 1) return;

  const px = lerp(cameo.startX, cameo.endX, u);
  const py = cameo.baseY + Math.sin(u * Math.PI * 2.2) * cameo.ampY;
  const dx = cameo.endX - cameo.startX;
  const dy = Math.cos(u * Math.PI * 2.2) * Math.PI * 2.2 * cameo.ampY;
  const bankAngle = clamp(dy / Math.max(240, Math.abs(dx)), -0.24, 0.24) * cameo.dir;
  const edgeFade = Math.min(u * 10, (1 - u) * 10, 1);
  const a = clamp(edgeFade * verticalFade(py, layout.bgH) * alpha, 0, 0.98);
  if (a <= 0.01) return;

  const flap = Math.sin(cameo.wingPhase);
  const flapSecondary = Math.sin(cameo.wingPhase - 0.65);

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(cameo.dir, 1);
  ctx.rotate(bankAngle);

  // Radiant golden solar aura around the soaring Fenghuang
  drawSoftGlow(ctx, 2, 0, 9, 34, "#fbbf24", a * (isLight ? 0.28 : 0.42));
  drawSoftGlow(ctx, -6, 0, 6, 22, "#fb7185", a * (isLight ? 0.16 : 0.24));

  // 1. Three long sinusoidal flowing golden-rose ribbon tail feathers with ornate eye-plumes
  const tailConfigs = [
    { len: 78, yOff: -4.2, amp: 7.8, phase: 0, color: isLight ? "#d97706" : "#fde047" },
    { len: 92, yOff: 0.4, amp: 9.2, phase: 1.4, color: isLight ? "#e11d48" : "#fb7185" },
    { len: 70, yOff: 4.8, amp: 7.0, phase: 2.7, color: isLight ? "#ea580c" : "#fbbf24" },
  ] as const;

  for (const tc of tailConfigs) {
    const steps = 18;
    let tipX = -10;
    let tipY: number = tc.yOff;
    ctx.save();
    ctx.strokeStyle = tc.color;
    ctx.lineWidth = 2.0;
    ctx.lineCap = "round";
    ctx.globalAlpha = a * 0.88;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const rx = -10 - f * tc.len;
      const ry = tc.yOff + Math.sin(f * Math.PI * 2.6 - time * 5.2 + tc.phase) * tc.amp * f;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
      if (i === steps) {
        tipX = rx;
        tipY = ry;
      }
    }
    ctx.stroke();

    // Luminous golden inner highlight filament
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 0.75;
    ctx.globalAlpha = a * 0.65;
    ctx.stroke();

    // Ornate Fenghuang eye-plume teardrop at ribbon tip
    ctx.globalAlpha = a * 0.94;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.ellipse(tipX - 3.2, tipY, 5.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isLight ? "#dc2626" : "#f43f5e";
    ctx.beginPath();
    ctx.ellipse(tipX - 3.6, tipY, 2.7, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Far sweeping flame-feathered wing (behind torso)
  ctx.save();
  ctx.globalAlpha = a * 0.82;
  const farTipY = -22 + flapSecondary * 14;
  ctx.fillStyle = isLight ? "#dc2626" : "#f97316";
  ctx.beginPath();
  ctx.moveTo(4, -3);
  ctx.quadraticCurveTo(-4, -18 + flapSecondary * 8, -22, farTipY);
  ctx.quadraticCurveTo(-12, -10 + flapSecondary * 6, -15, -4 + flapSecondary * 4);
  ctx.quadraticCurveTo(-6, -2, 4, -3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Sculpted crimson-gold phoenix body, arched neck & crested head
  ctx.globalAlpha = a;
  const bodyGrad = ctx.createLinearGradient(20, -6, -14, 6);
  bodyGrad.addColorStop(0, "#fde047");
  bodyGrad.addColorStop(0.45, "#f97316");
  bodyGrad.addColorStop(1, isLight ? "#b91c1c" : "#dc2626");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 12.5, 5.2, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Arched imperial neck & proud head
  ctx.strokeStyle = isLight ? "#dc2626" : "#f97316";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(8, -1.5);
  ctx.quadraticCurveTo(15.5, -9.5, 22.5, -5.8);
  ctx.stroke();

  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(23.5, -6.0, 3.6, 2.7, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Sweeping 3-plume flame crown crest
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(22.5, -8.2);
  ctx.quadraticCurveTo(16, -15.5, 9.5, -13.5);
  ctx.moveTo(21.5, -7.8);
  ctx.quadraticCurveTo(15, -12.8, 10.5, -10.4);
  ctx.moveTo(20.5, -7.0);
  ctx.quadraticCurveTo(15.5, -10.5, 12, -8.2);
  ctx.stroke();

  // Golden beak & bright eye
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.moveTo(26.5, -6.8);
  ctx.lineTo(31.2, -5.2);
  ctx.lineTo(26.2, -4.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#7c2d12";
  ctx.beginPath();
  ctx.arc(24.6, -6.4, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // 4. Near sweeping multi-layered flame-feathered wing
  const nearLift = flap * 18;
  const wingGrad = ctx.createLinearGradient(6, -4, -26, -24 + nearLift);
  wingGrad.addColorStop(0, isLight ? "#dc2626" : "#ef4444");
  wingGrad.addColorStop(0.55, "#f97316");
  wingGrad.addColorStop(1, "#fef08a");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(6, -1);
  ctx.bezierCurveTo(2, -16 + nearLift * 0.55, -12, -26 + nearLift * 0.88, -28, -22 + nearLift);
  ctx.quadraticCurveTo(-18, -13 + nearLift * 0.72, -23, -10 + nearLift * 0.65);
  ctx.quadraticCurveTo(-13, -7 + nearLift * 0.45, -17, -2 + nearLift * 0.32);
  ctx.quadraticCurveTo(-7, 2, 6, 2);
  ctx.closePath();
  ctx.fill();

  // Golden primary feather quills gleaming along near wing
  ctx.strokeStyle = "#fffbeb";
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = a * 0.78;
  ctx.beginPath();
  ctx.moveTo(3, -1);
  ctx.quadraticCurveTo(-9, -15 + nearLift * 0.65, -25, -20.5 + nearLift * 0.92);
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-8, -8 + nearLift * 0.45, -20, -10.5 + nearLift * 0.62);
  ctx.stroke();

  ctx.restore();
}

export function createLunarScene(_initCtx: SceneInitContext): ThemeScene {
  let particles: LunarParticle[] = [];
  let activeCameo: LunarCameo | null = null;
  let lastDensity = -1;
  const bonusPack = createLunarBonusPack();
  const director: EventDirector<LunarEventId> = createEventDirector("lunar", LUNAR_EVENTS, {
    initialMin: 4.0,
    initialMax: 8.5,
    minInterval: 18,
    maxInterval: 40,
  });

  function spawnParticle(layout: SceneLayout, randomY: boolean): LunarParticle {
    const isLantern = Math.random() < 0.24;
    const depth = 0.28 + Math.random() * 0.72;
    const x = Math.random() * Math.max(1, layout.bgW);
    const y = randomY
      ? Math.random() * Math.max(1, layout.bgH)
      : layout.bgH + 18 + Math.random() * 24;

    if (isLantern) {
      return {
        kind: "lantern",
        x,
        y,
        size: 6.4 + depth * 5.4,
        vx: (Math.random() - 0.5) * 8,
        vy: -(12 + depth * 12),
        phase: Math.random() * Math.PI * 2,
        flickerPhase: Math.random() * Math.PI * 2,
        alpha: 0.72 + depth * 0.26,
      };
    }

    return {
      kind: "goldDust",
      x,
      y,
      size: 1.1 + depth * 1.9,
      vx: (Math.random() - 0.5) * 10,
      vy: -(15 + depth * 22),
      phase: Math.random() * Math.PI * 2,
      flickerPhase: Math.random() * Math.PI * 2,
      alpha: 0.38 + depth * 0.48,
    };
  }

  function seedParticles(layout: SceneLayout, density: number): void {
    const count = Math.round(clamp((layout.bgW * layout.bgH) / 9200, 26, 68) * density);
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push(spawnParticle(layout, true));
    }
    lastDensity = density;
  }

  function pickSideMargin(layout: SceneLayout): { x: number; width: number; isRight: boolean } {
    const margins = getSideMargins(layout);
    const useRight = margins.rightW >= margins.leftW ? Math.random() < 0.72 : Math.random() < 0.28;
    if (useRight && margins.rightW >= 36) {
      return {
        x: margins.rightX + clamp(margins.rightW * 0.5, 22, margins.rightW - 22),
        width: margins.rightW,
        isRight: true,
      };
    }
    if (!useRight && margins.leftW >= 36) {
      return {
        x: clamp(margins.leftW * 0.5, 22, margins.leftW - 22),
        width: margins.leftW,
        isRight: false,
      };
    }
    return { x: useRight ? layout.bgW - 34 : 34, width: 64, isRight: useRight };
  }

  function startEvent(eventId: LunarEventId, layout: SceneLayout): void {
    const { bgW, bgH } = layout;
    bonusPack.clear();

    switch (eventId) {
      case "dragon": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "dragon",
          progress: 0,
          duration: 10.5 + Math.random() * 3,
          dir,
          startX: dir === 1 ? -165 : bgW + 165,
          endX: dir === 1 ? bgW + 185 : -185,
          baseY: bgH * (0.24 + Math.random() * 0.24),
          ampY: 14 + Math.random() * 4,
          waveFreq: 1.28 + Math.random() * 0.22,
        };
        return;
      }

      case "hongbao": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "hongbao",
          progress: 0,
          duration: 8.8 + Math.random() * 2.2,
          baseX: margin.x,
          startY: bgH + 26,
          endY: -28,
          envelopes: [
            { offsetX: -12, offsetY: 10, swayPhase: 0.4, scale: 0.92 },
            { offsetX: 10, offsetY: -6, swayPhase: 2.1, scale: 1.04 },
            { offsetX: -2, offsetY: 26, swayPhase: 3.9, scale: 0.84 },
          ],
        };
        return;
      }

      case "firecrackers": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "cracklers",
          elapsed: 0,
          duration: 3.4,
          popIndex: 0,
          nextPopAt: 0.05,
          baseX: margin.x,
          baseY: bgH * 0.46,
          sparks: [],
        };
        return;
      }

      case "dancing_lion": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "dancingLion",
          progress: 0,
          duration: 9.4 + Math.random() * 1.4,
          dir,
          pauseFrac: 0.44 + Math.random() * 0.12,
          burstStage: 0,
          sparkles: [],
        };
        return;
      }

      case "leaping_koi": {
        const margin = pickSideMargin(layout);
        const span = clamp(margin.width * 0.34, 24, 54);
        const dir: 1 | -1 = margin.isRight ? -1 : 1;
        activeCameo = {
          kind: "leapingKoi",
          progress: 0,
          duration: 4.6 + Math.random() * 0.9,
          startX: margin.x - dir * span,
          endX: margin.x + dir * span,
          baseY: bgH - 8,
          leapHeight: clamp(bgH * 0.34, 90, 185),
          dir,
          emitTimer: 0,
          droplets: [],
        };
        return;
      }

      case "silk_fan": {
        const margin = pickSideMargin(layout);
        activeCameo = {
          kind: "silkFan",
          progress: 0,
          duration: 9.2 + Math.random() * 1.4,
          x: margin.x,
          y: bgH * (0.54 + Math.random() * 0.14),
          radius: clamp(margin.width * 0.42, 28, 52),
          tilt: (margin.isRight ? -1 : 1) * (0.08 + Math.random() * 0.08),
          emitTimer: 0,
          sparkles: [],
        };
        return;
      }

      case "golden_phoenix": {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        activeCameo = {
          kind: "goldenPhoenix",
          progress: 0,
          duration: 10.2 + Math.random() * 1.8,
          dir,
          startX: dir === 1 ? -115 : bgW + 115,
          endX: dir === 1 ? bgW + 130 : -130,
          baseY: bgH * (0.24 + Math.random() * 0.2),
          ampY: 18 + Math.random() * 12,
          wingPhase: 0,
          emitTimer: 0,
          embers: [],
        };
        return;
      }

      default: {
        activeCameo = null;
        bonusPack.launch(eventId, layout);
        return;
      }
    }
  }

  return {
    id: "lunar",
    animatedCap: true,
    animatedGround: true,
    animatedCorners: false,

    init(layout) {
      seedParticles(layout, 1);
      activeCameo = null;
      bonusPack.clear();
    },

    triggerRandomEvent(layout) {
      activeCameo = null;
      bonusPack.clear();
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
        const drift =
          Math.sin(time * (p.kind === "lantern" ? 0.75 : 1.6) + p.phase) *
          (p.kind === "lantern" ? 6.5 : 12);
        p.x += (p.vx + drift) * dt;
        p.y += p.vy * dt;

        if (p.y < -28 || p.x < -30 || p.x > layout.bgW + 30) {
          const next = spawnParticle(layout, false);
          p.kind = next.kind;
          p.x = next.x;
          p.y = next.y;
          p.size = next.size;
          p.vx = next.vx;
          p.vy = next.vy;
          p.phase = next.phase;
          p.flickerPhase = next.flickerPhase;
          p.alpha = next.alpha;
        }
      }

      if (bonusPack.isActive()) {
        bonusPack.update(state);
        if (!bonusPack.isActive()) {
          director.scheduleNext();
        }
      } else if (activeCameo === null) {
        const nextEvent = director.tick(dt);
        if (nextEvent !== null) {
          startEvent(nextEvent, layout);
        }
      } else if (activeCameo.kind === "cracklers") {
        activeCameo.elapsed += dt;
        if (activeCameo.popIndex < 5 && activeCameo.elapsed >= activeCameo.nextPopAt) {
          const popX = activeCameo.baseX + (Math.random() - 0.5) * 20;
          const popY =
            activeCameo.baseY + (activeCameo.popIndex - 2) * 14 + (Math.random() - 0.5) * 8;
          const sparkColors = ["#fde047", "#fbbf24", "#ef4444", "#fffbeb"] as const;
          for (let s = 0; s < 14; s++) {
            const a = (s / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const spd = 28 + Math.random() * 52;
            activeCameo.sparks.push({
              x: popX,
              y: popY,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd - 8,
              life: 0,
              maxLife: 0.45 + Math.random() * 0.35,
              color: sparkColors[s % sparkColors.length] ?? "#fde047",
            });
          }
          activeCameo.popIndex += 1;
          activeCameo.nextPopAt += 0.32 + Math.random() * 0.16;
        }

        for (let i = activeCameo.sparks.length - 1; i >= 0; i--) {
          const sp = activeCameo.sparks[i];
          if (!sp) continue;
          sp.life += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= Math.pow(0.28, dt);
          sp.vy += 52 * dt;
          if (sp.life >= sp.maxLife) {
            activeCameo.sparks.splice(i, 1);
          }
        }

        if (activeCameo.elapsed >= activeCameo.duration && activeCameo.sparks.length === 0) {
          activeCameo = null;
          director.scheduleNext();
        }
      } else if (activeCameo.kind === "dancingLion") {
        activeCameo.progress += dt / activeCameo.duration;
        const pose = computeDancingLionPose(activeCameo, layout);

        // Trigger gold sparkle bursts on the 2 celebratory upright bounce crests
        const triggerThreshold = activeCameo.burstStage === 0 ? 0.44 : 0.6;
        if (activeCameo.burstStage < 2 && activeCameo.progress >= triggerThreshold) {
          activeCameo.burstStage += 1;
          const colors = ["#fde047", "#fbbf24", "#fffbeb", "#f97316"] as const;
          for (let i = 0; i < 12; i++) {
            const ang = -Math.PI * (0.15 + Math.random() * 0.7);
            const spd = 22 + Math.random() * 34;
            activeCameo.sparkles.push({
              x: pose.x + activeCameo.dir * 5,
              y: pose.y - pose.bounceY - 14,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 8,
              life: 0,
              maxLife: 0.6 + Math.random() * 0.45,
              size: 2.2 + Math.random() * 2.0,
              color: colors[i % colors.length] ?? "#fde047",
            });
          }
        }

        for (let i = activeCameo.sparkles.length - 1; i >= 0; i--) {
          const sp = activeCameo.sparkles[i];
          if (!sp) continue;
          sp.life += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 32 * dt;
          if (sp.life >= sp.maxLife) {
            activeCameo.sparkles.splice(i, 1);
          }
        }

        if (activeCameo.progress >= 1 && activeCameo.sparkles.length === 0) {
          activeCameo = null;
          director.scheduleNext();
        }
      } else if (activeCameo.kind === "leapingKoi") {
        activeCameo.progress += dt / activeCameo.duration;
        activeCameo.emitTimer += dt;
        const ku = clamp(activeCameo.progress / 0.96, 0, 1);
        if (ku < 1 && activeCameo.emitTimer >= 0.055 && activeCameo.droplets.length < 44) {
          activeCameo.emitTimer = 0;
          const kx = lerp(activeCameo.startX, activeCameo.endX, ku);
          const ky = activeCameo.baseY - Math.sin(ku * Math.PI) * activeCameo.leapHeight;
          const burstCount = ku < 0.14 || ku > 0.84 ? 3 : 1;
          for (let i = 0; i < burstCount; i++) {
            activeCameo.droplets.push({
              x: kx + (Math.random() - 0.5) * 10,
              y: ky + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 34 - activeCameo.dir * 8,
              vy: -(16 + Math.random() * 32),
              life: 0,
              maxLife: 0.65 + Math.random() * 0.45,
              size: 1.4 + Math.random() * 1.8,
              gold: Math.random() < 0.65,
            });
          }
        }

        for (let i = activeCameo.droplets.length - 1; i >= 0; i--) {
          const d = activeCameo.droplets[i];
          if (!d) continue;
          d.life += dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 88 * dt;
          if (d.life >= d.maxLife) {
            activeCameo.droplets.splice(i, 1);
          }
        }

        if (activeCameo.progress >= 1 && activeCameo.droplets.length === 0) {
          activeCameo = null;
          director.scheduleNext();
        }
      } else if (activeCameo.kind === "silkFan") {
        activeCameo.progress += dt / activeCameo.duration;
        if (activeCameo.progress > 0.2 && activeCameo.progress < 0.8) {
          activeCameo.emitTimer += dt;
          if (activeCameo.emitTimer >= 0.14 && activeCameo.sparkles.length < 28) {
            activeCameo.emitTimer = 0;
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * ((130 * Math.PI) / 180);
            const dist = activeCameo.radius * (0.35 + Math.random() * 0.72);
            activeCameo.sparkles.push({
              x: activeCameo.x + Math.cos(ang) * dist,
              y: activeCameo.y + Math.sin(ang) * dist,
              vx: (Math.random() - 0.5) * 12,
              vy: -(8 + Math.random() * 14),
              life: 0,
              maxLife: 0.9 + Math.random() * 0.55,
              size: 2.0 + Math.random() * 1.8,
            });
          }
        }

        for (let i = activeCameo.sparkles.length - 1; i >= 0; i--) {
          const sp = activeCameo.sparkles[i];
          if (!sp) continue;
          sp.life += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life >= sp.maxLife) {
            activeCameo.sparkles.splice(i, 1);
          }
        }

        if (activeCameo.progress >= 1 && activeCameo.sparkles.length === 0) {
          activeCameo = null;
          director.scheduleNext();
        }
      } else if (activeCameo.kind === "goldenPhoenix") {
        activeCameo.progress += dt / activeCameo.duration;
        activeCameo.wingPhase += dt * 6.2;
        activeCameo.emitTimer += dt;
        if (
          activeCameo.progress < 1 &&
          activeCameo.emitTimer >= 0.055 &&
          activeCameo.embers.length < 52
        ) {
          activeCameo.emitTimer = 0;
          const u = clamp(activeCameo.progress, 0, 1);
          const px = lerp(activeCameo.startX, activeCameo.endX, u);
          const py = activeCameo.baseY + Math.sin(u * Math.PI * 2.2) * activeCameo.ampY;
          const colors = ["#fde047", "#fbbf24", "#fb7185", "#fffbeb"] as const;
          activeCameo.embers.push({
            x: px - activeCameo.dir * (18 + Math.random() * 34),
            y: py + (Math.random() - 0.5) * 14,
            vx: -activeCameo.dir * (10 + Math.random() * 16),
            vy: (Math.random() - 0.5) * 12 - 4,
            life: 0,
            maxLife: 0.95 + Math.random() * 0.65,
            size: 1.8 + Math.random() * 2.1,
            color: colors[Math.floor(Math.random() * colors.length)] ?? "#fde047",
          });
        }

        for (let i = activeCameo.embers.length - 1; i >= 0; i--) {
          const em = activeCameo.embers[i];
          if (!em) continue;
          em.life += dt;
          em.x += em.vx * dt;
          em.y += em.vy * dt;
          em.vy += 8 * dt;
          if (em.life >= em.maxLife) {
            activeCameo.embers.splice(i, 1);
          }
        }

        if (activeCameo.progress >= 1 && activeCameo.embers.length === 0) {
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
    },

    drawBg(ctx, state) {
      const { layout, time, isLight, alphaBoost } = state;
      ctx.save();

      // Floating Kongming lanterns & shimmering gold-leaf dust
      for (const p of particles) {
        const fade = verticalFade(p.y, layout.bgH);
        const a = clamp(p.alpha * fade * alphaBoost, 0, 0.96);
        if (a <= 0.01) continue;

        if (p.kind === "lantern") {
          const flicker = 0.5 + 0.5 * Math.sin(time * 5.2 + p.flickerPhase);
          drawKongmingLantern(ctx, p.x, p.y, p.size, flicker, a, isLight);
        } else {
          const shimmer = 0.45 + 0.55 * Math.sin(time * 3.4 + p.flickerPhase);
          ctx.globalAlpha = a * shimmer;
          ctx.fillStyle = isLight ? "#d97706" : "#fde047";
          drawSparkleStar(ctx, p.x, p.y, p.size * 1.45, time * 0.9 + p.phase);
        }
      }

      // Active cameo
      if (activeCameo !== null) {
        if (activeCameo.kind === "dragon") {
          const u = clamp(activeCameo.progress, 0, 1);
          const edgeFade = Math.min(u * 12, (1 - u) * 12, 1);
          const a = clamp(
            edgeFade * verticalFade(activeCameo.baseY, layout.bgH) * 0.96 * alphaBoost,
            0,
            0.98,
          );
          if (a > 0.01) {
            drawGoldenDragon(ctx, activeCameo, time, a, isLight);
          }
        } else if (activeCameo.kind === "hongbao") {
          const u = clamp(activeCameo.progress, 0, 1);
          const edgeFade = Math.min(u * 6, (1 - u) * 6, 1);
          for (const env of activeCameo.envelopes) {
            const ex = activeCameo.baseX + env.offsetX + Math.sin(time * 1.7 + env.swayPhase) * 6;
            const ey = lerp(activeCameo.startY, activeCameo.endY, u) + env.offsetY;
            const tilt = Math.sin(time * 2.1 + env.swayPhase) * 0.16;
            const a = clamp(edgeFade * verticalFade(ey, layout.bgH) * 0.92 * alphaBoost, 0, 0.96);
            if (a > 0.01) {
              drawHongbaoEnvelope(ctx, ex, ey, env.scale, tilt, a, isLight);
            }
          }
        } else if (activeCameo.kind === "cracklers") {
          for (const sp of activeCameo.sparks) {
            const u = clamp(sp.life / sp.maxLife, 0, 1);
            const a = clamp((1 - u) * verticalFade(sp.y, layout.bgH) * 0.95 * alphaBoost, 0, 0.98);
            if (a <= 0.01) continue;
            drawSoftGlow(ctx, sp.x, sp.y, 1.3, 4.2, sp.color, a * 0.72);
            ctx.globalAlpha = a;
            ctx.fillStyle = sp.color;
            drawSparkleStar(ctx, sp.x, sp.y, 3.2 * (1 - u * 0.5), u * 3);
          }
        } else if (activeCameo.kind === "leapingKoi") {
          drawLeapingKoiCameo(
            ctx,
            activeCameo,
            layout,
            time,
            clamp(0.95 * alphaBoost, 0, 0.98),
            isLight,
          );
        } else if (activeCameo.kind === "silkFan") {
          drawSilkFanCameo(
            ctx,
            activeCameo,
            layout,
            time,
            clamp(0.95 * alphaBoost, 0, 0.98),
            isLight,
          );
        } else if (activeCameo.kind === "goldenPhoenix") {
          drawGoldenPhoenixCameo(
            ctx,
            activeCameo,
            layout,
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
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { bgW, bgH } = layout;
      const margins = getSideMargins(layout);
      const aBase = clamp(0.92 * alphaBoost, 0, 0.96);

      ctx.save();

      // Warm vermilion-gold mist along bottom edge
      const groundGlow = ctx.createLinearGradient(0, bgH - 44, 0, bgH);
      groundGlow.addColorStop(0, "rgba(220, 38, 38, 0)");
      groundGlow.addColorStop(1, isLight ? "rgba(220, 38, 38, 0.14)" : "rgba(185, 28, 28, 0.25)");
      ctx.globalAlpha = aBase;
      ctx.fillStyle = groundGlow;
      ctx.fillRect(0, bgH - 44, bgW, 44);

      // Misty pagoda-roof eaves & bonsai pine silhouettes on wide margins
      drawPagodaMarginDiorama(ctx, "left", 0, margins.leftW, bgH - 2, time, aBase, isLight);
      drawPagodaMarginDiorama(
        ctx,
        "right",
        margins.rightX,
        margins.rightW,
        bgH - 2,
        time,
        aBase,
        isLight,
      );

      // Soft drifting auspicious cloud curls along bottom edge
      const cloudCount = clamp(Math.floor(bgW / 120), 3, 9);
      for (let i = 0; i < cloudCount; i++) {
        const h1 = hash01(i * 23.7 + 4.2);
        const h2 = hash01(i * 41.3 + 7.9);
        const drift = reducedMotion ? 0 : Math.sin(time * 0.45 + i * 1.6) * 8;
        const cx = ((i + 0.5) / cloudCount) * bgW + (h1 - 0.5) * 34 + drift;
        const cy = bgH - 7 - h2 * 11;
        drawAuspiciousCloud(ctx, cx, cy, 0.72 + h2 * 0.36, aBase * 0.72, isLight);
      }

      ctx.restore();
    },

    drawCap(ctx, state) {
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { capW, capPadX, capTopY } = layout;
      const aBase = clamp(0.95 * alphaBoost, 0, 1);

      ctx.save();
      ctx.globalAlpha = aBase;

      // 1. Vermilion-and-gold auspicious cloud-scroll (xiangyun) eaves trim hugging contour & shoulders
      const steps = clamp(Math.floor(capW / 5), 64, 180);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Deep vermilion lacquer base rail
      ctx.strokeStyle = isLight ? "#b91c1c" : "#dc2626";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = sampleComposerContour(i / steps, layout, 6);
        const px = pt.x + pt.nx * 1.4;
        const py = pt.y + pt.ny * 1.4;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Burnished gold trim inlay
      ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = sampleComposerContour(i / steps, layout, 6);
        const px = pt.x + pt.nx * 2.5;
        const py = pt.y + pt.ny * 2.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Repeating stylized xiangyun cloud-scroll curls along upper edge & shoulders
      const scrollCount = clamp(Math.floor(capW / 44), 7, 19);
      for (let i = 0; i < scrollCount; i++) {
        const t = lerp(0.06, 0.94, scrollCount === 1 ? 0.5 : i / (scrollCount - 1));
        const pt = sampleComposerContour(t, layout, 4);
        const prev = sampleComposerContour(Math.max(0, t - 0.01), layout, 4);
        const next = sampleComposerContour(Math.min(1, t + 0.01), layout, 4);
        const tangent = Math.atan2(next.y - prev.y, next.x - prev.x);

        ctx.save();
        ctx.translate(pt.x + pt.nx * 3.8, pt.y + pt.ny * 3.8);
        ctx.rotate(tangent);

        ctx.fillStyle = isLight ? "#dc2626" : "#b91c1c";
        ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-10, 0.8);
        ctx.quadraticCurveTo(-9, -4.5, -3.5, -3.6);
        ctx.quadraticCurveTo(0, -7.2, 3.8, -3.6);
        ctx.quadraticCurveTo(9, -4.5, 10, 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tiny gold cloud spiral
        ctx.beginPath();
        ctx.arc(0, -2.1, 1.5, 0, Math.PI * 1.5);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Ornate upturned eaves hooks & swaying Palace Lanterns hanging freely outside both shoulders
      const leftSway = reducedMotion ? 0 : Math.sin(time * 1.65) * 0.085;
      const rightSway = reducedMotion ? 0 : Math.sin(time * 1.65 + 1.1) * 0.085;
      const leftFlicker = 0.5 + 0.5 * Math.sin(time * 4.7);
      const rightFlicker = 0.5 + 0.5 * Math.sin(time * 4.9 + 1.8);

      const drawEaveHook = (anchorX: number, dir: -1 | 1): void => {
        const shoulderX = anchorX - dir * 13;
        const hookY = capTopY + 1;

        ctx.save();
        ctx.globalAlpha = aBase;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Vermilion lacquer upturned flying-eave bracket extending outward from shoulder curve
        ctx.strokeStyle = isLight ? "#b91c1c" : "#dc2626";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(shoulderX, hookY + 2.2);
        ctx.quadraticCurveTo(anchorX - dir * 5, hookY + 1.6, anchorX + dir * 2.2, hookY - 2.6);
        ctx.stroke();

        // Burnished gold ridge highlight & curled lantern ring
        ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(shoulderX, hookY + 1.1);
        ctx.quadraticCurveTo(anchorX - dir * 5, hookY + 0.4, anchorX + dir * 2.6, hookY - 3.2);
        ctx.moveTo(anchorX, hookY + 0.6);
        ctx.lineTo(anchorX, hookY + 2.8);
        ctx.stroke();

        ctx.fillStyle = isLight ? "#d97706" : "#fde047";
        ctx.beginPath();
        ctx.arc(anchorX, hookY + 2.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const leftLanternX = Math.min(9, capPadX - 7);
      const rightLanternX = capW - leftLanternX;
      const lanternHookY = capTopY + 3.8;

      drawEaveHook(leftLanternX, -1);
      drawEaveHook(rightLanternX, 1);

      drawPalaceLantern(
        ctx,
        leftLanternX,
        lanternHookY,
        0.78,
        leftSway,
        leftFlicker,
        aBase,
        isLight,
      );
      drawPalaceLantern(
        ctx,
        rightLanternX,
        lanternHookY,
        0.78,
        rightSway,
        rightFlicker,
        aBase,
        isLight,
      );

      // Optional smaller perched lantern finials on wide composers (sit upward on eaves, no text overlap)
      if (capW >= 540) {
        for (const frac of [0.28, 0.72] as const) {
          const x = capW * frac;
          const flick = 0.5 + 0.5 * Math.sin(time * 4.3 + frac * 9);
          drawSoftGlow(ctx, x, capTopY - 8, 3.5, 12, "#fb923c", aBase * 0.34);
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.ellipse(x, capTopY - 8, 4.8, 4.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.fillStyle = "#fef08a";
          ctx.globalAlpha = aBase * (0.7 + flick * 0.3);
          ctx.beginPath();
          ctx.arc(x, capTopY - 8, 1.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = aBase;
          ctx.fillStyle = isLight ? "#b45309" : "#fbbf24";
          ctx.fillRect(x - 2.6, capTopY - 12.8, 5.2, 1.4);
          ctx.fillRect(x - 2.6, capTopY - 4.4, 5.2, 1.4);
        }
      }

      if (activeCameo !== null && activeCameo.kind === "dancingLion") {
        drawDancingLionCameo(ctx, activeCameo, layout, time, aBase, isLight);
      }

      bonusPack.drawCap(ctx, state);

      ctx.restore();
    },

    drawCorners(ctx, state) {
      const { layout, isLight, alphaBoost } = state;
      const { corW, corH } = layout;
      const aBase = clamp(0.9 * alphaBoost, 0, 0.96);

      ctx.save();

      // Bottom-left and bottom-right corners only so top eaves & composer prompt text stay spotless
      const bottomCorners = [
        [0, corH, 1, -1],
        [corW, corH, -1, -1],
      ] as const;

      for (const [cx, cy, sx, sy] of bottomCorners) {
        const vig = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        vig.addColorStop(0, isLight ? "rgba(220, 38, 38, 0.13)" : "rgba(245, 158, 11, 0.16)");
        vig.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.globalAlpha = aBase;
        ctx.fillStyle = vig;
        ctx.fillRect(cx - (sx < 0 ? 36 : 0), cy - 36, 36, 36);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);

        // Compact ~22px Chinese huiwen gold fretwork bracket hugging the 16px rounded rim
        ctx.globalAlpha = aBase * 0.88;
        ctx.strokeStyle = isLight ? "#b91c1c" : "rgba(220, 38, 38, 0.78)";
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        ctx.beginPath();
        ctx.moveTo(4.5, 22);
        ctx.lineTo(4.5, 12.5);
        ctx.quadraticCurveTo(4.5, 4.5, 12.5, 4.5);
        ctx.lineTo(22, 4.5);
        ctx.stroke();

        // Burnished gold key-fret meander (huiwen)
        ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
        ctx.lineWidth = 1.05;
        ctx.lineCap = "square";
        ctx.lineJoin = "miter";
        ctx.beginPath();
        ctx.moveTo(4.5, 22);
        ctx.lineTo(4.5, 12.5);
        ctx.quadraticCurveTo(4.5, 4.5, 12.5, 4.5);
        ctx.lineTo(22, 4.5);
        ctx.moveTo(8, 20.5);
        ctx.lineTo(8, 14.5);
        ctx.lineTo(11.5, 14.5);
        ctx.lineTo(11.5, 17.5);
        ctx.lineTo(9.8, 17.5);
        ctx.moveTo(20.5, 8);
        ctx.lineTo(14.5, 8);
        ctx.lineTo(14.5, 11.5);
        ctx.lineTo(17.5, 11.5);
        ctx.lineTo(17.5, 9.8);
        ctx.stroke();

        // Tiny crimson-gold endless-knot diamond nestled into corner bend
        ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
        ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(9.5, 7);
        ctx.lineTo(12, 9.5);
        ctx.lineTo(9.5, 12);
        ctx.lineTo(7, 9.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }

      ctx.restore();
    },
  };
}
