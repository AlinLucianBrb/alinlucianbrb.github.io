/* All DOM work for the game screen. Values are only written when they change, to avoid needless page updates. */
import { HEROES, RARITIES, RELICS, STAT_LABELS, HERO_LEVELS, ATTRIBUTES, ATTRIBUTE_EFFECTS, HERO_COST, nextStep, evolvedDef } from '../content/data.js';
import { MATCH_RELICS, relicDef, LEGENDARY_RELIC, tierOdds } from '../content/match-relics.js';
/* Attribute short names and colours: strength red, dexterity green, intellect blue. */
export const ATTR_SHORT = { strength: 'Str', dexterity: 'Dex', intellect: 'Int' };
export const ATTR_COLOR = { strength: '#e5645a', dexterity: '#5fd46f', intellect: '#5aa9ff' };
import { ULTIMATES, ultDesc } from '../engine/ultimates.js';
import { liveText, tipParts } from '../content/live-text.js';
import { heroStats } from '../engine/stats.js';
import '../engine/kits/index.js';
import { DAMAGE_LABEL, AILMENTS } from '../content/combat.js';
import { rateOf } from '../engine/behaviors.js';
import { explain, affected, attributeDamage } from '../engine/stats.js';
import { bindTip } from '../core/tooltip.js';
import { spriteImg, spriteUrl, heroSprite, attackIcon, ultimateIcon, relicIcon, ultRelicIcon, cardPicture, frameHero, heroFrame, heroAbilities } from './sprites.js';
import { isBossWave } from '../engine/enemies.js';
import { ITEMS, itemName, itemColor, itemBonusLines } from '../content/items.js';
import { COOP } from '../content/rules.js';
import { UNLOCKS } from '../content/unlocks.js';
import { SLOT_NAME } from '../content/upgrades.js';
import { passiveSetup } from '../content/synergies.js';
import { relicMult } from '../engine/relics.js';
import { EFFECT_STATS } from '../content/effect-stats.js';
import { LEGENDARIES, LEGENDARY } from '../content/legendaries.js';
import { SOURCES } from '../content/sources.js';
import { MATCH_EFFECTS } from '../content/match-effects.js';
import { PREVIEWS } from '../content/previews.js';
import { PLAYER_COLORS } from './render.js';
import { relicLive } from './live-relics.js';
import { METER_SOURCES } from '../engine/meter.js';

const $ = id => document.getElementById(id);
const setText = (el, v) => { v = String(v); if (el._v !== v) { el._v = v; el.textContent = v; } };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const f = x => +x.toFixed(2);
const num = x => Math.round(x).toLocaleString();
const cap = s => s[0].toUpperCase() + s.slice(1);
const btns = [], rows = [];
export const heroButton = i => btns[i];
let meterEmpty, cb = {}, banishBtns = [];

/* Tags in words, for tooltips: relics, talents and items that name a tag work on heroes that have it. */
const TAG_LABEL = { attack: 'Attack', trap: 'Trap', melee: 'Melee', range: 'Ranged', projectile: 'Projectile', spell: 'Spell', arcane: 'Arcane', thrown: 'Thrown',
  physical: 'Physical', fire: 'Fire', cold: 'Cold', lightning: 'Lightning', toxic: 'Toxic', nature: 'Nature', minion: 'Minion', area: 'Area',
  holy: 'Holy', shadow: 'Shadow', aura: 'Aura', curse: 'Curse', chain: 'Chain', totem: 'Totem' };
export const tagLine = d => d.tags.filter(t => TAG_LABEL[t]).map(t => TAG_LABEL[t]).join(' · ');
/* What a hero is, in one line (its attack and ultimate are described on their own icons): its attribute, delivery and
   source, and for a form, the hero it came from. */
const ROLE_DELIVERY = ['melee', 'projectile', 'trap', 'aura', 'area'], ROLE_SOURCE = ['attack', 'spell', 'minion'];
export function roleLine(d) {
  const pick = list => list.filter(t => d.tags.includes(t)).map(t => TAG_LABEL[t] || t).join(' + ');
  const base = d.form ? HEROES.find(h => h.id === d.id) : null;
  return (STAT_LABELS[d.attribute] || '') + ' hero · ' + [pick(ROLE_DELIVERY), pick(ROLE_SOURCE)].filter(Boolean).join(' · ') + (base ? ' · a form of the ' + base.name : '');
}
/* The ailments a hero's hits can inflict right now: an ailment needs a chance above 0 (from the evolution, talents, relics
   or items) and a hit of a damage type it comes from (bleed from physical hits, burn from fire...). Slows are listed too. */
export function ailmentLine(d, s) {
  const types = new Set([d.damageType, ...d.tags]), out = [];
  for (const [id, a] of Object.entries(AILMENTS)) {
    const c = s[id + 'Chance'] || 0;
    if (c > 0 && a.from.some(t => types.has(t))) out.push(a.name + ' ' + Math.round(Math.min(1, c) * 100) + '%');
  }
  if (d.applies && d.applies.chill) out.push('Slow');
  return out.join(', ');
}

/* Short stat line for a hero tooltip, using its current stats (relics and talents included). */
function statLine(d, s) {
  const dmg = s.spread > 0 ? f(s.damage * (1 - s.spread)) + '–' + f(s.damage * (1 + s.spread)) : f(s.damage), range = Math.round(s.range);   /* min–max per hit */
  if (d.dps) return 'Damage ' + dmg + '/s, up to ' + f(s.damage * 4) + '/s · Range ' + range;
  return 'Damage ' + dmg + ' · Range ' + range + ' · ' + f((s[d.rate || 'speed'] || 1) / s.cooldown) + (d.rate === 'castSpeed' ? ' casts/s' : ' attacks/s');
}

/* One star per evolution before a hero's name; and what its upgrade does, as a tooltip line for the ability it changes. */
const stars = h => (h.tier ? '★'.repeat(h.tier) + ' ' : '');
const upgradeLine = (def, slot) => (def.upgrade && def.upgrade.slot === slot ? [{ text: '★★ ' + SOURCES.upgrade.label + ': ' + def.upgrade.name + ': ' + def.upgrade.short, color: def.color }] : []);

