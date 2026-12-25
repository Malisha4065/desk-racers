import { Quaternion, Vector3 } from 'three';
import { Race, STEP } from './race.js';
import { CAR_TUNING } from './physics/car.js';
import homeworkDash from './tracks/homework-dash.js';
import { Input } from './core/input.js';
import { createScene } from './render/scene.js';
import { blockMaterial, buildBlocks } from './render/blockout.js';
import { buildTrackView } from './render/trackView.js';
import { buildCar } from './render/carModel.js';
import { ChaseCamera } from './render/camera.js';
import { Puffs } from './render/puffs.js';
import { createStats } from './debug/stats.js';

// F2 and F4 are left out of the public release (built with "--mode release").
const DEV_TOOLS = import.meta.env.MODE !== 'release';
const $ = (id) => document.getElementById(id);

const canvas = $('view');
const race = new Race(homeworkDash);
const { renderer, scene, followSun, resize } = createScene(canvas);
const material = blockMaterial();
scene.add(buildBlocks(race.roomItems, material), buildBlocks([...race.trackItems, ...race.barriers], material));
const trackView = buildTrackView(race.track, race.world, race.danger);
scene.add(trackView.group);
const carView = buildCar();
scene.add(carView.root);
const puffs = new Puffs(scene);
const chase = new ChaseCamera(race.world);
const input = new Input();
const stats = createStats(renderer);

let tuning = null, freecam = null;
if (DEV_TOOLS) {
  const [t, f] = await Promise.all([import('./debug/tuning.js'), import('./debug/freecam.js')]);
  tuning = t.createTuning(CAR_TUNING);
  freecam = f.createFreeCam(chase.camera, canvas, input);
}

let playing = false, started = false;
let leftover = 0, last = performance.now(), messageUntil = 0;
const drawPos = new Vector3(), drawQuat = new Quaternion(), tmp = new Vector3();

resize(chase.camera);
addEventListener('resize', () => resize(chase.camera));

function setPlaying(on) {
  playing = on;
  started ||= on;
  $('menu').hidden = on;
  $('hud').hidden = !started;
  $('play').textContent = started ? 'Continue' : 'Play';
  $('menu-sub').textContent = started ? 'Paused' : 'Driving test';
  if (on) canvas.focus();
  else $('play').focus();
}
$('play').addEventListener('click', () => setPlaying(true));
addEventListener('blur', () => { if (playing) setPlaying(false); });
$('fullscreen').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* not allowed here */ }
});

function restart() {
  race.autoReturn = true;
  race.restart();
  chase.snap(race.car.pos, race.car.fwd);
  say('');
}

function say(text, seconds = 1.2) {
  $('message').textContent = text;
  messageUntil = race.time + seconds;
}

function handlePress(action) {
  if (action === 'pause') setPlaying(!playing);
  else if (action === 'stats') stats.toggle();
  else if (action === 'tuning') tuning?.toggle();
  else if (action === 'freecam') freecam?.toggle();
  else if (!playing) return;
  else if (action === 'enter' && freecam?.active) {
    chase.camera.getWorldDirection(tmp);
    race.autoReturn = false;
    race.fallTimer = 0;
    race.car.reset(chase.camera.position, tmp);
    freecam.toggle();
    chase.snap(race.car.pos, race.car.fwd);
    say('Free driving. Press R to go back to the track', 3);
  } else if (freecam?.active) return;
  else if (action === 'camera') chase.next();
  else if (action === 'restart') restart();
}

const LANDING_WORDS = ['Boing!', 'Whee!', 'Big air!'];

function afterStep() {
  const { car } = race;
  if (car.landing > 2.5) {
    carView.land(car.landing);
    chase.shake = Math.min(0.25, car.landing * 0.02);
    for (let i = 0; i < Math.min(14, car.landing * 1.5); i++) puffs.emit(tmp.copy(car.pos).setY(car.pos.y - 0.35), 1);
    if (car.landing > 8) say(LANDING_WORDS[Math.floor(race.time) % 3], 0.9);
  }
  if (car.impact > 3) {
    chase.shake = Math.max(chase.shake, Math.min(0.2, car.impact * 0.02));
    for (let i = 0; i < 4; i++) puffs.emit(tmp.copy(car.pos).addScaledVector(car.fwd, 0.7), 0.8);
  }
  if (race.justReturned) {
    chase.snap(car.pos, car.fwd);
    say('Back on track!', 1);
  }
}

const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

function updateHud() {
  const { car, progress } = race;
  $('speed').textContent = Math.round(Math.abs(car.speed) * 3.6);
  $('lap').textContent = race.autoReturn ? `Lap ${Math.max(1, progress.lap)}` : 'Free driving';
  $('time').textContent = clock(progress.lapTime);
  $('best').textContent = progress.bestLap ? `Last ${clock(progress.lastLap)}   Best ${clock(progress.bestLap)}` : '';
  if (progress.wrongWay > 0.8 && race.autoReturn) say('Wrong way!', 0.3);
  if (race.time > messageUntil && $('message').textContent) $('message').textContent = '';
  $('fade').classList.toggle('on', race.fallTimer > 0.42);
}

let puffTimer = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const action of input.takePresses()) handlePress(action);

  if (playing) {
    if (freecam?.active) Object.assign(race.car.input, { steer: 0, throttle: 0, brake: 0, drift: false });
    else if (!race.autoDrive) input.readInto(race.car.input);
    // Physics always runs at 120 steps per second, whatever the frame rate.
    leftover += dt;
    while (leftover >= STEP) {
      race.autoDrive?.();
      race.step();
      afterStep();
      leftover -= STEP;
    }
    const { car } = race;
    puffTimer += dt;
    if (car.driftDir && car.grounded && puffTimer > 0.03) {
      puffTimer = 0;
      for (const x of [0.36, -0.36]) puffs.emit(tmp.set(x, -0.34, -0.5).applyQuaternion(car.quat).add(car.pos), 0.35, 0.8);
    }
    puffs.update(dt);
    carView.update(car, dt);
    updateHud();
  }

  const { car } = race, k = leftover / STEP;
  drawPos.lerpVectors(car.prevPos, car.pos, k);
  drawQuat.slerpQuaternions(car.prevQuat, car.quat, k);
  carView.root.position.copy(drawPos);
  carView.root.quaternion.copy(drawQuat);
  if (trackView.ball) {
    trackView.ball.position.copy(race.danger.ball.c);
    trackView.ball.rotation.z = race.danger.roll;
  }
  if (freecam?.active) freecam.update(dt);
  else chase.update(drawPos, drawQuat, car, playing ? dt : 0.016);
  followSun(freecam?.active ? chase.camera.position : drawPos);
  renderer.render(scene, chase.camera);
  stats.frame(dt, () => `surface    ${car.surface}\ntrack      ${race.progress.s.toFixed(0)} / ${race.track.length.toFixed(0)} m`);
}

chase.snap(race.car.pos, race.car.fwd);
if (DEV_TOOLS) window.__game = { race, chase, scene, renderer, setPlaying, freecam };
requestAnimationFrame(frame);
