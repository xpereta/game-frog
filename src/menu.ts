import { W, H } from "./consts";
import { ANIMALS, settings, setSettings, type ShotMode } from "./settings";

export type HitTarget =
  | { kind: "gear" }
  | { kind: "animal"; index: number }
  | { kind: "mode"; mode: ShotMode }
  | { kind: "close" }
  | { kind: "outside" }
  | { kind: "none" };

const CLOSE = "✕";

const GEAR_R = 40;
const GEAR_X = W - 44;
const GEAR_Y = H - 44;

/** Ease rate for the panel open/close animation per second. */
const PANEL_EASE = 10;
/** Open/close are treated as done within this fraction of 0..1. */
const PANEL_THRESHOLD = 0.5;

const CARD_W = 560;
const CARD_H = 250;
const CARD_X = (W - CARD_W) / 2;
const CARD_Y = (H - CARD_H) / 2;
const CARD_R = 22;

const PAD = 22;
const CELL = 46;
const CELL_GAP = 8;

const menuSprites = new Map<string, HTMLCanvasElement | null>();

function menuSprite(glyph: string): HTMLCanvasElement | null {
  const cached = menuSprites.get(glyph);
  if (cached !== undefined) return cached;
  const c = document.createElement("canvas");
  const box = 128;
  c.width = box;
  c.height = box;
  const s = c.getContext("2d")!;
  s.textAlign = "center";
  s.textBaseline = "middle";
  s.font = "80px serif";
  s.fillText(glyph, box / 2, box / 2);
  const sprite = s.measureText(glyph).width > 0 ? c : null;
  menuSprites.set(glyph, sprite);
  return sprite;
}

