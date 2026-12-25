// Checks that every file each track asks for exists.
import { existsSync } from 'node:fs';
import { TRACKS } from '../src/tracks/index.js';

const missing = [];
for (const t of TRACKS) {
  const names = ['desk', 'window', 'shelf', 'bed', 'floor', 'walls', 'track'].map((z) => `light/${z === 'track' || t.bakes.includes(z) ? t.id : 'room'}-${z}`);
  for (const f of [`${t.id}.glb`, ...names.flatMap((n) => [`${n}-soft.webp`, `${n}-sun.webp`])]) if (!existsSync(`public/models/${f}`)) missing.push(f);
}
console.log(missing.length ? `MISSING ${[...new Set(missing)].join(' ')}` : 'All track files exist.');
process.exitCode = missing.length ? 1 : 0;
