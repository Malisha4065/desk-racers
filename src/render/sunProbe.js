import { Vector3 } from 'three';
import { makeHit } from '../physics/world.js';
import { SUN_DIRECTION } from '../room/room.js';

const TO_SUN = new Vector3(...SUN_DIRECTION).normalize().negate();
const UP = new Vector3(0, 1, 0);
const SPOTS = [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];
const _ray = new Vector3(), _hit = makeHit();

// Works out how much light reaches a moving object, by looking towards the sun
// and straight up through the collision shapes.
export class SunProbe {
  constructor(world) { this.world = world; }

  measure(pos, lift = 0.8) {
    let sun = 0;
    for (const [x, z] of SPOTS) {
      _ray.set(pos.x + x, pos.y + lift, pos.z + z);
      if (!this.world.raycast(_ray, TO_SUN, 90, _hit)) sun += 1 / SPOTS.length;
    }
    _ray.set(pos.x, pos.y + lift, pos.z);
    const covered = this.world.raycast(_ray, UP, 9, _hit);
    return { sun, soft: covered ? 0.35 + 0.05 * _hit.dist : 1 };
  }

  // Fades towards the measured value so nothing flickers.
  follow(light, pos, dt, lift) {
    const to = this.measure(pos, lift), k = Math.min(1, dt * 10);
    light.sun.value += (to.sun - light.sun.value) * k;
    light.soft.value += (to.soft - light.soft.value) * k;
  }

  set(light, pos, lift) {
    const to = this.measure(pos, lift);
    light.sun.value = to.sun;
    light.soft.value = to.soft;
  }
}
