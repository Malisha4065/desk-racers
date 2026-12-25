import { Matrix4, Quaternion, Vector3 } from 'three';
import { makeHit } from './world.js';
import { SURFACES } from './surfaces.js';

// Everything here can be changed live with the F2 sliders.
export const CAR_TUNING = {
  topSpeed: 18,
  acceleration: 15,
  braking: 30,
  steering: 2.5,
  highSpeedSteering: 0.72,
  grip: 6.5,
  driftGrip: 2.3,
  driftTurn: 1.95,
  driftControl: 1.25,
  driftHop: 2,
  gravity: 17,
  airControl: 0.55,
  springStrength: 260,
  springDamping: 17,
  wallBounce: 0.35,
  boostSpeed: 1.42,
  boostPower: 2.4,
  boostFillDrift: 0.36,
  boostFillJump: 0.4,
  boostUse: 0.5,
};

export const WHEELS = [
  { x: 0.36, z: 0.46, front: true },
  { x: -0.36, z: 0.46, front: true },
  { x: 0.36, z: -0.46, front: false },
  { x: -0.36, z: -0.46, front: false },
];
export const WHEEL_RADIUS = 0.24;
const REST = 0.42; // Height of the car's centre above the ground.
const RAY_UP = 0.35; // Wheel rays start this far above the centre.
const TRAVEL = 0.12; // How far wheels can hang down before leaving the ground.
const BODY = [0.4, -0.4]; // Two body spheres along the car.
const BODY_R = 0.36;
const BODY_Y = 0.12;
const CAR_R = 0.42; // Slightly wider when touching other cars.

const Y_UP = new Vector3(0, 1, 0);
const _side = new Vector3(), _n = new Vector3(), _origin = new Vector3(), _down = new Vector3();
const _a = new Vector3(), _b = new Vector3(), _m = new Matrix4(), _q = new Quaternion();
const _hit = makeHit();
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

// Forgiving arcade car. +Z is forward. Movement is a point sliding on four
// springs. Turning is set directly, so the car can never flip over.
export class Car {
  constructor(world, tuning = CAR_TUNING) {
    this.world = world;
    this.tuning = tuning;
    this.pos = new Vector3();
    this.vel = new Vector3();
    this.fwd = new Vector3(0, 0, 1);
    this.up = new Vector3(0, 1, 0);
    this.quat = new Quaternion();
    this.prevPos = new Vector3();
    this.prevQuat = new Quaternion();
    this.pace = 1; // Top speed multiplier, used for computer cars.
    this.mass = 1;
    this.wheelDrop = [REST, REST, REST, REST];
    this.input = { throttle: 0, brake: 0, steer: 0, drift: false };
    this.reset(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  }

  reset(pos, fwd, speed = 0) {
    this.pos.copy(pos);
    this.fwd.copy(fwd).setY(0).normalize();
    this.up.copy(Y_UP);
    this.vel.copy(this.fwd).multiplyScalar(speed);
    this.steer = 0;
    this.grounded = false;
    this.wheelsDown = 0;
    this.airTime = 0;
    this.driftDir = 0;
    this.driftTime = 0;
    this.driftHeld = false;
    this.gripNow = this.tuning.grip;
    this.surface = 'wood';
    this.lastAir = 0; // Length of the jump that ended this step, in seconds.
    this.boosting = false;
    this.sticky = false; // Standing in glue.
    this.spin = 0; // Seconds left of spinning out.
    this.landing = 0; // Speed of a landing this step, for effects.
    this.impact = 0; // Speed of a wall hit this step, for effects.
    this.#updateQuat();
    this.prevPos.copy(this.pos);
    this.prevQuat.copy(this.quat);
  }

  get speed() { return this.vel.dot(this.fwd); }

  #updateQuat() {
    _side.crossVectors(this.up, this.fwd).normalize();
    this.fwd.crossVectors(_side, this.up).normalize();
    this.quat.setFromRotationMatrix(_m.makeBasis(_side, this.up, this.fwd));
  }

