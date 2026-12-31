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
  drawMusicNote,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type HalloweenBonusEventId =
  | "candy_corn_hop"
  | "mini_bat_swoop"
  | "eyeball_roll"
  | "skull_chatter"
  | "candle_flicker"
  | "potion_bubble"
  | "cobweb_shimmer"
  | "black_cat_prowl"
  | "skeleton_hand"
  | "mummy_shuffle"
  | "tombstone_rise"
  | "witch_hat_float"
  | "raven_perch"
  | "jack_bounce"
  | "lantern_wisp"
  | "ghost_train"
  | "vampire_cape_poof"
  | "frankenstein_spark"
  | "haunted_carriage"
  | "blood_moon_eclipse"
  | "crystal_ball_glow"
  | "headless_horseman"
  | "spectral_dragon_mist";

export const HALLOWEEN_BONUS_EVENTS: readonly WeightedEventEntry<HalloweenBonusEventId>[] = [
  { id: "candy_corn_hop", rarity: "common" },
  { id: "mini_bat_swoop", rarity: "common" },
  { id: "eyeball_roll", rarity: "common" },
  { id: "skull_chatter", rarity: "common" },
  { id: "candle_flicker", rarity: "common" },
  { id: "potion_bubble", rarity: "common" },
  { id: "cobweb_shimmer", rarity: "common" },
  { id: "black_cat_prowl", rarity: "uncommon" },
  { id: "skeleton_hand", rarity: "uncommon" },
  { id: "mummy_shuffle", rarity: "uncommon" },
  { id: "tombstone_rise", rarity: "uncommon" },
  { id: "witch_hat_float", rarity: "uncommon" },
  { id: "raven_perch", rarity: "uncommon" },
  { id: "jack_bounce", rarity: "uncommon" },
  { id: "lantern_wisp", rarity: "uncommon" },
  { id: "ghost_train", rarity: "rare" },
  { id: "vampire_cape_poof", rarity: "rare" },
  { id: "frankenstein_spark", rarity: "rare" },
  { id: "haunted_carriage", rarity: "rare" },
  { id: "blood_moon_eclipse", rarity: "rare" },
  { id: "crystal_ball_glow", rarity: "rare" },
  { id: "headless_horseman", rarity: "mythic" },
  { id: "spectral_dragon_mist", rarity: "mythic" },
] as const;

interface ActiveHalloweenBonus {
  readonly id: HalloweenBonusEventId;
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

function drawMicroBat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flapPhase: number,
  isLight: boolean,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const flap = Math.sin(flapPhase);
  const wingY = -flap * size * 0.72;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  ctx.fillStyle = isLight ? "#3b0764" : "#1e1b4b";
  ctx.strokeStyle = isLight ? "rgba(126, 34, 206, 0.52)" : "rgba(192, 132, 252, 0.78)";
  ctx.lineWidth = 0.85;

  ctx.beginPath();
  ctx.moveTo(0, -size * 0.25);
  ctx.quadraticCurveTo(-size * 0.55, wingY - size * 0.3, -size * 1.25, wingY);
  ctx.quadraticCurveTo(-size * 0.7, size * 0.25, -size * 0.25, size * 0.3);
  ctx.lineTo(0, size * 0.45);
  ctx.lineTo(size * 0.25, size * 0.3);
  ctx.quadraticCurveTo(size * 0.7, size * 0.25, size * 1.25, wingY);
  ctx.quadraticCurveTo(size * 0.55, wingY - size * 0.3, 0, -size * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny glowing amber eyes
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(-size * 0.14, -size * 0.08, 0.7, 0, Math.PI * 2);
  ctx.arc(size * 0.14, -size * 0.08, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMiniJackFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  flicker: number,
  isLight: boolean,
  alpha: number,
): void {
  drawSoftGlow(ctx, cx, cy, rx * 0.65, rx * 2.1, "#fb923c", alpha * 0.45 * flicker);

  ctx.fillStyle = isLight ? "#ea580c" : "#f97316";
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.35, cy, rx * 0.62, ry * 0.94, -0.08, 0, Math.PI * 2);
  ctx.ellipse(cx + rx * 0.35, cy, rx * 0.62, ry * 0.94, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLight ? "#f97316" : "#fb923c";
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.48, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.strokeStyle = isLight ? "#3f6212" : "#65a30d";
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry * 0.85);
  ctx.quadraticCurveTo(cx + 1.5, cy - ry * 1.4, cx + 3.2, cy - ry * 1.45);
  ctx.stroke();

  // Glowing triangular eyes & jagged grin
  ctx.fillStyle = flicker > 0.85 ? "#fef9c3" : "#fde047";
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.48, cy - ry * 0.05);
  ctx.lineTo(cx - rx * 0.28, cy - ry * 0.42);
  ctx.lineTo(cx - rx * 0.12, cy - ry * 0.05);
  ctx.closePath();
  ctx.moveTo(cx + rx * 0.48, cy - ry * 0.05);
  ctx.lineTo(cx + rx * 0.28, cy - ry * 0.42);
  ctx.lineTo(cx + rx * 0.12, cy - ry * 0.05);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.48, cy + ry * 0.22);
  ctx.lineTo(cx - rx * 0.2, cy + ry * 0.42);
  ctx.lineTo(cx, cy + ry * 0.26);
  ctx.lineTo(cx + rx * 0.2, cy + ry * 0.42);
  ctx.lineTo(cx + rx * 0.48, cy + ry * 0.22);
  ctx.quadraticCurveTo(cx, cy + ry * 0.65, cx - rx * 0.48, cy + ry * 0.22);
  ctx.closePath();
  ctx.fill();
}

