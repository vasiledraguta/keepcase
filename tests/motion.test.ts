import { expect, test } from "bun:test";
import {
  createCaseSprings,
  dropDiscTurns,
  stepSprings,
} from "../src/case/motion";
import { computeTargetPose } from "../src/case/poses";

const ambience = { tiltX: 0, tiltY: 0, lightX: 0, lightY: 0, shade: 1 };

function pose(inspecting: boolean, discTurn = 0) {
  return computeTargetPose({
    center: { x: 0, y: 0 },
    home: null,
    stage: "present",
    open: true,
    lifted: false,
    inspecting,
    spin: 0,
    discTurn,
    fit: 1,
    openFit: 1,
    currentRotationY: 0,
  });
}

test.each([
  [0, 0],
  [1, 0.5],
  [2, 0],
  [10, 0],
  [11, 0.5],
  [-10, 0],
  [-11, 0.5],
])("a disc flipped %p times goes back in about %p turns", (flips, turns) => {
  const springs = createCaseSprings();
  const { discTurn } = springs;
  const settle = (target: ReturnType<typeof pose>) => {
    let travel = 0;
    let moving = true;
    for (let i = 0; moving && i < 600; i++) {
      const before = discTurn.value;
      ({ moving } = stepSprings(springs, target, ambience, "rest", 1 / 60));
      travel += Math.abs(discTurn.value - before);
    }
    return travel / (2 * Math.PI);
  };

  settle(pose(true, flips * Math.PI));
  const shown = discTurn.value;
  dropDiscTurns(springs);
  expect(Math.cos(discTurn.value)).toBeCloseTo(Math.cos(shown), 8);
  expect(Math.sin(discTurn.value)).toBeCloseTo(Math.sin(shown), 8);

  const travel = settle(pose(false));
  expect(Math.abs(travel - turns)).toBeLessThan(0.1);
  expect(discTurn.value).toBe(0);
});
