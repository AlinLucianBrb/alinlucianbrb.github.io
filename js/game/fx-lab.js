/* The effects lab (index.html?lab): a match with no server, one hero next to the road and target dummies on it, and a panel
   to try every hero and form's attack and ultimate, any single effect, and the hero moments, without playing up to them.
   Keys: U ultimate, [ and ] the previous and next form. It drives the live match through game.js _debug(), the way the
   recording tools do; nothing here is saved or sent anywhere. */
import { _debug } from './game.js';
import { apply } from '../engine/commands.js';
import { HEROES, evolvedDef, T } from '../content/data.js';
import { ENEMIES, spawnEnemy } from '../engine/enemies.js';
import { USES, playOn } from './pixelfx.js';
import { lookOf } from './fx/ult-cast.js';
import { groundBox } from './fx/moments.js';

/* The profile the lab plays with (main.js): every level open, no items, no talents. */
export const LAB_PROFILE = { id: 'lab', username: 'Lab', level: 30, xp: 0, gold: 0, talents: [], levels_cleared: 999, lineup: ['warrior', 'mage', 'ranger'],
  equipment: {}, paths: {}, materials: [0, 0, 0, 0], stones: 0, talent_points: 0 };

/* Every hero and its forms, in the order of the panel: [base, choice or null]. */
export const LAB_FORMS = HEROES.flatMap(b => [[b, null], ...b.evolutions[0].choices.map(c => [b, c])]);
export const labDef = ([b, c]) => (c ? evolvedDef(b, c) : b);

/* The single effects worth playing on their own: on the board (a layer), drawn once (not a shot that follows a projectile),
   not one that stays (the portal, the torches) or is drawn each frame (the ultimate's wings while ready, a buff's aura). */
const SKIP = new Set(['portal', 'torch', 'ultReady', 'buffAura', 'hellGround']);   /* hellGround burns while its zone lasts (drawShot) */
export const LAB_EFFECTS = Object.keys(USES).filter(k => USES[k].layer && USES[k].fps !== 0 && !SKIP.has(k));

/* What an effect needs to be told, as the game tells it (game.js). */
export const effectOpts = (key, def) => {
  const color = def.color || '#ffd84a';
  return { color, r: 40, look: lookOf(def.ultimate), part: key === 'ultCastBack' ? 'back' : 'front', face: 1, name: def.name, level: 2, half: T / 2,
    box: key === 'moonburst' ? groundBox(80, 70) : undefined, dir: 0, type: def.damageType, mode: key === 'thaw' ? 'thaw' : undefined };
};

const S = { form: 0, crit: 0, count: 6, type: 'grunt', walk: false, die: false, autoUlt: false, noUlt: false, world: null, panel: null };
const SPEEDS = [0.25, 0.5, 1, 2, 3];
const dbg = () => _debug();

/* A spot next to the middle of the road for the hero, and the road's middle. */
function spot(w) {
  const mid = Math.floor(w.path.length / 2), c = w.path[mid];
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = c[0] + a, y = c[1] + b;
    if (x >= 0 && y >= 0 && !w.pathSet.has(x + ',' + y)) return { mid, x, y };
  }
  return { mid, x: c[0], y: c[1] + 1 };
}
const hero = () => { const w = dbg().world; return w && w.heroes[0]; };

/* Puts the chosen form on the board (the first hero of the lineup, given the form's look and kit). */
function setForm(i) {
  S.form = (i + LAB_FORMS.length) % LAB_FORMS.length;
  const w = dbg().world; if (!w) return;
  let h = w.heroes[0];
  if (!h) { const p = spot(w); apply(w, { type: 'place', hero: w.lineup[0], cx: p.x, cy: p.y }); h = w.heroes[0]; }
  if (!h) return;
  const [b, c] = LAB_FORMS[S.form];
  for (let i = w.zones.length - 1; i >= 0; i--) if (w.zones[i].owner === h) w.zones.splice(i, 1);   /* the last form's totems, traps, barricades */
  h.def = labDef(LAB_FORMS[S.form]); h.base = b; h.tier = c ? 1 : 0; h.energy = 0; h.cd = 0; h.buffs = [];
  setCrit(h);
  w.statsFor(h);
  allies(w, h.def.ultimate === 'rally' || h.def.ultimate === 'heresy');   /* the ultimates that reach the other heroes */
  refresh();
}

