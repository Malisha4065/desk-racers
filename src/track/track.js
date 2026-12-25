import { CatmullRomCurve3, Vector3 } from 'three';
import { SURFACES } from '../physics/surfaces.js';
import { makeHit } from '../physics/world.js';

const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
const _p = new Vector3();

// A track built from its data file. The centre line is stored as evenly spaced
// samples (about one per metre) and is used for the road, computer drivers,
// lap counting and returning fallen cars.
export class Track {
  constructor(data, world) {
    this.data = data;
    this.halfWidth = data.width / 2;
    const curve = new CatmullRomCurve3(data.points.map(([x, z, y]) => new Vector3(x, y, z)), true, 'centripetal');
    curve.arcLengthDivisions = 1000;
    this.length = curve.getLength();
    this.count = Math.round(this.length);
    this.step = this.length / this.count;
    this.samples = [];
    const hit = makeHit();
    // Jumps are listed as [from, to] places. Find how far along the lap they are.
    const alongAt = ([x, y, z]) => {
      let best = Infinity, at = 0;
      for (let i = 0; i < this.count; i++) {
        const d = curve.getPointAt(i / this.count).distanceToSquared(_p.set(x, y, z));
        if (d < best) { best = d; at = i; }
      }
      return at;
    };
    const jumps = (data.jumps ?? []).map(([from, to]) => [alongAt(from), alongAt(to)]);
    for (let i = 0; i < this.count; i++) {
      const u = i / this.count;
      const pos = curve.getPointAt(u);
      const s = i * this.step;
      const gap = data.gaps.some(([a, b]) => s >= a && s <= b) || jumps.some(([a, b]) => (a <= b ? i > a && i < b : i > a || i < b));
      let bouncy = false;
      // Rest the centre line on whatever solid surface is there.
      if (!gap && world.raycast(new Vector3(pos.x, pos.y + 1.6, pos.z), DOWN, 5, hit) && hit.shape.name !== 'sock') {
        pos.y = hit.point.y;
        bouncy = SURFACES[hit.surface].bounce > 0;
      }
      const tan = curve.getTangentAt(u).setY(0).normalize();
      this.samples.push({ s, pos, tan, right: tan.clone().cross(UP), gap, bouncy, curvature: 0 });
    }
    // Over a jump, a car has only fallen once it is below the landing place.
    for (let i = this.count * 2 - 1; i >= 0; i--) {
      const smp = this.samples[i % this.count], next = this.samples[(i + 1) % this.count];
      smp.floor = smp.gap ? Math.min(smp.pos.y, next.floor ?? next.pos.y) : smp.pos.y;
    }
    for (let i = 0; i < this.count; i++) {
      const a = this.samples[(i + this.count - 2) % this.count].tan, b = this.samples[(i + 2) % this.count].tan;
      // Positive when the road bends right.
      this.samples[i].curvature = Math.atan2(b.x * a.z - b.z * a.x, a.dot(b)) / (4 * this.step) * -1;
    }
  }

  wrap(s) {
    return ((s % this.length) + this.length) % this.length;
  }

  sampleAt(s) {
    return this.samples[Math.floor(this.wrap(s) / this.step) % this.count];
  }

  pointAt(s, out) {
    const f = this.wrap(s) / this.step, i = Math.floor(f) % this.count;
    return out.lerpVectors(this.samples[i].pos, this.samples[(i + 1) % this.count].pos, f - Math.floor(f));
  }

  // Closest sample to a position, searched only near the last known distance so
  // that neighbouring lanes are not confused with each other.
  nearest(pos, lastS, back = 15, ahead = 50) {
    const i0 = Math.floor((lastS - back) / this.step), i1 = Math.ceil((lastS + ahead) / this.step);
    let best = Infinity, at = 0;
    for (let i = i0; i <= i1; i++) {
      const p = this.samples[((i % this.count) + this.count) % this.count].pos;
      const dx = p.x - pos.x, dy = (p.y - pos.y) * 0.5, dz = p.z - pos.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; at = i; }
    }
    return this.samples[((at % this.count) + this.count) % this.count];
  }

  // Distance along the track and offset to the right for any position.
  locate(pos) {
    let best = Infinity, at = this.samples[0];
    for (const smp of this.samples) {
      const d = smp.pos.distanceToSquared(pos);
      if (d < best) { best = d; at = smp; }
    }
    return { s: at.s, lat: this.lateral(pos, at) };
  }

  lateral(pos, smp) {
    return (pos.x - smp.pos.x) * smp.right.x + (pos.z - smp.pos.z) * smp.right.z;
  }

  // Metres from a forward to b, from minus half a lap to plus half a lap.
  ahead(a, b) {
    const d = this.wrap(b - a);
    return d > this.length / 2 ? d - this.length : d;
  }

  // A safe place to put a car back on the road, at or a little before s.
  respawnAt(s) {
    let i = Math.floor(this.wrap(s) / this.step);
    for (let n = 0; n < this.count; n++, i--) {
      const get = (k) => this.samples[(((i + k) % this.count) + this.count) % this.count];
      // Room for a run-up before any jump, and no sudden step in the road.
      let ok = true;
      for (let k = 0; k <= 12 && ok; k++) ok = !get(k).gap && (k > 6 || Math.abs(get(k + 1).pos.y - get(k).pos.y) < 0.45);
      if (ok) return get(0);
    }
    return this.samples[0];
  }
}

// Follows one car around the track: distance, laps, lap times and direction.
export class Progress {
  constructor(track) {
    this.track = track;
    this.bestLap = null;
    this.reset();
  }

  // start: metres from the start line (negative is behind it).
  reset(start = -2) {
    this.s = this.track.wrap(start);
    this.sample = this.track.sampleAt(this.s);
    // Total distance driven, counted from the start line.
    this.total = start;
    this.furthest = start;
    this.lap = 0;
    this.lapTime = 0;
    this.lastLap = null;
    this.wrongWay = 0;
  }

  update(car, dt) {
    const L = this.track.length;
    // How far ahead the lap position may jump: far only where a shortcut is allowed.
    const { data } = this.track;
    const cut = data.shortcuts?.find((c) => this.s >= c.from && this.s <= c.to);
    const smp = this.track.nearest(car.pos, this.s, 15, cut?.ahead ?? data.ahead ?? 50);
    let ds = smp.s - this.s;
    if (ds > L / 2) ds -= L;
    if (ds < -L / 2) ds += L;
    this.s = smp.s;
    this.total += ds;
    this.sample = smp;
    if (this.lap > 0) this.lapTime += dt;
    // Only new ground counts, so driving back and forth over the line does not.
    if (this.total > this.furthest) {
      this.furthest = this.total;
      const lap = Math.floor(this.total / L) + 1;
      if (lap > this.lap) {
        if (this.lap > 0) {
          this.lastLap = this.lapTime;
          if (this.bestLap === null || this.lapTime < this.bestLap) this.bestLap = this.lapTime;
        }
        this.lap = lap;
        this.lapTime = 0;
      }
    }
    const along = car.vel.x * smp.tan.x + car.vel.z * smp.tan.z;
    this.wrongWay = along < -3 ? this.wrongWay + dt : 0;
  }
}
