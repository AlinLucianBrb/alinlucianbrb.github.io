/* The Witch Doctor (Dec 19 notes: "launches a poisonous dart, leaving a trail, that attacks the enemy and creates particles to
   indicate which enemies have been linked to that target"; "a big swarm of flies, leaving a poisonous trail behind"), after the
   library's Toxic puddle, Poison cloud and Acid splash (the Poacher's tar, venom.js TAR) and its Haste motes:
   - HEX_DART: a bone blowdart wet with poison, green feathers at its tail; drops and vapour hang behind it.
   - LINK_FX (drawn every frame while a Voodoo link lasts): living green threads (Dec 21 night: swaying, swelling, thinning) from the one the dart hit to each enemy linked to it,
     motes of poison running along them both ways, and the same motes circling every linked enemy, more round the first.
   - FLIES (drawn every frame): the swarm: a big dark cloud of flies with a green haze, stretched the way it flies, stragglers
     streaming behind. FOUL: one stretch of the trail it leaves: drops of poison on the road, thin gas and curling vapour, a few flies that stayed behind.
     FLY_BITE: on each enemy inside the swarm: flies burst off it, a spurt of green.
   Disney's rules: the dart swells at the hand, the threads shoot out from the one hit, the gas bubbles before it spreads
   (anticipation); the dart and the swarm stretch as they fly (squash and stretch); drops, motes and stragglers trail on and the
   gas thins slowly (follow-through); the dart fast, the gas slow (timing); threads sag and sway, flies and motes circle (arcs). */
import { Particles, Lights, P, Rng, rng, hex, mix, clamp, lerp, smooth, ease, sparkle, noise, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { gasPuff, bubble } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { shape, snapAng, stretchOf, along, aimOf, dirOf, gather, Wake, SHOT_META, HIT_META, GATHER } from './shots.js';
import { ribbon } from './venom.js';
import { JADE } from './shamans.js';
import { gust } from './gust.js';
import { FLOOR, WRAP } from './floor.js';

const TAR = JADE, TAIL = [JADE[2], JADE[3], JADE[5], JADE[6], JADE[7]];   /* Dec 20: spirit green, his own (it was the Poacher's yellow-green, lost on goblins and grass) */
const BONE = ['#4a3a28', '#b8a480', '#f0e4c4'].map(hex), OUT = hex('#141a10'), FEATHER = ['#2e5a1c', '#6aa82a', '#c8f070'].map(hex);
const FLY = ['#0a0e06', '#1c240e', '#3a4a1a'].map(hex), WING = hex('#cfe0b0');

export const HEX_DART = {
  meta: SHOT_META('Poison blowdart', TAR, 170),
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), B = crit ? 1.7 * CRIT_BIG : 1.7, w = new Wake(o, R, [WHITE, TAR[7], TAR[6]]);
    w.far = 82; let t = 0, far = 0;
    return {
      update(dt) {
        t += dt; w.step(dt); if (t < GATHER * 0.5) return; far += w.flown;
        const a = aimOf(o), k = crit ? 1.8 : 1;
        for (let i = w.count(dt, 0.3 * k, 16 * k); i > 0; i--) {
          const [x, y] = w.on(...along(a, -R.range(0, 14) * B, R.range(-2, 2)));
          if (R.chance(0.45)) w.ps.spawn(P.VAPOUR, x, y, R.range(-7, 7), -R.range(3, 14), R.range(0.3, 0.55), R.pick([TAR[4], TAR[5], TAR[6]]), R.range(2.5, 4.5) * Math.sqrt(k));
          else w.bit({ x, y, vx: R.range(-10, 10), vy: -R.range(0, 20), life: R.range(0.3, 0.5), r: R.chance(0.35) ? 2 : 1, move: (b, d) => { b.vy += 220 * d; } });
        }
      },
      drawBack(p) { w.ps.draw(p, 'back'); if (t >= GATHER * 0.5) gust(p, aimOf(o), Math.min(80, far), 3.4 * B, TAIL, t); },
      draw(p) {
        if (t < GATHER * 0.5) { gather(p, t * 2, TAR[7], TAR[6], TAR[6]); return; }
        const a = snapAng(aimOf(o)), s = stretchOf(t), L = 17 * B * s;

        p.glowLine(0, 0, ...along(a, -34 * B, 0), 9 * B, TAR[6], 0.45);
        w.ps.draw(p, 'front');
        for (const b of w.bits) { const u = b.age / b.life; p.dot(b.x, b.y, u < 0.5 ? TAR[7] : TAR[6], 1 - u * 0.6); if (b.r > 1) { p.dot(b.x, b.y - 1, TAR[6]); p.dot(b.x + 1, b.y, TAR[5]); } }
        shape(p, ...along(a, -L / 2, 0), a, [-L / 2 - 3 * B, L / 2, -3.4 * B, 3.4 * B], (u, v) => {   /* the dart: a wet green point, a bone shaft, feathers */
          const back = L / 2 - u, av = Math.abs(v);
          if (back < 6 * B) return av <= 1.9 * B * Math.min(1, back / (4 * B)) ? (v < 0 ? TAR[7] : TAR[6]) : 0;
          if (back > L - 4 * B) return av <= Math.min(3.2 * B, (back - L + 5 * B) * 0.8) ? FEATHER[av < 0.8 ? 2 : v < 0 ? 1 : 0] : 0;
          return av <= 0.8 * B ? BONE[v < 0 ? 2 : 1] : 0;
        }, OUT);
        p.glow(0, 0, 13 * B, TAR[6], 0.5); if (crit) sparkle(p, 0, 0, 7 + 3 * Math.sin(t * 34), WHITE, TAR[7], 0.8);
      },
    };
  },
};

