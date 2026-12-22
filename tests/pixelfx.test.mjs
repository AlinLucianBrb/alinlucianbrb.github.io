/* Pixel effects (js/game/pixelfx.js): the uses of Patch's pixelfx block, set in code with the block's controls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PAL, hex } from '../js/vendor/pixelfx/core/index.js';
import { MODS, USES, WEATHER, SIZE, MAX, MAX_MANY, CAPS, board, playOn, keepOn, clearBoard, tickBoard } from '../js/game/pixelfx.js';
CAPS.on = true;   /* these tests check the caps (off in the game for now, Dec 13) */

const all = [...Object.values(USES), ...Object.values(WEATHER.zone), ...Object.values(WEATHER.map)];

test('every use sets the block\'s controls: an effect the game copied, a palette, speed, size, no stand-in character', () => {
  for (const u of all) {
    assert.ok(MODS[u.effect], u.effect);
    if (!u.effect.startsWith('game/')) assert.ok(existsSync('js/vendor/pixelfx/fx/' + u.effect + '.js'), u.effect + ' there');   /* the game's own: js/game/fx (some files hold a family, abilities.js, ailments.js) */
    assert.ok(u.palette === 'own' || u.palette === 'auto' || PAL[u.palette], u.effect + ' palette ' + u.palette);
    assert.ok(u.speed >= 0.1 && u.speed <= 3, u.effect + ' speed');
    assert.equal(u.character, false); assert.equal(u.mirror, false); assert.ok(u.seed >= 1 && u.seed <= 9999);
  }
  for (const u of Object.values(USES)) assert.ok(SIZE[u.size], u.effect + ' size');
});

test('js/vendor/pixelfx holds the library\'s core, its licence and only the effects the game uses', () => {
  assert.ok(existsSync('js/vendor/pixelfx/LICENSE') && existsSync('js/vendor/pixelfx/core/index.js'));
  const copied = readdirSync('js/vendor/pixelfx/fx', { recursive: true }).map(String).map(f => f.split(String.fromCharCode(92)).join('/'))
    .filter(f => f.endsWith('.js') && !f.split('/').pop().startsWith('_')).map(f => f.slice(0, -3)).sort();
  assert.deepEqual(copied, Object.keys(MODS).filter(k => !k.startsWith('game/')).sort(), "the game's own effects live in js/game/fx");
});

test('on the board: one-shots end, a use with "every" plays on the same enemy at most that often, the portal and torches stay', () => {
  clearBoard();
  const e = {}, f = {};
  assert.ok(playOn('crit', 0, 0, 20, e)); assert.equal(playOn('crit', 0, 0, 20, e), null, 'too soon on the same enemy'); assert.ok(playOn('crit', 0, 0, 20, f));
  keepOn('portal', 0, 0);
  for (let i = 0; i < MAX + 5; i++) playOn('orb', i, 0);
  assert.equal(board.filter(p => !p.use.many).length, MAX); assert.ok(board.some(p => p.kept), 'the portal stays when the list is full');
  for (let i = 0; i < MAX_MANY + 10; i++) playOn('hit', i, 0, 10, null, { kind: 'flame' });
  assert.equal(board.filter(p => p.use.many).length, MAX_MANY, 'hits have their own pool'); assert.equal(board.filter(p => !p.use.many).length, MAX, 'and do not push the big ones out');
  for (let i = 0; i < 40; i++) tickBoard(0.25);
  assert.deepEqual(board.map(p => p.use.effect), ['arcane/portal'], 'the bursts ended, the portal loops on');
  clearBoard(); assert.equal(board.length, 0);
});

test('GitHub Pages serves the library\'s _lib.js files: .nojekyll is there (Jekyll skips files starting with _)', () => {
  assert.ok(existsSync('.nojekyll'));
});

/* The game's own effects (js/game/fx), one per moment on a hero, so they can be told apart. */
import { createFrame, clearFrame, createFx } from '../js/vendor/pixelfx/core/index.js';
import { rampOf } from '../js/game/pixelfx.js';
const inked = (mod, o, t) => {
  const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), fx = createFx(mod, { x: ox, y: oy, ...o });
  fx.update(t); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
  let n = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i] || f.light[i]) n++;
  return { n, done: fx.done() };
};
test('the moments on a hero: level up, relic, legendary relic, evolution and a tile upgrade each draw, then end', () => {
  const icon = { w: 4, h: 4, c: new Uint32Array(16).fill(0xff3366ff) };
  for (const [key, o] of [['levelUp', {}], ['relic', { icon }], ['legendary', { icon, big: true }], ['evolve', { name: 'Berserker' }], ['tile', { level: 2 }]]) {
    const mod = MODS[USES[key].effect];
    assert.ok(USES[key].effect.startsWith('game/'), key);
    assert.ok(inked(mod, o, 0.5).n > 40, key + ' draws');
    assert.ok(inked(mod, o, mod.meta.duration + 0.1).done, key + ' ends');
  }
  assert.ok(inked(MODS['game/relic-pop'], { icon, big: true }, 0.5).n > inked(MODS['game/relic-pop'], { icon }, 0.5).n, 'a legendary relic\'s is bigger');
  assert.ok(USES.tile.flat, 'a tile\'s glow lies on the ground');
});
test('a palette from one colour: 8 steps from dark to white, the colour in the middle', () => {
  const r = rampOf('#e05a4a');
  assert.equal(r.length, 8); assert.equal(r[7], '#ffffff'); assert.equal(r[4], '#e05a4a');
});

/* Disney's rules (CLAUDE.md) in the moments on a hero: each has its anticipation before the main move. */
const bounds = (mod, o, t) => {
  const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), fx = createFx(mod, { x: ox, y: oy, ...o });
  fx.update(t); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
  let top = h, n = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i]) { n++; top = Math.min(top, Math.floor(i / w)); }
  return { top: top - oy, n };
};
test('a relic comes out like loot: it wobbles low at the chest first, then hangs over the head; the burst of an evolution waits for its gathering', () => {
  const icon = { w: 8, h: 8, c: new Uint32Array(64).fill(0xff3366ff) }, relic = MODS['game/relic-pop'], evo = MODS['game/evolve-burst'];
  const low = bounds(relic, { icon }, 0.12), high = bounds(relic, { icon }, 0.9);
  assert.ok(low.top > high.top + 20, 'at the chest first (' + low.top + '), over the head after (' + high.top + ')');
  assert.ok(bounds(evo, { name: 'Berserker' }, 0.2).n < bounds(evo, { name: 'Berserker' }, 0.45).n, 'the gathering is quieter than the burst');
  assert.equal(bounds(MODS['game/relic-pop'], { icon, big: true }, 0.12).n > 0, true);
});

test('an ultimate spreads wings of light (Dec 11): folded tight in the wind-up, wide once open, gone at the end', () => {
  const m = MODS['game/ult-wings'], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
  const span = t => { const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy }); fx.update(t); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let lo = w, hi = -1, n = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i]) { n++; lo = Math.min(lo, i % w); hi = Math.max(hi, i % w); } return { wide: hi - lo, n }; };
  assert.ok(span(0.15).wide < 30, 'folded during the wind-up');
  assert.ok(span(0.45).wide > 60, 'spread wide');
  assert.equal(span(m.meta.duration + 0.05).n, 0);
});

/* Batch 1 of the effects spec (Dec 11): hits, crits, deaths, the gate's torches. */
const ink = (mod, o, t) => { const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), fx = createFx(mod, { x: ox, y: oy, ...o });
  fx.update(t); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0, sx = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i]) { n++; sx += i % w - ox; } return { n, mx: n ? sx / n : 0 }; };
test('a hit sprays every damage type, with the blow; the crit holds still first, then cracks open; all end', () => {
  for (const kind of ['glint', 'clink', 'flame', 'shard', 'bubble', 'spark', 'puff']) {
    const m = MODS['game/hit'];
    assert.ok(ink(m, { kind, n: 3, dir: [1, 0] }, 0.02).n > 0, kind + ': the contact shows');
    assert.equal(ink(m, { kind, n: 3, dir: [1, 0] }, m.meta.duration + 0.05).n, 0, kind + ' ends');
  }
  assert.ok(ink(MODS['game/hit'], { kind: 'shard', n: 4, dir: [1, 0] }, 0.15).mx > 3, 'the pieces fly with the blow');
  const c = MODS['game/crit'];
  assert.ok(ink(c, { dir: [1, 0] }, 0.03).n < 8, 'during the hit-stop only a point of light');
  assert.ok(ink(c, { dir: [1, 0] }, 0.12).n > 30, 'then the star');
});
test('a death: the body sinks in its own colours, then rises as light and breaks up; a boss kicks dust', () => {
  const body = { w: 4, h: 6, c: new Uint32Array(24).fill(0xff2a8a3a) }, m = MODS['game/spirit'];
  const o = { body, foot: [2, 6], K: 2, palette: rampOf('#ffc94a') };
  assert.ok(ink(m, o, 0.02).n > 0 && ink(m, o, 0.3).n > 0);
  assert.ok(ink(m, { ...o, big: true }, 0.25).n > ink(m, o, 0.25).n, 'the dust');
  assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0);
  assert.ok(ink(MODS['game/torch-flare'], {}, 0.15).n > ink(MODS['game/torch-flare'], {}, 0.02).n, 'the torch ducks, then flares up');
});

/* Batch 2 (Dec 11): boss abilities, each pulls in first (the enemy look), then its own move; all end. */
test('boss abilities: a quiet wind-up, then the move; each ends', () => {
  const cases = [['game/boss-arrive', {}, 0.2, 0.6], ['game/split', { to: [-30, 8], h: 100 }, 0.05, 0.2], ['game/ward', { h: 100 }, 0.05, 0.3],
    ['game/shield-break', { r: 60, lift: 50 }, 0.05, 0.25], ['game/blink', { mode: 'in', from: [-80, 0], h: 100 }, 0.05, 0.2], ['game/blink', { mode: 'out', h: 100 }, 0.05, 0.15], ['game/summon', {}, 0.1, 0.35]];
  for (const [fx, o, early, late] of cases) {
    const m = MODS[fx];
    assert.ok(ink(m, o, early).n > 0 && ink(m, o, late).n > 0, fx + ' draws');
    assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0, fx + ' ends');
  }
});

/* Batch 3 (Dec 11): hero abilities and ailments, each its own move; a quiet wind-up, then the move; all end. */
test('hero abilities and ailments: a wind-up, then the move; each ends', () => {
  const cases = [['game/execute', { h: 100 }], ['game/sanctuary', { mode: 'up', h: 60 }], ['game/sanctuary', { mode: 'down', h: 60 }],
    ['game/heresy', { h: 120 }], ['game/quake', { r: 180 }], ['game/trap', {}], ['game/orb', { r: 80 }],
    ['game/burn', { h: 100 }], ['game/shock', { h: 100 }], ['game/chill', { h: 100 }], ['game/freeze', { h: 100 }], ['game/freeze', { h: 100, mode: 'thaw' }], ['game/poison', { h: 100 }]];
  for (const [fx, o] of cases) {
    const m = MODS[fx], d = m.meta.duration;
    assert.ok(ink(m, o, 0.02).n > 0, fx + ' starts at once');
    assert.ok(ink(m, o, d * 0.4).n > 0, fx + ' draws');
    assert.equal(ink(m, o, d + 0.05).n, 0, fx + ' ends');
  }
  for (const fx of ['game/execute', 'game/quake', 'game/orb']) {
    const m = MODS[fx]; assert.ok(ink(m, {}, 0.03).n < ink(m, {}, 0.2).n, fx + ': the wind-up is quieter than the move');
  }
});

/* Batch 4 (Dec 11): the boss prize pops like a pinata: it swells and wobbles, then bursts; it ends. */
test('the prize swells and wobbles, then bursts; it ends', () => {
  const m = MODS['game/pinata'];
  assert.ok(ink(m, {}, 0.02).n > 0 && ink(m, {}, 0.02).n < ink(m, {}, 0.25).n, 'it swells');
  assert.ok(ink(m, {}, 0.4).n > 0, 'the burst');
  assert.equal(ink(m, {}, m.meta.duration + 0.05).n, 0);
});

/* Batch 5 (Dec 11): the screens' moments: forge, spiral, clink, crumble, fill; each starts at once and ends. */
test('the screens\' moments: each starts at once, makes its move and ends', () => {
  const cases = [['game/forge', {}], ['game/spiral', { from: [-40, 0], n: 5 }], ['game/clink', { socks: [[-30, 0], [30, 0], [0, 20]] }], ['game/crumble', { w: 15, h: 15, to: [20, -45] }], ['game/fill', { r: 4 }]];
  for (const [fx, o] of cases) {
    const m = MODS[fx], d = m.meta.duration;
    assert.ok(ink(m, o, 0.01).n > 0, fx + ' starts at once');
    assert.ok(ink(m, o, d * 0.55).n > 0, fx + ' draws');
    assert.equal(ink(m, o, d + 0.05).n, 0, fx + ' ends');
  }
  const f = MODS['game/forge']; assert.ok(ink(f, {}, 0.12).n < ink(f, {}, 0.53).n, 'the taps are smaller than the strike');
});

/* PROJECTILES-SPEC.md batch 1 (Dec 11): the base casters' shots, following their projectile, and where they land. */
test('the casters\' shots: a gather first, then the head with light round it and a trail left hanging behind; each landing ends', async () => {
  const { snapAng } = await import('../js/game/fx/shots.js');
  for (const key of ['shardShot', 'lightShot', 'skullShot', 'leafShot', 'fusionShot']) {
    const m = MODS[USES[key].effect];
    const gather = ink(m, { aim: { a: 0, vx: 300, vy: 0 } }, 0.02).n, flying = ink(m, { aim: { a: 0, vx: 300, vy: 0 } }, 0.4);
    assert.ok(gather > 0 && gather < flying.n / 2, key + ': a small gather at the hand first');
    assert.ok(flying.mx < -3, key + ': flying right, what it drops hangs behind (left)');
    assert.ok(ink(m, { aim: { a: Math.PI, vx: -300, vy: 0 } }, 0.4).mx > 3, key + ': flying left, behind is right');
    assert.ok(USES[key].many && USES[key].size === 'small' && USES[key].fps === 0, key + ': common, at the board\'s pixel, drawn every frame');
  }
  assert.equal(snapAng(0.1), 0); assert.ok(Math.abs(snapAng(0.3) - Math.PI / 8) < 1e-9, '16 directions');
  for (const key of ['shardHit', 'lightHit', 'skullHit', 'leafHit', 'fusionHit']) {
    const m = MODS[USES[key].effect];
    assert.ok(ink(m, { dir: [1, 0] }, 0.03).n > 0, key + ': it shows at once');
    assert.ok(ink(m, { dir: [1, 0] }, 0.2).n > 0, key + ': then its move');
    assert.equal(ink(m, { dir: [1, 0] }, m.meta.duration + 0.05).n, 0, key + ' ends');
    assert.equal(USES[key].lift, 'body');
  }
});

/* PROJECTILES-SPEC.md batch 2 (Dec 12): arrows and thrown weapons, and the physical hit. */
test('arrows and thrown weapons: a glint first, then the weapon with what it drops behind it; the hit ends; an arrow sticks', async () => {
  for (const [key, live] of [['arrowShot', { kind: 'plain' }], ['arrowShot', { kind: 'gold' }], ['arrowShot', { kind: 'toxic' }], ['dartShot', {}], ['daggerShot', {}], ['swordShot', {}], ['holySpear', {}], ['pierceShot', { charge: 0 }]]) {
    const m = MODS[USES[key].effect], aim = () => ({ a: 0, vx: 400, vy: 0, ...live });
    const first = ink(m, { aim: aim() }, 0.015).n, flying = ink(m, { aim: aim() }, 0.4);
    assert.ok(first > 0 && first < flying.n, key + ' ' + (live.kind || '') + ': a small glint first');
    assert.ok(flying.mx < -3, key + ' ' + (live.kind || '') + ': flying right, it trails behind (left)');
    assert.equal(USES[key].fps, 0, key + ' drawn every frame');
  }
  const pm = MODS['game/pierce'];
  assert.ok(ink(pm, { aim: { a: 0, charge: 0.1 } }, 0.2).n > 0, 'the piercing shot gathers light while it winds up');
  const bm = MODS['game/boomerang'], spin = a => ink(bm, { aim: { a, vx: 0, vy: 0 } }, 0.1).n;
  assert.ok(spin(0) > 10 && spin(1) > 10, 'the boomerang shows at any point of its spin');
  const h = MODS[USES.physHit.effect];
  assert.ok(ink(h, { dir: [1, 0] }, 0.03).n > 0, 'the hit shows at once');
  assert.ok(ink(h, { dir: [1, 0] }, 0.12).mx > 0.5, 'its sparks fly with the blow');
  assert.equal(ink(h, { dir: [1, 0] }, h.meta.duration + 0.05).n, 0, 'the hit ends');
  assert.ok(ink(h, { dir: [1, 0], stick: 'gold' }, 0.1).mx < ink(h, { dir: [1, 0] }, 0.1).mx, 'an arrow sticks in, its shaft out the side it came from');
  assert.equal(USES.physHit.lift, 'body');
});

