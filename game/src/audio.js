// Synthesised sound effects for Reef Runner. Everything is built from
// oscillators and noise buffers at run time, so the game ships no audio
// files. The context is created lazily on the first user gesture (browsers
// block audio before one) and stays silent in screenshot mode.

export class ReefAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  // Call from a user gesture (key down, pointer down) to unlock audio.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.32;
  }

  // A short oscillator blip that slides from `fromHz` to `toHz`.
  tone(fromHz, toHz, seconds, type, volume, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // A burst of filtered noise, for explosions and splashes.
  noise(seconds, volume, cutoffHz, delay = 0) {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + seconds);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  shoot() {
    this.tone(880, 320, 0.07, 'square', 0.08);
  }

  enemyPop() {
    this.tone(320, 60, 0.18, 'sawtooth', 0.16);
    this.noise(0.12, 0.1, 2400);
  }

  playerHit() {
    this.tone(220, 40, 0.5, 'sawtooth', 0.28);
    this.noise(0.5, 0.3, 1400);
  }

  pickup() {
    this.tone(660, 990, 0.09, 'sine', 0.16);
    this.tone(990, 1320, 0.12, 'sine', 0.14, 0.07);
  }

  powerup() {
    this.tone(523, 784, 0.1, 'triangle', 0.18);
    this.tone(784, 1046, 0.1, 'triangle', 0.18, 0.09);
    this.tone(1046, 1568, 0.16, 'triangle', 0.16, 0.18);
  }

  bomb() {
    this.noise(0.7, 0.4, 900);
    this.tone(160, 28, 0.65, 'sine', 0.34);
  }

  waveClear() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((hz, i) => this.tone(hz, hz, 0.14, 'triangle', 0.16, i * 0.09));
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((hz, i) => this.tone(hz, hz * 0.94, 0.3, 'triangle', 0.2, i * 0.16));
  }
}
