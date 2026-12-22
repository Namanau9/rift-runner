import { Vector3 as V } from "three";
import type { Player, Box } from "./physics";

export const abilities = [
  {
    name: "Phase Dash",
    description: "Burst through low beams up to 7 m ahead.",
    color: "#ff7c50",
    cost: 24,
    cooldown: 3,
  },
  {
    name: "Overclock",
    description: "Boost acceleration and speed by 40% for 4 s.",
    color: "#ffad17",
    cost: 32,
    cooldown: 8,
  },
  {
    name: "Time Dilation",
    description: "Slow threats to quarter speed for 4 s.",
    color: "#b982ff",
    cost: 36,
    cooldown: 9,
  },
  {
    name: "Gravity Flip",
    description: "Reverse gravity for 0.6 s above a roof.",
    color: "#ffc8ff",
    cost: 26,
    cooldown: 5,
  },
  {
    name: "Blink",
    description: "Jump to a visible landing up to 14 m ahead.",
    color: "#18f3ff",
    cost: 30,
    cooldown: 5,
  },
  {
    name: "Echo Swap",
    description: "Trade places with the closest safe echo within 24 m.",
    color: "#81ffbd",
    cost: 24,
    cooldown: 4,
  },
  {
    name: "Momentum Bank",
    description: "Store speed above 8 m/s. Use again to launch.",
    color: "#d8ff42",
    cost: 20,
    cooldown: 4,
  },
  {
    name: "Rift Anchor",
    description: "Mark your footing. Use again within 12 s to return.",
    color: "#ff679f",
    cost: 28,
    cooldown: 6,
  },
  {
    name: "Air Step",
    description: "Create a 3 m platform in midair for 3 s.",
    color: "#7ba6ff",
    cost: 24,
    cooldown: 4,
  },
  {
    name: "Magnetic Pull",
    description: "Aim at a rooftop within 32 m to launch toward it.",
    color: "#fbff83",
    cost: 20,
    cooldown: 3,
  },
];
const top = (b: Box) => b.y + b.h / 2;
function above(b: Box, v: V) {
  return (
    Math.abs(v.x - b.x) < b.w / 2 - 0.32 && Math.abs(v.z - b.z) < b.d / 2 - 0.32
  );
}
type Ghost = { position: V; visible: boolean };
export class Abilities {
  private player: Player;
  constructor(player: Player) {
    this.player = player;
  }
  cooldown = 0;
  energy = 100;
  platform: V | null = null;
  anchor: V | null = null;
  private bank = 0;
  private overclock = 0;
  private dilation = 0;
  private gravity = 0;
  private returnTime = 0;
  private platformTime = 0;
  private swapped = -1;
  private offset = new V();
  private zero = new V();
  private swapTime = 0;
  get boost() {
    return this.overclock > 0 ? 1.4 : 1;
  }
  get inverted() {
    return this.gravity > 0;
  }
  get threatScale() {
    return this.dilation > 0 ? 0.25 : 1;
  }
  get label() {
    if (this.anchor) return "RETURN " + Math.ceil(this.returnTime) + "s";
    if (this.bank) return "RELEASE +" + Math.round(this.bank);
    if (this.inverted) return "FLIPPED";
    if (this.dilation > 0) return "DILATED";
    if (this.overclock > 0) return "OVERCLOCK";
    if (this.platform) return "STEP " + Math.ceil(this.platformTime) + "s";
    return "";
  }
  echoOffset(index: number) {
    return index === this.swapped ? this.offset : this.zero;
  }
  reset() {
    this.player.airStep(null);
    this.anchor = this.platform = null;
    this.cooldown =
      this.bank =
      this.overclock =
      this.dilation =
      this.gravity =
      this.returnTime =
      this.platformTime =
      this.swapTime =
        0;
    this.energy = 100;
    this.swapped = -1;
  }
  tick(dt: number) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.energy = Math.min(100, this.energy + dt * 4);
    this.gravity -= dt;
    this.overclock -= dt;
    this.dilation -= dt;
    if (this.anchor && (this.returnTime -= dt) <= 0) this.anchor = null;
    if (this.platform && (this.platformTime -= dt) <= 0) {
      this.platform = null;
      this.player.airStep(null);
    }
    // Rejoin the recorded path after exchanging places.
    if (this.swapped >= 0) {
      this.swapTime -= dt;
      if (this.swapTime <= 0) this.swapped = -1;
      else if (this.swapTime < 1)
        this.offset.multiplyScalar(this.swapTime / (this.swapTime + dt));
    }
  }
  use(
    name: string,
    yaw: number,
    pitch: number,
    gateZ: number,
    ghosts: Ghost[] = [],
    upgradeLevel = 0,
  ): string {
    const spec = abilities.find((a) => a.name === name);
    if (!spec) return "Choose an ability";
    if (this.cooldown > 0) return "Recharging";
    const release =
      (name === "Momentum Bank" && this.bank > 0) ||
      (name === "Rift Anchor" && !!this.anchor);
    if (!release && this.energy < spec.cost) return "Low energy";
    const p = this.player,
      v = p.vel,
      from = p.pos;
    const dir = new V(-Math.sin(yaw), 0, -Math.cos(yaw));
    const allowed = (dest: V) => dest.z >= gateZ - 0.1 && p.safe(dest);
    const roofs = p.surfaces().filter((b) => b.kind !== 3);
    const floor = roofs.find(
      (b) => above(b, from) && from.y >= top(b) && from.y - top(b) < 8,
    );
    switch (name) {
      case "Phase Dash": {
        let dest: V | null = null;
        for (let d = 7; d >= 1; d -= 0.25) {
          const point = from.clone().addScaledVector(dir, d);
          if (allowed(point) && p.unobstructed(point, true)) {
            dest = point;
            break;
          }
        }
        if (!dest) return "Phase path blocked";
        const speed = Math.max(16, Math.hypot(v.x, v.z)),
          vy = v.y;
        p.relocate(dest);
        v.copy(dir).multiplyScalar(speed);
        v.y = vy;
        break;
      }
      case "Overclock":
        this.overclock = 4;
        break;
      case "Time Dilation":
        this.dilation = 4;
        break;
      case "Gravity Flip":
        if (
          !floor ||
          p.grapple ||
          !p.unobstructed(from.clone().setY(from.y + 1))
        )
          return "Need open sky above a roof";
        this.gravity = 0.6;
        v.y = Math.max(v.y, 1);
        break;
      case "Blink": {
        let dest: V | null = null;
        for (let d = 14; d >= 2; d -= 0.5) {
          const point = from.clone().addScaledVector(dir, d);
          for (const b of roofs) {
            if (!above(b, point) || Math.abs(top(b) - from.y) > 4) continue;
            point.y = top(b) + 0.04;
            if (allowed(point) && p.unobstructed(point)) {
              dest = point;
              break;
            }
          }
          if (dest) break;
        }
        if (!dest) return "No clear landing";
        p.relocate(dest);
        break;
      }
      case "Echo Swap": {
        let best = 24,
          index = -1;
        ghosts.forEach((g, i) => {
          const d = g.position.distanceTo(from);
          if (g.visible && d > 0.5 && d <= best && allowed(g.position)) {
            best = d;
            index = i;
          }
        });
        if (index < 0 || !p.safe(from)) return "No safe echo nearby";
        const target = ghosts[index].position.clone();
        this.offset.copy(from).sub(target);
        this.swapped = index;
        this.swapTime = 2;
        ghosts[index].position.copy(from);
        p.relocate(target);
        break;
      }
      case "Momentum Bank": {
        const speed = Math.hypot(v.x, v.z);
        if (this.bank) {
          const vy = v.y;
          v.copy(dir).multiplyScalar(
            Math.min(32, Math.max(speed, 8) + this.bank),
          );
          v.y = vy;
          this.bank = 0;
        } else {
          if (speed <= 8) return "Run faster to bank momentum";
          this.bank = speed - 8;
          v.x *= 8 / speed;
          v.z *= 8 / speed;
        }
        break;
      }
      case "Rift Anchor":
        if (this.anchor) {
          if (!allowed(this.anchor)) return "Return blocked";
          p.relocate(this.anchor);
          this.anchor = null;
        } else {
          if (!floor || !p.grounded || !p.safe(from))
            return "Stand on a clear roof";
          this.anchor = from.clone();
          this.returnTime = 12;
        }
        break;
      case "Air Step":
        if (p.grounded || this.platform || !p.safe(from))
          return "Use in open air";
        this.platform = from.clone().setY(from.y - 0.03);
        p.airStep(this.platform);
        this.platformTime = 3;
        v.y = 0;
        break;
      case "Magnetic Pull": {
        const aim = dir.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
        let best = 0.66,
          target: V | null = null;
        for (const b of roofs) {
          if (above(b, from)) continue;
          const dest = new V(b.x, top(b) + 0.7, b.z);
          if (!allowed(dest)) continue;
          const delta = dest.sub(from),
            d = delta.length();
          if (d < 1 || d > 32) continue;
          const dot = delta.normalize().dot(aim);
          if (dot > best) {
            best = dot;
            target = delta;
          }
        }
        if (!target) return "Aim at a nearer rooftop";
        p.grapple = null;
        v.copy(target).multiplyScalar(28);
        v.y = Math.max(8, v.y);
        break;
      }
    }
    if (!release) this.energy -= spec.cost;
    const storing =
      (name === "Momentum Bank" || name === "Rift Anchor") && !release;
    this.cooldown = storing
      ? 0.35
      : spec.cooldown * (1 - 0.1 * Math.max(0, Math.min(3, upgradeLevel)));
    return "";
  }
}
