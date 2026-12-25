import { Quaternion, Vector3 } from 'three';

// Simple invisible collision shapes: rotated boxes, upright cylinders and
// moving balls. A flat grid over the floor plan keeps lookups cheap.

const CELL = 5;
const key = (i, j) => i * 4096 + j;

const _o = new Vector3();
const _d = new Vector3();
const _p = new Vector3();

export class World {
  constructor() {
    this.shapes = [];
    this.balls = [];
    this.patches = [];
    this.grid = new Map();
    this.stamp = 0;
  }

  addBox({ pos, size, quat = new Quaternion(), surface = 'wood', name = '' }) {
    const h = new Vector3(size[0] / 2, size[1] / 2, size[2] / 2);
    const q = quat.clone();
    const c = new Vector3(...pos);
    const ext = new Vector3();
    for (const [ax, len] of [[new Vector3(1, 0, 0), h.x], [new Vector3(0, 1, 0), h.y], [new Vector3(0, 0, 1), h.z]]) {
      ax.applyQuaternion(q);
      ext.x += Math.abs(ax.x) * len;
      ext.y += Math.abs(ax.y) * len;
      ext.z += Math.abs(ax.z) * len;
    }
    return this.#insert({ type: 'box', c, q, qi: q.clone().invert(), h, ext, surface, name, stamp: 0 });
  }

  addCylinder({ pos, radius, height, surface = 'plastic', name = '' }) {
    const c = new Vector3(...pos);
    const ext = new Vector3(radius, height / 2, radius);
    return this.#insert({ type: 'cyl', c, r: radius, hh: height / 2, ext, surface, name, stamp: 0 });
  }

  // A moving ball. Whoever owns it updates c and vel each physics step.
  addBall({ pos, radius, name = '' }) {
    const ball = { type: 'ball', c: new Vector3(...pos), vel: new Vector3(), r: radius, name };
    this.balls.push(ball);
    return ball;
  }

  // A flat ellipse that changes the surface below it, such as spilled juice.
  addPatch({ x, z, y, rx, rz, surface }) {
    this.patches.push({ x, z, y, rx, rz, surface });
  }

  surfaceAt(point, surface) {
    for (const p of this.patches) {
      const dx = (point.x - p.x) / p.rx;
      const dz = (point.z - p.z) / p.rz;
      if (Math.abs(point.y - p.y) < 0.3 && dx * dx + dz * dz < 1) return p.surface;
    }
    return surface;
  }

  #insert(s) {
    this.shapes.push(s);
    const i0 = Math.floor((s.c.x - s.ext.x) / CELL), i1 = Math.floor((s.c.x + s.ext.x) / CELL);
    const j0 = Math.floor((s.c.z - s.ext.z) / CELL), j1 = Math.floor((s.c.z + s.ext.z) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = key(i, j);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(s);
      }
    }
    return s;
  }

  // Calls fn once for every shape whose grid cells touch the given area.
  #near(x0, x1, z0, z1, fn) {
    const stamp = ++this.stamp;
    const i1 = Math.floor(x1 / CELL), j1 = Math.floor(z1 / CELL);
    for (let i = Math.floor(x0 / CELL); i <= i1; i++) {
      for (let j = Math.floor(z0 / CELL); j <= j1; j++) {
        const list = this.grid.get(key(i, j));
        if (!list) continue;
        for (const s of list) {
          if (s.stamp === stamp) continue;
          s.stamp = stamp;
          fn(s);
        }
      }
    }
  }

  // Finds the nearest hit along a ray. dir must have length 1.
  // Returns true and fills out = { dist, point, normal, surface, shape }.
  raycast(origin, dir, maxDist, out) {
    out.dist = maxDist;
    out.shape = null;
    const ex = origin.x + dir.x * maxDist, ez = origin.z + dir.z * maxDist;
    this.#near(Math.min(origin.x, ex), Math.max(origin.x, ex), Math.min(origin.z, ez), Math.max(origin.z, ez), (s) => {
      if (s.type === 'box') rayBox(s, origin, dir, out);
      else rayCylinder(s, origin, dir, out);
    });
    if (!out.shape) return false;
    out.point.copy(dir).multiplyScalar(out.dist).add(origin);
    out.surface = this.surfaceAt(out.point, out.shape.surface);
    return true;
  }

  // Calls onHit(normal, depth, shape) for every shape overlapping a sphere.
  sphereContacts(center, r, onHit) {
    this.#near(center.x - r, center.x + r, center.z - r, center.z + r, (s) => {
      if (Math.abs(center.y - s.c.y) > s.ext.y + r) return;
      const depth = s.type === 'box' ? sphereBox(s, center, r) : sphereCylinder(s, center, r);
      if (depth > 0) onHit(_n, depth, s);
    });
    for (const b of this.balls) {
      _n.subVectors(center, b.c);
      const d = _n.length();
      if (d < r + b.r && d > 1e-5) onHit(_n.divideScalar(d), r + b.r - d, b);
    }
  }
}

