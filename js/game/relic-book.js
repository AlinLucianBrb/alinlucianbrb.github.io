/* The relic book (js/screens/relics.js): every relic a player can get in a match, as entries the screen can filter and sort.
   No page here, so the tests can check it. Each entry says what kind it is (the sources in js/content/sources.js), what it
   does, which heroes it helps and which damage types it is about:
   - stat relics (bought in the match): the heroes whose stats or tags its modifiers touch, or every hero when it works on the
     whole match (gold, lives, relic luck); `lineup` limits it to the heroes it is offered for, `needs` to the forms that have
     it (js/content/hero-kits.js: Split bolt, the forms that fire bolts);
   - Legendary relics: every hero, or with `needs`, the heroes with a form that has one of them (Pestilence: the forms that
     deal damage over time; Cruel Streak: the ones that cause ailments). In a match a relic with needs is offered only when
     the player's heroes have all of them between them (relicFits in commands.js), as `offered` says;
   - ultimate relics: the one hero whose evolved form it is for;
   - boons: the whole match, every hero. */
import { HEROES, evolvedDef } from '../content/data.js';
import { STAT_RELICS, MATCH_RELICS } from '../content/match-relics.js';
import { LEGENDARIES } from '../content/legendaries.js';
import { MATCH_EFFECTS } from '../content/match-effects.js';
import { DAMAGE_TYPES, AILMENTS, DAMAGE_LABEL } from '../content/combat.js';
import { kitOf, KIT_LABEL } from '../content/hero-kits.js';
import { touches } from '../engine/stats.js';

/* The kinds, in the order the book shows them. */
export const KINDS = ['relic', 'legendary', 'ultimate', 'boon'];

/* A base hero and its first evolution's forms, as hero definitions. */
const forms = h => h.evolutions[0].choices;
const defsOf = h => [h, ...forms(h).map(c => evolvedDef(h, c))];
/* Does a hero definition have something a relic needs (one of them)? */
const hasAny = (d, needs) => needs.some(t => kitOf(d).has(t));
/* The damage types a relic's needs are about: a damage type, or an effect's type (burn: fire; groups like dot: none). */
const needTypes = needs => [...new Set(needs.map(t => (DAMAGE_TYPES.includes(t) ? t : AILMENTS[t] ? AILMENTS[t].type || AILMENTS[t].from[0] : null)).filter(Boolean))];
/* "Offered when your heroes ...": what a relic needs, in words. */
export const offeredText = needs => 'Offered when your heroes ' + needs.map(t => KIT_LABEL[t] || (DAMAGE_LABEL[t] ? 'deal ' + DAMAGE_LABEL[t].toLowerCase() + ' damage' : t)).join(', and ');

/* The damage types a modifier is about: a damage type in its scope, "<type>Damage", or the chance of an ailment of that type. */
function modTypes(m) {
  const out = new Set();
  if (Array.isArray(m.scope)) for (const s of m.scope) if (DAMAGE_TYPES.includes(s)) out.add(s);
  for (const t of DAMAGE_TYPES) if (m.stat === t + 'Damage') out.add(t);
  const a = /Chance$/.test(m.stat) && AILMENTS[m.stat.replace(/Chance$/, '')];
  if (a) for (const t of a.from) out.add(t);
  return out;
}

const localMods = r => (r.mods ? r.mods(1) : r.itemMods ? r.itemMods(1) : []).filter(m => m.scope !== 'global');
/* Does a relic help this hero definition (a base hero or a form)? A Legendary relic: it has what the relic needs; a stat relic:
   its modifiers touch the hero's stats or tags (or it works on the whole match), and it is offered for that hero. The match
   uses it to pop the relic only over the heroes it helps (game.js). */
export function relicHelps(r, d) {
  if (r.match) return !r.needs || hasAny(d, r.needs);
  const local = localMods(r);
  return (!r.lineup || r.lineup.includes(d.id)) && (!local.length || local.some(m => touches(d, m))) && (!r.needs || hasAny(d, r.needs));
}
function statEntry(r) {
  const local = localMods(r);
  const heroes = HEROES.filter(h => defsOf(h).some(d => relicHelps(r, d))).map(h => h.id);
  const types = new Set(); for (const m of local) for (const t of modTypes(m)) types.add(t);
  return { kind: 'relic', name: r.name, desc: r.desc(1), group: r.label || 'Stats', heroes, types: [...types], all: !local.length, icon: { relic: r.name },
    offered: r.needs ? offeredText(r.needs) : null };
}
function legendaryEntry(r) {
  const heroes = HEROES.filter(h => defsOf(h).some(d => relicHelps(r, d))).map(h => h.id);
  return { kind: 'legendary', name: r.name, desc: r.desc(1), group: r.group, heroes, types: r.needs ? needTypes(r.needs) : [], all: !r.needs, icon: { sprite: r.icon },
    needs: r.needs || null, offered: r.needs ? offeredText(r.needs) : null };
}
function ultimateEntry(l) {
  const h = HEROES.find(x => forms(x).some(c => c.id === l.form)), c = forms(h).find(x => x.id === l.form);
  return { kind: 'ultimate', name: l.name, desc: l.desc, group: (l.role || '')[0].toUpperCase() + (l.role || '').slice(1), heroes: [h.id], types: [c.damageType || h.damageType],
    all: false, icon: { ultimate: l.id }, form: c.name, slot: l.slot };
}
function boonEntry(id, b) {
  return { kind: 'boon', name: b.name, desc: '+ ' + b.good, bad: '− ' + b.bad, group: 'Whole match', heroes: HEROES.map(h => h.id), types: [], all: true, icon: { sprite: 'icon_level' } };
}

/* Every entry, in book order: stat relics, Legendary relics, ultimate relics (by hero), boons. */
export function bookEntries() {
  return [...STAT_RELICS.map(statEntry), ...MATCH_RELICS.map(legendaryEntry), ...Object.values(LEGENDARIES).map(ultimateEntry),
    ...Object.entries(MATCH_EFFECTS).map(([id, b]) => boonEntry(id, b))];
}

/* The entries that pass the filters: kind ('all' or one of KINDS), hero (an id or null: those that help it), type (a damage
   type or null: those about it). sort: 'kind' (book order), 'name', or 'group'. */
export function filterBook(list, { kind = 'all', hero = null, type = null, sort = 'kind' } = {}) {
  const out = list.filter(e => (kind === 'all' || e.kind === kind) && (!hero || e.heroes.includes(hero)) && (!type || e.types.includes(type)));
  if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'group') out.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  return out;
}

