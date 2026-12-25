// Writes the room, the track's props and the road centre line as plain numbers
// for the Blender scripts, so both always use the same measurements.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Race } from '../src/race.js';
import { SUN_DIRECTION } from '../src/room/room.js';
import data from '../src/tracks/homework-dash.js';

const race = new Race(data, { rivals: 0 });
const item = ({ type, name, pos, size, r, h, quat, color }) => ({ type, name, pos, size, r, h, quat: quat?.toArray(), color });
const out = join(import.meta.dirname, '../blender/out');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'room.json'), JSON.stringify({
  sun: SUN_DIRECTION,
  room: race.roomItems.map(item),
  track: race.trackItems.map(item),
  barriers: race.barriers.map(item),
  width: data.width,
  step: race.track.step,
  road: race.track.samples.map((s) => ({ s: s.s, pos: s.pos.toArray(), right: s.right.toArray(), gap: s.gap })),
}));
console.log('Wrote blender/out/room.json');
