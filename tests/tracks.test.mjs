import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, STEP } from '../src/race.js';
import { autopilot } from '../src/track/autopilot.js';
import { TRACKS } from '../src/tracks/index.js';

for (const data of TRACKS) {
  test(`${data.name}: a steady driver gets round without falling`, () => {
    const race = new Race(data, { rivals: 0, countdown: 0 });
    race.laps = Infinity;
    for (let t = 0; t < 75; t += STEP) {
      autopilot(race.car, race.track, race.progress.s, { cornerGrip: 18 });
      race.step();
    }
    assert.ok(race.progress.lap >= 3, `only reached lap ${race.progress.lap}`);
    assert.ok(race.player.falls <= 1, `${race.player.falls} falls`);
  });

  test(`${data.name}: every return point is solid road`, () => {
    const race = new Race(data, { rivals: 0, countdown: 0 });
    for (let s = 0; s < race.track.length; s += 2) {
      race.restart();
      race.progress.s = s;
      race.player.returnToTrack();
      const smp = race.progress.sample;
      assert.ok(!smp.gap, `returned into a jump at ${s}`);
      for (let i = 0; i < 60; i++) race.car.step(STEP);
      assert.ok(race.car.pos.y > smp.pos.y - 1.5, `sank after returning at ${s}: ${race.car.pos.y} under ${smp.pos.y}`);
    }
  });

  test(`${data.name}: a full race finishes, and computer cars rarely fall`, () => {
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const race = new Race(data, { difficulty: 'normal', random });
    for (let t = 0; t < 170 && race.racers.some((r) => r.finishTime === null); t += STEP) {
      if (race.state !== 'finished') autopilot(race.car, race.track, race.progress.s, { cornerGrip: 18 });
      race.step();
    }
    assert.ok(race.racers.every((r) => r.finishTime !== null), race.racers.map((r) => `${r.name} ${r.finishTime}`).join());
    const falls = race.racers.reduce((n, r) => n + (r.isPlayer ? 0 : r.falls), 0);
    assert.ok(falls <= 15, `${falls} falls in one race`);
  });
}

// Drives through a list of [x, z] places, starting on the road at the first one.
function cut(id, path, speed = 9) {
  const race = new Race(TRACKS.find((t) => t.id === id), { rivals: 0, countdown: 0 });
  const [x, z, near = 0] = path[0];
  const smp = race.track.samples.filter((s) => s.s >= near).reduce((a, b) => (Math.hypot(b.pos.x - x, b.pos.z - z) < Math.hypot(a.pos.x - x, a.pos.z - z) ? b : a));
  Object.assign(race.progress, { s: smp.s, total: smp.s, furthest: smp.s, lap: 1, sample: smp });
  race.car.reset(smp.pos.clone().setY(smp.pos.y + 0.6), smp.tan, speed);
  if (race.danger) race.danger.ball.r = 0.01; // Only the route matters here.
  let i = 1, t = 0;
  for (; t < 14 && i < path.length; t += STEP) {
    const dx = path[i][0] - race.car.pos.x, dz = path[i][1] - race.car.pos.z, f = race.car.fwd;
    if (Math.hypot(dx, dz) < 2.6) { i++; continue; }
    race.car.input.steer = Math.max(-1, Math.min(1, Math.atan2(dx * -f.z + dz * f.x, dx * f.x + dz * f.z) * 3));
    race.car.input.throttle = race.car.speed < speed ? 1 : 0;
    race.step();
  }
  return { race, reached: i === path.length, i, time: t, gained: race.progress.total - smp.s, falls: race.player.falls };
}

const SHORTCUTS = {
  'under-the-bed': [[46.4, 12], [45, 17], [41, 18.7], [36, 18.7], [30, 19.4], [25.4, 23.4], [20, 23]],
  'grand-room-tour': [[46.4, 12, 100], [45, 17], [41, 18.7], [36, 18.7], [30, 20], [25, 25], [19, 24.6]],
  'pillow-peaks': [[43.6, 6], [41, -1], [37.5, -5], [32, -5.2], [27, -2], [29, 5]],
  'shelf-drop': [[30.4, -4], [32, 3], [37, 10], [43, 15.4], [46, 19]],
};
for (const [id, path] of Object.entries(SHORTCUTS)) {
  test(`${id}: the hidden shortcut works and saves distance`, () => {
    const r = cut(id, path);
    const driven = path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
    assert.ok(r.reached && r.falls === 0, `stopped at ${r.i}, falls ${r.falls}, ${r.race.car.pos.toArray().map((v) => v.toFixed(1))}`);
    assert.ok(r.gained > driven + 3, `road ${r.gained.toFixed(0)} m, shortcut ${driven.toFixed(0)} m`);
  });
}

test('Pillow Peaks: driving straight across the bed is not a shortcut', () => {
  const r = cut('pillow-peaks', [[30.5, 16], [33, 20], [38, 20], [43.4, 18], [43.6, 6]]);
  assert.ok(r.falls > 0 || r.gained < 20, `gained ${r.gained}`);
});

for (const data of TRACKS) {
  test(`${data.name}: cars wait on the grid and an eager driver survives the start`, () => {
    let seed = 9;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const race = new Race(data, { difficulty: 'normal', random });
    const from = race.racers.map((r) => r.car.pos.clone());
    while (race.state === 'countdown') race.step();
    race.racers.forEach((r, i) => {
      const moved = Math.hypot(r.car.pos.x - from[i].x, r.car.pos.z - from[i].z);
      assert.ok(moved < 0.2, `${r.name} rolled ${moved.toFixed(1)} m during the countdown`);
    });
    // Full throttle, never braking.
    for (let t = 0; t < 7; t += STEP) {
      autopilot(race.car, race.track, race.progress.s, { cornerGrip: 60 });
      Object.assign(race.car.input, { throttle: 1, brake: 0 });
      race.step();
    }
    assert.equal(race.player.falls, 0, `fell near ${race.car.pos.toArray().map((v) => v.toFixed(1))}`);
  });
}
