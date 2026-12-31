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
  drawMusicNote,
  eventEnvelope,
  getCapFlatSpan,
  pickMarginAnchorX,
  type ThemeEventPack,
} from "./eventPack";

export type SpringBonusEventId =
  | "ladybug_crawl"
  | "tulip_pop"
  | "raindrop_ripples"
  | "clover_spin"
  | "caterpillar_inch"
  | "blossom_swirl"
  | "bluebird_hop"
  | "watering_can_pour"
  | "kite_soar"
  | "snail_glide"
  | "frog_leap"
  | "picnic_balloon"
  | "dragonfly_dart"
  | "nest_chicks"
  | "pinwheel_spin"
  | "cherry_branch_shower"
  | "hummingbird_hover"
  | "rainbow_bubbles"
  | "monarch_migration"
  | "rabbit_hop"
  | "hot_air_pastel"
  | "sakura_moon_eclipse"
  | "butterfly_garden_bloom";

export const SPRING_BONUS_EVENTS: readonly WeightedEventEntry<SpringBonusEventId>[] = [
  { id: "ladybug_crawl", rarity: "common" },
  { id: "tulip_pop", rarity: "common" },
  { id: "raindrop_ripples", rarity: "common" },
  { id: "clover_spin", rarity: "common" },
  { id: "caterpillar_inch", rarity: "common" },
  { id: "blossom_swirl", rarity: "common" },
  { id: "bluebird_hop", rarity: "common" },
  { id: "watering_can_pour", rarity: "uncommon" },
  { id: "kite_soar", rarity: "uncommon" },
  { id: "snail_glide", rarity: "uncommon" },
  { id: "frog_leap", rarity: "uncommon" },
  { id: "picnic_balloon", rarity: "uncommon" },
  { id: "dragonfly_dart", rarity: "uncommon" },
  { id: "nest_chicks", rarity: "uncommon" },
  { id: "pinwheel_spin", rarity: "uncommon" },
  { id: "cherry_branch_shower", rarity: "rare" },
  { id: "hummingbird_hover", rarity: "rare" },
  { id: "rainbow_bubbles", rarity: "rare" },
  { id: "monarch_migration", rarity: "rare" },
  { id: "rabbit_hop", rarity: "rare" },
  { id: "hot_air_pastel", rarity: "rare" },
  { id: "sakura_moon_eclipse", rarity: "mythic" },
  { id: "butterfly_garden_bloom", rarity: "mythic" },
] as const;

