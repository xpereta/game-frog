const MAX_DOTS = 10;
const PAD_X = 12;
const PAD_Y = 12;
const PAD = 14;
const ROW_H = 22;
const ROW_GAP = 2;
const DOT_R = 4;
const DOT_GAP = 10;
const HUD_FONT = 20;

const hudSprites = new Map<string, HTMLCanvasElement | null>();

/** Rasterize a HUD emoji/string once (2× box, 2× font), composite with drawImage. */
function hudSprite(text: string): HTMLCanvasElement | null {
  const cached = hudSprites.get(text);
  if (cached !== undefined) return cached;
  const c = document.createElement("canvas");
  const box = HUD_FONT * 4;
  c.width = box;
  c.height = box;
  const s = c.getContext("2d")!;
  s.textAlign = "left";
  s.textBaseline = "top";
  s.font = `${HUD_FONT * 2}px system-ui`;
  s.fillText(text, 0, 0);
  const sprite = s.measureText(text).width > 0 ? c : null;
  hudSprites.set(text, sprite);
  return sprite;
}

/** Draw a cached HUD sprite at (x, y); falls back to live fillText if no glyph. */
function drawHudSprite(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  const sprite = hudSprite(text);
  if (!sprite) {
    ctx.font = `${HUD_FONT}px system-ui`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(text, x, y);
    return;
  }
  const size = HUD_FONT * 2;
  ctx.drawImage(sprite, x, y, size, size);
}

export function rankForStreak(streak: number): string {
  if (streak >= 10) return "🐉";
  if (streak >= 6) return "🐸";
  if (streak >= 3) return "🐤";
  return "🐣";
}

export function bestStreakAfter(streak: number, bestStreak: number): number {
  return Math.max(streak, bestStreak);
}

/**
 * The hud panel is a static rounded rectangle — same position, size and color
 * every frame. The four arcTo path ops re-traced + filled per frame showed up as
 * the renderer's single hottest function during play. Pre-rasterize it once into
 * a sprite (this is the same pattern used for the menu panel and sky/pond/canvas
 * layers) and composite with one drawImage per frame.
 */
let hudPanelSprite: HTMLCanvasElement | null = null;

function getHudPanelSprite(width: number, height: number): HTMLCanvasElement | null {
  if (hudPanelSprite) return hudPanelSprite;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const s = c.getContext("2d")!;
  s.fillStyle = "rgba(15, 45, 60, 0.4)";
  roundRect(s, 0, 0, width, height, 16);
  s.fill();
  hudPanelSprite = c;
  return hudPanelSprite;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHud(
  ctx: CanvasRenderingContext2D,
  streak: number,
  bestStreak: number,
) {
  const width = 168;
  const height = ROW_H * 2 + ROW_GAP + PAD * 2;

  ctx.save();
  const panel = getHudPanelSprite(width, height);
  if (panel) {
    ctx.drawImage(panel, PAD_X, PAD_Y);
  } else {
    ctx.fillStyle = "rgba(15, 45, 60, 0.4)";
    roundRect(ctx, PAD_X, PAD_Y, width, height, 16);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  drawHudSprite(ctx, rankForStreak(streak), PAD_X + PAD, PAD_Y + PAD);

  const dots = Math.min(streak, MAX_DOTS);
  const dotY = PAD_Y + PAD + ROW_H / 2;
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(PAD_X + PAD + 34 + i * DOT_GAP, dotY, DOT_R, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHudSprite(
    ctx,
    `🏆 ${rankForStreak(bestStreak)}`,
    PAD_X + PAD,
    PAD_Y + PAD + ROW_H + ROW_GAP,
  );
  ctx.restore();
}
