import { litBy } from './bakedLight.js';
import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';

const MAX = 140;
const DUST = new Color('#fff3dc');

// Small dust puffs for drifting and landings.
export class Puffs {
  constructor(scene, light) {
    this.mesh = new InstancedMesh(new IcosahedronGeometry(0.2, 1), litBy(new MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.5, depthWrite: false }), light), MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.items = Array.from({ length: MAX }, () => ({ life: 0, max: 1, pos: new Vector3(), vel: new Vector3(), size: 1 }));
    this.next = 0;
    this.dummy = new Object3D();
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, DUST);
    scene.add(this.mesh);
  }

  emit(pos, spread = 0.6, size = 1, color = DUST) {
    const p = this.items[this.next = (this.next + 1) % MAX];
    p.pos.copy(pos);
    this.mesh.setColorAt(this.next, color);
    this.mesh.instanceColor.needsUpdate = true;
    p.vel.set((Math.random() - 0.5) * spread * 4, 0.6 + Math.random() * spread * 2, (Math.random() - 0.5) * spread * 4);
    p.life = p.max = 0.3 + Math.random() * 0.3;
    p.size = size * (0.7 + Math.random() * 0.6);
  }

  update(dt) {
    this.items.forEach((p, i) => {
      p.life = Math.max(0, p.life - dt);
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - 3 * dt);
      const k = p.life / p.max;
      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(p.life > 0 ? p.size * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.1)) : 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
