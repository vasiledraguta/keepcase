import type { IUniform, MeshPhysicalMaterial, Texture } from "three";

type Shader = Parameters<MeshPhysicalMaterial["onBeforeCompile"]>[0];

const GRATING = `
uniform float gratingPitch;
uniform float gratingStrength;
uniform float gratingBlur;
uniform samplerCube gratingLight;

vec3 spectralBump(vec3 x, vec3 offset) {
  return saturate(1.0 - x * x - offset);
}

vec3 spectrum(float nm) {
  float x = saturate((nm - 400.0) / 300.0);
  return spectralBump(
      vec3(3.54585104, 2.93225262, 2.41593945) * (x - vec3(0.69549072, 0.49228336, 0.27699880)),
      vec3(0.02312639, 0.15225084, 0.52607955)
    ) + spectralBump(
      vec3(3.90307140, 3.21182957, 3.96587128) * (x - vec3(0.11748627, 0.86755042, 0.66077860)),
      vec3(0.84897130, 0.88445281, 0.73949448)
    );
}

vec3 diffract(vec3 view, vec3 surfaceNormal, vec3 across) {
  #ifdef ENVMAP_TYPE_PMREM
    vec3 along = normalize(cross(surfaceNormal, across));
    across = cross(along, surfaceNormal);
    float viewAcross = dot(view, across);
    float viewAlong = dot(view, along);
    float mip = roughnessToMip(gratingBlur);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 total = vec3(0.0);
    for (int i = 0; i < 14; i++) {
      float nm = 405.0 + 295.0 * (float(i) + 0.5 + (jitter - 0.5) * 0.7) / 14.0;
      vec3 tint = spectrum(nm);
      for (int side = -1; side <= 1; side += 2) {
        for (int order = 1; order <= 2; order++) {
          float shifted = -viewAcross + float(side * order) * nm / gratingPitch;
          float rest = 1.0 - shifted * shifted - viewAlong * viewAlong;
          if (rest <= 0.0) continue;
          vec3 light = across * shifted - along * viewAlong + surfaceNormal * sqrt(rest);
          vec3 world = envMapRotation * transformDirectionByInverseViewMatrix(light, viewMatrix);
          total += tint * textureLod(gratingLight, world, mip).rgb * (order == 1 ? 1.0 : 0.45) * smoothstep(0.0, 0.2, rest);
        }
      }
    }
    return total * envMapIntensity * gratingStrength / 14.0;
  #else
    return vec3(0.0);
  #endif
}
`;

const RELIEF = `
vec3 raise(vec3 position, vec3 surfaceNormal, vec2 slope, float facing) {
  vec3 sigmaX = dFdx(position);
  vec3 sigmaY = dFdy(position);
  vec3 r1 = cross(sigmaY, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, sigmaX);
  float det = dot(sigmaX, r1) * facing;
  vec3 gradient = sign(det) * (slope.x * r1 + slope.y * r2);
  return normalize(abs(det) * surfaceNormal - gradient);
}
`;

const SHARP_PRINT = `
const float MAX_TAPS = 16.0;

vec4 sharpPrint(sampler2D ink, vec2 uv) {
  vec2 size = vec2(textureSize(ink, 0));
  vec2 dx = dFdx(uv) * size;
  vec2 dy = dFdy(uv) * size;
  float shared = dx.x * dx.y + dy.x * dy.y;
  float along = dx.x * dx.x + dy.x * dy.x;
  float down = dx.y * dx.y + dy.y * dy.y;
  float middle = (along + down) * 0.5;
  float spread = (along - down) * 0.5;
  float reach = length(vec2(spread, shared));
  float longest = max(sqrt(middle + reach), 1.0);
  float shortest = max(sqrt(max(middle - reach, 0.0)), max(longest / MAX_TAPS, 1.0));
  float taps = ceil(longest / shortest);
  float angle = reach > 0.0 ? 0.5 * atan(shared, spread) : 0.0;
  vec2 smear = vec2(cos(angle), sin(angle)) * longest / size;
  float level = log2(shortest);
  vec4 total = vec4(0.0);
  for (float tap = 0.5; tap < taps; tap++) {
    total += textureLod(ink, uv + smear * (tap / taps - 0.5), level);
  }
  return total / taps;
}
`;

function patch(source: string, replacements: [string, string][]) {
  return replacements.reduce(
    (code, [marker, insert]) => code.replace(marker, `${marker}\n${insert}`),
    source
  );
}

function withLocalPosition(shader: Shader) {
  shader.vertexShader = patch(shader.vertexShader, [
    ["#include <common>", "varying vec3 vLocal;"],
    ["#include <begin_vertex>", "vLocal = position;"],
  ]);
}

function withSharpPrint(shader: Shader) {
  shader.fragmentShader = patch(shader.fragmentShader, [
    ["#include <common>", SHARP_PRINT],
  ]).replace(
    "#include <map_fragment>",
    `#ifdef USE_MAP
      diffuseColor *= sharpPrint(map, vMapUv);
    #endif`
  );
}

