// Reef Runner world: the whole simulation — player, foes, shots, drops,
// waves, combo and scoring. Pure logic, no drawing and no sound: stepWorld
// returns the events of the step so the shell can play sounds for them.

import { makeRng, rangeFloat, rangeInt, pick } from './rng.js';

export const FIELD_W = 1280;
export const FIELD_H = 720;

const PLAYER_SPEED = 430;
const PLAYER_MOUSE_SPEED = 560;
const PLAYER_RADIUS = 16;
const FIRE_INTERVAL = 0.15;
const SHOT_SPEED = 780;
const COMBO_WINDOW = 2.5;
const INVINCIBLE_SECONDS = 2;
const SCATTER_SECONDS = 12;
const SHIELD_SECONDS = 20;

// Points and shapes per foe kind. Mines drift on a sine, weavers zigzag fast,
// fortresses crawl in and fire aimed shots.
export const FOE_KINDS = {
  mine: { hp: 1, radius: 20, speed: [55, 90], score: 100, color: '#ff5d5d' },
  weaver: { hp: 1, radius: 16, speed: [150, 195], score: 150, color: '#ff5df2' },
  fortress: { hp: 3, radius: 30, speed: [32, 48], score: 300, color: '#b388ff' },
};

const DROP_CHANCE_ORB = 0.34;
const DROP_CHANCE_POWER = 0.1;
const POWER_KINDS = ['scatter', 'shield', 'bomb'];

// Build a fresh world. `seed` drives every random choice, so a screenshot
// scene from the same seed always plays out the same way.
export function createWorld(seed, best = 0) {
  const rng = makeRng(seed);
  const world = {
    rng,
    time: 0,
    screen: 'title',
    best,
    score: 0,
    combo: 0,
    comboTimer: 0,
    lives: 3,
    bombs: 2,
    wave: 0,
    kills: 0,
    player: {
      x: 220,
      y: FIELD_H / 2,
      radius: PLAYER_RADIUS,
      invUntil: 0,
      fireCd: 0,
      tilt: 0,
    },
    scatterUntil: 0,
    shield: false,
    shieldUntil: 0,
    shots: [],
    foes: [],
    foeShots: [],
    drops: [],
    parts: [],
    floats: [],
    banner: null,
    betweenWaves: 0,
    spawnLeft: 0,
    spawnCd: 0,
    shake: 0,
    flash: 0,
    reef: [],
    plankton: [],
  };
  // Coral silhouettes along the floor and ceiling, fixed for this world.
  for (let i = 0; i < 26; i += 1) {
    world.reef.push({
      x: rng() * FIELD_W,
      w: rangeFloat(rng, 26, 90),
      h: rangeFloat(rng, 30, 130),
      hue: pick(rng, ['#0b3d4d', '#123f57', '#0d3348', '#173a4a']),
      top: rng() < 0.3,
    });
  }
  for (let i = 0; i < 70; i += 1) {
    world.plankton.push({
      x: rng() * FIELD_W,
      y: rng() * FIELD_H,
      s: rangeFloat(rng, 0.6, 2.2),
      drift: rangeFloat(rng, 4, 16),
      tw: rangeFloat(rng, 0, 6.28),
    });
  }
  // A few drifters behind the title screen so it is never empty.
  for (let i = 0; i < 6; i += 1) {
    spawnFoe(world, pick(rng, ['mine', 'weaver']), FIELD_W + i * 160, true);
  }
  return world;
}

// (Re)start a run from the title screen.
export function startGame(world) {
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.lives = 3;
  world.bombs = 2;
  world.wave = 0;
  world.kills = 0;
  world.player.x = 220;
  world.player.y = FIELD_H / 2;
  world.player.invUntil = 0;
  world.player.fireCd = 0;
  world.scatterUntil = 0;
  world.shield = false;
  world.shots = [];
  world.foes = [];
  world.foeShots = [];
  world.drops = [];
  world.parts = [];
  world.floats = [];
  world.banner = null;
  world.betweenWaves = 0;
  world.screen = 'play';
  beginWave(world);
}

function beginWave(world) {
  world.wave += 1;
  world.spawnLeft = 8 + 3 * world.wave;
  world.spawnCd = 0.8;
}

