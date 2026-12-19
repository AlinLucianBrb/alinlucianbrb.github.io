/* The base casters' shots and where they land (PROJECTILES-SPEC.md batch 1, Dec 11), made the way the pixelfx library's
   own effects are (plasma-explosion, zap-hit): a glowing head shaded in its colours, light added round it, and a trail of
   simulated particles (motes, sparks, flakes, embers, wisps of flame) left hanging in the air behind it.
   The Mage's fusion bolt (fire, ice and a spark twisting round each other), the Priest's bolt of light, the Warlock's skull
   flame, the Druid's whirling leaf, and the crystal shard for any other spell bolt without a look of its own.
   A shot follows its projectile (pixelfx.js drawShot): its head at the origin, pointing along o.aim.a (radians); o.aim.vx,
   vy is how fast it moves (frame px a second), so what it leaves behind is moved back each step and stays where it was
   dropped. Its shapes point in 16 directions drawn on the grid (never a turned picture).
   Disney's rules: a gather at the hand first (anticipation), the head long as it leaves then settling (stretch,
   follow-through), the trail lingering and drifting off (follow-through), light and leaf quick and small, the skull heavy
   and slow-bobbing (timing), the fusion's three circling, flames curling, leaves fluttering on curves (arcs).
   Each landing has its own move: the fusion bursts into fire, ice and sparks, the light opens into a star, the skull
   bursts into a dark fire, the leaf scatters into leaves, the shard shatters. Local px at the board's pixel. */
import { Particles, Lights, P, PF, Rng, rng, fit, hex, mix, bolt, forks, flare, sparkle, noise, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { softRing } from './wide.js';

const H = s => s.split(' ').map(hex);
/* the Pixel Lab references' own colours, dark to light */
export const VIOLET = H('#281154 #3a1174 #5819a3 #7529c6 #994eeb #c696f9 #dec0fc #fbfbfc');
export const GOLD = H('#7a3a14 #b45d19 #e38d1a #f3a728 #fac04b #fee19b #fef4dc #fdfdfd');
export const SHADOW = H('#090b1b #190f35 #34104b #5b0b64 #90048a #b107a3 #e04fc8 #f7c2ea');
export const LEAF = H('#0a241d #10412b #175b36 #408532 #6aa32f #90ba31 #adcc33 #f9f195');
export const FIRE = H('#3a0d05 #7a1d0a #c2361f #e8602a #ff8a3d #ffc35a #ffe9a0 #fffbe8');
export const ICE = H('#121a14 #1d4a70 #3f8fc4 #62b4e8 #8edcff #bfeeff #e8faff #ffffff');
export const SPARK = H('#2a1a40 #5a3a8a #8a5ad0 #b08af0 #d8c0ff #ece0ff #fbf2ff #ffffff');

export const SNAP = 16;
export const snapAng = a => Math.round(a / (TAU / SNAP)) * (TAU / SNAP);
export const GATHER = 0.06;   /* the gather at the hand before the shot shows whole */
/* the head's length as it leaves: long, then settling on 1 (stretch, follow-through) */
export const stretchOf = t => (t < GATHER ? 0.5 + 0.5 * t / GATHER : 1 + 0.35 * Math.exp(-(t - GATHER) * 14) * Math.cos((t - GATHER) * 30));

/* A shape lying along angle a around (x0, y0): shade(u, v) is the colour of the point u px ahead and v px to its side (0:
   none), tested at each pixel of the grid in its box ([ahead from, ahead to, side from, side to], turned with it); an
   outline of colour ol goes round it. */
const scratch = new Uint32Array(104 * 104);
export function shape(p, x0, y0, a, bx, shade, ol = 0, al = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  const c = Math.cos(a), s = Math.sin(a);
  let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9;
  for (const u of [bx[0], bx[1]]) for (const v of [bx[2], bx[3]]) { const x = u * c - v * s, y = u * s + v * c; xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y); }
  xa = Math.max(-50, Math.floor(xa) - 1); xb = Math.min(50, Math.ceil(xb) + 1); ya = Math.max(-50, Math.floor(ya) - 1); yb = Math.min(50, Math.ceil(yb) + 1);
  const n = xb - xa + 1, m = yb - ya + 1, b = scratch;
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const X = x + xa, Y = y + ya; b[y * n + x] = shade(X * c + Y * s, -X * s + Y * c) || 0; }
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const k = b[y * n + x];
    if (k) p.dot(x0 + x + xa, y0 + y + ya, k, al);
    else if (ol && ((x > 0 && b[y * n + x - 1]) || (x < n - 1 && b[y * n + x + 1]) || (y > 0 && b[(y - 1) * n + x]) || (y < m - 1 && b[(y + 1) * n + x]))) p.dot(x0 + x + xa, y0 + y + ya, ol, al);
  }
}
/* a point u ahead, v to the side, along angle a */
export const along = (a, u, v) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
export const aimOf = o => (o.aim ? o.aim.a : o.angle || 0), bigOf = o => (o.aim && o.aim.scale) || (o.aim && o.aim.big ? 1.3 : 1);   /* aim.scale: a size of its own (the Fusion orb) */
export const dirOf = o => (o.dir && Math.hypot(o.dir[0], o.dir[1]) > 0.01 ? Math.atan2(o.dir[1], o.dir[0]) : 0);

/* What a shot leaves behind: the library's particles plus its own bits (wisps of flame, little leaves), all moved back
   by the shot's own motion each step so they hang where they were dropped. drop(n per px flown + per s) spawns along the
   step's path. */
