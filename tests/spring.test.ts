import { expect, test } from "bun:test";
import { stepSpring } from "../src/case/spring";

test.each([0.6, 1])("a spring settles on its target at damping %p", (d) => {
  const spring = { value: 0, velocity: 0 };
  let steps = 0;
  while (stepSpring(spring, 1, [0.5, d], 1 / 60, 0.0004)) steps++;
  expect(spring).toEqual({ value: 1, velocity: 0 });
  expect(steps).toBeLessThan(200);
});

test.each([0.6, 1])("a spring ignores frame rate at damping %p", (d) => {
  const slow = { value: 0, velocity: 0 };
  const fast = { value: 0, velocity: 0 };
  for (let i = 0; i < 6; i++) stepSpring(slow, 1, [0.5, d], 1 / 30, 0);
  for (let i = 0; i < 24; i++) stepSpring(fast, 1, [0.5, d], 1 / 120, 0);
  expect(slow.value).toBeCloseTo(fast.value, 8);
});
