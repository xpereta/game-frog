# Tongue Catch

A one-button web game where a frog at the bottom of the screen catches bugs
with its tongue. No score, no lives, no fail state — built to delight, not to
compete.

> Live: <https://xpereta.github.io/game-frog/>

## How to play

- **Fire the tongue** — press **space** (or click/tap anywhere) to lunge from
  the frog's mouth. Decide the **Direction** in settings:
  - **Classic** (default) — always fires straight up.
  - **3-way** — tap left of center → -45° diagonal, tap right of center →
    +45° diagonal. Arrow keys: Left → -45°, Right → +45°, Up/Space → straight.
- **Catch bugs** — the tongue grabs every bug its tip touches (one or several
  at a time) and brings them down to the mouth to swallow. Bugs come in three
  species (fly, ladybug, bee) and never stop spawning.
- **Settings** (gear ⚙️, bottom-right) — pick your **Animal** emoji (10
  forward-facing animals, 🐸 default) and the **Direction** (Classic / 3-way).
  Selections apply live and persist across reloads.
- **Streak rank** — catches in a row build a friendly emoji rank in the HUD:
  🐣 → 🐤 → 🐸 → 🐉. The frog grows fatter with your streak (purely visual),
  and a miss just shows a brief sad face and resets the streak.
- **First time to max fatness** — a golden fanfare, gold burst and sun flare,
  and the big jump-with-full-spin celebration.

## Requirements

- [Vite](https://vitejs.dev/) + TypeScript + [Vitest](https://vitest.dev/) — no
  framework, no game engine, a single `<canvas>`.

## Run

```bash
npm install        # once
npm run dev        # local dev → http://localhost:5173/
npm run typecheck  # tsc --noEmit
npm run test       # vitest run
npm run build      # tsc && vite build → dist/
npm run preview    # serve the built output → http://localhost:4173/
```

## Deploy

Pushing to `main` auto-deploys `dist/` to GitHub Pages via
`.github/workflows/deploy-pages.yml` (`base: "./"` so it works under the
subpath). Every pushed commit goes live.

## Structure

- `src/main.ts` — canvas setup, game loop (60fps cap), input routing.
- `src/game.ts` — `Game` class: loop, states, particles, bugs, sun, pond, HUD.
- `src/tongue.ts`, `src/bugs.ts`, `src/frog.ts` — tongue state machine, bug
  species/behavior, and frog/tongue drawing + animation curves.
- `src/consts.ts` — every tunable number (reach, speed, fatness caps, DPR cap).
- `src/menu.ts`, `src/settings.ts`, `src/hud.ts`, `src/audio.ts` — settings
  panel, persisted settings, streak HUD, and procedural Web Audio.
- `src/perf.ts` — opt-in runtime telemetry (`?perf=1`).
- `SPEC.md` — the authoritative spec: rules, feel, visuals.
- `AGENTS.md` — architecture reference and conventions for agents/developers.
- `PERF.md` — performance findings and how to measure CPU without misleading
  input-synthesis artifacts.