export function initUI(callbacks) {
  cb = callbacks;
  HEROES.forEach((d, i) => {
    /* Each card sits in a wrapper with its Evolve button, which pops up above the card when the hero can evolve. */
    const wrap = el('div', 'hwrap'), up = el('button', 'evoup', '▲ Evolve');
    const b = el('button', 'herocard'); b.id = 't' + i; b.onclick = () => cb.onSelectType(i);
    up.hidden = true; up.onclick = () => cb.onEvolveHero(i); b._wrap = wrap; b._up = up;
    b.style.setProperty?.('--hc', d.color);
    const key = el('span', 'key'), name = el('span', 'nm'), nmText = el('span', '', d.name), lv = el('small'), status = el('span', 'cost');
    /* the hero from the head to the waist, in a frame on the card's left (cardPicture: which picture, where the figure is) */
    const frame = el('span', 'pframe'), cp = cardPicture(d), pic = spriteImg(cp.name, 'pix');
    frame.append(pic); frameHero(frame, cp);
    /* The hero's two abilities, like action-bar icons: the basic attack darkens and clears clockwise as its cooldown runs;
       the ultimate clears as the energy bar fills and glows gold when it is ready. */
    const abil = el('span', 'abil idle'), atk = abilityIcon(attackIcon(d)), ult = abilityIcon(ultimateIcon(d));
    abil.append(atk, ult);
    bindTip(atk, () => { const info = cb.heroInfo(i), cur = info.unit ? info.unit.def : d;
      return { title: 'Basic attack', color: cur.color, lines: [tipParts(cur.short, info.stats, heroStats(cur, [])), ...upgradeLine(cur, 'attack'), { text: statLine(cur, info.stats), color: '#ab9f8a' }] }; });
    bindTip(ult, () => { const info = cb.heroInfo(i), cur = info.unit ? info.unit.def : d, u = ULTIMATES[cur.ultimate], s = info.stats;
      return { title: 'Ultimate: ' + (u ? u.name : '?'), color: '#ffd84a', lines: [u ? tipParts(u.desc, s, heroStats(cur, [])) : '', ...upgradeLine(cur, 'ultimate'),
        { text: info.unit ? 'Energy ' + Math.floor(info.unit.energy) + ' / ' + s.energyMax : 'Energy ' + f(s.energyPerSecond) + ' a second, ' + s.energyMax + ' to fire', color: '#ab9f8a' }] }; });
    name.append(nmText, lv, status); b.append(key, frame, name, abil); b._status = status; b._key = key; b._nm = nmText; b._lv = lv; b._pic = pic; b._frame = frame; b._picName = cp.name;
    b._abil = abil; b._atk = atk; b._ult = ult; b._form = d.id;
    bindTip(b, () => {
      const info = cb.heroInfo(i), cur = info.unit ? info.unit.def : d, u = ULTIMATES[cur.ultimate], ail = ailmentLine(cur, info.stats);
      /* The hero as a whole (its attack and ultimate have their own tooltips on the two icons) */
      const lines = [roleLine(cur), { text: statLine(cur, info.stats), color: '#ab9f8a' }];
      lines.push({ text: 'Tags: ' + tagLine(cur) + ' (relics, talents and items for these tags work on it)', color: '#ab9f8a' });
      lines.push({ text: 'Damage: ' + DAMAGE_LABEL[cur.damageType || 'physical'] + (ail ? ' · inflicts ' + ail : ''), color: '#ab9f8a' });
      lines.push({ text: 'Attack and ultimate: hover the two icons under its name.', color: '#ab9f8a' });
      lines.push(info.unit ? { text: 'Click to select it. To move it: select it, press M or right-click, then click the new spot.', color: '#ab9f8a' } : { text: 'Costs ' + HERO_COST + ' gold to place: one per match · key ' + b._key.textContent, color: '#ab9f8a' });
      if (cur.upgrade && cur.upgrade.slot === 'passive') lines.push({ text: '★★ ' + SOURCES.upgrade.label + ' (passive): ' + cur.upgrade.name + ': ' + cur.upgrade.short, color: cur.color });
      if (info.unit) lines.push({ text: 'Level ' + info.unit.level + ': heroes gain XP from every kill while on the field.', color: '#8fd3ff' });
      if (info.path) lines.push({ text: 'Path: ' + info.path.name + '. Before it evolves: ' + PREVIEWS[info.path.id].desc, color: info.path.color || '#dcc6ff' });
      if (info.evo) {
        const names = (info.path ? [info.path] : info.evo.choices).map(c => c.name), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' or ' + names.at(-1) : names[0];
        const need = info.evoLevel || info.evo.level;
        lines.push({ text: 'At level ' + need + ' it can ' + (info.evo.upgrade ? 'upgrade its basic attack, take a passive or upgrade its ultimate' : 'evolve into ' + list) + ' for ' + info.evoCost + ' gold.', color: info.unit && info.unit.level >= need && info.gold >= info.evoCost ? '#f2b84b' : '#ab9f8a' });
      }
      return { title: cur.name + ' · ' + cap(cur.archetype), color: cur.color, lines };
    });
    wrap.append(up, b); $('tbtns').append(wrap); btns.push(b);
  });
  bindTip($('relic'), () => ({ title: 'Relic', color: '#dcc6ff', lines: [
    'Spend gold to choose 1 of 3 relics: bonuses for your heroes for the rest of this match. Rarer ones are stronger, and copies add up.',
    { text: 'Now and then one is Legendary: a relic that changes how your heroes fight (never twice). Relic luck makes rarer and Legendary relics more likely.', color: LEGENDARY_RELIC.color },
    'You can reroll the offers for gold; Relic talents give free rerolls and banishes.',
    { text: 'Each relic costs a little more than the one before. Key: Space (then 1, 2 or 3 to pick)', color: '#ab9f8a' }] }));
  bindTip($('auto'), () => ({ title: 'Auto-start', lines: ['Starts the next wave by itself 3 seconds after a wave is cleared. When it is on, the button is green with a glowing, pulsing border; when it is off, it is red.', { text: 'Turned off again when you retry a level.', color: '#ab9f8a' }] }));
  bindTip($('spd'), () => ({ title: 'Game speed', lines: (cb.maxSpeed ? cb.maxSpeed() : 1) > 1 ? ['Switch between ' + (cb.maxSpeed() > 2 ? '1x, 2x and 3x' : 'normal (1x) and double (2x)') + ' speed.']
    : ['Normal speed (1x).', { text: '2x unlocks in Act ' + UNLOCKS.speed2.act + '.', color: '#ab9f8a' }] }));
  bindTip($('menuBtn'), () => ({ title: 'Menu', lines: ['Pauses the game and asks before quitting the match. Key: P to pause, Esc to resume.'] }));
  $('meterToggle').onclick = () => {
    const open = $('meterToggle').getAttribute?.('aria-expanded') !== 'false';
    $('meterToggle').setAttribute('aria-expanded', String(!open)); $('meter').hidden = open;
    cb.onLayoutChange && cb.onLayoutChange();
  };
  const m = $('meter'); m.textContent = '';
  meterEmpty = el('p', 'muted', ''); m.append(meterEmpty);
  for (let k = 0; k < HEROES.length * COOP.maxPlayers; k++) {
    const root = el('div', 'mrow'), name = el('span'), bar = el('span', 'mbar'), fill = el('i'), val = el('span', '', '0');
    root.hidden = true; bar.append(fill); root.append(name, bar, val); m.append(root);
    const row = { root, name, fill, val, type: -1 }; rows.push(row);
    bindTip(root, () => meterTip(meterG, row.type));   /* the breakdown, like a raid meter's */
  }
  $('reroll').onclick = () => cb.onReroll();
}


