import { Vector3 } from 'three';

const _target = new Vector3();

// Drives a car along the track centre line. Used by the automatic tests now and
// as the starting point for the computer cars later.
export function autopilot(car, track, s, { cornerGrip = 26, offset = 0 } = {}) {
  const speed = Math.max(0, car.speed);
  const look = 3.2 + speed * 0.32;
  const smp = track.sampleAt(s + look);
  track.pointAt(s + look, _target).addScaledVector(smp.right, offset).sub(car.pos);
  const right = _target.x * -car.fwd.z + _target.z * car.fwd.x;
  const ahead = _target.x * car.fwd.x + _target.z * car.fwd.z;
  const angle = Math.atan2(right, ahead);
  let limit = Infinity;
  for (let d = 2; d < 4 + speed * 0.9; d += 2) {
    const c = Math.abs(track.sampleAt(s + d).curvature);
    if (c > 0.01) limit = Math.min(limit, Math.sqrt(cornerGrip / c + 2 * 14 * Math.max(0, d - 3)));
  }
  // Places where a sensible driver lifts off early, such as before a blind jump.
  for (const c of track.data.careful ?? []) {
    const at = track.wrap(s);
    if (at > c.from && at < c.to) limit = Math.min(limit, c.speed);
  }
  car.input.steer = Math.max(-1, Math.min(1, angle * 2.6));
  car.input.throttle = speed < limit ? 1 : 0;
  car.input.brake = speed > limit + 1.5 ? 0.7 : 0;
  car.input.drift = false;
}
