import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  Points, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { SUN_DIRECTION } from '../room/room.js';

const DIR = new Vector3(...SUN_DIRECTION).normalize();

// Out of focus evening garden behind the window.
function outside() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#9cc4d8'); sky.addColorStop(0.45, '#ffe0a6'); sky.addColorStop(0.75, '#ffc27a'); sky.addColorStop(1, '#e8a468');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  const glow = g.createRadialGradient(200, 60, 4, 200, 60, 170);
  glow.addColorStop(0, '#fffbe6'); glow.addColorStop(0.25, '#fff0c0aa'); glow.addColorStop(1, '#fff0c000');
  g.fillStyle = glow;
  g.fillRect(0, 0, 512, 256);
  g.filter = 'blur(9px)';
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [color, base, size] of [['#b9b878', 205, 34], ['#8fa062', 226, 40], ['#6f8a55', 246, 36]]) {
    g.fillStyle = color;
    for (let x = -20; x < 540; x += 22) { g.beginPath(); g.arc(x + rnd() * 16, base + rnd() * 18, size * (0.6 + rnd() * 0.6), 0, 7); g.fill(); }
    g.fillRect(0, base + 8, 512, 60);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(420, 150), new MeshBasicMaterial({ map: t, color: '#ffffff' }));
  mesh.material.color.multiplyScalar(1.5);
  mesh.position.set(-14, 38, -110);
  return mesh;
}

// Soft sheets of light that follow the sun from the window into the room.
function shafts() {
  const pos = [], uv = [], idx = [], length = 62;
  for (const [x0, x1] of [[-39, -28], [-27, -15], [-13, -2], [-1, 11]]) {
    for (let k = 0; k < 4; k++) {
      const x = x0 + (x1 - x0) * (k + 0.5) / 4, b = pos.length / 3;
      for (const [y, v] of [[21, 0], [43, 1]]) for (const d of [0, length]) {
        pos.push(x + DIR.x * d, y + DIR.y * d, -40 + DIR.z * d);
        uv.push(d / length, v);
      }
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float time;
      void main() {
        float a = smoothstep(0.0, 0.10, vUv.x) * (1.0 - smoothstep(0.15, 0.95, vUv.x));
        a *= smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        a *= 0.75 + 0.25 * sin(vUv.y * 21.0 + vP.x * 0.8 + time * 0.12) * sin(vUv.x * 7.0 - time * 0.09);
        a *= smoothstep(0.5, 7.0, distance(cameraPosition, vP));
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.45) * a * 0.022, 1.0);
      }`,
    blending: AdditiveBlending, depthWrite: false, transparent: true, side: DoubleSide,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

// Dust that drifts in a box around the camera and glows only in the sunshine.
const DUST = 700, BOX = 26;
function motes() {
  const g = new BufferGeometry(), p = new Float32Array(DUST * 3), s = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) { p.set([Math.random() * BOX, Math.random() * BOX, Math.random() * BOX], i * 3); s[i] = Math.random(); }
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('seed', new BufferAttribute(s, 1));
  const m = new ShaderMaterial({
    uniforms: { time: { value: 0 }, eye: { value: new Vector3() }, scale: { value: 500 }, dir: { value: DIR } },
    vertexShader: `attribute float seed; uniform float time, scale; uniform vec3 eye, dir; varying float vA;
      void main() {
        vec3 q = position + vec3(sin(time * 0.21 + seed * 40.0), cos(time * 0.17 + seed * 70.0) - time * 0.04, sin(time * 0.19 + seed * 90.0)) * 0.9;
        q = mod(q - eye, ${BOX}.0) - ${BOX / 2}.0 + eye;
        // Follow the sun back to the window wall to see if this speck is lit.
        vec3 w = q - dir * ((q.z + 40.0) / dir.z);
        float lit = step(-40.0, w.x) * step(w.x, 12.0) * step(20.0, w.y) * step(w.y, 44.0);
        vec4 mv = viewMatrix * vec4(q, 1.0);
        float d = -mv.z;
        vA = (0.10 + 0.9 * lit) * smoothstep(0.4, 1.6, d) * (1.0 - smoothstep(8.0, 13.0, d)) * (0.5 + 0.5 * sin(time * 0.7 + seed * 60.0));
        gl_PointSize = scale * (0.025 + 0.035 * seed) / max(d, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * vA * smoothstep(0.5, 0.1, r) * 0.6, 1.0); }',
    blending: AdditiveBlending, depthWrite: false, transparent: true,
  });
  const points = new Points(g, m);
  points.frustumCulled = false;
  return points;
}

export function buildAtmosphere() {
  const group = new Group(), beams = shafts(), dust = motes();
  group.add(outside(), beams, dust);
  return {
    group, beams, dust,
    setQuality(q) { beams.visible = q.beams; dust.visible = q.dust > 0; dust.geometry.setDrawRange(0, q.dust); },
    update(time, camera, height) {
      beams.material.uniforms.time.value = time;
      const u = dust.material.uniforms;
      u.time.value = time;
      u.eye.value.copy(camera.position);
      u.scale.value = height / (2 * Math.tan(camera.fov * Math.PI / 360));
    },
  };
}
