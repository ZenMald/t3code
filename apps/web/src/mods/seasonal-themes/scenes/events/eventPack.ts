import {
  clamp,
  drawSoftGlow,
  drawSparkleStar,
  getSideMargins,
  smoothstep,
  type WeightedEventEntry,
} from "../../drawUtils";
import type { SceneFrameState, SceneLayout } from "../../types";

/**
 * Modular pack of bonus random events for a seasonal theme.
 * Lets each theme cleanly host 30 distinct events while keeping scene files readable.
 */
export interface ThemeEventPack<TId extends string> {
  readonly entries: readonly WeightedEventEntry<TId>[];
  isActive(): boolean;
  clear(): void;
  launch(id: TId, layout: SceneLayout): boolean;
  update(state: SceneFrameState): void;
  drawBg(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
  drawCap(ctx: CanvasRenderingContext2D, state: SceneFrameState): void;
}

/** Envelope that fades cleanly in `[0, fadeIn]`, holds, and fades out `[1 - fadeOut, 1]`. */
export function eventEnvelope(u: number, fadeIn = 0.14, fadeOut = 0.16): number {
  return smoothstep(0, fadeIn, u) * smoothstep(1, 1 - fadeOut, u);
}

/** Picks a comfortable X inside the widest available side margin (or graceful fallback). */
export function pickMarginAnchorX(
  layout: SceneLayout,
  preferSide?: "left" | "right",
): { readonly x: number; readonly side: "left" | "right"; readonly marginW: number } {
  const { leftW, rightX, rightW } = getSideMargins(layout);
  let side: "left" | "right";
  if (preferSide === "left" && leftW >= 54) side = "left";
  else if (preferSide === "right" && rightW >= 54) side = "right";
  else if (leftW > rightW + 10) side = "left";
  else if (rightW > leftW + 10) side = "right";
  else side = Math.random() < 0.5 ? "left" : "right";

  if (side === "left") {
    const x = leftW >= 48 ? clamp(leftW * 0.5, 28, leftW - 24) : 34;
    return { x, side, marginW: leftW };
  }
  const x =
    rightW >= 48 ? rightX + clamp(rightW * 0.5, 24, rightW - 28) : Math.max(34, layout.bgW - 34);
  return { x, side, marginW: rightW };
}

/** Returns usable flat composer top-edge span inside `capCanvas`. */
export function getCapFlatSpan(
  layout: SceneLayout,
  margin = 24,
): {
  readonly left: number;
  readonly right: number;
  readonly span: number;
} {
  const left = layout.capPadX + layout.cornerRadius + margin;
  const right = Math.max(left + 20, layout.capW - layout.capPadX - layout.cornerRadius - margin);
  return { left, right, span: right - left };
}

/** Draws a delicate musical note (`♪` or beamed `♫`). */
export function drawMusicNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  beamed: boolean,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.ellipse(-2, 0, 2.6, 1.9, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0.3, -0.3);
  ctx.lineTo(0.3, -9.5);
  if (beamed) {
    ctx.lineTo(7.3, -11.2);
    ctx.lineTo(7.3, -2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(5, -2, 2.6, 1.9, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.quadraticCurveTo(4.2, -8.5, 3.8, -5.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a miniature balloon with curved string. */
export function drawMiniBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  stringColor: string,
  sway: number,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp(alpha, 0, 1);

  ctx.strokeStyle = stringColor;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, ry + 1.5);
  ctx.quadraticCurveTo(sway * 4, ry + 9, -sway * 3, ry + 17);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.ellipse(-rx * 0.34, -ry * 0.3, rx * 0.22, ry * 0.32, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draws a soft rising curl of warm steam/smoke. */
export function drawSteamWisp(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  phase: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(
    x + Math.sin(phase) * 4,
    baseY - height * 0.35,
    x - Math.sin(phase + 1.1) * 4.5,
    baseY - height * 0.72,
    x + Math.sin(phase * 1.3) * 3,
    baseY - height,
  );
  ctx.stroke();
  ctx.restore();
}

/** Draws a miniature radiant firework rosette at normalized progress `u in [0, 1]`. */
export function drawMiniFireworkBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  u: number,
  rays: number,
  primaryColor: string,
  secondaryColor: string,
  alpha: number,
): void {
  if (u <= 0 || u >= 1 || alpha <= 0.01) return;
  const expand = 1 - Math.pow(1 - u, 2.2);
  const fade = smoothstep(0, 0.12, u) * smoothstep(1, 0.45, u);
  const a = clamp(alpha * fade, 0, 1);
  if (a <= 0.01) return;

  ctx.save();
  drawSoftGlow(ctx, cx, cy, 2.5, radius * 0.42 * (1 - u * 0.5), primaryColor, a * 0.55);

  ctx.lineCap = "round";
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const len = radius * expand * (0.85 + 0.15 * Math.sin(i * 3.7));
    const tail = Math.max(0, len - radius * 0.34);
    const droop = u * u * 11;
    const x0 = cx + Math.cos(ang) * tail;
    const y0 = cy + Math.sin(ang) * tail + droop * 0.45;
    const x1 = cx + Math.cos(ang) * len;
    const y1 = cy + Math.sin(ang) * len + droop;

    ctx.strokeStyle = i % 2 === 0 ? primaryColor : secondaryColor;
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.fillStyle = "#fffbeb";
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x1, y1, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws a crisp shooting star meteor streaking from `(x0, y0)` to `(x1, y1)` at progress `u`. */
export function drawMeteorStreak(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  u: number,
  headColor: string,
  tailColor: string,
  alpha: number,
): void {
  if (u <= 0 || u >= 1 || alpha <= 0.01) return;
  const fade = smoothstep(0, 0.14, u) * smoothstep(1, 0.72, u);
  const a = clamp(alpha * fade, 0, 1);
  if (a <= 0.01) return;

  const hx = x0 + (x1 - x0) * u;
  const hy = y0 + (y1 - y0) * u;
  const tailU = Math.max(0, u - 0.24);
  const tx = x0 + (x1 - x0) * tailU;
  const ty = y0 + (y1 - y0) * tailU;

  ctx.save();
  const grad = ctx.createLinearGradient(tx, ty, hx, hy);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.7, tailColor);
  grad.addColorStop(1, headColor);

  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  drawSoftGlow(ctx, hx, hy, 2.2, 10, headColor, a * 0.9);
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = a;
  drawSparkleStar(ctx, hx, hy, 4.6, u * 4);
  ctx.restore();
}
