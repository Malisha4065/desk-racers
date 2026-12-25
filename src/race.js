import { Vector3 } from 'three';
import { World } from './physics/world.js';
import { Car } from './physics/car.js';
import { addToWorld, resolveItem } from './physics/shapes.js';
import { ROOM } from './room/room.js';
import { Progress, Track } from './track/track.js';
import { barrierItems } from './track/barriers.js';

export const STEP = 1 / 120;
const FALL_WAIT = 0.65; // Time to watch the fall before the car comes back.
const SPAWN_LIFT = 0.9;

// The whole simulation without any graphics, so tests can run it directly.
export class Race {
  constructor(trackData) {
    this.world = new World();
    this.roomItems = ROOM.map(resolveItem);
    this.trackItems = trackData.items.map(resolveItem);
    addToWorld(this.world, this.roomItems);
    addToWorld(this.world, this.trackItems);
    for (const p of trackData.patches ?? []) this.world.addPatch(p);
    this.track = new Track(trackData, this.world);
    this.barriers = barrierItems(this.track).map(resolveItem);
    addToWorld(this.world, this.barriers);
    this.danger = trackData.danger ? this.#makeDanger(trackData.danger) : null;
    this.car = new Car(this.world);
    this.progress = new Progress(this.track);
    this.autoReturn = true;
    this.restart();
  }

  #makeDanger(d) {
    const from = new Vector3(...d.from), to = new Vector3(...d.to);
    from.y += d.radius;
    to.y += d.radius;
    return { ball: this.world.addBall({ pos: from.toArray(), radius: d.radius, name: 'danger' }), from, to, seconds: d.seconds, roll: 0 };
  }

  restart() {
    this.time = 0;
    this.falls = 0;
    this.fallTimer = 0;
    this.stuckTimer = 0;
    this.justReturned = false;
    this.progress.reset();
    const smp = this.track.sampleAt(this.progress.s);
    this.car.reset(smp.pos.clone().setY(smp.pos.y + 0.45), smp.tan);
    this.#moveDanger(0);
  }

  #moveDanger(dt) {
    const d = this.danger;
    if (!d) return;
    const w = Math.PI * 2 / d.seconds, k = 0.5 - 0.5 * Math.cos(this.time * w);
    const x = d.ball.c.x;
    d.ball.c.lerpVectors(d.from, d.to, k);
    d.ball.vel.subVectors(d.to, d.from).multiplyScalar(0.5 * w * Math.sin(this.time * w));
    if (dt) d.roll -= (d.ball.c.x - x) / d.ball.r;
  }

  returnToTrack() {
    const smp = this.track.respawnAt(this.progress.s - 1);
    this.car.reset(smp.pos.clone().setY(smp.pos.y + SPAWN_LIFT), smp.tan, 5);
    this.fallTimer = 0;
    this.stuckTimer = 0;
    this.falls++;
    this.justReturned = true;
  }

  step(dt = STEP) {
    this.time += dt;
    this.justReturned = false;
    this.#moveDanger(dt);
    this.car.step(dt);
    if (!this.autoReturn) return;

    const { car, progress, track } = this;
    if (this.fallTimer > 0) {
      progress.lapTime += progress.lap > 0 ? dt : 0;
      this.fallTimer += dt;
      if (this.fallTimer > FALL_WAIT) this.returnToTrack();
      return;
    }
    progress.update(car, dt);
    const p = progress.sample.pos;
    const away = Math.hypot(car.pos.x - p.x, car.pos.z - p.z);
    if (car.pos.y < p.y - track.data.fallDepth || away > 13) this.fallTimer = dt;

    // Trying to drive but going nowhere: help the player out.
    const trying = car.input.throttle > 0.3 && car.vel.length() < 1;
    this.stuckTimer = trying ? this.stuckTimer + dt : 0;
    if (this.stuckTimer > 2) this.returnToTrack();
  }
}