export function renderHUD(g, v) {
  const sel = v.sel, auto = g.auto;
  setText($('gold'), g.gold); setText($('lives'), g.lives);
  /* Compound interest: what the next wave clear pays, and how much gold earns the full amount. */
  const ir = g.gs.interest, icap = g.gs.interestCap, line = $('interest'), off = !!(g.fxm && g.fxm.noWaveGold);
  line.classList.toggle('off', off);
  if (off && ir > 0) { line.hidden = false; setText(line, 'Interest off · Blood money'); line.classList.remove('full'); }   /* Blood money: no interest, shown crossed out */
  else if (ir > 0 && icap > 0) {
    const need = Math.ceil(icap / ir - 1e-9), now = Math.min(Math.floor(icap + 1e-9), Math.floor(g.gold * ir + 1e-9));
    line.hidden = false;
    setText(line, g.gold >= need ? 'Interest +' + now + ' (full)' : 'Interest +' + now + ' · full at ' + need.toLocaleString());
    line.classList.toggle('full', g.gold >= need);
  } else line.hidden = true;
  $('relic').classList.toggle('poor', g.gold < g.relicCost());
  /* Boss waves: shown during the wave, and in the build phase before one. */
  const boss = g.phase === 'wave' ? isBossWave(g.wave, g.stage) : g.phase === 'build' && isBossWave(g.wave + 1, g.stage);
  setText($('wave'), g.wave + (g.stage.endless ? '' : ' / ' + g.maxWave) + (boss ? (g.phase === 'wave' ? ' · Boss' : ' · Boss next') : '')); setText($('stage'), g.stage.code || g.stage.n);
  $('wave').classList.toggle('boss', !!boss);
  if (coop) {
    /* Co-op: the wave starts when everyone is ready (or on Auto-start). */
    const waiting = g.players.filter(p => !p.ready && !p.auto && !p.left).length;
    const ready = g.me.ready || !!v.pendWave;   /* a guest's Ready shows at once, before the host has it */
    $('go').disabled = g.phase !== 'build' || g.picking || ready;
    setText($('go'), g.phase !== 'build' ? 'Wave ' + g.wave : ready ? 'Ready · waiting for ' + Math.max(1, waiting - (g.me.ready ? 0 : 1)) : 'Ready');
    renderCoopBar(g);
  } else {
    $('go').disabled = g.phase !== 'build' || g.picking;
    setText($('go'), g.phase === 'build' && auto ? 'Start ' + Math.max(0, Math.ceil(g.autoT)) + 's' : 'Start');
  }
  setText($('relic'), v.pendRelic ? 'Relic · …' : 'Relic · ' + g.relicCost());
  $('relic').disabled = !!v.pendRelic;
  $('auto').classList.toggle('on', auto); $('auto').setAttribute('aria-pressed', String(auto));
  setText($('spd'), v.speed + 'x'); $('spd').classList.toggle('on', v.speed > 1);
  let layout = false;
  HEROES.forEach((d, i) => {
    const b = btns[i];
    if (!b._inLineup) return;
    const unit = g.unitOf ? g.unitOf(i) : g.heroes.find(h => h.type === i);   /* your own hero of this class */
    /* Evolve button above the card: shown once the hero has the level, with the cost; dimmed until you have the gold. */
    const step = unit && nextStep(unit), due = !!step && unit.level >= g.evolveLevel(unit) && g.phase !== 'over';
    if (b._up.hidden === due) b._up.hidden = !due;
    if (due) {
      const cost = g.evolveCost(unit), short = g.gold < cost;
      const verb = step.upgrade ? 'Upgrade' : 'Evolve';
      setText(b._up, '▲ ' + verb + ' · ' + cost); b._up.disabled = short; b._up.classList.toggle('short', short);
      b._up.title = short ? (step.upgrade ? 'Upgrading' : 'Evolving') + ' costs ' + cost + ' gold (you have ' + g.gold + ')' : verb + ' the ' + unit.def.name + ' for ' + cost + ' gold';
    }
    setText(b._nm, unit ? stars(unit) + unit.def.name : d.name);
    setText(b._lv, unit ? 'Lv ' + unit.level : '');
    setText(b._status, unit ? '' : String(HERO_COST));   /* shown with a coin icon */
    b.classList.toggle('poor', !unit && g.gold < HERO_COST);   /* not enough gold yet: the price shows red */
    const hc = unit ? unit.def.color : d.color, pn = cardPicture(unit ? unit.def : d).name;
    if (b._picName !== pn) { b._picName = pn; b._pic.src = spriteUrl(pn); frameHero(b._frame, cardPicture(unit ? unit.def : d)); }   /* evolved: its new form */
    if (b._hc !== hc) { b._hc = hc; b.style.setProperty?.('--hc', hc); }
    updateAbilities(b, unit, unit ? unit.def : d);
    b.classList.toggle('on', sel === i && (!unit || v.selected === unit)); b.classList.toggle('placed', !!unit);
  });
  if (layout && cb.onLayoutChange) cb.onLayoutChange();
  const box = $('relics');
  const relicKey = (g.legendary || '') + g.relics.map(r => r.name + r.r).join();
  if (box._g !== g || box._n !== relicKey) {
    box._g = g; box._n = relicKey; box.textContent = '';
    box.hidden = !g.relics.length && !g.legendary;   /* inside the left edge's card (index.html) */
    if (g.legendary) box.append(legendChip(g));
    if (g.relics.length) {
      /* One chip per relic, whatever the rarities of its copies; the colour is the rarest copy's (Legendary relics: their own). */
      const byName = new Map();
      g.relics.forEach(r => { const list = byName.get(r.name) || []; list.push(r); byName.set(r.name, list); });
      for (const [name, rs] of byName) {
        const def = relicDef(name), top = def && def.match ? LEGENDARY_RELIC : RARITIES[Math.max(...rs.map(r => r.r))], n = rs.length;
        const total = rs.reduce((a, r) => a + relicMult(r), 0);   /* relic effects scale with the multiplier, so copies add up */
        const sp = el('span', 'relicchip'); sp.append(spriteImg(relicIcon(name), 'pix relicico'));   /* an icon; the name is in the tooltip */
        sp._name = name; sp._live = el('span', 'relicbadge'); sp._live.hidden = true;   /* what it is doing now (live-relics.js), after the count */
        if (n > 1) sp.append(el('span', 'relicn', String(n)));
        sp.append(sp._live);
        sp.setAttribute('aria-label', name + (n > 1 ? ' ×' + n : ''));
        sp.style.color = top.color; sp.style.borderColor = top.color; sp.tabIndex = 0; sp.setAttribute('data-rar', top.name[0]);   /* the rarity letter (L: Legendary) */
        bindTip(sp, () => {
          const parts = def.match ? [SOURCES.legendary.label + (def.group ? ' · ' + def.group : '')] : [SOURCES.relic.label + ' · ' + RARITIES.map((r, i) => [r, rs.filter(x => x.r === i).length]).filter(([, c]) => c).map(([r, c]) => (c > 1 ? c + '× ' : '') + r.name).join(' + ')];
          const live = relicLive(g, name, v.selected);
          return { title: name + (n > 1 ? ' ×' + n : ''), color: top.color, lines: [...(parts.length ? [{ text: parts.join(' + '), color: '#ab9f8a' }] : []), (n > 1 ? 'Together: ' : '') + def.desc(total),
            ...(live ? live.lines.map(text => ({ text, color: '#f2b84b' })) : [])] };
        });
        box.append(sp);
      }
    }
  }
  for (const c of box.children) if (c._live) { const l = relicLive(g, c._name, v.selected); setText(c._live, l ? l.badge : ''); if (c._live.hidden === !!l) c._live.hidden = !l; }
}

/* The ultimate relic (LEGENDARIES, js/content/legendaries.js), first in the list of relics. */
function legendChip(g) {
  const l = LEGENDARIES[g.legendary], sp = el('span', 'relicchip');
  sp.append(spriteImg(ultRelicIcon(l), 'pix relicico')); sp.setAttribute('aria-label', l.name);
  sp.style.color = sp.style.borderColor = LEGENDARY.color; sp.tabIndex = 0;
  bindTip(sp, () => {
    return { title: l.name, color: LEGENDARY.color, lines: [{ text: legendFor(l), color: '#ab9f8a' }, l.desc] };
  });
  return sp;
}
/* The form an ultimate relic is for: { hero, form } (the base hero and the form's choice). */
const formOf = l => { for (const h of HEROES) for (const st of h.evolutions) for (const c of st.choices) if (c.id === l.form) return { hero: h, form: c }; return null; };
const legendFor = l => { const f = formOf(l); return SOURCES.ultimate.label + ' · ' + (f ? f.form.name : l.form) + ' · ' + (l.slot === 'attack' ? 'basic attack' : 'ultimate'); };

