import R from "@dimforge/rapier3d-compat";
import { Vector3 as V } from "three";
import { Abilities } from "./abilities";

export type Box = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: number;
};
export const motion = {
  walk: 6,
  run: 11,
  sprint: 16,
  cap: 32,
  boost: 45,
  jump: 2.2,
  gravity: 25,
  coyote: 0.12,
  buffer: 0.15,
  wall: 1.8,
  dash: 0.16,
  cooldown: 1.2,
  slide: 1.2,
  range: 45,
};
const up = { x: 0, y: 1, z: 0 },
  rotation = { x: 0, y: 0, z: 0, w: 1 };
const shape = (height: number) => new R.Capsule(height / 2 - 0.32, 0.32);
const active = (kind: number, fracture: boolean) => kind !== (fracture ? 1 : 2);

export class Player {
  pos = new V();
  vel = new V();
  fracture = false;
  grounded = true;
  sliding = false;
  wall = 0;
  grapple: V | null = null;
  cooldown = 0;
  private world = new R.World({ x: 0, y: 0, z: 0 });
  private controller = this.world.createCharacterController(0.025);
  private capsule = this.world.createCollider(
    R.ColliderDesc.capsule(0.58, 0.32),
  );
  private geometry = new Map<number, Box>();
  private shiftTime = 0;
  private slideTime = 0;
  private grace = 0;
  private buffer = 0;
  private dash = 0;
  private charge = true;
  private sprintTime = 0;
  private wallTime = 0;
  private lastWall: number | null = null;
  private rope = 0;
  private heldJump = false;
  private heldSlide = false;
  private heldHook = false;
  private normal = new V();
  private height = 1.8;
  readonly ability = new Abilities(this);
  private stepCollider?: R.Collider;
  constructor(boxes: Box[]) {
    for (const b of boxes) {
      const c = this.world.createCollider(
        R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
          b.x,
          b.y,
          b.z,
        ),
      );
      this.geometry.set(c.handle, b);
    }
    this.controller.enableAutostep(0.38, 0.2, false);
    this.controller.enableSnapToGround(0.15);
    this.reset();
    this.world.step();
  }
  private sync() {
    this.capsule.setTranslation({
      x: this.pos.x,
      y: this.pos.y + this.height / 2,
      z: this.pos.z,
    });
  }
  reset() {
    this.ability.reset();
    this.pos.set(0, 0.03, 0);
    this.vel.set(0, 0, 0);
    this.grapple = this.lastWall = null;
    this.grounded = this.charge = true;
    this.heldJump =
      this.heldHook =
      this.heldSlide =
      this.sliding =
      this.fracture =
        false;
    this.cooldown =
      this.dash =
      this.shiftTime =
      this.wall =
      this.slideTime =
      this.wallTime =
      this.buffer =
      this.sprintTime =
        0;
    this.grace = motion.coyote;
    this.height = 1.8;
    this.capsule.setShape(shape(this.height));
    this.sync();
  }
  dispose() {
    this.world.free();
  }
  private valid = (c: R.Collider) =>
    c.handle !== this.capsule.handle &&
    active(this.geometry.get(c.handle)!.kind, this.fracture);
  private clear(height: number, offset = 0, pos = this.pos) {
    return !this.world.intersectionWithShape(
      { x: pos.x, y: pos.y + height / 2 + offset, z: pos.z },
      rotation,
      shape(height),
      undefined,
      undefined,
      this.capsule,
      undefined,
      this.valid,
    );
  }
  // Ability destinations use the same collision layer and shape as movement.
  surfaces() {
    return Array.from(this.geometry.values()).filter((b) =>
      active(b.kind, this.fracture),
    );
  }
  safe(pos: V) {
    return Number.isFinite(pos.lengthSq()) && this.clear(1.8, 0, pos);
  }
  unobstructed(dest: V, phase = false) {
    const center = this.pos.clone().addScaledVector(up, this.height / 2);
    const delta = dest.clone().sub(this.pos);
    return !this.world.castShape(
      center,
      rotation,
      delta,
      shape(this.height),
      0,
      1,
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      (c) => {
        if (!this.valid(c)) return false;
        const b = this.geometry.get(c.handle)!;
        return !(phase && b.kind === 3 && b.d <= 1.5 && b.w > 2);
      },
    );
  }
  relocate(dest: V) {
    this.pos.copy(dest);
    this.wall = this.dash = this.grace = this.buffer = 0;
    this.grounded = false;
    this.grapple = null;
    this.vel.set(0, 0, 0);
    this.sync();
  }
  airStep(at: V | null) {
    if (this.stepCollider) {
      this.geometry.delete(this.stepCollider.handle);
      this.world.removeCollider(this.stepCollider, false);
      this.stepCollider = undefined;
    } else if (!at) return;
    if (at) {
      const b = {
        x: at.x,
        y: at.y - 0.1,
        z: at.z,
        w: 3,
        h: 0.2,
        d: 3,
        kind: 0,
      };
      const c = this.world.createCollider(
        R.ColliderDesc.cuboid(1.5, 0.1, 1.5).setTranslation(b.x, b.y, b.z),
      );
      this.geometry.set(c.handle, b);
      this.stepCollider = c;
    }
    this.world.step();
  }
  shift() {
    if (this.shiftTime > 0) return false;
    this.fracture = !this.fracture;
    if (!this.clear(this.height)) {
      this.fracture = !this.fracture;
      return false;
    }
    this.shiftTime = 0.28;
    this.wall = 0;
    return true;
  }
  step(
    dt: number,
    keys: Set<string>,
    yaw: number,
    pitch: number,
    anchor: V | null,
  ) {
    this.ability.tick(dt);
    const boost = this.ability.boost;
    const has = (key: string) => keys.has(key);
    const jump = has("Space"),
      slide = has("KeyC") || has("ControlLeft") || has("ControlRight"),
      sprint = has("ShiftLeft") || has("ShiftRight");
    const forward = new V(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new V(-forward.z, 0, forward.x);
    const dir = forward
      .clone()
      .multiplyScalar(+has("KeyW") - +has("KeyS"))
      .addScaledVector(right, +has("KeyD") - +has("KeyA"))
      .normalize();
    const v = this.vel;
    const speed = Math.hypot(v.x, v.z);
    this.shiftTime -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.dash -= dt;
    this.slideTime -= dt;
    this.buffer = jump && !this.heldJump ? motion.buffer : this.buffer - dt;
    this.grace = this.grounded ? motion.coyote : this.grace - dt;
    if (slide && !this.heldSlide && this.grounded && speed > 7) {
      this.slideTime = motion.slide;
      v.multiplyScalar(1.15);
    }
    this.heldSlide = slide && (this.heldSlide || this.slideTime > 0);
    if (!slide) this.slideTime = 0;
    if (slide && this.grounded && !this.sliding) {
      this.sliding = true;
      this.height = 0.95;
      this.capsule.setShape(shape(this.height));
    } else if (this.sliding && !slide && this.clear(1.8)) {
      this.sliding = false;
      this.height = 1.8;
      this.capsule.setShape(shape(this.height));
    }
    if (sprint) this.sprintTime += dt;
    else {
      if (
        this.sprintTime > 0 &&
        this.sprintTime < 0.22 &&
        this.cooldown === 0 &&
        this.charge
      ) {
        const y = v.y;
        v.copy(dir.lengthSq() ? dir : forward).multiplyScalar(
          Math.max(speed, 34),
        );
        v.y = Math.max(y, 0);
        this.dash = motion.dash;
        this.cooldown = motion.cooldown;
        this.charge = false;
      }
      this.sprintTime = 0;
    }
    if (this.dash <= 0) {
      const desired =
        boost *
        (has("AltLeft") ? motion.walk : sprint ? motion.sprint : motion.run);
      if (this.grounded && this.slideTime <= 0) {
        const target = Math.max(desired, speed - 24 * dt);
        const delta = dir.clone().multiplyScalar(target).sub(v);
        delta.y = 0;
        v.add(delta.clampLength(0, dt * 72 * boost));
      } else {
        const gain = Math.min(
          dt * (this.sliding ? 10 : 25) * boost,
          Math.max(0, desired - dir.x * v.x - dir.z * v.z),
        );
        v.addScaledVector(dir, gain);
      }
    }
    if (this.buffer > 0 && (this.grace > 0 || this.wall)) {
      if (this.wall) v.addScaledVector(this.normal, 10);
      if (this.slideTime > 0) v.multiplyScalar(1.1);
      this.grace = this.buffer = this.wall = this.slideTime = this.dash = 0;
      this.grounded = false;
      v.y = Math.sqrt(2 * motion.jump * motion.gravity);
    }
    if (!jump && this.heldJump && v.y > 4 && !this.grapple) v.y *= 0.6;
    this.heldJump = jump;
    v.y -=
      motion.gravity *
      dt *
      (this.ability.inverted ? -1 : this.wall ? 0.12 : this.dash > 0 ? 0 : 1);
    if (this.ability.inverted) v.y = Math.min(v.y, 9);
    if (this.wall) v.y = Math.max(v.y, -1.4);
    const hook = has("Mouse0");
    const chest = this.pos.clone().addScaledVector(up, this.height * 0.8);
    if (!hook) this.grapple = null;
    else if (
      !this.heldHook &&
      anchor &&
      anchor.distanceTo(chest) <= motion.range
    ) {
      this.grapple = anchor.clone();
      this.rope = anchor.distanceTo(chest);
    }
    this.heldHook = hook;
    if (this.grapple) {
      const pull = this.grapple.clone().sub(chest);
      const distance = pull.length();
      pull.normalize();
      this.rope = Math.max(2, this.rope - dt * (14 + 4 * Math.sin(pitch)));
      v.addScaledVector(pull, dt * 40);
      if (distance >= this.rope)
        v.addScaledVector(
          pull,
          Math.max(0, Math.min(24, (distance - this.rope) / dt) - v.dot(pull)),
        );
      if (distance < 1.6) this.grapple = null;
    }
    const cap =
      this.grapple || this.dash > 0 ? motion.boost : motion.cap * boost;
    const scale = Math.min(1, cap / (Math.hypot(v.x, v.z) || 1));
    v.x *= scale;
    v.z *= scale;
    this.sync();
    const k = this.controller;
    k.computeColliderMovement(
      this.capsule,
      v.clone().multiplyScalar(dt),
      undefined,
      undefined,
      this.valid,
    );
    const move = k.computedMovement();
    this.pos.add(move);
    this.grounded = k.computedGrounded() && v.y <= 0;
    if (this.grounded) {
      this.lastWall = null;
      this.wallTime = 0;
      this.charge = true;
      v.y = 0;
    }
    this.wall = 0;
    for (let i = 0; i < k.numComputedCollisions(); i++) {
      const hit = k.computedCollision(i);
      if (!hit?.collider) continue;
      const n = hit.normal1;
      if (n.y < -0.65) v.y = Math.min(0, v.y);
      if (Math.abs(n.y) > 0.25) continue;
      const b = this.geometry.get(hit.collider.handle)!;
      this.normal.copy(n);
      const into = v.dot(n);
      if (into < 0) v.addScaledVector(n, -into);
      const rise = b.y + b.h / 2 - this.pos.y;
      if (
        jump &&
        rise > 0 &&
        rise < 1.25 &&
        this.clear(this.height, rise + 0.05) &&
        dir.dot(n) < -0.3
      ) {
        v.y = Math.max(v.y, Math.sqrt(2 * motion.gravity * (rise + 0.1)));
      } else if (
        !this.grounded &&
        Math.abs(right.dot(n)) > 0.55 &&
        has("KeyW") &&
        speed > 5
      ) {
        if (this.lastWall !== hit.collider.handle) this.wallTime = 0;
        this.lastWall = hit.collider.handle;
        this.wallTime += dt;
        if (this.wallTime < motion.wall) {
          this.wall = Math.sign(-right.dot(n));
          v.addScaledVector(n, -1.5);
        }
      }
    }
  }
}