/* PROJECTILES-SPEC.md batch 3 (Dec 12): elemental shots, lobbed things, the Fusion orb, the lance, the swarm. */
test('elemental and lobbed shots: a gather, a trail behind; a lobbed one is up in the air with its shadow under it; landings end', () => {
  for (const key of ['fireShot', 'iceShot', 'zapShot']) {
    const m = MODS[USES[key].effect], aim = () => ({ a: 0, vx: 400, vy: 0 });
    const first = ink(m, { aim: aim() }, 0.02).n, flying = ink(m, { aim: aim() }, 0.4);
    assert.ok(first > 0 && first < flying.n, key + ': a gather first');
    assert.ok(flying.mx < -2, key + ': its trail behind');
  }
  for (const [key, kind] of [['flaskShot', 'fire'], ['flaskShot', 'toxic'], ['meteorShot', 'fire']]) {
    const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
    const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim: { a: 0, vx: 200, vy: 0, kind, h: 50, hmax: 70 } });
    fx.update(0.3); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let up = 0, ground = 0;
    for (let i = 0; i < f.color.length; i++) if (f.color[i]) { const y = Math.floor(i / w) - oy; if (y < -35) up++; else if (Math.abs(y) < 4) ground++; }
    assert.ok(up > 10, key + ' ' + kind + ': drawn up in the air');
    assert.ok(ground > 5, key + ' ' + kind + ': its shadow on the ground');
  }
  assert.ok(ink(MODS[USES.swarmShot.effect], {}, 0.5).n > 20, 'the swarm: a cloud of flies');
  const orb = ink(MODS[USES.orbShot.effect], { aim: { a: 0, scale: 1.8 } }, 0.3).n, bolt = ink(MODS[USES.fusionShot.effect], { aim: { a: 0 } }, 0.3).n;
  assert.ok(orb > bolt, 'the Fusion orb is the fusion bolt, bigger');
  for (const [key, o] of [['fireHit', {}], ['iceHit', {}], ['splashHit', { kind: 'fire' }], ['splashHit', { kind: 'toxic', big: true }], ['splashHit', { kind: 'fire', big: true, glass: false }]]) {
    const m = MODS[USES[key].effect];
    assert.ok(ink(m, { dir: [1, 0], ...o }, 0.03).n > 0, key + ': shows at once');
    assert.ok(ink(m, { dir: [1, 0], ...o }, 0.2).n > 0, key + ': then its move');
    assert.equal(ink(m, { dir: [1, 0], ...o }, m.meta.duration + 0.05).n, 0, key + ' ' + JSON.stringify(o) + ' ends');
  }
});

/* PROJECTILES-SPEC.md batch 4 (Dec 12): the melee slash. */
test('the slash: sweeps along the blade\'s arc at the reach, the hero\'s colour on its edge, then ends', async () => {
  const { slashBox } = await import('../js/game/fx/slash.js');
  const m = MODS[USES.slash.effect], o = { a: 0, h: 1, r: 100, tint: '#ff0000' };
  const box = slashBox(0, 1, 100);
  assert.ok(box[0] < 150 && box[2] < 30, 'its frame is just the box round the arc, in front of the hero');
  const at = t => {
    const [w, h, ox, oy] = box, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let n = 0, red = 0, far = 0, ys = [];
    for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) { const x = i % w - ox, y = Math.floor(i / w) - oy; n++; { const c = f.color[i], r = c & 255, g = (c >>> 8) & 255; if (r > g + 40) red++; } if (Math.hypot(x, y) > 70) { far++; ys.push(y); } }
    return { n, red, far, spread: ys.length ? Math.max(...ys) - Math.min(...ys) : 0 };
  };
  const early = at(0.03), mid = at(0.1), late = at(0.36);
  assert.ok(early.n > 0 && early.spread < mid.spread, 'the head sweeps along the arc');
  assert.ok(mid.far > mid.n * 0.6, 'out at the reach, not round the hero');
  assert.ok(mid.red > 10, 'the hero\'s colour along its edge');
  assert.ok(late.n < mid.n, 'thinning away');
  assert.equal(at(m.meta.duration + 0.05).n, 0, 'ends');
});

/* PROJECTILES-SPEC.md batch 5 (Dec 12): lightning. */
test('lightning: the strike flickers, cracks down in two steps and lands; the crackle and the beam show at once and end', async () => {
  const { beamBox, STRIKE_H } = await import('../js/game/fx/lightning.js');
  const { cssHex } = await import('../js/game/render.js');
  const m = MODS[USES.strike.effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
  const rows = t => {
    const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let lo = 1e9, hi = -1e9, n = 0;
    for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) { const y = Math.floor(i / w) - oy; lo = Math.min(lo, y); hi = Math.max(hi, y); n++; }
    return { lo, hi, n };
  };
  const flicker = rows(0.02), step1 = rows(0.08), down = rows(0.12);
  assert.ok(flicker.n < step1.n, 'a faint flicker first');
  assert.ok(step1.lo < -STRIKE_H + 10 && step1.hi < -40, 'then the upper half');
  assert.ok(down.hi > -4, 'then all the way down');
  assert.equal(rows(m.meta.duration + 0.05).n, 0, 'ends');
  for (const [key, o] of [['crackle', {}], ['crackle', { tint: '#b08af0' }], ['beam', { x2: 120, y2: -40, w: 3, ttl: 0.12, box: beamBox(120, -40, 3) }], ['beam', { x2: 10, y2: 4, w: 6, ttl: 0.05 }]]) {
    const mod = MODS[USES[key].effect], { box, ...opts } = o;
    const [bw, bh, bx, by] = box || [...mod.meta.size, ...mod.meta.origin];
    const at = t => { const f = createFrame(bw, bh), fx = createFx(mod, { x: bx, y: by, ...opts }); for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0; for (const c of f.color) if (c >>> 24) n++; return n; };
    assert.ok(at(0.02) > 0, key + ': at once');
    assert.equal(at(mod.meta.duration + 0.05), 0, key + ': ends');
  }
  const [bw, bh, bx, by] = beamBox(120, -40, 3);
  assert.ok(bx > 0 && bx + 120 < bw && by - 40 > 0, 'the beam\'s frame holds both ends');
  assert.equal(cssHex('rgba(255,233,160,.8)'), '#ffe9a0');
  assert.equal(cssHex('#c46aff'), '#c46aff');
});

/* PROJECTILES-SPEC.md batch 6 (Dec 12): the last ability moments (js/game/fx/moments.js). */
test('ability moments: each shows at once, moves, and ends; the sword drops before it slams; the spikes come up from the middle out', async () => {
  const { groundBox } = await import('../js/game/fx/moments.js');
  const frameAt = (key, o, t, box) => {
    const m = MODS[USES[key].effect], [w, h, ox, oy] = box || [...m.meta.size, ...m.meta.origin], f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy]);
    return px;
  };
  for (const [key, o, box] of [['explosion', { r: 40 }], ['explosion', { r: 64 }], ['moonburst', { r: 140 }, groundBox(140, 70)], ['spikes', { r: 48 }, groundBox(48, 60)], ['judgement', { r: 52 }]]) {
    const m = MODS[USES[key].effect];
    assert.ok(frameAt(key, o, 0.02, box).length > 0, key + ': at once');
    assert.ok(frameAt(key, o, 0.2, box).length > 0, key + ': then its move');
    assert.equal(frameAt(key, o, m.meta.duration + 0.05, box).length, 0, key + ' ends');
  }
  const top = px => Math.min(...px.map(q => q[1]));
  assert.ok(top(frameAt('judgement', {}, 0.1)) < top(frameAt('judgement', {}, 0.3)) - 40, 'the sword drops from high up, then stands lodged');
  const reach = (t) => Math.max(0, ...frameAt('spikes', { r: 48 }, t, groundBox(48, 60)).map(q => Math.abs(q[0])));
  assert.ok(reach(0.03) < reach(0.15), 'the spikes come up in a wave from the middle out');
  assert.ok(frameAt('moonShot', { aim: { a: 0, scale: 1.4 } }, 0.2).length > 100, 'the moon: a disc with its glow and motes');
});

/* Dec 13 notes (fx/impact.js): weight and reach for Moonfall and the Infernal's meteor, the Hellfire ground, the moonbeam's hit. */
test('impacts: the reach is lit over its whole radius while it falls; the crater\'s dust stops at the edge; every one ends', async () => {
  const { areaBox } = await import('../js/game/fx/impact.js');
  const frameAt = (key, o, t, box) => {
    const m = MODS[USES[key].effect], [w, h, ox, oy] = box || [...m.meta.size, ...m.meta.origin], f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy]);
    return px;
  };
  const far = px => Math.max(0, ...px.map(q => Math.hypot(q[0], q[1])));
  for (const kind of ['moon', 'fire']) {
    const mark = frameAt('impactMark', { r: 120, kind, fall: 0.6 }, 0.5, areaBox(120, 20));
    assert.ok(far(mark) > 100 && far(mark) <= 125, kind + ': the falling thing\'s reach is lit out to its edge, not past it');
    const ground = frameAt('craterGround', { r: 120, kind, part: 'back' }, 0.3, areaBox(120, 20));
    assert.ok(far(ground) > 90, kind + ': its cracks run out toward the edge of the reach');
  }
  for (const [key, o] of [['moonCrater', { r: 140 }], ['fireCrater', { r: 120 }], ['craterGround', { r: 120, kind: 'fire', part: 'back' }], ['impactMark', { r: 120, kind: 'moon', fall: 0.6 }]]) {
    const m = MODS[USES[key].effect], box = areaBox(o.r, 170);
    assert.ok(frameAt(key, o, 0.1, box).length > 0, key + ': shows');
    assert.equal(frameAt(key, o, m.meta.duration + 0.05, box).length, 0, key + ' ends');
  }
  const burn = left => frameAt('hellGround', { aim: { r: 40, left, next: 0.3 } }, 0.4);
  assert.ok(far(burn(1.5)) > 70, 'the Hellfire ground covers its whole reach (80 effect px)');
  assert.ok(burn(1.5).length > burn(0.05).length, 'and dies down as it ends');
});

test('Dec 12: a Legendary relic has its own moment in both looks, the ready wings stay up and turn with the hero', async () => {
  const icon = { w: 8, h: 8, c: new Uint32Array(64).fill(0xff3366ff) }, lp = MODS['game/legend-pop'];
  for (const style of ['beam', 'spiral']) {
    assert.ok(inked(lp, { icon, style }, 1).n > inked(MODS['game/relic-pop'], { icon }, 1).n, style + ': grander than a relic');
    assert.ok(inked(lp, { icon, style }, 3).done, style + ': it ends');
  }
  assert.ok(bounds(lp, { icon, style: 'beam' }, 0.3).top < bounds(lp, { icon, style: 'beam' }, 1).top - 100, 'the beam comes down from the sky');
  assert.ok(inked(lp, { bare: true, top: 8 }, 0.3).n > 0 && inked(lp, { bare: true, top: 8 }, 1.5).n < inked(lp, { icon, top: 8 }, 1.5).n, 'bare (onto a card in the relic choice): only the light, no icon or word');
  assert.equal(USES.legendPick.effect, 'game/legend-pop');
  const ready = MODS['game/ult-ready'], side = (o, t) => { const [w, h] = ready.meta.size, [ox, oy] = ready.meta.origin, f = createFrame(w, h), fx = createFx(ready, { x: ox, y: oy, ...o });
    fx.update(t); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let L = 0, R = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i]) (i % w < ox ? L++ : R++); return { L, R, done: fx.done() }; };
  const left = side({ aim: { face: -1 } }, 1), right = side({ aim: { face: 1 } }, 1);
  assert.ok(left.L > 40 && left.R > 40, 'both wings show');
  assert.ok(left.R > left.L && right.L > right.R, 'the wing behind him (away from where he faces) is the long one');
  assert.equal(side({ aim: { face: -1 } }, 20).done, false, 'they stay up until the ultimate is used');
  const fire = MODS['game/ult-wings'];
  assert.ok(inked(fire, { open: true }, 0.05).n > inked(fire, {}, 0.05).n, 'from the ready wings, the ultimate starts open and folds in');
});

