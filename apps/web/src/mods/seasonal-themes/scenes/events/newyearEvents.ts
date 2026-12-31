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
  drawMiniBalloon,
  drawMiniFireworkBurst,
  drawMusicNote,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type NewYearBonusEventId =
  | "party_horn_toot"
  | "gold_balloon_trio"
  | "disco_sparkle"
  | "ribbon_streamer"
  | "star_wand_wave"
  | "confetti_cannon"
  | "top_hat_tip"
  | "golden_willow_burst"
  | "art_deco_fan_glow"
  | "countdown_numbers"
  | "champagne_tower"
  | "saxophone_notes"
  | "spotlight_cross"
  | "masquerade_mask"
  | "sky_sparkler_arc"
  | "ring_firework_duo"
  | "retro_plane_banner"
  | "ferris_wheel_glow"
  | "diamond_rain"
  | "golden_fountain_pair"
  | "comet_wish"
  | "grand_midnight_finale"
  | "celestial_clockwork_burst";

export const NEWYEAR_BONUS_EVENTS: readonly WeightedEventEntry<NewYearBonusEventId>[] = [
  { id: "party_horn_toot", rarity: "common" },
  { id: "gold_balloon_trio", rarity: "common" },
  { id: "disco_sparkle", rarity: "common" },
  { id: "ribbon_streamer", rarity: "common" },
  { id: "star_wand_wave", rarity: "common" },
  { id: "confetti_cannon", rarity: "common" },
  { id: "top_hat_tip", rarity: "common" },
  { id: "golden_willow_burst", rarity: "uncommon" },
  { id: "art_deco_fan_glow", rarity: "uncommon" },
  { id: "countdown_numbers", rarity: "uncommon" },
  { id: "champagne_tower", rarity: "uncommon" },
  { id: "saxophone_notes", rarity: "uncommon" },
  { id: "spotlight_cross", rarity: "uncommon" },
  { id: "masquerade_mask", rarity: "uncommon" },
  { id: "sky_sparkler_arc", rarity: "uncommon" },
  { id: "ring_firework_duo", rarity: "rare" },
  { id: "retro_plane_banner", rarity: "rare" },
  { id: "ferris_wheel_glow", rarity: "rare" },
  { id: "diamond_rain", rarity: "rare" },
  { id: "golden_fountain_pair", rarity: "rare" },
  { id: "comet_wish", rarity: "rare" },
  { id: "grand_midnight_finale", rarity: "mythic" },
  { id: "celestial_clockwork_burst", rarity: "mythic" },
] as const;

interface ActiveNewYearBonus {
  readonly id: NewYearBonusEventId;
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

function drawMiniFlute(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  isLight: boolean,
  fillFrac: number,
): void {
  const stroke = isLight ? "#92400e" : "#fef3c7";
  const gold = isLight ? "rgba(217, 119, 6, 0.55)" : "rgba(252, 211, 77, 0.62)";
  ctx.save();
  ctx.translate(x, baseY);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-2.8, 0);
  ctx.lineTo(2.8, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -5.5);
  ctx.stroke();

