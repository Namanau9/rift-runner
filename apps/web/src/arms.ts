import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The hands live on the camera and share its projection. Reserve the closest
// sliver of depth for the suit so the fingers still occlude each other at walls.
function foreground(m: T.MeshBasicMaterial) {
  m.fog = false;
  m.toneMapped = false;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
 #include <project_vertex>
 gl_Position.z=gl_Position.w*(-0.999+clamp(-mvPosition.z,0.,1.)*.015);
 `,
    );
  };
  return m;
}
export function arms(camera: T.PerspectiveCamera) {
  const rig = new T.Group();
  rig.visible = false;
  camera.add(rig);
  const steel = 0x526479,
    carbon = 0x141b27,
    ceramic = 0xc6d1d6,
    rubber = 0x090f17;
  const plating = foreground(new T.MeshBasicMaterial({ vertexColors: true }));
  const led = foreground(new T.MeshBasicMaterial({ color: 0xff570d }));
  const hands = [-1, 1].map((side) => {
    const hand = new T.Group();
    rig.add(hand);
    const pieces: T.BufferGeometry[] = [],
      lamps: T.BufferGeometry[] = [];
    // Both gloves use one mirrored, bevelled assembly. Bake directional lighting
    // into vertex colours so the view model needs no scene lighting or shadows.
    function panel(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      const g = new RoundedBoxGeometry(
        w,
        h,
        d,
        1,
        Math.min(0.012, w * 0.2, h * 0.2, d * 0.2),
      );
      g.rotateX(rx);
      g.rotateY(ry);
      g.rotateZ(rz);
      g.translate(x, y, z);
      if (color === 0) {
        lamps.push(g);
        return;
      }
      const normal = g.getAttribute("normal");
      const tint = new T.Color(color),
        rgb = [];
      for (let i = 0; i < normal.count; i++) {
        const light =
          0.31 +
          0.67 *
            Math.max(
              0,
              0.67 * normal.getY(i) +
                0.58 * normal.getZ(i) -
                0.4 * normal.getX(i),
            );
        rgb.push(tint.r * light, tint.g * light, tint.b * light);
      }
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      pieces.push(g);
    }
    // Forearm, nested armour plates and flexible cuff
    panel(0.028, -0.044, 0.075, 0.156, 0.149, 0.24, carbon, 0.34, 0.24);
    for (let i = 0; i < 4; i++) {
      panel(
        0.012 + i * 0.009,
        -0.016 - i * 0.012,
        0.025 + i * 0.034,
        0.18,
        0.166,
        0.027,
        i === 1 ? ceramic : steel,
        0.34,
        0.24,
      );
      panel(
        0.014 + i * 0.009,
        -0.016 - i * 0.012,
        0.014 + i * 0.034,
        0.172,
        0.16,
        0.017,
        rubber,
        0.34,
        0.24,
      );
    }
    panel(0.006, -0.008, -0.038, 0.145, 0.125, 0.09, rubber, 0.2, 0.14);
    panel(0.006, 0.014, -0.021, 0.162, 0.13, 0.03, 0, 0.2, 0.14);
    panel(0.074, -0.138, 0.238, 0.146, 0.144, 0.215, carbon, 0.62, 0.27);
    // Metacarpals, knuckle guards, individual flexed fingers, and opposing thumb
    panel(-0.018, 0.006, -0.126, 0.162, 0.106, 0.159, carbon, 0.14, 0.23);
    panel(-0.015, 0.052, -0.11, 0.144, 0.045, 0.118, steel, 0.14, 0.23);
    panel(-0.02, 0.074, -0.116, 0.087, 0.012, 0.074, carbon, 0.14, 0.23);
    for (let i = 0; i < 3; i++)
      panel(
        -0.037 + i * 0.015,
        0.082,
        -0.115,
        0.006,
        0.005,
        0.045,
        0,
        0.14,
        0.23,
      );
    for (let i = 0; i < 4; i++) {
      const x = -0.102 + i * 0.038;
      const z = -0.193 + (i === 3 ? 0.022 : 0) - (i === 1 ? 0.012 : 0);
      panel(x, 0.012, z, 0.038, 0.086, 0.075, rubber, -0.26, 0.16);
      panel(
        x,
        0.048,
        z + 0.009,
        0.034,
        0.035,
        0.05,
        i === 0 ? ceramic : steel,
        -0.22,
        0.16,
      );
      panel(
        x - 0.008,
        -0.023,
        z - 0.036,
        0.035,
        0.072,
        0.041,
        carbon,
        -0.38,
        0.13,
      );
      panel(
        x - 0.009,
        -0.057,
        z - 0.015,
        0.033,
        0.038,
        0.066,
        rubber,
        -0.27,
        0.14,
      );
    }
    panel(-0.106, -0.012, -0.109, 0.064, 0.065, 0.111, carbon, 0.18, 0.59);
    panel(-0.127, -0.004, -0.159, 0.054, 0.052, 0.069, steel, -0.27, 0.1);
    if (side === 1) {
      // Twin guide rails straddle a telescoping line launcher.
      panel(-0.016, 0.103, -0.147, 0.115, 0.058, 0.236, rubber, 0.08, 0.1);
      for (const x of [-0.062, 0.03]) {
        panel(x, 0.118, -0.14, 0.037, 0.047, 0.221, steel, 0.08, 0.1);
        panel(x, 0.143, -0.14, 0.013, 0.006, 0.19, 0, 0.08, 0.1);
      }
      panel(-0.003, 0.104, -0.029, 0.086, 0.033, 0.008, ceramic);
      panel(-0.003, 0.104, -0.023, 0.056, 0.015, 0.006, 0);
    } else {
      panel(0.001, 0.095, 0.036, 0.202, 0.102, 0.043, rubber, -0.5);
      panel(0.001, 0.101, 0.05, 0.195, 0.096, 0.027, steel, -0.5);
      for (const x of [-0.092, 0.094])
        panel(x, 0.11, 0.066, 0.008, 0.061, 0.007, 0, -0.5);
    }
    for (const batch of [pieces, lamps]) {
      const mesh = new T.Mesh(
        mergeGeometries(batch),
        batch === pieces ? plating : led,
      );
      mesh.renderOrder = 50;
      hand.add(mesh);
      batch.forEach((g) => g.dispose());
    }
    hand.scale.x = side;
    return hand;
  });
  const slide = new T.Group();
  hands[1].add(slide);
  const nozzle = new T.Mesh(
    new T.CylinderGeometry(0.024, 0.024, 0.17, 10),
    led,
  );
  nozzle.rotation.x = Math.PI / 2;
  nozzle.renderOrder = 50;
  slide.add(nozzle);
  const tip = new T.Object3D();
  tip.name = "launcherTip";
  tip.position.z = -0.085;
  slide.add(tip);
  const face = document.createElement("canvas");
  face.width = 256;
  face.height = 112;
  const ctx = face.getContext("2d")!;
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  const display = new T.Mesh(
    new T.PlaneGeometry(0.168, 0.077),
    foreground(new T.MeshBasicMaterial({ map })),
  );
  // Undo the left glove reflection for readable digits.
  display.scale.x = -1;
  display.rotation.x = -0.5;
  display.position.set(0.001, 0.11, 0.066);
  display.renderOrder = 51;
  hands[0].add(display);
  let last = "",
    previous = 0,
    stride = 0,
    extension = 0;
  return (
    time: number,
    left: number,
    speed: number,
    grapple: boolean,
    fracture: boolean,
    visible: boolean,
  ) => {
    rig.visible = visible;
    if (!visible) {
      previous = time;
      extension = 0;
      return;
    }
    const dt = Math.min(0.08, Math.max(0, time - previous));
    previous = time;
    const pace = Math.min(speed / 15, 1);
    stride += dt * (6 + pace * 6);
    extension += ((grapple ? 1 : 0) - extension) * Math.min(1, dt * 18);
    slide.position.set(-0.025, 0.117, -0.201 - extension * 0.096);
    led.color.setHex(fracture ? 0x00f5ff : 0xff570d);
    const vertical = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
    const aspect = camera.aspect;
    rig.scale.set(vertical * Math.min(1, aspect), vertical, 1);
    hands.forEach((hand, i) => {
      const side = i === 0 ? -1 : 1;
      const swing = side * Math.sin(stride) * pace;
      const reach = i === 1 ? extension : 0;
      const spread = Math.min(1.9, Math.max(1, aspect));
      hand.position.set(
        side * (spread * (0.292 + 0.014 * swing - 0.095 * reach)),
        -0.41 + 0.025 * swing + 0.005 * Math.sin(time * 2.2) + 0.082 * reach,
        -0.51 - 0.034 * swing - 0.106 * reach,
      );
      hand.rotation.set(
        0.08 + 0.13 * swing + reach * 0.12,
        side * (0.18 + 0.04 * swing),
        -side * (0.12 + 0.08 * swing),
      );
    });
    const seconds = Math.ceil(Math.max(0, left));
    const key = seconds + "-" + fracture;
    if (last === key) return;
    last = key;
    ctx.fillStyle = "#070c14";
    ctx.fillRect(0, 0, 256, 112);
    ctx.fillStyle =
      seconds <= 10 ? "#ff284f" : fracture ? "#00f5ff" : "#ff6118";
    ctx.fillRect(6, 99, 244 * Math.min(1, seconds / 60), 7);
    ctx.font = "bold 76px monospace";
    ctx.textAlign = "center";
    ctx.fillText("00:" + String(seconds).padStart(2, "0"), 128, 81, 238);
    map.needsUpdate = true;
  };
}
