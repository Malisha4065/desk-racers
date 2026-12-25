import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { makeHit } from '../physics/world.js';

const DOWN = new Vector3(0, -1, 0), ROWS = 2, CELL = 0.65, FINE = 3;
const _p = new Vector3(), _from = new Vector3(), _hit = makeHit();

// Chequered line of dark ink that follows the shape of the road.
export function buildStartLine(track, world, lift) {
  const pos = [], idx = [], columns = Math.floor(track.data.width / CELL / 2) * 2;
  const put = (s, lat) => {
    const { right } = track.sampleAt(s);
    track.pointAt(s, _p).addScaledVector(right, lat);
    _from.set(_p.x, _p.y + 0.8, _p.z);
    if (world.raycast(_from, DOWN, 2, _hit)) _p.y = _hit.point.y;
    pos.push(_p.x, _p.y + lift, _p.z);
  };
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < columns; col++) {
      if ((row + col) % 2) continue;
      const base = pos.length / 3;
      for (let i = 0; i <= FINE; i++) for (let j = 0; j <= FINE; j++) put((row - 1 + i / FINE) * CELL, (col - columns / 2 + j / FINE) * CELL);
      for (let i = 0; i < FINE; i++) for (let j = 0; j < FINE; j++) {
        const k = base + i * (FINE + 1) + j;
        idx.push(k, k + 1, k + FINE + 1, k + 1, k + FINE + 2, k + FINE + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const m = new MeshBasicMaterial({ color: '#17130f', transparent: true, opacity: 0.86, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.userData.own = true;
  return new Mesh(g, m);
}
