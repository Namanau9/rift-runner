import { tone } from "./state";
export type Bus = "music" | "effects" | "ambient" | "interface";
export function beat(
  n: number,
  speed: number,
  left: number,
  world: number,
  danger: boolean,
  fracture: boolean,
) {
  const bass =
    [55, 55, 65, 49, 55, 82, 73, 49][Math.floor(n / 4) % 8] *
    (1 + world * 0.08) *
    (fracture ? 1.2 : 1);
  if (n % 2 === 0) tone(142, 0.23, 0.26, "sine", 32, "music");
  if (n % 4 === 0) tone(bass, 0.6, 0.09, "sawtooth", bass, "music");
  if (speed > 7 || left < 15)
    tone(
      bass * [4, 6, 8, 12][n % 4],
      0.18,
      0.055,
      "triangle",
      bass * 2,
      "music",
    );
  if (speed > 14 || danger) tone(5400, 0.04, 0.023, "triangle", 500, "music");
  if (left < 6 && n % 2 === 0) tone(880);
  if (n % 16 === 0) tone(bass * 2, 2.9, 0.045, "sine", bass * 2.03, "ambient");
}
