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
  drawMiniFireworkBurst,
  drawSteamWisp,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type LunarBonusEventId =
  | "gold_ingot_hop"
  | "tangerine_roll"
  | "plum_blossom_gust"
  | "jade_pendant_swing"
  | "red_knot_glow"
  | "coin_shower"
  | "dumpling_steam"
  | "paper_cut_flower"
  | "drum_beats"
  | "tea_pour_steam"
  | "rabbit_moon_peek"
  | "crane_glide"
  | "lantern_riddle_drift"
  | "bamboo_sway_glow"
  | "goldfish_twirl"
  | "dragon_boat_mist"
  | "pagoda_lantern_cascade"
  | "cloud_carriage"
  | "double_koi_leap"
  | "bamboo_firework"
  | "calligraphy_brush_stroke"
  | "celestial_jade_dragon"
  | "imperial_lantern_sky";

export const LUNAR_BONUS_EVENTS: readonly WeightedEventEntry<LunarBonusEventId>[] = [
  { id: "gold_ingot_hop", rarity: "common" },
  { id: "tangerine_roll", rarity: "common" },
  { id: "plum_blossom_gust", rarity: "common" },
  { id: "jade_pendant_swing", rarity: "common" },
  { id: "red_knot_glow", rarity: "common" },
  { id: "coin_shower", rarity: "common" },
  { id: "dumpling_steam", rarity: "common" },
  { id: "paper_cut_flower", rarity: "uncommon" },
  { id: "drum_beats", rarity: "uncommon" },
  { id: "tea_pour_steam", rarity: "uncommon" },
  { id: "rabbit_moon_peek", rarity: "uncommon" },
  { id: "crane_glide", rarity: "uncommon" },
  { id: "lantern_riddle_drift", rarity: "uncommon" },
  { id: "bamboo_sway_glow", rarity: "uncommon" },
  { id: "goldfish_twirl", rarity: "uncommon" },
  { id: "dragon_boat_mist", rarity: "rare" },
  { id: "pagoda_lantern_cascade", rarity: "rare" },
  { id: "cloud_carriage", rarity: "rare" },
  { id: "double_koi_leap", rarity: "rare" },
  { id: "bamboo_firework", rarity: "rare" },
  { id: "calligraphy_brush_stroke", rarity: "rare" },
  { id: "celestial_jade_dragon", rarity: "mythic" },
  { id: "imperial_lantern_sky", rarity: "mythic" },
] as const;

interface ActiveLunarBonus {
  readonly id: LunarBonusEventId;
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

function drawPlumBlossom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  petalCol: string,
  centerCol: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = petalCol;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * size * 0.48, Math.sin(a) * size * 0.48, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = centerCol;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniKoi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  bodyCol: string,
  finCol: string,
  wiggle: number,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Flowing twin veil tail
  ctx.fillStyle = finCol;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.quadraticCurveTo(-13, -5 + wiggle * 2, -16, -3 + wiggle * 3);
  ctx.quadraticCurveTo(-12, 0, -16, 3 + wiggle * 3);
  ctx.quadraticCurveTo(-13, 5 + wiggle * 2, -7, 0);
  ctx.closePath();
  ctx.fill();