/* Dec 12 notes, second part: the moments that had no picture (js/game/fx/cues.js). */
test('Dec 12: the Poacher burst, a Blizzard gust and Doom gather first, then show, then end; buff auras loop in each look', () => {
  const at = (key, o, t) => inked(MODS[key], o, t);
  const b = MODS['game/toxic-burst'];
  assert.ok(at('game/toxic-burst', { r: 60 }, 0.02).n > 0 && at('game/toxic-burst', { r: 60 }, 0.02).n < at('game/toxic-burst', { r: 60 }, 0.2).n, 'a small bead, then the burst');
  assert.ok(at('game/toxic-burst', { r: 60 }, b.meta.duration + 0.05).done, 'it ends');
  const g = MODS['game/snow-gust'];
  assert.equal(at('game/snow-gust', { delay: 0.4 }, 0.2).n, 0, 'a later gust waits its turn (the storm sweeps across)');
  assert.ok(at('game/snow-gust', { delay: 0 }, 0.15).n > 0, 'the cold gathers first');
  assert.ok(at('game/snow-gust', { delay: 0 }, 0.5).n > at('game/snow-gust', { delay: 0 }, 0.15).n, 'then the gust sweeps across');
  assert.ok(at('game/snow-gust', { delay: 0 }, 1.6).n > 0, 'flakes still settling after it');
  assert.ok(at('game/snow-gust', {}, g.meta.duration + 0.05).done);
  const d = MODS['game/doom'];
  assert.ok(at('game/doom', { r: 150 }, 0.2).n > 0 && at('game/doom', { r: 150 }, 0.2).n < at('game/doom', { r: 150 }, 0.7).n, 'drawn in, then the wave');
  assert.ok(at('game/doom', { r: 150 }, d.meta.duration + 0.05).done);
  for (const kind of ['frenzy', 'grasp', 'motes']) {
    const aim = { kind, color: 'rgba(127,179,255,.5)' };
    assert.ok(at('game/buff-aura', { aim }, 0.5).n > 0, kind + ' shows');
    assert.ok(!at('game/buff-aura', { aim }, 5).done, kind + ' lasts while the buff does');
  }
  assert.ok(USES.toxicBurst && USES.blizzard && USES.doomWave && USES.buffAura);
  /* Dec 14: Frenzy is easy to spot: tall flames up past his head, dimmer while it flickers at the end; a puff when it ends */
  const frame = (key, o, t) => {
    const m = MODS[key], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy]);
    return px;
  };
  /* Dec 14: "how super sayan works": one aura round his whole body, behind him, rising into points above his head */
  /* then "make it fit the berserker and its also too tall": round his own outline, a point a third of his height */
  /* and "make it a little bigger than the body, not the arm with the sword, not the cape" */
  const fig = Array.from({ length: 100 }, (_, r) => (r < 60 ? [-45, 10] : r < 86 ? [-10, 30] : [-4, 12]));   /* a sword out left, a cape out right, his head at x 4 */
  const px = frame('game/rage-aura', { aim: { shape: fig } }, 0.9).filter(q => q[1] > -100), xs = px.map(q => q[0]), ys = px.map(q => q[1]);
  assert.ok(Math.max(...ys) > -5, 'from his feet');
  assert.ok(Math.min(...xs) > -35 && Math.max(...xs) < 35, 'round his body, not out to his sword (-45) or cape (30): ' + Math.min(...xs) + '..' + Math.max(...xs));
  const all = frame('game/rage-aura', { aim: { shape: fig } }, 0.9).map(q => q[1]);
  assert.ok(Math.min(...all) < -110 && Math.min(...all) > -200, 'to a point above his head (its wisps flying off it), not twice his height (' + Math.min(...all) + ')');
  const mid = flip => { const q = frame('game/rage-aura', { aim: { shape: fig, flip } }, 0.9).filter(v => v[1] < -10 && v[1] > -95); return q.reduce((a, v) => a + v[0], 0) / q.length; };
  const [m0, m1] = [mid(false), mid(true)];
  assert.ok(m0 > 0 && m1 < 0 && Math.abs(m0 + m1) < 5, 'on his head\'s side, mirrored when he faces right (' + m0.toFixed(1) + ', ' + m1.toFixed(1) + ')');
  assert.ok(at('game/rage-aura', { aim: { k: 0.2 } }, 0.9).n <= at('game/rage-aura', { aim: {} }, 0.9).n, 'fainter while it flickers');
  const a1 = frame('game/rage-aura', { aim: {} }, 0.9), a2 = frame('game/rage-aura', { aim: {} }, 1.1);
  assert.notDeepEqual(a1, a2, 'its flames move');
  assert.equal(USES.rageAura.size, 'small', 'at his own pixel size');
  assert.ok(USES.ragePuff && at('game/rage-puff', {}, 0.3).n > 0 && at('game/rage-puff', {}, MODS['game/rage-puff'].meta.duration + 0.05).done, 'the end: a puff that clears');
  /* the aura can be worn in royal blue too (Rally wore it in v0.149.0) */
  const colours = (o, pal) => { const m = MODS['game/rage-aura'], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim: { pal } });
    for (let s = 0; s < 0.9; s += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); let r = 0, b = 0; for (const c of f.color) if (c >>> 24) { r += c & 255; b += (c >>> 16) & 255; } return [r, b]; };
  const [r0, b0] = colours({}, undefined), [r1, b1] = colours({}, 'royal');
  assert.ok(r0 > b0 && b1 > r1, 'Frenzy red, royal blue on request');
  assert.ok(at('game/rage-puff', { pal: 'royal' }, 0.3).n > 0, 'a blue puff too');
});
/* Dec 14: the Commander's basic attack is a spectral sword: a big blue ghost blade, point first, after-images behind it */
test('Dec 14: the Commander\'s spectral sword is about twice the old blade, blue, with a trail behind its point', () => {
  const m = MODS[USES.swordShot.effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h);
  const aim = { a: 0, vx: 520, vy: 0 }, fx = createFx(m, { x: ox, y: oy, aim });
  for (let s = 0; s < 0.3; s += 1 / 120) fx.update(1 / 120);
  clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
  let minX = 0, maxX = -99, r = 0, b = 0;
  for (let i = 0; i < f.color.length; i++) { const c = f.color[i]; if (!(c >>> 24)) continue; const x = i % w - ox; if (Math.abs(Math.floor(i / w) - oy) < 4) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); } r += c & 255; b += (c >>> 16) & 255; }
  assert.ok(maxX <= 6, 'its point leads: nothing far ahead of it (' + maxX + ')');
  assert.ok(minX < -55, 'the blade and its trail reach well back, about twice the old 40 px (' + minX + ')');
  assert.ok(b > r * 1.3, 'blue light, not steel');
});

test('Dec 13: with the caps off an ailment still plays at its own pace, back to back, and rides on its enemy', () => {
  clearBoard(); CAPS.on = false;
  const e = { x: 100, y: 100 };
  assert.ok(playOn('chill', e.x, e.y, 0, e), 'the chill shows');
  for (let i = 0; i < 10; i++) playOn('chill', e.x, e.y, 0, e);
  assert.equal(board.filter(p => p.use === USES.chill).length, 1, 'not again every frame (that piled them up, frozen in place)');
  assert.ok(USES.chill.every <= MODS[USES.chill.effect].meta.duration, 'the next starts as one ends: it loops while the chill lasts');
  e.x = 160; tickBoard(1 / 60);
  assert.equal(board.find(p => p.use === USES.chill).x, 160, 'it moves with the enemy');
  e.dead = true; e.x = 500; tickBoard(1 / 60);
  assert.equal(board.find(p => p.use === USES.chill).x, 160, 'and melts where it died');
  CAPS.on = true; clearBoard();
});

/* Dec 13 notes: "The ba effect should indicate where it will hit, and the previous ultimate splitting had a good idea", then his
   answers: a low steel band at the edge of the wedge he hits, sparks on each enemy hit, a crit brighter and bigger; the slam a
   star of steel-lit rifts aimed at the enemies in his reach, out to its edge, in about 1.2 s. */
test('Dec 13: the Warrior\'s swing lays a steel band over exactly the wedge he hits', async () => {
  const { sweepBox, bladeRamp, cutBox, cutAngle, downward } = await import('../js/game/fx/warrior.js');
  const { Rng } = await import('../js/vendor/pixelfx/core/index.js');
  const frameAt = (key, o, t, box) => {
    const m = MODS[USES[key].effect], [w, h, ox, oy] = box, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120);
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]);
    return px;
  };
  const ang = (x, y, a) => { let d = Math.atan2(y, x) - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  /* the swing: a band at the edge of his reach, inside the wedge he hits (120°, toward the enemy) */
  const r = 120, H = Math.PI / 3, a = 0.4, box = sweepBox(r, a, H), o = { a, h: H, r };
  const band = frameAt('sweep', { ...o, part: 'back' }, 0.08, box);
  assert.ok(band.length > 150, 'the band shows as the blade lands (' + band.length + ')');
  assert.ok(band.every(([x, y]) => Math.abs(ang(x, y, a)) <= H + 0.08), 'nothing outside the wedge he hits');
  assert.ok(band.every(([x, y]) => Math.hypot(x, y) <= r + 1.5), 'nothing past his reach');
  const meanR = px => px.reduce((a, [x, y]) => a + Math.hypot(x, y), 0) / px.length, early = frameAt('sweep', { ...o, part: 'back' }, 0.02, box), late = frameAt('sweep', { ...o, part: 'back' }, 0.24, box);
  assert.ok(meanR(early) < r * 0.6 && meanR(late) > r * 0.8, 'it starts near him and rides out to the edge of his reach (' + Math.round(meanR(early)) + ' → ' + Math.round(meanR(late)) + ')');
  const hit = [Math.cos(a) * 100, Math.sin(a) * 100, false], near = px => px.filter(([x, y]) => Math.hypot(x - hit[0], y - hit[1]) < 14).length;
  const sparks = frameAt('sweep', { ...o, hits: [hit], part: 'front' }, 0.06, box), none = frameAt('sweep', { ...o, part: 'front' }, 0.06, box);
  assert.ok(near(sparks) > near(none) + 4, 'sparks where it crosses an enemy it hits');
  const white = px => px.filter(q => (q[2] & 0xffffff) === 0xffffff).length, crit = frameAt('sweep', { ...o, crit: true, part: 'back' }, 0.08, box);
  assert.ok(crit.length > band.length && white(crit) > white(band), 'a critical swing: bigger and brighter');
  const steel = new Set(band.map(q => q[2])), red = frameAt('sweep', { ...o, tint: '#e5645a', part: 'back' }, 0.08, box);
  assert.ok(red.some(q => !steel.has(q[2])), 'a form\'s colour gives its own ramp');
  assert.equal(bladeRamp('#e5645a').length, 7);
  assert.equal(frameAt('sweep', { ...o, hits: [hit] }, 0.62, box).length, 0, 'the sweep ends');
  const [bw, bh] = box, [fw, fh] = sweepBox(r);
  assert.ok(bw * bh < fw * fh * 0.7, 'its frame covers only the slice it sweeps (' + bw + 'x' + bh + ' of ' + fw + 'x' + fh + ')');
  assert.equal(USES.sweep.layer, 'over', 'the band is drawn over the enemies');
  /* Dec 14: a swing goes from top to bottom, whichever way he faces (the start end is the upper one on the screen) */
  for (const face of [0, Math.PI, 0.7, -2.5]) { const start = downward(face, H) ? face + H : face - H; assert.ok(Math.sin(start) <= Math.sin(downward(face, H) ? face - H : face + H), 'starts at the top facing ' + face); }
  /* a quick second swing comes from the other side: the head starts at the far end of the wedge (Dec 13) */
  const headSide = rev => { const px = frameAt('sweep', { ...o, rev, part: 'back' }, 0.02, box); return px.reduce((a2, [x, y]) => a2 + ang(x, y, a), 0) / px.length; };
  assert.ok(headSide(false) * headSide(true) < 0, 'the second swing starts on the other side (' + headSide(false).toFixed(2) + ' / ' + headSide(true).toFixed(2) + ')');
  /* the hit: a cut across the enemy along the swing, a crit's much bigger, a quick second one crossing it */
  const len = 30, cb = cutBox(len), cut = frameAt('swordCut', { a: 0, len }, 0.09, cb), big = frameAt('swordCut', { a: 0, len, crit: true, accent: '#e5645a' }, 0.09, cb);
  const spanX = px => Math.max(...px.map(q => q[0])) - Math.min(...px.map(q => q[0]));
  assert.ok(cut.length > 60 && spanX(cut) >= len * 0.9, 'a cut the length of the blade\'s way across him (' + spanX(cut) + ')');
  assert.ok(big.length > cut.length * 2 && spanX(big) > spanX(cut) * 1.4, 'a crit: the same cut, much bigger');
  assert.ok(big.some(q => !new Set(cut.map(c => c[2])).has(q[2])), 'a crit\'s accent in the form\'s colour');
  assert.ok(Math.abs(cutAngle(0) - Math.PI / 2) < 0.6 && Math.abs(cutAngle(0, 1) - (1 + Math.PI / 2)) < 1e-9, 'along the swing; a quick second cut crosses the first (X)');
  assert.equal(frameAt('swordCut', { a: 0, len, crit: true }, 0.45, cb).length, 0, 'the cut ends');
});

/* Dec 15: a buff from an ultimate shows as its own particles, up to 3; Dec 22: the Rally's are sparks drawn into the hero */
test('buff particles: up to 3 buffs show, each with its own; the Rally draws sparks in to his chest until its flag flickers', async () => {
  const { markedBuffs, MARKS, MAX_MARKS } = await import('../js/game/buff-marks.js');
  assert.equal(MAX_MARKS, 3);
  assert.deepEqual(markedBuffs([{ id: 'rally', t: 3 }]).map(b => b.id), ['rally']);
  assert.deepEqual(markedBuffs([{ id: 'rally', t: 0 }]), [], 'not once it ended');
  assert.deepEqual(markedBuffs([{ id: 'frenzy', t: 3 }]), [], 'a buff with no particles yet keeps its old look');
  for (const k of ['a', 'b', 'c', 'd']) MARKS['test' + k] = {};
  try { assert.equal(markedBuffs(['a', 'b', 'c', 'd'].map(k => ({ id: 'test' + k, t: 1 }))).length, 3, 'at most 3'); } finally { for (const k of ['a', 'b', 'c', 'd']) delete MARKS['test' + k]; }
  for (const k of Object.keys(MARKS)) if (MARKS[k].use) assert.ok(USES[MARKS[k].use] && MODS[USES[MARKS[k].use].effect], k + ': its effect exists');
  const m = MODS[USES[MARKS.rally.use].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
  const shot = (aim, t) => { const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim }); for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const px = shot({ left: 4 }, 2), mean = [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length);
  assert.ok(px.length > 100 && px.every(([x, y]) => Math.hypot(x, y + 54) < 112), 'round his chest, never cut off by the picture');
  assert.ok(new Set(px.map(([x, y]) => Math.floor(Math.atan2(y + 54, x) * 2))).size >= 6, 'from every side'); assert.ok(mean[2] > mean[0] * 1.2, 'blue: the Commander\'s');
  assert.equal(shot({ left: 0.05 }, 2).length, 0, 'none as it ends');
});
/* Dec 15: "ba also needs a crit", then "remove the gold, swing doesnt change color on crit": the same blue, bigger */
test('Dec 15: a critical spectral sword stays blue and grows', () => {
  const m = MODS[USES.swordShot.effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
  const look = crit => { const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim: { a: 0, vx: 520, vy: 0, crit } }); for (let s = 0; s < 0.4; s += 1 / 120) { fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); }   /* drawn every step: it turns when it is drawn */
    let r = 0, b = 0, n = 0; for (const c of f.color) if (c >>> 24) { n++; r += c & 255; b += (c >>> 16) & 255; } return { r, b, n }; };
  const plain = look(false), crit = look(true);
  assert.ok(plain.b > plain.r && crit.b > crit.r, 'blue, and still blue on a crit');
  assert.ok(crit.n > plain.n, 'bigger on a crit');
});
test('Dec 15: the spectral sword\'s throw flash and its shatter show at once and end', () => {
  for (const key of ['ghostLaunch', 'ghostShatter']) {
    const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin;
    const n = t => { const f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, dir: [1, 0] }); for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let c = 0; for (const v of f.color) if (v >>> 24) c++; return c; };
    assert.ok(n(0.02) > 0, key + ' at once'); assert.ok(n(0.2) > 0, key + ' moves on');
  }
});
/* Dec 15: "Sentinel ultimate should invoke a stone pillar that blocks enemies path and crumbles when it ends" */
test('Dec 15: the Sentinel\'s earth spike (the library\'s look) cracks the ground, rams up, stands, cracks near its end; then splits and crumbles', () => {
  const run = (key, o, t) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy]); return { px, done: fx.done() }; };
  const top = r => Math.min(...r.px.map(q => q[1]));
  const first = run('stonePillar', { aim: { left: 1 } }, 0.05);
  assert.ok(first.px.length > 0 && top(first) > -20, 'first the ground cracks, nothing tall yet');
  const stood = run('stonePillar', { aim: { left: 0.6 } }, 0.6), tip = (() => { const n = {}; for (const [x, y] of stood.px) if (Math.abs(x) < 6) n[y] = (n[y] || 0) + 1; let y = 0; while ((n[y - 1] || 0) >= 1) y--; return y; })();   /* up from the ground while the column is solid (not the rubble in the air) */
  assert.ok(tip < -90 && tip > -120, 'then its spike stands about one and a quarter tiles tall (' + tip + ')');
  assert.ok(run('stonePillar', { aim: { left: 0.6 } }, 0.15).px.length > 0, 'rising');
  assert.notDeepEqual(run('stonePillar', { aim: { left: 0.1 } }, 0.6).px, run('stonePillar', { aim: { left: 0.6 } }, 0.6).px, 'cracked and glowing near its end');
  assert.ok(run('pillarCrumble', {}, 0.1).px.length > 0, 'it crumbles');
  const late = run('pillarCrumble', {}, 0.6);
  assert.ok(late.px.length > 0 && top(late) > top(run('pillarCrumble', {}, 0.02)), 'its blocks fall');
  assert.ok(run('pillarCrumble', {}, 1.45).done, 'and it ends');
});
/* Dec 15: the Hunter. "quick and swift ... leave a trail behind and it should cut the wind", and the ultimate "a channeling
   effect, wind gathering around the arrow ... a really big arrow, spinning wind, as it gets closer to the end it fades",
   "a small wind explosion as hit impact" */
