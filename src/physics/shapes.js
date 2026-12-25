import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

// A "ramp" is a flat plank whose top surface runs from one point to another.
// This turns it into an ordinary rotated box.
function rampToBox(item) {
  const from = new Vector3(...item.from), to = new Vector3(...item.to);
  const f = to.clone().sub(from);
  const len = f.length();
  f.divideScalar(len);
  const x = new Vector3(0, 1, 0).cross(f).normalize();
  const y = f.clone().cross(x);
  const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, f));
  const thick = item.thickness ?? 0.3;
  const c = from.add(to).multiplyScalar(0.5).addScaledVector(y, -thick / 2);
  return { ...item, type: 'box', pos: c.toArray(), size: [item.width, thick, len], quat };
}

// Fills in the rotation of any room or track item, so visuals and collisions agree.
export function resolveItem(item) {
  if (item.type === 'ramp') return rampToBox(item);
  if (item.quat) return item;
  const r = item.rot ?? [0, 0, 0];
  const quat = new Quaternion().setFromEuler(new Euler(...r.map(MathUtils.degToRad)));
  return { ...item, quat };
}

export function addToWorld(world, items) {
  for (const it of items) {
    if (it.solid === false) continue;
    if (it.type === 'cyl') world.addCylinder({ pos: it.pos, radius: it.r, height: it.h, surface: it.surface, name: it.name });
    else world.addBox({ pos: it.pos, size: it.size, quat: it.quat, surface: it.surface, name: it.name });
  }
}
