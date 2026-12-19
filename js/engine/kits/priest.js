/* The Priest: a support caster. Smite (a bolt of light) and Blessing (nearby heroes +30% damage); at level 15 she becomes
   - Incantation: an aura (js/engine/aura.js) that burns enemies and speeds up the heroes inside; Crescendo widens and
     strengthens it;
   - Archangel: a lance of light that pierces a line; she can stand on the path; Judgement executes the toughest enemy;
   - Gospel: each Psalm gives energy to the heroes around her; Sanctuary turns back the first enemy to reach the gate each
     wave; Conversion turns the toughest enemy into a spirit that walks back down the path striking its old allies. */
import { registerBehavior, ready, rearm, strike, charge, look, pickTarget, pickStrongest, targetCount, pickTargets } from '../behaviors.js';
import { registerUltimate, gainEnergy } from '../ultimates.js';
import { PROJECTILES } from '../projectiles.js';
import { ZONES } from '../zones.js';
import { execute, rollAttack } from '../combat.js';
import { LEAK_GUARDS, pathPos } from '../enemies.js';
import { isShielded } from '../enemy-abilities.js';
import { upgradeOf } from '../upgrades.js';
import { relicOf } from '../legend-perks.js';
import { REVELATION } from '../synergy.js';
import { lasting } from '../effects.js';
import { T } from '../../content/data.js';
import '../aura.js';

/* ---- Priest ---- */
export const BLESSING = { seconds: 5, mods: [{ stat: 'damage', type: 'more', value: 0.3 }] };
registerUltimate('blessing', { buff: 'blessing', name: 'Blessing', desc: 'Heroes within the Priest\'s range, the Priest too, deal +30% damage for {t:5}.', damageMult: 1,
  onFire(w, h) {
    const r2 = h.s.range * h.s.range;
    for (const o of w.heroes) if ((o.x - h.x) ** 2 + (o.y - h.y) ** 2 <= r2) w.addBuff(o, 'blessing', 'Blessing', BLESSING.mods, BLESSING.seconds, h);
    w.fx?.slash(h.x, h.y, 0, Math.PI, h.s.range, 0.5, 'rgba(255,240,168,.3)');
  } });

/* Holy nova (Dec 19, replaces Blessing as her ultimate; Blessing is kept for tools and old saves): after a moment of
   gathering light (HOLY_NOVA.wait), a ring of holy light rolls out from the Priest to her range at HOLY_NOVA.speed px/s,
   hitting every enemy it reaches once for HOLY_NOVA.scale x a hit (each its own crit roll). */
export const HOLY_NOVA = { scale: 2, speed: 300, wait: 0.15 };
registerUltimate('nova', { name: 'Holy nova', desc: 'A ring of holy light rolls out from the Priest to her range, hitting every enemy it reaches once for {2}.', damageMult: 1,
  onFire(w, h) { w.zones.push({ type: 'holynova', owner: h, x: h.x, y: h.y, r: -HOLY_NOVA.wait * HOLY_NOVA.speed, R: h.s.range, done: [] }); } });
ZONES.holynova = {
  update(g, z, dt) {
    z.r += HOLY_NOVA.speed * dt;
    const r = Math.min(z.r, z.R);
    for (const e of [...g.enemies]) if (!e.dead && !z.done.includes(e) && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= r * r) {
      z.done.push(e);
      const own = g.attackRoll; g.attackRoll = {}; g.attack(z.owner, e, HOLY_NOVA.scale); g.attackRoll = own;
    }
    return z.r < z.R;
  }
};

/* ---- Incantation ---- */
/* The aura's blessing (Hymn, +15% attack and cast speed) is set on the form in data.js; Crescendo is the ultimate.
   Dec 19: the aura grows to its new size over CRESCENDO.grow seconds and shrinks back over the last CRESCENDO.shrink (aura.js auraRadius). */
export const CRESCENDO = { seconds: 5, radius: 2, damage: 3, grow: 0.6, shrink: 0.4 };
registerUltimate('crescendo', { active: h => !!(h.auraBoost && h.auraBoost.t > 0), name: 'Crescendo', desc: 'For {t:5} the aura is twice as wide and deals triple damage.', damageMult: 1,
  onFire(w, h) { const t = lasting(h, CRESCENDO.seconds); h.auraBoost = { t, life: t, radius: CRESCENDO.radius, damage: CRESCENDO.damage, grow: CRESCENDO.grow, shrink: CRESCENDO.shrink }; } });

/* ---- Archangel ---- */
/* A lance of light: flies straight out to the Archangel's range and a little beyond, hitting every enemy it passes once. */
PROJECTILES.lance = { update: (g, p, dt) => PROJECTILES.sword.update(g, p, dt) };
registerBehavior('lance', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      const twin = upgradeOf(t, 'archangel_attack');   /* Twin lances: one more, at another enemy */
      const list = twin ? [...pickTargets(g, t, t.s.range, twin.lances)] : [tg];
      for (const e of list) {
        const len = Math.hypot(e.x - t.x, e.y - t.y) || 1;
        g.projs.push({ type: 'lance', owner: t, x: t.x, y: t.y - 8, dx: (e.x - t.x) / len, dy: (e.y - t.y + 8) / len, dist: 0, max: t.s.range + 30,
          hit: new Set(), scale: mult, color: look(t, mult) });
      }
    }
    charge(g, t);
  }
});
/* Judgement: a giant blade falls on the toughest enemy in range for 8x a hit; a non-boss left under 25% of its life dies. */
export const JUDGEMENT = { scale: 8, execute: 0.25, show: 0.5 };
registerUltimate('judgement', { name: 'Judgement', desc: 'A giant blade falls on the toughest enemy in range for {8}. A non-boss left under 25% life dies.', damageMult: 1,
  onFire(w, h) {
    const u = upgradeOf(h, 'archangel_ult'), wrath = relicOf(h, 'archangel');   /* Last judgement: falls again after a kill; Wrath of heaven: harder */
    for (let k = 0; k <= (u ? u.again : 0); k++) {
      const tg = pickStrongest(w, h, h.s.range);
      if (!tg) return;
      w.zones.push({ type: 'judgement', owner: h, x: tg.x, y: tg.y, r: 26, t: JUDGEMENT.show, life: JUDGEMENT.show, crit: rollAttack(w, h) });
      w.attack(h, tg, JUDGEMENT.scale * (wrath ? wrath.scale : 1));
      execute(w, h, tg, wrath ? wrath.execute : JUDGEMENT.execute);
      if (!tg.dead) return;
    }
  } });