export class Wake {
  constructor(o, R, sparks) { this.o = o; this.R = R; this.ps = new Particles({ rng: R, sparks }); this.bits = []; this.acc = 0; }
  step(dt) {
    const m = this.o.aim || {}, dx = (m.vx || 0) * dt, dy = (m.vy || 0) * dt;
    this.dx = dx; this.dy = dy; this.flown = Math.hypot(dx, dy);
    if (dx || dy) { for (const q of this.ps.list) { q.x -= dx; q.y -= dy; } for (const b of this.bits) { b.x -= dx; b.y -= dy; } }
    this.ps.update(dt);
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; if ((b.age += dt) >= b.life) { this.bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; if (b.move) b.move(b, dt); }
    const far = this.far || 62; for (let i = this.ps.list.length - 1; i >= 0; i--) { const q = this.ps.list[i]; if (Math.abs(q.x) > far || Math.abs(q.y) > far) this.ps.list.splice(i, 1); }
  }
  /* how many to drop this step: perPx for each px flown, perS for each second (so a resting shot still sheds a little) */
  count(dt, perPx, perS) { this.acc += this.flown * perPx + dt * perS; const n = Math.floor(this.acc); this.acc -= n; return n; }
  /* a point on the path the head went along this step, plus (x, y) */
  on(x, y) { const f = this.R.next(); return [x - this.dx * f, y - this.dy * f]; }
  bit(b) { this.bits.push({ age: 0, vx: 0, vy: 0, ...b }); }
}
export const SHOT_META = (name, pal, size = 128) => ({ name, size: [size, size], origin: [size / 2, size / 2], duration: 30, loop: false, fps: 0, options: { palette: pal, aim: null, seed: 1 } });
/* the gather at the hand: a point of light swelling, light pulled in round it (anticipation) */
export function gather(p, t, c, tip, glowC) {
  const u = t / GATHER;
  sparkle(p, 0, 0, 1 + u * 2.5, c, tip, 0.5 + u * 0.4);
  p.glow(0, 0, 10 - u * 4, glowC, 0.35 + u * 0.3);
}

