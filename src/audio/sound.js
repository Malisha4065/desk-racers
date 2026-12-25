// Every sound is made by the code below while the game runs, so there are no
// recordings to download or license. Nothing starts before the player clicks.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const note = (n) => 440 * 2 ** ((n - 69) / 12);

export class Sound {
  constructor({ music = 0.6, effects = 0.8 } = {}) {
    this.volumes = { music, effects };
    this.ctx = null;
    this.engines = [];
  }

  // Must be called from a click or key press.
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    try { this.ctx = new Ctx(); } catch { return; }
    const c = this.ctx;
    this.out = c.createDynamicsCompressor();
    this.out.threshold.value = -14;
    this.out.connect(c.destination);
    this.fx = c.createGain();
    this.music = c.createGain();
    // A short echo makes the room feel big.
    const echo = c.createDelay(0.5), back = c.createGain(), wet = c.createGain(), soft = c.createBiquadFilter();
    echo.delayTime.value = 0.13; back.gain.value = 0.28; wet.gain.value = 0.22; soft.frequency.value = 2200;
    this.fx.connect(this.out);
    this.music.connect(this.out);
    this.fx.connect(echo); this.music.connect(echo);
    echo.connect(soft).connect(back).connect(echo);
    soft.connect(wet).connect(this.out);
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, len);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.setVolumes(this.volumes);
    this.#makeLoops();
    this.tune = new Tune(this);
  }

  setVolumes(v) {
    Object.assign(this.volumes, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(this.volumes.effects ** 1.5 * 1.5, t, 0.03);
    this.music.gain.setTargetAtTime(this.volumes.music ** 1.5 * 1.1, t, 0.05);
  }

  // Pauses everything while the game is paused or hidden.
  hush(on) {
    if (!this.ctx) return;
    if (on) this.ctx.suspend?.(); else this.ctx.resume?.();
  }

  #loopNoise(type, freq, q) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.fx);
    src.start(0, Math.random());
    return { f, g };
  }

  // The player's car plus the two nearest others.
  #makeLoops() {
    const c = this.ctx;
    this.engines = [0.5, 0.2, 0.2].map((level) => {
      const a = c.createOscillator(), b = c.createOscillator(), tick = c.createOscillator();
      const f = c.createBiquadFilter(), g = c.createGain(), chop = c.createGain(), depth = c.createGain();
      a.type = 'sawtooth'; b.type = 'square'; tick.type = 'sine';
      f.type = 'lowpass'; f.Q.value = 3;
      g.gain.value = 0; chop.gain.value = 0.7; depth.gain.value = 0.3;
      const bg = c.createGain();
      bg.gain.value = 0.35;
      a.connect(f); b.connect(bg).connect(f);
      f.connect(chop).connect(g).connect(this.fx);
      tick.connect(depth).connect(chop.gain);
      for (const o of [a, b, tick]) o.start();
      return { a, b, tick, f, g, level };
    });
    this.squeal = this.#loopNoise('bandpass', 1500, 5);
    this.wind = this.#loopNoise('bandpass', 500, 0.8);
    this.jet = this.#loopNoise('bandpass', 900, 1.2);
  }

  // Called every frame. cars: [{ speed, throttle, distance }], player first.
  update(cars, { drift = 0, air = false, boost = false, rough = 0, playing = true } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, to = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k);
    this.engines.forEach((e, i) => {
      const car = cars[i];
      const v = car ? clamp(Math.abs(car.speed) / 22, 0, 1.4) : 0;
      // Little gears: the pitch climbs, drops and climbs again.
      const gear = Math.min(3, Math.floor(v * 3.2)), inGear = v * 3.2 - gear;
      const pitch = 58 + gear * 16 + inGear * 62 + (i ? i * 9 : 0) + (boost && !i ? 26 : 0) + (air && !i ? 22 : 0);
      to(e.a.frequency, pitch); to(e.b.frequency, pitch * 2.01); to(e.tick.frequency, 11 + v * 26);
      to(e.f.frequency, 320 + v * 1300 + (car?.throttle ?? 0) * 500);
      const near = car ? 1 / (1 + (car.distance ?? 0) ** 2 * 0.02) : 0;
      to(e.g.gain, playing && car ? e.level * near * (0.10 + 0.11 * v + 0.07 * car.throttle) : 0);
    });
    const v = clamp(Math.abs(cars[0]?.speed ?? 0) / 22, 0, 1.4);
    to(this.squeal.g.gain, playing ? drift * (0.05 + 0.10 * v) : 0, 0.04);
    to(this.squeal.f.frequency, 1150 + v * 700 + Math.sin(t * 31) * 90);
    to(this.wind.g.gain, playing ? v * v * (air ? 0.16 : 0.07) + rough * v * 0.2 : 0);
    to(this.wind.f.frequency, rough ? 260 : 420 + v * 500);
    to(this.jet.g.gain, playing && boost ? 0.26 : 0, 0.06);
  }

  tone({ from, to = from, time = 0.2, type = 'sine', level = 0.3, delay = 0, bus = this.fx, attack = 0.005 }) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + time + 0.05);
  }

  burst({ freq = 1000, to = freq, time = 0.15, level = 0.3, type = 'bandpass', q = 1, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    s.connect(f).connect(g).connect(this.fx);
    s.start(t, Math.random() * 0.5, time + 0.05);
  }

  // One-off sounds. amount is 0 to 1.
  play(name, amount = 1) {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    SOUNDS[name]?.(this, clamp(amount, 0, 1));
  }
}

