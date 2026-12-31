import {
  clamp,
  composerTopYAtX,
  drawSoftGlow,
  drawSparkleStar,
  easeInOutCubic,
  easeOutBack,
  hash01,
  lerp,
  smoothstep,
  verticalFade,
  type WeightedEventEntry,
} from "../../drawUtils";
import {
  drawMeteorStreak,
  drawSteamWisp,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type AutumnBonusEventId =
  | "acorn_roll"
  | "mushroom_pop"
  | "maple_whirl"
  | "apple_tumble"
  | "pinecone_hop"
  | "cider_mug_steam"
  | "sparrow_peck"
  | "pumpkin_patch_pop"
  | "scarecrow_peek"
  | "woodpecker_tap"
  | "chestnut_burst"
  | "lantern_swing"
  | "pie_steam"
  | "raccoon_sneak"
  | "kite_autumn"
  | "deer_stag_walk"
  | "campfire_embers"
  | "harvest_wagon"
  | "monarch_autumn"
  | "hot_air_harvest"
  | "shooting_harvest_star"
  | "golden_forest_spirit"
  | "autumn_aurora_blaze";

export const AUTUMN_BONUS_EVENTS: readonly WeightedEventEntry<AutumnBonusEventId>[] = [
  { id: "acorn_roll", rarity: "common" },
  { id: "mushroom_pop", rarity: "common" },
  { id: "maple_whirl", rarity: "common" },
  { id: "apple_tumble", rarity: "common" },
  { id: "pinecone_hop", rarity: "common" },
  { id: "cider_mug_steam", rarity: "common" },
  { id: "sparrow_peck", rarity: "common" },
  { id: "pumpkin_patch_pop", rarity: "uncommon" },
  { id: "scarecrow_peek", rarity: "uncommon" },
  { id: "woodpecker_tap", rarity: "uncommon" },
  { id: "chestnut_burst", rarity: "uncommon" },
  { id: "lantern_swing", rarity: "uncommon" },
  { id: "pie_steam", rarity: "uncommon" },
  { id: "raccoon_sneak", rarity: "uncommon" },
  { id: "kite_autumn", rarity: "uncommon" },
  { id: "deer_stag_walk", rarity: "rare" },
  { id: "campfire_embers", rarity: "rare" },
  { id: "harvest_wagon", rarity: "rare" },
  { id: "monarch_autumn", rarity: "rare" },
  { id: "hot_air_harvest", rarity: "rare" },
  { id: "shooting_harvest_star", rarity: "rare" },
  { id: "golden_forest_spirit", rarity: "mythic" },
  { id: "autumn_aurora_blaze", rarity: "mythic" },
] as const;

interface ActiveAutumnBonus {
  readonly id: AutumnBonusEventId;
  progress: number;
  readonly duration: number;
  readonly seed: number;
  readonly dir: 1 | -1;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly capX: number;
  readonly side: "left" | "right";
  readonly marginW: number;
}

const AUTUMN_MAPLE_PALETTE_DARK = ["#ef4444", "#f97316", "#f59e0b", "#eab308", "#ea580c"] as const;
const AUTUMN_MAPLE_PALETTE_LIGHT = ["#dc2626", "#ea580c", "#d97706", "#ca8a04", "#b45309"] as const;

function drawMiniMapleLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  fill: string,
  veinColor: string,
): void {
  const s = size;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.6);
  ctx.lineTo(-s * 0.25, s * 0.45);
  ctx.lineTo(-s * 0.78, s * 0.52);
  ctx.lineTo(-s * 0.52, s * 0.16);
  ctx.lineTo(-s * 0.94, -s * 0.08);
  ctx.lineTo(-s * 0.46, -s * 0.16);
  ctx.lineTo(-s * 0.56, -s * 0.56);
  ctx.lineTo(-s * 0.2, -s * 0.36);
  ctx.lineTo(0, -s * 0.95);
  ctx.lineTo(s * 0.2, -s * 0.36);
  ctx.lineTo(s * 0.56, -s * 0.56);
  ctx.lineTo(s * 0.46, -s * 0.16);
  ctx.lineTo(s * 0.94, -s * 0.08);
  ctx.lineTo(s * 0.52, s * 0.16);
  ctx.lineTo(s * 0.78, s * 0.52);
  ctx.lineTo(s * 0.25, s * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = veinColor;
  ctx.lineWidth = Math.max(0.45, s * 0.08);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, s * 0.95);
  ctx.lineTo(0, -s * 0.62);
  ctx.moveTo(0, s * 0.18);
  ctx.lineTo(-s * 0.56, -s * 0.06);
  ctx.moveTo(0, s * 0.18);
  ctx.lineTo(s * 0.56, -s * 0.06);
  ctx.stroke();
}

function drawMiniAcorn(ctx: CanvasRenderingContext2D, scale: number, isLight: boolean): void {
  ctx.save();
  ctx.scale(scale, scale);

  // Glossy nut body
  ctx.fillStyle = isLight ? "#92400e" : "#b45309";
  ctx.beginPath();
  ctx.moveTo(-4.2, -0.8);
  ctx.quadraticCurveTo(-4.5, 5.2, 0, 6.8);
  ctx.quadraticCurveTo(4.5, 5.2, 4.2, -0.8);
  ctx.closePath();
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.52)" : "rgba(254, 240, 138, 0.5)";
  ctx.beginPath();
  ctx.ellipse(-1.4, 2.2, 1.0, 2.2, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Cross-hatched cap
  ctx.fillStyle = isLight ? "#57260b" : "#78350f";
  ctx.beginPath();
  ctx.ellipse(0, -1.2, 5.2, 3.0, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(5.2, -0.2);
  ctx.quadraticCurveTo(0, 1.0, -5.2, -0.2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(254, 215, 170, 0.35)" : "rgba(253, 186, 116, 0.34)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-3.2, -2.8);
  ctx.lineTo(-1.4, -0.4);
  ctx.moveTo(0, -3.4);
  ctx.lineTo(1.6, -0.4);
  ctx.moveTo(3.0, -2.6);
  ctx.lineTo(1.2, -0.4);
  ctx.stroke();

  // Curved stem
  ctx.strokeStyle = isLight ? "#451a03" : "#78350f";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -3.8);
  ctx.quadraticCurveTo(0.9, -6.0, 2.2, -6.3);
  ctx.stroke();

  ctx.restore();
}

