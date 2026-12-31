import type { SceneLayout } from "./types";

/** Soft vertical fade matching the old CSS mask without an extra GPU mask pass. */
export function verticalFade(y: number, height: number): number {
  if (height <= 0) return 1;
  const u = y / height;
  if (u <= 0) return 0;
  if (u >= 0.72) return 1;
  if (u < 0.26) return (u / 0.26) * 0.45;
  if (u < 0.52) return 0.45 + ((u - 0.26) / 0.26) * 0.45;
  return 0.9 + ((u - 0.52) / 0.2) * 0.1;
}

/** Deterministic pseudo-random [0, 1) from a numeric seed. */
export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const u = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

export interface EdgeSample {
  readonly x: number;
  readonly y: number;
  /** Outward unit normal pointing away from composer interior. */
  readonly nx: number;
  readonly ny: number;
}

/**
 * Samples a continuous point along the composer's top contour inside `capCanvas`:
 * left vertical shoulder -> left rounded arc -> flat top edge -> right rounded arc -> right vertical shoulder.
 * `sideDrop` controls how many px below the rounded arc tangent the contour extends down each side.
 */
export function sampleComposerContour(t: number, layout: SceneLayout, sideDrop = 4): EdgeSample {
  const { capW, capPadX, capTopY, cornerRadius: r } = layout;
  const flatLen = Math.max(1, capW - (capPadX + r) * 2);
  const arcLen = Math.PI * 0.5 * r;
  const drop = Math.max(0, Math.min(sideDrop, layout.capH - (capTopY + r) - 1));
  const totalLen = drop + arcLen + flatLen + arcLen + drop;
  const d = clamp(t, 0, 1) * totalLen;

  const leftCx = capPadX + r;
  const rightCx = capW - capPadX - r;
  const arcCy = capTopY + r;

  // 1. Left vertical side going up
  if (d < drop) {
    return { x: capPadX, y: arcCy + (drop - d), nx: -1, ny: 0 };
  }
  // 2. Top-left rounded arc (angle PI -> 1.5*PI)
  const d2 = d - drop;
  if (d2 < arcLen) {
    const a = Math.PI + (d2 / arcLen) * (Math.PI * 0.5);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return { x: leftCx + cos * r, y: arcCy + sin * r, nx: cos, ny: sin };
  }
  // 3. Flat top edge left -> right
  const d3 = d2 - arcLen;
  if (d3 < flatLen) {
    return { x: leftCx + d3, y: capTopY, nx: 0, ny: -1 };
  }
  // 4. Top-right rounded arc (angle 1.5*PI -> 2*PI)
  const d4 = d3 - flatLen;
  if (d4 < arcLen) {
    const a = Math.PI * 1.5 + (d4 / arcLen) * (Math.PI * 0.5);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return { x: rightCx + cos * r, y: arcCy + sin * r, nx: cos, ny: sin };
  }
  // 5. Right vertical side going down
  const d5 = d4 - arcLen;
  return { x: capW - capPadX, y: arcCy + d5, nx: 1, ny: 0 };
}

/**
 * Returns the exact Y coordinate on the composer's top silhouette (including rounded shoulders)
 * for any X within `[capPadX, capW - capPadX]`.
 */
export function composerTopYAtX(x: number, layout: SceneLayout): number {
  const { capW, capPadX, capTopY, cornerRadius: r } = layout;
  const leftCx = capPadX + r;
  const rightCx = capW - capPadX - r;
  if (x >= leftCx && x <= rightCx) {
    return capTopY;
  }
  const dx = x < leftCx ? leftCx - x : x - rightCx;
  if (dx >= r) {
    return capTopY + r;
  }
  return capTopY + r - Math.sqrt(Math.max(0, r * r - dx * dx));
}

