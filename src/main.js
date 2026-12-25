import { Color, Quaternion, Vector3 } from 'three';
import { Race, STEP } from './race.js';
import { CAR_TUNING } from './physics/car.js';
import homeworkDash from './tracks/homework-dash.js';
import { Input } from './core/input.js';
import { load, save } from './core/storage.js';
import { createScene } from './render/scene.js';
import { blockMaterial, buildBlocks } from './render/blockout.js';
import { buildTrackView } from './render/trackView.js';
import { buildCar } from './render/carModel.js';
import { PowerUpView } from './render/powerupView.js';
import { ChaseCamera } from './render/camera.js';
import { Puffs } from './render/puffs.js';
import { Hud, ordinal } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { createStats } from './debug/stats.js';

// F2 and F4 are left out of the public release (built with "--mode release").
const DEV_TOOLS = import.meta.env.MODE !== 'release';
const RESULTS_DELAY = 2.2;
const $ = (id) => document.getElementById(id);

const canvas = $('view');
const race = new Race(homeworkDash, { difficulty: load('difficulty', 'normal') });
const { renderer, scene, followSun, resize } = createScene(canvas);
const material = blockMaterial();
scene.add(buildBlocks(race.roomItems, material), buildBlocks([...race.trackItems, ...race.barriers], material));
const trackView = buildTrackView(race.track, race.world, race.danger);
scene.add(trackView.group);
const views = race.racers.map((racer) => {
  const view = buildCar(racer.color);
  scene.add(view.root);
  return { racer, view, pos: view.root.position, quat: view.root.quaternion };
});
const mine = views.find((v) => v.racer.isPlayer);
const powerupView = new PowerUpView(scene, race.powerups);
const puffs = new Puffs(scene);
const chase = new ChaseCamera(race.world);
const input = new Input();
const stats = createStats(renderer);
const hud = new Hud(race);

let tuning = null, freecam = null;
if (DEV_TOOLS) {
  const [t, f] = await Promise.all([import('./debug/tuning.js'), import('./debug/freecam.js')]);
  tuning = t.createTuning(CAR_TUNING);
  freecam = f.createFreeCam(chase.camera, canvas, input);
}

// Screens: start, playing, paused, results. The race keeps running behind the
// results so the other cars can finish.
let screen = 'start';
let leftover = 0, last = performance.now(), sinceFinish = 0;
const tmp = new Vector3(), tmpQuat = new Quaternion();
const FIRE = new Color('#ff9a3c'), SOAP = new Color('#bfeaff'), STAR = new Color('#ffd23c');

const menu = new Menu(race, {
  onPlay() {
    if (screen !== 'paused') restart();
    go('playing');
  },
  onQuit() { restart(); go('start'); },
  onLevel(id) { race.setDifficulty(id); save('difficulty', id); },
});

function go(next) {
  screen = next;
  $('hud').hidden = next === 'start' || next === 'results';
  if (next === 'playing') { menu.hide(); canvas.focus(); } else menu.show(next);
}

function restart() {
  race.autoReturn = true;
  race.restart();
  sinceFinish = 0;
  leftover = 0;
  chase.snap(race.car.pos, race.car.fwd);
  hud.reset();
}

resize(chase.camera);
addEventListener('resize', () => resize(chase.camera));
addEventListener('blur', () => { if (screen === 'playing') go('paused'); });
$('fullscreen').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* not allowed here */ }
});

function handlePress(action) {
  if (action === 'stats') stats.toggle();
  else if (action === 'tuning') tuning?.toggle();
  else if (action === 'freecam') freecam?.toggle();
  else if (action === 'pause') {
    if (screen === 'playing') go('paused');
    else if (screen === 'paused') go('playing');
  } else if (screen !== 'playing') {
    if (action === 'confirm') $('play').click();
  } else if (freecam?.active) {
    if (action === 'enter') dropCar();
  } else if (action === 'camera') chase.next();
  else if (action === 'restart') restart();
  else if (action === 'powerup' && race.state === 'racing') race.powerups.use(race.player);
}

// Free camera extra: put the car down anywhere in the room.
function dropCar() {
  chase.camera.getWorldDirection(tmp);
  race.autoReturn = false;
  race.player.fallTimer = 0;
  race.car.reset(chase.camera.position, tmp);
  freecam.toggle();
  chase.snap(race.car.pos, race.car.fwd);
  hud.say('Free driving. Press R to go back to the race', 3);
}

