import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import {
  CASE_HEIGHT,
  CASE_WIDTH,
  DISC_HUB_RADIUS,
  DISC_LABEL_RADIUS,
  TAU,
} from "../constants";
import {
  canvasToDataTexture,
  canvasToTexture,
  createRandom,
  createSurface,
  disposeTexture,
} from "./canvas";

export interface SurfaceTextures {
  filmNormal: DataTexture;
  grain: DataTexture;
  contactShadow: CanvasTexture;
  radialDirections: DataTexture;
  hubPrint: CanvasTexture;
  filmWear: CanvasTexture;
  baseRelief: CanvasTexture;
  lidRelief: CanvasTexture;
  discData: CanvasTexture;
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

function createGrainNormal() {
  const size = 128;
  const rand = createRandom("grain");
  const heights = Float32Array.from({ length: size * size }, rand);
  const heightAt = (x: number, y: number) =>
    heights[((y + size) % size) * size + ((x + size) % size)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = heightAt(x - 1, y) - heightAt(x + 1, y);
      const dy = heightAt(x, y - 1) - heightAt(x, y + 1);
      const scale = 127 / Math.hypot(dx, dy, 1);
      data.set(
        [dx * scale + 128, dy * scale + 128, scale + 128, 255],
        (y * size + x) * 4
      );
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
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

function createFilmWear() {
  const size = 1024;
  const rand = createRandom("wear");
  const [canvas, ctx] = createSurface(size, size);
  ctx.fillStyle = "rgb(0 90 0)";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [rand() * size, rand() * size];
    const radius = 60 + rand() * 180;
    const smudge = ctx.createRadialGradient(x, y, 0, x, y, radius);
    smudge.addColorStop(0, `rgb(0 160 0 / ${0.1 + rand() * 0.16})`);
    smudge.addColorStop(1, "rgb(0 160 0 / 0)");
    ctx.fillStyle = smudge;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 420; i++) {
    const [x, y] = [rand() * size, rand() * size];
    const angle = rand() * TAU;
    const length = 10 + rand() ** 3 * 220;
    const bend = (rand() - 0.5) * length * 0.3;
    ctx.strokeStyle = `rgb(0 255 0 / ${0.08 + rand() * 0.3})`;
    ctx.lineWidth = 0.5 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + (Math.cos(angle) * length) / 2 - Math.sin(angle) * bend,
      y + (Math.sin(angle) * length) / 2 + Math.cos(angle) * bend,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length
    );
    ctx.stroke();
  }
  const texture = canvasToDataTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

function createRelief(mirrored: boolean) {
  const width = 1080;
  const scale = width / CASE_WIDTH;
  const height = Math.round(CASE_HEIGHT * scale);
  const [canvas, ctx] = createSurface(width, height);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(mirrored ? -scale : scale, scale);
  ctx.filter = "blur(1.2px)";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const text = (value: string, x: number, y: number, size: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.01, 0.01);
    ctx.font = `700 ${size * 100}px system-ui, sans-serif`;
    ctx.fillText(value, 0, 0);
    ctx.restore();
  };

  const mark = (x: number, y: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 0.007;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 3);
      ctx.beginPath();
      ctx.moveTo(-0.028, 0.026);
      ctx.lineTo(0.02, 0.026);
      ctx.moveTo(0.011, 0.017);
      ctx.lineTo(0.022, 0.026);
      ctx.lineTo(0.011, 0.035);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    text("5", x, y + 0.002, 0.034);
    text("PP", x, y + 0.066, 0.03);
  };

  if (mirrored) {
    mark(-0.42, 0.72);
  } else {
    mark(-0.5, 0.78);
    text("PUSH TO RELEASE", 0, 0.42, 0.036);
    ctx.lineWidth = 0.004;
    for (const radius of [0.26, 0.5]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
    }
    ctx.lineWidth = 0.008;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 4 + TAU / 8);
      ctx.beginPath();
      ctx.moveTo(0.2, 0);
      ctx.lineTo(0.246, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  return canvasToDataTexture(canvas);
}

function createDiscData() {
  const size = 1024;
  const center = size / 2;
  const px = (r: number) => (r * center) / DISC_LABEL_RADIUS;
  const [canvas, ctx] = createSurface(size, size);
  const band = (inner: number, outer: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(center, center, px(outer), 0, TAU);
    ctx.arc(center, center, px(inner), 0, TAU, true);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ctx.fillStyle = "rgb(0 26 255)";
  ctx.fillRect(0, 0, size, size);
  band(0.2, 0.226, "rgb(0 60 235)");
  const rand = createRandom("tracks");
  for (let r = 0.23; r < 0.58; r += 0.003) {
    const track = 224 + Math.floor(rand() * 31);
    band(r, r + 0.0036, `rgb(${track} ${22 + Math.floor(rand() * 8)} 255)`);
  }
  band(0.462, 0.4635, "rgb(120 40 255)");
  band(0.5795, 0.589, "rgb(0 30 255)");
  return canvasToDataTexture(canvas);
}

export function createSurfaceTextures(): SurfaceTextures {
  const textures = {
    filmNormal: createFilmNormal(),
    grain: createGrainNormal(),
    contactShadow: createContactShadowTexture(),
    radialDirections: createRadialDirections(),
    hubPrint: createHubPrintTexture(),
    filmWear: createFilmWear(),
    baseRelief: createRelief(false),
    lidRelief: createRelief(true),
    discData: createDiscData(),
  };

  return {
    ...textures,
    dispose() {
      for (const texture of Object.values(textures)) disposeTexture(texture);
    },
  };
}
