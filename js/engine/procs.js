/* What the effect stats do (js/content/effect-stats.js): the situational damage of a hit, what follows a hit, and what follows a
   kill or an ultimate. A hero whose effect stats are all 0 (s.fxOn false) never comes here, and uses no random rolls. Extra hits
   (a chain, a splash...) never cause more of them. */
import { PROC, EFFECT_KEYS } from '../content/effect-stats.js';
import { T } from '../content/data.js';
import { KIT_GROUPS } from '../content/hero-kits.js';
import { EFFECTS, applyEffect } from './effects.js';
import { gainEnergy } from './ultimates.js';
import { nearest, around } from './upgrades.js';

export const hasEffects = s => EFFECT_KEYS.some(k => s[k] > 0);
let busy = false;        /* inside an extra hit */
export const isExtra = () => busy;
export function extra(f) { busy = true; try { f(); } finally { busy = false; } }

/* Your other heroes within `reach` tiles (Lone wolf: 3). */
export const within = (w, h, reach) => { let n = 0; for (const o of w.heroes) if (o !== h && o.id !== h.id && !o.echoOf && (o.owner || 0) === (h.owner || 0) && Math.max(Math.abs(o.cx - h.cx), Math.abs(o.cy - h.cy)) <= reach) n++; return n; };
const AILMENT_IDS = KIT_GROUPS.ailment;   /* Cruel Streak: bleed, burn, chill, shock, poison, corruption */
export const beside = (w, h) => { let n = 0; for (const o of w.heroes) if (o !== h && o.id !== h.id && (o.owner || 0) === (h.owner || 0) && Math.max(Math.abs(o.cx - h.cx), Math.abs(o.cy - h.cy)) === 1) n++; return n; };
const held = e => { if (!e.fx) return false; for (const id in e.fx) { const d = EFFECTS[id]; if (d.kind === 'slow' || d.kind === 'freeze' || d.speedMult) return true; } return false; };