/* Shows only the heroes in this match's lineup, keyed 1..n in lineup order. */
/* Co-op: the players' names and which one is here (null in solo). The bar at the top lists everyone. */
let coop = null;
export function setCoop(info) {
  coop = info; const bar = $('coopBar');
  bar.hidden = !info; bar.textContent = ''; bar._k = '';
  /* How the match travels: direct connections (a private lobby) or the server (js/net/direct.js). */
  if (!bar._tip) (bar._tip = true, bindTip(bar, () => {
    const n = coop && coop.direct ? coop.direct() : null, others = coop ? coop.names.length - 1 : 0;
    return { title: 'Connection', lines: n === null ? ['Through the server. Public lobbies always play this way, so nobody sees your IP address.']
      : [coop.host ? 'Direct to ' + n + ' of ' + others + ' players.' : n ? 'Direct to the host.' : 'Through the server (a direct connection could not be made).',
        { text: 'Private lobbies connect directly, with the server as the fallback.', color: '#ab9f8a' }] };
  }));
  $('playOnPickRow').hidden = !!info;   /* co-op matches never wait for a relic choice (also on the Settings screen) */
  $('spd').title = info && info.me !== undefined ? 'Game speed (the host sets it)' : 'Game speed';
}
function renderCoopBar(g) {
  const bar = $('coopBar'), k = g.players.map(p => [p.gold, p.ready || p.auto, p.left, p.picking].join(':')).join('|') + g.phase;
  if (bar._k === k) return;
  bar._k = k; bar.textContent = '';
  g.players.forEach((p, i) => {
    const sp = el('span', p.left ? 'left' : ''), dot = el('i');
    sp.style.setProperty('--pc', PLAYER_COLORS[i]);
    sp.append(dot, el('b', '', coop.names[i] + (i === coop.me ? ' (you)' : '')), el('small', '', p.gold + 'g'));
    if (p.left) sp.append(el('small', '', 'left'));
    else if (g.phase === 'build' && (p.ready || p.auto)) sp.append(el('small', 'rdy', p.auto ? 'auto' : 'ready'));
    else if (p.picking) sp.append(el('small', '', 'choosing'));
    bar.append(sp);
  });
}
export function setLineup(g) {
  /* Cards follow the lineup order, so the card for key 1 comes first. */
  HEROES.forEach((d, i) => { const pos = g.lineup.indexOf(d.id), b = btns[i]; b._inLineup = pos >= 0; b.hidden = b._wrap.hidden = pos < 0; b._up.hidden = true; b._wrap.style.order = String(Math.max(0, pos)); if (pos >= 0) setText(b._key, pos + 1); });
}

/* The meter's tooltip for one row: damage, damage per second and share, then by source, by damage type, hits and crits. */
const METER_LABEL = { basic: 'Basic attacks', ultimate: 'Ultimate', minion: 'Minions and totems', ailment: 'Ailments (burn, poison...)', other: 'Zones and effects' };
let meterG = null;
function meterTip(g, type) {
  if (!g || type < 0) return { title: 'Damage meter', lines: [] };
  const d = HEROES[type % HEROES.length], who = (type / HEROES.length) | 0, total = g.meter.totals[type], det = g.meter.detail[type], sum = g.meter.sum() || 1;
  const unit = g.heroes.find(h => !h.echoOf && h.type === type % HEROES.length && (h.owner || 0) === who), share = x => Math.round(x / (total || 1) * 100) + '%';
  const dps = g.meter.time > 0 ? total / g.meter.time : 0;
  return { title: (unit ? unit.def.name : d.name) + (coop ? ' · ' + coop.names[who] : ''), color: unit ? unit.def.color : d.color, lines: [
    num(total) + ' damage · ' + Math.round(total / sum * 100) + '% of the team',
    num(Math.round(dps)) + ' damage per second of waves' + (unit ? ' · ' + unit.kills + ' kills' : ''),
    ...METER_SOURCES.filter(k => det.by[k] > 0).sort((a, b) => det.by[b] - det.by[a]).map(k => ({ text: METER_LABEL[k] + ': ' + num(det.by[k]) + ' (' + share(det.by[k]) + ')', color: '#f2b84b' })),
    ...Object.entries(det.types).sort((a, b) => b[1] - a[1]).map(([t, v]) => ({ text: (DAMAGE_LABEL[t] || t) + ': ' + share(v), color: '#ab9f8a' })),
    ...(det.hits ? [{ text: det.hits.toLocaleString() + ' hits, ' + Math.round(det.crits / det.hits * 100) + '% crits', color: '#ab9f8a' }] : [])] };
}
export function renderMeter(g) {
  meterG = g;
  /* Only heroes that have dealt damage appear, sorted by damage. */
  const totals = g.meter.totals, sum = g.meter.sum(), order = [];
  for (let i = 0; i < totals.length; i++) if (totals[i] > 0) order.push(i);
  order.sort((a, b) => totals[b] - totals[a]);
  meterEmpty.hidden = order.length > 0;
  rows.forEach((r, idx) => {
    const type = order[idx];
    if (type === undefined) { if (!r.root.hidden) r.root.hidden = true; return; }
    if (r.root.hidden) r.root.hidden = false;
    const d = HEROES[type % HEROES.length], who = (type / HEROES.length) | 0;   /* co-op: whose hero it is, in their colour */
    const unit = g.heroes.find(h => !h.echoOf && h.type === type % HEROES.length && (h.owner || 0) === who), nm = (unit ? unit.def.name : d.name) + (coop ? ' · ' + coop.names[who] : '');
    if (r.type !== type || r.nm !== nm) {   /* an evolved hero shows its form's name */
      r.type = type; r.nm = nm; r.name.textContent = nm; r.name.style.color = d.color;
      r.fill.style.background = coop ? PLAYER_COLORS[who] : d.color;
    }
    r.fill.style.width = (totals[type] / sum * 100) + '%';
    const dps = g.meter.time > 0 ? totals[type] / g.meter.time : 0;
    setText(r.val, num(totals[type]) + ' · ' + num(Math.round(dps)) + '/s · ' + Math.round(totals[type] / sum * 100) + '%');
  });
}

/* Where a non-relic modifier comes from: ri -1 talent, -2 item, -3 evolution. */
const SOURCE = { '-1': 'Talent', '-2': 'Item', '-3': 'Evolution', '-4': 'Level', '-5': 'Buff', '-6': 'Effect' };
const SOURCE_COLOR = { '-1': '#f2b84b', '-2': '#8be28b', '-3': '#dcc6ff', '-4': '#8fd3ff', '-5': '#ff9d8a', '-6': '#ffe08a' };
const pct = x => f(x * 100) + '%';
/* Stats shown as percentages (chances). */
const isChance = key => /Chance$/.test(key) || !!(EFFECT_STATS[key] && EFFECT_STATS[key].pct);

/* Bonuses from the same source are shown as one line, whatever their rarity: a Common and a Rare Sharpened rounds become
   "+100% · Sharpened rounds ×2 (Relic)". All talent nodes count as one source, "Talents". inc and flat values add up;
   more values multiply. The line takes the colour of the rarest copy. */
const kindOf = ri => (ri >= 0 ? 'relic' : String(ri));
const sourceOf = m => (m.ri === -1 ? 'Talents' : m.ri === -2 ? 'Items' : m.source);   /* talents and items each count as one source */
export function stackMods(mods) {
  const groups = new Map();
  for (const m of mods) {
    const k = sourceOf(m) + '|' + kindOf(m.ri) + '|' + m.type;
    const g = groups.get(k);
    if (!g) groups.set(k, { ...m, source: sourceOf(m), n: 1 });
    else {
      g.n++; g.value = m.type === 'more' ? (1 + g.value) * (1 + m.value) - 1 : g.value + m.value;
      if (m.ri > g.ri) g.ri = m.ri;
    }
  }
  return [...groups.values()];
}
function describe(m, key) {
  const v = m.type === 'inc' ? '+' + pct(m.value) : m.type === 'flat' ? '+' + (isChance(key) ? pct(m.value) : f(m.value)) : '×' + f(1 + m.value);
  if (m.ri === -1) return v + ' · Talents' + (m.n > 1 ? ' ×' + m.n : '');   /* the name already says where it comes from */
  if (m.ri === -2) return v + ' · Items' + (m.n > 1 ? ' ×' + m.n : '');
  if (m.ri === -4) return v + ' · Hero level';
  return v + ' · ' + m.source + (m.n > 1 ? ' ×' + m.n : '') + ' (' + sourceLabel(m) + ')';
}
/* The label and colour of a bonus's source (js/content/sources.js): Legendary relics, ultimate relics and boons have their own. */
const isBoon = m => m.ri === -6 && Object.values(MATCH_EFFECTS).some(e => e.name === m.source);
const isLegendary = m => m.ri >= 0 && !!(relicDef(m.source) && relicDef(m.source).match);
const sourceLabel = m => (isLegendary(m) ? SOURCES.legendary.label : m.ri >= 0 ? SOURCES.relic.label : m.ri === -7 ? SOURCES.ultimate.label : isBoon(m) ? SOURCES.boon.label : SOURCE[m.ri] || 'Talent');
const sourceColor = m => (isLegendary(m) ? SOURCES.legendary.color : m.ri >= 0 ? RARITIES[m.ri].color : m.ri === -7 ? SOURCES.ultimate.color : isBoon(m) ? SOURCES.boon.color : SOURCE_COLOR[m.ri] || '#f2b84b');
/* Whether a hero can evolve right now: it has a next step, has reached its level and you have the gold. */
export const canEvolve = (g, h) => { const s = nextStep(h); return !!s && h.level >= g.evolveLevel(h) && g.gold >= g.evolveCost(h) && g.phase !== 'over'; };

