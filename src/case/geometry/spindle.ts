import {
  type BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  Path,
  Shape,
  Vector2,
} from "three";
import { DISC_SEAT, TAU } from "../constants";
import { slab } from "./solid";

const FINGERS = 8;

function finger() {
  const half = (TAU / FINGERS) * 0.36;
  const shape = new Shape();
  const [inner, outer] = [0.026, 0.0735];
  shape.absarc(0, 0, outer, -half, half, false);
  shape.absarc(0, 0, inner, half * 0.7, -half * 0.7, true);
  shape.closePath();
  const slot = new Path();
  slot.absellipse(0.047, 0, 0.007, 0.0045, 0, TAU, true, 0);
  shape.holes.push(slot);
  return shape;
}

function lathe(profile: [number, number][], segments = 72) {
  const geometry = new LatheGeometry(
    profile.map(([r, z]) => new Vector2(r, z)),
    segments
  );
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

export function spindle(floor: number): BufferGeometry[] {
  const seat = floor + DISC_SEAT - 0.0015;
  const boss = lathe([
    [0.186, floor - 0.001],
    [0.183, floor + 0.004],
    [0.178, seat - 0.005],
    [0.175, seat - 0.0015],
    [0.171, seat],
    [0.09, seat],
    [0.087, seat - 0.002],
    [0.086, floor + 0.002],
  ]);
  const well = lathe(
    [
      [0.087, floor + 0.0015],
      [0.0001, floor + 0.0015],
    ],
    48
  );
  const button = lathe(
    [
      [0.0225, floor],
      [0.022, seat + 0.012],
      [0.0205, seat + 0.0145],
      [0.017, seat + 0.0155],
      [0.012, seat + 0.0145],
      [0.0001, seat + 0.014],
    ],
    40
  );
  const parts: BufferGeometry[] = [boss, well, button];

  for (let i = 0; i < FINGERS; i++) {
    const angle = (i / FINGERS) * TAU;
    const leaf = slab(finger(), seat + 0.009, seat + 0.019, 0.0028, 10);
    leaf.rotateZ(angle);
    const stem = new CylinderGeometry(0.0085, 0.012, 0.03, 12);
    stem.rotateX(Math.PI / 2);
    stem.translate(0.058, 0, floor + 0.016);
    stem.rotateZ(angle);
    parts.push(leaf, stem);
  }
  return parts;
}
