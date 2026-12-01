// Deterministic screenshot scenes for Reef Runner. Each scene plays the real
// rules forward from a fresh seeded world, steered by a simple autopilot, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame. ?shot=start|play|wave|end&seed=N

import { createWorld, startGame, stepWorld } from './reef.js';

const STEP = 1 / 60;
const TITLE_SECONDS = 5;
const PLAY_SECONDS = 9;
const END_LIMIT_SECONDS = 600;
const WAVE_LIMIT_SECONDS = 150;

// The autopilot: chase the leftmost foe's height, dodge anything straight
// ahead. `dodge` off makes it a hurried player that gets caught out.
function autopilot(world, dodge) {
  const p = world.player;
  const input = { left: false, right: false, up: false, down: false, bomb: false, useMouse: false, mouseX: null, mouseY: null };
  // Keep near the left third of the reef.
  if (p.x < 190) input.right = true;
  else if (p.x > 300) input.left = true;

  // Dodge: anything within reach, on our height, straight ahead.
  if (dodge) {
    let threat = null;
    for (const foe of world.foes) {
      const dx = foe.x - p.x;
      if (dx > 0 && dx < 300 && Math.abs(foe.y - p.y) < 90) { threat = foe; break; }
    }
    if (!threat) {
      for (const s of world.foeShots) {
        const dx = s.x - p.x;
        if (dx > -20 && dx < 170 && Math.abs(s.y - p.y) < 46) { threat = s; break; }
      }
    }
    if (threat) {
      if (threat.y >= p.y && p.y > 120) input.up = true;
      else if (threat.y < p.y && p.y < 600) input.down = true;
      else if (p.y <= 120) input.down = true;
      else input.up = true;
      return input;
    }
    // Bomb when a shot is about to land and we cannot dodge in time.
    for (const s of world.foeShots) {
      const dx = s.x - p.x;
      if (dx > -10 && dx < 70 && Math.abs(s.y - p.y) < 30 && world.bombs > 0) {
        input.bomb = true;
        break;
      }
    }
  }

  // Aim: line up with the leftmost foe so the auto-fire lands.
  let target = null;
  for (const foe of world.foes) {
    if (!foe.ambient && (target === null || foe.x < target.x)) target = foe;
  }
  if (target) {
    if (target.y < p.y - 10) input.up = true;
    else if (target.y > p.y + 10) input.down = true;
  }
  return input;
}

function runSteps(world, seconds, pilot, stopOnBanner = false) {
  const total = Math.floor(seconds / STEP);
  for (let i = 0; i < total; i += 1) {
    const events = stepWorld(world, STEP, pilot ? pilot(world) : { left: false, right: false, up: false, down: false, bomb: false, useMouse: false, mouseX: null, mouseY: null });
    if (world.screen === 'over') return events;
    if (stopOnBanner && world.banner) return events;
  }
  return [];
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, seed, best = 0) {
  const world = createWorld(seed, best);
  if (name === 'play') {
    startGame(world);
    runSteps(world, PLAY_SECONDS, (w) => autopilot(w, true));
    return { world, screen: world.screen === 'over' ? 'over' : 'play' };
  }  if (name === 'wave') {
    startGame(world);
    // Play until a wave clears and its banner is up.
    const total = Math.floor(WAVE_LIMIT_SECONDS / STEP);
    for (let i = 0; i < total; i += 1) {
      stepWorld(world, STEP, autopilot(world, true));
      if (world.banner) break;
      if (world.screen === 'over') break;
    }
    return { world, screen: world.screen === 'over' ? 'over' : 'play' };
  }
  if (name === 'end') {
    startGame(world);
    const total = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let i = 0; i < total; i += 1) {
      stepWorld(world, STEP, autopilot(world, false));
      if (world.screen === 'over') break;
    }
    return { world, screen: world.screen };
  }
  // start (and anything else): the title screen over a living reef.
  runSteps(world, TITLE_SECONDS, null);
  return { world, screen: 'title' };
}
