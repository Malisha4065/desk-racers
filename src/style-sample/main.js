// Stage 3 style sample, for approval: one finished car on one finished corner
// of the desk. Only part of the development version, never of the release.
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, EquirectangularReflectionMapping,
  Group, Mesh, MeshBasicMaterial, MultiplyBlending, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial,
  Scene, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Race, STEP } from '../race.js';
import { autopilot } from '../track/autopilot.js';
import data from '../tracks/homework-dash.js';
import { SUN_DIRECTION } from '../room/room.js';
import { blockMaterial, buildBlocks } from '../render/blockout.js';
import { ChaseCamera } from '../render/camera.js';
import { loadBakedLight, useBakedLight, useSunAmount } from '../render/bakedLight.js';
import { WHEEL_RADIUS } from '../physics/car.js';
import { makeHit } from '../physics/world.js';
import { LINEUP, PLAYER } from '../race/difficulty.js';

const $ = (id) => document.getElementById(id);
const models = './models/';
const FROM = 193, TO = 4; // The finished part of the track, in metres.
const CORNER_X = -6;

const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene = new Scene();
scene.background = new Color('#ffe3b5');

const race = new Race(data, { rivals: 0, countdown: 0 });
race.laps = Infinity;
const { car, track } = race;

const gltf = new GLTFLoader();
const [corner, toy, deskLight, wallLight, reflection] = await Promise.all([
  gltf.loadAsync(`${models}desk_corner.glb`), gltf.loadAsync(`${models}car.glb`),
  loadBakedLight(`${models}light_desk.webp`, `${models}sun_desk.webp`),
  loadBakedLight(`${models}light_wall.webp`, `${models}sun_wall.webp`),
  new HDRLoader().loadAsync(`${models}reflection.hdr`),
]);
reflection.mapping = EquirectangularReflectionMapping;
scene.environment = reflection;

const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
corner.scene.traverse((o) => {
  for (const key of ['map', 'normalMap', 'roughnessMap']) if (o.material?.[key]) o.material[key].anisotropy = anisotropy;
});
useBakedLight(corner.scene.getObjectByName('desk_corner'), deskLight);
useBakedLight(corner.scene.getObjectByName('wall_corner'), wallLight);
scene.add(corner.scene);

// The unfinished room, as dim plain blocks. Anything the corner replaces is
// left out or cut short.
const cut = new Set(['desk-main', 'windowsill', 'window-bar', 'wall-window-low', 'wall-window-high']);
const gone = (it) => (it.pos[0] > CORNER_X && ['notebook', 'eraser', 'pencil', 'plant', 'plant-pot', 'wall-window-right'].includes(it.name) && it.pos[2] < -14);
const blocks = [...race.roomItems, ...race.trackItems, ...race.barriers].filter((it) => !gone(it)).map((it) => {
  if (!cut.has(it.name)) return it;
  const x0 = it.pos[0] - it.size[0] / 2;
  return { ...it, size: [CORNER_X - x0, it.size[1], it.size[2]], pos: [(CORNER_X + x0) / 2, it.pos[1], it.pos[2]] };
});
const plain = buildBlocks(blocks, blockMaterial());
const noSun = { value: 0 };
const checker = plain.children[0].material.onBeforeCompile;
useSunAmount(plain, noSun);
const unlit = plain.children[0].material.onBeforeCompile;
plain.children[0].material.onBeforeCompile = (s) => { checker(s); unlit(s); };
plain.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
scene.add(plain);

// Sun: same strength, colour and direction as in Blender.
const sunDir = new Vector3(...SUN_DIRECTION).normalize();
const sun = new DirectionalLight(new Color().setRGB(1, 0.76, 0.47), 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 40 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

// The car: body and wheels stay separate so wheels spin and steer.
const model = toy.scene;
const part = (name) => model.getObjectByName(name);
const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((name) => {
  const o = part(name), steer = new Group(), side = o.rotation.y;
  steer.position.copy(o.position);
  o.position.set(0, 0, 0);
  o.parent.add(steer);
  steer.add(o);
  o.rotation.order = 'YXZ';
  return { o, steer, flip: Math.abs(side) > 1 ? -1 : 1, front: name.includes('_f') };
});
const key = part('key');
const sunOnCar = { value: 1 };
useSunAmount(model, sunOnCar);
let paint = null;
model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.name === 'car_paint') paint = o.material; } });
scene.add(model);

