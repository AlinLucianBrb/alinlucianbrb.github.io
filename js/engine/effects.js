/* Effects on enemies: the ailments from js/content/combat.js (bleed, poison, burn, shock, freeze) plus the chill slow kept
   for the archived Frost Mage. Each effect on an enemy is { t: seconds left, dps?, mag?, src? }; poison keeps a list of stacks.
   To add an effect: add it to AILMENTS (for one heroes can cause) or to EXTRA here (for anything else). */
import { AILMENTS } from '../content/combat.js';

const EXTRA = {
  chill: { name: 'Chill', kind: 'slow', speedMult: 0.5, tint: '#8fb4e8' },   /* cold only: cold hits (the Cold Mage, Lunar Druid, frost totems, Long winter) */
  /* A slow that is not cold (the Crusader's Impale, the Earthcaller's Tectonic upgrade): as strong as chill, but Permafrost
     and the cold rules (Hoarfrost, shatter) do not count it. Things that ask for "slowed" enemies count both. */
  slow: { name: 'Slowed', kind: 'slow', speedMult: 0.5, tint: '#b8a88a' },
  /* Rogue's Mark: hits against the enemy get +chance crit chance and +dmg crit damage (see critMult in combat.js). */
  mark: { name: 'Marked', kind: 'mark', tint: '#c77dff' },
  /* Standing in the Alchemist's flammable puddle: half speed. */
  oiled: { name: 'Oiled', kind: 'slow', speedMult: 0.5, tint: '#8a6d3b' },
  /* Upgrades: the Naturist's thorns slow, Blizzard's Frostbite (more damage taken), Inferno's Wildfire (explodes on death). */
  snared: { name: 'Snared', kind: 'slow', speedMult: 0.7, tint: '#6b8f3a' },
  frostbite: { name: 'Frostbite', kind: 'curse', taken: 0.3, tint: '#8fd3ff' },
  wildfire: { name: 'Wildfire', kind: 'curse', tint: '#ff8a3d' },
  /* Curses (put there by abilities, not by damage types or chance rolls). taken: extra damage the enemy takes from everything
     (they add up; bosses take half, see damageTaken). One of each kind; a stronger one replaces a weaker one. */
  hex:     { name: 'Hex', kind: 'curse', taken: 0.13, speedMult: 0.9, tint: '#6b3fa0' },         /* Occult's aura (0.2 before the Nov 11 balance pass, 0.25 before Dec 2, 0.17 before Dec 3; slowed 15% before Dec 3) */
  doom:    { name: 'Doom', kind: 'curse', taken: 0.5, tint: '#3c1460' },                          /* Occult's ultimate: a living bomb, until the enemy dies */
  verdict: { name: 'Verdict', kind: 'curse', perStack: 0.05, maxStacks: 10, tint: '#ffe08a' },   /* Inquisitor: +5% per stack */
  purge:   { name: 'Purged', kind: 'curse', tint: '#fff6c8' },                                     /* no armor, resistances down */
  link:    { name: 'Voodoo link', kind: 'curse', tint: '#5fbf8a' },                                /* Witch Doctor: shares damage */
  stun:    { name: 'Stunned', kind: 'root', tint: '#b09060' }                                      /* Earthcaller's fissure */
};
export const EFFECTS = { ...AILMENTS, ...EXTRA };
/* Which tint shows when an enemy has several effects. */
const TINT_ORDER = ['freeze', 'stun', 'root', 'doom', 'shock', 'burn', 'poison', 'corruption', 'bleed', 'hex', 'mark', 'oiled', 'chill', 'slow'];
/* How much more damage an enemy takes from its curses: 1 + their `taken` (Verdict: per stack), halved for bosses. */
export function damageTaken(e) {
  const fx = e.fx; if (!fx) return 1;
  let k = 0;
  if (fx.hex) k += EFFECTS.hex.taken + (fx.hex.more || 0);   /* more: the Warlock's Soul harvest */
  if (fx.doom) k += EFFECTS.doom.taken;
  if (fx.frostbite) k += EFFECTS.frostbite.taken;
  if (fx.verdict) k += EFFECTS.verdict.perStack * fx.verdict.n;
  return 1 + (e.def && e.def.boss ? k / 2 : k);
}

/* Hooks for effects that do something when their enemy is hurt or dies (kits register them: the Witch Doctor's link shares
   damage, Doom explodes, an Infernalist's burn jumps to the next enemy). damage[id](w, hero, e, amount, type, fx) runs after
   every hit on an enemy with that effect; death[id](w, e, fx) when it dies with it. */