/* ---- the Mage's fusion bolt ---- */
const TWIST = 0.18;   /* seconds a turn of the three round each other (Dec 15: quicker, so the braid shows) */
export function fireball(p, x, y, a, t, B) {   /* a boiling ball of fire, a short tongue behind it */
  const r = 2.8 * B, boil = Math.floor(t * 20);
  shape(p, x, y, a, [-6 * B, r + 1, -r - 1, r + 1], (u, v) => {
    const d = Math.hypot(u, v), n = noise(Math.atan2(v, u) * 3 + boil * 0.7, 3) * 0.6;
    if (d <= r + n) return d < r * 0.45 ? FIRE[7] : d < r * 0.75 ? FIRE[6] : FIRE[5];
    const L = (5 + n * 2) * B;
    if (u < 0 && u > -L && Math.abs(v) <= r * (1 + u / L)) return Math.abs(v) < 1 ? FIRE[5] : FIRE[4];
    return 0;
  }, FIRE[2]);
  p.glow(x, y, 9 * B, FIRE[4], 0.5);
}
export function iceShard(p, x, y, a, B) {   /* a pale-blue crystal, lit on one face */
  shape(p, x, y, a, [-4.5 * B, 4.5 * B, -2 * B, 2 * B], (u, v) => (Math.abs(u) / (4.5 * B) + Math.abs(v) / (1.9 * B) <= 1 ? (Math.abs(v) < 0.6 ? ICE[7] : v < 0 ? ICE[6] : u > 0 ? ICE[4] : ICE[3]) : 0), ICE[1]);
  p.glow(x, y, 7 * B, ICE[4], 0.4);
}
export function spark(p, x, y, a, t, seed, B) {   /* a little arc of lightning re-struck every picture */
  const r = rng(seed, 9, Math.floor(t * 30)), [ax, ay] = along(a, -4 * B, 0), [bx, by] = along(a, 4 * B, 0);
  const path = bolt(r, x + ax, y + ay, x + bx, y + by, { jag: 0.45, depth: 3 });
  for (let i = 1; i < path.length; i++) {
    p.glowLine(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], 4, SPARK[3], 0.25);
    p.line(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], i > path.length / 2 ? WHITE : SPARK[5]);
  }
}
export const FUSION = {
  meta: SHOT_META('Fusion bolt', FIRE),
  create(o) {
    /* Dec 15: "bigger and more flashy, more particles. The three elements spinning around each other leaving a trail
       behind": half again as big, twice the embers, flakes and sparks, and each element draws a ribbon of its colour
       behind it, the three braided where they twisted round each other. A critical bolt (aim.crit, known when cast) is a
       third bigger again, with more of everything and a white glint (same colours, like a critical swing). */
    const crit = !!(o.aim && o.aim.crit), more = crit ? 3 : 2;
    const R = new Rng(o.seed), B = bigOf(o) * 1.5 * (crit ? 1.35 : 1), w = new Wake(o, R, ['#ffffff', '#ece0ff', '#b08af0', '#5a3a8a']);
    let t = 0;
    const pos = (k, a, at = t) => { const q = at / TWIST * TAU + k * TAU / 3; return { side: Math.sin(q) * 5 * B, depth: Math.cos(q), at: along(a, 0, Math.sin(q) * 5 * B) }; };
    const RIB = [[FIRE[7], FIRE[6], FIRE[5], FIRE[4]], [ICE[7], ICE[6], ICE[5], ICE[4]], [WHITE, SPARK[6], SPARK[5], SPARK[4]]];
    /* the braid: where each of the three was a moment ago, left behind on the path it flew (its twist at that time) */
    const braid = (p, a, front) => {
      const v = Math.hypot((o.aim && o.aim.vx) || 0, (o.aim && o.aim.vy) || 0);
      if (v < 30) return;
      const L = Math.min(90 * B, v * 0.3);
      for (let k = 0; k < 3; k++) {
        let prev = null;
        for (let s = 1; s <= L; s += 1.5) {
          const q = (t - s / v) / TWIST * TAU + k * TAU / 3, f = s / L, side = Math.sin(q) * 5 * B * (1 + 0.5 * f), [x, y] = along(a, -s, side);
          if ((Math.cos(q) > 0) !== front) { prev = null; continue; }
          const c = RIB[k][Math.min(3, Math.floor(f * 4))], al = (1 - f) * (front ? 1 : 0.6);
          if (prev) { p.line(prev[0], prev[1], x, y, c, al); if (f < 0.5) p.line(prev[0], prev[1] + 1, x, y + 1, RIB[k][2], al * 0.6); }
          prev = [x, y];
        }
      }
    };
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        const a = aimOf(o);
        /* each of the three sheds its own: embers and puffs of fire, frost flakes, sparks: a braided trail */
        for (let i = w.count(dt, 0.35 * more, 20 * more); i > 0; i--) { const [x, y] = w.on(...pos(0, a).at); w.ps.spawn(P.FIRE, x, y, R.range(-8, 8), R.range(-10, 4), R.range(0.14, 0.26), 0, R.range(1, 1.7) * B, 0, R.chance(0.25) ? PF.SMOKES : 0); }
        for (let i = w.count(dt, 0.25 * more, 12 * more); i > 0; i--) { const [x, y] = w.on(...pos(1, a).at); w.ps.spawn(P.FLAKE, x, y, R.range(-14, 14), R.range(-14, 14), R.range(0.3, 0.5), R.pick([ICE[4], ICE[5], ICE[6]]), R.range(0.8, 1.6)); }
        for (let i = w.count(dt, 0.12 * more, 8 * more); i > 0; i--) { const [x, y] = w.on(...pos(2, a).at), b = R.range(0, TAU); w.ps.spawn(P.SPARK, x, y, Math.cos(b) * 50, Math.sin(b) * 50, R.range(0.12, 0.22), WHITE, 1); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); if (t >= GATHER) braid(p, snapAng(aimOf(o)), false); },
      draw(p) {
        if (t < GATHER) { gather(p, t, FIRE[6], ICE[5], SPARK[4]); return; }
        braid(p, snapAng(aimOf(o)), true);
        p.glow(0, 0, 14 * B, [FIRE[4], ICE[4], SPARK[4]][Math.floor(t * 10) % 3], 0.3);   /* the light of the three, flickering through their colours */
        if (B > 1.5) {   /* the Fusion orb: a big glow pulsing through the three colours, a white heart */
          const k = 1 + 0.12 * Math.sin(t * 14), c = [FIRE[4], ICE[4], SPARK[4]][Math.floor(t * 8) % 3];
          p.glow(0, 0, 22 * k * B / 1.8, c, 0.45); p.glow(0, 0, 8 * k, WHITE, 0.35);
        }
        w.ps.draw(p, 'front');
        const a = snapAng(aimOf(o)), parts = [0, 1, 2].map(k => ({ k, ...pos(k, a) })).sort((x, y) => x.depth - y.depth);   /* the one in front last */
        for (const q of parts) {
          const [x, y] = q.at;
          if (q.k === 0) fireball(p, x, y, a, t, B); else if (q.k === 1) iceShard(p, x, y, a, B); else spark(p, x, y, a, t, o.seed, B);
        }
        if (crit) { p.glow(0, 0, 10 * B, WHITE, 0.35); sparkle(p, 0, 0, 3 + 2 * Math.sin(t * 30), WHITE, SPARK[6], 0.7); }
      },
    };
  },
};

/* ---- the Priest's bolt of light: a white-hot heart in a gold star, a beam of light behind, twinkles left in the air ---- */
export const LIGHT = {
  meta: SHOT_META('Bolt of light', GOLD),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), B = bigOf(o), w = new Wake(o, R, [C[7], C[6], C[4], C[2]]);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.18, 10); i > 0; i--) { const [x, y] = w.on(R.range(-1, 1), R.range(-2, 2)); w.ps.spawn(P.STAR, x, y, R.range(-6, 6), R.range(-12, -2), R.range(0.3, 0.55), R.pick([C[5], C[6], C[4]]), R.chance(0.3) ? R.range(1.5, 2.5) : 0.7); }
        for (let i = w.count(dt, 0.12, 6); i > 0; i--) { const [x, y] = w.on(0, 0), b = R.range(0, TAU); w.ps.spawn(P.MOTE, x, y, Math.cos(b) * 25, Math.sin(b) * 25, R.range(0.2, 0.35), C[5], 0.7); }
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[6], C[4], C[4]); return; }
        const a = aimOf(o), L = 20 * B * stretchOf(t), [tx, ty] = along(a, -L, 0), [mx, my] = along(a, -L * 0.45, 0);
        p.glowLine(0, 0, tx, ty, 6 * B, C[4], 0.35);   /* the beam of light behind it */
        p.line(0, 0, mx, my, C[6]); p.line(mx, my, tx * 0.8, ty * 0.8, C[4], 0.7);
        w.ps.draw(p, 'front');
        const fl = 0.8 + 0.2 * Math.sin(t * 50);
        flare(p, 0, 0, 7 * B * fl, 0.8, [C[2], C[4], C[6], C[7]]);   /* the star round the heart, flickering */
        p.circle(0, 0, 2.6 * B, C[5]); p.circle(0, 0, 1.6 * B, WHITE);
        p.glow(0, 0, 14 * B, C[4], 0.55); p.glow(0, 0, 6 * B, WHITE, 0.35);
      },
    };
  },
};

