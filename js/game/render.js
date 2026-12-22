/* Canvas drawing. The world is drawn through the camera; the board is cheap enough to draw every frame, which keeps it sharp at any zoom. */
import { COLS, ROWS, T, HEROES } from '../content/data.js';
import { tintOf } from '../engine/effects.js';
import { get as sprite, tiles as tileSheet, drawSprite, heroSprite, frameOf, heroAnim, attackFrame, attackPeriod, strikeDelay, terrain, drawEnemyArt, enemyHeight, ENEMY_ANIM, upright, unsquash, at, setPicture, drawShadow } from './sprites.js';
import { project, unproject, scaleAt, setView } from './camera.js';
import { isShielded } from '../engine/enemy-abilities.js';
import { WOLF } from '../engine/behaviors.js';
import { ORBIT_SPIN, ORBIT_MORE } from '../engine/projectiles.js';
import { FUSE_TIME } from './fx/mages-ult.js';
import { hideUntil, hidden } from './hide.js';
import { TRAP, EMPOWER, FAN, OIL } from '../engine/ultimates.js';
import { dashBox } from './fx/rogues.js';
import { runBox } from './fx/druids.js';
import { SPEAR } from '../engine/kits/paladin.js';
import { TILE_EFFECTS, TILES } from '../content/shop.js';
import { MAP_EFFECTS } from '../content/map-effects.js';
import { drawEnemyFx, drawJuice, trail, pushOf, heroFlash, squashOf, raiseOf, holdOf, actOf, tinted, drawWard, hopOf, ringed } from './juice.js';
import { swayAt, tickWind, drawWind } from './wind.js';
import { GLASS, glassWave } from './fx/rally-banner.js';
import { drawBoard as drawPixelFx, standing, drawWeather, drawShot, playOn as pfxOn, SIZE, drawScale, board as fxBoard } from './pixelfx.js';
import { castColor } from './fx/ult-cast.js';
import { slashBox } from './fx/slash.js';
import { sweepBox, cutBox, cutAngle, CROSS_AFTER } from './fx/warrior.js';
import { GHOST8 } from './fx/weapons.js';
import { markedBuffs, MARKS } from './buff-marks.js';
import { PRESENCE, hasBack } from './fx/presence.js';
const cuts = new WeakMap();   /* enemy -> its last cut (the X) */
import { beamBox } from './fx/lightning.js';
import { areaBox } from './fx/impact.js';
import { calm } from '../core/prefs.js';
import { ART_PX, snapK, fitSize, scaleOf } from './pixels.js';
import { SHAMAN_ZONE, drawFlies, drawShamans } from './shaman-fx.js';
import { drawAuras, drawMinions, drawDrains, drawBombs, drawOaths, KIT_PROJ, KIT_ZONE, KIT_SKY, KIT_AIL_ICON, BUFF_COLOR } from './kit-art.js';

const MAP_W = COLS * T, MAP_H = ROWS * T;
/* Sprite sizes on the map (the art is 64 pixels a tile; the map uses T). Heroes stand on their tile, feet near its bottom. */
const HERO_S = T * 1.2, HERO_DY = -T * 0.12;
/* Enemies: drawn size, and where the figure's head starts in its image (for the health bar). */
const ENEMY_ART = { runner: { s: 44, top: 0.25 }, grunt: { s: 48, top: 0.22 }, brute: { s: 56, top: 0.12 }, boss: { s: 68, top: 0.03 } };

/* How each projectile type looks (the engine only simulates them). */
/* Which sprite a projectile uses (null: draw the shape). Arrows and bolts point where they fly. */
function boltSprite(p) {
  const d = p.owner && p.owner.def, form = d && (d.form || d.id);
  if (p.look === 'arrow') return form === 'marksman' ? 'proj_arrow_gold' : form === 'hunter' ? 'proj_arrow_toxic' : 'proj_arrow';
  if (p.look === 'dagger') return 'proj_dagger_toxic';
  if (p.look === 'flask') return p.as === 'toxic' ? 'proj_flask_toxic' : 'proj_flask_fire';
  if (p.look === 'seed') return 'proj_seed';
  if (p.look === 'dart') return 'proj_dart';
  if (p.look === 'imp') return 'proj_imp';   /* the Summoner's imps: a small red dart (fx/umbra.js) */
  if (p.look === 'fusion') return 'proj_fusion';   /* the Mage's fusion bolt: drawn as three (PROJ_DRAW.bolt) */
  const type = p.as || (d && d.damageType);
  if (type === 'holy') return 'proj_holy';
  if (type === 'shadow') return 'proj_shadow';
  return type === 'fire' ? 'proj_fireball' : type === 'cold' ? 'proj_ice_shard' : type === 'lightning' ? 'proj_spark' : 'proj_bolt_arcane';
}
/* Effect art in the new style (Pixel Lab, art/pixellab/): frames side by side, each w x h, drawn around its anchor (ax, ay)
   (a projectile's head, a swing's centre, an impact's middle), n frames. */
export const FX = {
  fx_swing: { w: 61, h: 57, n: 9, ax: 27, ay: 34 },
  fx_slash2: { w: 109, h: 55, n: 13, ax: 7, ay: 27 },
  /* the casters' hits (m: scales the size the caller asks for) */
  /* grow: these sheets show most of their shape on frame 1, so they open out from their middle first (GROW s) */
  fx_impact_lightning: { w: 70, h: 52, n: 10, ax: 28, ay: 22, grow: true },
  fx_crit: { w: 66, h: 69, n: 8, ax: 35, ay: 30 }
};
/* An impact that would pop in whole opens out from its middle over its first GROW s (Disney's timing: a quick build
   before the full shape), as a window round its anchor, so its pixels stay one size (pixels.js). */
export const GROW = 0.07;
export const growWindow = (F, u) => { const s = 0.35 + 0.65 * Math.min(1, Math.max(0, u)); return [Math.round(F.ax * (1 - s)), Math.round(F.ay * (1 - s)), Math.round(F.w * s), Math.round(F.h * s)]; };
/* Draws frame f of an FX sheet with its anchor at (x, y), k world px per art px, turned by angle a, upright on the board.
   open: how far it has opened out (growWindow; 1: whole). */
function drawFx(ctx, name, f, x, y, k, a = 0, open = 1) {
  const img = sprite(name), F = FX[name];
  if (!img || !F) return false;
  k = snapK(F.m ? k * F.m : k);   /* whole pixels of the board (pixels.js) */
  ctx.save(); ctx.translate(x, y); ctx.scale(1, unsquash()); if (a) ctx.rotate(a);
  const [sx, sy, sw, sh] = open < 1 ? growWindow(F, open) : [0, 0, F.w, F.h];
  ctx.drawImage(img, Math.min(F.n - 1, Math.max(0, f)) * F.w + sx, sy, sw, sh, (sx - F.ax) * k, (sy - F.ay) * k, sw * k, sh * k);
  ctx.restore();
  return true;
}
/* The base casters' shots (pixelfx, fx/shots.js; their Pixel Lab sheets are the reference), by the old sprite's name: the
   Mage's fusion bolt, the Priest's bolt of light, the Warlock's bolt of darkness, the Druid's whirling leaf, the crystal shard
   for any other spell bolt without a look of its own, and where each lands. */
export const SHOT_FX = { proj_fusion: 'fusionShot', proj_bolt_arcane: 'shardShot', proj_holy: 'holyMote', proj_shadow: 'darkShot', proj_imp: 'impShot', proj_seed: 'leafShot',
  proj_arrow: 'arrowShot', proj_arrow_gold: 'arrowShot', proj_arrow_toxic: 'arrowShot', proj_dart: 'dartShot', proj_dagger_toxic: 'knifeShot',
  proj_fireball: 'fireShot', proj_ice_shard: 'iceShot', proj_spark: 'zapShot', proj_flask_fire: 'flaskShot', proj_flask_toxic: 'flaskShot' };
/* each arrow's kind (fletching and light), passed to its shot and to the hit, where it sticks; each bottle's */
const ARROW_KIND = { proj_arrow: { kind: 'plain', tint: 'azure' }, proj_arrow_gold: { kind: 'gold', tint: 'gold' }, proj_arrow_toxic: { kind: 'toxic' } };
/* The Alchemist's bottles are homing bolts in the rules (they fly straight); drawn, they are lobbed: up on an arc whose
   height comes from how far it has flown against what is left to its target, so it comes down as it hits. Drawing only. */
const arcs = new WeakMap();
export function flaskArc(p, kind) {
  let a = arcs.get(p);
  if (!a) { a = { x: p.x, y: p.y, flown: 0, px: p.x, py: p.y, live: { kind, hw: 0, hmaxw: 1 } }; arcs.set(p, a); }
  a.flown += Math.hypot(p.x - a.px, p.y - a.py); a.px = p.x; a.py = p.y;
  const tg = p.target, left = tg ? Math.hypot(tg.x - p.x, tg.y - p.y) : 0, all = a.flown + left, k = all > 0 ? a.flown / all : 1;
  const top = Math.min(40, 10 + all * 0.3);   /* a longer throw goes higher */
  a.live.hw = Math.sin(Math.min(1, k) * Math.PI) * top; a.live.hmaxw = top;
  return a.live;
}
const ORB_LIVE = { scale: 1.8 }, ORB_CRIT = { scale: 1.8, crit: true }, ORB_FROM = new WeakMap(), clamp01 = x => Math.max(0, Math.min(1, x)), LANCE = { charge: 0, len: 56 }, LANCE_BIG = { charge: 0, len: 72, scale: 1.3 };
const SHOT_LIVE = { ...ARROW_KIND, proj_flask_fire: { kind: 'fire' }, proj_flask_toxic: { kind: 'toxic' }, proj_dagger_toxic: { toxic: true } };   /* the Toxicologist's: a poisoned knife (fx/knives.js) */
export const HIT_FX = { proj_fusion: 'fusionHit', proj_bolt_arcane: 'shardHit', proj_holy: 'holyFlash', proj_shadow: 'darkHit', proj_imp: 'impHit', proj_seed: 'leafHit',
  proj_fireball: 'fireHit', proj_ice_shard: 'iceHit', proj_dagger_toxic: 'poisonHit', proj_dart: 'poisonHit', proj_flask_fire: 'flaskHit', proj_flask_toxic: 'flaskHit', proj_spark: 'crackle', proj_arrow: 'windHit', proj_arrow_gold: 'windHit' };
/* Which impact plays where a bolt lands. */
const IMPACT = { proj_fusion: 'fx_impact_lightning', proj_spark: 'fx_impact_lightning' };   /* only if the pixel effects can't play */
/* Old sheets that show their whole shape on frame 1: a faint flicker first, for this many seconds. */
const FLICKER = { fx_strike: 0.05 };
export const impactOf = p => IMPACT[boltSprite(p)] || null;
/* Bolts that landed since the last frame (gone from the world while their target was still there to be hit): their impact
   plays on the target. v.bolts: the bolts in flight last frame. */
export function boltImpacts(g, v) {
  const now = new Set();
  for (const p of g.projs) if (p.type === 'bolt' && p.target) now.add(p);
  if (v.bolts) for (const p of v.bolts) if (!now.has(p) && p.owner && p.owner.def && p.owner.def.archetype) {
    const tg = p.target, k = (p.size > 5 ? 0.85 : 0.65);
    if (Math.hypot(tg.x - p.x, tg.y - p.y) >= 30) continue;
    const sp = boltSprite(p), old = IMPACT[sp], hit = HIT_FX[sp] || (old ? null : 'physHit');   /* any other: the physical hit (fx/weapons.js) */
    if (sp === 'proj_arrow_toxic') pfxOn('windHit', tg.x, tg.y, bodyLift(tg), null, { dir: [p.dx, p.dy], tint: 'venom', tail: 80, h: bodyLift(tg) * 2.6, crit: !!p.crit });   /* the Poacher's: its tail, and fumes left coiling round the enemy */
    if (sp === 'proj_seed') {   /* Dec 19: the Druid's leaf: green blades of wind torn on through the enemy, vines left round it (fx/druids.js) */
      pfxOn('windHit', tg.x, tg.y, bodyLift(tg), null, { dir: [p.dx, p.dy], tint: 'leaf', tail: p.crit ? 100 : 76, whirl: false, crit: !!p.crit });
      vinesOn(tg, !!p.crit, false);
    }
    const mage = /mage$/.test(p.owner.def.form || p.owner.def.id);   /* Dec 20: what the Mage's bolts leave on the enemy (fx/mages.js) */
    if (mage && sp === 'proj_fusion') markOn('tripleMark', tg, !!p.crit, 0.9);
    if (sp === 'proj_holy' && p.owner.def.kind === 'psalm') markOn('songMark', tg, !!p.crit, 1);   /* Gospel's (fx/saints.js) */
    if (sp === 'proj_dart') markOn('hexSkull', tg, !!p.crit, 1);   /* the Witch Doctor's (fx/shamans.js) */
    if (mage && sp === 'proj_ice_shard') markOn('iceCrust', tg, !!p.crit, 1);
    if (mage && sp === 'proj_fireball') markOn('infernoWrap', tg, !!p.crit, 1, { small: true }, bodyLift(tg) * 0.4);
    if (hit) pfxOn(hit, tg.x, tg.y, p.look === 'flask' ? 0 : bodyLift(tg), null,   /* a bottle comes down and smashes on the ground */ { dir: [p.dx, p.dy], big: k > 0.7, stick: ARROW_KIND[sp] && sp !== 'proj_arrow' ? ARROW_KIND[sp].kind : null, wind: sp === 'proj_arrow', cling: sp === 'proj_dagger_toxic', tail: sp === 'proj_dagger_toxic' ? 66 : 80, h: bodyLift(tg) * 2.6, crit: !!p.crit,   /* the Hunter's: no arrow left stuck, the wind going on through */ kind: SHOT_LIVE[sp] ? SHOT_LIVE[sp].kind : 'fire', notes: !!(p.owner && p.owner.def.kind === 'psalm'), tint: sp === 'proj_spark' ? '#b08af0' : ARROW_KIND[sp] ? ARROW_KIND[sp].tint : undefined });
    else addImpact(v.vfx, old, tg, k);
    if (p.crit && p.look !== 'imp') swordCrit();   /* any critical shot lands (rolled when made, world.js): the freeze and the shake, like a critical swing */
  }
  v.bolts = now;
  /* lobbed things that came down: Hellfire lands in flame and smoke, the poison flask smashes in a green splash */
  const lobs = new Set();
  for (const p of g.projs) if (p.type === 'flask' || (p.type === 'lob' && p.look === 'hellfire') || (p.type === 'spear' && !p.side)) lobs.add(p);
  if (v.lobs) for (const p of v.lobs) if (!lobs.has(p) && p.type === 'spear') {   /* the Crusader's great spear lands; its wave opens out to the reach round him (fx/oath.js) */
    const k = drawScale('spearWave'), o = p.owner;
    pfxOn('spearBlast', p.tx, p.ty, 0, null, { dir: [p.dx, p.dy], crit: !!p.crit });
    pfxOn('spearWave', o.x, o.y, 0, null, { from: [(p.tx - o.x) / k, (p.ty - o.y) / k], R: SPEAR.reach / k, box: areaBox(SPEAR.reach / k, 20) });
    spearLands(!!p.crit);
  }
  if (v.lobs) for (const p of v.lobs) if (!lobs.has(p) && p.type !== 'spear') pfxOn('splashHit', p.tx, p.ty, 0, null, p.type === 'flask' ? { kind: 'toxic', big: true } : { kind: 'fire', big: true, glass: false });
  v.lobs = lobs;
}
/* The Mage's fusion bolt: a small fireball, ice shard and spark twisting round each other along the line it flies (a third
   of a turn apart, a full turn every 0.3 s), the one in front drawn last. */
const FUSION = ['proj_fireball', 'proj_ice_shard', 'proj_spark'], FUSION_GLOW = ['#ff9a3c', '#a8dcff', '#ffe45c'];
function drawFusion(ctx, p, big) {
  const ang = Math.atan2(p.dy, p.dx), ph = performance.now() / 300 * Math.PI * 2, r = 5 * big;
  const parts = FUSION.map((name, k) => { const a = ph + k * Math.PI * 2 / 3; return { name, side: Math.sin(a) * r, depth: Math.cos(a) }; });
  parts.sort((a, b) => a.depth - b.depth);
  let drawn = 0;
  for (const q of parts) {
    const ox = -p.dy * q.side, oy = p.dx * q.side;
    if (drawSprite(ctx, q.name, p.x + ox - p.dx * 4, p.y + oy - p.dy * 4, (14 + 3 * q.depth) * big, ang)) drawn++;
  }
  return drawn > 0;
}
/* Where the Mage's bomb will land (Dec 15: "an aoe well telegraphed"): its reach marked on the ground under where it is
   going, the three colours chasing round it, closing in as it comes (fx/fusion.js FUSION_MARK) */
function drawOrbMarks(ctx, g) {
  for (const p of g.projs) if (p.type === 'orb') {
    const m = ORB_FROM.get(p), k = m ? clamp01(1 - Math.hypot(p.tx - p.x, p.ty - p.y) / m.d0) : 0, key = ORB_MARK.get(p) || (ORB_MARK.set(p, {}), ORB_MARK.get(p));
    at(ctx, p.tx, p.ty, () => drawShot(ctx, 'fusionMark', key, p.tx, p.ty, 0, null, false, { R: EMPOWER.orb.radius / drawScale('fusionMark'), k }));
  }
}
const ORB_MARK = new WeakMap();
/* The Boomerang form (Dec 15: "the enemies hit by it should also have an indicator, a wind spinning around them for a
   flash"): each new hit of a thrown boomerang (out and back) or a spinning blade (each time it hits again) whirls a ring
   of wind round the enemy (fx/gale.js WIND_SPIN), turning the way the blow went */
const BOOM_SEEN = new WeakMap();
function boomSpins(p) {
  const hits = p.type === 'orbit' ? p.hitT : p.hit; if (!hits) return;
  const was = BOOM_SEEN.get(p) || new Set(), now = new Set(hits.keys ? hits.keys() : hits);
  for (const e of now) if (!was.has(e) && !e.dead) {
    const l = Math.hypot(e.x - p.x, e.y - p.y) || 1; pfxOn('windSpin', e.x, e.y, bodyLift(e), null, { dir: [(e.x - p.x) / l, (e.y - p.y) / l], tint: 'jade', big: !!p.crit });
    if (p.crit && !p.critShown) { p.critShown = true; swordCrit(); }   /* a critical one: bigger spins, the freeze and the shake at its first enemy */
  }
  BOOM_SEEN.set(p, now);
}
/* The Boomerang form's Spinning blade (Dec 15: "spinning air around the hero and boomerangs guiding them in which direction
   to spin, also getting more boomerangs means they spin faster"): one ring of wind round him, turning with his blades,
   a wake of air dragged round behind each blade (fx/gale.js WIND_RING with spin and leads) */
