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
  drawMusicNote,
  drawSteamWisp,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type DiwaliBonusEventId =
  | "marigold_shower"
  | "mini_diya_row"
  | "sweet_laddu_plate"
  | "bangle_sparkle"
  | "incense_curl"
  | "bell_chime"
  | "jasmine_garland"
  | "kandil_lantern"
  | "paisley_bloom"
  | "sitar_notes"
  | "rocket_sizzler"
  | "lotus_open"
  | "kalash_glow"
  | "conch_shimmer"
  | "rangoli_spinner"
  | "temple_silhouette_glow"
  | "peacock_feather_drift"
  | "golden_chariot_light"
  | "toran_sparkle_wave"
  | "sky_diya_constellation"
  | "twin_anar_fountains"
  | "grand_rangoli_mandala"
  | "festival_of_lights_sky";

export const DIWALI_BONUS_EVENTS: readonly WeightedEventEntry<DiwaliBonusEventId>[] = [
  { id: "marigold_shower", rarity: "common" },
  { id: "mini_diya_row", rarity: "common" },
  { id: "sweet_laddu_plate", rarity: "common" },
  { id: "bangle_sparkle", rarity: "common" },
  { id: "incense_curl", rarity: "common" },
  { id: "bell_chime", rarity: "common" },
  { id: "jasmine_garland", rarity: "common" },
  { id: "kandil_lantern", rarity: "uncommon" },
  { id: "paisley_bloom", rarity: "uncommon" },
  { id: "sitar_notes", rarity: "uncommon" },
  { id: "rocket_sizzler", rarity: "uncommon" },
  { id: "lotus_open", rarity: "uncommon" },
  { id: "kalash_glow", rarity: "uncommon" },
  { id: "conch_shimmer", rarity: "uncommon" },
  { id: "rangoli_spinner", rarity: "uncommon" },
  { id: "temple_silhouette_glow", rarity: "rare" },
  { id: "peacock_feather_drift", rarity: "rare" },
  { id: "golden_chariot_light", rarity: "rare" },
  { id: "toran_sparkle_wave", rarity: "rare" },
  { id: "sky_diya_constellation", rarity: "rare" },
  { id: "twin_anar_fountains", rarity: "rare" },
  { id: "grand_rangoli_mandala", rarity: "mythic" },
  { id: "festival_of_lights_sky", rarity: "mythic" },
] as const;

interface ActiveDiwaliBonus {
  readonly id: DiwaliBonusEventId;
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

const LOTUS_CONSTELLATION_POINTS: readonly (readonly [number, number])[] = [
  [0, -0.92],
  [0.52, -0.52],
  [0.92, 0.08],
  [0.44, 0.62],
  [0, 0.86],
  [-0.44, 0.62],
  [-0.92, 0.08],
  [-0.52, -0.52],
] as const;

function drawTinyDiya(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  lit: number,
  time: number,
  phase: number,
  alpha: number,
  isLight: boolean,
  reducedMotion: boolean,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Terracotta saucer bowl
  const bowlGrad = ctx.createLinearGradient(0, -4, 0, 2);
  bowlGrad.addColorStop(0, isLight ? "#c2410c" : "#ea580c");
  bowlGrad.addColorStop(1, isLight ? "#7c2d12" : "#9a3412");
  ctx.fillStyle = bowlGrad;
  ctx.beginPath();
  ctx.moveTo(-9, -3.2);
  ctx.quadraticCurveTo(0, -1.2, 9, -3.2);
  ctx.quadraticCurveTo(6.5, 2.2, 0, 2.4);
  ctx.quadraticCurveTo(-6.5, 2.2, -9, -3.2);
  ctx.closePath();
  ctx.fill();

  // Gold painted rim trim
  ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-8.2, -2.9);
  ctx.quadraticCurveTo(0, -1.1, 8.2, -2.9);
  ctx.stroke();

