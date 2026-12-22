import { save, persist } from "./state";
export function milestones() {
  const cleared = Object.keys(save.best).filter((k) => /^\d+$/.test(k));
  return [
    ["First breach", cleared.length > 0],
    ["Faster than ROOT", cleared.some((k) => save.best[k] < 15)],
    ["Memory hunter", save.memories.length >= 5],
    ["All five horizons", [4, 9, 14, 19, 24].every((i) => !!save.best[i])],
    ["Daily signal", Object.keys(save.best).some((k) => k.startsWith("D"))],
    ["Leave no one behind", save.memories.length === 25],
  ] as const;
}
export function merge(data: typeof save) {
  if (
    data?.version !== 1 ||
    !Number.isInteger(data.level) ||
    data.level < 0 ||
    data.level > 24 ||
    !Array.isArray(data.memories) ||
    !data.memories.every((k) => Number.isInteger(k) && k >= 0 && k < 25) ||
    !data.best ||
    typeof data.best !== "object" ||
    Object.entries(data.best).some(
      ([k, v]) =>
        !/^([T]?([0-9]|1[0-9]|2[0-4])|D[0-9]{8})$/.test(k) ||
        typeof v !== "number" ||
        !Number.isFinite(v) ||
        v < 1 ||
        v > 60,
    )
  )
    throw Error("Incompatible save");
  save.level = Math.max(save.level, data.level);
  save.memories = Array.from(new Set([...save.memories, ...data.memories]));
  for (const k of Object.keys(data.best))
    save.best[k] = Math.min(save.best[k] || Infinity, data.best[k]);
  persist();
}
export function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(save)], { type: "application/json" }),
  );
  a.download = "runner-progress.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
