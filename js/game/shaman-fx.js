/* How the Shaman and his forms look in a match (Dec 19): which effect plays on each thing their rules say (shamanCues), and what
   is drawn every frame while it lasts: the tornado, the Witch Doctor's links and the trail of his flies, the totems. The
   effects themselves: fx/storms.js, fx/voodoo.js, fx/totems.js, fx/tectonic.js; the rules: js/engine/kits/shaman.js. */
import { COLS, ROWS, T } from '../content/data.js';
import { calm } from '../core/prefs.js';
import { FLIES } from '../engine/kits/shaman.js';
import { relicOf } from '../engine/legend-perks.js';
import { playOn, drawShot, drawScale, prewarm } from './pixelfx.js';
import { SURGE } from '../engine/kits/shaman.js';
import { at, drawSprite, enemyHeight, unsquash } from './sprites.js';
import * as juice from './juice.js';
import { areaBox } from './fx/impact.js';
import { chainBox, LEAP_GAP } from './fx/storms.js';
import { STORM_TOTEM, PLANT_DROP } from './fx/totems.js';
import { crackBox, HEAVE } from './fx/tectonic.js';

const MAP_W = COLS * T, MAP_H = ROWS * T, FEET = T * 0.3, TOTEM_FOOT = 14, TOTEM_HEAD = 20;
const MAGE_VOLT = '#ffd84a';
const seedOf = e => (e.id || 1) % 97 + 1;

