/* Purge torn off in chains (Dec 22, practice round 1): the look Alin put second ("both are interesting ideas"), kept in the studio
   only, for another ability. The mace strikes; a chain of light runs out and locks, eight seals on it; from the seals chains
   whip into each enemy's shield, pull taut and tear it in two; the halves are dragged into the ring and burn there, and with each
   one it burns brighter; full, it draws tight and bursts. The look in the match is fx/purge.js.
   Disney's rules: light drawn in and chains going taut before the tear; shields and seals stretch in and settle; halves, plates
   and links fly on and fall after; the tear is fast; chains whip and plates fly on curves. */
import { Particles, Bits, Lights, P, B, Rng, sparkle, clamp, smooth, lerp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { shield } from './oath.js';
import { softRing } from './wide.js';
import { livingEdge, riders } from './edge.js';
import { C, OUT, ST, GOLD, SPARKS, HERO_Y, STRIKE, scene, near, plate, drawIn, strikes, struck, shown } from './purge.js';

const TIP = [-19, HERO_Y - 6], hop = (u, h) => (u <= 0 || u >= 1 ? 0 : -h * Math.sin(u * Math.PI));
/* one of his seals: a kite pointing out */
function brand(p, x, y, a, s, hot, k = 1) {
  const ca = Math.cos(a), sa = Math.sin(a), at = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v], w = s * 0.62;
  const kite = (q, c) => p.poly([at(-s * 1.25 * q, 0), at(0, w * q), at(s * 0.95 * q, 0), at(0, -w * q)], c, k);
  kite(1 + 2.4 / s, OUT); kite(1, hot ? WHITE : C[3]); kite(0.72, hot ? WHITE : C[5]); kite(0.3, hot ? C[6] : C[2]);
}
/* a link of the chain at (x, y), lying along a (flat) or on its side */
function link(p, x, y, a, flat, hot, k = 1, z = 1) {
  const ca = -Math.sin(a), sa = Math.cos(a), put = (u, v, c, kk) => p.dot(x + ca * u - sa * v, y + sa * u + ca * v, c, kk);
  const main = hot ? WHITE : C[4], lit = hot ? WHITE : C[6];
  if (flat) for (const [rx, ry, c0, c1] of z < 1 ? [[11.6 * z, 7.6 * z, OUT, OUT], [10.2 * z, 6 * z, lit, main]] : [[11.6, 7.6, OUT, OUT], [10.6, 6.6, lit, main], [9.7, 5.7, lit, main], [8.8, 4.8, main, C[3]], [7.8, 3.8, OUT, OUT]]) for (let i = 0; i < 52; i++) { const g = i / 52 * TAU, v = Math.sin(g) * ry; put(Math.cos(g) * rx, v, v > 0 ? c0 : c1, k); }
  else if (z < 1) for (let u = -8 * z; u <= 8 * z; u += 0.7) { put(u, 1.6, OUT, k); put(u, -1.6, OUT, k); put(u, 0.5, lit, k); put(u, -0.5, main, k); }
  else for (let u = -8; u <= 8; u += 0.7) { const end = Math.abs(u) > 7; for (let v = -3; v <= 3; v++) if (!end || Math.abs(v) < 3) put(u, v, end || Math.abs(v) === 3 ? OUT : v > 0 ? lit : v === 0 ? main : C[3], k); }
}
/* links of light along points */
function chainOn(p, at, n, hot, k = 1) {
  let was = at(0);
  for (let i = 1; i <= n; i++) { const q = at(i / n), a = Math.atan2(q[1] - was[1], q[0] - was[0]) - Math.PI / 2; link(p, (q[0] + was[0]) / 2, (q[1] + was[1]) / 2, a, i % 2 === 0, hot, k, 0.62); was = q; }
}

