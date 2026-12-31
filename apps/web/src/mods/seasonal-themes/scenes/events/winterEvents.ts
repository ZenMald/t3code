import {
  clamp,
  composerTopYAtX,
  drawHeart,
  drawSnowflakeCrystal,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  hash01,
  lerp,
  smoothstep,
  verticalFade,
  type WeightedEventEntry,
} from "../../drawUtils";
import type { SceneFrameState, SceneLayout } from "../../types";
import {
  drawMeteorStreak,
  drawSteamWisp,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type WinterBonusEventId =
  // Common (7)
  | "snow_globe_shake"
  | "ice_skater"
  | "icicle_drip"
  | "hot_cocoa_mug"
  | "snowball_roll"
  | "snowy_owl"
  | "mitten_drift"
  // Uncommon (8)
  | "polar_bear_walk"
  | "sled_dogs"
  | "ski_jumper"
  | "ice_crystal_bloom"
  | "snow_angel"
  | "mini_igloo"
  | "pine_cone_tumble"
  | "frost_lantern"
  // Rare (6)
  | "reindeer_stag"
  | "steam_train"
  | "freezing_bubble"
  | "winter_comet"
  | "penguin_conga"
  | "snow_castle"
  // Mythic (2)
  | "polar_bear_cubs"
  | "ice_dragon";

export const WINTER_BONUS_EVENTS: readonly WeightedEventEntry<WinterBonusEventId>[] = [
  // Common (7)
  { id: "snow_globe_shake", rarity: "common" },
  { id: "ice_skater", rarity: "common" },
  { id: "icicle_drip", rarity: "common" },
  { id: "hot_cocoa_mug", rarity: "common" },
  { id: "snowball_roll", rarity: "common" },
  { id: "snowy_owl", rarity: "common" },
  { id: "mitten_drift", rarity: "common" },
  // Uncommon (8)
  { id: "polar_bear_walk", rarity: "uncommon" },
  { id: "sled_dogs", rarity: "uncommon" },
  { id: "ski_jumper", rarity: "uncommon" },
  { id: "ice_crystal_bloom", rarity: "uncommon" },
  { id: "snow_angel", rarity: "uncommon" },
  { id: "mini_igloo", rarity: "uncommon" },
  { id: "pine_cone_tumble", rarity: "uncommon" },
  { id: "frost_lantern", rarity: "uncommon" },
  // Rare (6)
  { id: "reindeer_stag", rarity: "rare" },
  { id: "steam_train", rarity: "rare" },
  { id: "freezing_bubble", rarity: "rare" },
  { id: "winter_comet", rarity: "rare" },
  { id: "penguin_conga", rarity: "rare" },
  { id: "snow_castle", rarity: "rare" },
  // Mythic (2)
  { id: "polar_bear_cubs", rarity: "mythic" },
  { id: "ice_dragon", rarity: "mythic" },
];

const WINTER_CAP_BONUS_SET: ReadonlySet<WinterBonusEventId> = new Set<WinterBonusEventId>([
  "snow_globe_shake",
  "ice_skater",
  "icicle_drip",
  "hot_cocoa_mug",
  "snowball_roll",
  "polar_bear_walk",
  "sled_dogs",
  "ski_jumper",
  "pine_cone_tumble",
  "steam_train",
  "penguin_conga",
  "snow_castle",
  "polar_bear_cubs",
]);

export function isWinterBonusCapEvent(id: WinterBonusEventId): boolean {
  return WINTER_CAP_BONUS_SET.has(id);
}

interface ActiveWinterBonus {
  id: WinterBonusEventId;
  elapsed: number;
  duration: number;
  dir: 1 | -1;
  anchorX: number;
  anchorY: number;
  seed: number;
  side: "left" | "right";
}

function drawTinyPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  w: number,
  isLight: boolean,
): void {
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(x - 1, baseY - h * 0.22, 2, h * 0.22);
  const layers = 3;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const bY = baseY - h * 0.16 - t * h * 0.56;
    const topY = bY - h * (0.44 - t * 0.05);
    const hw = w * 0.5 * (1 - t * 0.25);
    ctx.fillStyle = isLight ? "#166534" : "#15803d";
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - hw, bY);
    ctx.lineTo(x + hw, bY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f0f9ff";
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - hw * 0.52, lerp(topY, bY, 0.45));
    ctx.lineTo(x + hw * 0.52, lerp(topY, bY, 0.45));
    ctx.closePath();
    ctx.fill();
  }
}

