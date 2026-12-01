# Reef Runner

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/abyc2255/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/abyc2255/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A neon salvage arcade game for the [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty on make.fun.

Pilot a salvage dart through a glowing reef. Auto-fire is always on — your
job is positioning, dodging and knowing when to spend a bomb.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network requests, no build step.

- **Move:** mouse, arrow keys, or WASD
- **Fire:** automatic, always on
- **Bomb:** Space or click — a shockwave that clears bullets and wrecks every
  foe on screen (start with 2, hold at most 3)
- **Pause:** P · **Mute:** M · **Restart after game over:** R or click

## The game

Three foes hunt the reef, and the waves keep coming:

- **Drift mines** — slow, sine-swimming, 1 HP
- **Weavers** — fast zigzag hunters, 1 HP
- **Fortresses** — slow, 3 HP, firing aimed shots at your dart

Each wave spawns more foes than the last (`8 + 3 × wave`). Clearing a wave
pays a salvage bonus. Kills drop salvage orbs (**+50**) and sometimes a
power-up: **scatter shot** (12 s), **shield** (absorbs one hit), or **+1 bomb**.
Kills chained within 2.5 s build a combo multiplier up to **×5**.

You have 3 lives. A hit costs one and grants 2 seconds of invincibility.
Your best score is kept in `localStorage`.

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code,
staged deterministically with `?shot=start|play|wave|end&seed=N` — the same
seed always gives the same frame.

## Layout

- `game/index.html` — the page
- `game/src/boot.js` — canvas, input, frame loop, screenshot mode
- `game/src/reef.js` — the simulation: player, foes, waves, combo, scoring
- `game/src/draw.js` — the renderer: reef, sprites, HUD, screens
- `game/src/shots.js` — deterministic screenshot scenes + autopilot
- `game/src/audio.js` — synthesised WebAudio effects (no audio files)
- `game/src/rng.js` — seeded random numbers
- `main.ts` — the entry program: copies `game/` and `screenshots/` out and
  writes `dossier.json` with the vendored make.fun library

## License

MIT — see [LICENSE](LICENSE).