  if (lit > 0.02) {
    const sway = reducedMotion ? 0 : Math.sin(time * 7.2 + phase) * 0.9;
    const pulse = reducedMotion ? 1 : 0.9 + 0.14 * Math.sin(time * 9.6 + phase * 1.3);
    const fh = 8.5 * lit * pulse;

    drawSoftGlow(ctx, sway * 0.4, -4 - fh * 0.45, 3.2 * lit, 16 * lit, "#f59e0b", alpha * 0.62);

    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(0, -2.6);
    ctx.bezierCurveTo(
      -3.4 * lit,
      -3.2 - fh * 0.35,
      -2.2 * lit + sway,
      -3 - fh * 0.8,
      sway,
      -3 - fh,
    );
    ctx.bezierCurveTo(2.2 * lit + sway, -3 - fh * 0.8, 3.4 * lit, -3.2 - fh * 0.35, 0, -2.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(0, -2.8);
    ctx.bezierCurveTo(
      -1.7 * lit,
      -3.2 - fh * 0.25,
      -1.1 * lit + sway * 0.6,
      -3 - fh * 0.56,
      sway * 0.6,
      -3 - fh * 0.66,
    );
    ctx.bezierCurveTo(1.1 * lit + sway * 0.6, -3 - fh * 0.56, 1.7 * lit, -3.2 - fh * 0.25, 0, -2.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawScallopedPetal(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.quadraticCurveTo(-size * 0.82, size * 0.22, -size * 0.55, -size * 0.7);
  ctx.quadraticCurveTo(-size * 0.22, -size * 0.48, 0, -size * 0.86);
  ctx.quadraticCurveTo(size * 0.22, -size * 0.48, size * 0.55, -size * 0.7);
  ctx.quadraticCurveTo(size * 0.82, size * 0.22, 0, size * 0.85);
  ctx.closePath();
  ctx.fill();
}

function drawPeacockFeather(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  alpha: number,
  isLight: boolean,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Golden rachis stem
  ctx.strokeStyle = isLight ? "#b45309" : "#fcd34d";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.quadraticCurveTo(1.5, 4, 0, -14);
  ctx.stroke();

  // Delicate emerald-gold side barbs
  ctx.strokeStyle = isLight ? "rgba(5, 150, 105, 0.72)" : "rgba(52, 211, 153, 0.75)";
  ctx.lineWidth = 0.7;
  for (let i = -4; i <= 5; i++) {
    const by = i * 2.4;
    const spread = 6.5 - Math.abs(i) * 0.65;
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.quadraticCurveTo(-spread * 0.6, by - 2.2, -spread, by - 4.2);
    ctx.moveTo(0, by);
    ctx.quadraticCurveTo(spread * 0.6, by - 2.2, spread, by - 4.2);
    ctx.stroke();
  }

  // Iridescent golden-bronze outer plume halo
  ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(0, -10.5, 6.2, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Emerald-teal eye ring
  ctx.fillStyle = isLight ? "#0d9488" : "#2dd4bf";
  ctx.beginPath();
  ctx.ellipse(0, -10.2, 4.5, 6.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep royal sapphire-indigo pupil
  ctx.fillStyle = isLight ? "#1d4ed8" : "#3b82f6";
  ctx.beginPath();
  ctx.ellipse(0, -9.6, 2.5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Luminous violet-white heart notch
  ctx.fillStyle = "#e0e7ff";
  ctx.beginPath();
  ctx.arc(0.5, -10.6, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMiniLotusLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  phase: number,
  alpha: number,
  isLight: boolean,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const pulse = 0.85 + 0.15 * Math.sin(time * 4.2 + phase);
  drawSoftGlow(ctx, 0, 0, 4, 18 * pulse, "#f59e0b", alpha * 0.55);

  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Translucent saffron-gold lantern body
  const grad = ctx.createRadialGradient(0, 2, 1, 0, 0, 10);
  grad.addColorStop(0, "#fffbeb");
  grad.addColorStop(0.5, "#fde047");
  grad.addColorStop(1, isLight ? "#ea580c" : "#f97316");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-6.5, -5);
  ctx.quadraticCurveTo(-8.5, 2, -4.5, 7);
  ctx.lineTo(4.5, 7);
  ctx.quadraticCurveTo(8.5, 2, 6.5, -5);
  ctx.quadraticCurveTo(0, -9.5, -6.5, -5);
  ctx.closePath();
  ctx.fill();

  // Lotus petal collar at base
  ctx.fillStyle = isLight ? "#db2777" : "#f472b6";
  for (const dx of [-4.2, 0, 4.2] as const) {
    ctx.beginPath();
    ctx.ellipse(dx, 6.5, 2.8, 1.8, dx * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny warm flame core
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function createDiwaliBonusPack(): ThemeEventPack<DiwaliBonusEventId> {
  let active: ActiveDiwaliBonus | null = null;

  const durations: Readonly<Record<DiwaliBonusEventId, number>> = {
    marigold_shower: 8.2,
    mini_diya_row: 8.4,
    sweet_laddu_plate: 7.8,
    bangle_sparkle: 7.4,
    incense_curl: 8.0,
    bell_chime: 7.8,
    jasmine_garland: 8.2,
    kandil_lantern: 9.6,
    paisley_bloom: 8.8,
    sitar_notes: 8.6,
    rocket_sizzler: 6.4,
    lotus_open: 8.6,
    kalash_glow: 8.4,
    conch_shimmer: 8.2,
    rangoli_spinner: 8.8,
    temple_silhouette_glow: 9.8,
    peacock_feather_drift: 9.6,
    golden_chariot_light: 10.6,
    toran_sparkle_wave: 7.8,
    sky_diya_constellation: 10.4,
    twin_anar_fountains: 8.6,
    grand_rangoli_mandala: 11.8,
    festival_of_lights_sky: 12.2,
  };

  return {
    entries: DIWALI_BONUS_EVENTS,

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
      const anchorY = layout.bgH * (0.24 + Math.random() * 0.28);

      active = {
        id,
        progress: 0,
        duration: durations[id] + Math.random() * 1.1,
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
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const { bgW, bgH } = layout;
      const env = eventEnvelope(u, 0.14, 0.18);
      const baseAlpha = clamp(env * 0.96 * alphaBoost, 0, 0.98);
      if (baseAlpha <= 0.01) return;

      const gold = isLight ? "#d97706" : "#fde047";
      const saffron = isLight ? "#ea580c" : "#fb923c";
      const magenta = isLight ? "#c026d3" : "#e879f9";
      const teal = isLight ? "#0d9488" : "#2dd4bf";

      switch (ev.id) {
        case "marigold_shower": {
          const palette = isLight
            ? (["#d97706", "#ea580c", "#f59e0b", "#c2410c", "#ca8a04"] as const)
            : (["#fde047", "#fb923c", "#f59e0b", "#f97316", "#fef08a"] as const);
          ctx.save();
          const count = 22;
          for (let i = 0; i < count; i++) {
            const h1 = hash01(ev.seed + i * 17.3);
            const h2 = hash01(ev.seed + i * 31.1);
            const h3 = hash01(ev.seed + i * 47.7);
            const startU = h1 * 0.34;
            const localU = clamp((u - startU) / 0.66, 0, 1);
            if (localU <= 0 || localU >= 1) continue;

            const px =
              ev.anchorX +
              (h2 - 0.5) * Math.min(120, Math.max(64, ev.marginW * 0.9)) +
              Math.sin(localU * Math.PI * 3 + h3 * 6) * 14;
            const py = lerp(-14, bgH * 0.88, localU);
            const vf = verticalFade(py, bgH);
            const fade = smoothstep(0, 0.12, localU) * smoothstep(1, 0.82, localU);
            const a = clamp(baseAlpha * vf * fade, 0, 0.95);
            if (a <= 0.01) continue;

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(localU * 5.2 + h3 * 6);
            const squash = 0.45 + Math.abs(Math.cos(localU * 7 + h1 * 5)) * 0.55;
            ctx.scale(1, squash);
            ctx.globalAlpha = a;
            ctx.fillStyle = palette[i % palette.length] ?? "#f59e0b";
            drawScallopedPetal(ctx, 4.2 + h3 * 3.4);
            ctx.restore();

            if (i % 4 === 0) {
              ctx.globalAlpha = a * 0.72;
              ctx.fillStyle = gold;
              drawSparkleStar(ctx, px + 6, py - 4, 2.2, time * 1.8 + i);
            }
          }
          ctx.restore();
          return;
        }

        case "bangle_sparkle": {
          const cx = ev.anchorX;
          const cy = lerp(bgH * 0.54, bgH * 0.34, easeOutCubic(u));
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          const rings = [
            { dx: -9, dy: 4, r: 12, col: magenta, phase: 0 },
            { dx: 7, dy: 6, r: 12.5, col: teal, phase: 1.4 },
            { dx: -1, dy: -5, r: 13, col: gold, phase: 2.8 },
            { dx: 11, dy: -4, r: 10.5, col: saffron, phase: 4.1 },
          ] as const;

          ctx.save();
          drawSoftGlow(ctx, cx, cy, 8, 34, gold, a * 0.36);
          for (const b of rings) {
            const chime = reducedMotion ? 0 : Math.sin(time * 5.5 + b.phase) * 2.2;
            const bx = cx + b.dx + chime;
            const by = cy + b.dy - Math.abs(chime) * 0.4;

            ctx.globalAlpha = a;
            ctx.strokeStyle = b.col;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(bx, by, b.r, 0, Math.PI * 2);
            ctx.stroke();

            // Delicate gold inner filigree rim
            ctx.strokeStyle = "#fffbeb";
            ctx.globalAlpha = a * 0.65;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(bx, by, b.r - 1.5, -0.8, 0.9);
            ctx.stroke();

            // Jewel bead accent
            const jx = bx + Math.cos(b.phase + u * 2.4) * b.r;
            const jy = by + Math.sin(b.phase + u * 2.4) * b.r;
            ctx.globalAlpha = a;
            ctx.fillStyle = "#ffffff";
            drawSparkleStar(ctx, jx, jy, 3.2, time * 2.2 + b.phase);
          }
          ctx.restore();
          return;
        }

        case "bell_chime": {
          const cx = ev.anchorX;
          const topY = Math.max(18, bgH * 0.14);
          const vf = verticalFade(topY + 28, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          const swing = reducedMotion ? 0 : Math.sin(u * Math.PI * 5) * 0.28 * (1 - u * 0.35);

          ctx.save();
          ctx.translate(cx, topY);
          ctx.globalAlpha = a;

          // Gold hanging chain
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(0, 6);
          ctx.stroke();

          // Swinging brass temple bell (ghanta)
          ctx.save();
          ctx.translate(0, 6);
          ctx.rotate(swing);

          drawSoftGlow(ctx, 0, 14, 5, 24, "#f59e0b", a * 0.42);

          // Ornate top crown ring
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
          ctx.fill();

          // Flared brass bell dome
          const bellGrad = ctx.createLinearGradient(-12, 4, 12, 24);
          bellGrad.addColorStop(0, isLight ? "#b45309" : "#d97706");
          bellGrad.addColorStop(0.45, "#fde047");
          bellGrad.addColorStop(1, isLight ? "#92400e" : "#b45309");
          ctx.fillStyle = bellGrad;
          ctx.beginPath();
          ctx.moveTo(-4, 4);
          ctx.bezierCurveTo(-9, 9, -10, 18, -14, 23);
          ctx.quadraticCurveTo(0, 26, 14, 23);
          ctx.bezierCurveTo(10, 18, 9, 9, 4, 4);
          ctx.closePath();
          ctx.fill();

          // Embossed horizontal temple bands
          ctx.strokeStyle = isLight ? "#78350f" : "#92400e";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-8.5, 13.5);
          ctx.quadraticCurveTo(0, 15.2, 8.5, 13.5);
          ctx.moveTo(-12.2, 21.2);
          ctx.quadraticCurveTo(0, 23.4, 12.2, 21.2);
          ctx.stroke();

          // Brass clapper
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(swing * 9, 25.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Concentric golden chime waves & musical notes
          for (let i = 0; i < 3; i++) {
            const waveU = (u * 2.6 + i * 0.33) % 1;
            const wr = 14 + waveU * 26;
            const wa = a * (1 - waveU) * 0.65;
            ctx.strokeStyle = i % 2 === 0 ? gold : saffron;
            ctx.globalAlpha = wa;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 26, wr, Math.PI * 0.15, Math.PI * 0.85);
            ctx.stroke();
          }

          for (let n = 0; n < 3; n++) {
            const nu = clamp((u - n * 0.18) / 0.55, 0, 1);
            if (nu <= 0 || nu >= 1) continue;
            const nx = (n === 1 ? -1 : 1) * (16 + nu * 20) + Math.sin(nu * 5 + n) * 4;
            const ny = 24 - nu * 28;
            const na = a * smoothstep(0, 0.2, nu) * smoothstep(1, 0.72, nu);
            drawMusicNote(ctx, nx, ny, 0.92, n % 2 === 0, n % 2 === 0 ? gold : magenta, na);
          }

          ctx.restore();
          return;
        }

        case "kandil_lantern": {
          const cx = ev.anchorX + Math.sin(u * Math.PI * 2.2) * 8;
          const cy = lerp(bgH * 0.62, bgH * 0.26, easeOutCubic(u));
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.97);
          if (a <= 0.01) return;

          const sway = reducedMotion ? 0 : Math.sin(time * 2.2 + ev.seed) * 0.08;
          const outerR = 20;
          const innerR = 9;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(sway);

          // Warm inner Akash Kandil halo
          const pulse = 0.88 + 0.12 * Math.sin(time * 4.5);
          drawSoftGlow(ctx, 0, 0, 7, 36 * pulse, "#f59e0b", a * 0.62);

          // Top suspension cord
          ctx.globalAlpha = a * 0.8;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, -outerR);
          ctx.lineTo(0, -outerR - 18);
          ctx.stroke();

          // Flowing festive paper streamers beneath star lantern
          const tailColors = [magenta, gold, teal, saffron] as const;
          for (let t = 0; t < 4; t++) {
            const tx = (t - 1.5) * 4.2;
            const len = 18 + (t % 2) * 8;
            const wave = reducedMotion ? 0 : Math.sin(time * 4 + t * 1.3) * 3.5;
            ctx.globalAlpha = a * 0.88;
            ctx.strokeStyle = tailColors[t] ?? gold;
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(tx, outerR * 0.55);
            ctx.quadraticCurveTo(
              tx + wave,
              outerR * 0.55 + len * 0.55,
              tx - wave * 0.6,
              outerR * 0.55 + len,
            );
            ctx.stroke();
          }

          // 8-pointed traditional colorful Kandil star with faceted paper panels
          const points = 8;
          for (let i = 0; i < points; i++) {
            const a0 = (i / points) * Math.PI * 2 - Math.PI * 0.5;
            const aMid = ((i + 0.5) / points) * Math.PI * 2 - Math.PI * 0.5;
            const a1 = ((i + 1) / points) * Math.PI * 2 - Math.PI * 0.5;

            ctx.globalAlpha = a;
            ctx.fillStyle = i % 2 === 0 ? magenta : saffron;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a0) * outerR, Math.sin(a0) * outerR);
            ctx.lineTo(Math.cos(aMid) * innerR, Math.sin(aMid) * innerR);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = i % 2 === 0 ? gold : teal;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(aMid) * innerR, Math.sin(aMid) * innerR);
            ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
            ctx.closePath();
            ctx.fill();
          }

          // Luminous translucent paper core octagon
          ctx.fillStyle = "#fffbeb";
          ctx.globalAlpha = a * 0.92;
          ctx.beginPath();
          ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
          ctx.fill();

          // Crisp gold border outline around star
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          for (let i = 0; i < points * 2; i++) {
            const ang = (i / (points * 2)) * Math.PI * 2 - Math.PI * 0.5;
            const r = i % 2 === 0 ? outerR : innerR;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();

          ctx.restore();
          return;
        }

        case "paisley_bloom": {
          const cx = ev.anchorX;
          const cy = ev.anchorY + 14;
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          const bloom = easeOutBack(clamp(u * 2.6, 0, 1));
          const rot =
            (reducedMotion ? 0 : Math.sin(u * Math.PI * 2) * 0.1) + (ev.dir === 1 ? -0.18 : 0.18);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.scale(bloom * ev.dir, bloom);

          drawSoftGlow(ctx, 0, 0, 8, 34, gold, a * 0.42);

          // Outer glowing mehndi paisley (ambi) teardrop
          ctx.globalAlpha = a * 0.24;
          ctx.fillStyle = saffron;
          ctx.beginPath();
          ctx.moveTo(0, -24);
          ctx.bezierCurveTo(18, -22, 22, 4, 8, 18);
          ctx.bezierCurveTo(-4, 28, -20, 18, -16, 2);
          ctx.bezierCurveTo(-13, -10, -10, -16, 0, -24);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = a;
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Inner lotus-petal paisley filigree
          ctx.strokeStyle = magenta;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(-1, -15);
          ctx.bezierCurveTo(11, -12, 13, 3, 4, 12);
          ctx.bezierCurveTo(-3, 17, -11, 12, -9, 3);
          ctx.bezierCurveTo(-8, -4, -6, -9, -1, -15);
          ctx.closePath();
          ctx.stroke();

          // Unfurling inner spiral & jeweled dot accents
          const detailP = smoothstep(0.18, 0.55, u);
          if (detailP > 0.02) {
            ctx.globalAlpha = a * detailP;
            ctx.fillStyle = teal;
            ctx.beginPath();
            ctx.arc(0, 3, 3.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#fffbeb";
            ctx.beginPath();
            ctx.arc(0, 3, 1.6, 0, Math.PI * 2);
            ctx.fill();

            // Scalloped mehndi lace dots radiating around paisley rim
            for (let i = 0; i < 10; i++) {
              const ang = (i / 10) * Math.PI * 2;
              const dx = Math.cos(ang) * 21;
              const dy = Math.sin(ang) * 23 + 2;
              ctx.fillStyle = i % 2 === 0 ? gold : magenta;
              ctx.beginPath();
              ctx.arc(dx, dy, 1.35, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.restore();
          return;
        }

        case "sitar_notes": {
          const cx = ev.anchorX;
          const cy = bgH * 0.64;
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          // Stylized golden sitar silhouette in lower margin
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ev.dir * 0.24);
          drawSoftGlow(ctx, 0, 8, 6, 24, saffron, a * 0.35);
          ctx.globalAlpha = a;

          // Resonating tumba gourd
          const gourdGrad = ctx.createRadialGradient(-2, 8, 2, 0, 10, 12);
          gourdGrad.addColorStop(0, "#fde047");
          gourdGrad.addColorStop(0.6, isLight ? "#c2410c" : "#ea580c");
          gourdGrad.addColorStop(1, "#7c2d12");
          ctx.fillStyle = gourdGrad;
          ctx.beginPath();
          ctx.arc(0, 10, 10.5, 0, Math.PI * 2);
          ctx.fill();

          // Long fretted dandi neck
          ctx.strokeStyle = isLight ? "#92400e" : "#fbbf24";
          ctx.lineWidth = 3.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -28);
          ctx.stroke();

          // Tuning pegs & gleaming frets
          ctx.strokeStyle = "#fffbeb";
          ctx.lineWidth = 0.85;
          for (let f = 0; f < 5; f++) {
            const fy = -5 - f * 4.5;
            ctx.beginPath();
            ctx.moveTo(-2.4, fy);
            ctx.lineTo(2.4, fy);
            ctx.stroke();
          }
          ctx.restore();

          // Floating golden & magenta classical notes + shimmer waves rising upward
          const noteCount = 7;
          for (let i = 0; i < noteCount; i++) {
            const nu = clamp((u - i * 0.1) / 0.52, 0, 1);
            if (nu <= 0 || nu >= 1) continue;
            const nx = cx + Math.sin(nu * Math.PI * 2.5 + i * 1.4) * 18 + (i % 2 === 0 ? -6 : 8);
            const ny = cy - 16 - nu * Math.min(130, bgH * 0.44);
            const na = clamp(
              a * smoothstep(0, 0.18, nu) * smoothstep(1, 0.72, nu) * verticalFade(ny, bgH),
              0,
              0.96,
            );
            const col = i % 3 === 0 ? gold : i % 3 === 1 ? magenta : saffron;
            drawMusicNote(ctx, nx, ny, 0.85 + (i % 2) * 0.22, i % 2 === 0, col, na);
          }

          ctx.restore();
          return;
        }

        case "rocket_sizzler": {
          const launchX = ev.anchorX;
          const launchY = bgH - 18;
          const burstX = clamp(ev.anchorX + ev.dir * 26, 42, Math.max(42, bgW - 42));
          const burstY = clamp(bgH * 0.24, 48, Math.max(60, bgH * 0.34));

          const splitU = 0.44;
          ctx.save();

          if (u < splitU) {
            const ascU = easeOutCubic(u / splitU);
            const rx = lerp(launchX, burstX, ascU) + Math.sin(ascU * Math.PI * 2) * 5;
            const ry = lerp(launchY, burstY, ascU);
            const vf = verticalFade(ry, bgH);
            const a = clamp(baseAlpha * vf, 0, 0.98);

            // Sparkling golden exhaust trail
            const tailU = Math.max(0, ascU - 0.22);
            const tx = lerp(launchX, burstX, tailU);
            const ty = lerp(launchY, burstY, tailU);
            const tGrad = ctx.createLinearGradient(tx, ty, rx, ry);
            tGrad.addColorStop(0, "rgba(251, 146, 60, 0)");
            tGrad.addColorStop(0.65, saffron);
            tGrad.addColorStop(1, "#fffbeb");
            ctx.strokeStyle = tGrad;
            ctx.lineWidth = 2.2;
            ctx.lineCap = "round";
            ctx.globalAlpha = a * 0.9;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(rx, ry);
            ctx.stroke();

            // Festive paper rocket cone
            const angle = Math.atan2(ry - ty, rx - tx) + Math.PI * 0.5;
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(angle);
            drawSoftGlow(ctx, 0, 4, 3, 12, "#fde047", a * 0.72);
            ctx.globalAlpha = a;
            ctx.fillStyle = magenta;
            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(-3.5, 0);
            ctx.lineTo(3.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = gold;
            ctx.fillRect(-2.6, 0, 5.2, 6);
            ctx.restore();
          } else {
            const burstU = clamp((u - splitU) / (1 - splitU), 0, 1);
            const vf = verticalFade(burstY, bgH);
            const a = clamp(alphaBoost * vf, 0, 0.98);
            drawMiniFireworkBurst(ctx, burstX, burstY, 44, burstU, 16, gold, magenta, a);
            if (burstU > 0.14) {
              drawMiniFireworkBurst(
                ctx,
                burstX,
                burstY,
                26,
                clamp((burstU - 0.14) / 0.86, 0, 1),
                10,
                saffron,
                teal,
                a * 0.85,
              );
            }
          }

          ctx.restore();
          return;
        }

        case "conch_shimmer": {
          const cx = ev.anchorX;
          const cy = ev.anchorY + 10;
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          const bob = reducedMotion ? 0 : Math.sin(time * 2.4) * 3.5;

          ctx.save();
          ctx.translate(cx, cy + bob);

          // Expanding sacred harmonic golden wave rings
          for (let i = 0; i < 4; i++) {
            const wu = (u * 2.4 + i * 0.25) % 1;
            const wr = 14 + wu * 34;
            const wa = a * (1 - wu) * 0.58;
            ctx.strokeStyle = i % 2 === 0 ? gold : "#fffbeb";
            ctx.globalAlpha = wa;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, wr, 0, Math.PI * 2);
            ctx.stroke();
          }

          drawSoftGlow(ctx, 0, 0, 6, 26, "#fde047", a * 0.48);

          // Pearlescent sacred shankh (conch shell) silhouette
          ctx.globalAlpha = a;
          const shellGrad = ctx.createLinearGradient(-12, -10, 14, 10);
          shellGrad.addColorStop(0, "#fffbeb");
          shellGrad.addColorStop(0.55, isLight ? "#fde68a" : "#fef3c7");
          shellGrad.addColorStop(1, isLight ? "#d97706" : "#f59e0b");
          ctx.fillStyle = shellGrad;
          ctx.beginPath();
          ctx.moveTo(-15, 0);
          ctx.bezierCurveTo(-12, -11, 4, -14, 14, -4);
          ctx.bezierCurveTo(18, 2, 12, 12, 2, 11);
          ctx.bezierCurveTo(-8, 10, -14, 6, -15, 0);
          ctx.closePath();
          ctx.fill();

          // Spiral ridge lines on conch
          ctx.strokeStyle = isLight ? "#b45309" : "#d97706";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(-9, -4);
          ctx.quadraticCurveTo(-2, 0, -8, 5);
          ctx.moveTo(-3, -8);
          ctx.quadraticCurveTo(4, -1, -2, 8);
          ctx.moveTo(4, -9);
          ctx.quadraticCurveTo(10, -1, 5, 8);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 8, -7, 3.2, time * 1.4);

          ctx.restore();
          return;
        }

        case "rangoli_spinner": {
          const cx = ev.anchorX;
          const cy = ev.anchorY + 8;
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.96);
          if (a <= 0.01) return;

          const scale = easeOutBack(clamp(u * 2.8, 0, 1));
          const rot = reducedMotion ? 0 : u * Math.PI * 2.2 * ev.dir;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(scale, scale);
          ctx.rotate(rot);

          drawSoftGlow(ctx, 0, 0, 6, 30, gold, a * 0.42);

          // 8-fold outer magenta & saffron diamond petals
          const petals = 8;
          for (let i = 0; i < petals; i++) {
            ctx.save();
            ctx.rotate((i / petals) * Math.PI * 2);
            ctx.globalAlpha = a * 0.92;
            ctx.fillStyle = i % 2 === 0 ? magenta : saffron;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(4.8, -14);
            ctx.lineTo(0, -22);
            ctx.lineTo(-4.8, -14);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = gold;
            ctx.beginPath();
            ctx.arc(0, -24.2, 1.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Counter-angled inner turquoise star
          ctx.rotate(Math.PI / 8);
          for (let i = 0; i < petals; i++) {
            ctx.save();
            ctx.rotate((i / petals) * Math.PI * 2);
            ctx.globalAlpha = a * 0.95;
            ctx.fillStyle = i % 2 === 0 ? teal : gold;
            ctx.beginPath();
            ctx.moveTo(0, -3);
            ctx.lineTo(3, -8.5);
            ctx.lineTo(0, -13.5);
            ctx.lineTo(-3, -8.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "temple_silhouette_glow": {
          const cx = ev.anchorX;
          const baseY = bgH - 6;
          const a = clamp(baseAlpha, 0, 0.96);
          const rise = easeOutCubic(clamp(u * 2.8, 0, 1)) * (1 - smoothstep(0.82, 1, u));

          ctx.save();
          ctx.translate(cx, baseY + 18 * (1 - rise));

          // Golden dusk halo behind the temple domes
          drawSoftGlow(ctx, 0, -28, 16, 62, "#f59e0b", a * 0.55);
          drawSoftGlow(ctx, 0, -34, 8, 36, "#fde047", a * 0.42);

          ctx.globalAlpha = a;
          ctx.fillStyle = isLight ? "rgba(88, 28, 135, 0.84)" : "rgba(30, 16, 46, 0.92)";
          ctx.strokeStyle = gold;
          ctx.lineWidth = 0.95;

          // Palace plinth base
          ctx.fillRect(-44, -14, 88, 14);
          ctx.strokeRect(-44, -14, 88, 14);

          // Central grand onion dome + kalasha spire
          ctx.beginPath();
          ctx.moveTo(-16, -14);
          ctx.bezierCurveTo(-18, -32, -8, -42, 0, -50);
          ctx.bezierCurveTo(8, -42, 18, -32, 16, -14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, -50);
          ctx.lineTo(0, -57);
          ctx.stroke();

          // Flanking twin chhatri side domes
          for (const sx of [-28, 28] as const) {
            ctx.beginPath();
            ctx.moveTo(sx - 10, -14);
            ctx.bezierCurveTo(sx - 11, -24, sx - 5, -31, sx, -36);
            ctx.bezierCurveTo(sx + 5, -31, sx + 11, -24, sx + 10, -14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Warm lit golden jharokha arches
          const glowPulse = 0.8 + 0.2 * Math.sin(time * 4.2);
          ctx.fillStyle = "#fde047";
          ctx.globalAlpha = a * glowPulse;
          for (const ax of [-28, -10, 0, 10, 28] as const) {
            const h = ax === 0 ? 9 : 6.5;
            const w = ax === 0 ? 4.2 : 2.8;
            ctx.beginPath();
            ctx.moveTo(ax - w, -2);
            ctx.lineTo(ax - w, -2 - h * 0.65);
            ctx.quadraticCurveTo(ax, -2 - h - 2.5, ax + w, -2 - h * 0.65);
            ctx.lineTo(ax + w, -2);
            ctx.closePath();
            ctx.fill();
          }

          // Twinkling golden stars over the spires
          ctx.fillStyle = "#fffbeb";
          drawSparkleStar(ctx, 0, -59, 3.2, time * 1.4);
          drawSparkleStar(ctx, -28, -39, 2.2, time * 1.8 + 1);
          drawSparkleStar(ctx, 28, -39, 2.2, time * 1.8 + 2);

          ctx.restore();
          return;
        }

        case "peacock_feather_drift": {
          ctx.save();
          for (let i = 0; i < 3; i++) {
            const fu = clamp((u - i * 0.14) / 0.72, 0, 1);
            if (fu <= 0 || fu >= 1) continue;
            const startX = ev.dir === 1 ? -20 : bgW + 20;
            const endX = ev.dir === 1 ? bgW + 20 : -20;
            const fx = lerp(startX, endX, easeInOutCubic(fu));
            const fy = bgH * (0.24 + i * 0.14) + Math.sin(fu * Math.PI * 2.5 + i * 1.8) * 26;
            const vf = verticalFade(fy, bgH);
            const fade = smoothstep(0, 0.14, fu) * smoothstep(1, 0.82, fu);
            const a = clamp(baseAlpha * vf * fade, 0, 0.96);
            if (a <= 0.01) continue;

            const angle = ev.dir * 0.45 + Math.sin(fu * Math.PI * 3.2 + i) * 0.34;
            drawSoftGlow(ctx, fx, fy, 4, 18, teal, a * 0.32);
            drawPeacockFeather(ctx, fx, fy, angle, 0.95 + i * 0.1, a, isLight);

            ctx.globalAlpha = a * 0.78;
            ctx.fillStyle = gold;
            drawSparkleStar(ctx, fx - ev.dir * 12, fy + 6, 2.4, time * 2 + i);
          }
          ctx.restore();
          return;
        }

        case "golden_chariot_light": {
          const startX = ev.dir === 1 ? -46 : bgW + 46;
          const endX = ev.dir === 1 ? bgW + 46 : -46;
          const cx = lerp(startX, endX, easeInOutCubic(u));
          const cy = clamp(bgH * 0.25 + Math.sin(u * Math.PI * 2) * 14, 42, bgH * 0.42);
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.97);
          if (a <= 0.01) return;

          ctx.save();
          // Shimmering stardust wake behind the chariot
          for (let i = 1; i <= 8; i++) {
            const tx = cx - ev.dir * i * 11;
            const ty = cy + 6 + Math.sin(time * 5 + i) * 3;
            ctx.globalAlpha = a * (1 - i / 9) * 0.75;
            ctx.fillStyle = i % 2 === 0 ? gold : saffron;
            drawSparkleStar(ctx, tx, ty, 3.2 - i * 0.26, time * 2 + i);
          }

          ctx.translate(cx, cy);
          ctx.scale(ev.dir, 1);

          drawSoftGlow(ctx, 0, 0, 10, 42, "#fde047", a * 0.56);

          // Ornate golden festival rath (chariot) body
          ctx.globalAlpha = a;
          ctx.fillStyle = isLight ? "#b45309" : "#f59e0b";
          ctx.strokeStyle = "#fffbeb";
          ctx.lineWidth = 1.1;

          // Curved base platform
          ctx.beginPath();
          ctx.moveTo(-22, 6);
          ctx.quadraticCurveTo(0, 10, 24, 4);
          ctx.lineTo(18, -2);
          ctx.lineTo(-18, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Domed royal canopy & twin pillars
          ctx.fillStyle = magenta;
          ctx.beginPath();
          ctx.moveTo(-14, -14);
          ctx.quadraticCurveTo(0, -28, 14, -14);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = gold;
          ctx.stroke();

          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-10, -2);
          ctx.lineTo(-10, -14);
          ctx.moveTo(10, -2);
          ctx.lineTo(10, -14);
          ctx.stroke();

          // Fluttering saffron pennant on spire
          const wave = reducedMotion ? 0 : Math.sin(time * 8) * 2.5;
          ctx.fillStyle = saffron;
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(0, -30);
          ctx.lineTo(-12, -27 + wave);
          ctx.lineTo(0, -24);
          ctx.closePath();
          ctx.fill();

          // Spinning spoked chariot wheels
          const wheelRot = reducedMotion ? 0 : u * Math.PI * 10;
          for (const wx of [-11, 11] as const) {
            ctx.save();
            ctx.translate(wx, 9);
            ctx.rotate(wheelRot);
            ctx.strokeStyle = gold;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 0.85;
            for (let s = 0; s < 4; s++) {
              const sa = (s * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(sa) * -7.2, Math.sin(sa) * -7.2);
              ctx.lineTo(Math.cos(sa) * 7.2, Math.sin(sa) * 7.2);
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.restore();
          return;
        }

        case "sky_diya_constellation": {
          const useUpperCenter = !layout.hasHost || layout.compTopInBg > bgH * 0.45;
          const cx = useUpperCenter ? bgW * 0.5 : clamp(ev.anchorX, 68, Math.max(68, bgW - 68));
          const cy = clamp(bgH * 0.28, 62, Math.max(76, bgH * 0.36));
          const radius = clamp(Math.min(bgW, bgH) * 0.13, 38, 64);
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.97);
          if (a <= 0.01) return;

          const alignU = easeOutCubic(clamp(u * 2.4, 0, 1));
          const lineU = smoothstep(0.28, 0.58, u);

          const pts = LOTUS_CONSTELLATION_POINTS.map(([px, py], i) => {
            const scatterX = (hash01(ev.seed + i * 11) - 0.5) * 60;
            const scatterY = 38 + hash01(ev.seed + i * 23) * 32;
            return {
              x: cx + lerp(px * radius + scatterX, px * radius, alignU),
              y: cy + lerp(py * radius + scatterY, py * radius, alignU),
            };
          });

          ctx.save();
          // Golden starlight constellation threads forming a sacred lotus
          if (lineU > 0.02) {
            ctx.globalAlpha = a * lineU * 0.62;
            ctx.strokeStyle = gold;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
              const p0 = pts[i];
              const p1 = pts[(i + 1) % pts.length];
              if (!p0 || !p1) continue;
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              if (i % 2 === 0) {
                ctx.moveTo(cx, cy);
                ctx.lineTo(p0.x, p0.y);
              }
            }
            ctx.stroke();

            drawSoftGlow(ctx, cx, cy, 4, 24, "#fde047", a * lineU * 0.45);
            ctx.fillStyle = "#fffbeb";
            ctx.globalAlpha = a * lineU;
            drawSparkleStar(ctx, cx, cy, 5.2, time * 0.8);
          }

          // Floating luminous sky diyas at each constellation node
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            if (!pt) continue;
            drawTinyDiya(
              ctx,
              pt.x,
              pt.y,
              0.68,
              smoothstep(0.05, 0.35, u),
              time,
              i * 1.3,
              a,
              isLight,
              reducedMotion,
            );
          }

          ctx.restore();
          return;
        }

        case "grand_rangoli_mandala": {
          const useUpperCenter = !layout.hasHost || layout.compTopInBg > bgH * 0.42;
          const cx = useUpperCenter ? bgW * 0.5 : clamp(ev.anchorX, 76, Math.max(76, bgW - 76));
          const cy = clamp(bgH * 0.28, 66, Math.max(82, bgH * 0.36));
          const maxR = clamp(Math.min(bgW, bgH) * 0.16, 48, 86);
          const vf = verticalFade(cy, bgH);
          const a = clamp(baseAlpha * vf, 0, 0.97);
          if (a <= 0.01) return;

          const bloom = easeOutBack(clamp(u * 2.2, 0, 1));
          const rot1 = reducedMotion ? 0 : u * Math.PI * 0.85;
          const rot2 = reducedMotion ? 0 : -u * Math.PI * 1.1;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(bloom, bloom);

          drawSoftGlow(ctx, 0, 0, 14, maxR * 1.25, "#f59e0b", a * 0.42);
          drawSoftGlow(ctx, 0, 0, 6, maxR * 0.65, magenta, a * 0.32);

          // Outer ring: 16 scalloped saffron & gold lotus petals
          ctx.save();
          ctx.rotate(rot1);
          for (let i = 0; i < 16; i++) {
            ctx.save();
            ctx.rotate((i / 16) * Math.PI * 2);
            ctx.globalAlpha = a * 0.84;
            ctx.fillStyle = i % 2 === 0 ? saffron : gold;
            ctx.beginPath();
            ctx.moveTo(0, -maxR * 0.52);
            ctx.quadraticCurveTo(maxR * 0.14, -maxR * 0.78, 0, -maxR);
            ctx.quadraticCurveTo(-maxR * 0.14, -maxR * 0.78, 0, -maxR * 0.52);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#fffbeb";
            ctx.beginPath();
            ctx.arc(0, -maxR * 1.05, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();

          // Middle ring: 12 counter-rotating magenta & turquoise rangoli diamonds
          ctx.save();
          ctx.rotate(rot2);
          for (let i = 0; i < 12; i++) {
            ctx.save();
            ctx.rotate((i / 12) * Math.PI * 2);
            ctx.globalAlpha = a * 0.9;
            ctx.fillStyle = i % 2 === 0 ? magenta : teal;
            ctx.beginPath();
            ctx.moveTo(0, -maxR * 0.24);
            ctx.lineTo(maxR * 0.13, -maxR * 0.48);
            ctx.lineTo(0, -maxR * 0.68);
            ctx.lineTo(-maxR * 0.13, -maxR * 0.48);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = gold;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          // Inner ring: 8 golden-white luminous petals & diamond core
          ctx.save();
          ctx.rotate(rot1 * 1.5);
          for (let i = 0; i < 8; i++) {
            ctx.save();
            ctx.rotate((i / 8) * Math.PI * 2);
            ctx.globalAlpha = a;
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.ellipse(0, -maxR * 0.2, maxR * 0.08, maxR * 0.16, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = "#ffffff";
          drawSparkleStar(ctx, 0, 0, maxR * 0.16, time * 1.1);
          ctx.restore();

          ctx.restore();
          return;
        }

        case "festival_of_lights_sky": {
          const a = clamp(baseAlpha, 0, 0.98);
          ctx.save();

          // 1. Rising armada of glowing lotus sky lanterns across the background
          const lanternCount = 7;
          for (let i = 0; i < lanternCount; i++) {
            const frac = (i + 0.5) / lanternCount;
            const lx = bgW * lerp(0.1, 0.9, frac) + Math.sin(u * Math.PI * 2.4 + i * 1.6) * 14;
            const ly = lerp(
              bgH * (0.76 + (i % 3) * 0.08),
              bgH * (0.14 + (i % 2) * 0.1),
              easeOutCubic(clamp((u - i * 0.04) / 0.86, 0, 1)),
            );
            const vf = verticalFade(ly, bgH);
            drawMiniLotusLantern(
              ctx,
              lx,
              ly,
              0.72 + (i % 3) * 0.16,
              time,
              i * 1.7,
              a * vf,
              isLight,
            );
          }

          // 2. Twin synchronized golden & magenta celebratory fireworks in upper sky
          const fw1U = clamp((u - 0.12) / 0.58, 0, 1);
          if (fw1U > 0 && fw1U < 1) {
            const fx1 = bgW * 0.28;
            const fy1 = clamp(bgH * 0.24, 48, bgH * 0.34);
            drawMiniFireworkBurst(
              ctx,
              fx1,
              fy1,
              48,
              fw1U,
              18,
              gold,
              magenta,
              a * verticalFade(fy1, bgH),
            );
          }

          const fw2U = clamp((u - 0.32) / 0.58, 0, 1);
          if (fw2U > 0 && fw2U < 1) {
            const fx2 = bgW * 0.72;
            const fy2 = clamp(bgH * 0.22, 46, bgH * 0.32);
            drawMiniFireworkBurst(
              ctx,
              fx2,
              fy2,
              52,
              fw2U,
              18,
              saffron,
              teal,
              a * verticalFade(fy2, bgH),
            );
          }

          // 3. Shimmering golden stardust cascade across the upper sky
          for (let s = 0; s < 14; s++) {
            const sx = bgW * hash01(ev.seed + s * 13.7);
            const sy = bgH * (0.12 + hash01(ev.seed + s * 29.3) * 0.34) + u * 22;
            const tw = 0.45 + 0.55 * Math.sin(time * 5.2 + s * 1.9);
            const sa = a * tw * verticalFade(sy, bgH);
            if (sa <= 0.02) continue;
            ctx.globalAlpha = sa;
            ctx.fillStyle = s % 2 === 0 ? "#fffbeb" : gold;
            drawSparkleStar(ctx, sx, sy, 2.2 + (s % 3) * 0.9, time * 1.2 + s);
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
      const { layout, time, isLight, alphaBoost, reducedMotion } = state;
      const env = eventEnvelope(u, 0.14, 0.16);
      const a = clamp(env * 0.96 * alphaBoost, 0, 0.98);
      if (a <= 0.01) return;

      const x = ev.capX;
      const rimY = composerTopYAtX(x, layout);
      const pop = easeOutBack(clamp(u * 3.6, 0, 1)) * (1 - smoothstep(0.84, 1, u));

      const gold = isLight ? "#d97706" : "#fde047";
      const saffron = isLight ? "#ea580c" : "#fb923c";
      const magenta = isLight ? "#c026d3" : "#e879f9";

      switch (ev.id) {
        case "mini_diya_row": {
          ctx.save();
          const offsets = [-24, 0, 24] as const;
          for (let i = 0; i < offsets.length; i++) {
            const dx = x + (offsets[i] ?? 0);
            const dy = composerTopYAtX(dx, layout);
            const lit = smoothstep(0.12 + i * 0.18, 0.28 + i * 0.18, u);
            drawTinyDiya(ctx, dx, dy, 0.88, lit, time, i * 2.1, a, isLight, reducedMotion);
          }
          ctx.restore();
          return;
        }

        case "sweet_laddu_plate": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 10 * (1 - pop);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          drawSoftGlow(ctx, 0, -6, 6, 22, "#f59e0b", a * 0.34);

          // Burnished brass thali tray
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.beginPath();
          ctx.ellipse(0, -1.5, 19, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1;
          ctx.stroke();

          // Round golden motichoor laddus with pistachio flecks
          const laddus = [
            { lx: -8.5, ly: -5.2, r: 4.4 },
            { lx: -1.5, ly: -6.2, r: 4.8 },
            { lx: -5.2, ly: -10.8, r: 4.1 },
          ] as const;
          for (const l of laddus) {
            ctx.fillStyle = "#f59e0b";
            ctx.beginPath();
            ctx.arc(l.lx, l.ly, l.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(l.lx - 1.2, l.ly - 1.2, l.r * 0.42, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#16a34a";
            ctx.beginPath();
            ctx.arc(l.lx + 1, l.ly - 1.5, 0.85, 0, Math.PI * 2);
            ctx.fill();
          }

          // Diamond silver-leaf kaju katli barfi pieces
          for (const bx of [6.5, 11.5] as const) {
            ctx.fillStyle = "#f8fafc";
            ctx.strokeStyle = "#cbd5e1";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(bx, -9.2);
            ctx.lineTo(bx + 4.4, -5.6);
            ctx.lineTo(bx, -2.4);
            ctx.lineTo(bx - 4.4, -5.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          ctx.restore();
          return;
        }

        case "incense_curl": {
          ctx.save();
          ctx.translate(x, rimY);
          ctx.globalAlpha = a;

          // Tiny brass agarbatti holder
          ctx.fillStyle = gold;
          ctx.beginPath();
          ctx.ellipse(0, -1, 5.5, 2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Angled sandalwood incense stick
          ctx.strokeStyle = isLight ? "#78350f" : "#a16207";
          ctx.lineWidth = 1.3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -1.5);
          ctx.lineTo(7, -12.5);
          ctx.stroke();

          // Glowing ember tip
          drawSoftGlow(ctx, 7, -12.5, 1.5, 7, "#fb923c", a * 0.75);
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(7, -12.5, 1.4, 0, Math.PI * 2);
          ctx.fill();

          // Fragrant curling golden incense wisps
          const wispCol = isLight ? "rgba(180, 83, 9, 0.62)" : "rgba(253, 224, 71, 0.68)";
          for (let i = 0; i < 3; i++) {
            const phase = (reducedMotion ? 0 : time * 2.2) + i * 1.9;
            drawSteamWisp(
              ctx,
              7 + (i - 1) * 2.5,
              -13.5,
              22 + i * 5,
              phase,
              wispCol,
              a * (0.78 - i * 0.14),
            );
          }

          ctx.restore();
          return;
        }

        case "jasmine_garland": {
          const span = getCapFlatSpan(layout, 26);
          const gW = Math.min(130, span.span * 0.62);
          const x0 = clamp(x - gW * 0.5, span.left, span.right - gW);
          const x1 = x0 + gW;
          const drawFrac = easeOutCubic(clamp(u * 2.8, 0, 1));

          ctx.save();
          ctx.globalAlpha = a;

          // Delicate gold thread draping softly above the rim
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          const steps = 16;
          for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * drawFrac;
            const px = lerp(x0, x1, t);
            const py = composerTopYAtX(px, layout) - 2 - Math.sin(t * Math.PI) * 5.5;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // White & gold mogra jasmine buds strung along the strand
          const buds = 13;
          for (let i = 0; i < buds; i++) {
            const t = i / (buds - 1);
            if (t > drawFrac) break;
            const px = lerp(x0, x1, t);
            const py = composerTopYAtX(px, layout) - 2 - Math.sin(t * Math.PI) * 5.5;

            ctx.fillStyle = isLight ? "#fffbeb" : "#ffffff";
            ctx.beginPath();
            ctx.arc(px, py, 2.7, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = gold;
            ctx.beginPath();
            ctx.arc(px, py, 0.95, 0, Math.PI * 2);
            ctx.fill();

            if (i % 4 === 2) {
              ctx.strokeStyle = "#16a34a";
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.moveTo(px, py + 2.5);
              ctx.lineTo(px, py + 5.5);
              ctx.stroke();
            }
          }

          ctx.restore();
          return;
        }

        case "lotus_open": {
          const openU = easeOutCubic(clamp((u - 0.1) / 0.5, 0, 1));
          ctx.save();
          ctx.translate(x, rimY);

          drawSoftGlow(ctx, 0, -9, 5 * openU, 26 * openU, "#fde047", a * 0.55);
          ctx.globalAlpha = a;

          // Outer pink-magenta lotus petals opening smoothly
          const outerAngles = [-1.05, -0.58, 0, 0.58, 1.05] as const;
          for (const baseAng of outerAngles) {
            const ang = baseAng * (0.28 + openU * 0.72);
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = isLight ? "#db2777" : "#f472b6";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-5.2, -6, -4.4, -14, 0, -17.5);
            ctx.bezierCurveTo(4.4, -14, 5.2, -6, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Inner luminous blush-gold petals
          const innerAngles = [-0.62, 0, 0.62] as const;
          for (const baseAng of innerAngles) {
            const ang = baseAng * (0.22 + openU * 0.78);
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = "#fce7f3";
            ctx.beginPath();
            ctx.moveTo(0, -1);
            ctx.bezierCurveTo(-3.6, -5, -3, -11, 0, -14);
            ctx.bezierCurveTo(3, -11, 3.6, -5, 0, -1);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Glowing golden pollen heart revealed as lotus blooms
          if (openU > 0.25) {
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(0, -6.5, 3.2 * openU, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            drawSparkleStar(ctx, 0, -12, 3.2 * openU, time * 1.4);
          }

          ctx.restore();
          return;
        }

        case "kalash_glow": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 12 * (1 - pop);
          ctx.translate(x, y);

          drawSoftGlow(ctx, 0, -12, 6, 26, "#f59e0b", a * 0.48);
          ctx.globalAlpha = a;

          // Fanned emerald mango leaves tucked into neck
          ctx.fillStyle = isLight ? "#15803d" : "#22c55e";
          for (const ang of [-0.95, -0.48, 0.48, 0.95] as const) {
            ctx.save();
            ctx.translate(0, -13.5);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.ellipse(0, -5.5, 2.3, 6.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Sacred husked coconut resting on top
          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.beginPath();
          ctx.ellipse(0, -18.5, 5.2, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(0, -18.5, 1.2, 0, Math.PI * 2);
          ctx.fill();

          // Burnished copper-gold kalash pot body
          const potGrad = ctx.createLinearGradient(-10, -14, 10, 0);
          potGrad.addColorStop(0, isLight ? "#9a3412" : "#ea580c");
          potGrad.addColorStop(0.45, "#fde047");
          potGrad.addColorStop(1, isLight ? "#7c2d12" : "#b45309");
          ctx.fillStyle = potGrad;
          ctx.beginPath();
          ctx.moveTo(-6, -14);
          ctx.bezierCurveTo(-11, -10, -10.5, -2, -5.5, 0);
          ctx.lineTo(5.5, 0);
          ctx.bezierCurveTo(10.5, -2, 11, -10, 6, -14);
          ctx.closePath();
          ctx.fill();

          // Flared gold rim & vermilion tilak dot
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-7.2, -14);
          ctx.lineTo(7.2, -14);
          ctx.stroke();

          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(0, -7, 1.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          return;
        }

        case "toran_sparkle_wave": {
          const span = getCapFlatSpan(layout, 12);
          // Sweeps left->right then echoes back
          const headFrac = u < 0.55 ? u / 0.55 : 1 - (u - 0.55) / 0.45;
          const headX = lerp(span.left, span.right, headFrac);

          ctx.save();
          const pearlCount = clamp(Math.floor(span.span / 18), 12, 34);
          for (let i = 0; i < pearlCount; i++) {
            const px = lerp(span.left, span.right, i / Math.max(1, pearlCount - 1));
            const py = composerTopYAtX(px, layout) - 2;
            const dist = Math.abs(px - headX);
            const intensity = clamp(1 - dist / 72, 0, 1);
            if (intensity <= 0.04) continue;

            const pa = a * intensity;
            const col = i % 3 === 0 ? gold : i % 3 === 1 ? magenta : saffron;
            drawSoftGlow(ctx, px, py, 2.5 * intensity, 12 * intensity, col, pa * 0.6);
            ctx.globalAlpha = pa;
            ctx.fillStyle = "#fffbeb";
            drawSparkleStar(ctx, px, py - 2 * intensity, 3.8 * intensity, time * 2.4 + i);
          }
          ctx.restore();
          return;
        }

        case "twin_anar_fountains": {
          const leftX = layout.capPadX + layout.cornerRadius + 18;
          const rightX = layout.capW - layout.capPadX - layout.cornerRadius - 18;
          const erupt = smoothstep(0.08, 0.24, u) * smoothstep(1, 0.78, u);

          ctx.save();
          for (const sx of [leftX, rightX] as const) {
            const sy = composerTopYAtX(sx, layout);

            // Festive foil-wrapped conical Anar flowerpot
            ctx.globalAlpha = a;
            ctx.fillStyle = isLight ? "#be185d" : "#ec4899";
            ctx.beginPath();
            ctx.moveTo(sx - 5.5, sy);
            ctx.lineTo(sx, sy - 11.5);
            ctx.lineTo(sx + 5.5, sy);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = gold;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(sx - 3.6, sy - 3.8);
            ctx.lineTo(sx + 3.6, sy - 3.8);
            ctx.stroke();

            if (erupt > 0.02) {
              drawSoftGlow(ctx, sx, sy - 12, 3.5 * erupt, 18 * erupt, "#fde047", a * 0.65);

              // Synchronized golden & magenta parabolic spark fountain plumes
              const sparkCount = 12;
              for (let i = 0; i < sparkCount; i++) {
                const cycle = ((reducedMotion ? 0.35 : time * 1.9) + i / sparkCount) % 1;
                const spread = (hash01(ev.seed + i * 19.1) - 0.5) * 34;
                const peakH = 22 + hash01(ev.seed + i * 37.3) * 18;
                const px = sx + spread * cycle;
                const py = sy - 12 - peakH * cycle * (1 - cycle * 0.58) * 2.1;
                const sa = a * erupt * (1 - cycle) * smoothstep(0, 0.12, cycle);
                if (sa <= 0.02) continue;

                ctx.globalAlpha = sa;
                ctx.fillStyle = i % 3 === 0 ? "#fffbeb" : i % 3 === 1 ? gold : magenta;
                drawSparkleStar(ctx, px, py, 2.3 * (1 - cycle * 0.4), time * 3 + i);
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