/* The inspector is rebuilt only when the selection, the modifiers or the move state change, so buttons never vanish under a click.
   There are no Move or Evolve buttons: select a hero and press M or right-click to move it (then click the new spot), and the evolution choices appear here
   (with an Evolve button popping up above the hero's card) once the hero has reached the evolution's level. */
export function renderInspector(g, v) {
  const box = $('inspect'), t = v.selected;
  $('heroPanel').hidden = !t;
  if (!t) { box._k = 'none'; box._t = null; return; }
  const bk = (t.buffs || []).map(b => b.id).join(',');   /* rebuild when a buff starts or ends */
  const owner = g.players ? g.players[t.owner || 0] : null, ownerMods = owner ? owner.mods : g.mods;   /* the modifiers of the hero's owner */
  if (box._t !== t || box._m !== ownerMods.length || box._tier !== t.tier || box._lv !== t.level || box._bk !== bk) {
    box._k = 't'; box._t = t; box._m = ownerMods.length; box._tier = t.tier; box._lv = t.level; box._bk = bk; box.textContent = '';
    const d = t.def, head = el('div', 'phead'), title = el('b', '', stars(t) + d.name + ' · Lv ' + t.level + (coop && (t.owner || 0) !== coop.me ? ' · ' + coop.names[t.owner || 0] + "'s" : '')), close = el('button', 'linkbtn pclose', '✕');
    title.style.color = d.color; $('heroPanel').style.setProperty?.('--hc', d.color);   /* the window takes the hero's colour */
    close.onclick = cb.onCloseInspector; close.title = 'Close (Esc)'; head.append(title, close); box.append(head);
    /* Right under the name: what the hero has done this match, each with its word. */
    const tally = el('div', 'tally'), tv = (k, word) => { const sp = el('span', 'tv'), b = el('b'); sp.append(spriteImg('icon_' + k, 'pix ico'), el('small', '', word), b); tally.append(sp); return b; };
    box._tDealt = tv('damage', 'Dealt'); box._tKills = tv('kills', 'Kills'); box._tUlts = tv('ultimate', 'Ults');
    bindTip(tally, () => ({ title: 'This match', lines: ['Damage dealt: ' + num(t.dealt), 'Kills: ' + t.kills, 'Ultimates: ' + t.ults] }));
    box.append(tally);
    /* XP, then energy: thin bars with the numbers on them (what the ultimate does is on its icon in the hero's card). */
    const bar = (icon, k) => {
      const r = el('div', 'pbar'), b = el('span', 'ebar wide' + (k === 'xp' ? ' xpbar' : '')), fill = el('i'), lbl = el('span', 'pbtxt');
      b.append(fill); r.append(spriteImg('icon_' + icon, 'pix ico'), el('small', 'pbname', k === 'xp' ? 'XP' : 'Energy'), b, lbl); box.append(r);
      bindTip(r, () => (k === 'xp' ? { title: 'Experience', lines: ['Level ' + t.level + '. Heroes gain XP from every kill while on the field.'] }
        : { title: 'Energy', lines: ['Fills by ' + f(t.s.energyPerSecond) + ' a second while a wave is on; when full, the ultimate fires.', { text: 'What it does: hover the ultimate icon on the hero\'s card.', color: '#ab9f8a' }] }));
      return { lbl, b, fill };
    };
    const xp = bar('xp', 'xp'), en = bar('energy', 'energy');
    box._lvl = xp.lbl; box._xfill = xp.fill; box._xbar = xp.b; box._elbl = en.lbl; box._efill = en.fill; box._ebar = en.b;
    /* Attributes: icon and value (the main one in its colour); hover for what they give. */
    const all = ownerMods.concat(t.mods, t.lvlMods || [], ...(t.buffs || []).map(b => b.mods));
    const ar = el('div', 'attrs');
    for (const a of ATTRIBUTES) {
      const own = a === d.attribute, sp = el('span', 'attr' + (own ? ' main' : ''));
      sp.append(spriteImg('icon_' + a, 'pix ico'), el('small', '', ATTR_SHORT[a]), el('b', '', String(whole(t.s[a]))));   /* whole numbers, rounded up */
      if (own) sp.style.color = ATTR_COLOR[a];
      bindTip(sp, () => ({ title: STAT_LABELS[a] + (own ? ' (main attribute)' : ''), color: own ? ATTR_COLOR[a] : undefined,
        lines: [...(own ? ['+' + pct(attributeDamage(d, t.s)) + ' damage (+1% per point)'] : []),
          ...ATTRIBUTE_EFFECTS[a].map(fx => '+' + f(t.s[a] * fx.per * 100) + '% ' + fx.label),
          ...stackMods(explain(d, a, all).concat(own ? explain(d, 'mainAttribute', all) : [])).map(m => ({ text: describe(m, a), color: '#ab9f8a' }))] }));
      ar.append(sp);
    }
    box.append(ar);
    /* Stats: a grid of icon + value; the name and where the value comes from (attribute, talents, items, relics, level,
       buffs) show on hover, so the window stays small. */
    const grid = el('div', 'pstats');
    for (const key in d.stats) {
      if (key === 'cooldown' || key === 'energyMax' || ATTRIBUTES.includes(key)) continue;
      if (!t.s[key] && !d.stats[key]) continue;          /* unused stats (most combat stats for now) stay hidden */
      if (key === 'critDamage' && !(t.s.critChance > 0)) continue;   /* crit damage only matters with some crit chance */
      if (key === 'spread') continue;                                    /* shown with the damage as min-max */
      if (RELIC_EFFECTS.has(key)) continue;   /* what match relics do is on their icons in the shop card (live-relics.js), not here */
      if (key.startsWith('minion') && !d.tags.includes('minion')) continue;   /* minion stats only for heroes with a minion */
      const isRate = key === 'speed' || key === 'castSpeed';
      const label = key === 'damage' ? (d.dps ? 'Damage per second' : 'Damage') + ' (' + DAMAGE_LABEL[d.damageType || 'physical'] + ')' : STAT_LABELS[key] || key;
      const over = key === 'critDamage' && t.s.overload > 0 ? Math.max(0, t.s.critChance - 1) * t.s.overload : 0;   /* Precision: crit chance above 100% */
      const value = (isRate ? t.s[key] / t.s.cooldown : t.s[key]) + over;
      const base = isRate ? d.stats[key] / d.stats.cooldown : d.stats[key];
      const show = x => fmtStat(key, x);
      const cell = el('span', 'pst' + (key === 'damage' ? ' wide' : '')), icon = statIcon(key);
      if (EFFECT_STATS[key]) cell.append(spriteImg(effectIcon(key), 'pix ico')); else if (icon) cell.append(spriteImg('icon_' + icon, 'pix ico')); else cell.append(el('small', 'pabbr', abbr(label)));
      cell.append(el('small', 'pname', key === 'damage' ? 'Damage · ' + DAMAGE_LABEL[d.damageType || 'physical'] : SHORT_LABEL[key] || STAT_LABELS[key] || key));
      /* damage as whole numbers, rounded up: the average, then the lowest and highest hit */
      const val = el('b', '', key === 'damage' ? whole(value) + (t.s.spread > 0 ? '  (' + whole(value * (1 - t.s.spread)) + '–' + whole(value * (1 + t.s.spread)) + ')' : '') : show(value));
      if (f(value) !== f(base)) val.classList.add('up');
      cell.append(val); grid.append(cell);
      const mods = stackMods(explain(d, key, all));
      bindTip(cell, () => ({ title: label + ': ' + exact(key, value), lines: [...(EFFECT_STATS[key] ? [EFFECT_STATS[key].text(value)] : [{ text: 'Base ' + exact(key, base), color: '#ab9f8a' }]),
        ...(key === 'damage' && attributeDamage(d, t.s) > 0 ? [{ text: '+' + pct(attributeDamage(d, t.s)) + ' · ' + STAT_LABELS[d.attribute] + ' (attribute)', color: ATTR_COLOR[d.attribute] }] : []),
        ...mods.map(m => ({ text: describe(m, key), color: sourceColor(m) })),
        ...(over > 0 ? [{ text: '+' + f(over) + ' · Precision: ' + pct(t.s.critChance - 1) + ' crit chance above 100%', color: LEGENDARY_RELIC.color }] : []),
        ...(mods.length || f(value) !== f(base) ? [] : [{ text: 'Nothing changes it yet', color: '#6f7d74' }])] }));
    }
    box.append(grid);
    /* Items: the hero's gear as icons; hover one for its stats (all of them together show as "Items" in each stat's tip). */
    const gear = owner && owner.items ? owner.items[t.base.id] || [] : [];
    if (gear.length) {
      const row = el('div', 'gearrow');
      for (const it of gear) {
        const known = ITEMS[it.type], cell = el('span', 'gearicon'); cell.style.setProperty('--rc', itemColor(it));
        if (known) cell.append(spriteImg('item_' + it.type + '_' + it.rarity, 'pix')); else cell.textContent = String(it.type).slice(0, 2).toUpperCase();
        bindTip(cell, () => ({ title: itemName(it), color: itemColor(it), lines: itemBonusLines(it).map(l => ({ text: l.text, color: l.color })) }));
        row.append(cell);
      }
      box.append(row);
    }
  }
  setText(box._tDealt, num(t.dealt)); setText(box._tKills, String(t.kills)); setText(box._tUlts, String(t.ults));
  setText(box._elbl, Math.floor(t.energy) + ' / ' + f(t.s.energyMax));
  const pctE = Math.round(t.energy / t.s.energyMax * 100) + '%';
  if (box._efill.style.width !== pctE) box._efill.style.width = pctE;
  box._ebar.classList.toggle('full', t.energy >= t.s.energyMax);
  const need = HERO_LEVELS.xpToNext(t.level), maxed = t.level >= HERO_LEVELS.max;
  setText(box._lvl, maxed ? 'max level' : Math.floor(t.xp) + ' / ' + need);
  const xp = maxed ? '100%' : Math.round(t.xp / need * 100) + '%';
  if (box._xfill.style.width !== xp) box._xfill.style.width = xp;
}
/* The effect stats that match relics give (Encore, Steady aim, Precision's crit damage...): left out of the hero window. */
const RELIC_EFFECTS = new Set(MATCH_RELICS.flatMap(r => r.mods(1).map(m => m.stat)).filter(k => EFFECT_STATS[k]));
/* Each stat's icon in the hero window (assets/icon_<name>.png, art/icons.py); added damage of a type and ailment chances
   by their type. A stat without one shows a short abbreviation. */
