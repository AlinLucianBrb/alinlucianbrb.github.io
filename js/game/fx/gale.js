/* The Hunter's Piercing shot (Dec 15): "an empowered shot that pierces all of them ... a channeling effect, wind gathering
   around the arrow and when it launches it is a really big arrow, spinning wind, as it gets closer to the end it fades.
   Enemies hit by the ultimate have a small wind explosion as hit impact." Built from the pixelfx library's pieces like
   the other shots: its Arrow's air streaks and eddies, the Tornado's spinning wind bands, Particles, Lights and glow.
   - GALE_ARROW follows the 'pierce' projectile (render.js PROJ_DRAW.pierce, drawShot). aim.charge: the wind-up left
     (0.35 s, at the bow); aim.fade: 0..1 over the last part of its flight.
   - WIND_BURST plays on each enemy it goes through.
   Disney's rules:
   - anticipation: the wind spirals in round the arrow for the whole wind-up, the arrow forming in it, a glint at its tip;
     the burst pinches in for a moment before it blows out;
   - squash & stretch: the arrow leaves long and settles (stretchOf); the burst's flash is squashed across the blow;
   - follow-through: the air streaks and puffs it leaves hang and drift off, the burst's streaks curl on after;
   - arcs: the wind bands turn round the shaft, the gathering wind spirals in, the burst's streaks curl out;
   - timing: the wind-up holds, the release is a flash, the flight fast, the fade slow over its last third.
   Local px at the hero's pixel size ('small'). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { shape, snapAng, stretchOf, along, aimOf, dirOf, Wake, HIT_META, GATHER } from './shots.js';
import { WIND, WOOD, STEEL, OUT } from './weapons.js';

const CHARGE = 0.35, L0 = 122, S0 = 3.4, L = L0, CRIT = 1.3;   /* CRIT: a critical shot's size */   /* the wind-up (ultimates.js), the arrow's length and how much thicker than an arrow */

/* the big arrow, its tip at (0, 0) pointing along a: a steel head, a shaft, wind-blue fletching; al: how much shows */
function bigArrow(p, a, al, z = 1) {   /* z: a critical shot's is bigger */
  const L = L0 * z, S = S0 * z;
  const shade = (u, v) => {
    const uu = u / S, av = Math.abs(v) / S, LL = L / S;
    if (uu > -5) return av <= -uu * 0.5 + 0.2 ? (v < 0 ? STEEL[3] : av > 1.4 ? STEEL[1] : STEEL[2]) : 0;   /* the head */
    if (uu < -LL + 6 && av > 0.6 && av <= 2.6 - (uu + LL) * 0.15) return v < 0 ? WIND[4] : WIND[2];   /* the fletching */
    return av < 0.85 ? (v < -0.4 ? WOOD[3] : av > 0.5 ? WOOD[1] : WOOD[2]) : 0;   /* the shaft */
  };
  for (let u0 = 0; u0 > -L; u0 -= 40) {   /* in pieces: shape() draws within 50 px of where it is put */
    const [x0, y0] = along(a, u0, 0);
    shape(p, x0, y0, a, [Math.max(-40, -L - u0), u0 === 0 ? 0 : 1, -3 * S, 3 * S], (u, v) => shade(u + u0, v), OUT, al);
  }
}
/* the two bands of wind turning round the shaft (the library Tornado's bands, lying along the arrow): front = the half
   nearer us (drawn over the arrow) or the far half (under it) */
