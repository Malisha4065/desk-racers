import { Color, Quaternion, Vector3 } from 'three';
import { STEP } from './race.js';
import { CAR_TUNING } from './physics/car.js';
import { TRACKS } from './tracks/index.js';
import { Input } from './core/input.js';
import { load, save } from './core/storage.js';
import { isOpen, recordLap, recordRace } from './core/progress.js';
import { carById } from './race/cars.js';
import { DIFFICULTIES } from './race/difficulty.js';
import { Ghost } from './race/ghost.js';
import { AutoQuality, QUALITY } from './render/quality.js';
import { loadTrackAssets } from './render/assets.js';
import { createScene } from './render/scene.js';
import { buildAtmosphere } from './render/atmosphere.js';
import { ChaseCamera } from './render/camera.js';
import { Stage } from './stage.js';
import { Sound } from './audio/sound.js';
import { Hud, clock, ordinal } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { createStats } from './debug/stats.js';

// F2 and F4 are left out of the public release (built with "--mode release").
const DEV_TOOLS = import.meta.env.MODE !== 'release';
const RESULTS_DELAY = 2.2;
const $ = (id) => document.getElementById(id);

const canvas = $('view');
const { renderer, scene, followSun, setReflection, resize, setQuality } = createScene(canvas);
const atmosphere = buildAtmosphere();
scene.add(atmosphere.group);
const input = new Input();
const stats = createStats(renderer);
const sound = new Sound(load('volumes', {}));
const chase = new ChaseCamera(null);
const hud = new Hud();
let stage = null, race = null, tuning = null, freecam = null;

// What the player picked last time.
const saved = load('choice', null) ?? {};
const choice = {
  mode: 'race',
  track: TRACKS.some((t, i) => t.id === saved.track && isOpen(i)) ? saved.track : TRACKS[0].id,
  car: carById(saved.car).id,
  difficulty: DIFFICULTIES[saved.difficulty] ? saved.difficulty : 'normal',
};
const auto = new AutoQuality('high');
let quality = QUALITY[load('quality', 'auto')] ? load('quality', 'auto') : 'auto';
const level = () => (quality === 'auto' ? auto.level : quality);
function applyQuality() {
  const q = QUALITY[level()];
  setQuality(q, chase.camera);
  atmosphere.setQuality(q);
  stage?.setQuality(q);
}

// Screens: loading, start, playing, paused, results. On the start screen the
// computer drives every car. The race keeps running behind the results so the
// other cars can finish.
let screen = 'loading';
let leftover = 0, last = performance.now(), clockTime = 0, sinceFinish = 0, unlocked = null;
const tmp = new Vector3(), tmpQuat = new Quaternion();
const FIRE = new Color('#ff9a3c'), SOAP = new Color('#bfeaff'), STAR = new Color('#ffd23c');

const menu = new Menu(choice, {
  click() { sound.start(); sound.play('click'); },
  choose() { save('choice', { track: choice.track, car: choice.car, difficulty: choice.difficulty }); },
  car(car) { stage?.showCar(car); },
  play: () => openTrack(true),
  resume: () => go('playing'),
  restart() { restart(); go('playing'); },
  quit: () => openTrack(false),
  quality(id) { quality = id; save('quality', id); auto.reset(); applyQuality(); },
  volume(id, v) { sound.start(); sound.setVolumes({ [id]: v }); save('volumes', sound.volumes); showMute(); },
  settings: () => ({ volumes: sound.volumes, quality, level: level() }),
  unlocked: () => unlocked,
});

function go(next) {
  screen = next;
  $('hud').hidden = next !== 'playing' && next !== 'paused';
  sound.hush(next === 'paused');
  if (next === 'playing') { sound.tune?.play(race.progress.lap >= race.laps); menu.hide(); canvas.focus(); } else menu.show(next, race);
}

function restart() {
  race.autoReturn = true;
  race.restart();
  sinceFinish = 0;
  leftover = 0;
  unlocked = null;
  stage.reset();
  chase.snap(race.car.pos, race.car.fwd);
  hud.reset();
}

// The start screen: every car races by itself while the camera circles.
function showOff() {
  restart();
  stage.driveItself();
}

