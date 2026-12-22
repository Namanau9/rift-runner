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
  const beam = mount(rig, new T.BoxGeometry(9, 0.25, 0.48), danger);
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
  function update(
    index: number,
    mode: string,
    sector: number,
    t: number,
    gates: Gate[],
    gate: number,
    p: Player,
    echoes: T.Group[],
  ) {
    const boss = index % 5 === 4 && mode !== "Custom" && mode !== "Daily Rift",
      endless = mode === "Infinite Run";
    const g = gates[gate],
      phase = Math.floor((3 * gate) / gates.length);
    const pos = p.pos;
    entity.visible = boss;
    wave.visible =
      endless || (boss && (world === 0 || (world === 4 && phase === 2)));
    beam.visible = boss && world !== 0 && world !== 3;
    drone.visible =
      (!boss && index > 1 && gate % 3 === 1) || (boss && world === 3);
    const speed = endless
      ? Math.min(10, 4 + sector * 0.5)
      : world === 0
        ? 5
        : 6;
    wave.position.set(0, 0, 25 - t * speed);
    const distance = wave.position.z - pos.z;
    if (wave.visible && distance < 0)
      return { hit: true, text: "Deletion wave" };
    let text = wave.visible ? "Wave " + Math.round(distance) + " m behind" : "";
    if (boss) {
      entity.position.set(Math.sin(t) * 4, g.y + 11 + Math.cos(t), pos.z - 35);
      spokes.rotation.z = t * (0.3 + phase * 0.3) * (world === 1 ? -1 : 1);
      eye.scale.setScalar(1 + Math.sin(6 * t) * 0.08);
      text = names[world] + " " + (phase + 1) + "/3  " + text;
      if (world === 0)
        text += " • " + Math.min(3, Math.floor(gate / 2)) + "/3 relays";
      const s = Math.sin(t * (1.6 + phase * 0.5));
      beam.position.set(
        g.x + (world === 1 ? 6 : 2) * s,
        g.y + 0.45,
        g.z + 4 + (world === 2 ? 2.5 : 1) * s,
      );
      if (world === 1) beam.rotation.y = s * 0.85;
      if (world === 4) beam.visible = p.fracture === (gate % 2 === 0);
      if (beam.visible) {
        const local = pos
          .clone()
          .sub(beam.position)
          .applyAxisAngle(new T.Vector3(0, 1, 0), -beam.rotation.y);
        if (
          Math.abs(local.z) < 0.5 &&
          Math.abs(local.x) < 4.8 &&
          local.y < 0.13 &&
          local.y > -(p.sliding ? 1 : 1.85)
        )
          return { hit: true, text: "Laser contact" };
      }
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
    return { hit: false, text };
  }
  return { rig, update };
}
