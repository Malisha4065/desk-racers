import { Group, Quaternion, SpotLight, Vector3 } from 'three';
import { Race } from './race.js';
import { autopilot } from './track/autopilot.js';
import { buildRoomView } from './render/roomView.js';
import { buildCar } from './render/carModel.js';
import { PowerUpView } from './render/powerupView.js';
import { Puffs } from './render/puffs.js';
import { Skids } from './render/skids.js';
import { buildStartLine } from './render/startLine.js';
import { SunProbe } from './render/sunProbe.js';

const _quat = new Quaternion(), _dir = new Vector3();

// One race on one track, together with everything drawn for it.
export class Stage {
  constructor(scene, renderer, data, assets, options) {
    this.race = new Race(data, options);
    const { race } = this;
    this.group = new Group();
    scene.add(this.group);
    this.assets = assets;
    this.probe = new SunProbe(race.world);
    this.room = buildRoomView(assets, renderer, data.danger);
    this.group.add(this.room.group, buildStartLine(race.track, race.world, data.look?.road === 'cloth' ? 0.1 : 0.035));
    if (race.danger && !['paw', 'book'].includes(data.danger.type)) {
      this.rolls = new Vector3(0, 1, 0).cross(_dir.subVectors(race.danger.to, race.danger.from)).normalize();
    }
    if (data.dark) this.#addHeadlights();
    this.cars = race.racers.map((racer) => {
      const view = this.#car(racer.color, racer.model);
      return { racer, view, pos: view.root.position, quat: view.root.quaternion };
    });
    this.mine = this.cars.find((c) => c.racer.isPlayer);
    this.powerups = new PowerUpView(this.group, race.powerups, this.probe);
    this.puffs = new Puffs(this.group, this.mine.view.light);
    this.skids = new Skids(this.group);
    this.turn = 0;
    this.quality = null;
  }

  #car(color, model, ghost = false) {
    const view = buildCar(color, this.assets, { model, plain: this.room.plain, ghost });
    this.group.add(view.root);
    return view;
  }

  // Swaps the player's car model, for the car menu.
  showCar({ id, color }) {
    const old = this.mine.view;
    const view = this.#car(color, id);
    this.mine.racer.color = color;
    this.mine.racer.model = id;
    Object.assign(this.mine, { view, pos: view.root.position, quat: view.root.quaternion });
    view.setQuality(this.quality);
    this.probe.set(view.light, this.mine.racer.car.pos);
    old.root.removeFromParent();
    old.dispose();
  }

  setQuality(q) {
    this.quality = q;
    for (const { view } of this.cars) view.setQuality(q);
    this.ghost?.view.setQuality(q);
  }

  // Time trial: a see-through copy of the best lap so far.
  #updateGhost(dt) {
    const { trial, player } = this.race;
    if (!trial.best) return;
    if (this.ghost?.model !== trial.best.car) {
      this.ghost?.view.root.removeFromParent();
      this.ghost?.view.dispose();
      this.ghost = { model: trial.best.car, view: this.#car('#dff3ff', trial.best.car, true) };
      this.ghost.view.setQuality(this.quality);
      this.ghost.view.light.sun.value = 0.6;
    }
    const { root } = this.ghost.view;
    root.visible = player.progress.lap > 0 && trial.at(player.progress.lapTime, root.position, root.quaternion);
    // Fade out of the way when it is right where the player is looking.
    root.visible &&= root.position.distanceToSquared(this.mine.pos) > 0.6;
    this.ghost.view.setDetail(8);
  }

  // A real light on the player's car, switched on in the dark under the bed.
  #addHeadlights() {
    this.beam = new SpotLight('#ffe6b0', 0, 34, 0.85, 0.8, 1);
    this.group.add(this.beam, this.beam.target);
  }

  #updateHeadlights(dt) {
    const { pos, quat } = this.mine, b = this.race.track.data.dark;
    const inside = pos.x > b.min[0] && pos.x < b.max[0] && pos.z > b.min[1] && pos.z < b.max[1] && pos.y < b.under;
    this.beam.intensity += ((inside ? 75 : 0) - this.beam.intensity) * Math.min(1, dt * 5);
    this.beam.position.set(0, 0.5, 0.7).applyQuaternion(quat).add(pos);
    this.beam.target.position.set(0, -0.6, 9).applyQuaternion(quat).add(pos);
  }

  reset() {
    this.skids.clear();
    for (const { racer, view } of this.cars) this.probe.set(view.light, racer.car.pos);
  }

  // Lets the computer drive the player's car too.
  driveItself() {
    const { race } = this;
    race.autoDrive = () => {
      const { car, progress } = race;
      autopilot(car, race.track, progress.s, { cornerGrip: 17 });
      if (race.state === 'countdown') race.countdown = 0;
    };
  }

  // Shows every hidden thing once, so its material is ready before it is needed.
  showAll(on) {
    this.hidden ??= [];
    if (on) this.group.traverse((o) => { if (!o.visible) { this.hidden.push(o); o.visible = true; } });
    else { for (const o of this.hidden) o.visible = false; this.hidden = null; }
  }

  // k: how far we are between two physics steps, for smooth motion.
  update(dt, k, running, camera) {
    this.turn = (this.turn + 1) % this.cars.length;
    this.cars.forEach(({ racer, view, pos, quat }, i) => {
      const { car } = racer;
      pos.lerpVectors(car.prevPos, car.pos, k);
      quat.copy(_quat.slerpQuaternions(car.prevQuat, car.quat, k));
      if (running) view.update(racer, dt);
      // Checking light takes a few ray tests, so other cars take turns.
      if (racer.isPlayer) this.probe.follow(view.light, pos, dt);
      else if (i === this.turn) this.probe.follow(view.light, pos, dt * this.cars.length);
      view.setDetail(camera.position.distanceTo(pos));
    });
    if (this.room.ball) {
      const { danger } = this.race;
      this.room.ball.position.copy(danger.ball.c);
      // Round things roll. The paw and the book only slide.
      if (this.rolls) this.room.ball.quaternion.setFromAxisAngle(this.rolls, danger.roll);
      this.probe.follow(this.room.ballLight, danger.ball.c, dt, danger.ball.r + 0.3);
    }
    if (this.beam) this.#updateHeadlights(dt);
    if (this.race.trial) this.#updateGhost(dt);
    this.powerups.update(dt);
  }

  dispose() {
    this.group.removeFromParent();
    for (const { view } of this.cars) view.dispose();
    this.ghost?.view.dispose();
    this.skids.dispose();
    this.group.traverse((o) => { if (o.isMesh && o.material.userData.own) o.material.dispose(); });
  }
}
