import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, STEP } from '../src/race.js';
import { autopilot } from '../src/track/autopilot.js';
import data from '../src/tracks/homework-dash.js';

const drive = (race, seconds, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) { autopilot(race.car, race.track, race.progress.s); race.step(); each(); }
};

test('a steady driver finishes laps without falling, and gets real jump air', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  let air = 0;
  race.laps = 99;
  drive(race, 65, () => { air = Math.max(air, race.car.airTime); });
  assert.ok(race.progress.lap >= 4, `lap ${race.progress.lap}`);
  assert.equal(race.player.falls, 0);
  assert.ok(air > 0.6, `air time ${air}`);
  assert.ok(race.progress.bestLap > 12 && race.progress.bestLap < 25, `lap time ${race.progress.bestLap}`);
});

test('driving backwards over the line does not count laps', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  race.car.fwd.negate();
  race.car.reset(race.car.pos.clone(), race.car.fwd.clone());
  for (let t = 0; t < 4; t += STEP) { race.car.input.throttle = 1; race.car.input.steer = 0; race.step(); }
  assert.equal(race.progress.lap, 0);
});

test('the hidden shortcut can be driven and saves distance', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  const path = [[-31, 13.5], [-33.5, 16.8], [-38, 17.3], [-42.5, 17], [-45.2, 13], [-45.4, 5]];
  const near = race.track.samples.findIndex((s) => s.pos.z > 5 && s.pos.x > -32);
  const smp = race.track.samples[near];
  race.progress.s = smp.s; race.progress.total = race.progress.furthest = smp.s; race.progress.lap = 1;
  race.car.reset(smp.pos.clone().setY(smp.pos.y + 0.5), smp.tan, 10);
  let i = 0, t = 0;
  for (; t < 8 && i < path.length; t += STEP) {
    const dx = path[i][0] - race.car.pos.x, dz = path[i][1] - race.car.pos.z;
    if (Math.hypot(dx, dz) < 2.8) { i++; continue; }
    const f = race.car.fwd;
    race.car.input.steer = Math.max(-1, Math.min(1, Math.atan2(dx * -f.z + dz * f.x, dx * f.x + dz * f.z) * 3));
    race.car.input.throttle = race.car.speed < 10 ? 1 : 0;
    race.step();
  }
  assert.equal(i, path.length, `stopped at point ${i}, car ${race.car.pos.toArray()}`);
  assert.equal(race.player.falls, 0);
  assert.ok(race.progress.s > 105, `progress ${race.progress.s}`);
});