function drawMenuSprite(ctx: CanvasRenderingContext2D, glyph: string, x: number, y: number, size: number) {
  const sprite = menuSprite(glyph);
  if (!sprite) {
    ctx.font = `${size}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, x, y);
    return;
  }
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

/**
 * The gear is drawn every frame; a shadowBlur in the per-frame path makes Chrome
 * fall off the GPU-accelerated canvas path (software raster → multi-core burn on
 * macOS). Rasterize the gear WITH its soft glow once into a cached sprite, so the
 * shadow only exists at sprite-build time and the frame is pure drawImage.
 */
const gearSprites = new Map<string, HTMLCanvasElement | null>();

function gearSprite(glyph: string): HTMLCanvasElement | null {
  const cached = gearSprites.get(glyph);
  if (cached !== undefined) return cached;
  const c = document.createElement("canvas");
  const box = 128;
  c.width = box;
  c.height = box;
  const s = c.getContext("2d")!;
  s.textAlign = "center";
  s.textBaseline = "middle";
  s.font = "80px serif";
  s.shadowColor = "rgba(15, 45, 60, 0.4)";
  s.shadowBlur = 12;
  s.fillText(glyph, box / 2, box / 2);
  const sprite = s.measureText(glyph).width > 0 ? c : null;
  gearSprites.set(glyph, sprite);
  return sprite;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class SettingsMenu {
  private open = false;
  /** Animated panel visibility (0 → 1); eases toward `open` each frame. */
  private progress = 0;

  update(dt: number) {
    const target = this.open ? 1 : 0;
    this.progress += (target - this.progress) * (1 - Math.exp(-PANEL_EASE * dt));
  }

  toggle() {
    this.open = !this.open;
  }

  openMenu() {
    this.open = true;
  }

  close() {
    this.open = false;
  }

  isOpen(): boolean {
    return this.open;
  }

  /** True once the panel is visually mostly present (for hit-testing). */
  isInteractable(): boolean {
    return this.progress > PANEL_THRESHOLD;
  }

  /** Exposed geometry for hit-testing and tests. */
  layout() {
    const animalRowY = CARD_Y + PAD + 46;
    const total = ANIMALS.length;
    const rowW = total * CELL + (total - 1) * CELL_GAP;
    const animalX0 = CARD_X + (CARD_W - rowW) / 2;
    const animalCells = ANIMALS.map((_, i) => ({
      x: animalX0 + i * (CELL + CELL_GAP),
      cx: animalX0 + i * (CELL + CELL_GAP) + CELL / 2,
      cy: animalRowY + CELL / 2,
    }));
    const modeRowY = animalRowY + CELL + 34;
    const modeHalf = (CARD_W - PAD * 2 - 12) / 2;
    const modeButtons = (["classic", "3way"] as ShotMode[]).map((mode, i) => ({
      mode,
      x: CARD_X + PAD + i * (modeHalf + 12),
      w: modeHalf,
      cy: modeRowY,
    }));
    return {
      gear: { x: GEAR_X, y: GEAR_Y, r: GEAR_R },
      card: { x: CARD_X, y: CARD_Y, w: CARD_W, h: CARD_H },
      close: { x: CARD_X + CARD_W - 34, y: CARD_Y + 30, r: 20 },
      animalRowY,
      animalCells,
      modeRowY,
      modeButtons,
    };
  }

  /** Map a canvas-space tap to the interactive element under it. */
  hitTest(x: number, y: number): HitTarget {
    const L = this.layout();
    // Gear is always hittable so the menu can always be reopened.
    if (this.pointInCircle(x, y, L.gear.x, L.gear.y, L.gear.r)) return { kind: "gear" };

    // While the panel is animating in/out, ignore its content.
    if (!this.isInteractable()) return { kind: "none" };

    // Close button.
    if (this.pointInCircle(x, y, L.close.x, L.close.y, L.close.r)) return { kind: "close" };

    // Direction buttons.
    for (const b of L.modeButtons) {
      if (x >= b.x && x <= b.x + b.w && Math.abs(y - b.cy) <= 18) return { kind: "mode", mode: b.mode };
    }

    // Animal buttons.
    for (let i = 0; i < L.animalCells.length; i++) {
      const cell = L.animalCells[i];
      if (Math.abs(x - cell.cx) <= CELL / 2 + 4 && Math.abs(y - cell.cy) <= CELL / 2 + 4) {
        return { kind: "animal", index: i };
      }
    }

    // Any other tap dismisses the panel (backdrop, dimmed area, title, etc).
    return { kind: "outside" };
  }

  /** Handle a tap: route to the appropriate action. Returns true if consumed. */
  handleTap(x: number, y: number): boolean {
    const target = this.hitTest(x, y);
    switch (target.kind) {
      case "gear":
        this.toggle();
        return true;
      case "animal":
        setSettings({ animal: ANIMALS[target.index].emoji });
        return true;
      case "mode":
        setSettings({ shotMode: target.mode });
        return true;
      case "close":
        this.close();
        return true;
      case "outside":
        this.close();
        return true;
      case "none":
      default:
        return false;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    this.drawGear(ctx);
    if (this.progress > 0) this.drawPanel(ctx);
    ctx.restore();
  }

  private drawGear(ctx: CanvasRenderingContext2D) {
    const sprite = gearSprite("⚙️");
    if (!sprite) {
      // Glyph failed to rasterize at build time — live draw with the glow as a fallback.
      ctx.save();
      ctx.shadowColor = "rgba(15, 45, 60, 0.4)";
      ctx.shadowBlur = 8;
      drawMenuSprite(ctx, "⚙️", GEAR_X, GEAR_Y, GEAR_R + 10);
      ctx.restore();
      return;
    }
    const size = GEAR_R + 10;
    ctx.drawImage(sprite, GEAR_X - size / 2, GEAR_Y - size / 2, size, size);
  }

  private drawPanel(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // Animate: ease in/out with a subtle scale and fade around the card center.
    const t = this.progress;
    const scale = 0.82 + 0.18 * t;
    const cx = CARD_X + CARD_W / 2;
    const cy = CARD_Y + CARD_H / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    ctx.globalAlpha = t;

    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 45, 60, 0.25)";
    ctx.lineWidth = 2;
    roundRect(ctx, CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);
    ctx.stroke();

    // Title.
    ctx.fillStyle = "#123a4a";
    ctx.font = "22px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Settings", W / 2, CARD_Y + 28);

    // Close button.
    ctx.fillStyle = "rgba(15,45,60,0.15)";
    ctx.beginPath();
    ctx.arc(CARD_X + CARD_W - 34, CARD_Y + 30, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#123a4a";
    ctx.font = "18px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(CLOSE, CARD_X + CARD_W - 34, CARD_Y + 30);

    this.drawAnimalSection(ctx);
    this.drawModeSection(ctx);
    ctx.restore();
  }

  private drawAnimalSection(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#123a4a";
    ctx.font = "16px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Animal", CARD_X + PAD, this.layout().animalRowY - 10);

    const { animalRowY, animalCells } = this.layout();
    ANIMALS.forEach((animal, i) => {
      const { x, cx, cy } = animalCells[i];
      const selected = settings.animal === animal.emoji;
      if (selected) {
        ctx.fillStyle = "rgba(18, 58, 74, 0.18)";
        roundRect(ctx, x - 4, animalRowY - 4, CELL + 8, CELL + 8, 12);
        ctx.fill();
      }
      drawMenuSprite(ctx, animal.emoji, cx, cy, CELL - 8);
    });
  }

  private drawModeSection(ctx: CanvasRenderingContext2D) {
    const { modeRowY, modeButtons } = this.layout();
    ctx.fillStyle = "#123a4a";
    ctx.font = "16px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Direction", CARD_X + PAD, modeRowY - 28);

    const labels: Record<ShotMode, string> = {
      classic: "Classic — straight up",
      "3way": "3-way — left · up · right",
    };
    for (const b of modeButtons) {
      const selected = settings.shotMode === b.mode;
      ctx.fillStyle = selected ? "rgba(18, 58, 74, 0.9)" : "rgba(18, 58, 74, 0.15)";
      roundRect(ctx, b.x, modeRowY - 18, b.w, 36, 12);
      ctx.fill();
      ctx.fillStyle = selected ? "#ffffff" : "#123a4a";
      ctx.font = "15px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels[b.mode], b.x + b.w / 2, modeRowY);
    }
  }

  private pointInCircle(x: number, y: number, cx: number, cy: number, r: number): boolean {
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }
}
