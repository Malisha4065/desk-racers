import { Vector3 } from 'three';
import { Car } from '../physics/car.js';
import { carById, tuningFor } from './cars.js';
import { Progress } from '../track/track.js';

const FALL_WAIT = 0.65; // Time to watch the fall before the car comes back.
const SPAWN_LIFT = 0.9;
const BIG_JUMP = 0.45; // Shorter hops do not fill the boost meter.

// One competitor: a car plus its laps, boost meter, power-up and mishaps.
export class Racer {
  constructor(race, { name, color, model = 'windup', isPlayer = false, slot }) {
    this.anchor = new Vector3(); // Where the car last got moving, to notice when it is stuck.
    Object.assign(this, { race, name, color, model, isPlayer, slot });
    // Computer cars look different but all drive like the first car.
    const kind = carById(isPlayer ? model : 'windup');
    this.car = new Car(race.world, tuningFor(kind));
    this.car.mass = kind.mass;
    this.progress = new Progress(race.track);
    this.reset();
  }

  reset() {
    const { track } = this.race;
    // Two staggered columns behind the start line.
    const back = -1.8 - Math.floor(this.slot / 2) * 2.5 - (this.slot % 2) * 0.9;
    this.progress.reset(back);
    const smp = track.sampleAt(this.progress.s);
    const pos = smp.pos.clone().addScaledVector(smp.right, this.slot % 2 ? 1.3 : -1.3);
    this.car.reset(pos.setY(pos.y + 0.45), smp.tan);
    this.grid = { x: pos.x, z: pos.z };
    this.car.pace = 1;
    this.boost = 0;
    this.item = null;
    this.itemWait = 0;
    this.shield = 0;
    this.safe = 0; // Cannot be hit again until this runs out.
    this.ghost = 0; // Passes through other cars just after coming back.
    this.falls = 0;
    this.fallTimer = 0;
    this.stuckTimer = 0;
    this.finishTime = null;
    this.place = this.slot + 1;
    this.lane = 0;
    this.laneGoal = 0;
    this.think = 0;
  }

  get lateral() { return this.race.track.lateral(this.car.pos, this.progress.sample); }

  // Knocked by a power-up. Returns false if it had no effect.
  hit(seconds) {
    if (this.safe > 0 || this.fallTimer > 0) return false;
    if (this.shield > 0) {
      this.shield = 0;
      this.safe = 0.8;
      this.race.emit('pop', this);
      return false;
    }
    this.car.spin = seconds;
    this.car.driftDir = 0;
    this.car.boosting = false;
    this.safe = seconds + 1.4;
    this.race.emit('spin', this);
    return true;
  }

  returnToTrack() {
    const smp = this.race.track.respawnAt(this.progress.s - 1);
    this.car.reset(smp.pos.clone().setY(smp.pos.y + SPAWN_LIFT), smp.tan, 5);
    // Move the lap position back with the car, or it could count as fallen again.
    this.progress.total += this.race.track.ahead(this.progress.s, smp.s);
    this.progress.s = smp.s;
    this.progress.sample = smp;
    this.fallTimer = 0;
    this.stuckTimer = 0;
    this.anchor.copy(this.car.pos);
    this.ghost = 1.2;
    this.safe = 1.5;
    this.falls++;
    this.race.emit('returned', this);
  }

  // Keeps the car on its starting place, even when the start is on a slope.
  hold() {
    const { pos, vel } = this.car;
    pos.x = this.grid.x;
    pos.z = this.grid.z;
    vel.x = vel.z = 0;
  }

  step(dt) {
    const { car } = this;
    this.shield = Math.max(0, this.shield - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.ghost = Math.max(0, this.ghost - dt);
    this.#updateBoost(dt);
    car.step(dt);
    if (car.lastAir > BIG_JUMP) this.boost = Math.min(1, this.boost + car.lastAir * car.tuning.boostFillJump);
  }

  #updateBoost(dt) {
    const { car } = this, t = car.tuning;
    if (car.driftDir && car.grounded) this.boost = Math.min(1, this.boost + t.boostFillDrift * dt);
    // A small charge is needed to start, but it can then run to empty.
    const want = car.input.boost && !car.spin && this.fallTimer === 0;
    car.boosting = want && (car.boosting ? this.boost > 0 : this.boost > 0.08);
    if (car.boosting && car.grounded) this.boost = Math.max(0, this.boost - t.boostUse * dt);
  }

  // Laps, falling off and getting stuck.
  follow(dt) {
    const { car, progress, race } = this, { track } = race;
    if (this.fallTimer > 0) {
      progress.lapTime += progress.lap > 0 ? dt : 0;
      this.fallTimer += dt;
      if (this.fallTimer > FALL_WAIT) this.returnToTrack();
      return;
    }
    progress.update(car, dt);
    const p = progress.sample.pos;
    const away = Math.hypot(car.pos.x - p.x, car.pos.z - p.z);
    if (car.pos.y < progress.sample.floor - track.data.fallDepth || away > 13) this.fallTimer = dt;

    // Trying to drive but going nowhere: help out.
    const trying = race.state !== 'countdown' && car.input.throttle > 0.3;
    if (!trying || car.pos.distanceToSquared(this.anchor) > 4) {
      this.anchor.copy(car.pos);
      this.stuckTimer = 0;
    } else this.stuckTimer += dt;
    if (this.stuckTimer > 2) this.returnToTrack();
  }
}
