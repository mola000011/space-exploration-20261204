# VEILWARD — a survey of the Veil Marches

[![Competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mola000011/space-exploration-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mola000011/space-exploration-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game, entered in the
[Best Space Exploration Game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty on [make.fun](https://make.fun).

The Charter has hired your cutter *Lantern* to survey the Veil Marches: nine
stars, a score of unnamed worlds, and — if the old charts tell true — a folded
gate of light called the Veil Anomaly. Flight is Newtonian: thrust and brake
burn fuel, drifting is free, so every route is a fuel decision. Scan a world
before you land on it — the scan answers honestly, and a blind landing costs
double and hides its risks. Ice worlds refill your tanks, ruins and crystal
forests bank data, and a cold derelict out in the dark holds the Anomaly's
bearing. The charter runs 120 days.

## Play

Serve the `game/` folder with any static file server and open `game/index.html`
in a desktop browser. No build step, no network requests — everything the game
loads lives under `game/`.

- **W A S D / arrow keys** — turn and thrust (S brakes)
- **Hold E** near a world — scan it
- **F** when close — land and survey
- **Click a world** — lay in a course (nav line, distance, edge arrow)
- **Enter** — take the charter · **R** — fly a new charter

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output directory and writes `dossier.json`
  with the vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, as shipped in the kit.
- `game/` — the game itself: `index.html`, `style.css`, and one module per job
  under `game/src/` (world generation, ship physics, survey outcomes, the
  logbook, the sound synth, rendering, screenshot staging, and the main loop).
- `screenshots/` — four screenshots of the game running in a browser, staged
  deterministically from seed 7 by `game/src/shots.js` (see `shots.json`).

## License

MIT — see `LICENSE`.