/* The multiplier of one hit (its own count of hits goes up with it: Tempo). full: a whole hit, not a beam's sliver. */
export function damageBonus(w, h, e, s, full) {
  let k = 0;
  const life = e.hp / e.max;
  if (s.vsLow > 0 && life < PROC.low) k += s.vsLow;
  if (s.vsFull > 0 && life > PROC.full) k += s.vsFull;
  if (s.vsBoss > 0 && e.def && e.def.boss) k += s.vsBoss;
  if (s.vsHeld > 0 && held(e)) k += s.vsHeld;
  if (s.vsFrozen > 0 && e.fx && e.fx.freeze) k += s.vsFrozen;
  if (s.lone > 0 && !within(w, h.echoOf || h, PROC.loneReach)) k += s.lone;
  if (s.brother > 0) k += s.brother * beside(w, h.echoOf || h);
  if (s.lastStand > 0) k += s.lastStand * Math.max(0, (w.livesStart || 0) - w.lives);   /* Last stand: per life lost */
  if (s.farSight > 0) { const r = (h.echoOf || h).s.range; if (r > 0 && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 >= (r * 2 / 3) ** 2) k += s.farSight; }   /* Far sight: the outer third */
  if (s.trophy > 0) k += s.trophy * Math.min(PROC.trophyMost, Math.floor(w.kills / 50));
  if (s.fever > 0) { const p = w.players && w.players[h.owner || 0]; if (p) k += s.fever * Math.floor(p.gold / 200); }
  if (s.perTile > 0) k += s.perTile * Math.hypot(e.x - h.x, e.y - h.y) / T;
  if (s.focus > 0) { const root = h.echoOf || h, t = root.near && root.near.get(e); if (t) k += s.focus * Math.min(PROC.focusMost, t); }   /* Relentless */
  if (s.cruel > 0 && e.fx) { let n = 0; for (const id of AILMENT_IDS) if (e.fx[id]) n++; k += s.cruel * n; }
  if (s.opening > 0 && !e.struck) k += s.opening;                                         /* Opening Volley */
  if (s.hexMark > 0) {   /* Hex Mark: the first of the player's heroes to hit the enemy marks it */
    const root = h.echoOf || h, own = root.owner || 0, by = (e.hexBy ||= {});
    if (by[own] === undefined && full && !busy) by[own] = root.id;
    if (by[own] !== undefined) k += by[own] === root.id ? -s.hexMark : s.hexMark;
  }
  if (full && !busy) {
    const root = h.echoOf || h;
    root.hitN = (root.hitN || 0) + 1;
    if (s.tempo > 0 && root.hitN % PROC.tempo === 0) k += s.tempo;
  }
  return 1 + k;
}
/* After a whole hit that dealt `total`. o: { scale, as, stats, own, crit, shocked (before the hit) }. */
export function afterHit(w, h, e, total, s, o) {
  if (busy || !(total > 0)) return;
  const roll = c => c > 0 && w.rng.combat.next() < Math.min(1, c), root = h.echoOf || h;
  if (s.splash > 0) extra(() => { for (const t of [...w.enemies]) if (!t.dead && t !== e && (t.x - e.x) ** 2 + (t.y - e.y) ** 2 <= PROC.splash ** 2) w.hit(h, t, total * s.splash, o.own, true); });
  if (o.crit && s.chainHit > 0) { const t = nearest(w, e.x, e.y, PROC.chain, new Set([e])); if (t) { w.fx?.beam(e.x, e.y, t.x, t.y, 0.12, '#ffd84a', 2); extra(() => w.attack(h, t, o.scale * s.chainHit, 1, o.as, o.stats)); } }   /* Chain reaction */
  if (o.crit && roll(s.chainCrit)) { const t = nearest(w, e.x, e.y, PROC.chain, new Set([e])); if (t) { w.fx?.beam(e.x, e.y, t.x, t.y, 0.12, '#ffd84a', 2); extra(() => w.attack(h, t, o.scale * 0.5, 1, o.as, o.stats)); } }
  if (o.basic) {   /* a basic attack's hit (ultimates.js basicAttack) */
    if (s.ricochet > 0) { const t = nearest(w, e.x, e.y, PROC.chain, new Set([e])); if (t) { w.fx?.beam(e.x, e.y, t.x, t.y, 0.1, '#e8e0c8', 2); extra(() => w.attack(h, t, o.scale * s.ricochet, 1, o.as, o.stats)); } }   /* Ricochet shot */
  }
  if (o.shocked && !e.dead && roll(s.thunder)) extra(() => { w.fx?.strike?.(e.x, e.y); w.attack(h, e, o.scale, 1, 'lightning', o.stats); });
  if (!e.dead && roll(s.recast)) extra(() => w.attack(h, e, o.scale, 1, o.as, o.stats));
  if (s.fifth > 0 && !e.dead && (root.hitN || 0) % PROC.fifth === 0) extra(() => w.attack(h, e, o.scale, 1, o.as, o.stats));
  /* Hoarfrost: every 5th cold hit on a chilled enemy freezes it (holds have their limit, see tickHold). */
  if (s.deepFreeze > 0 && !e.dead && o.own === 'cold' && e.fx && e.fx.chill && (e.chillHits = (e.chillHits || 0) + 1) >= PROC.chillHits) {
    e.chillHits = 0; applyEffect(e, 'freeze', { t: s.deepFreeze }, h);
  }
  /* Judgement: a killing holy hit passes its extra damage on to the nearest enemy. */
  if (s.overkill > 0 && e.dead && o.own === 'holy' && e.overkill > 0) {
    const t = nearest(w, e.x, e.y, PROC.chain, new Set([e]));
    if (t) { w.fx?.beam(e.x, e.y, t.x, t.y, 0.12, '#fff0a8', 2); extra(() => w.hit(h, t, e.overkill * s.overkill, 'holy', true)); }
  }
  /* Conductor: a fire hit on an enemy that was shocked explodes around it. */
  if (s.conductor > 0 && o.own === 'fire' && o.shocked) extra(() => {
    w.fx?.explode?.(e.x, e.y);
    for (const t of [...w.enemies]) if (!t.dead && t !== e && (t.x - e.x) ** 2 + (t.y - e.y) ** 2 <= PROC.splash ** 2) w.hit(h, t, total * s.conductor, 'fire', true);
  });
  /* Bloodbond: a kill by a minion (its hit uses the minion's stats) gives its hero energy. */
  if (s.feed > 0 && e.dead && o.stats && o.stats === h.ms) gainEnergy(h, s.feed);
}
/* Relentless (Physical): how long each enemy has been in a hero's range, in seconds; an enemy that leaves starts again.
   Called every step for heroes with the stat. */