// Loads the chosen track. Then starts driving, or shows it behind the start screen.
let opening = 0;
async function openTrack(drive) {
  const turn = ++opening;
  const data = TRACKS.find((t) => t.id === choice.track);
  const trial = drive && choice.mode === 'trial' ? new Ghost(load(`ghost-${data.id}`)) : null;
  screen = 'loading';
  sound.hush(true);
  menu.hide();
  $('hud').hidden = true;
  $('loading').hidden = false;
  $('loading-retry').hidden = true;
  $('loading-retry').onclick = () => openTrack(drive);
  try {
    const assets = await loadTrackAssets(data, (k) => {
      $('loading-bar').style.transform = `scaleX(${k.toFixed(3)})`;
      $('loading-text').textContent = k < 1 ? `Unpacking the toy box... ${Math.round(k * 100)}%` : 'Winding up the cars...';
    });
    if (turn !== opening) return;
    if (!scene.environment) setReflection(assets.reflection);
    stage?.dispose();
    stage = new Stage(scene, renderer, data, assets, { difficulty: choice.difficulty, car: choice.car, trial });
    race = hud.race = stage.race;
    chase.world = race.world;
    applyQuality();
    if (drive) restart(); else showOff();
    stage.update(0.01, 0, false, chase.camera);
    // Prepare every material now, so the race never stutters.
    stage.showAll(true);
    await renderer.compileAsync(scene, chase.camera);
    renderer.render(scene, chase.camera);
    stage.showAll(false);
    if (turn !== opening) return;
    if (DEV_TOOLS) Object.assign(window.__game, { race, stage });
    $('loading').hidden = true;
    auto.reset();
    go(drive ? 'playing' : 'start');
  } catch (e) {
    if (turn !== opening) return;
    console.error(e);
    $('loading-text').textContent = 'Loading failed. Check your connection and try again.';
    $('loading-retry').hidden = false;
  }
}

resize(chase.camera);
addEventListener('resize', () => resize(chase.camera));
// Browsers only allow sound after a real key press or click. Starting with a
// gamepad does not count, so wake the sound at the first chance.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { if (sound.ctx && screen !== 'paused') sound.ctx.resume(); });
addEventListener('blur', () => { if (screen === 'playing') go('paused'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'playing') go('paused'); });
$('fullscreen').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* not allowed here */ }
});
function setMute(on) {
  if (on) save('unmuted', sound.volumes);
  const back = load('unmuted', null);
  sound.setVolumes(on ? { music: 0, effects: 0 } : back?.effects || back?.music ? back : { music: 0.6, effects: 0.8 });
  save('volumes', sound.volumes);
  showMute();
}
const muted = () => !sound.volumes.music && !sound.volumes.effects;
function showMute() { $('mute').classList.toggle('off', muted()); $('mute').setAttribute('aria-pressed', String(muted())); }
$('mute').addEventListener('click', (e) => { e.currentTarget.blur(); sound.start(); setMute(!muted()); });
showMute();

