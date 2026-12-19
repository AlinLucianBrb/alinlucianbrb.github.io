/* The floor, as our camera sees it. The pixelfx library is made for side-scrollers: its ground is one line, debris lands on
   that line and marks on the ground are thin ovals. Our board is seen from above (its tiles and range rings are not squashed,
   TILT 1 in camera.js) while the figures stand upright, so every effect takes its ground from here:
   - FLOOR: how tall a mark on the floor is to its width (a circle stays a circle);
   - WRAP: the same for a ring round a standing body (rounder than the library's, still read as going round it);
   - scorch: burnt ground, round (the library's is a strip seen from the side);
   - FloorParticles / FloorBits / FloorDrops: the library's Particles, Bits and Drops, landing all over a patch of floor instead of on a line. */
import { Particles, Bits, rand, hex, clamp } from '../../vendor/pixelfx/core/index.js';
import { Drops } from '../../vendor/pixelfx/fx/nature/_lib.js';

export const FLOOR = 1, WRAP = 0.6;

/* How far up (behind) and down (in front) of the middle things land, in shares of `depth` effect px: they take turns, so a
   burst spreads evenly. Farthest first: the near ones are drawn over the far ones. */
const LANES = [-0.7, -0.3, 0.1, 0.5, 1], TURNS = [2, 4, 0, 3, 1];
const DEPTH = 14;

class Lanes {
  constructor(Kind, o = {}) {
    const g = o.ground || (() => 0), depth = o.depth ?? DEPTH;
    this.ground = g; this.depth = depth; this.n = 0;
    this.lanes = LANES.map(k => new Kind({ ...o, ground: x => g(x) + k * depth }));
  }
  /* the next lane in turn whose floor is below where it starts (one started under its floor would fall for ever) */
  lane(x, y) {
    for (let i = 0; i < TURNS.length; i++) { const k = TURNS[this.n++ % TURNS.length]; if (this.ground(x) + LANES[k] * this.depth > y) return this.lanes[k]; }
    return this.lanes[this.lanes.length - 1];
  }
  get R() { return this.lanes[0].R; }
  get list() { return this.lanes.flatMap(l => l.list); }
  get count() { return this.lanes.reduce((n, l) => n + l.count, 0); }
  update(dt) { for (const l of this.lanes) l.update(dt); }
  draw(p, layer) { for (const l of this.lanes) l.draw(p, layer); }
}
export class FloorParticles extends Lanes {
  constructor(o) { super(Particles, o); }
  spawn(k, x, y, ...rest) { this.lane(x, y).spawn(k, x, y, ...rest); }
}
export class FloorDrops {   /* drops of liquid; update's onLand gets where each one splashed */
  constructor(depth = DEPTH) { this.lanes = LANES.map(k => new Drops(() => k * depth)); this.n = 0; this.depth = depth; }
  add(x, y, ...rest) {
    for (let i = 0; i < TURNS.length; i++) { const k = TURNS[this.n++ % TURNS.length]; if (LANES[k] * this.depth > y) { this.lanes[k].add(x, y, ...rest); return; } }
    this.lanes[LANES.length - 1].add(x, y, ...rest);
  }
  update(dt, onLand) { for (const l of this.lanes) l.update(dt, onLand); }
  draw(p, ...rest) { for (const l of this.lanes) l.draw(p, ...rest); }
}
const SOOT = hex('#1b1519'), SOOT2 = hex('#2a2127');
/* ground burnt r px round, t s after the blast: glowing (HR, its heat ramp from white-hot down) for `cool` s, then soot in
   blotches that break up toward the edge */
export function scorch(p, HR, t, r0, cool, fade) {
  if (fade <= 0) return;
  const r = r0 * Math.min(1, t / 0.08), n = HR.length;
  for (let y = Math.floor(-r * FLOOR); y <= r * FLOOR; y++) for (let x = Math.floor(-r); x <= r; x++) {
    const d = Math.hypot(x / r, y / (r * FLOOR)); if (d > 1) continue;
    const blot = rand(x >> 2, y >> 2, 3) * 0.6 + rand(x >> 1, y >> 1, 5) * 0.4; if (blot < d * d * 1.2 - 0.15) continue;
    const H = Math.pow(clamp(1 - t / cool), 1.4) * (1.2 - d) - rand(x, y, 7) * 0.35;
    if (H > 0.06) { p.dot(x, y, HR[Math.min(n - 1, Math.floor((1 - Math.min(1, H)) * (n - 1)))], fade); if (!((x | y) & 3)) p.glow(x, y, 6, HR[Math.min(n - 1, Math.floor((1 - H) * (n - 1)))], 0.12 * H * fade); }
    else p.blend(x, y, d < 0.5 ? SOOT : SOOT2, 0.75 * (1 - 0.4 * d) * fade);
  }
}
/* something spilt, r px round: blotchy and broken at its rim, never a clean disc */
export function stain(p, r, c, a, seed = 1) {
  if (r < 1 || a <= 0.01) return;
  for (let y = Math.floor(-r * FLOOR); y <= r * FLOOR; y++) for (let x = Math.floor(-r); x <= r; x++) {
    const d = Math.hypot(x / r, y / (r * FLOOR)); if (d > 1) continue;
    if (rand(x >> 2, y >> 2, seed) * 0.6 + rand(x >> 1, y >> 1, seed + 1) * 0.4 > d * d * 1.1 - 0.1) p.blend(x, y, c, a * (1 - 0.5 * d));
  }
}
export class FloorBits extends Lanes {
  constructor(o) { super(Bits, o); }
  add(b) { this.lane(b.x, b.y).add(b); }
}
