import { autopilot } from '../track/autopilot.js';

const LANES = [-1.9, -0.95, 0, 0.95, 1.9];
const THINK = 0.1;
const LANE_SPEED = 2.6;

// Decides everything a computer car does: lane, speed, boost and power-ups.
// It presses the same buttons as the player and obeys the same physics.
export function driveComputer(racer, race, dt) {
  const { car, progress } = racer, { level, track } = race;
  racer.think -= dt;
  if (racer.think <= 0) {
    racer.think += THINK;
    racer.laneGoal = chooseLane(racer, race);
    car.pace = paceFor(racer, race);
  }
  const move = LANE_SPEED * dt;
  racer.lane += Math.max(-move, Math.min(move, racer.laneGoal - racer.lane));
  autopilot(car, track, progress.s, { offset: racer.lane, cornerGrip: level.cornerGrip });

  racer.boost = Math.min(1, racer.boost + level.boost * dt);
  car.input.boost = level.boost > 0 && (car.boosting || racer.boost > 0.5) && clearRoad(track, progress.s);

  if (racer.item && race.state === 'racing') useItem(racer, race, dt);
}

function paceFor(racer, race) {
  const { level, player } = race;
  // Each car is a little different, so the field spreads out.
  const own = level.pace * (race.track.data.rivalPace ?? 1) * (1.02 - racer.slot * 0.012);
  if (racer.finishTime !== null) return own * 0.8;
  const behind = Math.max(-1, Math.min(1, (player.progress.total - racer.progress.total) / 45));
  return own * (1 + (behind > 0 ? behind * level.catchUp : behind * level.easeOff));
}

function chooseLane(racer, race) {
  const { track, level } = race, { car, progress } = racer;
  const speed = Math.max(4, car.speed), reach = 3 + speed * level.look;
  const favourite = ((racer.slot % 3) - 1) * 0.9;
  const costs = LANES.map((lane) => Math.abs(lane - favourite) * 0.3 + Math.abs(lane - racer.lane) * 0.35);
  const add = (lat, width, cost) => LANES.forEach((lane, i) => { if (Math.abs(lane - lat) < width) costs[i] += cost; });

  for (const h of race.hazards) {
    const d = track.ahead(progress.s, h.s);
    if (d > -1 && d < reach + h.r) add(h.lat, h.r + 0.5, 6);
  }
  for (const t of race.powerups.things) {
    if (t.type === 'band') continue;
    const d = track.ahead(progress.s, t.s);
    if (d > 0 && d < reach) add(t.lat, t.r + 0.6, 6);
  }
  if (race.danger) {
    const d = track.ahead(progress.s, race.danger.s);
    if (d > 0 && d < reach + 4) add(race.dangerLateral(race.time + d / speed), race.danger.ball.r + 0.8, 7);
  }
  for (const other of race.racers) {
    if (other === racer) continue;
    const d = track.ahead(progress.s, other.progress.s);
    if (d > 0.4 && d < 7 && other.car.speed < speed + 1) add(other.lateral, 0.95, 2.5);
  }
  if (!racer.item) {
    for (const box of race.powerups.boxes) {
      const d = track.ahead(progress.s, box.s);
      if (box.wait === 0 && d > 0 && d < 18) add(box.lat, 0.5, -1.4);
    }
  }
  return LANES[costs.indexOf(Math.min(...costs))];
}

// Straight enough to boost, with no jump or bouncy ground coming up to overshoot.
function clearRoad(track, s) {
  for (let d = 0; d < 34; d += 2) {
    const smp = track.sampleAt(s + d);
    if (smp.gap || smp.bouncy || (d < 24 && Math.abs(smp.curvature) > 0.05)) return false;
  }
  return true;
}

function useItem(racer, race, dt) {
  racer.itemWait -= dt;
  if (racer.itemWait > 0) return;
  const { track } = race;
  let ready = true;
  if (racer.item === 'band') ready = race.powerups.targetFor(racer) !== null;
  else if (racer.item !== 'bubble') {
    ready = race.racers.some((o) => {
      const d = track.ahead(o.progress.s, racer.progress.s);
      return o !== racer && d > 2.5 && d < 14;
    });
  }
  // Nobody to use it on for a long time: use it anyway.
  if (ready || racer.itemWait < -8) race.powerups.use(racer);
}
