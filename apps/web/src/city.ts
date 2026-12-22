import * as T from "three";

function random(seed: number) {
  let x = seed | 0;
  return () =>
    ((x = (Math.imul(1664525, x) + 1013904223) | 0) >>> 0) / 4294967296;
}
function painted(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function deck(kind: number) {
  const cyan = kind === 2 || kind === 3;
  const signal = cyan ? "#10faff" : "#ff5b0a";
  const rng = random(43);
  return painted(512, 1024, (c) => {
    c.fillStyle = "#0f1722";
    c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 8; j++) {
        let x = i * 128,
          y = j * 128;
        c.fillStyle = "#48546a";
        c.fillRect(x + 1, y + 1, 126, 126);
        c.fillStyle = rng() < 0.5 ? "#232d3d" : "#202938";
        c.fillRect(x + 1, y + 2, 125, 125);
        for (let a of [6, 121])
          for (let b of [6, 121]) {
            c.fillStyle = "#111924";
            c.fillRect(x + a, y + b, 3, 3);
          }
      }
    for (let x of [14, 476]) {
      c.fillStyle = "#080e18";
      c.fillRect(x - 5, 0, 32, 1024);
      for (let y = 0; y < 1024; y += 6) {
        c.fillStyle = "#364453";
        c.fillRect(x - 3, y, 28, 3);
      }
    }
    for (let x of [50, 458]) {
      c.shadowColor = signal;
      c.shadowBlur = 20;
      c.fillStyle = signal;
      c.fillRect(x, 0, 4, 1024);
      c.shadowBlur = 0;
      for (let y = 0; y < 1024; y += 32) c.fillRect(x - 5, y, 14, 3);
    }
    c.fillStyle = signal;
    c.fillRect(0, 4, 512, 28);
    c.fillRect(64, 148, 384, 6);
    c.font = "bold 30px monospace";
    c.fillText("JUMP", 220, 194);
    c.fillRect(0, 1008, 512, 12);
    for (let i = 0; i < 512; i += 24) {
      c.fillStyle = "#101720";
      c.beginPath();
      c.moveTo(i, 4);
      c.lineTo(i + 9, 4);
      c.lineTo(i, 16);
      c.lineTo(i - 9, 16);
      c.fill();
    }
    c.strokeStyle = signal;
    c.lineWidth = 16;
    for (let y of [87, 132, 806, 851]) {
      c.beginPath();
      c.moveTo(194, y + 33);
      c.lineTo(256, y);
      c.lineTo(318, y + 33);
      c.stroke();
    }
    c.fillStyle = "#dbeaff";
    c.font = "bold 12px monospace";
    c.fillText("RR   //   00", 68, 65);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 22000; i++) {
      let x = rng() * 512,
        y = rng() * 1024;
      c.globalAlpha = rng() * 0.12;
      c.fillStyle = x < 95 ? "#ff620b" : x > 340 ? "#00caff" : "#85a2bd";
      c.fillRect(x, y, 1 + rng() * 9, 1);
    }
    c.globalAlpha = 1;
    const glow = c.createLinearGradient(0, 0, 512, 0);
    glow.addColorStop(0, "#ff49002c");
    glow.addColorStop(0.25, "#0000");
    glow.addColorStop(0.77, "#0000");
    glow.addColorStop(0.93, "#27afff30");
    glow.addColorStop(1, "#0000");
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 1024);
  });
}
const maps = new Map<number, T.CanvasTexture>();
export function roof(
  w: number,
  h: number,
  d: number,
  kind: number,
): T.Object3D {
  if (!maps.has(kind)) maps.set(kind, deck(kind));
  const geo = new T.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv!;
  // Map the side faces to the maintenance stripe and grille on the same atlas.
  for (let i = 0; i < uv.count; i++)
    if (i < 8 || i >= 12) {
      uv.setXY(i, uv.getY(i) * 0.137, uv.getX(i));
    }
  geo.clearGroups();
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map: maps.get(kind)! }));
}

