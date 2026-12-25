import { ShaderChunk } from 'three';

// Baked light for fixed furniture, made by blender/light.py:
//   soft: light from the window and the room, in colour
//   sun:  how much sun reaches each spot (0 to 1)
// The sun itself is still a real light, so moving cars cast real shadows into
// the baked sunshine and scratches still glint.
const LIGHT_RANGE = 2; // Must match LIGHT_RANGE in blender/light.py

const SUN_LINE = 'getDirectionalLightInfo( directionalLight, directLight );';
const withSun = (amount) => ShaderChunk.lights_fragment_begin.replace(SUN_LINE, `${SUN_LINE}\n\t\tdirectLight.color *= ${amount};`);

const bakedLights = withSun('texture2D( sunMap, vLightMapUv ).r');
// The light image already holds all soft light, so the reflection image is only
// used for shine, and shine fades in dark corners.
// Dark corners are lifted a little, the way eyes get used to the dark.
const bakedMaps = ShaderChunk.lights_fragment_maps
  .replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', `float dim = max( 0.004, dot( lightMapTexel.rgb, vec3( 0.333 ) ) );
\t\tvec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity * max( 1.0, pow( dim / 0.22, - 0.45 ) );`)
  .replace('irradiance += getIBLIrradiance( geometryNormal );', '')
  .replace('radiance += iblRadiance;', 'radiance += iblRadiance * min( 1.0, dot( lightMapTexel.rgb, vec3( 3.0 ) ) );');

export function bakedMaterial(source, { soft, sun }) {
  const m = source.clone();
  m.lightMap = soft;
  m.lightMapIntensity = LIGHT_RANGE * Math.PI;
  m.onBeforeCompile = (s) => {
    s.uniforms.sunMap = { value: sun };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D sunMap;')
      .replace('#include <lights_fragment_begin>', bakedLights)
      .replace('#include <lights_fragment_maps>', bakedMaps);
  };
  m.customProgramCacheKey = () => 'baked-light';
  return m;
}

// For moving things. light = { sun, soft }: how much of each reaches the object.
export const makeLight = () => ({ sun: { value: 1 }, soft: { value: 1 } });

const movingLights = withSun('sunAmount');
export function litBy(material, light) {
  material.onBeforeCompile = (s) => {
    s.uniforms.sunAmount = light.sun;
    s.uniforms.softAmount = light.soft;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float sunAmount;\nuniform float softAmount;')
      .replace('#include <lights_fragment_begin>', movingLights)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectSpecular )\n\tradiance *= softAmount;\n#endif\n#if defined( RE_IndirectDiffuse )\n\tirradiance *= softAmount;\n#endif');
  };
  material.customProgramCacheKey = () => 'moving-light';
  return material;
}
