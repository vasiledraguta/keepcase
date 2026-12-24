import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  RingGeometry,
  Vector2,
} from "three";
import { NOTE_PAGE } from "../../notes";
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

function noteTapes() {
  return merge(
    [-1, 1].map((side) => {
      const tape = new PlaneGeometry(0.3, 0.09);
      tape.rotateZ(-side * 0.7);
      tape.translate(
        side * (NOTE_PAGE.width / 2 - 0.05),
        NOTE_PAGE.height / 2 - 0.04,
        0.0012
      );
      return tape;
    })
  );
}

export function createCaseGeometries() {
  const geometries = {
    base: baseShell(),
    spinePanel: spineShell(),
    lid: lidShell(),
    sleeve: new PlaneGeometry(SLEEVE_WIDTH, SLEEVE_HEIGHT),
    pocket: sleevePocket(),
    spine: spineWrap(),
    bookletBody: new BoxGeometry(BOOKLET_WIDTH, BOOKLET_HEIGHT, 0.008),
    bookletFront: new PlaneGeometry(BOOKLET_WIDTH, BOOKLET_HEIGHT),
    discFace: new RingGeometry(DISC_HUB_RADIUS, DISC_LABEL_RADIUS, 192, 1),
    discBody: discBody(),
    discHubPrint: new RingGeometry(DISC_HOLE_RADIUS, DISC_HUB_RADIUS, 96),
    page: new PlaneGeometry(NOTE_PAGE.width, NOTE_PAGE.height),
    tapes: noteTapes(),
    shadowPlane: new PlaneGeometry(1, 1),
    halfTarget: new BoxGeometry(CASE_WIDTH, CASE_HEIGHT, CASE_DEPTH / 2),
    discTarget: new CylinderGeometry(
      DISC_RADIUS,
      DISC_RADIUS,
      DISC_THICKNESS,
      40
    ).rotateX(Math.PI / 2),
  };

  return {
    ...geometries,
    dispose() {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    },
  };
}

export type CaseGeometries = ReturnType<typeof createCaseGeometries>;