/* Dec 21: the Rally reaches the heroes round him, so with the Commander two more of the lineup stand near him; with any
   other form they go. */
function allies(w, on) {
  const h = w.heroes[0];
  if (!on) { w.heroes.length = Math.min(w.heroes.length, 1); return; }
  for (const id of w.lineup.slice(1, 3)) {
    if (w.heroes.some(o => o.def.id === id)) continue;
    const cx = Math.floor(h.x / T), cy = Math.floor(h.y / T);
    for (const [a, b] of [[0, -2], [-2, 0], [2, 0], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2], [-3, 0], [3, 0]]) {
      const n = w.heroes.length; apply(w, { type: 'place', hero: id, cx: cx + a, cy: cy + b }); if (w.heroes.length > n) break;
    }
  }
}

/* The lab's crit chance (Dec 13: to see a critical swing): a lab mod on the hero, on top of his own chance. */
function setCrit(h) {
  h.mods = (h.mods || []).filter(m => m.source !== 'lab');
  if (S.crit) h.mods.push({ stat: 'critChance', type: 'flat', value: S.crit, scope: ['all'], source: 'lab', ri: 0 });
}
const crit = c => { const w = dbg().world, h = hero(); S.crit = c; if (w && h) { setCrit(h); w.statsFor(h); } refresh(); };

/* The dummies: on the road next to the hero and either side of it; they never die (or, with "Die", come back), and stand or walk on a loop. */
function dummies(w) {
  const { mid } = spot(w), from = (mid - 4) * T, to = (mid + 4) * T;
  for (const e of w.enemies) if (!e.dead && !e.lab) e.dead = true;   /* the wave's own enemies: gone */
  const live = w.enemies.filter(e => e.lab && !e.dead);
  for (const e of live) {
    if (!S.die) e.hp = e.max;
    e.speed = S.walk ? 30 : 0;
    if (e.d > to) e.d = from;
  }
  for (let k = live.length; k < S.count; k++) {
    const off = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 1.2;   /* the first on the road tile next to the hero (in reach of a spear), then either side */
    const e = spawnEnemy(w, S.type, (mid + off) * T);
    e.lab = true; e.speed = 0;
    if (!S.die) e.hp = e.max = 1e9;
  }
  for (const e of live.slice(S.count)) e.dead = true;
}

function tick() {
  const d = dbg(), w = d.world;
  if (!w) return;
  if (w !== S.world) {   /* a new match (or New run): set it up again */
    S.world = w; w.gold = 99999; for (const p of w.players || []) p.gold = 99999;
    setForm(S.form);
    if (w.phase === 'build') apply(w, { type: 'wave' });
  }
  if (w.phase === 'over') return;
  d.view.bossHold = 0; w.lives = Math.max(w.lives, w.livesStart || 20);   /* never lost */
  dummies(w);
  const h = w.heroes[0];
  if (h && h.s) {
    if (S.noUlt) h.energy = 0;
    else if (S.autoUlt && h.energy < h.s.energyMax) h.energy = Math.min(h.s.energyMax, h.energy + h.s.energyMax / 30);   /* about every 3 s */
  }
  refresh();
}

const ult = () => { const h = hero(); if (h && h.s) { S.noUlt = false; h.energy = h.s.energyMax; refresh(); } };
const setSpeed = s => { const v = dbg().view; v.speed = s; v.paused = false; refresh(); };
const pause = () => { const v = dbg().view; v.paused = !v.paused; refresh(); };
function step() { const v = dbg().view; v.paused = false; requestAnimationFrame(() => requestAnimationFrame(() => { v.paused = true; refresh(); })); }
const key = k => dispatchEvent(new KeyboardEvent('keydown', { key: k }));

