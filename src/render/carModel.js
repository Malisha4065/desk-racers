import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { WHEELS, WHEEL_RADIUS } from '../physics/car.js';

// A plain block car. Body and wheels are separate parts, as they will be in the
// finished Blender models.
export function buildCar(color = '#e4362e') {
  const mat = (c, r = 0.4) => new MeshStandardMaterial({ color: c, roughness: r });
  const paint = mat(color, 0.25), dark = mat('#2b2622', 0.8), cream = mat('#fff1d0'), glass = mat('#5f8fa8', 0.15), gold = mat('#e8b23a', 0.3);
  const root = new Group(), body = new Group();
  root.add(body);
  const add = (parent, geo, m, x, y, z) => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(body, new BoxGeometry(0.62, 0.26, 1.46), paint, 0, 0.06, 0);
  add(body, new BoxGeometry(0.54, 0.24, 0.62), glass, 0, 0.3, -0.1);
  add(body, new BoxGeometry(0.56, 0.06, 0.66), paint, 0, 0.44, -0.1);
  add(body, new BoxGeometry(0.16, 0.012, 1.47), cream, 0, 0.195, 0);
  add(body, new BoxGeometry(0.17, 0.012, 0.67), cream, 0, 0.476, -0.1);
  add(body, new BoxGeometry(0.7, 0.1, 0.1), dark, 0, -0.03, 0.74);
  add(body, new BoxGeometry(0.7, 0.1, 0.1), dark, 0, -0.03, -0.74);
  for (const x of [0.21, -0.21]) add(body, new BoxGeometry(0.12, 0.09, 0.03), cream, x, 0.1, 0.735);
  // Wind-up key on the back that turns while driving.
  const key = new Group();
  key.position.set(0, 0.2, -0.74);
  const stem = add(key, new CylinderGeometry(0.025, 0.025, 0.24, 8), gold, 0, 0, -0.1);
  stem.rotation.x = Math.PI / 2;
  add(key, new BoxGeometry(0.17, 0.14, 0.04), gold, 0.11, 0, -0.22);
  add(key, new BoxGeometry(0.17, 0.14, 0.04), gold, -0.11, 0, -0.22);
  body.add(key);

  const tyre = new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.18, 18).rotateZ(Math.PI / 2);
  const hub = new BoxGeometry(0.2, 0.1, 0.26);
  const wheels = WHEELS.map((w) => {
    const steer = new Group(), spin = new Group();
    steer.position.set(w.x, 0, w.z);
    steer.add(spin);
    add(spin, tyre, dark, 0, 0, 0);
    add(spin, hub, cream, 0, 0, 0);
    root.add(steer);
    return { steer, spin, front: w.front };
  });

  let squash = 0, squashVel = 0, lean = 0;
  return {
    root,
    // Visual extras only: wheel spin, lean and a toy-like squash on landing.
    update(car, dt) {
      const speed = car.speed;
      wheels.forEach((w, i) => {
        w.steer.position.y += (WHEEL_RADIUS - car.wheelDrop[i] - w.steer.position.y) * Math.min(1, dt * 25);
        if (w.front) w.steer.rotation.y = -(car.driftDir ? car.steer * 0.5 - car.driftDir * 0.35 : car.steer * 0.45);
        w.spin.rotation.x += speed / WHEEL_RADIUS * dt;
      });
      key.rotation.z += (1 + speed * 0.6) * dt;
      squashVel += (-squash * 320 - squashVel * 14) * dt;
      squash += squashVel * dt;
      const s = Math.max(-0.35, Math.min(0.3, squash));
      body.scale.set(1 - s * 0.4, 1 + s, 1 - s * 0.4);
      const target = (car.driftDir ? car.driftDir * 0.16 : car.steer * Math.min(1, Math.abs(speed) / 12) * 0.09);
      lean += (target - lean) * Math.min(1, dt * 9);
      body.rotation.z = lean;
    },
    land(speed) { squashVel -= Math.min(6, speed * 0.6); },
  };
}