  const h = 8.5 * clamp(fillFrac, 0, 1);
  if (h > 0.4) {
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.moveTo(-2.6, -5.5 - h);
    ctx.lineTo(2.6, -5.5 - h);
    ctx.quadraticCurveTo(2.2, -6, 0, -5.5);
    ctx.quadraticCurveTo(-2.2, -6, -2.6, -5.5 - h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(-2.9, -14.2);
  ctx.quadraticCurveTo(-2.7, -6.2, 0, -5.5);
  ctx.quadraticCurveTo(2.7, -6.2, 2.9, -14.2);
  ctx.stroke();
  ctx.restore();
}

function drawArtDecoGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  teeth: number,
  rot: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.52) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.82) / teeth) * Math.PI * 2;
    const rIn = radius * 0.84;
    const rOut = radius;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    else ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
    ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
    ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function createNewYearBonusPack(): ThemeEventPack<NewYearBonusEventId> {
  let active: ActiveNewYearBonus | null = null;

  const durations: Readonly<Record<NewYearBonusEventId, number>> = {
    party_horn_toot: 6.4,
    gold_balloon_trio: 9.2,
    disco_sparkle: 8.6,
    ribbon_streamer: 7.8,
    star_wand_wave: 7.4,
    confetti_cannon: 6.8,
    top_hat_tip: 7.2,
    golden_willow_burst: 7.6,
    art_deco_fan_glow: 8.8,
    countdown_numbers: 6.6,
    champagne_tower: 8.8,
    saxophone_notes: 8.4,
    spotlight_cross: 9.2,
    masquerade_mask: 8.6,
    sky_sparkler_arc: 7.8,
    ring_firework_duo: 7.4,
    retro_plane_banner: 10.6,
    ferris_wheel_glow: 10.2,
    diamond_rain: 8.8,
    golden_fountain_pair: 8.4,
    comet_wish: 5.4,
    grand_midnight_finale: 10.8,
    celestial_clockwork_burst: 10.4,
  };

  return {
    entries: NEWYEAR_BONUS_EVENTS,

    isActive() {
      return active !== null;
    },

    clear() {
      active = null;
    },

    launch(id, layout) {
      const margin = pickMarginAnchorX(layout);
      const span = getCapFlatSpan(layout, 30);
      const capX = span.left + span.span * (0.22 + Math.random() * 0.56);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const anchorY = layout.bgH * (0.22 + Math.random() * 0.28);

      active = {
        id,
        progress: 0,
        duration: durations[id] + Math.random() * 1.0,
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
      if (!active) return;
      const ev = active;
      const u = clamp(ev.progress, 0, 1);
      const { layout, time, isLight, alphaBoost } = state;
      const { bgW, bgH } = layout;
      const env = eventEnvelope(u, 0.12, 0.16);
      const baseAlpha = clamp(env * 0.95 * alphaBoost, 0, 0.98);
      if (baseAlpha <= 0.01) return;

      const gold = isLight ? "#b45309" : "#fcd34d";
      const goldBright = isLight ? "#d97706" : "#fef08a";
      const silver = isLight ? "#475569" : "#e2e8f0";
      const rose = isLight ? "#e11d48" : "#f472b6";

      switch (ev.id) {
        case "gold_balloon_trio": {
          const configs = [
            { dx: -14, dy: 14, rx: 7.2, ry: 9.2, col: gold, phase: 0.2 },
            { dx: 0, dy: -6, rx: 8.2, ry: 10.4, col: goldBright, phase: 1.7 },
            { dx: 13, dy: 10, rx: 6.8, ry: 8.8, col: silver, phase: 3.1 },
          ] as const;
          const stringCol = isLight ? "rgba(120, 53, 15, 0.65)" : "rgba(254, 243, 199, 0.65)";

          for (const b of configs) {
            const bx = ev.anchorX + b.dx + Math.sin(time * 1.6 + b.phase + ev.seed) * 6.5;
            const by = lerp(bgH + 26, -34, u) + b.dy;
            const vf = verticalFade(by, bgH);
            const a = clamp(baseAlpha * vf, 0, 0.96);
            if (a <= 0.01) continue;
            drawMiniBalloon(
              ctx,
              bx,
              by,
              b.rx,
              b.ry,
              b.col,
              stringCol,
              Math.sin(time * 2.1 + b.phase),
              a,
            );
            ctx.save();
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = a * 0.85;
            drawSparkleStar(ctx, bx + b.rx * 0.2, by - b.ry * 0.1, 2.2, time + b.phase);
            ctx.restore();
          }
          return;
        }

        case "disco_sparkle": {
          const drop = easeOutBack(clamp(u * 4.2, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const cx = ev.anchorX;
          const cy = lerp(-18, clamp(bgH * 0.26, 36, 110), drop);
          const vf = Math.max(0.68, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.96);
          const r = 12.5;

          ctx.save();
          // Hanging silver cord
          ctx.strokeStyle = silver;
          ctx.lineWidth = 1.0;
          ctx.globalAlpha = a * 0.8;
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, cy - r);
          ctx.stroke();

          // Sweeping light beams cast by the rotating mirrorball
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + time * 0.85;
            const len = 34 + 14 * Math.sin(time * 2.4 + i * 1.9);
            const beamGrad = ctx.createLinearGradient(
              cx,
              cy,
              cx + Math.cos(ang) * len,
              cy + Math.sin(ang) * len,
            );
            beamGrad.addColorStop(0, isLight ? "rgba(217,119,6,0.34)" : "rgba(254,240,138,0.36)");
            beamGrad.addColorStop(1, "rgba(254,240,138,0)");
            ctx.fillStyle = beamGrad;
            ctx.globalAlpha = a * (0.45 + 0.35 * Math.sin(time * 4 + i));
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(ang - 0.08) * len, cy + Math.sin(ang - 0.08) * len);
            ctx.lineTo(cx + Math.cos(ang + 0.08) * len, cy + Math.sin(ang + 0.08) * len);
            ctx.closePath();
            ctx.fill();
          }

          drawSoftGlow(ctx, cx, cy, r * 0.8, r * 2.1, goldBright, a * 0.34);

          // Mirrorball sphere & glinting tile facets
          ctx.globalAlpha = a;
          const ballGrad = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r);
          ballGrad.addColorStop(0, "#ffffff");
          ballGrad.addColorStop(0.55, isLight ? "#94a3b8" : "#cbd5e1");
          ballGrad.addColorStop(1, isLight ? "#334155" : "#475569");
          ctx.fillStyle = ballGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r - 0.4, 0, Math.PI * 2);
          ctx.clip();
          const spinShift = ((time * 12) % 6) - 3;
          for (let row = -3; row <= 3; row++) {
            for (let col = -3; col <= 3; col++) {
              const fx = cx + col * 4.2 + spinShift;
              const fy = cy + row * 4.0;
              const glint = Math.sin(time * 5.2 + row * 2.1 + col * 3.7);
              ctx.fillStyle =
                glint > 0.55 ? "#fffbeb" : glint > 0 ? goldBright : "rgba(15,23,42,0.34)";
              ctx.globalAlpha = a * (glint > 0.55 ? 0.95 : 0.55);
              ctx.fillRect(fx - 1.6, fy - 1.5, 3.2, 3.0);
            }
          }
          ctx.restore();

          // Orbiting dancing disco glints
          for (let i = 0; i < 8; i++) {
            const ang = hash01(ev.seed + i * 11.3) * Math.PI * 2 + time * 0.65;
            const dist = 20 + hash01(ev.seed + i * 29.1) * 28;
            const dx = cx + Math.cos(ang) * dist;
            const dy = cy + Math.sin(ang) * dist;
            const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 6 + i * 2.3));
            ctx.fillStyle = i % 2 === 0 ? "#ffffff" : goldBright;
            ctx.globalAlpha = a * tw;
            drawSparkleStar(ctx, dx, dy, 2.4 + tw * 1.6, time * 2 + i);
          }
          ctx.restore();
          return;
        }

        case "ribbon_streamer": {
          const colors = [gold, goldBright, silver, rose] as const;
          ctx.save();
          ctx.lineCap = "round";
          for (let s = 0; s < 5; s++) {
            const startX = ev.anchorX + (s - 2) * 11;
            const delay = s * 0.08;
            const su = clamp((u - delay) / Math.max(0.2, 1 - delay), 0, 1);
            if (su <= 0.01) continue;
            const topY = lerp(-18, bgH * 0.58, su);
            const len = lerp(18, 68, Math.sin(su * Math.PI));
            const col = colors[s % colors.length] ?? gold;
            const vf = verticalFade(topY + len * 0.5, bgH);
            const a = clamp(baseAlpha * vf, 0, 0.95);
            if (a <= 0.01) continue;

            ctx.strokeStyle = col;
            ctx.lineWidth = 2.1;
            ctx.globalAlpha = a;
            ctx.beginPath();
            const steps = 18;
            for (let k = 0; k <= steps; k++) {
              const t = k / steps;
              const py = topY + t * len;
              const px = startX + Math.sin(t * Math.PI * 4.2 + time * 4 + s * 1.4) * (4.5 + t * 4);
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Specular shimmer edge
            ctx.strokeStyle = "#fffbeb";
            ctx.lineWidth = 0.75;
            ctx.globalAlpha = a * 0.65;
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "confetti_cannon": {
          const pop = easeOutCubic(clamp(u * 1.15, 0, 1));
          const originX =
            ev.side === "left" ? Math.max(18, ev.anchorX - 8) : Math.min(bgW - 18, ev.anchorX + 8);
          const originY = bgH - 26;
          const aimDir = ev.side === "left" ? 1 : -1;
          const colors = [gold, goldBright, rose, silver, isLight ? "#2563eb" : "#38bdf8"] as const;

          ctx.save();
          // Striped party popper cone tilting toward center sky
          const coneAlpha = clamp(baseAlpha * (1 - smoothstep(0.62, 0.95, u)), 0, 0.96);
          if (coneAlpha > 0.02) {
            ctx.save();
            ctx.translate(originX, originY);
            ctx.rotate(aimDir * 0.55);
            ctx.globalAlpha = coneAlpha;
            ctx.fillStyle = gold;
            ctx.beginPath();
            ctx.moveTo(0, 10);
            ctx.lineTo(-7, -8);
            ctx.lineTo(7, -8);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = isLight ? "#78350f" : "#fffbeb";
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(-4.5, -2);
            ctx.lineTo(4.5, -2);
            ctx.moveTo(-2.5, 4);
            ctx.lineTo(2.5, 4);
            ctx.stroke();
            ctx.restore();
          }

          // Pop flash
          if (u < 0.25) {
            const f = 1 - u / 0.25;
            drawSoftGlow(
              ctx,
              originX + aimDir * 8,
              originY - 12,
              3,
              18,
              goldBright,
              f * 0.75 * alphaBoost,
            );
          }

          // 22 fluttering confetti rectangles + gold stars
          for (let i = 0; i < 22; i++) {
            const h1 = hash01(ev.seed + i * 13.7);
            const h2 = hash01(ev.seed + i * 29.3);
            const ang = -Math.PI * 0.5 + aimDir * (0.28 + h1 * 0.65) + (h2 - 0.5) * 0.35;
            const dist = (38 + h2 * 96) * pop;
            const cx = originX + Math.cos(ang) * dist + Math.sin(time * 4 + i) * 5 * u;
            const cy = originY - 8 + Math.sin(ang) * dist + u * u * 54;
            const vf = verticalFade(cy, bgH);
            const a = clamp(baseAlpha * vf * (1 - smoothstep(0.68, 1, u)), 0, 0.95);
            if (a <= 0.01) continue;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(time * (3 + h1 * 4) + i);
            ctx.scale(1, Math.max(0.24, Math.abs(Math.cos(time * 6 + i * 1.7))));
            ctx.globalAlpha = a;
            ctx.fillStyle = colors[i % colors.length] ?? gold;
            if (i % 5 === 0) {
              drawSparkleStar(ctx, 0, 0, 3.6, 0);
            } else {
              ctx.fillRect(-3.2, -1.5, 6.4, 3.0);
            }
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "golden_willow_burst": {
          const cx = ev.anchorX;
          const cy = clamp(bgH * 0.28, 42, Math.max(56, bgH * 0.42));
          const vf = Math.max(0.72, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);
          const expand = easeOutCubic(clamp(u * 1.25, 0, 1));
          const fade = smoothstep(0, 0.1, u) * smoothstep(1, 0.42, u);

          ctx.save();
          if (u < 0.26) {
            drawSoftGlow(ctx, cx, cy, 4, 28, goldBright, (1 - u / 0.26) * 0.85 * a);
          }

          // 24 drooping golden willow tendrils with weeping tips
          ctx.lineCap = "round";
          for (let i = 0; i < 24; i++) {
            const ang = (i / 24) * Math.PI * 2 + (hash01(ev.seed + i) - 0.5) * 0.12;
            const maxR = 34 + hash01(ev.seed + i * 7.3) * 20;
            const r = maxR * expand;
            const droop = u * u * 38;
            const x1 = cx + Math.cos(ang) * r;
            const y1 = cy + Math.sin(ang) * r + droop;
            const mx = cx + Math.cos(ang) * r * 0.52;
            const my = cy + Math.sin(ang) * r * 0.52 + droop * 0.24;

            ctx.strokeStyle = i % 3 === 0 ? goldBright : gold;
            ctx.lineWidth = 1.45;
            ctx.globalAlpha = clamp(a * fade * 0.86, 0, 0.95);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * r * 0.15, cy + Math.sin(ang) * r * 0.15);
            ctx.quadraticCurveTo(mx, my, x1, y1);
            ctx.stroke();

            const glitter = 0.55 + 0.45 * Math.sin(time * 16 + i * 2.3);
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = clamp(a * fade * glitter, 0, 1);
            ctx.beginPath();
            ctx.arc(x1, y1, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "art_deco_fan_glow": {
          const rise = easeOutCubic(clamp(u * 2.8, 0, 1)) * (1 - smoothstep(0.78, 1, u));
          const cx = ev.anchorX;
          const baseY = bgH - 8;
          const maxR = clamp(ev.marginW * 0.44, 34, 62) * rise;
          if (maxR <= 2) return;

          ctx.save();
          ctx.translate(cx, baseY);
          drawSoftGlow(
            ctx,
            0,
            -maxR * 0.35,
            maxR * 0.28,
            maxR * 1.15,
            goldBright,
            baseAlpha * 0.32,
          );

          // Concentric stepped Art Deco arches
          ctx.strokeStyle = gold;
          ctx.globalAlpha = baseAlpha * 0.88;
          for (const frac of [0.38, 0.68, 1.0] as const) {
            ctx.lineWidth = frac === 1 ? 1.6 : 1.0;
            ctx.beginPath();
            ctx.arc(0, 0, maxR * frac, Math.PI, 0);
            ctx.stroke();
          }

          // 11 radiating Gatsby sunburst rays & diamond tips
          for (let i = 0; i <= 10; i++) {
            const ang = Math.PI + (i / 10) * Math.PI;
            const rLen = maxR * (i % 2 === 0 ? 1.12 : 0.84);
            const pulse = 0.72 + 0.28 * Math.sin(time * 3.8 + i * 0.7);
            ctx.strokeStyle = i % 2 === 0 ? goldBright : gold;
            ctx.lineWidth = i % 2 === 0 ? 1.35 : 0.85;
            ctx.globalAlpha = baseAlpha * pulse;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * rLen, Math.sin(ang) * rLen);
            ctx.stroke();

            if (i % 2 === 0) {
              const tx = Math.cos(ang) * (rLen + 3.5);
              const ty = Math.sin(ang) * (rLen + 3.5);
              ctx.fillStyle = goldBright;
              drawSparkleStar(ctx, tx, ty, 3.2 * pulse, time + i);
            }
          }
          ctx.restore();
          return;
        }

        case "countdown_numbers": {
          const cx = bgW * 0.5;
          const cy = clamp(bgH * 0.24, 38, Math.max(52, bgH * 0.36));
          const vf = Math.max(0.75, verticalFade(cy, bgH));
          const stage = u * 3.4;

          ctx.save();
          if (stage < 3) {
            const digit = stage < 1 ? "3" : stage < 2 ? "2" : "1";
            const localU = stage % 1;
            const pop = easeOutBack(clamp(localU * 3.2, 0, 1));
            const fade = smoothstep(0, 0.14, localU) * smoothstep(1, 0.72, localU);
            const a = clamp(fade * vf * 0.96 * alphaBoost, 0, 0.98);

            drawSoftGlow(ctx, cx, cy, 8, 28, goldBright, a * 0.48);
            ctx.translate(cx, cy);
            ctx.scale(0.65 + pop * 0.45, 0.65 + pop * 0.45);
            ctx.globalAlpha = a;
            ctx.font = "700 28px Georgia, serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
            ctx.lineWidth = 3.2;
            ctx.strokeText(digit, 0, 0);
            ctx.fillStyle = goldBright;
            ctx.fillText(digit, 0, 0);

            // Sparkle ring around active countdown digit
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + time * 1.8;
              const rad = 18 + localU * 10;
              ctx.fillStyle = i % 2 === 0 ? "#fffbeb" : gold;
              drawSparkleStar(ctx, Math.cos(ang) * rad, Math.sin(ang) * rad, 3.0 * fade, time * 2);
            }
          } else {
            // Final midnight sparkle pop!
            const popU = clamp((stage - 3) / 0.4, 0, 1);
            drawMiniFireworkBurst(ctx, cx, cy, 34, popU, 14, goldBright, rose, vf * alphaBoost);
          }
          ctx.restore();
          return;
        }

        case "saxophone_notes": {
          const cx = ev.anchorX;
          const baseY = bgH - 18;
          const a = baseAlpha;

          ctx.save();
          // Gleaming brass saxophone bell peeking up from the bottom margin
          const bellRise = easeOutCubic(clamp(u * 3.5, 0, 1)) * (1 - smoothstep(0.8, 1, u));
          ctx.save();
          ctx.translate(cx, baseY + 18 * (1 - bellRise));
          ctx.rotate(ev.side === "left" ? 0.24 : -0.24);
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = gold;
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-4, 10);
          ctx.quadraticCurveTo(-5, -2, -10.5, -10);
          ctx.lineTo(10.5, -10);
          ctx.quadraticCurveTo(5, -2, 4, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isLight ? "#78350f" : "#451a03";
          ctx.beginPath();
          ctx.ellipse(0, -10, 10.2, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 6 golden jazz notes floating upward in a syncopated sway
          for (let i = 0; i < 6; i++) {
            const nu = clamp((u - i * 0.1) / 0.62, 0, 1);
            if (nu <= 0.01 || nu >= 1) continue;
            const nx = cx + Math.sin(nu * Math.PI * 2.4 + i * 1.5) * 16 + (i - 2.5) * 4;
            const ny = lerp(baseY - 14, bgH * 0.24, easeOutCubic(nu));
            const nf = smoothstep(0, 0.18, nu) * smoothstep(1, 0.72, nu);
            const na = clamp(a * nf * verticalFade(ny, bgH), 0, 0.96);
            drawMusicNote(
              ctx,
              nx,
              ny,
              0.92 + (i % 2) * 0.24,
              i % 2 === 0,
              i % 3 === 0 ? rose : goldBright,
              na,
            );
          }
          ctx.restore();
          return;
        }

        case "spotlight_cross": {
          const leftX = bgW * 0.14;
          const rightX = bgW * 0.86;
          const sweep = Math.sin(u * Math.PI * 2.2) * 0.24;
          const targetX = bgW * 0.5 + Math.sin(u * Math.PI * 2) * bgW * 0.14;
          const targetY = bgH * 0.24;
          const beamCol = isLight ? "rgba(217, 119, 6, 0.24)" : "rgba(254, 240, 138, 0.22)";

          const drawBeam = (ox: number, ang: number): void => {
            const len = bgH * 1.08;
            const spread = 0.085;
            const x1 = ox + Math.cos(ang - spread) * len;
            const y1 = bgH + Math.sin(ang - spread) * len;
            const x2 = ox + Math.cos(ang + spread) * len;
            const y2 = bgH + Math.sin(ang + spread) * len;
            const grad = ctx.createLinearGradient(ox, bgH, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
            grad.addColorStop(0, beamCol);
            grad.addColorStop(0.65, isLight ? "rgba(245,158,11,0.08)" : "rgba(254,240,138,0.08)");
            grad.addColorStop(1, "rgba(254,240,138,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(ox - 4, bgH);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.lineTo(ox + 4, bgH);
            ctx.closePath();
            ctx.fill();
          };

          ctx.save();
          ctx.globalAlpha = baseAlpha;
          const leftAng = Math.atan2(targetY - bgH, targetX - leftX) + sweep * 0.28;
          const rightAng = Math.atan2(targetY - bgH, targetX - rightX) - sweep * 0.28;
          drawBeam(leftX, leftAng);
          drawBeam(rightX, rightAng);

          // Bright intersection flare where the twin searchlights cross
          const crossProximity = Math.max(0, 1 - Math.abs(sweep) * 3.8);
          if (crossProximity > 0.08) {
            drawSoftGlow(
              ctx,
              targetX,
              targetY,
              4,
              26,
              goldBright,
              baseAlpha * crossProximity * 0.65,
            );
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = baseAlpha * crossProximity;
            drawSparkleStar(ctx, targetX, targetY, 7.5 * crossProximity, time * 1.5);
          }
          ctx.restore();
          return;
        }

        case "sky_sparkler_arc": {
          const cx = bgW * 0.5;
          const cy = clamp(bgH * 0.25, 38, Math.max(54, bgH * 0.36));
          const rx = clamp(bgW * 0.14, 42, 86);
          const ry = clamp(bgH * 0.065, 16, 30);
          const vf = Math.max(0.75, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);

          const trailSteps = 44;
          ctx.save();
          ctx.lineCap = "round";
          // Glowing golden infinity loop (figure-8 lemniscate) drawn progressively
          for (let i = 1; i <= trailSteps; i++) {
            const tu = u - (1 - i / trailSteps) * 0.42;
            if (tu <= 0 || tu > 1) continue;
            const prevTu = Math.max(0, tu - 0.42 / trailSteps);
            const t0 = prevTu * Math.PI * 2;
            const t1 = tu * Math.PI * 2;
            const x0 = cx + Math.sin(t0) * rx;
            const y0 = cy + Math.sin(t0 * 2) * ry;
            const x1 = cx + Math.sin(t1) * rx;
            const y1 = cy + Math.sin(t1 * 2) * ry;
            const frac = i / trailSteps;
            ctx.strokeStyle = frac > 0.7 ? "#fffbeb" : goldBright;
            ctx.lineWidth = 0.8 + frac * 1.8;
            ctx.globalAlpha = a * frac * 0.88;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }

          // Active crackling sparkler tip
          const headT = u * Math.PI * 2;
          const hx = cx + Math.sin(headT) * rx;
          const hy = cy + Math.sin(headT * 2) * ry;
          drawSoftGlow(ctx, hx, hy, 3.2, 16, goldBright, a * 0.92);
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = a;
          drawSparkleStar(ctx, hx, hy, 6.2, time * 5.5);

          for (let s = 0; s < 8; s++) {
            const ang = hash01(ev.seed + s * 17.1 + Math.floor(time * 24)) * Math.PI * 2;
            const d = 4 + hash01(ev.seed + s * 31.3 + Math.floor(time * 24)) * 10;
            ctx.strokeStyle = s % 2 === 0 ? "#fffbeb" : gold;
            ctx.lineWidth = 1.0;
            ctx.globalAlpha = a * 0.85;
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + Math.cos(ang) * d, hy + Math.sin(ang) * d);
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "ring_firework_duo": {
          const bursts = [
            { cx: bgW * 0.28, cy: bgH * 0.26, delay: 0.0, col1: goldBright, col2: rose },
            { cx: bgW * 0.72, cy: bgH * 0.22, delay: 0.22, col1: rose, col2: goldBright },
          ] as const;

          ctx.save();
          for (const b of bursts) {
            const bu = clamp((u - b.delay) / 0.76, 0, 1);
            if (bu <= 0 || bu >= 1) continue;
            const vf = Math.max(0.75, verticalFade(b.cy, bgH));
            const expand = easeOutCubic(bu);
            const fade = smoothstep(0, 0.1, bu) * smoothstep(1, 0.45, bu);
            const a = clamp(fade * vf * alphaBoost, 0, 0.98);

            if (bu < 0.22) {
              drawSoftGlow(ctx, b.cx, b.cy, 4, 24, b.col1, (1 - bu / 0.22) * a);
            }
            // Outer & inner concentric rings of sparkling stars
            for (const ring of [
              { r: 38 * expand, count: 18, col: b.col1, size: 2.3 },
              { r: 22 * expand, count: 12, col: b.col2, size: 1.9 },
            ] as const) {
              for (let i = 0; i < ring.count; i++) {
                const ang = (i / ring.count) * Math.PI * 2 + bu * 0.35;
                const px = b.cx + Math.cos(ang) * ring.r;
                const py = b.cy + Math.sin(ang) * ring.r + bu * bu * 12;
                ctx.fillStyle = ring.col;
                ctx.globalAlpha = a * 0.92;
                drawSparkleStar(ctx, px, py, ring.size * (1.1 - bu * 0.3), time * 2 + i);
              }
            }
          }
          ctx.restore();
          return;
        }

        case "retro_plane_banner": {
          const px = ev.dir === 1 ? lerp(-80, bgW + 130, u) : lerp(bgW + 80, -130, u);
          const py =
            clamp(bgH * 0.22, 34, Math.max(48, bgH * 0.34)) + Math.sin(u * Math.PI * 3) * 5;
          const vf = Math.max(0.74, verticalFade(py, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);

          ctx.save();
          ctx.translate(px, py);
          ctx.scale(ev.dir, 1);
          ctx.globalAlpha = a;

          // Vintage Art Deco biplane silhouette
          ctx.fillStyle = isLight ? "#92400e" : "#fcd34d";
          ctx.strokeStyle = isLight ? "#451a03" : "#fffbeb";
          ctx.lineWidth = 0.85;
          // Fuselage
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.quadraticCurveTo(6, -4.5, -14, -2.5);
          ctx.lineTo(-18, -7);
          ctx.lineTo(-14, 1);
          ctx.quadraticCurveTo(4, 4.5, 14, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Double wings & strut
          ctx.fillStyle = rose;
          ctx.fillRect(-3, -8.5, 11, 2.2);
          ctx.fillRect(-2, 3.2, 10, 2.0);
          ctx.strokeStyle = silver;
          ctx.beginPath();
          ctx.moveTo(2, -6.3);
          ctx.lineTo(2, 3.2);
          ctx.stroke();

          // Spinning propeller blur
          ctx.strokeStyle = "#fffbeb";
          ctx.lineWidth = 1.4;
          const propH = 5.5 + Math.sin(time * 42) * 1.8;
          ctx.beginPath();
          ctx.moveTo(15, -propH);
          ctx.lineTo(15, propH);
          ctx.stroke();

          // Tow line & shimmering fluttering "CHEERS!" banner
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(-28, 0);
          ctx.stroke();

          const bw = 64;
          const bh = 14;
          const wave = Math.sin(time * 6.5) * 1.8;
          ctx.fillStyle = isLight ? "#fffbeb" : "#1e1b4b";
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-28, -bh * 0.5);
          ctx.quadraticCurveTo(-28 - bw * 0.5, -bh * 0.5 + wave, -28 - bw, -bh * 0.5 - wave * 0.6);
          ctx.lineTo(-28 - bw + 5, 0);
          ctx.lineTo(-28 - bw, bh * 0.5 - wave * 0.6);
          ctx.quadraticCurveTo(-28 - bw * 0.5, bh * 0.5 + wave, -28, bh * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Keep text readable regardless of flight direction
          ctx.save();
          ctx.translate(-28 - bw * 0.48, 0.5);
          if (ev.dir === -1) ctx.scale(-1, 1);
          ctx.fillStyle = isLight ? "#b45309" : "#fef08a";
          ctx.font = "700 8.5px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("CHEERS!", 0, 0);
          ctx.restore();

          // Trailing starlight motes behind banner
          for (let s = 0; s < 4; s++) {
            const sx = -28 - bw - 8 - s * 9;
            const sy = Math.sin(time * 5 + s * 1.4) * 3.5;
            ctx.fillStyle = s % 2 === 0 ? goldBright : "#ffffff";
            drawSparkleStar(ctx, sx, sy, 2.6 - s * 0.35, time * 2 + s);
          }
          ctx.restore();
          return;
        }

        case "ferris_wheel_glow": {
          const rise = easeOutCubic(clamp(u * 3.4, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const cx = ev.anchorX;
          const r = clamp(ev.marginW * 0.36, 22, 38);
          const cy = bgH - r - 18 + (1 - rise) * 28;
          const a = clamp(baseAlpha * rise, 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          drawSoftGlow(ctx, cx, cy, r * 0.35, r * 1.35, goldBright, a * 0.28);

          // A-frame support legs
          ctx.strokeStyle = isLight ? "#78350f" : "#fbbf24";
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = a * 0.9;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.55, bgH);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx + r * 0.55, bgH);
          ctx.stroke();

          // Outer & inner glowing rims
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
          ctx.stroke();

          // 10 rotating spokes & hanging illuminated gondolas
          const spin = time * 0.52;
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + spin;
            const gx = cx + Math.cos(ang) * r;
            const gy = cy + Math.sin(ang) * r;

            ctx.strokeStyle = gold;
            ctx.lineWidth = 0.8;
            ctx.globalAlpha = a * 0.72;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(gx, gy);
            ctx.stroke();

            // Upright gondola cabin hanging from rim pin
            ctx.fillStyle = i % 2 === 0 ? goldBright : rose;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.roundRect(gx - 2.6, gy + 0.5, 5.2, 4.2, 1.2);
            ctx.fill();

            // Rim bulb twinkle
            const tw = 0.55 + 0.45 * Math.sin(time * 5 + i * 1.3);
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = a * tw;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.25, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = goldBright;
          ctx.globalAlpha = a;
          drawSparkleStar(ctx, cx, cy, 4.8, spin);
          ctx.restore();
          return;
        }

        case "diamond_rain": {
          ctx.save();
          for (let i = 0; i < 24; i++) {
            const h1 = hash01(ev.seed + i * 17.3);
            const h2 = hash01(ev.seed + i * 31.7);
            const delay = h1 * 0.35;
            const du = clamp((u - delay) / 0.65, 0, 1);
            if (du <= 0.01 || du >= 1) continue;
            const x = bgW * (0.06 + h2 * 0.88) + Math.sin(time * 2 + i) * 6;
            const y = lerp(-16, bgH + 14, du);
            const vf = verticalFade(y, bgH);
            const fade = smoothstep(0, 0.14, du) * smoothstep(1, 0.76, du);
            const tw = 0.55 + 0.45 * Math.sin(time * 8 + i * 2.1);
            const a = clamp(fade * vf * tw * 0.95 * alphaBoost, 0, 0.98);
            if (a <= 0.01) continue;

            const sz = 3.2 + (i % 3) * 1.4;
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = a;
            // Faceted diamond lozenge
            ctx.fillStyle = i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? goldBright : silver;
            ctx.beginPath();
            ctx.moveTo(0, -sz);
            ctx.lineTo(sz * 0.65, 0);
            ctx.lineTo(0, sz);
            ctx.lineTo(-sz * 0.65, 0);
            ctx.closePath();
            ctx.fill();

            if (tw > 0.78) {
              drawSparkleStar(ctx, 0, 0, sz * 1.55, time * 1.5 + i);
            }
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "comet_wish": {
          const x0 = ev.dir === 1 ? bgW * 0.08 : bgW * 0.92;
          const x1 = ev.dir === 1 ? bgW * 0.9 : bgW * 0.1;
          const y0 = bgH * 0.12;
          const y1 = bgH * 0.38;
          const cu = easeInOutCubic(u);
          drawMeteorStreak(ctx, x0, y0, x1, y1, cu, "#fffbeb", goldBright, alphaBoost);

          // Trailing shimmering champagne-gold dust motes
          ctx.save();
          for (let i = 0; i < 12; i++) {
            const lag = clamp(cu - 0.03 - i * 0.022, 0, 1);
            if (lag <= 0 || lag >= cu) continue;
            const mx = lerp(x0, x1, lag) + Math.sin(i * 4.1 + time * 4) * 5;
            const my = lerp(y0, y1, lag) + Math.cos(i * 3.3 + time * 3) * 4 + i * 0.8;
            const ma = clamp((1 - i / 12) * baseAlpha * verticalFade(my, bgH), 0, 0.95);
            ctx.fillStyle = i % 2 === 0 ? goldBright : "#ffffff";
            ctx.globalAlpha = ma;
            drawSparkleStar(ctx, mx, my, 2.8 - i * 0.14, time * 3 + i);
          }
          ctx.restore();
          return;
        }

        case "grand_midnight_finale": {
          const shells = [
            { x: 0.14, y: 0.24, t0: 0.0, dur: 0.42, r: 42, c1: goldBright, c2: "#fffbeb" },
            { x: 0.86, y: 0.22, t0: 0.1, dur: 0.42, r: 42, c1: rose, c2: goldBright },
            {
              x: 0.32,
              y: 0.18,
              t0: 0.24,
              dur: 0.44,
              r: 48,
              c1: isLight ? "#2563eb" : "#60a5fa",
              c2: goldBright,
            },
            {
              x: 0.68,
              y: 0.2,
              t0: 0.34,
              dur: 0.44,
              r: 48,
              c1: isLight ? "#059669" : "#34d399",
              c2: "#fffbeb",
            },
            { x: 0.5, y: 0.16, t0: 0.48, dur: 0.48, r: 62, c1: goldBright, c2: rose },
            { x: 0.5, y: 0.26, t0: 0.56, dur: 0.42, r: 52, c1: "#fffbeb", c2: gold },
          ] as const;

          ctx.save();
          for (let i = 0; i < shells.length; i++) {
            const sh = shells[i];
            if (!sh) continue;
            const su = (u - sh.t0) / sh.dur;
            if (su <= 0 || su >= 1) continue;
            const sx = bgW * sh.x;
            const sy = clamp(bgH * sh.y, 34, Math.max(48, bgH * 0.38));
            const vf = Math.max(0.78, verticalFade(sy, bgH));
            drawMiniFireworkBurst(
              ctx,
              sx,
              sy,
              sh.r,
              su,
              i >= 4 ? 22 : 16,
              sh.c1,
              sh.c2,
              vf * alphaBoost,
            );
          }
          ctx.restore();
          return;
        }

        case "celestial_clockwork_burst": {
          const cx = bgW * 0.5;
          const cy = clamp(bgH * 0.26, 46, Math.max(60, bgH * 0.38));
          const vf = Math.max(0.76, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);
          const r = clamp(Math.min(bgW, bgH) * 0.085, 28, 44);
          const appear = easeOutBack(clamp(u * 4, 0, 1));

          ctx.save();
          drawSoftGlow(ctx, cx, cy, r * 0.45, r * 1.9, goldBright, a * 0.42);

          // Interlocking rotating Art Deco clockwork gears behind the dial
          drawArtDecoGear(
            ctx,
            cx - r * 0.85,
            cy + r * 0.45,
            r * 0.44,
            10,
            time * 0.9,
            gold,
            a * 0.72,
          );
          drawArtDecoGear(
            ctx,
            cx + r * 0.88,
            cy - r * 0.38,
            r * 0.38,
            8,
            -time * 1.15,
            goldBright,
            a * 0.72,
          );

          // Main celestial clock dial
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(appear, appear);
          ctx.globalAlpha = a;

          ctx.fillStyle = isLight ? "rgba(255, 251, 235, 0.88)" : "rgba(15, 23, 42, 0.84)";
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = gold;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
          ctx.stroke();

          // 12 radial Art Deco hour markers
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
            const inner = i % 3 === 0 ? r * 0.66 : r * 0.75;
            ctx.strokeStyle = i % 3 === 0 ? goldBright : gold;
            ctx.lineWidth = i % 3 === 0 ? 1.6 : 0.9;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
            ctx.lineTo(Math.cos(ang) * (r * 0.84), Math.sin(ang) * (r * 0.84));
            ctx.stroke();
          }

          // Hands sweeping to 12:00 at u = 0.52
          const strikeT = easeInOutCubic(clamp(u / 0.52, 0, 1));
          const minAng = lerp(-Math.PI * 0.85, -Math.PI * 0.5, strikeT);
          const hrAng = lerp(-Math.PI * 0.58, -Math.PI * 0.5, strikeT);
          ctx.lineCap = "round";
          ctx.strokeStyle = gold;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(hrAng) * r * 0.45, Math.sin(hrAng) * r * 0.45);
          ctx.stroke();

          ctx.strokeStyle = "#fffbeb";
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(minAng) * r * 0.68, Math.sin(minAng) * r * 0.68);
          ctx.stroke();
          ctx.restore();

          // Radial starlight shockwave & 12 beams upon striking midnight!
          if (u > 0.5) {
            const bu = clamp((u - 0.5) / 0.46, 0, 1);
            const ringR = r + easeOutCubic(bu) * r * 2.1;
            const ringA = clamp((1 - bu) * a, 0, 0.96);

            ctx.strokeStyle = goldBright;
            ctx.lineWidth = Math.max(0.7, 2.4 * (1 - bu));
            ctx.globalAlpha = ringA;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < 12; i++) {
              const ang = (i / 12) * Math.PI * 2;
              const sx = cx + Math.cos(ang) * ringR;
              const sy = cy + Math.sin(ang) * ringR;
              ctx.fillStyle = i % 2 === 0 ? "#fffbeb" : goldBright;
              drawSparkleStar(ctx, sx, sy, 4.8 * (1 - bu * 0.5), time * 2 + i);
            }
          }
          ctx.restore();
          return;
        }

        default:
          return;
      }
    },

    drawCap(ctx, state) {
      if (!active) return;
      const ev = active;
      const u = clamp(ev.progress, 0, 1);
      const { layout, time, isLight, alphaBoost } = state;
      const env = eventEnvelope(u, 0.14, 0.16);
      const a = clamp(env * 0.96 * alphaBoost, 0, 0.98);
      if (a <= 0.01) return;

      const gold = isLight ? "#b45309" : "#fcd34d";
      const goldBright = isLight ? "#d97706" : "#fef08a";
      const rose = isLight ? "#e11d48" : "#f472b6";
      const x = ev.capX;
      const rimY = composerTopYAtX(x, layout);

      switch (ev.id) {
        case "party_horn_toot": {
          const unfurl = Math.sin(clamp((u - 0.15) / 0.65, 0, 1) * Math.PI);
          const dir = ev.dir;
          ctx.save();
          ctx.translate(x, rimY - 3);
          ctx.scale(dir, 1);
          ctx.rotate(-0.22);
          ctx.globalAlpha = a;

          // Mouthpiece
          ctx.fillStyle = isLight ? "#1e293b" : "#f8fafc";
          ctx.fillRect(-10, -2.2, 8, 4.4);

          // Striped unfurling paper blower tube
          const tubeLen = 10 + unfurl * 24;
          ctx.fillStyle = goldBright;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(-2, -2.6, tubeLen, 5.2, 2);
          ctx.fill();
          ctx.stroke();

          // Diagonal party stripes
          ctx.strokeStyle = rose;
          ctx.lineWidth = 1.6;
          for (let sx = 2; sx < tubeLen - 3; sx += 5.5) {
            ctx.beginPath();
            ctx.moveTo(sx, -2.4);
            ctx.lineTo(sx + 2.4, 2.4);
            ctx.stroke();
          }

          // Curled paper coil at the tip when not fully unrolled
          const curlR = 3.2 * (1 - unfurl * 0.65);
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.arc(-2 + tubeLen, -curlR * 0.4, Math.max(1.2, curlR), 0, Math.PI * 2);
          ctx.fill();

          // Confetti puffs shooting out at peak toot
          if (unfurl > 0.35) {
            const puff = (unfurl - 0.35) / 0.65;
            for (let i = 0; i < 6; i++) {
              const ang = (i - 2.5) * 0.28;
              const d = 6 + puff * (12 + (i % 3) * 5);
              const px = -2 + tubeLen + Math.cos(ang) * d;
              const py = Math.sin(ang) * d;
              ctx.fillStyle = i % 2 === 0 ? goldBright : rose;
              drawSparkleStar(ctx, px, py, 2.4 * puff, time * 3 + i);
            }
          }
          ctx.restore();
          return;
        }

        case "star_wand_wave": {
          const span = getCapFlatSpan(layout, 24);
          const wx = ev.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const wy = composerTopYAtX(wx, layout) - 16 - Math.sin(u * Math.PI * 2.5) * 7;

          ctx.save();
          // Trailing sparkling starlight arc
          for (let i = 1; i <= 10; i++) {
            const lu = clamp(u - i * 0.025, 0, 1);
            const lx =
              ev.dir === 1 ? lerp(span.left, span.right, lu) : lerp(span.right, span.left, lu);
            const ly = composerTopYAtX(lx, layout) - 16 - Math.sin(lu * Math.PI * 2.5) * 7;
            ctx.fillStyle = i % 2 === 0 ? "#fffbeb" : goldBright;
            ctx.globalAlpha = a * (1 - i / 11);
            drawSparkleStar(ctx, lx, ly, 3.6 - i * 0.24, time * 3 + i);
          }

          // Golden wand handle & radiant star tip
          ctx.translate(wx, wy);
          ctx.rotate(ev.dir * 0.42 + Math.sin(time * 5) * 0.14);
          ctx.globalAlpha = a;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.lineTo(-ev.dir * 12, 16);
          ctx.stroke();

          drawSoftGlow(ctx, 0, 0, 3.2, 12, goldBright, a * 0.72);
          ctx.fillStyle = goldBright;
          drawSparkleStar(ctx, 0, 0, 7.2, time * 1.4);
          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 0, 0, 3.6, time * 1.4 + Math.PI * 0.25);
          ctx.restore();
          return;
        }

        case "top_hat_tip": {
          const rise = easeOutCubic(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const tipWave = Math.sin(clamp((u - 0.22) / 0.55, 0, 1) * Math.PI);
          const lift = tipWave * 7.5;
          const tilt = ev.dir * tipWave * 0.36;

          ctx.save();
          ctx.translate(x, rimY + 12 * (1 - rise) - lift);
          ctx.rotate(tilt);
          ctx.globalAlpha = a;

          // Brim
          ctx.fillStyle = isLight ? "#0f172a" : "#18181b";
          ctx.strokeStyle = gold;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.ellipse(0, -1.5, 13, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Crown
          ctx.beginPath();
          ctx.moveTo(-8.2, -2);
          ctx.lineTo(-9.4, -17.5);
          ctx.quadraticCurveTo(0, -19.5, 9.4, -17.5);
          ctx.lineTo(8.2, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Satin gold ribbon band
          ctx.fillStyle = goldBright;
          ctx.fillRect(-8.4, -5.8, 16.8, 3.2);

          // Gloss highlight
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.fillRect(-6.2, -16.5, 2.4, 10);

          if (tipWave > 0.3) {
            ctx.fillStyle = goldBright;
            drawSparkleStar(ctx, ev.dir * 12, -16, 4.0 * tipWave, time * 2.5);
          }
          ctx.restore();
          return;
        }

        case "champagne_tower": {
          const rise = easeOutCubic(clamp(u * 4.2, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          ctx.translate(x, rimY + 16 * (1 - rise));
          ctx.globalAlpha = a;

          // 3-2-1 pyramid of flutes filling progressively from top down
          const topFill = smoothstep(0.12, 0.36, u);
          const midFill = smoothstep(0.28, 0.54, u);
          const botFill = smoothstep(0.44, 0.72, u);

          drawMiniFlute(ctx, -7.2, 0, isLight, botFill);
          drawMiniFlute(ctx, 0, 0, isLight, botFill);
          drawMiniFlute(ctx, 7.2, 0, isLight, botFill);
          drawMiniFlute(ctx, -3.6, -14.2, isLight, midFill);
          drawMiniFlute(ctx, 3.6, -14.2, isLight, midFill);
          drawMiniFlute(ctx, 0, -28.4, isLight, topFill);

          // Golden fizz sparkles rising from the top flute
          if (topFill > 0.4) {
            drawSoftGlow(ctx, 0, -40, 2.5, 11, goldBright, a * 0.45);
            for (let i = 0; i < 6; i++) {
              const fy = -42 - ((time * 18 + i * 5) % 14);
              const fx = Math.sin(time * 4 + i * 2.1) * 5.5;
              ctx.fillStyle = i % 2 === 0 ? "#fffbeb" : goldBright;
              ctx.beginPath();
              ctx.arc(fx, fy, 1.0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
          return;
        }

        case "masquerade_mask": {
          const span = getCapFlatSpan(layout, 26);
          const mx = ev.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const my = composerTopYAtX(mx, layout) - 14 - Math.sin(u * Math.PI * 2) * 4;

          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(Math.sin(time * 2.4) * 0.08);
          ctx.globalAlpha = a;

          // Feather plume rising from one temple
          ctx.fillStyle = rose;
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(8, -2);
          ctx.quadraticCurveTo(18, -14, 10, -22);
          ctx.quadraticCurveTo(6, -13, 5, -3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Gilded Venetian mask butterfly silhouette
          ctx.fillStyle = gold;
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -3.5);
          ctx.bezierCurveTo(6, -8.5, 13, -7, 13.5, -1.5);
          ctx.bezierCurveTo(12, 4.5, 5.5, 6, 0, 2.5);
          ctx.bezierCurveTo(-5.5, 6, -12, 4.5, -13.5, -1.5);
          ctx.bezierCurveTo(-13, -7, -6, -8.5, 0, -3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Almond eye cutouts
          ctx.fillStyle = isLight ? "#fffbeb" : "#0f172a";
          ctx.beginPath();
          ctx.ellipse(-5.2, -1, 3.2, 1.8, -0.15, 0, Math.PI * 2);
          ctx.ellipse(5.2, -1, 3.2, 1.8, 0.15, 0, Math.PI * 2);
          ctx.fill();

          // Center jewel
          ctx.fillStyle = "#fffbeb";
          drawSparkleStar(ctx, 0, -1.5, 3.0, time * 1.6);
          ctx.restore();
          return;
        }

        case "golden_fountain_pair": {
          const leftX = layout.capPadX + layout.cornerRadius + 16;
          const rightX = layout.capW - layout.capPadX - layout.cornerRadius - 16;
          const erupt = smoothstep(0.08, 0.24, u) * (1 - smoothstep(0.76, 1, u));

          ctx.save();
          for (const fx of [leftX, rightX] as const) {
            const fy = composerTopYAtX(fx, layout);
            // Tiny brass fountain nozzle on shoulder
            ctx.fillStyle = gold;
            ctx.globalAlpha = a;
            ctx.fillRect(fx - 2.5, fy - 4, 5, 4.5);

            drawSoftGlow(ctx, fx, fy - 5, 2.8, 12, goldBright, a * erupt * 0.65);

            // Parabolic arcs of glittering champagne-gold sparks
            for (let i = 0; i < 14; i++) {
              const phase = (time * 1.9 + i / 14) % 1;
              const spread = (hash01(ev.seed + i * 19.7) - 0.5) * 26;
              const hMax = 20 + hash01(ev.seed + i * 7.1) * 18;
              const sx = fx + spread * phase;
              const sy = fy - 4 - Math.sin(phase * Math.PI) * hMax * erupt;
              const sa = clamp(a * erupt * (1 - phase * 0.85), 0, 1);
              ctx.fillStyle = i % 3 === 0 ? "#fffbeb" : goldBright;
              ctx.globalAlpha = sa;
              if (i % 4 === 0) {
                drawSparkleStar(ctx, sx, sy, 2.6 * (1 - phase * 0.4), time * 3 + i);
              } else {
                ctx.beginPath();
                ctx.arc(sx, sy, 1.25 * (1 - phase * 0.35), 0, Math.PI * 2);
                ctx.fill();
              }
            }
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