const ORBIT_KEY = new WeakMap();
function drawOrbitWind(ctx, g) {
  const by = new Map();
  for (const p of g.projs) if (p.type === 'orbit' && p.t > 0 && p.owner) (by.get(p.owner) || by.set(p.owner, []).get(p.owner)).push(p);
  for (const [o, list] of by) {
    if (hidden(o)) continue;   /* her throw has not got there yet */
    const key = ORBIT_KEY.get(o) || (ORBIT_KEY.set(o, {}), ORBIT_KEY.get(o)), r = Math.hypot(list[0].x - o.x, list[0].y - o.y) || 1;
    const live = { tint: 'jade', R: r / drawScale('orbitWind'), left: Math.min(...list.map(p => p.t)), spin: ORBIT_SPIN * (1 + ORBIT_MORE * (list.length - 1)), leads: list.map(p => Math.atan2(p.y - o.y, p.x - o.x)), crit: list.some(p => p.crit) };
    at(ctx, o.x, o.y, () => drawShot(ctx, 'orbitWind', key, o.x, o.y, 0, null, false, live));
  }
}
/* The Ranger form's arrows (Dec 15: "similar vfxs as ranger ba"): the Hunter's wind hit on each enemy they go through (in
   the Ricochet ring, on each hit again), a critical one freezing and shaking at its first; and a gust shoving them back in
   where they bounce off the ring's wall (fx/gale.js windPush) */
const LINE_SEEN = new WeakMap();
function lineHits(p) {
  let m = LINE_SEEN.get(p); if (!m) LINE_SEEN.set(p, m = { hits: new Map(), n: 0, dx: p.dx, dy: p.dy });
  const hits = p.ring ? p.hitT : p.hit;
  if (hits) for (const e of hits instanceof Map ? hits.keys() : hits) {
    const at = hits instanceof Map ? hits.get(e) : 1;
    if (m.hits.get(e) === at) continue;
    const again = m.hits.has(e); m.hits.set(e, at); m.n++;
    pfxOn('windHit', e.x, e.y, bodyLift(e), null, { dir: [p.dx, p.dy], tint: 'gold', whirl: !again || !!p.crit, h: bodyLift(e) * 2.6, crit: !!p.crit });
    if (p.crit && m.n === 1) swordCrit();
  }
  if (p.ring && m.dx * p.dx + m.dy * p.dy < 0.95) pfxOn('windPush', p.x, p.y, 0, null, { dir: [p.dx, p.dy], tint: 'gold' });   /* it bounced */
  m.dx = p.dx; m.dy = p.dy;
}
/* The Hunter's Piercing shot: a small wind explosion on each enemy it goes through (fx/gale.js) */
const PIERCED = new WeakMap();
function windBursts(p) {
  if (!p.hit) return;
  let seen = PIERCED.get(p); if (!seen) PIERCED.set(p, seen = new Set());
  for (const e of p.hit) if (!seen.has(e)) { seen.add(e); pfxOn('windBurst', e.x, e.y, bodyLift(e), null, { dir: [p.dx, p.dy], big: !!p.crit }); if (p.crit && seen.size === 1) swordCrit(); }   /* a critical shot: bigger bursts, the freeze and the shake at its first enemy */
}
/* and the lane it leaves: a ring of air punched open every 34 px of its way, so its whole reach shows (fx/gust.js GALE_RING) */
const LANE = new WeakMap(), LANE_STEP = 34;
function galeLane(p) {
  if (p.charge > 0 || calm()) return;
  const up = (projView(p) || { lift: 0 }).lift || 0; let n = LANE.get(p) || 0;
  for (; (n + 1) * LANE_STEP <= p.dist && n < 16; n++) { const back = p.dist - (n + 1) * LANE_STEP; pfxOn('galeRing', p.x - p.dx * back, p.y - p.dy * back - up, 0, null, { dir: [p.dx, p.dy], big: !!p.crit, seed: n + 1 }); }
  LANE.set(p, n);
}
const PROJ_DRAW = {
  bolt(ctx, p) {
    if (p.wait > 0) return;   /* still in the hand */
    const sp = boltSprite(p), big = p.size > 5 ? 1.35 : 1, ang = Math.atan2(p.dy, p.dx);
    if (p.look === 'flask' && drawShot(ctx, 'flaskShot', p, p.x, p.y, ang, unsquash, false, flaskArc(p, SHOT_LIVE[sp].kind))) return;   /* lobbed on an arc */
    const live = sp === 'proj_holy' && p.owner && p.owner.def.kind === 'psalm' ? (p.crit ? PSALM_CRIT : PSALM_LIVE) : p.crit ? { ...SHOT_LIVE[sp], crit: true } : SHOT_LIVE[sp];   /* Gospel's: dancing notes (fx/holy.js) */
    if (SHOT_FX[sp] && drawShot(ctx, SHOT_FX[sp], p, p.x, p.y, ang, unsquash, big > 1, live)) return;   /* p.crit: a critical arrow, known when shot (world.js) */   /* pixelfx, following the shot */
    if (sp === 'proj_fusion' && drawFusion(ctx, p, big)) return;
    if (p.look === 'flask' ? drawSprite(ctx, sp, p.x, p.y, 22) : drawSprite(ctx, sp, p.x - p.dx * 6, p.y - p.dy * 6, 26 * big, Math.atan2(p.dy, p.dx))) return;
    if (p.look === 'arrow') {                 /* a shaft with a head, pointing where it flies */
      const L = p.size > 5 ? 20 : 14, hx = p.x, hy = p.y, tx = hx - p.dx * L, ty = hy - p.dy * L;
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size > 5 ? 3.5 : 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - p.dx * 6 - p.dy * 4, hy - p.dy * 6 + p.dx * 4);
      ctx.lineTo(hx - p.dx * 6 + p.dy * 4, hy - p.dy * 6 - p.dx * 4); ctx.closePath(); ctx.fillStyle = p.color; ctx.fill();
      return;
    }
    if (p.look === 'dagger') {                /* a short blade, pointing where it flies (Toxicologist) */
      const L = 12, hx = p.x, hy = p.y, tx = hx - p.dx * L, ty = hy - p.dy * L;
      ctx.strokeStyle = '#d9f2b0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = p.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx - p.dy * 4, ty + p.dx * 4); ctx.lineTo(tx + p.dy * 4, ty - p.dx * 4); ctx.stroke();
      return;
    }
    if (p.look === 'flask') {                 /* a round bottle, orange for fire and green for toxic (Alchemist) */
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, 7); ctx.fillStyle = p.as === 'toxic' ? '#7ad04b' : '#ff8a3d'; ctx.fill();
      ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#c9b37e'; ctx.fillRect(p.x - 1.5, p.y - 9, 3, 4);
      return;
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size + 4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fillStyle = p.color; ctx.fill();
  },
  /* Toxicologist's poison bottle, arcing through the air to where it lands. */
  flask(ctx, p) {
    const k = Math.min(1, p.t / p.dur), y = p.y - Math.sin(k * Math.PI) * 36;
    if (drawShot(ctx, 'flaskShot', p, p.x, p.y, Math.atan2(p.ty - p.sy, p.tx - p.sx), unsquash, false, { kind: 'toxic', hw: Math.sin(k * Math.PI) * 36, hmaxw: 36 })) return;   /* pixelfx (fx/elements.js) */
    ctx.beginPath(); ctx.ellipse?.(p.x, p.y, 6, 3, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
    if (drawSprite(ctx, 'proj_flask_toxic', p.x, y, 26)) return;
    ctx.beginPath(); ctx.arc(p.x, y, 7, 0, 7); ctx.fillStyle = '#7ad04b'; ctx.fill(); ctx.strokeStyle = '#e8ffd0'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#c9b37e'; ctx.fillRect(p.x - 2, y - 11, 4, 5);
  },
  /* Charging: a growing glow on the Marksman; flying: a long bright streak. */
  pierce(ctx, p) {
    /* pixelfx (fx/weapons.js): light gathering on the bow while it winds up, then the streak */
    windBursts(p); galeLane(p);
    if (drawShot(ctx, 'pierceShot', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, false, { charge: Math.max(0, p.charge || 0), fade: Math.max(0, (p.dist / p.max - 0.6) / 0.4), crit: !!p.crit })) return;
    if (p.charge > 0) {
      const k = 1 - p.charge / 0.35;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8 + 14 * k, 0, 7); ctx.fillStyle = 'rgba(255,246,200,' + (0.25 + 0.4 * k) + ')'; ctx.fill();
      return;
    }
    if (drawSprite(ctx, 'proj_piercing', p.x - p.dx * 22, p.y - p.dy * 22, 56, Math.atan2(p.dy, p.dx))) return;
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - p.dx * 46, p.y - p.dy * 46); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,106,.45)'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(p.x - p.dx * 30, p.y - p.dy * 30); ctx.lineTo(p.x, p.y); ctx.stroke();
  },
  orbit(ctx, p) { if (!hidden(p.owner)) PROJ_DRAW.boomerang(ctx, p); },   /* its hits and the air round him: boomSpins, drawOrbitWind */
  /* The Mage's Fusion orb (Empower): a pulsing glow in the three colours, the fusion bolt's three shards twisting inside it, big. */
  orb(ctx, p) {   /* Dec 15: a big bomb lobbed on an arc (drawn only: it flies straight in the rules) */
    let m = ORB_FROM.get(p); if (!m) ORB_FROM.set(p, m = { d0: Math.max(1, Math.hypot(p.tx - p.x, p.ty - p.y)) });
    const b = orbBorn.get(p), age = b ? (performance.now() / 1000 - b.t0) * b.s : 9; if (age < FUSE_TIME) return;
    const c0 = clamp01((age - FUSE_TIME) / 0.2), cb = c0 * c0 * (3 - 2 * c0);   /* from the staff to where it really is */
    const went = clamp01(1 - Math.hypot(p.tx - p.x, p.ty - p.y) / m.d0), lift = Math.sin(went * Math.PI) * Math.min(60, m.d0 * 0.3) * cb;
    ctx.save(); if (b && cb < 1) ctx.translate((b.x - p.x) * (1 - cb), (b.y - p.y) * (1 - cb)); ctx.translate(0, -lift * (unsquash ? unsquash() : 1));
    const ok = drawShot(ctx, 'orbShot', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, false, p.crit ? ORB_CRIT : ORB_LIVE);
    ctx.restore();
    if (ok) return;   /* pixelfx: the fusion bolt, big (fx/shots.js) */
    const k = 1 + 0.12 * Math.sin(performance.now() / 70), c = FUSION_GLOW[((performance.now() / 120) | 0) % 3];
    ctx.globalAlpha = 0.35; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, 15 * k, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.arc(p.x, p.y, 6 * k, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    drawFusion(ctx, p, 2);
  },
  line(ctx, p) { lineHits(p); PROJ_DRAW.bolt(ctx, p); },   /* the Ranger's arrows: drawn like his homing ones */
  /* Commander's sword: a blade with a crossguard, pointing where it flies. */
  sword(ctx, p) {
    swordCuts(p, (projView(p) || { lift: 0 }).lift);
    if (drawShot(ctx, 'swordShot', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, false, { crit: !!p.crit })) return;   /* pixelfx (fx/weapons.js): the spectral sword */
    if (drawSprite(ctx, 'proj_sword', p.x - p.dx * 12, p.y - p.dy * 12, 48, Math.atan2(p.dy, p.dx))) return;
    const hx = p.x, hy = p.y, bx = hx - p.dx * 22, by = hy - p.dy * 22;
    ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#8a6b3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx - p.dy * 7, by + p.dx * 7); ctx.lineTo(bx + p.dy * 7, by - p.dx * 7); ctx.stroke();
  },
  knife(ctx, p) {   /* Dec 15: the Rogue's Fan of knives: steel, point first, fading at the end of its flight (fx/knives.js) */
    knifeCuts(p);
    drawShot(ctx, 'knifeShot', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, false, { crit: !!p.crit, fade: p.dist / p.max });
  },
  boomerang(ctx, p) {
    boomSpins(p);
    if (drawShot(ctx, 'boomerangShot', p, p.x, p.y, p.rot || 0, unsquash, false, p.crit ? { crit: true } : null)) return;   /* p.crit: known when thrown (world.js) */   /* pixelfx, spinning (fx/weapons.js) */
    if (drawSprite(ctx, 'proj_boomerang', p.x, p.y, 28, p.rot || 0.001)) return;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.strokeStyle = '#8be28b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(0, 0); ctx.lineTo(9, -9); ctx.stroke();
    ctx.restore();
  }
};

Object.assign(PROJ_DRAW, KIT_PROJ);
/* batch 3 (fx/elements.js): Hellfire lobbed on its arc, the Archangel's lance, the Witch Doctor's flies; the kit's drawing if it can't */
const HELLFIRE_SIZE = 3;   /* the Hellfire ball, bigger than a shot (Dec 13: "too small, make it bigger to be visible") */
PROJ_DRAW.lob = (ctx, p) => { const k = Math.min(1, p.t / p.dur), hw = Math.sin(k * Math.PI) * 40; if (p.look !== 'hellfire' || !drawShot(ctx, 'meteorShot', p, p.x, p.y, Math.atan2(p.ty - p.sy, p.tx - p.sx), unsquash, false, { hw, hmaxw: 40, scale: HELLFIRE_SIZE })) KIT_PROJ.lob(ctx, p); };
/* Dec 19: the Archangel's arrow of light (fx/holy.js), and the light floating up from each enemy it pierces */
const ARROW_LIVE = {}, ARROW_CRIT = { crit: true }, PSALM_LIVE = { notes: true }, PSALM_CRIT = { notes: true, crit: true }, RISEN = new WeakMap();
function holyRises(p) {
  if (!p.hit) return;
  let seen = RISEN.get(p); if (!seen) RISEN.set(p, seen = new Set());
  for (const e of p.hit) if (!seen.has(e)) { seen.add(e); pfxOn('holyRise', e.x, e.y, bodyLift(e), null, { dir: [p.dx, p.dy], crit: !!p.crit, big: p.scale > 1 }); if (!e.dead) markOn('lightStuck', e, !!p.crit, 1, { dir: [p.dx, p.dy] }); if (p.crit && seen.size === 1) swordCrit(); }
}
PROJ_DRAW.lance = (ctx, p) => { holyRises(p); if (!drawShot(ctx, 'holyArrow', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, p.scale > 1, p.crit ? ARROW_CRIT : ARROW_LIVE) && !drawShot(ctx, 'lanceShot', p, p.x, p.y, Math.atan2(p.dy, p.dx), unsquash, false, p.scale > 1 ? LANCE_BIG : LANCE)) KIT_PROJ.lance(ctx, p); };
PROJ_DRAW.swarm = (ctx, p) => { if (!drawFlies(ctx, p)) KIT_PROJ.swarm(ctx, p); };
/* Dec 19: the Crusader's throws (fx/oath.js), at the height of a chest: his holy spear, with the swings' own cut across each
   enemy it passes (a critical throw: bigger, and at the first one the freeze and the shake), fading into light where its
   flight ends (endSpears); and his ultimate's, huge and burning. */
const SPEAR_UP = 16, SPEARS = new Map(), SPEAR_GOLD = '#ffd76a';
PROJ_DRAW.holyspear = (ctx, p) => {
  let s = SPEARS.get(p); if (!s) SPEARS.set(p, s = { seen: new Set(), live: { crit: !!p.crit } });
  s.x = p.x; s.y = p.y; s.dir = [p.dx, p.dy];
  if (!calm()) for (const e of p.hit) if (!s.seen.has(e)) {
    s.seen.add(e);
    const b = bodyOf(e), len = Math.max(18, b.h * 0.55 / SLASH_K), crit = !!p.crit;
    if (crit && s.seen.size === 1) swordCrit();
    pfxOn('swordCut', e.x, e.y, b.lift, null, { a: Math.atan2(p.dy, p.dx), len, crit, tint: SPEAR_GOLD, accent: SPEAR_GOLD, box: cutBox(len) });
    pfxOn('holyFlash', e.x, e.y, b.lift, null, { dir: s.dir, crit });
    markOn('spearStuck', e, crit, 0.9, { dir: s.dir });   /* Dec 20: a spear of light left standing in it */
  }
  if (!drawShot(ctx, 'holySpear', p, p.x, p.y - SPEAR_UP, Math.atan2(p.dy, p.dx), unsquash, false, s.live)) KIT_PROJ.spear(ctx, p);
};
function endSpears(projs) { for (const [p, s] of SPEARS) if (!projs.includes(p)) { SPEARS.delete(p); if (!calm()) pfxOn('spearFade', s.x, s.y, SPEAR_UP, null, { dir: s.dir, crit: s.live.crit }); } }
PROJ_DRAW.spear = (ctx, p) => { if (!drawShot(ctx, 'flameSpear', p, p.x, p.y - SPEAR_UP, Math.atan2(p.dy, p.dx), unsquash, false, p.crit ? ARROW_CRIT : ARROW_LIVE)) KIT_PROJ.spear(ctx, p); };

/* Short-lived visuals, pooled so busy fights don't create garbage. vfx = { beams: [], slashes: [] } belongs to the screen. */
const pool = [];
/* A beam drawn as a bolt of lightning: a jagged line that re-forks every couple of frames (a glow, a bright core and a
   white heart), fading as it ends. a, c: its ends in the picture; sc: the perspective scale there. */
function drawBolt(ctx, a, c, b, sc) {
  const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const segs = Math.max(2, Math.round(len / (10 * sc))), life = b.ttl ? b.t / b.ttl : 1;
  let r = (b.seed + ((performance.now() / 50) | 0) * 7919) >>> 0;
  const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5;
  const pts = [a];
  for (let i = 1; i < segs; i++) { const t = i / segs, o = rnd() * 9 * sc; pts.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o]); }
  pts.push(c);
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  ctx.save(); ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
  ctx.globalAlpha = 0.35 * life; ctx.strokeStyle = b.c; ctx.lineWidth = b.w * 2.6 * sc; path(); ctx.stroke();
  ctx.globalAlpha = 0.9 * life; ctx.lineWidth = b.w * sc; path(); ctx.stroke();
  ctx.globalAlpha = life; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, b.w * 0.4 * sc); path(); ctx.stroke();
  ctx.restore();
}
/* from, to (optional): the hero or enemy at each end. A beam then starts at the hero's staff or hand (shotFrom) and runs
   between the figures' bodies, not their feet; lifts are in upright units above the ground point. */
export function addBeam(vfx, x1, y1, x2, y2, ttl, color, w = 3, from = null, to = null) {
  const b = pool.pop() || {};
  b.l1 = b.l2 = 0;
  if (from) { const m = shotFrom(from, x2); x1 = m.x; y1 = m.y; b.l1 = m.lift; }
  if (to) b.l2 = bodyLift(to);
  /* pixelfx (fx/lightning.js): the bolt, and a crackle where it lands on a figure; the old canvas line if it can't play */
  const dx = (x2 - x1) / SLASH_K, dy = (y2 - b.l2 - (y1 - b.l1)) / SLASH_K, tint = cssHex(color);
  if (pfxOn('beam', x1, y1, b.l1, null, { x2: dx, y2: dy, w, ttl, tint, box: beamBox(dx, dy, w) })) {
    pool.push(b);
    if (to) pfxOn('crackle', to.x, to.y, bodyLift(to), null, { tint });
    return;
  }
  b.x1 = x1; b.y1 = y1; b.x2 = x2; b.y2 = y2; b.t = b.ttl = ttl; b.c = color; b.w = w; b.seed = (Math.random() * 1e9) | 0;
  vfx.beams.push(b);
  if (to) addImpact(vfx, 'fx_impact_lightning', to, 0.6, 0.45);   /* a crackle where the bolt strikes */
}
/* Where a hero's shots leave it, aimed at world x toX: the tip of its staff, its bow or its hand (HERO_ANIM muzzle, a
   point on its first attack frame), mirrored like the attack art; heroes without that art shoot from their chest. Returns
   the ground point under it and its height above that point (upright units). Enemies: the middle of their body. */
