import type { MeshBasicMaterial } from "three";
import { DISC_Z, LID_OPEN_ANGLE } from "./constants";
import type { Pose, TargetPose } from "./poses";
import type { CaseRig } from "./rig";
import { type Spring, squareUp, stepSpring, type Tuning } from "./spring";

export type Mood =
  | "pull"
  | "arrive"
  | "return"
  | "open"
  | "close"
  | "shut"
  | "drag"
  | "swap"
  | "rest";

type Part = "move" | "turn" | "lid" | "disc" | "twist";

type Feel = Record<Part, Tuning>;

const REST: Pick<Feel, "move" | "turn" | "twist"> = {
  move: [0.5, 0.95],
  turn: [0.58, 0.92],
  twist: [0.58, 0.94],
};

const BODY: Record<Mood, typeof REST> = {
  rest: REST,
  pull: { ...REST, move: [0.36, 1] },
  arrive: { ...REST, move: [0.54, 0.94], turn: [0.68, 0.9] },
  return: { ...REST, move: [0.44, 1], turn: [0.42, 1] },
  open: { ...REST, move: [0.58, 1], turn: [0.62, 0.98] },
  close: { ...REST, move: [0.52, 1], turn: [0.54, 1] },
  shut: { ...REST, move: [0.62, 1], turn: [0.64, 1] },
  drag: { ...REST, turn: [0.12, 1], twist: [0.12, 1] },
  swap: { ...REST, turn: [0.76, 0.98] },
};

const LID_OPENING: Tuning = [0.66, 0.88];
const LID_CLOSING: Tuning = [0.5, 1];
const LID_SHUTTING: Tuning = [0.64, 1];
const DISC_OUT = { disc: [0.56, 0.96] } as const;
const DISC_IN = { disc: [0.48, 1], twist: [0.4, 1] } as const;
const LIGHT: Tuning = [0.9, 1];
const TILT: Tuning = [0.6, 0.9];
const SHADE: Tuning = [0.45, 1];
const SHUT_IMPULSE = 0.035;
const PRECISE = 0.0004;
const LANDED = 0.012;

function lidFeel(mood: Mood, target: TargetPose) {
  if (target.lid !== 0) return LID_OPENING;
  return mood === "shut" ? LID_SHUTTING : LID_CLOSING;
}

function feelFor(mood: Mood, target: TargetPose): Feel {
  return {
    ...BODY[mood],
    ...(target.discZ === DISC_Z ? DISC_IN : DISC_OUT),
    lid: lidFeel(mood, target),
  };
}

const POSE_KEYS = [
  "px",
  "py",
  "pz",
  "ry",
  "rz",
  "scale",
  "offsetX",
  "offsetZ",
  "lid",
  "discX",
  "discY",
  "discZ",
  "discTurn",
] as const satisfies (keyof TargetPose)[];

type PoseKey = (typeof POSE_KEYS)[number];

const GROUP: Record<PoseKey, Part> = {
  px: "move",
  py: "move",
  pz: "move",
  ry: "turn",
  rz: "turn",
  scale: "move",
  offsetX: "move",
  offsetZ: "move",
  lid: "lid",
  discX: "disc",
  discY: "disc",
  discZ: "disc",
  discTurn: "twist",
};

export interface Ambience {
  tiltX: number;
  tiltY: number;
  lightX: number;
  lightY: number;
  shade: number;
}

const AMBIENCE: Record<keyof Ambience, Tuning> = {
  tiltX: TILT,
  tiltY: TILT,
  lightX: LIGHT,
  lightY: LIGHT,
  shade: SHADE,
};

const AMBIENCE_KEYS = Object.keys(AMBIENCE) as (keyof Ambience)[];

export type CaseSprings = Record<PoseKey | keyof Ambience, Spring>;

export function createCaseSprings(): CaseSprings {
  const springs = {} as CaseSprings;
  for (const key of [...POSE_KEYS, ...AMBIENCE_KEYS]) {
    springs[key] = { value: 0, velocity: 0 };
  }
  return springs;
}

function setSpring(spring: Spring, value: number) {
  spring.value = value;
  spring.velocity = 0;
}

export function snapSprings(
  springs: CaseSprings,
  target: Partial<TargetPose & Ambience>
) {
  for (const [key, value] of Object.entries(target)) {
    setSpring(springs[key as keyof CaseSprings], value);
  }
}

export function resetSprings(springs: CaseSprings, pose: Pose) {
  for (const spring of Object.values(springs)) setSpring(spring, 0);
  snapSprings(springs, { ...pose });
}

export function dropDiscTurns({ discTurn }: CaseSprings) {
  discTurn.value -= squareUp(discTurn.value);
}

export function stepSprings(
  springs: CaseSprings,
  target: TargetPose,
  ambience: Ambience,
  mood: Mood,
  dt: number
) {
  const feel = feelFor(mood, target);
  const rest = mood === "return" ? LANDED : PRECISE;
  let moving = false;

  for (const key of POSE_KEYS) {
    const active = stepSpring(
      springs[key],
      target[key],
      feel[GROUP[key]],
      dt,
      rest
    );
    moving ||= active;
  }
  const { lid } = springs;
  if (target.lid === 0 && lid.value >= 0 && lid.velocity > 0) {
    springs.pz.velocity -= lid.velocity * SHUT_IMPULSE;
    springs.tiltX.velocity += lid.velocity * SHUT_IMPULSE;
    setSpring(lid, 0);
  }

  let ambient = false;
  for (const key of AMBIENCE_KEYS) {
    const active = stepSpring(
      springs[key],
      ambience[key],
      AMBIENCE[key],
      dt,
      PRECISE
    );
    ambient ||= active;
  }
  return { moving, ambient };
}

export function applySprings(rig: CaseRig, springs: CaseSprings) {
  const at = (key: keyof CaseSprings) => springs[key].value;
  rig.stage.rotation.set(at("tiltX"), at("tiltY"), 0);
  rig.holder.position.set(at("px"), at("py"), at("pz"));
  rig.holder.rotation.set(0, at("ry"), at("rz"));
  rig.holder.scale.setScalar(at("scale"));
  rig.root.position.set(at("offsetX"), 0, at("offsetZ"));
  rig.setLid(at("lid"));
  rig.disc.position.set(at("discX"), at("discY"), at("discZ"));
  rig.disc.rotation.set(0, at("discTurn"), 0);

  const interiorVisible = Math.abs(at("lid")) > 0.004;
  rig.disc.visible = interiorVisible && rig.holdsDisc;
  rig.booklet.visible = interiorVisible;
}

export function updateContactShadow(
  rig: CaseRig,
  springs: CaseSprings,
  shadowMaterial: MeshBasicMaterial,
  floor: number
) {
  const openFactor = Math.min(1, springs.lid.value / LID_OPEN_ANGLE);
  const scale = springs.scale.value;
  const ry = springs.ry.value;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const localX = springs.offsetX.value - openFactor * 0.62;
  const localZ = springs.offsetZ.value;
  const liftFade = Math.max(0, 1 - Math.max(0, springs.py.value - floor) * 2.5);
  rig.contactShadow.position.x =
    springs.px.value + scale * (localX * cos + localZ * sin);
  rig.contactShadow.position.z =
    springs.pz.value + scale * (localZ * cos - localX * sin);
  rig.contactShadow.rotation.z = ry;
  rig.contactShadow.scale.set(
    (2 + openFactor * 1.7) * scale,
    (0.9 + openFactor * 0.6) * scale,
    1
  );
  shadowMaterial.opacity = 0.75 * liftFade * springs.shade.value;
}