/* One effect, on the middle dummy (hit-like ones) or at the hero's feet (moments on a hero). */
const ON_HERO = /^(levelUp|evolve|relic|legendary|ultimate|ultCast|ultCastBack|heresy|buff|tile)/;
function playEffect(k) {
  const w = dbg().world, h = hero(); if (!w || !h) return;
  const live = w.enemies.filter(e => e.lab && !e.dead), e = live[Math.floor(live.length / 2)];
  const opts = effectOpts(k, h.def);
  if (ON_HERO.test(k) || !e) playOn(k, h.x, h.y + 6, 0, null, opts);
  else playOn(k, e.x, e.y, 12, null, opts);
}
const moment = name => { const w = dbg().world, h = hero(); if (w && h) w.ev.emit(name, { hero: h }); };

const CSS = `#fxlab{position:fixed;right:8px;top:8px;z-index:60;width:380px;background:rgba(18,15,12,.94);border:2px solid #5a4630;border-radius:6px;
padding:8px 10px;font-size:12px;color:#f1ece2;display:flex;flex-direction:column;gap:6px;user-select:none}
#fxlab.small>*:not(.head){display:none}
#fxlab .head{display:flex;justify-content:space-between;align-items:center;gap:6px}
#fxlab .head b{color:#f2b84b;font-size:13px}
#fxlab button,#fxlab select{all:unset;box-sizing:border-box;cursor:pointer;padding:3px 7px;font:12px/1.3 system-ui,sans-serif;color:#f1ece2;background:#2a231b;
border:1px solid #5a4630;border-radius:3px;text-align:center}
#fxlab button:hover,#fxlab select:hover{background:#3a3024}
#fxlab button.on{border-color:#f2b84b;color:#ffe2a0;background:#4a3818}
#fxlab .forms{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}
#fxlab .forms button{padding:3px 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-left:4px solid var(--c)}
#fxlab .row{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
#fxlab .row>span{color:#ab9f8a;min-width:58px}
#fxlab select{text-align:left;padding-right:14px}
#fxlab .info{color:#ab9f8a;line-height:1.35}
#fxlab .info b{color:#f1ece2}
#fxlab .bar{height:5px;background:#2b241b;border-radius:2px;overflow:hidden}
#fxlab .bar i{display:block;height:100%;background:#f2b84b;width:0}`;

const el = (tag, attrs = {}, kids = []) => { const n = document.createElement(tag); Object.assign(n, attrs); for (const k of [].concat(kids)) n.append(k); return n; };
const btn = (text, onclick, title = '') => el('button', { textContent: text, onclick, title });