/* ---- the Warlock's skull, wrapped in purple fire, the flames curling off behind it ---- */
const SKULL = ['.XXXXX.', 'XXXXXXX', 'XEEXEEX', 'XEEXEEX', 'XXXNXXX', '.XXXXX.', '.X.X.X.'];
export function skull(p, x, y, C, face = 1, sx = 1, sy = 1) {
  const W = Math.round(7 * sx), Hh = Math.round(7 * sy), x0 = Math.round(x - W / 2), y0 = Math.round(y - Hh / 2);
  const at = (i, j) => SKULL[Math.min(6, Math.floor(j * 7 / Hh))][(face < 0 ? 6 - Math.min(6, Math.floor(i * 7 / W)) : Math.min(6, Math.floor(i * 7 / W)))];
  for (let j = -1; j <= Hh; j++) for (let i = -1; i <= W; i++) {
    const in_ = i >= 0 && j >= 0 && i < W && j < Hh ? at(i, j) : '.';
    if (in_ === 'X') p.dot(x0 + i, y0 + j, j < Hh * 0.45 ? 0xfff5ecf6 : 0xffd9c8e0);
    else if (in_ === 'E') p.dot(x0 + i, y0 + j, j === Math.floor(Hh * 0.4) ? C[6] : C[0]);   /* eyes lit from inside */
    else if (in_ === 'N') p.dot(x0 + i, y0 + j, C[1]);
    else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {   /* the outline */
      const ii = i + dx, jj = j + dy;
      if (ii >= 0 && jj >= 0 && ii < W && jj < Hh && at(ii, jj) !== '.') { p.dot(x0 + i, y0 + j, C[0]); break; }
    }
  }
}
/* a wisp of purple flame: a soft ball that swells, rises a little and cools down the ramp */
const curl = (b, dt) => { b.vx -= b.vx * 3 * dt; b.vy -= (b.vy * 3 + 20) * dt; b.vx += Math.sin(b.age * 14 + b.ph) * 60 * dt; };
function wisps(p, bits, C) {
  for (const b of bits) if (b.k === 'wisp') {
    const u = b.age / b.life, r = b.r * (u < 0.2 ? 0.6 + u * 2 : 1 - (u - 0.2) * 0.9), c = u < 0.25 ? C[6] : u < 0.5 ? C[5] : u < 0.75 ? C[4] : C[3];
    p.disc(b.x, b.y, r + 0.8, C[2], 0.5 * (1 - u)); p.disc(b.x, b.y, r, c, 0.9 * (1 - u * 0.6));
    if (u < 0.3) p.glow(b.x, b.y, r * 2.5 + 2, C[5], 0.18);
  }
}
export const SKULLFLAME = {
  meta: SHOT_META('Skull flame', SHADOW),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), B = bigOf(o), w = new Wake(o, R, [C[7], C[6], C[5], C[3]]);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.4, 30); i > 0; i--) { const [x, y] = w.on(R.range(-3, 1), R.range(-3, 3)); w.bit({ k: 'wisp', x, y, vx: R.range(-10, 10), vy: R.range(-14, 0), life: R.range(0.22, 0.4) * B, r: R.range(1.6, 3) * B, ph: R.range(0, TAU), move: curl }); }
        for (let i = w.count(dt, 0.05, 4); i > 0; i--) { const [x, y] = w.on(0, 0); w.ps.spawn(P.SMOKE, x, y, R.range(-4, 4), -R.range(4, 10), R.range(0.4, 0.6), C[2], R.range(2, 3)); }
        for (let i = w.count(dt, 0.06, 6); i > 0; i--) { const [x, y] = w.on(0, 0); w.ps.spawn(P.EMBER, x, y, R.range(-20, 20), R.range(-30, -5), R.range(0.3, 0.5), C[6], 1); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[6], C[4], C[4]); return; }
        const a = snapAng(aimOf(o)), bob = Math.round(Math.sin(t * 9) * 1.2), face = Math.cos(a) < -0.01 ? -1 : 1;
        p.glow(0, bob, 13 * B, C[4], 0.5);
        wisps(p, w.bits, C);
        /* the fire hugging the skull, licking back */
        for (let i = 0; i < 5; i++) { const q = t * 12 + i * 1.3, [x, y] = along(a, -2 - (i % 3) * 1.5, Math.sin(q) * 3); p.disc(x, y + bob - 1, (2.4 - (i % 3) * 0.4) * B, i % 2 ? C[5] : C[4], 0.85); }
        w.ps.draw(p, 'front');
        skull(p, Math.round(Math.cos(a) * 2), bob - 1, C, face, B, B);
      },
    };
  },
};