test('Dec 15: the Hunter: a wind-cutting arrow, a wind-wrapped Piercing shot that fades, a wind burst on each hit', () => {
  const run = (key, aimF, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...aimF(0) }, fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { Object.assign(aim, aimF(s)); fx.update(1 / 60); } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const blue = px => px.filter(([, , c]) => (c >>> 16 & 255) > (c & 255) + 20).length;   /* the wind's blue */
  const arrow = run('arrowShot', () => ({ kind: 'plain', vx: 1000 }), 0.15);
  assert.ok(blue(arrow) > 10 && Math.min(...arrow.map(q => q[0])) < -40, 'the arrow leaves a trail of wind behind it');
  const ult = s => ({ charge: Math.max(0, 0.35 - s), vx: s > 0.35 ? 1500 : 0 });
  const gather = run('pierceShot', ult, 0.2), flight = run('pierceShot', ult, 0.6), faded = run('pierceShot', s => ({ ...ult(s), fade: 0.9 }), 0.6);
  assert.ok(blue(gather) > 20, 'wind gathers round the arrow while it charges');
  const span = px => Math.max(...px.map(q => q[0])) - Math.min(...px.map(q => q[0]));
  assert.ok(span(flight) > 150 && blue(flight) > 100, 'then a really big arrow wrapped in wind (' + span(flight) + ' px)');
  assert.ok(faded.length < flight.length * 0.7, 'fading near its end');
  const burst = run('windBurst', () => ({}), 0.15, { dir: [1, 0] });
  assert.ok(blue(burst) > 15, 'a small wind explosion on each enemy it goes through');
});
/* Dec 15: the Ranger form: "similar vfxs as ranger ba", and its Ricochet ring "a ring of spinning wind that shows that the
   arrows can't escape", "when arrows bounce out they should be pushed by an effect"; and the Hunter's crit variants */
test('Dec 15: the Ranger form\'s wind arrows, its spinning wind ring and the push where arrows bounce; critical arrows', () => {
  const run = (key, aimF, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...aimF(0) }, fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { Object.assign(aim, aimF(s)); fx.update(1 / 60); } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const blue = px => px.filter(([, , c]) => (c >>> 16 & 255) > (c & 255) + 20).length;
  const gold = run('arrowShot', () => ({ kind: 'gold', vx: 1000 }), 0.15);
  assert.ok(blue(gold) > 10 && Math.min(...gold.map(q => q[0])) < -40, 'the Ranger form\'s arrows cut the wind too');
  const crit = run('arrowShot', () => ({ kind: 'plain', vx: 1000, crit: true }), 0.15), plain = run('arrowShot', () => ({ kind: 'plain', vx: 1000 }), 0.15);
  assert.ok(crit.length > plain.length * 1.3, 'a critical arrow is bigger, with more wind (' + crit.length + ' / ' + plain.length + ')');
  const ring = run('windRing', s => ({ R: 125, left: 2.5 - s, life: 2.5 }), 0.8);
  const quarter = [0, 0, 0, 0]; for (const [x, y] of ring) quarter[(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)]++;
  assert.ok(blue(ring) > 150 && quarter.every(n => n > 40), 'a ring of wind all the way round (' + quarter + ')');
  assert.ok(ring.filter(([, , c]) => (c >>> 24) > 110).every(([x, y]) => Math.hypot(x, y) > 70), 'a wall round its edge (and arrows on the ground just inside), its middle only faintly lit');
  assert.notDeepEqual(run('windRing', s => ({ R: 125, left: 2.5 - s }), 0.8).map(q => q[0]), run('windRing', s => ({ R: 125, left: 2.5 - s }), 0.9).map(q => q[0]), 'spinning');
  assert.ok(blue(run('windPush', () => ({}), 0.06, { dir: [-1, 0] })) > 10, 'a gust where an arrow bounces off it');
});
/* Dec 15: the Boomerang form: "a nice boomerang spinning and creating air circles while it spins", "a wind spinning around
   them for a flash", and the ultimate's "spinning air around the hero and boomerangs guiding them" */
test('Dec 15: the Boomerang form: air circles off the spinning boomerang, a wind spin on hits, air led round by the blades', () => {
  const run = (key, aimF, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...aimF(0) }, fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { Object.assign(aim, aimF(s)); fx.update(1 / 60); } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const blue = px => px.filter(([, , c]) => (c >>> 16 & 255) > (c & 255) + 20).length;
  const boom = run('boomerangShot', s => ({ a: s * 15, vx: 150 }), 0.4);
  assert.ok(blue(boom) > 40 && Math.min(...boom.map(q => q[0])) < -25, 'circles of air left behind it as it spins (' + blue(boom) + ')');
  const spin = run('windSpin', () => ({}), 0.08, { dir: [1, 0] }), late = run('windSpin', () => ({}), 0.3, { dir: [1, 0] });
  assert.ok(spin.length > 30 && Math.max(...spin.map(q => q[0])) > 25, 'a ring of wind whirls round the enemy');
  assert.ok(late.length < spin.length * 1.5 && run('windSpin', () => ({}), 0.45, { dir: [1, 0] }).length < 15, 'for a flash');
  const plain = run('orbitWind', s => ({ R: 125, left: 6 - s, spin: 4 }), 0.6), led = run('orbitWind', s => ({ R: 125, left: 6 - s, spin: 4, leads: [s * 4] }), 0.6);
  assert.ok(blue(led) > blue(plain) + 40, 'each blade drags air round behind it');
});
test('Dec 15: the Boomerang form\'s critical throw and its critical wind spin are bigger', () => {
  const run = (key, aimF, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...aimF(0) }, fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { Object.assign(aim, aimF(s)); fx.update(1 / 60); } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let n = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) n++; return n; };
  assert.ok(run('boomerangShot', s => ({ a: s * 15, vx: 150, crit: true }), 0.4) > run('boomerangShot', s => ({ a: s * 15, vx: 150 }), 0.4) * 1.4, 'the critical boomerang');
  assert.ok(run('windSpin', () => ({}), 0.1, { dir: [1, 0], big: true }) > run('windSpin', () => ({}), 0.1, { dir: [1, 0] }) * 1.4, 'its critical hit');
});
/* Dec 15: the Poacher: "a poisonous shot that should leave a trail of poison", "a visual clue regarding the aoe damage
   from the burst", and traps "a pool of boiling poison that when stepping on it explodes" */
test('Dec 15: the Poacher: a trail of poison, a ring at the burst\'s reach, a boiling pool that bursts out to its reach', () => {
  const run = (key, aimF, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...aimF(0) }, fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { Object.assign(aim, aimF(s)); fx.update(1 / 60); } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return { px, done: fx.done() }; };
  const reach = px => Math.max(...px.map(([x, y]) => Math.hypot(x, y)));
  const arrow = run('arrowShot', () => ({ kind: 'toxic', vx: 900 }), 0.25).px;
  assert.ok(Math.min(...arrow.map(q => q[0])) < -40, 'poison left hanging behind the arrow');
  const burst = run('toxicBurst', () => ({}), 0.45, { r: 90, h: 30, ring: 75 }).px;
  assert.ok(Math.abs(reach(burst.filter(([, y]) => Math.abs(y) < 8)) - 75) < 6, 'a ring out to the burst\'s reach (' + reach(burst) + ')');
  const pool = run('poisonPool', s => ({ W: 30, R: 57, left: 20 - s }), 1.2).px;
  const tar = pool.filter(([x, y, c]) => Math.abs(x) < 30 && y > -14 && y < 4 && (c & 255) < 60 && (c >>> 8 & 255) < 90);   /* dark tar */
  assert.ok(tar.length > 100 && Math.max(...tar.map(q => q[0])) - Math.min(...tar.map(q => q[0])) > 40, 'a pool of poison lying on the ground, the library Toxic puddle (' + tar.length + ')');
  assert.ok(reach(pool.filter(([, y]) => Math.abs(y) < 4)) > 50, 'with its reach marked round it');
  assert.ok(run('poisonPool', () => ({ W: 23, R: 57 }), 0.05).px.length < 120, 'it drops in first (a gob falling)');
  const crit = run('toxicBurst', () => ({}), 0.3, { r: 90, h: 30, ring: 75, big: true }).px, plainB = run('toxicBurst', () => ({}), 0.3, { r: 90, h: 30, ring: 75 }).px;
  const solid = px => px.filter(([, , c]) => (c >>> 24) > 110).length;   /* not the faint green wash over the ground it hurts, which reaches as far either way */
  assert.ok(solid(crit) > solid(plainB) * 1.5, 'a critical arrow\'s burst is much bigger (' + solid(crit) + ' / ' + solid(plainB) + ')');
  const ca = run('arrowShot', () => ({ kind: 'toxic', vx: 900, crit: true }), 0.25).px;
  assert.ok(ca.length > arrow.length * 1.6, 'and its trail heavier (' + ca.length + ' / ' + arrow.length + ')');
  const blast = run('poisonBlast', () => ({}), 0.4, { R: 57 }).px;
  assert.ok(Math.abs(reach(blast.filter(([, y]) => Math.abs(y) < 6)) - 57) < 6, 'its blast races out to exactly its reach');
  assert.ok(run('poisonBlast', () => ({}), 1.45, { R: 57 }).done, 'and ends');
});

test('Dec 15: the Mage: a bigger braided bolt, a hit of all three, a crit bigger; the bomb marks its reach and bursts out to it', () => {
  const run = (mod, o, t, aimF) => {
    const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), aim = { a: 0, vx: 0, vy: 0, ...(aimF ? aimF(0) : {}) }, fx = createFx(mod, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) { if (aimF) Object.assign(aim, aimF(s)); fx.update(1 / 60); }
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let n = 0, minx = 0, far = 0, side = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i]) { n++; const x = i % w - ox, y = Math.floor(i / w) - oy; minx = Math.min(minx, x); far = Math.max(far, Math.hypot(x, y)); if (Math.abs(y) < 6) side = Math.max(side, Math.abs(x)); }
    return { n, minx, far, side };   /* side: how far it goes along the ground (what stands on its edge rises above it) */
  };
  const bolt = run(MODS['game/fusion'], {}, 0.3, () => ({ vx: 600 })), critBolt = run(MODS['game/fusion'], {}, 0.3, () => ({ vx: 600, crit: true }));
  assert.ok(bolt.minx < -60, 'the three leave a braided trail behind: ' + bolt.minx);
  assert.ok(critBolt.n > bolt.n * 1.2, 'a critical bolt is bigger: ' + critBolt.n + ' vs ' + bolt.n);
  const hit = run(MODS['game/fusion-burst'], { dir: [1, 0] }, 0.12), critHit = run(MODS['game/fusion-burst'], { dir: [1, 0], crit: true }, 0.12);
  assert.ok(critHit.n > hit.n * 1.5, 'a critical hit is much bigger: ' + critHit.n + ' vs ' + hit.n);
  assert.equal(run(MODS['game/fusion-burst'], { dir: [1, 0], crit: true }, 1).n, 0, 'the hit ends');
  const mark = run(MODS['game/fusion-mark'], {}, 0.5, () => ({ R: 90, k: 0.5 }));
  assert.ok(mark.far > 84 && mark.far < 106, 'the mark is at the bomb\'s reach (its glow a little past): ' + mark.far);
  const blast = run(MODS['game/fusion-blast'], { R: 90 }, 0.4);
  assert.ok(blast.side > 84 && blast.side < 102, 'the blast reaches its reach: ' + blast.side);
  assert.equal(run(MODS['game/fusion-blast'], { R: 90 }, 1.4).n, 0, 'the blast ends');
});
/* The Warlock and his forms (Dec 19, fx/umbra.js). */
test('the Warlock\'s darkness and the Summoner\'s red: shots gather, then trail behind; hits end; a critical one is bigger', () => {
  for (const key of ['darkShot', 'impShot']) {
    const m = MODS[USES[key].effect], fly = (vx, crit) => ink(m, { aim: { a: vx < 0 ? Math.PI : 0, vx, vy: 0, crit } }, 0.4);
    assert.ok(ink(m, { aim: { a: 0, vx: 500, vy: 0 } }, 0.02).n > 0, key + ': a gather at the hand');
    assert.ok(fly(500).mx < -3 && fly(-500).mx > 3, key + ': the trail hangs behind'); assert.ok(fly(500, true).n > fly(500).n, key + ': critical, bigger');
  }
  for (const key of ['darkHit', 'impHit', 'doomBlast', 'darkWrap', 'corruption', 'summonGround', 'summonBurst']) {
    const m = MODS[USES[key].effect], o = key === 'summonBurst' ? { part: 'front' } : {};
    assert.ok(ink(m, o, 0.2).n > 0, key + ' shows'); assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0, key + ' ends');
  }
  assert.ok(ink(MODS['game/dark-hit'], { crit: true }, 0.12).n > ink(MODS['game/dark-hit'], {}, 0.12).n);
  assert.ok(ink(MODS['game/red-hit'], { crit: true }, 0.08).n > ink(MODS['game/red-hit'], {}, 0.08).n);
});
test('Doom\'s living bomb grows as its carrier nears death and marks its reach; Soul drain pulls from everyone it holds', () => {
  const bomb = k => ink(MODS['game/bomb'], { aim: { h: 60, k, R: 140 } }, 1.5).n;
  assert.ok(bomb(0) > 0 && bomb(0.4) > bomb(0) && bomb(0.95) > bomb(0.4) * 1.5, [bomb(0), bomb(0.4), bomb(0.95)].join(' '));
  const drain = n => ink(MODS['game/drain'], { aim: { R: 100, left: 1, list: Array.from({ length: n }, (_, i) => ({ id: i + 1, x: 60 - i * 50, y: 40 })) } }, 1).n;
  assert.ok(drain(1) > drain(0) && drain(3) > drain(1));
  assert.equal(USES.corruption.every, 1.2, 'back to back while the Corruption lasts');
});
/* The Paladin and his forms (Dec 19, fx/oath.js). */
test('the Paladin and his forms: every one-shot shows and ends; crits are bigger; the spears trail behind', () => {
  for (const [key, o] of [['holyBurn', {}], ['holyBurn', { crit: true }], ['sentence', { h: 80 }], ['spearFade', {}], ['spearBlast', { dir: [1, 0] }], ['spearBlast', { crit: true }], ['spearWave', { from: [80, 0] }], ['skid', { to: [120, 40] }], ['wallSlam', { dir: [-1, 0], wait: 0.1 }], ['heresy', { h: 100 }], ['heresy', { h: 100, paid: true }]]) {
    const m = MODS[USES[key].effect];
    assert.ok(ink(m, o, 0.25).n > 0, key + ' shows'); assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0, key + ' ends');
  }
  const n = (key, o, t) => ink(MODS[USES[key].effect], o, t).n;
  assert.ok(n('holyBurn', { crit: true }, 0.2) > n('holyBurn', {}, 0.2) * 1.5);
  assert.equal(n('wallSlam', { wait: 0.2 }, 0.1), 0, 'the wall waits until the enemy gets there');
  for (const key of ['holySpear', 'flameSpear']) {
    const fly = (vx, crit) => ink(MODS[USES[key].effect], { aim: { a: vx < 0 ? Math.PI : 0, vx, vy: 0, crit } }, 0.4);
    assert.ok(fly(500).mx < -3 && fly(-500).mx > 3, key); assert.ok(fly(500, true).n > fly(500).n * 1.1, key + ': critical, bigger');
  }
  assert.ok(n('flameSpear', { aim: { a: 0, vx: 500, vy: 0 } }, 0.4) > n('holySpear', { aim: { a: 0, vx: 500, vy: 0 } }, 0.4) * 2, 'the ultimate\'s is huge');
});
test('Verdict shows a seal for every stack; Purge\'s mist and the holy ground last as long as they do', () => {
  const seals = k => ink(MODS['game/verdict'], { aim: { h: 80, n: k, max: 10 } }, 1).n;
  assert.equal(seals(0), 0); let last = 0; for (const k of [1, 2, 4, 7, 10]) { assert.ok(seals(k) > last, k + ' stacks'); last = seals(k); }
  const mist = left => ink(MODS['game/purge-mist'], { aim: { h: 80, left } }, 2).n;
  assert.ok(mist(4) > mist(0)); assert.ok(ink(MODS['game/consecrate'], { aim: { r: 140, left: 3, next: 0.3 } }, 1).n > 2000);
  assert.ok(ink(MODS['game/buff-mark'], { aim: { kind: 'heresy', pal: 'blood', top: 140, more: true } }, 3).n > ink(MODS['game/buff-mark'], { aim: { kind: 'heresy', pal: 'blood', top: 140 } }, 3).n, 'a paid Heresy burns stronger');
});