  // Pectoral fins
  ctx.beginPath();
  ctx.ellipse(1, -4.2, 4.2, 1.8, -0.45, 0, Math.PI * 2);
  ctx.ellipse(1, 4.2, 4.2, 1.8, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Plump tapered koi body
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.2, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#18181b";
  ctx.beginPath();
  ctx.arc(5.2, -1.1, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSmallKongming(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flicker: number,
  alpha: number,
  isLight: boolean,
): void {
  if (alpha <= 0.01) return;
  const wTop = size;
  const wBot = size * 0.62;
  const h = size * 1.5;

  ctx.save();
  ctx.translate(x, y);
  drawSoftGlow(ctx, 0, 0, size * 0.7, size * 2.5, isLight ? "#f59e0b" : "#fbbf24", alpha * 0.42);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const grad = ctx.createLinearGradient(0, -h * 0.65, 0, h * 0.45);
  grad.addColorStop(0, isLight ? "#dc2626" : "#ef4444");
  grad.addColorStop(0.55, "#f97316");
  grad.addColorStop(1, "#fef08a");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-wBot, h * 0.42);
  ctx.quadraticCurveTo(-wTop * 1.05, -h * 0.1, -wTop * 0.7, -h * 0.6);
  ctx.quadraticCurveTo(0, -h * 0.82, wTop * 0.7, -h * 0.6);
  ctx.quadraticCurveTo(wTop * 1.05, -h * 0.1, wBot, h * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(0, h * 0.28, size * (0.28 + flicker * 0.08), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createLunarBonusPack(): ThemeEventPack<LunarBonusEventId> {
  let active: ActiveLunarBonus | null = null;

  const durations: Readonly<Record<LunarBonusEventId, number>> = {
    gold_ingot_hop: 7.4,
    tangerine_roll: 7.8,
    plum_blossom_gust: 8.6,
    jade_pendant_swing: 8.4,
    red_knot_glow: 7.6,
    coin_shower: 7.4,
    dumpling_steam: 8.2,
    paper_cut_flower: 8.4,
    drum_beats: 7.6,
    tea_pour_steam: 8.8,
    rabbit_moon_peek: 8.2,
    crane_glide: 10.2,
    lantern_riddle_drift: 9.4,
    bamboo_sway_glow: 9.2,
    goldfish_twirl: 9.0,
    dragon_boat_mist: 10.4,
    pagoda_lantern_cascade: 9.2,
    cloud_carriage: 10.0,
    double_koi_leap: 7.8,
    bamboo_firework: 7.4,
    calligraphy_brush_stroke: 8.6,
    celestial_jade_dragon: 11.4,
    imperial_lantern_sky: 11.8,
  };

  return {
    entries: LUNAR_BONUS_EVENTS,

    isActive() {
      return active !== null;
    },

    clear() {
      active = null;
    },

    launch(id, layout) {
      const margin = pickMarginAnchorX(layout);
      const span = getCapFlatSpan(layout, 28);
      const capX = span.left + span.span * (0.22 + Math.random() * 0.56);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const anchorY = layout.bgH * (0.24 + Math.random() * 0.28);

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
      const goldBright = isLight ? "#d97706" : "#fde047";
      const crimson = isLight ? "#dc2626" : "#ef4444";
      const jade = isLight ? "#059669" : "#34d399";
      const jadeLight = isLight ? "#10b981" : "#6ee7b7";

      switch (ev.id) {
        case "plum_blossom_gust": {
          const pink = isLight ? "#e11d48" : "#fda4af";
          for (let i = 0; i < 9; i++) {
            const h1 = hash01(ev.seed + i * 11.7);
            const h2 = hash01(ev.seed + i * 27.3);
            const delay = h1 * 0.28;
            const bu = clamp((u - delay) / 0.72, 0, 1);
            if (bu <= 0.01 || bu >= 1) continue;
            const x = ev.dir === 1 ? lerp(-24, bgW + 24, bu) : lerp(bgW + 24, -24, bu);
            const y = bgH * (0.18 + h2 * 0.42) + Math.sin(bu * Math.PI * 3 + i) * 16;
            const vf = verticalFade(y, bgH);
            const a = clamp(baseAlpha * vf, 0, 0.95);
            drawPlumBlossom(
              ctx,
              x,
              y,
              4.2 + (i % 3) * 1.4,
              time * (1.8 + h1 * 1.6) + i,
              i % 3 === 0 ? crimson : pink,
              goldBright,
              a,
            );
          }
          return;
        }

        case "jade_pendant_swing": {
          const drop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const cx = ev.anchorX;
          const topY = clamp(bgH * 0.14, 18, 56);
          const sway = Math.sin(time * 2.1 + ev.seed) * 0.16;
          const a = clamp(baseAlpha * drop, 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          ctx.translate(cx, topY);
          ctx.rotate(sway);
          ctx.globalAlpha = a;

          // Red silk cord
          ctx.strokeStyle = crimson;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -24);
          ctx.lineTo(0, 10);
          ctx.stroke();

          // Carved celadon-jade bi disc with central hole
          drawSoftGlow(ctx, 0, 22, 6, 18, jadeLight, a * 0.35);
          ctx.strokeStyle = jade;
          ctx.lineWidth = 5.2;
          ctx.beginPath();
          ctx.arc(0, 22, 9.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = jadeLight;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(0, 22, 9.5, -2.4, -0.6);
          ctx.stroke();

          // Gold bead & red silk tassel below disc
          ctx.fillStyle = goldBright;
          ctx.beginPath();
          ctx.arc(0, 34.5, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = crimson;
          ctx.lineWidth = 1.1;
          for (const dx of [-2.4, -0.8, 0.8, 2.4] as const) {
            ctx.beginPath();
            ctx.moveTo(0, 36.5);
            ctx.lineTo(dx * 1.5, 48 + (Math.abs(dx) < 1 ? 2 : 0));
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "red_knot_glow": {
          const cx = ev.anchorX;
          const cy = clamp(bgH * 0.34, 48, Math.max(64, bgH * 0.48));
          const pulse = 0.86 + 0.14 * Math.sin(time * 3.8);
          const a = clamp(baseAlpha * Math.max(0.7, verticalFade(cy, bgH)), 0, 0.96);

          ctx.save();
          ctx.translate(cx, cy);
          drawSoftGlow(ctx, 0, 0, 8, 26 * pulse, goldBright, a * 0.44);
          ctx.globalAlpha = a;

          // Ornate diamond Chinese mystic knot (zhongguojie)
          ctx.strokeStyle = crimson;
          ctx.lineWidth = 2.6;
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(13, 0);
          ctx.lineTo(0, 13);
          ctx.lineTo(-13, 0);
          ctx.closePath();
          ctx.stroke();

          // Corner loops
          for (const [lx, ly] of [
            [0, -15],
            [15, 0],
            [0, 15],
            [-15, 0],
          ] as const) {
            ctx.beginPath();
            ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Inner woven gold-accented diamond lattice
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-6.5, -6.5);
          ctx.lineTo(6.5, 6.5);
          ctx.moveTo(6.5, -6.5);
          ctx.lineTo(-6.5, 6.5);
          ctx.stroke();

          // Tassel
          ctx.strokeStyle = crimson;
          ctx.lineWidth = 1.2;
          for (const tx of [-2.2, 0, 2.2] as const) {
            ctx.beginPath();
            ctx.moveTo(0, 18.5);
            ctx.lineTo(tx * 1.4, 29);
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "coin_shower": {
          ctx.save();
          for (let i = 0; i < 14; i++) {
            const h1 = hash01(ev.seed + i * 19.1);
            const h2 = hash01(ev.seed + i * 37.3);
            const delay = h1 * 0.34;
            const cu = clamp((u - delay) / 0.66, 0, 1);
            if (cu <= 0.01 || cu >= 1) continue;
            const x =
              ev.anchorX +
              (h2 - 0.5) * Math.max(44, ev.marginW * 0.72) +
              Math.sin(time * 3 + i) * 5;
            const y = lerp(-18, bgH + 14, cu);
            const vf = verticalFade(y, bgH);
            const a = clamp(baseAlpha * vf, 0, 0.96);
            if (a <= 0.01) continue;

            const spin = Math.max(0.24, Math.abs(Math.cos(time * (4.5 + h1 * 3) + i)));
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.sin(time * 2 + i) * 0.22);
            ctx.scale(spin, 1);
            ctx.globalAlpha = a;

            // Brass coin body
            ctx.fillStyle = gold;
            ctx.strokeStyle = goldBright;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Traditional square center hole
            ctx.fillStyle = isLight ? "#fffbeb" : "#18181b";
            ctx.fillRect(-1.9, -1.9, 3.8, 3.8);
            ctx.strokeRect(-1.9, -1.9, 3.8, 3.8);
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "paper_cut_flower": {
          const bloom = easeOutBack(clamp(u * 3.2, 0, 1)) * (1 - smoothstep(0.8, 1, u));
          const cx = ev.anchorX;
          const cy = clamp(bgH * 0.34, 48, Math.max(64, bgH * 0.48));
          const r = clamp(ev.marginW * 0.3, 18, 28) * bloom;
          if (r <= 2) return;
          const a = clamp(baseAlpha * Math.max(0.7, verticalFade(cy, bgH)), 0, 0.96);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(time * 0.25);
          drawSoftGlow(ctx, 0, 0, r * 0.35, r * 1.45, goldBright, a * 0.34);
          ctx.globalAlpha = a;

          // 8-fold crimson paper-cut lotus petals
          for (let i = 0; i < 8; i++) {
            ctx.save();
            ctx.rotate((i / 8) * Math.PI * 2);
            ctx.fillStyle = crimson;
            ctx.strokeStyle = goldBright;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.18);
            ctx.quadraticCurveTo(r * 0.36, -r * 0.55, 0, -r);
            ctx.quadraticCurveTo(-r * 0.36, -r * 0.55, 0, -r * 0.18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Delicate inner cutout diamond
            ctx.fillStyle = goldBright;
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.42);
            ctx.lineTo(r * 0.1, -r * 0.58);
            ctx.lineTo(0, -r * 0.74);
            ctx.lineTo(-r * 0.1, -r * 0.58);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          ctx.fillStyle = goldBright;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "drum_beats": {
          const cx = ev.anchorX;
          const cy = bgH - 36;
          const beatPhase = (time * 2.6) % 1;
          const thump = beatPhase < 0.18 ? Math.sin((beatPhase / 0.18) * Math.PI) : 0;
          const a = baseAlpha;

          ctx.save();
          ctx.translate(cx, cy);

          // Expanding concentric golden sound rings on each beat
          for (let ring = 0; ring < 2; ring++) {
            const rp = (beatPhase + ring * 0.5) % 1;
            ctx.strokeStyle = goldBright;
            ctx.lineWidth = Math.max(0.6, 1.8 * (1 - rp));
            ctx.globalAlpha = a * (1 - rp) * 0.78;
            ctx.beginPath();
            ctx.arc(0, 0, 14 + rp * 26, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Crimson Chinese festival drum body
          const sc = 1 + thump * 0.08;
          ctx.scale(sc, sc);
          ctx.globalAlpha = a;
          ctx.fillStyle = crimson;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 10.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Cream drumhead with golden stud ring
          ctx.fillStyle = "#fef3c7";
          ctx.beginPath();
          ctx.ellipse(0, 0, 9.5, 7.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            ctx.fillStyle = goldBright;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 11.4, Math.sin(ang) * 8.4, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "crane_glide": {
          const cx = ev.dir === 1 ? lerp(-48, bgW + 48, u) : lerp(bgW + 48, -48, u);
          const cy =
            clamp(bgH * 0.24, 34, Math.max(48, bgH * 0.38)) + Math.sin(u * Math.PI * 2.4) * 10;
          const vf = Math.max(0.72, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);
          const flap = Math.sin(time * 4.2);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(ev.dir, 1);
          ctx.globalAlpha = a;

          const bodyCol = isLight ? "#f8fafc" : "#ffffff";
          const darkTip = "#1e293b";

          // Far wing
          ctx.fillStyle = isLight ? "#e2e8f0" : "#f1f5f9";
          ctx.beginPath();
          ctx.moveTo(0, -1);
          ctx.quadraticCurveTo(-6, -15 + flap * 10, -18, -10 + flap * 12);
          ctx.quadraticCurveTo(-10, -2 + flap * 5, -2, 0);
          ctx.closePath();
          ctx.fill();

          // Slender trailing legs
          ctx.strokeStyle = darkTip;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-8, 1.5);
          ctx.lineTo(-22, 3.2);
          ctx.moveTo(-8, 2.5);
          ctx.lineTo(-20, 5.0);
          ctx.stroke();

          // Graceful body & outstretched neck
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.ellipse(-2, 0.5, 9.5, 3.8, -0.06, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = bodyCol;
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(6, -0.5);
          ctx.quadraticCurveTo(13, -3.5, 18, -2.5);
          ctx.stroke();

          // Iconic red crown & pointed gold beak
          ctx.fillStyle = crimson;
          ctx.beginPath();
          ctx.arc(17.5, -4.1, 1.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.moveTo(19, -2.8);
          ctx.lineTo(24.5, -2.0);
          ctx.lineTo(19, -1.2);
          ctx.closePath();
          ctx.fill();

          // Near wing with black primary feathers
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.quadraticCurveTo(-4, -17 + flap * 12, -19, -9 + flap * 15);
          ctx.quadraticCurveTo(-9, 1 + flap * 6, -3, 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = darkTip;
          ctx.beginPath();
          ctx.moveTo(-13, -10 + flap * 13);
          ctx.lineTo(-19, -9 + flap * 15);
          ctx.lineTo(-14, -4 + flap * 11);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }

        case "lantern_riddle_drift": {
          const cx = ev.anchorX + Math.sin(u * Math.PI * 2.2 + ev.seed) * 10;
          const cy = lerp(bgH + 34, -36, u);
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          ctx.translate(cx, cy);
          drawSoftGlow(ctx, 0, 0, 7, 24, goldBright, a * 0.45);
          ctx.globalAlpha = a;

          // Hexagonal palace lantern frame
          ctx.fillStyle = crimson;
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(-6, -11);
          ctx.lineTo(6, -11);
          ctx.lineTo(10.5, 0);
          ctx.lineTo(6, 11);
          ctx.lineTo(-6, 11);
          ctx.lineTo(-10.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Warm parchment inner panel
          ctx.fillStyle = "#fef08a";
          ctx.globalAlpha = a * (0.78 + 0.2 * Math.sin(time * 5));
          ctx.fillRect(-5.2, -7.5, 10.4, 15);

          // Hanging riddle scroll strip fluttering below
          ctx.globalAlpha = a;
          const sway = Math.sin(time * 3.2) * 2.4;
          ctx.fillStyle = "#fffbeb";
          ctx.strokeStyle = crimson;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-2.8, 12);
          ctx.lineTo(2.8, 12);
          ctx.lineTo(2.8 + sway, 26);
          ctx.lineTo(-2.8 + sway, 26);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "bamboo_sway_glow": {
          const rise = easeOutCubic(clamp(u * 3.2, 0, 1)) * (1 - smoothstep(0.8, 1, u));
          const baseX = ev.anchorX;
          const baseY = bgH + 4;
          const a = clamp(baseAlpha * rise, 0, 0.96);
          if (a <= 0.01) return;

          const stalks = [
            { dx: -10, h: 66, lean: -0.08, phase: 0.2 },
            { dx: 0, h: 86, lean: 0.04, phase: 1.4 },
            { dx: 11, h: 56, lean: 0.12, phase: 2.7 },
          ] as const;

          ctx.save();
          for (const st of stalks) {
            const sway = Math.sin(time * 1.4 + st.phase) * 5;
            const topX = baseX + st.dx + st.lean * st.h + sway;
            const topY = baseY - st.h * rise;

            ctx.strokeStyle = jade;
            ctx.lineWidth = 3.0;
            ctx.lineCap = "round";
            ctx.globalAlpha = a * 0.9;
            ctx.beginPath();
            ctx.moveTo(baseX + st.dx, baseY);
            ctx.quadraticCurveTo(baseX + st.dx + sway * 0.4, (baseY + topY) * 0.5, topX, topY);
            ctx.stroke();

            // Bamboo segment rings & pointed jade leaves
            for (let seg = 1; seg <= 3; seg++) {
              const frac = seg / 4;
              const sx = lerp(baseX + st.dx, topX, frac);
              const sy = lerp(baseY, topY, frac);
              ctx.strokeStyle = jadeLight;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(sx - 2.6, sy);
              ctx.lineTo(sx + 2.6, sy);
              ctx.stroke();

              // Pair of leaves
              ctx.fillStyle = jadeLight;
              ctx.beginPath();
              ctx.ellipse(sx + 6, sy - 3, 5.5, 1.8, -0.35, 0, Math.PI * 2);
              ctx.ellipse(sx - 5.5, sy - 4, 4.8, 1.6, 0.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Floating golden lucky fireflies around bamboo
          for (let i = 0; i < 5; i++) {
            const fx = baseX + Math.sin(time * 1.8 + i * 2.3) * 18;
            const fy = baseY - 22 - i * 13 + Math.cos(time * 2.2 + i) * 5;
            drawSoftGlow(ctx, fx, fy, 1.5, 6.5, goldBright, a * 0.72);
          }
          ctx.restore();
          return;
        }

        case "goldfish_twirl": {
          const cx = ev.anchorX;
          const cy = clamp(bgH * 0.36, 48, Math.max(66, bgH * 0.52));
          const vf = Math.max(0.7, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.96);
          const orbitR = clamp(ev.marginW * 0.24, 15, 24);
          const ang = u * Math.PI * 3.4;

          ctx.save();
          drawSoftGlow(ctx, cx, cy, 4, orbitR * 1.35, goldBright, a * 0.22);
          const wig = Math.sin(time * 9);
          // Vermilion goldfish
          const x1 = cx + Math.cos(ang) * orbitR;
          const y1 = cy + Math.sin(ang) * orbitR;
          drawMiniKoi(ctx, x1, y1, ang + Math.PI * 0.5, 0.92, crimson, "#fca5a5", wig, a);
          // Golden goldfish chasing opposite in yin-yang circle
          const x2 = cx + Math.cos(ang + Math.PI) * orbitR;
          const y2 = cy + Math.sin(ang + Math.PI) * orbitR;
          drawMiniKoi(ctx, x2, y2, ang + Math.PI * 1.5, 0.92, goldBright, "#fef9c3", -wig, a);
          ctx.restore();
          return;
        }

        case "dragon_boat_mist": {
          const bx = ev.dir === 1 ? lerp(-64, bgW + 64, u) : lerp(bgW + 64, -64, u);
          const by = bgH - 16 + Math.sin(time * 3.2) * 1.8;
          const a = baseAlpha;

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(ev.dir, 1);
          ctx.globalAlpha = a;

          // Golden water reflection ripple beneath hull
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.0;
          ctx.globalAlpha = a * 0.52;
          ctx.beginPath();
          ctx.moveTo(-26, 6);
          ctx.lineTo(28, 6);
          ctx.stroke();

          ctx.globalAlpha = a;
          // Ornate slender vermilion dragon-boat hull
          ctx.fillStyle = crimson;
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-24, 2);
          ctx.quadraticCurveTo(0, 6.5, 22, 1.5);
          ctx.lineTo(27, -7);
          ctx.quadraticCurveTo(22, -4, 18, -2);
          ctx.lineTo(-20, -2);
          ctx.lineTo(-27, -6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Carved golden dragon head prow & glowing bow lantern
          ctx.fillStyle = goldBright;
          ctx.beginPath();
          ctx.arc(26.5, -7.5, 3.0, 0, Math.PI * 2);
          ctx.fill();
          drawSoftGlow(ctx, 29, -4, 2, 9, goldBright, a * 0.65);

          // Rhythmic miniature paddling oars
          const strokeAng = Math.sin(time * 7.5) * 0.55;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.2;
          for (const ox of [-10, -2, 6] as const) {
            ctx.beginPath();
            ctx.moveTo(ox, -1);
            ctx.lineTo(ox - Math.sin(strokeAng) * 5, 7.5);
            ctx.stroke();
          }
          ctx.restore();
          return;
        }

        case "pagoda_lantern_cascade": {
          const cx = ev.anchorX;
          ctx.save();
          // Vertical gold silk cord
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.0;
          ctx.globalAlpha = baseAlpha * 0.65;
          ctx.beginPath();
          ctx.moveTo(cx, bgH * 0.1);
          ctx.lineTo(cx, bgH * 0.78);
          ctx.stroke();

          for (let i = 0; i < 6; i++) {
            const lit = smoothstep(i * 0.1, i * 0.1 + 0.18, u);
            if (lit <= 0.02) continue;
            const ly = lerp(bgH * 0.16, bgH * 0.72, i / 5);
            const lx = cx + Math.sin(time * 1.8 + i * 0.9) * 3.5;
            const vf = verticalFade(ly, bgH);
            const a = clamp(baseAlpha * lit * vf, 0, 0.98);
            drawSoftGlow(ctx, lx, ly, 4.5, 16, goldBright, a * 0.52);

            ctx.fillStyle = crimson;
            ctx.strokeStyle = goldBright;
            ctx.lineWidth = 0.9;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.ellipse(lx, ly, 6.2, 5.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(lx, ly, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "cloud_carriage": {
          const cx = ev.dir === 1 ? lerp(-46, bgW + 46, u) : lerp(bgW + 46, -46, u);
          const cy = clamp(bgH * 0.26, 38, Math.max(54, bgH * 0.4)) + Math.sin(u * Math.PI * 2) * 8;
          const vf = Math.max(0.74, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);

          ctx.save();
          ctx.translate(cx, cy);
          // Luminous levitating pearl cradled above the auspicious cloud
          const pearlY = -12 + Math.sin(time * 3.5) * 2.2;
          drawSoftGlow(ctx, 0, pearlY, 4.5, 18, goldBright, a * 0.75);
          ctx.fillStyle = "#fffbeb";
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(0, pearlY, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = goldBright;
          drawSparkleStar(ctx, 0, pearlY, 7.2, time * 1.4);

          // Auspicious golden ruyi cloud scroll
          ctx.fillStyle = isLight ? "rgba(217, 119, 6, 0.28)" : "rgba(253, 224, 71, 0.24)";
          ctx.strokeStyle = goldBright;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-22, 4);
          ctx.quadraticCurveTo(-24, -4, -14, -4);
          ctx.quadraticCurveTo(-10, -11, 0, -9);
          ctx.quadraticCurveTo(10, -11, 14, -4);
          ctx.quadraticCurveTo(24, -4, 22, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "double_koi_leap": {
          const cx = ev.anchorX;
          const baseY = bgH - 10;
          const span = clamp(ev.marginW * 0.34, 24, 46);
          const leapH = clamp(bgH * 0.3, 68, 130);
          const lu = clamp(u * 1.08, 0, 1);

          ctx.save();
          // Golden & crimson koi leaping in symmetrical crossing yin-yang arcs
          const configs = [
            { dir: 1 as const, body: goldBright, fin: "#fef9c3" },
            { dir: -1 as const, body: crimson, fin: "#fca5a5" },
          ] as const;

          for (const k of configs) {
            const x0 = cx - k.dir * span;
            const x1 = cx + k.dir * span;
            const kx = lerp(x0, x1, lu);
            const ky = baseY - Math.sin(lu * Math.PI) * leapH;
            const dx = x1 - x0;
            const dy = -Math.cos(lu * Math.PI) * Math.PI * leapH;
            const ang = Math.atan2(dy, dx);
            const a = clamp(baseAlpha * verticalFade(ky, bgH), 0, 0.98);
            drawMiniKoi(ctx, kx, ky, ang, 1.05, k.body, k.fin, Math.sin(time * 10) * k.dir, a);
          }

          // Glittering water splash droplets at apex
          for (let i = 0; i < 8; i++) {
            const px = cx + (hash01(ev.seed + i * 13.7) - 0.5) * span * 1.4;
            const py =
              baseY - Math.sin(lu * Math.PI) * leapH * (0.4 + hash01(ev.seed + i * 7.3) * 0.6);
            ctx.fillStyle = i % 2 === 0 ? goldBright : "#ffffff";
            ctx.globalAlpha = baseAlpha * 0.75;
            ctx.beginPath();
            ctx.arc(px, py, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "bamboo_firework": {
          const cx = ev.anchorX;
          const cy = clamp(bgH * 0.25, 40, Math.max(56, bgH * 0.4));
          const vf = Math.max(0.75, verticalFade(cy, bgH));
          drawMiniFireworkBurst(ctx, cx, cy, 46, u, 20, crimson, goldBright, vf * alphaBoost);
          if (u > 0.14 && u < 0.88) {
            drawMiniFireworkBurst(
              ctx,
              cx,
              cy,
              24,
              clamp((u - 0.14) / 0.74, 0, 1),
              12,
              goldBright,
              "#fffbeb",
              vf * alphaBoost * 0.9,
            );
          }
          return;
        }

        case "calligraphy_brush_stroke": {
          const cx = bgW * 0.5;
          const cy = clamp(bgH * 0.26, 40, Math.max(56, bgH * 0.38));
          const rx = clamp(bgW * 0.16, 48, 94);
          const ry = clamp(bgH * 0.075, 18, 32);
          const vf = Math.max(0.75, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.96);
          const drawU = easeInOutCubic(clamp(u * 1.35, 0, 1));
          const fadeOut = 1 - smoothstep(0.76, 1, u);

          ctx.save();
          ctx.lineCap = "round";
          const steps = 42;
          for (let i = 1; i <= steps; i++) {
            const t1 = (i / steps) * drawU;
            const t0 = ((i - 1) / steps) * drawU;
            if (t1 <= 0.001) continue;
            // Sweeping auspicious dragon-swirl calligraphy flourish
            const x0 = cx + (t0 - 0.5) * rx * 2 + Math.sin(t0 * Math.PI * 2.5) * 18;
            const y0 = cy + Math.sin(t0 * Math.PI * 2.2) * ry;
            const x1 = cx + (t1 - 0.5) * rx * 2 + Math.sin(t1 * Math.PI * 2.5) * 18;
            const y1 = cy + Math.sin(t1 * Math.PI * 2.2) * ry;
            const pressure = 1.4 + Math.sin(t1 * Math.PI) * 4.2;

            ctx.strokeStyle = i % 4 === 0 ? crimson : goldBright;
            ctx.lineWidth = pressure;
            ctx.globalAlpha = a * fadeOut * 0.9;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }

          // Floating gold-leaf flecks along the brush path
          for (let s = 0; s < 7; s++) {
            const st = (s / 6) * drawU;
            const sx = cx + (st - 0.5) * rx * 2 + Math.sin(st * Math.PI * 2.5) * 18;
            const sy = cy + Math.sin(st * Math.PI * 2.2) * ry - 5;
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = a * fadeOut * 0.88;
            drawSparkleStar(ctx, sx, sy, 2.8, time * 2 + s);
          }
          ctx.restore();
          return;
        }

        case "celestial_jade_dragon": {
          const cx = bgW * 0.5;
          const cy = clamp(bgH * 0.28, 46, Math.max(64, bgH * 0.42));
          const rx = clamp(bgW * 0.36, 95, 220);
          const ry = clamp(bgH * 0.13, 28, 58);
          const vf = Math.max(0.75, verticalFade(cy, bgH));
          const a = clamp(baseAlpha * vf, 0, 0.98);
          const segCount = 24;

          ctx.save();
          // Figure-8 lemniscate path
          const headT = u * Math.PI * 2;
          const samplePos = (t: number): { readonly x: number; readonly y: number } => ({
            x: cx + Math.sin(t) * rx * ev.dir,
            y: cy + Math.sin(t * 2) * ry,
          });

          // Luminous crimson-gold pearl ahead of the jade dragon
          const pearl = samplePos(headT + 0.18);
          drawSoftGlow(ctx, pearl.x, pearl.y, 4.2, 18, goldBright, a * 0.8);
          ctx.fillStyle = "#fffbeb";
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(pearl.x, pearl.y, 3.2, 0, Math.PI * 2);
          ctx.fill();

          // Emerald-jade & burnished-gold segmented body
          for (let i = segCount - 1; i >= 0; i--) {
            const t = headT - i * 0.055;
            const p = samplePos(t);
            const r = i === 0 ? 6.4 : lerp(6.2, 1.8, i / segCount);

            if (i % 4 === 0) {
              drawSoftGlow(ctx, p.x, p.y, r * 0.7, r * 2.2, jadeLight, a * 0.3);
            }

            ctx.fillStyle = i % 2 === 0 ? jade : jadeLight;
            ctx.strokeStyle = goldBright;
            ctx.lineWidth = i === 0 ? 1.2 : 0.75;
            ctx.globalAlpha = a * 0.96;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Golden horns & glowing eyes on head
            if (i === 0) {
              const prev = samplePos(headT - 0.055);
              const ang = Math.atan2(p.y - prev.y, p.x - prev.x);
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(ang);
              ctx.strokeStyle = goldBright;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(-2, -4);
              ctx.lineTo(-9, -9);
              ctx.moveTo(-2, 4);
              ctx.lineTo(-9, 9);
              ctx.stroke();
              ctx.fillStyle = "#fffbeb";
              ctx.beginPath();
              ctx.arc(2.5, -2.0, 1.35, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          ctx.restore();
          return;
        }

        case "imperial_lantern_sky": {
          ctx.save();
          for (let i = 0; i < 16; i++) {
            const h1 = hash01(ev.seed + i * 13.3);
            const h2 = hash01(ev.seed + i * 29.7);
            const h3 = hash01(ev.seed + i * 47.1);
            const delay = h1 * 0.25;
            const lu = clamp((u - delay) / 0.75, 0, 1);
            if (lu <= 0.01 || lu >= 1) continue;

            const lx = bgW * (0.06 + h2 * 0.88) + Math.sin(time * 1.1 + i * 1.7) * 10;
            const ly = lerp(bgH + 26 + h3 * 24, -36, lu);
            const sz = 5.2 + h3 * 5.2;
            const vf = verticalFade(ly, bgH);
            const a = clamp(baseAlpha * vf * (0.72 + h3 * 0.26), 0, 0.96);
            const flicker = 0.5 + 0.5 * Math.sin(time * 5.4 + i * 2.1);
            drawSmallKongming(ctx, lx, ly, sz, flicker, a, isLight);

            // Golden stardust sparkles drifting between the rising lanterns
            if (i % 2 === 0) {
              ctx.fillStyle = goldBright;
              ctx.globalAlpha = a * 0.82;
              drawSparkleStar(ctx, lx + 12, ly + 8, 2.5, time * 1.6 + i);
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

      const gold = isLight ? "#b45309" : "#fbbf24";
      const goldBright = isLight ? "#d97706" : "#fde047";
      const jade = isLight ? "#15803d" : "#22c55e";
      const x = ev.capX;
      const rimY = composerTopYAtX(x, layout);

      switch (ev.id) {
        case "gold_ingot_hop": {
          const span = getCapFlatSpan(layout, 24);
          const ix = ev.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const hop = Math.abs(Math.sin(u * Math.PI * 5));
          const iy = composerTopYAtX(ix, layout) - 2 - hop * 12;

          ctx.save();
          ctx.translate(ix, iy);
          ctx.rotate(Math.sin(u * Math.PI * 5) * 0.12 * ev.dir);
          drawSoftGlow(ctx, 0, -4, 4, 14, goldBright, a * 0.42);
          ctx.globalAlpha = a;

          // Curved sycee (yuanbao) gold ingot boat + center dome
          ctx.fillStyle = goldBright;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(0, -6.5, 4.6, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.moveTo(-10.5, -7.5);
          ctx.quadraticCurveTo(0, -3.5, 10.5, -7.5);
          ctx.quadraticCurveTo(8.5, 0.5, 5.5, 1);
          ctx.lineTo(-5.5, 1);
          ctx.quadraticCurveTo(-8.5, 0.5, -10.5, -7.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fffbeb";
          drawSparkleStar(ctx, 0, -10.5, 3.0 * (0.5 + hop * 0.5), time * 2);
          ctx.restore();
          return;
        }

        case "tangerine_roll": {
          const span = getCapFlatSpan(layout, 24);
          const tx = ev.dir === 1 ? lerp(span.left, span.right, u) : lerp(span.right, span.left, u);
          const r = 7.4;
          const ty = composerTopYAtX(tx, layout) - r;
          const rollAng = ((tx - span.left) / r) * ev.dir;

          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(rollAng);
          ctx.globalAlpha = a;

          // Glossy mandarin orange body
          const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, r);
          grad.addColorStop(0, "#fdba74");
          grad.addColorStop(0.55, "#f97316");
          grad.addColorStop(1, "#c2410c");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.06, r * 0.94, 0, 0, Math.PI * 2);
          ctx.fill();

          // Fresh jade leaf & tiny stem
          ctx.fillStyle = jade;
          ctx.beginPath();
          ctx.ellipse(3.6, -r * 0.95, 4.2, 2.0, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.85);
          ctx.lineTo(0, -r * 1.15);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "dumpling_steam": {
          const rise = easeOutCubic(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          ctx.translate(x, rimY + 14 * (1 - rise));
          ctx.globalAlpha = a;

          // 3 pleated golden dumplings peeking above steamer rim
          for (const dx of [-5.5, 0, 5.5] as const) {
            ctx.fillStyle = "#fef3c7";
            ctx.strokeStyle = gold;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(dx, -9.5, 4.0, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Woven bamboo steamer basket
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.strokeStyle = isLight ? "#78350f" : "#fde68a";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(-12, -9.5, 24, 9.5, 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-12, -5);
          ctx.lineTo(12, -5);
          ctx.stroke();

          // Fragrant curling steam wisps
          const steamCol = isLight ? "rgba(180, 83, 9, 0.55)" : "rgba(254, 243, 199, 0.72)";
          for (let s = 0; s < 3; s++) {
            drawSteamWisp(ctx, (s - 1) * 6, -13, 16, time * 2.6 + s * 1.8, steamCol, a * 0.82);
          }
          ctx.restore();
          return;
        }

        case "tea_pour_steam": {
          const rise = easeOutCubic(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const pour = smoothstep(0.18, 0.38, u) * (1 - smoothstep(0.68, 0.84, u));
          ctx.save();
          ctx.translate(x, rimY + 12 * (1 - rise));
          ctx.globalAlpha = a;

          // Porcelain teacup on right
          ctx.fillStyle = "#f8fafc";
          ctx.strokeStyle = isLight ? "#0f766e" : "#2dd4bf";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(6, -6.5);
          ctx.lineTo(14.5, -6.5);
          ctx.quadraticCurveTo(13.5, 0, 10.2, 0);
          ctx.quadraticCurveTo(7, 0, 6, -6.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Tipping celadon porcelain teapot on left
          ctx.save();
          ctx.translate(-8, -16);
          ctx.rotate(pour * 0.42);
          ctx.fillStyle = isLight ? "#ccfbf1" : "#99f6e4";
          ctx.strokeStyle = isLight ? "#0f766e" : "#14b8a6";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.2, 5.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Spout & handle
          ctx.beginPath();
          ctx.moveTo(6.5, -1);
          ctx.quadraticCurveTo(11, -2, 12.5, -5);
          ctx.moveTo(-6.8, -2);
          ctx.arc(-7.5, 0, 3.2, -Math.PI * 0.5, Math.PI * 0.5, true);
          ctx.stroke();
          // Lid knob
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.arc(0, -6.2, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Slender amber tea stream & rising steam wisps
          if (pour > 0.1) {
            ctx.strokeStyle = "#f59e0b";
            ctx.lineWidth = 1.35;
            ctx.globalAlpha = a * pour;
            ctx.beginPath();
            ctx.moveTo(5.5, -14.5);
            ctx.quadraticCurveTo(9.5, -11, 10.2, -6);
            ctx.stroke();

            const steamCol = isLight ? "rgba(180, 83, 9, 0.55)" : "rgba(254, 243, 199, 0.72)";
            drawSteamWisp(ctx, 10.2, -7.5, 16 * pour, time * 2.8, steamCol, a * pour * 0.85);
          }
          ctx.restore();
          return;
        }

        case "rabbit_moon_peek": {
          const peek = easeOutBack(clamp(u * 3.8, 0, 1)) * (1 - smoothstep(0.8, 1, u));
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          ctx.translate(x, rimY + 18 * (1 - peek));
          drawSoftGlow(ctx, 0, -10, 6, 18, goldBright, a * 0.36);
          ctx.globalAlpha = a;

          const fur = isLight ? "#f1f5f9" : "#fffbeb";
          const earInner = isLight ? "#fb7185" : "#fda4af";
          const twitch = Math.sin(time * 5.2) * 0.08;

          // Long twitching rabbit ears
          for (const side of [-1, 1] as const) {
            ctx.save();
            ctx.translate(side * 3.6, -12.5);
            ctx.rotate(side * 0.18 + (side === 1 ? twitch : 0));
            ctx.fillStyle = fur;
            ctx.strokeStyle = isLight ? "#94a3b8" : "#fde68a";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.ellipse(0, -6.5, 2.5, 6.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = earInner;
            ctx.beginPath();
            ctx.ellipse(0, -6.2, 1.1, 4.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Round jade-white head & paws resting on rim
          ctx.fillStyle = fur;
          ctx.strokeStyle = isLight ? "#94a3b8" : "#fde68a";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(0, -7.5, 7.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Ruby eyes & tiny nose
          const blink = Math.sin(time * 2.2) > 0.94;
          ctx.fillStyle = "#dc2626";
          if (blink) {
            ctx.fillRect(-4.2, -8.5, 2.6, 0.9);
            ctx.fillRect(1.6, -8.5, 2.6, 0.9);
          } else {
            ctx.beginPath();
            ctx.arc(-3.0, -8.2, 1.15, 0, Math.PI * 2);
            ctx.arc(3.0, -8.2, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = earInner;
          ctx.beginPath();
          ctx.arc(0, -5.8, 1.0, 0, Math.PI * 2);
          ctx.fill();

          // Tiny paws gripping the composer rim
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.ellipse(-6.2, -1.2, 2.6, 1.8, 0, 0, Math.PI * 2);
          ctx.ellipse(6.2, -1.2, 2.6, 1.8, 0, 0, Math.PI * 2);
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
