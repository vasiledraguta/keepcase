import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  RingGeometry,
  Vector2,
} from "three";
import {
  BOOKLET_HEIGHT,
  BOOKLET_WIDTH,
  CASE_DEPTH,
  CASE_HEIGHT,
  CASE_WIDTH,
  DISC_HOLE_RADIUS,
  DISC_HUB_RADIUS,
  DISC_LABEL_RADIUS,
  DISC_RADIUS,
  DISC_THICKNESS,
  SLEEVE_HEIGHT,
  SLEEVE_WIDTH,
} from "../constants";
import {
  baseShell,
  lidShell,
  sleevePocket,
  spineShell,
  spineWrap,
} from "./shell";
import { merge } from "./solid";

export function createDiscFace(hub: number) {
  return new RingGeometry(hub, DISC_LABEL_RADIUS, 192, 1);
}

function discBody() {
  const half = DISC_THICKNESS / 2;
  const chamfer = 0.0016;
  const rim = new LatheGeometry(
    [
      [DISC_LABEL_RADIUS, -half],
      [DISC_RADIUS - chamfer, -half],
      [DISC_RADIUS, -half + chamfer],
      [DISC_RADIUS, half - chamfer],
      [DISC_RADIUS - chamfer, half],
      [DISC_LABEL_RADIUS, half],
    ].map(([r, z]) => new Vector2(r, z)),
    160
  );
  rim.rotateX(Math.PI / 2);
  const parts: BufferGeometry[] = [rim];
  for (const side of [-1, 1]) {
    const profile = [
      [DISC_HOLE_RADIUS, half - 0.001],
      [DISC_HOLE_RADIUS + 0.001, half],
      [0.145, half],
      [0.1475, half + 0.0025],
      [0.1525, half + 0.0025],
      [0.155, half],
      [DISC_HUB_RADIUS, half],
    ].map(([r, z]) => new Vector2(r, z * side));
    if (side > 0) profile.reverse();
    const hub = new LatheGeometry(profile, 96);
    hub.rotateX(Math.PI / 2);
    parts.push(hub);
  }
  const hole = new CylinderGeometry(
    DISC_HOLE_RADIUS,
    DISC_HOLE_RADIUS,
    DISC_THICKNESS - 0.002,
    64,
    1,
    true
  );
  hole.rotateX(Math.PI / 2);
  parts.push(hole);
  return merge(parts);
}

function buildGeometries() {
  return {
    base: baseShell(),
    spinePanel: spineShell(),
    lid: lidShell(),
    sleeve: new PlaneGeometry(SLEEVE_WIDTH, SLEEVE_HEIGHT),
    pocket: sleevePocket(),
    spine: spineWrap(),
    bookletBody: new BoxGeometry(BOOKLET_WIDTH, BOOKLET_HEIGHT, 0.008),
    bookletFront: new PlaneGeometry(BOOKLET_WIDTH, BOOKLET_HEIGHT),
    discFace: createDiscFace(DISC_HUB_RADIUS),
    discBody: discBody(),
    discHubPrint: new RingGeometry(DISC_HOLE_RADIUS, DISC_HUB_RADIUS, 96),
    shadowPlane: new PlaneGeometry(1, 1),
    halfTarget: new BoxGeometry(CASE_WIDTH, CASE_HEIGHT, CASE_DEPTH / 2),
    discTarget: new CylinderGeometry(
      DISC_RADIUS,
      DISC_RADIUS,
      DISC_THICKNESS,
      40
    ).rotateX(Math.PI / 2),
  };
}

let built: ReturnType<typeof buildGeometries> | null = null;

function shareData(source: BufferGeometry) {
  const geometry = new BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attribute] of Object.entries(source.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  return geometry;
}

export function createCaseGeometries() {
  built ??= buildGeometries();
  const geometries = Object.fromEntries(
    Object.entries(built).map(([name, source]) => [name, shareData(source)])
  ) as Record<keyof typeof built, BufferGeometry>;

  return {
    ...geometries,
    dispose() {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    },
  };
}

export type CaseGeometries = ReturnType<typeof createCaseGeometries>;