export const makeHit = () => ({ dist: 0, point: new Vector3(), normal: new Vector3(), surface: 'wood', shape: null });

const _n = new Vector3();

function rayBox(s, origin, dir, out) {
  _o.subVectors(origin, s.c).applyQuaternion(s.qi);
  _d.copy(dir).applyQuaternion(s.qi);
  let tmin = -Infinity, tmax = Infinity, axis = 0, sign = 1;
  for (let a = 0; a < 3; a++) {
    const o = _o.getComponent(a), d = _d.getComponent(a), h = s.h.getComponent(a);
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > h) return;
      continue;
    }
    let t0 = (-h - o) / d, t1 = (h - o) / d, sg = -1;
    if (t0 > t1) { [t0, t1] = [t1, t0]; sg = 1; }
    if (t0 > tmin) { tmin = t0; axis = a; sign = sg; }
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return;
  }
  if (tmin < 0 || tmin >= out.dist) return;
  out.dist = tmin;
  out.shape = s;
  out.normal.set(0, 0, 0).setComponent(axis, sign).applyQuaternion(s.q);
}

function rayCylinder(s, origin, dir, out) {
  _o.subVectors(origin, s.c);
  // Flat caps
  if (Math.abs(dir.y) > 1e-9) {
    const side = dir.y < 0 ? 1 : -1;
    const t = (side * s.hh - _o.y) / dir.y;
    if (t >= 0 && t < out.dist) {
      const x = _o.x + dir.x * t, z = _o.z + dir.z * t;
      if (x * x + z * z <= s.r * s.r) {
        out.dist = t; out.shape = s; out.normal.set(0, side, 0);
        return;
      }
    }
  }
  // Curved side
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-9) return;
  const b = _o.x * dir.x + _o.z * dir.z;
  const disc = b * b - a * (_o.x * _o.x + _o.z * _o.z - s.r * s.r);
  if (disc < 0) return;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t >= out.dist || Math.abs(_o.y + dir.y * t) > s.hh) return;
  out.dist = t; out.shape = s;
  out.normal.set((_o.x + dir.x * t) / s.r, 0, (_o.z + dir.z * t) / s.r);
}

function sphereBox(s, center, r) {
  _o.subVectors(center, s.c).applyQuaternion(s.qi);
  _p.copy(_o);
  _p.x = Math.max(-s.h.x, Math.min(s.h.x, _p.x));
  _p.y = Math.max(-s.h.y, Math.min(s.h.y, _p.y));
  _p.z = Math.max(-s.h.z, Math.min(s.h.z, _p.z));
  _n.subVectors(_o, _p);
  const d2 = _n.lengthSq();
  if (d2 > r * r) return 0;
  if (d2 > 1e-10) {
    const d = Math.sqrt(d2);
    _n.divideScalar(d).applyQuaternion(s.q);
    return r - d;
  }
  // Centre is inside the box: leave through the nearest face.
  let best = Infinity, axis = 1, sign = 1;
  for (let a = 0; a < 3; a++) {
    const o = _o.getComponent(a);
    const gap = s.h.getComponent(a) - Math.abs(o);
    if (gap < best) { best = gap; axis = a; sign = o < 0 ? -1 : 1; }
  }
  _n.set(0, 0, 0).setComponent(axis, sign).applyQuaternion(s.q);
  return best + r;
}

function sphereCylinder(s, center, r) {
  _o.subVectors(center, s.c);
  const d = Math.hypot(_o.x, _o.z);
  const inside = d < s.r, level = Math.abs(_o.y) < s.hh;
  if (inside && level) {
    const side = s.r - d, cap = s.hh - Math.abs(_o.y);
    if (cap < side || d < 1e-5) { _n.set(0, Math.sign(_o.y) || 1, 0); return cap + r; }
    _n.set(_o.x / d, 0, _o.z / d);
    return side + r;
  }
  const k = inside || d < 1e-5 ? 1 : s.r / d;
  _p.set(_o.x * k, Math.max(-s.hh, Math.min(s.hh, _o.y)), _o.z * k);
  _n.subVectors(_o, _p);
  const len = _n.length();
  if (len >= r || len < 1e-6) return 0;
  _n.divideScalar(len);
  return r - len;
}
