import { NoColorSpace, ShaderChunk, SRGBColorSpace, TextureLoader } from 'three';

// Baked light for fixed furniture, made by blender/desk_light.py:
//   light map: soft light from the window and room
//   sun map:   how much sun reaches each spot (0 to 1)
// The sun itself is still a real light, so moving cars cast real shadows into
// the baked sunshine and scratches still glint.
const LIGHT_RANGE = 2; // Must match LIGHT_RANGE in blender/desk_light.py

const SUN_LINE = 'getDirectionalLightInfo( directionalLight, directLight );';
const withSun = (amount) => ShaderChunk.lights_fragment_begin.replace(SUN_LINE, `${SUN_LINE}\n\t\tdirectLight.color *= ${amount};`);

export async function loadBakedLight(lightUrl, sunUrl) {
  const loader = new TextureLoader();
  const [light, sun] = await Promise.all([loader.loadAsync(lightUrl), loader.loadAsync(sunUrl)]);
  light.colorSpace = SRGBColorSpace;
  sun.colorSpace = NoColorSpace;
  for (const t of [light, sun]) { t.flipY = false; t.channel = 1; }
  return { light, sun };
}

// For fixed furniture with a second set of texture coordinates.
export function useBakedLight(root, { light, sun }) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = false;
    const m = o.material;
    m.lightMap = light;
    m.lightMapIntensity = LIGHT_RANGE * Math.PI;
    m.onBeforeCompile = (s) => {
      s.uniforms.sunMap = { value: sun };
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D sunMap;')
        .replace('#include <lights_fragment_begin>', withSun('texture2D( sunMap, vLightMapUv ).r'))
        // The light map already holds all soft light, so the reflection image
        // is only used for shine, and shine fades in dark corners.
        .replace('#include <lights_fragment_maps>', ShaderChunk.lights_fragment_maps
          .replace('irradiance += getIBLIrradiance( geometryNormal );', '')
          .replace('radiance += iblRadiance;', 'radiance += iblRadiance * min( 1.0, dot( lightMapTexel.rgb, vec3( 3.0 ) ) );'));
    };
    m.customProgramCacheKey = () => 'baked-light';
    m.needsUpdate = true;
  });
}

// For moving things. amount.value is how much sun reaches the object.
export function useSunAmount(root, amount) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    o.material.onBeforeCompile = (s) => {
      s.uniforms.sunAmount = amount;
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float sunAmount;')
        .replace('#include <lights_fragment_begin>', withSun('sunAmount'));
    };
    o.material.customProgramCacheKey = () => 'sun-amount';
    o.material.needsUpdate = true;
  });
}