function bands(p, a, t, al, front, z = 1) {
  const L = L0 * z;
  for (let k = 0; k < 2; k++) {
    let prev = null;
    for (let x = 14; x > -L * 1.35; x -= 1) {
      const ph = t * 20 - x * 0.085 + k * Math.PI, depth = Math.cos(ph), tail = clamp(1 + x / (L * 1.35));
      const r = (8 + 18 * Math.min(1, (14 - x) / 34) * (0.55 + 0.45 * tail)) * z, v = Math.sin(ph) * r;
      if ((depth >= 0) !== front) { prev = null; continue; }
      const A = al * Math.min(1, tail * 1.6) * (front ? 1 : 0.75), c = front ? (depth > 0.7 ? WHITE : depth > 0.3 ? WIND[4] : WIND[3]) : depth < -0.6 ? WIND[1] : WIND[2];
      const th = front ? 4 : 3;   /* a ribbon: lit edge, body, soft inner edge, joined to the last point */
      const pts = [];
      for (let j = 0; j < th; j++) {
        const o = v + (v < 0 ? j : -j), [xx, yy] = along(a, x, o);
        if (prev && prev[j]) p.line(prev[j][0], prev[j][1], xx, yy, j === 0 ? c : front ? WIND[3] : WIND[1], A * (1 - j * 0.2));
        pts.push([xx, yy]);
      }
      prev = pts;
    }
  }
}
export const GALE_ARROW = {
  meta: { name: 'Gale arrow', size: [420, 420], origin: [210, 210], duration: 30, loop: false, fps: 0, options: { palette: WIND, aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), w = new Wake(o, R, [WHITE, WIND[4], WIND[3], WIND[2]]), lights = new Lights();
    w.far = 205;
    const spiral = Array.from({ length: 12 }, (_, i) => ({ b: i / 12 * TAU + R.range(-0.2, 0.2), r: R.range(0.8, 1.2), len: R.range(0.6, 1.1) }));
    /* a critical shot (aim.crit, known when he looses it): bigger, twice the wind, a brighter flash, a glint along it */
    const crit = !!(o.aim && o.aim.crit), z = crit ? CRIT : 1, more = crit ? 2 : 1;
    let t = 0, flew = -1, charged = 0;
    const charging = () => o.aim && o.aim.charge > 0, fade = () => clamp((o.aim && o.aim.fade) || 0), al = () => 1 - ease.inQuad(fade());
    return {
      update(dt) {
        t += dt; w.step(dt); lights.update(dt);
        const a = aimOf(o);
        if (charging()) {   /* wind pulled in round the bow, motes drawn along with it */
          charged += dt;
          for (let i = w.count(dt, 0, 40); i > 0; i--) { const b = R.range(0, TAU), r = R.range(40, 66), tw = 1.3; w.ps.spawn(P.MOTE, Math.cos(b) * r, Math.sin(b) * r * 0.7, (-Math.cos(b) - Math.sin(b) * tw) * r * 3.5, (-Math.sin(b) + Math.cos(b) * tw) * r * 2.4, 0.25, R.pick([WIND[3], WIND[4], WHITE]), 0.8); }
          return;
        }
        if (flew < 0) {   /* the release: a flash at the bow and a cone of air blown back */
          flew = t; lights.add(0, 0, 60 * z, WIND[3], 0.9, 0.3); lights.add(0, 0, 26 * z, WHITE, crit ? 1 : 0.7, 0.1);
          for (let i = 0; i < 14 * more; i++) { const sd = R.sign(), [x, y] = along(a, -R.range(0, 20), sd * R.range(4, 16)), [vx, vy] = along(a, -R.range(80, 200), sd * R.range(20, 90)); w.bit({ k: 'air', x, y, vx, vy, a, len: R.range(14, 30), life: R.range(0.2, 0.35) }); }
          for (let i = 0; i < 10; i++) { const b = a + Math.PI + R.range(-1, 1), sp = R.range(60, 160); w.ps.spawn(P.DUST, 0, 0, Math.cos(b) * sp, Math.sin(b) * sp, R.range(0.3, 0.5), R.pick([WIND[3], WIND[4]]), R.range(2.5, 4)); }
        }
        const k = (1 - fade()) * more;
        /* air streaks peeling off the bands and left hanging, eddies spinning off them, puffs of wind */
        for (let i = w.count(dt, 0.14 * k, 0); i > 0; i--) { const sd = R.sign(), [x, y] = w.on(...along(a, -R.range(0, L), sd * R.range(12, 24))), [vx, vy] = along(a, 0, sd * R.range(10, 30)); w.bit({ k: 'air', x, y, vx, vy, a, len: R.range(18, 40), life: R.range(0.2, 0.32) }); }
        for (let i = w.count(dt, 0.04 * k, 0); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(L * 0.6, L * 1.2), R.sign() * R.range(4, 12))); w.bit({ k: 'eddy', x, y, spin: R.range(0, TAU), r: R.range(2, 4), life: R.range(0.25, 0.4) }); }
        for (let i = w.count(dt, 0.03 * k, 0); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(L * 0.8, L * 1.3), R.range(-8, 8))); w.ps.spawn(P.DUST, x, y, R.range(-10, 10), R.range(-10, 10), R.range(0.3, 0.5), R.pick([WIND[2], WIND[3]]), R.range(2.5, 4.5)); }
        for (let i = w.count(dt, 0.05 * k, 0); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, 10), R.range(-4, 4))); w.ps.spawn(P.STAR, x, y, 0, -R.range(3, 10), R.range(0.25, 0.4), WIND[4], R.chance(0.4) ? 1.6 : 0.8); }
      },
      drawBack(p) {
        if (charging() || flew < 0) return;
        const a = snapAng(aimOf(o)), A = al();
        p.glowLine(0, 0, ...along(a, -L * z * 1.5 * stretchOf(t - flew + GATHER), 0), 26 * z, WIND[3], 0.35 * A);
        bands(p, a, t, A, false, z);
      },
      draw(p) {
        const a = snapAng(aimOf(o));
        if (charging()) {   /* the wind spirals in round the arrow forming at the bow */
          const k = clamp(1 - o.aim.charge / CHARGE);
          for (const s of spiral) for (let q = 0; q < 14; q++) {
            const f = q / 14, b = s.b + t * 9 + f * s.len, r = (16 + 46 * (1 - k)) * s.r * (1 - f * 0.25);
            p.dot(Math.cos(b) * r, Math.sin(b) * r * 0.7, f < 0.3 ? WIND[4] : WIND[3], (1 - f) * (0.4 + 0.5 * k));
          }
          w.ps.draw(p, 'front');
          p.glow(0, 0, 18 + 30 * k, WIND[3], 0.3 + 0.4 * k);
          bigArrow(p, a, 0.2 + 0.6 * k);
          if (k > 0.6) sparkle(p, 0, 0, 1 + 6 * (k - 0.6) / 0.4, WHITE, WIND[4], 0.6);   /* the glint at its tip */
          return;
        }
        const A = al();
        for (const b of w.bits) {
          const u = b.age / b.life;
          if (b.k === 'air') { const len = b.len * (0.5 + u), ex = b.x - Math.cos(b.a) * len, ey = b.y - Math.sin(b.a) * len; p.line(b.x, b.y, ex, ey, u < 0.35 ? WIND[4] : WIND[3], 0.9 * (1 - u) * A); }
          else if (b.k === 'eddy') { const r = b.r + u * 3; for (let i = 0; i < 6; i++) p.dot(b.x + Math.cos(b.spin + u * 12 + i * 0.45) * r, b.y + Math.sin(b.spin + u * 12 + i * 0.45) * r, WIND[3], (1 - u) * (1 - i * 0.14) * A); }
        }
        w.ps.draw(p, 'back');
        p.glow(0, 0, 36 * z, WIND[3], 0.55 * A); p.glow(0, 0, 14 * z, WHITE, 0.45 * A);
        bigArrow(p, a, A, z);
        bands(p, a, t, A, true, z);
        if (crit) { const g = (t * 2.5) % 1; sparkle(p, ...along(a, -L0 * z * g, 0), 2 + 3 * Math.sin(g * Math.PI), WHITE, WIND[4], 0.6 * A); }
        w.ps.draw(p, 'front');
        lights.draw(p);
      },
    };
  },
};