const STAT_ICON = { damage: 'damage', range: 'range', speed: 'speed', castSpeed: 'castspeed', critChance: 'crit', critDamage: 'critdmg',
  energyPerSecond: 'energy', armorPen: 'armorpen', resPen: 'respen', targets: 'targets', duration: 'duration',
  chillTime: 'chill', jumps: 'jumps', firePen: 'respen', coldPen: 'respen', lightningPen: 'respen', toxicPen: 'respen', shadowPen: 'respen' };
/* An effect stat shows its relic's icon, or its talent cluster's. */
const EFFECT_TALENT = { splash: 'might', stagger: 'fire', wither: 'sunder', venom: 'toxins', lucky: 'precision', vsFrozen: 'cold', arcing: 'lightning', recast: 'sorcery', perTile: 'marksman', fifth: 'martial' };
const effectIcon = key => {
  if (EFFECT_TALENT[key]) return 'icon_talent_' + EFFECT_TALENT[key];
  const r = MATCH_RELICS.find(x => x.mods(1).some(m => m.stat === key)) || RELICS.find(x => x.fresh && x.mods(1)[0].stat === key);
  return r ? relicIcon(r.name) : 'icon_talent_relics';
};
function statIcon(key) {
  if (STAT_ICON[key]) return STAT_ICON[key];
  if (key.startsWith('minion')) return 'minion';
  let m = /^(\w+)Damage$/.exec(key); if (m && DAMAGE_LABEL[m[1]]) return 'dmg_' + m[1];
  m = /^(\w+)Chance$/.exec(key); if (m && AILMENTS[m[1]]) return 'ail_' + m[1] + '_s';
  return null;
}
/* Whole numbers for attributes and damage, rounded up (a tiny float error never adds one). */
export const whole = x => Math.ceil(x - 1e-9);
/* Short names for the stats in the hero window, so each fits beside its value; the full name is in the tooltip. */
const SHORT_LABEL = { range: 'Range', speed: 'Attacks/s', castSpeed: 'Casts/s', critChance: 'Crit', critDamage: 'Crit dmg', energyPerSecond: 'Energy/s',
  targets: 'Targets', duration: 'Duration', armorPen: 'Armor pen', resPen: 'Res pen', jumps: 'Jumps', chillTime: 'Chill', firePen: 'Fire pen', coldPen: 'Cold pen', toxicPen: 'Toxic pen', shadowPen: 'Shadow pen',
  lightningPen: 'Light. pen', minionDamage: 'Minion dmg', minionSpeed: 'Minion spd', rampRate: 'Ramp' };