export const EFFECT_HOOKS = { damage: {}, death: {} };

/* Freeze, root and stun hold an enemy in place. How long one enemy can be held is limited (CC in enemies.js): e.hold is
   { t: seconds left in its interval, used, full }. Once the limit is used up it shrugs off holds until the interval ends. */
const holds = def => def.kind === 'freeze' || def.kind === 'root';
export const resistsHold = e => !!((e.def && e.def.ccImmune) || (e.hold && e.hold.full));
/* Called every step before the enemy's effects: starts, counts and ends its interval. */
export function tickHold(e, dt, cc) {
  if (e.hold && (e.hold.t -= dt) <= 0) e.hold = null;
  let held = false;
  if (e.fx) for (const id in e.fx) if (holds(EFFECTS[id])) { held = true; break; }
  if (!held) return;
  const h = (e.hold ||= { t: cc.interval, used: 0, full: false });
  h.used += dt;
  if (h.used <= cc.hold * (1 - (e.ccRes || 0))) return;
  h.full = true;
  for (const id in e.fx) if (holds(EFFECTS[id])) delete e.fx[id];
}

/* How long something a hero makes lasts: `seconds`, times its duration stat (the Duration relic). Every timed thing an ultimate
   or an effect makes uses it: buffs, effects on enemies, ground areas, summons and the hero's own states. */
export const lasting = (h, seconds) => seconds * (h && h.s && h.s.duration > 0 ? h.s.duration : 1);

/* by: the hero that applies it, whose duration stat (the Duration relic) makes it last longer. */
export function applyEffect(e, id, eff, by = null) {
  if (typeof eff === 'number') eff = { t: eff };          /* old style: just a duration */
  if (by && by.s && by.s.duration > 0 && by.s.duration !== 1) eff = { ...eff, t: eff.t * by.s.duration };
  if (!(eff.t > 0)) return;
  const def = EFFECTS[id];
  if (holds(def) && resistsHold(e)) return;
  const fx = (e.fx ||= {});
  if (def.stacks) {
    const st = (fx[id] ||= { stacks: [] }).stacks;
    st.push({ ...eff });
    if (st.length > def.maxStacks) st.shift();             /* drop the oldest */
    return;
  }
  const cur = fx[id];
  if (!cur) { fx[id] = { ...eff }; return; }
  /* Only the strongest of a kind counts: bigger damage over time or bigger shock wins; otherwise keep the longer one. */
  if ((eff.dps || 0) > (cur.dps || 0) || (eff.mag || 0) > (cur.mag || 0)) fx[id] = { ...eff };
  else if (eff.dps === cur.dps && eff.mag === cur.mag) {
    cur.t = Math.max(cur.t, eff.t);
    if ((eff.resDown || 0) > (cur.resDown || 0)) cur.resDown = eff.resDown;   /* a Withering hex on one that was plain */
    if ((eff.more || 0) > (cur.more || 0)) cur.more = eff.more;
  }
}


/* Ticks an enemy's effects (damage over time through g.dot) and returns its speed multiplier. */
export function tickEffects(g, e, dt) {
  if (!e.fx) return 1;
  let mult = 1;
  for (const id in e.fx) {
    const def = EFFECTS[id], f = e.fx[id];
    if (def.stacks) {
      const st = f.stacks, ramp = 1 + (def.ramp || 0) * st.length;   /* Corruption: each stack makes them all stronger */
      const rot = id === 'poison' && !!e.fx.corruption;   /* the Rot relic: its owner's poison does not run out on a corrupted enemy */
      let j = 0;
      for (let i = 0; i < st.length; i++) {
        const s = st[i], d = Math.min(dt, s.t);
        if (g.dot) g.dot(s.src, e, s.dps * d * ramp, def.type);
        if (rot && s.src && s.src.s && s.src.s.rot > 0) { st[j++] = s; continue; }
        if ((s.t -= dt) > 0) st[j++] = s;
      }
      st.length = j;
      if (!j) delete e.fx[id];
      continue;
    }
    if (def.kind === 'dot' && g.dot) g.dot(f.src, e, f.dps * Math.min(dt, f.t), def.type);
    if (holds(def)) mult = 0;   /* frozen, rooted or stunned: held in place */
    else if (def.speedMult) mult *= def.speedMult;
    if ((f.t -= dt) <= 0) delete e.fx[id];
    if (e.dead) break;
  }
  return mult;
}

export function tintOf(e) {
  if (!e.fx) return null;
  for (const id of TINT_ORDER) if (e.fx[id]) return EFFECTS[id].tint;
  return null;
}
