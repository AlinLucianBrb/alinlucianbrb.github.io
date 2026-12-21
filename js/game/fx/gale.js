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
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { shape, snapAng, stretchOf, along, aimOf, dirOf, Wake, HIT_META, GATHER } from './shots.js';
import { WOOD, STEEL, OUT } from './weapons.js';
import { WINDS, windOf, gust } from './gust.js';
import { wideDisc, softRing } from './wide.js';

const AZURE = WINDS.azure;

const CHARGE = 0.35, L0 = 122, S0 = 3.4, L = L0, CRIT = CRIT_BIG;   /* CRIT: a critical shot's size */   /* the wind-up (ultimates.js), the arrow's length and how much thicker than an arrow */

/* the big arrow, its tip at (0, 0) pointing along a: a steel head, a shaft, wind-blue fletching; al: how much shows */
function bigArrow(p, a, al, z = 1, WIND = AZURE) {   /* z: a critical shot's is bigger */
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
function bands(p, a, t, al, front, z = 1, WIND = AZURE) {
  const L = L0 * z;
  for (let k = 0; k < 2; k++) {
    let prev = null;
    for (let x = 14; x > -L * 1.35; x -= 1) {
      const ph = t * 20 - x * 0.085 + k * Math.PI, depth = Math.cos(ph), tail = clamp(1 + x / (L * 1.35));
      const r = (8 + 18 * Math.min(1, (14 - x) / 34) * (0.55 + 0.45 * tail)) * z, v = Math.sin(ph) * r;
      if ((depth >= 0) !== front) { prev = null; continue; }
      const A = al * Math.min(1, tail * 1.6) * (front ? 1 : 0.75), c = front ? (depth > 0.7 ? WHITE : depth > 0.3 ? WIND[4] : WIND[3]) : depth < -0.6 ? WIND[1] : WIND[2];
      const th = front ? 6 : 4;   /* a ribbon: lit edge, body, soft inner edge, joined to the last point */
      const pts = [];
      for (let j = 0; j < th; j++) {
        const o = v + (v < 0 ? j : -j), [xx, yy] = along(a, x, o);
        if (prev && prev[j]) p.line(prev[j][0], prev[j][1], xx, yy, j === 0 ? c : front ? WIND[3] : WIND[1], A * (1 - j * 0.13));
        pts.push([xx, yy]);
      }
      prev = pts;
    }
  }
}
export const GALE_ARROW = {
  meta: { name: 'Gale arrow', size: [420, 420], origin: [210, 210], duration: 30, loop: false, fps: 0, options: { palette: AZURE, aim: null, seed: 1 } },
  create(o) {
    const WIND = windOf(o);
    const R = new Rng(o.seed || 1), w = new Wake(o, R, [WHITE, WIND[4], WIND[3], WIND[2]]), lights = new Lights();
    w.far = 205;
    const spiral = Array.from({ length: 12 }, (_, i) => ({ b: i / 12 * TAU + R.range(-0.2, 0.2), r: R.range(0.8, 1.2), len: R.range(0.6, 1.1) }));
    /* a critical shot (aim.crit, known when he looses it): bigger, twice the wind, a brighter flash, a glint along it */
    const crit = !!(o.aim && o.aim.crit), z = crit ? CRIT : 1, more = crit ? CRIT_MORE : 1;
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
        gust(p, a, Math.min(190, L * 1.5) * z, 13 * z, WIND, t * 0.6, 0.85 * A);   /* the gale it drags */
        bands(p, a, t, A, false, z, WIND);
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
          bigArrow(p, a, 0.2 + 0.6 * k, 1, WIND);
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
        bigArrow(p, a, A, z, WIND);
        bands(p, a, t, A, true, z, WIND);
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
  meta: (() => { const m = HIT_META('Wind burst', AZURE, 0.7); return { ...m, size: [224, 224], origin: [112, 112], options: { ...m.options, big: false } }; })(),
  create(o) {
    const WIND = windOf(o), R = new Rng(o.seed || 1), d = dirOf(o), ps = new Particles({ rng: R, sparks: [WHITE, WIND[4], WIND[3]] }), lights = new Lights();
    const Z = o.big ? 2 : 1.45, N = o.big ? 11 : 8;   /* a critical shot's: bigger, more */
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
        for (const c of curls) for (let q = 0; q < 34; q++) {   /* streaks of wind curling out, a ribbon thinning to its tail */
          const f = q / 34, r = c.r * out * (1 - f * 0.35) + 3, b = c.b + c.turn * out + f * c.len * -Math.sign(c.turn), x = Math.cos(b) * r, y = Math.sin(b) * r * 0.8, A = Math.min(1, (1 - f) * 2.2) * Math.min(1, (1 - u) * 1.8);
          p.dot(x, y, f < 0.25 ? WHITE : f < 0.6 ? WIND[4] : WIND[3], A);
          for (let th = 1; th < 5 * (1 - f); th++) p.dot(x - Math.cos(b) * th, y - Math.sin(b) * 0.8 * th, th < 2 ? WIND[4] : th < 3 ? WIND[3] : WIND[2], A);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* The Ranger form's Ricochet ring (Dec 15: "a ring of spinning wind that shows that the arrows can't escape"): a low wall of
   wind turning round the ring's edge, like the library Tornado's bands laid round a circle: streaks of wind racing round it
   at a few heights, two ways, dust and motes carried round with them. It whirls up out of a gust (opening past its size,
   then settling), and as it ends it slows, loosens and blows apart outward.
   aim: R, its radius in effect px; left, life: its seconds left and in all. Drawn with the zone (render.js ZONE_DRAW).
   The Boomerang form's Spinning blade uses it round the hero too (Dec 15: "spinning air around the hero and boomerangs
   guiding them in which direction to spin"): aim.spin (radians a second, the blades' own) turns all of it one way with
   them, and aim.leads (the blades' angles) puts a bright wake of air dragged round behind each blade. */
export const WIND_RING = {
  meta: { name: 'Wind ring', size: [560, 560], origin: [280, 280], duration: 60, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const WIND = windOf(o), R0 = new Rng(o.seed || 1), aim = o.aim || {}, ps = new Particles({ rng: R0 });
    /* the streaks: each a stretch of the circle at its own height, speed and way round */
    const streaks = Array.from({ length: 26 }, (_, i) => ({ b: R0.range(0, TAU), len: R0.range(0.6, 1.3), h: R0.range(0, 30), sp: (i % 4 === 3 ? -1 : 1) * R0.range(3.5, 6), dr: R0.range(-0.06, 0.06), th: R0.chance(0.5) ? 3 : 2 }));
    let t = 0;
    const R = () => aim.R || 120;
    return {
      update(dt) {
        t += dt;
        const r = R(), end = clamp(1 - (aim.left === undefined ? 1 : aim.left) / 0.4);
        for (const s of streaks) s.ph = (s.ph || 0) + (aim.spin ? aim.spin * Math.abs(s.sp) / 4.75 : s.sp) * (1 - 0.6 * end) * dt;   /* slowing as it ends */
        for (let i = 0; i < (dt * 60 * (1 - end)) | 0 || (R0.chance(dt * 40) ? 1 : 0); i++) {   /* dust and motes carried round */
          const b = R0.range(0, TAU), v = R0.range(150, 260);
          ps.spawn(R0.chance(0.6) ? P.DUST : P.MOTE, Math.cos(b) * r, Math.sin(b) * r - R0.range(0, 14), -Math.sin(b) * v, Math.cos(b) * v, R0.range(0.25, 0.45), R0.pick([WIND[2], WIND[3], WIND[4]]), R0.range(1.5, 3));
        }
        ps.update(dt);
      },
      drawBack(p) { wall(p, false); },
      draw(p) { wall(p, true); },
    };
    /* the ground inside: lit in its colour so the reach shows; the Ranger's has chevrons pointing in, pulsing toward the middle
       (nothing gets out), the Boomerang's curved arms of air sweeping round with the blades */
    function floor(p, r, A) {
      wideDisc(p, 0, 0, r - 2, WIND[1], 0.2 * A); softRing(p, 0, 0, r - 6, 16, WIND[2], 0.28 * A);
      if (aim.spin) {
        const way = Math.sign(aim.spin), a0 = aim.leads ? aim.leads[0] : t * 5, n = Math.max(3, (aim.leads || []).length);
        for (let i = 0; i < n; i++) for (let q = 0; q < r * 0.72; q += 0.8) { const f = q / (r * 0.72), b = a0 + i / n * TAU - way * (0.35 + f * 1.5), rr = r - 5 - q, w = 5 * (1 - f); for (let v = 0; v < w; v += 0.8) p.dot(Math.cos(b) * (rr - v), Math.sin(b) * (rr - v), f < 0.3 && v < 2 ? WIND[4] : v < w * 0.6 ? WIND[3] : WIND[2], A * Math.min(1, (1 - f) * 1.8)); }
        return;
      }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
        const b = i / 8 * TAU + t * 0.5, u = (t * 1.4 + j * 0.5) % 1, rr = r * (0.93 - 0.3 * u), k = Math.sin(Math.PI * u) * A, ca = Math.cos(b), sa = Math.sin(b);
        for (let v = -9; v <= 9; v += 0.7) for (let w = 0; w < 4; w += 0.8) { const q = rr + Math.abs(v) * 0.8 + w; p.dot(ca * q - sa * v, sa * q + ca * v, w < 1.2 ? WIND[4] : w < 2.8 ? WIND[3] : WIND[2], k); }
      }
    }
    function wall(p, front) {   /* the near half over the enemies, the far half under them */
        const r0 = R(), left = aim.left === undefined ? 1 : aim.left, open = ease.outBack(clamp(t / 0.3), 1.6), end = clamp(1 - left / 0.4);
        const r = r0 * (0.55 + 0.45 * open) * (1 + 0.35 * ease.inQuad(end)), A = 1 - end;
        if (front) ps.draw(p, 'front');
        else floor(p, r, A);
        for (const s of streaks) {
          const way = aim.spin ? Math.sign(aim.spin) : Math.sign(s.sp);
          let prev = null;
          for (let q = 0; q <= 24; q++) {
            const f = q / 24, b = s.b + (s.ph || 0) - way * f * s.len, rr = r * (1 + s.dr), x = Math.cos(b) * rr, y = Math.sin(b) * rr - s.h * (1 + end);
            if ((Math.sin(b) > 0) !== front) { prev = null; continue; }   /* the near half over, the far half under */
            const c = f < 0.15 ? WHITE : f < 0.5 ? WIND[4] : WIND[3], al = Math.min(1, (1 - f) * 2.4) * A * (front ? 1 : 0.85);
            if (prev) { p.line(prev[0], prev[1], x, y, c, al); p.line(prev[0], prev[1] + 1, x, y + 1, f < 0.3 ? WIND[4] : WIND[3], al * 0.85); p.line(prev[0], prev[1] + 2, x, y + 2, WIND[2], al * 0.9); if (s.th > 2) p.line(prev[0], prev[1] + 3, x, y + 3, WIND[1], al * 0.8); }
            prev = [x, y];
          }
        }
        if (aim.leads) for (const L of aim.leads) for (const [h, w2] of [[2, 6], [12, 5], [22, 4]]) {   /* each blade drags a wake of air round behind it */
          const way = Math.sign(aim.spin || 1);
          let prev = null;
          for (let q = 0; q <= 20; q++) {
            const f = q / 20, b = L - way * (0.15 + f * 1.8), x = Math.cos(b) * r, y = Math.sin(b) * r - h * (1 - 0.5 * f);
            if ((Math.sin(b) > 0) !== front) { prev = null; continue; }
            const c = f < 0.3 ? WHITE : f < 0.65 ? WIND[4] : WIND[3], al = Math.min(1, (1 - f) * 1.4) * A;
            if (front && q === 2 && h === 2) { p.glow(x, y - 8, 26, WIND[3], 0.4 * A); if (aim.crit) { p.glow(x, y - 8, 38, WHITE, 0.2 * A); sparkle(p, x, y - 8, 3 + 2 * Math.sin(t * 25), WHITE, WIND[4], 0.6 * A); } }   /* a critical blade: a brighter heart */   /* the air piling up behind the blade */
            if (prev) for (let k = 0; k < w2; k++) p.line(prev[0], prev[1] + k, x, y + k, k === 0 ? c : k < w2 * 0.5 ? WIND[3] : WIND[2], al * (k ? 0.85 : 1));
            prev = [x, y];
          }
        }
        if (!front) { for (let i = 0; i < 32; i++) { const b = i / 32 * TAU, x = Math.cos(b) * r, y = Math.sin(b) * r; p.glow(x, y - 10, 20, WIND[3], 0.2 * A); }   /* the wall's soft light */
          for (let q = 0; q < 96; q++) { const b = q / 96 * TAU, b2 = (q + 1) / 96 * TAU; p.line(Math.cos(b) * r, Math.sin(b) * r, Math.cos(b2) * r, Math.sin(b2) * r, WIND[3], 0.9 * A); p.line(Math.cos(b) * (r - 1), Math.sin(b) * (r - 1), Math.cos(b2) * (r - 1), Math.sin(b2) * (r - 1), WIND[2], 0.8 * A); } }   /* its foot on the ground */   /* the wall's soft light */
    }
  },
};

/* Where an arrow bounces off the ring's wall (Dec 15: "when arrows bounce out they should be pushed by an effect"): the wall
   bulges, a gust shoves the arrow back in: streaks of wind along the new way, a puff, a flash on the wall.
   dir: the arrow's new way (into the ring). */
export const WIND_PUSH = {
  meta: (() => { const m = HIT_META('Wind push', AZURE, 0.4); return { ...m, size: [128, 128], origin: [64, 64] }; })(),
  create(o) {
    const WIND = windOf(o), R = new Rng(o.seed || 1), d = dirOf(o), ps = new Particles({ rng: R }), lights = new Lights();
    lights.add(0, 0, 34, WIND[3], 0.8, 0.18); lights.add(0, 0, 12, WHITE, 0.6, 0.08);
    for (let i = 0; i < 12; i++) { const b = d + R.range(-0.7, 0.7), sp = R.range(70, 170); ps.spawn(P.DUST, 0, 0, Math.cos(b) * sp, Math.sin(b) * sp, R.range(0.2, 0.35), R.pick([WIND[3], WIND[4]]), R.range(1.5, 2.8)); }
    const gusts = Array.from({ length: 8 }, () => ({ v: R.range(-10, 10), len: R.range(16, 30), sp: R.range(160, 280), d: R.range(0, 0.05) }));
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      draw(p) {
        /* the wall bulging out where it was struck, then springing back: an arc across the blow */
        if (t < 0.16) { const k = Math.sin(t / 0.16 * Math.PI), n = Math.cos(d), m = Math.sin(d); for (let q = -16; q <= 16; q++) for (let th = 0; th < 5; th++) { const off = -(14 * k) * (1 - (q / 16) ** 2) - 3 - th; p.dot(-n * off - m * q, -m * off + n * q, th > 2 ? WIND[2] : th ? WIND[3] : Math.abs(q) < 8 ? WHITE : WIND[4], 1 - t / 0.16); } }
        for (const g of gusts) { const u = clamp((t - g.d) / 0.25); if (u <= 0 || u >= 1) continue; const [x0, y0] = along(d, g.sp * (t - g.d), g.v), [x1, y1] = along(d, g.sp * (t - g.d) - g.len, g.v); p.line(x0, y0, x1, y1, u < 0.4 ? WHITE : WIND[4], 1 - u); p.line(x0, y0 + 1, x1, y1 + 1, WIND[3], (1 - u) * 0.7); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* Dec 15: "the enemies hit by it should also have an indicator, a wind spinning around them for a flash": a ring of wind
   whirls once round the enemy's middle on a tilted plane, behind it and back in front (the library Spin slash), flares,
   swells, and breaks into dots; a few specks flung off along the spin. dir: the blow, which way round it spins. */
export const WIND_SPIN = {
  meta: (() => { const m = HIT_META('Wind spin', WINDS.jade, 0.42); return { ...m, size: [184, 150], origin: [92, 75], options: { ...m.options, big: false } }; })(),
  create(o) {
    const WIND = windOf(o), Rg = new Rng(o.seed || 1), d = dirOf(o), way = Math.cos(d) >= 0 ? 1 : -1, ps = new Particles({ rng: Rg }), lights = new Lights();
    const Z = o.big ? 1.4 : 1, RX = 42 * Z, RY = 20 * Z, SW = 0.12,   /* Z: a critical hit's, bigger, with a third ring */ a0 = way > 0 ? Math.PI * 0.6 : Math.PI * 0.4;
    lights.add(0, 0, 26 * (o.big ? 1.5 : 1), WIND[3], o.big ? 0.8 : 0.55, 0.2);
    let t = 0, flung = false;
    const turn = u => 1 - Math.pow(1 - clamp(u / SW), 1.6);
    const ring = (p, front) => {
      const U = TAU * turn(t), f = clamp((t - SW) / 0.3), sw = 1 + 0.25 * ease.outCubic(f), al = t < SW ? 1 : 1 - f;
      for (const [k, h] of o.big ? [[1, 0], [0.82, -5], [1.15, 6]] : [[1, 0], [0.82, -4]]) {
        let prev = null;
        for (let q = 0; q <= 40; q++) {
          const u = q / 40 * U, b = a0 + way * u, x = Math.cos(b) * RX * k * sw, y = Math.sin(b) * RY * k * sw + h;
          if ((Math.sin(b) > 0) !== front) { prev = null; continue; }
          const lead = (U - u) / TAU;
          if (f > 0.3 && ((q * 7) % 5) < (f - 0.3) * 8) { prev = null; continue; }   /* breaking into dots */
          const c = t < SW + 0.04 ? (lead < 0.15 ? WHITE : WIND[4]) : f < 0.4 ? WIND[4] : WIND[3];
          if (prev) { p.line(prev[0], prev[1], x, y, c, al * (k < 1 ? 0.85 : 1)); for (let w = 1; w < (front ? 5 : 3) * (1 - lead * 0.7) * (1 - f * 0.8); w++) p.line(prev[0], prev[1] + w, x, y + w, w < 2 ? WIND[4] : w < 4 ? WIND[3] : WIND[2], al * 0.95); }
          prev = [x, y];
        }
      }
    };
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (!flung && t >= SW) { flung = true; for (let i = 0; i < 8 * Z * Z; i++) { const b = Rg.range(0, TAU), x = Math.cos(b) * RX, y = Math.sin(b) * RY, v = Rg.range(60, 110); ps.spawn(R0chance(Rg) ? P.DUST : P.SPARK, x, y, -Math.sin(b) * v * way, Math.cos(b) * v * way * 0.4, Rg.range(0.15, 0.3), Rg.pick([WHITE, WIND[4], WIND[3]]), Rg.range(1, 2)); } }
      },
      drawBack(p) { ring(p, false); },
      draw(p) { ring(p, true); ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};
const R0chance = R => R.chance(0.6);