/* ---- what plays when ---- */
/* ctx: { v (the view: speed), bodyOf, shotFrom, markOn (render.js), critLands (the freeze and shake of a critical hit) } */
const CRITS = new Set(['tornado', 'surge', 'tectonic']);   /* the ultimates of the heroes below */
export function shamanCues(w, { v, bodyOf, shotFrom, markOn, critLands }) {
  const on = () => w.fx && !calm(), speed = () => Math.max(1, v.speed);
  /* which of a hero's hits were critical: told by 'damage', used by the event that follows in the same moment */
  const rolled = new WeakMap();
  w.ev.on('damage', ({ hero, enemy, kind, crit }) => {
    if (!w.fx || !hero || kind === 'ailment' || !CRITS.has(hero.def.ultimate)) return;
    let m = rolled.get(hero); if (!m || m.tick !== w.tick) rolled.set(hero, m = { tick: w.tick, set: new Set() });
    if (crit) m.set.add(enemy);
  });
  const critsOf = hero => { const m = rolled.get(hero); return m && m.tick === w.tick ? m.set : new Set(); };
  const bolt = (key, x, y, lift, e, opts) => {   /* from (x, y), lift px up, to the middle of e's body */
    const k = drawScale(key), x2 = (e.x - x) / k, y2 = (e.y - bodyOf(e).lift - y + lift) / k;
    return playOn(key, x, y, lift, null, { x2, y2, box: chainBox(x2, y2), seed: seedOf(e) + (w.tick || 0) % 50, ...opts });
  };
  const jolt = (e, opts) => playOn('jolt', e.x, e.y, bodyOf(e).lift, null, { floor: bodyOf(e).lift / drawScale('jolt'), seed: seedOf(e) + (w.tick || 0) % 50, ...opts });

  /* the Shaman: the lightning leaps from his staff to each in turn */
  w.ev.on('chain', ({ hero, links, crit: all }) => {   /* all: the Lightning Mage's: one roll for the whole chain; hers is thicker, in gold */
    if (!w.fx || !links.length) return;
    const mage = hero.def.form === 'lightningmage', tint = mage ? MAGE_VOLT : undefined, W = mage ? 2 : 1.6, stay = true, crits = critsOf(hero), s = shotFrom(hero, links[0].x);
    let from = { x: s.x, y: s.y, lift: s.lift }, hard = false;
    links.forEach(({ enemy: e }, i) => {
      const crit = !!all || crits.has(e), wait = i * LEAP_GAP, lift = bodyOf(e).lift;
      if (bolt('chainBolt', from.x, from.y, from.lift, e, { wait, crit, w: (i ? 1.6 : 2) * W, ...(tint ? { tint } : {}) })) jolt(e, { wait: wait + 0.05, crit, stay, ...(tint ? { tint } : {}), dir: [e.x - from.x, e.y - lift - from.y + from.lift] });
      else w.fx.beam(from.x, from.y - from.lift, e.x, e.y - lift, 0.16, tint || '#9fd8ff', (crit ? 4 : 2.5) * W);   /* fewer effects: a plain line */
      from = { x: e.x, y: e.y, lift }; hard = hard || crit;
    });
    if (hard) critLands();
  });
  w.ev.on('tornadoHit', ({ zone, hits }) => {
    const f = twister(zone), k = drawScale('tornado'), crits = critsOf(zone.owner);
    f.sky.n = f.ground.n = (f.sky.n || 0) + 1; f.sky.zap = hits.slice(0, 8).map(e => [(e.x - zone.x) / k, (e.y - bodyOf(e).lift - zone.y) / k]);
    if (!on()) return;
    let hard = false;
    for (const e of hits.slice(0, 12)) { const crit = crits.has(e); hard = hard || crit; jolt(e, { crit, dir: [e.x - zone.x, e.y - zone.y] }); if (!e.dead) juice.shove(e, 2 * zone.x - e.x, 2 * zone.y - e.y, 1.5); }   /* sucked in a little */
    juice.shake(hard ? 0.16 : 0.07, v.speed); if (hard) critLands();
  });

  /* the Witch Doctor's flies: they bite each enemy they pass */
  w.ev.on('flyBite', ({ hits, dx, dy }) => { if (on()) for (const e of hits.slice(0, 10)) playOn('flyBite', e.x, e.y, bodyOf(e).lift, null, { dir: [dx, dy], seed: seedOf(e) + w.tick % 50 }); });

  /* the Totemist */
  w.ev.on('totem', ({ zone: z }) => {
    if (!on()) return;
    playOn('totemPlant', z.x, z.y + TOTEM_FOOT, 0, null, { kind: z.kind, seed: z.cx * 7 + z.cy + 1 });
    for (const n of [0, 2]) for (const [k, o] of looks(z.kind, SURGE.radius, n, false)) prewarm(k, o);   /* its ultimate, drawn ahead (no stutter the first time) */
  });
  const struck = (z, e, crit, big) => {   /* each element's own hit */
    const b = bodyOf(e), o = { crit, big, dir: [e.x - z.x, e.y - z.y], seed: seedOf(e) + (w.tick || 0) % 50 };
    if (z.kind === 'storm') { jolt(e, { ...o, stay: true, tint: STORM_TOTEM }); return; }
    const ice = z.kind === 'frost'; if (!ice || big || crit) playOn(ice ? 'iceHit' : 'fireHit', e.x, e.y, b.lift, null, o);   /* the frost breathes twice a second: its burst only on a critical hit */
    markOn(ice ? 'totemRime' : 'totemScorch', e, crit, 0.9, { floor: b.lift / drawScale('totemRime'), seed: seedOf(e) });   /* Dec 21: its element crawls over the enemy, like the lightning's crackle (fx/totems.js) */
  };
  w.ev.on('totemFire', ({ zone: z, hits }) => {
    if (!on()) return;
    const crits = critsOf(z.owner);
    if (z.kind === 'frost') { const R = 70 / drawScale('totemNova'); playOn('totemNova', z.x, z.y, 0, null, { R, box: areaBox(R * 1.4, 40), crit: hits.some(e => crits.has(e)), seed: (w.tick || 0) % 3 + 1 }); }   /* three looks, each drawn once and kept (pixelfx cache) */   /* Dec 21: a circle again, it hits all in reach */
    hits.slice(0, 8).forEach((e, i) => {   /* flame: a jet to each target; storm: the chain, the totem to the first, then each to the next */
      const crit = crits.has(e), from = z.kind === 'storm' && i ? hits[i - 1] : null;
      if (z.kind === 'flame') bolt('fireJet', z.x, z.y, TOTEM_HEAD, e, { crit });
      else if (z.kind === 'storm') bolt('chainBolt', from ? from.x : z.x, from ? from.y : z.y, from ? bodyOf(from).lift : TOTEM_HEAD, e, { crit, w: 2.6, tint: STORM_TOTEM, wait: i * 0.07 });
      struck(z, e, crit, false);
    });
    if (hits.some(e => crits.has(e))) critLands();
  });
  /* Dec 21: the frost ultimate is the totem breath (the library's Frost breath made round), on the surges' beats */
  /* Dec 21, speed: each look is drawn once and its pictures kept (pixelfx cache), so the options repeat exactly: one seed,
     and the first two pulses alike (n 0), the last one bigger and lingering (n 2); drawn ahead when a totem is planted */
  const looks = (kind, r, n, crit) => {
    if (kind === 'frost') { const R = r / drawScale('totemBreath'); return [['totemBreath', { R, crit, box: areaBox(R * 1.2, 40), seed: 1 }]]; }
    const R = r / drawScale('surgeGround'), o = { kind, R, n: n > 1 ? 2 : 0, crit, box: areaBox(R, 90), seed: 1 };
    return [['surgeGround', { ...o, part: 'back' }], ['surgeBurst', { ...o, part: 'front' }]];
  };
  const pulse = (z, r, n, crit) => { for (const [k, o] of looks(z.kind, r, n, crit)) playOn(k, z.x, z.y, 0, null, o); };
  w.ev.on('surge', ({ zone: z, hits, r, n }) => {
    if (!on()) return;
    const crits = critsOf(z.owner), crit = hits.some(e => crits.has(e));
    pulse(z, r, n, crit);
    for (const e of hits.slice(0, 12)) { struck(z, e, crits.has(e), true); if (!e.dead) juice.shove(e, z.x, z.y, 2); }
    juice.shake((crit ? 0.4 : 0.22) + 0.08 * n, v.speed, 0.06 / speed()); if (crit) critLands();
  });
  w.ev.on('explode', ({ zone: z, r }) => { if (z.type === 'totem' && on()) { pulse(z, r, 1, critsOf(z.owner).size > 0); juice.shake(0.2, v.speed, 0.06 / speed()); } });   /* Bursting totems */

  /* the Earthcaller */
  w.ev.on('fissure', ({ zone: z, hits, again }) => {
    if (!on()) return;
    const k = drawScale('fissureCrack'), pts = z.pts.map(([x, y]) => [(x - z.x) / k, (y - z.y) / k]).reverse(), crits = critsOf(z.owner), crit = hits.some(e => crits.has(e));   /* from the first enemy back */
    if (pts.length < 2) return;
    const o = { pts, box: crackBox(pts), again: !!again, crit, seed: (w.tick || 0) % 97 + 1 };
    if (playOn('fissureCrack', z.x, z.y, 0, null, { ...o, part: 'back' })) torn.add(z);
    playOn('fissureBurst', z.x, z.y, 0, null, { ...o, part: 'front' });
    for (const e of hits.slice(0, 12)) playOn('stoneHit', e.x, e.y + 4, 0, null, { wait: Math.min(0.1, Math.hypot(e.x - z.x, e.y - z.y) / 800), crit: crits.has(e), big: !!(e.def && e.def.boss), seed: seedOf(e) });
    for (const e of hits.slice(0, 12)) if (!e.dead) markOn('stoneGrip', e, crits.has(e), 1.1, { wait: 0.06, seed: seedOf(e) });   /* Dec 20: the road closes round its legs (fx/shamans.js) */
    if (again) juice.shake(0.14, v.speed); if (crit) critLands();
  });
  w.ev.on('tectonic', ({ hero, moved }) => {   /* the whole map, at the board's own size (like the Blizzard) */
    if (!on()) return;
    const k = drawScale('upheavalGround'), y0 = hero.y + FEET, far = Math.max(...[[0, 0], [MAP_W, 0], [0, MAP_H], [MAP_W, MAP_H]].map(([x, y]) => Math.hypot(x - hero.x, y - y0))), crits = critsOf(hero), crit = moved.some(m => crits.has(m.enemy)), s = speed();
    const o = { box: [Math.ceil(MAP_W / k), Math.ceil(MAP_H / k), Math.round(hero.x / k), Math.round(y0 / k)], R: far / k, speed: HEAVE.speed / k, wait: HEAVE.wait, crit, seed: (hero.id || 1) + (w.tick || 0) % 50 };
    playOn('upheavalGround', hero.x, y0, 0, null, { ...o, part: 'back' }); playOn('upheavalBurst', hero.x, y0, 0, null, { ...o, part: 'front' });
    for (const { enemy: e, x, y, d } of moved) {
      const wait = HEAVE.wait + Math.hypot(x - hero.x, y - y0) / HEAVE.speed;   /* thrown as the wave reaches it */
      playOn('stoneHit', x, y + 4, 0, null, { wait, crit: crits.has(e), big: true, dir: [e.x - x, e.y - y], seed: seedOf(e) });
      if (!e.dead) markOn('stoneGrip', e, crits.has(e), 1.1, { wait: wait + 0.06, seed: seedOf(e) });
      if (!e.dead && Math.hypot(e.x - x, e.y - y) > 1) juice.slide(e, x, y, d, 0.4, false, wait);
    }
    [[crit ? 0.8 : 0.6, 0], [0.4, 0.14], [0.3, 0.28], [0.15, 0.46]].forEach(([a, t]) => juice.shake(a, v.speed, (HEAVE.wait + t) / s));   /* jolts, each weaker */
    if (crit) critLands();
  });
}