  step(dt) {
    const t = this.tuning, input = this.input;
    this.prevPos.copy(this.pos);
    this.prevQuat.copy(this.quat);
    this.landing = 0;
    this.impact = 0;
    this.lastAir = 0;
    this.spin = Math.max(0, this.spin - dt);

    this.vel.y -= t.gravity * dt;
    this.#suspension(dt);

    const surf = SURFACES[this.sticky ? 'juice' : this.surface];
    const steer = this.spin ? 0 : input.steer;
    this.steer += (steer - this.steer) * damp(9, dt);
    const speed = this.speed;

    this.#updateDrift(speed, dt);

    // Turning
    let yaw;
    const reversing = speed < -0.5 ? -1 : 1;
    if (this.driftDir) {
      yaw = this.driftDir * t.driftTurn + this.steer * t.driftControl;
    } else {
      const fast = Math.min(1, Math.abs(speed) / t.topSpeed);
      const slow = Math.min(1, Math.abs(speed) / 5);
      yaw = this.steer * t.steering * slow * (1 + (t.highSpeedSteering - 1) * fast) * reversing;
    }
    if (!this.grounded) yaw *= t.airControl;
    this.fwd.applyQuaternion(_q.setFromAxisAngle(this.up, -yaw * dt));
    this.#updateQuat();

    if (this.grounded) this.#drive(surf, speed, dt);

    this.pos.addScaledVector(this.vel, dt);
    this.#collide();
  }