interface ActiveSpringBonus {
  readonly id: SpringBonusEventId;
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

function drawSmallPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  fill: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.65);
  ctx.bezierCurveTo(
    -size * 0.68,
    size * 0.25,
    -size * 0.72,
    -size * 0.58,
    -size * 0.22,
    -size * 0.82,
  );
  ctx.lineTo(0, -size * 0.52);
  ctx.lineTo(size * 0.22, -size * 0.82);
  ctx.bezierCurveTo(size * 0.72, -size * 0.58, size * 0.68, size * 0.25, 0, size * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMonarchButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  tilt: number,
  flap: number,
  scale: number,
  mainColor: string,
  accentColor: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const wingOpen = 0.22 + 0.78 * clamp(flap, 0, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(facing * scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Back wing
  ctx.save();
  ctx.scale(0.84, wingOpen * 0.9);
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, -10, -13, -7, -10, -1);
  ctx.bezierCurveTo(-11, 5, -5, 7, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Front forewing + hindwing
  ctx.save();
  ctx.scale(1, wingOpen);
  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.bezierCurveTo(-2, -11, -14, -10, -12, -2);
  ctx.bezierCurveTo(-9, 1, -4, 1, 1, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, 2, -10, 7, -6, 9);
  ctx.bezierCurveTo(-2, 10, 1, 5, 1, 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9.5, -5.5);
  ctx.moveTo(0, 0);
  ctx.lineTo(-9.5, -2);
  ctx.moveTo(0, 1);
  ctx.lineTo(-5, 6);
  ctx.stroke();

  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(-10.5, -5.2, 0.9, 0, Math.PI * 2);
  ctx.arc(-11, -2.6, 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body & antennae
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.ellipse(0.5, 0.5, 3.2, 1.05, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(3, -0.2);
  ctx.quadraticCurveTo(5.5, -3.2, 7.0, -3.0);
  ctx.moveTo(3, 0.2);
  ctx.quadraticCurveTo(5.6, -1.6, 7.1, -1.1);
  ctx.stroke();

  ctx.restore();
}

export function createSpringBonusPack(): ThemeEventPack<SpringBonusEventId> {
  let active: ActiveSpringBonus | null = null;

  const durations: Readonly<Record<SpringBonusEventId, number>> = {
    ladybug_crawl: 8.4,
    tulip_pop: 7.6,
    raindrop_ripples: 7.4,
    clover_spin: 8.0,
    caterpillar_inch: 9.2,
    blossom_swirl: 7.8,
    bluebird_hop: 7.8,
    watering_can_pour: 8.6,
    kite_soar: 10.4,
    snail_glide: 10.2,
    frog_leap: 6.8,
    picnic_balloon: 9.6,
    dragonfly_dart: 8.4,
    nest_chicks: 8.2,
    pinwheel_spin: 8.6,
    cherry_branch_shower: 8.8,
    hummingbird_hover: 8.8,
    rainbow_bubbles: 9.0,
    monarch_migration: 10.6,
    rabbit_hop: 7.6,
    hot_air_pastel: 11.4,
    sakura_moon_eclipse: 12.2,
    butterfly_garden_bloom: 12.4,
  };

  return {
    entries: SPRING_BONUS_EVENTS,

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
      const anchorY = layout.bgH * (0.24 + Math.random() * 0.3);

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

      switch (active.id) {
        case "raindrop_ripples": {
          const cx = active.anchorX;
          const baseY = clamp(bgH - 26, bgH * 0.68, bgH - 18);
          const vFade = verticalFade(baseY, bgH);
          const strokeCol = isLight ? "rgba(14, 165, 233, 0.72)" : "rgba(186, 230, 253, 0.75)";
          const dropCol = isLight ? "#0284c7" : "#bae6fd";

          ctx.save();
          for (let i = 0; i < 4; i++) {
            const localU = (u * 2.4 - i * 0.32) % 1;
            if (u * 2.4 < i * 0.32) continue;
            const px = cx + (hash01(active.seed + i * 11) - 0.5) * 44;
            const py = baseY + (hash01(active.seed + i * 17) - 0.5) * 10;

            // Falling droplet before impact
            if (localU < 0.24) {
              const dropU = localU / 0.24;
              const dy = lerp(py - 54, py, dropU * dropU);
              ctx.globalAlpha = a * vFade * smoothstep(0, 0.3, dropU) * 0.85;
              ctx.fillStyle = dropCol;
              ctx.beginPath();
              ctx.moveTo(px, dy - 4.5);
              ctx.quadraticCurveTo(px + 2.2, dy, px, dy + 2.4);
              ctx.quadraticCurveTo(px - 2.2, dy, px, dy - 4.5);
              ctx.fill();
            } else {
              // Concentric expanding puddle ripples
              const rU = (localU - 0.24) / 0.76;
              const fade = (1 - rU) * a * vFade;
              ctx.strokeStyle = strokeCol;
              for (let ring = 0; ring < 2; ring++) {
                const ru = clamp(rU - ring * 0.16, 0, 1);
                if (ru <= 0) continue;
                const rx = lerp(2.5, 22, easeOutCubic(ru));
                const ry = rx * 0.32;
                ctx.globalAlpha = fade * (ring === 0 ? 0.85 : 0.5);
                ctx.lineWidth = 1.2 - ring * 0.35;
                ctx.beginPath();
                ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
          }
          ctx.restore();
          return;
        }

        case "clover_spin": {
          const x = lerp(active.dir === 1 ? -18 : bgW + 18, active.dir === 1 ? bgW + 18 : -18, u);
          const y = active.anchorY + Math.sin(u * Math.PI * 3.5) * 24 - Math.sin(u * Math.PI) * 14;
          const vFade = verticalFade(y, bgH);
          const rot = u * Math.PI * 5 * active.dir;
          const tumble = 0.65 + 0.35 * Math.cos(u * Math.PI * 6);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.scale(1, tumble);
          ctx.globalAlpha = a * vFade * 0.92;

          const leafFill = isLight ? "#16a34a" : "#4ade80";
          const leafMid = isLight ? "#15803d" : "#22c55e";
          const stemCol = isLight ? "#166534" : "#86efac";

          // Stem
          ctx.strokeStyle = stemCol;
          ctx.lineWidth = 1.3;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(2, 6, 4.5, 11);
          ctx.stroke();

          // 4 heart-shaped lucky clover leaflets
          for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI) / 2);
            ctx.fillStyle = i % 2 === 0 ? leafFill : leafMid;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-5.5, -2.5, -6.5, -9.5, -2.2, -9.5);
            ctx.quadraticCurveTo(0, -7.8, 0, -6.4);
            ctx.quadraticCurveTo(0, -7.8, 2.2, -9.5);
            ctx.bezierCurveTo(6.5, -9.5, 5.5, -2.5, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          ctx.fillStyle = isLight ? "#dcfce7" : "#ecfdf5";
          ctx.beginPath();
          ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Trailing lucky green sparkles
          for (let i = 1; i <= 4; i++) {
            const su = u - i * 0.025;
            if (su <= 0) continue;
            const sx = lerp(
              active.dir === 1 ? -18 : bgW + 18,
              active.dir === 1 ? bgW + 18 : -18,
              su,
            );
            const sy =
              active.anchorY + Math.sin(su * Math.PI * 3.5) * 24 - Math.sin(su * Math.PI) * 14;
            ctx.save();
            ctx.fillStyle = isLight ? "#22c55e" : "#bbf7d0";
            ctx.globalAlpha = a * verticalFade(sy, bgH) * (1 - i * 0.2) * 0.7;
            drawSparkleStar(ctx, sx, sy, 2.4, time * 2 + i);
            ctx.restore();
          }
          return;
        }

        case "blossom_swirl": {
          const cx = active.anchorX;
          const baseY = bgH - 22;
          const petalColors = isLight
            ? (["#ec4899", "#f472b6", "#fb7185", "#f9a8d4"] as const)
            : (["#fbcfe8", "#f9a8d4", "#fce7f3", "#f472b6"] as const);

          drawSoftGlow(
            ctx,
            cx,
            baseY - 38 * easeOutCubic(u),
            8,
            34,
            isLight ? "#f472b6" : "#fbcfe8",
            a * 0.26,
          );

          for (let i = 0; i < 18; i++) {
            const phase = hash01(active.seed + i * 7.3) * Math.PI * 2;
            const lift = clamp(u * 1.35 - (i / 18) * 0.35, 0, 1);
            if (lift <= 0) continue;
            const ang = phase + lift * Math.PI * 4.5 * active.dir;
            const rad = lerp(8, 28, lift) * (0.75 + 0.35 * hash01(active.seed + i * 13));
            const px = cx + Math.cos(ang) * rad;
            const py = baseY - lift * clamp(bgH * 0.42, 68, 130);
            const pAlpha = a * verticalFade(py, bgH) * Math.sin(lift * Math.PI) * 0.9;
            drawSmallPetal(
              ctx,
              px,
              py,
              3.5 + (i % 3) * 0.9,
              ang + lift * 3,
              petalColors[i % petalColors.length] ?? "#f9a8d4",
              pAlpha,
            );
          }
          return;
        }

        case "kite_soar": {
          const startX = active.dir === 1 ? -28 : bgW + 28;
          const endX = active.dir === 1 ? bgW + 28 : -28;
          const kx = lerp(startX, endX, u);
          const ky = bgH * 0.26 + Math.sin(u * Math.PI * 2.5) * 18 - Math.sin(u * Math.PI) * 10;
          const vFade = verticalFade(ky, bgH);
          const tilt = active.dir * 0.28 + Math.cos(u * Math.PI * 2.5) * 0.14;

          ctx.save();
          ctx.globalAlpha = a * vFade * 0.92;

          // Flowing kite string curving downward
          ctx.strokeStyle = isLight ? "rgba(100, 116, 139, 0.45)" : "rgba(226, 232, 240, 0.42)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(kx, ky + 6);
          ctx.quadraticCurveTo(kx - active.dir * 24, ky + 34, kx - active.dir * 52, ky + 68);
          ctx.stroke();

          // Trailing ribbon tail with pastel bows
          ctx.strokeStyle = isLight ? "#f43f5e" : "#fda4af";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(kx, ky + 12);
          for (let s = 1; s <= 12; s++) {
            const su = s / 12;
            const tx = kx - active.dir * su * 36;
            const ty = ky + 12 + su * 22 + Math.sin(time * 6 - s * 0.7) * 3.5;
            ctx.lineTo(tx, ty);
          }
          ctx.stroke();

          const bowCols = ["#fbbf24", "#38bdf8", "#f472b6"] as const;
          for (let b = 0; b < 3; b++) {
            const su = (b + 1) * 0.28;
            const bx = kx - active.dir * su * 36;
            const by = ky + 12 + su * 22 + Math.sin(time * 6 - (b + 1) * 2.3) * 3.5;
            ctx.fillStyle = bowCols[b] ?? "#fbbf24";
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - 3.5, by - 2.2);
            ctx.lineTo(bx - 3.5, by + 2.2);
            ctx.closePath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + 3.5, by - 2.2);
            ctx.lineTo(bx + 3.5, by + 2.2);
            ctx.closePath();
            ctx.fill();
          }

          // Diamond kite body (4 pastel quadrants)
          ctx.translate(kx, ky);
          ctx.rotate(tilt);
          const qCols = isLight
            ? (["#f472b6", "#38bdf8", "#facc15", "#4ade80"] as const)
            : (["#f9a8d4", "#7dd3fc", "#fde047", "#86efac"] as const);

          const drawQuad = (x1: number, y1: number, x2: number, y2: number, fill: string): void => {
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.closePath();
            ctx.fill();
          };
          drawQuad(0, -13, 9, 0, qCols[0]);
          drawQuad(9, 0, 0, 14, qCols[1]);
          drawQuad(0, 14, -9, 0, qCols[2]);
          drawQuad(-9, 0, 0, -13, qCols[3]);

          // Wooden cross spars
          ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.55)" : "rgba(255, 255, 255, 0.55)";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(0, 14);
          ctx.moveTo(-9, 0);
          ctx.lineTo(9, 0);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "picnic_balloon": {
          const x = active.anchorX + Math.sin(u * Math.PI * 2.5 + active.seed) * 14;
          const y = lerp(bgH + 26, -28, u);
          const vFade = verticalFade(y, bgH);
          const sway = Math.sin(time * 2.1 + active.seed);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(sway * 0.08);
          ctx.globalAlpha = a * vFade * 0.92;

          // Curving ribbon string
          ctx.strokeStyle = isLight ? "rgba(190, 24, 93, 0.55)" : "rgba(251, 207, 232, 0.65)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(0, 13.5);
          ctx.quadraticCurveTo(sway * 5, 24, -sway * 4, 34);
          ctx.stroke();

          // Balloon body with pastel gingham-stripe pattern
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, 10.5, 12.8, 0, 0, Math.PI * 2);
          ctx.fillStyle = isLight ? "#fff1f2" : "#fdf2f8";
          ctx.fill();
          ctx.clip();

          ctx.fillStyle = isLight ? "rgba(244, 114, 182, 0.45)" : "rgba(244, 114, 182, 0.52)";
          for (let i = -12; i <= 12; i += 6) {
            ctx.fillRect(i, -14, 3, 28);
            ctx.fillRect(-12, i, 24, 3);
          }
          ctx.restore();

          // Gloss highlight & knot
          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.beginPath();
          ctx.ellipse(-3.6, -4.4, 2.2, 4.0, -0.35, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLight ? "#ec4899" : "#f472b6";
          ctx.beginPath();
          ctx.moveTo(-2, 12.6);
          ctx.lineTo(2, 12.6);
          ctx.lineTo(0, 14.8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }

        case "dragonfly_dart": {
          // 3-phase flight: dart in -> hover with buzz -> dart out
          const startX = active.dir === 1 ? -20 : bgW + 20;
          const hoverX = active.anchorX;
          const endX = active.dir === 1 ? bgW + 24 : -24;
          const hoverY = active.anchorY;

          let dx = hoverX;
          let dy = hoverY;
          let tilt = 0;
          if (u < 0.28) {
            const t = easeOutCubic(u / 0.28);
            dx = lerp(startX, hoverX, t);
            dy = lerp(hoverY + 26, hoverY, t) - Math.sin(t * Math.PI) * 12;
            tilt = active.dir * -0.18 * (1 - t);
          } else if (u < 0.68) {
            const ht = (u - 0.28) / 0.4;
            dx = hoverX + Math.sin(ht * Math.PI * 3) * 7;
            dy = hoverY + Math.cos(ht * Math.PI * 4) * 4;
            tilt = Math.sin(ht * Math.PI * 3) * 0.08;
          } else {
            const t = easeInOutCubic((u - 0.68) / 0.32);
            dx = lerp(hoverX, endX, t);
            dy = lerp(hoverY, hoverY - 34, t);
            tilt = active.dir * -0.22;
          }

          const vFade = verticalFade(dy, bgH);
          const wingBuzz = Math.sin(time * 52) * 0.35;

          drawSoftGlow(ctx, dx, dy, 3, 15, isLight ? "#0d9488" : "#2dd4bf", a * vFade * 0.35);

          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(tilt);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * vFade * 0.94;

          // 4 translucent iridescent wings
          ctx.fillStyle = isLight ? "rgba(20, 184, 166, 0.36)" : "rgba(153, 246, 228, 0.45)";
          ctx.strokeStyle = isLight ? "rgba(15, 118, 110, 0.55)" : "rgba(204, 251, 241, 0.65)";
          ctx.lineWidth = 0.65;
          for (const wy of [-1, 1] as const) {
            ctx.save();
            ctx.rotate(wy * (0.28 + wingBuzz));
            ctx.beginPath();
            ctx.ellipse(0, wy * 6.5, 2.2, 7.5, wy * 0.22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            ctx.save();
            ctx.rotate(wy * (-0.18 - wingBuzz * 0.8));
            ctx.beginPath();
            ctx.ellipse(-2.5, wy * 5.8, 1.9, 6.2, -wy * 0.18, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Segmented teal-emerald abdomen
          ctx.strokeStyle = isLight ? "#0f766e" : "#2dd4bf";
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.lineTo(-12.5, 0.5);
          ctx.stroke();

          // Thorax & big jewel eyes
          ctx.fillStyle = isLight ? "#0d9488" : "#5eead4";
          ctx.beginPath();
          ctx.ellipse(2.5, 0, 3.2, 2.1, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLight ? "#115e59" : "#99f6e4";
          ctx.beginPath();
          ctx.arc(5.8, -0.8, 1.5, 0, Math.PI * 2);
          ctx.arc(5.8, 0.8, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "pinwheel_spin": {
          const rise = easeOutBack(clamp(u * 3.6, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const px = active.anchorX;
          const baseY = bgH - 8;
          const wheelY = baseY - 46 * rise;
          const vFade = verticalFade(wheelY, bgH);
          const spin = time * (4.2 + 1.8 * Math.sin(time * 1.4));

          ctx.save();
          ctx.globalAlpha = a * vFade * 0.92;

          // Wooden stick
          ctx.strokeStyle = isLight ? "#92400e" : "#d97706";
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(px, baseY);
          ctx.lineTo(px, wheelY);
          ctx.stroke();

          // 6 pastel curved pinwheel blades
          const bladeCols = isLight
            ? (["#f472b6", "#fbbf24", "#38bdf8", "#4ade80", "#a78bfa", "#fb7185"] as const)
            : (["#f9a8d4", "#fde047", "#7dd3fc", "#86efac", "#c4b5fd", "#fda4af"] as const);

          ctx.translate(px, wheelY);
          ctx.rotate(spin);
          for (let i = 0; i < 6; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI * 2) / 6);
            ctx.fillStyle = bladeCols[i] ?? "#f9a8d4";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(5.5, -4, 12.5, -2.5);
            ctx.quadraticCurveTo(9, 4.5, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "cherry_branch_shower": {
          const petalColors = isLight
            ? (["#ec4899", "#f472b6", "#fb7185", "#f9a8d4", "#fda4af"] as const)
            : (["#fbcfe8", "#f9a8d4", "#fce7f3", "#f472b6", "#fff1f2"] as const);

          // Soft pink breeze ribbons sweeping diagonally
          ctx.save();
          ctx.strokeStyle = isLight ? "rgba(244, 114, 182, 0.22)" : "rgba(251, 207, 232, 0.22)";
          ctx.lineWidth = 1.4;
          ctx.lineCap = "round";
          for (let r = 0; r < 3; r++) {
            const ru = clamp((u - r * 0.1) * 1.3, 0, 1);
            if (ru <= 0 || ru >= 1) continue;
            const sx = lerp(
              active.dir === 1 ? -40 : bgW + 40,
              active.dir === 1 ? bgW + 40 : -40,
              ru,
            );
            const sy = bgH * (0.2 + r * 0.18) + ru * 38;
            ctx.globalAlpha = a * Math.sin(ru * Math.PI) * 0.65;
            ctx.beginPath();
            ctx.moveTo(sx - active.dir * 45, sy - 10);
            ctx.quadraticCurveTo(sx, sy + Math.sin(time * 3 + r) * 8, sx + active.dir * 45, sy + 8);
            ctx.stroke();
          }
          ctx.restore();

          // Lush cascade of 28 sakura petals
          for (let i = 0; i < 28; i++) {
            const stagger = hash01(active.seed + i * 5.7) * 0.42;
            const lu = clamp((u - stagger) / (1 - stagger), 0, 1);
            if (lu <= 0 || lu >= 1) continue;
            const x0 =
              active.dir === 1
                ? -16 - hash01(active.seed + i * 9) * 30
                : bgW + 16 + hash01(active.seed + i * 9) * 30;
            const x1 = active.dir === 1 ? bgW + 24 : -24;
            const px = lerp(x0, x1, lu);
            const py =
              bgH * (0.04 + hash01(active.seed + i * 13) * 0.46) +
              lu * bgH * 0.36 +
              Math.sin(lu * Math.PI * 3 + i) * 11;
            const pAlpha = a * verticalFade(py, bgH) * Math.sin(lu * Math.PI) * 0.92;
            drawSmallPetal(
              ctx,
              px,
              py,
              3.4 + hash01(active.seed + i * 19) * 2.6,
              lu * 6 + i,
              petalColors[i % petalColors.length] ?? "#f9a8d4",
              pAlpha,
            );
          }
          return;
        }

        case "hummingbird_hover": {
          const fx = active.anchorX;
          const fy = clamp(active.anchorY + 18, bgH * 0.34, bgH - 44);
          const vFade = verticalFade(fy, bgH);
          const flowerPop = easeOutBack(clamp(u * 4, 0, 1)) * (1 - smoothstep(0.84, 1, u));

          // Blooming pastel trumpet flower in margin
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(flowerPop, flowerPop);
          ctx.globalAlpha = a * vFade * 0.92;
          ctx.strokeStyle = isLight ? "#15803d" : "#4ade80";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, 26);
          ctx.quadraticCurveTo(active.dir * -4, 12, 0, 0);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#f43f5e" : "#fb7185";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(active.dir * 8, -9, active.dir * 16, -6, active.dir * 17, 1);
          ctx.bezierCurveTo(active.dir * 13, 8, active.dir * 5, 7, 0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(active.dir * 11, 0, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Emerald hummingbird swooping in, hovering to sip, and darting away
          const approachX = fx + active.dir * 95;
          const sipX = fx + active.dir * 26;
          let bx = sipX;
          let by = fy - 4;
          if (u < 0.22) {
            const t = easeOutCubic(u / 0.22);
            bx = lerp(approachX, sipX, t);
            by = lerp(fy - 24, fy - 4, t);
          } else if (u < 0.78) {
            const ht = (u - 0.22) / 0.56;
            bx = sipX + Math.sin(ht * Math.PI * 4) * 2.5;
            by = fy - 4 + Math.cos(ht * Math.PI * 5) * 2.2;
          } else {
            const t = easeInOutCubic((u - 0.78) / 0.22);
            bx = lerp(sipX, approachX, t);
            by = lerp(fy - 4, fy - 32, t);
          }

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(-active.dir, 1);
          ctx.globalAlpha = a * vFade * 0.96;

          // Blurred figure-8 translucent wings
          const wingBlur = Math.sin(time * 68);
          ctx.fillStyle = isLight ? "rgba(16, 185, 129, 0.32)" : "rgba(167, 243, 208, 0.42)";
          ctx.beginPath();
          ctx.ellipse(-2, -6 + wingBlur * 2.5, 4.2, 8.8, -0.45, 0, Math.PI * 2);
          ctx.ellipse(-4, -4 - wingBlur * 2.2, 3.6, 7.6, -0.7, 0, Math.PI * 2);
          ctx.fill();

          // Tail & emerald body
          ctx.fillStyle = isLight ? "#047857" : "#10b981";
          ctx.beginPath();
          ctx.moveTo(-6, 2);
          ctx.lineTo(-14, 7);
          ctx.lineTo(-11, 1);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.ellipse(0, 0, 6.2, 3.4, -0.25, 0, Math.PI * 2);
          ctx.fill();

          // Ruby throat & head
          ctx.fillStyle = isLight ? "#e11d48" : "#fb7185";
          ctx.beginPath();
          ctx.arc(4.2, -1.2, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLight ? "#059669" : "#34d399";
          ctx.beginPath();
          ctx.arc(4.8, -2.8, 2.7, 0, Math.PI * 2);
          ctx.fill();

          // Long slender needle beak
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(7.2, -2.8);
          ctx.lineTo(14.5, -1.6);
          ctx.stroke();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(5.6, -3.2, 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "rainbow_bubbles": {
          const rimCols = ["#f472b6", "#38bdf8", "#fbbf24", "#4ade80", "#c084fc"] as const;
          for (let i = 0; i < 9; i++) {
            const stagger = hash01(active.seed + i * 7.1) * 0.35;
            const lu = clamp((u - stagger) / (1 - stagger), 0, 1);
            if (lu <= 0) continue;
            const bx =
              active.anchorX +
              (hash01(active.seed + i * 11.3) - 0.5) * 46 +
              Math.sin(lu * Math.PI * 3 + i) * 7;
            const by = lerp(bgH - 12, bgH * 0.14 + hash01(active.seed + i * 17) * 50, lu);
            const r = 4.5 + hash01(active.seed + i * 23) * 5.2;
            const vFade = verticalFade(by, bgH);
            const popT = 0.84 + hash01(active.seed + i * 29) * 0.12;

            if (lu < popT) {
              const ba = a * vFade * smoothstep(0, 0.12, lu) * 0.85;
              ctx.save();
              ctx.globalAlpha = ba;
              const grad = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.3, 0.5, bx, by, r);
              grad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
              grad.addColorStop(0.65, "rgba(255, 255, 255, 0.06)");
              grad.addColorStop(1, rimCols[i % rimCols.length] ?? "#38bdf8");
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(bx, by, r, 0, Math.PI * 2);
              ctx.fill();

              ctx.strokeStyle = rimCols[(i + 1) % rimCols.length] ?? "#f472b6";
              ctx.lineWidth = 0.8;
              ctx.stroke();

              ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
              ctx.beginPath();
              ctx.arc(bx - r * 0.36, by - r * 0.36, r * 0.22, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else {
              // Crisp pop sparkle burst
              const pu = (lu - popT) / (1 - popT);
              const pa = a * vFade * (1 - pu) * 0.85;
              ctx.save();
              ctx.strokeStyle = rimCols[i % rimCols.length] ?? "#f472b6";
              ctx.globalAlpha = pa;
              ctx.lineWidth = 0.9;
              for (let k = 0; k < 6; k++) {
                const ang = (k * Math.PI * 2) / 6;
                const d0 = r * (0.8 + pu * 0.4);
                const d1 = r * (1.2 + pu * 0.9);
                ctx.beginPath();
                ctx.moveTo(bx + Math.cos(ang) * d0, by + Math.sin(ang) * d0);
                ctx.lineTo(bx + Math.cos(ang) * d1, by + Math.sin(ang) * d1);
                ctx.stroke();
              }
              ctx.restore();
            }
          }
          return;
        }

        case "monarch_migration": {
          const startX = active.dir === 1 ? -30 : bgW + 30;
          const endX = active.dir === 1 ? bgW + 30 : -30;
          const baseY = bgH * 0.32;
          for (let i = 0; i < 5; i++) {
            const lu = clamp(u * 1.25 - i * 0.065, 0, 1);
            if (lu <= 0 || lu >= 1) continue;
            const bx = lerp(startX, endX, lu);
            const by = baseY + (i - 2) * 14 + Math.sin(lu * Math.PI * 4 + i * 1.2) * 12;
            const vFade = verticalFade(by, bgH);
            const flap = 0.5 + 0.5 * Math.sin(time * 16 + i * 1.7);
            const tilt = Math.cos(lu * Math.PI * 4 + i * 1.2) * 0.16;
            drawMonarchButterfly(
              ctx,
              bx,
              by,
              active.dir,
              tilt,
              flap,
              0.78 + (i === 0 ? 0.16 : 0),
              isLight ? "#ea580c" : "#fb923c",
              isLight ? "#f59e0b" : "#fbbf24",
              a * vFade * Math.sin(lu * Math.PI) * 0.95,
            );
          }
          return;
        }

        case "hot_air_pastel": {
          const startX = active.dir === 1 ? -28 : bgW + 28;
          const endX = active.dir === 1 ? bgW + 28 : -28;
          const bx = lerp(startX, endX, u);
          const by = bgH * 0.25 + Math.sin(time * 0.9 + active.seed) * 7;
          const vFade = verticalFade(by, bgH);
          const sway = Math.sin(time * 0.8 + active.seed) * 0.06;

          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(sway);
          ctx.globalAlpha = a * vFade * 0.94;

          // Ropes & basket
          ctx.strokeStyle = isLight ? "rgba(120, 53, 15, 0.72)" : "rgba(253, 230, 138, 0.68)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-2.8, 5.5);
          ctx.lineTo(-2.2, 11.2);
          ctx.moveTo(2.8, 5.5);
          ctx.lineTo(2.2, 11.2);
          ctx.stroke();

          ctx.fillStyle = isLight ? "#a16207" : "#ca8a04";
          ctx.beginPath();
          ctx.roundRect(-3.6, 11, 7.2, 4.8, 1.2);
          ctx.fill();

          // Pastel floral envelope
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(-3.4, 5.5);
          ctx.bezierCurveTo(-12.5, 0, -14, -14, 0, -19);
          ctx.bezierCurveTo(14, -14, 12.5, 0, 3.4, 5.5);
          ctx.closePath();
          ctx.fillStyle = isLight ? "#fce7f3" : "#fdf2f8";
          ctx.fill();
          ctx.clip();

          // Pastel mint, blush, buttercream gores
          ctx.fillStyle = isLight ? "#f472b6" : "#f9a8d4";
          ctx.fillRect(-14, -19, 8.5, 25);
          ctx.fillStyle = isLight ? "#34d399" : "#6ee7b7";
          ctx.fillRect(5.5, -19, 8.5, 25);
          ctx.fillStyle = isLight ? "#fde047" : "#fef08a";
          ctx.fillRect(-2.5, -19, 5, 25);

          // Tiny floral dots across center band
          ctx.fillStyle = "#ffffff";
          for (const fx of [-6, 0, 6] as const) {
            ctx.beginPath();
            ctx.arc(fx, -6, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          ctx.restore();
          return;
        }

        case "sakura_moon_eclipse": {
          const cx = active.anchorX;
          const cy = clamp(bgH * 0.34, 54, bgH * 0.48);
          const vFade = verticalFade(cy, bgH);
          const moonR = clamp(Math.min(active.marginW * 0.24, 24), 16, 24);
          const bloom = easeOutCubic(smoothstep(0, 0.24, u)) * (1 - smoothstep(0.78, 1, u));

          // Soft pastel moonlight halo
          drawSoftGlow(
            ctx,
            cx,
            cy,
            moonR * 0.9,
            moonR * 2.8,
            isLight ? "#f9a8d4" : "#fbcfe8",
            a * vFade * bloom * 0.62,
          );

          // Luminous pastel spring moon disc
          ctx.save();
          ctx.globalAlpha = a * vFade * bloom * 0.92;
          const moonGrad = ctx.createRadialGradient(
            cx - moonR * 0.28,
            cy - moonR * 0.28,
            2,
            cx,
            cy,
            moonR,
          );
          moonGrad.addColorStop(0, "#fffbeb");
          moonGrad.addColorStop(0.68, isLight ? "#fbcfe8" : "#fce7f3");
          moonGrad.addColorStop(1, isLight ? "#f472b6" : "#f9a8d4");
          ctx.fillStyle = moonGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, moonR, 0, Math.PI * 2);
          ctx.fill();

          // Glowing orbital ring
          ctx.strokeStyle = isLight ? "rgba(236, 72, 153, 0.38)" : "rgba(251, 207, 232, 0.48)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, moonR * 1.58, moonR * 0.62, -0.28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Swirling glowing sakura petals orbiting the moon
          const petalCols = ["#fbcfe8", "#f9a8d4", "#fef08a", "#f472b6"] as const;
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + time * 1.35 * active.dir;
            const ox = Math.cos(ang) * moonR * 1.58;
            const oy = Math.sin(ang) * moonR * 0.62;
            const rotX = ox * Math.cos(-0.28) - oy * Math.sin(-0.28);
            const rotY = ox * Math.sin(-0.28) + oy * Math.cos(-0.28);
            const px = cx + rotX;
            const py = cy + rotY;
            drawSmallPetal(
              ctx,
              px,
              py,
              3.4 + (i % 3) * 0.7,
              ang + time * 2,
              petalCols[i % petalCols.length] ?? "#fbcfe8",
              a * vFade * bloom * 0.92,
            );
            if (i % 3 === 0) {
              ctx.save();
              ctx.fillStyle = "#fef08a";
              ctx.globalAlpha = a * vFade * bloom * 0.8;
              drawSparkleStar(ctx, px, py - 2, 2.5, time + i);
              ctx.restore();
            }
          }
          return;
        }

        case "butterfly_garden_bloom": {
          const cx = bgW * 0.5;
          const baseY = bgH - 8;
          const archR = clamp(Math.min(bgW * 0.36, bgH * 0.62), 72, 180);
          const archGrow = easeOutCubic(smoothstep(0, 0.25, u));
          const fadeOut = 1 - smoothstep(0.78, 1, u);
          const strength = a * archGrow * fadeOut;

          // Magical blooming meadow vine arch
          ctx.save();
          ctx.globalAlpha = strength * (isLight ? 0.52 : 0.46);
          ctx.strokeStyle = isLight ? "#16a34a" : "#4ade80";
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(
            cx,
            baseY + archR * 0.16,
            archR,
            Math.PI * 1.08,
            Math.PI * (1.08 + 0.84 * archGrow),
          );
          ctx.stroke();

          // Tiny glowing blossoms dotted along the arch
          const flowerCols = ["#f9a8d4", "#fde047", "#c4b5fd", "#fb7185"] as const;
          for (let i = 0; i < 11; i++) {
            const ang = lerp(Math.PI * 1.12, Math.PI * 1.88, i / 10);
            if (ang > Math.PI * (1.08 + 0.84 * archGrow)) continue;
            const fx = cx + Math.cos(ang) * archR;
            const fy = baseY + archR * 0.16 + Math.sin(ang) * archR;
            drawSoftGlow(
              ctx,
              fx,
              fy,
              2.6,
              9,
              flowerCols[i % flowerCols.length] ?? "#fde047",
              strength * verticalFade(fy, bgH) * 0.72,
            );
          }
          ctx.restore();

          // Radiant burst of 10 golden-winged butterflies rising from the arch
          for (let i = 0; i < 10; i++) {
            const stagger = 0.08 + (i / 10) * 0.32;
            const lu = clamp((u - stagger) / (1 - stagger), 0, 1);
            if (lu <= 0 || lu >= 1) continue;
            const spread = (hash01(active.seed + i * 11.7) - 0.5) * 2;
            const startAng = Math.PI * (1.25 + hash01(active.seed + i * 7.3) * 0.5);
            const sx = cx + Math.cos(startAng) * archR * 0.85;
            const sy = baseY + archR * 0.16 + Math.sin(startAng) * archR * 0.85;
            const bx = sx + spread * lu * archR * 0.95 + Math.sin(lu * Math.PI * 4 + i) * 10;
            const by = sy - lu * clamp(bgH * 0.52, 74, 165);
            const vFade = verticalFade(by, bgH);
            const bAlpha = a * vFade * Math.sin(lu * Math.PI) * 0.95;

            drawSoftGlow(ctx, bx, by, 2.5, 11, "#fde047", bAlpha * 0.55);
            drawMonarchButterfly(
              ctx,
              bx,
              by,
              spread >= 0 ? 1 : -1,
              Math.sin(lu * Math.PI * 3 + i) * 0.18,
              0.5 + 0.5 * Math.sin(time * 18 + i * 1.4),
              0.74 + (i % 3) * 0.1,
              "#fde047",
              "#f59e0b",
              bAlpha,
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
        case "ladybug_crawl": {
          const lx = lerp(
            active.dir === 1 ? span.left : span.right,
            active.dir === 1 ? span.right : span.left,
            easeInOutCubic(u),
          );
          const ly = composerTopYAtX(lx, layout);
          const flutter = Math.pow(Math.max(0, Math.sin(u * Math.PI * 3)), 10);

          ctx.save();
          ctx.translate(lx, ly - 3.6);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.95;

          // Tiny scuttling legs
          ctx.strokeStyle = "#1c1917";
          ctx.lineWidth = 0.9;
          for (let i = -1; i <= 1; i++) {
            const stride = Math.sin(time * 24 + i * 2) * 1.2;
            ctx.beginPath();
            ctx.moveTo(i * 2.4, 1.8);
            ctx.lineTo(i * 2.8 + stride, 3.8);
            ctx.stroke();
          }

          // Red spotted elytra shell
          ctx.fillStyle = isLight ? "#dc2626" : "#ef4444";
          ctx.beginPath();
          ctx.arc(0, 1.5 - flutter * 0.8, 5.4, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fill();

          // Black head & antennae
          ctx.fillStyle = "#18181b";
          ctx.beginPath();
          ctx.arc(4.8, 0.5, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#18181b";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(6.2, -0.6);
          ctx.lineTo(8.0, -2.2);
          ctx.moveTo(6.4, 0.2);
          ctx.lineTo(8.2, -0.4);
          ctx.stroke();

          // Classic black spots
          ctx.fillStyle = "#18181b";
          for (const [sx, sy, sr] of [
            [-2.4, -0.6, 1.0],
            [0.4, -2.0, 0.95],
            [1.6, 0.2, 0.85],
          ] as const) {
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "tulip_pop": {
          const grow = easeOutBack(clamp(u * 3.8, 0, 1)) * (1 - smoothstep(0.82, 1, u));
          const colors = isLight
            ? (["#f43f5e", "#f59e0b", "#a855f7"] as const)
            : (["#fb7185", "#fde047", "#c084fc"] as const);
          const stemCol = isLight ? "#15803d" : "#4ade80";

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();
          ctx.globalAlpha = a * 0.95;

          const specs = [
            { ox: -11, h: 15, col: colors[0], phase: 0 },
            { ox: 0, h: 20, col: colors[1], phase: 1.1 },
            { ox: 11, h: 16, col: colors[2], phase: 2.2 },
          ] as const;

          for (const sp of specs) {
            const h = sp.h * grow;
            if (h <= 1) continue;
            const sway = Math.sin(time * 2.4 + sp.phase) * 2.0;
            const tx = x + sp.ox;
            const tipX = tx + sway;
            const tipY = rimY - h;

            ctx.strokeStyle = stemCol;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(tx, rimY + 1);
            ctx.quadraticCurveTo(tx + sway * 0.4, rimY - h * 0.5, tipX, tipY);
            ctx.stroke();

            ctx.save();
            ctx.translate(tipX, tipY);
            ctx.rotate(sway * 0.08);
            ctx.fillStyle = sp.col;
            ctx.beginPath();
            ctx.moveTo(-4, -4.5);
            ctx.quadraticCurveTo(-4.8, 2.2, 0, 2.6);
            ctx.quadraticCurveTo(4.8, 2.2, 4, -4.5);
            ctx.lineTo(1.4, -1.8);
            ctx.lineTo(0, -5.2);
            ctx.lineTo(-1.4, -1.8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
          return;
        }

        case "caterpillar_inch": {
          const cycles = 7;
          const phase = u * cycles * Math.PI * 2;
          const stride = (u + Math.sin(phase) / (cycles * Math.PI * 4)) / 1.02;
          const cx = lerp(
            active.dir === 1 ? span.left + 8 : span.right - 8,
            active.dir === 1 ? span.right - 8 : span.left + 8,
            clamp(stride, 0, 1),
          );
          const cy = composerTopYAtX(cx, layout);
          const arch = Math.max(0, Math.sin(phase));

          ctx.save();
          ctx.translate(cx, cy - 2.6);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.95;

          const segCol1 = isLight ? "#16a34a" : "#4ade80";
          const segCol2 = isLight ? "#65a30d" : "#a3e635";

          for (let i = 0; i < 6; i++) {
            const frac = i / 5;
            const spacing = lerp(3.4, 2.4, arch);
            const sx = (i - 2.5) * spacing;
            const sy = -Math.sin(frac * Math.PI) * arch * 3.8;
            ctx.fillStyle = i % 2 === 0 ? segCol1 : segCol2;
            ctx.beginPath();
            ctx.arc(sx, sy, i === 5 ? 2.9 : 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Head details (eyes, smile, antennae)
          const headX = 2.5 * lerp(3.4, 2.4, arch);
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(headX + 1.1, -0.8, 0.7, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = segCol1;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(headX + 0.8, -2.5);
          ctx.lineTo(headX + 2.4, -4.8);
          ctx.moveTo(headX + 1.6, -2.2);
          ctx.lineTo(headX + 3.4, -4.2);
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "bluebird_hop": {
          const hops = 4;
          const hopU = u * hops;
          const hopIdx = Math.floor(hopU);
          const frac = hopU - hopIdx;
          const paused = hopIdx === 2 && frac > 0.35 && frac < 0.85;
          const moveFrac = paused ? 0.35 : frac;
          const progress = clamp((hopIdx + moveFrac) / hops, 0, 1);
          const bx = lerp(
            active.dir === 1 ? span.left : span.right,
            active.dir === 1 ? span.right : span.left,
            progress,
          );
          const bounce = paused ? 0 : Math.sin(frac * Math.PI) * 9.5;
          const by = composerTopYAtX(bx, layout) - 5.2 - bounce;

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.96;

          // Tail
          ctx.fillStyle = isLight ? "#0284c7" : "#38bdf8";
          ctx.beginPath();
          ctx.moveTo(-4, 1);
          ctx.lineTo(-10, -2.2);
          ctx.lineTo(-9, 2.2);
          ctx.closePath();
          ctx.fill();

          // Warm orange breast + bright blue back
          ctx.fillStyle = isLight ? "#ea580c" : "#fb923c";
          ctx.beginPath();
          ctx.ellipse(0.6, 1.2, 5.2, 3.8, -0.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLight ? "#0284c7" : "#38bdf8";
          ctx.beginPath();
          ctx.ellipse(-0.4, -0.4, 5.2, 3.2, -0.1, Math.PI * 0.9, Math.PI * 2.1);
          ctx.closePath();
          ctx.fill();

          // Head & golden beak
          ctx.beginPath();
          ctx.arc(4.2, -2.6, 2.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(6.8, -3.0);
          ctx.lineTo(9.8, -2.2);
          ctx.lineTo(6.8, -1.6);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(5.1, -3.0, 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (paused) {
            drawMusicNote(
              ctx,
              bx + active.dir * 10,
              by - 8 - (frac - 0.35) * 14,
              0.78,
              false,
              isLight ? "#0284c7" : "#7dd3fc",
              a * 0.85,
            );
          }
          return;
        }

        case "watering_can_pour": {
          const canIn = easeOutCubic(smoothstep(0, 0.2, u));
          const canOut = 1 - smoothstep(0.82, 1, u);
          const tilt = smoothstep(0.18, 0.34, u) * (1 - smoothstep(0.7, 0.84, u)) * 0.48;
          const pour = smoothstep(0.24, 0.36, u) * (1 - smoothstep(0.68, 0.78, u));
          const sprout = smoothstep(0.32, 0.76, u) * (1 - smoothstep(0.86, 1, u));

          const canX = x - active.dir * 16;
          const canY = rimY - 26 - (1 - canIn * canOut) * 14;

          // Sprouting green shoots & miniature blossoms on rim
          if (sprout > 0.02) {
            ctx.save();
            ctx.globalAlpha = a * sprout * 0.95;
            const stemCol = isLight ? "#15803d" : "#4ade80";
            for (let i = 0; i < 3; i++) {
              const sx = x + active.dir * (6 + i * 7);
              const sh = (8 + (i % 2) * 4) * sprout;
              ctx.strokeStyle = stemCol;
              ctx.lineWidth = 1.35;
              ctx.beginPath();
              ctx.moveTo(sx, rimY);
              ctx.lineTo(sx, rimY - sh);
              ctx.stroke();

              ctx.fillStyle = i === 1 ? "#f472b6" : "#fde047";
              ctx.beginPath();
              ctx.arc(sx, rimY - sh - 1.5, 2.2 * sprout, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Pouring water droplets
          if (pour > 0.05) {
            ctx.save();
            ctx.fillStyle = isLight ? "#0284c7" : "#7dd3fc";
            for (let i = 0; i < 7; i++) {
              const du = (time * 2.8 + i * 0.23) % 1;
              const dx = canX + active.dir * (16 + du * 14 + (i % 3) * 3);
              const dy = canY + 2 + du * (rimY - canY - 3);
              ctx.globalAlpha = a * pour * Math.sin(du * Math.PI) * 0.85;
              ctx.beginPath();
              ctx.arc(dx, dy, 1.25, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Vintage watering can
          ctx.save();
          ctx.translate(canX, canY);
          ctx.scale(active.dir, 1);
          ctx.rotate(tilt);
          ctx.globalAlpha = a * canIn * canOut * 0.95;

          const bodyCol = isLight ? "#0d9488" : "#2dd4bf";
          const trimCol = isLight ? "#0f766e" : "#99f6e4";

          // Handle
          ctx.strokeStyle = trimCol;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(-5.5, 0, 5.2, Math.PI * 0.65, Math.PI * 1.95);
          ctx.stroke();

          // Spout & rose head
          ctx.strokeStyle = bodyCol;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(5, 2);
          ctx.lineTo(13, -3.5);
          ctx.stroke();
          ctx.fillStyle = trimCol;
          ctx.beginPath();
          ctx.ellipse(13.8, -4, 1.8, 3.0, 0.5, 0, Math.PI * 2);
          ctx.fill();

          // Can cylinder body
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.roundRect(-6, -5.5, 11.5, 11, 2);
          ctx.fill();
          ctx.restore();
          return;
        }

        case "snail_glide": {
          const sx = lerp(
            active.dir === 1 ? span.left + 8 : span.right - 8,
            active.dir === 1 ? span.right - 8 : span.left + 8,
            u,
          );
          const sy = composerTopYAtX(sx, layout);

          // Shimmering trail behind snail
          ctx.save();
          ctx.strokeStyle = isLight ? "rgba(56, 189, 248, 0.35)" : "rgba(186, 230, 253, 0.35)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx - active.dir * 26, sy - 0.5);
          ctx.lineTo(sx - active.dir * 5, sy - 0.5);
          ctx.stroke();

          ctx.translate(sx, sy - 1.2);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.95;

          // Soft cream snail foot & head
          ctx.fillStyle = isLight ? "#d6d3d1" : "#fef3c7";
          ctx.beginPath();
          ctx.moveTo(-8, 1);
          ctx.quadraticCurveTo(0, -1.5, 8.5, -1);
          ctx.quadraticCurveTo(10, 0.5, 8, 1.2);
          ctx.lineTo(-8, 1.2);
          ctx.closePath();
          ctx.fill();

          // Bobbing eye stalks
          const stalkBob = Math.sin(time * 4.5) * 0.6;
          ctx.strokeStyle = isLight ? "#a8a29e" : "#fde68a";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(7.2, -1);
          ctx.lineTo(8.8, -5.2 + stalkBob);
          ctx.moveTo(8.2, -0.8);
          ctx.lineTo(10.2, -4.6 - stalkBob);
          ctx.stroke();

          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(8.8, -5.4 + stalkBob, 0.75, 0, Math.PI * 2);
          ctx.arc(10.2, -4.8 - stalkBob, 0.75, 0, Math.PI * 2);
          ctx.fill();

          // Warm caramel spiral shell
          ctx.fillStyle = isLight ? "#b45309" : "#d97706";
          ctx.beginPath();
          ctx.arc(-1.2, -4.4, 5.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isLight ? "#fef3c7" : "#fde68a";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          for (let t = 0; t <= 16; t++) {
            const ang = (t / 16) * Math.PI * 3.2;
            const rad = (t / 16) * 3.8;
            const px = -1.2 + Math.cos(ang) * rad;
            const py = -4.4 + Math.sin(ang) * rad;
            if (t === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
          return;
        }

        case "frog_leap": {
          const leaps = 3;
          const lu = u * leaps;
          const idx = Math.floor(lu);
          const f = lu - idx;
          const isAir = f > 0.22;
          const airU = isAir ? (f - 0.22) / 0.78 : 0;
          const progress = clamp((idx + airU) / leaps, 0, 1);
          const fx = lerp(
            active.dir === 1 ? span.left + 8 : span.right - 8,
            active.dir === 1 ? span.right - 8 : span.left + 8,
            progress,
          );
          const jumpY = isAir ? Math.sin(airU * Math.PI) * 20 : 0;
          const fy = composerTopYAtX(fx, layout) - 4.2 - jumpY;

          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(active.dir, 1);
          ctx.rotate(isAir ? (airU - 0.5) * 0.55 : 0);
          ctx.globalAlpha = a * 0.96;

          const green = isLight ? "#16a34a" : "#4ade80";
          const belly = isLight ? "#dcfce7" : "#bbf7d0";

          // Hind legs (tucked when crouching, outstretched in mid-leap)
          ctx.strokeStyle = green;
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          ctx.beginPath();
          if (isAir) {
            ctx.moveTo(-4, 1);
            ctx.lineTo(-10.5, 4.5);
          } else {
            ctx.moveTo(-3, 1);
            ctx.quadraticCurveTo(-8, -1, -5, 4);
          }
          ctx.stroke();

          // Plump frog body
          ctx.fillStyle = green;
          ctx.beginPath();
          ctx.ellipse(0, 0, 6.2, 4.2, -0.15, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = belly;
          ctx.beginPath();
          ctx.ellipse(1.2, 1.4, 3.8, 2.0, -0.1, 0, Math.PI * 2);
          ctx.fill();

          // Big golden protruding eyes
          for (const ex of [2.4, 5.2] as const) {
            ctx.fillStyle = green;
            ctx.beginPath();
            ctx.arc(ex, -3.6, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(ex + 0.3, -3.8, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#0f172a";
            ctx.beginPath();
            ctx.arc(ex + 0.5, -3.8, 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return;
        }

        case "nest_chicks": {
          const rise = easeOutBack(clamp(u * 3.8, 0, 1)) * (1 - smoothstep(0.84, 1, u));
          const y = rimY + 10 * (1 - rise);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, layout.capW, rimY + 2);
          ctx.clip();
          ctx.translate(x, y);
          ctx.globalAlpha = a * 0.96;

          // Two fluffy yellow baby chicks popping up inside nest
          const chirp1 = Math.max(0, Math.sin(time * 5.2));
          const chirp2 = Math.max(0, Math.sin(time * 5.2 + 2.2));
          const chicks = [
            { cx: -5.2, bounce: chirp1 * 2.4, open: chirp1 },
            { cx: 5.2, bounce: chirp2 * 2.4, open: chirp2 },
          ] as const;

          for (const ch of chicks) {
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.arc(ch.cx, -8.5 - ch.bounce, 4.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#0f172a";
            ctx.beginPath();
            ctx.arc(ch.cx - 1.3, -9.2 - ch.bounce, 0.65, 0, Math.PI * 2);
            ctx.arc(ch.cx + 1.3, -9.2 - ch.bounce, 0.65, 0, Math.PI * 2);
            ctx.fill();

            // Open chirping diamond beak
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            ctx.moveTo(ch.cx - 1.5, -7.8 - ch.bounce);
            ctx.lineTo(ch.cx, -9.2 - ch.bounce - ch.open * 1.2);
            ctx.lineTo(ch.cx + 1.5, -7.8 - ch.bounce);
            ctx.lineTo(ch.cx, -6.8 - ch.bounce + ch.open * 1.2);
            ctx.closePath();
            ctx.fill();
          }

          // Cozy woven twig nest bowl
          ctx.fillStyle = isLight ? "#78350f" : "#92400e";
          ctx.beginPath();
          ctx.ellipse(0, -3.5, 13.5, 5.8, 0, 0, Math.PI);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isLight ? "#b45309" : "#d97706";
          ctx.lineWidth = 1.0;
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(-12 + i * 2, -4 + Math.abs(i));
            ctx.quadraticCurveTo(0, -1 + i * 0.6, 12 + i * 1.5, -4 - i * 0.5);
            ctx.stroke();
          }
          ctx.restore();

          // Floating music notes above the chirping nest
          if (rise > 0.7) {
            const nu = (time * 0.9) % 1;
            drawMusicNote(
              ctx,
              x - 8 + Math.sin(nu * Math.PI * 2) * 3,
              rimY - 18 - nu * 16,
              0.72,
              false,
              isLight ? "#db2777" : "#fbcfe8",
              a * Math.sin(nu * Math.PI) * 0.85,
            );
            const nu2 = (time * 0.9 + 0.5) % 1;
            drawMusicNote(
              ctx,
              x + 9 + Math.cos(nu2 * Math.PI * 2) * 3,
              rimY - 16 - nu2 * 16,
              0.68,
              true,
              isLight ? "#d97706" : "#fde047",
              a * Math.sin(nu2 * Math.PI) * 0.85,
            );
          }
          return;
        }

        case "rabbit_hop": {
          const hops = 4;
          const hu = u * hops;
          const idx = Math.floor(hu);
          const f = hu - idx;
          const paused = idx === 2 && f > 0.3 && f < 0.82;
          const moveF = paused ? 0.3 : f;
          const progress = clamp((idx + moveF) / hops, 0, 1);
          const rx = lerp(
            active.dir === 1 ? span.left + 8 : span.right - 8,
            active.dir === 1 ? span.right - 8 : span.left + 8,
            progress,
          );
          const jump = paused ? 0 : Math.sin(f * Math.PI) * 14;
          const ry = composerTopYAtX(rx, layout) - 6.2 - jump;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.scale(active.dir, 1);
          ctx.globalAlpha = a * 0.96;

          const fur = isLight ? "#e7e5e4" : "#f5f5f4";
          const earInner = isLight ? "#f472b6" : "#fbcfe8";

          // Fluffy cotton tail
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(-7.2, 2.2, 2.6, 0, Math.PI * 2);
          ctx.fill();

          // Plump bunny body
          ctx.fillStyle = fur;
          ctx.beginPath();
          ctx.ellipse(-1, 1.5, 6.5, 4.8, -0.15, 0, Math.PI * 2);
          ctx.fill();

          // Head
          ctx.beginPath();
          ctx.arc(4.8, -2.5, 3.8, 0, Math.PI * 2);
          ctx.fill();

          // Long twitching ears
          const earWiggle = paused ? Math.sin(time * 16) * 0.14 : 0;
          for (const [ang, ox] of [
            [-0.25 + earWiggle, 3.2],
            [0.08 - earWiggle, 5.2],
          ] as const) {
            ctx.save();
            ctx.translate(ox, -5.2);
            ctx.rotate(ang);
            ctx.fillStyle = fur;
            ctx.beginPath();
            ctx.ellipse(0, -4.2, 1.6, 4.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = earInner;
            ctx.beginPath();
            ctx.ellipse(0, -4.0, 0.75, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Eye & pink twitching nose
          ctx.fillStyle = "#1c1917";
          ctx.beginPath();
          ctx.arc(6.0, -3.2, 0.85, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fb7185";
          ctx.beginPath();
          ctx.arc(8.4, -2.0 + (paused ? Math.sin(time * 20) * 0.4 : 0), 0.9, 0, Math.PI * 2);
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
