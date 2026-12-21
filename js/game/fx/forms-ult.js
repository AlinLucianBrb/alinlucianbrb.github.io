/* The ultimates of the Warrior's three forms, done the way his Ground slam was (Dec 21): first what the man himself does
   (his own attack drawings play it, render.js POSES), then the light and the ground answer him. The look keeps what makes
   Soul drain (fx/umbra.js) good: one middle everything runs into or out of, thick tapering shapes with a bright rim, a dark
   heart and a white core that reach every enemy or ally it touches, few small bits.
   - FRENZY_ROAR, the Berserker: he draws his rage in (dark red streaks spiralling into his chest, a pool of blood light
     under him), throws his blade up and roars: three torn waves of red burst out of his throat to his reach, and every enemy
     the first one hits is shoved, torn streaks flung off it away from him; the steam pours off his shoulders.
   - FRENZY_FACE, for as long as the Frenzy lasts (render.js frenzyFace): his eyes burn red, flames trailing off them, and
     steam keeps rising off his shoulders.
   - RALLY_CALL, the Commander: he raises his sword, light runs up the blade and sparks are drawn in to its point; he gives
     the order: a flash at the point, a ring of light out of it, and a ribbon of royal light leaps from the point to each
     hero in his reach, one after another, nearest first; each lands with a burst (his stripes stamp on them, game.js).
   - PLANT_SEAM, the Sentinel: he drives his sword into the ground in front of him; a seam of gold light tears along the
     floor from the blade to where the barricade bursts up (fx/pillar.js), and stays lit, beating, as long as he holds it;
     then it shuts, from him out to the stone.
   Disney's rules: the rage drawn in, the blade raised, the sparks gathered (anticipation); the roar's waves thick then
   thin, the ribbons stretched as they leap, the plant's flash squashed flat (squash and stretch); steam, the waves'
   echoes, the ribbons' tails running in, the seam cooling (follow-through); a quick gather, an instant burst, long slow
   settling (timing); streaks on spirals, ribbons on arcs, steam swaying up (arcs).
   One dot is one world px (size 'medium'); (0, 0) is the hero's feet. face: -1 he faces left, 1 right. */
