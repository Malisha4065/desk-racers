import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, STEP } from '../src/race.js';
import { autopilot } from '../src/track/autopilot.js';
import data from '../src/tracks/homework-dash.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

for (const difficulty of ['easy', 'normal', 'hard']) {
  test(`a full ${difficulty} race: everyone finishes 3 laps and places are fair`, () => {
    const race = new Race(data, { difficulty, random: seeded(5) });
    const start = race.car.pos.clone();
    let spins = 0, moved = 0;
    for (let t = 0; t < 120 && race.racers.some((r) => r.finishTime === null); t += STEP) {
      if (race.state !== 'finished') autopilot(race.car, race.track, race.progress.s, { cornerGrip: 18 });
      race.step();
      if (race.state === 'countdown') moved = Math.max(moved, Math.hypot(race.car.pos.x - start.x, race.car.pos.z - start.z));
      spins += race.events.filter((e) => e.type === 'spin').length;
      assert.deepEqual(race.racers.map((r) => r.place).sort(), [1, 2, 3, 4, 5, 6]);
    }
    assert.ok(moved < 0.3, 'cars must wait for Go');
    for (const r of race.racers) assert.ok(r.finishTime > 35, `${r.name} finished at ${r.finishTime}`);
    const times = race.standings.map((r) => r.finishTime);
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    assert.ok(spins > 0, 'power-ups should hit someone');
  });
}

test('drifting and big jumps fill the boost meter, and boosting is faster', () => {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  race.laps = 99;
  let jumped = 0, top = 0, topBoost = 0;
  for (let t = 0; t < 16; t += STEP) {
    autopilot(race.car, race.track, race.progress.s);
    race.step();
    top = Math.max(top, race.car.speed);
    jumped = Math.max(jumped, race.player.boost);
  }
  assert.ok(jumped > 0.2, `jump filled ${jumped}`);
  race.restart();
  race.player.boost = 0.2;
  Object.assign(race.car.input, { throttle: 1, steer: 1, drift: true, boost: false });
  race.car.vel.copy(race.car.fwd).multiplyScalar(12);
  for (let i = 0; i < 40; i++) race.step();
  assert.ok(race.player.boost > 0.25, `drift filled to ${race.player.boost}`);
  race.restart();
  race.player.boost = 1;
  race.car.input.drift = false;
  for (let t = 0; t < 14; t += STEP) {
    autopilot(race.car, race.track, race.progress.s);
    race.car.input.boost = race.progress.s > 40 && race.progress.s < 64;
    race.step();
    topBoost = Math.max(topBoost, race.car.speed);
  }
  assert.ok(topBoost > top + 3, `boost ${topBoost} against ${top}`);
});

// Two cars on the road, the player behind the other.
function duel() {
  const race = new Race(data, { rivals: 1, countdown: 0, random: seeded(3) });
  const [other] = race.racers, { player } = race;
  const put = (r, s) => {
    const smp = race.track.sampleAt(s);
    r.progress.s = smp.s; r.progress.total = r.progress.furthest = smp.s; r.progress.sample = smp;
    r.car.reset(smp.pos.clone().setY(smp.pos.y + 0.45), smp.tan, 0);
  };
  put(player, 40); put(other, 55);
  return { race, player, other };
}

test('the rubber band spins out the car ahead', () => {
  const { race, player, other } = duel();
  player.item = 'band';
  assert.ok(race.powerups.use(player));
  let spun = false;
  for (let i = 0; i < 240 && !spun; i++) { race.step(); spun = other.car.spin > 0; }
  assert.ok(spun);
  assert.equal(player.item, null);
});

test('the bubble blocks one hit, then it is gone', () => {
  const { race, player, other } = duel();
  other.shield = 5;
  assert.equal(other.hit(1), false);
  assert.equal(other.shield, 0);
  assert.equal(other.car.spin, 0);
  for (let i = 0; i < 120; i++) race.step();
  assert.equal(other.hit(1), true);
  player.item = 'bubble';
  race.powerups.use(player);
  assert.ok(player.shield > 5);
});

test('marbles spin and glue slows whoever follows', () => {
  for (const item of ['marbles', 'glue']) {
    const { race, player, other } = duel();
    other.item = item;
    race.powerups.use(other);
    // Park the owner further on, then drive the player straight over the spot.
    other.car.pos.y += 40;
    player.car.vel.copy(player.car.fwd).multiplyScalar(15);
    let hit = false;
    for (let i = 0; i < 240 && !hit; i++) {
      race.car.input.throttle = 1;
      race.step();
      hit = item === 'glue' ? player.car.sticky : player.car.spin > 0;
    }
    assert.ok(hit, item);
  }
});
