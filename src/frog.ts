import {
  EAT_POP_DURATION,
  EAT_POP_HEIGHT,
  EAT_POP_WIDTH,
  FATNESS_CAP,
  FATNESS_EASE,
  FATNESS_HEIGHT_MAX,
  FATNESS_WIDTH_MAX,
  FROG_SPRITE,
  FROG_SPRITE_FONT,
  FROG_X,
  FROG_Y,
} from "./consts";
import { mouthY, tongueTipX, tongueTipY, type Tongue } from "./tongue";
import { settings } from "./settings";

export type FrogState = "idle" | "happy" | "sad";

export interface FrogDrawState {
  frogState: FrogState;
  stateTimer: number;
  elapsed: number;
  catchCount?: number;
  variant?: number;
  /** 0 → 1, how fat the frog is (drives the width/height scales). */
  fatness?: number;
  /** `elapsed` timestamp of the last swallow; used to time the eat-pop squash. */
  eatPopAt?: number;
  /** True during the one-shot max-fatness celebration (big jump + full spin). */
  celebrate?: boolean;
}

const HAPPY_MS = 2000;
const MULTI_SPIN_END = 0.6;
const BLINK_DURATION = 0.12;
const HOP_DURATION = 0.45;
const LICK_DURATION = 0.3;
const FROG_FONT = 88;

const rnd = (min: number, max: number) => min + Math.random() * (max - min);

let lastState: FrogState = "idle";
let nextBlinkAt = rnd(2.5, 5);
let nextHopAt = rnd(3, 6);
let nextLickAt = rnd(4, 7);
let blinkStartedAt = -1;
let hopStartedAt = -1;
let lickStartedAt = -1;

/** Horizontal offset of the tongue tip from its resting column, in px. */
export function tongueTipWobble(phase: number, amp = 5): number {
  return Math.sin(phase) * amp;
}

/** Height scale applied during a blink (1 = full size, dips to 0.95). */
export function blinkScale(elapsedSinceBlink: number, duration = BLINK_DURATION): number {
  if (elapsedSinceBlink < 0 || elapsedSinceBlink > duration) return 1;
  const t = elapsedSinceBlink / duration;
  return 1 - 0.05 * Math.sin(t * Math.PI);
}

/** Squash-stretch scale for the idle hop pulse (peaks at 1.04). */
export function hopPulseScale(elapsedSinceHop: number, duration = HOP_DURATION): number {
  if (elapsedSinceHop < 0 || elapsedSinceHop > duration) return 1;
  const t = elapsedSinceHop / duration;
  return 1 + 0.04 * Math.sin(t * Math.PI);
}

/** Fatness (0 → 1) from the current streak; reaches 1 at `FATNESS_CAP`. */
export function frogFatness(streak: number): number {
  return Math.min(1, Math.max(0, streak / FATNESS_CAP));
}

/** Horizontal scale of the frog glyph for a given fatness (1 → FATNESS_WIDTH_MAX). */
export function frogWidthScale(fatness: number): number {
  return 1 + (FATNESS_WIDTH_MAX - 1) * Math.min(1, Math.max(0, fatness));
}

/** Vertical scale of the frog glyph for a given fatness (1 → FATNESS_HEIGHT_MAX). */
export function frogHeightScale(fatness: number): number {
  return 1 + (FATNESS_HEIGHT_MAX - 1) * Math.min(1, Math.max(0, fatness));
}

/**
 * Ease the displayed fatness toward its target so the frog inflates/deflates
 * smoothly instead of snapping (deflate on a miss especially). Exponential
 * approach at `rate` per second; returns the new displayed fatness.
 */
export function easeFatness(current: number, target: number, dt: number, rate = FATNESS_EASE): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Eat-pop squash-stretch: widens and flattens at the swallow, returns to
 * identity by the end of the window. `elapsedSinceEat` is seconds since the
 * swallow landed; returns `{ x: 1, y: 1 }` outside the window.
 */