export function createHalloweenBonusPack(): ThemeEventPack<HalloweenBonusEventId> {
  let active: ActiveHalloweenBonus | null = null;

  const durations: Readonly<Record<HalloweenBonusEventId, number>> = {
    candy_corn_hop: 6.8,
    mini_bat_swoop: 6.2,
    eyeball_roll: 6.6,
    skull_chatter: 7.4,
    candle_flicker: 8.4,
    potion_bubble: 7.8,
    cobweb_shimmer: 8.0,
    black_cat_prowl: 8.6,
    skeleton_hand: 7.8,
    mummy_shuffle: 8.8,
    tombstone_rise: 8.4,
    witch_hat_float: 8.8,
    raven_perch: 8.4,
    jack_bounce: 7.4,
    lantern_wisp: 9.2,
    ghost_train: 10.6,
    vampire_cape_poof: 8.4,
    frankenstein_spark: 8.2,
    haunted_carriage: 10.2,
    blood_moon_eclipse: 10.4,
    crystal_ball_glow: 9.2,
    headless_horseman: 10.2,
    spectral_dragon_mist: 11.8,
  };

  return {
    entries: HALLOWEEN_BONUS_EVENTS,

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

      switch (active.id) {
        case "mini_bat_swoop": {
          const startX = active.dir === 1 ? -24 : bgW + 24;
          const endX = active.dir === 1 ? bgW + 24 : -24;
          const bx = lerp(startX, endX, u);
          const by =
            active.anchorY + Math.sin(u * Math.PI * 4.2) * 26 + Math.cos(u * Math.PI * 2) * 10;
          const fade = verticalFade(by, bgH) * a;
          drawMicroBat(ctx, bx, by, 9.2, time * 14.5, isLight, fade);
          return;
        }

        case "cobweb_shimmer": {
          const isLeft = active.side === "left";
          const cx = isLeft ? 0 : bgW;
          const cy = clamp(bgH * 0.16, 18, 42);
          const webR = clamp(Math.min(active.marginW * 0.85, 68), 36, 68);
          const startAng = isLeft ? -0.1 : Math.PI * 0.55;
          const endAng = isLeft ? Math.PI * 0.45 : Math.PI * 1.1;

          ctx.save();
          ctx.globalAlpha = a * 0.82;
          ctx.strokeStyle = isLight ? "rgba(88, 28, 135, 0.44)" : "rgba(226, 232, 240, 0.52)";
          ctx.lineWidth = 0.85;

          const spokes = 6;
          for (let i = 0; i <= spokes; i++) {
            const ang = lerp(startAng, endAng, i / spokes);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(ang) * webR, cy + Math.sin(ang) * webR);
            ctx.stroke();
          }

          for (let ring = 1; ring <= 4; ring++) {
            const r = (ring / 4) * webR;
            ctx.beginPath();
            for (let i = 0; i < spokes; i++) {
              const a0 = lerp(startAng, endAng, i / spokes);
              const a1 = lerp(startAng, endAng, (i + 1) / spokes);
              const am = (a0 + a1) * 0.5;
              const x0 = cx + Math.cos(a0) * r;
              const y0 = cy + Math.sin(a0) * r;
              const x1 = cx + Math.cos(a1) * r;
              const y1 = cy + Math.sin(a1) * r;
              const mx = cx + Math.cos(am) * r * 0.88;
              const my = cy + Math.sin(am) * r * 0.88;
              if (i === 0) ctx.moveTo(x0, y0);
              ctx.quadraticCurveTo(mx, my, x1, y1);
            }
            ctx.stroke();
          }

          // Twinkling dewdrop sparkles along the web
          for (let i = 0; i < 6; i++) {
            const ang = lerp(startAng + 0.08, endAng - 0.08, hash01(i * 17.3 + active.seed));
            const rr = lerp(webR * 0.35, webR * 0.92, hash01(i * 29.1 + active.seed));
            const sx = cx + Math.cos(ang) * rr;
            const sy = cy + Math.sin(ang) * rr;
            const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 4.5 + i * 1.4));
            ctx.fillStyle = isLight ? "#a855f7" : "#f5d0fe";
            ctx.globalAlpha = a * twinkle;
            drawSparkleStar(ctx, sx, sy, 2.2 + twinkle * 2.2, time + i);
          }

          ctx.restore();
          return;
        }

        case "witch_hat_float": {
          const x = active.anchorX + Math.sin(time * 1.6) * 8;
          const y = active.anchorY + Math.sin(time * 2.4) * 10;
          const fade = verticalFade(y, bgH) * a;
          if (fade <= 0.01) return;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.sin(time * 2.0) * 0.16);
          ctx.globalAlpha = fade;

          drawSoftGlow(ctx, 0, -4, 6, 22, isLight ? "#9333ea" : "#c084fc", fade * 0.35);

          const hatFill = isLight ? "#2e1065" : "#1e1b38";
          const hatRim = isLight ? "rgba(147, 51, 234, 0.55)" : "rgba(216, 180, 254, 0.65)";

          // Wide brim
          ctx.fillStyle = hatFill;
          ctx.strokeStyle = hatRim;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(0, 4, 17, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Crooked pointed cone
          ctx.beginPath();
          ctx.moveTo(-9.5, 3.5);
          ctx.quadraticCurveTo(-5, -10, 6.5, -18.5);
          ctx.quadraticCurveTo(3, -8, 9.5, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Purple hatband & golden buckle
          ctx.strokeStyle = isLight ? "#7e22ce" : "#a855f7";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-8.5, 1.5);
          ctx.quadraticCurveTo(0, 3.2, 8.5, 1.5);
          ctx.stroke();

          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-2.4, -0.4, 4.8, 3.8);

          // Orbiting violet sparkles
          for (let i = 0; i < 4; i++) {
            const ang = time * 2.2 + (i * Math.PI) / 2;
            ctx.fillStyle = i % 2 === 0 ? "#e9d5ff" : "#fde047";
            drawSparkleStar(ctx, Math.cos(ang) * 18, Math.sin(ang) * 9 - 5, 2.5, time * 2 + i);
          }

          ctx.restore();
          return;
        }

        case "lantern_wisp": {
          const startX = active.dir === 1 ? bgW * 0.12 : bgW * 0.88;
          const endX = active.dir === 1 ? bgW * 0.88 : bgW * 0.12;
          const wx = lerp(startX, endX, easeInOutCubic(u));
          const wy = active.anchorY + Math.sin(u * Math.PI * 3.8) * 24;
          const fade = verticalFade(wy, bgH) * a;
          if (fade <= 0.01) return;

          // Ethereal teal trailing wisps
          for (let i = 0; i < 10; i++) {
            const lagU = clamp(u - i * 0.025, 0, 1);
            const tx = lerp(startX, endX, easeInOutCubic(lagU));
            const ty =
              active.anchorY + Math.sin(lagU * Math.PI * 3.8) * 24 + Math.cos(time * 4 + i) * 3;
            const ta = fade * (1 - i / 10) * 0.7;
            drawSoftGlow(ctx, tx, ty, 1.8 - i * 0.12, 8 - i * 0.5, "#2dd4bf", ta);
          }

          const pulse = 0.82 + 0.18 * Math.sin(time * 6.4);
          drawSoftGlow(ctx, wx, wy, 4.5, 22 * pulse, isLight ? "#0d9488" : "#5eead4", fade * 0.9);
          ctx.save();
          ctx.fillStyle = "#f0fdfa";
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.arc(wx, wy, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "ghost_train": {
          const startX = active.dir === 1 ? -110 : bgW + 110;
          const endX = active.dir === 1 ? bgW + 110 : -110;
          const tx = lerp(startX, endX, u);
          const ty = active.anchorY + Math.sin(u * Math.PI * 2) * 8;
          const fade = verticalFade(ty, bgH) * a;
          if (fade <= 0.01) return;

          ctx.save();
          ctx.translate(tx, ty);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = fade * (isLight ? 0.62 : 0.72);

          const spectralFill = isLight ? "rgba(107, 33, 168, 0.45)" : "rgba(167, 139, 250, 0.36)";
          const spectralRim = isLight ? "rgba(88, 28, 135, 0.72)" : "rgba(196, 181, 253, 0.78)";
          const glowWin = isLight ? "#5eead4" : "#99f6e4";

          // Headlight cone
          drawSoftGlow(ctx, 28, -5, 2.5, 16, "#5eead4", fade * 0.65);

          // Locomotive boiler & cab
          ctx.fillStyle = spectralFill;
          ctx.strokeStyle = spectralRim;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.roundRect(-2, -13, 24, 12, 3);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.roundRect(-14, -18, 13, 17, 2);
          ctx.fill();
          ctx.stroke();

          // Smokestack & cowcatcher
          ctx.fillRect(14, -20, 4.5, 7);
          ctx.beginPath();
          ctx.moveTo(22, -2);
          ctx.lineTo(28, 1);
          ctx.lineTo(22, 1);
          ctx.closePath();
          ctx.fill();

          // Trailing 2 spectral passenger cars
          for (const carOffset of [-46, -78] as const) {
            ctx.fillStyle = spectralFill;
            ctx.beginPath();
            ctx.roundRect(carOffset, -15, 28, 14, 2.5);
            ctx.fill();
            ctx.stroke();

            // Glowing ghostly windows
            ctx.fillStyle = glowWin;
            for (let w = 0; w < 3; w++) {
              ctx.fillRect(carOffset + 4 + w * 8, -11, 5, 5.5);
            }
          }

          // Spectral steam puffs rising from smokestack
          for (let i = 0; i < 6; i++) {
            const pFrac = (time * 1.4 + i * 0.17) % 1;
            const px = 16 - pFrac * 42;
            const py = -22 - pFrac * 18;
            drawSoftGlow(
              ctx,
              px,
              py,
              2.5 + pFrac * 3.5,
              8 + pFrac * 6,
              "#c4b5fd",
              fade * (1 - pFrac) * 0.45,
            );
          }

          ctx.restore();
          return;
        }

        case "vampire_cape_poof": {
          const x = active.anchorX;
          const y = bgH - 46;
          const poofU = smoothstep(0.42, 0.56, u);

          ctx.save();
          ctx.translate(x, y);

          if (poofU < 0.95) {
            const capeAlpha = a * (1 - poofU);
            ctx.globalAlpha = capeAlpha;
            const swirl = Math.sin(time * 6) * 2.5;

            // High-collared crimson-lined dark vampire cape
            ctx.fillStyle = isLight ? "#1e1b4b" : "#0f0a1e";
            ctx.beginPath();
            ctx.moveTo(-14, -20);
            ctx.lineTo(0, -10);
            ctx.lineTo(14, -20);
            ctx.quadraticCurveTo(18 + swirl, 4, 13, 24);
            ctx.quadraticCurveTo(0, 18, -13, 24);
            ctx.quadraticCurveTo(-18 - swirl, 4, -14, -20);
            ctx.closePath();
            ctx.fill();

            // Crimson inner collar lining
            ctx.fillStyle = isLight ? "#b91c1c" : "#dc2626";
            ctx.beginPath();
            ctx.moveTo(-11, -17);
            ctx.lineTo(0, -9);
            ctx.lineTo(11, -17);
            ctx.lineTo(6, -6);
            ctx.lineTo(-6, -6);
            ctx.closePath();
            ctx.fill();
          }

          if (poofU > 0.05) {
            // Dramatic purple smoke burst + 6 scattering micro bats
            const burst = smoothstep(0.42, 1, u);
            const smokeA = a * smoothstep(0.42, 0.54, u) * smoothstep(1, 0.65, u);
            drawSoftGlow(ctx, 0, 0, 8 + burst * 16, 26 + burst * 20, "#a855f7", smokeA * 0.65);

            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + active.seed;
              const dist = burst * 54;
              const bx = Math.cos(ang) * dist;
              const by = Math.sin(ang) * dist * 0.72 - burst * 18;
              drawMicroBat(ctx, bx, by, 6.2, time * 16 + i * 1.4, isLight, a * (1 - burst * 0.6));
            }
          }

          ctx.restore();
          return;
        }

        case "frankenstein_spark": {
          const x = active.anchorX;
          const baseY = bgH - 10;

          ctx.save();
          ctx.globalAlpha = a;

          const coilCol = isLight ? "#334155" : "#475569";
          const ballCol = isLight ? "#64748b" : "#94a3b8";

          // Twin dark-iron Tesla coils
          for (const dx of [-16, 16] as const) {
            ctx.strokeStyle = coilCol;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(x + dx, baseY);
            ctx.lineTo(x + dx, baseY - 34);
            ctx.stroke();

            // Copper windings
            ctx.strokeStyle = isLight ? "#b45309" : "#d97706";
            ctx.lineWidth = 1.4;
            for (let r = 0; r < 4; r++) {
              ctx.beginPath();
              ctx.moveTo(x + dx - 4.2, baseY - 8 - r * 5);
              ctx.lineTo(x + dx + 4.2, baseY - 8 - r * 5);
              ctx.stroke();
            }

            // Metal terminal sphere
            ctx.fillStyle = ballCol;
            ctx.beginPath();
            ctx.arc(x + dx, baseY - 36, 4.4, 0, Math.PI * 2);
            ctx.fill();
          }

          // Crackling electric cyan-violet lightning arcs between spheres
          const zapOn = Math.sin(time * 22) > -0.35;
          if (zapOn) {
            const topY = baseY - 36;
            drawSoftGlow(ctx, x - 16, topY, 3, 14, "#38bdf8", a * 0.8);
            drawSoftGlow(ctx, x + 16, topY, 3, 14, "#38bdf8", a * 0.8);

            for (let arc = 0; arc < 2; arc++) {
              ctx.strokeStyle = arc === 0 ? "#e0f2fe" : "#c084fc";
              ctx.lineWidth = arc === 0 ? 1.8 : 1.0;
              ctx.beginPath();
              ctx.moveTo(x - 16, topY);
              for (let seg = 1; seg <= 5; seg++) {
                const px = lerp(x - 16, x + 16, seg / 6);
                const jitter = (hash01(Math.floor(time * 24) * 13 + seg * 7 + arc * 31) - 0.5) * 16;
                ctx.lineTo(px, topY + jitter - 4);
              }
              ctx.lineTo(x + 16, topY);
              ctx.stroke();
            }
          }

          ctx.restore();
          return;
        }

        case "haunted_carriage": {
          const startX = active.dir === 1 ? -64 : bgW + 64;
          const endX = active.dir === 1 ? bgW + 64 : -64;
          const cx = lerp(startX, endX, easeInOutCubic(u));
          const cy = bgH - 12;
          const wheelRot = u * Math.PI * 16 * active.dir;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.86;

          const bodyCol = isLight ? "rgba(46, 16, 101, 0.82)" : "rgba(24, 16, 48, 0.94)";
          const rimCol = isLight ? "rgba(126, 34, 206, 0.52)" : "rgba(196, 181, 253, 0.58)";

          // Ornate Victorian carriage cabin
          ctx.fillStyle = bodyCol;
          ctx.strokeStyle = rimCol;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-18, -10);
          ctx.quadraticCurveTo(-20, -26, -12, -30);
          ctx.quadraticCurveTo(0, -34, 12, -30);
          ctx.quadraticCurveTo(20, -26, 18, -10);
          ctx.quadraticCurveTo(0, -7, -18, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing amber coach window & side lantern
          drawSoftGlow(ctx, 0, -20, 4, 15, "#fbbf24", a * 0.5);
          ctx.fillStyle = "#fde68a";
          ctx.beginPath();
          ctx.roundRect(-6, -25, 12, 10, 2);
          ctx.fill();

          // Coachman box in front
          ctx.fillStyle = bodyCol;
          ctx.fillRect(18, -22, 8, 8);
          drawSoftGlow(ctx, 27, -21, 1.8, 8, "#fbbf24", a * 0.78);

          // Ghostly turning spoked wheels
          for (const wx of [-12, 14] as const) {
            const wr = wx < 0 ? 7.5 : 6.2;
            ctx.save();
            ctx.translate(wx, -wr);
            ctx.rotate(wheelRot);
            ctx.strokeStyle = rimCol;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, wr, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 0.8;
            for (let s = 0; s < 4; s++) {
              const ang = (s * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * -wr, Math.sin(ang) * -wr);
              ctx.lineTo(Math.cos(ang) * wr, Math.sin(ang) * wr);
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.restore();
          return;
        }

        case "blood_moon_eclipse": {
          const mx = active.anchorX;
          const my = clamp(bgH * 0.28, 36, bgH * 0.44);
          const moonR = clamp(Math.min(active.marginW * 0.32, 30), 18, 30);
          const fade = verticalFade(my, bgH) * a;
          if (fade <= 0.01) return;

          // Eclipse totality peaks at u = 0.5
          const totality = Math.sin(u * Math.PI);
          const shadowOff = lerp(moonR * 1.9, -moonR * 1.9, u);

          ctx.save();
          // Blazing crimson-ruby corona
          drawSoftGlow(
            ctx,
            mx,
            my,
            moonR * 1.02,
            moonR * (2.2 + totality * 0.9),
            isLight ? "#dc2626" : "#ef4444",
            fade * (0.45 + totality * 0.42),
          );

          // Blood moon disc
          ctx.globalAlpha = fade;
          ctx.fillStyle = isLight ? "#b91c1c" : "#dc2626";
          ctx.beginPath();
          ctx.arc(mx, my, moonR, 0, Math.PI * 2);
          ctx.fill();

          // Dark eclipsing umbra clipped inside the moon
          ctx.save();
          ctx.beginPath();
          ctx.arc(mx, my, moonR, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = isLight ? "rgba(30, 10, 42, 0.84)" : "rgba(9, 6, 20, 0.92)";
          ctx.beginPath();
          ctx.arc(mx + shadowOff, my, moonR * 0.96, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Diamond-ring corona sparkle at totality
          if (totality > 0.65) {
            ctx.fillStyle = "#fef08a";
            drawSparkleStar(ctx, mx - moonR * 0.72, my - moonR * 0.68, 5.5 * totality, time * 1.5);
          }

          ctx.restore();
          return;
        }

        case "headless_horseman": {
          const startX = active.dir === 1 ? -68 : bgW + 68;
          const endX = active.dir === 1 ? bgW + 68 : -68;
          const hx = lerp(startX, endX, easeInOutCubic(u));
          const hy = bgH * 0.36 - Math.sin(u * Math.PI) * 34 + Math.sin(time * 10) * 3;
          const fade = verticalFade(hy, bgH) * a;
          if (fade <= 0.01) return;

          // Fiery ember hoof-sparks trailing behind
          for (let i = 0; i < 12; i++) {
            const lagU = clamp(u - i * 0.02, 0, 1);
            const tx = lerp(startX, endX, easeInOutCubic(lagU));
            const ty = bgH * 0.36 - Math.sin(lagU * Math.PI) * 34 + 14 + (i % 3) * 3;
            drawSoftGlow(
              ctx,
              tx,
              ty,
              1.6,
              7,
              i % 2 === 0 ? "#f97316" : "#fde047",
              fade * (1 - i / 12) * 0.85,
            );
          }

          ctx.save();
          ctx.translate(hx, hy);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = fade;

          const sil = isLight ? "#1e1b4b" : "#0b0718";
          const rim = isLight ? "rgba(147, 51, 234, 0.55)" : "rgba(196, 181, 253, 0.65)";
          const gallop = Math.sin(time * 14);

          // Galloping phantom steed silhouette
          ctx.fillStyle = sil;
          ctx.strokeStyle = rim;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(0, 0, 16, 7.5, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Arched horse neck & head
          ctx.beginPath();
          ctx.moveTo(11, -4);
          ctx.quadraticCurveTo(19, -15, 25, -13);
          ctx.lineTo(27, -8);
          ctx.lineTo(19, -4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing horse eye
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(22.5, -11.5, 1.1, 0, Math.PI * 2);
          ctx.fill();

          // Galloping legs
          ctx.strokeStyle = sil;
          ctx.lineWidth = 2.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(10, 4);
          ctx.lineTo(15 + gallop * 6, 16 - Math.abs(gallop) * 4);
          ctx.moveTo(-10, 4);
          ctx.lineTo(-16 - gallop * 6, 16 - Math.abs(gallop) * 4);
          ctx.stroke();

          // Headless rider torso & billowing cape
          ctx.fillStyle = sil;
          ctx.beginPath();
          ctx.moveTo(-4, -6);
          ctx.lineTo(3, -18);
          ctx.lineTo(-5, -18);
          ctx.quadraticCurveTo(-18, -14 + Math.sin(time * 12) * 3, -28, -6);
          ctx.quadraticCurveTo(-15, -4, -4, -6);
          ctx.closePath();
          ctx.fill();

          // Outstretched arm holding blazing flaming jack-o'-lantern!
          ctx.strokeStyle = sil;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(1, -15);
          ctx.lineTo(13, -22);
          ctx.stroke();

          const flicker = 0.8 + 0.2 * Math.sin(time * 16);
          drawMiniJackFace(ctx, 15, -24, 6.2, 5.2, flicker, isLight, fade);

          ctx.restore();
          return;
        }

        case "spectral_dragon_mist": {
          const startX = active.dir === 1 ? -90 : bgW + 90;
          const endX = active.dir === 1 ? bgW + 90 : -90;
          const headX = lerp(startX, endX, easeInOutCubic(u));
          const baseY = bgH * 0.3;

          ctx.save();
          // Undulating luminous serpentine phantom dragon body (14 glowing segments)
          for (let i = 13; i >= 0; i--) {
            const segU = clamp(u - i * 0.018, 0, 1);
            const sx = lerp(startX, endX, easeInOutCubic(segU));
            const sy = baseY + Math.sin(segU * Math.PI * 5.2 + time * 1.4) * 28;
            const fade = verticalFade(sy, bgH) * a;
            if (fade <= 0.01) continue;

            const segR = i === 0 ? 7.5 : lerp(6.8, 2.2, i / 13);
            const col = i % 2 === 0 ? "#34d399" : "#a855f7";
            drawSoftGlow(ctx, sx, sy, segR * 0.72, segR * 2.6, col, fade * 0.62);

            ctx.fillStyle = isLight
              ? `rgba(88, 28, 135, ${(0.58 * fade).toFixed(3)})`
              : `rgba(167, 243, 208, ${(0.52 * fade).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, segR, 0, Math.PI * 2);
            ctx.fill();

            // Tattered spectral wings attached near segment 3
            if (i === 3) {
              const wingBeat = Math.sin(time * 6.5) * 16;
              ctx.save();
              ctx.translate(sx, sy);
              ctx.scale(active.dir, 1);
              ctx.globalAlpha = fade * 0.65;
              ctx.fillStyle = isLight ? "rgba(126, 34, 206, 0.45)" : "rgba(139, 92, 246, 0.48)";
              ctx.strokeStyle = "#5eead4";
              ctx.lineWidth = 1.0;
              ctx.beginPath();
              ctx.moveTo(0, -2);
              ctx.quadraticCurveTo(-12, -26 + wingBeat, -28, -18 + wingBeat);
              ctx.quadraticCurveTo(-18, -6 + wingBeat * 0.5, -14, 2);
              ctx.quadraticCurveTo(-6, -4, 0, -2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          }

          // Horned dragon head & emerald breath glow
          const headY = baseY + Math.sin(u * Math.PI * 5.2 + time * 1.4) * 28;
          const headFade = verticalFade(headY, bgH) * a;
          if (headFade > 0.01) {
            ctx.save();
            ctx.translate(headX, headY);
            ctx.scale(active.dir, 1);
            ctx.globalAlpha = headFade;
            ctx.fillStyle = isLight ? "#4c1d95" : "#a7f3d0";
            ctx.beginPath();
            ctx.moveTo(-4, -5);
            ctx.lineTo(11, -3);
            ctx.lineTo(13, 2);
            ctx.lineTo(-4, 5);
            ctx.closePath();
            ctx.fill();

            // Swept horns
            ctx.strokeStyle = "#5eead4";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-1, -4);
            ctx.lineTo(-9, -12);
            ctx.moveTo(2, -4);
            ctx.lineTo(-4, -11);
            ctx.stroke();

            // Glowing eye
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(5, -1.5, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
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
        case "candy_corn_hop": {
          for (let i = 0; i < 3; i++) {
            const localU = clamp(u * 1.12 - i * 0.06, 0, 1);
            const cx =
              active.dir === 1
                ? lerp(span.left, span.right, localU)
                : lerp(span.right, span.left, localU);
            const hop = Math.abs(Math.sin(localU * Math.PI * 6 + i * 1.1)) * 10;
            const cy = composerTopYAtX(cx, layout) - 6.5 - hop;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.sin(localU * Math.PI * 6 + i) * 0.22);
            ctx.globalAlpha = a;

            // Tri-color candy corn triangle (yellow base, orange mid, white tip)
            ctx.beginPath();
            ctx.moveTo(0, -6.5);
            ctx.lineTo(5.2, 5.5);
            ctx.lineTo(-5.2, 5.5);
            ctx.closePath();
            ctx.clip();

            ctx.fillStyle = "#facc15";
            ctx.fillRect(-6, 1.5, 12, 4.5);
            ctx.fillStyle = "#f97316";
            ctx.fillRect(-6, -2.5, 12, 4.2);
            ctx.fillStyle = "#fffbeb";
            ctx.fillRect(-6, -7, 12, 4.8);
            ctx.restore();
          }
          return;
        }

        case "eyeball_roll": {
          const ex =
            active.dir === 1
              ? lerp(span.left, span.right, easeInOutCubic(u))
              : lerp(span.right, span.left, easeInOutCubic(u));
          const ey = composerTopYAtX(ex, layout) - 6.5;

          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(u * Math.PI * 10 * active.dir);
          ctx.globalAlpha = a;

          // Sclera
          ctx.fillStyle = "#f8fafc";
          ctx.strokeStyle = isLight ? "#cbd5e1" : "#94a3b8";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tiny comic red veins
          ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(-5.2, -1);
          ctx.lineTo(-2.8, -0.5);
          ctx.moveTo(4.8, 2.2);
          ctx.lineTo(2.4, 1.4);
          ctx.stroke();

          // Emerald iris & dilated pupil
          ctx.fillStyle = "#10b981";
          ctx.beginPath();
          ctx.arc(1.2, -0.5, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(1.5, -0.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(0.5, -1.6, 0.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "skull_chatter": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const chatter = Math.abs(Math.sin(time * 18)) * 2.2;
          const y = rimY - 9 + 18 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          const bone = isLight ? "#f5f5f4" : "#fafaf9";
          const outline = isLight ? "#57534e" : "#a8a29e";

          // Chattering lower jaw
          ctx.fillStyle = bone;
          ctx.strokeStyle = outline;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(-4.4, 2.5 + chatter, 8.8, 4.5, 2);
          ctx.fill();
          ctx.stroke();

          // Cranium
          ctx.beginPath();
          ctx.arc(0, -1.5, 7.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Dark eye sockets & nose
          ctx.fillStyle = "#1c1917";
          ctx.beginPath();
          ctx.arc(-2.8, -1.2, 2.0, 0, Math.PI * 2);
          ctx.arc(2.8, -1.2, 2.0, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(0, 0.8);
          ctx.lineTo(-1.1, 2.5);
          ctx.lineTo(1.1, 2.5);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          return;
        }

        case "candle_flicker": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 18 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          const iron = isLight ? "#334155" : "#475569";
          ctx.strokeStyle = iron;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-10, -1);
          ctx.lineTo(10, -1);
          ctx.moveTo(0, -1);
          ctx.lineTo(0, -10);
          ctx.moveTo(-9, -8);
          ctx.quadraticCurveTo(0, -4, 9, -8);
          ctx.stroke();

          const candles = [
            { cx: -9, h: 9 },
            { cx: 0, h: 12 },
            { cx: 9, h: 8.5 },
          ] as const;

          for (let i = 0; i < candles.length; i++) {
            const c = candles[i]!;
            const topY = -8 - c.h;
            ctx.fillStyle = "#fef3c7";
            ctx.fillRect(c.cx - 2.1, topY, 4.2, c.h);

            const flick = 0.82 + 0.18 * Math.sin(time * (10 + i * 2.3));
            drawSoftGlow(ctx, c.cx, topY - 3, 2, 10 * flick, "#fbbf24", a * 0.72);
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.ellipse(c.cx, topY - 3, 1.5, 3.2 * flick, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
          return;
        }

        case "potion_bubble": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 16 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          drawSoftGlow(ctx, 0, -7, 4, 15, "#10b981", a * 0.55);

          // Round emerald glass flask
          ctx.fillStyle = isLight ? "rgba(16, 185, 129, 0.82)" : "rgba(52, 211, 153, 0.86)";
          ctx.strokeStyle = isLight ? "#047857" : "#a7f3d0";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(0, -6.5, 6.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Bottle neck & cork
          ctx.fillStyle = "rgba(226, 232, 240, 0.7)";
          ctx.fillRect(-2.4, -16, 4.8, 4.5);
          ctx.fillStyle = "#92400e";
          ctx.fillRect(-2.0, -18.5, 4.0, 2.8);

          // Rising glowing bubbles
          for (let i = 0; i < 4; i++) {
            const frac = (u * 2.4 + i * 0.25) % 1;
            const bx = Math.sin(time * 4 + i * 1.7) * 5.5;
            const by = -18 - frac * 20;
            const ba = a * smoothstep(0, 0.18, frac) * smoothstep(1, 0.6, frac);
            ctx.strokeStyle = "#a7f3d0";
            ctx.globalAlpha = ba;
            ctx.beginPath();
            ctx.arc(bx, by, 1.4 + (i % 2) * 0.7, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.restore();
          return;
        }

        case "black_cat_prowl": {
          const cx =
            active.dir === 1
              ? lerp(span.left, span.right, easeInOutCubic(u))
              : lerp(span.right, span.left, easeInOutCubic(u));
          const cy = composerTopYAtX(cx, layout);
          const step = Math.sin(time * 10) * 2.4;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const sil = isLight ? "#1e1b2e" : "#0d0a18";
          const rim = isLight ? "rgba(126, 34, 206, 0.45)" : "rgba(196, 181, 253, 0.55)";

          // Curled tail
          ctx.strokeStyle = sil;
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-8, -7);
          ctx.bezierCurveTo(-15, -10, -16, -18, -11, -20 + Math.sin(time * 4) * 1.5);
          ctx.stroke();

          // Prowling legs
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(-5, -5);
          ctx.lineTo(-5 + step, 0);
          ctx.moveTo(5, -5);
          ctx.lineTo(5 - step, 0);
          ctx.stroke();

          // Arched feline back
          ctx.fillStyle = sil;
          ctx.strokeStyle = rim;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-9, -6);
          ctx.quadraticCurveTo(0, -14.5, 8, -7);
          ctx.quadraticCurveTo(0, -4.5, -9, -6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Head, pointed ears & glowing amber eye
          ctx.beginPath();
          ctx.arc(9.5, -9.2, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(6.8, -11.8);
          ctx.lineTo(7.4, -15.8);
          ctx.lineTo(9.8, -12.6);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(11.2, -9.6, 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "skeleton_hand": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 20 * (1 - pop);
          const wave = Math.sin(time * 6.5) * 0.18;
          ctx.translate(x, y);
          ctx.rotate(wave);
          ctx.globalAlpha = a;

          const bone = isLight ? "#e7e5e4" : "#fafaf9";
          const stroke = isLight ? "#57534e" : "#a8a29e";

          // Wrist & palm bones
          ctx.fillStyle = bone;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.roundRect(-4.5, -10, 9, 10, 3);
          ctx.fill();
          ctx.stroke();

          // 4 articulated bony fingers + thumb waving
          ctx.strokeStyle = bone;
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          const fingers = [
            { bx: -3.5, tx: -6.5, ty: -18 },
            { bx: -1.2, tx: -1.8, ty: -21 },
            { bx: 1.2, tx: 2.0, ty: -20 },
            { bx: 3.5, tx: 6.2, ty: -17 },
          ] as const;
          for (let i = 0; i < fingers.length; i++) {
            const f = fingers[i]!;
            const flex = Math.sin(time * 8 + i * 0.9) * 1.6;
            ctx.beginPath();
            ctx.moveTo(f.bx, -9.5);
            ctx.lineTo(f.tx + flex, f.ty);
            ctx.stroke();
          }
          // Thumb
          ctx.beginPath();
          ctx.moveTo(-4.5, -5);
          ctx.lineTo(-9.5, -9.5);
          ctx.stroke();

          ctx.restore();
          return;
        }

        case "mummy_shuffle": {
          const mx =
            active.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const my = composerTopYAtX(mx, layout);
          const waddle = Math.sin(time * 9) * 0.12;

          ctx.save();
          ctx.translate(mx, my);
          ctx.scale(active.dir, 1);
          ctx.rotate(waddle);
          ctx.globalAlpha = a;

          const wrap = isLight ? "#e7e5e4" : "#f5f5f4";
          const line = isLight ? "#78716c" : "#a8a29e";

          // Trailing loose bandage ribbon
          ctx.strokeStyle = wrap;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-4, -10);
          ctx.quadraticCurveTo(-11, -11 + Math.sin(time * 7) * 3, -16, -7);
          ctx.stroke();

          // Bandaged body & outstretched arms
          ctx.fillStyle = wrap;
          ctx.strokeStyle = line;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.roundRect(-4.5, -14, 9, 14, 2);
          ctx.fill();
          ctx.stroke();

          // Outstretched shuffling arm
          ctx.fillRect(3.5, -12, 7.5, 2.8);

          // Bandaged head
          ctx.beginPath();
          ctx.arc(0, -17.5, 4.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Wrap lines
          ctx.beginPath();
          ctx.moveTo(-4.5, -10);
          ctx.lineTo(4.5, -8.5);
          ctx.moveTo(-4.5, -6);
          ctx.lineTo(4.5, -4.5);
          ctx.stroke();

          // Glowing amber eyes peeking through dark slit
          ctx.fillStyle = "#1c1917";
          ctx.fillRect(0.2, -18.8, 4.2, 2.2);
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(1.4, -17.7, 0.75, 0, Math.PI * 2);
          ctx.arc(3.4, -17.7, 0.75, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "tombstone_rise": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 20 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Crooked mossy stone slab
          ctx.save();
          ctx.rotate(-0.08);
          ctx.fillStyle = isLight ? "#64748b" : "#475569";
          ctx.strokeStyle = isLight ? "#334155" : "#94a3b8";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-8.5, 0);
          ctx.lineTo(-8.5, -14);
          ctx.arc(0, -14, 8.5, Math.PI, 0, false);
          ctx.lineTo(8.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Engraved cross
          ctx.strokeStyle = isLight ? "#cbd5e1" : "#e2e8f0";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(0, -8);
          ctx.moveTo(-3.2, -13);
          ctx.lineTo(3.2, -13);
          ctx.stroke();
          ctx.restore();

          // Tiny friendly ghost wisp floating out
          const wispU = smoothstep(0.22, 0.9, u);
          if (wispU > 0.02) {
            const wy = -16 - wispU * 18;
            const wx = Math.sin(time * 4.5) * 4.5;
            const wa = a * smoothstep(0, 0.2, wispU) * smoothstep(1, 0.75, wispU);
            drawSoftGlow(ctx, wx, wy, 3, 10, "#e9d5ff", wa * 0.7);
            ctx.fillStyle = "#f8fafc";
            ctx.globalAlpha = wa;
            ctx.beginPath();
            ctx.arc(wx, wy, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
          return;
        }

        case "raven_perch": {
          const landU = smoothstep(0, 0.2, u);
          const leaveU = smoothstep(0.82, 1, u);
          const rx = lerp(x - active.dir * 38, x, landU) + active.dir * leaveU * 42;
          const ry = rimY - (1 - landU) * 24 - leaveU * 28;
          const cawing = u > 0.34 && u < 0.72 && Math.sin(time * 6) > 0.2;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a;

          const body = isLight ? "#1e1b4b" : "#0f172a";
          const sheen = isLight ? "rgba(126, 34, 206, 0.55)" : "rgba(167, 139, 250, 0.62)";

          // Legs
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-1, -4);
          ctx.lineTo(-1, 0);
          ctx.moveTo(2, -4);
          ctx.lineTo(2, 0);
          ctx.stroke();

          // Glossy raven body & tail
          ctx.fillStyle = body;
          ctx.strokeStyle = sheen;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-6, -6);
          ctx.lineTo(-14, -2);
          ctx.lineTo(-12, -8);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.ellipse(0, -8, 7.2, 4.6, -0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Head & sharp beak
          ctx.beginPath();
          ctx.arc(6.2, -12.6, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#334155";
          ctx.beginPath();
          ctx.moveTo(9.2, -13.6);
          ctx.lineTo(14.5, -12.4 - (cawing ? 1.2 : 0));
          ctx.lineTo(9.2, -11.4 + (cawing ? 1.0 : 0));
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(7.4, -13.0, 0.75, 0, Math.PI * 2);
          ctx.fill();

          if (cawing) {
            drawMusicNote(
              ctx,
              15 + Math.sin(time * 4) * 3,
              -17 - (time % 1) * 10,
              0.78,
              false,
              isLight ? "#7e22ce" : "#d8b4fe",
              a * 0.88,
            );
          }

          ctx.restore();
          return;
        }

        case "jack_bounce": {
          const jx =
            active.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const bounce = Math.abs(Math.sin(u * Math.PI * 5)) * 14;
          const jy = composerTopYAtX(jx, layout) - 6.8 - bounce;
          const flicker = 0.82 + 0.18 * Math.sin(time * 12);

          ctx.save();
          ctx.globalAlpha = a;
          drawMiniJackFace(ctx, jx, jy, 7.6, 6.2, flicker, isLight, a);
          ctx.restore();
          return;
        }

        case "crystal_ball_glow": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 22 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          // Ornate brass pedestal
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.beginPath();
          ctx.moveTo(-7.5, 0);
          ctx.lineTo(-5, -4.5);
          ctx.lineTo(5, -4.5);
          ctx.lineTo(7.5, 0);
          ctx.closePath();
          ctx.fill();

          // Mystic glowing crystal orb
          const pulse = 0.85 + 0.15 * Math.sin(time * 4.5);
          drawSoftGlow(ctx, 0, -13, 6, 20 * pulse, "#a855f7", a * 0.65);

          const orbGrad = ctx.createRadialGradient(-3, -16, 1, 0, -13, 9.5);
          orbGrad.addColorStop(0, "#f5d0fe");
          orbGrad.addColorStop(0.5, isLight ? "#9333ea" : "#a855f7");
          orbGrad.addColorStop(1, "#3b0764");
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(0, -13, 9.2, 0, Math.PI * 2);
          ctx.fill();

          // Swirling inner nebula & orbiting arcane sparkles
          ctx.strokeStyle = "rgba(254, 240, 138, 0.72)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(0, -13, 5.2, time * 2.2, time * 2.2 + Math.PI * 1.1);
          ctx.stroke();

          for (let i = 0; i < 3; i++) {
            const ang = time * 2.4 + (i * Math.PI * 2) / 3;
            ctx.fillStyle = i === 0 ? "#fde047" : "#e9d5ff";
            drawSparkleStar(ctx, Math.cos(ang) * 14, -13 + Math.sin(ang) * 6, 2.6, time * 2 + i);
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
