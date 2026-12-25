import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Race, STEP } from '../src/race.js';
import data from '../src/tracks/homework-dash.js';

// Open floor with plenty of space.
function onFloor(speed = 16) {
  const race = new Race(data, { rivals: 0, countdown: 0 });
  race.autoReturn = false;
  race.car.reset(new Vector3(18, 0.45, -8), new Vector3(0, 0, 1), speed);
  return race;
}
const turned = (race) => Math.atan2(race.car.vel.x, race.car.vel.z);

test('the car rests level and still', () => {
  const race = onFloor(0);
  for (let i = 0; i < 360; i++) race.step();
  assert.ok(race.car.vel.length() < 0.05, `moving ${race.car.vel.length()}`);
  assert.ok(race.car.up.y > 0.999 && race.car.wheelsDown === 4);
});

test('steering right goes right, and drifting turns tighter while keeping speed', () => {
  const run = (drift) => {
    const race = onFloor(17);
    Object.assign(race.car.input, { throttle: 1, steer: 1, drift });
    for (let i = 0; i < 96; i++) race.step();
    return { angle: -turned(race), speed: race.car.vel.length() };
  };
  const grip = run(false), slide = run(true);
  console.log(`# 0.8 s turn: grip ${(grip.angle * 57.3).toFixed(0)} deg at ${grip.speed.toFixed(1)} m/s, drift ${(slide.angle * 57.3).toFixed(0)} deg at ${slide.speed.toFixed(1)} m/s`);
  assert.ok(grip.angle > 0.5);
  assert.ok(slide.angle > grip.angle, 'drift should turn tighter');
  assert.ok(slide.speed > 11, `drift speed ${slide.speed}`);
});

test('random button mashing never breaks the car', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const race = new Race(data, { rivals: 0, countdown: 0 });
  const { input } = race.car;
  for (let i = 0; i < 120 * 120; i++) {
    if (i % 40 === 0) Object.assign(input, { throttle: rnd() > 0.2 ? 1 : 0, brake: rnd() > 0.9 ? 1 : 0, steer: Math.round(rnd() * 2 - 1), drift: rnd() > 0.6 });
    race.step();
    const { pos, vel, up } = race.car;
    assert.ok(Number.isFinite(pos.x + pos.y + pos.z), 'position broke');
    assert.ok(vel.length() < 45, `speed ${vel.length()}`);
    assert.ok(up.y > 0.2, 'car tipped over');
    assert.ok(pos.y > -0.5 && Math.abs(pos.x) < 51 && Math.abs(pos.z) < 43, `left the room ${pos.toArray()}`);
  }
});
