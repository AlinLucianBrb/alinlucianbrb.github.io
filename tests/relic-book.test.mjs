/* The relic book's entries (js/game/relic-book.js): every relic a player can get, its kind, and who and what it is about. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bookEntries, filterBook, KINDS, relicHelps } from '../js/game/relic-book.js';
import { STAT_RELICS, MATCH_RELICS } from '../js/content/match-relics.js';
import { LEGENDARIES } from '../js/content/legendaries.js';
import { MATCH_EFFECTS } from '../js/content/match-effects.js';
import { HEROES } from '../js/content/data.js';
import { DAMAGE_TYPES } from '../js/content/combat.js';

const book = bookEntries();

test('relic book: every offered relic, Legendary relic, ultimate relic and boon, once, with a text and at least one hero', () => {
  assert.equal(book.length, STAT_RELICS.length + MATCH_RELICS.length + Object.keys(LEGENDARIES).length + Object.keys(MATCH_EFFECTS).length);
  const ids = HEROES.map(h => h.id);
  for (const e of book) {
    assert.ok(KINDS.includes(e.kind), e.name); assert.ok(e.desc && !/undefined|NaN/.test(e.desc), e.name);
    assert.ok(e.heroes.length && e.heroes.every(h => ids.includes(h)), e.name); assert.ok(e.types.every(t => DAMAGE_TYPES.includes(t)), e.name);
  }
  assert.equal(new Set(book.map(e => e.kind + e.name)).size, book.length);
  for (const e of book.filter(x => x.kind === 'ultimate')) assert.equal(e.heroes.length, 1, e.name);
});

test('relic book: tags follow the relics (minion relics, Legendary needs, the form of an ultimate relic)', () => {
  const by = name => book.find(e => e.name === name);
  assert.deepEqual(by('Pack leader').heroes.sort(), ['druid', 'shaman', 'warlock']);
  assert.deepEqual(by('Spreading flames').types, ['fire']); assert.ok(by('Spreading flames').heroes.includes('mage') && !by('Spreading flames').heroes.includes('warrior'));
  assert.deepEqual(by('Ignition').heroes, ['mage']); assert.deepEqual(by('Ignition').types, ['fire']);
  assert.ok(by('Tax collector').all); assert.ok(by('Lone wolf').all);
});

test('relic book: filters by kind, hero and damage type, and sorts', () => {
  const mageFire = filterBook(book, { hero: 'mage', type: 'fire' }).map(e => e.name);
  assert.ok(mageFire.includes('Spreading flames') && mageFire.includes('Ignition') && !mageFire.includes('Meteor shower'));
  const war = filterBook(book, { hero: 'warrior' }); assert.ok(war.every(e => e.heroes.includes('warrior')) && war.some(e => e.name === 'Rampage'));
  assert.ok(filterBook(book, { kind: 'boon' }).every(e => e.kind === 'boon'));
  const names = filterBook(book, { sort: 'name' }).map(e => e.name); assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});

test('relic book: a relic helps the heroes its modifiers touch, a Legendary one those with what it needs (the match pops it only over them)', () => {
  const H = id => HEROES.find(h => h.id === id), R = name => [...STAT_RELICS, ...MATCH_RELICS].find(r => r.name === name);
  assert.equal(relicHelps(R('Fine arrows'), H('warrior')), false, 'arrows: not the Warrior');
  assert.equal(relicHelps(R('Fine arrows'), H('ranger')), true);
  assert.ok(HEROES.every(h => relicHelps(R('Four-leaf clover'), h)), 'a whole-match relic helps everyone');
  const burn = MATCH_RELICS.find(r => r.needs && r.needs.includes('burn'));
  assert.ok(relicHelps(burn, H('mage')) && !relicHelps(burn, H('warrior')), burn.name + ': only the heroes that burn');
});