/** Smooth buttery halo using a 3-stop radial gradient (fast, zero shadowBlur, no concentric banding). */
export function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  coreRadius: number,
  haloRadius: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.005) return;
  const rOut = Math.max(haloRadius, coreRadius + 1);
  const grad = ctx.createRadialGradient(x, y, 0, x, y, rOut);
  grad.addColorStop(0, color);
  grad.addColorStop(Math.min(0.45, coreRadius / rOut + 0.15), color);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.save();
  ctx.fillStyle = grad;
  ctx.globalAlpha = alpha * 0.42;
  ctx.beginPath();
  ctx.arc(x, y, rOut, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, coreRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draws a classic 4-point sparkle star. */
export function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot = 0,
): void {
  const inner = size * 0.24;
  ctx.save();
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? size : inner;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draws a plump bezier heart centered near `(x, y)` with half-width `size`. */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.28);
  ctx.bezierCurveTo(x, y - size * 0.15, x - size, y - size * 0.15, x - size, y + size * 0.38);
  ctx.bezierCurveTo(x - size, y + size * 0.88, x, y + size * 1.25, x, y + size * 1.48);
  ctx.bezierCurveTo(x, y + size * 1.25, x + size, y + size * 0.88, x + size, y + size * 0.38);
  ctx.bezierCurveTo(x + size, y - size * 0.15, x, y - size * 0.15, x, y + size * 0.28);
  ctx.closePath();
  ctx.fill();
}

/** Computes available side margin widths on left & right of composer in `bgCanvas`. */
export function getSideMargins(layout: SceneLayout): {
  readonly leftW: number;
  readonly rightX: number;
  readonly rightW: number;
} {
  if (!layout.hasHost || layout.compWidthInBg < 20) {
    return { leftW: layout.bgW * 0.25, rightX: layout.bgW * 0.75, rightW: layout.bgW * 0.25 };
  }
  const leftW = Math.max(0, layout.compLeftInBg);
  const rightX = layout.compLeftInBg + layout.compWidthInBg;
  const rightW = Math.max(0, layout.bgW - rightX);
  return { leftW, rightX, rightW };
}

/** Reusable timer for triggering occasional charming cameos without overlapping. */
export interface CameoTimer {
  cooldown: number;
  nextDelay(minSeconds: number, maxSeconds: number): void;
  tick(dtSeconds: number): boolean;
}

export function createCameoTimer(initialMin: number, initialMax: number): CameoTimer {
  return {
    cooldown: initialMin + Math.random() * (initialMax - initialMin),
    nextDelay(minSeconds: number, maxSeconds: number) {
      this.cooldown = minSeconds + Math.random() * (maxSeconds - minSeconds);
    },
    tick(dtSeconds: number): boolean {
      this.cooldown -= dtSeconds;
      return this.cooldown <= 0;
    },
  };
}

export type EventRarity = "common" | "uncommon" | "rare" | "mythic";

export interface WeightedEventEntry<T extends string> {
  readonly id: T;
  readonly rarity: EventRarity;
}

export interface EventDirector<T extends string> {
  tick(dtSeconds: number): T | null;
  pickNow(boostRare?: boolean): T;
  scheduleNext(): void;
}

const RARITY_WEIGHTS: Readonly<Record<EventRarity, number>> = {
  common: 44,
  uncommon: 32,
  rare: 18,
  mythic: 6,
};

const BOOSTED_RARITY_WEIGHTS: Readonly<Record<EventRarity, number>> = {
  common: 22,
  uncommon: 32,
  rare: 28,
  mythic: 18,
};

function loadRecentHistory(storageKey: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(-16)
      : [];
  } catch {
    return [];
  }
}

function saveRecentHistory(storageKey: string, history: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(history.slice(-16)));
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

/**
 * Rarity-weighted random event director with week-long localStorage anti-repetition memory
 * and organic coding-session pacing (quick first discovery, varied lively/calm intervals afterward).
 */
