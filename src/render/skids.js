import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';

const MAX = 700, WIDTH = 0.11;
const _p = new Vector3(), _s = new Vector3();

// Dark tyre marks left behind while drifting. The oldest marks are reused.
export class Skids {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 12);
    const idx = [];
    for (let i = 0; i < MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = new BufferGeometry();
    this.attr = new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.attr);
    g.setIndex(idx);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ color: '#2a1c14', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: 2 }));
    this.mesh.frustumCulled = false;
    this.next = 0;
    this.trails = new Map();
    scene.add(this.mesh);
  }

  clear() { this.pos.fill(0); this.trails.clear(); this.attr.needsUpdate = true; }

  // wheel: any key that stays the same for one wheel of one car.
  mark(wheel, car, x, on) {
    const old = this.trails.get(wheel);
    if (!on) { if (old) this.trails.delete(wheel); return; }
    _p.set(x, -0.395, -0.46).applyQuaternion(car.quat).add(car.pos);
    _s.set(WIDTH, 0, 0).applyQuaternion(car.quat);
    const now = [_p.x - _s.x, _p.y - _s.y, _p.z - _s.z, _p.x + _s.x, _p.y + _s.y, _p.z + _s.z];
    if (old) {
      if (Math.hypot(now[0] - old[0], now[2] - old[2]) < 0.18) return;
      this.pos.set([...old, ...now], this.next * 12);
      this.next = (this.next + 1) % MAX;
      this.attr.needsUpdate = true;
    }
    this.trails.set(wheel, now);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
