import { PerspectiveCamera, Vector3 } from 'three';
import { makeHit } from '../physics/world.js';

const MODES = [
  { back: 4.1, up: 1.55, look: 0.75, ahead: 2.5, fov: 66 },
  { back: 6.4, up: 2.9, look: 0.6, ahead: 3, fov: 62 },
  { bonnet: true, fov: 78 },
];
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const _dir = new Vector3(), _want = new Vector3(), _look = new Vector3(), _ray = new Vector3(), _hit = makeHit();

// Chase camera close to the ground, so the room feels huge.
export class ChaseCamera {
  constructor(world) {
    this.camera = new PerspectiveCamera(66, 1, 0.08, 260);
    this.world = world;
    this.mode = 0;
    this.dir = new Vector3(0, 0, 1);
    this.y = 0;
    this.dist = 4;
    this.shake = 0;
  }

  next() { this.mode = (this.mode + 1) % MODES.length; }

  snap(pos, fwd) {
    this.dir.copy(fwd).setY(0).normalize();
    this.y = pos.y;
    this.dist = MODES[this.mode].back ?? 4;
    this.shake = 0;
  }

  // Start screen: a slow, low circle around a car.
  circle(pos, time, dt) {
    const cam = this.camera;
    if (Math.abs(cam.fov - 48) > 0.05) { cam.fov = 48; cam.updateProjectionMatrix(); }
    const a = time * 0.16, r = 5.2 + Math.sin(time * 0.23) * 1.2;
    this.y += (pos.y - this.y) * damp(5, dt);
    _ray.set(pos.x, this.y + 0.5, pos.z);
    _want.set(Math.sin(a) * r, 1.3 + Math.sin(time * 0.31) * 0.5, Math.cos(a) * r);
    const full = _want.length();
    _want.divideScalar(full);
    const free = this.world.raycast(_ray, _want, full + 0.3, _hit) ? Math.max(1.6, _hit.dist - 0.3) : full;
    this.dist += (free - this.dist) * damp(free < this.dist ? 20 : 2, dt);
    cam.position.copy(_ray).addScaledVector(_want, this.dist);
    cam.lookAt(_look.set(pos.x, this.y + 0.35, pos.z));
  }

  update(pos, quat, car, dt) {
    const m = MODES[this.mode], cam = this.camera;
    const speed = car.vel.length(), fast = Math.min(1.4, speed / 18);
    const fov = m.fov + fast * 9;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * damp(4, dt); cam.updateProjectionMatrix(); }

    // Look between where the car points and where it is really going.
    _dir.set(0, 0, 1).applyQuaternion(quat).setY(0).normalize();
    if (car.speed > 3) {
      _want.copy(car.vel).setY(0).normalize();
      _dir.lerp(_want, 0.45).normalize();
    }
    this.dir.lerp(_dir, damp(7, dt)).normalize();
    this.y += (pos.y - this.y) * damp(car.airTime > 0.1 ? 7 : 14, dt);
    this.shake *= Math.exp(-7 * dt);

    if (m.bonnet) {
      cam.position.set(0, 0.62, 0.15).applyQuaternion(quat).add(pos);
      _look.set(0, 0.45, 6).applyQuaternion(quat).add(pos);
    } else {
      _want.copy(this.dir).multiplyScalar(-m.back).setY(m.up);
      const full = _want.length();
      _want.divideScalar(full);
      _ray.set(pos.x, this.y + 0.4, pos.z);
      // Pull in when a book or wall would block the view.
      const free = this.world.raycast(_ray, _want, full + 0.3, _hit) ? Math.max(1.2, _hit.dist - 0.3) : full;
      this.dist = free < this.dist ? free : this.dist + (free - this.dist) * damp(4, dt);
      cam.position.copy(_ray).addScaledVector(_want, this.dist);
      _look.copy(pos).setY(this.y + m.look).addScaledVector(this.dir, m.ahead);
    }
    cam.position.y += (Math.random() - 0.5) * this.shake;
    cam.lookAt(_look);
  }
}