export function eatPopScale(elapsedSinceEat: number, duration = EAT_POP_DURATION): { x: number; y: number } {
  if (elapsedSinceEat < 0 || elapsedSinceEat > duration) return { x: 1, y: 1 };
  const t = elapsedSinceEat / duration;
  const pulse = Math.sin(t * Math.PI);
  return { x: 1 + EAT_POP_WIDTH * pulse, y: 1 - EAT_POP_HEIGHT * pulse };
}

/**
 * Excited jump for the happy state. `elapsedFraction` is the progress through
 * the happy window (0 → 1); returns a negative (upward) dy. Single catches get
 * one springy leap that overshoots and settles. Multi-catches (2+ bugs) jump
 * higher and hover at the peak until the spin completes, then settle back down
 * without ever dipping below rest.
 */
export function happyJumpOffset(elapsedFraction: number, multicatch = false): number {
  const p = Math.min(1, Math.max(0, elapsedFraction));
  if (p <= 0 || p >= 1) return 0;
  if (multicatch) {
    const PEAK = 95;
    const HOLD_AT = 0.35;
    let lift: number;
    if (p <= HOLD_AT) {
      lift = Math.sin((p / HOLD_AT) * (Math.PI / 2)) * PEAK;
    } else if (p <= MULTI_SPIN_END) {
      lift = PEAK;
    } else {
      const t = (p - MULTI_SPIN_END) / (1 - MULTI_SPIN_END);
      lift = PEAK * (1 - Math.sin(t * (Math.PI / 2)));
    }
    return -lift;
  }
  return -Math.sin(p * Math.PI * 3) * 40 * Math.exp(-p * 3);
}

/**
 * Rotation for the happy frog: a small side-to-side lean for a single catch,
 * or a complete 360° spin for a multi-catch. `elapsedFraction` is progress
 * through the happy window (0 → 1). `variant` (0 → 1) randomizes the lean
 * direction, phase, and amplitude so each catch looks a little different.
 */
export function happyRotation(elapsedFraction: number, multicatch = false, variant = 0): number {
  const p = Math.min(1, Math.max(0, elapsedFraction));
  if (p <= 0) return 0;
  if (multicatch) return Math.min(p / MULTI_SPIN_END, 1) * Math.PI * 2;
  if (p >= 1) return 0;
  const v = variant % 1;
  const amp = 0.12 + v * 0.06;
  const phase = v * Math.PI * 2;
  return Math.sin(p * Math.PI * 5 + phase) * amp * Math.exp(-p * 2.5);
}

function startLick(elapsed: number) {
  lickStartedAt = elapsed;
  nextLickAt = elapsed + rnd(4, 7);
}

const emojiSprites = new Map<string, HTMLCanvasElement | null>();

/**
 * Rasterize a small emoji glyph once into a cached offscreen canvas (4× box,
 * glyph drawn at 2× font), so frames composite it with drawImage instead of
 * re-rasterizing color-emoji text every frame. Returns null if the font didn't
 * produce a glyph (caller falls back to live fillText).
 */
function emojiSprite(glyph: string, fontPx: number): HTMLCanvasElement | null {
  const key = `${fontPx}:${glyph}`;
  const cached = emojiSprites.get(key);
  if (cached !== undefined) return cached;
  const c = document.createElement("canvas");
  const box = fontPx * 4;
  c.width = box;
  c.height = box;
  const s = c.getContext("2d")!;
  s.textAlign = "center";
  s.textBaseline = "middle";
  s.font = `${fontPx * 2}px serif`;
  s.fillText(glyph, box / 2, box / 2);
  const sprite = s.measureText(glyph).width > 0 ? c : null;
  emojiSprites.set(key, sprite);
  return sprite;
}