function build() {
  document.head.append(el('style', { textContent: CSS }));
  const p = el('div', { id: 'fxlab' });
  const toggle = btn('Hide', () => { p.classList.toggle('small'); toggle.textContent = p.classList.contains('small') ? 'Show' : 'Hide'; });
  p.append(el('div', { className: 'head' }, [el('b', { textContent: 'Effects lab' }), el('span', { className: 'muted', textContent: 'U ultimate · [ ] form' }), toggle]));

  const forms = el('div', { className: 'forms' });
  LAB_FORMS.forEach((f, i) => { const d = labDef(f), b = btn(d.name, () => setForm(i), d.name + ': ultimate ' + d.ultimate); b.style.setProperty('--c', d.color || '#888'); b.dataset.i = i; forms.append(b); });
  p.append(forms);

  p.append(el('div', { className: 'info', id: 'labInfo' }), el('div', { className: 'bar' }, el('i', { id: 'labBar' })));

  const ultRow = el('div', { className: 'row' }, [el('span', { textContent: 'Ultimate' }), btn('Cast now (U)', ult)]);
  const auto = btn('Every 3 s', () => { S.autoUlt = !S.autoUlt; S.noUlt = false; refresh(); }), none = btn('Never (attacks only)', () => { S.noUlt = !S.noUlt; S.autoUlt = false; refresh(); });
  auto.id = 'labAuto'; none.id = 'labNone'; ultRow.append(auto, none); p.append(ultRow);

  const cr = el('div', { className: 'row' }, el('span', { textContent: 'Crit' }));
  for (const c of [0, 0.5, 1]) { const b = btn(c ? 'Crit ' + c * 100 + '%' : 'His own', () => crit(c), 'crit chance added to his own'); b.dataset.crit = c; cr.append(b); }
  p.append(cr);

  const sp = el('div', { className: 'row' }, el('span', { textContent: 'Speed' }));
  for (const s of SPEEDS) { const b = btn((s < 1 ? '×' + s : 'x' + s), () => setSpeed(s)); b.dataset.speed = s; sp.append(b); }
  const pb = btn('Pause', pause); pb.id = 'labPause'; sp.append(pb, btn('Next frame', step)); p.append(sp);

  const types = el('select', { onchange: () => { S.type = types.value; for (const e of dbg().world.enemies) if (e.lab) e.dead = true; } });
  for (const k of Object.keys(ENEMIES)) types.append(el('option', { value: k, textContent: k }));
  const count = el('select', { onchange: () => { S.count = +count.value; } });
  count.id = 'labCount';
  for (const n of [1, 3, 6, 10, 16]) count.append(el('option', { value: n, textContent: n + (n > 1 ? ' dummies' : ' dummy'), selected: n === S.count }));
  const walk = btn('Walk', () => { S.walk = !S.walk; refresh(); }), die = btn('Can die', () => { S.die = !S.die; for (const e of dbg().world.enemies) if (e.lab) e.dead = true; refresh(); });
  walk.id = 'labWalk'; die.id = 'labDie';
  p.append(el('div', { className: 'row' }, [el('span', { textContent: 'Targets' }), types, count, walk, die]));

  const fx = el('select');
  for (const k of LAB_EFFECTS) fx.append(el('option', { value: k, textContent: k + ' (' + USES[k].effect.replace('game/', '') + ')' }));
  p.append(el('div', { className: 'row' }, [el('span', { textContent: 'Effect' }), fx, btn('Play', () => playEffect(fx.value)), btn('x5', () => { for (let i = 0; i < 5; i++) setTimeout(() => playEffect(fx.value), i * 500); })]));
  p.append(el('div', { className: 'row' }, [el('span', { textContent: 'Moments' }), btn('Level up', () => moment('levelUp')), btn('Evolve', () => moment('evolve')),
    btn('Zoom +', () => key('+')), btn('Zoom −', () => key('-')), btn('Fit', () => key('f'))]));
  document.body.append(p);
  S.panel = p;

  addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'u') ult(); else if (k === '[') setForm(S.form - 1); else if (k === ']') setForm(S.form + 1);
  });
}

function refresh() {
  if (!S.panel) return;
  const d = dbg(), h = hero(), v = d.view;
  for (const b of S.panel.querySelectorAll('.forms button')) b.classList.toggle('on', +b.dataset.i === S.form);
  for (const b of S.panel.querySelectorAll('[data-crit]')) b.classList.toggle('on', +b.dataset.crit === S.crit);
  for (const b of S.panel.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === v.speed && !v.paused);
  S.panel.querySelector('#labPause').classList.toggle('on', !!v.paused);
  S.panel.querySelector('#labAuto').classList.toggle('on', S.autoUlt);
  S.panel.querySelector('#labNone').classList.toggle('on', S.noUlt);
  S.panel.querySelector('#labWalk').classList.toggle('on', S.walk);
  S.panel.querySelector('#labDie').classList.toggle('on', S.die);
  const def = labDef(LAB_FORMS[S.form]);
  S.panel.querySelector('#labInfo').innerHTML = '<b>' + def.name + '</b> · attack: ' + def.kind + ' · ultimate: <b>' + def.ultimate + '</b> (' + lookOf(def.ultimate) + ')' +
    (h && h.s ? ' · energy ' + Math.round(h.energy) + '/' + h.s.energyMax : '');
  S.panel.querySelector('#labBar').style.width = h && h.s ? Math.min(100, 100 * h.energy / h.s.energyMax) + '%' : '0';
}

/* Called once by main.js after the Play screen is up. */
export function startLab() {
  build();
  setInterval(tick, 100);
  tick();
}