function drawPolarBearFigure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  scale: number,
  stridePhase: number,
  headDip: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const fur = isLight ? "#f8fafc" : "#f1f7ff";
  const shade = isLight ? "#bae6fd" : "#93c5fd";
  const outline = isLight ? "#334155" : "rgba(186, 230, 253, 0.65)";

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const bob = Math.abs(Math.sin(stridePhase)) * 0.7;
  const legA = Math.sin(stridePhase) * 2.4;
  const legB = Math.sin(stridePhase + Math.PI) * 2.4;

  // Far legs
  ctx.fillStyle = shade;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.7;
  for (const [lx, shift] of [
    [-5.8, legB],
    [4.4, legA],
  ] as const) {
    ctx.beginPath();
    ctx.roundRect(lx + shift * 0.55 - 1.6, -6.2, 3.2, 6.2, 1.3);
    ctx.fill();
    ctx.stroke();
  }

  // Fluffy rounded torso
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(-0.6, -8.8 - bob, 9.2, 5.4, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle icy belly shade
  ctx.fillStyle = shade;
  ctx.globalAlpha = clamp(alpha * 0.35, 0, 1);
  ctx.beginPath();
  ctx.ellipse(-1.2, -6.6 - bob, 6.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Near legs
  ctx.fillStyle = fur;
  for (const [lx, shift] of [
    [-4.2, legA],
    [5.8, legB],
  ] as const) {
    ctx.beginPath();
    ctx.roundRect(lx + shift * 0.65 - 1.7, -6.4, 3.4, 6.4, 1.4);
    ctx.fill();
    ctx.stroke();
  }

  // Pom tail
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.arc(-9.8, -9.2 - bob, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head & muzzle
  ctx.save();
  ctx.translate(7.8, -10.5 - bob);
  ctx.rotate(headDip);
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(1.6, -0.4, 4.4, 3.4, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.beginPath();
  ctx.ellipse(5.4, 0.2, 2.2, 1.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Round ear
  ctx.beginPath();
  ctx.arc(-0.4, -3.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eye & button nose
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(3.0, -1.2, 0.72, 0, Math.PI * 2);
  ctx.arc(7.1, -0.1, 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawBabyPenguin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  waddlePhase: number,
  scarfColor: string,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const tilt = Math.sin(waddlePhase) * 0.14;
  const hop = Math.abs(Math.sin(waddlePhase)) * 1.6;
  const coat = isLight ? "#1e293b" : "#0f172a";
  const coatRim = isLight ? "#475569" : "#64748b";

  ctx.save();
  ctx.translate(x, y - hop);
  ctx.scale(dir, 1);
  ctx.rotate(tilt);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Orange feet
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.ellipse(-1.8, -0.5, 2.1, 0.9, 0, 0, Math.PI * 2);
  ctx.ellipse(2.0, -0.5, 2.1, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tuxedo body
  ctx.fillStyle = coat;
  ctx.strokeStyle = coatRim;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.ellipse(0, -6.2, 4.4, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White belly
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(1.1, -5.8, 2.7, 4.4, 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.arc(0.4, -12.2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Scarf
  ctx.fillStyle = scarfColor;
  ctx.beginPath();
  ctx.roundRect(-3.2, -10.2, 6.8, 1.9, 0.8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2.4, -9.2);
  ctx.lineTo(-4.8, -6.2);
  ctx.lineTo(-3.2, -5.8);
  ctx.lineTo(-1.2, -8.5);
  ctx.closePath();
  ctx.fill();

  // Flipper
  ctx.save();
  ctx.translate(-0.8, -7.2);
  ctx.rotate(-0.35 + Math.sin(waddlePhase * 2) * 0.25);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(0, 2.2, 1.3, 3.0, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Beak & eye
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(3.2, -12.4);
  ctx.lineTo(6.1, -11.6);
  ctx.lineTo(3.2, -11.0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(1.9, -12.7, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(2.1, -12.7, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function createWinterBonusPack(): ThemeEventPack<WinterBonusEventId> {
  let active: ActiveWinterBonus | null = null;

  function pickCapAnchorX(layout: SceneLayout, margin = 34): number {
    const { left, right } = getCapFlatSpan(layout, margin);
    return right > left + 10 ? lerp(left, right, 0.14 + Math.random() * 0.72) : layout.capW * 0.5;
  }

  return {
    entries: WINTER_BONUS_EVENTS,

    isActive(): boolean {
      return active !== null;
    },

    clear(): void {
      active = null;
    },

    launch(id: WinterBonusEventId, layout: SceneLayout): boolean {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const seed = Math.random() * 100;
      const marginAnchor = pickMarginAnchorX(layout);

      const durations: Record<WinterBonusEventId, number> = {
        snow_globe_shake: 7.4,
        ice_skater: 6.8,
        icicle_drip: 6.4,
        hot_cocoa_mug: 7.6,
        snowball_roll: 5.8,
        snowy_owl: 8.6,
        mitten_drift: 9.2,
        polar_bear_walk: 8.6,
        sled_dogs: 7.2,
        ski_jumper: 6.2,
        ice_crystal_bloom: 8.6,
        snow_angel: 8.6,
        mini_igloo: 9.0,
        pine_cone_tumble: 6.4,
        frost_lantern: 9.4,
        reindeer_stag: 9.2,
        steam_train: 8.8,
        freezing_bubble: 8.8,
        winter_comet: 4.4,
        penguin_conga: 8.6,
        snow_castle: 8.6,
        polar_bear_cubs: 10.6,
        ice_dragon: 11.2,
      };

      const isMargin = id === "snow_angel" || id === "mini_igloo" || id === "reindeer_stag";
      const anchorX = isWinterBonusCapEvent(id)
        ? pickCapAnchorX(layout, id === "snow_castle" ? 42 : 30)
        : isMargin
          ? marginAnchor.x
          : layout.bgW * (0.2 + Math.random() * 0.6);

      const anchorY = isMargin
        ? Math.max(80, layout.bgH - (id === "snow_angel" ? 38 : 16))
        : clamp(layout.bgH * (0.18 + Math.random() * 0.18), 46, Math.max(80, layout.bgH * 0.42));

      active = {
        id,
        elapsed: 0,
        duration: durations[id],
        dir,
        anchorX,
        anchorY,
        seed,
        side: marginAnchor.side,
      };
      return true;
    },

    update(state: SceneFrameState): void {
      if (!active || state.reducedMotion || state.dtSeconds <= 0) return;
      const dt = Math.min(state.dtSeconds, 0.1) * state.tuning.speed;
      active.elapsed += dt;
      if (active.elapsed >= active.duration) {
        active = null;
      }
    },

    drawBg(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      if (!active || isWinterBonusCapEvent(active.id)) return;
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      if (layout.bgW <= 0 || layout.bgH <= 0) return;

      const u = clamp(active.elapsed / active.duration, 0, 1);
      const env = eventEnvelope(u, 0.12, 0.15);
      const baseAlpha = clamp(env * alphaBoost, 0, 1);
      if (baseAlpha <= 0.01) return;

      switch (active.id) {
        case "snowy_owl": {
          const span = layout.bgW + 120;
          const x = active.dir === 1 ? -60 + u * span : layout.bgW + 60 - u * span;
          const y = active.anchorY - Math.sin(u * Math.PI) * 28 + Math.sin(u * 11) * 4;
          const fade = Math.max(0.55, verticalFade(y, layout.bgH));
          const a = clamp(baseAlpha * fade * 0.94, 0, 1);
          const flap = reducedMotion ? 0.2 : Math.sin(time * 5.2 + active.seed);

          ctx.save();
          ctx.translate(x, y);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const body = isLight ? "#f8fafc" : "#f1f5f9";
          const speck = isLight ? "#475569" : "#64748b";
          const rim = isLight ? "#334155" : "#cbd5e1";

          // Tail fan
          ctx.fillStyle = body;
          ctx.strokeStyle = rim;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(-21, -3.5);
          ctx.lineTo(-19, 3.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Far wing
          ctx.save();
          ctx.translate(0, -1.5);
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.quadraticCurveTo(-5, -15 - flap * 11, -18, -7 - flap * 14);
          ctx.quadraticCurveTo(-8, -2 - flap * 4, -2, 1.5);
          ctx.closePath();
          ctx.fillStyle = isLight ? "#e2e8f0" : "#dbeafe";
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Plump oval body
          ctx.fillStyle = body;
          ctx.beginPath();
          ctx.ellipse(0, 0, 11.5, 5.2, -0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Near sweeping wing with speckled tips
          ctx.save();
          ctx.translate(1, 0.5);
          const tipY = -4 + flap * 15;
          ctx.fillStyle = body;
          ctx.beginPath();
          ctx.moveTo(5, -1);
          ctx.quadraticCurveTo(-3, tipY - 7, -18, tipY);
          ctx.quadraticCurveTo(-9, tipY * 0.5 + 3.5, -2, 2.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = speck;
          for (let k = 0; k < 4; k++) {
            const fx = -9 - k * 2.1;
            const fy = lerp(tipY * 0.4, tipY, k / 4);
            ctx.beginPath();
            ctx.ellipse(fx, fy, 1.25, 0.65, -0.25, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Round snowy owl head
          ctx.fillStyle = body;
          ctx.beginPath();
          ctx.arc(10.2, -1.6, 5.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Golden eye & dark beak
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(12.2, -2.2, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(12.4, -2.2, 0.65, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(14.8, -1.6);
          ctx.lineTo(17.2, -0.8);
          ctx.lineTo(14.6, -0.1);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          break;
        }

        case "mitten_drift": {
          const y = lerp(-24, layout.bgH - 22, u);
          const sway = Math.sin(u * Math.PI * 4.2 + active.seed) * 34;
          const x = clamp(active.anchorX + sway, 26, Math.max(28, layout.bgW - 26));
          const rot = Math.cos(u * Math.PI * 4.2 + active.seed) * 0.42;
          const a = clamp(baseAlpha * Math.max(0.5, verticalFade(y, layout.bgH)), 0, 1);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.globalAlpha = a;

          // Knitted red mitten body
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = isLight ? "#7f1d1d" : "#fca5a5";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.roundRect(-7.5, -11, 15, 19, [7.5, 7.5, 3, 3]);
          ctx.fill();
          ctx.stroke();

          // Thumb
          ctx.beginPath();
          ctx.ellipse(8.2, 0.5, 3.6, 2.3, -0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // White Nordic stripes
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(-7.0, -3.5, 14.0, 2.6);
          ctx.fillRect(-7.0, 1.8, 14.0, 1.8);

          // Tiny snowflake stitch
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 0.7;
          ctx.save();
          ctx.translate(0, -6.8);
          drawSnowflakeCrystal(ctx, 2.6);
          ctx.restore();

          // Fluffy ribbed white cuff
          ctx.fillStyle = "#f8fafc";
          ctx.strokeStyle = isLight ? "#94a3b8" : "#cbd5e1";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.roundRect(-8.4, 6.2, 16.8, 4.6, 1.8);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "ice_crystal_bloom": {
          const cx = active.anchorX;
          const cy = active.anchorY;
          const fade = Math.max(0.55, verticalFade(cy, layout.bgH));
          const bloom = easeOutCubic(clamp(u / 0.32, 0, 1));
          const maxR = 32;
          const r = maxR * bloom;
          const rot = reducedMotion ? 0.2 : u * 1.15;
          const a = clamp(baseAlpha * fade * 0.92, 0, 1);

          ctx.save();
          drawSoftGlow(
            ctx,
            cx,
            cy,
            6 * bloom,
            maxR * 1.35 * bloom,
            isLight ? "#38bdf8" : "#bae6fd",
            a * (isLight ? 0.42 : 0.65),
          );

          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.globalAlpha = a;
          ctx.lineCap = "round";

          // 6 major dendritic branches + 6 delicate secondary spears
          for (let i = 0; i < 12; i++) {
            const ang = (i * Math.PI) / 6;
            const isMajor = i % 2 === 0;
            const len = isMajor ? r : r * 0.68;
            const cos = Math.cos(ang);
            const sin = Math.sin(ang);

            ctx.strokeStyle = isLight
              ? isMajor
                ? "#0284c7"
                : "#38bdf8"
              : isMajor
                ? "#f0f9ff"
                : "#7dd3fc";
            ctx.lineWidth = isMajor ? 1.55 : 1.05;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(cos * len, sin * len);
            ctx.stroke();

            if (isMajor) {
              for (const frac of [0.38, 0.68]) {
                const bx = cos * len * frac;
                const by = sin * len * frac;
                const bLen = len * (frac < 0.5 ? 0.34 : 0.24);
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang + 0.58) * bLen, by + Math.sin(ang + 0.58) * bLen);
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang - 0.58) * bLen, by + Math.sin(ang - 0.58) * bLen);
                ctx.stroke();
              }
            }
          }

          // Hexagonal crystalline inner filigree ring
          ctx.strokeStyle = isLight ? "#0369a1" : "#e0f2fe";
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          for (let i = 0; i <= 6; i++) {
            const ang = (i * Math.PI) / 3;
            const px = Math.cos(ang) * r * 0.36;
            const py = Math.sin(ang) * r * 0.36;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Shimmering core star
          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 0, 0, 5.5 * bloom, -rot * 1.6);
          ctx.restore();
          break;
        }

        case "snow_angel": {
          const cx = active.anchorX;
          const cy = active.anchorY;
          const impressionAlpha = smoothstep(0.16, 0.55, u) * smoothstep(1, 0.84, u) * alphaBoost;
          const figureAlpha = smoothstep(0, 0.12, u) * smoothstep(0.74, 0.62, u) * alphaBoost;
          const sweep = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(u * Math.PI * 10);

          ctx.save();
          ctx.translate(cx, cy);

          // Glowing pale-blue carved snow angel impression
          if (impressionAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = clamp(impressionAlpha * (isLight ? 0.78 : 0.85), 0, 1);
            drawSoftGlow(ctx, 0, 0, 8, 28, "#7dd3fc", clamp(impressionAlpha * 0.45, 0, 1));
            ctx.fillStyle = isLight ? "rgba(56, 189, 248, 0.36)" : "rgba(186, 230, 253, 0.42)";
            ctx.strokeStyle = isLight ? "#0284c7" : "#e0f2fe";
            ctx.lineWidth = 1.0;

            // Angel wings
            for (const side of [-1, 1] as const) {
              ctx.beginPath();
              ctx.moveTo(side * 3, -5);
              ctx.quadraticCurveTo(side * 16, -13, side * 19, -2);
              ctx.quadraticCurveTo(side * 15, 5, side * 4, 2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            // Gown triangle & halo head
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(-10, 13);
            ctx.quadraticCurveTo(0, 15.5, 10, 13);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, -10.5, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            drawSparkleStar(ctx, -14, -7, 2.8, time * 1.8);
            drawSparkleStar(ctx, 14, -6, 2.6, -time * 1.5);
            ctx.restore();
          }

          // Bundled tiny figure waving arms & legs in the snow
          if (figureAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = clamp(figureAlpha, 0, 1);
            const armAngle = lerp(0.25, -0.75, sweep);
            const legSpread = lerp(2.2, 7.4, sweep);

            // Legs in snow pants & boots
            ctx.strokeStyle = "#1d4ed8";
            ctx.lineWidth = 3.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-2, 3);
            ctx.lineTo(-legSpread, 11.5);
            ctx.moveTo(2, 3);
            ctx.lineTo(legSpread, 11.5);
            ctx.stroke();

            // Waving parka arms
            ctx.strokeStyle = "#dc2626";
            ctx.lineWidth = 3.0;
            for (const side of [-1, 1] as const) {
              const ax = side * Math.cos(armAngle) * 11;
              const ay = -4.5 + Math.sin(armAngle) * 9.5;
              ctx.beginPath();
              ctx.moveTo(side * 3, -4.5);
              ctx.lineTo(ax, ay);
              ctx.stroke();
              ctx.fillStyle = "#f8fafc";
              ctx.beginPath();
              ctx.arc(ax, ay, 1.7, 0, Math.PI * 2);
              ctx.fill();
            }

            // Cozy red parka torso
            ctx.fillStyle = "#dc2626";
            ctx.beginPath();
            ctx.roundRect(-4.6, -6.8, 9.2, 10.2, 3.2);
            ctx.fill();

            // Head & pom-pom beanie
            ctx.fillStyle = "#fde68a";
            ctx.beginPath();
            ctx.arc(0, -10.2, 3.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#0284c7";
            ctx.beginPath();
            ctx.arc(0, -11.0, 3.5, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, -14.8, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.restore();
          break;
        }

        case "mini_igloo": {
          const cx = active.anchorX;
          const baseY = active.anchorY;
          const rise = easeOutBack(clamp(u / 0.18, 0, 1)) * smoothstep(1, 0.86, u);
          const a = clamp(baseAlpha, 0, 1);

          ctx.save();
          ctx.translate(cx, baseY);
          ctx.scale(rise, rise);
          ctx.globalAlpha = a;

          // Warm amber lantern glow radiating from arched doorway
          const pulse = reducedMotion ? 0.85 : 0.72 + 0.28 * Math.sin(time * 3.2);
          drawSoftGlow(ctx, 2, -6.5, 5, 22, "#fbbf24", clamp(a * pulse * 0.75, 0, 1));
          ctx.globalAlpha = a;

          // Domed ice-block shell
          const domeGrad = ctx.createLinearGradient(0, -24, 0, 0);
          domeGrad.addColorStop(0, isLight ? "#f8fafc" : "#f0f9ff");
          domeGrad.addColorStop(1, isLight ? "#bae6fd" : "#93c5fd");
          ctx.fillStyle = domeGrad;
          ctx.strokeStyle = isLight ? "#0284c7" : "#bae6fd";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, 21, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Curved ice-block courses
          ctx.strokeStyle = isLight ? "rgba(2, 132, 199, 0.36)" : "rgba(56, 189, 248, 0.38)";
          ctx.lineWidth = 0.75;
          for (const rowY of [-6.5, -13]) {
            const halfSpan = Math.sqrt(Math.max(1, 21 * 21 - rowY * rowY));
            ctx.beginPath();
            ctx.moveTo(-halfSpan, rowY);
            ctx.lineTo(halfSpan, rowY);
            ctx.stroke();
          }
          for (const vx of [-11, 0, 11]) {
            ctx.beginPath();
            ctx.moveTo(vx, -6.5);
            ctx.lineTo(vx, -13);
            ctx.stroke();
          }
          for (const vx of [-6, 6]) {
            ctx.beginPath();
            ctx.moveTo(vx, -13);
            ctx.lineTo(vx * 0.8, -19);
            ctx.stroke();
          }

          // Protruding arched tunnel doorway with warm amber interior
          ctx.fillStyle = isLight ? "#e0f2fe" : "#dbeafe";
          ctx.strokeStyle = isLight ? "#0284c7" : "#93c5fd";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(2, 0, 8.6, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          const doorGrad = ctx.createRadialGradient(2, -4, 1, 2, -3, 7.2);
          doorGrad.addColorStop(0, "#fef08a");
          doorGrad.addColorStop(0.6, "#f59e0b");
          doorGrad.addColorStop(1, "#92400e");
          ctx.fillStyle = doorGrad;
          ctx.beginPath();
          ctx.arc(2, 0, 6.2, Math.PI, 0);
          ctx.closePath();
          ctx.fill();

          // Subtle chimney smoke wisp
          drawSteamWisp(ctx, -4, -21, 14, time * 2.2, isLight ? "#64748b" : "#e2e8f0", a * 0.55);
          ctx.restore();
          break;
        }

        case "frost_lantern": {
          const y = lerp(layout.bgH - 12, -24, u);
          const x = clamp(
            active.anchorX + Math.sin(u * Math.PI * 3 + active.seed) * 24,
            24,
            Math.max(26, layout.bgW - 24),
          );
          const fade = Math.max(0.45, verticalFade(y, layout.bgH));
          const a = clamp(baseAlpha * fade * 0.94, 0, 1);
          const sway = reducedMotion ? 0 : Math.cos(u * Math.PI * 3 + active.seed) * 0.08;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(sway);

          drawSoftGlow(ctx, 0, 0, 6, 26, "#38bdf8", a * (isLight ? 0.52 : 0.82));

          ctx.globalAlpha = a;
          // Hexagonal ice-blue paper lantern body
          const lanGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
          lanGrad.addColorStop(0, "#ffffff");
          lanGrad.addColorStop(0.5, "#bae6fd");
          lanGrad.addColorStop(1, "#0284c7");
          ctx.fillStyle = lanGrad;
          ctx.strokeStyle = isLight ? "#0369a1" : "#e0f2fe";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-6, -11);
          ctx.lineTo(6, -11);
          ctx.lineTo(10, -2);
          ctx.lineTo(7, 10);
          ctx.lineTo(-7, 10);
          ctx.lineTo(-10, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Filigree ribs & crystal star
          ctx.strokeStyle = isLight ? "rgba(3, 105, 161, 0.5)" : "rgba(255, 255, 255, 0.55)";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-3.2, -11);
          ctx.lineTo(-4.2, 10);
          ctx.moveTo(3.2, -11);
          ctx.lineTo(4.2, 10);
          ctx.stroke();

          // Top cap & hanging silver tassel
          ctx.fillStyle = isLight ? "#1e293b" : "#94a3b8";
          ctx.fillRect(-5.5, -12.6, 11, 2);
          ctx.fillRect(-4.5, 10, 9, 1.8);
          ctx.strokeStyle = isLight ? "#38bdf8" : "#e0f2fe";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 11.8);
          ctx.quadraticCurveTo(sway * 18, 16, -sway * 14, 21);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 0, -1, 3.8, time * 1.4);
          ctx.restore();
          break;
        }

        case "reindeer_stag": {
          const cx = active.anchorX;
          const baseY = active.anchorY;
          const facing: 1 | -1 = active.side === "left" ? 1 : -1;
          const walkIn = smoothstep(0, 0.2, u);
          const walkOut = smoothstep(0.82, 1, u);
          const offsetX = (1 - walkIn) * -facing * 26 + walkOut * facing * 28;
          const stepPhase = (walkIn < 1 ? u * 26 : walkOut > 0 ? u * 26 : 0) * Math.PI;
          const a = clamp(baseAlpha * 0.94, 0, 1);

          ctx.save();
          ctx.translate(cx + offsetX, baseY);
          ctx.scale(facing, 1);
          ctx.globalAlpha = a;

          const sil = isLight ? "#1e293b" : "#cbd5e1";
          const rim = isLight ? "#0284c7" : "#f8fafc";
          const stride = Math.sin(stepPhase) * 2.5;

          // Slender legs
          ctx.strokeStyle = sil;
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-7.5, -13);
          ctx.lineTo(-9.0 - stride, 0);
          ctx.moveTo(-5.2, -13);
          ctx.lineTo(-4.8 + stride, 0);
          ctx.moveTo(6.2, -13);
          ctx.lineTo(5.6 + stride, 0);
          ctx.moveTo(8.2, -13);
          ctx.lineTo(9.4 - stride, 0);
          ctx.stroke();

          // Torso & proud arched neck
          ctx.fillStyle = sil;
          ctx.beginPath();
          ctx.ellipse(0, -16.2, 11.5, 5.2, -0.06, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(6.5, -17.5);
          ctx.quadraticCurveTo(10.5, -24, 12.2, -29.5);
          ctx.lineTo(15.2, -28.8);
          ctx.quadraticCurveTo(13.2, -22, 10.6, -15);
          ctx.closePath();
          ctx.fill();

          // Head & muzzle
          ctx.beginPath();
          ctx.ellipse(14.5, -30.2, 4.6, 2.5, 0.14, 0, Math.PI * 2);
          ctx.fill();
          // Ear
          ctx.beginPath();
          ctx.ellipse(11.4, -32.4, 1.3, 2.4, -0.5, 0, Math.PI * 2);
          ctx.fill();

          // Majestic branching antlers
          ctx.strokeStyle = sil;
          ctx.lineWidth = 1.25;
          for (const ox of [-0.8, 1.0]) {
            ctx.beginPath();
            ctx.moveTo(12.2 + ox, -32);
            ctx.quadraticCurveTo(9.5 + ox, -38.5, 6.2 + ox, -43.5);
            ctx.moveTo(10.2 + ox, -36.5);
            ctx.lineTo(14.5 + ox, -39.5);
            ctx.moveTo(8.4 + ox, -39.5);
            ctx.lineTo(11.4 + ox, -43.2);
            ctx.moveTo(7.4 + ox, -41.5);
            ctx.lineTo(4.0 + ox, -41.2);
            ctx.stroke();
          }

          // Crisp moonlit frost highlight along back
          ctx.strokeStyle = rim;
          ctx.globalAlpha = clamp(a * 0.55, 0, 1);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-9, -18.5);
          ctx.quadraticCurveTo(0, -21.8, 8.5, -19);
          ctx.stroke();

          // Visible warm frosty breath puffs while paused
          if (u > 0.22 && u < 0.8) {
            const breathCycle = ((u - 0.22) * 3.4) % 1;
            const bFade = smoothstep(0, 0.15, breathCycle) * smoothstep(1, 0.35, breathCycle);
            for (let b = 0; b < 3; b++) {
              const frac = clamp(breathCycle - b * 0.12, 0, 1);
              if (frac <= 0) continue;
              const bx = 19 + frac * 14;
              const by = -29.2 - frac * 8 + Math.sin(frac * 5 + b) * 1.5;
              const br = 2.0 + frac * 4.5;
              drawSoftGlow(
                ctx,
                bx,
                by,
                br * 0.45,
                br * 1.4,
                isLight ? "#e0f2fe" : "#f8fafc",
                clamp(a * bFade * (1 - frac * 0.5) * 0.72, 0, 1),
              );
            }
          }

          ctx.restore();
          break;
        }

        case "freezing_bubble": {
          const span = layout.bgW * 0.55;
          const startX = active.dir === 1 ? layout.bgW * 0.2 : layout.bgW * 0.8;
          const x = startX + active.dir * span * u;
          const y = active.anchorY + Math.sin(u * Math.PI * 2.5 + active.seed) * 18;
          const fade = Math.max(0.55, verticalFade(y, layout.bgH));
          const popAt = 0.82;
          const r = 18;

          ctx.save();
          ctx.translate(x, y);

          if (u < popAt) {
            const freezeU = smoothstep(0.28, 0.78, u);
            const a = clamp(smoothstep(0, 0.12, u) * fade * alphaBoost * 0.94, 0, 1);

            // Iridescent soap bubble shell
            const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.18)");
            grad.addColorStop(0.68, `rgba(125, 211, 252, ${0.14 + freezeU * 0.18})`);
            grad.addColorStop(0.88, "rgba(196, 181, 253, 0.34)");
            grad.addColorStop(1, "rgba(244, 114, 182, 0.42)");
            ctx.globalAlpha = a;
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = isLight ? "#0284c7" : "#e0f2fe";
            ctx.lineWidth = 1.1;
            ctx.stroke();

            // Specular highlight arc
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.8;
            ctx.lineCap = "round";
            ctx.globalAlpha = a * 0.85;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.76, -2.5, -1.75);
            ctx.stroke();

            // Branching frost fern crystals spreading across the bubble mid-air
            if (freezeU > 0.02) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
              ctx.clip();
              ctx.strokeStyle = isLight ? "#0369a1" : "#ffffff";
              ctx.lineWidth = 0.85;
              ctx.globalAlpha = a * freezeU * 0.88;
              const branches = 7;
              for (let b = 0; b < branches; b++) {
                const baseAng = -Math.PI * 0.5 + (b - 3) * 0.42;
                const len = r * 1.65 * freezeU;
                const ox = Math.sin((b - 3) * 0.5) * 4;
                const oy = r - 1;
                const ex = ox + Math.cos(baseAng) * len;
                const ey = oy + Math.sin(baseAng) * len;
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(ex, ey);
                const mx = lerp(ox, ex, 0.55);
                const my = lerp(oy, ey, 0.55);
                ctx.moveTo(mx, my);
                ctx.lineTo(
                  mx + Math.cos(baseAng + 0.55) * 6 * freezeU,
                  my + Math.sin(baseAng + 0.55) * 6 * freezeU,
                );
                ctx.moveTo(mx, my);
                ctx.lineTo(
                  mx + Math.cos(baseAng - 0.55) * 6 * freezeU,
                  my + Math.sin(baseAng - 0.55) * 6 * freezeU,
                );
                ctx.stroke();
              }
              ctx.restore();
            }
          } else {
            // Pop into shimmering diamond-dust sparkles
            const popU = clamp((u - popAt) / (1 - popAt), 0, 1);
            const popAlpha = clamp((1 - popU) * fade * alphaBoost, 0, 1);
            for (let k = 0; k < 14; k++) {
              const ang = (k / 14) * Math.PI * 2 + active.seed;
              const dist = r * 0.75 + popU * (20 + hash01(k * 7.3) * 14);
              const px = Math.cos(ang) * dist;
              const py = Math.sin(ang) * dist + popU * popU * 10;
              ctx.fillStyle = k % 2 === 0 ? "#ffffff" : "#7dd3fc";
              ctx.globalAlpha = popAlpha;
              drawSparkleStar(
                ctx,
                px,
                py,
                (3.6 - popU * 1.8) * (0.7 + hash01(k * 3.1) * 0.5),
                popU * 3,
              );
            }
          }

          ctx.restore();
          break;
        }

        case "winter_comet": {
          const x0 = active.dir === 1 ? layout.bgW * 0.08 : layout.bgW * 0.92;
          const x1 = active.dir === 1 ? layout.bgW * 0.88 : layout.bgW * 0.12;
          const y0 = Math.max(22, layout.bgH * 0.1);
          const y1 = Math.max(84, layout.bgH * 0.36);
          const a = clamp(alphaBoost * 0.96, 0, 1);

          drawMeteorStreak(
            ctx,
            x0,
            y0,
            x1,
            y1,
            u,
            isLight ? "#0284c7" : "#f0f9ff",
            isLight ? "#38bdf8" : "#60a5fa",
            a,
          );

          // Trailing crystal sparkles
          for (let k = 0; k < 6; k++) {
            const tu = u - 0.03 - k * 0.032;
            if (tu <= 0 || tu >= 1) continue;
            const sx = lerp(x0, x1, tu) + Math.sin(k * 5.2 + active.seed) * 5;
            const sy = lerp(y0, y1, tu) + Math.cos(k * 4.1 + active.seed) * 4;
            ctx.save();
            ctx.fillStyle = isLight ? "#0284c7" : "#e0f2fe";
            ctx.globalAlpha = clamp(a * (1 - k / 7) * smoothstep(1, 0.75, u), 0, 1);
            drawSparkleStar(ctx, sx, sy, 3.0 - k * 0.32, time * 2 + k);
            ctx.restore();
          }
          break;
        }

        case "ice_dragon": {
          const span = layout.bgW + 220;
          const headX = active.dir === 1 ? -110 + u * span : layout.bgW + 110 - u * span;
          const baseY = active.anchorY;
          const a = clamp(baseAlpha * 0.94, 0, 1);
          const segments = 18;
          const spacing = 8.5;

          const pts: Array<{ x: number; y: number; r: number }> = [];
          for (let i = 0; i < segments; i++) {
            const sx = headX - active.dir * i * spacing;
            const wave = Math.sin(time * 3.4 - i * 0.45 + active.seed) * (8 + i * 0.45);
            const sy = baseY + wave - Math.sin(u * Math.PI) * 18;
            const taper = 1 - (i / segments) * 0.78;
            pts.push({ x: sx, y: sy, r: 4.8 * taper });
          }

          ctx.save();
          // Shimmering diamond-dust frost breath streaming ahead of dragon head
          const head = pts[0];
          if (head) {
            const headFade = Math.max(0.55, verticalFade(head.y, layout.bgH));
            for (let b = 0; b < 9; b++) {
              const frac = (time * 1.4 + b * 0.13) % 1;
              const bx = head.x + active.dir * (10 + frac * 42);
              const by = head.y + Math.sin(b * 3.1 + time * 4) * (2 + frac * 11);
              const ba = clamp(a * headFade * (1 - frac) * 0.78, 0, 1);
              drawSoftGlow(ctx, bx, by, 1.5, 6.5 * (1 - frac * 0.4), "#7dd3fc", ba);
              if (b % 2 === 0) {
                ctx.fillStyle = "#ffffff";
                ctx.globalAlpha = ba;
                drawSparkleStar(ctx, bx, by, 2.6 * (1 - frac * 0.5), time * 3 + b);
              }
            }
          }

          // Ethereal serpentine glow & crystalline body segments (tail -> head)
          for (let i = segments - 1; i >= 0; i--) {
            const p = pts[i];
            if (!p) continue;
            const segFade = Math.max(0.5, verticalFade(p.y, layout.bgH));
            const sa = clamp(a * segFade, 0, 1);
            drawSoftGlow(
              ctx,
              p.x,
              p.y,
              p.r * 0.65,
              p.r * 2.4,
              isLight ? "#38bdf8" : "#7dd3fc",
              sa * (isLight ? 0.42 : 0.62),
            );
            ctx.globalAlpha = sa;
            ctx.fillStyle =
              i % 2 === 0 ? (isLight ? "#0284c7" : "#e0f2fe") : isLight ? "#38bdf8" : "#bae6fd";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();

            // Crystalline dorsal spine fins
            if (i > 1 && i < segments - 2 && i % 2 === 0) {
              ctx.fillStyle = isLight ? "#0369a1" : "#ffffff";
              ctx.beginPath();
              ctx.moveTo(p.x - active.dir * 2, p.y - p.r * 0.7);
              ctx.lineTo(p.x - active.dir * 5.5, p.y - p.r - 4.2);
              ctx.lineTo(p.x + active.dir * 2.5, p.y - p.r * 0.8);
              ctx.closePath();
              ctx.fill();
            }

            // Sweeping frost wings anchored at segment 4
            if (i === 4) {
              const wingFlap = reducedMotion ? 0 : Math.sin(time * 4.4) * 9;
              ctx.fillStyle = isLight ? "rgba(56, 189, 248, 0.48)" : "rgba(186, 230, 253, 0.45)";
              ctx.strokeStyle = isLight ? "#0284c7" : "#f0f9ff";
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y - 2);
              ctx.quadraticCurveTo(
                p.x - active.dir * 14,
                p.y - 22 + wingFlap,
                p.x - active.dir * 30,
                p.y - 10 + wingFlap,
              );
              ctx.quadraticCurveTo(
                p.x - active.dir * 16,
                p.y - 4 + wingFlap * 0.4,
                p.x - active.dir * 4,
                p.y + 1,
              );
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }

          // Sculpted horned dragon head
          if (head) {
            const hf = Math.max(0.55, verticalFade(head.y, layout.bgH));
            ctx.save();
            ctx.translate(head.x, head.y);
            ctx.scale(active.dir, 1);
            ctx.globalAlpha = clamp(a * hf, 0, 1);

            ctx.fillStyle = isLight ? "#0284c7" : "#f0f9ff";
            ctx.beginPath();
            ctx.moveTo(-4, -4.5);
            ctx.lineTo(10, -2.2);
            ctx.lineTo(12, 1.2);
            ctx.lineTo(2, 4.0);
            ctx.lineTo(-5, 3.0);
            ctx.closePath();
            ctx.fill();

            // Swept crystal horns
            ctx.strokeStyle = isLight ? "#0369a1" : "#ffffff";
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(-1, -4);
            ctx.lineTo(-10, -10.5);
            ctx.moveTo(1, -3.5);
            ctx.lineTo(-6, -9);
            ctx.stroke();

            // Glowing sapphire eye
            ctx.fillStyle = "#38bdf8";
            ctx.beginPath();
            ctx.arc(4.5, -1.0, 1.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.restore();
          break;
        }

        default:
          break;
      }
    },

    drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      if (!active || !isWinterBonusCapEvent(active.id)) return;
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      if (layout.capW <= 0) return;

      const u = clamp(active.elapsed / active.duration, 0, 1);
      const env = eventEnvelope(u, 0.12, 0.14);
      const a = clamp(env * alphaBoost, 0, 1);
      if (a <= 0.01) return;

      const { left, right } = getCapFlatSpan(layout, 20);

      switch (active.id) {
        case "snow_globe_shake": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.14, 0, 1)) * smoothstep(1, 0.88, u);
          const shakeBurst =
            (u > 0.18 && u < 0.42
              ? Math.sin((u - 0.18) * 58) * Math.sin(((u - 0.18) / 0.24) * Math.PI)
              : 0) +
            (u > 0.56 && u < 0.74
              ? Math.sin((u - 0.56) * 52) * Math.sin(((u - 0.56) / 0.18) * Math.PI) * 0.7
              : 0);
          const tilt = reducedMotion ? 0 : shakeBurst * 0.22;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.rotate(tilt);
          ctx.globalAlpha = a;

          // Glass dome interior
          const domeCy = -17.5;
          const domeR = 13.5;
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, domeCy, domeR, 0, Math.PI * 2);
          ctx.clip();

          const skyGrad = ctx.createLinearGradient(0, domeCy - domeR, 0, domeCy + domeR);
          skyGrad.addColorStop(0, isLight ? "#bae6fd" : "#1e3a5f");
          skyGrad.addColorStop(1, isLight ? "#e0f2fe" : "#38bdf8");
          ctx.fillStyle = skyGrad;
          ctx.fillRect(-domeR, domeCy - domeR, domeR * 2, domeR * 2);

          // Snow hill inside globe
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.ellipse(0, domeCy + 10.5, 13, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Miniature frosted pine inside globe
          drawTinyPine(ctx, 0, domeCy + 8.5, 14.5, 11.5, isLight);

          // Swirling glitter snow flakes inside globe
          const swirlSpeed = reducedMotion ? 0 : 1 + Math.abs(shakeBurst) * 4;
          for (let f = 0; f < 14; f++) {
            const ang = active.seed + f * 1.9 + time * (1.2 + (f % 3) * 0.55) * swirlSpeed;
            const rad = 2.5 + hash01(f * 7.1 + active.seed) * 9.5;
            const fx = Math.cos(ang) * rad;
            const fy = domeCy - 1 + Math.sin(ang * 1.25) * (rad * 0.78);
            ctx.fillStyle = f % 3 === 0 ? "#fde047" : "#ffffff";
            ctx.beginPath();
            ctx.arc(fx, fy, f % 4 === 0 ? 1.15 : 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Crisp glass rim & specular gleam
          ctx.strokeStyle = isLight ? "#0284c7" : "#e0f2fe";
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.arc(0, domeCy, domeR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctx.lineWidth = 1.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(0, domeCy, domeR - 2.3, -2.55, -1.85);
          ctx.stroke();

          // Mahogany wooden base with gold plaque
          ctx.fillStyle = "#7c2d12";
          ctx.strokeStyle = "#431407";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-10.5, -5.8);
          ctx.lineTo(10.5, -5.8);
          ctx.lineTo(12.2, 0.5);
          ctx.lineTo(-12.2, 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.roundRect(-4.2, -3.6, 8.4, 2.2, 0.8);
          ctx.fill();
          ctx.restore();
          break;
        }

        case "ice_skater": {
          const startX = active.dir === 1 ? left : right;
          const endX = active.dir === 1 ? right : left;
          const midX = (startX + endX) * 0.5;
          let x: number;
          let spinning = false;
          let spinAngle = 0;

          if (u < 0.36) {
            x = lerp(startX, midX, easeInOutCubic(u / 0.36));
          } else if (u < 0.64) {
            x = midX;
            spinning = true;
            spinAngle = ((u - 0.36) / 0.28) * Math.PI * 6;
          } else {
            x = lerp(midX, endX, easeInOutCubic((u - 0.64) / 0.36));
          }
          const baseY = composerTopYAtX(x, layout);

          ctx.save();
          // Icy skate-trail glints behind skater
          for (let g = 1; g <= 5; g++) {
            const gx = x - active.dir * g * 10;
            if (gx < left || gx > right) continue;
            const gy = composerTopYAtX(gx, layout) - 1.5;
            ctx.fillStyle = isLight ? "#0284c7" : "#bae6fd";
            ctx.globalAlpha = clamp(a * (1 - g / 6) * 0.78, 0, 1);
            drawSparkleStar(ctx, gx, gy, 2.8 - g * 0.3, time * 2 + g);
          }

          ctx.translate(x, baseY);
          const scaleX = spinning
            ? (Math.cos(spinAngle) >= 0 ? 1 : -1) * Math.max(0.32, Math.abs(Math.cos(spinAngle)))
            : active.dir;
          ctx.scale(scaleX, 1);
          ctx.globalAlpha = a;

          // Silver skate blades
          ctx.strokeStyle = isLight ? "#475569" : "#e2e8f0";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-3.5, -0.5);
          ctx.lineTo(3.5, -0.5);
          ctx.stroke();

          // Standing & extended skating leg
          ctx.strokeStyle = isLight ? "#1e293b" : "#cbd5e1";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -1.5);
          ctx.lineTo(0.4, -9.5);
          if (!spinning) {
            ctx.moveTo(-0.2, -9.2);
            ctx.lineTo(-6.2, -5.8);
          }
          ctx.stroke();

          // Cobalt skating dress / pleated skirt
          ctx.fillStyle = "#0284c7";
          ctx.beginPath();
          ctx.moveTo(-1.2, -16.5);
          ctx.lineTo(2.4, -16.5);
          ctx.lineTo(5.6, -8.5);
          ctx.lineTo(-4.8, -8.5);
          ctx.closePath();
          ctx.fill();

          // White fur hem
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-4.8, -8.5);
          ctx.lineTo(5.6, -8.5);
          ctx.stroke();

          // Graceful arms & fluttering red scarf
          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          if (spinning) {
            ctx.moveTo(0.5, -15.5);
            ctx.quadraticCurveTo(-4.5, -21, -0.8, -24.5);
            ctx.moveTo(0.5, -15.5);
            ctx.quadraticCurveTo(5.5, -21, 1.4, -24.5);
          } else {
            ctx.moveTo(0.5, -15.5);
            ctx.lineTo(7.5, -17.5);
            ctx.moveTo(0.5, -15.5);
            ctx.lineTo(-6.2, -14.2);
          }
          ctx.stroke();

          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0.5, -16.8);
          ctx.quadraticCurveTo(-4.5, -17.5 + Math.sin(time * 9) * 1.6, -8.5, -15.5);
          ctx.stroke();

          // Head & winter bun
          ctx.fillStyle = "#fde68a";
          ctx.beginPath();
          ctx.arc(0.6, -19.8, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#78350f";
          ctx.beginPath();
          ctx.arc(0.2, -20.6, 2.6, Math.PI * 0.9, Math.PI * 2.1);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-2.1, -21.2, 1.3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          if (spinning) {
            ctx.save();
            ctx.fillStyle = isLight ? "#0284c7" : "#ffffff";
            for (let s = 0; s < 4; s++) {
              const ang = spinAngle * 0.5 + (s * Math.PI) / 2;
              const sx = x + Math.cos(ang) * 11;
              const sy = baseY - 14 + Math.sin(ang) * 5;
              ctx.globalAlpha = clamp(a * 0.85, 0, 1);
              drawSparkleStar(ctx, sx, sy, 2.8, ang);
            }
            ctx.restore();
          }
          break;
        }

        case "icicle_drip": {
          const count = 6;
          ctx.save();
          for (let i = 0; i < count; i++) {
            const frac = (i + 0.5) / count;
            const ix = lerp(left + 12, right - 12, frac);
            const rimY = composerTopYAtX(ix, layout);
            const cycle = (u * 2.2 + hash01(i * 11.7 + active.seed)) % 1;

            // Swelling meltwater droplet at icicle tip -> short fall -> sparkle splash
            if (cycle < 0.38) {
              const swell = cycle / 0.38;
              ctx.fillStyle = isLight ? "#0284c7" : "#e0f2fe";
              ctx.globalAlpha = clamp(a * (0.45 + swell * 0.55), 0, 1);
              ctx.beginPath();
              ctx.ellipse(
                ix,
                rimY + 2.5 + swell * 1.4,
                1.0 + swell * 0.9,
                1.3 + swell * 1.2,
                0,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            } else if (cycle < 0.78) {
              const dropU = (cycle - 0.38) / 0.4;
              const dy = rimY + 4 + dropU * dropU * 12;
              ctx.fillStyle = isLight ? "#0284c7" : "#ffffff";
              ctx.globalAlpha = clamp(a * 0.95, 0, 1);
              ctx.beginPath();
              ctx.moveTo(ix, dy - 2.8);
              ctx.quadraticCurveTo(ix + 1.8, dy + 0.8, ix, dy + 2.1);
              ctx.quadraticCurveTo(ix - 1.8, dy + 0.8, ix, dy - 2.8);
              ctx.fill();
            } else {
              const splashU = (cycle - 0.78) / 0.22;
              const sy = rimY + 16;
              ctx.fillStyle = isLight ? "#38bdf8" : "#ffffff";
              ctx.globalAlpha = clamp(a * (1 - splashU) * 0.95, 0, 1);
              drawSparkleStar(ctx, ix, sy, 3.2 * (1 - splashU * 0.4), splashU * 2);
              for (const side of [-1, 1] as const) {
                ctx.beginPath();
                ctx.arc(
                  ix + side * splashU * 5.5,
                  sy - Math.sin(splashU * Math.PI) * 3.2,
                  0.95,
                  0,
                  Math.PI * 2,
                );
                ctx.fill();
              }
            }
          }
          ctx.restore();
          break;
        }

        case "hot_cocoa_mug": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.14, 0, 1)) * smoothstep(1, 0.86, u);

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          // Rising warm steam wisps
          const steamColor = isLight ? "#64748b" : "#f1f5f9";
          for (let s = 0; s < 3; s++) {
            const sx = -4.2 + s * 4.2;
            const phase = reducedMotion ? s : time * 2.8 + s * 1.4;
            drawSteamWisp(ctx, sx, -18.5, 13 + (s === 1 ? 3 : 0), phase, steamColor, a * 0.62);
          }

          // Mug C-handle
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(7.8, -8.5, 4.0, -Math.PI * 0.48, Math.PI * 0.48);
          ctx.stroke();

          // Red ceramic mug body
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = "#991b1b";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.roundRect(-8.2, -16.5, 16.4, 16.8, [1.5, 1.5, 4, 4]);
          ctx.fill();
          ctx.stroke();

          // White snowflake motif on mug
          ctx.save();
          ctx.translate(0, -7.8);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.85;
          drawSnowflakeCrystal(ctx, 3.6);
          ctx.restore();

          // Rim & rich cocoa surface
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.ellipse(0, -16.2, 8.2, 2.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#5c2d16";
          ctx.beginPath();
          ctx.ellipse(0, -16.2, 6.8, 1.6, 0, 0, Math.PI * 2);
          ctx.fill();

          // 3 bobbing mini marshmallows
          const mOffsets: readonly [number, number][] = [
            [-3.0, -16.6],
            [0.4, -17.0],
            [3.2, -16.4],
          ];
          for (let m = 0; m < mOffsets.length; m++) {
            const pt = mOffsets[m];
            if (!pt) continue;
            const bob = reducedMotion ? 0 : Math.sin(time * 3.4 + m * 2.1) * 0.45;
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#cbd5e1";
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.roundRect(pt[0] - 1.4, pt[1] + bob - 1.1, 2.8, 2.0, 0.7);
            ctx.fill();
            ctx.stroke();
          }

          ctx.restore();
          break;
        }

        case "snowball_roll": {
          const startX = active.dir === 1 ? left : right;
          const endX = active.dir === 1 ? right : left;
          const x = lerp(startX, endX, easeInOutCubic(u));
          const baseY = composerTopYAtX(x, layout);
          const radius = lerp(3.4, 9.6, smoothstep(0, 0.9, u));
          const rot = active.dir * u * Math.PI * 10;

          ctx.save();
          // Trailing powder puffs
          for (let p = 1; p <= 4; p++) {
            const px = x - active.dir * (radius + p * 6.5);
            if (px < left - 6 || px > right + 6) continue;
            const py = composerTopYAtX(clamp(px, left, right), layout) - 1.5 - (p % 2) * 2;
            ctx.fillStyle = isLight ? "#e0f2fe" : "#ffffff";
            ctx.globalAlpha = clamp(a * (1 - p / 5) * 0.75, 0, 1);
            ctx.beginPath();
            ctx.arc(px, py, 1.8 - p * 0.25, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.translate(x, baseY - radius + 0.6);
          ctx.globalAlpha = a;

          // Shaded rolling snowball
          const ballGrad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 1, 0, 0, radius);
          ballGrad.addColorStop(0, "#ffffff");
          ballGrad.addColorStop(0.7, isLight ? "#e0f2fe" : "#f1f7ff");
          ballGrad.addColorStop(1, isLight ? "#7dd3fc" : "#93c5fd");
          ctx.fillStyle = ballGrad;
          ctx.strokeStyle = isLight ? "#38bdf8" : "#bae6fd";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Rotating snow texture flecks so roll is unmistakable
          ctx.rotate(rot);
          ctx.fillStyle = isLight ? "#93c5fd" : "#cbd5e1";
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2 + 0.4;
            ctx.beginPath();
            ctx.arc(
              Math.cos(ang) * radius * 0.48,
              Math.sin(ang) * radius * 0.48,
              radius * 0.13,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
          ctx.restore();
          break;
        }

        case "polar_bear_walk": {
          const startX = active.dir === 1 ? left - 12 : right + 12;
          const endX = active.dir === 1 ? right + 12 : left - 12;
          const x = lerp(startX, endX, u);
          const baseY = composerTopYAtX(clamp(x, left, right), layout);

          // Tiny snow-puff paw prints behind the bear
          ctx.save();
          for (let p = 1; p <= 6; p++) {
            const px = x - active.dir * (10 + p * 12);
            if (px < left || px > right) continue;
            const py = composerTopYAtX(px, layout) - 1.2;
            ctx.fillStyle = isLight ? "#7dd3fc" : "#e0f2fe";
            ctx.globalAlpha = clamp(a * (1 - p / 7) * 0.68, 0, 1);
            ctx.beginPath();
            ctx.ellipse(px, py, 2.4, 1.0, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          drawPolarBearFigure(ctx, x, baseY, active.dir, 1.08, u * 26, 0, isLight, a);
          break;
        }

        case "sled_dogs": {
          const startX = active.dir === 1 ? left - 24 : right + 24;
          const endX = active.dir === 1 ? right + 24 : left - 24;
          const leadX = lerp(startX, endX, u);
          const baseY = composerTopYAtX(clamp(leadX, left, right), layout);

          ctx.save();
          ctx.translate(leadX, baseY);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const gallop = u * 36;
          // Harness traces linking huskies to sled
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-24, -4.5);
          ctx.lineTo(14, -5.5);
          ctx.stroke();

          // Pair of bounding huskies
          for (let d = 0; d < 2; d++) {
            const dx = 12 - d * 15;
            const phase = gallop - d * 1.4;
            const hop = Math.abs(Math.sin(phase)) * 2.2;
            const leg = Math.sin(phase) * 3.0;

            ctx.save();
            ctx.translate(dx, -hop);
            // Husky body (slate-grey back + white belly)
            ctx.fillStyle = isLight ? "#475569" : "#94a3b8";
            ctx.beginPath();
            ctx.ellipse(0, -5.2, 5.2, 2.6, -0.05, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#f8fafc";
            ctx.beginPath();
            ctx.ellipse(0.4, -4.0, 3.8, 1.4, 0, 0, Math.PI * 2);
            ctx.fill();

            // Red harness collar
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(2.4, -7.2);
            ctx.lineTo(1.8, -3.2);
            ctx.stroke();

            // Head & pointed ears
            ctx.fillStyle = isLight ? "#334155" : "#cbd5e1";
            ctx.beginPath();
            ctx.ellipse(5.5, -7.2, 2.6, 2.0, 0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(4.0, -8.8);
            ctx.lineTo(4.6, -11.4);
            ctx.lineTo(5.8, -8.8);
            ctx.fill();

            // Curled fluffy tail
            ctx.strokeStyle = isLight ? "#475569" : "#e2e8f0";
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-4.8, -5.8);
            ctx.quadraticCurveTo(-8.2, -9.8, -5.4, -10.5);
            ctx.stroke();

            // Galloping legs
            ctx.strokeStyle = isLight ? "#334155" : "#f8fafc";
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(3.2, -3.2);
            ctx.lineTo(4.4 + leg, 0);
            ctx.moveTo(-3.2, -3.2);
            ctx.lineTo(-4.4 - leg, 0);
            ctx.stroke();
            ctx.restore();
          }

          // Miniature wooden dogsled with curled runners & bundled cargo
          ctx.save();
          ctx.translate(-30, 0);
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 1.3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-10, -0.6);
          ctx.lineTo(7, -0.6);
          ctx.quadraticCurveTo(10.5, -0.8, 10, -4.5);
          ctx.moveTo(-8, -0.6);
          ctx.lineTo(-8, -8.5);
          ctx.moveTo(4, -0.6);
          ctx.lineTo(4, -5.2);
          ctx.stroke();

          ctx.fillStyle = "#b45309";
          ctx.beginPath();
          ctx.roundRect(-8.5, -6.2, 13.5, 3.0, 1);
          ctx.fill();

          // Bundled red winter pack
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.roundRect(-6.5, -10.2, 9.5, 4.4, 1.8);
          ctx.fill();
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-2.4, -10.2, 1.4, 4.4);
          ctx.restore();

          ctx.restore();
          break;
        }

        case "ski_jumper": {
          const startX = active.dir === 1 ? left : right;
          const endX = active.dir === 1 ? right : left;
          const rampX = lerp(startX, endX, 0.36);
          const landX = lerp(startX, endX, 0.68);
          const rampY = composerTopYAtX(rampX, layout);

          // Draw small sculpted snow-lip ramp near take-off
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = isLight ? "#e0f2fe" : "#f8fafc";
          ctx.strokeStyle = isLight ? "#38bdf8" : "#bae6fd";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(rampX - active.dir * 16, rampY);
          ctx.quadraticCurveTo(
            rampX - active.dir * 4,
            rampY - 1.5,
            rampX + active.dir * 2,
            rampY - 7.5,
          );
          ctx.lineTo(rampX + active.dir * 4, rampY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          let x: number;
          let jumpH = 0;
          let flipRot = 0;

          if (u < 0.36) {
            const p = u / 0.36;
            x = lerp(startX, rampX, p);
            if (p > 0.78) jumpH = ((p - 0.78) / 0.22) * 7.2;
          } else if (u < 0.68) {
            const p = (u - 0.36) / 0.32;
            x = lerp(rampX, landX, p);
            jumpH = 7.2 * (1 - p) + Math.sin(p * Math.PI) * 19.5;
            flipRot = reducedMotion ? 0 : active.dir * p * Math.PI * 2;
          } else {
            const p = (u - 0.68) / 0.32;
            x = lerp(landX, endX, p);
          }

          const baseY = composerTopYAtX(clamp(x, left, right), layout);

          // Landing snow spray puff
          if (u >= 0.68 && u < 0.8) {
            const spU = (u - 0.68) / 0.12;
            ctx.save();
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = clamp(a * (1 - spU), 0, 1);
            for (let k = 0; k < 5; k++) {
              const sx = landX + (k - 2) * 4 * spU;
              const sy = composerTopYAtX(landX, layout) - 2 - Math.sin(spU * Math.PI) * (5 + k);
              ctx.beginPath();
              ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          ctx.save();
          ctx.translate(x, baseY - jumpH - 8);
          ctx.rotate(flipRot);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          // Twin skis
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-7.5, 7.2);
          ctx.lineTo(7.5, 7.2);
          ctx.quadraticCurveTo(9.5, 7.0, 10.2, 5.2);
          ctx.stroke();

          // Bent legs
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-1, 6.8);
          ctx.lineTo(1.2, 3.2);
          ctx.lineTo(-1.2, 0);
          ctx.stroke();

          // Retro cobalt jacket
          ctx.fillStyle = "#0284c7";
          ctx.beginPath();
          ctx.roundRect(-3.6, -5.8, 6.2, 6.6, 2);
          ctx.fill();

          // Ski pole
          ctx.strokeStyle = isLight ? "#475569" : "#e2e8f0";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(2.4, -3.2);
          ctx.lineTo(-6.2, 4.2);
          ctx.stroke();

          // Head & red pom beanie + scarf
          ctx.fillStyle = "#fde68a";
          ctx.beginPath();
          ctx.arc(0.4, -8.2, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(0.4, -8.9, 2.6, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-1.5, -5.8);
          ctx.quadraticCurveTo(-5.5, -6.5 + Math.sin(time * 12) * 1.4, -8.5, -4.8);
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "pine_cone_tumble": {
          const startX = active.dir === 1 ? left : right;
          const endX = active.dir === 1 ? right : left;
          for (let c = 0; c < 3; c++) {
            const cu = clamp((u - c * 0.13) / 0.72, 0, 1);
            if (cu <= 0 || cu >= 1) continue;
            const ca = clamp(eventEnvelope(cu, 0.1, 0.14) * alphaBoost, 0, 1);
            const x = lerp(startX, endX, cu);
            const bounce = Math.abs(Math.sin(cu * Math.PI * (4 + c))) * (5.5 + c * 1.2);
            const baseY = composerTopYAtX(clamp(x, left, right), layout);
            const rot = active.dir * cu * Math.PI * (7 + c);

            ctx.save();
            ctx.translate(x, baseY - 4.6 - bounce);
            ctx.rotate(rot);
            ctx.globalAlpha = ca;

            // Frosted pine cone oval with layered scales
            ctx.fillStyle = "#78350f";
            ctx.strokeStyle = "#451a03";
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.2, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "#b45309";
            ctx.lineWidth = 0.85;
            for (const sx of [-2.4, 0, 2.4]) {
              ctx.beginPath();
              ctx.arc(sx, 0, 2.1, -0.9, 0.9);
              ctx.stroke();
            }

            // Frost tip accent
            ctx.fillStyle = "#f8fafc";
            ctx.beginPath();
            ctx.arc(1.2, -1.6, 1.1, 0, Math.PI * 2);
            ctx.arc(-1.8, 1.2, 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          break;
        }

        case "steam_train": {
          const startX = active.dir === 1 ? left - 26 : right + 26;
          const endX = active.dir === 1 ? right + 26 : left - 26;
          const x = lerp(startX, endX, u);
          const baseY = composerTopYAtX(clamp(x, left, right), layout);
          const chug = reducedMotion ? 0 : Math.sin(u * 48) * 0.45;
          const wheelRot = u * 38;

          ctx.save();
          ctx.translate(x, baseY + chug);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          // Rhythmic white smoke rings trailing behind smokestack
          for (let s = 0; s < 5; s++) {
            const p = (u * 8 + s * 0.2) % 1;
            const sx = 9 - p * 34;
            const sy = -19.5 - p * 14;
            ctx.strokeStyle = isLight ? "#64748b" : "#f8fafc";
            ctx.globalAlpha = clamp(a * (1 - p) * 0.75, 0, 1);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.8 + p * 3.4, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = a;

          // Warm golden headlight cone
          const beam = ctx.createLinearGradient(15, -10, 36, -6);
          beam.addColorStop(0, "rgba(254, 240, 138, 0.62)");
          beam.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(15, -11.5);
          ctx.lineTo(36, -16);
          ctx.lineTo(36, -3);
          ctx.lineTo(15, -8.5);
          ctx.closePath();
          ctx.fill();

          // Coupler bar
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-14, -4.5);
          ctx.lineTo(-9, -4.5);
          ctx.stroke();

          // Cozy lit Alpine caboose behind locomotive
          ctx.fillStyle = "#b91c1c";
          ctx.strokeStyle = "#7f1d1d";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(-34, -14.5, 20, 10.5, 1.4);
          ctx.fill();
          ctx.stroke();
          // Snow-dusted roof
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.roundRect(-35.2, -16.2, 22.4, 2.2, 1);
          ctx.fill();
          // Glowing amber caboose windows
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(-31, -11.5, 5.2, 4.2);
          ctx.fillRect(-22.5, -11.5, 5.2, 4.2);

          // Locomotive boiler & cab
          ctx.fillStyle = "#1e293b";
          ctx.strokeStyle = "#475569";
          ctx.beginPath();
          ctx.roundRect(-2, -13.2, 16.5, 9.2, [2, 3, 1, 1]);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = "#7f1d1d";
          ctx.beginPath();
          ctx.roundRect(-10.5, -17.5, 9.5, 13.5, [1.5, 1.5, 0.5, 0.5]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(-8.5, -15.0, 5.5, 4.4);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(-11.5, -18.8, 11.5, 1.8);

          // Brass smokestack & cowcatcher snowplow
          ctx.fillStyle = "#eab308";
          ctx.beginPath();
          ctx.moveTo(8.5, -13.2);
          ctx.lineTo(7.4, -19.2);
          ctx.lineTo(12.2, -19.2);
          ctx.lineTo(11.1, -13.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.moveTo(14.2, -4.5);
          ctx.lineTo(19.2, -0.8);
          ctx.lineTo(14.2, -0.8);
          ctx.closePath();
          ctx.fill();

          // Spinning wheels & coupling rod
          for (const wx of [-29, -19, -6, 3, 10.5]) {
            ctx.fillStyle = "#dc2626";
            ctx.strokeStyle = "#facc15";
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(wx, -2.5, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 1.0;
          const rodDx = Math.cos(wheelRot) * 1.4;
          const rodDy = Math.sin(wheelRot) * 1.4;
          ctx.beginPath();
          ctx.moveTo(-6 + rodDx, -2.5 + rodDy);
          ctx.lineTo(10.5 + rodDx, -2.5 + rodDy);
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "penguin_conga": {
          const startX = active.dir === 1 ? left - 18 : right + 18;
          const endX = active.dir === 1 ? right + 18 : left - 18;
          const leadX = lerp(startX, endX, u);
          const scarves = ["#ef4444", "#0ea5e9", "#22c55e", "#f59e0b"] as const;

          for (let i = 0; i < 4; i++) {
            const px = leadX - active.dir * i * 16;
            if (px < left - 14 || px > right + 14) continue;
            const edgeFade =
              smoothstep(left - 14, left + 4, px) * smoothstep(right + 14, right - 4, px);
            const py = composerTopYAtX(clamp(px, left, right), layout);
            const scarf = scarves[i % scarves.length] ?? "#ef4444";
            drawBabyPenguin(
              ctx,
              px,
              py,
              active.dir,
              u * 34 - i * 1.1,
              scarf,
              isLight,
              a * edgeFade,
            );
          }
          break;
        }

        case "snow_castle": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);
          const flagWave = reducedMotion ? 0 : Math.sin(time * 7) * 1.6;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          const snow = isLight ? "#f8fafc" : "#f1f7ff";
          const shade = isLight ? "#bae6fd" : "#93c5fd";
          const edge = isLight ? "#0284c7" : "#bae6fd";

          // Curtain wall
          ctx.fillStyle = snow;
          ctx.strokeStyle = edge;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.roundRect(-14, -15, 28, 15.5, 1.2);
          ctx.fill();
          ctx.stroke();

          // Left & right twin turrets
          for (const [tx, th] of [
            [-14, 24],
            [14, 21],
          ] as const) {
            ctx.fillStyle = snow;
            ctx.beginPath();
            ctx.roundRect(tx - 5.2, -th, 10.4, th + 0.5, 1.2);
            ctx.fill();
            ctx.stroke();

            // Battlement merlons
            for (const mx of [-4.6, -1.2, 2.2]) {
              ctx.fillRect(tx + mx, -th - 2.6, 2.5, 2.8);
              ctx.strokeRect(tx + mx, -th - 2.6, 2.5, 2.8);
            }
          }

          // Arched icy castle gate
          ctx.fillStyle = isLight ? "#0369a1" : "#1e3a5f";
          ctx.beginPath();
          ctx.arc(0, -4.5, 4.5, Math.PI, 0);
          ctx.lineTo(4.5, 0.5);
          ctx.lineTo(-4.5, 0.5);
          ctx.closePath();
          ctx.fill();

          // Snow block lines
          ctx.strokeStyle = shade;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(-9, -10.5);
          ctx.lineTo(9, -10.5);
          ctx.stroke();

          // Fluttering crimson pennant flag on taller left turret
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-14, -26.5);
          ctx.lineTo(-14, -36.5);
          ctx.stroke();

          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.moveTo(-14, -36.2);
          ctx.quadraticCurveTo(-8.5, -35.8 + flagWave, -4.2, -33.8 + flagWave * 0.6);
          ctx.lineTo(-14, -31.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 14, -24.5, 2.8, time * 2);
          ctx.restore();
          break;
        }

        case "polar_bear_cubs": {
          const startX = active.dir === 1 ? left - 18 : right + 18;
          const endX = active.dir === 1 ? right + 18 : left - 18;
          const midX = (startX + endX) * 0.5;
          const isPause = u >= 0.4 && u <= 0.64;

          let mamaX: number;
          let walkPhase = 0;
          let headDip = 0;
          let heartAlpha = 0;

          if (u < 0.4) {
            const p = u / 0.4;
            mamaX = lerp(startX, midX, easeInOutCubic(p));
            walkPhase = p * 18;
          } else if (isPause) {
            mamaX = midX;
            const p = (u - 0.4) / 0.24;
            headDip = Math.sin(p * Math.PI) * 0.48;
            heartAlpha = Math.sin(p * Math.PI);
          } else {
            const p = (u - 0.64) / 0.36;
            mamaX = lerp(midX, endX, easeInOutCubic(p));
            walkPhase = 18 + p * 18;
          }

          const mamaY = composerTopYAtX(clamp(mamaX, left, right), layout);
          // When pausing, mama turns slightly back toward her cubs to nuzzle
          const mamaFacing: 1 | -1 = isPause ? (active.dir === 1 ? -1 : 1) : active.dir;
          drawPolarBearFigure(ctx, mamaX, mamaY, mamaFacing, 1.1, walkPhase, headDip, isLight, a);

          // 2 tiny tumbling baby cubs following behind
          for (let c = 0; c < 2; c++) {
            const followGap = isPause ? 14 + c * 11 : 19 + c * 13;
            const cx = mamaX - active.dir * followGap;
            const cy = composerTopYAtX(clamp(cx, left, right), layout);
            const tumbleWindow = c === 1 && u > 0.16 && u < 0.3;
            if (tumbleWindow && !reducedMotion) {
              const tp = (u - 0.16) / 0.14;
              ctx.save();
              ctx.translate(cx, cy - 5.5 - Math.sin(tp * Math.PI) * 4.2);
              ctx.rotate(active.dir * tp * Math.PI * 2);
              drawPolarBearFigure(ctx, 0, 5.5, active.dir, 0.56, walkPhase, 0, isLight, a);
              ctx.restore();
            } else {
              drawPolarBearFigure(
                ctx,
                cx,
                cy,
                active.dir,
                0.58 - c * 0.04,
                walkPhase * 1.35 + c * 2,
                isPause ? -0.25 : 0,
                isLight,
                a,
              );
            }
          }

          // Floating ice-blue heart during nuzzle pause
          if (heartAlpha > 0.02) {
            const hx = mamaX - active.dir * 8;
            const hy = mamaY - 22 - (1 - heartAlpha) * 7;
            ctx.save();
            drawSoftGlow(ctx, hx, hy + 2, 2.2, 8.5, "#38bdf8", clamp(a * heartAlpha * 0.7, 0, 1));
            ctx.fillStyle = isLight ? "#0284c7" : "#7dd3fc";
            ctx.globalAlpha = clamp(a * heartAlpha, 0, 1);
            drawHeart(ctx, hx, hy, 4.2);
            ctx.restore();
          }
          break;
        }

        default:
          break;
      }
    },
  };
}
