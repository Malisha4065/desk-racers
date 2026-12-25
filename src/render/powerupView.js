import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { marble } from './roomView.js';
import { litBy, makeLight } from './bakedLight.js';
import {
  BufferAttribute, CircleGeometry, Color, Group, Mesh, MeshStandardMaterial, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MARBLES = ['#e4572e', '#3fa7a0', '#8a4fc4'];

function tint(geo, color) {
  const c = new Color(color), a = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  return geo.setAttribute('color', new BufferAttribute(a, 3));
}

// Draws the parcels on the road and everything thrown or dropped.
export class PowerUpView {
  constructor(scene, powerups, probe) {
    this.powerups = powerups;
    this.probe = probe;
    this.group = new Group();
    scene.add(this.group);
    // A small wrapped parcel with ribbons.
    const parcel = mergeGeometries([
      tint(new RoundedBoxGeometry(0.95, 0.95, 0.95, 2, 0.05), '#ff7fa5'),
      tint(new RoundedBoxGeometry(0.22, 0.99, 0.99, 2, 0.05), '#fff6e3'), tint(new RoundedBoxGeometry(0.99, 0.99, 0.22, 2, 0.05), '#fff6e3'),
      tint(new RoundedBoxGeometry(0.42, 0.16, 0.2, 2, 0.05).rotateZ(0.5).translate(0.22, 0.58, 0), '#fff6e3'),
      tint(new RoundedBoxGeometry(0.42, 0.16, 0.2, 2, 0.05).rotateZ(-0.5).translate(-0.22, 0.58, 0), '#fff6e3'),
    ]);
    const parcelMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ff7fa5', emissiveIntensity: 0.12 });
    this.boxes = powerups.boxes.map((b) => {
      const light = makeLight();
      probe.set(light, b.pos);
      const m = new Mesh(parcel, litBy(parcelMat.clone(), light));
      m.material.userData.own = true;
      m.castShadow = true;
      m.position.copy(b.pos);
      this.group.add(m);
      return m;
    });
    this.geo = {
      band: new TorusGeometry(0.42, 0.07, 8, 24).rotateX(Math.PI / 2).scale(0.7, 1, 1.5),
      marble: marble(0.32, 20),
      glue: new CircleGeometry(1.6, 32).rotateX(-Math.PI / 2),
    };
    this.mats = {
      band: new MeshStandardMaterial({ color: '#d8432b', roughness: 0.5, emissive: '#d8432b', emissiveIntensity: 0.4 }),
      glue: new MeshStandardMaterial({ color: '#f4f7ff', roughness: 0.08, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    };
    this.marbleMats = MARBLES.map((color) => new MeshStandardMaterial({ color, roughness: 0.1, vertexColors: true }));
    this.meshes = new Map();
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    this.powerups.boxes.forEach((b, i) => {
      const m = this.boxes[i];
      m.visible = b.wait < 0.25;
      m.rotation.y = this.time * 1.6 + i;
      m.position.y = b.pos.y + Math.sin(this.time * 2.4 + i) * 0.1;
      m.scale.setScalar(1 - Math.min(1, b.wait * 4));
    });
    const live = new Set(this.powerups.things);
    for (const [thing, mesh] of this.meshes) {
      if (!live.has(thing)) { this.group.remove(mesh); mesh.material.dispose(); this.meshes.delete(thing); }
    }
    for (const t of live) {
      let m = this.meshes.get(t);
      if (!m) {
        const base = t.type === 'marble' ? this.marbleMats[this.meshes.size % 3] : this.mats[t.type];
        const light = makeLight();
        this.probe.set(light, t.pos);
        m = new Mesh(this.geo[t.type], litBy(base.clone(), light));
        m.castShadow = t.type !== 'glue';
        m.receiveShadow = true;
        this.meshes.set(t, m);
        this.group.add(m);
      }
      m.position.copy(t.pos);
      if (t.type === 'band') {
        m.rotation.set(0, Math.atan2(t.dir.x, t.dir.z), Math.sin(this.time * 30) * 0.4);
      } else {
        m.position.y += t.type === 'marble' ? t.r : 0.07;
        // Grow when dropped, shrink at the end.
        m.scale.setScalar(Math.max(0.01, Math.min(1, (t.max - t.life) * 5, t.life * 2)));
      }
    }
  }
}
