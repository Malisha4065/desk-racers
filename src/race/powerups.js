import { Vector3 } from 'three';
import { makeHit } from '../physics/world.js';

export const ITEMS = {
  band: 'Rubber band',
  marbles: 'Marble trap',
  glue: 'Glue puddle',
  bubble: 'Bubble shield',
};

const BOX_RADIUS = 1.15, BOX_RETURN = 4, BOX_SPREAD = 1.8;
const BAND_SPEED = 32, BAND_RANGE = 55, BAND_SPIN = 1;
const MARBLE_LIFE = 25, MARBLE_SPIN = 0.75;
const GLUE_LIFE = 14, GLUE_RADIUS = 1.6;
const BUBBLE_TIME = 8;
const DOWN = new Vector3(0, -1, 0);
const _hit = makeHit(), _p = new Vector3();

// Boxes on the road, and everything the racers throw or drop.
export class PowerUps {
  constructor(race) {
    this.race = race;
    const { track } = race;
    this.boxes = [];
    for (const s of track.data.pickups ?? []) {
      const smp = track.sampleAt(s);
      for (const lat of [-BOX_SPREAD, 0, BOX_SPREAD]) {
        this.boxes.push({ s: smp.s, lat, pos: smp.pos.clone().addScaledVector(smp.right, lat).setY(smp.pos.y + 0.75), wait: 0 });
      }
    }
    this.reset();
  }

  reset() {
    this.things = []; // Flying bands, marbles and glue.
    for (const b of this.boxes) b.wait = 0;
  }

  // Cars at the back get rubber bands more often, the leader gets defences.
  #choose(racer) {
    const { racers, random } = this.race;
    const back = (racer.place - 1) / Math.max(1, racers.length - 1);
    const odds = [['band', 0.12 + back * 0.55], ['marbles', 0.33 - back * 0.13], ['glue', 0.3 - back * 0.15], ['bubble', 0.25]];
    let roll = random() * odds.reduce((sum, o) => sum + o[1], 0);
    for (const [name, chance] of odds) if ((roll -= chance) <= 0) return name;
    return 'bubble';
  }

  #ground(pos) {
    _p.copy(pos).y += 0.3;
    return this.race.world.raycast(_p, DOWN, 8, _hit) ? _hit.point.y : null;
  }

  use(racer) {
    const { item, car } = racer, { race } = this, { track } = race;
    if (!item || car.spin > 0 || racer.fallTimer > 0) return false;
    racer.item = null;
    race.emit('use', racer, item);
    if (item === 'bubble') {
      racer.shield = BUBBLE_TIME;
      return true;
    }
    if (item === 'band') {
      this.things.push({
        type: 'band', owner: racer, target: this.targetFor(racer), pos: car.pos.clone(), dir: car.fwd.clone(),
        s: racer.progress.s + 1.2, lat: racer.lateral, left: BAND_RANGE, speed: Math.max(0, car.speed) * 0.5 + BAND_SPEED, life: 5,
        aim: racer.isPlayer ? 5 : race.level.aim,
      });
      return true;
    }
    const drop = (side, extra) => {
      const right = _p.set(-car.fwd.z, 0, car.fwd.x).normalize();
      const pos = car.pos.clone().addScaledVector(car.fwd, -1.7).addScaledVector(right, side);
      const y = this.#ground(pos);
      if (y === null) return;
      pos.y = y;
      const at = track.locate(pos);
      this.things.push({ owner: racer, pos, s: at.s, lat: at.lat, grace: 1.2, ...extra });
    };
    if (item === 'glue') drop(0, { type: 'glue', r: GLUE_RADIUS, life: GLUE_LIFE, max: GLUE_LIFE });
    else for (const side of [-1.1, 0, 1.1]) drop(side, { type: 'marble', r: 0.32, life: MARBLE_LIFE, max: MARBLE_LIFE });
    return true;
  }

  // The nearest car in front, if it is close enough to aim at.
  targetFor(racer) {
    let best = null, gap = BAND_RANGE - 10;
    for (const other of this.race.racers) {
      if (other === racer || other.fallTimer > 0) continue;
      const d = this.race.track.ahead(racer.progress.s, other.progress.s);
      if (d > 0.5 && d < gap) { gap = d; best = other; }
    }
    return best;
  }

  step(dt) {
    const { race } = this;
    for (const box of this.boxes) {
      if (box.wait > 0) { box.wait = Math.max(0, box.wait - dt); continue; }
      for (const racer of race.racers) {
        if (racer.item || racer.fallTimer > 0 || racer.car.pos.distanceToSquared(box.pos) > BOX_RADIUS ** 2) continue;
        racer.item = this.#choose(racer);
        racer.itemWait = 0.6 + race.random() * race.level.itemDelay;
        box.wait = BOX_RETURN;
        race.emit('pickup', racer, racer.item);
        break;
      }
    }

    for (const racer of race.racers) racer.car.sticky = false;
    for (const thing of this.things) {
      thing.life -= dt;
      if (thing.type === 'band') this.#stepBand(thing, dt);
      else this.#stepDropped(thing, dt);
    }
    this.things = this.things.filter((t) => t.life > 0);
  }

  // Bands follow the bends of the road, so they work around corners, and lean
  // towards their target.
  #stepBand(b, dt) {
    const { track, racers } = this.race;
    b.s += b.speed * dt;
    b.left -= b.speed * dt;
    if (b.left < 0) b.life = 0;
    const goal = b.target && b.target.fallTimer === 0 ? b.target.lateral : b.lat;
    b.lat += Math.max(-b.aim * dt, Math.min(b.aim * dt, goal - b.lat));
    b.lat = Math.max(-track.halfWidth, Math.min(track.halfWidth, b.lat));
    const smp = track.sampleAt(b.s);
    track.pointAt(b.s, b.pos).addScaledVector(smp.right, b.lat).y += 0.45;
    b.dir.copy(smp.tan);
    for (const racer of racers) {
      if (racer === b.owner || racer.car.pos.distanceToSquared(b.pos) > 1) continue;
      racer.hit(BAND_SPIN);
      b.life = 0;
      return;
    }
  }

  #stepDropped(t, dt) {
    t.grace -= dt;
    for (const racer of this.race.racers) {
      if (racer === t.owner && t.grace > 0) continue;
      const p = racer.car.pos;
      if (Math.abs(p.y - t.pos.y) > 0.9) continue;
      const d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z);
      if (t.type === 'glue') {
        if (d < t.r && racer.car.grounded && racer.shield === 0) racer.car.sticky = true;
      } else if (d < t.r + 0.5 && racer.safe === 0) {
        racer.hit(MARBLE_SPIN);
        t.life = 0;
        return;
      }
    }
  }
}