const chime = (s, notes, gap, opts = {}) => notes.forEach((n, i) => s.tone({ from: note(n), time: 0.35, type: 'triangle', level: 0.24, delay: i * gap, ...opts }));

const SOUNDS = {
  click: (s) => s.tone({ from: 700, to: 420, time: 0.06, type: 'triangle', level: 0.25 }),
  count: (s) => s.tone({ from: note(69), time: 0.28, type: 'triangle', level: 0.4 }),
  go: (s) => chime(s, [81, 85, 88], 0.03, { time: 0.6, level: 0.3 }),
  land(s, a) {
    s.tone({ from: 190 - a * 60, to: 70, time: 0.16, level: 0.2 + a * 0.35 });
    if (a > 0.4) s.tone({ from: 210, to: 640, time: 0.3, type: 'triangle', level: 0.10 + a * 0.12, delay: 0.03 });
  },
  boing: (s, a) => { s.tone({ from: 130, to: 520, time: 0.32, type: 'triangle', level: 0.3 * a + 0.1 }); s.tone({ from: 260, to: 1000, time: 0.28, level: 0.12 }); },
  bump(s, a) { s.burst({ freq: 700, to: 220, time: 0.09, level: 0.25 + a * 0.4, q: 1.5 }); s.tone({ from: 300, to: 120, time: 0.09, type: 'square', level: 0.05 + a * 0.12 }); },
  boost: (s) => s.burst({ freq: 400, to: 2600, time: 0.45, level: 0.4, q: 1.4 }),
  pickup: (s) => chime(s, [76, 81, 88], 0.06),
  band: (s) => { s.tone({ from: 900, to: 180, time: 0.22, type: 'sawtooth', level: 0.2 }); s.burst({ freq: 2400, to: 700, time: 0.12, level: 0.25 }); },
  marbles: (s) => { for (let i = 0; i < 6; i++) s.tone({ from: 1900 + Math.random() * 1500, time: 0.07, type: 'sine', level: 0.16, delay: i * 0.055 + Math.random() * 0.02 }); },
  glue: (s) => { s.tone({ from: 260, to: 70, time: 0.3, type: 'sine', level: 0.35 }); s.burst({ freq: 500, to: 180, time: 0.25, level: 0.3, q: 3 }); },
  bubble: (s) => { s.tone({ from: 380, to: 980, time: 0.25, level: 0.28 }); s.tone({ from: 600, to: 1500, time: 0.2, level: 0.12, delay: 0.08 }); },
  pop: (s) => { s.tone({ from: 1500, to: 300, time: 0.08, level: 0.4 }); s.burst({ freq: 3000, time: 0.06, level: 0.3 }); },
  spin: (s) => { for (let i = 0; i < 4; i++) s.tone({ from: 1000 - i * 160, to: 600 - i * 110, time: 0.17, type: 'triangle', level: 0.2, delay: i * 0.13 }); },
  fall: (s) => s.tone({ from: 1100, to: 190, time: 0.75, type: 'sine', level: 0.22 }),
  back: (s) => chime(s, [72, 79], 0.07, { time: 0.2 }),
  lap: (s) => chime(s, [79, 84, 91], 0.09, { level: 0.28 }),
  finalLap: (s) => chime(s, [79, 79, 84, 88, 91], 0.09, { level: 0.28 }),
  win: (s) => chime(s, [72, 76, 79, 84, 79, 84, 88], 0.12, { time: 0.5, level: 0.3 }),
  lose: (s) => chime(s, [72, 71, 69, 67], 0.18, { time: 0.4, level: 0.22 }),
  unlock: (s) => chime(s, [84, 88, 91, 96], 0.07, { time: 0.6 }),
};