export function shotFrom(u, toX) {
  if (!u.def || !u.def.archetype) return { x: u.x, y: u.y, lift: bodyLift(u) };
  const A = heroAnim(u.def);
  if (!A || !A.muzzle) return { x: u.x, y: u.y + HERO_FOOT, lift: HERO_S * 0.44 };
  const k = T * A.tiles / A.height, right = toX > u.x, sign = right === (A.attack.swings === 'right') ? 1 : -1;
  return { x: u.x + sign * (A.muzzle[0] - A.foot[0]) * k, y: u.y + HERO_FOOT, lift: (A.foot[1] - A.muzzle[1]) * k };
}
/* What juice.js needs to burst an enemy: the middle of its body and its height (upright px), and the way it faces. */
export const bodyOf = e => ({ lift: bodyLift(e), h: enemyHeight(e.type, T) || (ENEMY_ART[e.type] ? ENEMY_ART[e.type].s : 24), face: (FACING.get(e) || { f: -1 }).f });
function bodyLift(e) { const h = enemyHeight(e.type, T); if (h) return h * 0.5; const look = ENEMY_ART[e.type]; return look ? look.s * 0.44 : (e.def && e.def.radius) || 12; }
/* A hero's bolt or arrow is drawn leaving its staff, bow or hand and arriving at the middle of its target's body: the
   engine flies it from the hero's tile to the target's feet, and the drawing eases from one to the other along the way. */
function projView(p) {
  const o = p.owner;
  if ((p.type !== 'bolt' && p.type !== 'orb') || !o || !o.def || !o.def.archetype) return null;
  const tg = p.target, m = shotFrom(o, tg ? tg.x : p.x + p.dx);
  const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = tg ? Math.hypot(tg.x - p.x, tg.y - p.y) : 0, f = d0 + d1 > 0 ? d0 / (d0 + d1) : 1;
  return { x: p.x + (m.x - o.x) * (1 - f), y: p.y + (m.y - o.y) * (1 - f), lift: m.lift * (1 - f) + (tg ? bodyLift(tg) : m.lift) * f };
}
export function tickBeams(vfx, dt) {
  const list = vfx.beams; let j = 0;
  for (let i = 0; i < list.length; i++) { const b = list[i]; if ((b.t -= dt) > 0) list[j++] = b; else pool.push(b); }
  list.length = j;
}
/* a CSS colour ('#rgb', '#rrggbb', 'rgb(a)(r, g, b, a)') as '#rrggbb' for the pixel effects */
export function cssHex(c) {
  if (typeof c !== 'string') return '#ffffff';
  const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  return m ? '#' + [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('') : c;
}
const spool = [];
/* The Commander's spectral sword (Dec 15: "a bit more flashy"): a blue flash at his hand when it leaves; a blue cut and a
   starburst on each enemy it passes, sparks thrown along its flight; and when its flight ends it breaks into blue shards
   (endSwords, after the projectiles are drawn). */
const SWORD_SEEN = new WeakMap(), SWORDS = new Map(), GHOST_BLUE = '#8cc4ff', GHOST_DEEP = '#3f86f0';
/* A critical throw (Dec 15: "ba also needs a crit", "its either a crit for all or not", then "the same rules as a
   swing, bigger blade, more effects, freeze and shake"): one roll for the whole throw, made when he throws (combat.js
   rollAttack, p.crit). Then, in the same blue ("swing doesnt change color on crit"): a bigger throw flash, a much bigger
   blade with more sparks (fx/weapons.js), a long cut on each enemy; and as it reaches the first one, a short freeze and a small
   shake (game.js critLands, the swings' own). */
/* The Sentinel's Barricade (fx/pillar.js): a stone pillar standing on the path while the barrier lasts, drawn after the
   units so it stands over the enemies it stops; when the barrier ends, it crumbles where it stood. */
const PILLARS = new Map();
function drawPillars(ctx, g) {
  for (const z of g.zones || []) if (z.type === 'barrier') {
    let drawn = false;
    if (!calm()) at(ctx, z.x, z.y, () => { drawn = drawShot(ctx, 'stonePillar', z, z.x, z.y, 0, unsquash, false, { left: z.t }); });
    if (drawn) { if (!PILLARS.has(z)) { pfxOn('pillarLand', z.x, z.y, 0, null, {}); pillarLands(); } PILLARS.set(z, [z.x, z.y]); }
  }
  for (const [z, [x, y]] of PILLARS) if (!(g.zones || []).includes(z)) { PILLARS.delete(z); pfxOn('pillarCrumble', x, y, 0, null, {}); }
}
let swordCrit = () => {}, spearLands = () => {}, pillarLands = () => {};
export function onPillarLands(fn) { pillarLands = fn; }
export function onSpearLands(fn) { spearLands = fn; }
export function onSwordCrit(fn) { swordCrit = fn; }
function swordCuts(p, lift) {
  if (!p.hit) return;
  let seen = SWORD_SEEN.get(p);
  const dir = [p.dx, p.dy];
  if (!seen) { SWORD_SEEN.set(p, (seen = new Set())); if (!calm()) pfxOn('ghostLaunch', p.x, p.y, lift + T * 0.9, null, { dir, crit: !!p.crit }); }   /* the throw, at his hand: gold on a crit */
  SWORDS.set(p, { x: p.x, y: p.y, lift, dir });
  if (calm()) return;
  for (const e of p.hit) {
    if (seen.has(e)) continue;
    seen.add(e);
    const b = bodyOf(e), len = Math.max(18, b.h * 0.55 / SLASH_K), crit = !!p.crit;
    if (crit && seen.size === 1) swordCrit();   /* its first enemy: the freeze and the shake */
    pfxOn('swordCut', e.x, e.y, b.lift, null, { a: Math.atan2(p.dy, p.dx), len, crit, tint: GHOST_BLUE, accent: GHOST_BLUE, box: cutBox(len) });   /* accent: a crit cut's colour */
    pfxOn('scar', e.x, e.y, b.lift, null, { a: Math.atan2(p.dy, p.dx), len, crit, tint: 'royal' });   /* the wound it leaves (Dec 19) */
    pfxOn('lightHit', e.x, e.y, b.lift, null, { dir, palette: GHOST8 });   /* a blue star bursts on it */
  }
}
/* each enemy a knife passes: a steel cut on it, sparks; a critical knife's first, the freeze and the shake */
const BLINKS_SEEN = new WeakSet();
/* The Assassin's Shadow clones (Dec 15: "treated exactly as the ba"): its shadow behind each enemy struck, for a moment
   (game.js 'shade' event), with the same smoke. */
const shades = [];
export function addShade(hero, x, y) { shades.push({ d: hero.def, x, y, t: 0.8 }); if (!calm()) pfxOn('shadeRise', x, y + HERO_FOOT, 0, null, {}); }
const SHADE_FILL = '#2c1254', SHADE_RIM = '#c08cff';   /* brighter than the board, so they stand out of it (Dec 19) */
let shadeClock = 0;
function drawShades(ctx) {
  const now = performance.now() / 1000, dt = shadeClock ? Math.min(0.1, now - shadeClock) : 0; shadeClock = now;
  for (let i = shades.length - 1; i >= 0; i--) {
    const s = shades[i]; s.t -= dt; if (s.t <= 0) { shades.splice(i, 1); continue; }
    at(ctx, s.x, s.y, () => { ctx.globalAlpha = Math.min(1, s.t * 4); drawShadow(ctx, heroSprite(s.d), s.x, s.y + HERO_DY, HERO_S, SHADE_FILL, SHADE_RIM); ctx.globalAlpha = 1; });
  }
}
const KNIFE_SEEN = new WeakMap(), STEEL_CUT = '#dfe6ee';
function knifeCuts(p) {
  if (!p.hit || calm()) return;
  let seen = KNIFE_SEEN.get(p); if (!seen) KNIFE_SEEN.set(p, (seen = new Set()));
  for (const e of p.hit) {
    if (seen.has(e)) continue;
    seen.add(e);
    const b = bodyOf(e), len = Math.max(14, b.h * 0.4 / SLASH_K) * (p.crit ? 1.5 : 1);
    if (p.crit && seen.size === 1) swordCrit();
    pfxOn('swordCut', e.x, e.y, b.lift, null, { a: Math.atan2(p.dy, p.dx), len, crit: !!p.crit, tint: STEEL_CUT, accent: '#ffffff', box: cutBox(len) });
    pfxOn('scar', e.x, e.y, b.lift, null, { a: Math.atan2(p.dy, p.dx), len, crit: !!p.crit, tint: 'teal' });   /* the wound it leaves (Dec 19) */
  }
}
function endSwords(projs) {
  for (const [p, s] of SWORDS) if (!projs.includes(p)) { SWORDS.delete(p); if (!calm()) pfxOn('ghostShatter', s.x, s.y, s.lift, null, { dir: s.dir }); }
}
const SLASH_K = snapK(SIZE.small);   /* world px per effect px */
const SCARS = { rogue: 'teal', assassin: 'shade', warrior: 'steel', sentinel: 'sand', berserker: 'blood', inquisitor: 'gold' };   /* whose cuts leave an open wound, and its colour */
const SWING = { paladin: '#ffb41e', heretic: '#e0202c', inquisitor: '#ffc22a' }, SWING_LEFT = { paladin: 'sunBrand', heretic: 'blackFire' };   /* the Paladin's kin (Dec 20): their own colours are too pale for a swing on grass; what their blow leaves on the enemy (fx/paladins.js) */
function slashFx(s) {
  const r = s.r / SLASH_K;
  if (s.sword) {   /* the Warrior's (fx/warrior.js): a low steel sweep over the wedge he hits, sparks on each enemy hit */
    const tint = s.sword === 'own' ? null : SWING[s.scar] || cssHex(s.c), accent = s.accent ? SWING[s.scar] || cssHex(s.accent) : null;
    const fx = pfxOn('sweep', s.x, s.y, 0, null, { a: s.a, h: s.h, r, tint, accent, crit: s.crit, rev: s.rev, hits: s.hits, box: sweepBox(r, s.a, s.h) });   /* one effect: the band and its sparks, both over the figures */
    const now = performance.now() / 1000;
    for (const e of s.foes) {   /* a cut across each enemy it hit, on its body, along the swing (an X on a quick second cut) */
      if (e.dead && e.hp > 0) continue;
      const b = bodyOf(e), last = cuts.get(e), prev = last && now - last.at < CROSS_AFTER ? last.a : undefined;
      const a = cutAngle(Math.atan2(e.y - s.y, e.x - s.x), prev), len = Math.max(18, b.h * 0.55 / SLASH_K);
      cuts.set(e, { at: now, a: prev === undefined ? a : a + Math.PI / 2 });   /* a third cut crosses the second */
      pfxOn('swordCut', e.x, e.y, b.lift, null, { a, len, crit: s.critOn.has(e), tint, accent, box: cutBox(len) });
      if (SCARS[s.scar]) pfxOn('scar', e.x, e.y, b.lift, null, { a, len, crit: s.critOn.has(e), tint: SCARS[s.scar], bleed: s.scar === 'berserker' ? Math.round(b.lift / SLASH_K) : 0 });   /* the wound left open (Dec 19, fx/rogues.js) */
      if (SWING_LEFT[s.scar]) markOn(SWING_LEFT[s.scar], e, s.critOn.has(e), 0.9);
      if (s.scar === 'sentinel') for (const part of ['back', 'front']) pfxOn(part === 'back' ? 'boulderCrack' : 'boulderHit', e.x, e.y, 0, null, { crit: s.critOn.has(e), seed: (e.id || 1) % 31 + 1, part });   /* the floor breaks under it (fx/warriors.js) */
    }
    return fx;
  }
  return pfxOn('slash', s.x, s.y, 0, null, { a: s.a, h: s.h, r, tint: cssHex(s.c), box: slashBox(s.a, s.h, r) });
}
/* sword: the Warrior's steel sweep ('own': steel, 'tint': in the colour), else the plain slash; hits: [[dx, dy, crit, enemy]] (world
   px from him) of the enemies the swing hit, for its sparks and cuts; accent: a crit's colour (the form's) */
export function addSlash(vfx, x, y, ang, half, r, ttl, color, delay = 0, sword = null, hits = null, accent = null, rev = false, scar = null) {
  const s = spool.pop() || {};
  s.rev = rev; s.scar = scar; s.fx = undefined; s.delay = delay; s.sword = sword; s.accent = accent; s.crit = !!(hits && hits.some(q => q[2])); s.hits = hits ? hits.map(q => (q[3] ? [(q[3].x - x) / SLASH_K, (q[3].y - y) / SLASH_K, q[2]] : [q[0] / SLASH_K, q[1] / SLASH_K, q[2]])) : [];   /* from the swing's own middle */
  s.foes = hits ? hits.map(q => q[3]).filter(Boolean) : []; s.critOn = new Set(hits ? hits.filter(q => q[2]).map(q => q[3]) : []); s.x = x; s.y = y; s.a = ang; s.h = half; s.r = r; s.t = s.ttl = ttl * 1.8; s.c = color;   /* shown a little longer than the hit lasts, so the swing reads */
  vfx.slashes.push(s);
}
export function tickSlashes(vfx, dt) {
  const list = vfx.slashes; let j = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.delay > 0) { s.delay -= dt; list[j++] = s; continue; }
    /* a sword arc: the pixelfx slash (fx/slash.js) once the blade lands; the Pixel Lab sheet only if it can't play */
    if (s.fx === undefined) s.fx = s.h < Math.PI - 0.01 && !!slashFx(s);
    if (!s.fx && (s.t -= dt) > 0) list[j++] = s; else spool.push(s);
  }
  list.length = j;
}

/* Sprite animations (hit sparks, explosions): { name, x, y, t, dur, frames, s }. */
const apool = [];
export function addAnim(vfx, name, x, y, s, dur, frames) {
  const a = apool.pop() || {};
  a.name = name; a.x = x; a.y = y; a.s = s; a.t = 0; a.dur = dur; a.frames = frames; a.k = 0; a.lift = 0;
  vfx.anims.push(a);
}
/* An FX sheet played once at (x, y), lift (upright px) above it, k world px per art px, over dur seconds. */
export function addFx(vfx, name, x, y, k, dur, lift = 0) {
  addAnim(vfx, name, x, y, 0, dur, FX[name] ? FX[name].n : 1);
  const a = vfx.anims[vfx.anims.length - 1]; a.k = k; a.lift = lift;
}
/* An impact on an enemy's body (its middle, not its feet). */
export function addImpact(vfx, name, e, k = 0.7, dur = 0.4) { addFx(vfx, name, e.x, e.y, k, dur, bodyLift(e)); }
export function tickAnims(vfx, dt) {
  const list = vfx.anims; let j = 0;
  for (let i = 0; i < list.length; i++) { const a = list[i]; if ((a.t += dt) < a.dur) list[j++] = a; else apool.push(a); }
  list.length = j;
}

