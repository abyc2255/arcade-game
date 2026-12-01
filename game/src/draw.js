// Reef Runner renderer: draws the whole frame on the canvas — reef, foes,
// player, particles, HUD and the title / pause / game-over screens.

import { FIELD_W, FIELD_H, FOE_KINDS } from './reef.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const MONO = '"Courier New", monospace';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD_H);
  g.addColorStop(0, '#04121f');
  g.addColorStop(0.55, '#06283d');
  g.addColorStop(1, '#03101c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);

  // Light rays from the surface.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#7fe7ff';
  for (let i = 0; i < 5; i += 1) {
    const x = 140 + i * 260 + Math.sin(world.time * 0.2 + i) * 24;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 90, 0);
    ctx.lineTo(x + 30, FIELD_H);
    ctx.lineTo(x - 60, FIELD_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Drifting plankton.
  for (const dot of world.plankton) {
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(dot.tw);
    ctx.fillStyle = '#bfefff';
    ctx.fillRect(dot.x, dot.y, dot.s, dot.s);
  }
  ctx.globalAlpha = 1;

  // Coral silhouettes on floor and ceiling.
  for (const c of world.reef) {
    ctx.fillStyle = c.hue;
    if (c.top) {
      ctx.beginPath();
      ctx.moveTo(c.x, 0);
      ctx.lineTo(c.x + c.w, 0);
      ctx.lineTo(c.x + c.w * 0.72, c.h);
      ctx.lineTo(c.x + c.w * 0.28, c.h);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x, FIELD_H);
      ctx.lineTo(c.x + c.w, FIELD_H);
      ctx.lineTo(c.x + c.w * 0.72, FIELD_H - c.h);
      ctx.lineTo(c.x + c.w * 0.28, FIELD_H - c.h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawDart(ctx, x, y, tilt, scale, color, invincible, time) {
  // While invincible the dart is drawn translucent, never skipped, so it
  // stays visible in screenshots taken mid-blink.
  ctx.save();
  if (invincible) ctx.globalAlpha = 0.45 + 0.2 * Math.sin(time * 12);
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  glow(ctx, color, 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-14, 11);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = '#eafffb';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Engine flame, flickering with the clock so the frame stays deterministic.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-14, -5);
  ctx.lineTo(-24 - (Math.sin(time * 21) * 0.5 + 0.5) * 5, 0);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFoe(ctx, foe) {
  const spec = FOE_KINDS[foe.kind];
  ctx.save();
  ctx.translate(foe.x, foe.y);
  glow(ctx, spec.color, 14);
  if (foe.kind === 'mine') {
    ctx.fillStyle = '#3d0d16';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + foe.t * 0.4;
      const r = i % 2 === 0 ? 24 : 15;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = Math.floor(foe.t * 3) % 2 === 0 ? '#ff2e2e' : '#ffb347';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (foe.kind === 'weaver') {
    ctx.rotate(Math.sin(foe.t) * 0.5);
    ctx.fillStyle = '#2a0a2e';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-20, 0);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fortress: heavy hexagon with hp pips.
    ctx.fillStyle = '#1d1038';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 30;
      const py = Math.sin(a) * 30;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < foe.hp; i += 1) {
      ctx.fillRect(-14 + i * 12, -42, 8, 4);
    }
  }
  noGlow(ctx);
  ctx.restore();
}

function drawDrop(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  const bob = Math.sin(d.t * 4) * 2;
  ctx.translate(0, bob);
  if (d.kind === 'orb') {
    glow(ctx, '#ffd166', 14);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === 'scatter') {
    glow(ctx, '#37f5e0', 12);
    ctx.fillStyle = '#37f5e0';
    for (const [ox, oy] of [[-8, 4], [0, -6], [8, 4]]) {
      ctx.beginPath();
      ctx.arc(ox, oy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    noGlow(ctx);
  } else if (d.kind === 'shield') {
    glow(ctx, '#6db8ff', 12);
    ctx.strokeStyle = '#6db8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6db8ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  } else {
    glow(ctx, '#7dff9b', 12);
    ctx.fillStyle = '#1d5c2e';
    ctx.strokeStyle = '#7dff9b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.lineTo(12, -14);
    ctx.stroke();
    noGlow(ctx);
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  // Score, top centre, with the combo beneath it.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 34px ${MONO}`;
  glow(ctx, '#37f5e0', 10);
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD_W / 2, 44);
  noGlow(ctx);
  if (world.combo >= 2) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 18px ${MONO}`;
    ctx.fillText(`COMBO x${world.combo}`, FIELD_W / 2, 70);
  }

  // Lives, top left, as dart icons.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9ff8ff';
  ctx.font = `700 15px ${MONO}`;
  ctx.fillText('LIVES', 24, 30);
  for (let i = 0; i < world.lives; i += 1) {
    drawDart(ctx, 44 + i * 34, 52, 0, 0.62, '#37f5e0', false, 0);
  }

  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${MONO}`;
  glow(ctx, '#b388ff', 8);
  ctx.fillText(`WAVE ${Math.max(1, world.wave)}`, FIELD_W - 24, 42);
  noGlow(ctx);

  // Bombs, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9ff8ff';
  ctx.font = `700 15px ${MONO}`;
  ctx.fillText('BOMBS', 24, FIELD_H - 44);
  for (let i = 0; i < world.bombs; i += 1) {
    ctx.save();
    ctx.translate(40 + i * 34, FIELD_H - 24);
    glow(ctx, '#7dff9b', 10);
    ctx.fillStyle = '#1d5c2e';
    ctx.strokeStyle = '#7dff9b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();
  }

  // Scatter / shield timers, bottom right, stacked above the hint line.
  ctx.textAlign = 'right';
  ctx.font = `700 15px ${MONO}`;
  let line = FIELD_H - 48;
  if (world.time < world.scatterUntil) {
    ctx.fillStyle = '#37f5e0';
    ctx.fillText(`SCATTER ${Math.ceil(world.scatterUntil - world.time)}s`, FIELD_W - 24, line);
    line -= 22;
  }
  if (world.shield) {
    ctx.fillStyle = '#6db8ff';
    ctx.fillText('SHIELD', FIELD_W - 24, line);
    line -= 22;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = `13px ${MONO}`;
  ctx.fillText('P PAUSE   M MUTE', FIELD_W - 24, FIELD_H - 24);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const remain = world.banner.until - world.time;
  const alpha = Math.min(1, remain / 0.6, (2.4 - remain) / 0.3 + 0.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `700 44px ${FONT}`;
  glow(ctx, '#ffd166', 18);
  ctx.fillText(world.banner.text, FIELD_W / 2, FIELD_H / 2 - 60);
  noGlow(ctx);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${MONO}`;
  ctx.fillText(world.banner.sub, FIELD_W / 2, FIELD_H / 2 - 24);
  ctx.restore();
}

function overlay(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 12, 22, 0.72)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `800 64px ${FONT}`;
  glow(ctx, accent, 24);
  ctx.fillText(title, FIELD_W / 2, 250);
  noGlow(ctx);
  ctx.fillStyle = '#ffffff';
  ctx.font = `20px ${MONO}`;
  let y = 310;
  for (const line of lines) {
    ctx.fillText(line, FIELD_W / 2, y);
    y += 34;
  }
  ctx.restore();
}

// Draw one frame. `screen` overrides the world's screen for shot staging.
export function render(ctx, world, screenOverride = null) {
  const screen = screenOverride ?? world.screen;
  ctx.save();
  if (world.shake > 0.2) {
    const s = world.shake;
    ctx.translate((world.rng() - 0.5) * s, (world.rng() - 0.5) * s);
  }
  drawBackground(ctx, world);

  for (const d of world.drops) drawDrop(ctx, d);
  for (const foe of world.foes) drawFoe(ctx, foe);

  if (screen === 'play') {
    const p = world.player;
    if (world.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(109,184,255,0.85)';
      ctx.lineWidth = 2;
      glow(ctx, '#6db8ff', 12);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawDart(ctx, p.x, p.y, p.tilt, 1, '#37f5e0', world.time < p.invUntil, world.time);
  }

  // Player shots.
  for (const s of world.shots) {
    ctx.save();
    glow(ctx, '#9ff8ff', 10);
    ctx.fillStyle = '#d9fbff';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Foe shots.
  for (const s of world.foeShots) {
    ctx.save();
    glow(ctx, '#ff7a5d', 12);
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe1d6';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles and floating score text.
  for (const pt of world.parts) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `700 16px ${MONO}`;
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  if (screen === 'play' || screen === 'over') drawHud(ctx, world);
  drawBanner(ctx, world);

  if (screen === 'title') {
    overlay(ctx, 'REEF RUNNER', [
      'NEON SALVAGE ARCADE',
      '',
      'Pilot the dart with MOUSE or ARROW KEYS / WASD',
      'Auto-fire is always on — SPACE or CLICK drops a shockwave bomb',
      'Salvage orbs +50  ·  Chain kills for COMBO x5  ·  Clear each wave',
      '',
      'CLICK OR PRESS ENTER TO DIVE',
      world.best > 0 ? `BEST  ${world.best}` : 'NO SALVAGE YET — MAKE THE REEF YOURS',
    ], '#37f5e0');
  } else if (screen === 'pause') {
    overlay(ctx, 'PAUSED', ['Press P to keep diving', `SCORE  ${world.score}    WAVE  ${Math.max(1, world.wave)}`], '#ffd166');
  } else if (screen === 'over') {
    overlay(ctx, 'GAME OVER', [
      `FINAL SCORE  ${world.score}`,
      `WAVE REACHED  ${Math.max(1, world.wave)}`,
      `BEST  ${world.best}`,
      '',
      'PRESS R OR CLICK TO DIVE AGAIN',
    ], '#ff5d5d');
  }
  ctx.restore();

  // Bomb flash.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(184,255,244,${world.flash * 0.55})`;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  }
}
