import { memories, chapter, synchronized } from "./story";
import { arms } from "./arms";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { Player } from "./physics";
import { stage, V } from "./stage";
import { keys, look, lock, pad, input } from "./input";
import { save, ui, page, show, persist, tone, audio, restore } from "./state";
import { plans, generate, daily } from "./routes";
import { abilities } from "./abilities";
import { beat } from "./sound";
import { Track } from "./replay";
import { get, set } from "idb-keyval";

let renderer: T.WebGLRenderer, level: ReturnType<typeof stage>, p: Player;
const cam = new T.PerspectiveCamera(80, 1, 0.06, 700),
  up = new V(0, 1, 0);
const hands = arms(cam);
let streak = "",
  streakUntil = 0,
  split = "",
  moves = new Set<string>(),
  splitTimes: number[] = [];
export let dailySeed: number | undefined;
let padUntil = 0;
let dangerText = "",
  t = 0,
  idx = 0,
  mode = "Campaign",
  world = 0,
  gate = 0,
  clock = 0,
  slow = 4,
  threatTime = 0,
  score = 0,
  combo = 0,
  lastGate = 0,
  loop = 1,
  warning = "",
  until = 0,
  acc = 0,
  scale = 1,
  fps = 60,
  anchor: T.Vector3 | null = null,
  track = new Track(),
  echoes: Track[] = [],
  sector = 0;