/* How each zone type looks: a sprite when the art has loaded, otherwise a shape. */
const ZONE_SPRITE = {
  storm: (ctx, z) => {   /* a faint dark area under the rain, the wind and the lightning on its edge (Dec 22: no ring of clouds round it, he asked) */
    const a = Math.max(0, Math.min(1, z.t));
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = 'rgba(30,34,62,.3)'; ctx.fill();
    const rain = drawShot(ctx, 'stormZone', z, z.x, z.y, 0, null, false, { R: z.r / drawScale('stormZone'), left: z.t });   /* Dec 15: rain, wind and its edge (fx/tempest.js) */
    ctx.globalAlpha = a;
    if (!rain) { ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(196,139,255,.45)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
    return true;
  },
  barrier: (ctx, z) => PILLARS.has(z) || fade(ctx, Math.min(1, z.t * 4), () => drawSprite(ctx, 'zone_barrier', z.x, z.y, T * 1.15)),   /* the stone pillar stands up with the units (drawPillars); this only if it can't play */
  poisonpool: (ctx, z) => drawShot(ctx, 'toxicCloud', z, z.x, z.y, 0, null, false, { R: z.r / drawScale('toxicCloud'), left: z.t }) || fade(ctx, Math.min(1, z.t), () => drawSprite(ctx, 'zone_poison', z.x, z.y, z.r * 2.4)),   /* Dec 15: a cloud of poison gas (fx/miasma.js) */
  oil: (ctx, z) => hidden(z) || drawShot(ctx, 'oilPool', z, z.x, z.y, 0, null, false, { R: z.r / drawScale('oilPool'), blast: OIL.blast / drawScale('oilPool'), left: z.t }) || fade(ctx, Math.min(1, z.t * 2), () => drawSprite(ctx, 'zone_oil', z.x, z.y, z.r * 2.4)),
  trap: (ctx, z) => hidden(z) || drawShot(ctx, 'poisonPool', z, z.x, z.y, 0, null, false, { W: TRAP.trigger * 1.3 / drawScale('poisonPool'), R: z.r / drawScale('poisonPool'), left: z.t }) || drawSprite(ctx, 'zone_trap', z.x, z.y, 30),   /* the Poacher's: a pool of boiling poison (fx/venom.js) */
  /* Naturist Druid: a bramble patch that fades in and out over its 1.5 seconds; when it erupts, spikes burst out of it. */
  thorns: (ctx, z) => {
    if (!marked.has(z)) { marked.add(z); rootsRun(z, false); }   /* Dec 19: her attack, racing over the floor to the patch (fx/druids.js) */
    const patch = z.t > -0.5 && drawShot(ctx, 'bramblePatch', z, z.x, z.y, 0, null, false, { R: z.r / drawScale('bramblePatch'), left: z.t, life: z.life });   /* Dec 15: the library's thorns (fx/bramble.js) */
    if (!patch && !sprite('zone_thorns')) return false;
    if (!patch && z.t > 0) fade(ctx, Math.min(1, (z.life - z.t) * 8, z.t * 4), () => drawSprite(ctx, 'zone_thorns', z.x, z.y, z.r * 2.4));
    if (z.spikeT > 0 && !sprung.has(z) && !hidden(z)) { sprung.add(z); rootsRun(z, true); if (pfxOn('thornErupt', z.x, z.y, 0, null, { r: z.r / drawScale('thornErupt'), crit: !!z.spikeCrit }) || pfxOn('spikes', z.x, z.y, 0, null, { r: z.r * 2.2, box: groundBox(z.r * 2.2, 60) })) pixelSpikes.add(z); }   /* pixelfx (fx/moments.js) */
    if (z.spikeT > 0 && !pixelSpikes.has(z) && !hidden(z)) drawSprite(ctx, 'fx_spikes', z.x, z.y - 10, 52, 0, Math.min(2, Math.floor((1 - z.spikeT / 0.45) * 3)), 3);
    return true;
  },
  /* Lunar Druid: the moon's shadow grows on the ground where it will land (the moon itself is in the sky: SKY below). */
  moonfall: (ctx, z) => {
    if (!marked.has(z)) { marked.add(z); pfxOn('impactMark', z.x, z.y, 0, null, { r: z.r * 2, kind: 'moon', fall: z.t, box: areaBox(z.r * 2, 20) }); }   /* its whole reach lit while it falls (fx/impact.js) */
    const k = Math.max(0, z.t / z.fall);   /* 1 at the top, 0 when it lands */
    fade(ctx, 0.35 * (1 - k) + 0.1, () => { ctx.beginPath(); ctx.ellipse?.(z.x, z.y, z.r * (1 - 0.5 * k), z.r * 0.4 * (1 - 0.5 * k), 0, 0, 7); ctx.fillStyle = '#0a1020'; ctx.fill(); });
    return true;
  }
};
/* What falls from the sky (Dec 12), drawn over the heroes and enemies after the ground pass: the moon, the Infernal's
   meteor (kit-art.js). They fall as things fall: slow at the top, fastest as they land, the path steepening to the ground. */
const SKY = {
  moonfall: (ctx, z) => {
    const k = Math.max(0, z.t / z.fall);
    if (drawShot(ctx, 'moonShot', z, z.x + 90 * k, z.y - 30 - 300 * (1 - (1 - k) * (1 - k)), 0, unsquash, false, { scale: 3.4 + 1.2 * (1 - k) })) return;   /* a big cratered moon with a comet tail (fx/moments.js) */
    drawSprite(ctx, 'fx_moon', z.x, z.y - 20 - 220 * (1 - (1 - k) * (1 - k)), 56 + 30 * (1 - k));
  },
  ...KIT_SKY,
};
/* vines left round an enemy (fx/druids.js VINE_WRAP): new ones only once the last have nearly gone, or for a critical hit */
export const vinesOn = (e, crit, thorny) => markOn('vineWrap', e, crit, 0.85, { thorny });
/* what a hit leaves on an enemy, riding it: a new one only once the last has played gap seconds (of the match, so
   it holds at any speed), or sooner for a critical hit */
const markedBy = new WeakMap();
export function markOn(key, e, crit, gap = 0.85, opts = {}, lift = bodyLift(e)) {
  const all = markedBy.get(e) || {}, last = all[key];
  if (last && last.p && last.p.t < (crit && !last.crit ? 0.2 : gap) && fxBoard.includes(last.p)) return;
  all[key] = { crit, p: pfxOn(key, e.x, e.y, lift, e, { h: bodyLift(e) / drawScale(key) * 2, crit, ...opts }) }; markedBy.set(e, all);
}
export function rootsRun(z, big) {
  const h = z.owner; if (!h) return;
  const k = drawScale('rootRun'), y0 = h.y + T * 0.3, a = Math.atan2(z.y - y0, z.x - h.x), len = Math.hypot(z.x - h.x, z.y - y0) / k; if (len < 30) return;
  pfxOn('rootRun', z.x, z.y, 0, null, { a, len, crit: big, box: runBox(a, len) });
}
const sprung = new WeakSet(), pixelSpikes = new WeakSet(), marked = new WeakSet();   /* marked: falling things whose reach has been lit */   /* thorn patches whose spikes have been played */
function fade(ctx, a, fn) { ctx.globalAlpha = Math.max(0, Math.min(1, a)); const ok = fn(); ctx.globalAlpha = 1; return ok; }
const ZONE_DRAW = {
  nova() {},
  fan(ctx, z) { const a = z.a || 0; drawShot(ctx, 'fanReach', z, z.owner.x, z.owner.y, 0, null, false, { R: z.r / drawScale('fanReach'), a, half: FAN.cone / 2 + 0.05, left: z.t, every: FAN.every }); },   /* Dec 19: the ground it covers, lit (fx/rogues.js) */
  /* the Blizzard's wave: drawn by its pixel effect (game.js, fx/frost.js) */
  /* The Lightning Mage's storm: a flickering circle that fades as it ends. */
  storm(ctx, z) {
    const a = Math.min(1, z.t) * (0.75 + 0.25 * Math.sin(z.t * 40));
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7);
    ctx.fillStyle = 'rgba(255,228,92,' + (0.1 * a) + ')'; ctx.fill();
    ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(255,228,92,' + (0.7 * a) + ')'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
  },
  /* The Sentinel's barricade: a wooden wall across the path tile. */
  barrier(ctx, z) {
    ctx.globalAlpha = Math.min(1, z.t * 4);
    ctx.fillStyle = '#6b4f2a'; ctx.fillRect(z.x - 16, z.y - 18, 32, 36);
    ctx.strokeStyle = '#c9b37e'; ctx.lineWidth = 2; ctx.strokeRect(z.x - 16, z.y - 18, 32, 36);
    ctx.beginPath(); for (const k of [-6, 6]) { ctx.moveTo(z.x - 16, z.y + k); ctx.lineTo(z.x + 16, z.y + k); } ctx.stroke();
    ctx.globalAlpha = 1;
  },
  /* The Toxicologist's puddle of poison: bubbling green, fading out at the end. */
  poisonpool(ctx, z) {
    ctx.globalAlpha = Math.min(1, z.t);
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = 'rgba(122,208,75,.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(122,208,75,.7)'; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = z.t * 2 + i * 1.7; ctx.beginPath(); ctx.arc(z.x + Math.cos(a) * z.r * 0.5, z.y + Math.sin(a * 1.3) * z.r * 0.4, 3, 0, 7); ctx.fillStyle = 'rgba(200,255,150,.6)'; ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  /* The Alchemist's flammable puddle: a dark, glossy slick. */
  oil(ctx, z) {
    ctx.globalAlpha = Math.min(1, z.t * 2);
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = 'rgba(60,40,15,.6)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,159,67,.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(z.x - z.r * 0.3, z.y - z.r * 0.3, z.r * 0.25, 0, 7); ctx.fillStyle = 'rgba(255,220,160,.25)'; ctx.fill();
    ctx.globalAlpha = 1;
  },
  /* The Hunter's trap: a green spiked ring on the path. */
  trap(ctx, z) {
    ctx.beginPath(); ctx.arc(z.x, z.y, 9, 0, 7); ctx.fillStyle = 'rgba(30,50,20,.85)'; ctx.fill();
    ctx.strokeStyle = '#7ad04b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.moveTo(z.x + Math.cos(a) * 9, z.y + Math.sin(a) * 9); ctx.lineTo(z.x + Math.cos(a) * 14, z.y + Math.sin(a) * 14); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(z.x, z.y, 3.5, 0, 7); ctx.fillStyle = '#b6f07c'; ctx.fill();
  }
};

Object.assign(ZONE_DRAW, KIT_ZONE, SHAMAN_ZONE);
ZONE_DRAW.holynova = () => {};   /* the Priest's Holy nova: played when she casts it (game.js ultCue, fx/holy.js) */
/* the Ranger form's Ricochet ring: a ring of spinning wind (fx/gale.js); the flat gold ring only if it can't play */
ZONE_DRAW.ricochet = (ctx, z) => { if (!hidden(z) && !drawShot(ctx, 'windRing', z, z.x, z.y, 0, null, false, { tint: 'gold', R: z.r / drawScale('windRing'), left: z.t, life: z.life })) KIT_ZONE.ricochet(ctx, z); };

function poly(ctx, x, y, r, n, rot) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i * 2 * Math.PI / n, px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/* A cheap, stable hash per tile: the same map always gets the same trees and rocks. */
function tileHash(seed, x, y) {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* Scenery for one tile outside the map: a tree, a rock, a grass tuft or nothing. Drawn in tile-local coordinates. */
function scenery(ctx, x, y, r) {
  const px = x * T, py = y * T, ox = (tileHash(r * 1e9, x, y) - 0.5) * 12, oy = (tileHash(r * 7e8, y, x) - 0.5) * 12;
  if (r < 0.10) {                         /* tree */
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(px + 22 + ox, py + 25 + oy, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e3a26'; ctx.beginPath(); ctx.arc(px + 20 + ox, py + 20 + oy, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#285034'; ctx.beginPath(); ctx.arc(px + 17 + ox, py + 17 + oy, 8, 0, 7); ctx.fill();
  } else if (r < 0.15) {                  /* rock */
    ctx.fillStyle = '#4a5450'; ctx.beginPath(); ctx.arc(px + 20 + ox, py + 22 + oy, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#5f6a65'; ctx.beginPath(); ctx.arc(px + 18 + ox, py + 20 + oy, 4, 0, 7); ctx.fill();
  } else if (r < 0.32) {                  /* grass tuft */
    ctx.strokeStyle = '#3b5c45'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(px + 20 + ox + i * 4, py + 26 + oy); ctx.lineTo(px + 20 + ox + i * 6, py + 18 + oy); }
    ctx.stroke();
  }
}

/* ---- The painted board: the map and a margin of forest around it, drawn once per map from the tile sheet ----------------
   Grass on the map, forest floor outside, the dirt road (autotiled: each road tile picks its mask and edge from which of its
   8 neighbours are road too) and trees, bushes and rocks in the forest. Drawn at the art's 64 pixels per tile into an
   offscreen canvas, then scaled to the map with smoothing off. */
/* The land painted around the map, in tiles: wide to the sides and far behind, less in front (the camera looks over it).
   Multiples of 4, the forest texture's repeat, so the board view can carry the forest on past them without a seam. */
const MARGIN = { side: 12, back: 16, front: 8 }, TS = T * ART_PX;   /* a tile's art px in the ground's picture: the board's 1:1 (pixels.js) */
const DECO = [[0.08, 'deco_tree', 1.1], [0.12, 'deco_tree_2', 1.1], [0.17, 'deco_bush', 0.55], [0.2, 'deco_rock', 0.55], [0.24, 'deco_flowers', 0.5], [0.26, 'deco_mushrooms', 0.5]];
let board = null;
const mod4 = n => ((n % 4) + 4) % 4;
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function roadCells(g, x0, x1) {
  const set = new Set(g.path.map(([x, y]) => x + ',' + y)), start = g.path[0], end = g.path[g.path.length - 1];
  for (let x = x0; x < 0; x++) set.add(x + ',' + start[1]);
  for (let x = COLS; x < x1; x++) set.add(x + ',' + end[1]);
  return set;
}
function paintBoard(g) {
  const tr = terrain();
  if (tr === 'wait') return null;
  return tr ? paintTerrain(g, tr) : paintOldBoard(g, tileSheet());
}
/* How much a piece of scenery bends in the wind (wind.js): a tree fully, a bush half, rocks, flowers and mushrooms not. */
const swayOf = name => (/tree/.test(name) ? 1 : /bush/.test(name) ? 0.5 : 0);
/* Scenery in the forest around the map (never on the map or the road): standing sprites, kept with their world position
   (of the foot) and world size, see drawScenery. table: [chance up to, sprite, size in tiles]. */
function placeScenery(g, table, imgs, x0, y0, w, h, on, inMap, seed) {
  const scenery = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (inMap(x, y) || on(x, y) || on(x, y - 1) || on(x, y + 1)) continue;
    const r = tileHash(seed, x, y), d = table.findIndex(e => r < e[0]);
    if (d < 0) continue;
    if (table[d][2] > 1 && y >= ROWS && y <= ROWS + 1 && x >= -1 && x <= COLS) continue;   /* no tall tree right in front of the board: it would hide the near row */
    const img = imgs[d], s = TS * table[d][2], ox = (tileHash(r * 1e9, x, y) - 0.5) * 16, oy = (tileHash(r * 7e8, y, x) - 0.5) * 12;
    scenery.push({ img, x: x * T + T / 2 + ox * T / TS, y: (y + 1) * T + oy * T / TS, s: s * T / TS, big: table[d][2] > 1, sway: swayOf(table[d][1]) });
  }
  scenery.sort((a, b) => a.y - b.y);
  return scenery;
}
/* The forest around the map, for the Pixel Lab terrain: thick far out, thinning toward the map (trees get rarer, bushes,
   rocks, flowers and mushrooms take over near its edge), plus a few small things on the map itself (flowers, mushrooms,
   a stone, a little bush) so the field is not cut off from the land around it; few enough not to get in the way. Never
   on the road or right beside it, no tall tree right in front of the board. Same layout every time for a map (seeded).
   DECO2 order: oak, pine, bush, rock, flowers, mushrooms. */
const SMALL = [[0.35, 2], [0.55, 3], [0.8, 4], [1, 5]];   /* [chance up to, DECO2 index]: bush, rock, flowers, mushrooms */
const FIELD = [[0.4, 4], [0.65, 5], [0.85, 3], [1, 2]];   /* on the map: mostly flowers and mushrooms */
function placeForest(imgs, x0, y0, w, h, on, inMap, seed) {
  const out = [], put = (d, x, y, k, ox, oy) => {
    const s = TS * DECO2[d][2] * k;
    out.push({ img: imgs[d], x: x * T + T / 2 + ox * T / TS, y: (y + 1) * T + oy * T / TS, s: s * T / TS, big: DECO2[d][2] > 1, sway: swayOf(DECO2[d][1]) });
  };
  const pick = (table, r) => table.find(e => r < e[0])[1];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (on(x, y) || on(x, y - 1) || on(x, y + 1)) continue;
    const r = tileHash(seed, x, y), r2 = tileHash(r * 1e9, x, y), r3 = tileHash(r * 7e8, y, x), ox = (r2 - 0.5) * 18, oy = (r3 - 0.5) * 14;
    if (inMap(x, y)) {                                     /* the field: a handful of small things */
      if (r < 0.045) put(pick(FIELD, r2), x, y, 0.75, ox, oy * 0.5 - 18);
      continue;
    }
    const dx = x < 0 ? -x : x >= COLS ? x - COLS + 1 : 0, dy = y < 0 ? -y : y >= ROWS ? y - ROWS + 1 : 0, d = Math.max(dx, dy);
    const front = y >= ROWS && y <= ROWS + 1 && x >= -1 && x <= COLS;   /* right in front of the board: nothing tall */
    const tree = front ? 0 : Math.min(0.85, Math.max(0, (d - 1) * 0.15)), small = d <= 3 ? 0.14 : 0.06;
    if (r < tree) {
      put(r2 < 0.55 ? 0 : 1, x, y, 0.9 + r3 * 0.25, ox, oy);
      if (d >= 5 && tileHash(r * 3e9, x, y) < tree * 0.7) put(r3 < 0.5 ? 0 : 1, x, y, 0.85 + r2 * 0.25, -ox - 14, oy - 22);   /* thick: a second tree behind */
    } else if (r < tree + small) put(pick(SMALL, r2), x, y, 0.9 + r3 * 0.2, ox, oy);
  }
  out.sort((a, b) => a.y - b.y);
  return out;
}
/* How the map's grass fades into the forest floor: fully grass on the map, then over FADE_T tiles past its edge less and
   less, along a wobbly line (smooth noise) so it does not read as a rectangle. Worked out in blocks of 4 px, each kept or
   dropped at random by how far along the fade it is, so the fade is made of pixels like the art (no blur). Cuts the grass canvas (gx) down to the fade, in
   place. */
const FADE_T = 2.5, FB = 4;
function grassFade(gx, x0, y0, w, h, seed) {
  const bw = w * TS / FB, bh = h * TS / FB, per = TS / FB;   /* blocks across, blocks per tile */
  const m = makeCanvas(bw, bh), mx = m && m.getContext('2d');
  if (!mx || !mx.createImageData) return false;
  const img = mx.createImageData(bw, bh), d = img && img.data;
  if (!d) return false;
  const smooth = t => t * t * (3 - 2 * t);
  const noise = (x, y) => {   /* value noise, about one bump per 1.3 tiles, in [-1, 1] */
    const fx = x / 1.3, fy = y / 1.3, ix = Math.floor(fx), iy = Math.floor(fy), ax = smooth(fx - ix), ay = smooth(fy - iy);
    const n = (i, j) => tileHash(seed + 31, i, j);
    const top = n(ix, iy) + (n(ix + 1, iy) - n(ix, iy)) * ax, bot = n(ix, iy + 1) + (n(ix + 1, iy + 1) - n(ix, iy + 1)) * ax;
    return (top + (bot - top) * ay) * 2 - 1;
  };
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    const wx = x0 + (bx + 0.5) / per, wy = y0 + (by + 0.5) / per;   /* in tiles */
    const ox = wx < 0 ? -wx : wx > COLS ? wx - COLS : 0, oy = wy < 0 ? -wy : wy > ROWS ? wy - ROWS : 0, dist = Math.hypot(ox, oy);
    if (dist > FADE_T + 1) continue;
    const a = dist <= 0 ? 1 : Math.max(0, Math.min(1, 1 - (dist + noise(wx, wy) * 0.8) / FADE_T));
    if (a > tileHash(seed + 57, bx, by)) d[(by * bw + bx) * 4 + 3] = 255;   /* a random threshold per block: an uneven, grassy edge rather than a pattern */
  }
  mx.putImageData(img, 0, 0);
  gx.globalCompositeOperation = 'destination-in';
  gx.imageSmoothingEnabled = false;
  gx.drawImage(m, 0, 0, bw * FB, bh * FB);
  gx.globalCompositeOperation = 'source-over';
  return true;
}
/* The Pixel Lab terrain (sprites.js terrain()): Wang tiles picked by their corners. The tiles sit on a grid shifted by half
   a tile, so each one's corners are the centres of four map cells, and a corner is grass unless its cell is road: the road
   runs through the middle of its cells, with the grass bank (part of the art) along its edges. The forest floor outside
   the map is the same set, darkened; the map's grass is drawn over it, clipped to the map. The all-grass and all-road
   tiles have variants, picked so the pattern repeats every 4 tiles (the board view repeats its outer 4-tile bands). */
