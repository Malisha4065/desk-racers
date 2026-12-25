import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three';
import { SUN_DIRECTION } from '../room/room.js';

const SHADOW_AREA = 30;
const SHADOW_SIZE = 2048;

export function createScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color('#ffdca8');
  scene.fog = new Fog('#e9c497', 60, 210);
  scene.add(new HemisphereLight('#ffe9cf', '#9a7350', 1.55));

  const sun = new DirectionalLight('#ffcf8a', 4.2);
  const dir = new Vector3(...SUN_DIRECTION).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  Object.assign(sun.shadow.camera, { left: -SHADOW_AREA, right: SHADOW_AREA, top: SHADOW_AREA, bottom: -SHADOW_AREA, near: 1, far: 190 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // Keep the sharp shadow area around the car. Moving it in whole-metre steps
  // stops shadow edges from shimmering.
  const at = new Vector3(Infinity, 0, 0);
  function followSun(p) {
    const x = Math.round(p.x / 3) * 3, y = Math.round(p.y / 3) * 3, z = Math.round(p.z / 3) * 3;
    if (at.x === x && at.y === y && at.z === z) return;
    at.set(x, y, z);
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(dir, -120);
  }

  function resize(camera) {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  return { renderer, scene, followSun, resize };
}