/* Dec 19: the Shaman and his forms (fx/storms.js, voodoo.js, totems.js, tectonic.js). */
test('the Shaman and his forms: every effect shows, ends, and a critical one is bigger', () => {
  const crits = [['chainBolt', { x2: 60, y2: 10 }, 0.1], ['jolt', { dir: [1, 0] }, 0.08], ['fireJet', { x2: 60, y2: 10 }, 0.1], ['stoneHit', {}, 0.15], ['fissureCrack', { part: 'back' }, 0.2], ['fissureBurst', { part: 'front' }, 0.2], ['fireHit', { dir: [1, 0] }, 0.12],
    ['totemBreath', { R: 100 }, 0.3], ...['flame', 'frost', 'storm'].map(kind => ['surgeBurst', { kind, part: 'front', R: 100 }, 0.3])];
  for (const [key, o, t] of crits) {
    const m = MODS[USES[key].effect], a = ink(m, o, t).n, b = ink(m, { ...o, crit: true }, t).n;
    assert.ok(a > 10, key + ' shows'); assert.ok(b > a, key + ' ' + (o.kind || '') + ': a critical one is bigger (' + a + ', ' + b + ')');
    assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0, key + ' ends');
  }
  for (const [key, o, t] of [['flyBite', { dir: [1, 0] }, 0.1], ['totemPlant', { kind: 'frost' }, 0.25], ['frostBreath', { R: 140 }, 0.2], ['surgeGround', { kind: 'storm', part: 'back', R: 100 }, 0.2], ['upheavalGround', { part: 'back' }, 0.3], ['upheavalBurst', { part: 'front' }, 0.3]]) {
    const m = MODS[USES[key].effect]; assert.ok(ink(m, o, t).n > 10, key + ' shows'); assert.equal(ink(m, o, m.meta.duration + 0.05).n, 0, key + ' ends');
  }
  const list = [{ x: 0, y: 0, h: 60 }, { x: 100, y: 20, h: 60 }];
  for (const [key, aim] of [['tornado', { part: 'sky', left: 2, R: 110 }], ['tornadoGround', { part: 'ground', left: 2, R: 110 }], ['voodooLink', { list, left: 3 }], ['foulTrail', { left: 2 }]]) {
    const m = MODS[USES[key].effect]; assert.ok(ink(m, { aim }, 0.5).n > 20, key + ' shows'); assert.ok(ink(m, { aim: { ...aim, left: 0 } }, 0.5).n < 10, key + ' has faded by its end');   /* a last spark or two may still fly */
  }
});

test('toPicture makes the same picture as the library composite, and tells which rows have something in them', async () => {
  const { toPicture } = await import('../js/game/picture.js'), { composite } = await import('../js/vendor/pixelfx/core/index.js');
  const m = MODS['game/surge'], f = createFrame(380, 450), fx = createFx(m, { x: 190, y: 260, kind: 'storm', R: 120 });
  for (let i = 0; i < 8; i++) fx.update(1 / 30);
  clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
  const a = new Uint8ClampedArray(380 * 450 * 4), b = new Uint8ClampedArray(380 * 450 * 4); composite(f, a, null); const rows = toPicture(f, b);
  let off = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1) off++;
  assert.equal(off, 0); assert.ok(rows[0] > 0 && rows[1] > rows[0] && rows[1] <= 450);
  for (let i = 0; i < rows[0] * 380 * 4; i++) if (a[i]) assert.fail('something above the first row');
  clearFrame(f); assert.equal(toPicture(f, b), null); assert.ok(b.every(v => v === 0), 'emptied');
});
/* Dec 19: the Hunter and her forms brought up to the favourites: a colour each, a tail to follow, something left on the enemy, the whole lane shown */
test('Dec 19: the Hunter family: each its own wind, a whirl left round the enemy hit, bigger on a crit, rings along the Piercing lane', () => {
  const run = (key, t, o = {}, aim = { a: 0, vx: 0, vy: 0 }) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const sum = [0, 0, 0, 0]; for (const c of f.color) if (c >>> 24) { sum[0] += c & 255; sum[1] += c >>> 8 & 255; sum[2] += c >>> 16 & 255; sum[3]++; } return sum; };
  const hit = (tint, o = {}, t = 0.4) => run('windHit', t, { dir: [1, 0], tint, ...o });
  const [az, go, ja, ve] = ['azure', 'gold', 'jade', 'venom'].map(c => hit(c));
  assert.ok(az[2] > az[0] * 1.2, 'the Hunter\'s is blue'); assert.ok(go[0] > go[2] * 1.4, 'the Ranger form\'s gold');
  assert.ok(ja[1] > ja[0] * 1.2 && ja[1] > ja[2], 'the Boomerang\'s green'); assert.ok(ve[1] > ve[2] * 1.5, 'the Poacher\'s poison');
  assert.ok(az[3] > 150, 'still whirling round the enemy 0.4 s after the hit (' + az[3] + ')');
  assert.ok(hit('azure', { crit: true })[3] > az[3] * 1.3, 'a critical one bigger');
  assert.ok(hit('gold', { whirl: false })[3] < go[3] * 0.6, 'no second whirl on an enemy hit again in the Ricochet ring');
  assert.ok(run('galeRing', 0.2, { dir: [1, 0], big: true })[3] > run('galeRing', 0.2, { dir: [1, 0] })[3] * 1.2, 'rings along the lane, bigger for a critical shot');
});
/* Dec 19: the Rogue and her forms (fx/rogues.js): wounds left open, shadows that show, the fan's and the oil's whole reach */
test('Dec 19: the Rogue family: open wounds, the Assassin\'s violet, clinging poison, the fan\'s and the slick\'s reach', () => {
  const run = (key, t, o = {}, aim = { a: 0, vx: 0, vy: 0 }) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, aim, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length), reach = px => Math.max(...px.map(([x, y]) => Math.hypot(x, y)));
  const wound = run('scar', 0.4, { a: 0.6, len: 34, tint: 'teal' }), hers = mean(run('scar', 0.4, { a: 0.6, len: 34, tint: 'shade' }));
  assert.ok(wound.length > 60, 'the wound is still open 0.4 s after the cut'); assert.ok(mean(wound)[1] > mean(wound)[0] * 1.2, 'teal for the Rogue'); assert.ok(hers[2] > hers[1] * 1.2, 'violet for the Assassin');
  assert.ok(run('scar', 0.4, { a: 0.6, len: 34, crit: true }).length > wound.length * 1.4, 'a critical one is bigger');
  assert.ok(run('shadeRise', 0.25).length > 400, 'violet fire where a shadow steps out');
  assert.ok(run('poisonHit', 0.5, { dir: [1, 0], cling: true }).length > run('poisonHit', 0.5, { dir: [1, 0] }).length * 2, 'the Toxicologist\'s fumes stay on the enemy');
  const fan = run('fanReach', 0.5, {}, { R: 150, a: 0, half: 0.57, left: 1, every: 0.3 });
  assert.ok(Math.abs(reach(fan) - 150) < 4 && fan.every(([x]) => x > 0), 'a wedge as far as the knives fly, the way they fly');
  const oil = run('oilPool', 1.2, {}, { R: 34, left: 7, blast: 70 });
  assert.ok(oil.filter(([x, y]) => Math.hypot(x, y) < 26).length > 1900, 'a full slick'); assert.ok(Math.abs(reach(oil) - 70) < 5, 'and the ring its blast will reach');
});
/* Dec 19: the Warrior and his forms (fx/warriors.js): what they leave on the enemy, and the whole reach of their ultimates */
test('Dec 19: the Warrior family: bleeding wounds, the floor broken under the enemy, the reach of Frenzy and the slam', async () => {
  const { reachBox } = await import('../js/game/fx/warriors.js'), { slamBox } = await import('../js/game/fx/slam.js');
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const reach = px => px.reduce((m, [x, y]) => Math.max(m, Math.hypot(x, y)), 0), mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length);
  const cut = { a: 0.6, len: 34, tint: 'blood' }, low = px => px.filter(q => q[1] > 30).length;
  assert.ok(low(run('scar', 0.55, { ...cut, bleed: 40 })) > low(run('scar', 0.55, cut)), 'the Berserker\'s wounds drip down to the floor');
  const crack = run('boulderCrack', 0.2, { part: 'back' }), rocks = run('boulderHit', 0.2, { part: 'front' });
  assert.ok(crack.length > 150 && rocks.length > 60, 'cracks under the enemy, rocks over it'); assert.equal(USES.boulderCrack.layer, 'under');
  assert.ok(run('boulderCrack', 0.2, { part: 'back', crit: true }).length > crack.length * 1.5, 'a critical blow breaks more of it');
  for (const [tint, way] of [['royal', 2], ['blood', 0]]) {
    const R = 120, px = run('ultReach', 0.8, { R, tint, marks: tint === 'royal', torn: tint === 'blood' }, reachBox(R)), m = mean(px), dirs = new Set(px.filter(([x, y]) => Math.hypot(x, y) > R - 14).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4)));
    assert.ok(reach(px) > R - 14 && px.filter(([x, y]) => Math.hypot(x, y) > R + 1).length < px.length * 0.1 && dirs.size >= 24, tint + ': its rim stands all round, at the reach (' + Math.round(reach(px)) + ', ' + dirs.size + ')'); assert.ok(m[way] > m[2 - way] * 1.2, 'in his colour');
    assert.equal(run('ultReach', 1.55, { R, tint }, reachBox(R)).length, 0, 'and goes');
  }
  assert.ok(run('pillarLand', 0.4).length > 400, 'the pillar lands in a ring of dust');
  const slam = [...run('slamBack', 0.75, { r: 150, part: 'back' }, slamBox(150)), ...run('slamFront', 0.75, { r: 150, part: 'front' }, slamBox(150))]; assert.ok(new Set(slam.filter(([x, y]) => Math.hypot(x, y) > 144).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size >= 24, 'the slam lights the whole edge of his reach');
});
/* Dec 19: the Druid and his forms (fx/druids.js): what they leave on the enemy, and the whole reach of their ultimates */
test('Dec 20: the Ground slam: his own cut, the floor caves in out to his reach, cracks and slabs at every enemy, two aftershocks', async () => {
  const { slamBox, SLAM_TIME: T } = await import('../js/game/fx/slam.js'), { posing } = await import('../js/game/render.js'), [w, h, ox, oy] = slamBox(95);
  const run = (part, t, o = {}) => { const f = createFrame(w, h), fx = createFx(MODS[USES[part === 'back' ? 'slamBack' : 'slamFront'].effect], { x: ox, y: oy, r: 95, face: -1, part, ...o }); for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 200) px.push([i % w - ox, Math.floor(i / w) - oy]); return px; };
  const near = (px, x, y) => px.filter(([a, b]) => Math.abs(a - x) < 22 && b > y - 16 && b < y + 14).length;
  const foes = () => [{ id: 1, x: 60, y: 20, h: 45 }], left = px => px.filter(([x]) => x < 0).length;
  const cut = run('front', 0.04, { foes }), cutR = run('front', 0.04, { foes, face: 1 }); assert.ok(left(cut) > cut.length * 0.75 && left(cutR) < cutR.length * 0.25, 'his cut falls on the side he faces');
  const floor = run('back', 0.8, { foes }); assert.ok(near(floor, 60, 20) > 250, 'the floor bursts open under the enemy');
  assert.ok(new Set(floor.filter(([x, y]) => Math.hypot(x, y) > 90).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size >= 20, 'the hole reaches as far as he does, all round');
  const broken = px => px.filter(([x, y]) => Math.hypot(x, y) < 88).length; assert.ok(broken(run('back', 0.8, { foes, crit: true })) > broken(floor) * 1.25, 'a crit breaks more of the floor; his reach stays the same'); assert.ok(run('back', 0.8).length > 800, 'with nobody in reach it still breaks all round him');
  assert.ok(T.shocks.length === 2 && T.shocks.every(b => b < T.drop), 'the aftershocks come before it settles');
  for (const part of ['back', 'front']) assert.ok(run(part, T.end - 0.03, { foes }).length < 150, 'nothing is cut off at its end');
  assert.ok(posing({ pose: 'slam', at: 0.6 }) && !posing({ pose: 'slam', at: 1.3 }) && !posing({ at: 0.6 }) && !posing(undefined), 'attacks do not break his pose while the ground settles');
});

