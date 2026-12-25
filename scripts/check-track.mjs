// Drives a track without graphics and reports problems.
// Run: node scripts/check-track.mjs <track id> [cornerGrip]
import { Race, STEP } from '../src/race.js';
import { autopilot } from '../src/track/autopilot.js';
import { TRACKS } from '../src/tracks/index.js';

const data = TRACKS.find((t) => t.id === process.argv[2]);
const grip = Number(process.argv[3] ?? 18);
const race = new Race(data, { rivals: 0, countdown: 0 });
const { track, car, player } = race;
race.laps = Infinity;
const at = (s) => { const p = track.sampleAt(s).pos; return `${s.toFixed(0)} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`; };
console.log(`length ${track.length.toFixed(0)} m, tightest corner ${(1 / Math.max(...track.samples.map((s) => Math.abs(s.curvature)))).toFixed(1)} m`);
// Steps in the road that are not marked as gaps.
track.samples.forEach((s, i) => {
  const n = track.samples[(i + 1) % track.count], d = n.pos.y - s.pos.y;
  if (Math.abs(d) > 0.75 && !s.gap && !n.gap) console.log(`  step of ${d.toFixed(2)} m at ${at(s.s)}`);
});
let falls = 0, air = 0, airAt = 0, hits = new Map(), wasAir = 0;
for (let t = 0; t < 150; t += STEP) {
  autopilot(car, track, race.progress.s, { cornerGrip: grip });
  race.step();
  if (car.airTime === 0 && wasAir > 0.35) console.log(t < 45 ? `  air ${wasAir.toFixed(2)} s, landed at ${at(race.progress.s)}, speed ${car.speed.toFixed(0)}` : '');
  wasAir = car.airTime;
  if (car.airTime > air) { air = car.airTime; airAt = race.progress.s; }
  if (car.impact > 4) { const k = Math.round(race.progress.s / 3) * 3; hits.set(k, Math.max(hits.get(k) ?? 0, car.impact)); }
  if (player.falls > falls) { falls = player.falls; if (falls < 9) console.log(`  FELL or stuck, back at ${at(race.progress.s)} t=${t.toFixed(0)}`); }
}
console.log(`laps ${race.progress.lap}, best ${race.progress.bestLap?.toFixed(1)} s, falls ${falls}, longest air ${air.toFixed(2)} s at ${airAt.toFixed(0)}`);
if (hits.size) console.log('bumps at', [...hits].map(([s, f]) => `${at(s)}:${f.toFixed(0)}`).slice(0, 8).join('  '));
