import {
  clamp,
  composerTopYAtX,
  drawHeart,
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
  drawMusicNote,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type ValentinesBonusEventId =
  | "kiss_sparkle"
  | "chocolate_box"
  | "paper_boat_heart"
  | "rose_bloom_single"
  | "heart_bubbles"
  | "cupid_feather"
  | "locket_glow"
  | "hot_air_heart"
  | "serenade_notes"
  | "teddy_heart"
  | "cat_couple"
  | "eiffel_sparkle"
  | "strawberry_dip"
  | "butterfly_hearts"
  | "ribbon_bow_dance"
  | "gondola_drift"
  | "firework_hearts"
  | "shooting_wish"
  | "glass_rose_dome"
  | "carousel_hearts"
  | "dove_pair"
  | "paris_moonlight_waltz"
  | "pegasus_heart";

export const VALENTINES_BONUS_EVENTS: readonly WeightedEventEntry<ValentinesBonusEventId>[] = [
  { id: "kiss_sparkle", rarity: "common" },
  { id: "chocolate_box", rarity: "common" },
  { id: "paper_boat_heart", rarity: "common" },
  { id: "rose_bloom_single", rarity: "common" },
  { id: "heart_bubbles", rarity: "common" },
  { id: "cupid_feather", rarity: "common" },
  { id: "locket_glow", rarity: "common" },
  { id: "hot_air_heart", rarity: "uncommon" },
  { id: "serenade_notes", rarity: "uncommon" },
  { id: "teddy_heart", rarity: "uncommon" },
  { id: "cat_couple", rarity: "uncommon" },
  { id: "eiffel_sparkle", rarity: "uncommon" },
  { id: "strawberry_dip", rarity: "uncommon" },
  { id: "butterfly_hearts", rarity: "uncommon" },
  { id: "ribbon_bow_dance", rarity: "uncommon" },
  { id: "gondola_drift", rarity: "rare" },
  { id: "firework_hearts", rarity: "rare" },
  { id: "shooting_wish", rarity: "rare" },
  { id: "glass_rose_dome", rarity: "rare" },
  { id: "carousel_hearts", rarity: "rare" },
  { id: "dove_pair", rarity: "rare" },
  { id: "paris_moonlight_waltz", rarity: "mythic" },
  { id: "pegasus_heart", rarity: "mythic" },
] as const;

interface ActiveValentinesBonus {
  readonly id: ValentinesBonusEventId;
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

function drawEiffelSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  time: number,
  alpha: number,
  isLight: boolean,
  sparkleBoost: number,
): void {
  const halfBase = height * 0.23;
  const firstDeckY = baseY - height * 0.28;
  const secondDeckY = baseY - height * 0.56;
  const topY = baseY - height;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = isLight ? "rgba(88, 22, 48, 0.78)" : "rgba(42, 16, 32, 0.9)";
  ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.45)" : "rgba(253, 164, 175, 0.48)";
  ctx.lineWidth = 0.85;

  // Main curved lattice silhouette
  ctx.beginPath();
  ctx.moveTo(x - halfBase, baseY);
  ctx.quadraticCurveTo(x - halfBase * 0.45, secondDeckY + 4, x - 2.1, topY + 6);
  ctx.lineTo(x, topY);
  ctx.lineTo(x + 2.1, topY + 6);
  ctx.quadraticCurveTo(x + halfBase * 0.45, secondDeckY + 4, x + halfBase, baseY);
  ctx.lineTo(x + halfBase * 0.55, baseY);
  ctx.quadraticCurveTo(x, baseY - height * 0.24, x - halfBase * 0.55, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spire needle
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x, topY - height * 0.09);
  ctx.stroke();

  // Horizontal observation decks
  ctx.fillStyle = isLight ? "rgba(74, 18, 42, 0.86)" : "rgba(28, 10, 22, 0.95)";
  ctx.fillRect(x - halfBase * 0.66, firstDeckY, halfBase * 1.32, 2.5);
  ctx.fillRect(x - halfBase * 0.36, secondDeckY, halfBase * 0.72, 2.2);

  // Subtle cross-bracing
  ctx.strokeStyle = isLight ? "rgba(255, 228, 230, 0.35)" : "rgba(253, 224, 71, 0.28)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x - halfBase * 0.52, firstDeckY);
  ctx.lineTo(x + halfBase * 0.28, secondDeckY);
  ctx.moveTo(x + halfBase * 0.52, firstDeckY);
  ctx.lineTo(x - halfBase * 0.28, secondDeckY);
  ctx.stroke();

  // Champagne-rose twinkling lights
  for (let i = 0; i < 14; i++) {
    const t = hash01(i * 19.3 + 4.1);
    const py = lerp(baseY - 6, topY + 7, t);
    const maxW = halfBase * Math.pow(1 - t, 1.45) * 0.78;
    const px = x + (hash01(i * 37.7 + 2.3) - 0.5) * 2 * maxW;
    const twinkle = Math.max(0, Math.sin(time * 5.2 + i * 2.1) - 0.25) / 0.75;
    if (twinkle > 0.05) {
      const la = clamp(alpha * twinkle * sparkleBoost, 0, 1);
      ctx.fillStyle = i % 3 === 0 ? "#fda4af" : "#fef08a";
      ctx.globalAlpha = la;
      drawSparkleStar(ctx, px, py, 1.9 + twinkle * 2.2, time * 1.1 + i);
    }
  }

  // Beacon light at spire tip
  const beacon = 0.7 + 0.3 * Math.sin(time * 3.6);
  drawSoftGlow(ctx, x, topY - height * 0.08, 2.2, 11 * beacon, "#fde68a", alpha * 0.75);
  ctx.restore();
}

function drawCupidPetal(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, size * 0.8);
  ctx.bezierCurveTo(-size * 0.9, size * 0.5, -size, -size * 0.4, -size * 0.25, -size * 0.8);
  ctx.quadraticCurveTo(0, -size * 0.5, size * 0.25, -size * 0.8);
  ctx.bezierCurveTo(size, -size * 0.4, size * 0.9, size * 0.5, 0, size * 0.8);
  ctx.closePath();
  ctx.fill();
}

