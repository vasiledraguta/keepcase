import {
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  CASE_DEPTH,
  CASE_HEIGHT,
  CASE_WIDTH,
  CORNER_RADIUS,
  FLOOR_Z,
  FOLD_RADIUS,
  HINGE_RADIUS,
  RIM_THICKNESS,
  SEAM_GAP,
  SEAM_Z,
  SLEEVE_HEIGHT,
  SLEEVE_LIFT,
  TAU,
  WALL_THICKNESS,
} from "../constants";
import { mapSurface, merge, slab } from "./solid";
import { spindle } from "./spindle";

const HALF_WIDTH = CASE_WIDTH / 2;
const HALF_HEIGHT = CASE_HEIGHT / 2;
const HALF_DEPTH = CASE_DEPTH / 2;
const HINGE_X = -HALF_WIDTH + HINGE_RADIUS;
const WALL_START = -HALF_WIDTH + 0.034;
const GRIP = { reach: 0.17, depth: 0.012 };
const RING = { radius: 0.632, wall: 0.018, top: FLOOR_Z + 0.042 };
const LOBES = [
  { angle: 1.98, along: 0.6, radius: 0.15 },
  { angle: 1.98 + Math.PI, along: 0.6, radius: 0.15 },
];

function traceOpeningEdge(shape: Shape, inset: number, grip: number) {
  const x = HALF_WIDTH - inset;
  const y = HALF_HEIGHT - inset;
  const r = Math.max(CORNER_RADIUS - inset, 0.004);
  shape.lineTo(x - r, -y);
  shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  if (grip) {
    const { reach } = GRIP;
    shape.lineTo(x, -reach);
    shape.bezierCurveTo(x, -reach * 0.7, x - grip, -reach * 0.8, x - grip, 0);
    shape.bezierCurveTo(x - grip, reach * 0.8, x, reach * 0.7, x, reach);
  }
  shape.lineTo(x, y - r);
  shape.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
}

function panelOutline(left: number, inset = 0) {
  const shape = new Shape();
  shape.moveTo(left, -HALF_HEIGHT + inset);
  traceOpeningEdge(shape, inset, 0);
  shape.lineTo(left, HALF_HEIGHT - inset);
  shape.closePath();
  return shape;
}

function wallOutline() {
  const inner = new Shape();
  inner.moveTo(WALL_START, -HALF_HEIGHT + RIM_THICKNESS);
  traceOpeningEdge(inner, RIM_THICKNESS, 0);
  inner.lineTo(WALL_START, HALF_HEIGHT - RIM_THICKNESS);

  const shape = new Shape();
  shape.moveTo(WALL_START, -HALF_HEIGHT);
  traceOpeningEdge(shape, 0, GRIP.depth);
  shape.lineTo(WALL_START, HALF_HEIGHT);
  for (const point of inner.getPoints(10).reverse()) {
    shape.lineTo(point.x, point.y);
  }
  return shape;
}

function traceWell<T extends Path>(well: T, grow: number) {
  const base = RING.radius + grow;
  const steps = 288;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * TAU;
    let radius = base;
    for (const lobe of LOBES) {
      const along = lobe.along * Math.cos(angle - lobe.angle);
      const across = lobe.along * Math.sin(angle - lobe.angle);
      const reach = (lobe.radius + grow) ** 2 - across ** 2;
      if (reach <= 0 || along <= 0) continue;
      const edge = along + Math.sqrt(reach);
      const blend = 0.03;
      const h = Math.max(blend - Math.abs(edge - radius), 0) / blend;
      radius = Math.max(edge, radius) + h * h * blend * 0.25;
    }
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    if (i === 0) well.moveTo(x, y);
    else well.lineTo(x, y);
  }
  well.closePath();
  return well;
}

function ringWall() {
  const shape = traceWell(new Shape(), RING.wall);
  shape.holes.push(traceWell(new Path(), 0));
  return slab(shape, FLOOR_Z - 0.004, RING.top, 0.005);
}

function gussets() {
  const parts: BufferGeometry[] = [];
  const add = (x: number, y: number, length: number, angle: number) => {
    const rib = new RoundedBoxGeometry(length, 0.008, 0.026, 2, 0.003);
    rib.rotateZ(angle);
    rib.translate(x, y, FLOOR_Z + 0.009);
    parts.push(rib);
  };
  for (const side of [-1, 1]) {
    add(0.54, side * 0.76, 0.2, (side * Math.PI) / 4);
    add(0.3, side * 0.8, 0.22, Math.PI / 2);
    add(-0.36, side * 0.8, 0.22, Math.PI / 2);
  }
  return parts;
}

function hingeRods(x: number, z: number) {
  const rod = new CylinderGeometry(
    HINGE_RADIUS,
    HINGE_RADIUS,
    CASE_HEIGHT - 0.012,
    20
  );
  rod.translate(x, 0, z);
  return rod;
}

function snaps(z: number, depth: number, reach: number) {
  return [-0.52, 0.52].map((y) => {
    const snap = new RoundedBoxGeometry(reach, 0.19, depth, 3, reach * 0.4);
    snap.translate(HALF_WIDTH - RIM_THICKNESS - reach * 0.2, y, z);
    return snap;
  });
}