ZONES.judgement = { update: (g, z, dt) => (z.t -= dt) > 0 };   /* only drawn */

/* ---- Gospel ---- */
/* Psalm: bolts of light like Smite; every attack gives PSALM.energy to each other hero within PSALM.radius of the Priest. */
export const PSALM = { energy: 3, radius: 100 };
registerBehavior('psalm', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const first = pickTarget(g, t, t.s.range);
    if (!first) return;
    const n = targetCount(g, t), list = n > 1 ? pickTargets(g, t, t.s.range, n) : [first];
    const mult = strike(g, t, list[0]);
    rearm(t);
    if (mult !== 0) for (const tg of list) g.projs.push({ type: 'bolt', owner: t, target: tg, x: t.x, y: t.y, scale: mult, color: look(t, mult),
      size: mult > 1 ? 8 : 5, look: t.def.projLook || 'orb', speed: t.def.projSpeed || 0, dx: 1, dy: 0 });
    const sermon = relicOf(t, 'gospel'), r = PSALM.radius * (sermon ? sermon.wider : 1);   /* Sermon: more energy, further */
    const r2 = r * r, lift = upgradeOf(t, 'gospel_attack'), rev = upgradeOf(t, 'gospel_passive');
    for (const o of g.heroes) if (o !== t && (o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= r2) {
      gainEnergy(o, PSALM.energy * (sermon ? sermon.energy : 1));
      if (lift) g.addBuff(o, 'psalm', lift.name, lift.mods, lift.seconds, t);
      if (rev) { g.addBuff(o, REVELATION, rev.name, [], rev.seconds, t); o.buffs.find(b => b.id === REVELATION).more = rev.revelation; }   /* Revelation: synergy.js */
    }
    if (g.ev) g.ev.emit('psalm', { hero: t, to: g.heroes.filter(o => o !== t && (o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= r2) });   /* Dec 19: the energy's notes fly to them (game.js) */
    charge(g, t);
  }
});
/* Sanctuary: once per wave, the first enemy (not a boss) that would reach the gate is turned back to the entrance. */
LEAK_GUARDS.push((g, e) => {
  if (e.def.boss) return false;
  const h = g.heroes.find(x => x.def.sanctuary && (x.sanctuaryWave !== g.wave || (x.sanctuaryN || 0) < 1));
  if (!h) return false;
  if (h.sanctuaryWave !== g.wave) { h.sanctuaryWave = g.wave; h.sanctuaryN = 0; }
  h.sanctuaryN++; e.d = 0;
  g.ev.emit('sanctuary', { hero: h, enemy: e });
  return true;
});
/* Conversion: the toughest enemy in range that is not a boss is converted: it leaves the fight (it counts as defeated, with
   its gold) and its spirit walks back down the path toward the entrance for 6 seconds, striking every enemy it meets. */
export const CONVERSION = { seconds: 6, speed: 45, every: 0.4, reach: 24, scale: 1.2 };
registerUltimate('conversion', { name: 'Conversion', desc: 'The toughest enemy in range (not a boss) turns and walks back down the path for {t:6}, striking every enemy it meets.', damageMult: 1,
  onFire(w, h) {
    const r2 = h.s.range * h.s.range;
    for (let n = (upgradeOf(h, 'gospel_ult') || { count: 1 }).count; n > 0; n--) {
      let tg = null;
      for (const e of w.enemies) if (!e.dead && !e.def.boss && !isShielded(e) && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= r2 && (!tg || e.hp > tg.hp)) tg = e;
      if (!tg) return;
      w.ev?.emit('convert', { hero: h, enemy: tg });   /* Dec 19: light wraps it as it turns (game.js) */
      w.projs.push({ type: 'spirit', owner: h, enemy: tg.type, d: tg.d, x: tg.x, y: tg.y, t: lasting(h, CONVERSION.seconds), next: 0 });
      w.hit(h, tg, tg.hp, 'holy');
    }
  } });
PROJECTILES.spirit = {
  update(g, p, dt) {
    if ((p.t -= dt) <= 0) return false;
    p.d = Math.max(0, p.d - CONVERSION.speed * dt);
    pathPos(g.path, p.d / T, p);
    if ((p.next -= dt) <= 0) {
      p.next = CONVERSION.every;
      const r2 = CONVERSION.reach * CONVERSION.reach;
      for (const e of g.enemies) if (!e.dead && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= r2) g.attack(p.owner, e, CONVERSION.scale, 1, 'holy');
    }
    return p.d > 0;
  }
};