function drawGracefulDove(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  wingPhase: number,
  scale: number,
  alpha: number,
  isLight: boolean,
): void {
  const flap = Math.sin(wingPhase);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;

  const bodyFill = isLight ? "#fff1f2" : "#ffffff";
  const wingShade = isLight ? "#fecdd3" : "#ffe4e6";
  const strokeCol = isLight ? "#be123c" : "rgba(253, 164, 175, 0.72)";

  // Far wing
  ctx.fillStyle = wingShade;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(1, -2);
  ctx.quadraticCurveTo(-5, -14 + flap * 9, -15, -11 + flap * 12);
  ctx.quadraticCurveTo(-8, -4 + flap * 5, -2, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fan
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.moveTo(-7, 1);
  ctx.lineTo(-16, -2.5);
  ctx.lineTo(-14.5, 3.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Plump dove body & head
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 8.5, 4.4, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(8.2, -3.2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden beak & dark eye
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.moveTo(11.1, -3.6);
  ctx.lineTo(14.4, -2.4);
  ctx.lineTo(11.0, -1.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(9.1, -3.7, 0.75, 0, Math.PI * 2);
  ctx.fill();

  // Near wing sweeping up/down
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = strokeCol;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.bezierCurveTo(-2, -12 + flap * 10, -11, -16 + flap * 14, -18, -9 + flap * 15);
  ctx.quadraticCurveTo(-11, -2 + flap * 7, -4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function createValentinesBonusPack(): ThemeEventPack<ValentinesBonusEventId> {
  let active: ActiveValentinesBonus | null = null;

  const durations: Readonly<Record<ValentinesBonusEventId, number>> = {
    kiss_sparkle: 6.2,
    chocolate_box: 7.4,
    paper_boat_heart: 8.8,
    rose_bloom_single: 7.8,
    heart_bubbles: 8.6,
    cupid_feather: 8.4,
    locket_glow: 7.6,
    hot_air_heart: 11.2,
    serenade_notes: 8.2,
    teddy_heart: 8.0,
    cat_couple: 8.8,
    eiffel_sparkle: 9.2,
    strawberry_dip: 7.4,
    butterfly_hearts: 9.4,
    ribbon_bow_dance: 8.4,
    gondola_drift: 10.6,
    firework_hearts: 7.8,
    shooting_wish: 5.4,
    glass_rose_dome: 9.0,
    carousel_hearts: 9.6,
    dove_pair: 9.8,
    paris_moonlight_waltz: 12.2,
    pegasus_heart: 11.4,
  };

  return {
    entries: VALENTINES_BONUS_EVENTS,

    isActive() {
      return active !== null;
    },

    clear() {
      active = null;
    },

    launch(id, layout) {
      const margin = pickMarginAnchorX(layout);
      const span = getCapFlatSpan(layout, 28);
      const isShoulder = id === "rose_bloom_single" || id === "strawberry_dip";
      const shoulderLeft = Math.random() < 0.5;
      const capX = isShoulder
        ? shoulderLeft
          ? layout.capPadX + layout.cornerRadius * 0.95 + 8
          : layout.capW - layout.capPadX - layout.cornerRadius * 0.95 - 8
        : span.left + span.span * (0.2 + Math.random() * 0.6);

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
      const { layout, time, isLight, alphaBoost } = state;
      const { bgW, bgH } = layout;
      const env = eventEnvelope(u, 0.14, 0.18);
      const baseAlpha = clamp(env * 0.95 * alphaBoost, 0, 0.98);
      if (baseAlpha <= 0.01) return;

      switch (ev.id) {
        case "kiss_sparkle": {
          const cx = ev.anchorX + Math.sin(u * Math.PI * 2) * 10;
          const cy = lerp(bgH * 0.56, bgH * 0.24, easeOutCubic(u));
          const vf = verticalFade(cy, bgH);
          const dissolve = smoothstep(0.54, 0.96, u);
          const lipAlpha = clamp(baseAlpha * vf * (1 - dissolve * 0.92), 0, 0.96);

          ctx.save();
          if (lipAlpha > 0.01) {
            ctx.translate(cx, cy);
            ctx.rotate(-0.14 + Math.sin(time * 2.2) * 0.06);
            const sc = 0.85 + easeOutBack(clamp(u * 4, 0, 1)) * 0.3;
            ctx.scale(sc, sc);
            drawSoftGlow(ctx, 0, 0, 7, 22, "#f43f5e", lipAlpha * 0.4);
            ctx.globalAlpha = lipAlpha;
            ctx.fillStyle = isLight ? "#be123c" : "#e11d48";
            // Upper lip with cupid's bow
            ctx.beginPath();
            ctx.moveTo(-14, 0.5);
            ctx.bezierCurveTo(-10, -7.5, -3.5, -7.2, 0, -3.2);
            ctx.bezierCurveTo(3.5, -7.2, 10, -7.5, 14, 0.5);
            ctx.quadraticCurveTo(0, -1.6, -14, 0.5);
            ctx.closePath();
            ctx.fill();
            // Lower lush lip
            ctx.beginPath();
            ctx.moveTo(-12.8, 2.2);
            ctx.quadraticCurveTo(0, 1.2, 12.8, 2.2);
            ctx.bezierCurveTo(9, 10.5, -9, 10.5, -12.8, 2.2);
            ctx.closePath();
            ctx.fill();
            // Gloss highlights
            ctx.fillStyle = "rgba(255, 241, 242, 0.72)";
            ctx.beginPath();
            ctx.ellipse(-4.8, -3.6, 2.6, 0.95, -0.25, 0, Math.PI * 2);
            ctx.ellipse(2.5, 5.2, 3.2, 1.05, 0.12, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Dissolving blush sparkle burst
          for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2 + hash01(ev.seed + i) * 0.4;
            const spread = dissolve * (14 + hash01(ev.seed + i * 7) * 28);
            const sx = cx + Math.cos(ang) * spread;
            const sy = cy + Math.sin(ang) * spread - dissolve * 12;
            const sa = clamp(
              baseAlpha * vf * (0.25 + dissolve * 0.75) * (1 - smoothstep(0.78, 1, u)),
              0,
              0.95,
            );
            if (sa <= 0.01) continue;
            ctx.save();
            ctx.globalAlpha = sa;
            ctx.fillStyle = i % 2 === 0 ? "#fda4af" : "#fef08a";
            drawSparkleStar(ctx, sx, sy, 2.2 + hash01(i * 11) * 2.4, time * 1.8 + i);
            ctx.restore();
          }
          return;
        }

        case "paper_boat_heart": {
          const span = Math.min(Math.max(ev.marginW - 24, 68), 170);
          const xStart = ev.anchorX - ev.dir * span * 0.48;
          const xEnd = ev.anchorX + ev.dir * span * 0.48;
          const bx = lerp(xStart, xEnd, easeInOutCubic(u));
          const bob = Math.sin(time * 3.4) * 2.2;
          const by = bgH - 13 + bob;
          const tilt = Math.cos(time * 3.4) * 0.07;

          ctx.save();
          // Gentle shimmering water ripple under boat
          ctx.globalAlpha = baseAlpha * 0.45;
          ctx.strokeStyle = isLight ? "#f43f5e" : "#fda4af";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(bx, bgH - 6.5, 22 + Math.sin(time * 3) * 3, 2.8, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.translate(bx, by);
          ctx.rotate(tilt);
          ctx.scale(ev.dir, 1);

          // Glowing pink heart cargo
          drawSoftGlow(ctx, 0, -10.5, 3.8, 13, "#fb7185", baseAlpha * 0.58);
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = isLight ? "#e11d48" : "#fb7185";
          drawHeart(ctx, 0, -14.5, 4.6);

          // Folded cream origami paper boat
          ctx.fillStyle = isLight ? "#fff7ed" : "#fff1f2";
          ctx.strokeStyle = isLight ? "#9f1239" : "#fda4af";
          ctx.lineWidth = 1.05;
          // Center sail triangle
          ctx.beginPath();
          ctx.moveTo(-7, -1);
          ctx.lineTo(0, -12);
          ctx.lineTo(7, -1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Hull
          ctx.fillStyle = isLight ? "#ffe4e6" : "#fce7f3";
          ctx.beginPath();
          ctx.moveTo(-17, -2.5);
          ctx.lineTo(17, -2.5);
          ctx.lineTo(11, 5.2);
          ctx.lineTo(-11, 5.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Origami center crease
          ctx.beginPath();
          ctx.moveTo(0, -11.5);
          ctx.lineTo(0, 5);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "heart_bubbles": {
          for (let i = 0; i < 9; i++) {
            const stagger = i * 0.065;
            const bu = clamp((u - stagger) / 0.58, 0, 1);
            if (bu <= 0 || bu >= 1) continue;
            const bEnv = eventEnvelope(bu, 0.14, 0.2);
            const r = 7.5 + hash01(ev.seed + i * 5.3) * 5.2;
            const startX = bgW * (0.14 + (i / 8) * 0.72) + (hash01(ev.seed + i * 13) - 0.5) * 44;
            const bx = startX + Math.sin(bu * Math.PI * 3.4 + i) * 16;
            const by = lerp(bgH + 14, -18, bu);
            const a = clamp(bEnv * verticalFade(by, bgH) * 0.92 * alphaBoost, 0, 0.95);
            if (a <= 0.01) continue;

            ctx.save();
            ctx.translate(bx, by);
            // Translucent iridescent bubble shell
            const bGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
            bGrad.addColorStop(0, "rgba(255, 255, 255, 0.32)");
            bGrad.addColorStop(0.65, "rgba(244, 114, 182, 0.12)");
            bGrad.addColorStop(1, "rgba(192, 132, 252, 0.34)");
            ctx.globalAlpha = a;
            ctx.fillStyle = bGrad;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = isLight ? "rgba(219, 39, 119, 0.58)" : "rgba(251, 207, 232, 0.75)";
            ctx.lineWidth = 1.0;
            ctx.stroke();

            // Miniature pink heart floating inside bubble
            ctx.fillStyle = isLight ? "#e11d48" : "#fb7185";
            drawHeart(ctx, 0, -r * 0.34, r * 0.36);

            // Curved specular bubble gleam
            ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
            ctx.lineWidth = 1.25;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.72, Math.PI * 1.12, Math.PI * 1.46);
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        case "cupid_feather": {
          const baseX = bgW * (0.25 + hash01(ev.seed) * 0.5);
          const sweep = Math.sin(u * Math.PI * 3.4) * 52;
          const fx = baseX + sweep;
          const fy = lerp(18, bgH - 18, u);
          const tilt = Math.cos(u * Math.PI * 3.4) * 0.55;
          const a = clamp(baseAlpha * verticalFade(fy, bgH), 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(tilt);
          drawSoftGlow(ctx, 0, 0, 6, 18, "#fde68a", a * 0.32);

          ctx.globalAlpha = a;
          // Silky white plume with rose-gold tip
          const grad = ctx.createLinearGradient(-16, 0, 16, 0);
          grad.addColorStop(0, isLight ? "#ffe4e6" : "#ffffff");
          grad.addColorStop(0.68, isLight ? "#fecdd3" : "#fff1f2");
          grad.addColorStop(1, "#fcd34d");
          ctx.fillStyle = grad;
          ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.42)" : "rgba(253, 224, 71, 0.58)";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-16, 1.5);
          ctx.bezierCurveTo(-9, -7.5, 6, -8.5, 16, -1.2);
          ctx.bezierCurveTo(8, 7.2, -7, 6.5, -16, 1.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Golden quill spine & delicate barb notches
          ctx.strokeStyle = isLight ? "#d97706" : "#fef08a";
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(-20, 2.4);
          ctx.quadraticCurveTo(0, -1.2, 15, -1);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "hot_air_heart": {
          const sx = ev.dir === 1 ? -46 : bgW + 46;
          const ex = ev.dir === 1 ? bgW + 46 : -46;
          const bx = lerp(sx, ex, u);
          const by = bgH * 0.34 + Math.sin(u * Math.PI * 2.4) * 16;
          const a = clamp(baseAlpha * verticalFade(by, bgH), 0, 0.96);
          if (a <= 0.01) return;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.cos(u * Math.PI * 2.4) * 0.05);

          drawSoftGlow(ctx, 0, -8, 12, 34, "#fb7185", a * 0.34);

          // Ropes & woven basket
          ctx.globalAlpha = a;
          ctx.strokeStyle = isLight ? "#92400e" : "#fcd34d";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(-5.5, 11);
          ctx.lineTo(-4.2, 21);
          ctx.moveTo(5.5, 11);
          ctx.lineTo(4.2, 21);
          ctx.stroke();

          // Warm burner flame glow
          drawSoftGlow(ctx, 0, 14.5, 2.2, 8, "#fde047", a * (0.65 + Math.sin(time * 7) * 0.2));

          ctx.fillStyle = isLight ? "#92400e" : "#b45309";
          ctx.strokeStyle = isLight ? "#78350f" : "#fde68a";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(-5.8, 20.5, 11.6, 8.2, 1.8);
          ctx.fill();
          ctx.stroke();

          // Giant crimson & blush heart envelope
          const envGrad = ctx.createLinearGradient(-18, -22, 18, 12);
          envGrad.addColorStop(0, isLight ? "#be123c" : "#e11d48");
          envGrad.addColorStop(0.5, isLight ? "#f43f5e" : "#fb7185");
          envGrad.addColorStop(1, isLight ? "#db2777" : "#fda4af");
          ctx.fillStyle = envGrad;
          drawHeart(ctx, 0, -21, 22);

          // Decorative gold vertical meridian stripes on the heart balloon
          ctx.strokeStyle = isLight ? "rgba(254, 240, 138, 0.72)" : "rgba(254, 249, 195, 0.78)";
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(0, -14.5);
          ctx.lineTo(0, 11);
          ctx.moveTo(-9, -18);
          ctx.quadraticCurveTo(-13, -4, -3, 10);
          ctx.moveTo(9, -18);
          ctx.quadraticCurveTo(13, -4, 3, 10);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "serenade_notes": {
          const baseX = ev.anchorX;
          for (let i = 0; i < 7; i++) {
            const nu = clamp((u - i * 0.085) / 0.45, 0, 1);
            if (nu <= 0 || nu >= 1) continue;
            const nEnv = eventEnvelope(nu, 0.18, 0.25);
            const nx = baseX + Math.sin(nu * Math.PI * 2.8 + i * 1.1) * 18;
            const ny = lerp(bgH - 36, bgH * 0.22, nu);
            const a = clamp(nEnv * verticalFade(ny, bgH) * 0.94 * alphaBoost, 0, 0.96);
            const col =
              i % 2 === 0 ? (isLight ? "#d97706" : "#fde047") : isLight ? "#e11d48" : "#fda4af";
            drawSoftGlow(ctx, nx, ny - 3, 2.5, 9, col, a * 0.35);
            drawMusicNote(ctx, nx, ny, 0.9 + (i % 3) * 0.14, i % 2 === 1, col, a);
          }
          return;
        }

        case "eiffel_sparkle": {
          const rise = easeOutCubic(clamp(u * 3.8, 0, 1));
          const sink = smoothstep(0.82, 1, u);
          const vis = rise * (1 - sink);
          const towerH = clamp(bgH * 0.36, 72, 126);
          const baseY = bgH - 2 + (1 - vis) * 26;
          drawSoftGlow(
            ctx,
            ev.anchorX,
            baseY - towerH * 0.45,
            16,
            towerH * 0.62,
            "#fda4af",
            baseAlpha * 0.26,
          );
          drawEiffelSilhouette(ctx, ev.anchorX, baseY, towerH, time, baseAlpha * vis, isLight, 1.0);
          return;
        }

        case "butterfly_hearts": {
          const cx = bgW * (0.28 + hash01(ev.seed) * 0.44);
          const cy = bgH * 0.36;
          const rx = Math.min(72, bgW * 0.14);
          const ry = Math.min(28, bgH * 0.11);

          for (let b = 0; b < 2; b++) {
            const theta = u * Math.PI * 4 + b * Math.PI;
            const x = cx + Math.sin(theta) * rx;
            const y = cy + Math.sin(theta * 2) * ry;
            const vx = Math.cos(theta) * rx;
            const vy = Math.cos(theta * 2) * 2 * ry;
            const heading = Math.atan2(vy, vx);
            const flap = 0.28 + 0.72 * Math.abs(Math.sin(time * 13 + b * 1.4));
            const a = clamp(baseAlpha * verticalFade(y, bgH), 0, 0.96);
            if (a <= 0.01) continue;

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(heading + Math.PI * 0.5);
            drawSoftGlow(ctx, 0, 0, 4, 14, b === 0 ? "#fb7185" : "#f472b6", a * 0.35);

            ctx.globalAlpha = a;
            const wingCol =
              b === 0 ? (isLight ? "#e11d48" : "#fb7185") : isLight ? "#db2777" : "#f9a8d4";
            for (const side of [-1, 1] as const) {
              ctx.save();
              ctx.scale(side * flap, 1);
              ctx.fillStyle = wingCol;
              ctx.beginPath();
              ctx.ellipse(6.5, -3.2, 7.2, 4.8, -0.35, 0, Math.PI * 2);
              ctx.ellipse(4.8, 3.8, 4.8, 3.6, 0.35, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#fef08a";
              ctx.beginPath();
              ctx.arc(7.2, -3.5, 1.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            ctx.fillStyle = isLight ? "#881337" : "#fff1f2";
            ctx.beginPath();
            ctx.ellipse(0, 0, 1.3, 5.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          return;
        }

        case "ribbon_bow_dance": {
          const cx = bgW * (0.28 + hash01(ev.seed) * 0.44);
          const cy = bgH * 0.36;
          const scale = clamp(Math.min(bgW, bgH) * 0.095, 22, 38);
          const drawFrac = smoothstep(0.02, 0.64, u);
          const dissolve = smoothstep(0.68, 1, u);
          const a = clamp(baseAlpha * verticalFade(cy, bgH), 0, 0.96);
          if (a <= 0.01) return;

          const totalSteps = 64;
          const visibleSteps = Math.max(2, Math.floor(totalSteps * drawFrac));
          const sampleHeart = (t: number): { x: number; y: number } => {
            const ang = t * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(ang), 3);
            const hy = -(
              13 * Math.cos(ang) -
              5 * Math.cos(2 * ang) -
              2 * Math.cos(3 * ang) -
              Math.cos(4 * ang)
            );
            return { x: cx + (hx / 16) * scale, y: cy + (hy / 16) * scale };
          };

          ctx.save();
          if (dissolve < 0.98) {
            ctx.globalAlpha = a * (1 - dissolve);
            ctx.strokeStyle = isLight ? "#be123c" : "#f43f5e";
            ctx.lineWidth = 3.2;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.beginPath();
            for (let i = 0; i <= visibleSteps; i++) {
              const p = sampleHeart(i / totalSteps);
              if (i === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();

            // Satin sheen core
            ctx.strokeStyle = isLight ? "#fda4af" : "#ffe4e6";
            ctx.lineWidth = 1.1;
            ctx.stroke();

            // Sparkling lead tip
            const tip = sampleHeart(visibleSteps / totalSteps);
            drawSoftGlow(ctx, tip.x, tip.y, 2.5, 10, "#fde047", a * (1 - dissolve));
          }

          // Dissolving golden stardust along the cursive heart path
          if (dissolve > 0.02) {
            for (let i = 0; i < 20; i++) {
              const p = sampleHeart(i / 20);
              const dx = (hash01(ev.seed + i * 7) - 0.5) * 28 * dissolve;
              const dy = -18 * dissolve + (hash01(ev.seed + i * 11) - 0.5) * 16 * dissolve;
              ctx.globalAlpha = a * (1 - dissolve * 0.85);
              ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fda4af";
              drawSparkleStar(ctx, p.x + dx, p.y + dy, 2.6 * (1 - dissolve * 0.4), time * 2 + i);
            }
          }
          ctx.restore();
          return;
        }

        case "gondola_drift": {
          const span = Math.min(Math.max(ev.marginW - 20, 80), 210);
          const gx = lerp(ev.anchorX - ev.dir * span * 0.5, ev.anchorX + ev.dir * span * 0.5, u);
          const gy = bgH - 12 + Math.sin(time * 2.2) * 1.6;
          const sil = isLight ? "rgba(74, 18, 42, 0.86)" : "rgba(24, 10, 20, 0.94)";

          ctx.save();
          // Shimmering water reflection line
          ctx.globalAlpha = baseAlpha * 0.45;
          ctx.strokeStyle = isLight ? "#f59e0b" : "#fde68a";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(gx - 32, bgH - 4);
          ctx.lineTo(gx + 32, bgH - 4);
          ctx.stroke();

          ctx.translate(gx, gy);
          ctx.scale(ev.dir, 1);

          // Bow lantern glow
          drawSoftGlow(ctx, 25, -9, 3.2, 16, "#fde047", baseAlpha * 0.78);
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = sil;
          ctx.strokeStyle = isLight ? "rgba(244, 63, 94, 0.5)" : "rgba(253, 164, 175, 0.42)";
          ctx.lineWidth = 0.8;

          // Classic curved Venetian gondola hull with iron ferro prow
          ctx.beginPath();
          ctx.moveTo(-29, -8);
          ctx.quadraticCurveTo(-24, 4, -14, 5.5);
          ctx.lineTo(15, 5.5);
          ctx.quadraticCurveTo(25, 3, 29, -11);
          ctx.quadraticCurveTo(25, -4, 20, -1);
          ctx.lineTo(-17, -1);
          ctx.quadraticCurveTo(-24, -2, -29, -8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Seated romantic couple silhouettes + gondolier at stern
          ctx.beginPath();
          ctx.arc(-2, -6.5, 2.7, 0, Math.PI * 2);
          ctx.arc(3.5, -5.8, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0.6, -2.5, 6.2, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Standing gondolier & dipping oar
          ctx.beginPath();
          ctx.arc(-18, -11.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-19.5, -9, 3, 8);
          const oarSwing = Math.sin(time * 2.8) * 3.5;
          ctx.strokeStyle = sil;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(-16, -6);
          ctx.lineTo(-24 + oarSwing, 8);
          ctx.stroke();

          // Glowing bow lantern
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(25, -9, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "firework_hearts": {
          const bursts = [
            { x: bgW * 0.26, y: bgH * 0.3, start: 0.0, col: "#fb7185", core: "#fef08a" },
            { x: bgW * 0.52, y: bgH * 0.24, start: 0.22, col: "#f43f5e", core: "#fde047" },
            { x: bgW * 0.74, y: bgH * 0.32, start: 0.42, col: "#f472b6", core: "#fff1f2" },
          ] as const;

          for (let b = 0; b < bursts.length; b++) {
            const burst = bursts[b];
            if (!burst) continue;
            const bu = clamp((u - burst.start) / 0.56, 0, 1);
            if (bu <= 0 || bu >= 1) continue;
            const expand = 1 - Math.pow(1 - bu, 2.2);
            const bFade = smoothstep(0, 0.14, bu) * smoothstep(1, 0.48, bu);
            const a = clamp(bFade * verticalFade(burst.y, bgH) * 0.95 * alphaBoost, 0, 0.98);
            if (a <= 0.01) continue;

            drawSoftGlow(ctx, burst.x, burst.y, 4, 24 * expand, burst.col, a * 0.45);
            const pts = 18;
            for (let i = 0; i < pts; i++) {
              const ang = (i / pts) * Math.PI * 2;
              const hx = 16 * Math.pow(Math.sin(ang), 3);
              const hy = -(
                13 * Math.cos(ang) -
                5 * Math.cos(2 * ang) -
                2 * Math.cos(3 * ang) -
                Math.cos(4 * ang)
              );
              const r = (22 + b * 3) * expand;
              const droop = bu * bu * 9;
              const px = burst.x + (hx / 16) * r;
              const py = burst.y + (hy / 16) * r + droop;
              const tx = burst.x + (hx / 16) * r * 0.72;
              const ty = burst.y + (hy / 16) * r * 0.72 + droop * 0.5;

              ctx.save();
              ctx.strokeStyle = i % 2 === 0 ? burst.col : burst.core;
              ctx.globalAlpha = a * 0.85;
              ctx.lineWidth = 1.4;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(tx, ty);
              ctx.lineTo(px, py);
              ctx.stroke();

              ctx.fillStyle = "#fffbeb";
              ctx.globalAlpha = a;
              ctx.beginPath();
              ctx.arc(px, py, 1.45, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          return;
        }

        case "shooting_wish": {
          const x0 = ev.dir === 1 ? bgW * 0.08 : bgW * 0.92;
          const x1 = ev.dir === 1 ? bgW * 0.92 : bgW * 0.08;
          const y0 = bgH * 0.16;
          const y1 = bgH * 0.44;
          const wave = Math.sin(u * Math.PI * 5) * 9;
          const a = clamp(baseAlpha, 0, 0.98);
          drawMeteorStreak(ctx, x0, y0 + wave, x1, y1 - wave, u, "#fda4af", "#f43f5e", a);
          drawMeteorStreak(
            ctx,
            x0,
            y0 + 10 - wave,
            x1,
            y1 + 10 + wave,
            clamp(u - 0.04, 0, 1),
            "#fef08a",
            "#f59e0b",
            a,
          );
          return;
        }

        case "glass_rose_dome": {
          const pop = easeOutBack(clamp(u * 4.2, 0, 1));
          const hide = smoothstep(0.84, 1, u);
          const sc = pop * (1 - hide * 0.35);
          const cx = ev.anchorX;
          const baseY = bgH - 8;

          ctx.save();
          ctx.translate(cx, baseY);
          ctx.scale(sc, sc);

          // Enchanted glow inside dome
          drawSoftGlow(ctx, 0, -24, 7, 26, "#fb7185", baseAlpha * 0.5);

          // Dark walnut pedestal base
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = isLight ? "#78350f" : "#451a03";
          ctx.strokeStyle = isLight ? "#d97706" : "#fcd34d";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-18, -4, 36, 6, 2.5);
          ctx.fill();
          ctx.stroke();

          // Suspended glowing rose inside bell jar
          const hover = Math.sin(time * 2.4) * 1.8;
          ctx.strokeStyle = isLight ? "#15803d" : "#22c55e";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.quadraticCurveTo(-2, -16, 0, -24 + hover);
          ctx.stroke();
          // Tiny stem leaf
          ctx.fillStyle = isLight ? "#15803d" : "#22c55e";
          ctx.beginPath();
          ctx.ellipse(4.5, -14 + hover * 0.5, 4.2, 1.8, -0.4, 0, Math.PI * 2);
          ctx.fill();
          // Rose blossom
          ctx.fillStyle = isLight ? "#be123c" : "#f43f5e";
          ctx.beginPath();
          ctx.arc(0, -26 + hover, 5.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fda4af";
          ctx.beginPath();
          ctx.arc(-1.2, -27 + hover, 2.6, 0, Math.PI * 2);
          ctx.fill();
          // Fallen petal on base
          ctx.fillStyle = "#e11d48";
          ctx.beginPath();
          ctx.ellipse(6.5, -5.5, 2.6, 1.1, 0.25, 0, Math.PI * 2);
          ctx.fill();

          // Shimmering crystal bell jar
          ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.28)" : "rgba(255, 241, 242, 0.14)";
          ctx.strokeStyle = isLight ? "rgba(190, 18, 60, 0.5)" : "rgba(254, 205, 211, 0.72)";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(-15, -4);
          ctx.lineTo(-15, -28);
          ctx.arc(0, -28, 15, Math.PI, 0);
          ctx.lineTo(15, -4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crystal highlight arc
          ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
          ctx.lineWidth = 1.3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-10.5, -10);
          ctx.lineTo(-10.5, -27);
          ctx.arc(0, -27, 10.5, Math.PI, Math.PI * 1.35);
          ctx.stroke();

          // Floating golden sparkles around rose
          ctx.fillStyle = "#fef08a";
          drawSparkleStar(ctx, -6, -30 + hover, 2.4, time * 2);
          drawSparkleStar(ctx, 7, -20 - hover, 2.1, -time * 2.2);
          ctx.restore();
          return;
        }

        case "carousel_hearts": {
          const cx = bgW * (0.28 + hash01(ev.seed) * 0.44);
          const cy = bgH * 0.32;
          const rx = 44;
          const ry = 13;
          const a = clamp(baseAlpha * verticalFade(cy, bgH), 0, 0.96);
          if (a <= 0.01) return;

          // Subtle elliptical golden mobile ring
          ctx.save();
          ctx.globalAlpha = a * 0.42;
          ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.ellipse(cx, cy - 12, rx * 0.92, ry * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Sort 7 origami hearts back-to-front by sin(ang)
          const items: Array<{ x: number; y: number; depth: number; idx: number }> = [];
          for (let i = 0; i < 7; i++) {
            const ang = (i / 7) * Math.PI * 2 + u * Math.PI * 3.2;
            items.push({
              x: cx + Math.cos(ang) * rx,
              y: cy + Math.sin(ang) * ry,
              depth: Math.sin(ang),
              idx: i,
            });
          }
          items.sort((p, q) => p.depth - q.depth);

          for (const item of items) {
            const depthScale = 0.74 + (item.depth + 1) * 0.22;
            const col =
              item.idx % 2 === 0
                ? isLight
                  ? "#e11d48"
                  : "#fb7185"
                : isLight
                  ? "#db2777"
                  : "#fda4af";
            // Fine hanging thread
            ctx.globalAlpha = a * 0.55;
            ctx.strokeStyle = isLight ? "#d97706" : "#fef08a";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(item.x, item.y - 12);
            ctx.lineTo(item.x, item.y);
            ctx.stroke();

            drawSoftGlow(ctx, item.x, item.y + 3, 3, 10 * depthScale, col, a * 0.34);
            ctx.globalAlpha = a * (0.65 + (item.depth + 1) * 0.17);
            ctx.fillStyle = col;
            drawHeart(ctx, item.x, item.y - 1, 5.2 * depthScale);
          }
          ctx.restore();
          return;
        }

        case "dove_pair": {
          const sx = ev.dir === 1 ? -65 : bgW + 65;
          const ex = ev.dir === 1 ? bgW + 65 : -65;
          const midX = lerp(sx, ex, u);
          const midY = bgH * 0.32 + Math.sin(u * Math.PI * 2.5) * 14;
          const leadX = midX + ev.dir * 26;
          const leadY = midY - 6 + Math.sin(time * 3.1) * 3;
          const trailX = midX - ev.dir * 26;
          const trailY = midY + 4 + Math.cos(time * 3.1) * 3;
          const a = clamp(baseAlpha * verticalFade(midY, bgH), 0, 0.96);
          if (a <= 0.01) return;

          // Curved golden silk ribbon held between their beaks
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
          ctx.lineWidth = 1.65;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(leadX + ev.dir * 11, leadY - 2);
          ctx.quadraticCurveTo(
            midX,
            midY + 13 + Math.sin(time * 4.5) * 3,
            trailX + ev.dir * 11,
            trailY - 2,
          );
          ctx.stroke();

          // Tiny ruby heart charm hanging at center of golden ribbon
          ctx.fillStyle = "#f43f5e";
          drawHeart(ctx, midX + ev.dir * 8, midY + 6 + Math.sin(time * 4.5) * 1.6, 3.2);
          ctx.restore();

          drawGracefulDove(ctx, trailX, trailY, ev.dir, time * 9.5 + 1.2, 0.92, a, isLight);
          drawGracefulDove(ctx, leadX, leadY, ev.dir, time * 9.5, 0.98, a, isLight);
          return;
        }

        case "paris_moonlight_waltz": {
          const moonRise = easeOutCubic(clamp(u * 2.4, 0, 1));
          const moonX = bgW * 0.5;
          const moonY = lerp(bgH * 0.54, bgH * 0.32, moonRise);
          const moonR = clamp(Math.min(bgW, bgH) * 0.14, 34, 62);
          const a = clamp(baseAlpha, 0, 0.96);

          ctx.save();
          // Huge luminous rose-tinted full moon
          drawSoftGlow(ctx, moonX, moonY, moonR * 0.65, moonR * 2.3, "#fda4af", a * 0.45);
          const moonGrad = ctx.createRadialGradient(
            moonX - moonR * 0.2,
            moonY - moonR * 0.2,
            moonR * 0.1,
            moonX,
            moonY,
            moonR,
          );
          moonGrad.addColorStop(0, "#fff1f2");
          moonGrad.addColorStop(0.6, "#ffe4e6");
          moonGrad.addColorStop(1, isLight ? "#fda4af" : "#fb7185");
          ctx.globalAlpha = a * 0.88;
          ctx.fillStyle = moonGrad;
          ctx.beginPath();
          ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
          ctx.fill();

          // Sparkling miniature Eiffel Tower centered in front of the rose moon
          const towerH = clamp(bgH * 0.42, 82, 140);
          drawEiffelSilhouette(ctx, moonX, bgH - 2, towerH, time, a * 0.95, isLight, 1.25);

          // Golden-blush petals drifting across the whole sky like snow
          for (let i = 0; i < 24; i++) {
            const px =
              ((((hash01(ev.seed + i * 17.1) * bgW + u * 90 * (i % 2 === 0 ? 1 : -0.6)) %
                (bgW + 20)) +
                bgW +
                20) %
                (bgW + 20)) -
              10;
            const py = ((hash01(ev.seed + i * 31.3) * bgH + u * bgH * 0.72) % (bgH + 16)) - 8;
            const pa = clamp(a * verticalFade(py, bgH) * 0.85, 0, 0.95);
            if (pa <= 0.01) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(time * 1.4 + i);
            ctx.globalAlpha = pa;
            ctx.fillStyle = i % 3 === 0 ? "#fde047" : "#fda4af";
            drawCupidPetal(ctx, 3.2 + hash01(i * 9) * 2.4);
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "pegasus_heart": {
          const sx = ev.dir === 1 ? -70 : bgW + 70;
          const ex = ev.dir === 1 ? bgW + 70 : -70;
          const px = lerp(sx, ex, u);
          const py = bgH * 0.32 + Math.sin(u * Math.PI * 2.2) * 22;
          const a = clamp(baseAlpha * verticalFade(py, bgH), 0, 0.98);
          if (a <= 0.01) return;

          // Shimmering pink & gold stardust trail behind Pegasus
          for (let i = 0; i < 16; i++) {
            const backU = clamp(u - i * 0.018, 0, 1);
            const tx = lerp(sx, ex, backU) + Math.sin(time * 5 + i) * 3;
            const ty = bgH * 0.32 + Math.sin(backU * Math.PI * 2.2) * 22 + Math.cos(i * 1.9) * 8;
            const ta = a * (1 - i / 16) * 0.85;
            if (ta <= 0.01) continue;
            ctx.save();
            ctx.globalAlpha = ta;
            ctx.fillStyle = i % 2 === 0 ? "#f9a8d4" : "#fef08a";
            if (i % 3 === 0) {
              drawHeart(ctx, tx, ty, 2.4 * (1 - i / 24));
            } else {
              drawSparkleStar(ctx, tx, ty, 3.2 * (1 - i / 20), time * 2 + i);
            }
            ctx.restore();
          }

          // Ethereal pearlescent winged Pegasus silhouette
          const flap = Math.sin(time * 6.8);
          ctx.save();
          ctx.translate(px, py);
          ctx.scale(ev.dir, 1);
          drawSoftGlow(ctx, 0, -4, 10, 34, "#f9a8d4", a * 0.48);

          const bodyCol = isLight ? "#fff1f2" : "#ffffff";
          const edgeCol = isLight ? "#be123c" : "#fda4af";
          ctx.globalAlpha = a;
          ctx.fillStyle = bodyCol;
          ctx.strokeStyle = edgeCol;
          ctx.lineWidth = 0.95;

          // Flowing tail
          ctx.beginPath();
          ctx.moveTo(-16, -1);
          ctx.bezierCurveTo(-24, -6 + flap * 3, -30, 4, -36, 1 + flap * 4);
          ctx.quadraticCurveTo(-26, 7, -15, 2);
          ctx.closePath();
          ctx.fill();

          // Sweeping far wing
          ctx.fillStyle = isLight ? "#fce7f3" : "#ffe4e6";
          ctx.beginPath();
          ctx.moveTo(2, -4);
          ctx.bezierCurveTo(-4, -22 + flap * 10, -20, -28 + flap * 15, -28, -16 + flap * 16);
          ctx.quadraticCurveTo(-14, -8 + flap * 8, -4, -2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Graceful equine torso, arched neck & sculpted head
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.ellipse(0, 0, 16, 6.2, -0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(10, -3);
          ctx.quadraticCurveTo(17, -12, 22, -14);
          ctx.lineTo(27.5, -10.5);
          ctx.lineTo(25.5, -7.8);
          ctx.lineTo(20, -8.5);
          ctx.quadraticCurveTo(17, -2, 13, 3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Prancing legs
          ctx.strokeStyle = bodyCol;
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          const stride = Math.sin(time * 6.8) * 4;
          ctx.beginPath();
          ctx.moveTo(10, 4);
          ctx.lineTo(16 + stride, 11);
          ctx.moveTo(6, 4);
          ctx.lineTo(10 - stride * 0.6, 13);
          ctx.moveTo(-10, 4);
          ctx.lineTo(-16 - stride, 11);
          ctx.moveTo(-13, 3);
          ctx.lineTo(-20 + stride * 0.6, 12);
          ctx.stroke();

          // Near luminous feathered wing
          ctx.fillStyle = bodyCol;
          ctx.strokeStyle = edgeCol;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(4, -2);
          ctx.bezierCurveTo(-1, -18 + flap * 12, -16, -24 + flap * 16, -24, -10 + flap * 16);
          ctx.quadraticCurveTo(-12, -4 + flap * 8, -2, 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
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
      const env = eventEnvelope(u, 0.14, 0.18);
      const a = clamp(env * 0.96 * alphaBoost, 0, 0.98);
      if (a <= 0.01) return;

      const x = clamp(ev.capX, layout.capPadX + 18, layout.capW - layout.capPadX - 18);
      const rimY = composerTopYAtX(x, layout);
      const pop = easeOutBack(clamp(u * 4.5, 0, 1)) * (1 - smoothstep(0.84, 1, u));

      switch (ev.id) {
        case "chocolate_box": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 14 - pop * 22;
          ctx.translate(x, y);
          drawSoftGlow(ctx, 0, 0, 7, 18, "#fb7185", a * 0.34);

          ctx.globalAlpha = a;
          // Velvet heart-shaped chocolate box
          ctx.fillStyle = isLight ? "#9f1239" : "#be123c";
          ctx.strokeStyle = isLight ? "#d97706" : "#fde047";
          ctx.lineWidth = 1.15;
          drawHeart(ctx, 0, -11, 12.5);
          ctx.stroke();

          // Diagonal satin gold ribbon & bow
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(-8.5, -5.5);
          ctx.lineTo(7.5, 3.2);
          ctx.stroke();

          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          ctx.ellipse(-2.8, -2.5, 3.6, 1.9, -0.4, 0, Math.PI * 2);
          ctx.ellipse(2.8, -2.5, 3.6, 1.9, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(0, -2.2, 1.6, 0, Math.PI * 2);
          ctx.fill();

          drawSparkleStar(ctx, 9, -9, 2.8, time * 2);
          ctx.restore();
          return;
        }

        case "rose_bloom_single": {
          const bloom = easeOutCubic(clamp((u - 0.08) / 0.32, 0, 1));
          const shedU = clamp((u - 0.34) / 0.62, 0, 1);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const stemH = 21 * easeOutCubic(clamp(u * 4, 0, 1));
          const sway = Math.sin(time * 2.2) * 2.2;
          const headX = x + sway;
          const headY = rimY - stemH;

          ctx.globalAlpha = a;
          // Long emerald rose stem & paired leaves
          ctx.strokeStyle = isLight ? "#15803d" : "#22c55e";
          ctx.lineWidth = 1.9;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, rimY + 2);
          ctx.quadraticCurveTo(x - 2, rimY - stemH * 0.5, headX, headY);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#15803d" : "#22c55e";
          ctx.beginPath();
          ctx.ellipse(x + 5, rimY - stemH * 0.45, 5, 2.1, -0.45, 0, Math.PI * 2);
          ctx.ellipse(x - 4.5, rimY - stemH * 0.32, 4.4, 1.9, 0.5, 0, Math.PI * 2);
          ctx.fill();

          // Lush unfolding velvet red rose bloom
          const r = 3.2 + bloom * 5.2;
          drawSoftGlow(ctx, headX, headY, 3, 14 * bloom, "#f43f5e", a * 0.35);
          ctx.fillStyle = isLight ? "#9f1239" : "#be123c";
          for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + bloom * 0.4;
            ctx.beginPath();
            ctx.arc(
              headX + Math.cos(ang) * r * 0.45,
              headY + Math.sin(ang) * r * 0.45,
              r * 0.55,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
          ctx.fillStyle = isLight ? "#e11d48" : "#fb7185";
          ctx.beginPath();
          ctx.arc(headX, headY, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffe4e6";
          ctx.beginPath();
          ctx.arc(headX - 1, headY - 1, r * 0.24, 0, Math.PI * 2);
          ctx.fill();

          // 3 drifting shed petals floating off in the breeze
          if (shedU > 0) {
            for (let p = 0; p < 3; p++) {
              const pu = clamp((shedU - p * 0.16) / 0.65, 0, 1);
              if (pu <= 0 || pu >= 1) continue;
              const px = headX + (p % 2 === 0 ? 1 : -1) * (6 + pu * 30);
              const py = headY - 4 - pu * 14 + Math.sin(pu * 7 + p) * 3;
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(pu * 3.5 + p);
              ctx.globalAlpha = a * (1 - pu);
              ctx.fillStyle = p === 1 ? "#fda4af" : "#f43f5e";
              drawCupidPetal(ctx, 3.2);
              ctx.restore();
            }
          }
          ctx.restore();
          return;
        }

        case "locket_glow": {
          const openAmt = smoothstep(0.24, 0.46, u) * (1 - smoothstep(0.68, 0.84, u));
          const y = rimY - 12 * pop;

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          ctx.translate(x, y);
          // Warm luminous blush radiance spilling out as locket opens
          if (openAmt > 0.02) {
            drawSoftGlow(ctx, 0, -2, 5, 22 * openAmt, "#fda4af", a * 0.72 * openAmt);
            drawSoftGlow(ctx, 0, -2, 3, 12 * openAmt, "#fef08a", a * 0.6 * openAmt);
          }

          ctx.globalAlpha = a;
          // Back golden heart plate
          ctx.fillStyle = isLight ? "#d97706" : "#fbbf24";
          ctx.strokeStyle = isLight ? "#92400e" : "#fef08a";
          ctx.lineWidth = 1;
          drawHeart(ctx, 0, -9, 9.5);
          ctx.stroke();

          // Glowing ruby heart interior
          ctx.fillStyle = openAmt > 0.1 ? "#ffe4e6" : "#e11d48";
          drawHeart(ctx, 0, -6.5, 6.2);

          // Swinging hinged front lid
          ctx.save();
          ctx.translate(-8.5, -2);
          ctx.scale(Math.cos(openAmt * Math.PI * 0.88), 1);
          ctx.translate(8.5, 2);
          ctx.fillStyle = isLight ? "#f59e0b" : "#fcd34d";
          ctx.strokeStyle = isLight ? "#b45309" : "#fffbeb";
          ctx.lineWidth = 0.9;
          drawHeart(ctx, 0, -9, 9.2);
          ctx.stroke();
          ctx.restore();

          if (openAmt > 0.25) {
            ctx.fillStyle = "#fef08a";
            drawSparkleStar(ctx, 0, -11 - openAmt * 5, 3.2 * openAmt, time * 2.5);
          }
          ctx.restore();
          return;
        }

        case "teddy_heart": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 14 - pop * 22;
          const bob = Math.sin(time * 3.2) * 1.1;
          ctx.translate(x, y + bob);
          ctx.globalAlpha = a;

          const fur = isLight ? "#92400e" : "#b45309";
          const earInner = isLight ? "#fde68a" : "#fcd34d";

          // Round teddy ears
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.arc(-8, -11, 4.2, 0, Math.PI * 2);
          ctx.arc(8, -11, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = earInner;
          ctx.beginPath();
          ctx.arc(-8, -11, 2.1, 0, Math.PI * 2);
          ctx.arc(8, -11, 2.1, 0, Math.PI * 2);
          ctx.fill();

          // Plush head & shoulders
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.arc(0, -4.5, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, 6.5, 10.5, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Cream muzzle, dark nose & bright button eyes
          ctx.fillStyle = earInner;
          ctx.beginPath();
          ctx.ellipse(0, -2.4, 4.2, 3.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#1c1917";
          ctx.beginPath();
          ctx.arc(-3.6, -6.2, 1.2, 0, Math.PI * 2);
          ctx.arc(3.6, -6.2, 1.2, 0, Math.PI * 2);
          ctx.ellipse(0, -3.5, 1.6, 1.1, 0, 0, Math.PI * 2);
          ctx.fill();

          // Bright crimson heart hugged in front by two paws
          ctx.fillStyle = "#e11d48";
          drawHeart(ctx, 0, 0.5, 6.4);
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.ellipse(-6.5, 5.2, 3.2, 2.3, 0.35, 0, Math.PI * 2);
          ctx.ellipse(6.5, 5.2, 3.2, 2.3, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "cat_couple": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const rise = easeOutCubic(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const y = rimY + 12 * (1 - rise);
          ctx.translate(x, y);
          ctx.globalAlpha = a;

          const leftCol = isLight ? "#1f2937" : "#18181b";
          const rightCol = isLight ? "#be123c" : "#fda4af";

          const drawSittingCat = (cx: number, fill: string, lean: number): void => {
            ctx.save();
            ctx.translate(cx, 0);
            ctx.fillStyle = fill;
            ctx.strokeStyle = isLight ? "rgba(255,255,255,0.45)" : "rgba(253,164,175,0.45)";
            ctx.lineWidth = 0.7;
            // Seated body
            ctx.beginPath();
            ctx.ellipse(0, -4.5, 5.2, 6.5, lean * 0.08, 0, Math.PI * 2);
            ctx.fill();
            // Head & pointed ears
            ctx.beginPath();
            ctx.arc(lean * 1.1, -12.5, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(lean * 1.1 - 3.6, -15);
            ctx.lineTo(lean * 1.1 - 4.4, -19.5);
            ctx.lineTo(lean * 1.1 - 0.8, -16.5);
            ctx.moveTo(lean * 1.1 + 3.6, -15);
            ctx.lineTo(lean * 1.1 + 4.4, -19.5);
            ctx.lineTo(lean * 1.1 + 0.8, -16.5);
            ctx.fill();
            ctx.restore();
          };

          // Intertwining curling tails forming a heart above them
          const tailProgress = smoothstep(0.18, 0.55, u);
          if (tailProgress > 0.02) {
            ctx.lineWidth = 1.9;
            ctx.lineCap = "round";
            ctx.strokeStyle = leftCol;
            ctx.beginPath();
            ctx.moveTo(-10, -2);
            ctx.bezierCurveTo(-18, -12, -14, -27 * tailProgress, 0, -22 * tailProgress);
            ctx.stroke();

            ctx.strokeStyle = rightCol;
            ctx.beginPath();
            ctx.moveTo(10, -2);
            ctx.bezierCurveTo(18, -12, 14, -27 * tailProgress, 0, -22 * tailProgress);
            ctx.stroke();

            if (tailProgress > 0.7) {
              drawSoftGlow(ctx, 0, -23, 2.5, 10, "#fb7185", a * 0.55);
              ctx.fillStyle = "#f43f5e";
              drawHeart(ctx, 0, -25.5, 3.2);
            }
          }

          drawSittingCat(-6.8, leftCol, 1);
          drawSittingCat(6.8, rightCol, -1);
          ctx.restore();
          return;
        }

        case "strawberry_dip": {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();

          const y = rimY + 12 - pop * 18;
          ctx.translate(x, y);
          ctx.rotate(Math.sin(time * 2.8) * 0.07);
          ctx.globalAlpha = a;

          // Glossy ruby strawberry body
          ctx.fillStyle = isLight ? "#dc2626" : "#f43f5e";
          ctx.beginPath();
          ctx.moveTo(-8, -6);
          ctx.quadraticCurveTo(0, -10.5, 8, -6);
          ctx.bezierCurveTo(9, 2, 3.5, 8.5, 0, 9.5);
          ctx.bezierCurveTo(-3.5, 8.5, -9, 2, -8, -6);
          ctx.closePath();
          ctx.fill();

          // Rich dark chocolate dip on lower half
          ctx.fillStyle = "#451a03";
          ctx.beginPath();
          ctx.moveTo(-7.2, -1);
          ctx.quadraticCurveTo(-3, 1.5, 0, -1.2);
          ctx.quadraticCurveTo(3.5, 1.4, 7.2, -1);
          ctx.bezierCurveTo(6.2, 4.5, 2.8, 8.5, 0, 9.5);
          ctx.bezierCurveTo(-2.8, 8.5, -6.2, 4.5, -7.2, -1);
          ctx.closePath();
          ctx.fill();

          // Golden caramel drizzle lines
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.05;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-5.5, 1.2);
          ctx.quadraticCurveTo(0, 3.2, 5.5, 1.2);
          ctx.moveTo(-4, 4.6);
          ctx.quadraticCurveTo(0, 6.2, 4, 4.6);
          ctx.stroke();

          // Fresh emerald calyx leaves on top
          ctx.fillStyle = isLight ? "#15803d" : "#22c55e";
          for (const ang of [-0.65, 0, 0.65] as const) {
            ctx.save();
            ctx.translate(0, -8.2);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.ellipse(0, -2.2, 2.2, 4.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Specular gloss dot
          ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
          ctx.beginPath();
          ctx.ellipse(-3.5, -4.4, 1.5, 2.4, -0.3, 0, Math.PI * 2);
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
