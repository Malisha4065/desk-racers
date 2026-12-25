import {
  CanvasTexture, ConeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
} from 'three';
import { WHEELS, WHEEL_RADIUS } from '../physics/car.js';
import { carById } from '../race/cars.js';
import { litBy, makeLight } from './bakedLight.js';

const SPIN_TIME = 1;
const NEAR = 15; // Closer cars use the detailed model.
const PAPER = 0.02; // Thickness of the paper road, which the physics ignores.
const WHEEL_NAMES = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];

const flameMaterials = [
  new MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.75, depthWrite: false }),
  new MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0.95, depthWrite: false }),
];
const flameGeo = new ConeGeometry(0.12, 0.8, 12).rotateX(-Math.PI / 2).translate(0, 0, -0.4);
const bubbleMaterial = new MeshStandardMaterial({ color: '#bfeaff', roughness: 0.03, transparent: true, opacity: 0.26, depthWrite: false });
const bubbleGeo = new SphereGeometry(1.05, 28, 18);

// Soft shadow under the car for places the sun does not reach.
function softShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 3, 32, 32, 32);
  f.addColorStop(0, '#000'); f.addColorStop(0.45, '#0009'); f.addColorStop(1, '#0000');
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
let shadowMap = null;
const shadowGeo = new PlaneGeometry(1.35, 2.05).rotateX(-Math.PI / 2);

function namesOf(root) {
  const out = {};
  root.traverse((o) => { if (o.name) out[o.name] = o; });
  return out;
}

