import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Race, STEP } from '../src/race.js';
import { Ghost } from '../src/race/ghost.js';
import { CARS } from '../src/race/cars.js';
import { autopilot } from '../src/track/autopilot.js';
import { TRACKS } from '../src/tracks/index.js';
import { isOpen, places, recordRace } from '../src/core/progress.js';

test('a time trial records the best lap and the ghost follows the same road', () => {
  const ghost = new Ghost(null);
  const race = new Race(TRACKS[0], { trial: ghost, countdown: 0 });
  assert.equal(race.racers.length, 1);
  assert.equal(race.powerups.boxes.length, 0);
  let bests = 0;
  for (let t = 0; t < 45; t += STEP) {
    autopilot(race.car, race.track, race.progress.s, { cornerGrip: 20 });
    race.step();
    bests += race.events.filter((e) => e.type === 'best').length;
  }
  assert.ok(bests >= 1);
  assert.ok(Math.abs(ghost.best.time - race.progress.bestLap) < 0.01);
  const again = new Ghost(JSON.parse(JSON.stringify(ghost.best)));
  const p = new Vector3(), q = new Quaternion();
  for (let t = 0; t < ghost.best.time - 0.2; t += 0.5) {
    assert.ok(again.at(t, p, q), `ghost missing at ${t}`);
    assert.ok(Math.abs(race.track.locate(p).lat) < 4, `ghost off the road at ${t}`);
  }
  assert.ok(JSON.stringify(ghost.best).length < 60000);
});

test('damaged ghost saves are ignored', () => {
  for (const bad of [undefined, null, 5, {}, { path: 'x', time: 3 }, { path: [1, 2, null, 4, 5, 6, 7, 8, 9, 1, 2, 3], time: 2 }]) assert.equal(new Ghost(bad).best, null);
});

test('finishing in the top 3 opens the next track, fourth place does not', () => {
  assert.ok(isOpen(0));
  assert.ok(!isOpen(1));
  assert.equal(recordRace(TRACKS[0].id, 4), null);
  assert.ok(!isOpen(1));
  assert.equal(recordRace(TRACKS[0].id, 3), TRACKS[1]);
  assert.ok(isOpen(1) && !isOpen(2));
  assert.equal(recordRace(TRACKS[0].id, 5), null);
  assert.equal(places()[TRACKS[0].id], 3); // The best result is kept.
  assert.equal(recordRace(TRACKS.at(-1).id, 1), null);
});

test('all four cars can finish a lap, and none is far faster than the others', () => {
  const best = CARS.map(({ id }) => {
    const race = new Race(TRACKS[0], { rivals: 0, countdown: 0, car: id });
    race.laps = Infinity;
    for (let t = 0; t < 55; t += STEP) { autopilot(race.car, race.track, race.progress.s, { cornerGrip: 20 }); race.step(); }
    assert.ok(race.progress.bestLap, `${id} never finished a lap`);
    return race.progress.bestLap;
  });
  console.log('# best laps', CARS.map((c, i) => `${c.id} ${best[i].toFixed(2)}`).join(', '));
  assert.ok(Math.max(...best) / Math.min(...best) < 1.08, best.join());
});
