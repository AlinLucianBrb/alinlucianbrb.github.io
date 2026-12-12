/* An ultimate (his pick, Dec 11: no rings on the ground): wings of light in the hero's colour. Anticipation: the wings are folded tight up the hero's back and gather light; then
   they sweep open upward on arcs, overshoot and settle (follow-through), beat once, and shed feathers of light that drift
   down swaying. Fast to open, slow to fade (timing). Origin at the hero's feet.
   READY (Dec 12: "should stay up until the ultimate is used, and turn with the hero"): while the energy bar is full the
   wings open (a small fold in first, then out on arcs, overshooting and settling) and stay open, beating slowly, a feather
   drifting off now and then. They follow the way the hero faces (aim.face, 1 right, -1 left): the root sits on his back and
   the wing behind him is the long one, the near one shorter and a little higher; turning, they ease across (follow-through).
   When the ultimate fires, the big moment starts from them (option open: they fold tight first, then burst open). */
import { fit, ease, seg, Rng, TAU } from '../../vendor/pixelfx/core/index.js';
import { settle } from './_moves.js';

export const meta = {
  name: 'Ultimate', size: [150, 150], origin: [75, 140], duration: 1.65, loop: false,
  options: { palette: ['#1a1030', '#3a2060', '#6a38a8', '#9a5ad8', '#c890ff', '#e0c0ff', '#f4e8ff', '#ffffff'], seed: 9, open: false, face: -1, aim: null }
};
export const WIND = 0.22;   /* the wind-up: the hero flashes white and the view shakes as the wings open (juice.js) */
const GO = WIND, SH = -44;   /* between the shoulders */
const FEATHERS = [[0.25, 40], [0.55, 44], [0.85, 42], [1.15, 36], [1.45, 28]];   /* angle from straight up when open, length */
const REST = 0.8;   /* the ready wings: this much of the full spread and length, so the ultimate itself is the bigger one */

/* where a side's wing grows from and how long it is, for the way he faces (fs: -1 left .. 1 right, eased) */
const sideOf = (side, fs) => { const back = (1 - side * fs) / 2; return { k: 0.78 + 0.22 * back, dy: -Math.round(2 * (1 - back)), ox: -Math.round(fs * 3) }; };
function wings(R) {
  /* one feather: a curve out of the shoulder that bends down at its tip, 2 px thick; the two sides mirror each other (before
     Dec 12 the left one bent back in behind the hero) */
  const feather = (p, side, an, L, a, c, tip, at = { ox: 0, dy: 0 }) => {
    const x0 = at.ox + side * 3, y0 = SH + at.dy;
    let px = x0, py = y0;
    for (let i = 1; i <= L; i++) {
      const k = i / L, aa = an + 0.5 * k * k, x = x0 + Math.sin(aa) * side * i, y = y0 - Math.cos(aa) * i;
      p.line(Math.round(px), Math.round(py), Math.round(x), Math.round(y), k > 0.85 ? tip : c, a);
      p.line(Math.round(px), Math.round(py) + 1, Math.round(x), Math.round(y) + 1, k > 0.85 ? tip : c, a * 0.7);
      px = x; py = y;
    }
  };
  const tipAt = (side, f, open, at = { ox: 0, dy: 0, k: 1 }) => { const [an, L0] = FEATHERS[f], L = L0 * at.k, aa = an * open + 0.5; return [at.ox + side * 3 + Math.sin(aa) * side * L, SH + at.dy - Math.cos(aa) * L]; };
  const fall = Array.from({ length: 14 }, (_, i) => ({ side: i % 2 ? 1 : -1, f: i % 5, k: R.range(0.5, 1), d: R.range(0.5, 0.85), ph: R.range(0, TAU) }));
  return { feather, tipAt, fall };
}

