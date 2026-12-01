// Reef Runner shell: canvas, input, the frame loop and the ?shot= scenes.
// All game rules live in reef.js, all drawing in draw.js.

import { createWorld, startGame, stepWorld, FIELD_W, FIELD_H } from './reef.js';
import { render } from './draw.js';
import { stageShot } from './shots.js';
import { ReefAudio } from './audio.js';

const BEST_KEY = 'reef-runner-best';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new ReefAudio();

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1) || 1;

// Screenshot mode: render one deterministic frame and stop.
if (shotName) {
  const best = shotName === 'end' ? 0 : loadBest();
  const staged = stageShot(shotName, shotSeed, best);
  render(ctx, staged.world, staged.screen);
  if (statusEl) {
    statusEl.textContent = `Reef Runner screenshot ${shotName}: score ${staged.world.score}, wave ${staged.world.wave}.`;
  }
} else {
  const world = createWorld((Math.random() * 2147483647) | 0, loadBest());
  const keys = Object.create(null);
  const mouse = { x: null, y: null, active: false };
  let paused = false;
  let last = performance.now();
  let lastStatus = '';

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD_W,
      y: ((event.clientY - rect.top) / rect.height) * FIELD_H,
    };
  }

  function playEventSound(events) {
    for (const e of events) {
      if (e === 'shoot') audio.shoot();
      else if (e === 'pop') audio.enemyPop();
      else if (e === 'hit') audio.playerHit();
      else if (e === 'pickup') audio.pickup();
      else if (e === 'powerup') audio.powerup();
      else if (e === 'bomb') audio.bomb();
      else if (e === 'waveclear') audio.waveClear();
      else if (e === 'over') audio.gameOver();
    }
  }

  function announce() {
    const text =
      world.screen === 'play'
        ? `Score ${world.score}, wave ${world.wave}, ${world.lives} lives, ${world.bombs} bombs.`
        : world.screen === 'over'
          ? `Game over. Final score ${world.score}, wave ${world.wave}, best ${world.best}.`
          : 'Reef Runner. Press Enter to dive.';
    if (text !== lastStatus) {
      lastStatus = text;
      if (statusEl) statusEl.textContent = text;
    }
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!paused && world.screen === 'play') {
      const input = {
        left: !!(keys.ArrowLeft || keys.KeyA),
        right: !!(keys.ArrowRight || keys.KeyD),
        up: !!(keys.ArrowUp || keys.KeyW),
        down: !!(keys.ArrowDown || keys.KeyS),
        bomb: false,
        useMouse: mouse.active,
        mouseX: mouse.x,
        mouseY: mouse.y,
      };
      const events = stepWorld(world, dt, input);
      playEventSound(events);
      if (world.screen === 'over') saveBest(world.best);
    } else if (!paused) {
      stepWorld(world, dt, { left: false, right: false, up: false, down: false, bomb: false, useMouse: false, mouseX: null, mouseY: null });
    }
    render(ctx, world, paused && world.screen === 'play' ? 'pause' : null);
    announce();
    requestAnimationFrame(frame);
  }

  function startOrRestart() {
    audio.unlock();
    if (world.screen !== 'play' || paused) {
      paused = false;
      startGame(world);
    }
  }

  function dropBomb() {
    if (paused || world.screen !== 'play') return;
    audio.unlock();
    const events = stepWorld(world, 0, { left: false, right: false, up: false, down: false, bomb: true, useMouse: false, mouseX: null, mouseY: null });
    playEventSound(events);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      return;
    }
    keys[event.code] = true;
    if (event.code === 'Space') {
      event.preventDefault();
      audio.unlock();
      if (world.screen === 'play') dropBomb();
      else startOrRestart();
    } else if (event.code === 'Enter') {
      audio.unlock();
      startOrRestart();
    } else if (event.code === 'KeyR') {
      audio.unlock();
      if (world.screen === 'over') startOrRestart();
    } else if (event.code === 'KeyP') {
      if (world.screen === 'play') paused = !paused;
    } else if (event.code === 'KeyM') {
      audio.unlock();
      audio.setMuted(!audio.muted);
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys[event.code] = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
    audio.unlock();
    if (world.screen === 'play') dropBomb();
    else startOrRestart();
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.active = false;
  });

  render(ctx, world);
  requestAnimationFrame(frame);
}