const skies = ["#476489", "#d6c7b3", "#9f402a", "#257065", "#493872"];
const lights = ["#28deff", "#ffb95a", "#ff5919", "#aaff37", "#ad7bff"];
const labels = ["夜行", "天空", "火力", "生命", "無限"];
export function city(scene: T.Scene, world: number, seed: number) {
  const rng = random(seed + 143);
  const accent = lights[world]!;
  const fog = new T.FogExp2(skies[world]!, 0.0068);
  scene.fog = fog;
  scene.background = fog.color;
  const phase = { value: 0 };
  const decay = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      uniforms: { tint: { value: fog.color }, phase, decay },
      defines: { DISTRICT: world },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v;
   void main(){v=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w;}`,
      fragmentShader: `varying vec3 v;
   uniform vec3 tint;
   uniform float phase;
   uniform float decay;
   void main(){
    vec3 dir=normalize(v);
    vec3 col=mix(tint,vec3(.005,.008,.034),smoothstep(.0,.72,abs(dir.y)));
    float r=length(dir-normalize(vec3(.54,.42,-1.)));
    vec3 hot=mix(vec3(1.,.17,.035),vec3(.025,.55,1.),phase);
    col+=hot*.12/(.16+r*2.);
    col=mix(col,vec3(.035,.021,.078),1.-smoothstep(.153,.156,r));
    col+=hot*(.0025/(abs(r-.156)+.001)+.0004/(abs(r-.182)+.0004));
    #if DISTRICT == 1
    col=mix(tint,vec3(.16,.43,.72),smoothstep(.0,.85,dir.y));
    col+=vec3(1.,.74,.32)*(.025/(.02+r)+1.-smoothstep(.103,.107,r));
    #elif DISTRICT == 2
    col=mix(tint,vec3(.016,.004,.009),smoothstep(0.,.58,dir.y));
    col+=vec3(.67,.063,.002)*smoothstep(.0,.42,-dir.y);
    #elif DISTRICT == 3
    col=mix(tint,vec3(.008,.034,.12),smoothstep(.0,.8,dir.y));
    col+=vec3(.08,.46,.19)*pow(abs(sin(dir.x*8.+sin(dir.z*5.)+dir.y*2.)),6.)*smoothstep(.08,.6,dir.y);
    #elif DISTRICT == 4
    vec3 stars=floor(dir*360.);
    col+=step(.997,fract(sin(dot(stars,vec3(14.,37.,27.)))*9745.))*smoothstep(.0,.28,dir.y);
    #endif
    if(decay>0.){
      float crack=abs(fract(5.*dir.x+dir.y*.8+.06*sin(dir.y*24.)+.013*sin(dir.y*119.))-.5);
      col+=vec3(1.,.045,.09)*decay*.005/(crack+.003);
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const facade = painted(256, 1024, (c) => {
    c.fillStyle = world === 1 ? "#dee5ed" : "#080f1c";
    c.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 80; j++) {
        const x = i * 16,
          y = j * 13;
        c.fillStyle =
          world === 1 ? "#a4b3bf" : rng() < 0.5 ? "#192739" : "#101c2b";
        c.fillRect(x, y, 14, 11);
        if (rng() < 0.28) {
          c.globalAlpha = 0.18 + rng() * 0.8;
          c.fillStyle =
            rng() < 0.6 ? "#aff3ff" : rng() < 0.55 ? "#ffb070" : accent;
          c.fillRect(x + 1, y + 2, 12, rng() < 0.4 ? 2 : 6);
          c.globalAlpha = 1;
        }
      }
    for (let i = 0; i < 256; i += 64) {
      c.fillStyle = "#071222";
      c.fillRect(i, 0, 5, 1024);
    }
    for (let j = 0; j < 1024; j += 156) {
      c.fillStyle = "#0a1421";
      c.fillRect(0, j, 256, 12);
      c.fillStyle = "#314055";
      c.fillRect(0, j, 256, 2);
    }
  });
  const block = new T.BoxGeometry();
  const matrix = new T.Matrix4();
  type Part = [number, number, number, number, number, number, string];
  const shell: Part[] = [],
    detail: Part[] = [],
    lamps: Part[] = [];
  function batch(
    parts: Part[],
    map: T.Texture | null = null,
    geometry: T.BufferGeometry = block,
  ) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({ map }),
      parts.length,
    );
    parts.forEach(([x, y, z, w, h, d, col], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, new T.Color(col));
    });
    scene.add(mesh);
    return mesh;
  }
  const boards = [accent, "#ff4810"].map(
    (color, i) =>
      new T.MeshBasicMaterial({
        map: painted(256, 768, (c) => {
          c.fillStyle = "#080c17";
          c.fillRect(0, 0, 256, 768);
          c.strokeStyle = c.fillStyle = color;
          c.lineWidth = 6;
          c.strokeRect(12, 12, 232, 744);
          c.textAlign = "center";
          c.font = "bold 32px monospace";
          c.fillText(i ? "VANTA" : "ROOT", 128, 75);
          c.shadowColor = color;
          c.shadowBlur = 18;
          c.font = "bold 185px sans-serif";
          Array.from(i ? labels[world]! : "記憶").forEach((s, j) =>
            c.fillText(s, 128, 315 + j * 215),
          );
          c.shadowBlur = 0;
          for (let j = 0; j < 36; j++)
            c.fillRect(40 + j * 5, 635, rng() * 4, 62);
          c.fillStyle = "#0004";
          for (let y = 0; y < 768; y += 4) c.fillRect(0, y, 256, 1);
        }),
        side: T.DoubleSide,
      }),
  );
  const billboard = new T.PlaneGeometry(1, 3);
  for (const side of [-1, 1])
    for (let row = 0; row < 6; row++) {
      for (let z = 60; z > -450; z -= 23 + row * 4) {
        const w = 12 + rng() * 9 + row * 2,
          d = 14 + rng() * 7 + row * 3;
        const x = (18 + row * 31 + w / 2 + rng() * 8) * side;
        const top = row === 0 ? -17 + rng() * 37 : rng() * (42 + row * 15) - 8;
        const h = world === 1 ? 12 + rng() * 35 : top + 105;
        if (world === 4) {
          if (row === 0 || rng() > 0.57) continue;
          for (let j = 0; j < 5; j++)
            shell.push([
              x + 6 * rng(),
              top - 17 * j,
              z,
              w * (0.5 + rng() * 0.4),
              4 + 10 * rng(),
              d,
              "#7952a4",
            ]);
          continue;
        }
        shell.push([
          x,
          top - h / 2,
          z,
          w,
          h,
          d,
          world === 2 ? "#e68451" : world === 3 ? "#69d7b1" : "#ffffff",
        ]);
        const ink = world === 1 ? "#ccd5e3" : "#0b1320";
        detail.push([x, top + 0.6, z, w + 0.3, 1.25, d + 0.3, ink]);
        const tiers = world === 2 ? 4 : 2;
        for (let k = 0; k < tiers; k++)
          detail.push([
            x,
            top + 2 + k * 2,
            z,
            w * (0.78 - 0.14 * k),
            2.1,
            d * 0.69,
            ink,
          ]);
        if (row > 3) continue;
        const edge = x - (side * w) / 2;
        const neon = rng() < 0.57 ? accent : "#ff4913";
        lamps.push(
          [x, top, z + d / 2 + 0.05, w, 0.2, 0.12, neon],
          [edge, top - 8, z + d / 2, 0.18, 16, 0.25, neon],
        );
        const pole = 6 + 12 * rng();
        detail.push([x, top + pole / 2, z, 0.36, pole, 0.36, ink]);
        lamps.push([x, top + pole, z, 0.46, 0.45, 0.46, "#ff183c"]);
        if (world === 0 && (row === 0 || rng() < 0.32)) {
          const b = new T.Mesh(billboard, boards[rng() < 0.5 ? 0 : 1]!);
          b.position.set(edge - side * 0.5, top - 10, z);
          b.rotation.y = -side * 1.27;
          b.scale.setScalar(6 + rng() * 4);
          scene.add(b);
        }
        if (world === 3)
          for (let j = 0; j < 16; j++) {
            const len = 4 + rng() * 24;
            detail.push([
              edge - side * rng(),
              top - len / 2,
              z + rng() * d - d / 2,
              0.38,
              len,
              0.63,
              rng() < 0.2 ? accent : "#194e30",
            ]);
          }
      }
    }
  for (let i = 0; i < 22; i++) {
    const x = (rng() - 0.5) * 230,
      h = 120 + rng() * 110;
    shell.push([x, h / 2 - 97, -355 - rng() * 70, 19, h, 22, "#ffffff"]);
  }
  for (let i = 0; world === 0 && i < 6; i++) {
    const z = -41 - i * 53,
      y = i % 2 === 0 ? -16 : 28;
    detail.push([0, y, z, 176, 1.5, 5, "#0c1523"]);
    lamps.push([0, y + 0.48, z + 2.55, 176, 0.16, 0.1, accent]);
    for (let j = -85; j < 85; j += 5)
      detail.push([j, y, z, 0.5, 2, 5.4, "#1d2b3a"]);
  }
  // Keep scenic structures outside the playable corridor. Repeated silhouettes
  // share geometry and draw calls across the entire length of each route.
  const rings: Part[] = [],
    shafts: Part[] = [],
    crowns: Part[] = [],
    moving: Part[] = [];
  for (let i = 0; i < 7 && world !== 0; i++) {
    const z = -43 - i * 45;
    if (world === 1) {
      rings.push(
        [0, 22, z, 18, 18, 18, "#ffe2ae"],
        [0, 22, z, 19, 19, 19, "#ac7523"],
      );
      for (const s of [-1, 1]) {
        const x = 16 * s;
        for (let j = 0; j < 6; j++) {
          const height = 16 + j * 4;
          detail.push([
            x + s * j * 3.5,
            height * 0.5 - 8,
            z,
            3.4,
            height,
            8,
            "#ebeff3",
          ]);
          lamps.push([
            x + s * j * 3.5,
            height - 8,
            z,
            3.45,
            0.55,
            8.1,
            "#dc922a",
          ]);
        }
        detail.push(
          [x, 13, z, 4, 42, 4, "#ffffff"],
          [x, 35, z, 5, 2, 5, "#c89860"],
        );
        lamps.push([x, 14, z + 2.05, 0.65, 40, 0.1, "#f5b94b"]);
      }
    } else if (world === 2) {
      for (const s of [-1, 1]) {
        const x = s * 16;
        shafts.push(
          [x, 2, z, 4, 66, 4, "#160e12"],
          [x, 36, z, 3, 4, 3, "#ff6c00"],
        );
        for (let j = 0; j < 11; j++) {
          shafts.push([
            x,
            32 - j * 5,
            z,
            4.23,
            0.6,
            4.23,
            j % 3 === 0 ? "#ff5712" : "#56312c",
          ]);
        }
        for (let j = 0; j < 5; j++) {
          const k = z - j * 6;
          shafts.push([x, 1, k, 1.4, 57, 1.4, "#311f23"]);
          moving.push(
            [x, 0, k, 1.65, 22, 1.65, "#a64621"],
            [x, -10, k, 1.86, 1.1, 1.86, "#ffae21"],
          );
        }
      }
      rings.push([0, 3, z, 17, 17, 17, "#ff6710"]);
      detail.push([0, 22, z, 53, 8, 5, "#21171e"]);
      for (let j = -11; j <= 11; j++)
        lamps.push([
          2 * j,
          22,
          z + 2.54,
          1.2,
          5,
          0.1,
          j % 2 ? "#ff4411" : "#ffa02e",
        ]);
    } else if (world === 3) {
      for (const s of [-1, 1]) {
        const x = s * 17,
          y = 12 + rng() * 12;
        shafts.push([x, y / 2 - 14, z, 2.7, 28 + y, 2.7, "#122d2c"]);
        for (let j = 0; j < 55; j++) {
          const a = j * 2.4,
            r = Math.sqrt(rng()) * 12;
          const bx = x + r * Math.sin(a),
            bz = z + r * Math.cos(a);
          const by = y + Math.max(0, 9 - r * 0.6) + rng() * 4;
          crowns.push([
            bx,
            by,
            bz,
            4 + rng() * 3,
            2 + rng() * 3,
            5,
            ["#145542", "#2ca955", "#0f7960", "#0a433e"][j % 4],
          ]);
          const drop = Math.min(by - 8, rng() * 21);
          detail.push([bx, by - drop / 2, bz, 0.08, drop, 0.09, "#368c56"]);
          lamps.push([
            bx,
            by - drop,
            bz,
            0.21,
            0.45,
            0.21,
            j % 2 ? "#c1ff35" : "#30eaba",
          ]);
        }
        for (let j = 0; j < 13; j++) {
          const oy = 11 - j * 2;
          crowns.push([
            x - s * 2.3,
            oy,
            z,
            2,
            0.45,
            1.8,
            j % 2 ? "#84ff87" : "#44d6c9",
          ]);
        }
      }
    } else if (world === 4) {
      const s = i % 2 ? 1 : -1;
      crowns.push([s * 34, 18, z, 14, 14, 14, "#100d21"]);
      rings.push(
        [s * 34, 18, z, 15, 15, 15, "#a15afa"],
        [s * 34, 18, z, 18, 18, 18, "#ded3ff"],
      );
      for (let j = 0; j < 55; j++) {
        const x = (j % 2 ? 1 : -1) * (16 + rng() * 50),
          y = rng() * 90 - 45;
        const d = 0.5 + rng() * 4;
        detail.push([x, y, z + 20 * rng(), d, 1.8 * d, d, "#110b25"]);
        lamps.push([x, y, z, 0.12, d * 2, 0.12, "#aa58f6"]);
      }
    }
  }
  if (rings.length) batch(rings, null, new T.TorusGeometry(1, 0.012, 5, 96));
  if (shafts.length) batch(shafts, null, new T.CylinderGeometry(1, 1, 1, 14));
  if (crowns.length)
    batch(crowns, null, new T.IcosahedronGeometry(1, world === 4 ? 2 : 0));
  const presses = moving.length
    ? batch(moving, null, new T.CylinderGeometry(1, 1, 1, 12))
    : null;
  if (world === 2) {
    const melt = painted(256, 256, (c) => {
      c.fillStyle = "#c53206";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3200; i++) {
        c.fillStyle = rng() < 0.4 ? "#ffb900" : "#ff6609";
        c.fillRect(rng() * 256, rng() * 256, 3 + rng() * 18, 1);
      }
    });
    melt.wrapS = melt.wrapT = T.RepeatWrapping;
    melt.repeat.set(10, 20);
    const pool = new T.Mesh(
      new T.PlaneGeometry(260, 520),
      new T.MeshBasicMaterial({ map: melt }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -20, -170);
    scene.add(pool);
  }
  const towers = batch(shell, facade);
  batch(detail);
  const neon = batch(lamps);
  const cars = new T.InstancedMesh(block, new T.MeshBasicMaterial(), 72);
  cars.visible = world === 0 || world === 1;
  scene.add(cars);
  const lanes = Array.from({ length: 72 }, (_, i) => {
    cars.setColorAt(i, new T.Color(i % 2 ? "#ff4312" : "#a8faff"));
    return [rng() * 180, rng() * 21 + 12, -rng() * 340] as const;
  });
  const drops: number[] = [];
  for (let i = 0; i < 2200; i++) {
    const x = rng() * 62 - 31,
      y = rng() * 34 - 17,
      z = rng() * 62 - 31;
    drops.push(x, y, z, x + 0.034, y - 0.39, z);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const clock = { value: 0 };
  const rain = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock, tint: { value: new T.Color(accent) } },
      defines: { DISTRICT: world },
      vertexShader: `uniform float clock;
  void main(){
    vec3 p=position;
    float offset=float(gl_VertexID%2)*.39;
    #if DISTRICT == 0
      p.y=mod(p.y+offset-clock*18.,34.)-17.-offset;
    #else
      p.y=mod(p.y+offset+clock*2.,34.)-17.-offset*.22;
      p.x+=sin(clock+p.z)*.75;
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
      fragmentShader: `uniform vec3 tint;
  void main(){
    gl_FragColor=vec4(tint,.21);
    #include <colorspace_fragment>
  }`,
    }),
  );
  scene.add(rain);
  const normal = new T.Color(skies[world]!),
    alt = new T.Color("#613fa2");
  const errorColor = new T.Color("#ce203d");
  const debris = new T.InstancedMesh(block, new T.MeshBasicMaterial(), 260);
  debris.frustumCulled = false;
  scene.add(debris);
  const fragments = Array.from({ length: debris.count }, (_, i) => {
    debris.setColorAt(i, new T.Color(i % 4 ? "#101729" : "#ff264a"));
    return [
      (i % 2 ? 1 : -1) * (9 + rng() * 15),
      rng() * 49,
      rng() * 95,
      0.15 + rng() * 1.4,
    ];
  });
  const stretch = new T.Vector3();
  let torn = false;
  return (
    timeSeconds: number,
    fracture: boolean,
    playerZ: number,
    collapse = 0,
  ) => {
    const t = timeSeconds;
    decay.value = T.MathUtils.clamp(collapse, 0, 1);
    const amount = decay.value;
    fog.color.copy(fracture ? alt : normal).lerp(errorColor, amount * 0.75);
    debris.visible = amount > 0;
    if (debris.visible) {
      fragments.forEach(([x, y, z, d], i) => {
        matrix
          .makeRotationZ(i + t)
          .scale(stretch.set(amount * d, amount * d * 0.75, amount * d * 2));
        matrix.setPosition(
          x + Math.sin(i + t) * 4,
          ((y + t * 13) % 49) - 23,
          playerZ - z,
        );
        debris.setMatrixAt(i, matrix);
      });
      debris.instanceMatrix.needsUpdate = true;
    }
    if (torn || amount > 0) {
      shell.forEach(([x, y, z, w, h, d], i) => {
        const lift = amount * amount * (10 + 10 * Math.sin(i));
        towers.setMatrixAt(
          i,
          matrix
            .makeScale(w, h, d)
            .setPosition(x + lift * 0.25 * Math.sign(x), y + lift, z),
        );
      });
      towers.instanceMatrix.needsUpdate = true;
      torn = amount > 0;
    }
    if (presses) {
      moving.forEach(([x, y, z, w, h, d], i) =>
        presses.setMatrixAt(
          i,
          matrix
            .makeScale(w, h, d)
            .setPosition(x, y + 8 * Math.sin(t * 1.4 + Math.floor(i / 2)), z),
        ),
      );
      presses.instanceMatrix.needsUpdate = true;
    }
    phase.value = fracture ? 1 : 0;
    neon.material.color.set(fracture ? "#77aaff" : "#ffffff");
    boards[0]!.color.setScalar(0.93 + 0.07 * Math.sin(t * 11));
    clock.value = t;
    rain.position.z = playerZ;
    lanes.forEach(([x, y, z], i) =>
      cars.setMatrixAt(
        i,
        matrix
          .makeScale(2.5, 0.125, 0.28)
          .setPosition((((x + t * 17) % 180) - 90) * (i % 2 ? -1 : 1), y, z),
      ),
    );
    cars.instanceMatrix.needsUpdate = true;
  };
}
