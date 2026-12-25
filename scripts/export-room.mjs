// Writes the room, each track's props and its road as plain numbers for the
// Blender scripts, so both always use the same measurements.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Vector3 } from 'three';
import { makeHit } from '../src/physics/world.js';
import { Race } from '../src/race.js';
import { SUN_DIRECTION } from '../src/room/room.js';
import { TRACKS } from '../src/tracks/index.js';

const ACROSS = 10; // Steps across the road.
const DOWN = new Vector3(0, -1, 0);
const out = join(import.meta.dirname, '../blender/out');
mkdirSync(out, { recursive: true });
const item = ({ type, name, pos, size, r, h, quat, color, solid }) => ({ type, name, pos, size, r, h, quat: quat?.toArray(), color, solid });
const write = (name, data) => {
  writeFileSync(join(out, name), JSON.stringify(data));
  console.log(`Wrote blender/out/${name}`);
};

TRACKS.forEach((data, i) => {
  const race = new Race(data, { rivals: 0 });
  if (!i) write('room.json', { sun: SUN_DIRECTION, room: race.roomItems.map(item) });
  const hit = makeHit(), p = new Vector3();
  // What the middle of the road lies on, such as a ruler.
  const under = (s) => { p.copy(s.pos).y += 0.9; return race.world.raycast(p, DOWN, 1.8, hit) ? hit.shape.name : ''; };
  // Height of the surface under every point across the road.
  const heights = (s) => Array.from({ length: ACROSS + 1 }, (_, j) => {
    p.copy(s.pos).addScaledVector(s.right, (j / ACROSS - 0.5) * data.width).y += 0.9;
    const ok = race.world.raycast(p, DOWN, 1.8, hit) && !['pencil', 'spool'].includes(hit.shape.name);
    return ok ? hit.point.y : s.pos.y;
  });
  write(`track_${data.id}.json`, {
    id: data.id, width: data.width, step: race.track.step, look: data.look ?? {},
    items: race.trackItems.map(item), barriers: race.barriers.map(item), patches: data.patches ?? [],
    road: race.track.samples.map((s) => ({ s: s.s, pos: s.pos.toArray(), right: s.right.toArray(), gap: s.gap, on: under(s), y: heights(s) })),
  });
});