import { Particles, Lights, P, PF, Rng, sparkle, clamp, ease, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { softRing } from './wide.js';
import { disc } from './slam.js';
import { GOLD, EARTH } from './pillar.js';

const H = s => s.split(' ').map(hex);
/* the picture an effect needs round (0, 0) to reach every point of pts (effect px), pad more, and at least up px above */
export const spanBox = (pts, pad, up = 110) => {
  const w = Math.ceil(Math.max(60, ...pts.map(q => Math.abs(q[0]))) + pad), u = Math.ceil(Math.max(up, ...pts.map(q => -q[1])) + pad), d = Math.ceil(Math.max(30, ...pts.map(q => q[1])) + pad);
  return [2 * w, u + d, w, u];
};
export const BLOOD = H('#14030a #3a0810 #6e0f18 #a8161e #e8303a #ff7a6a #ffd2c8 #ffffff');
export const ROYAL = H('#081232 #142e78 #1f52c0 #3a8cff #7fb3ff #bcdcff #eef6ff #ffffff');
const STEAM = H('#6a4a4e #8c6a6e #b08e90 #d4b6b6'), DUST = hex('#8e7d66');

/* A thick stroke along at(u) (u 0..1), its width wid(u): a bright rim, a dark heart, a hot core (Soul drain's streams). */
function tape(p, at, n, wid, rim, core, hot, from = 0, to = 1) {
  for (const pass of [0, 1, 2]) for (let i = 0; i <= n; i++) {
    const u = i / n; if (u < from || u > to) continue;
    const [x, y] = at(u), w = wid(u); if (w <= 0.3) continue;
    if (pass === 0) disc(p, x, y, w + 1, rim(u));
    else if (pass === 1) disc(p, x, y, w * 0.68, core(u));
    else if (w > 1.6) { if (w * 0.24 >= 0.8) disc(p, x, y, w * 0.24, hot(u)); else if (i) { const [x0, y0] = at((i - 1) / n); p.line(x0, y0, x, y, hot(u)); } }   /* a thin core as one unbroken line */
  }
}

/* ---- the Berserker's Frenzy ---- */
export const FRENZY_TIME = { roar: 0.2, end: 1.7 };
const EYES = -57;   /* his eyes above his feet (anim_berserker_*: the war paint at art (3, -114), 2 art px a world px) */
export const frenzyBox = R => { const r = Math.ceil(R + 70); return [2 * r, 2 * r, r, r]; };
export const FRENZY_ROAR = {
  meta: { name: 'Frenzy: the roar', size: [340, 340], origin: [170, 170], duration: FRENZY_TIME.end, loop: false, fps: 30, options: { R: 110, foes: null, face: -1, part: 'all', seed: 3 } },
  create(o) {
    const Rg = new Rng(o.seed || 3), face = o.face || -1, R = o.R || 110, back = o.part !== 'front', front = o.part !== 'back';
    const GO = FRENZY_TIME.roar, HX = -face * 1.5, HY = EYES + 4, CY = -38, B = BLOOD;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, B[6], B[5], B[4]] }), lights = new Lights();
    /* the roar: jagged spikes of it torn out of his throat, one to each enemy in reach (it is shoved where its spike lands), more into the gaps */
    const tipAt = (L, u) => 18 + L * ease.outCubic(clamp(u / 0.14)) + 12 * clamp((u - 0.14) / 0.5);
    const foes = (typeof o.foes === 'function' ? o.foes() : []).slice(0, 10).map(e => {
      const d = Math.hypot(e.x - HX, e.y - HY), a = Math.atan2(e.y - HY, e.x - HX), L = d - 14 - 38 * clamp(Math.sin(a)); let at = GO + 0.14;
      for (let u = 0; u <= 0.14; u += 0.005) if (tipAt(L, u) + 38 * clamp(Math.sin(a)) >= d) { at = GO + u; break; }
      return { x: e.x, y: e.y, h: e.h || 30, a, at, L, hit: false, rays: [-0.38, 0, 0.38].map(q => a + q + Rg.range(-0.12, 0.12)), len: Rg.range(24, 32) };
    });
    const spikes = foes.map(f => ({ a: f.a, L: f.L, w: 6, d: 0, bend: Rg.range(-1, 1) }));
    for (let i = 0; spikes.length < 10 && i < 20; i++) {   /* into the widest gaps, shorter */
      const as = spikes.map(q => q.a).sort((a, b) => a - b); let a = Rg.range(0, TAU), gap = as.length ? -1 : TAU;
      as.forEach((b, j) => { const g = j + 1 < as.length ? as[j + 1] - b : as[0] + TAU - b; if (g > gap) { gap = g; a = b + g / 2 + Rg.range(-0.1, 0.1); } });
      spikes.push({ a, L: R * Rg.range(0.45, 0.8), w: Rg.range(3.6, 5), d: Rg.range(0, 0.05), bend: Rg.range(-1, 1) });
    }
    const pull = Array.from({ length: 10 }, (_, i) => ({ a: i / 10 * TAU + Rg.range(-0.2, 0.2), r: Rg.range(58, 84), spin: Rg.sign() * Rg.range(1, 1.5), d: Rg.range(0, 0.05), w: Rg.range(2.4, 3.6) }));
    let t = 0, roared = false;
    return {
      update(dt) {
        t += dt;
        if (!roared && t >= GO) {
          roared = true;
          if (front) {
            lights.add(HX, HY, 80, B[4], 1, 0.3);
            for (let i = 0; i < 26; i++) { const a = Rg.range(0, TAU), v = Rg.range(120, 260); ps.spawn(P.SPARK, HX, HY, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.18, 0.4), Rg.pick([WHITE, B[6], B[5]]), 1); }
          }
          if (back) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, v = Rg.range(90, 150); ps.spawn(P.DUST, Math.cos(a) * 10, Math.sin(a) * 5, Math.cos(a) * v, Math.sin(a) * v * 0.6, Rg.range(0.4, 0.7), DUST, Rg.range(3, 5)); }   /* the floor round him blown clean */
        }
        for (const f of foes) if (!f.hit && t >= f.at) {
          f.hit = true;
          if (front) { lights.add(f.x, f.y, 26, B[4], 0.9, 0.22); for (let i = 0; i < 8; i++) { const a = f.a + Rg.range(-0.6, 0.6), v = Rg.range(90, 200); ps.spawn(P.SPARK, f.x, f.y, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.32), Rg.pick([WHITE, B[5]]), 1); } }
        }
        if (front && t > GO && t < 0.95) for (const s of [-1, 1]) if (Rg.chance(dt * 16)) ps.spawn(P.SMOKE, s * 9 + Rg.range(-2, 2), -46, s * Rg.range(4, 16), -Rg.range(30, 55), Rg.range(0.5, 0.72), Rg.pick(STEAM), Rg.range(3.5, 6), 0, PF.BIG);   /* steam off his shoulders */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const k = clamp(t / GO) * (1 - clamp((t - 0.7) / 0.6));   /* a pool of his blood's light under him */
        if (k > 0) { p.glow(0, 2, 34, B[3], 0.55 * k); p.ellipse(0, 2, 22 * k + 4, 7 * k + 2, B[2]); p.ellipse(0, 1.5, 15 * k + 2, 4.5 * k + 1, t < GO + 0.1 && t > GO ? WHITE : B[4]); }
        ps.draw(p, 'back'); if (!front) { ps.draw(p, 'front'); lights.draw(p); }
      },
      draw(p) {
        if (!front) return;
        if (t < GO + 0.04) for (const q of pull) {   /* his rage drawn in: dark red streaks spiralling into his chest */
          const s = clamp((t - q.d) / (GO - q.d)), head = ease.inQuad(s), tail = Math.max(0, head - 0.4);
          const at = v => { const a = q.a + q.spin * v * 1.2, r = q.r * (1 - v); return [Math.cos(a) * r, CY + Math.sin(a) * r * 0.8]; };
          tape(p, v => at(tail + (head - tail) * v), 36, v => q.w * v * (0.6 + 0.4 * s), () => B[4], () => B[1], () => B[6]);
        }
        if (t >= GO) {
          if (t < GO + 0.08) { const u = (t - GO) / 0.08; p.ellipse(HX, HY, 26 * (1 - u) + 6, 6 * (1 - u) + 2, WHITE); sparkle(p, HX, HY, 30 * (1 - u) + 8, WHITE, B[5], 1); }   /* the roar bursts from his throat, squashed wide */
          for (const q of spikes) {   /* thick at his throat, a point at the far end; they tear free and fly on (follow-through) */
            const u = t - GO - q.d; if (u <= 0 || u > 0.75) continue;
            const r0 = 18 + 38 * clamp(Math.sin(q.a)), tip = tipAt(q.L, u) + r0 - 18, root = r0 + (q.L + 12) * ease.inQuad(clamp((u - 0.16) / 0.55)); if (tip - root < 1) continue;   /* the ones going down start below him, so he stays seen */
            const ca = Math.cos(q.a), sa = Math.sin(q.a), n = Math.ceil((tip - root) / 1.3);
            const at = v => { const d = root + (tip - root) * v, j = q.bend * (d / (q.L + 12)) ** 2 * 14; return [HX + ca * d - sa * j, HY + sa * d + ca * j]; };   /* a slight curve, flung out */
            const thin = 1 - 0.75 * clamp((u - 0.16) / 0.45);
            tape(p, at, n, v => (q.w * Math.pow(1 - v, 0.7) * (1 + 0.18 * Math.sin(v * 16 - t * 30)) * thin) + 0.3, v => (v > 0.55 ? B[4] : B[3]), v => (v < 0.4 ? B[2] : B[1]), () => (u < 0.12 ? WHITE : B[5]));
            for (let i = 0; i < 3; i++) { const v = clamp((u * 3.2 + i / 3) % 1); const [x, y] = at(v), [x2, y2] = at(Math.max(0, v - 0.12)); p.line(x2, y2, x, y, v > 0.7 ? WHITE : B[6]); p.glow(x, y, 4, B[4], 0.5 * thin); }   /* bright bits of it riding out to the point */
          }
        }
        for (const f of foes) {   /* shoved: torn streaks flung off each enemy, away from him */
          const u = (t - f.at) / 0.45; if (u <= 0 || u >= 1) continue;
          const L = f.len * ease.outCubic(Math.min(1, u * 2.2)), tail = L * ease.inQuad(u);
          for (const a of f.rays) {
            const ca = Math.cos(a), sa = Math.sin(a), bend = Math.sin(a * 3) * 4;
            tape(p, v => { const d = tail + (L - tail) * v; return [f.x + ca * d - sa * bend * v * v, f.y + sa * d + ca * bend * v * v]; }, 24, v => 3.6 * (1 - v) * (1 - u * 0.6) + 0.4, () => B[4], () => B[1], v => (u < 0.3 ? WHITE : B[6]));
          }
          if (u < 0.3) softRing(p, f.x, f.y, 4 + 14 * (u / 0.3), 3, B[5], 0.9 * (1 - u / 0.3));
        }
        if (!back) ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* While the Frenzy lasts, over him (render.js frenzyFace, drawShot): aim.face, aim.k (its strength, low as it flickers out) */
export const FRENZY_FACE = {
  meta: { name: 'Frenzy: his eyes', size: [80, 120], origin: [40, 100], duration: 2, loop: true, fps: 30, options: { seed: 4 } },
  create(o) {
    const aim = o.aim || {}, Rg = new Rng(o.seed || 4), ps = new Particles({ rng: Rg, sparks: [BLOOD[6], BLOOD[5]] }); let t = 0;
    return {
      update(dt) {
        t += dt; const k = aim.k ?? 1;
        for (const s of [-1, 1]) if (Rg.chance(dt * 5 * k)) ps.spawn(P.SMOKE, s * 9 + Rg.range(-2, 2), -45, s * Rg.range(2, 9), -Rg.range(18, 32), Rg.range(0.5, 0.8), Rg.pick(STEAM), Rg.range(2, 3.2), 0, PF.BIG);   /* steam rising off his shoulders */
        if (Rg.chance(dt * 4 * k)) ps.spawn(P.MOTE, Rg.range(-10, 10), -Rg.range(20, 50), Rg.range(-6, 6), -Rg.range(14, 28), Rg.range(0.5, 0.9), Rg.pick([BLOOD[5], BLOOD[4]]), 1);   /* embers off his skin */
        ps.update(dt);
      },
      draw(p) {
        const k = aim.k ?? 1, face = aim.face || -1, ex = -face * 1.5, ey = EYES, beat = 0.75 + 0.25 * Math.sin(t * 9);
        ps.draw(p, 'back'); ps.draw(p, 'front');
        p.glow(ex, ey, 7, BLOOD[4], 0.55 * k * beat);
        for (const s of [-1, 1]) {   /* two burning eyes, flames trailing back off them */
          const x = ex + s * 1.5;
          for (let i = 1; i <= 4; i++) p.dot(x - face * i * 0.9, ey - i * 0.7 + Math.sin(t * 14 + i + s) * 0.5, i < 2 ? BLOOD[6] : i < 3 ? BLOOD[5] : BLOOD[4], k * (1 - i / 5));
          p.dot(x, ey, BLOOD[6], k); p.dot(x - face, ey, BLOOD[5], k);
        }
      },
    };
  },
};

/* ---- the Commander's Rally ---- */
export const RALLY_TIME = { call: 0.24, gap: 0.09, fly: 0.2, hold: 0.3, end: 1.9 };
const TIP = face => [face * 5.5, -91], HILT = face => [face * 3, -62];   /* his raised sword (anim_commander_attack, its second picture) */
/* when the ribbon to the i-th ally (nearest first) lands */
export const rallyLands = i => RALLY_TIME.call + i * RALLY_TIME.gap + RALLY_TIME.fly;
export const RALLY_CALL = {
  meta: { name: 'Rally: the order', size: [480, 480], origin: [240, 300], duration: RALLY_TIME.end, loop: false, fps: 30, options: { allies: null, face: -1, seed: 6 } },
  create(o) {
    const Rg = new Rng(o.seed || 6), face = o.face || -1, [tx, ty] = TIP(face), [hx, hy] = HILT(face), Tm = RALLY_TIME, C = ROYAL;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, C[6], GOLD[3], C[5]] }), lights = new Lights();
    const allies = (typeof o.allies === 'function' ? o.allies() : []).slice(0, 6).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
      .map((a, i) => ({ ...a, at: Tm.call + i * Tm.gap, landed: false, bend: Rg.range(0.25, 0.4), ph: Rg.range(0, TAU) }));
    const motes = Array.from({ length: 14 }, () => ({ a: Rg.range(0, TAU), r: Rg.range(26, 48), spin: Rg.sign() * Rg.range(1.5, 2.4), d: Rg.range(0, 0.08), c: Rg.pick([C[5], C[6], GOLD[3]]) }));
    let t = 0, called = false;
    /* an arc thrown up and over; Dec 21 night (CLOUD-TASKS 3, fluid like Soul drain): it sways as it flies, the bend running down it */
    const way = (a, u) => { const dx = a.x - tx, dy = a.y - ty, L = Math.hypot(dx, dy) || 1, lift = L * a.bend, b = Math.sin(u * Math.PI) * Math.min(20, L * 0.14) * Math.sin(t * 6.5 + a.ph + u * 3.2); return [tx + dx * u - dy / L * b, ty + dy * u - Math.sin(u * Math.PI) * lift + dx / L * b]; };
    return {
      update(dt) {
        t += dt;
        if (!called && t >= Tm.call) { called = true; lights.add(tx, ty, 70, C[4], 1, 0.3); for (let i = 0; i < 22; i++) { const a = Rg.range(0, TAU), v = Rg.range(80, 200); ps.spawn(P.SPARK, tx, ty, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.45), Rg.pick([WHITE, C[6], GOLD[3]]), 1); } }
        for (const a of allies) if (!a.landed && t >= a.at + Tm.fly) {
          a.landed = true; lights.add(a.x, a.y, 34, C[4], 0.9, 0.25);
          for (let i = 0; i < 12; i++) { const g = -Math.PI / 2 + Rg.range(-1.3, 1.3), v = Rg.range(60, 150); ps.spawn(P.SPARK, a.x, a.y, Math.cos(g) * v, Math.sin(g) * v, Rg.range(0.2, 0.4), Rg.pick([WHITE, C[6], GOLD[3]]), 1); }
        }
        if (t > Tm.call && t < Tm.call + 0.9 && Rg.chance(dt * 10)) ps.spawn(P.STAR, tx + Rg.range(-3, 3), ty + Rg.range(-3, 3), Rg.range(-20, 20), Rg.range(-30, 5), Rg.range(0.4, 0.8), Rg.pick([C[6], GOLD[3]]), Rg.range(0.8, 1.6));   /* his point keeps shining */
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        const run = ease.outCubic(clamp(t / Tm.call)), out = 1 - clamp((t - 1.1) / 0.5);
        if (out > 0) {   /* the light runs up his blade to its point */
          const x = hx + (tx - hx) * run, y = hy + (ty - hy) * run;
          p.glowLine(hx, hy, x, y, 9, C[4], 0.8 * out); p.line(hx, hy, x, y, WHITE); p.line(hx + face, hy, x + face, y, C[5]);
        }
        if (t < Tm.call) for (const q of motes) {   /* sparks drawn in to his point on spirals */
          const s = clamp((t - q.d) / (Tm.call - q.d)); if (s <= 0) continue;
          for (let j = 0; j < 3; j++) { const v = Math.max(0, s - j * 0.06), a = q.a + q.spin * v, r = q.r * (1 - ease.inQuad(v)); p.dot(tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.8, j ? C[4] : q.c, 1 - j * 0.3); }
          sparkle(p, tx, ty, 3 + 10 * s * s, WHITE, C[4], 1);
        }
        if (t >= Tm.call) {
          const u = (t - Tm.call) / 0.5;
          if (u < 1) {   /* the order: a star of light bursts off his point, its long rays up, down and across, thick then thin */
            for (let i = 0; i < 8; i++) {
              const g = i * TAU / 8 - Math.PI / 2, long = i % 2 ? 0.45 : i % 4 === 0 ? 1.25 : 0.85, L = 46 * long * ease.outCubic(clamp(u * 3.5)), w = (i % 2 ? 2.4 : 3.6) * (1 - u) ** 0.8;
              if (L < 2 || w < 0.4) continue;
              tape(p, v => [tx + Math.cos(g) * L * v, ty + Math.sin(g) * L * v], Math.ceil(L / 1.3), v => w * (1 - v) + 0.3, v => (v > 0.5 ? C[4] : C[5]), () => C[1], () => WHITE);
            }
            if (u < 0.2) { const f = u / 0.2; disc(p, tx, ty, 7 * (1 - f) + 2, WHITE); }
          }
          p.glow(tx, ty, 16, C[4], 0.6 * out);
        }
        for (const a of allies) {   /* a ribbon of his light leaping to each hero, nearest first */
          const s = (t - a.at) / Tm.fly; if (s <= 0) continue;
          const to = ease.outCubic(Math.min(1, s)), from = clamp((t - a.at - Tm.fly - Tm.hold) / 0.25), n = Math.ceil(Math.hypot(a.x - tx, a.y - ty) / 2);
          if (from < 1) {
            tape(p, u => way(a, u), n, u => { const v = clamp((u - from) / Math.max(1e-3, to - from)); return (1.3 + 3.2 * Math.sin(Math.PI * Math.min(1, v * 1.08)) + 0.9 * Math.sin(u * 18 - t * 26)) * (1 + 0.2 * Math.sin(t * 10 + a.ph)) * (1 - from * 0.5); },   /* swelling in its middle and thin at both ends, breathing, waves running down it */ u => (u > 0.75 ? GOLD[3] : C[4]), u => (u < 0.6 ? C[1] : C[2]), () => (s < 1.4 ? WHITE : C[6]), from, to);
            for (let i = 0; i < 4; i++) { const u = Math.pow((t * 2.2 + i / 4 + a.ph) % 1, 1.5);   /* quicker as they near the hero */ if (u > to || u < from) continue; const [x, y] = way(a, u), [x2, y2] = way(a, Math.max(0, u - 0.06)); p.line(x2, y2, x, y, WHITE); p.glow(x, y, 4, C[5], 0.5); }   /* light riding out along it */
            if (s < 1) { const [x, y] = way(a, to); sparkle(p, x, y, 7, WHITE, C[5], 1); }   /* its head */
          }
          const g = (t - a.at - Tm.fly) / 0.4;
          if (g > 0 && g < 0.3) { p.glow(a.x, a.y, 20, C[4], 0.8 * (1 - g / 0.3)); sparkle(p, a.x, a.y, 18 * (1 - g / 0.3) + 4, WHITE, GOLD[3], 1); }   /* it lands: he snaps to attention */
        }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- the Sentinel's Barricade ---- */
export const PLANT_TIME = { plant: 0.06, run: 0.1 };
export const plantSpot = face => [face * 39, -3];   /* his sword's point in the ground (anim_sentinel_attack, its last picture) */
/* o.to: the stone's foot, from his feet; o.hold: how long the barricade stands; o.part 'back' (the seam, under the figures) or 'front' (the blow, over them) */
export const PLANT_SEAM = {
  meta: { name: 'Barricade: he plants his sword', size: [300, 260], origin: [150, 130], duration: 2, loop: false, fps: 30, options: { to: [70, 10], hold: 1, face: 1, part: 'all', seed: 8 } },
  create(o) {
    const Rg = new Rng(o.seed || 8), face = o.face || 1, [px, py] = plantSpot(face), [sx, sy] = o.to || [70, 10], hold = Math.max(0.4, o.hold || 1), Tm = PLANT_TIME;
    const back = o.part !== 'front', front = o.part !== 'back', E = EARTH, G = GOLD;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, G[4], G[3], G[2]] }), lights = new Lights();
    const L = Math.hypot(sx - px, sy - py) || 1, nx = -(sy - py) / L, ny = (sx - px) / L, bends = Array.from({ length: 7 }, (_, i) => (i === 0 || i === 6 ? 0 : Rg.range(-5, 5)));
    const at = u => { const j = u * 6, i = Math.min(5, Math.floor(j)), f = j - i, b = bends[i] * (1 - f) + bends[i + 1] * f; return [px + (sx - px) * u + nx * b, py + (sy - py) * u + ny * b]; };
    const end = Tm.plant + hold;
    const splits = Array.from({ length: 5 }, (_, i) => { const g = Math.atan2(sy - py, sx - px) + Math.PI + (i - 2) * 0.75 + Rg.range(-0.2, 0.2), l = Rg.range(13, 22); return { g, l, b: Rg.range(-0.4, 0.4) }; });   /* the ground split round his blade */
    let t = 0, planted = false, arrived = false;
    return {
      update(dt) {
        t += dt;
        if (!planted && t >= Tm.plant) {
          planted = true;
          if (front) { lights.add(px, py, 40, G[2], 0.9, 0.22); for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + Rg.range(-1.4, 1.4), v = Rg.range(70, 170); ps.spawn(P.SPARK, px, py, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.32), Rg.pick([WHITE, G[4], G[3]]), 1); } }
          if (back) for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; ps.spawn(P.SMOKE, px + s * 4, py + 1, s * Rg.range(20, 50), -Rg.range(2, 10), Rg.range(0.35, 0.6), DUST, Rg.range(2.5, 4), 0, PF.BIG); }
        }
        if (!arrived && t >= Tm.plant + Tm.run) { arrived = true; if (front) lights.add(sx, sy, 30, G[2], 0.7, 0.2); }
        if (back && t > Tm.plant && t < end && Rg.chance(dt * 6)) { const u = Rg.next(), [x, y] = at(u); ps.spawn(P.SPARK, x, y, Rg.range(-15, 15), -Rg.range(30, 70), Rg.range(0.2, 0.4), Rg.pick([G[4], G[3]]), 1); }   /* sparks off the seam while he holds it */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const to = ease.outCubic(clamp((t - Tm.plant) / Tm.run)), from = clamp((t - end) / 0.3), cool = clamp((t - end) / 0.5), n = Math.ceil(L / 1.5);
        if (to > 0 && from < 1) {   /* the seam: torn from his blade to the stone, lit from inside; it beats while he holds, then shuts from him out */
          const beat = t < Tm.plant + Tm.run + 0.15 ? 1 : 0.45 + 0.35 * Math.max(0, Math.sin((t - Tm.plant) * TAU * 1.6));
          tape(p, at, n, u => (5.4 - 2.2 * u) * (1 - 0.5 * cool), () => E[4], u => (cool > 0.5 ? E[0] : E[1]), u => (cool > 0.4 ? E[2] : beat > 0.8 ? WHITE : G[3]), from, to);
          for (let i = 0; i < 3; i++) { const u = ((t - Tm.plant) * 1.4 + i / 3) % 1; if (u > to || u < from || cool > 0) continue; const [x, y] = at(u); p.glow(x, y, 8, G[2], 0.6); disc(p, x, y, 1.4, WHITE); }   /* his strength running out along it to the stone */
          if (cool < 1) p.glow(px, py, 14, G[2], 0.5 * beat * (1 - cool));
          for (const c of splits) { const o2 = ease.outCubic(clamp((t - Tm.plant) / 0.07)); tape(p, v => [px + Math.cos(c.g + c.b * v) * c.l * v, py + Math.sin(c.g + c.b * v) * c.l * v * 0.6], Math.ceil(c.l / 1.3), v => 3 * (1 - v) * (1 - 0.6 * cool), () => E[4], () => E[0], () => (cool > 0.4 ? E[2] : beat > 0.8 ? WHITE : G[3]), from, o2); }
        }
        ps.draw(p, 'back'); if (!front) { ps.draw(p, 'front'); lights.draw(p); }
      },
      draw(p) {
        if (!front) return;
        if (t >= Tm.plant && t < Tm.plant + 0.09) { const u = (t - Tm.plant) / 0.09; p.ellipse(px, py, 26 * (1 - u) + 4, 4.5 * (1 - u) + 1, WHITE); sparkle(p, px, py, 26 * (1 - u) + 6, WHITE, G[3], 1); }   /* the blow, flat on the floor */
        if (!back) ps.draw(p, 'back');
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
