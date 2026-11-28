/* Copying a match in memory: cloneWorld(w) returns a new world in exactly the same state, which then plays on by itself
   (the same commands give the same game as the original from there on). The bot uses it to try each choice ahead; before
   this, a copy meant replaying the whole match from its log (resume), which grows slower the longer the match.

   How: a fresh world is made from the match's set-up (createWorld, so it has its own event listeners and the functions that
   belong to it), then every piece of state is copied into it: plain objects, arrays, Maps and Sets, keeping shared
   references shared (a hero an enemy targets is the same copied hero). The game's fixed content (hero, enemy and relic
   definitions, the tables in js/content and the engine's registries) is not copied: copies point to the same objects, as
   the original does. The players are copied into the new world's own player objects (its functions hold on to those),
   the random number streams and the damage meter are set to where the original's are. Needs a recorded world (w.log). */
import { createWorld, PLAYER_FIELDS } from './world.js';
import { makeEcho } from './preview.js';
import * as data from '../content/data.js';
import * as items from '../content/items.js';
import * as legendaries from '../content/legendaries.js';
import * as matchRelics from '../content/match-relics.js';
import * as upgrades from '../content/upgrades.js';
import * as mapEffects from '../content/map-effects.js';
import * as matchEffects from '../content/match-effects.js';
import * as shop from '../content/shop.js';
import * as talents from '../content/talents.js';
import * as gems from '../content/gems.js';
import * as effectStats from '../content/effect-stats.js';
import * as zones from '../content/zones.js';
import * as maps from '../content/maps.js';
import * as rules from '../content/rules.js';
import * as aura from './aura.js';
import * as behaviors from './behaviors.js';
import * as effects from './effects.js';
import * as enemies from './enemies.js';
import * as abilities from './enemy-abilities.js';
import * as projectiles from './projectiles.js';
import * as ultimates from './ultimates.js';
import * as engineUpgrades from './upgrades.js';
import * as engineZones from './zones.js';
import * as hunter from './kits/hunter.js';
import * as paladin from './kits/paladin.js';
import * as priest from './kits/priest.js';
import * as shaman from './kits/shaman.js';
import * as warlock from './kits/warlock.js';

const SHARED_FROM = [data, items, legendaries, matchRelics, upgrades, mapEffects, matchEffects, shop, talents, gems, effectStats, zones, maps, rules,
  aura, behaviors, effects, enemies, abilities, projectiles, ultimates, engineUpgrades, engineZones, hunter, paladin, priest, shaman, warlock];
let shared = null;
/* Every object reachable from the content and the registries: never copied. */
function sharedObjects() {
  if (shared) return shared;
  shared = new Set();
  const walk = o => {
    if (!o || typeof o !== 'object' || shared.has(o)) return;
    shared.add(o);
    if (o instanceof Map) { for (const [k, v] of o) { walk(k); walk(v); } return; }
    if (o instanceof Set) { for (const v of o) walk(v); return; }
    for (const k of Object.keys(o)) walk(o[k]);
  };
  for (const ns of SHARED_FROM) for (const k of Object.keys(ns)) walk(ns[k]);
  return shared;
}
/* The world's own parts that are not copied as state: set up by createWorld (listeners, functions) or handled apart. */
const APART = new Set(['players', 'ev', 'rng', 'meter', 'log', ...PLAYER_FIELDS]);

export function cloneWorld(w) {
  if (!w.log) throw new Error('cloneWorld needs a world that records its log');
  const L = w.log;
  const c = createWorld({ seed: L.seed, stage: L.stage, talents: L.talents, lineup: L.lineup, items: L.items, paths: L.paths, relics: L.relics, shop: L.shop,
    matchEffects: L.matchEffects, ...('mapEffect' in L ? { mapEffect: L.mapEffect } : {}), players: L.players });
  const keep = sharedObjects(), memo = new Map([[w, c]]);
  w.players.forEach((p, i) => memo.set(p, c.players[i]));
  const copy = o => {
    if (o === null || typeof o !== 'object' || keep.has(o)) return o;   /* numbers, strings, functions, content */
    let out = memo.get(o);
    if (out) return out;
    if (Array.isArray(o)) { out = new Array(o.length); memo.set(o, out); for (let i = 0; i < o.length; i++) out[i] = copy(o[i]); return out; }
    if (o instanceof Map) { out = new Map(); memo.set(o, out); for (const [k, v] of o) out.set(copy(k), copy(v)); return out; }
    if (o instanceof Set) { out = new Set(); memo.set(o, out); for (const v of o) out.add(copy(v)); return out; }
    const proto = Object.getPrototypeOf(o);
    if (o.echoOf && proto === o.echoOf) {   /* a path preview's echo: built on its hero (preview.js makeEcho), so made again on the copy */
      out = makeEcho(copy(o.echoOf), copy(o.def)); memo.set(o, out);
      for (const k of Object.keys(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (!d.get && k !== 'def' && k !== 'echoOf') out[k] = copy(o[k]); }
      return out;
    }
    if (proto !== Object.prototype && proto !== null) throw new Error('cloneWorld: cannot copy a ' + (o.constructor && o.constructor.name));
    out = proto === null ? Object.create(null) : {}; memo.set(o, out);
    for (const k of Object.keys(o)) out[k] = copy(o[k]);
    return out;
  };
  /* players: into the new world's own player objects */
  w.players.forEach((p, i) => {
    const t = c.players[i];
    for (const k of Object.keys(t)) if (!(k in p)) delete t[k];
    for (const k of Object.keys(p)) t[k] = copy(p[k]);
  });
  /* the rest of the state; the new world's functions stay its own */
  for (const k of Object.keys(c)) if (!APART.has(k) && typeof c[k] !== 'function' && !(k in w)) delete c[k];
  for (const k of Object.keys(w)) {
    if (APART.has(k)) continue;
    const v = w[k];
    if (typeof v === 'function') { if (typeof c[k] !== 'function') throw new Error('cloneWorld: the world\'s ' + k + ' is not made by createWorld'); continue; }
    c[k] = copy(v);
  }
  for (const k of Object.keys(w.rng)) c.rng[k].restore(w.rng[k].state);
  c.meter.load(w.meter);
  c.log = copy(L);
  return c;
}
