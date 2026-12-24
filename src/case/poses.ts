import { type PerspectiveCamera, Vector3 } from "three";
import type { CaseDock } from "../types";
import {
  CAMERA_DISTANCE,
  CASE_DEPTH,
  CASE_HEIGHT,
  CASE_WIDTH,
  DISC_Z,
  HINGE_RADIUS,
  HINGE_SPAN,
  LID_FLAT_ANGLE,
  LID_OPEN_ANGLE,
  PULL_DISTANCE,
  SPINE_SHARE,
} from "./constants";
import { squareUp } from "./spring";

export type Stage = "dock" | "pull" | "present";

export interface Pose {
  px: number;
  py: number;
  pz: number;
  ry: number;
  rz: number;
  scale: number;
}

export interface HomePoses {
  dock: Pose;
  pull: Pose;
}

export interface TargetPose extends Pose {
  offsetX: number;
  offsetZ: number;
  lid: number;
  discX: number;
  discY: number;
  discZ: number;
  discTurn: number;
}

export interface Center {
  x: number;
  y: number;
}

interface PoseInputs {
  center: Center;
  home: HomePoses | null;
  stage: Stage;
  open: boolean;
  lifted: boolean;
  hasNote: boolean;
  inspecting: boolean;
  spin: number;
  discTurn: number;
  fit: number;
  openFit: number;
  currentRotationY: number;
}

export const REST_TURN = 0.3;
const INSPECT = { x: 0, y: 0.19, z: 1.5 };
const SEATED = {
  discX: 0,
  discY: 0,
  discZ: DISC_Z,
  discTurn: 0,
};
const CLOSED = { offsetX: 0, offsetZ: 0, lid: 0, ...SEATED };

function spreadCenter(lid: number) {
  const hingeX = -CASE_WIDTH / 2 + HINGE_RADIUS;
  const spine = lid * SPINE_SHARE;
  const reach = CASE_WIDTH - HINGE_RADIUS;
  const endX = hingeX + HINGE_SPAN * Math.sin(spine) + reach * Math.cos(lid);
  const endZ =
    -HINGE_SPAN / 2 + HINGE_SPAN * Math.cos(spine) - reach * Math.sin(lid);
  return {
    x: (Math.min(endX, -CASE_WIDTH / 2) + CASE_WIDTH / 2) / 2,
    z: (-CASE_DEPTH / 2 + Math.max(endZ, CASE_DEPTH / 2)) / 2,
  };
}

export function computeDockPoses(
  dock: CaseDock,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  unitsPerPx: number
): HomePoses {
  camera.updateMatrixWorld();
  const ray = new Vector3(
    ((dock.x + dock.width / 2) / width) * 2 - 1,
    -((dock.y + dock.height / 2) / height) * 2 + 1,
    0.5
  )
    .unproject(camera)
    .sub(camera.position)
    .normalize();
  const forward = camera.getWorldDirection(new Vector3());
  const face = camera.position
    .clone()
    .addScaledVector(ray, -camera.position.dot(forward) / ray.dot(forward));
  const toCamera = camera.position.clone().sub(face).normalize();
  const scale = (dock.height * unitsPerPx) / CASE_HEIGHT;
  const center = face
    .clone()
    .addScaledVector(toCamera, (-CASE_WIDTH / 2) * scale);
  const pulled = center.clone().addScaledVector(toCamera, PULL_DISTANCE);
  const ry = Math.atan2(toCamera.z, -toCamera.x);
  const rz = -Math.asin(toCamera.y);

  return {
    dock: {
      px: center.x,
      py: center.y,
      pz: center.z,
      ry,
      rz,
      scale,
    },
    pull: {
      px: pulled.x,
      py: pulled.y,
      pz: pulled.z,
      ry,
      rz,
      scale,
    },
  };
}

export function computeTargetPose({
  center,
  home,
  stage,
  open,
  lifted,
  hasNote,
  inspecting,
  spin,
  discTurn,
  fit,
  openFit,
  currentRotationY,
}: PoseInputs): TargetPose {
  if (stage !== "present" && home) {
    const away = home[stage];
    return {
      ...CLOSED,
      ...away,
      ry: away.ry + squareUp(currentRotationY - away.ry),
    };
  }

  if (open) {
    const facing = hasNote ? -0.1 : -0.3;
    const lid = hasNote ? LID_FLAT_ANGLE : LID_OPEN_ANGLE;
    const pivot = spreadCenter(lid);
    const cos = Math.cos(facing);
    const sin = Math.sin(facing);
    const pose = {
      px: center.x + openFit * (0.7 + pivot.x * cos + pivot.z * sin),
      py: center.y,
      pz: openFit * (pivot.z * cos - pivot.x * sin),
      ry: facing + spin,
      rz: 0,
      scale: openFit,
      offsetX: -pivot.x,
      offsetZ: -pivot.z,
      lid,
    };
    if (!inspecting) return { ...pose, ...SEATED };
    const near = 1 - INSPECT.z / CAMERA_DISTANCE;
    const dx = (INSPECT.x + center.x * near - pose.px) / openFit;
    const dz = (INSPECT.z - pose.pz) / openFit;
    const turnCos = Math.cos(pose.ry);
    const turnSin = Math.sin(pose.ry);
    return {
      ...pose,
      discX: dx * turnCos - dz * turnSin + pivot.x,
      discY: (INSPECT.y + center.y * near - pose.py) / openFit,
      discZ: dx * turnSin + dz * turnCos + pivot.z,
      discTurn: discTurn - pose.ry + squareUp(pose.ry),
    };
  }

  return {
    ...CLOSED,
    px: center.x,
    py: center.y + (lifted ? 0.03 * fit : 0),
    pz: lifted ? 0.14 : 0,
    ry: (lifted ? REST_TURN * 0.6 : REST_TURN) + spin,
    rz: 0,
    scale: fit,
  };
}