const abbr = label => label.split(/[\s(]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
/* A stat's exact value, for its tooltip. */
const exact = (key, x) => key === 'range' ? String(Math.round(x)) : (isChance(key) || /Pen$/.test(key) ? pct(x) : (key === 'speed' || key === 'castSpeed' || key === 'energyPerSecond') ? f(x) + ' per second' : String(f(x)));
/* How a stat's value reads in the compact window: chances in %, added damage as +N, rates per second, multipliers as ×N. */
function fmtStat(key, x) {
  if (isChance(key) || /Pen$/.test(key)) return pct(x);
  if (/^\w+Damage$/.test(key) && key !== 'minionDamage' && key !== 'critDamage') return '+' + f(x);
  if (key === 'range') return String(Math.round(x));   /* range in whole pixels */
  const short = v => (Math.abs(v) >= 100 ? String(Math.round(v)) : Math.abs(v) >= 10 ? String(+v.toFixed(1)) : String(f(v)));   /* fits the small cells; the exact value is in the tooltip */
  if (key === 'critDamage' || key === 'duration' || key === 'minionDamage' || key === 'minionSpeed') return '×' + short(x);
  return short(x);
}

/* Which choice a number key picks in the evolution picker (the cards in order), or null. */
let evoKeys = [];
export const evoKeyChoice = k => (k >= 0 && k < evoKeys.length ? evoKeys[k] : null);
/* The evolution picker: like the relic picker, it covers the game (which pauses) and offers the hero's forms side by side. */
export function showEvoPick(g, h) {
  const step = nextStep(h); if (!step) return;
  const cost = g.evolveCost(h), box = $('evoChoices'); box.textContent = ''; evoKeys = [];
  setText($('evoTitle'), (step.upgrade ? 'Upgrade the ' : 'Evolve the ') + h.def.name + ' · ' + cost + ' gold');
  step.choices.forEach((c, i) => {
    if (h.preview && c.id !== h.preview.form) return;   /* a hero with a path evolves only into its form */
    const key = el('small', 'pickkey', 'Key ' + (evoKeys.push(i)));
    if (step.upgrade) { const card = upgradeCard(h, c, i, g.gold < cost); card.children[0].append(key); box.append(card); return; }
    /* each form as a hero card like in a match: the form on the left over a glow in its colour, the name, the attack and
       ultimate icons */
    const d = h.def, u = ULTIMATES[c.ultimate || d.ultimate], color = c.color || d.color, card = el('div', 'card'), b = el('button', 'choose evolike');
    const form = evolvedDef(h.def.core || h.def, c), nm = el('b', '', c.name), pic = heroFrame(form);
    b.style.setProperty?.('--hc', color);
    const ult = u ? el('small', 'aff', 'Ultimate: ' + u.name) : null;
    if (u) bindTip(b, () => ({ title: c.name, color, lines: [DAMAGE_LABEL[c.damageType || d.damageType] + ' damage · +25% to all its stats', { parts: [{ text: u.name + ': ' }, ...tipParts(u.desc, h.s, heroStats(h.def, [])).parts] }] }));
    b.append(key, pic, nm, el('small', '', liveText(c.short, h.s)), ...(ult ? [ult] : []), heroAbilities(form));
    b.disabled = g.gold < cost;
    b.onclick = () => cb.onEvolveChoice(i);
    card.append(b); box.append(card);
  });
  setText($('evoGold'), g.gold < cost ? 'You need ' + cost + ' gold (you have ' + g.gold + ').' : 'Gold: ' + g.gold);
  $('evoPick').hidden = false;
}
/* A passive's icon: the debuff it feeds on (the ailment icons; other debuffs have their own), or a general one. */
const DEBUFF_ICON = { bleed: 'icon_ail_bleed_s', poison: 'icon_ail_poison_s', burn: 'icon_ail_burn_s', freeze: 'icon_ail_freeze_s', shock: 'icon_ail_shock_s',
  root: 'icon_ail_root_s', corruption: 'icon_ail_corruption_s', chill: 'icon_chill', stun: 'icon_ail_root_s', hex: 'icon_ail_corruption_s', doom: 'icon_ail_corruption_s', mark: 'icon_crit', verdict: 'icon_crit' };
function passiveIcon(c) {
  const first = (c.vs || c.per || (c.boost && c.boost.vs) || (c.extraStack && c.extraStack.vs) || [])[0];
  return DEBUFF_ICON[first] || (c.revelation ? 'icon_energy' : c.spread ? 'icon_ail_corruption_s' : 'icon_relics');
}
/* The second evolution: what it upgrades, with the icon of that ability. */
function upgradeCard(h, c, i, poor) {
  const d = h.def, card = el('div', 'card'), b = el('button', 'choose'), nm = el('b', '', c.name), u = ULTIMATES[d.ultimate];
  nm.style.color = d.color; b.classList.add('relicard'); b.style.setProperty?.('--rc', d.color);
  const icon = c.slot === 'attack' ? attackIcon(d) : c.slot === 'passive' ? passiveIcon(c) : ultimateIcon(d), who = c.slot === 'passive' ? passiveSetup(c, d.form || d.id) : '';
  b.append(spriteImg(icon, 'pix relicico top'), nm,
    el('small', 'rar', SOURCES.upgrade.label + ' · ' + SLOT_NAME[c.slot] + (c.slot === 'ultimate' && u ? ': ' + u.name : '')), el('small', '', c.short), ...(who ? [el('small', 'aff', who)] : []));
  b.disabled = poor; b.onclick = () => cb.onEvolveChoice(i);
  card.append(b); return card;
}
export const hideEvoPick = () => { $('evoPick').hidden = true; };



/* Who a relic offer helps: nothing when it helps every hero on the map (or everyone), otherwise the ones it helps, or a warning. */
function indicator(g, r, m) {
  const a = affected(r, m, g.heroes), d = el('small', 'aff'), mine = new Set(g.heroes.filter(h => !g.mine || g.mine(h)).map(h => h.type));
  if (a.global || (mine.size && [...mine].every(t => a.types.has(t)))) return d;
  if (!a.types.size) { d.textContent = 'No hero on the map uses it'; d.classList.add('warn'); return d; }
  for (const [type] of a.types) { const chip = el('span', 'chip'); chip.style.background = HEROES[type].color; d.append(chip, HEROES[type].name + ' '); }
  return d;
}
/* An ultimate relic's card: for a class, its colour shows on the line under the name. */
function legendCard(o, i) {
  const l = LEGENDARIES[o.id], card = el('div', 'card'), b = el('button', 'choose relicard'), tag = el('small', 'rar', SOURCES.ultimate.label), who = el('small', 'aff');
  b.style.setProperty?.('--rc', LEGENDARY.color);
  const f = formOf(l);
  if (f) { const chip = el('span', 'chip'); chip.style.background = f.form.color || f.hero.color; who.append(chip, f.form.name + (l.slot === 'attack' ? ' · basic attack' : ' · ultimate')); }
  b.append(el('small', 'pickkey', 'Key ' + (i + 1)), spriteImg(ultRelicIcon(l), 'pix relicico top'), el('b', 'relicname', l.name), tag, el('small', '', l.desc), who);
  b.onclick = () => cb.onChoose(i);
  card.append(b);
  return card;
}
/* Builds the relic choices from g.pick. Called again after a reroll or banish. */
export function showPick(g) {
  const box = $('choices'), legendary = !!g.pick.legendary; box.textContent = ''; banishBtns = [];
  setText($('pickTitle'), legendary ? 'Choose an ultimate relic' : 'Choose a relic');
  $('pickBar').hidden = $('pickOdds').hidden = legendary;
  if (legendary) g.pick.offers.forEach((o, i) => box.append(legendCard(o, i)));
  else  g.pick.offers.forEach((o, i) => {
    const rar = o.relic.match ? LEGENDARY_RELIC : RARITIES[o.ri], card = el('div', 'card'), b = el('button', 'choose'), ban = el('button', 'linkbtn');
    const tag = el('small', 'rar', o.relic.match ? SOURCES.legendary.label + (o.relic.group ? ' · ' + o.relic.group : '') : rar.name + ' ' + SOURCES.relic.label.toLowerCase());
    const k = (o.relic.match ? 1 : rar.mult) * g.fxm.relicPower;   /* Legendary relics have no rarity multiplier */
    tag.style.color = rar.color; b.classList.add('relicard'); b.style.setProperty('--rc', rar.color);   /* the card in its rarity's colour */
    const nm = el('b', 'relicname', o.relic.name);
    b.append(el('small', 'pickkey', 'Key ' + (i + 1)), spriteImg(relicIcon(o.relic.name), 'pix relicico top'), nm, tag, el('small', '', o.relic.desc(k)), indicator(g, o.relic, k));
    b.onclick = () => cb.onChoose(i); ban.onclick = () => cb.onBanish(i);
    ban.title = 'Remove this relic from your pool for the rest of the run, and draw another';
    card.append(b, ban); box.append(card); banishBtns.push(ban);
  });
  const keep = $('playOnPick');
  keep.checked = !!g.playOnPick; keep.onchange = () => cb.onPlayOnPick(!!keep.checked);
  if (!keep._tip) (keep._tip = true, bindTip(keep.parentElement || keep, () => ({ title: 'Keep playing while choosing', lines: ['The match carries on behind this window while you pick a relic.',
    { text: 'Off by default. Remembered for your next matches.', color: '#ab9f8a' }] })));
  $('pick').hidden = false; updatePick(g);
}
/* Cheap per-frame refresh of prices and disabled states while the picker is open. */
export function updatePick(g) {
  $('pick').classList.toggle('live', !!g.playOnPick || !!coop);   /* lighter backdrop, so the match shows through */
  if (g.pick && g.pick.legendary) return;
  /* The odds of each rarity and of a Legendary relic, with the player's relic luck. */
  const luck = g.gs.relicLuck || 0, box = $('pickOdds');
  if (box._luck !== luck) {
    const odds = tierOdds(luck), tiers = [...RARITIES, LEGENDARY_RELIC];
    box._luck = luck; box.textContent = ''; box.append('Odds: ');
    tiers.forEach((r, i) => { const sp = el('span', '', r.name + ' ' + odd(odds[i])); sp.style.color = r.color; if (i) box.append(' · '); box.append(sp); });
    if (luck > 0) box.append(' (luck +' + Math.round(luck * 100) + '%)');
  }
  box.hidden = false;
  /* Rerolls: free while talents give you some, then for gold (more for each gold reroll of the same choice). */
  const rc = g.rerolls > 0 ? 0 : g.rerollCost(), poorR = rc > g.gold;
  setText($('reroll'), g.rerolls > 0 ? 'Reroll all · ' + g.rerolls + ' free' : 'Reroll all · ' + rc + ' gold');
  $('reroll').hidden = false; $('reroll').disabled = poorR; $('reroll').classList.toggle('poor', poorR);
  $('reroll').title = g.rerolls > 0 ? 'New offers (free)' : 'New offers for ' + rc + ' gold';
  setText($('pickGold'), 'Gold ' + g.gold);
  banishBtns.forEach(b => { setText(b, 'Banish · ' + g.banishes + ' left'); b.disabled = !(g.banishes > 0); b.hidden = !(g.banishes > 0); });
}
const odd = x => (Math.round(x * 1000) / 10) + '%';   /* odds with one decimal */
/* An ability icon: the picture, a dark sweep over it (--p: the part still to go, 0 to 1) and a countdown. */
function abilityIcon(name) {
  const box = el('span', 'ab'), sweep = el('span', 'sw'), t = el('span', 'cdt');
  box.append(spriteImg(name, 'pix'), sweep, t); box._img = box.children[0]; box._sw = sweep; box._t = t; box._p = -1;
  return box;
}
function setSweep(box, p, text, ready) {
  p = Math.round(Math.max(0, Math.min(1, p)) * 100) / 100;
  if (box._p !== p) { box._p = p; box._sw.style.setProperty?.('--p', String(p)); }
  setText(box._t, text);
  if (box._ready !== ready) { box._ready = ready; box.classList.toggle('ready', ready); }
}
function updateAbilities(b, unit, def) {
  const form = def.form || def.id;
  if (b._form !== form) {             /* evolved: the new form's icons */
    b._form = form;
    b._atk._img.src = spriteUrl(attackIcon(def)); b._ult._img.src = spriteUrl(ultimateIcon(def));
  }
  const idle = !unit;
  if (b._idle !== idle) { b._idle = idle; b._abil.classList.toggle('idle', idle); }
  if (!unit) { setSweep(b._atk, 0, '', false); setSweep(b._ult, 1, '', false); return; }
  const full = unit.s.cooldown ? unit.s.cooldown / (rateOf(unit) * (def.kind === 'wolf' ? unit.s.minionSpeed || 1 : 1)) : 0, left = Math.max(0, unit.cd || 0);
  setSweep(b._atk, full > 0 ? left / full : 0, left >= 1 ? String(Math.ceil(left)) : '', false);
  const e = unit.s.energyMax ? unit.energy / unit.s.energyMax : 0;
  setSweep(b._ult, 1 - e, '', e >= 1);
}

export const hidePick = () => { $('pick').hidden = true; };
export function showOver(title, text, msg, canNext) {
  { const fm = $('formMoment'); if (fm) fm.hidden = true; }   /* the evolution moment never shows through the result */
  $('overSummary').textContent = '';
  setText($('overTitle'), title); setText($('overText'), text); setOverMsg(msg);
  $('overNext').hidden = !canNext; $('overReplay').hidden = true; $('over').hidden = false;
}
/* The line under the summary: a text, or { text, node } with something to show under it (the items the match dropped). */
export function setOverMsg(msg) {
  const m = msg && typeof msg === 'object' ? msg : { text: msg || '', node: null }, loot = $('lootRow');
  setText($('subMsg'), m.text || '');
  if (loot) { loot.textContent = ''; if (m.node) loot.append(m.node); loot.hidden = !m.node; }
  if (m.milestone) showMilestone(m.milestone);   /* a new act, or the campaign finished: its own screen over the result */
}
/* A milestone's screen (actMilestone in unlocks.js): the zone's picture, the title, what it means, and each thing it
   unlocks with its icon and what it does. Continue shows the result screen under it. */
export function showMilestone(m) {
  const box = $('milestone'); if (!box) return;
  box.dataset && (box.dataset.kind = m.kind);
  const art = $('msArt'); if (art) { art.src = m.art; art.hidden = !m.art; }
  setText($('msTitle'), m.title); setText($('msSub'), m.sub || ''); setText($('msText'), m.text || '');
  const list = $('msUnlocks'); list.textContent = '';
  for (const u of m.unlocks || []) {
    const row = el('div', 'msu'), words = el('span', 'msuw');
    words.append(el('b', '', u.name), el('small', '', u.desc));
    if (!list.children.length) list.append(el('div', 'msuhead', 'Unlocked'));
    row.append(spriteImg(u.icon, 'pix'), words); list.append(row);
  }
  list.hidden = !(m.unlocks && m.unlocks.length);
  box.hidden = false;
  const ok = $('msOk'); if (ok) { ok.onclick = () => { box.hidden = true; }; ok.focus?.(); }
}
export const hideMilestone = () => { const box = $('milestone'); if (box) box.hidden = true; };
/* A hero's first evolution into a form (once per form, on this browser): the form's picture big over the board for a few
   seconds, its name, and what it was. It does not pause the game; a click hides it. */
let formTimer = null;
export function showFormMoment(form, from) {
  const box = $('formMoment'); if (!box) return;
  box.textContent = ''; box.style.setProperty?.('--hc', form.color || '#d9b25a');
  const cp = cardPicture(form), words = el('div', 'fmw');
  words.append(el('small', '', 'Your ' + from + ' evolved'), el('b', '', form.name));
  box.append(spriteImg(cp.name, 'pix fmart' + (cp.flip ? ' flip' : '')), words);
  box.hidden = false; box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
  box.onclick = () => { box.hidden = true; };
  clearTimeout(formTimer); formTimer = setTimeout(() => { box.hidden = true; }, 3600);
}
/* The summary under the result: each of the player's heroes (its form, level, damage and share of it, kills), then the match. */
export function renderSummary(g) {
  const box = $('overSummary'); box.textContent = '';
  const mine = g.heroes.filter(h => g.mine(h)), total = mine.reduce((a, h) => a + h.dealt, 0);
  if (mine.length) {
    const table = el('table'), head = el('tr');
    for (const t of ['Hero', 'Level', 'Damage', 'Share', 'Kills']) head.append(el('th', '', t));
    table.append(head);
    for (const h of [...mine].sort((a, b) => b.dealt - a.dealt)) {
      const row = el('tr'), name = el('td');
      name.append(spriteImg(cardPicture(h.def).name, 'pix'), el('span', '', h.def.name));
      name.style.color = h.def.color;
      row.append(name, el('td', '', String(h.level)), el('td', '', Math.round(h.dealt).toLocaleString()), el('td', '', total ? Math.round(h.dealt / total * 100) + '%' : '0%'), el('td', '', String(h.kills)));
      table.append(row);
    }
    box.append(table);
  }
  const facts = el('div', 'facts'), fact = (label, value) => { const s = el('span', '', label + ' '); s.append(el('b', '', String(value))); facts.append(s); };
  const secs = Math.round(g.tick / 60);
  fact('Kills', g.kills); fact('Bosses', g.bossKills); fact('Lives left', g.lives); fact('Relics', g.relics.length);
  if (g.legendary) fact('Ultimate relic', LEGENDARIES[g.legendary].name);
  fact('Gold left', g.gold); fact('Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'));
  box.append(facts);
}
export const hideOver = () => { $('over').hidden = true; hideMilestone(); const fm = $('formMoment'); if (fm) fm.hidden = true; };
