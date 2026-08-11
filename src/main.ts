import { H, RENDER_DPR_MAX, W } from "./consts";
import { Game } from "./game";
import { createPerfMonitor } from "./perf";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const game = new Game();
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

const fire = (e?: PointerEvent) => {
  let angle = 0;
  if (e) {
    const halfW = window.innerWidth / 2;
    if (e.clientX < halfW - 50) angle = -Math.PI / 4;
    else if (e.clientX > halfW + 50) angle = Math.PI / 4;
  }
  game.fire(angle);
};

const UNLOCK_GESTURES = ["pointerdown", "touchend", "click", "mousedown", "keydown"] as const;
const unlockOnce = () => {
  game.unlockAudio();
  for (const type of UNLOCK_GESTURES) window.removeEventListener(type, unlockOnce);
};
for (const type of UNLOCK_GESTURES) window.addEventListener(type, unlockOnce);

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    fire();
  } else if (e.key === "ArrowLeft") {
    game.fire(-Math.PI / 4);
  } else if (e.key === "ArrowRight") {
    game.fire(Math.PI / 4);
  } else if (e.key === "ArrowUp") {
    fire();
  } else if (e.key === "z" || e.key === "Z") {
    game.debugCatch(1);
  } else if (e.key === "x" || e.key === "X") {
    game.debugCatch(2);
  }
});

window.addEventListener("pointerdown", fire);

let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }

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
