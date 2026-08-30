# Tongue Catch — Spec

A one-button web game where a frog at the bottom of the screen catches bugs
with its tongue. No score, no lives, no fail state — built to delight, not to
compete.

## Rules

- Press **space** (or click/tap the canvas) to make the frog's tongue lunge
  from its mouth at a **constant speed**. Direction depends on the **Direction
  setting**: in **classic** (default) it always fires straight up; in **3-way**,
  tap left of center → -45° diagonal, tap right of center → +45° diagonal;
  arrow keys: Left→-45°, Right→+45°, Up/Space→straight up (all keys fire
  straight in classic).
- A **gear ⚙️** in the bottom-right opens a **settings panel** (animates in and
  out): choose your
  **Animal** emoji (10 forward-facing animals, 🐸 default) and the **Direction**
  (Classic / 3-way). Selections apply live and persist across reloads; taps only
  interact with the menu while it's open.
- The tongue shoots up to its full reach, then retracts. On the way up it
  grabs every bug its tip touches — one or several at a time — and brings
  them down to the frog's mouth, where each fades out as it nears the mouth
  and is swallowed.
- Bugs come in three species (fly, ladybug, bee). They spawn from the
  left/right edges at random heights, fly across at speeds and in directions
  that vary by species, wobbling slightly, and despawn off the far edge.
  Spawning never stops.
- Misses have no consequence beyond a brief sad face and resetting your streak
  of catches in a row.
- **Out of scope:** no score, no game over, no win/lose text, no lives.

## Game feel

- Tongue extends at a constant speed and snaps back quickly when empty; while
  carrying bugs it returns a bit slower so the catch is visible.
- Catch window is generous: the tongue tip can touch a bug anywhere along the
  vertical band it travels through.
- Every catch rewards the player:
  - a short **grab sound** when the tongue touches a bug, plus a
    **per-species jingle** with a low thump when it's swallowed (Web Audio,
    randomized so it sounds different each time),
  - the frog looks **happy** for ~2 seconds (jump + splash + a wink and smile
    from the sun),
  - and a streak of catches in a row builds a friendly emoji rank in a
    top-of-screen HUD: 🐣 → 🐤 → 🐸 → 🐉.
- Multi-catch (2+ bugs in one throw): the happy reaction is upgraded — a higher
  jump with a full spin; each catch point plays a scaled water splash (more
  particles, larger ring for each additional bug).
- The frog grows fatter with your streak of catches in a row, up to a comical
  maximum, and a miss makes it deflate smoothly back to normal (animated, not
  an instant snap). Each swallow plays a quick squash-and-stretch "eat" pop.
  Purely visual — it never affects gameplay.
- The first time your streak reaches the fatness cap, the frog celebrates: a
  golden fanfare, a gold particle burst and sun flare, and its happy reaction
  upgrades to the big jump with a full spin. While at max fatness it radiates a
  subtle gold sparkle aura that fades away when a miss deflates it.
- High catches add more: grabbing a bug above half reach plays a bright
  sparkle ping; grabbing one near the top fires gold star particles and a
  sun flare.
- A miss makes the frog look **sad** for ~1 second, then it returns to idle.
- The swallow triggers a particle burst with a widening ring at the frog.

## Visuals & audio

- Pastel gradient sky, soft sun and drifting clouds. The bottom is a pond: an
  animated water surface with sun glints, floating lily pads, and cattails.
  The frog sits on a large lily pad.
- Frog drawn with the **chosen animal** emoji (🐸 🐶 🐱 🐵 🐯 🐼 🐨 🐻 🐹 🦁,
  all forward-facing; 🐸 default); bugs with species emoji (🪰 fly, 🐞 ladybug,
  🐝 bee) that flip to face their direction of travel. Tongue is a pink
  tapered shape whose tip wobbles while it moves.
- All audio generated in code (Web Audio API): per-species grab sounds and
  catch jingles, a thumping swallow boom, a soft miss boop. Audio unlocks on
  the first user gesture (browser autoplay requirement).

## Controls & input

- `Space`, or tapping anywhere on the screen (the whole page is the button,
  including the letterbox around the canvas), triggers the tongue. Direction is
  set by the **Direction** control: **classic** always fires straight; **3-way**
  fires left/center/right based on tap side. Arrow keys: Left→-45°, Right→+45°,
  Up/Space→straight (straight in classic for all keys).
- In classic, tapping the left/right edges simply fires straight (the side is
  ignored), with no extra hint.
- Prevent space from scrolling the page.

## Technical

- Vite + TypeScript, single `<canvas>`, no game engine.
- Responsive: canvas scales to fit the window while keeping a 4:3 logical
  playfield; input coordinates are mapped from screen to logical space.
- Performance: rendering follows the browser animation frame rate, the
  backing-store DPR is capped for Retina displays, static background layers are
  cached, animation pauses while the tab is hidden, and `?perf=1` enables a
  small timing/heap overlay.

## Acceptance checks

1. Pressing space fires the tongue straight up at constant speed; the default
   **classic** mode always fires straight regardless of tap side or arrow key.
   Switching **Direction** to **3-way** makes tapping left/right fire diagonally
   (-45°/+45°) and the arrow keys route by direction. The tongue retracts after
   reaching full reach, its tip wobbling while extended.
2. The **gear ⚙️** (bottom-right) opens a settings panel that animates in/out;
   selecting an **Animal**
   emoji or the **Direction** applies the change live to the frog/input and
   persists after reload. While the panel is open, taps only interact with it
   and never fire the tongue; tapping ✕ or outside closes it.
3. When the extending tongue tip overlaps a bug, the bug is grabbed and carried
   down; as it nears the frog it fades, then a particle burst + ring plays at
   the frog, a per-species jingle plays, and the frog is happy ~2s.
4. Tongue misses cause no bug removal, a sad frog ~1s, and no jingle.
5. Bugs of all three species (fly, ladybug, bee) continuously spawn from either
   edge at varied heights/speeds and exit the opposite edge, facing the way
   they fly.
6. The frog returns to idle after happy/sad states; while idle it blinks,
   gives the occasional hop pulse, and licks its lips.
7. A friendly, number-free HUD in the top-left shows the current streak as an
   emoji rank (🐣 → 🐤 → 🐸 → 🐉) with dots, plus the best rank under a 🏆.
   Streak resets on a miss; best is retained.
8. No score, no game over, no win/lose text anywhere.
9. `npm run typecheck`, `npm run test`, and `npm run build` all pass.