const DECO2 = [[0.07, 'deco2_tree_oak', 1.55], [0.12, 'deco2_tree_pine', 1.7], [0.16, 'deco2_bush', 0.8], [0.19, 'deco2_rock', 0.75], [0.23, 'deco2_flowers', 0.55], [0.25, 'deco2_mushrooms', 0.5]];
function paintTerrain(g, tr) {
  const deco = DECO2.map(d => sprite(d[1]));
  if (deco.some(d => !d)) return null;
  const x0 = -MARGIN.side, y0 = -MARGIN.back, w = COLS + 2 * MARGIN.side, h = ROWS + MARGIN.back + MARGIN.front;
  const c = makeCanvas(w * TS, h * TS);
  if (!c) return null;
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  let tx = cx;   /* the canvas tiles are drawn into */
  const tile = (name, dx, dy) => {
    const i = tr.index[name];
    if (i === undefined) return false;
    tx.drawImage(tr.img, (i % tr.columns) * tr.size, Math.floor(i / tr.columns) * tr.size, tr.size, tr.size, dx, dy, TS, TS);
    return true;
  };
  const road = roadCells(g, x0 - 1, x0 + w + 1), on = (x, y) => road.has(x + ',' + y), seed = g.seed || 1;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  /* plain tiles most of the time, a variant (flowers, stones, clover, leaves; on the road a damp patch, ruts, a stone) now and then */
  const VAR = { 15: ['15', '15', '15', '15', '15_1', '15_2', '15_3', '15_4', '15_5', '15_6'], 0: ['0', '0', '0', '0_1', '0_2', '0_3'] };
  /* The forest floor everywhere, then the map's grass on its own canvas, faded out over a few tiles past the map's edge
     (a ragged, dithered edge, see grassFade) and laid over it: no hard border between the field and the land around. */
  const gc = makeCanvas(w * TS, h * TS), gx = gc && gc.getContext('2d');
  for (const pre of gc ? ['f', 'g'] : ['f']) {
    tx = pre === 'g' ? gx : cx;
    if (pre === 'g') gx.imageSmoothingEnabled = false;
    for (let vy = y0; vy <= y0 + h; vy++) for (let vx = x0; vx <= x0 + w; vx++) {
      if (pre === 'g' && (vx < -FADE_T - 1 || vy < -FADE_T - 1 || vx > COLS + FADE_T + 1 || vy > ROWS + FADE_T + 1)) continue;
      const m = (on(vx - 1, vy - 1) ? 0 : 8) + (on(vx, vy - 1) ? 0 : 4) + (on(vx - 1, vy) ? 0 : 2) + (on(vx, vy) ? 0 : 1);
      /* the forest is repeated past the painted land in 4-tile bands, so its picks repeat every 4 tiles; the map's are free */
      const r = pre === 'g' ? tileHash(seed + 7, vx, vy) : tileHash(seed, mod4(vx), mod4(vy));
      const vars = VAR[m], key = vars ? vars[Math.floor(r * vars.length)] : String(m);
      const dx = (vx - x0) * TS - TS / 2, dy = (vy - y0) * TS - TS / 2;
      if (!tile(pre + key, dx, dy)) tile(pre + m, dx, dy);
    }
  }
  if (gc && grassFade(gx, x0, y0, w, h, seed)) cx.drawImage(gc, 0, 0);
  const scenery = placeForest(deco, x0, y0, w, h, on, inMap, seed);
  return { c, g, path: g.path, x0, y0, w, h, scenery };
}
function paintOldBoard(g, sh) {
  if (!sh) return null;
  const deco = DECO.map(d => sprite(d[1]));
  if (deco.some(d => !d)) return null;
  const x0 = -MARGIN.side, y0 = -MARGIN.back, w = COLS + 2 * MARGIN.side, h = ROWS + MARGIN.back + MARGIN.front;
  const c = makeCanvas(w * TS, h * TS), tmp = makeCanvas(TS, TS), mask = makeCanvas(w * TS, h * TS);
  if (!c || !tmp) return null;
  const cx = c.getContext('2d'), tx = tmp.getContext('2d'), mx = mask && mask.getContext('2d');
  cx.imageSmoothingEnabled = false; tx.imageSmoothingEnabled = false;
  const tile = (ctx, name, dx, dy) => {
    const i = sh.index[name];
    if (i === undefined) return;
    ctx.drawImage(sh.img, (i % sh.columns) * sh.size, Math.floor(i / sh.columns) * sh.size, sh.size, sh.size, dx, dy, TS, TS);
  };
  const road = roadCells(g, x0, x0 + w), on = (x, y) => road.has(x + ',' + y), seed = g.seed || 1;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const px = (x - x0) * TS, py = (y - y0) * TS, slice = mod4(y) * 4 + mod4(x), ground = (inMap(x, y) ? 'grass_' : 'forest_') + slice;
    tile(cx, ground, px, py);
    if (!on(x, y)) continue;
    const n = { N: on(x, y - 1), E: on(x + 1, y), S: on(x, y + 1), W: on(x - 1, y) };
    const key = ['N', 'E', 'S', 'W'].filter(k => n[k]).concat(
      [['NE', 'N', 'E', 1, -1], ['SE', 'S', 'E', 1, 1], ['SW', 'S', 'W', -1, 1], ['NW', 'N', 'W', -1, -1]]
        .filter(([, a, b, dx, dy]) => n[a] && n[b] && on(x + dx, y + dy)).map(d => d[0])).join('') || 'none';
    tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, TS, TS);
    tile(tx, 'dirt_' + slice, 0, 0);
    tx.globalCompositeOperation = 'destination-in'; tile(tx, 'pathmask_' + key, 0, 0);
    tx.globalCompositeOperation = 'source-over';
    cx.drawImage(tmp, px, py);
    tile(cx, 'pathedge_' + key, px, py);
    if (mx) tile(mx, 'pathmask_' + key, px, py);
  }
  if (mx) roadBanks(cx, mx, w * TS, h * TS);
  const scenery = placeScenery(g, DECO, deco, x0, y0, w, h, on, inMap, seed);
  return { c, g, path: g.path, x0, y0, w, h, scenery };
}
/* The board for this map: painted once (when the tiles have loaded) and kept until the map changes. */
function boardFor(g) {
  if (board && board.g === g && board.path === g.path) return board;
  const b = paintBoard(g);
  if (b) board = b;
  return b;
}

/* The road lies a little lower than the grass (2.5D): along the road's far edge (where grass is just above the road, in
   the painted board) the grass bank shows as a strip of dark soil, with a soft shadow falling onto the road below it.
   Worked out per pixel from the road's mask, so it follows the painted, ragged edge. */
const BANK = 7, BANK_SHADE = 6;
function roadBanks(cx, mx, W, H) {
  let img, m;
  try { img = cx.getImageData(0, 0, W, H); m = mx.getImageData(0, 0, W, H).data; } catch (e) { return; }
  const d = img.data, road = i => m[i * 4 + 3] > 127;
  for (let x = 0; x < W; x++) {
    let run = 0;   /* road pixels since the last grass pixel above, going down this column */
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (!road(i)) { run = 0; continue; }
      run++;
      if (run === 0 || run > BANK + BANK_SHADE) continue;
      const k = i * 4;
      if (run <= BANK) {               /* the bank: dark soil, a little lighter at its top lip */
        const a = run === 1 ? 0.55 : 0.78;
        d[k] = d[k] * (1 - a) + 58 * a; d[k + 1] = d[k + 1] * (1 - a) + 36 * a; d[k + 2] = d[k + 2] * (1 - a) + 24 * a;
      } else {                           /* its shadow on the road, fading out */
        const a = 0.28 * (1 - (run - BANK) / (BANK_SHADE + 1));
        d[k] *= 1 - a; d[k + 1] *= 1 - a; d[k + 2] *= 1 - a;
      }
    }
  }
  cx.putImageData(img, 0, 0);
}

/* HERO_FOOT: where a hero's feet stand, below its tile's centre (world px). */
const HERO_FOOT = T * 0.3;
/* The way a hero faces: toward its last target (the art faces left), 1 right, -1 left. */
export const heroFace = (v, t) => { const sw = v.swings && v.swings.get(t.id); return sw && Math.cos(sw.ang) > 0 ? 1 : -1; };
/* The ready wings (Dec 12: up until the ultimate is used, turning with the hero): drawn behind the hero every frame while
   its energy is full; false when they are not shown (Fewer effects, an echo). readySince: when they came up, so the
   ultimate can start from them (wingsReady). */
const readySince = new Map();
function wingsUp(ctx, t, v) {
  if (calm() || t.echoOf) return false;
  const key = 'ultReady:' + t.id;
  if (!drawShot(ctx, 'ultReady', key, t.x, t.y + HERO_FOOT, 0, unsquash, false, { face: heroFace(v, t), color: castColor(t.def) })) return false;
  if (!readySince.has(t.id)) readySince.set(t.id, performance.now() / 1000);
  return true;
}
/* Whether a hero's ready wings have been up long enough to be seen (then the ultimate folds them in first). */
export function wingsReady(id) {
  const s = readySince.get(id); readySince.delete(id);
  return s !== undefined && performance.now() / 1000 - s > 0.25;
}
/* Timed buffs (Dec 12: a visual cue for each): an aura rising around the hero while it lasts (fx/cues.js BUFF_AURA),
   drawn over the figure (its back half dimmer, as if behind): flames for Frenzy, leaves for Nature's grasp, motes of the
   buff's colour for the others. Two at most. */
const buffColor = b => (b.id === 'frenzy' ? 'rgba(229,100,90,.85)' : b.id === 'grasp' ? 'rgba(143,191,90,.8)' : BUFF_COLOR[b.id] || 'rgba(127,179,255,.5)');
function buffAuras(ctx, t) {
  t.buffs.filter(b => b.id !== 'frenzy' && !MARKS[b.id]).slice(0, 2).forEach(b => drawShot(ctx, 'buffAura', 'buff:' + b.id + ':' + t.id, t.x, t.y + HERO_FOOT, 0, unsquash, false, { kind: b.id === 'grasp' ? b.id : 'motes', color: buffColor(b) }));   /* Frenzy: its aura, behind him (rageGlow); buffs with their own particles: buffMarks */
}
/* Frenzy (Dec 14: "the ult should be well telegraphed to know when the buf its active, it should be obvious and easy to
   spot"; he picked a red glow round his body, tall flames, blood red, a flicker near the end, burst in and puff out):
   - a blood-red outline hugging his figure: the figure's own shape in red, one and two art px out, under the figure, so only
     its rim shows. It beats like a heart (two thumps, a rest: timing), and starts thick and white-hot, settling to red in
     0.35 s (the burst: anticipation done by the war cry, then squash back to size);
   - it flickers on and off in the buff's last second, so the end is seen coming;
   - when it ends, a puff of dark red smoke off him (fx/cues.js RAGE_PUFF). */
const TAU = Math.PI * 2;
const FRENZY_END = 1.2;   /* game seconds left when it starts to flicker */
/* in its last seconds it pulses, smoothly (Dec 14: the hard on/off "cuts"), quicker as the end nears */
const endFlicker = b => (b.t < FRENZY_END ? 0.6 + 0.4 * Math.cos(performance.now() / 1000 * TAU * (3 + 3 * (1 - b.t / FRENZY_END))) : 1);
/* The buffs that wear it, first found wins: Frenzy blood red. (Rally wore it in royal blue for a day, v0.149.0; Dec 15 it
   moved to a quiet mark of its own, buffMarks.) pal: the aura's colours (fx/cues.js). */
const GLOWS = [
  { id: 'frenzy', pal: 'blood', rim: ['#ff3a40', '#7a0a12', '#ffd8d0'] },
];
const rageOn = new Map();   /* hero id -> [when its glow started (real s), which] */
const RING = Object.fromEntries([2, 4, 5].map(d => [d, Array.from({ length: 12 }, (_, i) => [Math.round(d * Math.cos(i * Math.PI / 6)), Math.round(d * Math.sin(i * Math.PI / 6))])]));
let OUTLINE = null;          /* while set, drawAnimFrame draws the figure's shape in this colour, as a ring of offsets (art px), or as it is */
function heartbeat(s) { const ph = s % 0.9, bump = (c, w) => Math.exp(-(((ph - c) / w) ** 2)); return Math.min(1, bump(0.05, 0.05) + 0.6 * bump(0.24, 0.05)); }
/* His outline, from his own picture (Dec 14: "make it fit the berserker"): the first idle frame, row by row up from his feet,
   [left, right] of its opaque pixels in art px from his foot (null where a row is empty). The aura is shaped round it. */
const SILHOUETTES = new Map();
function silhouette(A) {
  const name = A.idle.name;
  if (SILHOUETTES.has(name)) return SILHOUETTES.get(name);
  const img = sprite(name);
  if (!img || !img.width || typeof document === 'undefined') return null;
  const fr = A.frame, c = document.createElement('canvas'); c.width = fr; c.height = fr;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, fr, fr, 0, 0, fr, fr);
  const d = x.getImageData(0, 0, fr, fr).data, rows = [];
  for (let y = A.foot[1]; y >= 0; y--) {
    let l = Infinity, r = -Infinity;
    for (let i = 0; i < fr; i++) if (d[(y * fr + i) * 4 + 3] > 40) { if (i < l) l = i; r = i; }
    rows.push(l === Infinity ? null : [l - A.foot[0], r - A.foot[0]]);
  }
  while (rows.length && !rows[rows.length - 1]) rows.pop();
  SILHOUETTES.set(name, rows);
  return rows;
}
/* Buffs with particles of their own (buff-marks.js): each its own shape and colours rising round the hero, over the
   figure; quiet: no aura, no burst; they pulse smoothly in the buff's last seconds (endFlicker). Up to 3 at once. */
function buffMarks(ctx, t, anim, act) {
  if (!t.buffs || !anim || calm()) return;
  const rows = silhouette(anim), artK = snapK((T * anim.tiles) / anim.height);
  const top = ((rows ? rows.length : anim.height) * artK) / SLASH_K;   /* his real height (his picture's top row), in their px */
  for (const b of markedBuffs(t.buffs)) if (MARKS[b.id].use) { if (!(act && act.wait)) drawShot(ctx, MARKS[b.id].use, 'mark:' + b.id + ':' + t.id, t.x, t.y + HERO_FOOT, 0, unsquash, false, { left: b.t }); } else drawShot(ctx, 'buffMark', 'mark:' + b.id + ':' + t.id, t.x, t.y + HERO_FOOT, 0, unsquash, false, { kind: b.id, pal: MARKS[b.id].pal, k: endFlicker(b), top, more: !!b.paid });
}
/* Light standing in a hero like water in a glass (Dec 22, the Rally reaching him; juice.js act): his own shape in light up to
   f.level of his height, brighter near its wavy top, the top itself a white line; f.white: all of him, white. Hard pixels: the
   shape is cut in columns of whole board px. */
function fillGlass(ctx, t, anim, f, figure) {
  const px = 0.5, foot = t.y + HERO_FOOT + px, top = foot - f.level * (T * anim.tiles + 2) * unsquash(), wide = 72;
  if (f.white) { OUTLINE = { col: '#ffffff' }; figure(); OUTLINE = null; return; }
  for (const [from, to, col, a] of GLASS) {   /* from, to: board px under the wavy top */
    if (top + from * px > foot + 4) continue;
    ctx.save(); ctx.beginPath();
    for (let x = -wide; x < wide; x += 1) { const y = Math.round((top + glassWave(x, f.t)) / px) * px + from * px, h = Math.min(to * px - from * px, foot + 12 - y); if (h > 0) ctx.rect(Math.round(t.x) + x, y, 1, h); }
    ctx.clip(); ctx.globalAlpha *= f.k * a; OUTLINE = { col }; figure(); OUTLINE = null; ctx.restore();
  }
}
/* the line of light round him as it settles, under the figure (k 1 to 0, in flat steps) */
function lightRim(ctx, k, figure) {
  for (const [col, d, a] of [['#62a8ff', 4, 0.55], ['#e6f5ff', 2, 1]]) { ctx.save(); ctx.globalAlpha *= a * Math.ceil(k * 4) / 4; OUTLINE = { col, offs: RING[d] }; figure(); OUTLINE = null; ctx.restore(); }
}
/* What lives round an evolved form (fx/presence.js): its shards, rocks, embers, notes, behind him and in front, mirrored
   with him, following his staff or hand through an attack. The sprites need no effects of their own. */
const POSE = new WeakMap();   /* hero -> how he was last drawn: { flip, frame (of his attack, -1 idle), hit (s since it) } */
const poseOf = t => { let p = POSE.get(t); if (!p) POSE.set(t, p = { flip: false, frame: -1, hit: 9 }); return p; };
const LIVES = { back: new WeakMap(), front: new WeakMap() };
function presence(ctx, t, anim, part) {
  if (!anim || !anim.form || !PRESENCE[anim.id] || calm() || (part === 'back' && !hasBack(anim.id))) return;
  let live = LIVES[part].get(t); if (!live) LIVES[part].set(t, live = { part, id: t.id });
  const p = poseOf(t); live.form = anim.id; live.foot = anim.foot; live.flip = p.flip; live.frame = p.frame; live.hit = p.hit;
  drawShot(ctx, 'presence', live, t.x, t.y + HERO_FOOT, 0, unsquash, false, live);
}
/* Dec 21: while the Sentinel holds his barricade (bent over his planted sword, POSES), a rim of his gold round him, beating
   with the seam that runs from his blade to the stone (fx/forms-ult.js PLANT_SEAM) */
function holdGlow(ctx, t, figure, v) {
  const sw = v && v.swings && v.swings.get(t.id);
  if (!sw || sw.pose !== 'barricade' || !posing(sw) || calm()) return;
  const u = sw.at || 0, k = Math.min(1, u / 0.08) * Math.max(0, Math.min(1, ((sw.hold || 1) + 0.1 - u) / 0.25)), beat = 0.6 + 0.4 * Math.max(0, Math.sin((u - 0.06) * TAU * 1.6));
  for (const [col, d, a] of [['#ffe27a', 4, 0.45 * beat], ['#ffc23a', 2, 0.95]]) { ctx.save(); ctx.globalAlpha *= a * k; OUTLINE = { col, offs: RING[d] }; figure(); OUTLINE = null; ctx.restore(); }
}
/* Dec 21: while the Berserker's Frenzy lasts, his eyes burn and steam rises off him (fx/forms-ult.js FRENZY_FACE), over his figure */
function frenzyFace(ctx, t, anim, v) {
  if (!anim || anim.id !== 'berserker' || calm() || !t.buffs) return;
  const b = t.buffs.find(x => x.id === 'frenzy' && x.t > 0); if (!b) return;
  drawShot(ctx, 'frenzyFace', 'frenzyFace:' + t.id, t.x, t.y + HERO_FOOT, 0, unsquash, false, { k: endFlicker(b), face: heroFace(v, t) });
}
function rageGlow(ctx, t, anim, figure, v) {
  let b = null, g = null;
  if (t.buffs) for (const G of GLOWS) { b = t.buffs.find(x => x.id === G.id && x.t > 0); if (b) { g = G; break; } }
  const now = performance.now() / 1000, on = rageOn.get(t.id);
  if (on && (!g || on[1] !== g)) { rageOn.delete(t.id); if (!calm()) pfxOn('ragePuff', t.x, t.y + HERO_FOOT, 0, null, { pal: on[1].pal }); }   /* puff out */
  if (!g) return;
  if (!rageOn.has(t.id)) rageOn.set(t.id, [now, g]);
  if (!anim || calm()) return;
  const [RIM_IN, RIM_OUT, RIM_HOT] = g.rim;
  const since = now - rageOn.get(t.id)[0], burst = Math.max(0, 1 - since / 0.35), k = endFlicker(b) * (0.6 + 0.4 * heartbeat(since));
  const ring = (col, d, alpha) => {   /* the figure's shape moved d art px every way round (a rounded ring of offsets) */
    ctx.save(); ctx.globalAlpha *= alpha;
    OUTLINE = { col, offs: RING[d] }; figure();   /* one draw: the ring is baked (juice.js ringed) */
    OUTLINE = null; ctx.restore();
  };
  const sw = v && v.swings && v.swings.get(t.id), flip = !!sw && Math.cos(sw.ang) > 0;   /* he faces right: his picture is mirrored (drawAnimated) */
  const artK = snapK((T * anim.tiles) / anim.height), shape = silhouette(anim);
  drawShot(ctx, 'rageAura', 'rageAura:' + g.id + ':' + t.id, t.x, t.y + HERO_FOOT, 0, unsquash, false, { k: endFlicker(b), beat: heartbeat(since), shape, flip, sc: artK / snapK(SIZE.small), pal: g.pal });   /* the aura, behind him, round his outline */
  if (burst > 0) ring(RIM_HOT, 5, burst);       /* the burst: a thick white-hot rim that shrinks back */
  ring(RIM_OUT, 4, 0.8 * k);                     /* the glow's dark outer edge */
  ring(burst > 0.5 ? RIM_HOT : RIM_IN, 2, k);    /* the bright rim against his figure, 2 art px wide */
}
/* An ultimate's spotlight (Dec 12: "the ultimates dont actually look like ultimates"): the ground darkens everywhere but
   round the hero, fast in (0.12 s), held while the column of light stands, slow out; drawn under the units and effects,
   so they stand out. spotOn(x, y, speed) from game.js; the times shrink with the game's speed. */
