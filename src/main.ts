import { H, RENDER_DPR_MAX, W } from "./consts";
import { Game } from "./game";
import { createPerfMonitor } from "./perf";
import { SettingsMenu } from "./menu";
import { initSettings, settings } from "./settings";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
initSettings();
const menu = new SettingsMenu();
const game = new Game(menu);
const perf = createPerfMonitor();

const dpr = Math.min(window.devicePixelRatio || 1, RENDER_DPR_MAX);

function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.borderRadius = `${16 * Math.min(scale, 1)}px`;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", fit);
fit();

const toCanvas = (e: PointerEvent): { x: number; y: number } => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
};

const fireAngle = (e?: PointerEvent): number => {
  if (settings.shotMode === "classic" || !e) return 0;
  const { x } = toCanvas(e);
  if (x < W / 2 - 50) return -Math.PI / 4;
  if (x > W / 2 + 50) return Math.PI / 4;
  return 0;
};

const fire = (e?: PointerEvent) => {
  game.fire(fireAngle(e));
};

const UNLOCK_GESTURES = ["pointerdown", "touchend", "click", "mousedown", "keydown"] as const;
const unlockOnce = () => {
  game.unlockAudio();
  for (const type of UNLOCK_GESTURES) window.removeEventListener(type, unlockOnce);
};
for (const type of UNLOCK_GESTURES) window.addEventListener(type, unlockOnce);

window.addEventListener("keydown", (e) => {
  if (menu.isOpen()) return;
  if (e.code === "Space") {
    e.preventDefault();
    fire();
  } else if (e.key === "ArrowLeft") {
    game.fire(settings.shotMode === "classic" ? 0 : -Math.PI / 4);
  } else if (e.key === "ArrowRight") {
    game.fire(settings.shotMode === "classic" ? 0 : Math.PI / 4);
  } else if (e.key === "ArrowUp") {
    fire();
  } else if (e.key === "z" || e.key === "Z") {
    game.debugCatch(1);
  } else if (e.key === "x" || e.key === "X") {
    game.debugCatch(2);
  }
});

window.addEventListener("pointerdown", (e) => {
  const { x, y } = toCanvas(e);
  if (menu.handleTap(x, y)) return;
  fire(e);
});

// Refresh cap: run at most 60fps even on 120Hz/144Hz displays. The full canvas
// is repainted every frame, so on high-refresh screens halving the cadence
// roughly halves the always-on GPU/compositor cost with no visible change at
// this game's motion speeds. `dt` keeps accumulating real elapsed time, so
// gameplay speed is identical.
const FRAME_MS = 1000 / 60;
let last = performance.now();
let nextFrameAt = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  if (now < nextFrameAt) return;
  nextFrameAt = Math.max(nextFrameAt, now) + FRAME_MS;

  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const updateStart = perf ? performance.now() : 0;
  game.update(dt);
  const updateDuration = perf ? performance.now() - updateStart : 0;
  const renderStart = perf ? performance.now() : 0;
  game.render(ctx);
  perf?.draw(ctx);
  perf?.frame(now, updateDuration, perf ? performance.now() - renderStart : 0);
}
requestAnimationFrame(frame);
