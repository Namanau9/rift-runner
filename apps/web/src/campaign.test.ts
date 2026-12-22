import { beforeAll, expect, test } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Player } from "./physics";
import { plans, route, names, generate } from "./routes";
beforeAll(async () => {
  await R.init();
});
// Exercise real capsule movement. No teleportation or edits to simulation state.
function run(plan: string) {
  const { boxes, gates } = route(plan);
  const p = new Player(boxes);
  let gate = 0,
    pad = false,
    jump = 0;
  try {
    for (let tick = 0; tick < 60 * 120 && gate < gates.length; tick++) {
      const { x, y, z, c } = gates[gate],
        d = p.pos.z - z;
      if (p.pos.y < y - 5 || d < -3) break;
      const target = c === "P" && !pad ? x - 4 : x;
      if (c === "P" && Math.hypot(p.pos.x - x + 4, p.pos.y - y, d - 5) < 1.8)
        pad = true;
      const keys = new Set(["KeyW"]);
      if (!p.fracture && c === "B") p.shift();
      const gap = d - (gate ? 13 : 11);
      if (p.grounded && gap < 2.6 && gap > 0 && tick > jump) jump = tick + 65;
      if (tick < jump) keys.add("Space");
      if (c === "S" && d < 8 && p.grounded) keys.add("KeyC");
      const yaw = Math.atan2(
        p.pos.x - target,
        Math.max(2, d - (c === "P" && !pad ? 5 : 1)),
      );
      p.step(1 / 120, keys, yaw, 0, null);
      if (
        Math.abs(d) < 1.55 &&
        Math.abs(p.pos.x - x) < 3.45 &&
        p.pos.y > y - 0.6 &&
        (c !== "P" || pad)
      ) {
        gate++;
        pad = false;
      }
    }
    expect(gate, plan + " at " + p.pos.toArray().map((x) => x.toFixed(2))).toBe(
      gates.length,
    );
  } finally {
    p.dispose();
  }
}
plans.forEach((plan, i) => test(names[i] + " traversal", () => run(plan)));
test("seeded courses", () => {
  for (let seed = 0; seed < 12; seed++) run(generate(seed));
}, 30000);
