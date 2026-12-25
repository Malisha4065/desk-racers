import { Quaternion, Vector3 } from 'three';

const RATE = 1 / 15; // Seconds between saved positions.
const SIZE = 6; // Numbers per position: x, y, z and the turn (x, y, z of a quaternion).
const _q = new Quaternion(), _a = new Vector3(), _b = new Vector3(), _qb = new Quaternion();
const round = (v, k) => Math.round(v * k) / k;

// Records each lap of a time trial and plays back the best one.
export class Ghost {
  constructor(saved) {
    this.best = saved && Array.isArray(saved.path) && saved.path.length >= SIZE * 2 && saved.path.every(Number.isFinite) && saved.time > 0 ? saved : null;
    this.reset();
  }

  reset() {
    this.path = [];
    this.wait = 0;
    this.recording = false;
  }

  // Call every step. Returns true when a new best lap was just finished.
  step(racer, dt, crossed) {
    let better = false;
    const { progress } = racer;
    if (crossed) {
      if (this.recording && progress.lastLap && (!this.best || progress.lastLap < this.best.time)) {
        this.#add(racer.car);
        this.best = { time: round(progress.lastLap, 1000), car: racer.model, path: this.path };
        better = true;
      }
      this.path = [];
      this.wait = 0;
      this.recording = true;
    }
    if (this.recording) {
      this.wait -= dt;
      if (this.wait <= 0) { this.wait += RATE; this.#add(racer.car); }
    }
    return better;
  }

  #add({ pos, quat }) {
    const s = quat.w < 0 ? -1 : 1;
    this.path.push(round(pos.x, 100), round(pos.y, 100), round(pos.z, 100), round(quat.x * s, 1000), round(quat.y * s, 1000), round(quat.z * s, 1000));
  }

  // Where the best lap was after this many seconds. False when there is none.
  at(time, pos, quat) {
    if (!this.best || time < 0) return false;
    const { path } = this.best, last = path.length / SIZE - 1;
    const f = time / RATE, i = Math.floor(f);
    if (i >= last) return false;
    const read = (k, p, q) => {
      const o = k * SIZE;
      p.set(path[o], path[o + 1], path[o + 2]);
      q.set(path[o + 3], path[o + 4], path[o + 5], Math.sqrt(Math.max(0, 1 - path[o + 3] ** 2 - path[o + 4] ** 2 - path[o + 5] ** 2)));
    };
    read(i, _a, _q);
    read(i + 1, _b, _qb);
    pos.lerpVectors(_a, _b, f - i);
    quat.slerpQuaternions(_q, _qb, f - i);
    return true;
  }
}