export function create(o) {
  const C = fit(o.palette, 8), { feather, tipAt, fall } = wings(new Rng(o.seed)), fs = o.face || -1;
  const at = side => sideOf(side, fs);
  return {
    draw(p, t) {
      if (t < GO) {   /* folded tight up his back, gathering light (from the ready wings: folding in to it) */
        const g = ease.inQuad(seg(t, 0, GO));
        if (o.open) for (const side of [-1, 1]) { const s = at(side); FEATHERS.forEach(([an, L], f) => feather(p, side, an * REST * (1 - g) + 0.05 * g, Math.round(L * REST * s.k * (1 - g) + (10 + 14 * g) * g), 0.8 + 0.2 * g, f % 2 ? C[4] : C[5], C[7], s)); }
        else for (const side of [-1, 1]) feather(p, side, 0.05, Math.round(10 + 14 * g), g, C[5], C[7], at(side));
        p.glow(0, SH, 10 + 14 * g, C[5], 0.5 * g);
        return;
      }
      const b = t - GO, open = Math.min(1.2, ease.outBack(seg(b, 0, 0.14), 2.4)) * (b > 0.14 ? settle(b - 0.14, 0.1, 20) : 1);
      const beat = b > 0.32 && b < 0.58 ? 0.3 * Math.sin(seg(b, 0.32, 0.58) * Math.PI) : 0, a = 1 - ease.inQuad(seg(b, 0.55, 0.95));
      if (b < 0.1) p.glow(0, SH, 46, C[5], 1 - b / 0.1);
      if (a > 0) for (const side of [-1, 1]) { const s = at(side); FEATHERS.forEach(([an, L], f) => feather(p, side, an * (open - beat), Math.round(L * s.k), a, f % 2 ? C[4] : C[5], C[7], s)); }
      for (const q of fall) {   /* feathers shed from the tips, drifting down on a sway */
        const u = seg(b, q.d, q.d + 0.55);
        if (u <= 0 || u >= 1) continue;
        const [tx, ty] = tipAt(q.side, q.f, 1, at(q.side)), x = tx * q.k + Math.sin(q.ph + u * 7) * 5, y = ty * q.k + u * 34;
        p.line(Math.round(x - 2), Math.round(y + Math.cos(q.ph + u * 7)), Math.round(x + 2), Math.round(y), C[6], 1 - u);
      }
    }
  };
}

/* The ready wings: a loop that follows the hero (pixelfx.js drawShot), aim.face read every frame. */
const BEAT = 1.8;   /* one slow beat, s */
export const READY = {
  meta: { ...meta, name: 'Ultimate ready', duration: BEAT, loop: true },
  create(o) {
    const C = fit(o.palette, 8), { feather, tipAt, fall } = wings(new Rng(o.seed));
    let age = 0, fs = (o.aim && o.aim.face) || -1;
    return {
      update(dt) {
        age += dt;
        const to = (o.aim && o.aim.face) || -1;
        fs += Math.sign(to - fs) * Math.min(Math.abs(to - fs), dt / 0.15 * 2);   /* across in 0.15 s */
      },
      draw(p) {
        const pre = 0.08, op = age < pre ? 0 : Math.min(1.15, ease.outBack(seg(age, pre, pre + 0.22), 2.2)) * (age > pre + 0.22 ? settle(age - pre - 0.22, 0.08, 18) : 1);
        const ph = (age % BEAT) / BEAT, beat = 0.12 * (0.5 - 0.5 * Math.cos(ph * TAU)), a = Math.min(1, age / 0.1) * 0.85;
        p.glow(0, SH, 16 + 4 * Math.sin(ph * TAU), C[5], 0.22 * a);
        for (const side of [-1, 1]) {
          const s = sideOf(side, fs);
          if (age < pre) { feather(p, side, 0.05, 10, a, C[5], C[7], s); continue; }   /* a small fold in before they open */
          FEATHERS.forEach(([an, L], f) => feather(p, side, an * REST * (op - beat), Math.round(L * REST * s.k * (1 - 0.04 * beat / 0.12)), a, f % 2 ? C[4] : C[5], C[6], s));
        }
        const q = fall[Math.floor(age / BEAT) % fall.length], u = seg(ph, 0.35, 0.95);   /* a feather drifting off once a beat */
        if (age > 0.5 && u > 0 && u < 1) {
          const s = sideOf(q.side, fs), [tx, ty] = tipAt(q.side, q.f, REST, { ...s, k: s.k * REST }), x = tx + Math.sin(q.ph + u * 7) * 4, y = ty + u * 30;
          p.line(Math.round(x - 2), Math.round(y + Math.cos(q.ph + u * 7)), Math.round(x + 2), Math.round(y), C[6], 0.8 * (1 - u));
        }
      }
    };
  }
};