export const replay = {
  time: 0,
  speed: 1,
  chase: true,
  free: false,
  paused: false,
};
const hud = (id: string, s: string) => {
  const e = document.getElementById(id);
  if (e)
    e.textContent = matchMedia("(pointer:coarse)").matches
      ? s
          .replace("SPACE", "TAP")
          .replace("Q + ", "SHIFT + ")
          .replace("Q   /", "SHIFT   /")
          .replace("C   /", "SLIDE   /")
          .replace("Hold click", "Hold hook")
      : s;
};
function size() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(
    (
      {
        Potato: 0.45,
        Low: 0.65,
        Balanced: 0.85,
        High: 1,
        Ultra: 1.5,
      } as Record<string, number>
    )[save.quality] ?? scale,
  );
  renderer.setSize(innerWidth, innerHeight);
}
function build(plan: string) {
  cam.removeFromParent();
  level?.dispose();
  p?.dispose();
  level = stage(plan, world, world + 382);
  p = new Player(level.boxes);
  level.scene.add(cam);
}
export async function init() {
  await Promise.all([R.init(), restore()]);
  const canvas = document.querySelector("canvas")!;
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    pause();
    show("Context lost");
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());
  window.onresize = size;
  size();
  input(action, pause);
  home();
  renderer.setAnimationLoop(frame);
}
export function home() {
  world = 0;
  build(".");
  echoes = [];
  show("Menu");
  document.exitPointerLock?.();
  size();
}
export function start(index = 0, m = "Campaign", next = false, seed?: number) {
  dailySeed = m === "Daily Rift" ? (seed ?? daily()) : undefined;
  idx = index;
  mode = m;
  world = Math.floor(idx / 5);
  sector = next ? sector + 1 : 0;
  build(
    chapter(mode)?.plan ??
      (mode === "Echo Lab"
        ? "PB."
        : mode === "Daily Rift"
          ? generate(dailySeed!)
          : mode === "Infinite Run"
            ? generate(853 + sector)
            : mode === "Custom"
              ? save.custom
              : plans[idx]),
  );
  echoes = [];
  loop = 1;
  ui.setState({ mode, index: idx });
  reset();
  resume();
  if (!save.reduced)
    renderer.domElement.animate(
      [
        { filter: "brightness(2.8) saturate(0)", transform: "scale(1.16)" },
        { filter: "none", transform: "none" },
      ],
      350,
    );
  if (mode === "Ghost Race")
    get("best" + idx)
      .then((a) => {
        if (a && mode === m && index === idx)
          echoes = [Object.assign(new Track(), a)];
      })
      .catch(() => say("Ghost unavailable"));
}
function reset() {
  streak = split = "";
  padUntil = 0;
  moves.clear();
  splitTimes = [];
  p.reset();
  keys.clear();
  look.yaw = look.pitch = gate = t = combo = lastGate = threatTime = acc = 0;
  slow = 4;
  score = sector * 5000;
  track = new Track();
  level.memory.visible = true;
  level.plates.forEach((o) => {
    if (o) o.material.color.set("#985cff");
  });
  say(
    loop === 1
      ? matchMedia("(pointer:coarse)").matches
        ? "Drag left stick to run • Tap jump at edge"
        : "VANTA  //  Wake up, Runner.   W to run • Space to jump"
      : "Timeline " + loop + "  //  " + echoes.length + " echoes active",
    3,
  );
}
function say(s: string, d = 1.4) {
  warning = s;
  until = t + d;
}
export function pause() {
  if (page() === "Play") {
    show("Paused");
    keys.clear();
    document.exitPointerLock?.();
  }
}
export function resume() {
  audio();
  tone();
  size();
  show("Play");
  lock();
  last = performance.now();
}
export function restart() {
  if (track.count > 1) echoes = [track, ...echoes].slice(0, 3);
  loop++;
  reset();
  tone(220, 0.4, 0.15, "triangle", 40);
  if (page() !== "Play") resume();
}
export const upgrade = () => Math.min(3, Math.floor(save.memories.length / 5));
function skill() {
  return mode === "Daily Rift"
    ? "Phase Dash"
    : (abilities.find((a) => a.name === save.ability)?.name ?? "Phase Dash");
}
export function action(k: string) {
  if (page() !== "Play") return;
  if (k === "Escape") pause();
  if (k === "KeyR") restart();
  if (k === "KeyQ") {
    if (p.shift()) {
      track.event(t, "shift", gate);
      if (!p.grounded) moves.add("Air shift");
      say(p.fracture ? "Fracture reality" : "Base reality");
      tone(
        p.fracture ? 240 : 640,
        0.3,
        0.17,
        "triangle",
        p.fracture ? 990 : 160,
      );
      if (!save.reduced)
        renderer.domElement.animate(
          [{ filter: "invert(.8)" }, { filter: "none" }],
          180,
        );
    } else say("Shift blocked");
  }
  if (k === "KeyE") {
    const name = skill(),
      spec = abilities.find((a) => a.name === name)!;
    const origin = p.pos.toArray();
    const reason = p.ability.use(
      name,
      look.yaw,
      look.pitch,
      level.gates[gate].z,
      level.ghosts,
      mode === "Daily Rift" ? 0 : upgrade(),
    );
    if (reason) {
      say(reason);
      return;
    }
    track.event(
      t,
      "ability",
      gate,
      p.pos.toArray(),
      origin,
      dailySeed ? 0 : upgrade(),
    );
    moves.add(name);
    say(p.ability.label || name);
    if (!save.reduced)
      document
        .querySelector(".hud")
        ?.animate(
          [
            { boxShadow: "inset 0 0 90px " + spec.color },
            { boxShadow: "none" },
          ],
          400,
        );
    tone(200, 0.25, 0.1, "square", 800);
  }
}
function finish() {
  if (chapter(mode) && !save.endings.includes(mode)) save.endings.push(mode);
  if (track.duration < t - 1e-5) track.add(t, p, look.yaw, look.pitch, gate);
  const key =
    mode === "Daily Rift"
      ? "D" + dailySeed
      : mode === "Campaign" || mode === "Ghost Race"
        ? String(idx)
        : "";
  if (key && (!save.best[key] || save.best[key] > t)) {
    save.best[key] = t;
    set("best" + key, track).catch(() =>
      ui.setState({ notice: "Replay storage unavailable" }),
    );
  }
  if (mode === "Time Attack" && t < (save.best["T" + idx] || Infinity)) {
    save.best["T" + idx] = t;
    save.splits[idx] = splitTimes;
  }
  if (mode === "Campaign")
    save.level = Math.max(save.level, Math.min(idx + 1, 24));
  persist();
  tone(540, 0.65, 0.25, "triangle", 1620);
  ui.setState({
    page: "Results",
    time: t,
    score: score + Math.max(0, Math.round((60 - t) * 100)),
  });
  document.exitPointerLock?.();
}
export function runEvents() {
  return track.events
    .filter((e) => ["dash", "shift", "ability", "pad"].includes(e.kind))
    .map((e) => ({
      kind: e.kind === "pad" ? "plate" : e.kind,
      time_ms: Math.round(e.time * 1000),
      ...(e.kind === "ability"
        ? {
            name: skill(),
            upgrade: e.upgrade,
            position: e.point,
            origin: e.origin,
          }
        : {}),
    }));
}
export function samples() {
  const n = Math.max(2, Math.ceil(t * 15));
  return Array.from({ length: n + 1 }, (_, i) =>
    i === n
      ? p.pos.toArray()
      : i === 0
        ? [0, 0, 0]
        : Array.from(track.sample((t * i) / n).slice(1, 4)),
  );
}
export function challenge(
  levelId: number,
  ms: number,
  points: number[][],
  seed?: number,
) {
  const ghost = new Track();
  ghost.data = new Float32Array(points.length * 12);
  points.forEach((point, i) =>
    ghost.data.set([(ms * i) / (points.length - 1) / 1000, ...point], 12 * i),
  );
  ghost.count = points.length;
  start(levelId - 1, seed ? "Daily Rift" : "Challenge", false, seed);
  echoes = [ghost];
}
export function watch() {
  replay.time = 0;
  replay.paused = false;
  replay.free = false;
  keys.clear();
  show("Replay");
}
function fail() {
  if (mode === "Hardcore") {
    show("Deleted");
    document.exitPointerLock?.();
    return;
  }
  show("Rewind");
  replay.time = t;
  tone(550, 0.6, 0.2, "sawtooth", 35);
}
function step(dt: number) {
  const before = t;
  t += dt;
  threatTime += dt * p.ability.threatScale;
  if (t >= 60 && mode !== "Practice") {
    fail();
    return;
  }
  const slowmo = keys.has("Mouse2") && slow > 0;
  if (slowmo) slow -= dt;
  const grounded = p.grounded,
    hook = p.grapple,
    dash = p.cooldown;
  p.step(dt * (slowmo ? 0.4 : 1), keys, look.yaw, look.pitch, anchor);
  if (grounded !== p.grounded) tone(p.grounded ? 98 : 170, 0.13);
  if (hook !== p.grapple) track.event(t, "hook", gate, p.grapple?.toArray());
  if (!hook !== !p.grapple)
    tone(p.grapple ? 900 : 440, 0.14, 0.1, "triangle", 130);
  if (p.sliding) moves.add("Slide");
  if (p.wall) moves.add("Wall run");
  if (p.grapple) moves.add("Swing");
  if (p.cooldown > dash) {
    moves.add("Dash");
    track.event(t, "dash", gate);
  }
  if (p.cooldown > dash) tone(80, 0.22, 0.13, "sawtooth", 330);
  const speed = Math.hypot(p.vel.x, p.vel.z),
    left = mode === "Practice" ? 60 : 60 - t;
  const n = Math.floor(t * 8);
  if (n !== Math.floor(before * 8))
    beat(n, speed, left, world, !!dangerText, p.fracture);
  if (
    p.grounded &&
    speed > 3 &&
    !p.sliding &&
    Math.floor(t * 4) !== Math.floor(before * 4)
  )
    tone(108, 0.07, 0.065, "triangle", 31);
  if (Math.floor(t * 30) > Math.floor(before * 30) || !track.count)
    track.add(t, p, look.yaw, look.pitch, gate);
  if (p.pos.y < -16) {
    fail();
    return;
  }
  const { x, y, z, c } = level.gates[gate],
    pos = p.pos;
  const plate = level.plates[gate];
  const sync = synchronized(mode, gate);
  const occupying = plate && pos.distanceTo(plate.position) < 1.9;
  if (plate) {
    const onPad = echoes.some(
      (tr, i) =>
        t <= tr.duration &&
        new V()
          .fromArray(tr.sample(t), 1)
          .add(p.ability.echoOffset(i))
          .distanceTo(plate.position) < 1.9,
    );
    if (onPad || (!sync && occupying)) {
      if (plate.material.color.getHex() !== 0x00ff88) {
        track.event(t, "pad", gate);
        tone(720);
        if (onPad) moves.add("Echo link");
      }
      padUntil = sync ? t + 1.6 : Infinity;
    }
    plate.material.color.set(t <= padUntil ? "#00ff88" : "#985cff");
  }
  if (level.memory.visible && pos.distanceTo(level.memory.position) < 2) {
    level.memory.visible = false;
    track.event(t, "memory", gate);
    score += 750;
    say("VANTA  //  " + memories[idx], 4);
    tone(1000);
    if (mode === "Campaign" && !save.memories.includes(idx)) {
      save.memories.push(idx);
      persist();
    }
  }
  const danger = level.threat.update(
    idx,
    mode,
    sector,
    threatTime,
    level.gates,
    gate,
    p,
    level.ghosts,
  );
  if (danger.hit) {
    fail();
    return;
  }
  dangerText = danger.text;
  if (sync)
    dangerText =
      padUntil >= t
        ? "Echo linked • pass gate now"
        : occupying
          ? "Hold 3 seconds, then restart • R"
          : "Record the left pad, then race your echo";

  if (danger.blocked) return;
  if (
    Math.abs(pos.z - z) < 1.6 &&
    Math.abs(pos.x - x) < 3.5 &&
    pos.y > y - 0.6 &&
    pos.y < y + 6
  ) {
    if (c === "B" && !p.fracture) {
      say("Q   //   Shift to fracture");
      return;
    }
    if (plate && plate.material.color.getHex() !== 0x00ff88) {
      say(
        sync
          ? "An echo must hold the violet pad"
          : "Activate violet pad to the left",
      );
      return;
    }
    track.event(t, "gate", gate);
    splitTimes.push(+t.toFixed(2));
    const previous = save.splits[idx]?.[gate];
    split =
      mode === "Time Attack"
        ? "Split " +
          t.toFixed(2) +
          (previous
            ? "   " + (t > previous ? "+" : "") + (t - previous).toFixed(2)
            : "")
        : "";
    gate++;
    padUntil = 0;
    combo = t - lastGate < 3.5 ? combo + 1 : 1;
    lastGate = t;
    const bonus = 100 * combo + Math.floor(speed * 10) + moves.size * 150;
    score += bonus;
    const rank = ["D", "C", "B", "A", "S", "SS", "SSS", "X"][
      Math.min(7, combo - 1 + moves.size)
    ];
    streak =
      rank +
      "  /  " +
      ([...moves].join(" + ") || "Gate " + gate) +
      "   +" +
      bonus;
    streakUntil = t + 1.3;
    moves.clear();
    tone(450 + gate * 48, 0.26, 0.14, "triangle");
    if (gate === level.gates.length) {
      finish();
      return;
    }
    until = 0;
  }
}
let last = performance.now(),
  adjust = 0;