function handlePress(action) {
  if (action === 'stats') stats.toggle();
  else if (action === 'mute') setMute(!muted());
  else if (screen === 'loading') return;
  else if (action === 'tuning') tuning?.toggle();
  else if (action === 'freecam') freecam?.toggle();
  else if (action === 'pause') {
    if (screen === 'playing') go('paused');
    else if (screen === 'paused') go('playing');
  } else if (action === 'escape' && screen === 'playing') go('paused');
  else if (screen !== 'playing') {
    if (action === 'confirm') menu.confirm();
    else if (action === 'back' || action === 'escape') menu.back();
    else if (action.startsWith('go-')) menu.move(action.slice(3));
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
// How loud something is at another car.
const loud = (racer) => (racer.isPlayer ? 1 : 1 / (1 + racer.car.pos.distanceToSquared(race.car.pos) * 0.02));
function burst(car, count, spread, size, color) {
  for (let i = 0; i < count; i++) stage.puffs.emit(tmp.copy(car.pos), spread, size, color);
}

let lastCount = 0, wasBoosting = false, wasFalling = false;
function afterStep() {
  const quiet = screen === 'start';
  const play = (name, amount) => { if (!quiet) sound.play(name, amount); };
  for (const { racer, view } of stage.cars) {
    const { car, isPlayer } = racer;
    if (car.landing > 2.5) {
      view.land(car.landing);
      if (near(racer)) burst(car, Math.min(10, car.landing), 1, 1);
      if (isPlayer) {
        shake(car.landing * 0.02);
        play(car.surface === 'mattress' ? 'boing' : 'land', car.landing / 12);
        if (car.landing > 8) hud.say(LANDING_WORDS[Math.floor(race.time) % 3], 0.9);
      }
    }
    if (isPlayer && car.impact > 3) { shake(car.impact * 0.02); burst(car, 4, 0.8, 1); play('bump', car.impact / 14); }
  }
  const count = race.state === 'countdown' ? Math.ceil(race.countdown) : 0;
  if (count && count !== lastCount) play('count');
  lastCount = count;
  if (race.car.boosting && !wasBoosting) play('boost');
  wasBoosting = race.car.boosting;
  const falling = race.player.fallTimer > 0.05;
  if (falling && !wasFalling) play('fall');
  wasFalling = falling;

  for (const { type, racer, detail } of race.events) {
    if (type === 'go') { hud.goUntil = race.time + 0.8; play('go'); continue; }
    if (type === 'spin') burst(racer.car, 9, 1.3, 1, STAR);
    if (type === 'pop') burst(racer.car, 12, 1.5, 0.8, SOAP);
    if (type === 'pickup' && near(racer)) burst(racer.car, 5, 1, 0.7, STAR);
    if (type === 'use' && loud(racer) > 0.2) play(detail);
    if ((type === 'spin' || type === 'pop') && loud(racer) > 0.2) play(type);
    if (!racer.isPlayer) continue;
    if (type === 'spin') { shake(0.2); hud.say('Spun out!', 1); }
    else if (type === 'pickup') play('pickup');
    else if (type === 'pop') hud.say('Bubble saved you!', 1);
    else if (type === 'bump') { shake(detail * 0.015); play('bump', detail / 12); }
    else if (type === 'returned') { chase.snap(racer.car.pos, racer.car.fwd); hud.say('Back on track!', 1); play('back'); }
    else if (type === 'lap') {
      const final = detail === race.laps;
      hud.say(final ? 'Final lap!' : `Lap ${detail}`, 1.4);
      play(final ? 'finalLap' : 'lap');
      if (final && !quiet) sound.tune?.play(true);
    } else if (type === 'best' && !quiet) {
      save(`ghost-${race.track.data.id}`, detail);
      recordLap(race.track.data.id, detail.time);
      hud.say(`Best lap! ${clock(detail.time)}`, 2.5);
      play('win');
    } else if (type === 'finish') {
      if (!quiet) unlocked = recordRace(race.track.data.id, racer.place);
      hud.say(`Finished ${racer.place}${ordinal(racer.place)}!`, 4);
      play(racer.place <= 3 ? 'win' : 'lose');
      if (!quiet) sound.tune?.play(false);
    }
  }
}

let trailTimer = 0;
function trails(dt) {
  trailTimer += dt;
  if (trailTimer < 0.03) return;
  trailTimer = 0;
  for (const { racer } of stage.cars) {
    const { car } = racer;
    const sliding = car.grounded && near(racer) && !!car.driftDir;
    for (const x of [0.36, -0.36]) {
      stage.skids.mark(`${racer.slot}${x}`, car, x, sliding);
      if (sliding) stage.puffs.emit(tmp.set(x, -0.34, -0.5).applyQuaternion(car.quat).add(car.pos), 0.35, 0.8);
    }
    if (car.boosting && near(racer)) stage.puffs.emit(tmp.set(0, -0.1, -1).applyQuaternion(car.quat).add(car.pos), 0.3, 0.6, FIRE);
  }
}

function engines() {
  const list = stage.cars.map(({ racer: { car, isPlayer } }) => ({ speed: car.speed, throttle: car.input.throttle, distance: isPlayer ? 0 : car.pos.distanceTo(race.car.pos) }))
    .sort((a, b) => a.distance - b.distance);
  const { car } = race;
  sound.update(list, { drift: car.grounded && car.driftDir ? 1 : 0, air: !car.grounded, boost: car.boosting, rough: car.grounded && car.surface === 'rug' ? 1 : 0, playing: screen === 'playing' || screen === 'results' });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const action of input.takePresses()) handlePress(action);
  if (screen === 'loading' || !stage) return;
  clockTime += dt;
  if (quality === 'auto' && auto.frame(dt)) applyQuality();

  if (screen !== 'paused') {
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
    if (screen === 'start') { if (race.state === 'finished') showOff(); }
    else if (race.state === 'finished') sinceFinish += dt;
    if (screen === 'playing' && sinceFinish > RESULTS_DELAY) go('results');
    trails(dt);
    stage.puffs.update(dt);
    if (screen === 'results') menu.updateResults();
    else if (screen === 'playing') hud.update();
  }
  engines();
  stage.update(dt, leftover / STEP, screen !== 'paused', chase.camera);
  const me = stage.mine;
  if (freecam?.active) freecam.update(dt);
  else if (screen === 'start') chase.circle(me.pos, clockTime, dt);
  else chase.update(me.pos, me.quat, race.car, screen === 'paused' ? 0.016 : dt);
  followSun(freecam?.active ? chase.camera.position : me.pos);
  atmosphere.update(clockTime, chase.camera, renderer.domElement.height);
  renderer.render(scene, chase.camera);
  stats.frame(dt, () => `surface    ${race.car.surface}\ntrack      ${race.progress.s.toFixed(0)} / ${race.track.length.toFixed(0)} m`);
}

if (DEV_TOOLS) {
  const [t, f] = await Promise.all([import('./debug/tuning.js'), import('./debug/freecam.js')]);
  tuning = t.createTuning(CAR_TUNING);
  freecam = f.createFreeCam(chase.camera, canvas, input);
  window.__game = { choice, auto, applyQuality, chase, scene, renderer, freecam, go, hud, sound, openTrack };
}
requestAnimationFrame(frame);
if (DEV_TOOLS) {
  const asked = new URLSearchParams(location.search).get('track');
  if (TRACKS.some((t) => t.id === asked)) choice.track = asked;
}
openTrack(false);
