import {
  BackSide,
  DirectionalLight,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
} from "three";
import { isMobile } from "../mobile";
import { CAMERA_FOV, CAMERA_POSITION } from "./constants";

const DETAIL = {
  mobile: { studio: 256, shadow: 1024, blur: 2.5 },
  desktop: { studio: 512, shadow: 2048, blur: 5 },
};

const detail = () => DETAIL[isMobile() ? "mobile" : "desktop"];

const STUDIO_VERTEX = `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const STUDIO_FRAGMENT = `
varying vec3 vDirection;
uniform float fill;
uniform bool sparks;

float softbox(vec3 ray, vec3 toward, float roll, vec2 size, float feather) {
  vec3 axis = normalize(toward);
  float depth = dot(ray, axis);
  if (depth <= 0.0) return 0.0;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), axis));
  vec3 up = cross(axis, right);
  vec2 at = vec2(dot(ray, right), dot(ray, up)) / depth;
  at = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * at;
  vec2 edge = smoothstep(vec2(0.0), vec2(feather), size - abs(at));
  float falloff = 1.0 - 0.45 * dot(at / size, at / size) * 0.5;
  return edge.x * edge.y * falloff;
}

void main() {
  vec3 ray = normalize(vDirection);
  if (sparks) {
    float tubes = 34.0 * softbox(ray, vec3(-0.55, 0.72, 0.62), 0.5, vec2(0.035, 0.42), 0.03);
    tubes += 26.0 * softbox(ray, vec3(0.74, 0.34, 0.66), -0.35, vec2(0.03, 0.36), 0.03);
    tubes += 16.0 * softbox(ray, vec3(0.12, -0.7, 0.8), 1.3, vec2(0.03, 0.3), 0.03);
    gl_FragColor = vec4(vec3(tubes), 1.0);
    return;
  }
  float sky = smoothstep(-0.2, 1.0, ray.y);
  vec3 light = mix(vec3(0.035, 0.034, 0.036), vec3(0.16, 0.17, 0.19), sky) * fill;
  light += vec3(0.05, 0.047, 0.044) * smoothstep(0.1, -0.9, ray.y) * fill;

  vec3 cool = vec3(0.93, 0.97, 1.06);
  vec3 warm = vec3(1.08, 1.0, 0.9);
  light += 6.5 * cool * softbox(ray, vec3(-0.9, 0.55, 0.75), 0.3, vec2(0.36, 0.76), 0.36);
  light += 8.0 * warm * softbox(ray, vec3(0.7, 0.1, 0.76), 0.42, vec2(0.052, 1.3), 0.04);
  light += 1.6 * warm * softbox(ray, vec3(0.66, 0.1, 0.8), 0.42, vec2(0.2, 1.4), 0.2);
  light += 6.0 * warm * softbox(ray, vec3(0.88, 0.1, 0.56), 0.42, vec2(0.024, 1.3), 0.02);
  light += 4.0 * softbox(ray, vec3(-1.0, 0.1, -0.35), 0.0, vec2(0.07, 1.3), 0.06);
  light += 4.0 * softbox(ray, vec3(1.0, 0.05, -0.45), 0.0, vec2(0.07, 1.3), 0.06);
  light += 6.0 * softbox(ray, vec3(0.05, 1.0, 0.12), 0.0, vec2(1.1, 0.22), 0.1);
  light += 1.2 * softbox(ray, vec3(0.1, 0.62, 1.0), 0.0, vec2(0.9, 0.12), 0.1);
  light += 0.9 * cool * softbox(ray, vec3(-0.42, 0.2, 0.9), 0.5, vec2(0.3, 0.75), 0.42);
  light += 0.7 * softbox(ray, vec3(0.0, -0.9, 0.7), 0.0, vec2(1.2, 0.3), 0.3);
  gl_FragColor = vec4(light, 1.0);
}`;

export function createRenderer(container: HTMLElement) {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.transmissionResolutionScale = 0.5;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "keepcase-canvas";
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  container.appendChild(canvas);

  return renderer;
}

export function createCamera() {
  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  camera.position.set(...CAMERA_POSITION);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

export function buildStudio(
  renderer: WebGLRenderer,
  { fill = 0.8, sparks = false } = {}
) {
  const generator = new PMREMGenerator(renderer);
  const studio = new Scene();
  const dome = new Mesh(
    new SphereGeometry(10, 32, 16),
    new ShaderMaterial({
      vertexShader: STUDIO_VERTEX,
      fragmentShader: STUDIO_FRAGMENT,
      uniforms: { fill: { value: fill }, sparks: { value: sparks } },
      side: BackSide,
      depthWrite: false,
      toneMapped: false,
    })
  );
  studio.add(dome);
  const target = generator.fromScene(studio, 0, 0.1, 100, {
    size: detail().studio,
  });
  dome.geometry.dispose();
  dome.material.dispose();
  generator.dispose();
  return target;
}

export function createKeyLight() {
  const { shadow, blur } = detail();
  const light = new DirectionalLight(0xfff6ec, 1.15);
  light.position.set(-2.4, 4, 5);
  light.castShadow = true;
  light.shadow.mapSize.set(shadow, shadow);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.006;
  light.shadow.radius = blur;
  light.shadow.camera.left = -1.6;
  light.shadow.camera.right = 1.6;
  light.shadow.camera.top = 1.6;
  light.shadow.camera.bottom = -1.6;
  light.shadow.camera.near = 1;
  light.shadow.camera.far = 15;
  return light;
}
