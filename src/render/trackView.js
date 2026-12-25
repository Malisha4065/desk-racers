import {
  BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Group, Mesh, MeshStandardMaterial,
  PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { makeHit } from '../physics/world.js';

const DOWN = new Vector3(0, -1, 0);
const ACROSS = 8;

function roadTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#efe2c4'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#d9caa8';
  for (let i = 0; i < 90; i++) g.fillRect((i * 97) % 256, (i * 61) % 256, 10 + (i % 5) * 5, 1);
  for (const x of [0, 242]) {
    g.fillStyle = '#e4572e'; g.fillRect(x, 0, 14, 128);
    g.fillStyle = '#fff6e3'; g.fillRect(x, 128, 14, 128);
  }
  g.fillStyle = '#4f7fb5'; g.fillRect(125, 40, 6, 120);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
    g.fillStyle = (x + y) % 2 ? '#2b211a' : '#fff6e3';
    g.fillRect(x * 16, y * 16, 16, 16);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// The road is a paper strip laid over whatever is below the track curve.
export function buildTrackView(track, world, danger) {
  const group = new Group();
  const pos = [], uv = [], idx = [];
  const hit = makeHit(), p = new Vector3();
  const n = track.count;
  for (let i = 0; i <= n; i++) {
    const s = track.samples[i % n];
    for (let j = 0; j <= ACROSS; j++) {
      const f = j / ACROSS;
      p.copy(s.pos).addScaledVector(s.right, (f - 0.5) * track.data.width);
      p.y += 0.9;
      // The road lies under the pencils, not over them.
      const y = world.raycast(p, DOWN, 1.8, hit) && hit.shape.name !== 'pencil' ? hit.point.y : s.pos.y;
      pos.push(p.x, y + 0.03, p.z);
      uv.push(f, i * track.step / 4);
    }
    const next = track.samples[(i + 1) % n];
    if (i === n || s.gap || next.gap || Math.abs(next.pos.y - s.pos.y) > 1) continue;
    for (let j = 0; j < ACROSS; j++) {
      const a = i * (ACROSS + 1) + j, b = a + ACROSS + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const flat = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const road = new Mesh(geo, new MeshStandardMaterial({ map: roadTexture(), roughness: 0.85, ...flat }));
  road.receiveShadow = true;
  group.add(road);

  const start = track.samples[0];
  const line = new Mesh(new PlaneGeometry(track.data.width, 1.5).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: checkerTexture(), roughness: 0.8, ...flat }));
  line.position.copy(start.pos).y += 0.05;
  line.rotation.y = Math.atan2(start.tan.x, start.tan.z);
  line.receiveShadow = true;
  group.add(line);

  for (const patch of track.data.patches ?? []) {
    const m = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: patch.color, roughness: 0.12, ...flat }));
    m.scale.set(patch.rx, 1, patch.rz);
    m.position.set(patch.x, patch.y + 0.06, patch.z);
    m.receiveShadow = true;
    group.add(m);
  }

  let ball = null;
  if (danger) {
    ball = new Mesh(new SphereGeometry(danger.ball.r, 28, 18), new MeshStandardMaterial({ map: roadTexture(), color: track.data.danger.color, roughness: 0.25 }));
    ball.castShadow = true;
    group.add(ball);
  }
  return { group, ball };
}
