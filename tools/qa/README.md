# Gameplay QA scripts

Headed Playwright against the dev server (`npx vite --port 5199`). Run each with:

    DISPLAY=:1 CHROME=~/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome node tools/qa/<script>.mjs

- `qa_live.mjs` — 40 s real-GPU bot run: fps, game-time vs wall-time, draw calls, errors.
- `qa_flow2.mjs` — full flow: tap, jump/duck/lane, chaser, key + coin revive, pause, shop, box, rider recolour, landmarks.
- `soak_deaths.mjs` — 150 s bot soak; logs geometry + trail at every death (fair-death audit).
- `ramp_repro.mjs` / `wall_repro.mjs` — ramp onto container must succeed; container face without ramp must kill. `Q="&dist=4000"` for max speed.
- `qa3_*.mjs` — collision edge cases (roof ends, roof-to-roof, side-swipe, ramps, jeeps, pillars, jetpack, revive, stumbles, close calls, turbo save). `qa3_lib.mjs` is the shared harness.
- `rps-probe.mjs` — "Try your luck?" police standoff: win resumes, lose reaches plain game over, draw replays, one offer per run, cop pick uniform. `?rps=win|lose|draw` seeds the cop (debug only).
- `board-read-probe.mjs` — news billboard readability: per zone, projects each board's `billboard_screen` quad through the real camera during an invulnerable bot run and reports headline cap height in screen px, share on screen, occlusion (raycast) and unbroken seconds at 12-20 px. Gate = every zone peaks >= 20 px and holds >= 14 px for >= 0.5 s; `SPEC=1` gates on 20 px for 1 s (not reachable at 450x800, see docs/merge-notes.md). `BB=x,yc,yaw,scale` overrides the board layout for sweeps.
