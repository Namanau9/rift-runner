import { beforeAll, test, expect } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Scene, Vector3 } from "three";
import { Player } from "./physics";
import { plans, route, names } from "./routes";
import { threats } from "./threats";

beforeAll(async () => {
  await R.init();
});

// Drive the real controller at 120 Hz, including the encounter collision
// queries and every checkpoint restriction. Only input and aim change.
for (const world of [0, 1, 2, 3, 4]) {
  const index = world * 5 + 4;
  test(names[index] + " • defeat all three phases in one timeline", () => {
    const { boxes, gates } = route(plans[index]);
    const hooks = gates.map(({ x, y, z }) => new Vector3(x, y + 7, z + 1));
    const p = new Player(boxes);
    const encounter = threats(new Scene(), world);
    let gate = 0,
      pad = false,
      jumpEnd = 0,
      grappled = false;
    const phases = new Set<number>();
    let status = "";
    try {
      for (let tick = 1; tick < 60 * 120 && gate < gates.length; tick++) {
        const { x, y, z, c } = gates[gate],
          d = p.pos.z - z;
        const phase = Math.floor((3 * gate) / gates.length);
        const rotor =
          (world === 1 || (world === 4 && phase === 1)) && c !== "S";
        const vent = world === 2 ? [1, 4, 7].indexOf(gate) : -1;
        const side = vent === 1 ? -2.5 : 2.5;
        const aimPad = c === "P" && !pad;
        const target = aimPad ? x - 4 : vent >= 0 && c === "S" ? x + side : x;
        const keys = new Set(["KeyW"]);
        const cyan =
          world === 0
            ? gate === 1 || gate >= 6
            : world === 1
              ? c === "B"
              : world === 4
                ? gate === 0 || c === "B"
                : true;
        if (p.fracture !== cyan && (cyan || d < 11.5)) p.shift();
        const gap = d - (gate ? 13 : 11);
        // Tap jump for a short gap crossing, leaving room to jump the rotor.
        if (p.grounded && tick > jumpEnd) {
          if (gap < (rotor ? 3.5 : 2.6) && gap > 0)
            jumpEnd = tick + (rotor && c !== "U" ? 20 : 65);
          else if (rotor && d < 7.5 && d > 5) jumpEnd = tick + 60;
        }
        if (tick < jumpEnd) keys.add("Space");
        if (c === "S" && d < 8 && p.grounded) keys.add("KeyC");
        let yaw = Math.atan2(
            p.pos.x - target,
            Math.max(2, d - (aimPad ? 5 : 1)),
          ),
          pitch = 0;
        // Approach down the centre aisle before strafing to a vent core.
        // The shutter has no presses, so line up before the slide instead.
        if (vent >= 0 && c !== "S" && d < 2.65) {
          keys.clear();
          if (Math.abs(x + side - p.pos.x) < 1.1) keys.add("KeyW");

          if (Math.abs(x + side - p.pos.x) > 0.5)
            keys.add(side > 0 ? "KeyD" : "KeyA");
          yaw = 0;
        }
        let hook: Vector3 | null = null;
        if (world === 3 && c === "A" && d < 19 && d > 18) {
          const delta = hooks[gate].clone().sub(p.pos);
          yaw = Math.atan2(-delta.x, -delta.z);
          pitch = Math.atan2(delta.y - 1.62, Math.hypot(delta.x, delta.z));
          const aim = delta.setY(delta.y - 1.62).normalize();
          let best = 0.83;
          for (const h of hooks) {
            const ray = h.clone().sub(p.pos);
            if (ray.length() > 45) continue;
            const dot = ray.normalize().dot(aim);
            if (dot > best) {
              hook = h;
              best = dot;
            }
          }
          keys.add("Mouse0");
        }
        p.step(1 / 120, keys, yaw, pitch, hook);
        grappled ||= !!p.grapple;
        const pos = p.pos;
        if (
          c === "P" &&
          Math.hypot(pos.x - x + 4, pos.y - y - 0.1, pos.z - z - 5) < 1.9
        )
          pad = true;
        const danger = encounter.update(
          index,
          "Campaign",
          0,
          tick / 120,
          gates,
          gate,
          p,
          [],
        );
        status =
          "gate " +
          (gate + 1) +
          " " +
          c +
          " at " +
          pos.toArray().map((a) => a.toFixed(2)) +
          " after " +
          (tick / 120).toFixed(2) +
          "s: " +
          danger.text;
        if (danger.hit || pos.y < -16 || pos.z < z - 4) break;
        if (
          !danger.blocked &&
          Math.abs(pos.z - z) < 1.6 &&
          Math.abs(pos.x - x) < 3.5 &&
          pos.y > y - 0.6 &&
          pos.y < y + 6 &&
          (c !== "P" || pad) &&
          (c !== "B" || p.fracture)
        ) {
          phases.add(phase);
          gate++;
          pad = false;
        }
      }
      expect(gate, status).toBe(gates.length);
      expect(phases.size).toBe(3);
      if (world === 3) expect(grappled).toBe(true);
    } finally {
      p.dispose();
    }
  });
}
