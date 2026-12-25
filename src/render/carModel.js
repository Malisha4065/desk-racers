import {
  BoxGeometry, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WHEELS, WHEEL_RADIUS } from '../physics/car.js';

const DARK = '#2b2622', CREAM = '#fff1d0', GLASS = '#5f8fa8', GOLD = '#e8b23a';
const SPIN_TIME = 1;

function part(geo, color, x = 0, y = 0, z = 0) {
  geo.translate(x, y, z);
  const c = new Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geo.setAttribute('color', new BufferAttribute(a, 3));
  return geo;
}
const box = (w, h, d, color, x, y, z) => part(new BoxGeometry(w, h, d), color, x, y, z);

// Shared by every car, so six cars need few draw calls.
const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
const flameMaterial = new MeshBasicMaterial({ color: '#ffb02b', transparent: true, opacity: 0.9 });
const bubbleMaterial = new MeshStandardMaterial({ color: '#bfeaff', roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false });
const wheelGeo = mergeGeometries([
  part(new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.18, 18).rotateZ(Math.PI / 2), DARK),
  box(0.2, 0.1, 0.26, CREAM, 0, 0, 0),
]);
const keyGeo = mergeGeometries([
  part(new CylinderGeometry(0.025, 0.025, 0.24, 8).rotateX(Math.PI / 2), GOLD, 0, 0, -0.1),
  box(0.17, 0.14, 0.04, GOLD, 0.11, 0, -0.22), box(0.17, 0.14, 0.04, GOLD, -0.11, 0, -0.22),
]);
const flameGeo = new ConeGeometry(0.13, 0.7, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.35);
const bubbleGeo = new SphereGeometry(1.05, 24, 16);

// A plain block car. Body and wheels are separate parts, as they will be in the
// finished Blender models.
export function buildCar(color) {
  const root = new Group(), turn = new Group(), body = new Group();
  root.add(turn);
  turn.add(body);
  const add = (parent, geo, mat = material) => {
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = mat === material;
    parent.add(mesh);
    return mesh;
  };
  add(body, mergeGeometries([
    box(0.62, 0.26, 1.46, color, 0, 0.06, 0),
    box(0.54, 0.24, 0.62, GLASS, 0, 0.3, -0.1),
    box(0.56, 0.06, 0.66, color, 0, 0.44, -0.1),
    box(0.16, 0.012, 1.47, CREAM, 0, 0.195, 0),
    box(0.17, 0.012, 0.67, CREAM, 0, 0.476, -0.1),
    box(0.7, 0.1, 0.1, DARK, 0, -0.03, 0.74),
    box(0.7, 0.1, 0.1, DARK, 0, -0.03, -0.74),
    box(0.12, 0.09, 0.03, CREAM, 0.21, 0.1, 0.735),
    box(0.12, 0.09, 0.03, CREAM, -0.21, 0.1, 0.735),
  ]));
  // Wind-up key on the back that turns while driving.
  const key = add(body, keyGeo);
  key.position.set(0, 0.2, -0.74);
  const flames = [0.2, -0.2].map((x) => {
    const f = add(body, flameGeo, flameMaterial);
    f.position.set(x, 0, -0.76);
    f.visible = false;
    return f;
  });
  const bubble = add(root, bubbleGeo, bubbleMaterial);
  bubble.visible = false;

  const wheels = WHEELS.map((w) => {
    const steer = new Group();
    steer.position.set(w.x, 0, w.z);
    const spin = add(steer, wheelGeo);
    turn.add(steer);
    return { steer, spin, front: w.front };
  });

  let squash = 0, squashVel = 0, lean = 0, time = 0;
  return {
    root,
    // Visual extras only: wheels, lean, squash, boost flames, bubble and spin-outs.
    update(racer, dt) {
      const { car } = racer, speed = car.speed;
      time += dt;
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
      turn.rotation.y = car.spin > 0 ? (car.spin / SPIN_TIME) ** 1.5 * Math.PI * 4 : 0;
      for (const f of flames) {
        f.visible = car.boosting;
        f.scale.set(1, 1, 0.8 + Math.random() * 0.7);
      }
      // The bubble flickers when it is about to run out.
      bubble.visible = racer.shield > 1.5 || (racer.shield > 0 && time % 0.24 > 0.1);
      if (bubble.visible) bubble.scale.setScalar(1 + Math.sin(time * 6) * 0.03);
    },
    land(speed) { squashVel -= Math.min(6, speed * 0.6); },
  };
}