function frame(now: number) {
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  clock += dt;
  fps += 0.05 * (1 / Math.max(0.005, dt) - fps);
  if (clock > adjust && save.quality === "Auto") {
    adjust = clock + 3;
    scale = Math.max(
      0.5,
      Math.min(1, scale + (fps < 43 ? -0.15 : fps > 57 ? 0.05 : 0)),
    );
    size();
  }
  const menu = ![
    "Play",
    "Results",
    "Paused",
    "Replay",
    "Rewind",
    "Deleted",
  ].includes(page());
  const { scene, animate, roofs, rings, hooks, threat, ghosts, cable, memory } =
    level;
  let fracture = p.fracture;
  if (menu) {
    cam.position.set(0, 2, 0);
    cam.rotation.set(
      0.13 + (save.reduced ? 0 : -look.y * 0.06),
      -0.38 + (save.reduced ? 0 : Math.sin(clock * 0.17) * 0.03 - look.x * 0.1),
      0,
      "YXZ",
    );
    cam.fov = 66;
  } else if (page() === "Play") {
    pad(dt, action);
    const target = cam.getWorldDirection(new V());
    anchor = null;
    let best = 0.83;
    for (const h of hooks) {
      const delta = h.position.clone().sub(p.pos);
      if (delta.length() > 45) continue;
      const dot = delta.normalize().dot(target);
      if (dot > best) {
        anchor = h.position;
        best = dot;
      }
    }
    acc += Math.min(dt, 0.25);
    while (acc >= 1 / 120 && page() === "Play") {
      acc -= 1 / 120;
      step(1 / 120);
    }
    fracture = p.fracture;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    cam.position.copy(p.pos);
    if (!save.reduced && loop === 1 && t < 0.9) {
      const intro = (1 - t / 0.9) ** 3;
      cam.position.y += intro * 4;
      cam.position.z += intro * 5;
    }
    cam.position.y += p.sliding
      ? 0.88
      : 1.62 +
        (save.reduced || !p.grounded
          ? 0
          : Math.sin(t * 15) * Math.min(0.035, speed * 0.003));
    cam.rotation.set(
      look.pitch,
      look.yaw,
      save.reduced ? 0 : p.wall * 0.12,
      "YXZ",
    );
    cam.fov +=
      (save.fov + (save.reduced ? 0 : Math.min(18, speed * 0.65)) - cam.fov) *
      Math.min(1, dt * 8);
    const g = level.gates[gate];
    if (g) {
      document.body.classList.toggle("urgent", mode !== "Practice" && t > 45);
      hud("time", mode === "Practice" ? "∞" : Math.max(0, 60 - t).toFixed(2));
      hud(
        "stats",
        "LOOP " +
          loop +
          "   /   " +
          gate +
          " OF " +
          rings.length +
          "    •    " +
          score +
          " PTS   ×" +
          combo,
      );
      hud("style", t < streakUntil ? streak : split);
      hud("danger", dangerText);
      hud("speed", Math.round(speed * 3.6) + " KM/H");
      hud(
        "phase",
        (fracture ? "FRACTURE" : "BASE") +
          "   /   " +
          (p.cooldown > 0 ? p.cooldown.toFixed(1) : "DASH READY") +
          "   /   E " +
          (p.ability.label ||
            (p.ability.cooldown > 0
              ? p.ability.cooldown.toFixed(1)
              : skill())) +
          " " +
          Math.floor(p.ability.energy) +
          "%" +
          "   /   SLOW " +
          Math.max(0, slow).toFixed(1),
      );
      hud("dot", anchor ? "◇" : "＋");
      const gap = p.pos.z - g.z - (gate ? 13 : 11);
      hud(
        "hint",
        p.grounded && gap < 4.3 && gap > -0.4
          ? g.c === "B" && !fracture
            ? "Q + SPACE   /   Shift and jump"
            : "SPACE   /   Jump now"
          : t < until
            ? warning
            : p.pos.z < g.z - 2
              ? "Turn back • missed gate"
              : g.c === "B" && !fracture
                ? "Q   /   Shift to cyan rooftops"
                : g.c === "P"
                  ? "Touch violet pad on left • echoes can help"
                  : g.c === "S"
                    ? "C   /   Slide under beam"
                    : keys.has("Tab")
                      ? Math.round(fps) +
                        " FPS • " +
                        renderer.info.render.calls +
                        " draws"
                      : (g.x - p.pos.x > 2
                          ? "→ "
                          : g.x - p.pos.x < -2
                            ? "← "
                            : "") +
                        Math.round(p.pos.distanceTo(new V(g.x, g.y, g.z))) +
                        " M   /   " +
                        (g.c === "A" ? "Hold click to grapple" : "Next gate"),
      );
    }
  } else if (page() === "Rewind" || page() === "Replay") {
    const rev = page() === "Rewind";
    replay.time += dt * (rev ? -5 : replay.paused ? 0 : replay.speed);
    if (rev && replay.time <= Math.max(0, t - 0.65 * 5)) {
      restart();
      return;
    }
    if (replay.time > track.duration) replay.time = 0;
    const a = track.sample(replay.time);
    fracture = !!a[6];
    if (!rev && replay.free) {
      cam.rotation.set(look.pitch, look.yaw, 0, "YXZ");
      const speed = dt * (keys.has("ShiftLeft") ? 35 : 10);
      cam.translateX(speed * (+keys.has("KeyD") - +keys.has("KeyA")));
      cam.translateZ(speed * (+keys.has("KeyS") - +keys.has("KeyW")));
      cam.position.y += speed * (+keys.has("Space") - +keys.has("KeyC"));
    } else {
      cam.position.set(a[1], a[2] + (a[11] & 1 ? 0.88 : 1.6), a[3]);
      cam.rotation.set(a[5], a[4], 0, "YXZ");
      if (!rev && replay.chase) {
        cam.position.y += 2;
        cam.translateZ(5);
        cam.rotation.x -= 0.25;
      }
    }
    level.plates.forEach((o, i) =>
      o?.material.color.set(
        track.events.some(
          (e) => e.kind === "pad" && e.gate === i && e.time <= replay.time,
        )
          ? "#00ff88"
          : "#985cff",
      ),
    );
    memory.visible = !track.last(replay.time, "memory");
    const seek = document.querySelector<HTMLInputElement>("#seek");
    if (seek) seek.value = String(replay.time / track.duration);
  }
  animate(
    save.reduced ? 0 : clock,
    fracture,
    cam.position.z,
    menu || save.reduced || mode === "Practice"
      ? 0
      : Math.max(0, ((page() === "Replay" ? replay.time : t) - 45) / 15),
  );
  roofs.forEach(
    (r, i) =>
      (r.visible =
        (!menu || i === 0) && level.boxes[i].kind !== (fracture ? 1 : 2)),
  );
  rings.forEach((r, i) => {
    r.visible =
      !menu && i >= (page() === "Replay" ? track.sample(replay.time)[7] : gate);
    r.rotation.z = clock * 0.7;
    hooks[i].visible = !menu;
    hooks[i].rotation.y = clock;
  });
  if (menu && page() !== "Settings") memory.visible = false;
  memory.rotation.y = clock;
  threat.rig.visible = !menu;
  const movie = page() === "Replay" || page() === "Rewind";
  const point = movie ? track.last(replay.time, "hook")?.point : null;
  const grapple = movie ? (point ? new V().fromArray(point) : null) : p.grapple;
  const showHands = save.hands && page() === "Play";
  hands(
    save.reduced ? 0 : t,
    mode === "Practice" ? 60 : 60 - t,
    save.reduced ? 0 : Math.hypot(p.vel.x, p.vel.z),
    !!grapple,
    fracture,
    showHands,
  );
  cable.visible = !!grapple && !menu;
  if (grapple) {
    const a = movie
      ? new V().fromArray(track.sample(replay.time), 1).addScaledVector(up, 1.5)
      : cam.position.clone();
    a.y -= 0.28;
    a.x += 0.24;
    if (showHands) cam.getObjectByName("launcherTip")?.getWorldPosition(a);
    cable.position.lerpVectors(a, grapple, 0.5);
    cable.scale.y = a.distanceTo(grapple);
    cable.quaternion.setFromUnitVectors(up, grapple.clone().sub(a).normalize());
  }
  ghosts.forEach((o, i) => {
    const movie = page() === "Replay",
      tr = movie
        ? i === 0 && (replay.chase || replay.free)
          ? track
          : null
        : echoes[i],
      time = movie ? replay.time : t;
    o.visible = !!tr && time <= tr.duration;
    if (o.visible && tr) {
      const a = tr.sample(time);
      o.position.set(a[1], a[2], a[3]);
      if (!movie) o.position.add(p.ability.echoOffset(i));
      o.rotation.y = a[4];
      o.children
        .slice(2)
        .forEach(
          (part, j) =>
            (part.rotation.x =
              Math.sin(time * 13) * (j === 0 || j === 3 ? 0.65 : -0.65)),
        );
    }
  });
  const { platform, anchor: mark } = p.ability;
  level.airStep.visible = !!platform && !menu;
  if (platform) level.airStep.position.copy(platform).y -= 0.05;
  level.marker.visible = !!mark && !menu;
  if (mark) level.marker.position.copy(mark).y += 0.06;
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
}