/* the small wind explosion on each enemy it goes through: a pinch, a squashed flash, streaks of wind curling out round it,
   puffs and motes blown off */
export const WIND_BURST = {
  meta: (() => { const m = HIT_META('Wind burst', WIND, 0.55); return { ...m, size: [144, 144], origin: [72, 72], options: { ...m.options, big: false } }; })(),
  create(o) {
    const R = new Rng(o.seed || 1), d = dirOf(o), ps = new Particles({ rng: R, sparks: [WHITE, WIND[4], WIND[3]] }), lights = new Lights();
    const Z = o.big ? 1.5 : 1, N = o.big ? 10 : 7;   /* a critical shot's: bigger, more */
    const curls = Array.from({ length: N }, (_, i) => ({ b: i / N * TAU + R.range(-0.3, 0.3), r: R.range(26, 38) * Z, len: R.range(1, 1.5), turn: R.sign() * R.range(1.5, 2.6) }));
    let t = 0, blown = false;
    return {
      update(dt) {
        t += dt;
        if (!blown && t > 0.04) {
          blown = true; lights.add(0, 0, 34 * Z, WIND[3], 0.7, 0.2);
          for (let i = 0; i < 10 * Z; i++) { const b = R.range(0, TAU) * 0.5 + d - Math.PI / 2 + R.range(-0.4, 0.4), sp = R.range(60, 140); ps.spawn(P.DUST, 0, 0, Math.cos(b) * sp, Math.sin(b) * sp * 0.8, R.range(0.3, 0.5), R.pick([WIND[3], WIND[4]]), R.range(2, 3.5)); }
          for (let i = 0; i < 8 * Z; i++) { const b = R.range(0, TAU), sp = R.range(90, 180) * Z; ps.spawn(P.SPARK, 0, 0, Math.cos(b) * sp, Math.sin(b) * sp, R.range(0.15, 0.3), WHITE, 1); }
          for (let i = 0; i < 5; i++) { const b = R.range(0, TAU), sp = R.range(20, 50); ps.spawn(P.STAR, 0, 0, Math.cos(b) * sp, Math.sin(b) * sp, R.range(0.25, 0.4), WIND[4], R.chance(0.5) ? 1.6 : 0.8); }
        }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        if (t < 0.04) { const k = 1 - t / 0.04; p.glow(0, 0, 14 * k + 4, WIND[3], 0.6); p.dot(0, 0, WHITE); return; }   /* the pinch */
        const u = clamp((t - 0.04) / 0.4), out = ease.outCubic(u);
        if (u < 0.2) { const s = 1 - u / 0.2; p.ellipse(0, 0, 4 * s + 1, 8 * s + 1, WHITE); p.glow(0, 0, 22, WIND[3], 0.6 * s); }   /* the flash, squashed across the blow */
        if (u < 0.6) { const k = 1 - u / 0.6; p.glow(0, 0, 10 + 22 * out, WIND[3], 0.35 * k); }
        for (const c of curls) for (let q = 0; q < 18; q++) {   /* streaks of wind curling out, a ribbon thinning to its tail */
          const f = q / 18, r = c.r * out * (1 - f * 0.35) + 3, b = c.b + c.turn * out + f * c.len * -Math.sign(c.turn), x = Math.cos(b) * r, y = Math.sin(b) * r * 0.8, A = (1 - f) * (1 - u);
          p.dot(x, y, f < 0.25 ? WHITE : f < 0.6 ? WIND[4] : WIND[3], A);
          if (f < 0.6) p.dot(x - Math.cos(b), y - Math.sin(b) * 0.8, WIND[3], A * 0.7);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
