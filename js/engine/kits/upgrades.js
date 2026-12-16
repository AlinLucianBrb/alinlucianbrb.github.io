/* The level-30 upgrades that happen when a bolt hits or an enemy dies. The others live with the attack or ultimate they change
   (look for upgradeOf). The numbers are in js/content/upgrades.js. */
import { BOLT_HOOKS, KILL_HOOKS, around, nearest, upgradeOf } from '../upgrades.js';
import { inflict } from '../combat.js';
import { EFFECT_HOOKS, lasting, applyEffect } from '../effects.js';

/* Hits everything near the enemy a bolt struck (not that enemy again) for `scale` of the bolt's hit. */
const splash = (g, p, e, u) => {
  for (const o of around(g, e.x, e.y, u.radius, e)) g.attack(p.owner, o, p.scale * u.scale, 1, p.as || null);
};

/* Poacher: a splash that also poisons. */
BOLT_HOOKS.hunter_attack = (g, p, e, u) => {
  g.ev?.emit('burst', { x: e.x, y: e.y, r: u.radius, look: 'toxic', enemy: e, crit: !!p.crit });   /* for the picture only (game.js); crit: a critical arrow's */
  for (const o of around(g, e.x, e.y, u.radius, e)) {
    g.attack(p.owner, o, p.scale * u.scale);
    if (!o.dead) inflict(g, p.owner, o, 'poison', p.owner.s.damage * p.scale * u.poison);
  }
};
/* Fire Mage, Alchemist: explosions around the target. */
BOLT_HOOKS.firemage_attack = (g, p, e, u) => { splash(g, p, e, u); g.ev?.emit('explode', { zone: { x: e.x, y: e.y, r: u.radius }, crit: !!p.crit }); };   /* r, crit: for the picture */
BOLT_HOOKS.alchemist_attack = (g, p, e, u) => { splash(g, p, e, u); g.fx?.slash(e.x, e.y, 0, Math.PI, u.radius, 0.2, p.as === 'toxic' ? 'rgba(122,208,75,.5)' : 'rgba(255,138,61,.5)'); };
/* Cold Mage: p.slowed is whether the enemy was slowed before this bolt (which slows it too). */
BOLT_HOOKS.coldmage_attack = (g, p, e, u) => {
  if (!e.dead && p.slowed && g.rng.combat.next() < u.chance) inflict(g, p.owner, e, 'freeze', p.owner.s.damage * p.scale);
};
/* Cold Mage's own burst: the enemies around the target are slowed too (no damage). */
BOLT_HOOKS.coldmage_chill = (g, p, e, u) => {
  for (const o of around(g, e.x, e.y, u.radius, e)) applyEffect(o, 'chill', { t: p.owner.s.chillTime }, p.owner);
};
/* Toxicologist: when an enemy dies poisoned by her, her stacks on it jump to the def.outbreak.to enemies nearest to it
   (within reach px), with the time they had left. */
EFFECT_HOOKS.death.poison = (w, e, f) => {
  const mine = new Map();
  for (const s of f.stacks || []) if (s.src && s.src.def && s.src.def.outbreak && s.t > 0) (mine.get(s.src) || mine.set(s.src, []).get(s.src)).push(s);
  for (const [h, st] of mine) {
    const o = h.def.outbreak, seen = new Set([e]);
    for (let k = 0; k < o.to; k++) {
      const n = nearest(w, e.x, e.y, o.reach, seen);
      if (!n) break;
      seen.add(n);
      for (const s of st) applyEffect(n, 'poison', { t: s.t, dps: s.dps, src: h });   /* its time left: not lengthened again */
      w.fx?.beam(e.x, e.y, n.x, n.y, 0.15, '#7ad04b', 2);
    }
  }
};
/* Lightning Mage: from enemy to enemy. */
BOLT_HOOKS.lightningmage_attack = (g, p, e, u) => {
  const seen = new Set([e]);
  let from = e;
  for (let k = 0; k < u.jumps; k++) {
    const o = nearest(g, from.x, from.y, u.reach, seen);
    if (!o) return;
    seen.add(o);
    g.fx?.beam(from.x, from.y, o.x, o.y, 0.18, '#ffe45c', p.crit ? 7 : 5, from, o);   /* Dec 15: a big jump (thicker on a crit) */
    g.ev?.emit('chainHit', { enemy: o, crit: !!p.crit, dx: o.x - from.x, dy: o.y - from.y });   /* for the picture: the crackle where it lands */
    g.attack(p.owner, o, p.scale * u.scale);
    from = o;
  }
};

/* Berserker: kills stretch Frenzy (h.frenzyMore: how much this one was stretched, reset when it is cast). */
KILL_HOOKS.berserker_ult = (w, h, e, u) => {
  const b = (h.buffs || []).find(x => x.id === 'frenzy' && x.t > 0);
  const max = lasting(h, u.max);   /* seconds: longer with the duration stat, like Frenzy itself */
  if (!b || (h.frenzyMore || 0) >= max) return;
  const more = Math.min(lasting(h, u.per), max - (h.frenzyMore || 0));
  b.t += more; h.frenzyMore = (h.frenzyMore || 0) + more;
};

/* Fire Mage's Wildfire: an enemy that dies with it explodes, hurting the enemies around it. */
EFFECT_HOOKS.death.wildfire = (w, e, f) => {
  const u = upgradeOf(f.src, 'firemage_ult');
  if (!u) return;
  for (const o of around(w, e.x, e.y, u.radius, e)) w.dot(f.src, o, f.src.s.damage * u.scale, 'fire');
  w.ev.emit('explode', { zone: { x: e.x, y: e.y } });
};