function spawnFoe(world, kind, x, ambient = false) {
  const spec = FOE_KINDS[kind];
  const rng = world.rng;
  const foe = {
    kind,
    x: x ?? FIELD_W + 40,
    y: rangeFloat(rng, 70, FIELD_H - 70),
    baseY: 0,
    vx: -rangeFloat(rng, spec.speed[0], spec.speed[1]),
    hp: spec.hp,
    maxHp: spec.hp,
    radius: spec.radius,
    t: rangeFloat(rng, 0, 6.28),
    amp: kind === 'mine' ? rangeFloat(rng, 34, 70) : kind === 'weaver' ? rangeFloat(rng, 60, 120) : 14,
    freq: kind === 'mine' ? rangeFloat(rng, 0.7, 1.3) : kind === 'weaver' ? rangeFloat(rng, 2.2, 3.4) : 0.6,
    fireCd: rangeFloat(rng, 1.2, 2.2),
    ambient,
  };
  foe.baseY = foe.y;
  world.foes.push(foe);
  return foe;
}

function pickWaveKind(world) {
  const roll = world.rng();
  if (world.wave >= 2 && roll < 0.15) return 'fortress';
  if (roll < 0.62) return 'mine';
  return 'weaver';
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = rangeFloat(world.rng, speed * 0.3, speed);
    world.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rangeFloat(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: rangeFloat(world.rng, 2, 5),
      color,
    });
  }
}