/* ---- the Druid's whirling leaf, green light round it, pollen and leaf bits left behind ---- */
export function leafShape(p, x, y, b, len, C, thin = 1) {
  shape(p, x, y, b, [-len - 2, len, -3.5 * len / 7, 3.5 * len / 7], (u, v) => {
    if (u < -len - 2 || u > len) return 0;
    if (u < -len) return Math.abs(v) < 0.6 ? C[2] : 0;   /* the stem */
    const w = 3.3 * thin * (len / 7) * (1 - (u / len) ** 2), av = Math.abs(v);
    if (av > w) return 0;
    return av < 0.55 ? C[7] : v < 0 ? C[5] : C[4];
  }, C[1]);
}
const flutter = (b, dt) => { b.vx -= b.vx * 2.5 * dt; b.vy -= b.vy * 2.5 * dt - 30 * dt; b.x += Math.sin(b.age * 9 + b.ph) * 14 * dt; };
function leafBits(p, bits, C) {
  for (const b of bits) if (b.k === 'leaf') {
    const u = b.age / b.life, spin = b.age * 9 + b.ph;
    if (u > 0.8 && Math.floor(b.age * 30) % 2) continue;
    leafShape(p, b.x, b.y, snapAng(spin), b.len, C, 0.35 + 0.65 * Math.abs(Math.cos(spin * 1.5)));
  }
}
/* Dec 15: as fast as an arrow, with a trail of wind (pale streaks of air curling off it) and green motes; a critical leaf
   is bigger, brighter and trails twice the wind. */
export const WHIRL = {
  meta: SHOT_META('Whirling leaf', LEAF),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), B = bigOf(o) * 1.25 * (crit ? 1.35 : 1), w = new Wake(o, R, [C[7], C[6], C[5], C[3]]), N = crit ? 2 : 1;
    const air = [];   /* wind: short curls of air left where it passed, drifting back and fading */
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.2, 12); i > 0; i--) { const [x, y] = w.on(R.range(-2, 2), R.range(-3, 3)); w.ps.spawn(P.FLAKE, x, y, R.range(-12, 12), R.range(-12, 6), R.range(0.35, 0.6), R.pick([C[5], C[6], C[7]]), R.range(0.8, 1.6)); }
        for (let i = w.count(dt, 0.08, 6); i > 0; i--) { const [x, y] = w.on(0, 0); w.ps.spawn(P.STAR, x, y, R.range(-5, 5), R.range(-8, 0), R.range(0.3, 0.5), C[7], 0.7); }
        for (let i = w.count(dt, 0.04, 14 * N); i > 0; i--) { const [x, y] = w.on(R.range(-6, 0), R.range(-4, 4)); w.ps.spawn(P.MOTE, x, y, R.range(-8, 8), R.range(-8, 8), R.range(0.25, 0.45), R.pick([C[5], C[6]]), 0.8); }
        for (let i = w.count(dt, 0.06, 7 * N); i > 0; i--) air.push({ off: R.range(-5, 5) * B, back: 0, t: 0, life: R.range(0.18, 0.3), len: R.range(6, 11) * B, curl: R.sign() * R.range(0.5, 1.2) });
        for (let i = air.length - 1; i >= 0; i--) { const q = air[i]; q.t += dt; q.back += 160 * dt; if (q.t > q.life) air.splice(i, 1); }
        for (let i = w.count(dt, 0.02, 1.5); i > 0; i--) { const [x, y] = w.on(0, 0); w.bit({ k: 'leaf', x, y, vx: R.range(-20, 20), vy: R.range(-20, 0), life: R.range(0.35, 0.55), len: 2, ph: R.range(0, TAU), move: flutter }); }
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[7], C[5], C[5]); return; }
        const a = aimOf(o), off = Math.sin(t * 9) * 3, [ox, oy] = along(a, 0, off);   /* the wavy path */
        for (const q of air) {   /* the wind: a curl of air bending away as it is left behind (arcs) */
          const u = q.t / q.life, ca = Math.cos(a), sa = Math.sin(a), k = 1 - u;
          for (let s = 0; s < q.len; s += 1) { const b = q.back + s, side = q.off + q.curl * (s * s) / q.len; p.dot(-ca * b - sa * side, -sa * b + ca * side, s < q.len * 0.3 ? C[7] : C[6], k * (1 - s / q.len) * 0.8); }
        }
        p.glow(ox, oy, 10 * B, C[4], crit ? 0.6 : 0.4);
        if (crit) sparkle(p, ox, oy, 8 * B + Math.sin(t * 30) * 2, C[7], C[5], 0.7);
        w.ps.draw(p, 'front'); leafBits(p, w.bits, C);
        const spin = t * TAU * 1.6, thin = 0.35 + 0.65 * Math.abs(Math.cos(spin * 2));   /* turning edge-on: thin */
        leafShape(p, ox, oy, snapAng(a + spin), 7 * B, C, thin);
      },
    };
  },
};

/* ---- the crystal shard (any other spell bolt): a violet crystal with a light at its tip, sparkles streaming off ---- */
function crystalShape(p, a, B, t, C) {
  const L = 7 * B, T = -11 * B * stretchOf(t), W = 3.4 * B;
  shape(p, 0, 0, a, [T, L, -W, W], (u, v) => {
    if (u > L || u < T) return 0;
    const w = u >= 0 ? W * (1 - u / L) : W * (1 - u / T), av = Math.abs(v);
    if (av > w) return 0;
    if (av < 0.7 && u > T * 0.6) return C[7];
    return v < 0 ? (av > w - 1 ? C[5] : C[6]) : (av > w - 1 ? C[2] : C[4]);
  }, C[0]);
}
export const SHARD = {
  meta: SHOT_META('Crystal shard', VIOLET),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), B = bigOf(o), w = new Wake(o, R, [C[7], C[6], C[4], C[2]]);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        const a = aimOf(o);
        for (let i = w.count(dt, 0.25, 14); i > 0; i--) { const [x, y] = w.on(...along(a, -8 * B, R.range(-2, 2))), b = a + Math.PI + R.range(-0.7, 0.7); w.ps.spawn(P.MOTE, x, y, Math.cos(b) * 30, Math.sin(b) * 30, R.range(0.18, 0.3), R.pick([C[5], C[6], C[4]]), 0.7); }
        for (let i = w.count(dt, 0.08, 5); i > 0; i--) { const [x, y] = w.on(R.range(-3, 3), R.range(-3, 3)); w.ps.spawn(P.STAR, x, y, 0, R.range(-6, 0), R.range(0.3, 0.5), C[6], R.chance(0.3) ? 1.6 : 0.7); }
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[6], C[4], C[4]); return; }
        const a = snapAng(aimOf(o)), [tx, ty] = along(a, 7 * B, 0);
        p.glow(0, 0, 12 * B, C[3], 0.45);
        w.ps.draw(p, 'front');
        crystalShape(p, a, B, t, C);
        sparkle(p, tx, ty, 1.5 + (Math.floor(t * 15) % 2), C[6], C[4], 0.5);   /* the light at its tip */
      },
    };
  },
};