const LANDING_WORDS = ['Boing!', 'Whee!', 'Big air!'];
const shake = (amount) => { chase.shake = Math.max(chase.shake, Math.min(0.25, amount)); };
const near = (racer) => racer.isPlayer || racer.car.pos.distanceToSquared(race.car.pos) < 900;
function burst(car, count, spread, size, color) {
  for (let i = 0; i < count; i++) puffs.emit(tmp.copy(car.pos), spread, size, color);
}

function afterStep() {
  for (const { racer, view } of views) {
    const { car, isPlayer } = racer;
    if (car.landing > 2.5) {
      view.land(car.landing);
      if (near(racer)) burst(car, Math.min(10, car.landing), 1, 1);
      if (isPlayer) {
        shake(car.landing * 0.02);
        if (car.landing > 8) hud.say(LANDING_WORDS[Math.floor(race.time) % 3], 0.9);
      }
    }
    if (isPlayer && car.impact > 3) { shake(car.impact * 0.02); burst(car, 4, 0.8, 1); }
  }
  for (const { type, racer, detail } of race.events) {
    if (type === 'go') { hud.goUntil = race.time + 0.8; continue; }
    if (type === 'spin') burst(racer.car, 9, 1.3, 1, STAR);
    if (type === 'pop') burst(racer.car, 12, 1.5, 0.8, SOAP);
    if (type === 'pickup' && near(racer)) burst(racer.car, 5, 1, 0.7, STAR);
    if (!racer.isPlayer) continue;
    if (type === 'spin') { shake(0.2); hud.say('Spun out!', 1); }
    else if (type === 'pop') hud.say('Bubble saved you!', 1);
    else if (type === 'bump') shake(detail * 0.015);
    else if (type === 'returned') { chase.snap(racer.car.pos, racer.car.fwd); hud.say('Back on track!', 1); }
    else if (type === 'lap') hud.say(detail === race.laps ? 'Final lap!' : `Lap ${detail}`, 1.4);
    else if (type === 'finish') hud.say(`Finished ${racer.place}${ordinal(racer.place)}!`, 4);
  }
}

let trailTimer = 0;
function trails(dt) {
  trailTimer += dt;
  if (trailTimer < 0.03) return;
  trailTimer = 0;
  for (const { racer } of views) {
    const { car } = racer;
    if (!car.grounded || !near(racer)) continue;
    if (car.driftDir) for (const x of [0.36, -0.36]) puffs.emit(tmp.set(x, -0.34, -0.5).applyQuaternion(car.quat).add(car.pos), 0.35, 0.8);
    if (car.boosting) puffs.emit(tmp.set(0, -0.1, -1).applyQuaternion(car.quat).add(car.pos), 0.3, 0.7, FIRE);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const action of input.takePresses()) handlePress(action);

  const running = screen === 'playing' || screen === 'results';
  if (running) {
    if (freecam?.active) Object.assign(race.car.input, { steer: 0, throttle: 0, brake: 0, drift: false, boost: false });
    else if (!race.autoDrive) input.readInto(race.car.input);
    // Physics always runs at 120 steps per second, whatever the frame rate.
    leftover += dt;
    while (leftover >= STEP) {
      race.autoDrive?.();
      race.step();
      afterStep();
      leftover -= STEP;
    }
    if (race.state === 'finished') sinceFinish += dt;
    if (screen === 'playing' && sinceFinish > RESULTS_DELAY) go('results');
    trails(dt);
    puffs.update(dt);
    for (const { racer, view } of views) view.update(racer, dt);
    if (screen === 'results') menu.updateResults();
    else hud.update();
  }
  powerupView.update(dt);

  const k = leftover / STEP;
  for (const { racer: { car }, pos, quat } of views) {
    pos.lerpVectors(car.prevPos, car.pos, k);
    quat.copy(tmpQuat.slerpQuaternions(car.prevQuat, car.quat, k));
  }
  if (trackView.ball) {
    trackView.ball.position.copy(race.danger.ball.c);
    trackView.ball.rotation.z = race.danger.roll;
  }
  if (freecam?.active) freecam.update(dt);
  else chase.update(mine.pos, mine.quat, race.car, running ? dt : 0.016);
  followSun(freecam?.active ? chase.camera.position : mine.pos);
  renderer.render(scene, chase.camera);
  stats.frame(dt, () => `surface    ${race.car.surface}\ntrack      ${race.progress.s.toFixed(0)} / ${race.track.length.toFixed(0)} m`);
}

chase.snap(race.car.pos, race.car.fwd);
go('start');
if (DEV_TOOLS) window.__game = { race, chase, scene, renderer, freecam, go, hud };
requestAnimationFrame(frame);
