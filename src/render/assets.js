import { EquirectangularReflectionMapping, NoColorSpace, SRGBColorSpace, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = './models/';
export const ZONES = ['desk', 'window', 'shelf', 'bed', 'floor', 'walls'];

// Rough sizes in MB, used only to move the loading bar evenly when the server
// does not report sizes.
const GUESS = { 'room.glb': 8.3, 'car.glb': 0.85, 'car_low.glb': 0.15, 'dangers.glb': 0.46, 'car_extras.glb': 0.09, 'reflection.hdr': 0.3 };

const files = new Map(); // Finished files stay in memory, so replays load instantly.

async function download(name, onBytes) {
  const res = await fetch(BASE + name);
  // Some servers answer a missing file with a web page instead of an error.
  if (!res.ok || res.headers.get('content-type')?.includes('text/html')) throw new Error(`Could not load ${name} (${res.status})`);
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    onBytes(size);
  }
  return new Blob(parts).arrayBuffer();
}

async function toTexture(data, color) {
  const bitmap = await createImageBitmap(new Blob([data], { type: 'image/webp' }), { colorSpaceConversion: 'none' });
  const t = new Texture(bitmap);
  t.flipY = false; // Blender's texture layout, as in .glb files.
  t.channel = 1;
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}

const parse = {
  glb: (data) => new GLTFLoader().parseAsync(data, BASE),
  hdr(data) {
    const { data: pixels, width, height, type } = new HDRLoader().parse(data);
    return { pixels, width, height, type };
  },
};

// Which light images a track uses. Zones the track changes are baked again with
// the track's props in place, and the rest are shared.
const lightNames = (track) => [...ZONES, 'track'].map((zone) => {
  const from = zone === 'track' || track.bakes.includes(zone) ? track.id : 'room';
  return [zone, `light/${from}-${zone}`];
});

// Loads everything one track needs. onProgress gets a number from 0 to 1.
export async function loadTrackAssets(track, onProgress = () => {}) {
  const lights = lightNames(track);
  const names = ['room.glb', 'car.glb', 'car_low.glb', 'reflection.hdr', 'dangers.glb', 'car_extras.glb', `${track.id}.glb`, ...lights.flatMap(([, n]) => [`${n}-soft.webp`, `${n}-sun.webp`])];
  const size = (n) => GUESS[n] ?? (n.endsWith('.glb') ? 2.2 : 0.1);
  const total = names.reduce((a, n) => a + size(n), 0);
  const done = Object.fromEntries(names.map((n) => [n, files.has(n) ? 1 : 0]));
  const report = () => onProgress(names.reduce((a, n) => a + size(n) * done[n], 0) / total);
  report();
  await Promise.all(names.map(async (n) => {
    if (!files.has(n)) {
      const data = await download(n, (bytes) => { done[n] = Math.min(0.97, bytes / (size(n) * 1e6)); report(); });
      const kind = n.split('.').pop();
      files.set(n, kind === 'webp' ? await toTexture(data, n.includes('-soft')) : await parse[kind](data));
    }
    done[n] = 1;
    report();
  }));
  return {
    room: files.get('room.glb').scene,
    car: files.get('car.glb').scene,
    carLow: files.get('car_low.glb').scene,
    extras: files.get('car_extras.glb').scene,
    dangers: files.get('dangers.glb').scene,
    track: files.get(`${track.id}.glb`).scene,
    reflection: files.get('reflection.hdr'),
    lights: Object.fromEntries(lights.map(([zone, n]) => [zone, { soft: files.get(`${n}-soft.webp`), sun: files.get(`${n}-sun.webp`) }])),
  };
}

export const REFLECTION = EquirectangularReflectionMapping;