/* ---- where they land (112 x 112, the origin at the body's middle; o.dir: the shot's direction) ---- */
export const HIT_META = (name, pal, dur) => ({ name, size: [112, 112], origin: [56, 56], duration: dur, loop: false, fps: 30, options: { palette: pal, dir: null, seed: 1 } });
/* the contact: a white flash squashed across the blow for two pictures, light thrown out */
export function contact(p, t, d, c) {
  if (t >= 0.07) return;
  const u = t / 0.07;
  p.ellipse(0, 0, 3 * (1 - u) + 1, 6 * (1 - u) + 1, WHITE);   /* squashed across the blow */
  p.glow(0, 0, 18, c, 0.6 * (1 - u));
}

/* The fusion bursts: a flash, then fire, ice and lightning flying apart together. */
/* Dec 15: "hits should have impact effects for all three elements": the bolt lands and each of its three bursts its own
   way at once: the fire in a ball of flame that rolls out and leaves smoke and embers, the ice in a ring of frost and
   shards flung out tumbling, the lightning in arcs crackling out of the heart and a white flash. A ring rolls out over
   all three. o.crit: a critical bolt's, much bigger, with more of everything and a four-point star (o.big: the bigger
   bolt's, a little bigger). */
export const FUSION_BURST = {
  meta: { ...HIT_META('Fusion bursts', FIRE, 0.8), size: [200, 200], origin: [100, 100], options: { palette: FIRE, dir: null, seed: 1, big: false, crit: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? 1.7 : o.big ? 1.2 : 1, N = o.crit ? 2 : 1, ps = new Particles({ rng: R, sparks: ['#ffffff', '#ece0ff', '#b08af0', '#5a3a8a'] }), lights = new Lights();
    lights.add(0, 0, 34 * Z, FIRE[4], 0.7, 0.3); lights.add(0, 0, 24 * Z, ICE[4], 0.5, 0.4); lights.add(0, 0, 14 * Z, WHITE, 0.7, 0.08);
    for (let i = 0; i < 16 * N; i++) { const a = d + R.range(-1.8, 1.8), sp = R.range(30, 100) * Z; ps.spawn(P.FIRE, Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.45), 0, R.range(1.8, 3) * Z, 0.03); }
    for (let i = 0; i < 6 * N; i++) ps.spawn(P.SMOKE, R.range(-4, 4), R.range(-4, 2), R.range(-10, 10), -R.range(10, 25), R.range(0.35, 0.5), FIRE[2], R.range(3, 5) * Z, R.range(0.06, 0.15));   /* smoke rising after */
    for (let i = 0; i < 16 * N; i++) { const a = R.range(0, TAU), sp = R.range(50, 130) * Z; ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.45, 0.8), R.pick([ICE[5], ICE[6], ICE[4]]), R.range(1, 2.2), 0.03); }
    for (let i = 0; i < 14 * N; i++) { const a = d + R.range(-1.4, 1.4), sp = R.range(120, 220) * Z; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.2, 0.35), WHITE, 1, 0.03); }
    const bits = Array.from({ length: 6 * N }, () => { const a = d + R.range(-2, 2), sp = R.range(60, 130) * Z; return { x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, a: R.range(0, TAU) }; });
    const frost = Array.from({ length: 10 }, (_, i) => ({ a: i / 10 * TAU + R.range(-0.2, 0.2), l: R.range(0.7, 1) }));
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (t > 0.03) for (const b of bits) { b.vy += 260 * dt; b.vx -= b.vx * 2 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += 12 * dt; }
      },
      drawBack(p, tt) {
        const u = (tt - 0.03) / 0.35;   /* the ice: a ring of frost spikes growing out flat, then melting away */
        if (u > 0 && u < 1) for (const f of frost) { const L = 18 * Z * f.l * ease.outCubic(Math.min(1, u * 2.5)), al = u < 0.6 ? 1 : (1 - u) / 0.4; for (let s = 4; s < L; s++) p.dot(Math.cos(f.a) * s, Math.sin(f.a) * s * 0.9, s > L - 2 ? WHITE : s > L * 0.6 ? ICE[6] : ICE[4], al); }
        ps.draw(p, 'back');
      },
      draw(p, tt) {
        contact(p, tt, d, FIRE[5]);
        if (tt > 0.03 && tt < 0.2) {   /* the fire: a ball of flame swelling and burning out */
          const k = (tt - 0.03) / 0.17, r = (5 + 9 * ease.outCubic(k)) * Z;
          p.circle(0, 0, Math.round(r), FIRE[4], 1 - k); p.circle(0, 0, Math.round(r * 0.65), FIRE[6], 1 - k); p.circle(0, 0, Math.round(r * 0.3), FIRE[7], 1 - k);
          p.glow(0, 0, r * 2.2, FIRE[4], 0.6 * (1 - k));
        }
        if (tt > 0.03 && tt < 0.38) {   /* the lightning: arcs crackling out of the heart, re-struck every picture, shorter as it dies */
          const left = 1 - (tt - 0.03) / 0.35, r = rng(o.seed, 3, Math.floor(tt * 30));
          for (let i = 0; i < 4 + 2 * N; i++) {
            const a = r.range(0, TAU), L = r.range(12, 26) * Z * left, path = bolt(r, 0, 0, Math.cos(a) * L, Math.sin(a) * L, { jag: 0.3, depth: 3 });
            for (let j = 1; j < path.length; j++) { p.glowLine(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], 4, SPARK[3], 0.25 * left); p.line(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], j < 3 ? WHITE : SPARK[5]); }
          }
          if (tt < 0.08) p.glow(0, 0, 26 * Z, WHITE, 0.7 * (1 - (tt - 0.03) / 0.05));
        }
        if (o.crit && tt > 0.03 && tt < 0.22) { const k = 1 - (tt - 0.03) / 0.19; sparkle(p, 0, 0, 18 * k + 4, WHITE, SPARK[6], k); }   /* a critical bolt's star */
        const u = (tt - 0.03) / 0.3;
        if (u > 0 && u < 1) p.ring(0, 0, (3 + 18 * ease.outCubic(u)) * Z, Math.max(1, 2 * (1 - u)), u < 0.3 ? WHITE : FIRE[5], 1.1 - u);
        if (tt > 0.03) for (const b of bits) if (tt < 0.65) iceShard(p, b.x, b.y, snapAng(b.a), 0.9 * Math.min(Z, 1.3));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* The light opens into a star: eight rays shoot out, hold, then draw back; a ring of light rolls out, twinkles rise. */
