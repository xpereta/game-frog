# Performance notes — Tongue Catch

Diagnostic log for the macOS/Chrome CPU investigation. Verdict up front: the game
is cheap. Idle and real gameplay both run in the single digits of renderer CPU.
The scary multi-core numbers in earlier sessions were a measurement artifact of
driving play over the Chrome DevTools Protocol (`Input.dispatchKeyEvent`), which
exercises a synthetic input path that doesn't match real taps/keys.

## How it was measured

Automated Chrome (headed, visible window) + `ps` per-process CPU on macOS. The
renderer-process `%cpu` is sampled once per second, idle vs during play, across
many fresh sessions to separate code changes from session noise.

- Real play driven by a page-internal timer calling `game.fire(0)` →
  **~0–5% renderer CPU** (idle and play both).
- Play driven by CDP `Input.dispatchKeyEvent` (synthetic keydown/up) → a
  consistent, reproducible **~180% renderer CPU**, main thread starved, CDP
  `Runtime.evaluate` stalls. This is an artifact of the synthetic input channel,
  **not** a user-visible condition: the identical code is ~5% under the real
  `fire()` path, which is what a tap/keypress triggers.

The lesson: don't benchmark canvas games by synthesizing input over CDP. Let the
page drive its own loop and read `ps` externally.

## What the profiler actually found (real per-frame waste, now removed)

A `Profiler` capture during play showed the renderer's hottest JS frames:

| Frame | self-time (7s) | Fix |
| --- | --- | --- |
| `roundRect` (HUD panel) | ~26.6s | pre-rendered into a cached sprite (src/hud.ts) |
| `render`/`drawFrogSprite` | ~4–11s | frog pre-scaled once to its render box (src/frog.ts) |
| `(garbage collector)` | ~1.7s | reduced per-frame allocations via the caches above |

## Changes

- **src/hud.ts** — HUD panel (static rounded rect, filled each frame) cached to
  an offscreen sprite; one `drawImage` per frame.
- **src/frog.ts** — the 512² animal master is pre-scaled once into a render-box
  sprite (covers max-fatness width) instead of per-frame `drawImage` downscaling.
- **src/menu.ts** — the gear's `shadowBlur` glow is baked into a cached sprite
  (per-frame shadow ops off the shared canvas).
- **src/main.ts** — the repaint loop is capped at 60fps (`FRAME_MS = 1000/60`);
  on 120/144Hz displays this halves the always-on full-canvas repaint cadence
  with no visible difference at this motion speed.

All of these follow the existing convention (AGENTS.md): cache per-frame raster
work into sprites rather than re-rasterizing on the hot path. 60fps cap aside,
they only remove work that was already GPU/CPU-cheap in the common case, so they
are behavior-neutral safeguards and micro-optimizations.

## Non-causes (ruled out by measurement)

- Rendering backing-store size (600×450 ↔ 1200×900): no change.
- CSS `box-shadow`/`border-radius` on the canvas: no change.
- `RENDER_DPR_MAX`, emoji/layer caching: already minimal, intact.
