import { Vector3 } from 'three';
import { World } from './physics/world.js';
import { Car } from './physics/car.js';
import { addToWorld, resolveItem } from './physics/shapes.js';
import { ROOM } from './room/room.js';
import { Track } from './track/track.js';
import { barrierItems } from './track/barriers.js';
import { DIFFICULTIES, LINEUP, PLAYER } from './race/difficulty.js';
import { carById } from './race/cars.js';
import { Racer } from './race/racer.js';
import { PowerUps } from './race/powerups.js';
import { driveComputer } from './race/ai.js';

export const STEP = 1 / 120;
const COUNTDOWN = 3;

// The whole race without any graphics, so tests can run it directly.
export class Race {
  // rivals: how many computer cars. random: replaceable so tests can repeat.
  constructor(trackData, { difficulty = 'normal', rivals = LINEUP.length, random = Math.random, countdown = COUNTDOWN, car = 'windup', trial = null } = {}) {
    // trial: the Ghost of a time trial, which has no rivals, power-ups or finish.
    this.trial = trial;
    if (trial) { rivals = 0; trackData = { ...trackData, pickups: [] }; }
    this.random = random;
    this.countdownLength = countdown;
    this.world = new World();
    this.roomItems = ROOM.map(resolveItem);
    this.trackItems = trackData.items.map(resolveItem);
    addToWorld(this.world, this.roomItems);
    addToWorld(this.world, this.trackItems);
    for (const p of trackData.patches ?? []) this.world.addPatch(p);
    this.track = new Track(trackData, this.world);
    this.laps = trial ? Infinity : trackData.laps;
    this.barriers = barrierItems(this.track).map(resolveItem);
    addToWorld(this.world, this.barriers);
    this.danger = trackData.danger ? this.#makeDanger(trackData.danger) : null;
    // Things computer cars steer around.
    this.hazards = (trackData.patches ?? []).map((p) => ({ ...this.track.locate(new Vector3(p.x, p.y, p.z)), r: Math.min(p.rx, p.rz) }));
    for (const it of this.roomItems) {
      if (it.name !== 'sock') continue;
      const at = this.track.locate(new Vector3(...it.pos)), p = this.track.sampleAt(at.s).pos;
      if (Math.abs(at.lat) < 4 && Math.abs(p.y - it.pos[1]) < 2) this.hazards.push({ ...at, r: 1.6 });
    }

    this.events = [];
    this.setDifficulty(difficulty);
    this.time = 0;
    this.state = 'countdown';
    this.racers = LINEUP.slice(0, rivals).map((r, slot) => new Racer(this, { ...r, slot }));
    this.player = new Racer(this, { ...PLAYER, color: carById(car).color, model: car, isPlayer: true, slot: rivals });
    this.racers.push(this.player);
    this.powerups = new PowerUps(this);
    this.autoReturn = true;
    this.restart();
  }

  get car() { return this.player.car; }
  get progress() { return this.player.progress; }

  setDifficulty(name) {
    this.difficulty = DIFFICULTIES[name] ? name : 'normal';
    this.level = DIFFICULTIES[this.difficulty];
  }

  // Things that happened this step, for messages and effects.
  emit(type, racer, detail) { this.events.push({ type, racer, detail }); }

  #makeDanger(d) {
    const from = new Vector3(...d.from), to = new Vector3(...d.to);
    from.y += d.radius;
    to.y += d.radius;
    const at = this.track.locate(from.clone().lerp(to, 0.5));
    return { ball: this.world.addBall({ pos: from.toArray(), radius: d.radius, name: 'danger' }), from, to, seconds: d.seconds, roll: 0, s: at.s };
  }

  #dangerAt(time) { return 0.5 - 0.5 * Math.cos(time * Math.PI * 2 / this.danger.seconds); }

  dangerLateral(time) {
    const { from, to, s } = this.danger;
    return this.track.lateral(_v.lerpVectors(from, to, this.#dangerAt(time)), this.track.sampleAt(s));
  }

  #moveDanger(dt) {
    const d = this.danger;
    if (!d) return;
    const w = Math.PI * 2 / d.seconds, before = this.#dangerAt(this.time - dt);
    d.ball.c.lerpVectors(d.from, d.to, this.#dangerAt(this.time));
    d.ball.vel.subVectors(d.to, d.from).multiplyScalar(0.5 * w * Math.sin(this.time * w));
    if (dt) d.roll += (this.#dangerAt(this.time) - before) * d.from.distanceTo(d.to) / d.ball.r;
  }

  restart() {
    const countdown = this.countdownLength;
    this.time = 0;
    this.countdown = countdown;
    this.raceTime = 0;
    this.state = countdown > 0 ? 'countdown' : 'racing';
    this.events.length = 0;
    this.powerups.reset();
    this.trial?.reset();
    for (const r of this.racers) r.reset();
    this.#rank();
    this.#moveDanger(0);
  }

  step(dt = STEP) {
    this.time += dt;
    this.events.length = 0;
    if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) { this.state = 'racing'; this.emit('go'); }
    } else {
      this.raceTime += dt;
    }
    this.#moveDanger(dt);

    for (const r of this.racers) {
      // The player's car drives itself after the finish line.
      if (!r.isPlayer || r.finishTime !== null) driveComputer(r, this, dt);
      if (this.state === 'countdown') Object.assign(r.car.input, { throttle: 0, brake: 0, steer: 0, drift: false, boost: false });
      r.step(dt);
      if (this.state === 'countdown') r.hold();
    }
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i], b = this.racers[j];
        if (a.ghost > 0 || b.ghost > 0) continue;
        const force = Car.bump(a.car, b.car);
        if (force > 2.5) this.emit('bump', a.isPlayer ? a : b, force);
      }
    }
    if (this.state !== 'countdown') this.powerups.step(dt);

    for (const r of this.racers) {
      if (r.isPlayer && !this.autoReturn) continue;
      const lap = r.progress.lap;
      r.follow(dt);
      if (this.trial && this.trial.step(r, dt, r.progress.lap !== lap)) this.emit('best', r, this.trial.best);
      if (r.progress.lap === lap || r.finishTime !== null) continue;
      if (r.progress.lap > this.laps) {
        r.finishTime = this.raceTime;
        this.emit('finish', r);
        if (r.isPlayer) this.state = 'finished';
      } else if (r.progress.lap > 1) {
        this.emit('lap', r, r.progress.lap);
      }
    }
    this.#rank();
  }

  #rank() {
    this.standings = [...this.racers].sort((a, b) => {
      if (a.finishTime !== null || b.finishTime !== null) return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
      return b.progress.total - a.progress.total;
    });
    this.standings.forEach((r, i) => { r.place = i + 1; });
  }
}

const _v = new Vector3();
