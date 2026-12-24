import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import { DISC_HUB_RADIUS } from "../constants";
import {
  canvasToTexture,
  createRandom,
  createSurface,
  disposeTexture,
} from "./canvas";

export interface SurfaceTextures {
  filmNormal: DataTexture;
  contactShadow: CanvasTexture;
  radialDirections: DataTexture;
  hubPrint: CanvasTexture;
  dispose: () => void;
}

function createFilmNormal() {
  const size = 128;
  const referenceSize = 256;
  const rand = createRandom("film");
  const waveCount = 10;
  const cosX = new Float32Array(waveCount * size);
  const sinX = new Float32Array(waveCount * size);
  const cosY = new Float32Array(waveCount * size);
  const sinY = new Float32Array(waveCount * size);
  const kDx = new Float32Array(waveCount);
  const kDy = new Float32Array(waveCount);
  const twoPi = Math.PI * 2;

  for (let w = 0; w < waveCount; w++) {
    const fx = 1 + Math.floor(rand() * 2);
    const fy = 1 + Math.floor(rand() * 3);
    const phase = rand() * twoPi;
    const amp = 0.4 + rand();
    kDx[w] = 2 * amp * Math.sin((twoPi * fx) / referenceSize);
    kDy[w] = 2 * amp * Math.sin((twoPi * fy) / referenceSize);
    const base = w * size;
    for (let i = 0; i < size; i++) {
      const ax = (twoPi * fx * i) / size;
      const ay = (twoPi * fy * i) / size + phase;
      cosX[base + i] = Math.cos(ax);
      sinX[base + i] = Math.sin(ax);
      cosY[base + i] = Math.cos(ay);
      sinY[base + i] = Math.sin(ay);
    }
  }

  const data = new Uint8Array(size * size * 4);
  let idx = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let dx = 0;
      let dy = 0;
      for (let w = 0; w < waveCount; w++) {
        const base = w * size;
        const cosSum =
          cosX[base + x] * cosY[base + y] - sinX[base + x] * sinY[base + y];
        dx += kDx[w] * cosSum;
        dy += kDy[w] * cosSum;
      }
      const invLen = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      data[idx++] = -dx * invLen + 128;
      data[idx++] = dy * invLen + 128;
      data[idx++] = invLen + 128;
      data[idx++] = 255;
    }
  }

  const texture = new DataTexture(
    data,
    size,
    size,
    RGBAFormat,
    UnsignedByteType
  );
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture() {
  const size = 128;
  const center = size / 2;
  const [canvas, ctx] = createSurface(size, size);
  const gradient = ctx.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center
  );
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.62)");
  gradient.addColorStop(0.28, "rgba(0, 0, 0, 0.36)");
  gradient.addColorStop(0.6, "rgba(0, 0, 0, 0.11)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

function createRadialDirections() {
  const size = 256;
  const center = size / 2;
  const data = new Uint8Array(size * size * 4);
  let idx = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const len = Math.hypot(dx, dy) || 1;
      data[idx++] = (dx / len) * 127.5 + 127.5;
      data[idx++] = (dy / len) * 127.5 + 127.5;
      data[idx++] = 255;
      data[idx++] = 255;
    }
  }

  const texture = new DataTexture(
    data,
    size,
    size,
    RGBAFormat,
    UnsignedByteType
  );
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createHubPrintTexture() {
  const size = 512;
  const center = size / 2;
  const scale = (r: number) => (r * center) / DISC_HUB_RADIUS;
  const [canvas, ctx] = createSurface(size, size);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.lineWidth = 1;
  for (let r = 0.098; r < 0.128; r += 0.0018) {
    ctx.beginPath();
    ctx.arc(center, center, scale(r), 0, Math.PI * 2);
    ctx.stroke();
  }

  return canvasToTexture(canvas);
}

export function createSurfaceTextures(): SurfaceTextures {
  const filmNormal = createFilmNormal();
  const contactShadow = createContactShadowTexture();
  const radialDirections = createRadialDirections();
  const hubPrint = createHubPrintTexture();

  return {
    filmNormal,
    contactShadow,
    radialDirections,
    hubPrint,
    dispose() {
      disposeTexture(filmNormal);
      disposeTexture(contactShadow);
      disposeTexture(radialDirections);
      disposeTexture(hubPrint);
    },
  };
}
