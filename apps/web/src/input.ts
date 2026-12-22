import { page, save, ui } from "./state";
export const keys = new Set<string>();
export const look = { yaw: 0, pitch: 0, x: 0, y: 0 };
export function rotate(x: number, y: number) {
  look.yaw -= x * 0.002 * save.sensitivity;
  look.pitch = Math.min(
    1.5,
    Math.max(-1.5, look.pitch - y * 0.002 * save.sensitivity),
  );
}
export function lock() {
  if (!matchMedia("(pointer:coarse)").matches)
    document
      .querySelector("canvas")
      ?.requestPointerLock?.()
      ?.catch(() => {});
}
export function input(action: (k: string) => void, pause: () => void) {
  const code = (k: string) =>
    Object.keys(save.bind).find((a) => save.bind[a] === k) ??
    (save.bind[k] ? "" : k);
  window.onkeydown = (e) => {
    if (page() === "Replay") {
      keys.add(e.code);
      if (e.code === "Escape") {
        keys.clear();
        ui.setState({ page: "Results" });
      }
      return;
    }
    if (page() === "Play") {
      e.preventDefault();
      if (!e.repeat) {
        keys.add(code(e.code));
        action(code(e.code));
      }
    }
  };
  window.onkeyup = (e) => keys.delete(code(e.code));
  window.onmousemove = (e) => {
    look.x = e.clientX / innerWidth - 0.5;
    look.y = e.clientY / innerHeight - 0.5;
    if (
      (page() === "Play" || page() === "Replay") &&
      (document.pointerLockElement || e.buttons)
    )
      rotate(e.movementX, e.movementY);
  };
  window.onmousedown = (e) => {
    if (page() === "Play" && e.target instanceof HTMLCanvasElement) {
      keys.add("Mouse" + e.button);
      lock();
    }
  };
  window.onmouseup = (e) => keys.delete("Mouse" + e.button);
  window.oncontextmenu = (e) => e.preventDefault();
  window.onblur = pause;
  document.onvisibilitychange = () => {
    if (document.hidden) pause();
  };
  document.onpointerlockchange = () => {
    if (!document.pointerLockElement) pause();
  };
}
let last = new Set<string>();
export function pad(dt: number, action: (k: string) => void) {
  const g = navigator.getGamepads?.()[0];
  if (!g) return;
  const [x, y, u, v] = g.axes;
  rotate(
    Math.abs(u) > 0.17 ? u * dt * 1300 : 0,
    Math.abs(v) > 0.17 ? v * dt * 1100 : 0,
  );
  const now = new Set<string>();
  [
    y < -0.25,
    y > 0.25,
    x < -0.25,
    x > 0.25,
    ...g.buttons.map((b) => b.pressed),
  ].forEach((on, i) => {
    const k = [
      "KeyW",
      "KeyS",
      "KeyA",
      "KeyD",
      "Space",
      "KeyC",
      "KeyE",
      "KeyQ",
      "ShiftLeft",
      "Mouse0",
      "Mouse2",
      "Mouse0",
      "KeyR",
      "Escape",
    ][i];
    if (k && on) {
      now.add(k);
      keys.add(k);
      if (!last.has(k)) action(k);
    }
  });
  last.forEach((k) => {
    if (!now.has(k)) keys.delete(k);
  });
  last = now;
}
