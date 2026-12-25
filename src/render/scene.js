import { ACESFilmicToneMapping, Color, DataTexture, DirectionalLight, LinearFilter, LinearSRGBColorSpace, PCFShadowMap, RGBAFormat, Scene, Vector3, WebGLRenderer } from 'three';
import { SUN_DIRECTION } from '../room/room.js';
import { REFLECTION } from './assets.js';

const SHADOW_AREA = 20;

export function createScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color('#ffe0b0'); // Evening sky behind the window.

  // Strength, colour and direction match the sun in blender/light.py.
  const sun = new DirectionalLight(new Color().setRGB(1, 0.76, 0.47), 9);
  const dir = new Vector3(...SUN_DIRECTION).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SHADOW_AREA, right: SHADOW_AREA, top: SHADOW_AREA, bottom: -SHADOW_AREA, near: 1, far: 110 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  // Keep the sharp shadow area around the car. Moving it in steps stops shadow
  // edges from shimmering.
  const at = new Vector3(Infinity, 0, 0);
  function followSun(p) {
    const x = Math.round(p.x / 3) * 3, y = Math.round(p.y / 3) * 3, z = Math.round(p.z / 3) * 3;
    if (at.x === x && at.y === y && at.z === z) return;
    at.set(x, y, z);
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(dir, -60);
  }

  // Reflections of the room, for paint, metal and plastic.
  function setReflection({ pixels, width, height, type }) {
    const t = new DataTexture(pixels, width, height, RGBAFormat, type);
    t.colorSpace = LinearSRGBColorSpace;
    t.minFilter = t.magFilter = LinearFilter;
    t.mapping = REFLECTION;
    t.flipY = true;
    t.needsUpdate = true;
    scene.environment = t;
  }

  let sharpness = 1.5;
  function resize(camera) {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpness));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  function setQuality(q, camera) {
    sharpness = q.pixels;
    resize(camera);
    sun.shadow.radius = q.soft ? 2 : 1;
    if (sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  }
  return { renderer, scene, sun, followSun, setReflection, resize, setQuality };
}
