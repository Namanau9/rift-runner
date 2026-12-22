import { beforeAll, expect, test } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Player, type Box } from "./physics";
import { Vector3 } from "three";

beforeAll(async () => {
  await R.init();
});
const floor: Box = { x: 0, y: -1, z: 0, w: 50, h: 2, d: 200, kind: 0 };
function run(
  p: Player,
  n: number,
  input: string[],
  anchor: Vector3 | null = null,
) {
  const keys = new Set(input);
  for (let i = 0; i < n; i++) p.step(1 / 120, keys, 0, 0, anchor);
}
test("spawn, jump, landing and reset", () => {
  const p = new Player([floor]);
  run(p, 20, []);
  expect(p.grounded).toBe(true);
  run(p, 50, ["Space"]);
  expect(p.pos.y).toBeCloseTo(2.2, 1);
  run(p, 80, ["Space"]);
  expect(p.grounded).toBe(true);
  run(p, 90, ["KeyW", "ShiftLeft"]);
  expect(p.vel.z).toBeCloseTo(-16, 1);
  run(p, 1, ["KeyC", "KeyW"]);
  expect(p.sliding).toBe(true);
  p.reset();
  expect(p.pos.z).toBe(0);
  expect(p.sliding).toBe(false);
  p.dispose();
});
test("reject overlapping dimension, stop dash against thin wall", () => {
  const p = new Player([
    floor,
    { ...floor, kind: 2, y: 1, d: 2 },
    { ...floor, kind: 3, z: -3, y: 2, h: 6, d: 0.05 },
  ]);
  expect(p.shift()).toBe(false);
  run(p, 5, ["ShiftLeft"]);
  run(p, 30, ["KeyW"]);
  expect(p.pos.z).toBeGreaterThan(-3);
  expect(p.pos.z).toBeLessThan(-2);
  expect(p.shift()).toBe(true);
  p.dispose();
});
test("grapple attaches and releases", () => {
  const p = new Player([floor]);
  run(p, 30, ["Mouse0"], new Vector3(0, 15, -10));
  expect(p.pos.y).toBeGreaterThan(0.5);
  run(p, 1, []);
  expect(p.grapple).toBeNull();
  p.dispose();
});
test("wall contact slows descent and allows a kick away", () => {
  const p = new Player([
    floor,
    { x: 1, y: 3, z: 0, w: 1, h: 10, d: 100, kind: 3 },
  ]);
  run(p, 60, ["KeyW"]);
  run(p, 40, ["KeyW", "Space", "KeyD"]);
  run(p, 20, ["KeyW"]);
  expect(p.wall).toBe(1);
  run(p, 1, ["KeyW", "Space"]);
  expect(p.vel.x).toBeLessThan(-6);
  expect(p.vel.y).toBeGreaterThan(8);
  p.dispose();
});
test("slide cannot stand inside low ceiling", () => {
  const p = new Player([
    floor,
    { x: 0, y: 1.7, z: -9, w: 10, h: 1, d: 5, kind: 3 },
  ]);
  run(p, 60, ["KeyW"]);
  run(p, 35, ["KeyW", "KeyC"]);
  run(p, 1, ["KeyW"]);
  expect(p.sliding).toBe(true);
  run(p, 80, ["KeyW"]);
  expect(p.sliding).toBe(false);
  p.dispose();
});

import { plans, route } from "./routes";
test("Awakening can be cleared with jumps and one dimension shift at 60 and 120 Hz", () => {
  const { boxes, gates } = route(plans[0]);
  for (const hz of [60, 120]) {
    const p = new Player(boxes);
    let last = 0;
    for (let i = 0; i < 15 * hz; i++) {
      const s = -p.pos.z;
      if (s > 55 && !p.fracture) expect(p.shift()).toBe(true);
      if (s > last + 7) last += 22;
      p.step(
        1 / hz,
        new Set(s < last - 5 ? ["KeyW", "Space"] : ["KeyW"]),
        0,
        0,
        null,
      );
      if (s > -gates.at(-1)!.z) break;
    }
    expect(p.pos.z).toBeLessThan(gates.at(-1)!.z);
    expect(p.grounded).toBe(true);
    p.dispose();
  }
});
