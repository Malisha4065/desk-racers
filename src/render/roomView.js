import { BufferAttribute, Group, Mesh, SphereGeometry } from 'three';
import { bakedMaterial, litBy, makeLight } from './bakedLight.js';
import { ZONES } from './assets.js';

const byName = (root) => {
  const out = {};
  root.traverse((o) => { if (o.isMesh) out[o.material.name] ??= o.material; });
  return out;
};

// The finished room and one track's props, both with baked light.
export function buildRoomView(assets, renderer, danger) {
  const group = new Group();
  const materials = byName(assets.room);
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const m of Object.values(materials)) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = sharp;
  materials.road.polygonOffset = true;
  materials.road.polygonOffsetFactor = materials.road.polygonOffsetUnits = -1;

  const add = (source, zone, pick) => {
    const cache = {};
    const meshes = [];
    source.updateMatrixWorld(true);
    source.traverse((o) => { if (o.isMesh) meshes.push(o); });
    meshes.forEach((o, i) => {
      const base = pick(o, i);
      const mesh = new Mesh(o.geometry, cache[base.name] ??= bakedMaterial(base, assets.lights[zone]));
      mesh.applyMatrix4(o.matrixWorld);
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      mesh.name = zone;
      group.add(mesh);
    });
  };
  for (const zone of ZONES) add(assets.room.getObjectByName(zone), zone, (o) => o.material);
  const track = assets.track.getObjectByName('track');
  const names = track.userData.materials.split(',');
  add(track, 'track', (o, i) => materials[names[i]]);

  // The track's moving danger: a marble made here, or a model.
  let ball = null;
  const ballLight = makeLight();
  const model = danger && assets.dangers.getObjectByName(danger.type);
  if (model) {
    const kinds = model.userData.materials.split(',');
    const meshes = [];
    model.traverse((o) => { if (o.isMesh) meshes.push(o); });
    ball = new Group();
    meshes.forEach((o, i) => {
      const mesh = new Mesh(o.geometry, litBy(materials[kinds[i]].clone(), ballLight));
      mesh.castShadow = mesh.receiveShadow = true;
      ball.add(mesh);
    });
    group.add(ball);
  } else if (danger) {
    const m = litBy(materials.plastic.clone(), ballLight);
    m.color.set(danger.color);
    m.roughness = 0.15;
    m.roughnessMap = m.normalMap = null;
    m.map = null;
    m.vertexColors = true;
    ball = new Mesh(marble(danger.radius), m);
    ball.castShadow = ball.receiveShadow = true;
    group.add(ball);
  }
  return { group, ball, ballLight, materials, plain: { plastic: materials.plastic, metal: materials.metal, wood: materials.wood, matte: materials.matte, paper: materials.paper } };
}

// A sphere with swirled stripes in its vertex colours, so rolling is visible.
export function marble(radius, detail = 40) {
  const g = new SphereGeometry(radius, detail, Math.round(detail * 0.7));
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)) + p.getY(i) / radius * 2.2;
    const k = 0.5 + 0.5 * Math.sin(a * 3), w = k > 0.72 ? 1 : 0;
    c.set(w ? [2.4, 1.9, 1.5] : [0.55 + k * 0.6, 0.55 + k * 0.6, 0.55 + k * 0.6], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}