export function trackFocus(w, h, dt) {
  if (!(h.s.focus > 0)) { h.near = null; return; }
  const r2 = h.s.range * h.s.range, was = h.near, now = new Map();
  for (const e of w.enemies) if (!e.dead && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= r2) now.set(e, ((was && was.get(e)) || 0) + dt);
  h.near = now;
}
/* Momentum: each kill adds a step and starts the time again; the buff is made anew, since a running buff keeps its numbers. */
function momentum(w, h) {
  const v = Math.min(PROC.momentum.most, h.s.momentum), list = (h.buffs ||= []), i = list.findIndex(b => b.id === 'momentum');
  const n = Math.min(PROC.momentum.stacks, (i >= 0 && list[i].t > 0 ? h.momentumN || 0 : 0) + 1);
  if (i >= 0) list.splice(i, 1);
  h.momentumN = n;
  w.addBuff(h, 'momentum', 'Momentum ×' + n, ['speed', 'castSpeed'].map(stat => ({ stat, type: 'inc', value: v * n })), PROC.momentum.seconds);   /* longer with the duration stat, like every buff */
}
export function attachProcs(w) {
  w.ev.on('kill', ({ hero, enemy }) => {
    const h = hero && (hero.echoOf || hero);
    if (h && h.s && h.s.momentum > 0) momentum(w, h);
    if (enemy && enemy.fx) pestilence(w, enemy);
    /* Wildfire: a burning enemy that dies passes its burn on, if the hero who set it has the relic. */
    const b = enemy && enemy.fx && enemy.fx.burn, src = b && b.src;
    if (src && src.s && src.s.wildfire > 0) {
      const skip = new Set([enemy]);
      for (let n = 0; n < Math.round(src.s.wildfire); n++) {
        const t = nearest(w, enemy.x, enemy.y, PROC.chain, skip);
        if (!t) break;
        skip.add(t); applyEffect(t, 'burn', { t: Math.max(1, b.t), dps: b.dps, src });
      }
    }
  });
  w.ev.on('ultimate', ({ hero: h }) => {
    if (h.s.afterglow > 0) w.addBuff(h, 'afterglow', 'Afterglow', [{ stat: 'damage', type: 'more', value: h.s.afterglow }], PROC.afterglowSeconds);
    if (!(h.s.overflow > 0)) return;
    for (const o of w.heroes) if (o !== h && (o.owner || 0) === (h.owner || 0)) gainEnergy(o, Math.min(PROC.overflowMost, h.s.overflow));
  });
}
/* Pestilence: each damage over time the enemy died with, from a hero that has the relic: the enemies around take `pestilence`
   times what was left of it at once, and the ones that live through that catch it. */
function pestilence(w, e) {
  const left = [];
  for (const id in e.fx) {
    const def = EFFECTS[id], f = e.fx[id];
    if (!def || (def.kind !== 'dot' && !def.stacks)) continue;
    for (const st of new Set(def.stacks ? f.stacks : [f])) if (st.t > 0 && st.dps > 0 && st.src && st.src.s && st.src.s.pestilence > 0) left.push({ id, st: { ...st }, type: def.type });
  }
  if (!left.length) return;
  const near = around(w, e.x, e.y, PROC.pestilenceRadius, e);
  if (near.length) w.ev.emit('explode', { zone: { x: e.x, y: e.y } });
  for (const o of near) {
    for (const x of left) { if (o.dead) break; w.dot(x.st.src, o, x.st.dps * x.st.t * x.st.src.s.pestilence, x.type); }
    if (!o.dead) for (const x of left) applyEffect(o, x.id, { ...x.st });
  }
}
/* Thick of battle (world.js, every step): how much sooner the hero's next attack comes, from the enemies in its range. */
export function crowdHaste(w, h) {
  const r2 = h.s.range * h.s.range; let n = 0;
  for (const e of w.enemies) if (!e.dead && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= r2 && ++n >= PROC.crowdMost) break;
  return h.s.crowd * n;
}
/* Ailments just put on an enemy (inflict, combat.js): Pyromancy's stagger and Thunderstruck's jump. fresh: it was not there before. */
export function afterAilment(w, h, e, id, hit, fresh, inflict) {
  const s = h && h.s;
  if (!s || !s.fxOn) return;
  if (id === 'burn' && fresh && s.stagger > 0) applyEffect(e, 'stun', { t: s.stagger }, h);
  if (id === 'shock' && s.arcing > 0 && !busy) { const t = nearest(w, e.x, e.y, PROC.jump, new Set([e])); if (t && !(t.fx && t.fx.shock)) extra(() => inflict(w, h, t, 'shock', hit)); }
}
/* Sunder: how many points of defenses an enemy's Corruption takes (mitigate, combat.js). */
export function withered(e) {
  const c = e.fx && e.fx.corruption;
  if (!c || !c.stacks || !c.stacks.length) return 0;
  let k = 0;
  for (const st of c.stacks) k += (st.src && st.src.s && st.src.s.wither) || 0;
  return k;
}
/* Toxins: whether an enemy's poison stops it from healing. */
export const cannotHeal = e => !!(e.fx && e.fx.poison && e.fx.poison.stacks && e.fx.poison.stacks.some(st => st.src && st.src.s && st.src.s.venom > 0));
