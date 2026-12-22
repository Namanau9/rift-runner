import type { Box } from "./physics";
export const worlds = [
  "Neon District",
  "Ivory Heights",
  "The Foundry",
  "Eden Protocol",
  "The Void",
];
export const names =
  "Awakening|Rooftop Protocol|Ghost Traffic|Broken Skyline|Firewall|Ascension|Inversion|Cloud Circuit|Falling Upwards|The Architect|Ignition|Pressure Chamber|Thermal Run|Overclock|Meltdown|Rebirth|Root Access|Living Network|Wild Memory|The Gardener|Null Pointer|Memory Leak|Infinite Recursion|Last Timeline|Escape.exe".split(
    "|",
  );
// Each symbol places a checkpoint and a traversal feature
export const plans = [
  "...B..",
  "L.R.BA.",
  "S.LB.R.",
  "ARB.LBA.",
  "LBR.ASL.",
  "U.UALR.",
  "BUDAUB.",
  "RUA.LDA.",
  "DABU.URU",
  "UBR.DALU",
  "SL.SBR.A",
  "RSLS.BAR",
  "ABL.SASB",
  "URLBASRS",
  "SULBSARS",
  "PL.BRAU.",
  "LBP.ASUP",
  "ARUBLP.D",
  "PLSARBP.U",
  "UPBLASRBP",
  "ABLB.RBP",
  "PSAUBDRBP",
  "RBLRBPUBA",
  "BPAUSLRBP",
  "UPBRSLABP.",
];
export const daily = () =>
  Number(new Date().toISOString().slice(0, 10).replaceAll("-", ""));
export function generate(seed: number) {
  let s = seed >>> 0;
  return Array.from({ length: 9 }, () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return ".LRASBUD"[(s >>> 16) % 8];
  }).join("");
}
export function route(plan: string) {
  const boxes: Box[] = [],
    gates: { x: number; y: number; z: number; c: string }[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    kind = 0,
  ) {
    boxes.push({ x, y, z, w, h, d, kind });
  }
  box(0, -2, 0, 14, 4, 22);
  let y = 0,
    x = 0;
  for (const [i, c] of [...plan].entries()) {
    const z = -22 * (i + 1);
    x = c === "L" ? -4 : c === "R" ? 4 : 0;
    y += c === "U" ? 1.2 : c === "D" ? -1.2 : 0;
    box(x, y - 2, z, 12, 4, 18, c === "B" ? 2 : 0);
    if (c === "S") box(x, y + 2, z + 1, 8, 1.5, 1, 3);
    if (c === "L" || c === "R")
      box(x + Math.sign(x) * 6, y + 2, z + 9, 0.6, 7, 20, 3);
    if (c === "A" || c === "B") box(9, y - 2, z, 4, 4, 20, 1);
    gates.push({ x, y, z, c });
  }
  return { boxes, gates };
}
