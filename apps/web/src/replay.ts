import type { Player } from "./physics";
export class Track {
  version = 2;
  events: {
    time: number;
    kind: string;
    gate: number;
    point?: number[];
    origin?: number[];
    upgrade?: number;
  }[] = [];
  event(
    time: number,
    kind: string,
    gate: number,
    point?: number[],
    origin?: number[],
    upgrade?: number,
  ) {
    this.events.push({ time, kind, gate, point, origin, upgrade });
  }
  last(time: number, kind: string) {
    return this.events.findLast((e) => e.time <= time && e.kind === kind);
  }

  data = new Float32Array(12 * 1801);
  count = 0;
  add(time: number, p: Player, yaw: number, pitch: number, gate: number) {
    if (this.count * 12 >= this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
    }
    this.data.set(
      [
        time,
        ...p.pos.toArray(),
        yaw,
        pitch,
        +p.fracture,
        gate,
        ...p.vel.toArray(),
        +p.sliding + 2 * Number(!!p.grapple),
      ],
      12 * this.count++,
    );
  }
  get duration() {
    return this.data[(this.count - 1) * 12] || 0;
  }
  sample(time: number) {
    time = Math.max(this.data[0], Math.min(time, this.duration));
    let l = 0,
      h = this.count - 1;
    while (l < h) {
      const mid = Math.ceil((l + h) / 2);
      if (this.data[mid * 12] <= time) l = mid;
      else h = mid - 1;
    }
    const i = l * 12,
      a = this.data.slice(i, i + 12);
    if (l < this.count - 1)
      for (let j = 1; j <= 5; j++)
        a[j] +=
          ((this.data[i + 12 + j] - a[j]) * (time - a[0])) /
          (this.data[i + 12] - a[0]);
    return a;
  }
}
