import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Race, STEP } from '../src/race.js';
import data from '../src/tracks/homework-dash.js';

test('falling off anywhere returns the car within 2 seconds', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  let falls = 0, worst = 0;
  for (let i = 0; i < race.track.count; i += 5) {
    for (const side of [1, -1]) {
      race.restart();
      const smp = race.track.samples[i];
      race.progress.s = smp.s;
      race.car.reset(smp.pos.clone().setY(smp.pos.y + 0.6), smp.right.clone().multiplyScalar(side), 14);
      let left = null, before = race.player.falls;
      for (let t = 0; t < 6; t += STEP) {
        race.car.input.throttle = 1;
        race.step();
        // The clock starts when the car drops below the surface it drove off.
        if (left === null && race.car.pos.y < race.progress.sample?.pos.y - 0.3) left = t;
        if (race.player.falls > before) {
          if (left !== null) { falls++; worst = Math.max(worst, t - left); }
          break;
        }
        if (left !== null && race.car.grounded && race.player.fallTimer === 0) left = null;
      }
      const p = race.car.pos;
      assert.ok([p.x, p.y, p.z].every(Number.isFinite));
    }
  }
  console.log(`# ${falls} falls, slowest return ${worst.toFixed(2)} s`);
  assert.ok(falls > 5, `only ${falls} falls`);
  assert.ok(worst <= 2, `slowest return ${worst.toFixed(2)} s`);
});

test('the car returns onto solid road, never into a jump gap', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  for (let s = 0; s < race.track.length; s += 1) {
    const smp = race.track.respawnAt(s);
    assert.ok(!smp.gap);
    race.progress.s = s;
    race.player.returnToTrack();
    const height = race.car.pos.y;
    for (let i = 0; i < 60; i++) race.car.step(STEP);
    assert.ok(race.car.pos.y > height - 1.2, `fell after returning at ${s}`);
  }
});

test('the mattress bounces the car', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  race.autoReturn = false;
  race.car.reset(new Vector3(37, 18, 24), new Vector3(0, 0, 1));
  let low = Infinity, high = 0;
  for (let t = 0; t < 2.5; t += STEP) {
    race.step();
    if (race.car.pos.y < low && high === 0) low = race.car.pos.y;
    else if (race.car.vel.y > 0 || high) high = Math.max(high, race.car.pos.y);
  }
  assert.ok(high - low > 2, `bounce height ${high - low}`);
});