export const STARBURST = {
  meta: HIT_META('Light opens', GOLD, 0.65),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: [C[7], C[6], C[4], C[2]] }), lights = new Lights();
    lights.add(0, 0, 40, C[4], 0.7, 0.45); lights.add(0, 0, 16, WHITE, 0.6, 0.12);
    for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), sp = R.range(20, 60); ps.spawn(P.STAR, Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * sp, Math.sin(a) * sp - 20, R.range(0.35, 0.6), R.pick([C[5], C[6], C[7]]), R.chance(0.4) ? R.range(1.5, 2.5) : 0.8, R.range(0.04, 0.12)); }
    for (let i = 0; i < 12; i++) { const a = d + R.range(-1.3, 1.3), sp = R.range(80, 160); ps.spawn(P.MOTE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.28), C[5], 0.8, 0.03); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      draw(p, tt) {
        contact(p, tt, d, C[5]);
        /* the star: out with an overshoot, a hold, then drawn back */
        const g = tt < 0.1 ? ease.outBack(clamp(tt / 0.1)) : tt < 0.18 ? 1 : Math.max(0, 1 - (tt - 0.18) / 0.3);
        if (g > 0.05) { flare(p, 0, 0, 20 * g, g, [C[2], C[4], C[6], C[7]]); p.glow(0, 0, 10 + 10 * g, C[4], 0.45 * g); }
        const u = (tt - 0.02) / 0.35;
        if (u > 0 && u < 1) { p.ring(0, 0, 4 + 20 * ease.outCubic(u), Math.max(1, 2.5 * (1 - u)), u < 0.25 ? WHITE : C[5], 1.1 - u); softRing(p, 0, 0, 4 + 20 * ease.outCubic(u), 4, C[4], 0.3 * (1 - u)); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* The skull bursts into a dark fire: squashed wide for a picture, then flames rolling out, smoke, pink cracks of light. */
export const DARKBURST = {
  meta: HIT_META('Skull bursts', SHADOW, 0.8),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
    const bits = [];
    let t = 0, burst = false;
    const cracks = Array.from({ length: 5 }, (_, i) => ({ a: d + i * TAU / 5 + R.range(-0.4, 0.4) }));
    return {
      update(dt) {
        t += dt;
        if (!burst && t >= 0.07) {
          burst = true;
          lights.add(0, 0, 36, C[5], 0.65, 0.4);
          for (let i = 0; i < 14; i++) { const a = d + R.range(-2.2, 2.2), sp = R.range(30, 80); bits.push({ x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: R.range(0.3, 0.5), r: R.range(2, 3.5), ph: R.range(0, TAU), k: 'wisp' }); }
          for (let i = 0; i < 5; i++) ps.spawn(P.SMOKE, R.range(-4, 4), R.range(-4, 2), R.range(-12, 12), -R.range(6, 16), R.range(0.5, 0.75), C[2], R.range(2.5, 4));
          for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), sp = R.range(40, 90); ps.spawn(P.EMBER, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 20, R.range(0.4, 0.65), C[6], R.range(1, 2)); }
        }
        for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; if ((b.age += dt) >= b.life) { bits.splice(i, 1); continue; } curl(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        if (tt < 0.07) { p.glow(0, 0, 12, C[4], 0.5); skull(p, 0, 0, C, Math.cos(d) < 0 ? -1 : 1, 1.4, 0.7); return; }   /* the squash before it bursts */
        const u = (tt - 0.07) / 0.35;
        if (u < 1) { p.ring(0, 0, 3 + 16 * ease.outCubic(u), Math.max(1, 2 * (1 - u)), u < 0.3 ? C[7] : C[5], 1.1 - u); softRing(p, 0, 0, 3 + 16 * ease.outCubic(u), 4, C[4], 0.3 * (1 - u)); }
        wisps(p, bits, C);
        if (tt < 0.25) for (const k of cracks) {   /* jagged cracks of pink light, out then gone */
          const L = Math.round(14 * Math.min(1, (tt - 0.07) / 0.05)), c = Math.cos(k.a), s = Math.sin(k.a), r = rng(o.seed, 7, Math.round(k.a * 100));
          const path = bolt(r, 0, 0, c * L, s * L, { jag: 0.3, depth: 3 });
          for (let j = 1; j < path.length; j++) p.line(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], j < 3 ? C[7] : C[6]);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* The leaf scatters: a green-gold flash, a ring of wind, then small leaves flying out, slowing and fluttering down. */
/* Dec 15: the leaf cuts on impact: a bright slash across the blow, a thin line of light drawn through the enemy and
   fading from its ends (follow-through); a crit's cut is longer and crossed by a second one, with a star. */
function leafCut(p, tt, d, C, Z, crit) {
  const cuts = crit ? [d - 0.5, d + 0.7] : [d - 0.5];
  cuts.forEach((c, i) => {
    const u = (tt - i * 0.04) / 0.2;
    if (u < 0 || u >= 1) return;
    const L = 16 * Z * ease.outCubic(Math.min(1, u * 3)), cut = 1 - ease.inCubic(u), ca = Math.cos(c), sa = Math.sin(c);
    for (let s = -L; s <= L; s += 0.5) { const e = 1 - Math.abs(s) / L; if (e < u * 0.8) continue; p.dot(ca * s, sa * s, e > 0.6 ? C[7] : C[6], cut); if (e > 0.5) p.dot(ca * s - sa, sa * s + ca, C[5], cut * 0.7); }
  });
}
export const SCATTER = {
  meta: HIT_META('Leaf scatters', LEAF, 0.85),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), d = dirOf(o), crit = !!o.crit, Z = crit ? 1.5 : 1, ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
    lights.add(0, 0, 26, C[5], 0.45, 0.3);
    for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), sp = R.range(40, 100); ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.4, 0.7), R.pick([C[5], C[6], C[7]]), R.range(1, 2), 0.03); }
    for (let i = 0; i < 5; i++) { const a = R.range(0, TAU), sp = R.range(15, 35); ps.spawn(P.STAR, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 10, R.range(0.35, 0.55), C[7], R.chance(0.4) ? 1.8 : 0.8, 0.05); }
    const bits = Array.from({ length: 7 }, () => { const a = d + R.range(-2, 2), sp = R.range(50, 100); return { k: 'leaf', x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, age: -0.03, life: R.range(0.55, 0.75), len: R.chance(0.5) ? 3 : 2, ph: R.range(0, TAU) }; });
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        for (const b of bits) { if ((b.age += dt) < 0) continue; flutter(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; }
      },
      draw(p, tt) {
        contact(p, tt, d, C[5]);
        leafCut(p, tt, d, C, Z, crit);
        if (tt < 0.14) sparkle(p, 0, 0, (3 + tt * 20) * Z, C[7], C[5], 0.6);
        if (crit && tt < 0.25) { const s = 1 - tt / 0.25; sparkle(p, 0, 0, 18 * s + 4, WHITE, C[7], s); }
        const u = (tt - 0.02) / 0.3;
        if (u > 0 && u < 1) p.ring(0, 0, 3 + 14 * ease.outCubic(u), 1, C[6], 1 - u);
        ps.draw(p, 'front'); leafBits(p, bits.filter(b => b.age >= 0 && b.age < b.life), C); lights.draw(p);
      },
    };
  },
};