// An original little tune: toy piano, plucked bass, shaker and wood block.
// 16 bars of 8 steps. It is played a moment ahead, so it never stutters.
const CHORDS = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [60, 64, 67], [64, 67, 71], [65, 69, 72], [67, 71, 74],
  [57, 60, 64], [64, 67, 71], [65, 69, 72], [60, 64, 67], [62, 65, 69], [67, 71, 74], [60, 64, 67], [67, 71, 74]];
const MELODY = [
  '7.4.7.9.', '7.4.0...', '9.9.79..', '7...2.4.', '7.4.7.9.', 'b.9.7...', '9.7.5.4.', '2...7...',
  '0.4.9.7.', '4.7.b...', '9.b.c.9.', '7...4...', '5.9.5.2.', '7.b.9.7.', 'c...7.4.', '7.7.7...'];

class Tune {
  constructor(sound) {
    this.sound = sound;
    this.step = 0;
    this.speed = 1;
    this.playing = false;
    this.next = 0;
    setInterval(() => this.#schedule(), 60);
  }

  play(fast = false) {
    this.speed = fast ? 1.14 : 1;
    if (!this.playing) { this.playing = true; this.step = 0; this.next = this.sound.ctx.currentTime + 0.1; }
  }

  stop() { this.playing = false; }

  #schedule() {
    const { ctx } = this.sound;
    if (!this.playing || ctx.state !== 'running') return;
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.2) {
      this.#beat(this.step, this.next - ctx.currentTime);
      this.next += 0.176 / this.speed * (this.step % 2 ? 0.88 : 1.12);
      this.step = (this.step + 1) % 256;
    }
  }

  #beat(step, delay) {
    const s = this.sound, bus = s.music, bar = Math.floor(step / 8) % 16, i = step % 8, chord = CHORDS[bar];
    const pluck = (n, level, time, type = 'triangle') => s.tone({ from: note(n), time, type, level, delay, bus });
    if (i === 0 || i === 5) pluck(chord[0] - 24, 0.42, 0.32);
    if (i === 3) pluck(chord[2] - 24, 0.3, 0.25);
    if (i === 2 || i === 6) for (const n of chord) pluck(n, 0.09, 0.16);
    const m = MELODY[bar][i];
    // The second time round the tune plays an octave higher with a sparkle.
    const high = step >= 128 ? 12 : 0;
    if (m !== '.') {
      const n = 72 + parseInt(m, 16) + high;
      pluck(n, 0.22, 0.42, 'sine');
      pluck(n + 12, 0.07, 0.18, 'triangle');
      pluck(n + 19, 0.03, 0.08, 'square');
    }
    if (step % 2 === 0 || i === 7) this.#tap(6500, 0.035, delay, i % 4 === 2 ? 0.16 : 0.07);
    if (i === 4) this.#tap(1500, 0.05, delay, 0.16);
  }

  #tap(freq, time, delay, level) {
    const { ctx, noise, music } = this.sound, t = ctx.currentTime + delay, b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    b.buffer = noise;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.5;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    b.connect(f).connect(g).connect(music);
    b.start(t, Math.random() * 0.5, time + 0.02);
  }
}
