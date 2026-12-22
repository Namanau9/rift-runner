import { threats } from "./threats";
import * as T from "three";
import { city, roof } from "./city";
import { route } from "./routes";
import { save } from "./state";
export const V = T.Vector3;
export function stage(plan: string, world: number, seed: number) {
  const scene = new T.Scene(),
    animate = city(scene, world, seed),
    { boxes, gates } = route(plan);
  function add<G extends T.Object3D>(o: G, x = 0, y = 0, z = 0) {
    scene.add(o);
    o.position.set(x, y, z);
    return o;
  }
  const roofs = boxes.map((b) =>
    add(roof(b.w, b.h, b.d, b.kind), b.x, b.y, b.z),
  );
  function mesh(
    g: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    opacity = 1,
  ) {
    return add(
      new T.Mesh(
        g,
        new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }),
      ),
      x,
      y,
      z,
    );
  }
  const airStep = mesh(new T.BoxGeometry(3, 0.1, 3), "#7ba6ff", 0, 0, 0, 0.7);
  const marker = mesh(
    new T.TorusGeometry(0.85, 0.08, 6, 32),
    "#ff679f",
    0,
    0,
    0,
  );
  marker.rotation.x = Math.PI / 2;
  const rings = gates.map(({ x, y, z, c }, i) => {
    const color =
      c === "B" ? "#00f5ff" : i === gates.length - 1 ? "#bcff42" : "#ff6418";
    const ring = mesh(
      new T.TorusGeometry(3.1, 0.09, 6, 64),
      color,
      x,
      y + 1.25,
      z,
    );
    ring.add(
      new T.Mesh(
        new T.TorusGeometry(3.1, 0.29, 6, 64),
        new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.16 }),
      ),
    );
    ring.add(
      new T.Mesh(new T.TorusGeometry(3.52, 0.035, 5, 60, 4.8), ring.material),
    );
    return ring;
  });
  const hooks = gates.map(({ x, y, z }) =>
    mesh(new T.OctahedronGeometry(0.54), "#50ffff", x, y + 7, z + 1),
  );
  const plates = gates.map(({ x, y, z, c }) =>
    c === "P"
      ? mesh(
          new T.CylinderGeometry(1.6, 1.6, 0.1, 20),
          "#985cff",
          x - 4,
          y + 0.1,
          z + 5,
        )
      : null,
  );
  const m = gates[Math.floor(gates.length / 2)];
  const memory = mesh(
    new T.IcosahedronGeometry(0.48),
    "#dfff56",
    m.x + 4,
    m.y + 1,
    m.z,
  );
  const cable = mesh(
    new T.CylinderGeometry(0.035, 0.035, 1, 6),
    save.tint,
    0,
    0,
    0,
  );
  const threat = threats(scene, world);
  const ghosts = Array.from({ length: 3 }, (_, i) => {
    const group = add(new T.Group());
    const mat = new T.MeshBasicMaterial({
      color: [save.tint, "#b587ff", "#90ffc1"][i],
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    for (const [x, y, h, r] of [
      [0, 1.67, 0.05, 0.17],
      [0, 1.15, 0.43, 0.21],
      [-0.28, 1.13, 0.48, 0.08],
      [0.28, 1.13, 0.48, 0.08],
      [-0.12, 0.46, 0.58, 0.105],
      [0.12, 0.46, 0.58, 0.105],
    ]) {
      const part = new T.Mesh(new T.CapsuleGeometry(r, h), mat);
      part.position.set(x, y, 0);
      group.add(part);
    }
    return group;
  });
  function dispose() {
    const materials = new Set<T.Material>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
        o.geometry.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
        for (const m of [o.material].flat()) materials.add(m);
      }
    });
    materials.forEach((m) => {
      for (const value of Object.values(m))
        if (value instanceof T.Texture) value.dispose();
      m.dispose();
    });
  }
  return {
    scene,
    animate,
    boxes,
    gates,
    roofs,
    rings,
    hooks,
    plates,
    airStep,
    marker,
    memory,
    cable,
    threat,
    ghosts,
    dispose,
  };
}
