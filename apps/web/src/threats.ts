import * as T from "three";
import type { Player } from "./physics";
const names = [
  "Firewall",
  "The Architect",
  "The Engine",
  "The Gardener",
  "ROOT",
];
const colors = [0xff203b, 0xffbd40, 0xff5214, 0xbaff25, 0xcf4fff];
type Gate = { x: number; y: number; z: number; c: string };
export function threats(scene: T.Scene, world: number) {
  const rig = new T.Group(),
    entity = new T.Group();
  scene.add(rig);
  rig.add(entity);
  const bright = new T.MeshBasicMaterial({ color: colors[world] }),
    black = new T.MeshBasicMaterial({ color: 0x0b1020 });
  const danger = new T.MeshBasicMaterial({ color: 0xff1646 });
  function mount(
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const wave = mount(
    rig,
    new T.BoxGeometry(42, 40, 0.5),
    new T.MeshBasicMaterial({
      color: 0xff0022,
      transparent: true,
      opacity: 0.64,
    }),
  );

  const eye = mount(entity, new T.SphereGeometry(1.5, 24, 12), black);
  mount(entity, new T.SphereGeometry(0.72, 16, 10), danger, 0, 0, 1.3);
  const spokes = new T.Group();
  entity.add(spokes);
  const shape = [
    new T.BoxGeometry(2, 7, 1),
    new T.OctahedronGeometry(2),
    new T.CylinderGeometry(0.8, 1, 3),
    new T.ConeGeometry(1, 5),
    new T.TetrahedronGeometry(1.8),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      m = mount(
        spokes,
        shape[world],
        i % 2 ? bright : black,
        4 * Math.sin(a),
        4 * Math.cos(a),
        0,
      );
    m.rotation.z = -a;
  }
  for (const g of shape) if (g !== shape[world]) g.dispose();
  mount(spokes, new T.TorusGeometry(2, 0.11, 8, 48), bright);
  mount(spokes, new T.TorusGeometry(2.3, 0.06, 8, 48, 4.9), bright);
  const drone = new T.Group();
  rig.add(drone);
  mount(drone, new T.BoxGeometry(1.5, 0.8, 0.7), black);
  mount(drone, new T.BoxGeometry(1.3, 0.18, 0.3), danger, 0, 0.05, 0.3);
  for (const x of [-1, 1])
    mount(
      drone,
      new T.TorusGeometry(0.4, 0.1, 6, 12),
      bright,
      x,
      0,
      0,
    ).rotation.x = 1.2;
  // Shared geometry is allocated once per scene. All encounter timers use run time.
  const lock = new T.Group();
  rig.add(lock);
  const signal = new T.MeshBasicMaterial({ color: 0xff6820 });
  mount(lock, new T.OctahedronGeometry(0.68), signal);
  mount(lock, new T.TorusGeometry(1, 0.08, 6, 24), signal);
  mount(lock, new T.TorusGeometry(1.26, 0.04, 6, 24, 4.8), signal);
  const rotor = new T.Group();
  rig.add(rotor);
  mount(rotor, new T.BoxGeometry(11, 0.35, 0.45), danger);
  for (const x of [-5.5, 5.5])
    mount(rotor, new T.BoxGeometry(0.65, 1.5, 0.8), black, x);
  const pistons = [-1, 1].map(() => {
    const arm = new T.Group();
    rig.add(arm);
    mount(arm, new T.CylinderGeometry(1.35, 1.35, 8, 12), black, 0, 4.35);
    mount(arm, new T.CylinderGeometry(1.7, 1.7, 0.38, 12), danger, 0, 0.19);
    mount(arm, new T.CylinderGeometry(1.4, 1.4, 0.15, 12), bright, 0, 1.2);
    return arm;
  });
  const field = mount(
    rig,
    new T.BoxGeometry(11, 5, 9),
    new T.MeshBasicMaterial({
      color: 0x60faff,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    }),
  );
  const vines = new T.Group();
  rig.add(vines);
  const thorn = new T.ConeGeometry(0.68, 3.7, 6);
  for (let i = -4; i <= 4; i++) {
    const stem = mount(vines, thorn, i % 2 ? bright : black, i * 0.87, 1.7, 0);
    stem.rotation.z = Math.sin(i * 2) * 0.3;
  }
  const shards = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bright, 36);
  rig.add(shards);
  shards.frustumCulled = false;
  const matrix = new T.Matrix4();
  const local = new T.Vector3();
  let previousTime = -1,
    previousGate = -1,
    activated = false,
    escapeStart = 0,
    escapeZ = 0;
  function update(
    index: number,
    mode: string,
    sector: number,
    t: number,
    gates: Gate[],
    gate: number,
    p: Player,
    echoes: T.Group[],
  ): { hit: boolean; text: string; blocked?: boolean } {
    const endless = mode === "Infinite Run";
    const boss =
      index % 5 === 4 && !endless && mode !== "Custom" && mode !== "Daily Rift";
    const g = gates[gate],
      phase = Math.floor((3 * gate) / gates.length);
    const pos = p.pos,
      dz = pos.z - g.z,
      dx = pos.x - g.x,
      dy = pos.y - g.y;
    const dt = t > previousTime ? Math.min(t - previousTime, 1 / 60) : 0;
    const escape = boss && world === 4 && phase === 2;
    if (t < previousTime || previousGate !== gate) {
      activated = false;
      if (
        escape &&
        (previousGate < 0 ||
          previousGate * 3 < gates.length * 2 ||
          t < previousTime)
      ) {
        escapeStart = t;
        escapeZ = pos.z + 27;
      }
    }
    previousTime = t;
    previousGate = gate;
    entity.visible = boss;
    rotor.visible = field.visible = lock.visible = vines.visible = false;
    for (const arm of pistons) arm.visible = false;
    wave.visible = endless || escape || (boss && world === 0);
    drone.visible =
      (!boss && index > 1 && gate % 3 === 1) ||
      (boss && world === 3 && g.c !== "P");
    shards.visible = wave.visible || (boss && world === 1);
    const wallZ = escape
      ? escapeZ - (t - escapeStart) * 9
      : endless
        ? 25 - t * Math.min(10, 4 + sector * 0.5)
        : 25 - 5 * t;
    wave.position.set(0, 0, wallZ);
    const distance = wallZ - pos.z;
    if (wave.visible && distance < 0)
      return { hit: true, text: "Deletion wave" };
    if (shards.visible) {
      for (let i = 0; i < 36; i++) {
        const a = i * 2.4 + t * (1 + phase * 0.25);
        const y = wave.visible ? Math.sin(a) * 8 : 5 + Math.cos(a) * 6;
        const x = wave.visible
          ? Math.cos(a) * 16
          : g.x + Math.sign((i % 2) - 0.5) * (9 + Math.sin(a) * 2);
        const z = wave.visible ? wallZ - (i % 5) : g.z + (i % 13);
        matrix.makeRotationZ(a).setPosition(x, y, z);
        shards.setMatrixAt(i, matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    }
    let text = wave.visible ? "Wave " + Math.round(distance) + " m behind" : "";
    let blocked = false;
    if (boss) {
      entity.position.set(Math.sin(t) * 4, g.y + 11 + Math.cos(t), pos.z - 35);
      spokes.rotation.z = t * (0.3 + phase * 0.3) * (world === 1 ? -1 : 1);
      eye.scale.setScalar(1 + Math.sin(6 * t) * 0.08);
      entity.scale.setScalar(1 + 0.16 * phase);
      const title = names[world] + " " + (phase + 1) + "/3 • ";
      const near = Math.abs(dz) < 2.5 && dy > -0.6 && dy < 5;
      function target(x: number, color: number, done: boolean) {
        lock.position.set(g.x + x, g.y + 1.35, g.z);
        lock.rotation.y = t * 2;
        lock.visible = true;
        signal.color.setHex(done ? 0xacff34 : color);
        blocked = !done;
      }
      if (world === 0) {
        // Touch each generator in its designated dimension. Contact persists until the gate clears.
        const relay = [1, 3, 6].indexOf(gate);
        if (relay >= 0) {
          const cyan = relay !== 1;
          activated ||= near && Math.abs(dx) < 2.25 && p.fracture === cyan;
          target(0, cyan ? 0x00f5ff : 0xff6400, activated);
          text =
            "Generator " +
            (relay + 1) +
            " • " +
            (activated ? "Offline" : cyan ? "Fracture" : "Base") +
            " • " +
            text;
        }
      }
      if (world === 1 || (world === 4 && phase === 1)) {
        // The swept bar and contact test share one transform. Stay on either end or use the lift.
        rotor.visible = g.c !== "S";
        rotor.position.set(g.x, g.y + 0.6, g.z + 4);
        rotor.rotation.y = Math.sin(t * (1.55 + phase * 0.4)) * 0.76;
        rotor.rotation.z = Math.sin(t * 1.2) * 0.17;
        local
          .copy(pos)
          .sub(rotor.position)
          .applyAxisAngle(T.Object3D.DEFAULT_UP, -rotor.rotation.y);
        const barY = local.x * Math.tan(rotor.rotation.z);
        if (
          rotor.visible &&
          Math.abs(local.x) < 5.9 &&
          Math.abs(local.z) < 0.55 &&
          local.y < barY + 0.18 &&
          local.y + (p.sliding ? 0.95 : 1.8) > barY - 0.18
        )
          return { hit: true, text: "Rotor strike" };
        field.visible = phase > 0 && rotor.visible;
        field.position.set(g.x, g.y + 2.5, g.z + 7);
        // Gravity is normally -25 m/s². A fracture field redirects it to +12 m/s².
        if (
          field.visible &&
          p.fracture &&
          Math.abs(dx) < 5.5 &&
          dz > 2.5 &&
          dz < 11.5 &&
          dy >= 0 &&
          dy < 5 &&
          !p.grounded
        ) {
          p.vel.y += 37 * dt;
        }
        text = !rotor.visible
          ? "Slide under shutter"
          : field.visible
            ? "Jump • fracture lifts you"
            : "Jump the rotor";
      }
      if (world === 2) {
        // Alternating presses leave a safe centre lane. Vent cores alternate sides.
        if (g.c !== "S") {
          pistons.forEach((arm, i) => {
            arm.visible = true;
            const swing = Math.sin(t * (1.9 + phase * 0.5) + Math.PI * i);
            arm.position.set(
              g.x + (i ? 3 : -3),
              g.y + 2.6 + swing * 2.6,
              g.z + 4,
            );
          });
          for (const arm of pistons) {
            if (
              Math.hypot(pos.x - arm.position.x, pos.z - arm.position.z) < 2 &&
              pos.y + (p.sliding ? 0.95 : 1.8) > arm.position.y &&
              pos.y < arm.position.y + 8
            )
              return { hit: true, text: "Crushed" };
          }
        }
        text = g.c === "S" ? "Slide" : "Stay between presses";
        const vent = [1, 4, 7].indexOf(gate);
        if (vent >= 0) {
          const side = vent === 1 ? -2.5 : 2.5;
          activated ||= near && Math.abs(dx - side) < 1.4;
          target(side, 0x44ddff, activated);
          text = activated
            ? "Overloaded"
            : "Vent " +
              (vent + 1) +
              " • touch " +
              (side > 0 ? "right" : "left") +
              " core";
        }
      }
      if (world === 3 || (world === 4 && !escape && g.c === "P")) {
        const pad = g.c === "P";
        const bait = echoes.some(
          (e) =>
            e.visible &&
            Math.hypot(
              e.position.z - g.z - 5,
              e.position.x - g.x + 4,
              e.position.y - g.y - 0.1,
            ) < 1.9,
        );
        if (g.c === "A") {
          activated ||= !!p.grapple && Math.abs(p.grapple.z - g.z - 1) < 0.5;
          text = "Grapple this gate to cut vines";
        } else if (pad) {
          activated ||= bait || Math.hypot(dx + 4, dz - 5, dy - 0.1) < 1.9;
          text = "You or echo • left pad";
        } else text = "Slide or shift past drones";
        if (pad || g.c === "A") {
          blocked = !activated;
          vines.visible = true;
          vines.position.set(g.x, g.y, g.z);
          vines.scale.y = activated ? 0.04 : 1 + 0.13 * Math.sin(t * 3);
          if (activated) text = bait ? "Echo linked" : "Vines cut";
        }
      }
      if (world === 4 && phase === 0 && g.c !== "P") {
        const cyan = gate % 2 === 0;
        target(0, cyan ? 0x00ffff : 0xff6400, p.fracture === cyan);
        text = cyan ? "Shift to fracture" : "Return to base";
      }
      if (escape) text = "Run • " + text;
      text = title + text;
    }
    if (drone.visible) {
      const bait = echoes.find(
        (e) => e.visible && Math.abs(e.position.z - g.z) < 10,
      );
      drone.position.set(
        bait ? bait.position.x : g.x + Math.sin(t * 2) * 3.6,
        g.y + 1.35 + Math.sin(t * 5) * 0.18,
        g.z + 1,
      );
      drone.visible = !p.fracture;
      if (
        drone.visible &&
        !bait &&
        Math.abs(pos.x - drone.position.x) < 1.1 &&
        Math.abs(pos.z - drone.position.z) < 0.8 &&
        pos.y < g.y + 1.7 &&
        !p.sliding
      ) {
        p.vel.multiplyScalar(0.87);
        text = "Drone lock • slide or shift";
      }
    }
    return { hit: false, text, blocked };
  }
  return { rig, update };
}