function floatText(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function addScore(world, base) {
  const mult = Math.max(1, world.combo);
  const pts = base * mult;
  world.score += pts;
  return pts;
}

function dropRoll(world, x, y) {
  const roll = world.rng();
  if (roll < DROP_CHANCE_POWER) {
    world.drops.push({
      kind: pick(world.rng, POWER_KINDS),
      x,
      y,
      vx: -46,
      vy: 0,
      t: 0,
    });
  } else if (roll < DROP_CHANCE_POWER + DROP_CHANCE_ORB) {
    world.drops.push({ kind: 'orb', x, y, vx: -40, vy: 0, t: 0 });
  }
}

function killFoe(world, foe, events) {
  const spec = FOE_KINDS[foe.kind];
  world.kills += 1;
  world.combo = world.comboTimer > 0 ? Math.min(5, world.combo + 1) : 1;
  world.comboTimer = COMBO_WINDOW;
  const pts = addScore(world, spec.score);
  floatText(world, foe.x, foe.y - 18, `+${pts}`, '#ffd166');
  burst(world, foe.x, foe.y, spec.color, foe.kind === 'fortress' ? 26 : 14, 260);
  dropRoll(world, foe.x, foe.y);
  world.shake = Math.min(14, world.shake + (foe.kind === 'fortress' ? 9 : 4));
  events.push('pop');
}

function hurtPlayer(world, events) {
  const p = world.player;
  if (world.time < p.invUntil) return;
  if (world.shield) {
    world.shield = false;
    p.invUntil = world.time + 1;
    burst(world, p.x, p.y, '#6db8ff', 16, 240);
    events.push('shieldbreak');
    return;
  }
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  p.invUntil = world.time + INVINCIBLE_SECONDS;
  burst(world, p.x, p.y, '#37f5e0', 30, 340);
  burst(world, p.x, p.y, '#ffffff', 12, 200);
  world.shake = 18;
  world.flash = 0.5;
  events.push('hit');
  if (world.lives <= 0) {
    world.screen = 'over';
    world.banner = null;
    if (world.score > world.best) world.best = world.score;
    events.push('over');
  }
}

function fireBomb(world, events) {
  if (world.bombs <= 0 || world.screen !== 'play') return;
  world.bombs -= 1;
  world.foeShots = [];
  world.flash = 0.9;
  world.shake = 22;
  burst(world, world.player.x, world.player.y, '#b8fff4', 40, 520);
  const doomed = world.foes.slice();
  for (const foe of doomed) {
    foe.hp -= 3;
    if (foe.hp <= 0) {
      world.foes.splice(world.foes.indexOf(foe), 1);
      killFoe(world, foe, events);
    }
  }
  events.push('bomb');
}

// One fixed step of the simulation. `input` is {left,right,up,down,bomb,
// mouseX,mouseY,useMouse}. Returns the events of this step.
export function stepWorld(world, dt, input) {
  const events = [];
  world.time += dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  if (world.shield && world.time > world.shieldUntil) world.shield = false;
  if (world.banner && world.time > world.banner.until) world.banner = null;
  world.shake = Math.max(0, world.shake - dt * 30);
  world.flash = Math.max(0, world.flash - dt * 1.8);

  // Plankton always drifts, even on the title screen.
  for (const dot of world.plankton) {
    dot.x -= dot.drift * dt;
    dot.tw += dt;
    if (dot.x < -4) {
      dot.x = FIELD_W + 4;
      dot.y = world.rng() * FIELD_H;
    }
  }

  // Ambient drifters on the title screen just swim past.
  if (world.screen === 'title') {
    for (const foe of world.foes) {
      foe.t += dt * foe.freq;
      foe.x += foe.vx * dt;
      foe.y = foe.baseY + Math.sin(foe.t) * foe.amp;
    }
    world.foes = world.foes.filter((f) => f.x > -80);
    while (world.foes.length < 6) {
      spawnFoe(world, pick(world.rng, ['mine', 'weaver']), FIELD_W + 60, true);
    }
    updateParticles(world, dt);
    return events;
  }
  if (world.screen !== 'play') {
    updateParticles(world, dt);
    return events;
  }

  // --- player ---
  const p = world.player;
  let mx = 0;
  let my = 0;
  if (input.useMouse && input.mouseX !== null) {
    const dx = input.mouseX - p.x;
    const dy = input.mouseY - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const v = Math.min(PLAYER_MOUSE_SPEED, dist * 8);
      mx = (dx / dist) * v;
      my = (dy / dist) * v;
    }
  } else {
    if (input.left) mx -= PLAYER_SPEED;
    if (input.right) mx += PLAYER_SPEED;
    if (input.up) my -= PLAYER_SPEED;
    if (input.down) my += PLAYER_SPEED;
    if (mx !== 0 && my !== 0) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
  }
  p.x = Math.min(FIELD_W - 30, Math.max(30, p.x + mx * dt));
  p.y = Math.min(FIELD_H - 40, Math.max(50, p.y + my * dt));
  p.tilt = Math.max(-0.3, Math.min(0.3, my * 0.0006));

  if (input.bomb) fireBomb(world, events);

  // Auto-fire is always on.
  p.fireCd -= dt;
  if (p.fireCd <= 0) {
    p.fireCd = FIRE_INTERVAL;
    const spread = world.time < world.scatterUntil;
    const shots = spread ? [-0.16, 0, 0.16] : [0];
    for (const a of shots) {
      world.shots.push({
        x: p.x + 22,
        y: p.y,
        vx: Math.cos(a) * SHOT_SPEED,
        vy: Math.sin(a) * SHOT_SPEED,
        r: 4,
      });
    }
    events.push('shoot');
  }

  // --- spawning ---
  if (world.spawnLeft > 0) {
    world.spawnCd -= dt;
    if (world.spawnCd <= 0) {
      world.spawnCd = Math.max(0.34, 0.62 - world.wave * 0.02);
      spawnFoe(world, pickWaveKind(world));
      world.spawnLeft -= 1;
    }
  } else if (world.foes.length === 0 && !world.banner && world.betweenWaves <= 0) {
    const bonus = 150 * world.wave;
    world.score += bonus;
    world.banner = {
      text: `WAVE ${world.wave} CLEAR`,
      sub: `SALVAGE BONUS +${bonus}`,
      until: world.time + 2.4,
    };
    world.betweenWaves = 2.4;
    events.push('waveclear');
  }
  if (world.betweenWaves > 0) {
    world.betweenWaves -= dt;
    if (world.betweenWaves <= 0) beginWave(world);
  }

  // --- player shots ---
  for (const s of world.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  world.shots = world.shots.filter((s) => s.x < FIELD_W + 24 && s.y > -20 && s.y < FIELD_H + 20);

  // --- foes ---
  for (const foe of world.foes) {
    foe.t += dt * foe.freq;
    foe.x += foe.vx * dt;
    foe.y = foe.baseY + Math.sin(foe.t) * foe.amp;
    if (foe.kind === 'fortress') {
      foe.fireCd -= dt;
      if (foe.fireCd <= 0 && foe.x < FIELD_W - 60) {
        foe.fireCd = rangeFloat(world.rng, 1.5, 2.1);
        const dx = p.x - foe.x;
        const dy = p.y - foe.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = 240 + world.wave * 8;
        world.foeShots.push({ x: foe.x - 20, y: foe.y, vx: (dx / d) * sp, vy: (dy / d) * sp, r: 6 });
        events.push('foeshot');
      }
    }
  }
  world.foes = world.foes.filter((f) => f.x > -90);

  // --- foe shots ---
  for (const s of world.foeShots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  world.foeShots = world.foeShots.filter((s) => s.x > -20 && s.x < FIELD_W + 20 && s.y > -20 && s.y < FIELD_H + 20);

  // --- drops ---
  for (const d of world.drops) {
    d.t += dt;
    d.x += d.vx * dt;
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 140) {
      d.x += (dx / (dist || 1)) * 380 * dt;
      d.y += (dy / (dist || 1)) * 380 * dt;
    }
    d.y += Math.sin(d.t * 3) * 12 * dt;
  }
  world.drops = world.drops.filter((d) => d.x > -30);

  updateParticles(world, dt);

  // --- collisions: shots vs foes ---
  for (let i = world.shots.length - 1; i >= 0; i -= 1) {
    const s = world.shots[i];
    let consumed = false;
    for (let j = world.foes.length - 1; j >= 0; j -= 1) {
      const foe = world.foes[j];
      const dx = s.x - foe.x;
      const dy = s.y - foe.y;
      const rr = s.r + foe.radius;
      if (dx * dx + dy * dy < rr * rr) {
        foe.hp -= 1;
        burst(world, s.x, s.y, '#9ff8ff', 4, 160);
        if (foe.hp <= 0) {
          world.foes.splice(j, 1);
          killFoe(world, foe, events);
        }
        consumed = true;
        break;
      }
    }
    if (consumed) world.shots.splice(i, 1);
  }

  // --- collisions: foes and foe shots vs player ---
  for (const foe of world.foes.slice()) {
    const dx = foe.x - p.x;
    const dy = foe.y - p.y;
    const rr = foe.radius + p.radius - 4;
    if (dx * dx + dy * dy < rr * rr) {
      world.foes.splice(world.foes.indexOf(foe), 1);
      burst(world, foe.x, foe.y, FOE_KINDS[foe.kind].color, 16, 260);
      hurtPlayer(world, events);
      if (world.screen !== 'play') return events;
    }
  }
  for (let i = world.foeShots.length - 1; i >= 0; i -= 1) {
    const s = world.foeShots[i];
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    const rr = s.r + p.radius - 2;
    if (dx * dx + dy * dy < rr * rr) {
      world.foeShots.splice(i, 1);
      hurtPlayer(world, events);
      if (world.screen !== 'play') return events;
    }
  }

  // --- collisions: drops vs player ---
  for (let i = world.drops.length - 1; i >= 0; i -= 1) {
    const d = world.drops[i];
    const dx = d.x - p.x;
    const dy = d.y - p.y;
    if (dx * dx + dy * dy < (p.radius + 24) * (p.radius + 24)) {
      world.drops.splice(i, 1);
      if (d.kind === 'orb') {
        world.score += 50;
        floatText(world, p.x, p.y - 24, '+50', '#ffd166');
        events.push('pickup');
      } else if (d.kind === 'scatter') {
        world.scatterUntil = world.time + SCATTER_SECONDS;
        floatText(world, p.x, p.y - 24, 'SCATTER SHOT!', '#37f5e0');
        events.push('powerup');
      } else if (d.kind === 'shield') {
        world.shield = true;
        world.shieldUntil = world.time + SHIELD_SECONDS;
        floatText(world, p.x, p.y - 24, 'SHIELD UP!', '#6db8ff');
        events.push('powerup');
      } else if (d.kind === 'bomb') {
        world.bombs = Math.min(3, world.bombs + 1);
        floatText(world, p.x, p.y - 24, '+1 BOMB', '#7dff9b');
        events.push('powerup');
      }
    }
  }

  return events;
}

function updateParticles(world, dt) {
  for (const pt of world.parts) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - 1.6 * dt;
    pt.vy *= 1 - 1.6 * dt;
    pt.life -= dt;
  }
  world.parts = world.parts.filter((pt) => pt.life > 0);
  for (const f of world.floats) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  world.floats = world.floats.filter((f) => f.life > 0);
}