/* The shard shatters: a flash squashed across the blow, crystal splinters flying out and falling, motes with the blow. */
export const SHATTER = {
  meta: HIT_META('Shard shatters', VIOLET, 0.6),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: [C[7], C[6], C[4], C[2]] }), lights = new Lights();
    lights.add(0, 0, 30, C[4], 0.6, 0.3);
    for (let i = 0; i < 14; i++) { const a = d + R.range(-1.1, 1.1), sp = R.range(90, 180); ps.spawn(P.MOTE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.3), R.pick([C[5], C[6], C[7]]), 0.8, 0.03); }
    for (let i = 0; i < 5; i++) ps.spawn(P.STAR, R.range(-6, 6), R.range(-6, 6), 0, -R.range(5, 15), R.range(0.3, 0.5), C[6], R.chance(0.5) ? 1.6 : 0.8, R.range(0.05, 0.15));
    const bits = Array.from({ length: 6 }, (_, i) => { const a = d + (i / 6 - 0.5) * 4.2 + R.range(-0.3, 0.3), sp = R.range(80, 140); return { x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, a: R.range(0, TAU), life: R.range(0.35, 0.5) }; });
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (t > 0.05) for (const b of bits) { b.vy += 240 * dt; b.vx -= b.vx * 3 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += 10 * dt; }
      },
      draw(p, tt) {
        contact(p, tt, d, C[5]);
        const u = (tt - 0.02) / 0.3;
        if (u > 0 && u < 1) p.ring(0, 0, 3 + 14 * ease.outCubic(u), Math.max(1, 2 * (1 - u)), u < 0.3 ? WHITE : C[5], 1.1 - u);
        for (const b of bits) if (tt > 0.05 && tt - 0.05 < b.life) {
          const len = tt - 0.05 < b.life * 0.6 ? 3 : 2;
          shape(p, b.x, b.y, snapAng(b.a), [-len, len, -1.5, 1.5], (uu, v) => (Math.abs(uu) / len + Math.abs(v) / 1.3 <= 1 ? (v < 0 ? C[6] : C[4]) : 0), C[1]);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
