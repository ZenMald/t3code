import {
  clamp,
  composerTopYAtX,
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
import {
  drawMeteorStreak,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type SummerBonusEventId =
  | "beach_ball_bounce"
  | "popsicle_drift"
  | "starfish_wiggle"
  | "shell_glint"
  | "sunglasses_flash"
  | "sandcastle_rise"
  | "tropical_fish_jump"
  | "ice_cream_cone"
  | "flamingo_float"
  | "pelican_glide"
  | "tiki_lantern"
  | "paper_boat_sail"
  | "jellyfish_pulse"
  | "palm_coconut_drop"
  | "parasail_drift"
  | "manta_ray_glide"
  | "lighthouse_beam"
  | "sea_turtle_swim"
  | "shooting_perseid"
  | "pirate_ship_horizon"
  | "coral_firefly_tide"
  | "solar_halo_parhelion"
  | "tropical_aurora_reef";

export const SUMMER_BONUS_EVENTS: readonly WeightedEventEntry<SummerBonusEventId>[] = [
  { id: "beach_ball_bounce", rarity: "common" },
  { id: "popsicle_drift", rarity: "common" },
  { id: "starfish_wiggle", rarity: "common" },
  { id: "shell_glint", rarity: "common" },
  { id: "sunglasses_flash", rarity: "common" },
  { id: "sandcastle_rise", rarity: "common" },
  { id: "tropical_fish_jump", rarity: "common" },
  { id: "ice_cream_cone", rarity: "uncommon" },
  { id: "flamingo_float", rarity: "uncommon" },
  { id: "pelican_glide", rarity: "uncommon" },
  { id: "tiki_lantern", rarity: "uncommon" },
  { id: "paper_boat_sail", rarity: "uncommon" },
  { id: "jellyfish_pulse", rarity: "uncommon" },
  { id: "palm_coconut_drop", rarity: "uncommon" },
  { id: "parasail_drift", rarity: "uncommon" },
  { id: "manta_ray_glide", rarity: "rare" },
  { id: "lighthouse_beam", rarity: "rare" },
  { id: "sea_turtle_swim", rarity: "rare" },
  { id: "shooting_perseid", rarity: "rare" },
  { id: "pirate_ship_horizon", rarity: "rare" },
  { id: "coral_firefly_tide", rarity: "rare" },
  { id: "solar_halo_parhelion", rarity: "mythic" },
  { id: "tropical_aurora_reef", rarity: "mythic" },
] as const;

interface ActiveSummerBonus {
  readonly id: SummerBonusEventId;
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

function drawNeonFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  scale: number,
  bodyCol: string,
  finCol: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Forked tail
  ctx.fillStyle = finCol;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(-9.5, -3.6);
  ctx.lineTo(-7.6, 0);
  ctx.lineTo(-9.5, 3.6);
  ctx.closePath();
  ctx.fill();

  // Sleek body
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(2.8, -0.6, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createSummerBonusPack(): ThemeEventPack<SummerBonusEventId> {
  let active: ActiveSummerBonus | null = null;

  const durations: Readonly<Record<SummerBonusEventId, number>> = {
    beach_ball_bounce: 7.4,
    popsicle_drift: 8.2,
    starfish_wiggle: 7.0,
    shell_glint: 7.6,
    sunglasses_flash: 7.2,
    sandcastle_rise: 8.2,
    tropical_fish_jump: 3.4,
    ice_cream_cone: 7.6,
    flamingo_float: 10.4,
    pelican_glide: 9.2,
    tiki_lantern: 9.0,
    paper_boat_sail: 10.6,
    jellyfish_pulse: 9.6,
    palm_coconut_drop: 4.8,
    parasail_drift: 11.2,
    manta_ray_glide: 10.4,
    lighthouse_beam: 10.2,
    sea_turtle_swim: 10.8,
    shooting_perseid: 5.8,
    pirate_ship_horizon: 12.0,
    coral_firefly_tide: 9.6,
    solar_halo_parhelion: 11.8,
    tropical_aurora_reef: 12.6,
  };

  return {
    entries: SUMMER_BONUS_EVENTS,

    isActive() {
      return active !== null;
    },

    clear() {
      active = null;
    },

    launch(id, layout) {
      const margin = pickMarginAnchorX(layout);
      const span = getCapFlatSpan(layout, 28);
      const capX = span.left + span.span * (0.2 + Math.random() * 0.6);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const anchorY = layout.bgH * (0.24 + Math.random() * 0.28);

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
      const dt = Math.min(state.dtSeconds, 0.1) * state.tuning.speed;
      active.progress += dt / active.duration;
      if (active.progress >= 1) {
        active = null;
      }
    },

    drawBg(ctx, state) {
      if (!active || state.reducedMotion) return;
      const { layout, isLight, time, alphaBoost } = state;
      const { bgW, bgH } = layout;
      const u = clamp(active.progress, 0, 1);
      const env = eventEnvelope(u);
      const a = clamp(env * alphaBoost, 0, 1);
      if (a <= 0.01) return;

      const waveYAtX = (px: number): number => {
        const uw = clamp(px / Math.max(1, bgW), 0, 1);
        return (
          bgH -
          21 -
          Math.sin(uw * Math.PI * 5 + time * 0.94) * 2.8 -
          Math.cos(uw * Math.PI * 2) * 2.2
        );
      };

      switch (active.id) {
        case "popsicle_drift": {
          const x = active.anchorX + Math.sin(time * 1.8 + active.seed) * 6;
          const y = lerp(bgH - 18, bgH * 0.28, easeInOutCubic(u)) + Math.cos(time * 2.2) * 4;
          const vFade = verticalFade(y, bgH);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.sin(time * 2.2 + active.seed) * 0.16);
          ctx.globalAlpha = a * vFade * 0.94;

          // Wooden popsicle stick
          ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
          ctx.beginPath();
          ctx.roundRect(-2.2, 6, 4.4, 11, 1.8);
          ctx.fill();

          // Tri-color pastel summer ice pop
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-7.5, -13, 15, 20.5, [7.5, 7.5, 2, 2]);
          ctx.clip();
          ctx.fillStyle = isLight ? "#fb7185" : "#fda4af";
          ctx.fillRect(-8, -13, 16, 7.2);
          ctx.fillStyle = isLight ? "#fbbf24" : "#fde047";
          ctx.fillRect(-8, -5.8, 16, 6.8);
          ctx.fillStyle = isLight ? "#34d399" : "#6ee7b7";
          ctx.fillRect(-8, 1, 16, 7);
          ctx.restore();

          // Frosty highlight
          ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
          ctx.beginPath();
          ctx.roundRect(-4.5, -9.5, 2.2, 13, 1.1);
          ctx.fill();

          // Tiny melting droplet
          const dripU = (time * 0.9) % 1;
          ctx.fillStyle = isLight ? "#34d399" : "#6ee7b7";
          ctx.globalAlpha = a * vFade * (1 - dripU) * 0.8;
          ctx.beginPath();
          ctx.arc(4.8, 7.5 + dripU * 9, 1.35 * (1 - dripU * 0.4), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "tropical_fish_jump": {
          const span = clamp(active.marginW * 0.52, 34, 68);
          const x0 = active.anchorX - active.dir * span * 0.5;
          const x1 = active.anchorX + active.dir * span * 0.5;
          const fx = lerp(x0, x1, u);
          const baseY = waveYAtX(fx);
          const peakH = 34;
          const fy = baseY - 4 * peakH * u * (1 - u);
          const dx = x1 - x0;
          const dy = -4 * peakH * (1 - 2 * u);
          const ang = Math.atan2(dy, dx);

          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang);
          if (active.dir < 0) ctx.scale(1, -1);
          ctx.globalAlpha = a * 0.96;

          // Bright clownfish orange body + white bands + dark trim
          ctx.fillStyle = isLight ? "#ea580c" : "#fb923c";
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.5, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();

          // Tail & dorsal fin
          ctx.beginPath();
          ctx.moveTo(-6.5, 0);
          ctx.lineTo(-12.5, -4.5);
          ctx.lineTo(-10.5, 0);
          ctx.lineTo(-12.5, 4.5);
          ctx.closePath();
          ctx.fill();

          // Crisp white stripes
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(1.5, -4.0);
          ctx.lineTo(1.5, 4.0);
          ctx.moveTo(-3.2, -3.4);
          ctx.lineTo(-3.2, 3.4);
          ctx.stroke();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(4.4, -1.0, 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Tiny splash droplets on exit/entry
          for (const edge of [0.08, 0.92] as const) {
            const du = u - edge;
            if (du > 0 && du < 0.25) {
              const p = du / 0.25;
              const sx = edge < 0.5 ? x0 : x1;
              ctx.save();
              ctx.fillStyle = isLight ? "#0ea5e9" : "#bae6fd";
              ctx.globalAlpha = a * (1 - p) * 0.85;
              for (let k = -2; k <= 2; k++) {
                ctx.beginPath();
                ctx.arc(
                  sx + k * 4 * p,
                  baseY - Math.sin(p * Math.PI) * 12 + Math.abs(k) * 2,
                  1.3,
                  0,
                  Math.PI * 2,
                );
                ctx.fill();
              }
              ctx.restore();
            }
          }
          return;
        }

        case "flamingo_float": {
          const startX = active.dir === 1 ? -28 : bgW + 28;
          const endX = active.dir === 1 ? bgW + 28 : -28;
          const fx = lerp(startX, endX, u);
          const fy = waveYAtX(fx) - 2;
          const bob = Math.sin(time * 2.6 + active.seed) * 0.1;

          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(bob);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.96;

          const pink = isLight ? "#ec4899" : "#f472b6";
          const hiPink = isLight ? "#f9a8d4" : "#fbcfe8";

          // Soft water ripple underneath
          ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.65)" : "rgba(186, 230, 253, 0.5)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 3.2, 12.5, 2.2, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Inflatable ring body
          ctx.fillStyle = pink;
          ctx.beginPath();
          ctx.ellipse(0, 0, 11.5, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Inner ring cutout sheen
          ctx.fillStyle = isLight ? "#0ea5e9" : "#0284c7";
          ctx.beginPath();
          ctx.ellipse(-0.5, -0.5, 4.6, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Curved inflatable neck & head
          ctx.strokeStyle = pink;
          ctx.lineWidth = 3.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(6.5, -1);
          ctx.bezierCurveTo(10, -7, 5, -13, 9.5, -14.5);
          ctx.stroke();

          ctx.fillStyle = pink;
          ctx.beginPath();
          ctx.arc(9.8, -14.5, 2.7, 0, Math.PI * 2);
          ctx.fill();

          // Characteristic hooked dark-tipped beak
          ctx.fillStyle = "#18181b";
          ctx.beginPath();
          ctx.moveTo(12, -14.8);
          ctx.quadraticCurveTo(15.2, -14.2, 14.2, -11.4);
          ctx.lineTo(11.6, -13.2);
          ctx.closePath();
          ctx.fill();

          // Glossy vinyl highlight
          ctx.fillStyle = hiPink;
          ctx.beginPath();
          ctx.ellipse(-5.5, -1.6, 3.5, 1.2, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "pelican_glide": {
          const startX = active.dir === 1 ? -32 : bgW + 32;
          const endX = active.dir === 1 ? bgW + 32 : -32;
          const px = lerp(startX, endX, u);
          const py = bgH - 44 - Math.sin(u * Math.PI) * 16 + Math.sin(u * Math.PI * 4) * 5;
          const vFade = verticalFade(py, bgH);
          const flap = Math.sin(time * 4.5) * 6;

          ctx.save();
          ctx.translate(px, py);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * vFade * 0.94;

          const bodyCol = isLight ? "#f8fafc" : "#e2e8f0";
          const wingTip = isLight ? "#475569" : "#94a3b8";

          // Back sweeping wing
          ctx.fillStyle = wingTip;
          ctx.beginPath();
          ctx.moveTo(-2, -1);
          ctx.quadraticCurveTo(-8, -12 + flap * 0.6, -18, -7 + flap);
          ctx.quadraticCurveTo(-9, -3, -2, 1);
          ctx.closePath();
          ctx.fill();

          // Body & head
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.ellipse(0, 0, 9.5, 4.2, -0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(8.5, -2.5, 3.2, 0, Math.PI * 2);
          ctx.fill();

          // Long golden pelican bill & throat pouch
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(11, -3.4);
          ctx.lineTo(20.5, -2.4);
          ctx.quadraticCurveTo(16, 2.2, 10.5, -0.5);
          ctx.closePath();
          ctx.fill();

          // Front gliding wing
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.quadraticCurveTo(-5, -14 + flap, -17, -9 + flap * 1.2);
          ctx.quadraticCurveTo(-8, -1, 0, 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(9.4, -3.0, 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "tiki_lantern": {
          const lx = active.anchorX;
          const rise = easeOutCubic(smoothstep(0, 0.2, u)) * (1 - smoothstep(0.82, 1, u));
          const ly = clamp(bgH * 0.42, 58, bgH - 64) + Math.sin(time * 1.6) * 4;
          const vFade = verticalFade(ly, bgH);
          const flicker = 0.84 + 0.16 * Math.sin(time * 9.5 + active.seed);

          // Warm golden candle glow
          drawSoftGlow(ctx, lx, ly, 7, 34, "#fbbf24", a * vFade * rise * flicker * 0.65);

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(Math.sin(time * 1.3 + active.seed) * 0.08);
          ctx.globalAlpha = a * vFade * rise * 0.95;

          // Hanging cord
          ctx.strokeStyle = isLight ? "#92400e" : "#d97706";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(0, -28);
          ctx.stroke();

          // Woven bamboo lantern cage
          ctx.fillStyle = isLight ? "rgba(254, 243, 199, 0.85)" : "rgba(254, 240, 138, 0.82)";
          ctx.beginPath();
          ctx.ellipse(0, 0, 8.5, 11.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isLight ? "#92400e" : "#b45309";
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Bamboo ribs
          for (const rx of [-4.2, 0, 4.2] as const) {
            ctx.beginPath();
            ctx.moveTo(rx, -10.5);
            ctx.quadraticCurveTo(rx * 1.3, 0, rx, 10.5);
            ctx.stroke();
          }

          // Top & bottom caps
          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.fillRect(-5.5, -12.5, 11, 2.4);
          ctx.fillRect(-5, 10.2, 10, 2.2);

          // Inner warm flame
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.moveTo(0, -5.5 * flicker);
          ctx.quadraticCurveTo(3.2, 0, 0, 3.2);
          ctx.quadraticCurveTo(-3.2, 0, 0, -5.5 * flicker);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "paper_boat_sail": {
          const startX = active.dir === 1 ? -24 : bgW + 24;
          const endX = active.dir === 1 ? bgW + 24 : -24;
          const bx = lerp(startX, endX, u);
          const by = waveYAtX(bx) + 1;
          const bob = Math.sin(time * 3.1 + active.seed) * 0.12;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(bob);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.95;

          // Subtle wake line
          ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.72)" : "rgba(186, 230, 253, 0.52)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-12, 2.5);
          ctx.lineTo(-24, 3.2);
          ctx.stroke();

          // Crisp folded white origami paper boat
          ctx.fillStyle = isLight ? "#ffffff" : "#f8fafc";
          ctx.strokeStyle = isLight ? "rgba(100, 116, 139, 0.45)" : "rgba(148, 163, 184, 0.5)";
          ctx.lineWidth = 0.8;

          // Center peak
          ctx.beginPath();
          ctx.moveTo(-5, -1);
          ctx.lineTo(0, -11.5);
          ctx.lineTo(5, -1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Hull folds
          ctx.fillStyle = isLight ? "#f1f5f9" : "#e2e8f0";
          ctx.beginPath();
          ctx.moveTo(-12, -2.5);
          ctx.lineTo(12, -2.5);
          ctx.lineTo(8, 2.5);
          ctx.lineTo(-8, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "jellyfish_pulse": {
          const pulse = Math.sin(time * 3.2 + active.seed);
          const jx = active.anchorX + Math.sin(u * Math.PI * 2.5) * 12;
          const jy = lerp(bgH - 12, bgH * 0.22, u) - pulse * 4;
          const vFade = verticalFade(jy, bgH);
          const bellW = 9.5 + pulse * 1.8;
          const bellH = 7.5 - pulse * 1.1;
          const glowCol = isLight ? "#ec4899" : "#22d3ee";

          drawSoftGlow(ctx, jx, jy, 5, 22, glowCol, a * vFade * 0.42);

          ctx.save();
          ctx.translate(jx, jy);
          ctx.globalAlpha = a * vFade * 0.88;

          // Trailing ribbon tentacles
          ctx.strokeStyle = isLight ? "rgba(236, 72, 153, 0.65)" : "rgba(103, 232, 249, 0.72)";
          ctx.lineWidth = 1.05;
          ctx.lineCap = "round";
          for (let i = -2; i <= 2; i++) {
            const tx = i * 3.1;
            const len = 14 + (2 - Math.abs(i)) * 4;
            ctx.beginPath();
            ctx.moveTo(tx, 1);
            ctx.bezierCurveTo(
              tx + Math.sin(time * 4 + i) * 4,
              len * 0.4,
              tx - Math.sin(time * 4 + i + 1) * 4,
              len * 0.75,
              tx + Math.sin(time * 3 + i) * 3,
              len,
            );
            ctx.stroke();
          }

          // Translucent glowing bell dome
          ctx.fillStyle = isLight ? "rgba(244, 114, 182, 0.42)" : "rgba(103, 232, 249, 0.42)";
          ctx.strokeStyle = isLight ? "#db2777" : "#a5f3fc";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(0, 0, bellW, bellH, 0, Math.PI, Math.PI * 2);
          ctx.quadraticCurveTo(0, 2.2, -bellW, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "palm_coconut_drop": {
          const cx = active.anchorX;
          const waterY = waveYAtX(cx);
          const impactT = 0.56;

          if (u < impactT) {
            const fu = u / impactT;
            const cy = lerp(bgH * 0.14, waterY, fu * fu);
            const vFade = verticalFade(cy, bgH);
            ctx.save();
            ctx.translate(cx + Math.sin(fu * Math.PI) * 8 * active.dir, cy);
            ctx.rotate(fu * Math.PI * 4 * active.dir);
            ctx.globalAlpha = a * vFade * 0.96;

            ctx.fillStyle = isLight ? "#78350f" : "#92400e";
            ctx.beginPath();
            ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
            ctx.fill();
            // 3 coconut dimples
            ctx.fillStyle = "#451a03";
            ctx.beginPath();
            ctx.arc(-1.6, -1.4, 0.85, 0, Math.PI * 2);
            ctx.arc(1.5, -1.4, 0.85, 0, Math.PI * 2);
            ctx.arc(0, 0.8, 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            // Playful splash burst & bobbing coconut
            const su = (u - impactT) / (1 - impactT);
            ctx.save();
            ctx.fillStyle = isLight ? "#0284c7" : "#bae6fd";
            ctx.globalAlpha = a * (1 - su) * 0.9;
            for (let i = 0; i < 8; i++) {
              const ang = -Math.PI * (0.12 + (i / 7) * 0.76);
              const dist = su * 24;
              const dx = cx + Math.cos(ang) * dist;
              const dy = waterY + Math.sin(ang) * dist + su * su * 14;
              ctx.beginPath();
              ctx.arc(dx, dy, 1.5 * (1 - su * 0.4), 0, Math.PI * 2);
              ctx.fill();
            }
            // Expanding water ring
            ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.85)" : "rgba(186, 230, 253, 0.8)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(cx, waterY + 1, 6 + su * 22, 2 + su * 5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        case "parasail_drift": {
          const startX = active.dir === 1 ? -32 : bgW + 32;
          const endX = active.dir === 1 ? bgW + 32 : -32;
          const px = lerp(startX, endX, u);
          const py = bgH * 0.24 + Math.sin(u * Math.PI * 2) * 10;
          const vFade = verticalFade(py, bgH);
          const sway = Math.sin(time * 1.4 + active.seed) * 0.08;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(sway);
          ctx.globalAlpha = a * vFade * 0.94;

          // Striped rainbow parasail canopy
          const cols = ["#f43f5e", "#fbbf24", "#22d3ee", "#a855f7", "#fb923c"] as const;
          for (let i = 0; i < 5; i++) {
            const a0 = Math.PI + (i / 5) * Math.PI;
            const a1 = Math.PI + ((i + 1) / 5) * Math.PI;
            ctx.fillStyle = cols[i] ?? "#fbbf24";
            ctx.beginPath();
            ctx.moveTo(0, 2);
            ctx.arc(0, 2, 16, a0, a1);
            ctx.closePath();
            ctx.fill();
          }

          // Suspension lines & tiny rider silhouette
          ctx.strokeStyle = isLight ? "rgba(71, 85, 105, 0.65)" : "rgba(226, 232, 240, 0.65)";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(-13, 2);
          ctx.lineTo(-1, 17);
          ctx.moveTo(13, 2);
          ctx.lineTo(1, 17);
          ctx.moveTo(-5, 2);
          ctx.lineTo(0, 17);
          ctx.moveTo(5, 2);
          ctx.lineTo(0, 17);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#1e293b" : "#f8fafc";
          ctx.beginPath();
          ctx.arc(0, 16.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-1.4, 18.2, 2.8, 3.8);
          ctx.restore();
          return;
        }

        case "manta_ray_glide": {
          const startX = active.dir === 1 ? -34 : bgW + 34;
          const endX = active.dir === 1 ? bgW + 34 : -34;
          const mx = lerp(startX, endX, u);
          const my = bgH - 42 + Math.sin(u * Math.PI * 2.5) * 14;
          const vFade = verticalFade(my, bgH);
          const wingWave = Math.sin(time * 3.8) * 4.2;

          drawSoftGlow(ctx, mx, my, 4, 20, isLight ? "#0284c7" : "#38bdf8", a * vFade * 0.28);

          ctx.save();
          ctx.translate(mx, my);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * vFade * 0.9;

          // Long whip tail
          ctx.strokeStyle = isLight ? "#0e7490" : "#38bdf8";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.quadraticCurveTo(-18, Math.sin(time * 4) * 3, -26, Math.sin(time * 4 + 1) * 4);
          ctx.stroke();

          // Graceful sweeping diamond wings
          ctx.fillStyle = isLight ? "#0e7490" : "#0284c7";
          ctx.beginPath();
          ctx.moveTo(11, 0);
          ctx.quadraticCurveTo(3, -5, -4, -14 + wingWave);
          ctx.quadraticCurveTo(-7, -4, -10, 0);
          ctx.quadraticCurveTo(-7, 4, -4, 14 - wingWave);
          ctx.quadraticCurveTo(3, 5, 11, 0);
          ctx.closePath();
          ctx.fill();

          // Subtle pale dorsal spots
          ctx.fillStyle = isLight ? "rgba(224, 242, 254, 0.72)" : "rgba(186, 230, 253, 0.72)";
          for (const [sx, sy] of [
            [2, -3],
            [2, 3],
            [-2, -5],
            [-2, 5],
          ] as const) {
            ctx.beginPath();
            ctx.arc(sx, sy, 1.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "lighthouse_beam": {
          const rise = easeOutCubic(smoothstep(0, 0.18, u)) * (1 - smoothstep(0.84, 1, u));
          const lx = active.anchorX;
          const baseY = bgH - 8;
          const topY = baseY - 46 * rise;
          const vFade = verticalFade(topY, bgH);
          const sweep = Math.sin(time * 1.45 + active.seed) * 0.65;
          const beamDir = active.side === "left" ? 1 : -1;

          // Warm rotating golden light beam cone
          if (rise > 0.5) {
            ctx.save();
            ctx.translate(lx, topY + 4);
            ctx.rotate(sweep * 0.35);
            const beamLen = clamp(bgW * 0.24, 85, 170);
            const grad = ctx.createLinearGradient(0, 0, beamDir * beamLen, 0);
            grad.addColorStop(
              0,
              isLight ? "rgba(251, 191, 36, 0.52)" : "rgba(254, 240, 138, 0.56)",
            );
            grad.addColorStop(1, "rgba(254, 240, 138, 0)");
            ctx.fillStyle = grad;
            ctx.globalAlpha = a * vFade * rise;
            ctx.beginPath();
            ctx.moveTo(0, -2.5);
            ctx.lineTo(beamDir * beamLen, -24);
            ctx.lineTo(beamDir * beamLen, 24);
            ctx.lineTo(0, 2.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            drawSoftGlow(ctx, lx, topY + 4, 3, 14, "#fef08a", a * vFade * rise * 0.85);
          }

          // Red-and-white striped lighthouse tower
          ctx.save();
          ctx.globalAlpha = a * vFade * rise * 0.95;
          const h = baseY - topY;
          ctx.beginPath();
          ctx.moveTo(lx - 7, baseY);
          ctx.lineTo(lx - 4.2, topY + 7);
          ctx.lineTo(lx + 4.2, topY + 7);
          ctx.lineTo(lx + 7, baseY);
          ctx.closePath();
          ctx.fillStyle = "#f8fafc";
          ctx.fill();

          ctx.save();
          ctx.clip();
          ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
          ctx.fillRect(lx - 8, topY + h * 0.28, 16, h * 0.2);
          ctx.fillRect(lx - 8, topY + h * 0.66, 16, h * 0.2);
          ctx.restore();

          // Lantern room & red roof dome
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(lx - 3.6, topY + 2, 7.2, 5);
          ctx.fillStyle = isLight ? "#b91c1c" : "#ef4444";
          ctx.beginPath();
          ctx.moveTo(lx - 4.8, topY + 2);
          ctx.lineTo(lx, topY - 3.5);
          ctx.lineTo(lx + 4.8, topY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }

        case "sea_turtle_swim": {
          const startX = active.dir === 1 ? -26 : bgW + 26;
          const endX = active.dir === 1 ? bgW + 26 : -26;
          const tx = lerp(startX, endX, u);
          const ty = bgH - 32 + Math.sin(u * Math.PI * 3) * 8;
          const vFade = verticalFade(ty, bgH);
          const stroke = Math.sin(time * 4.2);

          ctx.save();
          ctx.translate(tx, ty);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * vFade * 0.94;

          const skin = isLight ? "#15803d" : "#4ade80";
          const shell = isLight ? "#166534" : "#16a34a";

          // Front paddling flippers
          ctx.fillStyle = skin;
          ctx.save();
          ctx.translate(3, 1.5);
          ctx.rotate(0.45 + stroke * 0.55);
          ctx.beginPath();
          ctx.ellipse(0, 4.5, 2.2, 5.8, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Rear flipper
          ctx.beginPath();
          ctx.ellipse(-7.5, 2.4, 3.2, 1.5, 0.2, 0, Math.PI * 2);
          ctx.fill();

          // Head
          ctx.beginPath();
          ctx.ellipse(9.5, -0.8, 3.4, 2.4, -0.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(10.8, -1.4, 0.7, 0, Math.PI * 2);
          ctx.fill();

          // Domed emerald mosaic shell
          ctx.fillStyle = shell;
          ctx.beginPath();
          ctx.ellipse(0, -1, 8.2, 5.2, 0, Math.PI, Math.PI * 2);
          ctx.lineTo(8.2, 1.5);
          ctx.lineTo(-8.2, 1.5);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isLight ? "#bbf7d0" : "#86efac";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-4, -5.2);
          ctx.lineTo(-2, 0.5);
          ctx.moveTo(4, -5.2);
          ctx.lineTo(2, 0.5);
          ctx.moveTo(-6.5, -2);
          ctx.lineTo(6.5, -2);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "shooting_perseid": {
          // 3 staggered golden Perseid summer meteors
          const meteors = [
            { delay: 0, dur: 0.48, y0: bgH * 0.1, xShift: 0.12 },
            { delay: 0.24, dur: 0.46, y0: bgH * 0.16, xShift: 0.34 },
            { delay: 0.48, dur: 0.48, y0: bgH * 0.08, xShift: 0.58 },
          ] as const;
          for (const m of meteors) {
            const mu = clamp((u - m.delay) / m.dur, 0, 1);
            if (mu <= 0 || mu >= 1) continue;
            const x0 = active.dir === 1 ? bgW * m.xShift : bgW * (1 - m.xShift);
            const x1 = x0 + active.dir * clamp(bgW * 0.28, 120, 260);
            const y1 = m.y0 + clamp(bgH * 0.26, 48, 110);
            drawMeteorStreak(
              ctx,
              x0,
              m.y0,
              x1,
              y1,
              mu,
              isLight ? "#f59e0b" : "#fef08a",
              isLight ? "rgba(251, 146, 60, 0.72)" : "rgba(253, 224, 71, 0.75)",
              a * 0.94,
            );
          }
          return;
        }

        case "pirate_ship_horizon": {
          const startX = active.dir === 1 ? -38 : bgW + 38;
          const endX = active.dir === 1 ? bgW + 38 : -38;
          const sx = lerp(startX, endX, u);
          const sy = waveYAtX(sx) - 1;
          const bob = Math.sin(time * 2.1 + active.seed) * 0.07;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(bob);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.94;

          const wood = isLight ? "#78350f" : "#92400e";
          const sail = isLight ? "#fffbeb" : "#fef3c7";

          // Tall-ship wooden hull with raised stern castle
          ctx.fillStyle = wood;
          ctx.beginPath();
          ctx.moveTo(-16, -2);
          ctx.lineTo(-14, -7);
          ctx.lineTo(-7, -6);
          ctx.lineTo(-6, -2);
          ctx.lineTo(15, -2);
          ctx.lineTo(19, -5);
          ctx.lineTo(13, 3.5);
          ctx.lineTo(-13, 3.5);
          ctx.closePath();
          ctx.fill();

          // Twin masts
          ctx.strokeStyle = wood;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(-4, -2);
          ctx.lineTo(-4, -24);
          ctx.moveTo(6, -2);
          ctx.lineTo(6, -20);
          ctx.stroke();

          // Billowing square sails
          ctx.fillStyle = sail;
          ctx.beginPath();
          ctx.moveTo(-4, -22);
          ctx.quadraticCurveTo(2.5, -17, -4, -12);
          ctx.quadraticCurveTo(-8.5, -17, -4, -22);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(6, -18.5);
          ctx.quadraticCurveTo(11.5, -13.5, 6, -8.5);
          ctx.quadraticCurveTo(2, -13.5, 6, -18.5);
          ctx.fill();

          // Tiny fluttering crimson pennant
          ctx.fillStyle = "#e11d48";
          ctx.beginPath();
          ctx.moveTo(-4, -24);
          ctx.lineTo(-10, -22.5 + Math.sin(time * 6) * 0.8);
          ctx.lineTo(-4, -21);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }

        case "coral_firefly_tide": {
          const waveX = lerp(
            active.dir === 1 ? -60 : bgW + 60,
            active.dir === 1 ? bgW + 60 : -60,
            u,
          );
          const tideY = bgH - 16;

          drawSoftGlow(ctx, waveX, tideY, 14, 58, isLight ? "#06b6d4" : "#22d3ee", a * 0.45);

          // Glowing turquoise sea-sparkle motes scattering along the shore
          ctx.save();
          for (let i = 0; i < 24; i++) {
            const offset = (hash01(active.seed + i * 7.3) - 0.5) * 140;
            const mx = waveX + offset;
            if (mx < 4 || mx > bgW - 4) continue;
            const distFade = clamp(1 - Math.abs(offset) / 72, 0, 1);
            const my =
              waveYAtX(mx) +
              (hash01(active.seed + i * 13.7) - 0.3) * 14 -
              Math.sin(time * 3 + i) * 3;
            const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 5 + i * 1.9));
            const col = i % 3 === 0 ? "#a5f3fc" : "#22d3ee";
            drawSoftGlow(ctx, mx, my, 1.5, 6.5, col, a * distFade * twinkle * 0.85);
          }
          ctx.restore();
          return;
        }

        case "solar_halo_parhelion": {
          const cx = active.anchorX;
          const cy = clamp(bgH * 0.34, 54, bgH * 0.46);
          const vFade = verticalFade(cy, bgH);
          const haloR = clamp(Math.min(active.marginW * 0.34, 38), 24, 38);
          const bloom = easeOutCubic(smoothstep(0, 0.25, u)) * (1 - smoothstep(0.78, 1, u));

          // Golden core sunbeam glow
          drawSoftGlow(ctx, cx, cy, 8, haloR * 1.4, "#fde047", a * vFade * bloom * 0.58);

          // Prismatic 22-degree parhelion rainbow ring
          const ringCols = ["#fb7185", "#fbbf24", "#4ade80", "#38bdf8", "#c084fc"] as const;
          ctx.save();
          for (let i = 0; i < ringCols.length; i++) {
            ctx.strokeStyle = ringCols[i] ?? "#fde047";
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = a * vFade * bloom * (isLight ? 0.36 : 0.44);
            ctx.beginPath();
            ctx.arc(cx, cy, haloR + (i - 2) * 1.5, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Twin bright sun-dog (parhelion) flares on left & right of halo
          for (const side of [-1, 1] as const) {
            const sx = cx + side * haloR;
            drawSoftGlow(ctx, sx, cy, 3.2, 13, "#fffbeb", a * vFade * bloom * 0.85);
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = a * vFade * bloom * 0.9;
            drawSparkleStar(ctx, sx, cy, 5.2, time * 0.9);
          }

          // Rotating golden sunbeams
          ctx.translate(cx, cy);
          ctx.rotate(time * 0.25);
          ctx.strokeStyle = isLight ? "rgba(245, 158, 11, 0.35)" : "rgba(254, 240, 138, 0.4)";
          ctx.lineWidth = 1.1;
          ctx.globalAlpha = a * vFade * bloom;
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI * 2) / 8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
            ctx.lineTo(Math.cos(ang) * (haloR * 0.85), Math.sin(ang) * (haloR * 0.85));
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "tropical_aurora_reef": {
          const bloom = easeOutCubic(smoothstep(0, 0.22, u)) * (1 - smoothstep(0.78, 1, u));
          const horizonY = bgH - 28;

          // Undulating tropical bioluminescent ribbons across the horizon
          ctx.save();
          const ribbons = [
            { col: isLight ? "#06b6d4" : "#22d3ee", off: -16, amp: 8 },
            { col: isLight ? "#ec4899" : "#f472b6", off: -8, amp: 6 },
            { col: isLight ? "#f59e0b" : "#fde047", off: 0, amp: 5 },
          ] as const;

          for (let r = 0; r < ribbons.length; r++) {
            const rib = ribbons[r];
            if (!rib) continue;
            ctx.strokeStyle = rib.col;
            ctx.lineWidth = 4.5;
            ctx.lineCap = "round";
            ctx.globalAlpha = a * bloom * (isLight ? 0.22 : 0.28);
            ctx.beginPath();
            for (let i = 0; i <= 32; i++) {
              const frac = i / 32;
              const rx = frac * bgW;
              const ry =
                horizonY + rib.off + Math.sin(frac * Math.PI * 4 + time * 1.4 + r * 1.3) * rib.amp;
              if (i === 0) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            ctx.stroke();
          }
          ctx.restore();

          // Luminous coral reef silhouettes peeking up in both margins
          const reefCols = ["#22d3ee", "#f472b6", "#fde047"] as const;
          for (let i = 0; i < 6; i++) {
            const rx =
              i < 3
                ? lerp(16, Math.max(40, active.marginW), (i + 0.5) / 3)
                : bgW - lerp(16, Math.max(40, active.marginW), (i - 2.5) / 3);
            const ry = bgH - 12;
            drawSoftGlow(
              ctx,
              rx,
              ry - 10,
              4,
              18,
              reefCols[i % reefCols.length] ?? "#22d3ee",
              a * bloom * 0.45,
            );
          }

          // Swirling school of 8 glowing neon fish darting across the ocean horizon
          const fishCols = [
            ["#22d3ee", "#a5f3fc"],
            ["#f472b6", "#fbcfe8"],
            ["#fde047", "#fef9c3"],
          ] as const;
          for (let i = 0; i < 8; i++) {
            const lu = clamp(u * 1.3 - i * 0.045, 0, 1);
            if (lu <= 0 || lu >= 1) continue;
            const fx = lerp(
              active.dir === 1 ? -18 : bgW + 18,
              active.dir === 1 ? bgW + 18 : -18,
              lu,
            );
            const fy = horizonY - 8 + ((i % 3) - 1) * 10 + Math.sin(lu * Math.PI * 5 + i * 1.1) * 7;
            const pair = fishCols[i % fishCols.length] ?? ["#22d3ee", "#a5f3fc"];
            drawSoftGlow(ctx, fx, fy, 2.2, 9, pair[0], a * Math.sin(lu * Math.PI) * 0.5);
            drawNeonFish(
              ctx,
              fx,
              fy,
              active.dir,
              0.78 + (i % 3) * 0.12,
              pair[0],
              pair[1],
              a * Math.sin(lu * Math.PI) * 0.94,
            );
          }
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
      const env = eventEnvelope(u);
      const a = clamp(env * alphaBoost, 0, 1);
      if (a <= 0.01) return;

      const span = getCapFlatSpan(layout, 24);
      const x = active.capX;
      const rimY = composerTopYAtX(x, layout);

      switch (active.id) {
        case "beach_ball_bounce": {
          const bounces = 4;
          const bu = u * bounces;
          const frac = bu - Math.floor(bu);
          const bx = lerp(
            active.dir === 1 ? span.left + 8 : span.right - 8,
            active.dir === 1 ? span.right - 8 : span.left + 8,
            u,
          );
          const bounceH = Math.sin(frac * Math.PI) * 20;
          const squash = frac < 0.1 || frac > 0.9 ? 0.85 : 1;
          const r = 7.2;
          const by = composerTopYAtX(bx, layout) - r * squash - bounceH;

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(1 / squash, squash);
          ctx.rotate(u * Math.PI * 5 * active.dir);
          ctx.globalAlpha = a * 0.96;

          const cols = ["#f43f5e", "#ffffff", "#fbbf24", "#ffffff", "#06b6d4", "#ffffff"] as const;
          for (let i = 0; i < 6; i++) {
            const a0 = (i * Math.PI * 2) / 6;
            const a1 = ((i + 1) * Math.PI * 2) / 6;
            ctx.fillStyle = cols[i] ?? "#ffffff";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r, a0, a1);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.22)" : "rgba(255, 255, 255, 0.35)";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "starfish_wiggle": {
          const pop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const wiggle = Math.sin(time * 8.5) * 0.24;

          ctx.save();
          ctx.translate(x, rimY - 5.5 * pop);
          ctx.rotate(wiggle);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a * 0.96;

          ctx.fillStyle = isLight ? "#f97316" : "#fb7185";
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? 8.2 : 3.5;
            const ang = (i * Math.PI) / 5 - Math.PI * 0.5 + Math.sin(time * 10 + i) * 0.06;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Cute sandy dots & happy eyes
          ctx.fillStyle = "#fef3c7";
          for (let i = 0; i < 5; i++) {
            const ang = (i * Math.PI * 2) / 5 - Math.PI * 0.5;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 4.5, Math.sin(ang) * 4.5, 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "shell_glint": {
          const pop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const open = smoothstep(0.22, 0.44, u) * (1 - smoothstep(0.72, 0.88, u));

          ctx.save();
          ctx.translate(x, rimY - 1);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a * 0.96;

          const shellFill = isLight ? "#fde68a" : "#fef3c7";
          const shellStroke = isLight ? "#d97706" : "#f59e0b";

          // Bottom shell valve
          ctx.fillStyle = shellFill;
          ctx.strokeStyle = shellStroke;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(0, -1, 9.5, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Luminous pearl inside when opened
          if (open > 0.05) {
            drawSoftGlow(ctx, 0, -4.5, 2.8, 10, "#fffbeb", a * open * 0.72);
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, -4.5, 3.1 * open, 0, Math.PI * 2);
            ctx.fill();

            if (open > 0.65) {
              ctx.fillStyle = "#fef08a";
              drawSparkleStar(ctx, 2.2, -7.2, 3.4 * open, time * 2.5);
            }
          }

          // Top hinged scalloped valve opening upward
          ctx.save();
          ctx.translate(0, -2.2);
          ctx.scale(1, lerp(0.42, 0.95, open));
          ctx.translate(0, -open * 6.5);
          ctx.fillStyle = isLight ? "#fbcfe8" : "#fdf2f8";
          ctx.beginPath();
          ctx.moveTo(0, 1);
          ctx.arc(0, 1, 9.2, Math.PI * 1.06, Math.PI * 1.94);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          ctx.restore();
          return;
        }

        case "sunglasses_flash": {
          const pop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const flashU = clamp((u - 0.34) / 0.28, 0, 1);

          ctx.save();
          ctx.translate(x, rimY - 7 * pop);
          ctx.scale(pop, pop);
          ctx.globalAlpha = a * 0.96;

          const frameCol = isLight ? "#be123c" : "#fb7185";
          const lensCol = isLight ? "#0f172a" : "#0e7490";

          // Bridge & retro frames
          ctx.strokeStyle = frameCol;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-2.5, -1.5);
          ctx.quadraticCurveTo(0, -3.5, 2.5, -1.5);
          ctx.stroke();

          for (const side of [-1, 1] as const) {
            const lx = side * 7.5;
            ctx.fillStyle = lensCol;
            ctx.strokeStyle = frameCol;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(lx - 5.2, -4.5, 10.4, 7.6, [2, 2, 4.5, 4.5]);
            ctx.fill();
            ctx.stroke();

            // Sleek diagonal lens-gleam flash
            if (flashU > 0 && flashU < 1) {
              ctx.save();
              ctx.clip();
              const gx = lx - 7 + flashU * 14;
              ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(gx - 3, -5);
              ctx.lineTo(gx + 2, 5);
              ctx.stroke();
              ctx.restore();
            }
          }

          if (flashU > 0.45 && flashU < 0.85) {
            ctx.fillStyle = "#fef08a";
            drawSparkleStar(
              ctx,
              11.5,
              -4.5,
              3.8 * Math.sin(((flashU - 0.45) / 0.4) * Math.PI),
              time * 3,
            );
          }
          ctx.restore();
          return;
        }

        case "sandcastle_rise": {
          const rise = easeOutCubic(clamp(u * 3.8, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const y = rimY + 18 * (1 - rise);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();
          ctx.translate(x, y);
          ctx.globalAlpha = a * 0.96;

          const sandMain = isLight ? "#f59e0b" : "#fbbf24";
          const sandShade = isLight ? "#d97706" : "#f59e0b";

          // Side turrets
          ctx.fillStyle = sandShade;
          ctx.fillRect(-13, -12, 6, 13);
          ctx.fillRect(7, -12, 6, 13);

          // Main keep wall
          ctx.fillStyle = sandMain;
          ctx.fillRect(-7.5, -16, 15, 17);

          // Crenellations along top
          for (const bx of [-13, -9, -6.5, -1.5, 3.5, 7, 11] as const) {
            const topY = Math.abs(bx) > 6.8 ? -14.2 : -18.4;
            ctx.fillRect(bx, topY, 2.4, 2.6);
          }

          // Arched doorway
          ctx.fillStyle = isLight ? "#92400e" : "#78350f";
          ctx.beginPath();
          ctx.arc(0, -3.5, 2.6, Math.PI, Math.PI * 2);
          ctx.lineTo(2.6, 1);
          ctx.lineTo(-2.6, 1);
          ctx.closePath();
          ctx.fill();

          // Tiny fluttering coral pennant flag on center spire
          ctx.strokeStyle = isLight ? "#78350f" : "#fde68a";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, -18.4);
          ctx.lineTo(0, -25.5);
          ctx.stroke();

          ctx.fillStyle = "#f43f5e";
          ctx.beginPath();
          ctx.moveTo(0, -25.5);
          ctx.lineTo(6.5, -23.8 + Math.sin(time * 7) * 0.8);
          ctx.lineTo(0, -22.2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }

        case "ice_cream_cone": {
          const pop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const y = rimY + 12 * (1 - pop);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();
          ctx.translate(x, y);
          ctx.rotate(Math.sin(time * 2.6) * 0.08);
          ctx.globalAlpha = a * 0.96;

          // Crispy waffle cone
          ctx.fillStyle = isLight ? "#d97706" : "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(-6, -12);
          ctx.lineTo(6, -12);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();

          // Bottom mint scoop & top strawberry scoop
          ctx.fillStyle = isLight ? "#34d399" : "#6ee7b7";
          ctx.beginPath();
          ctx.arc(0, -14.5, 6.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLight ? "#f472b6" : "#f9a8d4";
          ctx.beginPath();
          ctx.arc(0, -21.2, 5.2, 0, Math.PI * 2);
          ctx.fill();

          // Colorful rainbow sprinkles
          const spCols = ["#fde047", "#38bdf8", "#f43f5e", "#ffffff"] as const;
          const pts = [
            [-2.4, -22.2],
            [2.0, -20.8],
            [-1.2, -19.2],
            [2.6, -15.2],
            [-2.8, -14.8],
          ] as const;
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            if (!pt) continue;
            ctx.fillStyle = spCols[i % spCols.length] ?? "#fde047";
            ctx.fillRect(pt[0], pt[1], 1.8, 0.9);
          }

          // Cherry on top
          ctx.fillStyle = "#e11d48";
          ctx.beginPath();
          ctx.arc(0, -26.5, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        default:
          return;
      }
    },
  };
}