// One toy car. Every car shares the same shapes and textures, tinted to its own
// colour. Body and wheels are separate parts so wheels can spin and steer.
// model: one of CARS. plain: the room's materials, for the extra parts. ghost: see-through.
export function buildCar(color, assets, { model = 'windup', plain, ghost = false } = {}) {
  const { shape, wheel } = carById(model);
  const root = new Group(), turn = new Group(), body = new Group();
  root.add(turn);
  turn.add(body);
  const light = makeLight();
  const materials = {};
  assets.car.traverse((o) => { if (o.isMesh && !materials[o.material.name]) materials[o.material.name] = litBy(o.material.clone(), light); });
  materials.car_paint.color.set(color);
  // Extra parts that make this car special.
  const extra = (kind, tint) => {
    const key = `extra_${kind}${tint ? '_paint' : ''}`;
    if (!materials[key]) {
      materials[key] = litBy(plain[kind].clone(), light);
      if (tint) materials[key].color.set(color);
    }
    return materials[key];
  };

  // Two versions of every part, detailed and light, one of which is shown.
  const detailed = [], simple = [];
  const take = (source, name, list, parent) => {
    const node = namesOf(source)[name], out = new Group();
    const listed = node.userData.materials?.split(',');
    let i = 0;
    node.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new Mesh(o.geometry, materials[listed ? listed[i++] : o.material.name]);
      mesh.castShadow = mesh.receiveShadow = true;
      out.add(mesh);
    });
    out.rotation.copy(node.rotation);
    parent.add(out);
    list.push(out);
    return node;
  };
  const both = (name, parent) => { take(assets.carLow, name, simple, parent); return take(assets.car, name, detailed, parent); };

  body.position.copy(both('body', body).position);
  for (const name of plain ? [model, `${model}_paint`] : []) {
    const node = namesOf(assets.extras)[name];
    if (!node) continue;
    const kinds = node.userData.materials.split(',');
    let i = 0;
    node.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new Mesh(o.geometry, extra(kinds[i++], name.endsWith('_paint')));
      mesh.castShadow = mesh.receiveShadow = true;
      body.add(mesh);
    });
  }
  const key = new Group();
  body.add(key);
  key.position.copy(both('key', key).position);
  const wheels = WHEELS.map((w, i) => {
    const steer = new Group(), spin = new Group();
    steer.position.set(w.x, 0, w.z);
    steer.add(spin);
    steer.scale.setScalar(wheel);
    turn.add(steer);
    both(WHEEL_NAMES[i], spin);
    return { steer, spin, front: w.front };
  });

  const flames = [0.2, -0.2].map((x) => {
    const g = new Group();
    g.add(new Mesh(flameGeo, flameMaterials[0]), new Mesh(flameGeo, flameMaterials[1]));
    g.children[1].scale.set(0.5, 0.5, 0.6);
    g.position.set(x, -0.02, -0.76);
    g.visible = false;
    body.add(g);
    return g;
  });
  const bubble = new Mesh(bubbleGeo, bubbleMaterial);
  bubble.visible = false;
  root.add(bubble);

  shadowMap ??= softShadow();
  const under = new Mesh(shadowGeo, new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  under.position.y = -0.385;
  root.add(under);

  if (ghost) {
    for (const m of Object.values(materials)) { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; }
    root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    under.visible = false;
  }
  let nearLimit = NEAR, shadowLimit = Infinity, shadows = !ghost;
  let squash = 0, squashVel = 0, lean = 0, time = 0, high = null;
  return {
    root, light,
    setQuality(q) { nearLimit = q.near; shadowLimit = q.rivalShadows; high = null; },
    setDetail(distance) {
      const shade = !ghost && distance < shadowLimit;
      if (shade !== shadows) { shadows = shade; root.traverse((o) => { if (o.isMesh && o !== under && o !== bubble) o.castShadow = shade; }); }
      const near = distance < nearLimit + (high ? 2 : 0);
      if (near === high) return;
      high = near;
      for (const o of detailed) o.visible = near;
      for (const o of simple) o.visible = !near;
    },
    // Visual extras only: wheels, lean, squash, boost flames, bubble and spin-outs.
    update(racer, dt) {
      const { car } = racer, speed = car.speed;
      time += dt;
      wheels.forEach((w, i) => {
        w.steer.position.y += (WHEEL_RADIUS * wheel + PAPER - car.wheelDrop[i] - w.steer.position.y) * Math.min(1, dt * 25);
        if (w.front) w.steer.rotation.y = -(car.driftDir ? car.steer * 0.5 - car.driftDir * 0.35 : car.steer * 0.45);
        w.spin.rotation.x += speed / (WHEEL_RADIUS * wheel) * dt;
      });
      key.rotation.z += (1 + speed * 0.6) * dt;
      squashVel += (-squash * 320 - squashVel * 14) * dt;
      squash += squashVel * dt;
      const s = Math.max(-0.35, Math.min(0.3, squash));
      body.scale.set(shape[0] * (1 - s * 0.4), shape[1] * (1 + s), shape[2] * (1 - s * 0.4));
      const target = (car.driftDir ? car.driftDir * 0.16 : car.steer * Math.min(1, Math.abs(speed) / 12) * 0.09);
      lean += (target - lean) * Math.min(1, dt * 9);
      body.rotation.z = lean;
      turn.rotation.y = car.spin > 0 ? (car.spin / SPIN_TIME) ** 1.5 * Math.PI * 4 : 0;
      under.material.opacity += ((car.grounded ? 0.62 - 0.3 * light.sun.value : 0) - under.material.opacity) * Math.min(1, dt * 14);
      under.visible = under.material.opacity > 0.02;
      for (const f of flames) {
        f.visible = car.boosting;
        f.scale.set(0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25, 0.8 + Math.random() * 0.8);
      }
      // The bubble flickers when it is about to run out.
      bubble.visible = racer.shield > 1.5 || (racer.shield > 0 && time % 0.24 > 0.1);
      if (bubble.visible) bubble.scale.setScalar(1 + Math.sin(time * 6) * 0.03);
    },
    land(speed) { squashVel -= Math.min(6, speed * 0.6); },
    dispose() { for (const m of [...Object.values(materials), under.material]) m.dispose(); },
  };
}