/* ---- torn off in chains ---- */
const LOCK = 0.38, HOOK = 0.13, TAUT = 0.1, TEAR = 0.16, DRAG = 0.22, N = 8;
const tornPlan = o => { const list = near(o.foes), gap = Math.min(0.09, 0.42 / Math.max(1, list.length)); list.forEach((f, k) => { f.t0 = LOCK + 0.06 + k * gap; f.tear = f.t0 + HOOK + TAUT + TEAR; f.burnt = f.tear + DRAG; }); return { list, end: (list.length ? list.at(-1).burnt : LOCK) + 0.08 }; };
function tornFoe(t, i, o) {
  const f = tornPlan(o).list.find(q => q.i === i); if (!f) return {};
  if (t < f.t0 + HOOK) return {};
  if (t < f.tear) return { dx: (Math.floor(t * 30) % 2 ? 1 : -1) * (t > f.tear - TEAR ? 2 : 1) };   /* held, straining */
  const a = t - f.tear; return { dy: hop(a / 0.24, 12), sy: a < 0.12 ? 1.07 : 1 - 0.06 * smooth(0.2, 0.3, a), sx: a < 0.12 ? 0.95 : 1 + 0.04 * smooth(0.2, 0.3, a), white: a < 0.08 };   /* jerked up, then it sags, unprotected */
}
export const PURGE_TORN = {
  meta: scene('Purge: torn off in chains', 2.3, tornFoe),
  create(o) {
    const R = new Rng(o.seed), RR = o.R || 200, { list, end } = tornPlan(o), floor = o.part !== 'front', over = o.part !== 'back';
    const ps = new Particles({ rng: R, sparks: SPARKS }), bits = new Bits({ ground: () => 1e3 }), lights = new Lights(), plates = [], loose = [], n = 2 * Math.round((RR - 9) * TAU / 30), done = {}, once = (k, at) => !done[k] && t >= at && (done[k] = true);
    const seal = i => [Math.cos(i / N * TAU) * (RR - 9), Math.sin(i / N * TAU) * (RR - 9)];
    for (const f of list) {   /* the two seals whose chains take it: either side of it, wider apart near the middle */
      const g = Math.atan2(f.y - f.h * 0.4, f.x) / TAU * N, k = Math.floor(g), wide = f.d < RR * 0.4 ? 1 : 0;
      f.my = f.y - f.h * 0.5; f.ends = [k - wide, k + 1 + wide].map((q, j) => ({ i: ((q % N) + N) % N, at: seal(q), side: j ? 1 : -1 }));
      if (f.ends[0].at[0] > f.ends[1].at[0]) f.ends.reverse(); f.ends[0].half = -1; f.ends[1].half = 1;
    }
    let t = 0;
    const heat = () => list.reduce((s, f) => s + smooth(f.burnt, f.burnt + 0.12, t), 0) / Math.max(1, list.length), gone = () => clamp((t - end - 0.12) / 0.45);
    /* where the far end of a chain is: on the seal, whipping out, on the shield, then coming back with its half */
    const hookAt = (f, e) => { const K = [f.x + e.half * f.h * 0.14, f.my], u = t < f.tear ? ease.outCubic(clamp((t - f.t0) / HOOK)) : 1 - ease.inQuad(clamp((t - f.tear) / DRAG)); return [lerp(e.at[0], K[0], u), lerp(e.at[1], K[1], u), u]; };
    return {
      update(dt) {
        t += dt; if (t < STRIKE) drawIn(ps, R, TIP);
        if (once('strike', STRIKE)) strikes(ps, lights, R, TIP);
        if (once('lock', LOCK)) for (let i = 0; i < 50; i++) { const a = R.range(0, TAU), v = R.range(30, 100); ps.spawn(P.SPARK, Math.cos(a) * RR, Math.sin(a) * RR, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4)); }
        for (const f of list) {
          if (once('h' + f.i, f.t0 + HOOK)) for (const e of f.ends) { const [x, y] = hookAt(f, e); lights.add(x, y, 22, C[5], 0.9, 0.12); for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), v = R.range(50, 140); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.28)); } }   /* clank */
          if (once('t' + f.i, f.tear)) {   /* torn in two */
            lights.add(f.x, f.my, f.h * 0.9, C[5], 1, 0.35); lights.add(f.x, f.my, f.h * 0.4, WHITE, 1, 0.1);
            for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + R.range(-1.5, 1.5), v = R.range(70, 190); plates.push({ x: f.x + R.range(-14, 14), y: f.my + R.range(-26, 22), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, a: R.range(0, TAU), va: R.range(-11, 11), s: R.range(5, 9), kind: i % 3, floor: f.y + R.range(-6, 12), age: 0, life: R.range(0.55, 0.85) }); }
            for (let i = 0; i < 26; i++) { const a = R.range(0, TAU), v = R.range(90, 260); ps.spawn(P.SPARK, f.x, f.my, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.4)); }
            for (let i = 0; i < 12; i++) ps.spawn(P.STAR, f.x + R.range(-24, 24), f.y - R.range(0, f.h * 0.8), R.range(-6, 6), -R.range(16, 46), R.range(0.5, 1), R.pick([C[5], C[6], WHITE]), R.range(0.8, 1.8));
          }
          if (once('b' + f.i, f.burnt)) for (const e of f.ends) {   /* its halves burn in the ring */
            const [x, y] = e.at; lights.add(x, y, 44, C[4], 1, 0.3);
            for (let i = 0; i < 16; i++) { const a = Math.atan2(y, x) + R.range(-1.2, 1.2), v = R.range(40, 170); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.2, 0.45)); }
            for (let i = 0; i < 9; i++) ps.spawn(P.EMBER, x + R.range(-6, 6), y + R.range(-6, 6), R.range(-20, 20), -R.range(20, 70), R.range(0.5, 0.9), R.pick([C[3], C[4], C[5]]), R.range(1, 2));
          }
        }
        if (t > LOCK && t < end && R.chance(0.2 + 0.7 * heat())) { const a = R.range(0, TAU); ps.spawn(P.EMBER, Math.cos(a) * RR, Math.sin(a) * RR, Math.cos(a) * 12, Math.sin(a) * 12 - R.range(14, 44), R.range(0.4, 0.8), R.pick([C[3], C[4], C[5]]), R.range(1, 1.8)); }   /* the more it has taken, the more it burns */
        if (once('meet', end)) lights.add(0, 0, RR * 0.9, C[4], 0.5, 0.25);
        if (once('burst', end + 0.12)) for (let i = 0; i < n; i++) { const a = i / n * TAU, v = R.range(50, 160), x = Math.cos(a) * (RR - 9), y = Math.sin(a) * (RR - 9); if (i % 2 === 0) loose.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - R.range(40, 100), a, va: R.range(-10, 10), life: R.range(0.3, 0.55), age: 0 }); bits.add({ kind: B.CHUNK, x, y, vx: Math.cos(a) * v * 1.4, vy: Math.sin(a) * v * 1.4 - 50, g: 0.3, drag: 2, bounce: 0, life: R.range(0.3, 0.55), a, va: R.range(-14, 14), s: R.range(1.4, 2.6), ramp: [C[2], C[3], C[4], C[5], C[6]] }); }
        for (const q of loose) { q.age += dt; q.vx -= q.vx * 2 * dt; q.vy += (170 - q.vy * 2) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; }
        for (const q of plates) { q.age += dt; if (q.y < q.floor || q.vy < 0) { q.vy += 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; if (q.y >= q.floor && q.vy > 0) { q.y = q.floor; if (q.vy > 90) { q.vy *= -0.3; q.vx *= 0.4; q.va *= 0.4; } else q.vy = 0; } } }
        ps.update(dt); bits.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!floor || t < STRIKE) return;
        const out = ease.outCubic(clamp((t - STRIKE) / (LOCK - STRIKE))), since = t - LOCK, h = heat(), g = gone(), f = 1 - g, blaze = t > end ? Math.exp(-(t - end) * 6) : 0;
        const pulled = list.some(q => t > q.t0 + HOOK + TAUT && t < q.tear) ? -3 : 0, r = RR * out + (since > 0 ? 5 * Math.sin(clamp(since / 0.15) * Math.PI) : 0) + pulled - (t > end && !done.burst ? 12 * ease.outQuad(clamp((t - end) / 0.12)) : 0) + 5 * (done.burst ? blaze : 0);   /* full of what it took, it draws tight, and bursts */
        softRing(p, 0, 0, RR * out, 26 + 30 * h, C[4], (0.25 + 0.4 * h) * f);
        livingEdge(p, r + 2, { pal: GOLD, w: since > 0 ? 2 + 4 * h + 3 * blaze : 7 - 4 * out, a: f, glow: [12 + 10 * h + 6 * blaze, 0.35 + 0.35 * h] });
        if (!done.burst && r > 14) {
          const m = since > 0 ? n : 2 * Math.max(4, Math.round((r - 9) * TAU / 30)), hot = (since > 0 && since < 0.05) || blaze > 0.4;
          for (const flat of [true, false]) for (let i = flat ? 0 : 1; i < m; i += 2) { const a = i / m * TAU; link(p, Math.cos(a) * (r - 9), Math.sin(a) * (r - 9), a, flat, hot); }
          if (since > 0) riders(3, r - 9, t * 2.6, t, (x, y) => { sparkle(p, x, y, 5, WHITE, C[6], 0.8); p.glow(x, y, 14, C[5], 0.5); });
        }
        if (since > -0.05 && !done.burst) for (let i = 0; i < N; i++) {   /* his seals stamp down on it */
          const a = i / N * TAU, age = since + 0.05 - (i % 4) * 0.012, busy = list.some(q => t > q.t0 && t < q.burnt + 0.1 && q.ends.some(e => e.i === i)), lit = list.some(q => t > q.burnt && q.ends.some(e => e.i === i));
          if (age < 0) continue; const s = age < 0.07 ? lerp(30, 15, age / 0.07) : 15 - 4 * Math.sin(clamp((age - 0.07) / 0.14) * Math.PI) + (lit ? 3 : 0), x = Math.cos(a) * (r - 4), y = Math.sin(a) * (r - 4);
          p.glow(x, y, lit ? 34 : 22, C[4], lit ? 0.7 : busy ? 0.6 : 0.35); brand(p, x, y, a, s, (age > 0.05 && age < 0.12) || blaze > 0.4 || lit);
        }
        for (const q of list) { const u = (t - q.tear) / 0.3; if (u > 0 && u < 1) { p.ring(q.x, q.y, 18 + 28 * ease.outCubic(u), 3 * (1 - u) + 1, u < 0.25 ? WHITE : C[5], 1 - u); p.glow(q.x, q.y, 46, C[5], 0.7 * (1 - u)); } }
      },
      draw(p) {
        if (!over) return;
        struck(p, t, TIP); if (t < STRIKE) { ps.draw(p, 'front'); return; }
        for (const f of list) {
          const show = t - (STRIKE + (LOCK - STRIKE) * (1 - Math.cbrt(1 - Math.min(0.99, f.d / RR))));   /* its defenses show as the chain runs under it */
          if (show > 0 && t < f.tear) { const pull = clamp((t - f.tear + TEAR) / TEAR); p.glow(f.x, f.my, 34 + 14 * pull, pull > 0 ? C[5] : ST[3], 0.3 + 0.4 * pull); shown(p, f.x, f.my, f.h, show, pull > 0 ? pull : 0, pull > 0 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0); }
          for (const e of f.ends) {
            if (t < f.t0 || t > f.burnt) continue;
            const [x, y, u] = hookAt(f, e), taut = t < f.t0 + HOOK ? 0 : smooth(f.t0 + HOOK, f.t0 + HOOK + TAUT, t), L = Math.hypot(x - e.at[0], y - e.at[1]), m = Math.max(1, Math.round(L / 9)), bend = e.side * (1 - taut) * Math.min(46, L * 0.35), nx = -(y - e.at[1]) / (L || 1), ny = (x - e.at[0]) / (L || 1);
            const at = v => { const b = Math.sin(v * Math.PI) * bend + Math.sin(v * 9 - t * 40) * 5 * (1 - taut) * v; return [lerp(e.at[0], x, v) + nx * b, lerp(e.at[1], y, v) + ny * b]; };   /* it whips out on a curve and pulls straight */
            if (L > 6) chainOn(p, at, m, t > f.t0 + HOOK + TAUT && t < f.tear + 0.05);
            if (t < f.tear) { const q = at(0.96); brand(p, x, y, Math.atan2(y - q[1], x - q[0]) + Math.PI, 8, taut > 0.5); if (t > f.t0 + HOOK && t < f.t0 + HOOK + 0.12) sparkle(p, x, y, 16 * (1 - (t - f.t0 - HOOK) / 0.12), WHITE, C[6], 1); }
            else { const v = 1 - u; p.glow(x, y, 20 + 14 * v, v > 0.4 ? C[5] : ST[4], 0.4 + 0.5 * v); shield(p, x - e.half * f.h * 0.06 * u, y, f.h * 0.2, f.h * 0.27, 1, e.half, e.half * v * 2.6); if (v > 0.55) p.glow(x, y, 26, WHITE, 0.9 * (v - 0.55) / 0.45); }   /* dragged off, heating as it nears the ring */
          }
        }
        for (const q of plates) if (q.age < q.life) { const u = q.age / q.life; plate(p, q.x, q.y, q.a, q.s, q.kind, u * 1.15, u > 0.8 ? (1 - u) / 0.2 : 1); }
        for (const f of list) { const a = t - f.tear; if (a > 0 && a < 0.2) sparkle(p, f.x, f.my, 40 * (1 - a / 0.2), WHITE, C[6], 1); }
        for (const f of list) for (const e of f.ends) { const a = t - f.burnt; if (a > 0 && a < 0.22) sparkle(p, e.at[0], e.at[1], 26 * (1 - a / 0.22), WHITE, C[5], 1); }
        for (const q of loose) if (q.age < q.life) { const u = q.age / q.life; link(p, q.x, q.y, q.a, true, q.age < 0.05, u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45); }
        bits.draw(p); ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
