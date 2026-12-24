import {
  type BufferGeometry,
  Camera,
  Color,
  DoubleSide,
  FloatType,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  type Texture,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { CASE_HEIGHT, CASE_WIDTH } from "./constants";

const WIDTH = 720;
const HEIGHT = Math.round((WIDTH * CASE_HEIGHT) / CASE_WIDTH);
const EMPTY = -10;

const HEIGHT_VERTEX = `
in vec3 position;
uniform float inward;
uniform vec2 halfSize;
out float vHeight;
void main() {
  vHeight = position.z * inward;
  gl_Position = vec4(position.xy / halfSize, -vHeight * 4.0, 1.0);
}`;

const HEIGHT_FRAGMENT = `
precision highp float;
in float vHeight;
out vec4 color;
void main() {
  color = vec4(vHeight, 0.0, 0.0, 1.0);
}`;

const BAKE_VERTEX = `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BAKE_FRAGMENT = `
precision highp float;
uniform sampler2D heights;
uniform sampler2D relief;
uniform vec2 halfSize;
in vec2 vUv;
out vec4 color;
const int DIRECTIONS = 20;
const int STEPS = 12;
const float REACH = 0.3;
void main() {
  float origin = texture(heights, vUv).r;
  float raised = texture(relief, vUv).r;
  if (origin < -5.0) {
    color = vec4(1.0, raised, 0.0, 1.0);
    return;
  }
  float open = 0.0;
  for (int i = 0; i < DIRECTIONS; i++) {
    float angle = 6.2831853 * (float(i) + 0.5) / float(DIRECTIONS);
    vec2 direction = vec2(cos(angle), sin(angle));
    float slope = 0.0;
    for (int j = 1; j <= STEPS; j++) {
      float t = float(j) / float(STEPS);
      float distance = REACH * t * t + 0.002;
      vec2 at = vUv + direction * distance / (2.0 * halfSize);
      float rise = texture(heights, at).r - origin - 0.0008;
      slope = max(slope, rise / distance);
    }
    float sine = slope / sqrt(1.0 + slope * slope);
    open += 1.0 - sine;
  }
  open /= float(DIRECTIONS);
  color = vec4(pow(open, 1.35), raised, 0.0, 1.0);
}`;

export function bakeOcclusion(
  renderer: WebGLRenderer,
  geometry: BufferGeometry,
  inward: 1 | -1,
  relief: Texture
) {
  const halfSize = new Vector2(CASE_WIDTH / 2, CASE_HEIGHT / 2);
  const camera = new Camera();
  const heights = new WebGLRenderTarget(WIDTH, HEIGHT, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? FloatType
      : HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  const baked = new WebGLRenderTarget(WIDTH, HEIGHT, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    depthBuffer: false,
  });

  const heightMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: HEIGHT_VERTEX,
    fragmentShader: HEIGHT_FRAGMENT,
    uniforms: { inward: { value: inward }, halfSize: { value: halfSize } },
    side: DoubleSide,
  });
  const bakeMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: BAKE_VERTEX,
    fragmentShader: BAKE_FRAGMENT,
    uniforms: {
      heights: { value: heights.texture },
      relief: { value: relief },
      halfSize: { value: halfSize },
    },
    depthTest: false,
  });

  const scene = new Scene();
  const shell = new Mesh(geometry, heightMaterial);
  shell.frustumCulled = false;
  scene.add(shell);

  const previousColor = renderer.getClearColor(new Color());
  const previousAlpha = renderer.getClearAlpha();
  const previousTarget = renderer.getRenderTarget();
  const { autoClear } = renderer;
  renderer.autoClear = true;
  renderer.setClearColor(previousColor.clone().setRGB(EMPTY, 0, 0), 1);
  renderer.setRenderTarget(heights);
  renderer.render(scene, camera);

  scene.clear();
  const screen = new Mesh(new PlaneGeometry(2, 2), bakeMaterial);
  screen.frustumCulled = false;
  scene.add(screen);
  renderer.setRenderTarget(baked);
  renderer.render(scene, camera);

  renderer.setRenderTarget(previousTarget);
  renderer.setClearColor(previousColor, previousAlpha);
  renderer.autoClear = autoClear;
  screen.geometry.dispose();
  heightMaterial.dispose();
  bakeMaterial.dispose();
  heights.dispose();
  return baked;
}