/* aim: list [{ x, y, h, r }] (effect px from the first, whose feet are the origin; list[0] is the one the dart hit), left (s) */
export const LINK_FX = {
  meta: { name: 'Voodoo link', size: [460, 400], origin: [230, 230], duration: 60, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, TAR[7], TAR[6]] }), S = o.seed || 1;
    let t = 0, popped = 0;
    const mid = q => [q.x, q.y - q.h * 0.45];
    return {
      update(dt) {
        t += dt; ps.update(dt); const list = (o.aim && o.aim.list) || [];
        if (!popped && list.length) { popped = 1; const [x, y] = mid(list[0]); for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), v = R.range(30, 80); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), WHITE); } }
        if (popped === 1 && t > 0.2) { popped = 2; for (const q of list.slice(1)) { const [x, y] = mid(q); for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), v = R.range(25, 70); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), WHITE); } } }   /* the thread takes hold */
      },
      draw(p) {
        const m = o.aim || {}, list = m.list || [], f = clamp((m.left ?? 4) / 0.4); if (list.length < 1 || f < 0.03) return;
        const [x0, y0] = mid(list[0]), reach = ease.outCubic(clamp(t / 0.2));
        list.forEach((q, i) => {
          if (!i) return;
          const [x1, y1] = mid(q), L = Math.hypot(x1 - x0, y1 - y0), sag = Math.min(16, 4 + L * 0.1), sw = Math.min(10, L * 0.08), nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1), at = u => { const b = Math.sin(u * Math.PI) * sw * Math.sin(t * 2.4 + i * 2 + u * 3); return [lerp(x0, x1, u) + nx * b, lerp(y0, y1, u) + Math.sin(u * Math.PI) * (sag + 2 * Math.sin(t * 2.6 + i * 2)) + ny * b]; };   /* it sags and sways, the bend running along it */
          /* Dec 21 night (CLOUD-TASKS 8, fluid like Soul drain): the thread is living poison: it sways, swells and thins as
             waves run along it (out from the one hit), a dark body, a green rim, a bright core where it is thick */
          const n = Math.max(6, Math.ceil(L * reach / 1.4));
          for (const pass of [0, 1, 2]) for (let j = 0; j <= n; j++) {
            const u = j / n * reach, [x, y] = at(u), w = (1.6 + 2.1 * Math.sin(Math.PI * u) + 1.2 * Math.sin(u * L * 0.11 - t * 7 + i)) * (1 + 0.18 * Math.sin(t * 4 + i * 1.7)) * f; if (w < 0.4) continue;
            if (pass === 0) p.disc(x, y, w + 1, TAR[5], 0.9); else if (pass === 1) p.disc(x, y, w * 0.7, TAR[1], 0.95); else if (w > 2) p.disc(x, y, w * 0.28, TAR[7], 1);
          }
          p.glowLine(x0, y0 + sag * 0.5, lerp(x0, x1, reach), lerp(y0, y1, reach) + sag * 0.5, 6, TAR[6], 0.3 * f);
          if (reach >= 1) for (let j = 0, n = Math.max(2, Math.round(L / 16)); j < n; j++) {   /* poison running along it, out and back */
            const dir = j % 2 ? 1 : -1, u = (((t * 0.75 * dir + j / n) % 1) + 1) % 1, [x, y] = at(u), big = j % 3 === 0;
            p.glow(x, y, big ? 9 : 6, TAR[6], 0.6 * f); p.circle(x, y, (big ? 4.4 : 3.2) * f, TAR[1]); p.circle(x, y, (big ? 3.4 : 2.2) * f, TAR[5]); p.circle(x, y, (big ? 2 : 1.2) * f, TAR[7]);
          } else { const [x, y] = at(reach); p.circle(x, y, 2, WHITE); p.glow(x, y, 8, TAR[7], 0.7); }
        });
        list.forEach((q, i) => {   /* each linked enemy: motes circling it, a ring of light under them */
          const born = i ? smooth(0.15, 0.3, t) : smooth(0, 0.12, t); if (born <= 0) return;
          const n = i ? 4 : 7, rx = clamp(q.h * 0.34, 9, 22), [cx, cy] = mid(q);
          for (let k = 0; k < 110; k++) { const g = k / 110 * TAU + t * 1.6; if (k % 22 < 16 * f * born) for (const e of [0, 1]) p.dot(q.x + Math.cos(g) * (rx * 1.15 - e), q.y + Math.sin(g) * (rx * 1.15 - e) * FLOOR, e ? TAR[4] : TAR[6]); }
          for (let k = 0; k < n; k++) {
            const g = k / n * TAU + t * 2.6 * (i % 2 ? -1 : 1), y = cy + Math.sin(g) * rx * WRAP + Math.sin(t * 2 + k * 1.9 + i) * q.h * 0.22, x = cx + Math.cos(g) * rx * born;
            const far = Math.sin(g) < -0.2; p.glow(x, y, 5, TAR[6], (far ? 0.2 : 0.45) * f); p.dot(x, y, far ? TAR[5] : TAR[7], f); if (!far) { p.circle(x, y, 2 * f, TAR[6]); p.dot(x, y, WHITE, f); }
            for (let z = 1; z < 4; z++) p.dot(cx + Math.cos(g - z * 0.16 * (i % 2 ? -1 : 1)) * rx * born, y + 0.4 * z, TAR[5], (1 - z / 4) * f);
          }
        });
        ps.draw(p, 'front');
      },
    };
  },
};

