import { expect, test } from "vitest";
import { Group, Scene, Vector3 } from "three";
import { threats } from "./threats";
import { plans, route } from "./routes";
import type { Player } from "./physics";

function encounter(world: number) {
  const index = world * 5 + 4;
  const { gates } = route(plans[index]);
  const boss = threats(new Scene(), world);
  const p = {
    pos: new Vector3(),
    vel: new Vector3(),
    fracture: false,
    grapple: null,
  } as Player;
  function place(gate: number, x = 0, z = 0, y = 0) {
    const g = gates[gate];
    p.pos.set(g.x + x, g.y + y, g.z + z);
  }
  function tick(gate: number, time: number, echoes: Group[] = []) {
    return boss.update(index, "Campaign", 0, time, gates, gate, p, echoes);
  }
  return { p, place, tick, gates };
}
test("Firewall alternates generator dimensions and resets relays on rewind", () => {
  const { p, place, tick } = encounter(0);
  for (const [i, gate] of [1, 3, 6].entries()) {
    place(gate);
    expect(tick(gate, i + 1).blocked).toBe(true);
    p.fracture = !p.fracture;
    expect(tick(gate, i + 1.1).blocked).toBe(false);
  }
  p.fracture = false;
  expect(tick(6, 0.01).blocked).toBe(true);
});
test("Architect rotor can be cleared and later fracture lifts reverse gravity", () => {
  const { p, place, tick } = encounter(1);
  place(0, 0, 4);
  expect(tick(0, 0).hit).toBe(true);
  place(0, 0, 4, 1.1);
  expect(tick(0, 0.01).hit).toBe(false);
  place(4, 0, 7, 1);
  tick(4, 5);
  expect(p.vel.y).toBe(0);
  p.fracture = true;
  tick(4, 5 + 1 / 120);
  expect(p.vel.y).toBeCloseTo(37 / 120);
});
test("Engine alternating crushers leave a central path and vents need contact", () => {
  const { place, tick } = encounter(2);
  const t = Math.PI / 2 / 1.9;
  place(1, 3, 4);
  expect(tick(1, t).hit).toBe(true);
  place(1, 0, 4);
  expect(tick(1, t).hit).toBe(false);
  for (const gate of [1, 4, 7]) {
    place(gate);
    expect(tick(gate, gate + 1).blocked).toBe(true);
    place(gate, gate === 4 ? -2.5 : 2.5);
    expect(tick(gate, gate + 1.1).blocked).toBe(false);
  }
});
test("Gardener accepts a recorded pad contact and the correct grapple anchor", () => {
  const { p, place, tick, gates } = encounter(3);
  const ghost = new Group();
  place(1, -4, 5);
  ghost.position.copy(p.pos);
  place(1);
  expect(tick(1, 3).blocked).toBe(true);
  expect(tick(1, 4, [ghost]).blocked).toBe(false);
  expect(tick(1, 5).blocked).toBe(false);
  const gate = gates.findIndex((g) => g.c === "A");
  place(gate);
  p.grapple = new Vector3(0, 7, gates[gate - 1].z + 1);
  expect(tick(gate, 6).blocked).toBe(true);
  p.grapple.z = gates[gate].z + 1;
  expect(tick(gate, 7).blocked).toBe(false);
});
test("ROOT starts pursuit relative to player position and time, even after a slow opening", () => {
  const { p, place, tick } = encounter(4);
  place(0);
  expect(tick(0, 1).blocked).toBe(true);
  p.fracture = true;
  expect(tick(0, 2).blocked).toBe(false);
  place(6);
  tick(6, 42);
  expect(tick(7, 43).hit).toBe(false);
  expect(tick(7, 46.1).hit).toBe(true);
  place(9);
  expect(tick(9, 48).hit).toBe(false);
});