test('Dec 21: the Warrior\'s forms play their ultimates: the Berserker\'s roar shoves every enemy, the Sentinel\'s seam runs to the stone', async () => {
  const F = await import('../js/game/fx/forms-ult.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const near = (px, x, y, r = 12) => px.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length, red = px => px.filter(q => (q[2] & 255) > 2 * ((q[2] >>> 16) & 255) + 30).length;
  /* the Berserker: a spike of his roar to each enemy, and it is shoved; downward ones start below him, so he stays seen */
  const foes = [{ x: -80, y: -30, h: 40 }, { x: 70, y: 20, h: 40 }], fb = F.frenzyBox(110), roar = t => run('frenzyFront', t, { R: 110, foes: () => foes, face: -1, part: 'front' }, fb);
  const r0 = roar(0.1), r1 = roar(F.FRENZY_TIME.roar + 0.16);
  assert.ok(near(r0, 0, -38, 60) > 150 && r0.every(([x, y]) => Math.hypot(x, y + 38) < 90), 'first his rage is drawn in to his chest');
  for (const e of foes) assert.ok(near(r1, e.x, e.y, 16) > 40, 'the roar reaches the enemy at ' + e.x);
  assert.ok(red(r1) > r1.length * 0.5, 'in blood red');
  assert.ok(near(r1, 0, -30, 9) < near(r1, 0, -75, 9) + 60, 'his body is not buried under it');
  assert.ok(roar(F.FRENZY_TIME.end - 0.03).length < 200, 'and it is over, not cut off');
  assert.ok(run('frenzyFace', 0.5, { aim: { face: -1, k: 1 } }).some(q => Math.abs(q[1] + 57) < 2 && (q[2] & 255) > 180), 'while it lasts his eyes burn');
  /* the Sentinel: the seam from his planted sword to the stone, lit as long as the barricade holds */
  const to = [90, 14], sb = F.spanBox([to, F.plantSpot(1)], 40, 60), seam = (t, hold = 1) => run('plantBack', t, { to, hold, face: 1, part: 'back' }, sb), mid = [(to[0] + F.plantSpot(1)[0]) / 2, (to[1] + F.plantSpot(1)[1]) / 2];
  assert.ok(near(seam(0.03), ...mid) === 0 && near(seam(0.5), ...mid) > 30 && near(seam(1.6, 2), ...mid) > 30, 'it runs out after the blow and holds while the barricade does');
  assert.ok(near(seam(1.6), ...mid) === 0, 'then it shuts');
  /* the poses: his own drawings, held while it plays; attacks don't break them */
  assert.ok(posing({ pose: 'frenzy' }) && posing({ pose: 'rally', at: 0.9 }) && !posing({ pose: 'rally', at: 1.1 }), 'a pose lasts its length');
  assert.ok(posing({ pose: 'barricade', hold: 3, at: 2.5 }) && !posing({ pose: 'barricade', hold: 1, at: 1.2 }), 'the Sentinel holds his as long as his barricade stands');
  assert.equal(LOOK.frenzy, 'quick'); assert.equal(LOOK.rally, 'quick');
});

test('Dec 21: a critical hit is told apart at a glance: one rule, at least 1.5 times as big, more particles', async () => {
  const { CRIT_BIG, CRIT_MORE } = await import('../js/game/fx/crit-look.js'), fs = await import('node:fs');
  assert.ok(CRIT_BIG > 1.5 && CRIT_MORE >= 2, 'bigger than 1.5 and at least twice the particles');
  const dir = new URL('../js/game/fx/', import.meta.url), users = fs.readdirSync(dir).filter(f => /CRIT_(BIG|MORE)/.test(fs.readFileSync(new URL(f, dir), 'utf8')) && f !== 'crit-look.js');
  for (const f of ['holy.js', 'impact.js', 'roots.js', 'mages.js', 'mages-ult.js']) assert.match(fs.readFileSync(new URL(f, dir), 'utf8'), /CRIT_(BIG|MORE)/, f + ': the ultimates\' crits too (the sword, the craters, the roots, the fire wave, the Fusion orb)');
  assert.ok(users.length >= 30, 'the heroes\' effects use it (' + users.length + ' files)');
  const run = (crit, t) => { const m = MODS[USES.crit.effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, dir: [1, 0] });
    for (let u = 0; u < t; u += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0; for (const c of f.color) if (c >>> 24 > 60) n++; return n; };
  assert.ok(run(true, 0.14) > 60, 'the star on the enemy is big and throws many streaks');
});

test('Dec 21: the Archangel, Gospel and Infernalist act out their ultimates; the favourites keep theirs', async () => {
  const { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js'), fs = await import('node:fs');
  assert.ok(['judgement', 'conversion', 'infernal'].every(u => posing({ pose: u, at: 0.5 }) && LOOK[u] === 'quick'), 'their own drawings, no column or call from the sky');
  assert.equal(LOOK.crescendo, 'swell', 'the favourites are untouched (the Incantation keeps her swell)');
  const art = fs.readFileSync(new URL('../js/game/kit-art.js', import.meta.url), 'utf8');
  assert.match(art, /judgement\(ctx, z\) \{\s*if \(hidden\(z\)\) return;/, 'the sword waits for her light');
});

test('Dec 21: the Shaman\'s family acts out their ultimates with their own drawings; no column', async () => {
  const { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  assert.ok(['tornado', 'flies', 'surge', 'tectonic'].every(u => posing({ pose: u, at: 0.5 })) && !posing({ pose: 'tectonic', at: 0.95 }), 'their poses play their own drawings');
  assert.ok(['tornado', 'flies', 'surge', 'tectonic'].every(u => LOOK[u] === 'quick'), 'their staffs and hammer are the show');
  assert.ok(MODS['game/upheaval'], 'the heave is there');
});

test('Dec 21: the Paladin\'s family acts out their ultimates: the hammer slammed down, holy fire running out from it', async () => {
  const K = await import('../js/game/fx/paladins-ult.js'), H = await import('../js/game/hide.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const o = { face: -1, R: 70 }, [hx, hy] = K.hammerOf(-1), far = px => px.filter(([x, y]) => Math.hypot(x - hx, (y - hy) / 0.55) > 45).length;
  assert.ok(far(run('seams', K.SLAM_AT - 0.03, o)) < 5, 'nothing runs out before the hammer lands');
  assert.ok(far(run('seams', K.SLAM_AT + K.SEAM_RUN, o)) > 60, 'then seams of holy fire run out from it');
  assert.ok(run('seams', 1.15, o).length < 40, 'and they cool and are gone');
  const z = {}; H.hideUntil.set(z, performance.now() / 1000 + 10); assert.ok(H.hidden(z) && !H.hidden({}), 'the burning ground waits for the hammer');
  assert.ok(posing({ pose: 'consecration', at: 0.9 }) && !posing({ pose: 'consecration', at: 1.05 }) && ['heresy', 'purge', 'spear'].every(u => posing({ pose: u, at: 0.3 })), 'their poses play their own drawings');
  assert.ok(['consecration', 'heresy', 'purge', 'spear'].every(u => LOOK[u] === 'quick'), 'no column, no burst: their weapons are the show');
});

test('Dec 21: the Druid\'s family acts out their ultimates: his staff, the roots racing out, the stream to the wolf and the moon', async () => {
  const D = await import('../js/game/fx/druids-ult.js'), M = await import('../js/game/fx/mages-ult.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const near = (px, x, y, r = 12) => px.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
  const o = { from: [20, -40], to: [150, -20], tint: 'amber', up: 0.25 };
  assert.ok(!USES.link || USES.link.effect !== 'game/link', 'the stream is not named after the Witch Doctor\'s link ailment (its effect would play on every linked enemy)');
  assert.ok(near(run('stream', D.LINK_TIME.wait - 0.02, o), 150, -20, 16) === 0 && near(run('stream', D.LINK_TIME.wait - 0.02, o), 20, -40, 16) > 5, 'first it gathers at his staff, nothing at the wolf');
  assert.ok(near(run('stream', D.LINK_TIME.wait + D.LINK_TIME.run + 0.05, o), 150, -20, 18) > 10, 'then the stream reaches it');
  assert.ok(run('stream', 0.98, o).length < 30, 'and it is over');
  const green = run('rime', M.RIME_TIME * 0.6, { face: 1, tint: 'leaf', ult: 'roots' }).filter(q => ((q[2] >> 8) & 255) > (q[2] & 255) + 30 && ((q[2] >> 8) & 255) > ((q[2] >> 16) & 255) + 30).length;
  assert.ok(green > 10, 'the Druid\'s gather is green');
  assert.ok(D.ROOTS_AT > M.RIME_TIME, 'his roots catch them after the gather');
  assert.ok(['roots', 'spikes', 'enrage', 'moonfall'].every(u => posing({ pose: u, at: 0.5 })), 'their poses play their own drawings');
  assert.ok(['roots', 'spikes', 'enrage'].every(u => LOOK[u] === 'quick'), 'his staff is the show');
});

test('Dec 21: the Rogue\'s family acts out their ultimates: her throws, the shadows coming home, the bottles', async () => {
  const R = await import('../js/game/fx/rogues-ult.js'), H = await import('../js/game/fx/hunters-ult.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const near = (px, x, y, r = 12) => px.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
  const o = { from: [[-150, 20], [100, -10]], chest: [0, -40] };
  assert.ok(near(run('shadesReturn', R.RETURN_TIME.wait - 0.05, o), 0, -40, 14) < 10, 'nothing comes home before the clones are done');
  const t1 = R.returnLands(Math.hypot(100, 30));
  assert.ok(run('shadesReturn', t1 - 0.1, o).filter(([x, y]) => x > 10 && x < 90).length > 15, 'then their shadows stream back into her');
  assert.ok(run('shadesReturn', 1.55, o).length < 40, 'and it is over');
  const b = { from: [20, -48], shots: [{ to: [-120, 10], at: 0 }], tint: 'amber', arc: 0.5, bottle: true };
  assert.ok(run('loose', H.LOOSE_FLY * 0.5, b).some(([x, y]) => x < -30 && y < -80), 'the Alchemist\'s bottle is lobbed high');
  assert.ok(run('flick', 0.1, { at: [24, -48] }).length > 5 && run('flick', 0.44, { at: [24, -48] }).length < 10, 'a glint at her hand, quickly gone');
  assert.ok(posing({ pose: 'fan', at: 1.45 }) && !posing({ pose: 'fan', at: 1.55 }) && posing({ pose: 'oil', at: 0.6 }) && posing({ pose: 'poisonflask' }), 'their poses play their own drawings');
  assert.equal(LOOK.fan, 'quick', 'no column from the sky for her knives');
});

test('Dec 21: the Mage\'s family acts out their ultimates: the power gathers into the staff and leaves from it', async () => {
  const M = await import('../js/game/fx/mages-ult.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const near = (px, x, y, r = 12) => px.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
  const [sx, sy] = M.staffOf('fusionorb', 1);
  const fuse = run('fuse', M.FUSE_TIME * 0.6, { face: 1 }), reds = fuse.filter(q => (q[2] & 255) > 200 && ((q[2] >> 16) & 255) < 120).length, blues = fuse.filter(q => ((q[2] >> 16) & 255) > 200 && (q[2] & 255) < 160).length;
  assert.ok(near(fuse, sx, sy, 40) > 30 && reds > 3 && blues > 3, 'fire, frost and lightning spiral into the crystal');
  assert.ok(run('fuse', 0.68, { face: 1 }).length < 30, 'and it is over');
  const foes = [{ x: -60, y: -10 }, { x: 150, y: 30 }], o = { face: -1, foes }, [px, py] = M.staffOf('inferno', -1);
  assert.ok(near(run('pyre', M.PYRE_TIME.flare - 0.05, o), 150, 30, 14) === 0, 'nothing reaches an enemy before the staff flares');
  const far = M.pyreLands(Math.hypot(150 - px, 30 - py));
  assert.ok(far > M.PYRE_TIME.flare && near(run('pyre', far - 0.02, o), 150, 30, 16) > 10, 'then a stream of fire reaches each, the far one later');
  assert.ok(run('pyre', 1.95, o).length < 40, 'and it is over');
  const rime = run('rime', M.RIME_TIME + 0.1, { face: 1 }); assert.ok(rime.some(([x, y]) => y > -6), 'the frost runs down the staff to the floor');
  assert.ok(posing({ pose: 'inferno', at: 1 }) && !posing({ pose: 'inferno', at: 1.2 }) && posing({ pose: 'fusionorb', at: 0.5 }) && posing({ pose: 'storm' }) && posing({ pose: 'blizzard' }), 'their poses play their own drawings');
  assert.ok(['fusionorb', 'inferno', 'blizzard'].every(u => LOOK[u] === 'quick'), 'the staff is the show: no column, no burst at the chest');
});

test('Dec 21: the Hunter\'s family acts out their ultimates: arrows loosed on arcs to the ring and the traps, the Boomerang thrown', async () => {
  const H = await import('../js/game/fx/hunters-ult.js'), { posing } = await import('../js/game/render.js'), { LOOK } = await import('../js/game/fx/ult-cast.js');
  const run = (key, t, o = {}) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const near = (px, x, y, r = 12) => px.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
  const shots = [{ to: [-120, 10], at: 0.1 }, { to: [80, 20], at: 0.3 }], o = { from: H.bowOf(1), shots, tint: 'venom', arc: 0.45 };
  assert.ok(run('loose', 0.1 + H.LOOSE_FLY * 0.5, o).filter(([x, y]) => x < 0 && y < -70).length > 20, 'the first arrow is on its way, high on its arc');
  assert.ok(near(run('loose', 0.1 + H.LOOSE_FLY + 0.03, o), -120, 10, 16) > 20 && near(run('loose', 0.1 + H.LOOSE_FLY + 0.03, o), 80, 20, 16) === 0, 'it lands, the second not yet');
  assert.ok(near(run('loose', 0.3 + H.LOOSE_FLY + 0.03, o), 80, 20, 16) > 20, 'then the second');
  assert.ok(run('loose', 1.55, o).length < 60, 'and it is over');
  const th = run('throwOrbit', 0.4, { R: 90, face: -1, lead: Math.PI / 2 }); assert.ok(th.length > 100 && th.some(([x, y]) => Math.hypot(x, y + 12) > 70), 'the throw sweeps out to the circle her blade flies on');
  assert.ok(posing({ pose: 'traps', at: 0.7 }) && !posing({ pose: 'traps', at: 0.85 }) && posing({ pose: 'piercing', at: 0.3 }) && posing({ pose: 'orbit' }), 'their poses play their own drawings');
  assert.equal(LOOK.piercing, 'quick', 'no column from the sky for an archer');
});

test('Dec 20: Gospel, the Archangel, the Infernalist: a song, an arrow, hellfire left on the enemy; reaches as solid bands', () => {
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length), dirs = (px, r) => new Set(px.filter(([x, y]) => Math.hypot(x, y) > r).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size;
  for (const [key, o] of [['songMark', { h: 80 }], ['lightStuck', { h: 80, dir: [1, 0.5] }], ['infernoWrap', { h: 80, small: true, hell: true }]]) {
    const a = run(key, 0.5, o).length, b = run(key, 0.5, { ...o, crit: true }).length; assert.ok(a > 200 && b > a * 1.2, key + ': there, and bigger on a crit (' + a + ', ' + b + ')');
    assert.ok(USES[key].rides, key + ' stays on the enemy as it walks'); assert.ok(run(key, MODS[USES[key].effect].meta.duration - 0.02, o).length < a * 0.1, key + ': gone by its end, not cut off');
  }
  const gold = mean(run('songMark', 0.5)), hell = mean(run('infernoWrap', 0.4, { small: true, hell: true })), fire = mean(run('infernoWrap', 0.4, { small: true }));
  assert.ok(gold[0] > gold[2] * 1.4 && gold[1] > gold[2] * 1.2, 'a golden song'); assert.ok(hell[1] / hell[0] < fire[1] / fire[0], 'hellfire is redder than the Fire Mage\'s');
  const shot = { aim: { a: 0, vx: 300, vy: 0 } }; for (const [key, o] of [['holyArrow', shot], ['holyMote', { aim: { ...shot.aim, notes: true } }]]) { const a = run(key, 0.3, o), b = run(key, 0.3, { aim: { ...o.aim, crit: true } }); assert.ok(a.filter(q => q[0] < -30).length > 40, key + ': a tail the eye can follow'); assert.ok(b.length > a.length * 1.15, key + ': bigger on a crit'); }
  const ring = [320, 320, 160, 160]; assert.ok(run('fireRing', 0.3, { R: 120, hell: true }, ring).length > run('fireRing', 0.3, { R: 120 }, ring).length * 1.3, 'the Infernal\'s wave is thicker'); assert.ok(dirs(run('fireRing', 0.3, { R: 120, hell: true }, ring), 108) >= 24, 'all round its reach');
  assert.ok(dirs(run('holySword', 0.5, { r: 80 }, [300, 400, 150, 280]), 76) >= 24, 'Judgement: all round its reach');
  const soul = run('spiritLight', 1, { aim: { h: 90, vx: 0, vy: 0 } }).filter(q => q[1] < -88 && q[1] > -110); assert.ok(soul.length > 100, 'a converted soul keeps its halo');
});

test('Dec 20: the Shaman family: a skull and stones left on the enemy, thick links, solid waves to their whole reach', () => {
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length), dirs = (px, r) => new Set(px.filter(([x, y]) => Math.hypot(x, y) > r).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size;
  for (const key of ['hexSkull', 'stoneGrip']) {
    const a = run(key, 0.5, { h: 80 }).length, b = run(key, 0.5, { h: 80, crit: true }).length; assert.ok(a > 200 && b > a * 1.2, key + ': there, and bigger on a crit (' + a + ', ' + b + ')');
    assert.ok(USES[key].rides, key + ' stays on the enemy as it walks'); assert.ok(run(key, MODS[USES[key].effect].meta.duration - 0.02, { h: 80 }).length < a * 0.1, key + ': gone by its end, not cut off');
  }
  assert.ok(Math.min(...run('stoneGrip', 0.5, { h: 80 }).map(q => q[1])) > -10, 'the stones hold the legs and leave the body in sight'); assert.equal(run('stoneGrip', 0.3, { h: 80, wait: 0.5 }).length, 0, 'they come when the wave arrives');
  const hex = mean(run('hexSkull', 0.5, { h: 80 })), blue = mean(run('jolt', 0.3, { stay: true })); assert.ok(hex[1] > hex[0] * 1.15 && hex[1] > hex[2] * 1.1, 'green fire'); assert.ok(blue[2] > blue[0] * 1.3, 'blue current');
  const link = run('voodooLink', 0.6, { aim: { left: 3, list: [{ x: 0, y: 0, h: 80 }, { x: 120, y: 0, h: 80 }] } }).filter(q => q[0] > 45 && q[0] < 75); assert.ok(link.length > 30 * 4, 'a thick cord between two linked enemies (' + link.length + ')');
  assert.ok(dirs(run('frostBreath', 0.25, { R: 140 }), 125) >= 24, 'the frost ring: all round its reach');
  const twist = run('tornadoGround', 0.6, { aim: { part: 'ground', R: 110, left: 3 } }); assert.ok(twist.filter(([x, y]) => { const d = Math.hypot(x, y); return d > 101 && d < 111; }).length > 900, 'thick wind round the tornado');
});

test('Dec 20: the Paladin family: a sun, black fire and a spear left on the enemy, golden waves to their whole reach', () => {
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length), dirs = (px, r) => new Set(px.filter(([x, y]) => Math.hypot(x, y) > r).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size;
  for (const [key, o] of [['sunBrand', { h: 80 }], ['blackFire', { h: 80 }], ['spearStuck', { h: 80, dir: [-1, 0] }]]) {
    const a = run(key, 0.5, o).length, b = run(key, 0.5, { ...o, crit: true }).length; assert.ok(a > 200 && b > a * 1.2, key + ': there, and bigger on a crit (' + a + ', ' + b + ')');
    assert.ok(USES[key].rides, key + ' stays on the enemy as it walks'); assert.ok(run(key, MODS[USES[key].effect].meta.duration - 0.02, o).length < a * 0.1, key + ': gone by its end, not cut off');
  }
  const sun = mean(run('sunBrand', 0.5)), dark = mean(run('blackFire', 0.5, { h: 80 })); assert.ok(sun[0] > sun[2] * 1.5 && sun[1] > sun[2] * 1.3, 'a golden sun'); assert.ok(dark[0] > dark[1] * 1.8 && dark[0] > dark[2] * 1.8, 'crimson fire');
  const purge = run('purgeWindow', 0.6, { part: 'floor', R: 100, foes: [] }); assert.ok(dirs(purge, 88) >= 24, 'Purge: all round its reach');
  const big = [400, 400, 200, 200], wave = run('fireWave', 0.5, { R: 300, speed: 300, big: true, dark: true }, big), c = mean(wave); assert.ok(wave.length > 6000 && c[0] > c[1] * 1.5 && c[0] > c[2] * 1.5, 'Heresy: a thick dark red wave');
  assert.equal(run('heresy', 0.3, { delay: 0.5 }).length, 0, 'a hero waits for the wave'); assert.ok(run('heresy', 0.9, { delay: 0.5 }).length > 300, 'then burns');
});

test('Dec 20: the Mage family: marks left on the enemy, bigger crits, and waves and rings out to their whole reach', async () => {
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length), dirs = (px, r) => new Set(px.filter(([x, y]) => Math.hypot(x, y) > r).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size;
  const bigger = (key, t, o, k) => { const a = run(key, t, o).length, b = run(key, t, { ...o, crit: true }).length; assert.ok(a > 60 && b > a * k, key + ': there, and bigger on a crit (' + a + ', ' + b + ')'); };
  bigger('tripleMark', 0.5, { h: 80 }, 1.3); bigger('iceCrust', 0.5, { h: 80 }, 1.3); bigger('infernoWrap', 0.5, { h: 80, small: true }, 1.2); bigger('jolt', 0.6, { stay: true, tint: '#ffd84a' }, 1.05); bigger('strike', 0.18, {}, 1.2); bigger('fireRing', 0.3, { R: 70 }, 1.15);
  assert.ok(run('jolt', 0.6, { stay: true }).length > run('jolt', 0.6, {}).length, 'the Lightning Mage\'s current stays on the enemy');
  const ice = mean(run('iceCrust', 0.5, { h: 80 })), fire = mean(run('infernoWrap', 0.5, { h: 80 })); assert.ok(ice[2] > ice[0] * 1.15, 'blue ice'); assert.ok(fire[0] > fire[2] * 1.8, 'orange flame');
  assert.ok(Math.min(...run('infernoWrap', 0.6, { h: 100 }).map(q => q[1])) < -80, 'the Inferno as tall as the enemy');
  for (const [key, t, o] of [['fireRing', 0.3, { R: 70 }], ['fusionBlast', 0.4, { R: 90 }]]) { const px = run(key, t, o, [300, 300, 150, 150]); assert.ok(dirs(px, o.R - 12) >= 24, key + ': all round its reach'); }
  const wave = run('frostNova', 0.5, { R: 300, speed: 400, wait: 0.2 }, [400, 400, 200, 200]).filter(([x, y]) => { const d = Math.hypot(x, y); return d > 95 && d < 135; }); assert.ok(wave.length > 6000, 'a thick wave of frost (' + wave.length + ')');
});

test('Dec 19: the Druid family: vines, fangs and a crescent left on the enemy, thorns and roots to their whole reach', async () => {
  const { reachBox } = await import('../js/game/fx/warriors.js'), { runBox } = await import('../js/game/fx/druids.js');
  const run = (key, t, o = {}, box = null) => { const m = MODS[USES[key].effect], [w, h] = box || m.meta.size, [ox, oy] = box ? box.slice(2) : m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o });
    for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) px.push([i % w - ox, Math.floor(i / w) - oy, f.color[i]]); return px; };
  const reach = px => px.reduce((m, [x, y]) => Math.max(m, Math.hypot(x, y)), 0), mean = px => [0, 8, 16].map(b => px.reduce((n, q) => n + (q[2] >>> b & 255), 0) / px.length);
  const dirs = (px, r) => new Set(px.filter(([x, y]) => Math.hypot(x, y) > r).map(([x, y]) => Math.floor(Math.atan2(y, x) * 4))).size;
  const bigger = (key, t, o, k) => { const a = run(key, t, o).length, b = run(key, t, { ...o, crit: true }).length; assert.ok(a > 60 && b > a * k, key + ': there, and bigger on a crit (' + a + ', ' + b + ')'); };
  bigger('vineWrap', 0.5, { h: 80 }, 1.2); bigger('jaws', 0.12, { dir: [1, 0] }, 1.3); bigger('moonMark', 0.5, {}, 1.4); bigger('thornStab', 0.2, {}, 1.2); bigger('thornErupt', 0.5, { r: 44 }, 1.1);
  const [vine, jaw, moon] = [['vineWrap', 0.5], ['scar', 0.4], ['moonMark', 0.5]].map(([k, t]) => mean(run(k, t, { h: 80, a: 1.1, len: 34, tint: 'amber' })));
  assert.ok(vine[1] > vine[0] * 1.2 && vine[1] > vine[2] * 1.5, 'green vines'); assert.ok(jaw[0] > jaw[2] * 1.4, 'amber wounds'); assert.ok(moon[2] > moon[0] * 1.15, 'a blue moon');
  assert.ok(run('thornErupt', 0.6, { r: 44 }).some(q => q[1] < -100), 'the great thorns stand tall');
  const trail = run('rootRun', 0.15, { a: 0, len: 150 }, runBox(0, 150)); assert.ok(Math.min(...trail.map(q => q[0])) < -130 && trail.every(q => q[0] < 40), 'from her to the patch');
  for (const o of [{ tint: 'leaf', marks: 'leaf' }, { tint: 'amber', marks: false, torn: true }, { tint: 'moon', marks: false }]) { const px = run('ultReach', 0.8, { R: 120, ...o }, reachBox(120)); assert.ok(dirs(px, 106) >= 24, o.tint + ': its rim all round at the reach'); assert.equal(run('ultReach', 1.55, { R: 120, ...o }, reachBox(120)).length, 0, 'and goes'); }
  const R = 132, m = MODS[USES.rageRing.effect], [w, h] = m.meta.size, f = createFrame(w, h), fx = createFx(m, { x: w / 2, y: h / 2, aim: { R, left: 3 } }); for (let i = 0; i < 40; i++) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back');
  const rim = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 > 60) rim.push([i % w - w / 2, Math.floor(i / w) - h / 2]); assert.ok(dirs(rim, R - 18) >= 24 && Math.abs(reach(rim) - R) < 20, 'the ground the enraged wolf can bite');
});

test('the Totemist (Dec 21): the cold totem has its own jet, the marks left on enemies are as quick as the lightning\'s crackle, the surges share one shape', async () => {
  const { readFileSync } = await import('node:fs');
  for (const k of ['totemNova', 'totemScorch', 'totemRime']) assert.ok(USES[k] && MODS[USES[k].effect], k);
  for (const k of ['game/totem-scorch', 'game/totem-rime']) assert.ok(MODS[k].meta.duration <= MODS['game/jolt'].meta.duration * 0.7, k + ' quick');
  const cues = readFileSync('js/game/shaman-fx.js', 'utf8');
  assert.match(cues, /playOn\('totemNova'/);   /* Dec 21: the cold totem is a circle again */
  assert.match(cues, /\['totemBreath', \{/);   /* Dec 21: the frost ultimate is the totem breath */
  for (const k of ['surgeGround', 'surgeBurst', 'totemBreath', 'totemNova']) assert.ok(USES[k].cache, k + ' is drawn once and kept');   /* Dec 21, speed */
  assert.match(cues, /prewarm\(k, o\)/);   /* drawn ahead when a totem is planted */
  assert.ok(USES.totemBreath && MODS[USES.totemBreath.effect]);
  assert.doesNotMatch(cues, /frostBreath|markOn\('infernoWrap'|markOn\('iceCrust'/);
  for (const kind of ['flame', 'frost']) { assert.ok(inked(MODS['game/surge'], { kind, R: 120, n: 1 }, 0.3).n > 200, kind + ' surge draws'); }
});

test('the effects studio (Dec 21) stands apart from the game: it reads only the effects, not the match or the account', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('js/studio/fx-studio.js', 'utf8'), page = readFileSync('studio.html', 'utf8');
  assert.match(page, /js\/studio\/fx-studio\.js/);
  const imports = [...src.matchAll(/from '([^']+)'/g)].map(m => m[1]);
  assert.ok(imports.length && imports.every(i => /pixelfx|picture|pixels|game\/fx\//.test(i)), imports.join(' '));
  assert.ok(!/supabase|config\.js|game\.js|engine\//.test(src));
});

/* CLOUD-TASKS (Dec 21 night): the effects brought up to his picks, one per task */
const inkAt = (mod, o, times) => { const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), fx = createFx(mod, { x: ox, y: oy, ...o }); let age = 0; return times.map(t => { while (age < t - 1e-9) { const s = Math.min(1 / 60, t - age); fx.update(s); age += s; } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i] || f.light[i]) n++; return n; }); };
const differ = (mod, a, b, t) => { const pic = o => { const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, f = createFrame(w, h), fx = createFx(mod, { x: ox, y: oy, ...o }); for (let age = 0; age < t - 1e-9; age += 1 / 60) fx.update(Math.min(1 / 60, t - age)); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); return f.color; }; const A = pic(a), B = pic(b); let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return n; };
test('an ultimate\'s reach is no plain hoop: a lit floor, a crisp rim held at the reach, and the hero\'s symbol riding it', () => {
  const mod = MODS[USES.ultReach.effect];
  for (const tint of ['royal', 'moon', 'blood', 'leaf']) {
    const [bare] = inkAt(mod, { R: 150, tint, marks: false }, [0.8]);
    assert.ok(differ(mod, { R: 150, tint, marks: false }, { R: 150, tint }, 0.8) > 150, tint + ': its symbols ride the rim');
    assert.ok(bare > Math.PI * 140 * 140 * 0.8, tint + ': the floor inside is lit, held after the band has run out');
  }
  const [late] = inkAt(mod, { R: 150 }, [1.5]); assert.equal(late, 0, 'then it is gone');
});
test('the ultimates\' stream is fluid: it sways as it flies, and every tint the game uses carries its own symbol', async () => {
  const { TOKEN } = await import('../js/game/fx/druids-ult.js'), src = (await import('node:fs')).readFileSync('js/game/game.js', 'utf8');
  const tints = new Set([...src.matchAll(/streamTo\(hero, '\w+', .*, '(\w+)'\)/g)].map(m => m[1]).concat(['amber', 'moon']));
  assert.ok(tints.size >= 6); for (const tn of tints) assert.ok(TOKEN[tn], tn + ' has a symbol');
  const mod = MODS[USES.stream.effect], o = { from: [-90, -60], to: [110, 0], tint: 'gold' };
  assert.ok(differ(mod, { ...o, seed: 1 }, { ...o, seed: 2 }, 0.33) > 40, 'two streams bend their own way');
  const [mid, end] = inkAt(mod, o, [0.33, 1]); assert.ok(mid > 300); assert.ok(end < mid / 10, 'only a few flecks left as it ends');
});
/* Dec 22, Alin's own version (fx/rally-banner.js) */
test('the Rally: the banner drops from the sky and sticks; the gust is a true circle out to his reach; heroes flash nearest first; at the end the banner goes from the top down', async () => {
  const B = await import('../js/game/fx/rally-banner.js');
  const piece = (use, box, o) => { const m = MODS[USES[use].effect], [w, h, ox, oy] = box, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o }); let at = 0;
    return t => { for (; at < t - 1e-6; at += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); const px = []; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24) px.push([i % w - ox, Math.floor(i / w) - oy]); return px; }; };
  const top = px => Math.min(...px.map(q => q[1])), pole = px => px.filter(([x, y]) => Math.abs(x - 46) < 3 && y < B.HERO_Y && y > -140).length;
  /* the banner */
  const box = B.bannerBox(false), ban = piece('rallyBanner', box, { part: 'banner', life: 5 });
  assert.ok(pole(ban(B.FALL - 0.02)) < 20, 'nothing beside him before it falls, only light gathering where it will land'); const up = ban(5 - 1.4); assert.ok(pole(up) > 300 && top(up) < -140, 'then it stands there');
  const [a, b] = [5.15, 5.4].map(t => ban(t).filter(([x, y]) => Math.abs(x - 46) < 3)), foot = px => px.filter(q => q[1] > 10).length;
  assert.ok(pole(a) < pole(up) && pole(b) < pole(a) && foot(a) >= 40 && foot(b) > 20, 'it goes from the top down, the foot of the pole last');
  assert.ok(ban(B.bannerEnd(5) - 0.02).length < 10, 'and is over before its picture ends');
  const mir = piece('rallyBanner', B.bannerBox(true), { part: 'banner', life: 5, flip: true })(2); assert.ok(mir.filter(([x]) => x < -30).length > mir.length * 0.9, 'on his other side when he faces right');
  let gone = false; const cut = piece('rallyBanner', box, { part: 'banner', life: 5, over: () => gone }); cut(2); gone = true; assert.ok(pole(cut(2.7)) < pole(up) * 0.15, 'cast again: the old one goes at once, only its bits still flying');
  /* one light: the cloth, the sparks and the light in the heroes share their steps (Dec 22: "doesn't match the style of the other things") */
  const shades = (key, bx, o, t) => { const m = MODS[USES[key].effect], [w, h, ox, oy] = bx, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, ...o }), n = new Map(); for (let q = 0; q < t; q += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'front'); for (const c of f.color) if (c >>> 24 > 200) n.set(c & 0xffffff, (n.get(c & 0xffffff) || 0) + 1); return n; };
  const cloth = shades('rallyBanner', box, { part: 'banner', life: 5 }, 2), of = h => cloth.get(hex(h) & 0xffffff) || 0; assert.ok(['#1a46b0', '#2f6ee6', '#62a8ff', '#a9d8ff', '#ffffff'].filter(h => of(h) > 60).length >= 4, 'the cloth folds in flat shades of it (' + ['#1a46b0', '#2f6ee6', '#62a8ff', '#a9d8ff', '#ffffff'].map(of) + ')');
  assert.ok(B.GLASS.every((g, i) => !i || g[0] === B.GLASS[i - 1][1]) && ['#2f6ee6', '#62a8ff', '#a9d8ff'].every(c => B.GLASS.some(g => g[2] === c)), 'the light in a hero is the same light, no gaps in it');
  const spray = t => { const m = MODS[USES.rallyLit.effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy }); for (let q = 0; q < t; q += 1 / 120) fx.update(1 / 120); clearFrame(f); fx.draw(f, 'front'); return f.color.reduce((n, c, i) => c >>> 24 ? Math.min(n, Math.floor(i / w) - oy) : n, 0); };
  assert.ok(spray(0.03) > -90 && spray(0.2) < -125, 'light sprays off it as it rises, then leaps out over his head');
  /* the gust */
  const R = 200, gb = B.gustBox(R, [2000, 2000, 1000, 1000]), wind = piece('rallyGust', gb, { part: 'gust', R }), px = new Set(wind(0.3).map(q => q.join())), edge = [];
  for (let i = 0; i < 360; i++) { let d = R + 5; const c = Math.cos(i * Math.PI / 180), s = Math.sin(i * Math.PI / 180); while (d > 0 && !px.has(Math.floor(c * d) + ',' + Math.floor(B.HERO_Y + s * d))) d--; edge.push(d); }
  const mid = [...edge].sort((q, z) => q - z)[180]; assert.ok(mid > 60 && edge.filter(d => Math.abs(d - mid) <= 2).length > 340, 'its edge is round and closed (' + Math.min(...edge) + '..' + Math.max(...edge) + ')');
  const last = piece('rallyGust', gb, { part: 'gust', R })(B.RUN), far = last.reduce((m, [x, y]) => Math.max(m, Math.hypot(x, y - B.HERO_Y)), 0); assert.ok(Math.abs(far - R) < 12, 'it gets to his reach, no further (' + Math.round(far) + ')');
  assert.equal(wind(B.GUST_END + 0.02).length, 0, 'and blows itself out');
  /* it carries the banner's energy to them (Dec 23): a glowing blue front, light spilling past its edge, plain air behind an ally who took his share */
  const ally = { x: 100, y: B.HERO_Y }, air = (o, t) => { const m = MODS[USES.rallyGust.effect], [w, h, ox, oy] = gb, f = createFrame(w, h), fx = createFx(m, { x: ox, y: oy, part: 'gust', R, ...o }); for (let q = 0; q < t; q += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back');
    const sum = side => { let blue = 0, n = 0, light = 0, mixed = 0; for (let i = 0; i < f.color.length; i++) { const c = f.color[i], x = i % w - ox, y = Math.floor(i / w) - oy - B.HERO_Y; if (f.light[i] & 0xffffff && c >>> 24) mixed++; if (Math.abs(y) > 12 || x * side < 125) continue; if (c >>> 24) { blue += (c >> 16 & 255) - (c & 255); n++; } if (f.light[i] & 0xffffff) light++; } return { blue: blue / Math.max(1, n), light, mixed }; }; return [sum(-1), sum(1)]; };
  const [there, his] = air({ to: [ally] }, 0.45), [dull] = air({ to: [ally], glow: 0 }, 0.45);
  assert.ok(there.blue > 60 && his.blue < there.blue - 40, 'blue with it (' + there.blue.toFixed() + '), and gives it to the ally it passed (' + his.blue.toFixed() + ')');
  assert.ok(there.light > 100 && his.light < there.light / 4 && dull.light === 0, 'its front shines (' + there.light + '), not where he took it (' + his.light + ')');
  assert.equal(there.mixed, 0, 'no light on the see-through blue itself: that turns mint green');
  const small = B.gustBox(880, [1120, 640, 300, 200]); assert.deepEqual(small, [1120, 640, 300, 200], 'its picture is never bigger than the map');
  /* the heroes */
  assert.ok(B.hitAt(50, R) < B.hitAt(150, R) && B.hitAt(R + 1, R) === null && B.hitAt(R, R) <= B.SNAP + B.RUN, 'nearest first, nobody out of his reach');
  const lit = [0.02, 0.06, 0.12, 0.2].map(t => B.rallied(1 + t, 1).fill), end = B.rallied(1 + B.RALLIED, 1); assert.ok(lit[0].level < lit[1].level && lit[2].white && lit[3].k < 0.95 && !end.fill, 'light from the feet up, a white moment, gone: a quick flash'); assert.ok(B.rallied(0.9, 1).wait && !end.wait, 'his sparks wait for it');
  assert.ok(B.flickerOf(3) === 1 && Array.from({ length: 40 }, (_, i) => B.flickerOf(1.2 - i * 0.027)).some(k => k < 1), 'the flag flickers only near the end');
});
test('the Assassin\'s shadows flow back joined to their clones until they land, and she swells with each', () => {
  const mod = MODS[USES.shadesReturn.effect], from = [[-150, -20], [120, 10], [60, -90]];
  const [flying, home, gone] = inkAt(mod, { from }, [0.55, 0.8, 1.6]);
  assert.ok(flying > 500, 'the streams reach back to the clones while they fly');
  assert.ok(home > 200, 'she swells as they land'); assert.ok(gone < 40);
});
test('the Fire Mage\'s explosion is the flat fire ring (the Totemist\'s); the Infernalist keeps his hellfire wall', async () => {
  const { FIRE_RING, FIRE_WAVE } = await import('../js/game/fx/mages.js'), { SURGE } = await import('../js/game/fx/totems.js');
  assert.equal(USES.fireRing.effect, 'game/fire-ring'); assert.ok(USES.fireRing.cache);
  assert.equal(differ(FIRE_RING, { R: 70 }, { R: 70, kind: 'storm' }, 0.3), 0, 'always fire');
  const surge = { meta: FIRE_RING.meta, create: SURGE.create };
  assert.equal(differ(surge, { R: 70, kind: 'flame', n: 2, top: 0 }, { R: 70, kind: 'flame', n: 2, top: 0 }, 0.3), 0);
  assert.deepEqual(inkAt(FIRE_RING, { R: 70 }, [0.3]), inkAt(surge, { R: 70, kind: 'flame', n: 2, top: 0 }, [0.3]), 'the Totemist\'s fire ring');
  const hell = { meta: FIRE_RING.meta, create: FIRE_WAVE.create };
  assert.deepEqual(inkAt(FIRE_RING, { R: 70, hell: true }, [0.2, 0.4]), inkAt(hell, { R: 70, hell: true }, [0.2, 0.4]), 'hellfire: the old wall');
  const [lit] = inkAt(FIRE_RING, { R: 70 }, [0.3]); assert.ok(lit > Math.PI * 60 * 60, 'a warm tint fills it');
});
test('the Blizzard\'s frost lies flat like the totem breath: see-through shades, a dotted rim, ice bits, nothing standing up', () => {
  const src = readFileSync('js/game/fx/frost.js', 'utf8');
  assert.ok(!/crystal\(/.test(src), 'no crystals standing up out of the flat frost');
  const mod = MODS[USES.frostNova.effect], o = { R: 260, speed: 500, wait: 0.2 };
  const [run, after, gone] = inkAt(mod, o, [0.6, 0.9, 3]); assert.ok(run > 20000, 'the wave'); assert.ok(after > 300, 'ice bits left behind it'); assert.ok(gone < 50);
});
test('the enraged wolf\'s reach is no bare ring: a lit floor and claw rakes riding a crisp rim', () => {
  const mod = MODS[USES.rageRing.effect], [n] = inkAt(mod, { aim: { R: 120, left: 5 } }, [0.8]);
  assert.ok(n > Math.PI * 110 * 110, 'the floor inside is lit');
  assert.match(readFileSync('js/game/fx/druids.js', 'utf8'), /fang\(p, x, y/);
});
test('the Witch Doctor: the link between enemies is a living stream, and the swarm swells and draws in', async () => {
  const { FLIES, LINK_FX } = await import('../js/game/fx/voodoo.js');
  const spread = t => { let s = 0, n = 0; const fx = createFx({ meta: FLIES.meta, create(o) { const e = FLIES.create(o); return { ...e, draw(p) { const d = p.dot.bind(p); p.dot = (x, y, c, a) => { n++; s += Math.hypot(x, y + 22); return d(x, y, c, a); }; e.draw(p); } }; } }, { x: 190, y: 190, aim: { r: 68, a: 0 } }), f = createFrame(380, 380); for (let a = 0; a < t; a += 1 / 60) fx.update(1 / 60); fx.draw(f, 'front'); return s / n; };
  const sizes = [0.5, 1, 1.5, 2, 2.5, 3].map(spread); assert.ok(Math.max(...sizes) - Math.min(...sizes) > 6, 'it breathes: ' + sizes.map(Math.round));
  const list = [{ x: 0, y: 0, h: 40, r: 10 }, { x: 110, y: -20, h: 40, r: 10 }];
  assert.ok(differ(LINK_FX, { aim: { list, left: 4 } }, { aim: { list, left: 4 } }, 0.7) === 0);
  assert.ok(/swells and thins/.test(readFileSync('js/game/fx/voodoo.js', 'utf8')));
});

test('Dec 22: Purge as a whole scene: every enemy is stripped in turn and adds to it, it is over in time for none, one or a crowd', () => {
  const W = 560, H = 620, frames = (key, times, o) => { const m = MODS[key], f = createFrame(W, H), fx = createFx(m, { x: 280, y: 350, seed: 1, ...o }), out = []; let at = 0; for (const t of times) { for (; at < t - 1e-9; at += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0, sum = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 >= 95) { n++; sum = (sum * 31 + f.color[i] + i) >>> 0; } out.push({ n, sum }); } return out; };
  const around = (n, R) => Array.from({ length: n }, (_, i) => ({ x: Math.round(Math.cos(i * 2.4) * R * (0.25 + 0.65 * i / Math.max(1, n))), y: Math.round(Math.sin(i * 2.4) * R * (0.25 + 0.65 * i / Math.max(1, n))), h: 100 }));
  for (const key of ['game/purge-chains', 'game/purge-window']) {
    const { duration, stage, options } = MODS[key].meta;
    for (const R of [120, 200]) for (const n of [0, 1, 12]) { const foes = around(n, R), [mid, end] = frames(key, [0.6, duration - 0.03], { R, foes }); assert.ok(mid.n > 1500, `${key}: seen with ${n} enemies at ${R}`); assert.ok(end.n < 60, `${key}: over by its end with ${n} enemies at ${R} (${end.n})`); }
    assert.deepEqual(frames(key, [1], {}), frames(key, [1], {}), key + ': the same every time from the same seed');
    const o = { ...options, foes: around(12, 200) }, first = o.foes.map((_, i) => { for (let t = 0; t < duration; t += 1 / 60) { const m = stage.foeAt(t, i, o); if (m.white && t > 0.4) return t; } return null; });
    assert.ok(first.every(t => t !== null), key + ': every enemy is struck'); assert.ok(new Set(first).size >= 6, key + ': one after the other, not all at once');
    assert.ok(o.foes.every((_, i) => { const m = stage.foeAt(duration, i, o); return Math.abs(m.dx || 0) < 1 && Math.abs(m.dy || 0) < 1 && !m.white; }), key + ': they stand where they stood');
  }
  const glass = frames('game/purge-window', [0.5, 0.68, 0.98], {}).map(q => q.n); assert.ok(glass[1] > glass[0] * 1.3 && glass[2] > glass[1] * 1.2, 'the window fills with glass as they are stripped: ' + glass);
});
test('Dec 23: Purge\'s window is one glowing yellow (no red or blue panes), and its light falls on the ground beside a lit pane', () => {
  const W = 440, H = 440, look = (t, foes) => { const f = createFrame(W, H), fx = createFx(MODS['game/purge-window'], { x: 220, y: 220, seed: 1, part: 'floor', R: 200, foes }); for (let s = 0; s < t - 1e-9; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); return f; };
  const one = [{ x: 150, y: 0, h: 100 }], shone = f => { let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (Math.hypot(x - 220, y - 220) < 180 && !(f.color[i] >>> 24) && (f.light[i] & 255) > 15) n++; } return n; };
  for (const t of [0.6, 0.72, 0.86, 1.0]) for (const c of look(t, one).color) if (c >>> 24 > 200) { const r = c & 255, g = c >>> 8 & 255, b = c >>> 16 & 255; assert.ok(r >= g && g >= b && g > r * 0.68, `yellow or white, never red or blue: ${r},${g},${b} at ${t}`); }
  assert.ok(shone(look(0.86, one)) > shone(look(0.44, one)) + 6000, 'the lit panes light the ground around them');
});
test('Dec 23: Purge\'s light runs from the middle to the edge as one circle, while the shafts fall and the shields crack', async () => {
  const { judge } = await import('../js/game/fx/purge.js'), GLASS = [[255, 192, 28], [255, 208, 46], [255, 222, 80], [255, 238, 152]];
  /* how far out the yellow glass is, in each of 12 directions */
  const lit = (foes, t) => { const W = 440, f = createFrame(W, W), fx = createFx(MODS['game/purge-window'], { x: 220, y: 220, seed: 1, part: 'floor', R: 200, foes }); for (let s = 0; s < t - 1e-9; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    const out = new Array(12).fill(0); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = f.color[y * W + x]; if (GLASS.some(([r, g, b]) => (c & 0xffffff) === (b << 16 | g << 8 | r))) { const k = (Math.round(Math.atan2(y - 220, x - 220) / Math.PI * 6) + 12) % 12; out[k] = Math.max(out[k], Math.hypot(x - 220, y - 220)); } } return out; };
  for (const n of [1, 4, 16]) {
    const foes = Array.from({ length: n }, (_, i) => ({ x: 60 + i * 5, y: -20 + i * 3, h: 100 })), { foes: at } = judge(n), first = at[0], last = at[n - 1], mid = lit(foes, (first.t0 + last.split) / 2);
    assert.ok(Math.max(...lit(foes, first.t0)) < 10, 'nothing before the first shaft, ' + n); assert.ok(Math.min(...mid) > 60 && Math.max(...mid) < 130, `half-way out while they are judged, ${n}: ${mid.map(Math.round)}`);
    assert.ok(Math.max(...mid) - Math.min(...mid) < 8, 'the same in every direction, wherever the enemies stand'); assert.ok(Math.min(...lit(foes, last.split + 0.02)) > 140, 'full when the last shield breaks, ' + n);
  }
});
test('Dec 22: Purge in a match: the window on the ground, a light that rides on each enemy, the same moments for both', async () => {
  const { judge, turnOf, foeBox, liftKeys, squashKeys } = await import('../js/game/fx/purge.js');
  for (const n of [0, 1, 5, 16]) {
    const { foes, toll } = judge(n), D = MODS['game/purge-window'].meta.duration; assert.equal(foes.length, n); assert.ok(toll <= 1.15 && toll + 0.4 < D && D <= 1.6, `quick, over by about 1.5 s with ${n}: ${toll}`);   /* Alin: "it should end around 1.5" */
    assert.ok(foes.every((f, i) => f.t0 < f.land && f.land < f.split && f.split < toll && (!i || f.t0 > foes[i - 1].t0)), 'one after the other, all before the blaze');
    for (const f of foes) for (const ks of [liftKeys({ ...f, toll }), squashKeys({ ...f, toll })]) assert.ok(ks.every(([t], i) => !i || t > ks[i - 1][0]), 'its keys run forward');
  }
  assert.equal(USES.purgeWindow.layer, 'under', 'the floor lies under everyone'); assert.ok(USES.purgeLight.rides, 'the light goes with the enemy');
  /* one enemy's piece, small and large, never cut off by its frame, gone at the end; and when it dies half-way its shield goes too */
  const at = { ...judge(1).foes[0], toll: judge(1).toll }, one = (h, t, o = {}) => { const [w, H, ox, oy] = foeBox(h), f = createFrame(w, H), fx = createFx(MODS['game/purge-window'], { x: ox, y: oy, seed: 3, part: 'foe', h, times: at, ...o }); for (let s = 0; s < t - 1e-9; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
    let n = 0, edge = 0; for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 24 >= 95) { n++; const x = i % w, y = Math.floor(i / w); if (x < 1 || x > w - 2) edge++; } return { n, edge }; };
  for (const h of [70, 112, 220]) { const mid = one(h, at.split + 0.25); assert.ok(mid.n > 300, 'its armor in the light at ' + h); assert.ok(mid.edge < 4, 'not cut off at ' + h + ': ' + mid.edge); assert.ok(one(h, 2.4).n < 20, 'gone by the end'); }
  const own = turnOf(judge(5).foes[4], judge(5).toll); assert.ok(Math.abs(own.startIn + own.times.split - judge(5).foes[4].split) < 1e-9, 'its own clock keeps the same moments'); assert.ok(one(112, own.endAt, { times: own.times }).n < 260, 'only a last few sparks when it is let go');
  const died = one(112, at.split - 0.05, { alive: () => false }).n; assert.ok(died < one(112, at.split - 0.05).n * 0.2, 'no shield left hanging where it died');
  /* the glass is the only thing at the end: no crosses stamped after the blaze (Alin: "they overdo it with the crosses at the end") */
  const src = readFileSync('js/game/fx/purge.js', 'utf8') + readFileSync('js/game/fx/purge-chains.js', 'utf8'); assert.ok(!/function cross|floorCross/.test(src));
  const m = MODS['game/purge-mist'], ink = (bare, t) => { const f = createFrame(170, 210), fx = createFx(m, { x: 85, y: 170, seed: 1, aim: { h: 80, left: 5, bare } }); for (let s = 0; s < t; s += 1 / 60) fx.update(1 / 60); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); let n = 0; for (const c of f.color) if (c >>> 24 >= 200) n++; return n; };
  assert.ok(ink(true, 0.1) < ink(false, 0.1) * 0.6, 'after the ultimate the mist shows no second shield');
});

test('An effect can be given fewer pictures a second for one time (Purge at x3)', () => {
  const pictures = fps => {
    clearBoard(); playOn('purgeMace', 100, 100, 0, null, { part: 'mace', tip: [10, 0], box: [240, 180, 120, 130], ...(fps ? { fps } : {}) });
    const p = board[0], seen = new Set(); assert.ok(p, 'it plays');
    for (let i = 0; i < 30; i++) { tickBoard(1 / 60); seen.add(Math.floor(p.t * (p.fps || p.use.fps) + p.phase)); }
    clearBoard(); return [p.fps, seen.size];
  };
  const [none, all] = pictures(0), [fps, few] = pictures(10);
  assert.ok(!none && fps === 10, 'only when it is asked for');
  assert.ok(few <= 7 && all >= 14, `a third of the pictures (${few} against ${all})`);
});
