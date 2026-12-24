import { TAU } from "./constants";

export interface Spring {
  value: number;
  velocity: number;
}

export type Tuning = readonly [response: number, damping: number];

export function stepSpring(
  spring: Spring,
  target: number,
  [response, damping]: Tuning,
  dt: number,
  rest: number
) {
  const omega = TAU / response;
  const offset = spring.value - target;
  const { velocity } = spring;

  if (damping < 1) {
    const decay = Math.exp(-damping * omega * dt);
    const damped = omega * Math.sqrt(1 - damping * damping);
    const swing = (velocity + damping * omega * offset) / damped;
    const cos = Math.cos(damped * dt);
    const sin = Math.sin(damped * dt);
    spring.value = target + decay * (offset * cos + swing * sin);
    spring.velocity =
      decay *
      ((swing * damped - damping * omega * offset) * cos -
        (offset * damped + damping * omega * swing) * sin);
  } else {
    const decay = Math.exp(-omega * dt);
    const drive = velocity + omega * offset;
    const next = offset + drive * dt;
    spring.value = target + next * decay;
    spring.velocity = (drive - omega * next) * decay;
  }

  if (
    Math.abs(spring.value - target) > rest ||
    Math.abs(spring.velocity) > rest * 12
  ) {
    return true;
  }
  spring.value = target;
  spring.velocity = 0;
  return false;
}

export function squareUp(angle: number) {
  return Math.round(angle / TAU) * TAU;
}

export function snapToFace(angle: number, reach: number) {
  const face = Math.round(angle / Math.PI) * Math.PI;
  return Math.abs(angle - face) < reach ? face : angle;
}

export function rubberBand(offset: number, limit: number) {
  return (offset * limit) / (limit + Math.abs(offset));
}
