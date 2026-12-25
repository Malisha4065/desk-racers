import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One material for all blocks. A faint 2 m checker fixed to the world gives the
// plain colours a sense of speed and scale.
export function blockMaterial() {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec3 vRoomN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = (modelMatrix * vec4(position, 1.0)).xyz; vRoomN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom; varying vec3 vRoomN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cell = floor((vRoom - normalize(vRoomN) * 0.01) / 2.0);
        diffuseColor.rgb *= mod(cell.x + cell.y + cell.z, 2.0) < 0.5 ? 1.0 : 0.93;`);
  };
  return m;
}

export function buildBlocks(items, material) {
  const cast = [], plain = [];
  const color = new Color();
  for (const it of items) {
    const g = it.type === 'cyl' ? new CylinderGeometry(it.r, it.r, it.h, 28) : new BoxGeometry(...it.size);
    if (it.quat) g.applyQuaternion(it.quat);
    g.translate(...new Vector3(...it.pos).toArray());
    color.set(it.color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(c, i * 3);
    g.setAttribute('color', new BufferAttribute(c, 3));
    (it.shadow === false ? plain : cast).push(g);
  }
  const group = new Group();
  for (const [list, castShadow] of [[cast, true], [plain, false]]) {
    if (!list.length) continue;
    const mesh = new Mesh(mergeGeometries(list), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}
