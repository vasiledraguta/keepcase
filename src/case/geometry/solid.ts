import {
  type BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  type Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BEVEL_SIZE, CASE_HEIGHT, CASE_WIDTH } from "../constants";

const CREASE = Math.cos(0.7);
const CAP = 0.9999;
const PRECISION = 1e5;

function smoothNormals(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes;
  const faces = position.count / 3;
  const faceNormals: Vector3[] = [];
  const corners = new Map<string, number[]>();
  const keys: string[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];

  for (let face = 0; face < faces; face++) {
    a.fromBufferAttribute(position, face * 3);
    b.fromBufferAttribute(position, face * 3 + 1);
    c.fromBufferAttribute(position, face * 3 + 2);
    for (const point of [a, b, c]) {
      const key = `${Math.round(point.x * PRECISION)},${Math.round(point.y * PRECISION)},${Math.round(point.z * PRECISION)}`;
      keys.push(key);
      const shared = corners.get(key);
      if (shared) shared.push(face);
      else corners.set(key, [face]);
    }
    faceNormals.push(b.sub(a).cross(c.sub(a)).clone());
  }

  const units = faceNormals.map((vector) => vector.clone().normalize());
  for (let i = 0; i < position.count; i++) {
    const face = Math.floor(i / 3);
    const own = units[face];
    if (Math.abs(own.z) > CAP) {
      normal.setXYZ(i, own.x, own.y, own.z);
      continue;
    }
    a.set(0, 0, 0);
    for (const other of corners.get(keys[i])!) {
      if (units[other].dot(own) < CREASE) continue;
      if (Math.abs(units[other].z) > CAP) {
        a.copy(units[other]);
        break;
      }
      a.add(faceNormals[other]);
    }
    a.normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
  }
  return geometry;
}

export function slab(
  shape: Shape,
  from: number,
  to: number,
  bevel = BEVEL_SIZE,
  curveSegments = 14
) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: to - from - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 5,
    curveSegments,
  });
  geometry.translate(0, 0, from + bevel);
  return smoothNormals(geometry);
}

export function merge(parts: BufferGeometry[]) {
  const loose = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(loose);
  for (const part of [...parts, ...loose]) part.dispose();
  return merged;
}

export function mapSurface(geometry: BufferGeometry, inward: 1 | -1) {
  const { position, normal, uv } = geometry.attributes;
  const shell = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = normal.getZ(i);
    if (Math.abs(nz) >= Math.max(nx, ny)) uv.setXY(i, x, y);
    else if (nx > ny) uv.setXY(i, z, y);
    else uv.setXY(i, x, z);
    if (nz * inward > -0.3) {
      shell[i * 2] = x / CASE_WIDTH + 0.5;
      shell[i * 2 + 1] = y / CASE_HEIGHT + 0.5;
    }
  }
  geometry.setAttribute("uv1", new Float32BufferAttribute(shell, 2));
  return geometry;
}