  #suspension(dt) {
    const t = this.tuning;
    _down.copy(this.up).negate();
    _n.set(0, 0, 0);
    let count = 0, push = 0, bounce = 0, middle = null;
    for (let i = 0; i < 4; i++) {
      const w = WHEELS[i];
      _origin.set(w.x, RAY_UP, w.z).applyQuaternion(this.quat).add(this.pos);
      if (this.world.raycast(_origin, _down, RAY_UP + REST + TRAVEL, _hit) && _hit.normal.y > 0.35) {
        const d = _hit.dist - RAY_UP;
        this.wheelDrop[i] = d;
        _n.add(_hit.normal);
        push += Math.max(0, REST - d);
        count++;
        middle ??= _hit.surface;
        // The stickiest wheel decides, so half a car in the juice still counts.
        if (_hit.surface === 'juice') middle = 'juice';
        bounce = Math.max(bounce, SURFACES[_hit.surface].bounce);
      } else {
        this.wheelDrop[i] = REST + TRAVEL;
      }
    }
    const wasAir = this.wheelsDown === 0;
    this.wheelsDown = count;
    this.grounded = count >= 2;
    if (count) {
      _n.normalize();
      this.surface = middle;
      const vn = this.vel.dot(_n);
      if (wasAir && vn < -1.5) this.landing = -vn;
      if (bounce > 0 && vn < -3.5) {
        // Mattresses and pillows throw the car back up, never backwards: most
        // of the forward speed is kept even when landing on a slope.
        const x = this.vel.x, z = this.vel.z, before = Math.hypot(x, z);
        this.vel.addScaledVector(_n, -vn);
        const along = before > 0.1 ? (this.vel.x * x + this.vel.z * z) / before : 0;
        if (along < before * 0.9) {
          const k = (before * 0.9 - along) / Math.max(before, 0.1);
          this.vel.x += x * k;
          this.vel.z += z * k;
        }
        this.vel.y = Math.max(this.vel.y, 0) + Math.min(10, -vn * bounce);
      } else {
        const force = Math.max(0, push * t.springStrength / 4 - vn * t.springDamping * (count / 4));
        if (push > 0) this.vel.addScaledVector(_n, Math.min(force * dt, 6));
      }
      this.lastAir = this.airTime;
      this.airTime = 0;
      this.up.lerp(_n, damp(16, dt)).normalize();
    } else {
      this.airTime += dt;
      // In the air the nose follows the jump a little, then levels out.
      const flat = Math.hypot(this.vel.x, this.vel.z);
      const pitch = Math.max(-0.45, Math.min(0.45, Math.atan2(this.vel.y, Math.max(flat, 4)) * 0.6));
      _a.copy(this.fwd).setY(0).normalize();
      _b.copy(Y_UP).multiplyScalar(Math.cos(pitch)).addScaledVector(_a, -Math.sin(pitch));
      this.up.lerp(_b, damp(3, dt)).normalize();
    }
  }

  #updateDrift(speed, dt) {
    const t = this.tuning, held = this.input.drift && !this.spin;
    if (held && !this.driftHeld && this.grounded && speed > 4) this.vel.y += t.driftHop;
    this.driftHeld = held;
    if (!this.driftDir && held && speed > 7 && Math.abs(this.input.steer) > 0.25) {
      this.driftDir = Math.sign(this.input.steer);
      this.driftTime = 0;
    }
    if (this.driftDir) {
      if (!held || speed < 4.5) this.driftDir = 0;
      else if (this.grounded) this.driftTime += dt;
    }
    const target = this.driftDir ? t.driftGrip : t.grip;
    this.gripNow += (target - this.gripNow) * damp(this.driftDir ? 12 : 5, dt);
  }

  #drive(surf, speed, dt) {
    const t = this.tuning, input = this.input;
    const boost = this.boosting && !this.spin;
    const max = t.topSpeed * surf.speed * this.pace * (boost ? t.boostSpeed : 1);
    let a = 0;
    if (this.spin) {
      a -= speed * 2.4;
    } else if (input.throttle > 0 || boost) {
      if (speed < max) a += (boost ? t.boostPower : input.throttle) * t.acceleration * (speed < 0 ? 2 : 1 - 0.75 * (speed / max) ** 2);
    } else if (!input.brake) {
      // Nearly stopped cars hold still instead of rolling down slopes.
      a -= speed * (Math.abs(speed) < 1.2 ? 8 : 0.7);
    }
    if (input.brake > 0 && !this.spin) {
      if (speed > 0.6) a -= input.brake * t.braking;
      else if (speed > -max * 0.4) a -= input.brake * t.acceleration * 0.7;
    }
    if (speed > max) a -= (speed - max) * 1.6;
    a -= speed * surf.drag;
    this.vel.addScaledVector(this.fwd, a * dt);

    // Sideways grip. Most of the speed lost sideways is given back forwards,
    // which keeps corners and drifts flowing.
    _side.crossVectors(this.up, this.fwd);
    const slide = this.vel.dot(_side);
    const slip = Math.abs(Math.atan2(slide, Math.max(1, Math.abs(speed))));
    const grip = this.gripNow * surf.grip + (slip > 0.7 ? (slip - 0.7) * 12 : 0);
    const before = this.vel.length();
    this.vel.addScaledVector(_side, -slide * damp(grip, dt));
    const lost = before - this.vel.length();
    if (lost > 0 && speed > 1) this.vel.addScaledVector(this.fwd, lost * 0.85);
  }

  // Bumps two cars apart. The heavier one moves less.
  static bump(a, b) {
    if (a.pos.distanceToSquared(b.pos) > 4) return 0;
    let hardest = 0;
    for (const za of BODY) {
      for (const zb of BODY) {
        _a.copy(a.pos).addScaledVector(a.fwd, za);
        _b.copy(b.pos).addScaledVector(b.fwd, zb);
        _n.subVectors(_a, _b);
        const d = _n.length();
        if (d >= CAR_R * 2 || d < 1e-4) continue;
        const depth = CAR_R * 2 - d;
        _n.y *= 0.3;
        _n.normalize();
        const share = b.mass / (a.mass + b.mass);
        a.pos.addScaledVector(_n, depth * share);
        b.pos.addScaledVector(_n, -depth * (1 - share));
        const vn = _a.subVectors(a.vel, b.vel).dot(_n);
        if (vn >= 0) continue;
        a.vel.addScaledVector(_n, -vn * 1.4 * share);
        b.vel.addScaledVector(_n, vn * 1.4 * (1 - share));
        hardest = Math.max(hardest, -vn);
      }
    }
    return hardest;
  }

  #collide() {
    for (const z of BODY) {
      _origin.set(0, BODY_Y, z).applyQuaternion(this.quat).add(this.pos);
      this.world.sphereContacts(_origin, BODY_R, (n, depth, shape) => {
        this.pos.addScaledVector(n, depth);
        _origin.addScaledVector(n, depth);
        let vn = this.vel.dot(n);
        if (shape.vel) vn -= shape.vel.dot(n);
        if (vn >= 0) return;
        if (n.y > 0.6) {
          this.vel.addScaledVector(n, -vn);
          return;
        }
        this.impact = Math.max(this.impact, -vn);
        this.vel.addScaledVector(n, -vn * (1 + this.tuning.wallBounce));
        // Point the nose along the wall instead of into it.
        const into = this.fwd.dot(n);
        const steer = this.input.steer;
        if (into <= -0.85) {
          // Nose first into a wall: swing round to the side the driver steers,
          // so cars never stay pinned.
          const left = _a.set(this.fwd.z, 0, -this.fwd.x);
          const side = Math.abs(steer) > 0.1 ? -Math.sign(steer) : Math.sign(left.dot(n)) || 1;
          this.fwd.addScaledVector(left, side * 0.05).normalize();
        } else if (into < 0) this.fwd.addScaledVector(n, -into * 0.35).normalize();
      });
    }
    this.#updateQuat();
  }
}