let spot = null;
export function spotOn(x, y, speed = 1) { spot = { x, y, t0: performance.now(), k: Math.max(1, speed) }; }
function drawSpot(ctx) {
  if (!spot || calm()) return;
  const s = (performance.now() - spot.t0) / 1000 * spot.k;
  if (s > 1.4) { spot = null; return; }
  const a = 0.55 * (s < 0.12 ? s / 0.12 : s < 0.6 ? 1 : 1 - (s - 0.6) / 0.8);
  const g = ctx.createRadialGradient(spot.x, spot.y, T * 0.6, spot.x, spot.y, T * 3.2);
  g.addColorStop(0, 'rgba(6,4,14,0)'); g.addColorStop(1, `rgba(6,4,14,${a.toFixed(3)})`);
  ctx.fillStyle = g; ctx.fillRect(-T, -T, MAP_W + 2 * T, MAP_H + 2 * T);
}
/* A soft oval shadow on the ground (drawn inside at(): the tilt makes it flat). */
function groundShadow(ctx, x, y, r) { at(ctx, x, y, () => { ctx.beginPath(); ctx.ellipse?.(x, y, r, r * 0.55, 0, 0, 7); ctx.fill(); }); }
/* A point of the picture (camera.js project) as an array, for lines and outlines drawn straight in the picture. */
const P = (x, y) => project(x, y);
/* A circle on the ground (a hero's range): each point of its edge goes through the camera, so the far half comes out
   smaller and flatter than the near half, as the game measures it (at() would scale it all by the middle's depth). */
function groundCircle(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, p = P(x + Math.cos(a) * r, y + Math.sin(a) * r); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  ctx.closePath();
}
function quad(ctx, x0, y0, x1, y1) {   /* a world rectangle as it looks through the camera (a trapezoid) */
  const a = P(x0, y0), b = P(x1, y0), c = P(x1, y1), d = P(x0, y1);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
}

/* The trees, bushes, rocks and flowers around the map stand upright on the ground (with a shadow), each with the
   perspective of where it stands. behind: the ones behind the map's near edge (drawn before the units), else the ones in
   front of it (drawn after them, so a tree in front covers the board edge). Only what is on screen is drawn. */
function drawScenery(ctx, v, b, behind) {
  if (!b || !b.scenery) return;
  const now = calm() ? null : performance.now() / 1000;   /* the wind runs on the real clock (wind.js) */
  const { cam } = v, X0 = -cam.x / cam.z - 60, X1 = (v.cw - cam.x) / cam.z + 60, Y0 = -cam.y / cam.z - 20, Y1 = (v.ch - cam.y) / cam.z + 80;
  for (const d of b.scenery) {
    if ((d.y <= MAP_H) !== behind) continue;
    const [X, Y] = project(d.x, d.y);
    if (X < X0 || X > X1 || Y < Y0 || Y > Y1) continue;
    at(ctx, d.x, d.y, () => {
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse?.(d.x + 2, d.y - 1, d.s * (d.big ? 0.32 : 0.36), d.s * 0.16, 0, 0, 7); ctx.fill();
      upright(ctx, d.x, d.y, () => drawSwaying(ctx, d, now));
    });
  }
}
/* A tree or bush bent by the wind: the top of the crown (its top 45%) shifted downwind by whole art pixels, the next quarter
   half as far, the trunk not at all, so the leaves move in clumps of pixels like hand-made animation. */
function drawSwaying(ctx, d, now) {
  const off = d.sway && now !== null ? swayAt(now, d.x, d.sway) : 0, img = d.img, S = img.width ? fitSize(d.s, img.width) : d.s;
  if (!off || !img.width) { ctx.drawImage(img, d.x - S / 2, d.y - S, S, S); return; }
  const iw = img.width, ih = img.height, px = S / iw, a = Math.round(ih * 0.45), b = Math.round(ih * 0.7), half = Math.round(off / 2);
  const part = (y0, y1, o) => ctx.drawImage(img, 0, y0, iw, y1 - y0, d.x - S / 2 + o * px, d.y - S + y0 * S / ih, S, (y1 - y0) * S / ih);
  part(0, a, off); part(a, b, half); part(b, ih, 0);
}

/* The zone's weather (pixelfx.js), on the real clock: laid over the land in the world, so it pans and zooms with the
   board instead of sticking to the screen (Dec 12). SKY_K world px an effect px (3 = 6 of the board's pixels): the
   320x180 picture covers the board and a band of land round it. */
const SKY_K = 3;
let skyT = 0;
function sky(ctx, v) {
  const now = performance.now() / 1000, dt = skyT ? Math.min(0.05, now - skyT) : 0;
  skyT = now;
  ctx.save(); if (pictureNow) ctx.setTransform(...pictureNow);
  drawWeather(ctx, dt, MAP_W / 2, MAP_H / 2, SKY_K);
  ctx.restore();
}
/* Leaves and dust blowing across the land (wind.js), over the units and the scenery, on the real clock. */
let windT = 0;
function blowWind(ctx, v) {
  if (calm()) return;
  const now = performance.now() / 1000, dt = windT ? now - windT : 0, { cam } = v;
  windT = now;
  tickWind(now, dt, -cam.x / cam.z, (v.cw - cam.x) / cam.z, -cam.y / cam.z, (v.ch - cam.y) / cam.z);
  drawWind(ctx, T / TS);
}

/* Air between the camera and the far side of the board: the back rows (and the land behind them) fade into a cool haze, so
   the board reads as going away from you. Drawn in the picture, over the ground, under the units. */
function haze(ctx, v) {
  const { cam } = v, X0 = -cam.x / cam.z, X1 = (v.cw - cam.x) / cam.z, top = Math.min(-cam.y / cam.z, P(0, -2 * T)[1]), end = P(0, MAP_H * 0.75)[1];
  const gr = ctx.createLinearGradient?.(0, top, 0, end);
  if (!gr) return;
  gr.addColorStop(0, 'rgba(22,36,62,.62)'); gr.addColorStop(0.45, 'rgba(22,36,62,.2)'); gr.addColorStop(1, 'rgba(22,36,62,0)');
  ctx.fillStyle = gr; ctx.fillRect(X0, top, X1 - X0, end - top);
}

/* The painted board (64 px a tile, flat from above) as seen through the camera, drawn into a screen-sized canvas one row
   of the screen at a time: each row shows one row of the board, narrowed by the perspective. Past the painted land the
   forest carries on (its outermost 4-tile bands repeat sideways, its back and front rows repeat in depth), so the world
   never ends on screen. Redrawn only when the camera or the screen changes. */
const PERIOD = 4 * T;
function boardView(b, v) {
  const { cam, cw, ch } = v, key = [cam.x, cam.y, cam.z, cam.ox, cam.oy, cw, ch].join();
  if (b.view && b.view.key === key) return b.view;
  const W = Math.ceil(cw), H = Math.ceil(ch);
  let c = b.view && b.view.c;
  if (!c || c.width !== W || c.height !== H) c = makeCanvas(W, H);
  if (!c) return null;
  const cx = c.getContext('2d'), src = b.c, k = TS / T, band = PERIOD * k;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); cx.imageSmoothingEnabled = false;
  const x0w = b.x0 * T, x1w = (b.x0 + b.w) * T, y0w = b.y0 * T, y1w = (b.y0 + b.h) * T, sx = X => X * cam.z + cam.x;
  for (let j = 0; j < H; j++) {
    const [, y] = unproject(0, (j + 0.5 - cam.y) / cam.z);
    if (y < -1e8) continue;                                   /* above the horizon */
    let yy = y;
    if (yy < y0w) yy = y0w + ((yy - y0w) % PERIOD + PERIOD) % PERIOD;
    else if (yy >= y1w) yy = y1w - PERIOD + ((yy - y1w) % PERIOD + PERIOD) % PERIOD;
    const sy = Math.min(src.height - 1, Math.floor((yy - y0w) * k));
    const L = Math.round(sx(P(x0w, y)[0])), R = Math.round(sx(P(x1w, y)[0])), bw = (R - L) * PERIOD / (x1w - x0w);
    if (bw < 0.5) continue;
    cx.drawImage(src, 0, sy, src.width, 1, L, j, R - L, 1);
    for (let x = L; x > 0; x -= bw) cx.drawImage(src, 0, sy, band, 1, Math.round(x - bw), j, Math.round(x) - Math.round(x - bw), 1);
    for (let x = R; x < W; x += bw) cx.drawImage(src, src.width - band, sy, band, 1, Math.round(x), j, Math.round(x + bw) - Math.round(x), 1);
  }
  b.view = { key, c };
  return b.view;
}

/* The playable map, plus land that carries on past its edges so the world does not stop at a hard line.
   Only the map itself can hold heroes; the land outside is darker, has no grid, and has scenery on it. */