/** Draw a cached emoji sprite centered at (x, y) at its original font size. */
export function drawGlyphSprite(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  fontPx: number,
  x: number,
  y: number
) {
  const sprite = emojiSprite(glyph, fontPx);
  if (!sprite) {
    ctx.font = `${fontPx}px serif`;
    ctx.fillText(glyph, x, y);
    return;
  }
  const size = fontPx * 2;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

const frogSprites = new Map<string, HTMLCanvasElement | null>();
const frogRenderSprites = new Map<string, HTMLCanvasElement | null>();

/**
 * Drawn size of the base (non-stretched) animal glyph, and the render sprite
 * size that covers it at maximum fatness width. The render sprite is pre-scaled
 * from the 512² master once: a per-frame software-raster drawImage downscaling
 * 512²→≤128px is ~500k pixel ops/frame; 290²→≤180px is near-identity.
 */
const FROG_BASE_SIZE = FROG_SPRITE * (FROG_FONT / FROG_SPRITE_FONT);
const FROG_RENDER_BOX = Math.ceil(FROG_BASE_SIZE * FATNESS_WIDTH_MAX) + 8;

/** High-res cached rasterization of an animal glyph (see FROG_SPRITE consts). */
function getFrogSprite(glyph: string): HTMLCanvasElement | null {
  const cached = frogSprites.get(glyph);
  if (cached !== undefined) return cached;
  const c = document.createElement("canvas");
  c.width = FROG_SPRITE;
  c.height = FROG_SPRITE;
  const s = c.getContext("2d")!;
  s.textAlign = "center";
  s.textBaseline = "middle";
  s.font = `${FROG_SPRITE_FONT}px serif`;
  s.fillText(glyph, FROG_SPRITE / 2, FROG_SPRITE / 2);
  const sprite = s.measureText(glyph).width > 0 ? c : null;
  frogSprites.set(glyph, sprite);
  return sprite;
}

/** Render-size sprite (pre-scaled once from the 512² master). */
function getFrogRenderSprite(glyph: string): HTMLCanvasElement | null {
  const cached = frogRenderSprites.get(glyph);
  if (cached !== undefined) return cached;
  const base = getFrogSprite(glyph);
  let sprite: HTMLCanvasElement | null = null;
  if (base) {
    const c = document.createElement("canvas");
    c.width = FROG_RENDER_BOX;
    c.height = FROG_RENDER_BOX;
    const s = c.getContext("2d")!;
    s.drawImage(base, 0, 0, FROG_RENDER_BOX, FROG_RENDER_BOX);
    sprite = c;
  }
  frogRenderSprites.set(glyph, sprite);
  return sprite;
}

/** Draw the player's animal glyph centered on the origin, sized like the old 88px font. */
function drawFrogSprite(ctx: CanvasRenderingContext2D) {
  const sprite = getFrogRenderSprite(settings.animal);
  if (!sprite) {
    ctx.font = `${FROG_FONT}px serif`;
    ctx.fillText(settings.animal, 0, 0);
    return;
  }
  ctx.drawImage(sprite, -FROG_BASE_SIZE / 2, -FROG_BASE_SIZE / 2, FROG_BASE_SIZE, FROG_BASE_SIZE);
}

export function drawFrog(ctx: CanvasRenderingContext2D, state: FrogDrawState) {
  const { frogState, stateTimer, elapsed, catchCount = 1, variant = 0, fatness = 0, eatPopAt = -1, celebrate = false } = state;
  const multicatch = catchCount > 1 || celebrate;
  const fatScaleX = frogWidthScale(fatness);
  const fatScaleY = frogHeightScale(fatness);

  if (lastState === "happy" && frogState === "idle") startLick(elapsed);
  lastState = frogState;

  if (frogState !== "idle") {
    blinkStartedAt = -1;
    hopStartedAt = -1;
    lickStartedAt = -1;
  } else {
    if (blinkStartedAt < 0 && elapsed >= nextBlinkAt) {
      blinkStartedAt = elapsed;
      nextBlinkAt = elapsed + rnd(2.5, 5);
    }
    if (hopStartedAt < 0 && elapsed >= nextHopAt) {
      hopStartedAt = elapsed;
      nextHopAt = elapsed + rnd(3, 6);
    }
    if (lickStartedAt < 0 && elapsed >= nextLickAt) startLick(elapsed);
  }

  const bob = Math.sin(elapsed * 2.4) * 3;
  const y = FROG_Y + bob;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (frogState === "sad") {
    ctx.translate(FROG_X, y);
    ctx.rotate(0.08);
    ctx.scale(fatScaleX, fatScaleY);
    drawFrogSprite(ctx);
    ctx.scale(fatScaleY / fatScaleX, 1);
    drawGlyphSprite(ctx, "💧", 26, 34, -18);
    ctx.restore();
    return;
  }

  let scaleX = 1;
  let scaleY = 1;

  if (blinkStartedAt >= 0) {
    const since = elapsed - blinkStartedAt;
    if (since < BLINK_DURATION) scaleY *= blinkScale(since);
    else blinkStartedAt = -1;
  }

  if (hopStartedAt >= 0) {
    const since = elapsed - hopStartedAt;
    if (since < HOP_DURATION) {
      const s = hopPulseScale(since);
      scaleX *= s;
      scaleY *= s;
    } else hopStartedAt = -1;
  }

  scaleX *= fatScaleX;
  scaleY *= fatScaleY;
  if (eatPopAt >= 0) {
    const { x: popX, y: popY } = eatPopScale(elapsed - eatPopAt);
    scaleX *= popX;
    scaleY *= popY;
  }

  const happyProgress = frogState === "happy" ? Math.min(1, 1 - stateTimer / HAPPY_MS) : 0;

  ctx.translate(FROG_X, y + (frogState === "happy" ? happyJumpOffset(happyProgress, multicatch) : 0));
  if (frogState === "happy") ctx.rotate(happyRotation(happyProgress, multicatch, variant));
  ctx.scale(scaleX, scaleY);
  drawFrogSprite(ctx);
  // Cancel only the frog's width stretch so the surrounding emojis render at
  // the frog's uniform height scale (scaleY) and keep their aspect ratio.
  ctx.scale(scaleY / scaleX, 1);

  if (frogState === "happy") {
    const spread = 46 + happyProgress * 40;
    drawGlyphSprite(ctx, "✨", 24, spread, -30);
    drawGlyphSprite(ctx, "😄", 24, 22, -60);
  }

  if (lickStartedAt >= 0) {
    const since = elapsed - lickStartedAt;
    if (since < LICK_DURATION) {
      drawGlyphSprite(ctx, "😝", 28, 44, -20);
    } else lickStartedAt = -1;
  }

  ctx.restore();
}

export function drawTongue(ctx: CanvasRenderingContext2D, tongue: Tongue, elapsed: number) {
  if (tongue.state === "idle") return;
  const mx = FROG_X;
  const my = mouthY();
  const tx = tongueTipX(tongue);
  const ty = tongueTipY(tongue);
  const segments = 14;
  const creep = tongue.state === "extend" ? 1 : 0.45;
  const amp = (3 + tongue.len * 0.012) * creep;

  // Perpendicular direction to the tongue angle for wobble
  const perpX = Math.cos(tongue.angle);
  const perpY = Math.sin(tongue.angle);

  const strokeTongue = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const s = i / segments;
      const baseX = mx + (tx - mx) * s;
      const baseY = my + (ty - my) * s;
      const wobble = (Math.sin(s * 9 + elapsed * 4) - Math.sin(elapsed * 4)) * amp;
      const x = baseX + perpX * wobble;
      const y = baseY + perpY * wobble;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  strokeTongue("#ff8fb0", 12);
  strokeTongue("#ff5b94", 7);
}