function bookletClip(side: -1 | 1) {
  const points = [
    [0, 0.07],
    [0.06, 0.066],
    [0.11, 0.075],
    [0.17, 0.096],
    [0.24, 0.085],
    [0.285, 0.03],
    [0.27, -0.035],
    [0.21, -0.066],
    [0.14, -0.052],
    [0.09, -0.04],
    [0.05, -0.052],
    [0, -0.07],
  ].map(([x, y]) => new Vector3(HALF_WIDTH - RIM_THICKNESS - x, y, 0));
  const curve = new CatmullRomCurve3(points, false, "centripetal");
  const shape = new Shape();
  curve.getPoints(72).forEach((point, i) => {
    if (i === 0) shape.moveTo(point.x, point.y);
    else shape.lineTo(point.x, point.y);
  });
  const pad = new Path();
  pad.absellipse(
    HALF_WIDTH - RIM_THICKNESS - 0.205,
    0.016,
    0.05,
    0.05,
    0,
    TAU,
    true,
    0
  );
  shape.holes.push(pad);
  const z = HALF_DEPTH - WALL_THICKNESS - 0.03;
  const parts = [slab(shape, z, z + 0.011, 0.004)];

  const thumb = new Shape();
  thumb.absellipse(
    HALF_WIDTH - RIM_THICKNESS - 0.205,
    0.016,
    0.052,
    0.052,
    0,
    TAU,
    false,
    0
  );
  parts.push(slab(thumb, z + 0.004, z + 0.011, 0.002));
  for (let i = -1; i <= 1; i++) {
    const rib = new RoundedBoxGeometry(0.05, 0.012, 0.034, 2, 0.004);
    rib.translate(HALF_WIDTH - RIM_THICKNESS - 0.02, i * 0.042, z + 0.014);
    parts.push(rib);
  }
  for (const part of parts) part.translate(0, side * 0.62, 0);
  return parts;
}

export function baseShell() {
  return mapSurface(
    merge([
      slab(panelOutline(HINGE_X), -HALF_DEPTH, FLOOR_Z, 0.005),
      slab(wallOutline(), FLOOR_Z - 0.008, SEAM_Z - SEAM_GAP / 2),
      ringWall(),
      ...gussets(),
      ...snaps(SEAM_Z - 0.016, 0.02, 0.014),
      ...spindle(FLOOR_Z),
    ]),
    1
  );
}

export function spineShell() {
  const panel = new RoundedBoxGeometry(
    WALL_THICKNESS,
    CASE_HEIGHT - 0.004,
    CASE_DEPTH - 2 * HINGE_RADIUS,
    3,
    0.002
  );
  panel.translate(HINGE_X, 0, 0);
  const ribs = [-0.03, -0.012, 0.012, 0.03].map((z) => {
    const rib = new RoundedBoxGeometry(
      0.01,
      CASE_HEIGHT - 0.12,
      0.005,
      2,
      0.002
    );
    rib.translate(HINGE_X + HINGE_RADIUS + 0.001, 0, z);
    return rib;
  });
  const ends = [-1, 1].map((side) => {
    const cap = new RoundedBoxGeometry(0.024, 0.018, 0.09, 3, 0.005);
    cap.translate(
      HINGE_X + HINGE_RADIUS + 0.004,
      side * (HALF_HEIGHT - 0.012),
      0
    );
    return cap;
  });
  const shell = mapSurface(
    merge([
      panel,
      ...ribs,
      ...ends,
      hingeRods(HINGE_X, -HALF_DEPTH + HINGE_RADIUS),
      hingeRods(HINGE_X, HALF_DEPTH - HINGE_RADIUS),
    ]),
    1
  );
  shell.attributes.uv1.array.fill(0);
  return shell;
}

export function lidShell() {
  return mapSurface(
    merge([
      slab(
        panelOutline(HINGE_X),
        HALF_DEPTH - WALL_THICKNESS,
        HALF_DEPTH,
        0.005
      ),
      slab(
        wallOutline(),
        SEAM_Z + SEAM_GAP / 2,
        HALF_DEPTH - WALL_THICKNESS + 0.008
      ),
      ...snaps(SEAM_Z + 0.02, 0.018, 0.01),
      ...bookletClip(1),
      ...bookletClip(-1),
    ]),
    -1
  );
}

export function sleevePocket() {
  return new ShapeGeometry(panelOutline(HINGE_X - 0.002, 0.011), 14);
}

export function spineWrap() {
  const radius = FOLD_RADIUS;
  const flat = CASE_DEPTH - 2 * radius;
  const arc = (Math.PI / 2) * radius;
  const geometry = new PlaneGeometry(flat + 2 * arc, SLEEVE_HEIGHT, 40, 1);
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const s = position.getX(i);
    const side = Math.sign(s);
    const angle = Math.max(Math.abs(s) - flat / 2, 0) / radius;
    const bend = radius + SLEEVE_LIFT;
    const straight = Math.min(Math.abs(s), flat / 2);
    const x = -HALF_WIDTH + radius - bend * Math.cos(angle);
    const z = side * (straight + bend * Math.sin(angle));
    position.setXYZ(i, x, position.getY(i), z);
    normal.setXYZ(i, -Math.cos(angle), 0, side * Math.sin(angle));
    uv.setX(i, z / (CASE_DEPTH + 2 * SLEEVE_LIFT) + 0.5);
  }
  return geometry;
}