export function createEventDirector<T extends string>(
  themeKey: string,
  entries: readonly WeightedEventEntry<T>[],
  options?: {
    readonly initialMin?: number;
    readonly initialMax?: number;
    readonly minInterval?: number;
    readonly maxInterval?: number;
  },
): EventDirector<T> {
  const storageKey = `t3code:mod:seasonal-events:v2:${themeKey}`;
  const recent: string[] = loadRecentHistory(storageKey);
  const initialMin = options?.initialMin ?? 3.5;
  const initialMax = options?.initialMax ?? 7.5;
  const minInterval = options?.minInterval ?? 18;
  const maxInterval = options?.maxInterval ?? 44;

  let cooldown = initialMin + Math.random() * (initialMax - initialMin);

  const scheduleNext = (): void => {
    // Occasional longer calm breathing window (~22% of cycles) so long sessions feel organic
    if (Math.random() < 0.22) {
      cooldown = maxInterval + 10 + Math.random() * 38;
    } else {
      cooldown = minInterval + Math.random() * (maxInterval - minInterval);
    }
  };

  const pickNow = (boostRare = false): T => {
    const weights = boostRare ? BOOSTED_RARITY_WEIGHTS : RARITY_WEIGHTS;
    // Scale no-repeat window with pool size (for 30 events: remember last 14 so you cycle widely!)
    const recentWindow = Math.min(Math.max(1, Math.floor(entries.length * 0.48)), 15);
    const blocked = new Set(recent.slice(-recentWindow));
    const lastId = recent[recent.length - 1];

    const candidates = entries.filter((entry) => !blocked.has(entry.id));
    const pool =
      candidates.length > 0 ? candidates : entries.filter((entry) => entry.id !== lastId);
    const activePool = pool.length > 0 ? pool : entries;

    // Normalize weight per rarity tier so adding many commons doesn't drown out mythic/rare tiers
    const tierCounts: Record<EventRarity, number> = { common: 0, uncommon: 0, rare: 0, mythic: 0 };
    for (const entry of activePool) {
      tierCounts[entry.rarity] += 1;
    }

    let totalWeight = 0;
    for (const entry of activePool) {
      const count = tierCounts[entry.rarity];
      totalWeight += count > 0 ? weights[entry.rarity] / count : 0;
    }

    let roll = Math.random() * totalWeight;
    let chosen = activePool[0]!.id;
    for (const entry of activePool) {
      const count = tierCounts[entry.rarity];
      roll -= count > 0 ? weights[entry.rarity] / count : 0;
      if (roll <= 0) {
        chosen = entry.id;
        break;
      }
    }

    recent.push(chosen);
    if (recent.length > 16) recent.shift();
    saveRecentHistory(storageKey, recent);
    scheduleNext();
    return chosen;
  };

  return {
    tick(dtSeconds: number): T | null {
      cooldown -= dtSeconds;
      if (cooldown > 0) return null;
      return pickNow(false);
    },
    pickNow,
    scheduleNext,
  };
}

/** Draws a crisp 6-branch dendritic snowflake centered at (0, 0). */
export function drawSnowflakeCrystal(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * radius, sin * radius);

    // Side chevrons at 58% radius
    const bx = cos * radius * 0.58;
    const by = sin * radius * 0.58;
    const branchLen = radius * 0.34;
    const a1 = a + 0.55;
    const a2 = a - 0.55;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a1) * branchLen, by + Math.sin(a1) * branchLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a2) * branchLen, by + Math.sin(a2) * branchLen);
  }
  ctx.stroke();
}

/** Draws a catenary curve between two points with downward sag `sag`. */
export function traceCatenary(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag: number,
  moveToStart = true,
): void {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5 + sag * 2;
  if (moveToStart) ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
}

/** Evaluates a quadratic catenary curve at parameter u in [0, 1]. */
export function evalCatenary(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag: number,
  u: number,
): { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number } {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5 + sag * 2;
  const inv = 1 - u;
  const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
  const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
  const dx = 2 * inv * (cx - x0) + 2 * u * (x1 - cx);
  const dy = 2 * inv * (cy - y0) + 2 * u * (y1 - cy);
  return { x, y, dx, dy };
}