function drawBoard(ctx, g, v) {
  const { cam } = v, end = g.path[g.path.length - 1], b = boardFor(g);
  const X0 = -cam.x / cam.z, Y0 = -cam.y / cam.z, X1 = (v.cw - cam.x) / cam.z, Y1 = (v.ch - cam.y) / cam.z;
  ctx.fillStyle = b ? '#1c3823' : '#243a2b'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);   /* past the painted margin */
  const view = b && boardView(b, v);
  if (view) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(view.c, X0, Y0, view.c.width / cam.z, view.c.height / cam.z);   /* the screen-sized view, back in the picture */
  } else {
    /* no art yet: the map and the road as plain shapes */
    ctx.fillStyle = '#2d4636'; quad(ctx, 0, 0, MAP_W, MAP_H); ctx.fill();
    ctx.fillStyle = '#9a8a62';
    for (const [cx, cy] of g.path) { quad(ctx, cx * T, cy * T, cx * T + T, cy * T + T); ctx.fill(); }
  }
  /* A grid on the map only while a hero is being placed or moved, so the tiles are easy to aim at: lines toward the far
     side converge, like the board. */
  if (v.placing || v.moving || v.tile) {
    ctx.strokeStyle = b ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < COLS; i++) { const a = P(i * T, 0), c = P(i * T, MAP_H); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); }
    for (let i = 1; i < ROWS; i++) { const a = P(0, i * T), c = P(MAP_W, i * T); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); }
    ctx.stroke();
  }
  ctx.fillStyle = '#e5645a'; quad(ctx, end[0] * T + T - 6, end[1] * T, end[0] * T + T, end[1] * T + T); ctx.fill();   /* the gate */
  /* The edge of the buildable area, while a hero is being placed or moved (with the grid): a soft shadow outside and a
     light line on it. The rest of the time the field blends into the land around it. */
  if (v.placing || v.moving || v.tile || !b) {
    quad(ctx, 0, 0, MAP_W, MAP_H);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

/* Health bars go from green (full) through yellow to red (almost dead). */
const hpColor = f => 'hsl(' + Math.round(Math.max(0, Math.min(1, f)) * 120) + ',72%,50%)';

/* Co-op: each player's colour (their heroes stand on a ring of it; the HUD and lobby use the same colours). */
export const PLAYER_COLORS = ['#4aa3ff', '#ff9a3c', '#7ad85b', '#e06bff'];

/* Everything is drawn into the picture (camera.js): the board and lines straight in it, and each unit, ring and effect in
   world coordinates around its own point with at() (sprites.js), so it gets the perspective of where it stands. */
let pictureNow = null;   /* the picture transform of this frame (drawHero draws inside at(); the range ring must not) */
let frameDt = 0;   /* this frame's game seconds, for the hit flashes (juice.js) */
/* One pixel size (pixels.js): the board is drawn into a picture at 1:1 (ART_PX art px per world px), then scaled up to the
   screen by a whole number with hard edges. For that drawing the view is the picture's: its size, no dpr, and the camera
   at 1:1, its offset on a whole pixel. */
let onePx = null;
export function draw(ctx, g, v) {
  const n = scaleOf(v.cam.z, v.dpr), cv = ctx.canvas, W = cv && cv.width, H = cv && cv.height;
  const bw = Math.ceil(W / n), bh = Math.ceil(H / n);
  if (W && (!onePx || onePx.width !== bw || onePx.height !== bh)) onePx = makeCanvas(bw, bh);
  const bx = W && onePx && onePx.getContext && onePx.getContext('2d');
  if (!bx || !bx.drawImage) { drawScene(ctx, g, v); return; }   /* no real canvas (the tests' stand-in) */
  const keep = { dpr: v.dpr, cw: v.cw, ch: v.ch, cam: v.cam }, s = v.dpr * v.cam.z / n;
  v.cam = { ...v.cam, z: s, x: Math.round(v.dpr * v.cam.x / n), y: Math.round(v.dpr * v.cam.y / n) };
  v.dpr = 1; v.cw = bw; v.ch = bh;
  try {
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, bw, bh);
    drawScene(bx, g, v);
  } finally { Object.assign(v, keep); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H); ctx.drawImage(onePx, 0, 0, bw * n, bh * n);
  ctx.restore();
}
function drawScene(ctx, g, v) {
  viewNow = v.paused ? 0 : (v.speed || 1);   /* the wolf's frames follow the game's speed */
  const { dpr, cam } = v, m = [dpr * cam.z, 0, 0, dpr * cam.z, dpr * cam.x, dpr * cam.y];
  frameDt = v.frameDt || 0;
  setView(cam.ox, cam.oy);                     /* where the camera is over the board (camera.js) */
  ctx.setTransform(...m); setPicture(m); pictureNow = m;
  ctx.imageSmoothingEnabled = false;           /* sharp pixel art at any zoom */
  drawBoard(ctx, g, v);
  drawScenery(ctx, v, board && board.g === g ? board : null, true);
  haze(ctx, v);
  const h = v.hover, inside = h && h[0] >= 0 && h[1] >= 0 && h[0] < COLS && h[1] < ROWS;
  if (h && !inside) {                    /* outside the map: show that heroes cannot go here */
    const x = h[0] * T, y = h[1] * T;
    ctx.strokeStyle = 'rgba(229,100,90,.7)'; ctx.lineWidth = 2;
    quad(ctx, x + 3, y + 3, x + T - 3, y + T - 3); ctx.stroke();
    const a = P(x + 12, y + 12), b = P(x + T - 12, y + T - 12), c = P(x + T - 12, y + 12), d = P(x + 12, y + T - 12);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
  }
  const there = inside && g.heroes.find(t => t.cx === h[0] && t.cy === h[1]);
  const swapWith = there && v.moving && there !== v.moving && (there.owner || 0) === (v.moving.owner || 0) ? there : null;
  if (swapWith) {                        /* dropping here swaps the two: the other one shown, faded, where the carried one was */
    ctx.globalAlpha = 0.45; drawHeroStill(ctx, swapWith.def, v.moving.x, v.moving.y); ctx.globalAlpha = 1;
  }
  if (inside && (v.moving || v.placing) && (!g.pathSet.has(h[0] + ',' + h[1]) || swapWith) && !(g.noBuild && g.noBuild.has(h[0] + ',' + h[1])) && (!there || swapWith)) {
    const mv = v.moving, range = mv ? mv.s.range : g.previewRange(v.sel), x = (h[0] + 0.5) * T, y = (h[1] + 0.5) * T;
    groundCircle(ctx, x, y, range); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
    if (mv) {
      ctx.globalAlpha = 0.5;
      if (!drawHeroStill(ctx, mv.def, x, y)) at(ctx, x, y, () => { ctx.fillStyle = mv.def.color; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
  }
  drawMapEffect(ctx, g);
  for (const t of g.tiles || []) drawTile(ctx, t.cx, t.cy, TILE_EFFECTS[t.effect].color, t.level, 1, t.effect);
  if (v.tile && inside && !g.pathSet.has(h[0] + ',' + h[1]) && !(g.noBuild && g.noBuild.has(h[0] + ',' + h[1]))) drawTile(ctx, h[0], h[1], TILE_EFFECTS[v.tile].color, 1, 0.6, v.tile);   /* where the one being bought would go */
  /* Zones lie on the ground: drawn before heroes and enemies, so puddles never cover them. */
  for (const z of g.zones || []) at(ctx, z.x, z.y, () => { if (!(ZONE_SPRITE[z.type] && ZONE_SPRITE[z.type](ctx, z))) (ZONE_DRAW[z.type] || ZONE_DRAW.storm)(ctx, z); });
  drawSpot(ctx);   /* an ultimate: the ground darkens round the hero for a moment (heroes, enemies and effects stay lit) */
  drawPixelFx(ctx, 'under', at, unsquash);   /* pixel effects on the ground (pixelfx.js) */
  /* Path previews: an echo of the hero runs the form's attack (js/engine/preview.js); its aura, pup, imp, ride and blink are
     drawn like the form's own. */
  const echoes = g.heroes.filter(t => t.echo).map(t => t.echo), withEchoes = echoes.length ? { heroes: g.heroes.concat(echoes), tick: g.tick } : g;
  drawAuras(ctx, withEchoes);
  /* Heroes and enemies stand on the board front to back: whoever is lower on the map (nearer) is drawn over the ones behind. */
  const units = [];
  for (const t of g.heroes) if (!t.def.flying) units.push({ y: t.y, hero: t });
  for (const e of g.enemies) units.push({ y: e.y, enemy: e });
  for (const p of standing()) units.push({ y: p.y + (p.use.foot || 0), fx: p });   /* and what stands there with them (the Commander's banner) */
  units.sort((a, b) => a.y - b.y);
  /* every unit's soft shadow on the ground first, so no shadow ever lies over another unit's body */
  ctx.fillStyle = 'rgba(6,14,10,.42)';
  for (const u of units) {
    if (u.fx) continue;
    if (u.hero) groundShadow(ctx, u.hero.x + 3, u.hero.y + HERO_FOOT + 2, 19);
    else { const e = u.enemy, look = ENEMY_ART[e.type], h = enemyHeight(e.type, T); groundShadow(ctx, e.x + 2, e.y + 3, h ? h * (e.type === 'runner' ? 0.36 : 0.3) : look ? look.s * 0.36 : e.def.radius); }
  }
  for (const u of units) {
    if (u.hero) drawHero(ctx, g, v, u.hero);
    else if (u.fx) drawPixelFx(ctx, 'stand', at, unsquash, u.fx);
    else {   /* n: a hit's push, sq: its squash, held: a critical hit's hit-stop (all drawn only) */
      const h0 = holdOf(u.enemy), e = h0 ? { ...u.enemy, x: h0.x, y: h0.y, d: h0.d } : u.enemy, n = pushOf(u.enemy), sq = squashOf(u.enemy), up = Math.round(raiseOf(u.enemy) * 2) / 2;   /* up: lifted (whole board px) */
      if (sq <= 0) continue;   /* kept unseen (a minion about to pop up, a boss mid-blink) */
      at(ctx, e.x, e.y, () => { if (n) ctx.translate(n[0], n[1]); if (up) ctx.translate(0, -up); if (sq !== 1) { ctx.translate(e.x, e.y); ctx.scale(1, sq); ctx.translate(-e.x, -e.y); } upright(ctx, e.x, e.y, () => drawEnemy(ctx, e)); });
    }
  }
  drawScenery(ctx, v, board && board.g === g ? board : null, false);
  blowWind(ctx, v);
  for (const t of g.heroes) if (t.wolf && t.def.kind === 'wolf') at(ctx, t.wolf.x, t.wolf.y, () => drawWolf(ctx, t));
  for (const t of g.heroes) if (t.spirits) for (const s of t.spirits) at(ctx, s.x, s.y, () => { ctx.globalAlpha = 0.55; drawWolf(ctx, { wolf: s, rage: 0 }, 0.9); ctx.globalAlpha = 1; });   /* The pack */
  for (const e of echoes) drawEcho(ctx, g, e);
  drawOaths(ctx, g, holdOf);   /* the Inquisitor's mist and seals */
  drawBombs(ctx, g);   /* Doom's living bombs on their carriers */
  drawDrains(ctx, g);   /* Soul drain, over the units */
  drawShamans(ctx, g, holdOf);   /* the Shaman's tornado, the Witch Doctor's links */
  drawMinions(ctx, withEchoes);
  /* Co-op guests: heroes placed or moved, still on their way to the host, faded where they will stand. */
  for (const p of v.pending || []) {
    const c = p.cmd, d = c.type === 'place' ? HEROES.find(h => h.id === c.hero) : c.type === 'move' ? (g.heroes.find(h => h.id === c.id) || {}).def : null;
    if (!d) continue;
    const x = (c.cx + 0.5) * T, y = (c.cy + 0.5) * T;
    ctx.globalAlpha = 0.5;
    if (!drawHeroStill(ctx, d, x, y)) at(ctx, x, y, () => { ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
  }
  const slashArt = sprite('fx_slash'), slash2 = sprite('fx_slash2');
  for (const s of v.vfx.slashes) if (!(s.delay > 0)) at(ctx, s.x, s.y, () => {
    const a = Math.max(0, s.t / s.ttl);
    if (s.h < Math.PI - 0.01 && (slash2 || slashArt)) {   /* a sword arc thrown out toward the target, with the hero's colour along it */
      if (slash2) {   /* fx_slash2 (Pixel Lab VFX): a crescent flung outward, its far end ~75 art px out, so it stops at the reach */
        const k = snapK(s.r / 75), F = FX.fx_slash2, f = Math.min(F.n - 1, Math.floor((1 - a) * F.n));
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);   /* lying on the ground like the old arc, so it lines up with the coloured one */
        ctx.drawImage(slash2, f * F.w, 0, F.w, F.h, -F.ax * k, -F.ay * k, F.w * k, F.h * k);
        ctx.restore();
      } else {
        const k = snapK(s.r / 50), f = Math.min(2, Math.floor((1 - a) * 3));
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        ctx.drawImage(slashArt, f * 64, 0, 64, 64, -12 * k, -32 * k, 64 * k, 64 * k);
        ctx.restore();
      }
      ctx.globalAlpha = a * 0.5; ctx.strokeStyle = s.c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.95, s.a - s.h * 0.8, s.a + s.h * 0.8); ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = a * 0.35;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.arc(s.x, s.y, s.r, s.a - s.h, s.a + s.h); ctx.closePath();
    ctx.fillStyle = s.c; ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = s.c; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.9, s.a - s.h, s.a + s.h); ctx.stroke();
    ctx.globalAlpha = 1;
  });
  /* beams join two points that can be far apart: drawn straight in the picture, as thick as the perspective at their middle */
  for (const b of v.vfx.beams) {
    const a = P(b.x1, b.y1), c = P(b.x2, b.y2);
    a[1] -= (b.l1 || 0) * scaleAt(b.y1); c[1] -= (b.l2 || 0) * scaleAt(b.y2);
    drawBolt(ctx, a, c, b, scaleAt((b.y1 + b.y2) / 2));
  }
  for (const p of g.projs) {
    const pv = projView(p);
    if (v.trails && !p.echo) { const o = p.owner, type = p.look === 'fusion' || p.type === 'orb' ? 'fusion' : p.damageType || (o && o.def && o.def.damageType) || 'physical'; trail(p, pv ? pv.x : p.x, pv ? pv.y : p.y, pv ? pv.lift : 0, type, frameDt, v.speed || 1); }   /* juice.js */
    if (!pv) { at(ctx, p.x, p.y, () => PROJ_DRAW[p.type](ctx, p)); continue; }
    at(ctx, pv.x, pv.y, () => { ctx.translate(pv.x - p.x, pv.y - p.y - pv.lift * unsquash()); PROJ_DRAW[p.type](ctx, p); });   /* lifted off the ground */
  }
  drawOrbitWind(ctx, g);   /* the Boomerang form's Spinning blade: the air turning round him */
  drawOrbMarks(ctx, g);   /* where the Mage's bomb will land */
  endSpears(g.projs);
  endSwords(g.projs);   /* the Commander's sword breaks up where its flight ends */
  drawPillars(ctx, g);   /* the Sentinel's stone pillars */
  for (const t of g.heroes) if (t.def.flying) drawHero(ctx, g, v, t);   /* the Archangel flies over the enemies on the path */
  for (const a of v.vfx.anims || []) at(ctx, a.x, a.y, () => {
    const F = FX[a.name], grow = F && F.grow ? GROW : 0, f = a.t < grow ? 0 : Math.floor((a.t - grow) / (a.dur - grow) * a.frames);   /* the frames play after it has opened */
    if (a.k) {   /* fading out over its last 40% */
      ctx.globalAlpha = Math.max(0, Math.min(1, (1 - a.t / a.dur) / 0.4));
      drawFx(ctx, a.name, f, a.x, a.y - a.lift * unsquash(), a.k, 0, grow ? a.t / grow : 1);
      ctx.globalAlpha = 1;
    }
    else { if (a.t < (FLICKER[a.name] || 0)) ctx.globalAlpha = 0.35;   /* a bolt flickers faintly before it strikes */
      drawSprite(ctx, a.name, a.x, a.y, a.s, 0, f, a.frames); ctx.globalAlpha = 1; }
  });
  for (const z of g.zones || []) if (SKY[z.type]) at(ctx, z.x, z.y, () => SKY[z.type](ctx, z));   /* what falls from the sky, over the units */
  drawShades(ctx);   /* the Assassin's clones */
  drawPixelFx(ctx, 'over', at, unsquash);   /* pixel effects over the units (pixelfx.js) */
  drawJuice(ctx, m);   /* chunks, glints, puffs and rings (juice.js) */
  drawTints(ctx);   /* a colour over the whole board for a moment (the Inferno's red) */
  sky(ctx, v);
}

/* A colour over the whole board for a moment (Dec 15: the Inferno "turns the screen reddish"): it rises quickly, holds,
   then fades (secs, real time). Multiplied in, so the board takes on its colour, with a little of its light added. */
const tints = [];
export function tintScreen(color, secs) { tints.push({ color, secs, t0: performance.now() }); }
function drawTints(ctx) {
  for (let i = tints.length - 1; i >= 0; i--) {
    const q = tints[i], u = (performance.now() - q.t0) / 1000 / q.secs;
    if (u >= 1) { tints.splice(i, 1); continue; }
    const a = u < 0.12 ? u / 0.12 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.55 * a; ctx.fillStyle = q.color;
    quad(ctx, -MAP_W, -MAP_H, 2 * MAP_W, 2 * MAP_H); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.08 * a; ctx.fill(); ctx.restore();
  }
}

/* The map's effect on the ground: brambles on the tiles that cannot be used, the Ley tiles' glow, the mud on the road, fog. */
function drawMapEffect(ctx, g) {
  const e = MAP_EFFECTS[g.mapEffect];
  if (!e) return;
  ctx.save();
  if (g.mapEffect === 'overgrown') for (const k of g.noBuild) {
    const [cx, cy] = k.split(',').map(Number), x = cx * T, y = cy * T;
    ctx.fillStyle = 'rgba(24,52,24,.5)'; quad(ctx, x + 1, y + 1, x + T - 1, y + T - 1); ctx.fill();
    at(ctx, x + T / 2, y + T / 2, () => { drawSprite(ctx, 'deco2_bush', x + T * 0.5, y + T * 0.36, T * 0.8); });
  }
  if (g.mapEffect === 'ley') for (const [cx, cy] of g.ley) {
    const x = cx * T, y = cy * T, a = 0.3 + 0.15 * Math.sin(g.tick / 25 + cx);
    ctx.fillStyle = e.color; ctx.globalAlpha = a; quad(ctx, x + 2, y + 2, x + T - 2, y + T - 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = e.color; ctx.lineWidth = 2; quad(ctx, x + 5, y + 5, x + T - 5, y + T - 5); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (g.mapEffect === 'mud') { ctx.fillStyle = 'rgba(58,38,18,.38)'; for (const [cx, cy] of g.path) { quad(ctx, cx * T, cy * T, cx * T + T, cy * T + T); ctx.fill(); } }
  if (g.mapEffect === 'fog') { ctx.fillStyle = 'rgba(196,208,216,.2)'; quad(ctx, -MAP_W, -MAP_H, 2 * MAP_W, 2 * MAP_H); ctx.fill(); }
  if (g.mapEffect === 'storm') { ctx.fillStyle = 'rgba(16,24,46,.26)'; quad(ctx, -MAP_W, -MAP_H, 2 * MAP_W, 2 * MAP_H); ctx.fill(); }
  ctx.restore();
}

/* A ground effect: its tile in its colour, with a mark and a dot per level. A Conduit shows the 8 tiles it draws from. */
function drawTile(ctx, cx, cy, color, level, alpha, effect) {
  const x = cx * T, y = cy * T;
  ctx.save(); ctx.globalAlpha = 0.28 * alpha; ctx.fillStyle = color;
  quad(ctx, x + 2, y + 2, x + T - 2, y + T - 2); ctx.fill();
  ctx.globalAlpha = 0.95 * alpha; ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  quad(ctx, x + 3, y + 3, x + T - 3, y + T - 3); ctx.stroke();
  if (effect === 'conduit') { ctx.globalAlpha = 0.35 * alpha; ctx.lineWidth = 1.5; quad(ctx, x - T + 3, y - T + 3, x + 2 * T - 3, y + 2 * T - 3); ctx.stroke(); }
  ctx.globalAlpha = alpha;
  at(ctx, x + T / 2, y + T - 7, () => { for (let k = 0; k < TILES.levels; k++) { ctx.beginPath(); ctx.arc(x + T / 2 + (k - 1) * 8, y + T - 7, 2.6, 0, 7); ctx.fillStyle = k < level ? color : 'rgba(0,0,0,.45)'; ctx.fill(); } });
  ctx.restore();
}

/* Which way an enemy faces: the walk art faces left, so it turns right while it walks right (kept while it walks straight
   up or down, or stands still). */
const FACING = new WeakMap();
function enemyFace(e) {
  const m = FACING.get(e) || { x: e.x, f: -1 };
  const dx = e.x - m.x;
  if (dx > 0.05) m.f = 1; else if (dx < -0.05) m.f = -1;
  m.x = e.x; FACING.set(e, m);
  return m.f;
}
/* A summoner its minions keep from harm: a pulsing violet bubble. */
function shieldRing(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.fillStyle = 'rgba(164,91,214,.18)'; ctx.fill(); ctx.strokeStyle = 'rgba(214,160,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
}
/* One enemy, upright around its feet: its sprite (walk animation), health bar and ailment icons, or a plain shape. */
function drawEnemy(ctx, e) {
  /* Walk animation: the frame changes every 9 px along the path, so faster enemies step faster and held ones stand still. */
  /* standing on its point of the path: the sprite's feet (a few px above its bottom edge) at the enemy's position */
  const look = ENEMY_ART[e.type], face = enemyFace(e);
  drawWard(ctx, e, face, T);   /* a ward: its outline, under the picture */
  const anim = drawEnemyArt(ctx, e.type, e.d, e.x, e.y, face, T);
  const art = anim || (look && drawSprite(ctx, frameOf('enemy_' + e.type, (e.d / 9 | 0) % 2 === 1), e.x, e.y - look.s * 0.44, look.s));
  if (art) {
    if (anim) drawEnemyFx(ctx, e, face, T, frameDt);   /* frozen tint, stun stars, the hit flash (juice.js) */
    if (isShielded(e)) shieldRing(ctx, e.x, e.y - enemyHeight(e.type, T) * unsquash() / 2, enemyHeight(e.type, T) * 0.62);   /* its minions protect it */
    const top = anim ? e.y - enemyHeight(e.type, T) * unsquash() + 2 : e.y - look.s * 0.94 + look.s * look.top, f = e.hp / e.max, bw = Math.max(22, e.def.radius * 2.2);
    ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(e.x - bw / 2 - 1, top - 7, bw + 2, 6);
    ctx.fillStyle = hpColor(f); ctx.fillRect(e.x - bw / 2, top - 6, bw * Math.max(0, f), 4);
    ailmentIcons(ctx, e, e.x - bw / 2, top - 18);
    return;
  }
  ctx.beginPath(); ctx.arc(e.x, e.y, e.def.radius, 0, 7); ctx.fillStyle = tintOf(e) || e.def.color; ctx.fill();
  if (e.def.boss) {                      /* bosses: a gold rim and a crown */
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3; ctx.stroke();
    const r = e.def.radius, cy = e.y - r * 0.15;
    ctx.beginPath(); ctx.moveTo(e.x - r * 0.55, cy); ctx.lineTo(e.x - r * 0.55, cy - r * 0.5); ctx.lineTo(e.x - r * 0.27, cy - r * 0.25);
    ctx.lineTo(e.x, cy - r * 0.6); ctx.lineTo(e.x + r * 0.27, cy - r * 0.25); ctx.lineTo(e.x + r * 0.55, cy - r * 0.5); ctx.lineTo(e.x + r * 0.55, cy); ctx.closePath();
    ctx.fillStyle = '#ffd84a'; ctx.fill();
  }
  const f = e.hp / e.max, bw = e.def.radius * 2.2, by = e.y - e.def.radius - 7;
  ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, 6);
  ctx.fillStyle = hpColor(f); ctx.fillRect(e.x - bw / 2, by, bw * Math.max(0, f), 4);
}

/* One hero: range ring when selected, buff rings, its co-op ring, ultimate glow, the Assassin's blink copy, the sprite. */
function drawHero(ctx, g, v, t) { at(ctx, t.x, t.y, () => drawHeroHere(ctx, g, v, t)); }
function drawHeroHere(ctx, g, v, t) {
  const d = t.def, [n, rot] = d.shape, under = v.hoverHero ? v.hoverHero === t : v.hover && v.hover[0] === t.cx && v.hover[1] === t.cy;
  /* just moved: it rests for a second before attacking again, so it pulses, see-through, until it is ready */
  const base = t === v.moving ? 0.4 : t.settle > 0 || t.stun > 0 ? 0.5 + 0.25 * (1 + Math.sin(g.tick / 4)) : 1;
  ctx.globalAlpha = base;
  /* under the pointer: a glow around the figure, like a highlighted unit in WoW (gold; blue when dropping the carried hero
     here would swap the two) */
  const glow = under && t !== v.moving ? (v.moving && (v.moving.owner || 0) === (t.owner || 0) ? 'rgba(120,200,255,' : 'rgba(255,214,90,') : null;
  if (t === v.selected) {
    ctx.save(); if (pictureNow) ctx.setTransform(...pictureNow); groundCircle(ctx, t.x, t.y, t.s.range);   /* in the picture, not around the hero */
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  const full = t.energy >= t.s.energyMax;
  /* Timed buffs: with "Fewer effects", a ring (else an aura in front of the figure, buffAuras below) */
  if (t.buffs && calm()) t.buffs.forEach((b, i) => { ctx.beginPath(); ctx.arc(t.x, t.y, 24 + i * 4, 0, 7); ctx.strokeStyle = buffColor(b); ctx.lineWidth = 2.5; ctx.stroke(); });
  if (g.coop) {                          /* whose hero: a ring in the owner's colour, under its feet */
    ctx.beginPath(); ctx.ellipse?.(t.x, t.y + 15, 17, 6, 0, 0, 7);
    ctx.strokeStyle = PLAYER_COLORS[t.owner || 0]; ctx.lineWidth = 3; ctx.stroke();
  }
  if (t.preview) {                       /* a path: the form's colour as trim under its feet, brighter as the preview grows */
    ctx.beginPath(); ctx.ellipse?.(t.x, t.y + 15, 15, 5, 0, 0, 7);
    ctx.globalAlpha = 0.45 + 0.4 * Math.min(1, (t.level - 1) / 8); ctx.strokeStyle = t.preview.color; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.globalAlpha = base;
  }
  if (!full) readySince.delete(t.id);
  else if (!wingsUp(ctx, t, v)) {          /* ultimate ready: wings of light behind him (fx/ult-wings.js READY), or a soft gold glow */
    ctx.beginPath(); ctx.arc(t.x, t.y, 21, 0, 7); ctx.fillStyle = 'rgba(255,216,74,.28)'; ctx.fill();
  }
  if (t.blink && !BLINKS_SEEN.has(t.blink)) { BLINKS_SEEN.add(t.blink); if (!calm()) { const dx = t.blink.x - t.x, dy = t.blink.y - t.y, a = Math.atan2(dy, dx), len = Math.min(230, Math.hypot(dx, dy) / drawScale('dash')); pfxOn('dash', t.blink.x, t.blink.y, HERO_S * 0.3, null, { a, len, box: dashBox(a, len) }); pfxOn('shadeRise', t.blink.x, t.blink.y + HERO_FOOT, 0, null, {}); } }   /* shadow smoke where it steps out */
  if (t.blink) at(ctx, t.blink.x, t.blink.y, () => {   /* Assassin: its shadow behind the enemy it just struck (Dec 15: a dark figure with a purple rim, not a faded copy) */
    ctx.globalAlpha = Math.min(1, t.blink.t * 6);
    if (!drawShadow(ctx, heroSprite(d), t.blink.x, t.blink.y + HERO_DY, HERO_S, SHADE_FILL, SHADE_RIM) && !drawSprite(ctx, heroSprite(d), t.blink.x, t.blink.y + HERO_DY, HERO_S)) {
      if (n) poly(ctx, t.blink.x, t.blink.y, 13, n, rot); else { ctx.beginPath(); ctx.arc(t.blink.x, t.blink.y, 11, 0, 7); }
      ctx.fillStyle = d.color; ctx.fill();
    }
    ctx.globalAlpha = base;
  });
  /* Idle animation: two frames, each hero on its own beat (the game clock, so it pauses with the game). Animated heroes
     (HERO_ANIM) play their idle loop and their attack instead. */
  const anim = heroAnim(d);
  let art = false;
  const hop = hopOf(t), act = calm() ? null : actOf(t);   /* the win: it jumps for joy (juice.js), from its feet; act: a moment of its own (the Rally reaching it) */
  const figure = () => {
    if (hop) { ctx.save(); ctx.translate(t.x, t.y + HERO_FOOT + hop[0]); ctx.scale(1, hop[1]); ctx.translate(-t.x, -(t.y + HERO_FOOT)); }
    if (act && act.sy) { ctx.save(); ctx.translate(t.x, t.y + HERO_FOOT); ctx.scale(act.sx, act.sy); ctx.translate(-t.x, -(t.y + HERO_FOOT)); }
    upright(ctx, t.x, t.y + HERO_FOOT, () => {                     /* standing on its tile, smaller further back */
      art = anim ? drawAnimated(ctx, g, v, t, anim)
        : drawSprite(ctx, frameOf(heroSprite(d), ((g.tick + t.id * 17) / 30 | 0) % 2 === 1), t.x, t.y + HERO_FOOT - HERO_S * 0.44, HERO_S);
    });
    if (act && act.sy) ctx.restore();
    if (hop) ctx.restore();
  };
  if (glow) {
    /* the glow: the figure drawn twice with a soft coloured shadow around its outline (a wide faint one, then a tight
       bright one), then once more on top, a little brighter, so only the halo shows around it */
    const k = (v.dpr || 1) * (v.cam ? v.cam.z : 1);
    ctx.save();
    ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
    ctx.shadowColor = glow + '.7)'; ctx.shadowBlur = 18 * k; figure();
    ctx.shadowColor = glow + '1)'; ctx.shadowBlur = 5 * k; figure(); figure();
    ctx.restore();
    if ('filter' in ctx) ctx.filter = 'brightness(1.2)';
  }
  rageGlow(ctx, t, anim, figure, v);   /* Frenzy: its aura and a blood-red rim round him, under the figure */
  holdGlow(ctx, t, figure, v);   /* the Sentinel holding his barricade: a rim of gold round him */
  if (act && act.rim && anim) lightRim(ctx, act.rim, figure);
  presence(ctx, t, anim, 'back');
  figure();
  presence(ctx, t, anim, 'front');
  if (act && act.fill && anim) fillGlass(ctx, t, anim, act.fill, figure);
  buffMarks(ctx, t, anim, act);   /* the quiet buffs: each its own particles round him (buff-marks.js) */
  frenzyFace(ctx, t, anim, v);   /* Frenzy: his eyes burn, steam rises off him */
  if ('filter' in ctx) ctx.filter = 'none';
  const flash = heroFlash(t);   /* an ultimate or an evolution: the figure again, added on top, so it lights up white */
  if (flash > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = base * Math.min(1, flash * 1.4); figure(); ctx.restore(); }
  if (!art) {
    if (n) poly(ctx, t.x, t.y, 15, n, rot); else { ctx.beginPath(); ctx.arc(t.x, t.y, 13, 0, 7); }
    ctx.fillStyle = d.color; ctx.fill(); ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (t.tier && !art) {                  /* evolved: a gold ring (the art shows the evolved form instead) */
    ctx.beginPath(); ctx.arc(t.x, t.y, 18, 0, 7); ctx.strokeStyle = '#f2b84b'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (t.buffs && !calm()) buffAuras(ctx, t);
  if (t.stun > 0) upright(ctx, t.x, t.y + HERO_FOOT, () => drawSprite(ctx, 'ail_stun', t.x, t.y + HERO_FOOT - T * (anim ? anim.tiles : 1.2) * unsquash() - 10, 18));   /* stunned by an enemy: the icon over its head */
}

/* An animated hero (sprites.js HERO_ANIM): the attack plays from its last swing (v.swings, set by the swing's effect),
   otherwise the idle loop, each hero on its own beat. It faces its last target: the art faces left, so it is mirrored when
   the target was to the right; the attack is mirrored so its swing goes toward the target. Drawn standing on the tile's lower part, scaled smoothly (the art is finer than the map). */
const FOOT_DY = T * 0.42;
/* the Ground slam plays the Warrior's overhead cut (Dec 20), though his attacks don't (sprites.js ATTACK_OFF): the blade held up,
   the blow as it lands (game.js SLAM_LANDS), then he stays bent over it while the ground settles; attacks meanwhile don't break it */
/* Dec 21: the same for his forms' ultimates, from their own attack drawings (0 the blade cocked back, 1 raised high, 2 the cut,
   3 the blade down): the Berserker throws his up and roars, the Commander raises his and brings it down as his banner lands, the Sentinel drives his
   into the ground and holds it there as long as the barricade stands (sw.hold). [until (s), frame] */
const POSES = {
  slam: [[0.3, 0], [0.37, 1], [1.25, 2]],
  frenzy: [[0.2, 0], [1.15, 1]],
  rally: [[0.05, 0], [0.31, 1], [0.39, 2], [1, 3]],   /* Dec 22: up, and down as the banner lands (fx/rally-banner.js LAND) */
  barricade: [[0.07, 2], [Infinity, 3]],
  /* the Hunter's family (attack drawings: 0 the bow up or the blade back, 1 drawing, 2 drawn, 3 loosed): the Hunter holds her
     draw while the wind gathers; the Ranger shoots her ring's arrow; the Poacher shoots three, one for each trap
     (game.js TRAP_SHOTS); the Boomerang throws */
  piercing: [[0.1, 0], [0.35, 1], [0.42, 2], [0.7, 3]],
  ricochet: [[0.08, 1], [0.2, 2], [0.5, 3]],
  traps: [[0.08, 1], [0.16, 2], [0.24, 3], [0.3, 1], [0.38, 2], [0.46, 3], [0.52, 1], [0.6, 2], [0.8, 3]],
  orbit: [[0.08, 0], [0.16, 1], [0.3, 2], [0.55, 3]],
  /* the Mage's family (attack drawings: the Mage 0 staff thrust out, 2 drawn back, 3 at rest; the forms 0 staff up, 2 its
     head flaring, 3 the staff down): the orb thrust out; the Inferno's staff flaring while the fire gathers; the Blizzard's
     staff aglow; the Storm's staff raised to the sky */
  fusionorb: [[0.1, 2], [0.6, 0]],
  inferno: [[0.12, 0], [0.3, 1], [0.8, 2], [1.1, 3]],
  blizzard: [[0.06, 0], [0.14, 1], [0.24, 2], [0.9, 3]],
  storm: [[0.08, 3], [0.8, 0]],
  /* the Rogue's family (the Rogue's drawings: 0 and 2 the arm thrown out, 1 drawn back, 3 at rest; her forms': the Assassin's
     2 the big crescent cut, the Toxicologist's 2 and 3 the daggers up, the Alchemist's 3 the bottle thrown): the Rogue throws
     with every wave of knives (FAN.every); the Alchemist one bottle for each puddle (game.js OIL_SHOTS) */
  fan: Array.from({ length: 5 }, (_, i) => [[i * 0.3 + 0.1, 0], [i * 0.3 + 0.22, 2], [i * 0.3 + 0.3, 1]]).flat(),
  poisonflask: [[0.08, 1], [0.2, 2], [0.45, 3]],
  oil: [[0.08, 1], [0.16, 3], [0.26, 0], [0.34, 3], [0.44, 0], [0.52, 3], [0.7, 0]],
  /* the Druid's family (the Druid's 0 the staff reached out, 3 lifted; the Naturist's 0 its head blazing; the Animalic's 2
     the staff across him, 3 thrust out to the wolf; the Lunar's 0 the moon-orb held up) */
  roots: [[0.1, 3], [0.7, 0]],
  spikes: [[0.08, 2], [0.7, 0]],
  enrage: [[0.12, 2], [0.75, 3]],
  moonfall: [[0.1, 1], [0.75, 0]],
  /* the Paladin's family (the Paladin's 0 the hammer behind her, 1 overhead, 2 landing, 3 down; the Heretic's and the
     Inquisitor's 2 the flail lifted; the Crusader's 3 the spear levelled to throw) */
  consecration: [[0.15, 0], [0.34, 1], [0.55, 2], [1.0, 3]],
  heresy: [[0.1, 0], [0.22, 1], [0.8, 2]],
  purge: [[0.14, 2], [0.9, 0]],   /* the flail lifted, then down on the ground as the window starts (fx/purge.js STRIKE) */
  spear: [[0.1, 2], [0.5, 3]],
  /* the Shaman's family (the Shaman's 0 the staff thrust out, blazing; the Witch Doctor's 3 his hand flung out; the
     Totemist's 1 and 2 the staff head blazing; the Earthcaller's 2 the hammer slammed down) */
  tornado: [[0.1, 1], [0.75, 0]],
  flies: [[0.1, 0], [0.25, 2], [0.8, 3]],
  surge: [[0.1, 0], [0.25, 1], [0.8, 2]],
  tectonic: [[0.15, 0], [0.3, 1], [0.9, 2]],
  /* the Priest's and Warlock's last forms (the Archangel's 1 and 2 the staff raised high; the Gospel's 0 and 1 the book
     blazing; the Infernalist's 0 and 1 the staff's flame up, 2 his fire swept out) */
  judgement: [[0.1, 0], [0.75, 1]],
  conversion: [[0.12, 1], [0.75, 0]],
  infernal: [[0.15, 0], [0.4, 1], [0.8, 2]],
};
/* the Fusion orb is born at the staff (game.js ultCue, fx/mages-ult.js FUSE): orb -> { x, y (the staff's head, world), t0
   (performance.now s), s (game speed) }; it shows once it has fused and catches up with where it really is */
export const orbBorn = new WeakMap();
/* what an ultimate's own cue starts out hidden (a ring, a trap, the circling blade: its arrow or throw has not got there yet):
   thing -> when it shows (real s, performance.now) */
export { hideUntil };   /* js/game/hide.js */
const poseEnd = sw => (sw.pose === 'barricade' ? (sw.hold || 1) + 0.1 : POSES[sw.pose].at(-1)[0]);
const poseFrame = (sw, sec) => { if (sec >= poseEnd(sw)) return -1; for (const [to, f] of POSES[sw.pose]) if (sec < to) return f; return -1; };
/* while a hero plays one, his attacks don't break it (game.js); from the moment it is set until it ends */
export const posing = sw => !!(sw && POSES[sw.pose] && (sw.at === undefined || (sw.at >= 0 && sw.at < poseEnd(sw))));
/* who a hero's next attack will go for: the enemy in reach furthest along the road (engine behaviors.js pickTarget) */
function aimOf(g, t) {
  const r2 = t.s.range * t.s.range; let best = null;
  for (const e of g.enemies) if (!e.dead && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2 && (!best || e.d > best.d)) best = e;
  return best;
}
function drawAnimated(ctx, g, v, t, A) {
  const sw = v.swings && v.swings.get(t.id), period = attackPeriod(t);
  const right = !!sw && Math.cos(sw.ang) > 0;
  let part = A.idle, f = Math.floor((g.tick + t.id * 17) / 60 * A.idle.fps) % A.idle.frames, face = right ? 1 : -1;
  /* the attack art swings toward A.attack.swings ('right' or 'left'): mirrored when the target is on the other side */
  const swing = (sec, toRight) => { const af = sw && POSES[sw.pose] ? poseFrame(sw, sec) : A.attack.off ? -1 : attackFrame(A.attack, sec, period); if (af < 0) return false;   /* off: idle (sprites.js ATTACK_OFF) */ part = A.attack; f = af; face = toRight === (A.attack.swings === 'right') ? -1 : 1; return true; };
  let busy = false;
  if (sw) {
    if (sw.start < 0 || sw.start > g.tick) sw.start = g.tick - (sw.lead || 0) * 60;   /* a hand-timed swing: its blade is down at the hit */
    sw.at = (g.tick - sw.start) / 60; busy = swing(sw.at, right);
  }
  /* the wind-up of a hand-timed swing, drawn ahead of its hit (its attack is about to fire at a target in reach), so the blade
     comes down on the hit, like an attack with no wind-up (Dec 13: "make warrior work just like rogue") */
  const lead = !busy && !A.attack.off && A.attack.durations ? strikeDelay(A.attack, period) : 0;
  if (lead > 0 && g.phase === 'wave' && t.cd > 0 && t.cd <= lead && !(t.stun > 0) && !(t.settle > 0) && t.s) {
    const e = aimOf(g, t);
    if (e) swing(lead - t.cd, e.x > t.x);
  }
  const pose = poseOf(t); pose.flip = face > 0; pose.frame = part === A.idle ? -1 : f; pose.hit = sw ? Math.max(0, (g.tick - sw.start) / 60) : 9;
  return drawAnimFrame(ctx, A, part, f, t.x, t.y + HERO_FOOT - FOOT_DY, face);
}
function drawAnimFrame(ctx, A, part, f, x, y, face) {
  const img = !OUTLINE ? sprite(part.name) : OUTLINE.offs ? ringed(part.name, OUTLINE.col, OUTLINE.offs) : tinted(part.name, OUTLINE.col);   /* OUTLINE: its shape in one colour, ringed (rageGlow) or as it is (fillGlass) */
  if (!img) return false;
  const k = snapK((T * A.tiles) / A.height);   /* its own pixels at the board's 1:1 (pixels.js), hard edges */
  ctx.save();
  ctx.translate(x, y + FOOT_DY); ctx.scale(face > 0 ? -k : k, k * unsquash());   /* upright on the tilted board */
  const fr = part.frame || A.frame, ft = part.foot || A.foot;   /* an attack can have a bigger frame (room for the swing) */
  ctx.drawImage(img, f * fr, 0, fr, fr, -ft[0], -ft[1], fr, fr);
  ctx.restore();
  return true;
}
/* A hero standing still on a tile (placing or moving it): the first idle frame of an animated hero, else its sprite. */
function drawHeroStill(ctx, def, x, y) {
  const A = heroAnim(def);
  let ok = false;
  at(ctx, x, y, () => upright(ctx, x, y + HERO_FOOT, () => {
    ok = A ? drawAnimFrame(ctx, A, A.idle, 0, x, y + HERO_FOOT - FOOT_DY, -1) : drawSprite(ctx, heroSprite(def), x, y + HERO_FOOT - HERO_S * 0.44, HERO_S);
  }));
  return ok;
}

/* What a path preview's echo shows of the form: the wolf pup, a ghost rider charging down the path, the Assassin's blink. */
function drawEcho(ctx, g, e) {
  if (e.wolf && e.def.kind === 'wolf') at(ctx, e.wolf.x, e.wolf.y, () => drawWolf(ctx, e, 0.7));
  if (e.blink && e.blink.t > 0) at(ctx, e.blink.x, e.blink.y, () => {
    ctx.globalAlpha = 0.7 * Math.min(1, e.blink.t * 5);
    if (!drawSprite(ctx, heroSprite(e.def), e.blink.x, e.blink.y + HERO_DY, HERO_S)) { ctx.beginPath(); ctx.arc(e.blink.x, e.blink.y, 11, 0, 7); ctx.fillStyle = e.def.color; ctx.fill(); }
    ctx.globalAlpha = 1;
  });
}

/* The Animalic Druid's wolf (Dec 16: Pixel Lab art, art/pixellab/build_wolf.py): 160x160 frames, feet at y WOLF_FOOT,
   drawn at the heroes' pixel size (1:1 on the board) and twice that while enraged (Dec 15: "double the wolf's size").
   It idles (4 frames), runs (8, by the distance it covers) and bites (6, hand-timed by the swing rules: a quick crouch
   back as the wind-up, the lunge with the jaws open, held on the snap, then settling). The lunge moves it forward a few
   whole art pixels (never stretched: no scaling by numbers that are not whole). While enraged, each bite flings drops of
   the form's colour (fx/rage.js), and amber motes rise off it. size: 0.7 for a path preview's pup.
   Disney's rules: the crouch before the lunge (anticipation); the lunge forward and the settle back (follow-through);
   the bite fast, the hold on the snap, the slower recovery (timing). */
const WOLF_FOOT = 148, WOLF_CX = 72, WOLF_HEAD = [128, 78];   /* in the 160 frame: its feet, its middle, its jaws */
const WOLF_BITE = { ms: [60, 50, 70, 90, 90, 110], push: [-2, -4, 8, 10, 5, 1], strike: 2 };   /* frame 2: the jaws meet */
let wolfClock = 0, wolfDt = 0, viewNow = 1;
const viewSpeed = () => viewNow;
function wolfTick() { const now = performance.now() / 1000; wolfDt = wolfClock ? Math.min(0.1, now - wolfClock) : 0; wolfClock = now; }
function drawWolf(ctx, t, size = 1) {
  const w = t.wolf, big = t.rage > 0, sp = viewSpeed();
  if (size === 1 && t.def) wolfTick();
  /* running: the legs go round with the distance covered */
  const moved = Math.hypot(w.x - (w.px ?? w.x), w.y - (w.py ?? w.y)); w.steps = (w.steps || 0) + moved; w.px = w.x; w.py = w.y;
  if ((w.bite || 0) > (w.lastBite || 0) + 0.05) { w.biteT = 0; w.spat = big && t.def ? 1 : 0; }   /* a new bite */
  w.lastBite = w.bite || 0;
  let name = 'anim_wolf_idle', frames = 4, frame, push = 0;
  if (w.biteT !== undefined) {
    w.biteT += wolfDt * 1000 * sp;
    let acc = 0, i = 0; for (; i < 6 && w.biteT >= acc + WOLF_BITE.ms[i]; i++) acc += WOLF_BITE.ms[i];
    if (i >= 6) w.biteT = undefined;
    else {
      name = 'anim_wolf_bite'; frames = 6; frame = i; push = WOLF_BITE.push[i];
      if (w.spat && i >= WOLF_BITE.strike && !calm()) { const k = snapK(0.5 * (big ? 2 : 1) * size); w.spat = 0; pfxOn('rageSpatter', w.x + (w.face || 1) * (WOLF_HEAD[0] - WOLF_CX + push) * k, w.y + 7 - (WOLF_FOOT - WOLF_HEAD[1]) * k, 0, null, { dir: [w.face || 1, 0] }); }   /* at its jaws */
    }
  }
  if (frame === undefined) {
    w.idleT = (w.idleT || 0) + wolfDt * sp;
    if (moved > 0.05) { name = 'anim_wolf_run'; frames = 8; frame = (w.steps / 5 | 0) % 8; }
    else frame = (w.idleT / 0.2 | 0) % 4;
  }
  const img = sprite(name) || sprite('minion_wolf');
  const k = snapK(0.5 * (big ? 2 : 1) * size), face = w.face || 1;
  if (big && size === 1 && t.def) drawShot(ctx, 'rageRing', w, w.x, w.y, 0, null, false, { R: (WOLF.reach * 2 + 6) / drawScale('rageRing'), left: t.rage });   /* Dec 19: the ground it can bite (fx/druids.js) */
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse?.(w.x, w.y + 7, 30 * k, 7 * k, 0, 0, 7); ctx.fill();
  if (!img) { ctx.beginPath(); ctx.arc(w.x, w.y, big ? 9 : 6, 0, 7); ctx.fillStyle = '#8f99a4'; ctx.fill(); return; }
  const rim = big && img === sprite(name) && ringed(name, '#f2821c', [[-1, 0], [1, 0], [0, -1], [0, 1]]);   /* Dec 19: a rim of amber round it while it rages */
  if (big && size === 1 && !calm() && Math.random() < wolfDt * 14) pfxOn('rageMote', w.x + (Math.random() - 0.5) * 50 * k, w.y - Math.random() * 60 * k, 0, null, {});
  const fw = img === sprite(name) ? img.naturalWidth / frames : img.naturalWidth, sx = img === sprite(name) ? frame * fw : 0;
  ctx.save(); ctx.translate(w.x, w.y + 7); ctx.scale(face, 1);
  if (rim) ctx.drawImage(rim, sx, 0, fw, 160, (-WOLF_CX + push) * k, -WOLF_FOOT * k, fw * k, 160 * k);
  ctx.drawImage(img, sx, 0, fw, 160, (-WOLF_CX + push) * k, -WOLF_FOOT * k, fw * k, 160 * k);
  ctx.restore();
}

/* Small icons over an enemy for each ailment it has (bleeding, burning, poisoned, slowed, frozen, shocked, rooted); two slows show one icon. */
const AIL_ICON = { bleed: 'ail_bleed', burn: 'ail_burn', poison: 'ail_poison', chill: 'ail_slow', slow: 'ail_slow', oiled: 'ail_slow', snared: 'ail_slow', frostbite: 'ail_freeze', wildfire: 'ail_burn', freeze: 'ail_freeze', shock: 'ail_shock', root: 'ail_root', ...KIT_AIL_ICON };
function ailmentIcons(ctx, e, x, y) {
  if (!e.fx) return;
  let i = 0, shown = '';
  for (const id in e.fx) {
    const name = AIL_ICON[id], st = e.fx[id];
    if (!name || !st || shown.includes(name) || (st.stacks ? !st.stacks.length : !(st.t > 0))) continue;
    if (drawSprite(ctx, name, x + 5 + i * 11, y + 5, 10)) { i++; shown += name; }
    if (i >= 4) break;
  }
}