export function applySharpPrint(material: MeshPhysicalMaterial) {
  material.onBeforeCompile = withSharpPrint;
  material.customProgramCacheKey = () => "keepcase-print";
}

export interface GratingOptions {
  light: Texture;
  pitch: number;
  strength: number;
  blur: number;
}

function gratingUniforms({ light, pitch, strength, blur }: GratingOptions) {
  return {
    gratingLight: { value: light },
    gratingPitch: { value: pitch },
    gratingStrength: { value: strength },
    gratingBlur: { value: blur },
  };
}

export function applyDiscOptics(
  material: MeshPhysicalMaterial,
  options: GratingOptions
) {
  const uniforms = gratingUniforms(options);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    withLocalPosition(shader);
    withSharpPrint(shader);
    shader.fragmentShader = patch(shader.fragmentShader, [
      [
        "#include <envmap_physical_pars_fragment>",
        `${GRATING}\nuniform mat3 normalMatrix;\nvarying vec3 vLocal;`,
      ],
      [
        "#include <aomap_fragment>",
        `{
          vec3 outward = normalize(normalMatrix * vec3(normalize(vLocal.xy), 0.0));
          float tracks = 1.0;
          #ifdef USE_IRIDESCENCEMAP
            tracks = texture2D(iridescenceMap, vIridescenceMapUv).r;
          #endif
          float wobble = 0.92 + 0.08 * sin(length(vLocal.xy) * 420.0);
          reflectedLight.indirectSpecular += diffract(geometryViewDir, geometryNormal, outward) * tracks * wobble;
        }`,
      ],
    ]);
  };
  material.customProgramCacheKey = () => "keepcase-disc";
}

export interface FoilUniforms {
  foilMap: IUniform<Texture>;
  foilAmount: IUniform<number>;
}

export function applyFoil(
  material: MeshPhysicalMaterial,
  foil: FoilUniforms,
  options: GratingOptions
) {
  const uniforms = { ...gratingUniforms(options), ...foil };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    withLocalPosition(shader);
    withSharpPrint(shader);
    shader.fragmentShader = patch(shader.fragmentShader, [
      [
        "#include <envmap_physical_pars_fragment>",
        `${GRATING}
        ${RELIEF}
        uniform mat3 normalMatrix;
        uniform sampler2D foilMap;
        uniform float foilAmount;
        varying vec3 vLocal;`,
      ],
      [
        "#include <metalnessmap_fragment>",
        `float foil = foilAmount > 0.0 ? sharpPrint(foilMap, vMapUv).r * foilAmount : 0.0;
        metalnessFactor = mix(metalnessFactor, 1.0, foil);
        roughnessFactor = mix(roughnessFactor, 0.24, foil);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.86, 0.87, 0.9), diffuseColor.rgb, 0.8), foil);`,
      ],
      [
        "#include <normal_fragment_maps>",
        `if (foilAmount > 0.0) {
          vec2 dx = dFdx(vMapUv);
          vec2 dy = dFdy(vMapUv);
          float here = texture2D(foilMap, vMapUv, 1.0).r;
          vec2 slope = vec2(texture2D(foilMap, vMapUv + dx, 1.0).r, texture2D(foilMap, vMapUv + dy, 1.0).r) - here;
          normal = raise(-vViewPosition, normal, slope * 0.004, faceDirection);
        }`,
      ],
      [
        "#include <aomap_fragment>",
        `if (foil > 0.004) {
          float angle = 1.2 + 0.45 * sin(vLocal.x * 5.0 + 1.6 * sin(vLocal.y * 4.0));
          vec3 across = normalize(normalMatrix * vec3(cos(angle), sin(angle), 0.0));
          reflectedLight.indirectSpecular += diffract(geometryViewDir, geometryNormal, across) * foil;
        }`,
      ],
    ]);
  };
  material.customProgramCacheKey = () => "keepcase-foil";
}

export function applyRelief(material: MeshPhysicalMaterial, height: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.reliefHeight = { value: height };
    shader.fragmentShader = patch(shader.fragmentShader, [
      [
        "#include <envmap_physical_pars_fragment>",
        `${RELIEF}\nuniform float reliefHeight;`,
      ],
      [
        "#include <normal_fragment_maps>",
        `#ifdef USE_AOMAP
          float reliefHere = texture2D(aoMap, vAoMapUv).g;
          vec2 reliefSlope = vec2(
            texture2D(aoMap, vAoMapUv + dFdx(vAoMapUv)).g,
            texture2D(aoMap, vAoMapUv + dFdy(vAoMapUv)).g
          ) - reliefHere;
          normal = raise(-vViewPosition, normal, reliefSlope * reliefHeight, faceDirection);
        #endif`,
      ],
      [
        "#include <aomap_fragment>",
        `#ifdef USE_AOMAP
          float crease = smoothstep(0.15, 0.95, texture2D(aoMap, vAoMapUv).r);
          reflectedLight.directDiffuse *= mix(0.35, 1.0, crease);
          reflectedLight.indirectDiffuse *= mix(0.55, 1.0, crease);
        #endif`,
      ],
    ]);
  };
  material.customProgramCacheKey = () => "keepcase-relief";
}