/* a soft patch lying flat, its colour mixed in (an ellipse with low alpha would turn into dots) */
function pool(p, x, y, rx, ry, c, a) { if (rx < 1 || ry < 1 || a < 0.02) return; for (let j = -Math.ceil(ry); j <= ry; j++) { const w = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); for (let i = -Math.floor(w); i <= w; i++) p.blend(x + i, y + j, c, a); } }
/* a fly, 3 px of body and a blur of wings */
function fly(p, x, y, face, wing, big, a = 1) {
  x = Math.round(x); y = Math.round(y);
  p.dot(x, y, FLY[0], a); p.dot(x - face, y, FLY[1], a); if (big) { p.dot(x, y + 1, FLY[1], a); p.dot(x + face, y, FLY[2], a); p.dot(x - face, y + 1, FLY[0], a); p.dot(x - face * 2, y, FLY[1], a); }
  if (wing) { p.dot(x, y - 1, WING, 0.9 * a); p.dot(x - face, y - 1, WING, 0.7 * a); if (big) p.dot(x - face * 2, y - 2, WING, 0.6 * a); }
}
/* aim: r (its reach, effect px) */
export const FLIES = {
  meta: { ...SHOT_META('Plague of flies', TAR, 380), duration: 120 },
  create(o) {
    const R = new Rng(o.seed || 1), K = () => ((o.aim && o.aim.r) || 68) / 68, w = new Wake(o, R, [TAR[7], TAR[6], TAR[5]]); w.far = 180;
    const bugs = Array.from({ length: 210 }, (_, i) => ({ r: Math.sqrt(R.next()), ph: R.range(0, TAU), sp: R.range(2.5, 6.5) * R.sign(), y: R.range(-1, 1), wob: R.range(0, TAU), lag: R.chance(0.22) ? R.range(0.5, 1.7) : 0, big: R.chance(0.65), n: i }));
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        for (let i = w.count(dt, 0.1, 10); i > 0; i--) { const [x, y] = w.on(R.range(-40, 40) * K(), R.range(-44, 4) * K()); w.ps.spawn(P.VAPOUR, x, y, R.range(-10, 10), -R.range(2, 12), R.range(0.4, 0.8), R.pick([TAR[4], TAR[5], TAR[3]]), R.range(5, 9)); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        const k = K() * ease.outBack(clamp(t / 0.35)), a = aimOf(o), m = o.aim || {}, sp = clamp(Math.hypot(m.vx || 0, m.vy || 0) / 320), cx = Math.cos(a), cy = Math.sin(a), pulse = 1 + 0.06 * Math.sin(t * 7), breath = 1 + 0.16 * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 5.3);   /* Dec 21 night (CLOUD-TASKS 8): the swarm is alive: it swells and draws in, and its edge thins as flies roam out and come back */
        for (let i = 0; i < 9; i++) { const g = i * 2.4 + t * 0.7, d = (i % 3) * 17 * k; gasPuff(p, Math.cos(g) * d * breath - cx * 10 * i % 22, -22 * k + Math.sin(g) * d * FLOOR * breath, (20 + 5 * Math.sin(t * 2 + i)) * k * breath, 0.5, TAR[3], TAR[4], TAR[5]); }   /* the sick haze it flies in */
        p.glow(0, -22 * k, 92 * k, TAR[6], 0.4);
        w.ps.draw(p, 'front');
        for (const b of bugs) {
          const g = b.ph + t * b.sp, r = b.r * 64 * k * pulse * breath * (1 + 0.35 * b.r * b.r * Math.sin(t * 1.3 + b.wob)), back = b.lag * 62 * k * sp;   /* stragglers stream behind */
          let x = Math.cos(g) * r + Math.sin(t * 9 + b.wob) * 3, y = Math.sin(g * 1.27 + b.wob) * r * 0.62;
          const f = x * cx + y * cy; x += cx * f * 0.22 * sp - cx * back; y += cy * f * 0.22 * sp - cy * back;   /* stretched the way it flies */
          fly(p, x, y - 22 * k, -Math.sin(g) * b.sp > 0 ? 1 : -1, Math.floor(t * 30 + b.n) % 2, b.big);
        }
      },
    };
  },
};
/* a stretch of its trail: aim { left, life } */
export const FOUL = {
  meta: { name: 'Foul trail', size: [140, 130], origin: [70, 88], duration: 60, loop: true, fps: 15, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng((o.aim && o.aim.seed) || o.seed || 1), m = () => o.aim || {}, out = () => clamp((m().left ?? 2) / 0.7);
    const puffs = Array.from({ length: 5 }, () => ({ x: R.range(-34, 34), y: R.range(-18, 18), r: R.range(10, 19), ph: R.range(0, TAU), d: R.range(0, 0.2) })), blots = Array.from({ length: 5 }, () => ({ x: R.range(-26, 26), y: R.range(-16, 16), rx: R.range(12, 22), ry: R.range(11, 18) }));
    const wisps = Array.from({ length: 4 }, () => ({ x: R.range(-30, 30), y: R.range(-10, 14), life: R.range(0.9, 1.4), d: R.range(0, 1), len: R.range(14, 26), rise: R.range(26, 44), amp: R.range(2, 4.5), w: R.range(0.14, 0.26), ph: R.range(0, TAU) }));
    const bub = Array.from({ length: 3 }, () => ({ x: R.range(-28, 28), y: R.range(-14, 14), per: R.range(0.8, 1.4), ph: R.next(), r: R.range(1.6, 3.4) })), bugs = Array.from({ length: 4 }, () => ({ ph: R.range(0, TAU), sp: R.range(2, 4) * R.sign(), r: R.range(10, 30), y: -R.range(10, 36) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      drawBack(p) {   /* drops of poison left on the road, glowing */
        const f = out(), g = ease.outBack(clamp(t / 0.3));
        for (const b of blots) pool(p, b.x, b.y, b.rx * g, b.ry * g, TAR[3], 0.55 * f); for (const b of blots) pool(p, b.x - 1, b.y - 1, b.rx * 0.6 * g, b.ry * 0.5 * g, TAR[4], 0.45 * f);
        p.glow(0, 0, 50, TAR[6], 0.4 * f);
      },
      draw(p) {
        const f = out();
        for (const q of puffs) { const g = ease.outBack(clamp((t - q.d) / 0.35)), x = q.x + Math.sin(t * 1.3 + q.ph) * 6, y = q.y - 6 - 6 * t, r = q.r * g * (1 + 0.15 * t); pool(p, x, y, r, r * 0.9, TAR[4], 0.17 * f); pool(p, x - r * 0.15, y - r * 0.2, r * 0.6, r * 0.5, TAR[5], 0.17 * f); }   /* thin banks of gas drifting off it */
        for (const w of wisps) { const a = (t + w.d) % w.life; if (t + w.d >= w.life || t > w.d * 0.3) ribbon(p, w.x, w.y, a, w.life, w, 1.7 * f); }
        for (const b of bub) { const u = (t / b.per + b.ph) % 1; if (u < 0.8) bubble(p, b.x, b.y - 3 * u, b.r * ease.outCubic(u / 0.8), TAR[7], TAR[6], TAR[5], f); else for (const [x, y] of [[3, -2], [-3, -2], [0, -4]]) p.dot(b.x + x * (1 + u - 0.8), b.y + y, TAR[7], f); }
        for (const b of bugs) { const g = b.ph + t * b.sp; fly(p, Math.cos(g) * b.r, b.y + Math.sin(g * 1.4) * 7, Math.sin(g) > 0 ? 1 : -1, Math.floor(t * 15 + b.r) % 2, true, f); }
      },
    };
  },
};
export const FLY_BITE = {
  meta: HIT_META('Fly bites', TAR, 0.5),
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights(), d = dirOf(o), bugs = Array.from({ length: 12 }, () => { const a = R.range(0, TAU), v = R.range(40, 100); return { x: R.range(-8, 8), y: R.range(-12, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: R.range(0, TAU) }; });
    lights.add(0, 0, 24, TAR[6], 0.5, 0.2);
    for (let i = 0; i < 9; i++) { const a = d + R.range(-1.6, 1.6), v = R.range(30, 100); ps.spawn(P.GRIT, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.25, 0.4), R.pick([TAR[6], TAR[7], TAR[5]]), R.chance(0.4) ? 2 : 1); }
    for (let i = 0; i < 3; i++) ps.spawn(P.VAPOUR, R.range(-6, 6), R.range(-6, 4), R.range(-8, 8), -R.range(8, 18), R.range(0.3, 0.45), TAR[5], R.range(3, 5));
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); for (const b of bugs) { b.x += (b.vx + Math.sin(t * 30 + b.w) * 60) * dt; b.y += (b.vy + Math.cos(t * 26 + b.w) * 60) * dt; } },
      draw(p) { const k = clamp((0.5 - t) / 0.2); if (t < 0.08) sparkle(p, 0, 0, 9 * (1 - t / 0.08) + 2, TAR[7], TAR[6], 1); ps.draw(p, 'back'); ps.draw(p, 'front'); for (const b of bugs) fly(p, b.x, b.y, b.vx > 0 ? 1 : -1, Math.floor(t * 30) % 2, true, k); lights.draw(p); },
    };
  },
};
