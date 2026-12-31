import {
  clamp,
  composerTopYAtX,
  drawSnowflakeCrystal,
  drawSoftGlow,
  drawSparkleStar,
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
  drawMusicNote,
  drawSteamWisp,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type ChristmasBonusEventId =
  // Common (7)
  | "gingerbread_jog"
  | "jingle_bell_swing"
  | "candy_cane_spin"
  | "stocking_bounce"
  | "holly_sparkle"
  | "cocoa_marshmallow"
  | "ornament_bob"
  // Uncommon (8)
  | "nutcracker_march"
  | "snow_globe_tree"
  | "wreath_halo"
  | "reindeer_peek"
  | "wrapped_gift_stack"
  | "cookie_milk_plate"
  | "carol_birds"
  | "toy_train_chug"
  // Rare (6)
  | "angel_choir"
  | "chimney_santa_peek"
  | "polar_express_sky"
  | "giant_bauble_parade"
  | "snowflake_mandala"
  | "christmas_carousel"
  // Mythic (2)
  | "northern_lights_sleigh"
  | "grand_christmas_tree_bloom";

export const CHRISTMAS_BONUS_EVENTS: readonly WeightedEventEntry<ChristmasBonusEventId>[] = [
  // Common (7)
  { id: "gingerbread_jog", rarity: "common" },
  { id: "jingle_bell_swing", rarity: "common" },
  { id: "candy_cane_spin", rarity: "common" },
  { id: "stocking_bounce", rarity: "common" },
  { id: "holly_sparkle", rarity: "common" },
  { id: "cocoa_marshmallow", rarity: "common" },
  { id: "ornament_bob", rarity: "common" },
  // Uncommon (8)
  { id: "nutcracker_march", rarity: "uncommon" },
  { id: "snow_globe_tree", rarity: "uncommon" },
  { id: "wreath_halo", rarity: "uncommon" },
  { id: "reindeer_peek", rarity: "uncommon" },
  { id: "wrapped_gift_stack", rarity: "uncommon" },
  { id: "cookie_milk_plate", rarity: "uncommon" },
  { id: "carol_birds", rarity: "uncommon" },
  { id: "toy_train_chug", rarity: "uncommon" },
  // Rare (6)
  { id: "angel_choir", rarity: "rare" },
  { id: "chimney_santa_peek", rarity: "rare" },
  { id: "polar_express_sky", rarity: "rare" },
  { id: "giant_bauble_parade", rarity: "rare" },
  { id: "snowflake_mandala", rarity: "rare" },
  { id: "christmas_carousel", rarity: "rare" },
  // Mythic (2)
  { id: "northern_lights_sleigh", rarity: "mythic" },
  { id: "grand_christmas_tree_bloom", rarity: "mythic" },
];

const CHRISTMAS_CAP_BONUS_SET: ReadonlySet<ChristmasBonusEventId> = new Set<ChristmasBonusEventId>([
  "gingerbread_jog",
  "stocking_bounce",
  "cocoa_marshmallow",
  "nutcracker_march",
  "snow_globe_tree",
  "reindeer_peek",
  "wrapped_gift_stack",
  "cookie_milk_plate",
  "carol_birds",
  "toy_train_chug",
  "chimney_santa_peek",
]);

export function isChristmasBonusCapEvent(id: ChristmasBonusEventId): boolean {
  return CHRISTMAS_CAP_BONUS_SET.has(id);
}

interface ActiveChristmasBonus {
  id: ChristmasBonusEventId;
  elapsed: number;
  duration: number;
  dir: 1 | -1;
  anchorX: number;
  anchorY: number;
  seed: number;
  side: "left" | "right";
}

function drawMiniatureGiftBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  bottomY: number,
  w: number,
  h: number,
  boxColor: string,
  ribbonColor: string,
  isLight: boolean,
): void {
  ctx.fillStyle = boxColor;
  ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.25)" : "rgba(255, 255, 255, 0.2)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5, bottomY - h, w, h, 1.5);
  ctx.fill();
  ctx.stroke();

  // Lid overhang
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5 - 0.8, bottomY - h - 1.6, w + 1.6, 3.0, 1.0);
  ctx.fill();
  ctx.stroke();

  // Vertical & horizontal ribbon
  ctx.fillStyle = ribbonColor;
  ctx.fillRect(x - 1.35, bottomY - h - 1.6, 2.7, h + 1.6);
  ctx.fillRect(x - w * 0.5, bottomY - h * 0.52, w, 2.1);

  // Twin ribbon bow loops on lid
  ctx.strokeStyle = ribbonColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x - 2.6, bottomY - h - 3.1, 2.4, 1.5, -0.35, 0, Math.PI * 2);
  ctx.ellipse(x + 2.6, bottomY - h - 3.1, 2.4, 1.5, 0.35, 0, Math.PI * 2);
  ctx.stroke();
}

function drawOrnamentBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  bodyColor: string,
  accentColor: string,
  glowColor: string,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);

  drawSoftGlow(ctx, 0, 0, r * 0.3, r * 1.9, glowColor, alpha * (isLight ? 0.36 : 0.62));
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Gold crown cap & ring
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(0, -r - 2.8, 1.7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#eab308";
  ctx.beginPath();
  ctx.roundRect(-r * 0.28, -r - 1.4, r * 0.56, 2.8, 0.7);
  ctx.fill();

  // Glass sphere body
  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.12, 0, 0, r);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.22, glowColor);
  grad.addColorStop(0.7, bodyColor);
  grad.addColorStop(1, isLight ? "#1e293b" : "#090d16");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Decorative equatorial band & star
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.3, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(1.0, r * 0.14);
  ctx.globalAlpha = clamp(alpha * 0.85, 0, 1);
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.12);
  ctx.quadraticCurveTo(0, r * 0.24, r, -r * 0.12);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  drawSparkleStar(ctx, 0, r * 0.04, r * 0.34, 0);
  ctx.restore();

  // Crisp glass specular highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.34, r * 0.17, r * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHollyCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const leafFill = isLight ? "#15803d" : "#166534";
  const leafEdge = isLight ? "#14532d" : "#4ade80";
  const angles = [-2.35, -0.78, 0.78, 2.35];
  for (const ang of angles) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = leafFill;
    ctx.strokeStyle = leafEdge;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3.6, -4.4, 8.0, -2.5);
    ctx.quadraticCurveTo(11.4, -1.0, 13.6, 0);
    ctx.quadraticCurveTo(11.4, 1.0, 8.0, 2.5);
    ctx.quadraticCurveTo(3.6, 4.4, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central vein
    ctx.strokeStyle = isLight ? "rgba(220, 252, 231, 0.55)" : "rgba(134, 239, 172, 0.5)";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(1.2, 0);
    ctx.lineTo(11.2, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Glossy crimson holly berries
  const berries: readonly [number, number][] = [
    [-2.1, -1.2],
    [2.1, -1.2],
    [0, 1.7],
  ];
  for (const [bx, by] of berries) {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(bx, by, 2.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fecaca";
    ctx.beginPath();
    ctx.arc(bx - 0.65, by - 0.65, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCardinalBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  facing: 1 | -1,
  singPhase: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const bob = Math.sin(singPhase) * 1.1;
  ctx.save();
  ctx.translate(x, baseY + bob);
  ctx.scale(facing, 1);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Tiny perched legs
  ctx.strokeStyle = "#451a03";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-1.8, -0.2);
  ctx.lineTo(-1.8, -3.5);
  ctx.moveTo(1.6, -0.2);
  ctx.lineTo(1.6, -3.5);
  ctx.stroke();

  // Long crimson tail
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.moveTo(-5.2, -5.8);
  ctx.lineTo(-12.8, -3.2);
  ctx.lineTo(-11.8, -1.2);
  ctx.lineTo(-4.8, -4.0);
  ctx.closePath();
  ctx.fill();

  // Plump cardinal body
  ctx.fillStyle = "#dc2626";
  ctx.strokeStyle = isLight ? "#7f1d1d" : "#fca5a5";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.ellipse(0, -6.4, 5.8, 4.1, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wing feather contour
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.ellipse(-1.4, -6.2, 3.6, 2.1, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Head with pointed cardinal crest
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(4.2, -10.5, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1.8, -12.8);
  ctx.lineTo(3.0, -16.2);
  ctx.lineTo(5.6, -12.6);
  ctx.closePath();
  ctx.fill();

  // Classic black face mask
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.ellipse(5.8, -10.2, 1.8, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright eye
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(5.5, -10.9, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Open singing orange beak
  const openAmt = 0.25 + 0.35 * Math.abs(Math.sin(singPhase * 1.4));
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(7.1, -10.8);
  ctx.lineTo(10.1, -11.4 - openAmt * 1.6);
  ctx.lineTo(7.2, -9.9);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7.1, -10.0);
  ctx.lineTo(9.8, -9.2 + openAmt * 1.4);
  ctx.lineTo(7.0, -9.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function createChristmasBonusPack(): ThemeEventPack<ChristmasBonusEventId> {
  let active: ActiveChristmasBonus | null = null;

  function pickCapAnchorX(layout: SceneLayout, margin = 34): number {
    const { left, right } = getCapFlatSpan(layout, margin);
    return right > left + 10 ? lerp(left, right, 0.14 + Math.random() * 0.72) : layout.capW * 0.5;
  }

  return {
    entries: CHRISTMAS_BONUS_EVENTS,

    isActive(): boolean {
      return active !== null;
    },

    clear(): void {
      active = null;
    },

    launch(id: ChristmasBonusEventId, layout: SceneLayout): boolean {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const seed = Math.random() * 100;
      const marginAnchor = pickMarginAnchorX(layout);

      const durations: Record<ChristmasBonusEventId, number> = {
        gingerbread_jog: 6.4,
        jingle_bell_swing: 7.4,
        candy_cane_spin: 7.8,
        stocking_bounce: 6.8,
        holly_sparkle: 7.2,
        cocoa_marshmallow: 7.8,
        ornament_bob: 7.6,
        nutcracker_march: 7.8,
        snow_globe_tree: 8.2,
        wreath_halo: 8.8,
        reindeer_peek: 7.8,
        wrapped_gift_stack: 8.0,
        cookie_milk_plate: 8.4,
        carol_birds: 8.2,
        toy_train_chug: 8.6,
        angel_choir: 9.6,
        chimney_santa_peek: 8.8,
        polar_express_sky: 9.4,
        giant_bauble_parade: 9.2,
        snowflake_mandala: 9.0,
        christmas_carousel: 9.6,
        northern_lights_sleigh: 11.4,
        grand_christmas_tree_bloom: 11.2,
      };

      const isMargin =
        id === "wreath_halo" ||
        id === "snowflake_mandala" ||
        id === "christmas_carousel" ||
        id === "grand_christmas_tree_bloom";

      const anchorX = isChristmasBonusCapEvent(id)
        ? pickCapAnchorX(layout, id === "chimney_santa_peek" ? 42 : 30)
        : isMargin
          ? marginAnchor.x
          : layout.bgW * (0.2 + Math.random() * 0.6);

      const anchorY =
        id === "christmas_carousel" || id === "grand_christmas_tree_bloom"
          ? Math.max(96, layout.bgH - 18)
          : isMargin
            ? clamp(layout.bgH * 0.42, 74, Math.max(90, layout.bgH - 90))
            : clamp(
                layout.bgH * (0.17 + Math.random() * 0.16),
                44,
                Math.max(76, layout.bgH * 0.38),
              );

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
      if (!active || isChristmasBonusCapEvent(active.id)) return;
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      if (layout.bgW <= 0 || layout.bgH <= 0) return;

      const u = clamp(active.elapsed / active.duration, 0, 1);
      const env = eventEnvelope(u, 0.12, 0.15);
      const baseAlpha = clamp(env * alphaBoost, 0, 1);
      if (baseAlpha <= 0.01) return;

      switch (active.id) {
        case "jingle_bell_swing": {
          const x = active.anchorX;
          const drop = easeOutBack(clamp(u / 0.18, 0, 1)) * smoothstep(1, 0.85, u);
          const y = lerp(-24, active.anchorY * 0.72 + 24, drop);
          const swing = reducedMotion ? 0 : Math.sin(time * 5.4 + active.seed) * 0.24;
          const a = clamp(baseAlpha * Math.max(0.6, verticalFade(y, layout.bgH)), 0, 1);

          ctx.save();
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Hanging satin ribbon string to top
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -y - 10);
          ctx.lineTo(0, -6);
          ctx.stroke();

          ctx.rotate(swing);
          drawSoftGlow(ctx, 0, 6, 4, 24, "#fde047", a * (isLight ? 0.32 : 0.56));

          // Twin gleaming golden jingle bells
          for (const side of [-1, 1] as const) {
            ctx.save();
            ctx.translate(side * 6.4, 5.5);
            ctx.rotate(side * -0.26);

            const bellGrad = ctx.createRadialGradient(-2.2, -2.6, 0.8, 0, 0, 7.2);
            bellGrad.addColorStop(0, "#fef9c3");
            bellGrad.addColorStop(0.45, "#facc15");
            bellGrad.addColorStop(1, "#b45309");
            ctx.fillStyle = bellGrad;
            ctx.strokeStyle = isLight ? "#78350f" : "#fef08a";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Classic bell equator ridge & chime keyhole slit
            ctx.strokeStyle = "#92400e";
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(-6.2, 0.4);
            ctx.lineTo(6.2, 0.4);
            ctx.stroke();

            ctx.fillStyle = "#451a03";
            ctx.beginPath();
            ctx.arc(0, 3.2, 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(-2.6, 2.7, 5.2, 1.0);
            ctx.restore();
          }

          // Crimson bow & holly accent at knot
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.ellipse(-5.2, -3.6, 4.6, 2.5, -0.35, 0, Math.PI * 2);
          ctx.ellipse(5.2, -3.6, 4.6, 2.5, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(0, -3.2, 2.2, 0, Math.PI * 2);
          ctx.fill();

          // Chiming golden musical notes drifting outward
          for (let n = 0; n < 3; n++) {
            const nu = (u * 2.4 + n * 0.33) % 1;
            const nx = (n % 2 === 0 ? 1 : -1) * (14 + nu * 20);
            const ny = 2 - nu * 24;
            const na = a * smoothstep(0, 0.15, nu) * smoothstep(1, 0.65, nu);
            drawMusicNote(ctx, nx, ny, 0.82, n === 1, isLight ? "#b45309" : "#fde047", na);
          }

          ctx.restore();
          break;
        }

        case "candy_cane_spin": {
          const span = layout.bgW + 100;
          const x = active.dir === 1 ? -50 + u * span : layout.bgW + 50 - u * span;
          const y = active.anchorY + Math.sin(u * Math.PI * 3.5 + active.seed) * 24;
          const rot = reducedMotion ? 0.35 : u * Math.PI * 4.5 * active.dir;
          const a = clamp(baseAlpha * Math.max(0.55, verticalFade(y, layout.bgH)), 0, 1);

          ctx.save();
          ctx.translate(x, y);
          drawSoftGlow(ctx, 0, 0, 3, 20, "#fb7185", a * (isLight ? 0.25 : 0.45));
          ctx.rotate(rot);
          ctx.globalAlpha = a;

          // Candy cane thick curved path (white base + clipped diagonal crimson peppermint stripes)
          const traceCane = () => {
            ctx.beginPath();
            ctx.moveTo(0, 14);
            ctx.lineTo(0, -6);
            ctx.arc(5.5, -6, 5.5, Math.PI, 0, false);
            ctx.lineTo(11, -4.5);
          };

          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = isLight ? "#991b1b" : "#fda4af";
          ctx.lineWidth = 6.2;
          traceCane();
          ctx.stroke();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4.8;
          traceCane();
          ctx.stroke();

          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 4.6;
          ctx.setLineDash([3.6, 3.6]);
          traceCane();
          ctx.stroke();
          ctx.setLineDash([]);

          // Tiny trailing sparkles
          ctx.fillStyle = "#fef08a";
          drawSparkleStar(ctx, -10, -4, 3.0, time * 3);
          drawSparkleStar(ctx, 13, 8, 2.4, -time * 2.5);

          ctx.restore();
          break;
        }

        case "holly_sparkle": {
          const x = active.anchorX;
          const y = active.anchorY;
          const pop = easeOutBack(clamp(u / 0.2, 0, 1)) * smoothstep(1, 0.82, u);
          const a = clamp(baseAlpha * Math.max(0.6, verticalFade(y, layout.bgH)), 0, 1);

          ctx.save();
          drawSoftGlow(ctx, x, y, 5, 28 * pop, "#fde047", a * (isLight ? 0.32 : 0.55));
          drawHollyCluster(ctx, x, y, 1.35 * pop, isLight, a);

          // Orbiting festive sparkles
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + (reducedMotion ? 0 : time * 1.4);
            const dist = (17 + Math.sin(time * 3 + i) * 3) * pop;
            const sx = x + Math.cos(ang) * dist;
            const sy = y + Math.sin(ang) * dist;
            ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#f87171";
            ctx.globalAlpha = clamp(a * (0.55 + 0.45 * Math.sin(time * 5 + i * 1.7)), 0, 1);
            drawSparkleStar(ctx, sx, sy, 3.0, ang);
          }
          ctx.restore();
          break;
        }

        case "ornament_bob": {
          const x = active.anchorX;
          const drop = easeOutBack(clamp(u / 0.22, 0, 1)) * smoothstep(1, 0.84, u);
          const bob = reducedMotion ? 0 : Math.sin(time * 3.1 + active.seed) * 4.5;
          const targetY = clamp(active.anchorY + 12, 54, Math.max(76, layout.bgH * 0.42));
          const y = lerp(-24, targetY, drop) + bob;
          const sway = reducedMotion ? 0 : Math.sin(time * 1.9 + active.seed) * 0.14;
          const a = clamp(baseAlpha * Math.max(0.65, verticalFade(y, layout.bgH)), 0, 1);

          const palettes = [
            ["#dc2626", "#fde047", "#f87171"],
            ["#15803d", "#fef08a", "#4ade80"],
            ["#1d4ed8", "#e0f2fe", "#60a5fa"],
          ] as const;
          const pal = palettes[Math.floor(active.seed) % palettes.length] ?? palettes[0];

          ctx.save();
          ctx.strokeStyle = isLight ? "#b45309" : "#fde047";
          ctx.lineWidth = 1.0;
          ctx.globalAlpha = a * 0.85;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + Math.sin(sway) * 10, y - 13);
          ctx.stroke();

          ctx.translate(x + Math.sin(sway) * 10, y);
          ctx.rotate(sway);
          drawOrnamentBauble(ctx, 0, 0, 11.5, pal[0], pal[1], pal[2], isLight, a);
          ctx.restore();
          break;
        }

        case "wreath_halo": {
          const x = active.anchorX;
          const floatY =
            active.anchorY + (reducedMotion ? 0 : Math.sin(time * 1.8 + active.seed) * 5);
          const pop = easeOutBack(clamp(u / 0.18, 0, 1)) * smoothstep(1, 0.84, u);
          const a = clamp(baseAlpha * Math.max(0.65, verticalFade(floatY, layout.bgH)), 0, 1);

          ctx.save();
          ctx.translate(x, floatY);
          ctx.scale(pop, pop);

          drawSoftGlow(ctx, 0, 0, 12, 34, "#fde047", a * (isLight ? 0.28 : 0.46));
          ctx.globalAlpha = a;

          // Lush layered evergreen wreath ring
          const r = 17;
          ctx.strokeStyle = isLight ? "#14532d" : "#064e3b";
          ctx.lineWidth = 8.5;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = 0; i < 20; i++) {
            const ang = (i / 20) * Math.PI * 2;
            const lx = Math.cos(ang) * r;
            const ly = Math.sin(ang) * r;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang + Math.PI * 0.5);
            ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#22c55e";
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.2, 2.3, 0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Twinkling golden fairy dots & crimson holly berries around ring
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (i % 2 === 0) {
              const tw = reducedMotion ? 0.85 : 0.55 + 0.45 * Math.sin(time * 4.2 + i);
              drawSoftGlow(ctx, px, py, 1.5, 5.5, "#fef08a", a * tw);
            } else {
              ctx.fillStyle = "#dc2626";
              ctx.beginPath();
              ctx.arc(px, py, 2.0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Velvet crimson bow at top of wreath
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.ellipse(-5.5, -r - 1.5, 5.2, 2.7, -0.3, 0, Math.PI * 2);
          ctx.ellipse(5.5, -r - 1.5, 5.2, 2.7, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-1.5, -r);
          ctx.lineTo(-4.8, -r + 7.5);
          ctx.moveTo(1.5, -r);
          ctx.lineTo(4.8, -r + 7.5);
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "angel_choir": {
          const span = layout.bgW + 130;
          const x = active.dir === 1 ? -65 + u * span : layout.bgW + 65 - u * span;
          const y = active.anchorY - Math.sin(u * Math.PI) * 26 + Math.sin(u * 10) * 3.5;
          const a = clamp(baseAlpha * Math.max(0.6, verticalFade(y, layout.bgH)), 0, 1);
          const wingFlap = reducedMotion ? 0.2 : Math.sin(time * 4.5 + active.seed) * 0.24;

          ctx.save();
          ctx.translate(x, y);
          drawSoftGlow(ctx, 0, -2, 6, 32, "#fef08a", a * (isLight ? 0.38 : 0.65));
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const gown = isLight ? "#f59e0b" : "#fef9c3";
          const gold = isLight ? "#d97706" : "#fde047";

          // Luminous feathered wings
          ctx.save();
          ctx.translate(-3, -4);
          ctx.rotate(-0.35 + wingFlap);
          ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.9)" : "rgba(255, 255, 255, 0.88)";
          ctx.strokeStyle = gold;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-14, -14, -22, -4);
          ctx.quadraticCurveTo(-15, 2, -6, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Flowing golden silhouette robe
          ctx.fillStyle = gown;
          ctx.beginPath();
          ctx.moveTo(3, -7);
          ctx.quadraticCurveTo(-6, 1, -16, 8);
          ctx.quadraticCurveTo(-4, 10, 6, 7);
          ctx.quadraticCurveTo(8, 0, 5, -7);
          ctx.closePath();
          ctx.fill();

          // Head & glowing golden halo ring
          ctx.fillStyle = gown;
          ctx.beginPath();
          ctx.arc(5.5, -10.5, 3.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(5.0, -16.0, 4.8, 1.5, -0.1, 0, Math.PI * 2);
          ctx.stroke();

          // Herald golden trumpet
          ctx.strokeStyle = gold;
          ctx.fillStyle = gold;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(8.5, -9.8);
          ctx.lineTo(18.5, -12.6);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(16.5, -12.1);
          ctx.lineTo(20.5, -14.8);
          ctx.lineTo(20.8, -10.8);
          ctx.closePath();
          ctx.fill();

          // Floating carol notes trailing from trumpet
          for (let n = 0; n < 3; n++) {
            const nu = (u * 3.2 + n * 0.34) % 1;
            const nx = 22 + nu * 18;
            const ny = -13 - nu * 14 + Math.sin(nu * 6) * 3;
            const na = a * smoothstep(0, 0.15, nu) * smoothstep(1, 0.65, nu);
            drawMusicNote(ctx, nx, ny, 0.78, n % 2 === 0, gold, na);
          }

          ctx.restore();
          break;
        }

        case "polar_express_sky": {
          const span = layout.bgW + 190;
          const x = active.dir === 1 ? -95 + u * span : layout.bgW + 95 - u * span;
          const y = active.anchorY - Math.sin(u * Math.PI) * 30;
          const slope = Math.atan2(-Math.cos(u * Math.PI) * Math.PI * 30, span) * active.dir;
          const a = clamp(baseAlpha * Math.max(0.6, verticalFade(y, layout.bgH)), 0, 1);

          // Shimmering starlight sky track arc beneath train
          ctx.save();
          ctx.strokeStyle = isLight ? "rgba(217, 119, 6, 0.35)" : "rgba(254, 240, 138, 0.42)";
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = a * 0.85;
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const tu = clamp(u - 0.35 + (i / 24) * 0.46, 0, 1);
            const tx = active.dir === 1 ? -95 + tu * span : layout.bgW + 95 - tu * span;
            const ty = active.anchorY - Math.sin(tu * Math.PI) * 30 + 9;
            if (i === 0) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          }
          ctx.stroke();

          ctx.translate(x, y);
          ctx.rotate(slope);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          // Warm golden headlight cone
          const beam = ctx.createLinearGradient(22, -4, 58, -2);
          beam.addColorStop(0, "rgba(254, 240, 138, 0.55)");
          beam.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(22, -5.5);
          ctx.lineTo(58, -14);
          ctx.lineTo(58, 5);
          ctx.lineTo(22, -2);
          ctx.closePath();
          ctx.fill();

          // Two trailing passenger carriages with warm glowing golden windows
          for (let c = 1; c <= 2; c++) {
            const cx = -c * 28 - 4;
            ctx.fillStyle = isLight ? "#1e3a5f" : "#0f172a";
            ctx.strokeStyle = "#f59e0b";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.roundRect(cx - 11, -9, 22, 11, 1.5);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#fef08a";
            for (let w = 0; w < 4; w++) {
              ctx.fillRect(cx - 8.5 + w * 4.8, -6.5, 3.0, 3.8);
            }
          }

          // Midnight-blue & gold Polar Express locomotive
          ctx.fillStyle = isLight ? "#1e293b" : "#0f172a";
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.roundRect(-8, -11.5, 10, 13.5, 1.2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(2, -9.2, 18, 10.5, [1, 3, 1, 1]);
          ctx.fill();
          ctx.stroke();

          // Smokestack & cowcatcher
          ctx.fillRect(14, -14.2, 3.6, 5.2);
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(20, -1);
          ctx.lineTo(25, 2.5);
          ctx.lineTo(20, 2.5);
          ctx.closePath();
          ctx.fill();

          // Warm cab window & headlamp glow
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(-6, -9.5, 5.5, 4.5);
          drawSoftGlow(ctx, 21.5, -4.5, 1.8, 9, "#fef08a", a * 0.9);

          // Glittering golden steam plume trailing behind
          for (let p = 0; p < 5; p++) {
            const pu = (time * 1.4 + p * 0.2) % 1;
            const px = 15 - pu * 46;
            const py = -15 - pu * 14 + Math.sin(pu * 5 + p) * 2.5;
            const pa = a * (1 - pu) * 0.65;
            ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.8)" : "rgba(254, 249, 195, 0.72)";
            ctx.globalAlpha = pa;
            ctx.beginPath();
            ctx.arc(px, py, 2.6 + pu * 4.2, 0, Math.PI * 2);
            ctx.fill();
            if (p % 2 === 0) {
              ctx.fillStyle = "#fde047";
              drawSparkleStar(ctx, px, py, 2.2, time * 2 + p);
            }
          }

          ctx.restore();
          break;
        }

        case "giant_bauble_parade": {
          const drop = easeOutBack(clamp(u / 0.2, 0, 1)) * smoothstep(1, 0.84, u);
          const specs = [
            { dx: -44, yFrac: 0.78, r: 12.5, body: "#dc2626", acc: "#fde047", glow: "#f87171" },
            { dx: 0, yFrac: 1.0, r: 15.0, body: "#15803d", acc: "#fef08a", glow: "#4ade80" },
            { dx: 44, yFrac: 0.84, r: 12.0, body: "#1d4ed8", acc: "#e0f2fe", glow: "#60a5fa" },
          ] as const;

          ctx.save();
          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            if (!sp) continue;
            const bx = clamp(active.anchorX + sp.dx, 24, Math.max(28, layout.bgW - 24));
            const targetY = clamp(
              active.anchorY * sp.yFrac + 22,
              48,
              Math.max(76, layout.bgH * 0.44),
            );
            const by =
              lerp(-30, targetY, drop) + (reducedMotion ? 0 : Math.sin(time * 2.2 + i * 1.4) * 4);
            const sway = reducedMotion ? 0 : Math.sin(time * 1.7 + i * 1.9) * 0.12;
            const a = clamp(baseAlpha * Math.max(0.65, verticalFade(by, layout.bgH)), 0, 1);

            ctx.strokeStyle = isLight ? "#b45309" : "#fde047";
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = a * 0.82;
            ctx.beginPath();
            ctx.moveTo(bx, 0);
            ctx.lineTo(bx + Math.sin(sway) * 12, by - sp.r);
            ctx.stroke();

            ctx.save();
            ctx.translate(bx + Math.sin(sway) * 12, by);
            ctx.rotate(sway);
            drawOrnamentBauble(ctx, 0, 0, sp.r, sp.body, sp.acc, sp.glow, isLight, a);
            ctx.restore();
          }
          ctx.restore();
          break;
        }

        case "snowflake_mandala": {
          const x = active.anchorX;
          const y = active.anchorY;
          const pop = easeOutCubic(clamp(u / 0.22, 0, 1)) * smoothstep(1, 0.8, u);
          const rot = reducedMotion ? 0 : time * 0.35;
          const a = clamp(baseAlpha * Math.max(0.65, verticalFade(y, layout.bgH)), 0, 1);

          ctx.save();
          ctx.translate(x, y);
          drawSoftGlow(
            ctx,
            0,
            0,
            8,
            38 * pop,
            isLight ? "#38bdf8" : "#fde047",
            a * (isLight ? 0.34 : 0.52),
          );

          ctx.rotate(rot);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          // Outer 6-fold crystal snowflake ring
          ctx.strokeStyle = isLight ? "#0284c7" : "#e0f2fe";
          ctx.lineWidth = 1.45;
          ctx.lineCap = "round";
          drawSnowflakeCrystal(ctx, 25);

          // Secondary offset golden filigree crystal
          ctx.save();
          ctx.rotate(Math.PI / 6);
          ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
          ctx.lineWidth = 1.05;
          drawSnowflakeCrystal(ctx, 17.5);
          ctx.restore();

          // Concentric geometric lace rings
          ctx.strokeStyle = isLight ? "#0369a1" : "#bae6fd";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
          ctx.stroke();

          // Glowing golden star-of-winter core
          ctx.fillStyle = isLight ? "#f59e0b" : "#fef08a";
          drawSparkleStar(ctx, 0, 0, 7.2, -rot * 2);

          ctx.restore();
          break;
        }

        case "christmas_carousel": {
          const x = active.anchorX;
          const baseY = active.anchorY;
          const pop = easeOutBack(clamp(u / 0.18, 0, 1)) * smoothstep(1, 0.84, u);
          const a = clamp(baseAlpha, 0, 1);

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);

          drawSoftGlow(ctx, 0, -24, 10, 38, "#fde047", a * (isLight ? 0.28 : 0.5));
          ctx.globalAlpha = a;

          // Circular wooden & gold platform base
          ctx.fillStyle = "#92400e";
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.roundRect(-24, -6, 48, 6.5, 2.2);
          ctx.fill();
          ctx.stroke();

          // Central mirrored gold column
          ctx.fillStyle = "#eab308";
          ctx.fillRect(-3.2, -34, 6.4, 28);

          // Orbiting prancing carousel horses/reindeer (3 figures in 3D depth loop)
          const orbit = reducedMotion ? 0.6 : time * 1.75;
          const horses = [0, 1, 2].map((idx) => {
            const ang = orbit + (idx * Math.PI * 2) / 3;
            return {
              idx,
              depth: Math.sin(ang),
              hx: Math.cos(ang) * 16,
              hy: -15 + Math.sin(ang * 2 + idx) * 2.5,
            };
          });
          horses.sort((a1, a2) => a1.depth - a2.depth);

          const horseColors = ["#f8fafc", "#dc2626", "#b45309"] as const;
          for (const h of horses) {
            const sc = 0.78 + (h.depth + 1) * 0.14;
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(h.hx, -32);
            ctx.lineTo(h.hx, -6);
            ctx.stroke();

            ctx.save();
            ctx.translate(h.hx, h.hy);
            ctx.scale(sc * (h.depth >= 0 ? 1 : -1), sc);
            ctx.fillStyle = horseColors[h.idx % horseColors.length] ?? "#f8fafc";
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.2, 2.8, -0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(4.2, -3.2, 2.0, 0, Math.PI * 2);
            ctx.fill();
            // Red festive saddle
            ctx.fillStyle = "#16a34a";
            ctx.fillRect(-1.8, -2.6, 3.4, 2.2);
            ctx.restore();
          }

          // Crimson & cream striped carnival canopy roof
          const stripeCount = 6;
          for (let s = 0; s < stripeCount; s++) {
            const x0 = lerp(-26, 26, s / stripeCount);
            const x1 = lerp(-26, 26, (s + 1) / stripeCount);
            ctx.fillStyle = s % 2 === 0 ? "#dc2626" : "#fef3c7";
            ctx.beginPath();
            ctx.moveTo(0, -47);
            ctx.lineTo(x0, -32);
            ctx.lineTo(x1, -32);
            ctx.closePath();
            ctx.fill();
          }

          // Warm scalloped trim lights along eaves
          for (let i = 0; i < 7; i++) {
            const lx = lerp(-23, 23, i / 6);
            const tw = reducedMotion ? 0.85 : 0.6 + 0.4 * Math.sin(time * 5 + i);
            drawSoftGlow(ctx, lx, -31.5, 1.2, 4.2, "#fef08a", a * tw);
          }

          // Golden spire finial star
          ctx.fillStyle = "#fde047";
          drawSparkleStar(ctx, 0, -50, 4.4, time * 1.2);

          ctx.restore();
          break;
        }

        case "northern_lights_sleigh": {
          const a = clamp(baseAlpha * 0.94, 0, 1);
          const bgW = layout.bgW;
          const topBand = clamp(layout.bgH * 0.24, 52, 130);

          ctx.save();
          // Shimmering emerald, teal & gold Christmas aurora curtains across upper sky
          const ribbons = [
            {
              yOff: 0,
              amp: 14,
              col0: "rgba(16, 185, 129, 0.34)",
              col1: "rgba(250, 204, 21, 0.16)",
              phase: 0,
            },
            {
              yOff: 18,
              amp: 11,
              col0: "rgba(56, 189, 248, 0.28)",
              col1: "rgba(52, 211, 153, 0.14)",
              phase: 2.1,
            },
          ] as const;

          for (const rib of ribbons) {
            const grad = ctx.createLinearGradient(
              0,
              topBand - 34 + rib.yOff,
              0,
              topBand + 42 + rib.yOff,
            );
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.45, rib.col0);
            grad.addColorStop(0.8, rib.col1);
            grad.addColorStop(1, "rgba(0,0,0,0)");

            ctx.fillStyle = grad;
            ctx.globalAlpha = a * (isLight ? 0.68 : 0.92);
            ctx.beginPath();
            const steps = 28;
            for (let i = 0; i <= steps; i++) {
              const frac = i / steps;
              const rx = frac * bgW;
              const wave =
                Math.sin(frac * Math.PI * 3 + (reducedMotion ? 0 : time * 0.7) + rib.phase) *
                rib.amp;
              const ry = topBand - 24 + rib.yOff + wave;
              if (i === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            for (let i = steps; i >= 0; i--) {
              const frac = i / steps;
              const rx = frac * bgW;
              const wave =
                Math.sin(frac * Math.PI * 3 + (reducedMotion ? 0 : time * 0.7) + rib.phase) *
                rib.amp;
              ctx.lineTo(rx, topBand + 34 + rib.yOff + wave);
            }
            ctx.closePath();
            ctx.fill();
          }

          // Starlight sleigh gliding across the aurora with golden meteor trail
          const span = bgW + 160;
          const sx = active.dir === 1 ? -80 + u * span : bgW + 80 - u * span;
          const sy = topBand + 4 - Math.sin(u * Math.PI) * 24;
          const x0 = active.dir === 1 ? Math.max(-20, sx - 110) : Math.min(bgW + 20, sx + 110);
          drawMeteorStreak(ctx, x0, sy + 8, sx, sy, 0.85, "#fef08a", "#34d399", a * 0.88);

          // Glowing golden sleigh silhouette & lead reindeer
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(active.dir, 1);
          drawSoftGlow(ctx, 0, 0, 5, 22, "#fde047", a * 0.65);
          ctx.globalAlpha = a;
          ctx.strokeStyle = "#fef08a";
          ctx.fillStyle = isLight ? "#b45309" : "#fef9c3";
          ctx.lineWidth = 1.3;

          // Sleigh runner & curved hull
          ctx.beginPath();
          ctx.moveTo(-16, 4);
          ctx.lineTo(4, 4);
          ctx.quadraticCurveTo(8, 4, 9, 0.5);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-14, 2);
          ctx.lineTo(-16, -6);
          ctx.quadraticCurveTo(-8, -3, 3, -5);
          ctx.lineTo(6, 2);
          ctx.closePath();
          ctx.fill();

          // Reins & leaping lead reindeer with glowing crimson nose
          ctx.strokeStyle = "rgba(254, 240, 138, 0.75)";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(4, -3);
          ctx.lineTo(22, -4);
          ctx.stroke();

          const gallop = reducedMotion ? 0 : Math.sin(time * 9) * 2.4;
          ctx.fillStyle = isLight ? "#b45309" : "#fef08a";
          ctx.beginPath();
          ctx.ellipse(24, -4 + gallop * 0.4, 5.5, 2.5, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(29.5, -7.2 + gallop * 0.4, 2.2, 0, Math.PI * 2);
          ctx.fill();
          drawSoftGlow(ctx, 32.0, -7.0 + gallop * 0.4, 1.4, 6.0, "#ef4444", a);

          ctx.restore();
          ctx.restore();
          break;
        }

        case "grand_christmas_tree_bloom": {
          const x = active.anchorX;
          const baseY = active.anchorY;
          const grow = easeOutCubic(clamp(u / 0.28, 0, 1));
          const fadeOut = smoothstep(1, 0.84, u);
          const a = clamp(baseAlpha * fadeOut, 0, 1);

          ctx.save();
          ctx.translate(x, baseY);

          const treeH = 92 * grow;
          const treeW = 48 * grow;

          // Warm golden ambient aura around blooming tree
          drawSoftGlow(
            ctx,
            0,
            -treeH * 0.52,
            12,
            48 * grow,
            "#fde047",
            a * (isLight ? 0.28 : 0.48),
          );
          ctx.globalAlpha = a;

          // Trunk
          ctx.fillStyle = "#78350f";
          ctx.fillRect(-3.8 * grow, -10 * grow, 7.6 * grow, 10.5 * grow);

          // 4 lush evergreen tiers
          const tiers = 4;
          for (let t = 0; t < tiers; t++) {
            const ratio = t / tiers;
            const bottom = -8 * grow - ratio * treeH * 0.66;
            const top = bottom - treeH * (0.36 - ratio * 0.04);
            const halfW = treeW * 0.5 * (1 - ratio * 0.24);
            ctx.fillStyle = t % 2 === 0 ? "#14532d" : "#15803d";
            ctx.strokeStyle = isLight ? "#052e16" : "#4ade80";
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(0, top);
            ctx.quadraticCurveTo(-halfW * 0.55, lerp(top, bottom, 0.6), -halfW, bottom);
            ctx.quadraticCurveTo(0, bottom + 3.2, halfW, bottom);
            ctx.quadraticCurveTo(halfW * 0.55, lerp(top, bottom, 0.6), 0, top);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Spiraling ribbon of golden starlight climbing the tree
          const ribbonProgress = clamp((u - 0.14) / 0.45, 0, 1);
          if (ribbonProgress > 0.02) {
            const pts = 26;
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            ctx.globalAlpha = a * 0.85;
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const p = (i / pts) * ribbonProgress;
              const ry = lerp(-12 * grow, -treeH * 0.94, p);
              const radius = treeW * 0.46 * (1 - p * 0.86);
              const rx = Math.sin(p * Math.PI * 5 + (reducedMotion ? 0 : time * 1.4)) * radius;
              if (i === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            ctx.stroke();

            // Twinkling jewel ornaments along the spiral
            const orbColors = ["#ef4444", "#fde047", "#38bdf8", "#4ade80"] as const;
            for (let i = 0; i < 8; i++) {
              const p = (i + 0.5) / 8;
              if (p > ribbonProgress) break;
              const ry = lerp(-14 * grow, -treeH * 0.86, p);
              const radius = treeW * 0.42 * (1 - p * 0.82);
              const rx = Math.sin(p * Math.PI * 5 + i) * radius;
              const col = orbColors[i % orbColors.length] ?? "#fde047";
              const tw = reducedMotion ? 0.85 : 0.55 + 0.45 * Math.sin(time * 4.5 + i * 1.3);
              drawSoftGlow(ctx, rx, ry, 1.8, 5.5, col, a * tw);
            }
          }

          // Radiant Bethlehem crowning star burst at the peak
          const starBloom = easeOutBack(clamp((u - 0.42) / 0.22, 0, 1));
          if (starBloom > 0.02) {
            const topY = -treeH * 0.98 - 2;
            const pulse = reducedMotion ? 1 : 0.9 + 0.16 * Math.sin(time * 5.2);
            drawSoftGlow(ctx, 0, topY, 3.5, 20 * starBloom * pulse, "#fef08a", a * 0.92);
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = a;
            drawSparkleStar(ctx, 0, topY, 9.5 * starBloom * pulse, reducedMotion ? 0 : time * 0.6);
          }

          ctx.restore();
          break;
        }

        default:
          break;
      }
    },

    drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void {
      if (!active || !isChristmasBonusCapEvent(active.id)) return;
      const { layout, isLight, alphaBoost, time, reducedMotion } = state;
      if (layout.capW <= 0) return;

      const u = clamp(active.elapsed / active.duration, 0, 1);
      const env = eventEnvelope(u, 0.1, 0.12);
      const a = clamp(env * alphaBoost, 0, 1);
      if (a <= 0.01) return;

      const { left, right } = getCapFlatSpan(layout, 20);

      switch (active.id) {
        case "gingerbread_jog": {
          const startX = active.dir === 1 ? left - 14 : right + 14;
          const endX = active.dir === 1 ? right + 14 : left - 14;
          const x = lerp(startX, endX, u);
          const edgeFade =
            smoothstep(left - 12, left + 6, x) * smoothstep(right + 12, right - 6, x);
          const stride = reducedMotion ? 0 : u * 34;
          const bounce = Math.abs(Math.sin(stride)) * 3.8;
          const baseY = composerTopYAtX(clamp(x, left, right), layout);

          ctx.save();
          ctx.translate(x, baseY - bounce);
          ctx.scale(active.dir, 1);
          ctx.rotate(Math.sin(stride) * 0.14);
          ctx.globalAlpha = clamp(a * edgeFade, 0, 1);

          const cookie = "#b45309";
          const outline = isLight ? "#78350f" : "#fcd34d";
          const swing = Math.sin(stride) * 3.2;

          // Jogging legs
          ctx.strokeStyle = cookie;
          ctx.lineWidth = 3.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-2, -6);
          ctx.lineTo(-2 + swing, -1.2);
          ctx.moveTo(2, -6);
          ctx.lineTo(2 - swing, -1.2);
          ctx.stroke();

          // Torso & pumping arms
          ctx.beginPath();
          ctx.moveTo(-4, -10.5);
          ctx.lineTo(-6 - swing * 0.7, -8.2);
          ctx.moveTo(4, -10.5);
          ctx.lineTo(6 + swing * 0.7, -12.4);
          ctx.stroke();

          ctx.fillStyle = cookie;
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.roundRect(-4.4, -12.8, 8.8, 7.6, 3.2);
          ctx.fill();
          ctx.stroke();

          // Round gingerbread head
          ctx.beginPath();
          ctx.arc(0, -16.4, 4.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // White icing eyes, cheerful smile & gumdrop buttons
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(-1.5, -17.2, 0.75, 0, Math.PI * 2);
          ctx.arc(1.7, -17.2, 0.75, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0.1, -15.8, 1.8, 0.2, Math.PI - 0.2);
          ctx.stroke();

          // Red icing bowtie & green gumdrop buttons
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.ellipse(-1.4, -12.1, 1.5, 0.9, -0.2, 0, Math.PI * 2);
          ctx.ellipse(1.4, -12.1, 1.5, 0.9, 0.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(0, -9.8, 0.95, 0, Math.PI * 2);
          ctx.arc(0, -7.4, 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          break;
        }

        case "stocking_bounce": {
          const startX = active.dir === 1 ? left - 14 : right + 14;
          const endX = active.dir === 1 ? right + 14 : left - 14;
          const x = lerp(startX, endX, u);
          const edgeFade =
            smoothstep(left - 12, left + 6, x) * smoothstep(right + 12, right - 6, x);
          const hopCycle = (u * 7.5) % 1;
          const hopH = Math.sin(hopCycle * Math.PI) * 9.5;
          const squash = hopCycle < 0.14 ? 0.88 : 1.0;
          const baseY = composerTopYAtX(clamp(x, left, right), layout);

          ctx.save();
          ctx.translate(x, baseY - hopH);
          ctx.scale(active.dir / squash, squash);
          ctx.rotate(Math.cos(hopCycle * Math.PI) * 0.16);
          ctx.globalAlpha = clamp(a * edgeFade, 0, 1);

          // Mini candy cane peeking out the top
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(2.4, -16);
          ctx.lineTo(2.4, -22.5);
          ctx.arc(4.8, -22.5, 2.4, Math.PI, 0, false);
          ctx.stroke();
          ctx.strokeStyle = "#dc2626";
          ctx.setLineDash([2.0, 2.0]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crimson knit stocking body & toe
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = isLight ? "#7f1d1d" : "#fca5a5";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-4.6, -15.5);
          ctx.lineTo(4.6, -15.5);
          ctx.lineTo(4.6, -6.5);
          ctx.quadraticCurveTo(9.8, -6.0, 9.6, -2.4);
          ctx.quadraticCurveTo(9.4, 0.5, 4.2, 0.2);
          ctx.lineTo(-2.6, 0.2);
          ctx.quadraticCurveTo(-5.2, 0.2, -4.6, -4.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Cream heel & toe patches
          ctx.fillStyle = "#fef3c7";
          ctx.beginPath();
          ctx.arc(7.6, -2.5, 2.2, 0, Math.PI * 2);
          ctx.fill();

          // Fluffy white fur cuff at top
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = isLight ? "#cbd5e1" : "#e2e8f0";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.roundRect(-5.8, -19.2, 11.6, 4.6, 2.2);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "cocoa_marshmallow": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          // Rising cozy cocoa steam wisps
          for (let s = 0; s < 3; s++) {
            const sx = -4 + s * 4;
            const phase = (reducedMotion ? 0 : time * 2.4) + s * 1.7;
            drawSteamWisp(
              ctx,
              sx,
              -17,
              12 + (s % 2) * 4,
              phase,
              isLight ? "#64748b" : "#f1f5f9",
              a * 0.55,
            );
          }

          // Candy cane stirrer leaning out of mug
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(4.2, -13);
          ctx.lineTo(8.5, -22.2);
          ctx.stroke();
          ctx.strokeStyle = "#dc2626";
          ctx.setLineDash([2.0, 2.0]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Mug handle
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(8.0, -7.8, 3.8, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();

          // Festive crimson mug body with white snowflake stripe
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = isLight ? "#7f1d1d" : "#fca5a5";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(-8.2, -14.8, 16.4, 15.0, [1.5, 1.5, 3.2, 3.2]);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fef3c7";
          ctx.fillRect(-8.0, -9.2, 16.0, 3.4);
          ctx.fillStyle = "#15803d";
          for (let d = -5; d <= 5; d += 5) {
            drawSparkleStar(ctx, d, -7.5, 1.8, 0);
          }

          // Rich hot chocolate surface & bobbing mini marshmallows
          ctx.fillStyle = "#451a03";
          ctx.beginPath();
          ctx.ellipse(0, -14.6, 7.6, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();

          const bob1 = reducedMotion ? 0 : Math.sin(time * 3.8) * 0.8;
          const bob2 = reducedMotion ? 0 : Math.cos(time * 4.1 + 1) * 0.8;
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.roundRect(-4.6, -16.8 + bob1, 3.8, 2.8, 0.9);
          ctx.roundRect(0.2, -17.2 + bob2, 3.8, 2.8, 0.9);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
          break;
        }

        case "nutcracker_march": {
          const startX = active.dir === 1 ? left - 16 : right + 16;
          const endX = active.dir === 1 ? right + 16 : left - 16;
          const x = lerp(startX, endX, u);
          const edgeFade =
            smoothstep(left - 14, left + 6, x) * smoothstep(right + 14, right - 6, x);
          const step = reducedMotion ? 0 : u * 28;
          const lift = Math.abs(Math.sin(step)) * 2.2;
          const baseY = composerTopYAtX(clamp(x, left, right), layout);

          ctx.save();
          ctx.translate(x, baseY - lift);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = clamp(a * edgeFade, 0, 1);

          const legSwing = Math.sin(step) * 3.4;

          // Marching black boots & white trousers
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-1.8, -7.5);
          ctx.lineTo(-1.8 + legSwing, -2.5);
          ctx.moveTo(1.8, -7.5);
          ctx.lineTo(1.8 - legSwing, -2.5);
          ctx.stroke();

          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(-1.8 + legSwing, -3.2);
          ctx.lineTo(-1.8 + legSwing, -0.6);
          ctx.moveTo(1.8 - legSwing, -3.2);
          ctx.lineTo(1.8 - legSwing, -0.6);
          ctx.stroke();

          // Crimson soldier tunic with gold epaulets & belt
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = isLight ? "#7f1d1d" : "#fca5a5";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.roundRect(-4.6, -15.8, 9.2, 8.8, 1.4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#0f172a";
          ctx.fillRect(-4.6, -10.0, 9.2, 1.8);
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-1.4, -10.2, 2.8, 2.2);
          ctx.beginPath();
          ctx.arc(-4.6, -15.2, 1.4, 0, Math.PI * 2);
          ctx.arc(4.6, -15.2, 1.4, 0, Math.PI * 2);
          ctx.fill();

          // Wooden nutcracker head & crisp white beard
          ctx.fillStyle = "#fde68a";
          ctx.beginPath();
          ctx.roundRect(-3.6, -21.2, 7.2, 5.8, 1.6);
          ctx.fill();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(-3.2, -16.6);
          ctx.lineTo(3.2, -16.6);
          ctx.lineTo(0, -13.4);
          ctx.closePath();
          ctx.fill();

          // Rosy cheeks & stern black eyes
          ctx.fillStyle = "#fb7185";
          ctx.beginPath();
          ctx.arc(-2.0, -18.0, 0.75, 0, Math.PI * 2);
          ctx.arc(2.0, -18.0, 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(-1.4, -19.2, 0.65, 0, Math.PI * 2);
          ctx.arc(1.4, -19.2, 0.65, 0, Math.PI * 2);
          ctx.fill();

          // Tall black shako hat with gold band & crimson plume
          ctx.fillStyle = "#111827";
          ctx.beginPath();
          ctx.roundRect(-4.4, -27.8, 8.8, 7.0, 1.2);
          ctx.fill();
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-4.4, -22.2, 8.8, 1.4);
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(0, -29.2, 1.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          break;
        }

        case "snow_globe_tree": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);
          const shakeWindow = u > 0.16 && u < 0.44 ? Math.sin(((u - 0.16) / 0.28) * Math.PI) : 0;
          const shakeRot = reducedMotion ? 0 : Math.sin(time * 26) * 0.18 * shakeWindow;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.rotate(shakeRot);
          ctx.globalAlpha = a;

          // Polished walnut wood pedestal with gold nameplate
          ctx.fillStyle = "#78350f";
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-10.5, 0);
          ctx.lineTo(-8.6, -5.6);
          ctx.lineTo(8.6, -5.6);
          ctx.lineTo(10.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#facc15";
          ctx.fillRect(-3.6, -3.6, 7.2, 2.0);

          // Glass globe interior & rim
          const cy = -16.8;
          const r = 12.2;
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, cy, r, 0, Math.PI * 2);
          ctx.clip();

          const bgGrad = ctx.createRadialGradient(-3, cy - 4, 2, 0, cy, r);
          bgGrad.addColorStop(0, isLight ? "#dbeafe" : "#1e3a8a");
          bgGrad.addColorStop(1, isLight ? "#93c5fd" : "#0f172a");
          ctx.fillStyle = bgGrad;
          ctx.fillRect(-r, cy - r, r * 2, r * 2);

          // Snow floor inside globe
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.ellipse(0, cy + 10.5, r, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Miniature lit Christmas tree inside
          ctx.fillStyle = "#15803d";
          ctx.beginPath();
          ctx.moveTo(0, cy - 8.2);
          ctx.lineTo(-6.2, cy + 6.5);
          ctx.lineTo(6.2, cy + 6.5);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#fde047";
          drawSparkleStar(ctx, 0, cy - 8.8, 2.6, 0);
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(-2.2, cy + 1.2, 1.0, 0, Math.PI * 2);
          ctx.arc(2.4, cy + 3.0, 1.0, 0, Math.PI * 2);
          ctx.fill();

          // Swirling snow flakes inside globe
          ctx.fillStyle = "#ffffff";
          for (let f = 0; f < 14; f++) {
            const ang =
              hash01(f * 13.7 + active.seed) * Math.PI * 2 +
              (reducedMotion ? 0 : time * (1.2 + shakeWindow * 4));
            const rad = 3 + hash01(f * 23.1) * (r - 4);
            const fx = Math.cos(ang) * rad;
            const fy = cy + Math.sin(ang) * rad * 0.78;
            ctx.beginPath();
            ctx.arc(fx, fy, 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Glass globe specular highlight & outline
          ctx.strokeStyle = isLight ? "#0284c7" : "#bae6fd";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(0, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.beginPath();
          ctx.ellipse(-4.8, cy - 4.8, 2.2, 4.4, -0.55, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          break;
        }

        case "reindeer_peek": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.18, 0, 1)) * smoothstep(1, 0.84, u);
          const rise = lerp(24, 0, pop);
          const blink = !reducedMotion && Math.sin(time * 2.4 + active.seed) > 0.94;
          const nosePulse = reducedMotion ? 0.85 : 0.68 + 0.32 * Math.sin(time * 5.2);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, baseY + 1.5);
          ctx.clip();

          ctx.translate(x, baseY + 1 + rise);
          ctx.globalAlpha = a;

          // Branching chestnut antlers
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          for (const side of [-1, 1] as const) {
            ctx.beginPath();
            ctx.moveTo(side * 4.5, -18.5);
            ctx.quadraticCurveTo(side * 9.5, -24, side * 12.5, -29);
            ctx.moveTo(side * 8.4, -24.5);
            ctx.lineTo(side * 6.4, -29.5);
            ctx.moveTo(side * 10.5, -26.5);
            ctx.lineTo(side * 15.0, -25.8);
            ctx.stroke();
          }

          // Fuzzy ears
          ctx.fillStyle = "#92400e";
          ctx.beginPath();
          ctx.ellipse(-9.8, -16.5, 4.2, 2.1, -0.35, 0, Math.PI * 2);
          ctx.ellipse(9.8, -16.5, 4.2, 2.1, 0.35, 0, Math.PI * 2);
          ctx.fill();

          // Warm brown reindeer head & cream muzzle
          ctx.fillStyle = "#b45309";
          ctx.strokeStyle = isLight ? "#78350f" : "#fde68a";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.ellipse(0, -11.5, 8.8, 9.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fef3c7";
          ctx.beginPath();
          ctx.ellipse(0, -7.8, 5.2, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Friendly dark eyes (blinking!)
          for (const ex of [-3.4, 3.4]) {
            if (blink) {
              ctx.strokeStyle = "#1e293b";
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(ex - 1.3, -13.2);
              ctx.lineTo(ex + 1.3, -13.2);
              ctx.stroke();
            } else {
              ctx.fillStyle = "#0f172a";
              ctx.beginPath();
              ctx.arc(ex, -13.2, 1.35, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#ffffff";
              ctx.beginPath();
              ctx.arc(ex - 0.4, -13.6, 0.45, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Glowing shiny red Rudolph nose
          drawSoftGlow(ctx, 0, -9.2, 2.3, 9.5 * nosePulse, "#ef4444", a * 0.82);
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(0, -9.2, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fecaca";
          ctx.beginPath();
          ctx.arc(-0.7, -9.9, 0.65, 0, Math.PI * 2);
          ctx.fill();

          // Little hooves gripping the rim
          ctx.fillStyle = "#451a03";
          ctx.beginPath();
          ctx.roundRect(-10.5, -2.6, 4.0, 2.8, 1.0);
          ctx.roundRect(6.5, -2.6, 4.0, 2.8, 1.0);
          ctx.fill();

          ctx.restore();
          break;
        }

        case "wrapped_gift_stack": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);
          const wobble = reducedMotion ? 0 : Math.sin(time * 3.8 + active.seed) * 0.08;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          // Bottom large crimson gift
          drawMiniatureGiftBox(ctx, 0, 0, 19, 11.5, "#dc2626", "#fde047", isLight);

          // Middle emerald gift slightly tilted
          ctx.save();
          ctx.translate(0, -12.8);
          ctx.rotate(wobble);
          drawMiniatureGiftBox(ctx, 0.8, 0, 14.5, 9.5, "#15803d", "#f8fafc", isLight);

          // Top royal blue gift wobbling playfully
          ctx.translate(0.5, -10.8);
          ctx.rotate(wobble * 1.6);
          drawMiniatureGiftBox(ctx, -0.5, 0, 10.5, 7.6, "#1d4ed8", "#facc15", isLight);
          ctx.restore();

          ctx.restore();
          break;
        }

        case "cookie_milk_plate": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);
          const bitten = u > 0.52;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a;

          // Scalloped ceramic plate
          ctx.fillStyle = isLight ? "#f1f5f9" : "#ffffff";
          ctx.strokeStyle = isLight ? "#94a3b8" : "#cbd5e1";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.ellipse(-4.5, -1.6, 11.5, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Stack of chocolate-chip cookies
          const cookies: readonly [number, number][] = [
            [-7.2, -3.5],
            [-1.8, -3.4],
            [-4.6, -6.2],
          ];
          for (let i = 0; i < cookies.length; i++) {
            const pt = cookies[i];
            if (!pt) continue;
            const [cx, cy] = pt;
            ctx.fillStyle = "#d97706";
            ctx.strokeStyle = "#92400e";
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            if (bitten && i === 2) {
              ctx.arc(cx, cy, 3.6, 0.5, Math.PI * 2 - 0.5);
              ctx.lineTo(cx + 1.2, cy);
            } else {
              ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#451a03";
            ctx.beginPath();
            ctx.arc(cx - 1.2, cy - 0.8, 0.65, 0, Math.PI * 2);
            ctx.arc(cx + 0.6, cy + 0.9, 0.65, 0, Math.PI * 2);
            ctx.fill();
          }

          // Tall glass of cold milk beside plate
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.strokeStyle = isLight ? "#64748b" : "#bae6fd";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(8.2, -0.4);
          ctx.lineTo(7.4, -14.2);
          ctx.lineTo(15.2, -14.2);
          ctx.lineTo(14.4, -0.4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glass rim highlight & warm cookie aroma wisps
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(9.2, -12.4);
          ctx.lineTo(9.5, -2.4);
          ctx.stroke();

          drawSteamWisp(
            ctx,
            -4.5,
            -11,
            10,
            reducedMotion ? 0 : time * 2.2,
            isLight ? "#78350f" : "#fef3c7",
            a * 0.45,
          );

          ctx.restore();
          break;
        }

        case "carol_birds": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const pop = easeOutBack(clamp(u / 0.16, 0, 1)) * smoothstep(1, 0.86, u);
          const sing = reducedMotion ? 0 : time * 4.5 + active.seed;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(pop, pop);
          drawCardinalBird(ctx, -11, 0, 1, sing, isLight, a);
          drawCardinalBird(ctx, 11, 0, -1, sing + 1.4, isLight, a);

          // Floating carol music notes rising between the singing pair
          for (let n = 0; n < 3; n++) {
            const nu = (u * 2.8 + n * 0.33) % 1;
            const nx = Math.sin(nu * 5 + n * 2) * 7;
            const ny = -14 - nu * 18;
            const na = a * smoothstep(0, 0.16, nu) * smoothstep(1, 0.62, nu);
            drawMusicNote(ctx, nx, ny, 0.78, n === 1, isLight ? "#b45309" : "#fde047", na);
          }

          ctx.restore();
          break;
        }

        case "toy_train_chug": {
          const startX = active.dir === 1 ? left - 26 : right + 26;
          const endX = active.dir === 1 ? right + 26 : left - 26;
          const x = lerp(startX, endX, u);
          const edgeFade =
            smoothstep(left - 22, left + 8, x) * smoothstep(right + 22, right - 8, x);
          const baseY = composerTopYAtX(clamp(x, left, right), layout);
          const chug = reducedMotion ? 0 : Math.abs(Math.sin(u * 40)) * 0.8;

          ctx.save();
          ctx.translate(x, baseY - chug);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = clamp(a * edgeFade, 0, 1);

          // Trailing gift-laden flatcar
          ctx.fillStyle = "#15803d";
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.roundRect(-34, -6.5, 18, 4.2, 1.0);
          ctx.fill();
          ctx.stroke();

          drawMiniatureGiftBox(ctx, -28.5, -6.5, 6.8, 5.4, "#dc2626", "#fde047", isLight);
          drawMiniatureGiftBox(ctx, -20.5, -6.5, 6.2, 6.4, "#2563eb", "#ffffff", isLight);

          // Coupler bar
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-16, -4.4);
          ctx.lineTo(-11, -4.4);
          ctx.stroke();

          // Painted wooden holiday locomotive (emerald cab + crimson boiler)
          ctx.fillStyle = "#15803d";
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(-11, -15.5, 9.5, 12.2, [1.5, 1.5, 0.5, 0.5]);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fef08a";
          ctx.fillRect(-9.2, -13.6, 5.5, 4.4);

          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.roundRect(-1.8, -11.6, 14.5, 8.2, [1, 2.2, 1, 1]);
          ctx.fill();
          ctx.stroke();

          // Gold bell, flared smokestack & cowcatcher
          ctx.fillStyle = "#1e293b";
          ctx.beginPath();
          ctx.moveTo(8.0, -11.6);
          ctx.lineTo(6.8, -17.2);
          ctx.lineTo(11.6, -17.2);
          ctx.lineTo(10.4, -11.6);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(3.4, -12.6, 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(12.6, -5.8);
          ctx.lineTo(17.2, -1.6);
          ctx.lineTo(12.6, -1.6);
          ctx.closePath();
          ctx.fill();

          // Spinning wooden wheels
          const wheelXs = [-30, -20, -7, 2, 9] as const;
          for (const wx of wheelXs) {
            ctx.fillStyle = "#78350f";
            ctx.strokeStyle = "#facc15";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(wx, -2.5, 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Puffing steam rings above smokestack
          for (let p = 0; p < 3; p++) {
            const pu = (u * 7.5 + p * 0.33) % 1;
            const px = 9.2 - pu * 18;
            const py = -18.5 - pu * 11;
            ctx.fillStyle = isLight ? "rgba(148, 163, 184, 0.65)" : "rgba(241, 245, 249, 0.72)";
            ctx.globalAlpha = clamp(a * edgeFade * (1 - pu), 0, 1);
            ctx.beginPath();
            ctx.arc(px, py, 1.8 + pu * 2.6, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
          break;
        }

        case "chimney_santa_peek": {
          const x = active.anchorX;
          const baseY = composerTopYAtX(x, layout);
          const chimneyPop = easeOutBack(clamp(u / 0.14, 0, 1)) * smoothstep(1, 0.88, u);
          const santaPeek = smoothstep(0.18, 0.34, u) * smoothstep(0.84, 0.68, u);
          const wave = reducedMotion ? 0 : Math.sin(time * 8.5) * 0.32;

          ctx.save();
          ctx.translate(x, baseY);
          ctx.scale(chimneyPop, chimneyPop);
          ctx.globalAlpha = a;

          // Santa peeking out from inside chimney
          if (santaPeek > 0.02) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(-24, -42, 48, 28);
            ctx.clip();

            const sy = lerp(14, 0, santaPeek);
            ctx.translate(0, -14 + sy);

            // Santa face & fluffy white beard
            ctx.fillStyle = "#fed7aa";
            ctx.beginPath();
            ctx.arc(0, -7.2, 5.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, -4.6, 5.4, 0, Math.PI);
            ctx.fill();

            // Twinkling eyes & rosy nose
            ctx.fillStyle = "#0f172a";
            ctx.beginPath();
            ctx.arc(-1.8, -8.2, 0.75, 0, Math.PI * 2);
            ctx.arc(1.8, -8.2, 0.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#f87171";
            ctx.beginPath();
            ctx.arc(0, -6.8, 1.05, 0, Math.PI * 2);
            ctx.fill();

            // Crimson Santa hat with white brim & bobbing pom-pom
            ctx.fillStyle = "#dc2626";
            ctx.beginPath();
            ctx.moveTo(-5.8, -10.5);
            ctx.quadraticCurveTo(0, -21.5, 8.6, -15.2);
            ctx.quadraticCurveTo(3.6, -13.2, 5.8, -10.5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.roundRect(-6.4, -12.0, 12.8, 2.8, 1.4);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(9.0, -14.8, 2.0, 0, Math.PI * 2);
            ctx.fill();

            // Waving crimson-sleeved gloved hand
            ctx.save();
            ctx.translate(7.4, -4.2);
            ctx.rotate(-0.4 + wave);
            ctx.strokeStyle = "#dc2626";
            ctx.lineWidth = 3.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(4.2, -5.2);
            ctx.stroke();
            ctx.fillStyle = "#166534";
            ctx.beginPath();
            ctx.arc(4.8, -6.0, 2.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();
          }

          // Red-brick chimney top with mortar lines
          ctx.fillStyle = "#991b1b";
          ctx.strokeStyle = isLight ? "#450a0a" : "#fca5a5";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(-12, -14, 24, 14.5, 1.0);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = isLight ? "rgba(254, 243, 199, 0.55)" : "rgba(254, 226, 226, 0.45)";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-12, -9.2);
          ctx.lineTo(12, -9.2);
          ctx.moveTo(-12, -4.6);
          ctx.lineTo(12, -4.6);
          ctx.moveTo(-4, -14);
          ctx.lineTo(-4, -9.2);
          ctx.moveTo(4, -14);
          ctx.lineTo(4, -9.2);
          ctx.moveTo(0, -9.2);
          ctx.lineTo(0, -4.6);
          ctx.stroke();

          // Snow-dusted stone chimney lip
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = isLight ? "#94a3b8" : "#cbd5e1";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.roundRect(-13.8, -16.6, 27.6, 3.6, 1.5);
          ctx.fill();
          ctx.stroke();

          if (santaPeek > 0.35) {
            ctx.fillStyle = "#fde047";
            drawSparkleStar(ctx, 13.5, -24.5, 3.2, time * 2.4);
          }

          ctx.restore();
          break;
        }

        default:
          break;
      }
    },
  };
}
