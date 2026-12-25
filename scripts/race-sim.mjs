// Races the computer cars against a scripted player, without graphics.
// Run: node scripts/race-sim.mjs <track id> <difficulty> [skill 0-1] [races] [car]
import { Race, STEP } from '../src/race.js';
import { autopilot } from '../src/track/autopilot.js';
import { TRACKS } from '../src/tracks/index.js';

const [id, difficulty = 'normal', skill = 0.6, races = 3, car = 'windup'] = process.argv.slice(2);
const data = TRACKS.find((t) => t.id === id);
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const places = [], times = [], rivals = [], falls = [], lost = [];
for (let n = 0; n < Number(races); n++) {
  const r = new Race(data, { difficulty, random, car });
  let held = 0;
  for (let t = 0; t < 170 && r.racers.some((x) => x.finishTime === null); t += STEP) {
    if (r.state !== 'finished') {
      autopilot(r.car, r.track, r.progress.s, { cornerGrip: 10 + 14 * skill });
      r.car.pace = 0.8 + 0.2 * skill;
      if (r.player.item) { held += STEP; if (held > 2) { r.powerups.use(r.player); held = 0; } }
    }
    r.step();
  }
  const others = r.racers.filter((x) => !x.isPlayer);
  places.push(r.player.place);
  times.push(r.player.finishTime?.toFixed(0) ?? 'never');
  rivals.push(others.map((x) => x.finishTime?.toFixed(0) ?? 'never').join('/'));
  falls.push(others.reduce((a, x) => a + x.falls, 0));
  lost.push(r.player.falls);
}
console.log(`${id} ${difficulty} skill ${skill} ${car}: player places ${places}  times ${times}  rivals ${rivals.join(' ')}  rival falls ${falls}  player falls ${lost}`);
