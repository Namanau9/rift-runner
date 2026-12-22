import { beforeAll, afterEach, test, expect } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Vector3 as V } from "three";
import { Player, type Box } from "./physics";

beforeAll(async () => {
  await R.init();
});
let p: Player;
afterEach(() => p.dispose());
const roof: Box = { x: 0, y: -1, z: 0, h: 2, w: 10, d: 20, kind: 0 };
const beam: Box = { x: 0, y: 2, z: -3, w: 8, h: 1.5, d: 1, kind: 3 };
function spawn(...extra: Box[]) {
  p = new Player([roof, ...extra]);
  return p.ability;
}
function run(n: number, ...input: string[]) {
  const keys = new Set(input);
  for (let i = 0; i < n; i++) p.step(1 / 120, keys, 0, 0, null);
}
test("dash phases through designated beams but stops before solid walls", () => {
  const a = spawn(beam, { ...beam, z: -6, kind: 0 });
  expect(a.use("Phase Dash", 0, 0, -22)).toBe("");
  expect(p.pos.z).toBeLessThan(-4);
  expect(p.pos.z).toBeGreaterThan(-5.5);
  expect(p.safe(p.pos)).toBe(true);
});
test("blink targets a clear roof and cannot skip an unclaimed gate", () => {
  const a = spawn({ ...roof, z: -22 });
  expect(a.use("Blink", 0, 0, -22)).toBe("");
  expect(p.pos.z).toBe(-14);
  p.reset();
  expect(a.use("Blink", 0, 0, -7)).toBe("");
  expect(p.pos.z).toBe(-7);
});
test("blink stops short of obstructions", () => {
  const a = spawn(beam);
  expect(a.use("Blink", 0, 0, -22)).toBe("");
  expect(p.pos.z).toBeGreaterThan(-2.5);
});
test("overclock changes actual running speed and debits energy only once", () => {
  const a = spawn();
  expect(a.use("Overclock", 0, 0, -22, [], 2)).toBe("");
  expect(a.use("Overclock", 0, 0, -22)).toBe("Recharging");
  expect(a.energy).toBe(68);
  expect(a.cooldown).toBeCloseTo(6.4);
  run(45, "KeyW");
  expect(-p.vel.z).toBeGreaterThan(14);
  p.reset();
  expect(a.energy).toBe(100);
  expect(a.boost).toBe(1);
});
test("threat dilation expires and cannot activate without energy", () => {
  const a = spawn();
  a.energy = 1;
  expect(a.use("Time Dilation", 0, 0, -22)).toBe("Low energy");
  a.reset();
  expect(a.use("Time Dilation", 0, 0, -22)).toBe("");
  expect(a.threatScale).toBe(0.25);
  run(490);
  expect(a.threatScale).toBe(1);
});
test("reverse gravity, rise and fall", () => {
  const a = spawn();
  expect(a.use("Gravity Flip", 0, 0, -22)).toBe("");
  run(60);
  expect(p.pos.y).toBeGreaterThan(2);
  run(180);
  expect(p.grounded).toBe(true);
});
test("swap selects an echo in free space, then returns it to recorded path", () => {
  const a = spawn(beam);
  const ghosts = [
    { position: new V(0, 0.03, -3), visible: true },
    { position: new V(0, 0.03, -6), visible: true },
  ];
  expect(a.use("Echo Swap", 0, 0, -22, ghosts)).toBe("");
  expect(p.pos.z).toBe(-6);
  expect(ghosts[1].position.z).toBe(0);
  expect(a.echoOffset(1).z).toBe(6);
  run(250);
  expect(a.echoOffset(1).z).toBe(0);
});
test("store and release banked velocity after braking", () => {
  const a = spawn();
  run(40, "KeyW", "ShiftLeft");
  expect(a.use("Momentum Bank", 0, 0, -22)).toBe("");
  expect(p.vel.z).toBeCloseTo(-8);
  run(60);
  expect(a.use("Momentum Bank", 0, 0, -22)).toBe("");
  expect(p.vel.z).toBeCloseTo(-16);
});
test("anchor revalidates destination after changing dimension", () => {
  const a = spawn({ ...beam, kind: 2, z: 0 });
  expect(a.use("Rift Anchor", 0, 0, -22)).toBe("");
  run(60, "KeyW");
  expect(p.shift()).toBe(true);
  expect(a.use("Rift Anchor", 0, 0, -22)).toBe("Return blocked");
  run(40);
  expect(p.shift()).toBe(true);
  expect(a.use("Rift Anchor", 0, 0, -22)).toBe("");
  expect(p.pos.z).toBe(0);
});
test("temporary step supports and then releases player", () => {
  const a = spawn();
  run(45, "Space");
  expect(a.use("Air Step", 0, 0, -22)).toBe("");
  run(30);
  expect(p.grounded).toBe(true);
  expect(p.pos.y).toBeGreaterThan(2);
  run(480);
  expect(a.platform).toBeNull();
  expect(p.pos.y).toBeLessThan(0.05);
});
test("pull needs aim and accelerates through a gap", () => {
  const a = spawn({ ...roof, z: -22 });
  expect(a.use("Magnetic Pull", Math.PI, 0, -22)).toBeTruthy();
  expect(a.use("Magnetic Pull", 0, 0, -22)).toBe("");
  run(80);
  expect(p.pos.z).toBeLessThan(-14);
});
test("crouch from rest and buffer slide while initiating movement", () => {
  spawn(beam);
  run(1, "KeyC");
  expect(p.sliding).toBe(true);
  run(75, "KeyW", "KeyC");
  expect(p.pos.z).toBeLessThan(-4);
});
