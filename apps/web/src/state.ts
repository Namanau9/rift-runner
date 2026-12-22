import type { Bus } from "./sound";
import { create } from "zustand";
import { get, set } from "idb-keyval";
export const save = {
  version: 1,
  level: 0,
  endings: [] as string[],
  splits: {} as Record<number, number[]>,
  best: {} as Record<string, number>,
  memories: [] as number[],
  hands: true,
  volume: 0.45,
  music: 0.8,
  ambient: 0.7,
  effects: 1,
  interface: 0.7,
  fov: 90,
  sensitivity: 1,
  quality: "Auto",
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  ability: "Phase Dash",
  tint: "#00f5ff",
  custom: "L.BRAS.",
  courses: [] as { name: string; plan: string }[],
  bind: {} as Record<string, string>,
};
export const ui = create(() => ({
  page: "Boot",
  notice: "",
  mode: "Campaign",
  index: 0,
  score: 0,
  time: 0,
}));
export const show = (page: string) => ui.setState({ page });
export const page = () => ui.getState().page;
export function persist() {
  set("runner1", save).catch(() =>
    ui.setState({ notice: "Storage unavailable • session only" }),
  );
}
export async function restore() {
  try {
    const data = await get("runner1");
    if (data?.version === 1 && data.best && Array.isArray(data.memories))
      Object.assign(save, data);
  } catch {
    ui.setState({ notice: "Storage unavailable" });
  }
}
let ctx: AudioContext | undefined;
export function audio() {
  if (window.AudioContext) {
    ctx ??= new AudioContext();
    void ctx.resume();
  }
}
export function tone(
  f = 440,
  d = 0.12,
  v = 0.08,
  type: OscillatorType = "sine",
  end = f * 1.5,
  bus: Bus = "effects",
) {
  if (!ctx || !save.volume || !save[bus]) return;
  const a = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime;
  a.type = type;
  a.frequency.setValueAtTime(f, t);
  a.frequency.exponentialRampToValueAtTime(end, t + d);
  g.gain.setValueAtTime(Math.max(0.00001, v * save.volume * save[bus]), t);
  g.gain.exponentialRampToValueAtTime(0.00001, t + d);
  a.connect(g).connect(ctx.destination);
  a.start();
  a.stop(t + d);
}
