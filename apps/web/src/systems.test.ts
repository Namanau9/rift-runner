import { test, expect } from "vitest";
import { generate, plans, route } from "./routes";
import { Track } from "./replay";
import { Vector3, Scene } from "three";
import { threats } from "./threats";
import type { Player } from "./physics";
test("daily generation is stable and changes by date", () => {
  expect(generate(20261222)).toBe(generate(20261222));
  expect(generate(20261222)).not.toBe(generate(20261223));
});
test("campaign and seeded routes have overlapping lanes and jumpable gaps", () => {
  expect(new Set(plans).size).toBe(25);
  for (const plan of [
    ...plans,
    ...Array.from({ length: 100 }, (_, i) => generate(i)),
  ]) {
    const { boxes, gates } = route(plan);
    expect(gates.length).toBeGreaterThan(0);
    let prev = boxes[0];
    for (const g of gates) {
      const b = boxes.find((b) => b.x === g.x && b.z === g.z && b.h === 4)!;
      expect(Math.abs(prev.x - b.x)).toBeLessThan((prev.w + b.w) / 2 - 1);
      expect(prev.z - b.z - (prev.d + b.d) / 2).toBeLessThanOrEqual(4);
      expect(Math.abs(g.y - prev.y - prev.h / 2)).toBeLessThan(1.3);
      prev = b;
    }
  }
});
test("track interpolates coordinates and preserves discrete dimension state", () => {
  const a = new Track(),
    p = {
      pos: new Vector3(),
      vel: new Vector3(),
      fracture: false,
      sliding: false,
    } as Player;
  a.add(0, p, 0, 0, 0);
  p.pos.z = -10;
  p.fracture = true;
  a.add(1, p, 1, 0, 1);
  const copy = Object.assign(new Track(), structuredClone(a));
  expect(copy.sample(0.5)[3]).toBe(-5);
  expect(copy.sample(0.5)[6]).toBe(0);
  expect(copy.sample(1)[6]).toBe(1);
});
test("Firewall punishes stalling while a moving runner can escape", () => {
  const a = threats(new Scene(), 0),
    g = route(plans[4]).gates;
  const p = { pos: new Vector3() } as Player;
  expect(a.update(4, "Campaign", 0, 6, g, 0, p, []).hit).toBe(true);
  p.pos.z = -40;
  expect(a.update(4, "Campaign", 0, 6, g, 1, p, []).hit).toBe(false);
});