// Soft dark patch under the car, for places the sun does not reach.
const blob = document.createElement('canvas');
blob.width = blob.height = 128;
const g = blob.getContext('2d'), fade = g.createRadialGradient(64, 64, 8, 64, 64, 64);
fade.addColorStop(0, '#5a5048'); fade.addColorStop(0.5, '#a39a90'); fade.addColorStop(1, '#ffffff');
g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
const under = new Mesh(new PlaneGeometry(1.25, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(blob), blending: MultiplyBlending, premultipliedAlpha: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
scene.add(under);

// Dust floating in the light.
const DUST = 420, dust = new BufferGeometry(), dustPos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) dustPos.set([CORNER_X + Math.random() * 28, 15.2 + Math.random() * 9, -39 + Math.random() * 26], i * 3);
dust.setAttribute('position', new BufferAttribute(dustPos, 3));
const dot = document.createElement('canvas');
dot.width = dot.height = 32;
const dg = dot.getContext('2d'), dr = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
dr.addColorStop(0, '#fff'); dr.addColorStop(1, '#fff0');
dg.fillStyle = dr; dg.fillRect(0, 0, 32, 32);
scene.add(new Points(dust, new PointsMaterial({ map: new CanvasTexture(dot), color: '#ffe2ae', size: 0.075, transparent: true, opacity: 0.6, depthWrite: false })));

// Cameras
const chase = new ChaseCamera(race.world);
const free = new PerspectiveCamera(50, 1, 0.05, 260);
const orbit = new OrbitControls(free, renderer.domElement);
orbit.enableDamping = true;
orbit.minDistance = 1.2;
orbit.maxDistance = 40;
let view = 'drive';
const park = track.sampleAt(212);
const views = {
  drive: { label: 'Driving' },
  car: { label: 'Car close-up', from: [2.1, 1.0, 1.7], parked: true },
  desk: { label: 'Desk', at: [8.5, 15, -26.5], cam: [-3, 22, -11.5] },
  low: { label: 'Toy height', at: [13, 15.6, -31], cam: [3.4, 16.3, -36] },
};

function place(s, speed) {
  const smp = track.sampleAt(s), { progress } = race;
  progress.s = smp.s; progress.total = progress.furthest = smp.s; progress.sample = smp;
  car.reset(smp.pos.clone().setY(smp.pos.y + 0.44), smp.tan, speed);
}

function show(name) {
  view = name;
  const v = views[name];
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === name));
  place(v.parked ? 212 : FROM, v.parked ? 0 : 12);
  if (v.parked) {
    orbit.target.copy(park.pos).y += 0.5;
    free.position.copy(orbit.target).add(new Vector3(...v.from));
  } else if (v.cam) {
    orbit.target.set(...v.at);
    free.position.set(...v.cam);
  } else chase.snap(car.pos, car.fwd);
}

const bar = $('bar');
for (const [name, v] of Object.entries(views)) {
  const b = document.createElement('button');
  b.textContent = v.label;
  b.dataset.view = name;
  b.addEventListener('click', () => show(name));
  bar.append(b);
}
for (const { color, name } of [PLAYER, ...LINEUP]) {
  const b = document.createElement('button');
  b.className = 'swatch';
  b.title = b.ariaLabel = name;
  b.style.background = color;
  b.innerHTML = '&nbsp;';
  b.addEventListener('click', () => paint.color.set(color));
  bar.append(b);
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  for (const c of [free, chase.camera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();
show('drive');
$('note').textContent = 'Style sample. Drag to look around, scroll to zoom. Plain blocks are not finished yet.';

const hit = makeHit(), ray = new Vector3(), toSun = sunDir.clone().negate();
let last = performance.now(), leftover = 0, frames = 0, since = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  leftover += dt;
  while (leftover >= STEP) {
    leftover -= STEP;
    if (views[view].parked) Object.assign(car.input, { throttle: 0, brake: 0, steer: 0, drift: false, boost: false });
    else {
      autopilot(car, track, race.progress.s, { cornerGrip: 15 });
      car.input.throttle *= car.speed > 13 ? 0 : 1;
      const s = race.progress.s;
      if (s > TO && s < FROM - 4) { place(FROM, 12); chase.snap(car.pos, car.fwd); }
    }
    race.step();
  }
  model.position.lerpVectors(car.prevPos, car.pos, leftover / STEP);
  model.quaternion.slerpQuaternions(car.prevQuat, car.quat, leftover / STEP);
  for (const [i, w] of wheels.entries()) {
    // Wheels follow the suspension, plus the thickness of the paper.
    w.steer.position.y += (WHEEL_RADIUS + 0.022 - car.wheelDrop[i] - w.steer.position.y) * Math.min(1, dt * 25);
    if (w.front) w.steer.rotation.y = -car.steer * 0.45;
    w.o.rotation.x += w.flip * car.speed / WHEEL_RADIUS * dt;
  }
  key.rotation.z += (0.6 + car.speed * 0.6) * dt;
  under.position.copy(model.position).y -= 0.375;
  under.quaternion.copy(model.quaternion);

  // Is the sun blocked by the window frame, sill or wall?
  let lit = 0;
  for (const [x, z] of [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
    ray.copy(model.position).add(new Vector3(x, 0.8, z));
    if (!race.world.raycast(ray, toSun, 60, hit)) lit += 0.2;
  }
  sunOnCar.value += (lit - sunOnCar.value) * Math.min(1, dt * 12);

  sun.target.position.copy(model.position);
  sun.position.copy(model.position).addScaledVector(sunDir, -20);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] += Math.sin(now * 0.0002 + i) * 0.12 * dt;
    dustPos[i * 3 + 1] += Math.cos(now * 0.00031 + i * 1.7) * 0.10 * dt;
    dustPos[i * 3 + 2] += Math.sin(now * 0.00023 + i * 2.3) * 0.12 * dt;
  }
  dust.attributes.position.needsUpdate = true;

  const camera = view === 'drive' ? chase.camera : free;
  if (view === 'drive') chase.update(model.position, model.quaternion, car, dt);
  else orbit.update();
  renderer.render(scene, camera);
  frames++; since += dt;
  if (since > 0.5) {
    $('stats').textContent = `${Math.round(frames / since)} fps, ${renderer.info.render.triangles.toLocaleString('en')} triangles`;
    frames = since = 0;
  }
}
requestAnimationFrame(frame);
window.__sample = { show, race, renderer, free, orbit, scene, paint, sunOnCar };