/* ---- drawn while it lasts ---- */
const twisters = new WeakMap(), torn = new WeakSet(), links = new WeakMap(), planted = new WeakMap();
const twister = z => { let f = twisters.get(z); if (!f) twisters.set(z, f = { ground: { part: 'ground' }, sky: { part: 'sky' } }); return f; };
const wide = h => { const black = relicOf(h, 'witchdoctor'); return black ? black.wider : 1; };   /* Black swarm: wider */

export const SHAMAN_ZONE = {
  tornado(ctx, z) { const f = twister(z).ground; f.R = z.r / drawScale('tornado'); f.left = z.t; drawShot(ctx, 'tornadoGround', f, z.x, z.y, 0, unsquash, false, f); },
  blight(ctx, z) { for (const m of z.marks) at(ctx, m.x, m.y, () => { (m.live ||= { seed: Math.round(m.x * 7 + m.y * 13) % 997 + 1 }).left = m.t; drawShot(ctx, 'foulTrail', m, m.x, m.y, 0, unsquash, false, m.live); }); },
  /* a totem: falls in and lands squashed, hops when it fires; its own effects carry its element */
  totem(ctx, z) {
    let b = planted.get(z); if (!b) planted.set(z, b = { t: z.t, done: false });
    const age = b.done ? 9 : b.t - z.t; if (age > 0.5 || age < 0) b.done = true;
    const fall = age >= 0 && age < PLANT_DROP ? 1 - (age / PLANT_DROP) ** 2 : 0, s = age - PLANT_DROP, land = s >= 0 && s < 0.24 ? -0.32 * Math.cos(s / 0.24 * Math.PI * 1.5) * (1 - s / 0.24) : 0, hop = z.flash > 0 ? 0.16 * Math.sin(Math.min(1, z.flash / 0.15) * Math.PI) : 0, sy = 1 + (fall ? 0.22 : 0) + land + hop;
    ctx.save(); ctx.globalAlpha = Math.min(1, z.t * 2);
    ctx.beginPath(); ctx.ellipse?.(z.x, z.y + TOTEM_FOOT, 13 * (1 - fall * 0.5), 4 * (1 - fall * 0.5), 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
    if (z.flash > 0 && calm()) { ctx.beginPath(); ctx.arc(z.x, z.y - 6, 18 + 20 * z.flash, 0, 7); ctx.fillStyle = TOTEM_GLOW[z.kind]; ctx.fill(); }
    ctx.translate(z.x, z.y + TOTEM_FOOT - 46 * fall); ctx.scale(2 - sy, sy);
    if (!drawSprite(ctx, 'minion_totem_' + z.kind, 0, -8 - TOTEM_FOOT, 48)) { ctx.fillStyle = '#7a4b26'; ctx.fillRect(-5, -36, 10, 34); }
    ctx.restore();
  },
  /* the crack along the path, only where the effect could not play ("Fewer effects"): a plain jagged line closing */
  fissure(ctx, z) {
    const k = z.t / z.life, pts = z.pts || [];
    if (pts.length < 2 || torn.has(z)) return;
    ctx.globalAlpha = Math.min(1, k * 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, c] of [[7 * k + 2, 'rgba(110,75,40,.9)'], [3 * k + 1, '#1a120a']]) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
};
const TOTEM_GLOW = { flame: 'rgba(255,138,61,.3)', frost: 'rgba(143,211,255,.3)', storm: 'rgba(255,228,92,.3)' };

/* the swarm of flies, as wide as it reaches */
export function drawFlies(ctx, p) {
  const f = p.flies ||= {}; f.r = FLIES.reach * wide(p.owner) / drawScale('swarmShot');
  return drawShot(ctx, 'swarmShot', p, p.x, p.y, 0, unsquash, false, f);
}
/* over the figures: the tornado itself, and the threads between linked enemies (from the moment the dart lands).
   pos(e): where an enemy is drawn (one pushed back still slides) */
export function drawShamans(ctx, g, pos) {
  const flying = new Set(); for (const p of g.projs) if (p.look === 'dart') flying.add(p.target);
  const seen = new Set();
  for (const e of g.enemies) {
    const grp = !e.dead && e.fx && e.fx.link && e.fx.link.grp; if (!grp || seen.has(grp)) continue;
    seen.add(grp); if (flying.has(grp.members[0]) && !links.has(grp)) continue;
    let f = links.get(grp); if (!f) links.set(grp, f = { list: [], left: 0 });
    const on = grp.members.filter(q => !q.dead && q.fx && q.fx.link && q.fx.link.grp === grp), a = pos(on[0]) || on[0], k = drawScale('voodooLink');
    f.left = Math.max(...on.map(q => q.fx.link.t)); f.list = on.map(q => { const c = pos(q) || q; return { x: (c.x - a.x) / k, y: (c.y - a.y) / k, h: (enemyHeight(q.type, T) || 40) / k }; });
    at(ctx, a.x, a.y, () => drawShot(ctx, 'voodooLink', grp, a.x, a.y, 0, unsquash, false, f));
  }
  for (const z of g.zones || []) if (z.type === 'tornado') { const f = twister(z).sky; f.left = z.t; at(ctx, z.x, z.y, () => drawShot(ctx, 'tornado', f, z.x, z.y, 0, unsquash, false, f)); }
}