function drawMiniToadstool(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  capColor: string,
  isLight: boolean,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  // Cream stalk
  ctx.fillStyle = isLight ? "#fef3c7" : "#fde68a";
  ctx.beginPath();
  ctx.moveTo(-2.6, 0);
  ctx.quadraticCurveTo(-2.1, -6, -1.8, -10.2);
  ctx.lineTo(1.8, -10.2);
  ctx.quadraticCurveTo(2.1, -6, 2.6, 0);
  ctx.closePath();
  ctx.fill();

  // Underside gills
  ctx.fillStyle = isLight ? "rgba(120, 53, 15, 0.28)" : "rgba(69, 26, 3, 0.48)";
  ctx.beginPath();
  ctx.ellipse(0, -9.4, 7.2, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();

  // Domed cap
  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.moveTo(-8.2, -9.2);
  ctx.bezierCurveTo(-8.2, -18.4, 8.2, -18.4, 8.2, -9.2);
  ctx.quadraticCurveTo(0, -7.8, -8.2, -9.2);
  ctx.closePath();
  ctx.fill();

  // Cream polka dots
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(-3.6, -12.4, 1.35, 0, Math.PI * 2);
  ctx.arc(0.5, -15.1, 1.2, 0, Math.PI * 2);
  ctx.arc(3.8, -12.0, 1.25, 0, Math.PI * 2);
  ctx.arc(-0.4, -11.2, 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHeirloomPumpkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  rx: number,
  ry: number,
  outerCol: string,
  midCol: string,
  centerCol: string,
  isLight: boolean,
): void {
  const cy = baseY - ry * 0.92;
  ctx.save();

  // Stem
  ctx.strokeStyle = isLight ? "#4d7c0f" : "#65a30d";
  ctx.lineWidth = Math.max(1.3, rx * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, cy - ry * 0.85);
  ctx.quadraticCurveTo(x + rx * 0.12, cy - ry * 1.35, x + rx * 0.36, cy - ry * 1.42);
  ctx.stroke();

  ctx.fillStyle = outerCol;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.42, cy + ry * 0.04, rx * 0.56, ry * 0.88, -0.1, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.42, cy + ry * 0.04, rx * 0.56, ry * 0.88, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.2, cy + ry * 0.02, rx * 0.5, ry * 0.95, -0.04, 0, Math.PI * 2);
  ctx.ellipse(x + rx * 0.2, cy + ry * 0.02, rx * 0.5, ry * 0.95, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = centerCol;
  ctx.beginPath();
  ctx.ellipse(x, cy, rx * 0.44, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isLight ? "rgba(92, 42, 16, 0.24)" : "rgba(67, 20, 7, 0.36)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(x, cy, rx * 0.42, ry * 0.96, 0, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.stroke();

  ctx.restore();
}

function drawAntleredStag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  scale: number,
  stridePhase: number,
  leaping: boolean,
  bodyFill: string,
  rimStroke: string,
  antlerStroke: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const s1 = leaping ? 0.65 : Math.sin(stridePhase);
  const s2 = leaping ? -0.65 : Math.sin(stridePhase + Math.PI);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Far legs
  ctx.strokeStyle = bodyFill;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  // Far hind leg
  ctx.moveTo(-9, -11);
  ctx.lineTo(-11 - s2 * 4.2, -5.5);
  ctx.lineTo(-9.5 - s2 * 6.4, leaping ? -2.5 : 0);
  // Far front leg
  ctx.moveTo(7, -11);
  ctx.lineTo(8.5 + s2 * 4.2, -5.5);
  ctx.lineTo(7.8 + s2 * 6.4, leaping ? -3.0 : 0);
  ctx.stroke();

  // Sculpted stag torso
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(-12.5, -13);
  ctx.quadraticCurveTo(-5, -17.2, 6.5, -16.2);
  ctx.quadraticCurveTo(11.5, -15.5, 11, -10.5);
  ctx.quadraticCurveTo(4, -8.5, -8.5, -9.2);
  ctx.quadraticCurveTo(-13.8, -9.8, -12.5, -13);
  ctx.closePath();
  ctx.fill();

  // Short upturned tail
  ctx.beginPath();
  ctx.moveTo(-12.2, -13.4);
  ctx.quadraticCurveTo(-15.5, -14.8, -14.4, -11.8);
  ctx.closePath();
  ctx.fill();

  // Near legs
  ctx.strokeStyle = bodyFill;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  // Near hind leg
  ctx.moveTo(-8.2, -10.8);
  ctx.lineTo(-10 - s1 * 4.5, -5.2);
  ctx.lineTo(-8.5 - s1 * 6.8, leaping ? -1.8 : 0);
  // Near front leg
  ctx.moveTo(7.8, -10.8);
  ctx.lineTo(9.4 + s1 * 4.5, -5.2);
  ctx.lineTo(8.8 + s1 * 7.2, leaping ? -4.2 : 0);
  ctx.stroke();

  // Proud arched neck & sculpted head
  ctx.beginPath();
  ctx.moveTo(5.8, -14.5);
  ctx.quadraticCurveTo(9.8, -20.5, 11.2, -25.2);
  ctx.lineTo(16.4, -24.0);
  ctx.quadraticCurveTo(16.8, -22.4, 14.5, -21.8);
  ctx.lineTo(12.2, -21.6);
  ctx.quadraticCurveTo(11.5, -16.8, 9.8, -11.4);
  ctx.closePath();
  ctx.fill();

  // Alert ear
  ctx.beginPath();
  ctx.moveTo(10.8, -25.0);
  ctx.lineTo(8.5, -27.8);
  ctx.lineTo(11.8, -26.0);
  ctx.closePath();
  ctx.fill();

  // Rim highlight along back & neck
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-12.2, -13.2);
  ctx.quadraticCurveTo(-4, -17.0, 6.2, -16.0);
  ctx.quadraticCurveTo(9.8, -20.5, 11.2, -25.2);
  ctx.stroke();

  // Majestic branching antlers
  ctx.strokeStyle = antlerStroke;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  // Main beam 1
  ctx.moveTo(11.8, -25.4);
  ctx.quadraticCurveTo(11.0, -31.5, 7.2, -35.6);
  ctx.moveTo(10.6, -29.2);
  ctx.lineTo(13.8, -32.2);
  ctx.moveTo(9.2, -32.4);
  ctx.lineTo(11.6, -36.2);
  // Main beam 2 (slightly offset)
  ctx.moveTo(12.6, -25.2);
  ctx.quadraticCurveTo(14.0, -31.0, 11.4, -35.8);
  ctx.moveTo(13.2, -29.6);
  ctx.lineTo(16.4, -31.8);
  ctx.stroke();

  ctx.restore();
}

export function createAutumnBonusPack(): ThemeEventPack<AutumnBonusEventId> {
  let active: ActiveAutumnBonus | null = null;

  const durations: Readonly<Record<AutumnBonusEventId, number>> = {
    acorn_roll: 6.8,
    mushroom_pop: 7.4,
    maple_whirl: 7.6,
    apple_tumble: 6.6,
    pinecone_hop: 6.8,
    cider_mug_steam: 8.2,
    sparrow_peck: 8.0,
    pumpkin_patch_pop: 8.4,
    scarecrow_peek: 8.6,
    woodpecker_tap: 8.2,
    chestnut_burst: 7.6,
    lantern_swing: 9.2,
    pie_steam: 8.4,
    raccoon_sneak: 8.8,
    kite_autumn: 9.4,
    deer_stag_walk: 9.6,
    campfire_embers: 9.8,
    harvest_wagon: 9.2,
    monarch_autumn: 9.6,
    hot_air_harvest: 11.2,
    shooting_harvest_star: 5.4,
    golden_forest_spirit: 10.6,
    autumn_aurora_blaze: 12.0,
  };

  return {
    entries: AUTUMN_BONUS_EVENTS,

    isActive() {
      return active !== null;
    },

    clear() {
      active = null;
    },

    launch(id, layout) {
      const margin = pickMarginAnchorX(layout);
      const span = getCapFlatSpan(layout, 26);
      const capX = span.left + span.span * (0.18 + Math.random() * 0.64);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const anchorY = layout.bgH * (0.22 + Math.random() * 0.28);

      active = {
        id,
        progress: 0,
        duration: durations[id],
        seed: Math.random() * 1000,
        dir,
        anchorX: margin.x,
        anchorY,
        capX,
        side: margin.side,
        marginW: margin.marginW,
      };
      return true;
    },

    update(state) {
      if (!active || state.reducedMotion) return;
      active.progress += (state.dtSeconds * state.tuning.speed) / active.duration;
      if (active.progress >= 1) {
        active = null;
      }
    },

    drawBg(ctx, state) {
      if (!active || state.reducedMotion) return;
      const { layout, isLight, time, alphaBoost } = state;
      const { bgW, bgH } = layout;
      if (bgW < 40 || bgH < 40) return;

      const u = clamp(active.progress, 0, 1);
      const env = eventEnvelope(u, 0.14, 0.16);
      const a = clamp(env * alphaBoost * (isLight ? 0.92 : 0.96), 0, 1);
      if (a <= 0.01) return;

      const palette = isLight ? AUTUMN_MAPLE_PALETTE_LIGHT : AUTUMN_MAPLE_PALETTE_DARK;
      const veinColor = isLight ? "rgba(69, 26, 3, 0.42)" : "rgba(254, 215, 170, 0.36)";

      switch (active.id) {
        case "maple_whirl": {
          const cx = active.anchorX + Math.sin(u * Math.PI * 2) * 14 * active.dir;
          const baseY = bgH - 22;
          const topY = Math.max(24, bgH * 0.18);

          ctx.save();
          // Soft translucent breeze spiral ribbon
          ctx.strokeStyle = isLight
            ? `rgba(217, 119, 6, ${(0.24 * a).toFixed(3)})`
            : `rgba(253, 224, 171, ${(0.28 * a).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i <= 36; i++) {
            const frac = i / 36;
            const ang = frac * Math.PI * 5.2 + time * 4.5 * active.dir;
            const rad = lerp(8, 28, frac) * (0.7 + 0.3 * Math.sin(u * Math.PI));
            const px = cx + Math.cos(ang) * rad;
            const py = lerp(baseY, topY, frac);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // 10 dancing maple leaves spiraling up the vortex
          for (let i = 0; i < 10; i++) {
            const frac = (u * 1.15 + i * 0.095) % 1;
            const ang = frac * Math.PI * 6.4 * active.dir + i * 1.1;
            const rad = lerp(6, 26, frac);
            const lx = cx + Math.cos(ang) * rad;
            const ly = lerp(baseY, topY, frac);
            const fade =
              verticalFade(ly, bgH) * smoothstep(0, 0.14, frac) * smoothstep(1, 0.8, frac);
            if (fade <= 0.01) continue;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang + time * 3.5);
            ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(time * 4 + i)));
            ctx.globalAlpha = clamp(a * fade, 0, 1);
            drawMiniMapleLeaf(ctx, 5.2 + (i % 3) * 1.1, palette[i % palette.length]!, veinColor);
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "scarecrow_peek": {
          const pop = easeOutBack(smoothstep(0, 0.22, u)) * smoothstep(1, 0.82, u);
          const x = active.anchorX;
          const baseY = bgH - 6;
          const riseY = lerp(baseY + 46, baseY - 2, pop);
          const sway = Math.sin(time * 2.2) * 0.06;

          ctx.save();
          ctx.translate(x, riseY);
          ctx.rotate(sway);
          ctx.globalAlpha = a;

          const postCol = isLight ? "#78350f" : "#92400e";
          const coatCol = isLight ? "#b45309" : "#d97706";
          const patchCol = isLight ? "#991b1b" : "#ef4444";
          const strawCol = isLight ? "#eab308" : "#fde047";
          const hatCol = isLight ? "#7c2d12" : "#9a3412";

          // Wooden post & crossbar arms
          ctx.strokeStyle = postCol;
          ctx.lineWidth = 3.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.lineTo(0, -34);
          ctx.moveTo(-22, -24);
          ctx.lineTo(22, -24);
          ctx.stroke();

          // Patched flannel shirt torso & sleeves
          ctx.fillStyle = coatCol;
          ctx.beginPath();
          ctx.moveTo(-9, -26);
          ctx.lineTo(9, -26);
          ctx.lineTo(11, -8);
          ctx.lineTo(-11, -8);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-19, -27, 38, 6.2);

          // Red patch on shirt
          ctx.fillStyle = patchCol;
          ctx.fillRect(2, -19, 5.5, 5.5);

          // Straw tufts poking from cuffs & collar
          ctx.strokeStyle = strawCol;
          ctx.lineWidth = 1.1;
          for (const sx of [-20, 20] as const) {
            const dirS = sx < 0 ? -1 : 1;
            ctx.beginPath();
            ctx.moveTo(sx, -24);
            ctx.lineTo(sx + dirS * 5, -26);
            ctx.moveTo(sx, -23.5);
            ctx.lineTo(sx + dirS * 5.5, -23);
            ctx.moveTo(sx, -23);
            ctx.lineTo(sx + dirS * 4.5, -20.5);
            ctx.stroke();
          }

          // Burlap head with friendly stitched smile
          ctx.fillStyle = isLight ? "#fde68a" : "#fef3c7";
          ctx.beginPath();
          ctx.arc(0, -34, 7.2, 0, Math.PI * 2);
          ctx.fill();

          // Eyes & stitched smile
          ctx.fillStyle = "#1c1917";
          ctx.beginPath();
          ctx.arc(-2.5, -35.2, 1.0, 0, Math.PI * 2);
          ctx.arc(2.5, -35.2, 1.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0, -33.2, 3.2, 0.2, Math.PI - 0.2);
          ctx.stroke();

          // Wide straw hat with crimson band
          ctx.fillStyle = hatCol;
          ctx.beginPath();
          ctx.ellipse(0, -40.2, 12.5, 2.8, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-6.5, -40.5);
          ctx.quadraticCurveTo(-2, -52, 2.5, -51.5);
          ctx.lineTo(6.5, -40.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = patchCol;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-6.0, -41.5);
          ctx.lineTo(6.0, -41.5);
          ctx.stroke();

          // Tiny friendly blackbird perched on left sleeve
          ctx.fillStyle = isLight ? "#1f2937" : "#0f172a";
          ctx.beginPath();
          ctx.ellipse(-14, -29.2, 3.4, 2.2, -0.1, 0, Math.PI * 2);
          ctx.arc(-11.5, -31.2, 1.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(-10, -31.5);
          ctx.lineTo(-8, -30.8);
          ctx.lineTo(-10, -30.2);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          return;
        }

        case "lantern_swing": {
          const x = active.anchorX;
          const anchorTopY = clamp(bgH * 0.24, 34, bgH * 0.42);
          const swing = Math.sin(time * 2.1 + active.seed) * 0.22;
          const fade = verticalFade(anchorTopY + 26, bgH) * a;
          if (fade <= 0.01) return;

          ctx.save();
          ctx.translate(x, anchorTopY);
          ctx.globalAlpha = fade;

          // Subtle curved twig bracket from outer side
          const edgeDir = active.side === "left" ? -1 : 1;
          ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(edgeDir * 36, -12);
          ctx.quadraticCurveTo(edgeDir * 12, -10, 0, 0);
          ctx.stroke();

          // Swinging lantern pivot
          ctx.rotate(swing);
          ctx.strokeStyle = isLight ? "#451a03" : "#78350f";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 12);
          ctx.stroke();

          // Warm golden flame halo
          const flicker = 0.82 + 0.18 * Math.sin(time * 9.2);
          drawSoftGlow(
            ctx,
            0,
            23,
            5.5,
            24 * flicker,
            isLight ? "#f59e0b" : "#fbbf24",
            fade * (isLight ? 0.55 : 0.72),
          );

          // Brass lantern cap & base
          const brass = isLight ? "#78350f" : "#b45309";
          ctx.fillStyle = brass;
          ctx.beginPath();
          ctx.moveTo(-6, 15);
          ctx.lineTo(0, 11);
          ctx.lineTo(6, 15);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-5.5, 30, 11, 2.5);

          // Warm glowing glass housing
          ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.88)" : "rgba(254, 240, 138, 0.92)";
          ctx.fillRect(-4.8, 15, 9.6, 15);

          // Vertical brass cage bars
          ctx.strokeStyle = brass;
          ctx.lineWidth = 1.05;
          ctx.strokeRect(-4.8, 15, 9.6, 15);
          ctx.beginPath();
          ctx.moveTo(0, 15);
          ctx.lineTo(0, 30);
          ctx.stroke();

          // Inner flame teardrop
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.ellipse(0, 23.5, 2.1, 3.8 * flicker, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "kite_autumn": {
          const startX = active.dir === 1 ? -32 : bgW + 32;
          const endX = active.dir === 1 ? bgW + 32 : -32;
          const kx = lerp(startX, endX, easeInOutCubic(u));
          const ky = active.anchorY + Math.sin(u * Math.PI * 3.4) * 20;
          const fade = verticalFade(ky, bgH) * a;
          if (fade <= 0.01) return;

          ctx.save();
          ctx.globalAlpha = fade;

          // Trailing kite string with 4 colorful bows
          ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.55)" : "rgba(254, 215, 170, 0.55)";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(kx, ky + 10);
          const tailPts: Array<{ x: number; y: number }> = [];
          for (let i = 1; i <= 16; i++) {
            const frac = i / 16;
            const tx = kx - active.dir * frac * 54;
            const ty = ky + 10 + frac * 24 + Math.sin(time * 5.2 - frac * 5.5) * 6.5 * frac;
            ctx.lineTo(tx, ty);
            if (i % 4 === 0) tailPts.push({ x: tx, y: ty });
          }
          ctx.stroke();

          for (let i = 0; i < tailPts.length; i++) {
            const pt = tailPts[i]!;
            ctx.fillStyle = i % 2 === 0 ? "#dc2626" : "#f59e0b";
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(pt.x - 3.5, pt.y - 2.2);
            ctx.lineTo(pt.x - 3.5, pt.y + 2.2);
            ctx.closePath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(pt.x + 3.5, pt.y - 2.2);
            ctx.lineTo(pt.x + 3.5, pt.y + 2.2);
            ctx.closePath();
            ctx.fill();
          }

          // Diamond kite body (amber & burgundy quadrants)
          ctx.translate(kx, ky);
          ctx.rotate(active.dir * 0.24 + Math.sin(time * 3.2) * 0.12);
          const colA = isLight ? "#b91c1c" : "#ef4444";
          const colB = isLight ? "#d97706" : "#fbbf24";

          ctx.fillStyle = colA;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(9.5, 0);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.moveTo(0, 13);
          ctx.lineTo(-9.5, 0);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = colB;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(-9.5, 0);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.moveTo(0, 13);
          ctx.lineTo(9.5, 0);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isLight ? "#451a03" : "#fef3c7";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(0, 13);
          ctx.moveTo(-9.5, 0);
          ctx.lineTo(9.5, 0);
          ctx.stroke();

          ctx.restore();
          return;
        }

        case "deer_stag_walk": {
          const marginSpan = Math.max(46, Math.min(active.marginW - 10, bgW * 0.26));
          const leftBound = active.side === "left" ? 8 : bgW - marginSpan - 8;
          const sx =
            active.dir === 1
              ? lerp(leftBound, leftBound + marginSpan, u)
              : lerp(leftBound + marginSpan, leftBound, u);
          const sy = bgH - 10;
          const bodyFill = isLight ? "rgba(92, 42, 16, 0.82)" : "rgba(42, 19, 10, 0.92)";
          const rimStroke = isLight ? "rgba(217, 119, 6, 0.55)" : "rgba(251, 191, 36, 0.65)";
          const antlerStroke = isLight ? "#78350f" : "#fbbf24";

          drawAntleredStag(
            ctx,
            sx,
            sy,
            active.dir,
            1.15,
            time * 4.8,
            false,
            bodyFill,
            rimStroke,
            antlerStroke,
            a,
          );
          return;
        }

        case "campfire_embers": {
          const x = active.anchorX;
          const baseY = bgH - 10;
          const flicker = 0.86 + 0.14 * Math.sin(time * 11.4);

          ctx.save();
          ctx.globalAlpha = a;

          // Warm crackling firelight ambient glow
          drawSoftGlow(
            ctx,
            x,
            baseY - 12,
            8,
            34 * flicker,
            isLight ? "#ea580c" : "#fb923c",
            a * (isLight ? 0.36 : 0.48),
          );

          // Crossed charred firewood logs
          ctx.strokeStyle = isLight ? "#57260b" : "#78350f";
          ctx.lineWidth = 3.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x - 13, baseY - 1);
          ctx.lineTo(x + 11, baseY - 6);
          ctx.moveTo(x + 13, baseY - 1);
          ctx.lineTo(x - 11, baseY - 6);
          ctx.stroke();

          // Layered dancing flames (crimson outer, orange mid, gold core)
          const sway1 = Math.sin(time * 8.5) * 2.5;
          const sway2 = Math.cos(time * 10.2) * 1.8;

          ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
          ctx.beginPath();
          ctx.moveTo(x - 9, baseY - 4);
          ctx.quadraticCurveTo(x - 10, baseY - 16, x + sway1, baseY - 26 * flicker);
          ctx.quadraticCurveTo(x + 10, baseY - 16, x + 9, baseY - 4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = isLight ? "#f97316" : "#fb923c";
          ctx.beginPath();
          ctx.moveTo(x - 6, baseY - 4);
          ctx.quadraticCurveTo(x - 6, baseY - 13, x + sway2, baseY - 20 * flicker);
          ctx.quadraticCurveTo(x + 6, baseY - 13, x + 6, baseY - 4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.moveTo(x - 3.2, baseY - 4);
          ctx.quadraticCurveTo(x - 2, baseY - 10, x - sway2 * 0.5, baseY - 13 * flicker);
          ctx.quadraticCurveTo(x + 2, baseY - 10, x + 3.2, baseY - 4);
          ctx.closePath();
          ctx.fill();

          // Rising amber embers drifting up into the evening air
          for (let i = 0; i < 12; i++) {
            const frac = (u * 2.2 + hash01(i * 19.1 + active.seed)) % 1;
            const ex =
              x + (hash01(i * 31.7 + active.seed) - 0.5) * 26 + Math.sin(time * 3.2 + i * 1.7) * 6;
            const ey = baseY - 14 - frac * 76;
            const ea =
              a * smoothstep(0, 0.15, frac) * smoothstep(1, 0.45, frac) * verticalFade(ey, bgH);
            if (ea <= 0.01) continue;
            drawSoftGlow(ctx, ex, ey, 1.1, 3.6, i % 2 === 0 ? "#fde047" : "#fb923c", ea * 0.9);
          }

          ctx.restore();
          return;
        }

        case "monarch_autumn": {
          const startX = active.dir === 1 ? -34 : bgW + 34;
          const endX = active.dir === 1 ? bgW + 34 : -34;
          for (let i = 0; i < 4; i++) {
            const localU = clamp(u * 1.15 - i * 0.06, 0, 1);
            if (localU <= 0 || localU >= 1) continue;
            const bx = lerp(startX, endX, localU);
            const by =
              active.anchorY + (i - 1.5) * 18 + Math.sin(localU * Math.PI * 4.5 + i * 1.4) * 14;
            const fade = verticalFade(by, bgH) * eventEnvelope(localU, 0.12, 0.14) * a;
            if (fade <= 0.01) continue;

            const flap = 0.25 + 0.75 * Math.abs(Math.sin(time * (9.5 + i * 0.8) + i));
            const s = 0.85 + (i % 2) * 0.22;

            ctx.save();
            ctx.translate(bx, by);
            ctx.scale(active.dir * s, s);
            ctx.rotate(Math.sin(time * 3 + i) * 0.16);
            ctx.globalAlpha = fade;

            // Upper & lower monarch wings
            ctx.fillStyle = isLight ? "#ea580c" : "#fb923c";
            ctx.strokeStyle = "#1c1917";
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.ellipse(-2.5, -4.2 * flap, 6.2, 4.4 * flap, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isLight ? "#f59e0b" : "#fbbf24";
            ctx.beginPath();
            ctx.ellipse(-4.2, 2.6 * flap, 4.4, 3.2 * flap, 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Delicate white edge dots & dark body
            ctx.fillStyle = "#fffbeb";
            ctx.beginPath();
            ctx.arc(-6.4, -5.2 * flap, 0.75, 0, Math.PI * 2);
            ctx.arc(-7.2, 3.4 * flap, 0.65, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#1c1917";
            ctx.beginPath();
            ctx.ellipse(0.5, 0, 3.6, 1.1, -0.1, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
          }
          return;
        }

        case "hot_air_harvest": {
          const startX = active.dir === 1 ? -34 : bgW + 34;
          const endX = active.dir === 1 ? bgW + 34 : -34;
          const bx = lerp(startX, endX, easeInOutCubic(u));
          const by = active.anchorY + Math.sin(u * Math.PI * 2.2) * 14;
          const fade = verticalFade(by, bgH) * a;
          if (fade <= 0.01) return;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.sin(time * 1.4) * 0.05);
          ctx.globalAlpha = fade;

          // Warm burner glow inside throat
          const burner = 0.72 + 0.28 * Math.sin(time * 6.5);
          drawSoftGlow(ctx, 0, 12, 2.5, 10 * burner, "#fbbf24", fade * 0.7);

          // Balloon envelope (copper, burgundy, gold panels)
          ctx.fillStyle = isLight ? "#c2410c" : "#ea580c";
          ctx.beginPath();
          ctx.moveTo(0, -19);
          ctx.bezierCurveTo(15, -19, 16, 2, 5.5, 11);
          ctx.lineTo(-5.5, 11);
          ctx.bezierCurveTo(-16, 2, -15, -19, 0, -19);
          ctx.closePath();
          ctx.fill();

          // Center warm gold stripe
          ctx.fillStyle = isLight ? "#f59e0b" : "#fbbf24";
          ctx.beginPath();
          ctx.moveTo(0, -19);
          ctx.bezierCurveTo(6.5, -18, 7, 2, 2.5, 11);
          ctx.lineTo(-2.5, 11);
          ctx.bezierCurveTo(-7, 2, -6.5, -18, 0, -19);
          ctx.closePath();
          ctx.fill();

          // Decorative plaid cross-band
          ctx.strokeStyle = isLight ? "#7f1d1d" : "#991b1b";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-12.2, -3);
          ctx.quadraticCurveTo(0, -0.5, 12.2, -3);
          ctx.stroke();

          // Ropes & wicker basket
          ctx.strokeStyle = isLight ? "#78350f" : "#d97706";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-4, 11);
          ctx.lineTo(-3.2, 17);
          ctx.moveTo(4, 11);
          ctx.lineTo(3.2, 17);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#92400e" : "#b45309";
          ctx.fillRect(-4.4, 17, 8.8, 6.2);
          ctx.strokeStyle = isLight ? "#451a03" : "#fef3c7";
          ctx.lineWidth = 0.65;
          ctx.strokeRect(-4.4, 17, 8.8, 6.2);

          ctx.restore();
          return;
        }

        case "shooting_harvest_star": {
          const fromLeft = active.dir === 1;
          const x0 = fromLeft ? bgW * 0.14 : bgW * 0.86;
          const x1 = fromLeft ? bgW * 0.82 : bgW * 0.18;
          const y0 = Math.max(18, bgH * 0.12);
          const y1 = bgH * 0.44;
          const headCol = isLight ? "#d97706" : "#fde047";
          const tailCol = isLight ? "#ea580c" : "#fb923c";

          // Lead copper-gold meteor
          const u1 = clamp(u * 1.18, 0, 1);
          drawMeteorStreak(ctx, x0, y0, x1, y1, u1, headCol, tailCol, a);

          // Companion twin meteor slightly offset & delayed
          const u2 = clamp((u - 0.16) * 1.18, 0, 1);
          if (u2 > 0 && u2 < 1) {
            drawMeteorStreak(
              ctx,
              x0 + active.dir * 26,
              y0 + 18,
              x1 + active.dir * 18,
              y1 + 22,
              u2,
              isLight ? "#ea580c" : "#fed7aa",
              isLight ? "#b91c1c" : "#f97316",
              a * 0.84,
            );
          }
          return;
        }

        case "golden_forest_spirit": {
          const startX = active.dir === 1 ? -44 : bgW + 44;
          const endX = active.dir === 1 ? bgW + 44 : -44;
          const sx = lerp(startX, endX, easeInOutCubic(u));
          const arcY = bgH * 0.44 - Math.sin(u * Math.PI) * Math.min(72, bgH * 0.24);
          const fade = verticalFade(arcY, bgH) * a;
          if (fade <= 0.01) return;

          // Luminous trailing maple sparks & stardust ribbon
          for (let i = 0; i < 14; i++) {
            const lagU = clamp(u - i * 0.022, 0, 1);
            const tx = lerp(startX, endX, easeInOutCubic(lagU));
            const ty =
              bgH * 0.44 -
              Math.sin(lagU * Math.PI) * Math.min(72, bgH * 0.24) +
              Math.sin(i * 1.9 + time * 4) * 8;
            const sparkA = fade * (1 - i / 14) * 0.85;
            drawSoftGlow(ctx, tx, ty - 10, 1.6, 6.5, i % 2 === 0 ? "#fde047" : "#fb923c", sparkA);
            if (i % 3 === 0) {
              ctx.save();
              ctx.translate(tx, ty - 10);
              ctx.rotate(time * 2.4 + i);
              ctx.globalAlpha = sparkA * 0.85;
              drawMiniMapleLeaf(ctx, 4.4, "#fbbf24", "#fffbeb");
              ctx.restore();
            }
          }

          // Radiant aura behind ethereal leaping stag
          drawSoftGlow(
            ctx,
            sx,
            arcY - 14,
            10,
            34,
            isLight ? "#f59e0b" : "#fde047",
            fade * (isLight ? 0.34 : 0.44),
          );

          drawAntleredStag(
            ctx,
            sx,
            arcY,
            active.dir,
            1.35,
            time * 5.2,
            true,
            isLight ? "rgba(217, 119, 6, 0.72)" : "rgba(254, 240, 138, 0.82)",
            "#fffbeb",
            "#fef08a",
            fade,
          );
          return;
        }

        case "autumn_aurora_blaze": {
          const ribbons = [
            { yFrac: 0.2, col1: "#ef4444", col2: "#f59e0b", phase: 0 },
            { yFrac: 0.29, col1: "#ea580c", col2: "#fde047", phase: 1.8 },
            { yFrac: 0.37, col1: "#b91c1c", col2: "#fb923c", phase: 3.4 },
          ] as const;

          ctx.save();
          for (const rib of ribbons) {
            const baseY = bgH * rib.yFrac;
            const vFade = verticalFade(baseY, bgH);
            const ribAlpha = a * vFade * (isLight ? 0.24 : 0.34);
            if (ribAlpha <= 0.005) continue;

            const grad = ctx.createLinearGradient(0, baseY - 22, bgW, baseY + 22);
            grad.addColorStop(0, "rgba(251, 146, 60, 0)");
            grad.addColorStop(0.22, rib.col1);
            grad.addColorStop(0.55, rib.col2);
            grad.addColorStop(0.82, rib.col1);
            grad.addColorStop(1, "rgba(251, 146, 60, 0)");

            ctx.fillStyle = grad;
            ctx.globalAlpha = ribAlpha;
            ctx.beginPath();
            for (let i = 0; i <= 32; i++) {
              const fx = i / 32;
              const px = fx * bgW;
              const py = baseY + Math.sin(fx * Math.PI * 3.2 + time * 1.1 + rib.phase) * 14 - 14;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            for (let i = 32; i >= 0; i--) {
              const fx = i / 32;
              const px = fx * bgW;
              const py =
                baseY + Math.sin(fx * Math.PI * 3.2 + time * 1.1 + rib.phase + 0.5) * 12 + 16;
              ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
          }

          // Glowing golden fireflies rising across the twilight blaze
          for (let i = 0; i < 16; i++) {
            const fx = hash01(i * 23.1 + active.seed) * bgW;
            const fy = bgH * 0.55 - ((u * 0.9 + hash01(i * 41.3 + active.seed)) % 1) * (bgH * 0.44);
            const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 3.4 + i * 1.3));
            const fa = a * pulse * verticalFade(fy, bgH);
            if (fa <= 0.01) continue;
            drawSoftGlow(ctx, fx + Math.sin(time * 2 + i) * 8, fy, 1.4, 5.2, "#fde047", fa);
          }

          ctx.restore();
          return;
        }

        default:
          return;
      }
    },

    drawCap(ctx, state) {
      if (!active || state.reducedMotion) return;
      const { layout, isLight, time, alphaBoost } = state;
      if (layout.capW < 100) return;

      const u = clamp(active.progress, 0, 1);
      const env = eventEnvelope(u, 0.14, 0.16);
      const a = clamp(env * alphaBoost * (isLight ? 0.94 : 0.96), 0, 1);
      if (a <= 0.01) return;

      const span = getCapFlatSpan(layout, 24);
      const x = active.capX;
      const rimY = composerTopYAtX(x, layout);
      const pop = easeOutBack(smoothstep(0, 0.22, u)) * smoothstep(1, 0.82, u);

      switch (active.id) {
        case "acorn_roll": {
          const rx =
            active.dir === 1
              ? lerp(span.left, span.right, easeInOutCubic(u))
              : lerp(span.right, span.left, easeInOutCubic(u));
          const ry = composerTopYAtX(rx, layout) - 5.2 - Math.abs(Math.sin(u * Math.PI * 7)) * 3.5;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(u * Math.PI * 10 * active.dir);
          ctx.globalAlpha = a;
          drawMiniAcorn(ctx, 1.05, isLight);
          ctx.restore();
          return;
        }

        case "mushroom_pop": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const baseY = rimY + 14 * (1 - pop);
          ctx.globalAlpha = a;
          const cap1 = isLight ? "#dc2626" : "#ef4444";
          const cap2 = isLight ? "#d97706" : "#f59e0b";
          drawMiniToadstool(ctx, x - 11, baseY, 0.78, cap2, isLight);
          drawMiniToadstool(ctx, x + 11, baseY + 1, 0.72, cap1, isLight);
          drawMiniToadstool(ctx, x, baseY, 1.05, cap1, isLight);

          // Tiny rising golden spores
          for (let i = 0; i < 5; i++) {
            const frac = (u * 2.2 + i * 0.2) % 1;
            const sx = x + Math.sin(time * 2.8 + i * 1.9) * 14;
            const sy = rimY - 16 - frac * 22;
            const sa = a * smoothstep(0, 0.2, frac) * smoothstep(1, 0.5, frac);
            drawSoftGlow(ctx, sx, sy, 1.0, 3.2, "#fde047", sa * 0.85);
          }

          ctx.restore();
          return;
        }

        case "apple_tumble": {
          const rx =
            active.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const bounce = Math.abs(Math.sin(u * Math.PI * 5.5)) * 11 * (1 - u * 0.3);
          const ry = composerTopYAtX(rx, layout) - 6.2 - bounce;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(u * Math.PI * 8 * active.dir);
          ctx.globalAlpha = a;

          // Plump orchard crimson apple
          ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
          ctx.beginPath();
          ctx.arc(-2.1, 0, 5.2, 0, Math.PI * 2);
          ctx.arc(2.1, 0, 5.2, 0, Math.PI * 2);
          ctx.fill();

          // Glossy highlight
          ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
          ctx.beginPath();
          ctx.ellipse(-2.5, -1.6, 1.2, 2.2, -0.35, 0, Math.PI * 2);
          ctx.fill();

          // Stem & fresh leaf
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 1.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -4.4);
          ctx.lineTo(0.8, -7.8);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#16a34a" : "#4ade80";
          ctx.beginPath();
          ctx.ellipse(3.4, -6.6, 3.0, 1.5, -0.35, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "pinecone_hop": {
          const rx =
            active.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const hop = Math.abs(Math.sin(u * Math.PI * 6)) * 9;
          const ry = composerTopYAtX(rx, layout) - 6.5 - hop;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(u * Math.PI * 9 * active.dir);
          ctx.globalAlpha = a;

          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.4, 7.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Layered pinecone scales
          ctx.strokeStyle = isLight ? "#fef3c7" : "#fdba74";
          ctx.lineWidth = 0.85;
          for (let row = -2; row <= 2; row++) {
            const yy = row * 2.4;
            const w = 4.6 - Math.abs(row) * 0.9;
            ctx.beginPath();
            ctx.moveTo(-w, yy - 1);
            ctx.quadraticCurveTo(0, yy + 2.2, w, yy - 1);
            ctx.stroke();
          }

          ctx.restore();
          return;
        }

        case "cider_mug_steam": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 14 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Ceramic mug handle
          ctx.strokeStyle = isLight ? "#b45309" : "#d97706";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(8.2, -7.5, 4.2, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.stroke();

          // Mug body
          ctx.fillStyle = isLight ? "#c2410c" : "#ea580c";
          ctx.beginPath();
          ctx.roundRect(-8.5, -14.5, 17, 14.5, [2, 2, 4, 4]);
          ctx.fill();

          // Warm spiced cider top surface
          ctx.fillStyle = isLight ? "#92400e" : "#fbbf24";
          ctx.beginPath();
          ctx.ellipse(0, -14.2, 8.2, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Cinnamon stick poking out
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(2, -14);
          ctx.lineTo(6.5, -20.5);
          ctx.stroke();

          // Rising steam wisps
          const steamCol = isLight ? "rgba(120, 53, 15, 0.42)" : "rgba(254, 243, 199, 0.58)";
          drawSteamWisp(ctx, -3, -17, 16, time * 3.0, steamCol, a * 0.85);
          drawSteamWisp(ctx, 2.5, -18, 19, time * 2.6 + 1.5, steamCol, a * 0.78);

          ctx.restore();
          return;
        }

        case "sparrow_peck": {
          const landU = smoothstep(0, 0.2, u);
          const leaveU = smoothstep(0.82, 1, u);
          const bx = lerp(x - active.dir * 34, x, landU) + active.dir * leaveU * 38;
          const by =
            rimY -
            (1 - landU) * 22 -
            leaveU * 26 -
            Math.abs(Math.sin(u * Math.PI * 2)) * (leaveU > 0.01 ? 5 : 0);
          const peckCycle = u > 0.22 && u < 0.78 ? Math.max(0, Math.sin(time * 7.5)) : 0;

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(active.dir, 1);
          ctx.rotate(peckCycle * 0.42);
          ctx.globalAlpha = a;

          // Tiny legs
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-1.5, -3);
          ctx.lineTo(-1.5, 0);
          ctx.moveTo(1.5, -3);
          ctx.lineTo(1.5, 0);
          ctx.stroke();

          // Tail
          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.beginPath();
          ctx.moveTo(-5, -5.5);
          ctx.lineTo(-12.5, -8.8);
          ctx.lineTo(-11.5, -4.2);
          ctx.closePath();
          ctx.fill();

          // Plump russet body & warm cream belly
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.beginPath();
          ctx.ellipse(0, -6.2, 6.2, 4.4, -0.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fef3c7";
          ctx.beginPath();
          ctx.ellipse(1.2, -4.6, 4.0, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();

          // Head, eye & beak
          ctx.fillStyle = isLight ? "#92400e" : "#b45309";
          ctx.beginPath();
          ctx.arc(5.4, -9.4, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(6.5, -9.8, 0.75, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(8.3, -9.8);
          ctx.lineTo(11.4, -8.8);
          ctx.lineTo(8.3, -8.0);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          return;
        }

        case "pumpkin_patch_pop": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const baseY = rimY + 18 * (1 - pop);
          ctx.globalAlpha = a;

          // Curly vine tendrils
          ctx.strokeStyle = isLight ? "#4d7c0f" : "#65a30d";
          ctx.lineWidth = 1.25;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x - 22, baseY - 2);
          ctx.quadraticCurveTo(x - 10, baseY - 8, x + 22, baseY - 2);
          ctx.stroke();

          // Sage-gold left heirloom
          drawHeirloomPumpkin(
            ctx,
            x - 14,
            baseY,
            7.6,
            6.2,
            isLight ? "#65a30d" : "#84cc16",
            isLight ? "#84cc16" : "#a3e635",
            isLight ? "#a3e635" : "#bef264",
            isLight,
          );
          // Cream-white right heirloom
          drawHeirloomPumpkin(
            ctx,
            x + 14,
            baseY,
            7.2,
            5.8,
            isLight ? "#d6d3d1" : "#e7e5e4",
            isLight ? "#f5f5f4" : "#fafaf9",
            "#ffffff",
            isLight,
          );
          // Classic orange center heirloom
          drawHeirloomPumpkin(
            ctx,
            x,
            baseY,
            9.6,
            7.8,
            isLight ? "#c2410c" : "#ea580c",
            isLight ? "#ea580c" : "#f97316",
            isLight ? "#f97316" : "#fb923c",
            isLight,
          );

          ctx.restore();
          return;
        }

        case "woodpecker_tap": {
          const hopU = easeInOutCubic(u);
          const wx =
            active.dir === 1
              ? lerp(span.left + 16, span.right - 16, hopU)
              : lerp(span.right - 16, span.left + 16, hopU);
          const wy = composerTopYAtX(wx, layout);
          const isTapping = Math.sin(u * Math.PI * 4) > 0.35;
          const tapAngle = isTapping ? Math.abs(Math.sin(time * 28)) * 0.55 : 0;

          ctx.save();
          ctx.translate(wx, wy);
          ctx.scale(active.dir, 1);
          ctx.rotate(tapAngle);
          ctx.globalAlpha = a;

          // Tail prop
          ctx.fillStyle = "#18181b";
          ctx.beginPath();
          ctx.moveTo(-5, -5);
          ctx.lineTo(-12, -1);
          ctx.lineTo(-10, -6.5);
          ctx.closePath();
          ctx.fill();

          // Black & white spotted body
          ctx.fillStyle = "#18181b";
          ctx.beginPath();
          ctx.ellipse(0, -7, 6.2, 4.2, -0.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.ellipse(1.5, -5.2, 4.0, 2.2, 0, 0, Math.PI * 2);
          ctx.arc(-2.5, -7.8, 1.0, 0, Math.PI * 2);
          ctx.arc(-0.2, -8.5, 0.9, 0, Math.PI * 2);
          ctx.fill();

          // Head with bright crimson crest
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.arc(5.2, -10.8, 3.3, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.moveTo(2.4, -12.6);
          ctx.lineTo(5.6, -15.6);
          ctx.lineTo(7.4, -12.4);
          ctx.closePath();
          ctx.fill();

          // Sharp tapping beak
          ctx.fillStyle = "#475569";
          ctx.beginPath();
          ctx.moveTo(8.2, -11.4);
          ctx.lineTo(13.2, -10.0);
          ctx.lineTo(8.2, -9.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(6.3, -11.1, 0.75, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "chestnut_burst": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY - 7 + 16 * (1 - pop);
          const openU = easeOutBack(smoothstep(0.26, 0.56, u));
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Left & right spiky bur halves peeling apart
          const burCol = isLight ? "#65a30d" : "#84cc16";
          for (const side of [-1, 1] as const) {
            ctx.save();
            ctx.rotate(side * openU * 0.65);
            ctx.fillStyle = burCol;
            ctx.beginPath();
            ctx.arc(
              side * 2,
              0,
              7.2,
              side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
              side === -1 ? Math.PI * 1.5 : Math.PI * 0.5,
            );
            ctx.closePath();
            ctx.fill();
            // Spikes
            ctx.strokeStyle = isLight ? "#4d7c0f" : "#bef264";
            ctx.lineWidth = 1.0;
            for (let s = 0; s < 5; s++) {
              const ang = (side === -1 ? Math.PI * 0.65 : -Math.PI * 0.35) + s * 0.38;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * 6.5, Math.sin(ang) * 6.5);
              ctx.lineTo(Math.cos(ang) * 10.2, Math.sin(ang) * 10.2);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Glossy mahogany chestnut revealed inside
          if (openU > 0.1) {
            ctx.fillStyle = isLight ? "#7c2d12" : "#9a3412";
            ctx.beginPath();
            ctx.ellipse(0, -openU * 3.5, 5.2, 4.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(254, 243, 199, 0.62)";
            ctx.beginPath();
            ctx.ellipse(-1.8, -openU * 3.5 - 1.4, 1.3, 1.9, -0.35, 0, Math.PI * 2);
            ctx.fill();

            if (openU > 0.65) {
              ctx.fillStyle = "#fde047";
              drawSparkleStar(ctx, 6, -11, 3.2, time * 2.5);
            }
          }

          ctx.restore();
          return;
        }

        case "pie_steam": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 14 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Pie tin
          ctx.fillStyle = isLight ? "#94a3b8" : "#cbd5e1";
          ctx.beginPath();
          ctx.moveTo(-14, -7);
          ctx.lineTo(14, -7);
          ctx.lineTo(11, 0);
          ctx.lineTo(-11, 0);
          ctx.closePath();
          ctx.fill();

          // Warm spiced filling
          ctx.fillStyle = isLight ? "#c2410c" : "#ea580c";
          ctx.beginPath();
          ctx.ellipse(0, -7.2, 13.5, 4.4, 0, Math.PI, Math.PI * 2);
          ctx.fill();

          // Golden scalloped crust rim & lattice strips
          ctx.strokeStyle = isLight ? "#d97706" : "#fbbf24";
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-14.5, -7);
          ctx.quadraticCurveTo(0, -10.5, 14.5, -7);
          ctx.stroke();

          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-8, -9.8);
          ctx.lineTo(2, -7.2);
          ctx.moveTo(-2, -10.8);
          ctx.lineTo(8, -7.2);
          ctx.moveTo(8, -9.8);
          ctx.lineTo(-2, -7.2);
          ctx.moveTo(2, -10.8);
          ctx.lineTo(-8, -7.2);
          ctx.stroke();

          // Aromatic steam curls
          const steamCol = isLight ? "rgba(180, 83, 9, 0.42)" : "rgba(254, 243, 199, 0.56)";
          drawSteamWisp(ctx, -6, -12, 16, time * 2.5, steamCol, a * 0.85);
          drawSteamWisp(ctx, 0, -13, 20, time * 2.9 + 1.2, steamCol, a * 0.9);
          drawSteamWisp(ctx, 6, -12, 15, time * 2.4 + 2.4, steamCol, a * 0.8);

          ctx.restore();
          return;
        }

        case "raccoon_sneak": {
          const rx =
            active.dir === 1
              ? lerp(span.left, span.right, easeInOutCubic(u))
              : lerp(span.right, span.left, easeInOutCubic(u));
          const ry = composerTopYAtX(rx, layout);
          const step = Math.sin(time * 10) * 2.2;
          const bob = Math.abs(Math.sin(time * 10)) * 1.1;

          ctx.save();
          ctx.translate(rx, ry - bob);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const fur = isLight ? "#4b5563" : "#6b7280";
          const darkFur = "#1f2937";
          const lightFur = isLight ? "#e5e7eb" : "#f3f4f6";

          // Striped bushy tail
          ctx.strokeStyle = fur;
          ctx.lineWidth = 4.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-7, -5.5);
          ctx.quadraticCurveTo(-15, -7.5, -18, -3.5 + Math.sin(time * 5) * 1.5);
          ctx.stroke();

          ctx.strokeStyle = darkFur;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-11, -7.5);
          ctx.lineTo(-11, -4.5);
          ctx.moveTo(-14.5, -7.2);
          ctx.lineTo(-14.5, -4.0);
          ctx.stroke();

          // Sneaky paws
          ctx.strokeStyle = darkFur;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-4, -3);
          ctx.lineTo(-4 + step, 0);
          ctx.moveTo(4, -3);
          ctx.lineTo(4 - step, 0);
          ctx.stroke();

          // Arched body
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.ellipse(0, -6.2, 8.2, 4.8, -0.06, 0, Math.PI * 2);
          ctx.fill();

          // Head & bandit mask
          ctx.fillStyle = lightFur;
          ctx.beginPath();
          ctx.ellipse(8.2, -8.4, 4.4, 3.6, 0.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = darkFur;
          ctx.beginPath();
          ctx.ellipse(8.8, -8.8, 3.2, 1.5, 0.1, 0, Math.PI * 2);
          ctx.fill();

          // Pointed ears
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.moveTo(5.2, -11.2);
          ctx.lineTo(5.8, -14.4);
          ctx.lineTo(7.8, -11.5);
          ctx.closePath();
          ctx.fill();

          // Mischievous eye & nose
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(9.4, -8.9, 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(12.4, -7.8, 0.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "harvest_wagon": {
          const wx =
            active.dir === 1
              ? lerp(span.left, span.right, easeInOutCubic(u))
              : lerp(span.right, span.left, easeInOutCubic(u));
          const wy = composerTopYAtX(wx, layout);
          const wheelRot = u * Math.PI * 14 * active.dir;

          ctx.save();
          ctx.translate(wx, wy);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          // Golden hay mound
          ctx.fillStyle = isLight ? "#eab308" : "#fde047";
          ctx.beginPath();
          ctx.ellipse(0, -11, 13.5, 5.5, 0, Math.PI, Math.PI * 2);
          ctx.fill();

          // Tiny pumpkins perched on hay
          drawHeirloomPumpkin(ctx, -4, -12, 4.2, 3.4, "#c2410c", "#ea580c", "#fb923c", isLight);
          drawHeirloomPumpkin(ctx, 5, -12, 3.6, 3.0, "#b45309", "#d97706", "#fbbf24", isLight);

          // Wooden wagon bed & slatted side
          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.fillRect(-15, -11, 30, 6.2);
          ctx.strokeStyle = isLight ? "#451a03" : "#fde68a";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(-15, -11, 30, 6.2);

          // Wagon pull tongue
          ctx.strokeStyle = isLight ? "#78350f" : "#b45309";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(15, -6);
          ctx.lineTo(22, -9.5);
          ctx.stroke();

          // Turning spoked wooden wheels
          for (const wheelX of [-9.5, 9.5] as const) {
            ctx.save();
            ctx.translate(wheelX, -4.5);
            ctx.rotate(wheelRot);
            ctx.strokeStyle = isLight ? "#451a03" : "#d97706";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 0.8;
            for (let s = 0; s < 4; s++) {
              const ang = (s * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * -4.2, Math.sin(ang) * -4.2);
              ctx.lineTo(Math.cos(ang) * 4.2, Math.sin(ang) * 4.2);
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.restore();
          return;
        }

        default:
          return;
      }
    },
  };
}
