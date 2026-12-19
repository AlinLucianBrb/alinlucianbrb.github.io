/* How the newer heroes' things look (their kits are in js/engine/kits): auras, projectiles, zones and minions. render.js
   merges these into its tables, so each new hero adds its visuals here instead of growing render.js. Every drawer uses a
   sprite when the art has loaded and a plain shape otherwise. */
import { get as sprite, drawSprite, frameOf, at, drawEnemyArt, enemyHeight, unsquash } from './sprites.js';
import { T } from '../content/data.js';
import { snapK } from './pixels.js';
import { drawShot, playOn as pfxOn, drawScale } from './pixelfx.js';
import { auraRadius, boostOf, AURA } from '../engine/aura.js';
import { DOOM, DEMON } from '../engine/kits/warlock.js';
import { EFFECTS } from '../engine/effects.js';
import { areaBox } from './fx/impact.js';
const marked = new WeakSet();   /* meteors whose reach has been lit */

const judged = new WeakMap();   /* Judgement zones -> played as pixelfx (fx/moments.js) */

const ENEMY_SIZE = { runner: 44, grunt: 48, brute: 56, boss: 68 };

/* Auras lie on the ground under everything: a soft disc in the hero's colour, a ring at the edge, and a ripple running out
   from the hero on each pulse (t.pulse counts down from AURA.ripple). A boosted aura (Crescendo) is brighter. */
export function drawAuras(ctx, g) {
  for (const t of g.heroes) if (t.def.kind === 'aura' && !holyAura(ctx, t) && !darkAura(ctx, t)) at(ctx, t.x, t.y, () => drawAura(ctx, t));
}
/* Dec 19: Incantation's aura is the library's holy light (fx/holy.js HOLY_AURA): it grows with Crescendo as the rules do
   (aura.js auraRadius), a ripple on each pulse. */
const AURA_LIVE = new WeakMap();
function holyAura(ctx, t) {
  if (t.def.ultimate !== 'crescendo') return false;
  let live = AURA_LIVE.get(t); if (!live) AURA_LIVE.set(t, live = {});
  const k = drawScale('holyAura');
  live.R = auraRadius(t) / k; live.boost = boostOf(t.auraBoost); live.pulse = t.pulse > 0 ? 1 - t.pulse / AURA.ripple : 0;
  return drawShot(ctx, 'holyAura', t, t.x, t.y, 0, null, false, live);
}
/* Dec 19: the Occult's aura, the same in darkness (fx/umbra.js DARK_AURA). */
function darkAura(ctx, t) {
  if (!t.def.aura || !t.def.aura.curse) return false;
  let live = AURA_LIVE.get(t); if (!live) AURA_LIVE.set(t, live = {});
  live.R = auraRadius(t) / drawScale('darkAura'); live.pulse = t.pulse > 0 ? 1 - t.pulse / AURA.ripple : 0;
  return drawShot(ctx, 'darkAura', t, t.x, t.y, 0, null, false, live);
}
/* Doom's living bomb, on every enemy that carries one: it grows as its life runs down, its blast's reach on the ground. */
export function drawBombs(ctx, g) {
  for (const e of g.enemies) {
    if (e.dead || !e.fx || !e.fx.doom) continue;
    let live = BOMB_LIVE.get(e.fx.doom); if (!live) BOMB_LIVE.set(e.fx.doom, live = { key: {} });
    const k = drawScale('doomBomb');
    live.h = heightOf(e) / k; live.k = 1 - Math.max(0, e.hp) / e.max; live.R = DOOM.blast / k;
    at(ctx, e.x, e.y, () => drawShot(ctx, 'doomBomb', live.key, e.x, e.y, 0, unsquash, false, live));
  }
}
const BOMB_LIVE = new WeakMap();
/* The Inquisitor's two debuffs on every enemy that has them (fx/oath.js): the mist of Purge round it, and over it one
   golden seal for each stack of Verdict. pos(e): where it is drawn (a shoved enemy still slides). */
export function drawOaths(ctx, g, pos) {
  for (const e of g.enemies) {
    if (e.dead || !e.fx || !(e.fx.purge || e.fx.verdict)) continue;
    let live = OATH_LIVE.get(e); if (!live) OATH_LIVE.set(e, live = { mist: {}, seals: {}, m: {}, s: {} });
    const { x, y } = pos(e) || e, h = heightOf(e) / drawScale('seals');
    at(ctx, x, y, () => {
      if (e.fx.purge) { live.m.h = h; live.m.left = e.fx.purge.t; drawShot(ctx, 'purgeMist', live.mist, x, y, 0, unsquash, false, live.m); }
      if (e.fx.verdict) { live.s.h = h; live.s.n = e.fx.verdict.n; live.s.max = EFFECTS.verdict.maxStacks; drawShot(ctx, 'seals', live.seals, x, y, 0, unsquash, false, live.s); }
    });
  }
}
const OATH_LIVE = new WeakMap();
/* Soul drain: darkness out of everyone it has hold of, into the Warlock (z.on, kits/warlock.js). */
export function drawDrains(ctx, g) {
  for (const z of g.zones || []) if (z.type === 'drain' && z.on) {
    const k = drawScale('soulDrain'), y = z.y - CHEST;
    let live = BOMB_LIVE.get(z); if (!live) BOMB_LIVE.set(z, live = { ids: new WeakMap(), n: 0 });
    live.R = z.owner.s.range / k; live.left = z.t;
    live.list = z.on.filter(e => !e.dead).map(e => { if (!live.ids.has(e)) live.ids.set(e, ++live.n); return { id: live.ids.get(e), x: (e.x - z.x) / k, y: (e.y - heightOf(e) * 0.45 - y) / k }; });
    drawShot(ctx, 'soulDrain', z, z.x, y, 0, null, false, live);
  }
}
const CHEST = 22;   /* where he holds the dark heart, over his tile's middle (world px) */
const heightOf = e => enemyHeight(e.type, T) || ENEMY_SIZE[e.type] || 48;
function drawAura(ctx, t) {
  {
    const boosted = t.auraBoost && t.auraBoost.t > 0, r = t.s.range * (boosted ? t.auraBoost.radius : 1), c = t.def.color;
    ctx.globalAlpha = boosted ? 0.22 : 0.12;
    ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, 7); ctx.fillStyle = c; ctx.fill();
    ctx.globalAlpha = boosted ? 0.85 : 0.5; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.arc(t.x, t.y, r - 1, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if (t.pulse > 0) {
      const k = 1 - t.pulse / 0.35;
      ctx.globalAlpha = 0.45 * (1 - k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(4, r * k), 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

export const KIT_PROJ = {
  /* Lobbed things (Hellfire): an arc toward the spot, with a shadow below. */
  lob(ctx, p) {
    const k = Math.min(1, p.t / p.dur), y = p.y - Math.sin(k * Math.PI) * 40;
    ctx.beginPath(); ctx.ellipse?.(p.x, p.y, 6, 3, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
    if (drawSprite(ctx, 'proj_hellfire', p.x, y, 28, Math.atan2(p.ty - p.sy, p.tx - p.sx))) return;
    ctx.beginPath(); ctx.arc(p.x, y, 7, 0, 7); ctx.fillStyle = '#ff6a3a'; ctx.fill();
  },
  /* Archangel's lance of light: a long white-gold streak with a glow. */
  lance(ctx, p) {
    const L = 34, tx = p.x - p.dx * L, ty = p.y - p.dy * L, big = p.scale > 1;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,215,106,.45)'; ctx.lineWidth = big ? 12 : 8;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = '#fffbe6'; ctx.lineWidth = big ? 5 : 3;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(p.x + p.dx * 6, p.y + p.dy * 6); ctx.stroke();
  },
  /* Plague of locusts: a buzzing cloud of specks over the path. */
  swarm(ctx, p) {
    ctx.fillStyle = 'rgba(40,60,20,.85)';
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + p.t * (4 + (i % 3)), r = 6 + (i * 7) % 20;
      ctx.fillRect(p.x + Math.cos(a) * r - 1, p.y - 8 + Math.sin(a * 1.3) * r * 0.6 - 1, 2.5, 2.5);
    }
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, 26, 0, 7); ctx.fillStyle = 'rgba(138,208,75,.12)'; ctx.fill();
  },
  /* The Crusader's thrown spear: a long shaft with a bright tip and a pale-gold glow, pointing where it flies. */
  spear(ctx, p) {
    const L = 30, bx = p.x - p.dx * L, by = p.y - p.dy * L;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,233,160,.4)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = '#8a6b3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(p.x - p.dx * 7, p.y - p.dy * 7); ctx.stroke();
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x - p.dx * 8, p.y - p.dy * 8); ctx.lineTo(p.x + p.dx * 3, p.y + p.dy * 3); ctx.stroke();
  },
  /* Gospel's converted enemy: its own sprite, faded and golden, walking back. */
  spirit(ctx, p) {
    const s = ENEMY_SIZE[p.enemy] || 48;
    ctx.beginPath(); ctx.ellipse?.(p.x, p.y + 6, s * 0.32, s * 0.12, 0, 0, 7); ctx.fillStyle = 'rgba(255,233,160,.35)'; ctx.fill();
    ctx.globalAlpha = 0.6;
    const ok = drawEnemyArt(ctx, p.enemy, p.d, p.x, p.y + s * 0.25, 1, T) || drawSprite(ctx, frameOf('enemy_' + p.enemy, ((p.d / 9) | 0) % 2 === 1), p.x, p.y - s * 0.2, s);
    ctx.globalAlpha = 1;
    if (!ok) { ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, 7); ctx.fillStyle = 'rgba(255,233,160,.7)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(p.x, enemyHeight(p.enemy, T) ? p.y + s * 0.25 - enemyHeight(p.enemy, T) - 4 : p.y - s * 0.55, 6, 0, 7); ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.stroke();   /* a halo */
  }
};

/* Minions that are not the wolf: the Summoner's imps and Greater Demon (facing where they go). */
export function drawMinions(ctx, g) {
  for (const t of g.heroes) {
    if (t.imps) for (const imp of t.imps) at(ctx, imp.x, imp.y, () => {
      const [name, frame, push] = impPose(imp, g.tick), strip = sprite('anim_imp_' + name), img = strip || sprite('minion_imp'), k = snapK(0.5);
      ctx.globalAlpha = Math.min(1, imp.t * 2);
      ctx.beginPath(); ctx.ellipse?.(imp.x, imp.y + 26, 10, 3, 0, 0, 7); ctx.fillStyle = 'rgba(20,4,8,.35)'; ctx.fill();
      if (img) {
        ctx.save(); ctx.translate(imp.x, imp.y); ctx.scale(imp.face < 0 ? -1 : 1, 1);
        ctx.drawImage(img, strip ? frame * 96 : 0, 0, 96, 96, (push - 48) * k, -48 * k, 96 * k, 96 * k);
        ctx.restore();
      } else { ctx.beginPath(); ctx.arc(imp.x, imp.y, 7, 0, 7); ctx.fillStyle = '#7a1f2a'; ctx.fill(); }
      ctx.globalAlpha = 1;
    });
    const d = t.demon;
    if (d && d.rise > 0) {   /* Demon gate: climbing out of the circle: two heaves with a sag between, a little past its height, then settling (the library's Summon rise); what is still in the ground is not drawn */
      const u = 1 - d.rise / DEMON.rise, q = Math.max(0, (u - 0.36) / 0.64), up = q < 0.45 ? 0.55 * (1 - (1 - q / 0.45) ** 3) : q < 0.6 ? 0.55 - 0.05 * Math.sin((q - 0.45) / 0.15 * Math.PI) : 0.55 + 0.45 * outBack((q - 0.6) / 0.4);
      if (up > 0) at(ctx, d.x, d.y, () => { ctx.save(); ctx.beginPath(); ctx.rect(d.x - 64, d.y - 130, 128, 144); ctx.clip(); demonFrame(ctx, d, q < 0.75 ? 'claw' : 'idle', 0, 100 * (1 - up)); ctx.restore(); });   /* an arm reaches out first */
    } else if (d) at(ctx, d.x, d.y, () => {
      ctx.globalAlpha = Math.min(1, d.t * 2);
      ctx.beginPath(); ctx.ellipse?.(d.x, d.y + 12, 34, 9, 0, 0, 7); ctx.fillStyle = 'rgba(20,4,8,.4)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,58,.7)'; ctx.lineWidth = 2; ctx.stroke();   /* an ally's ring: no enemy has one */
      demonFrame(ctx, d, ...demonPose(d));
      ctx.globalAlpha = 1;
    });
  }
}
/* An imp (Dec 19: Pixel Lab art, art/pixellab/build_imp.py): 96x96 frames around its middle, at the heroes' pixel size. Each
   beats its wings out of step with the others. Before a shot is due it draws its arm in (anticipation), throws it out as the
   bolt leaves with a small lunge, then is knocked back by it (follow-through). [strip, frame, art px forward] */
export const IMP_CAST = { wind: 0.22 };   /* seconds before the shot */
export function impPose(imp, tick) {
  if (imp.shot > 0) { const u = 1 - Math.min(1, imp.shot / 0.25); return ['cast', 2, u < 0.3 ? 5 : -Math.round(5 * Math.sin((u - 0.3) / 0.7 * Math.PI))]; }
  if (imp.cd > 0 && imp.cd < IMP_CAST.wind) return ['cast', imp.cd > IMP_CAST.wind * 0.6 ? 0 : 1, -2];
  return ['fly', Math.abs(Math.floor((tick + imp.ox * 7) / 4)) % 6, 0];
}
/* The Greater Demon (Dec 19: Pixel Lab art, art/pixellab/build_demon.py): 256x256 frames, feet at y 240, his middle at x 131,
   drawn at the heroes' pixel size (1:1 on the board), half as tall again as a hero. He breathes (6 frames), walks (6, by the
   distance he covers) and rakes: the arm is up for the last moments before a hit is due (anticipation), comes down as the
   hit lands (fast), and he stays folded into it before he straightens (follow-through). All of it runs on the match's own
   time (d.t), so it keeps up at x3 and stops on a pause. */
const DEMON_ART = { size: 256, foot: 240, cx: 131, frames: { idle: 6, walk: 6, claw: 3 } };
export const DEMON_CLAW = { wind: 0.18, rake: 0.07, hold: 0.26 };   /* seconds */
export function demonPose(d) {
  if (d.cleave > (d.lastCleave || 0)) d.clawAt = d.t;
  d.lastCleave = d.cleave;
  const moved = Math.hypot(d.x - (d.px ?? d.x), d.y - (d.py ?? d.y)); d.px = d.x; d.py = d.y; d.steps = (d.steps || 0) + moved;
  const since = d.clawAt === undefined ? Infinity : d.clawAt - d.t;
  if (since < DEMON_CLAW.rake) return ['claw', 1];
  if (d.cd > 0 && d.cd < DEMON_CLAW.wind) return ['claw', 0];   /* first: at a high attack speed the hold gives way to the next wind-up */
  if (since < DEMON_CLAW.rake + DEMON_CLAW.hold) return ['claw', 2];
  if (moved > 0.05) return ['walk', Math.floor(d.steps / 9) % 6];
  return ['idle', Math.floor(Math.max(0, d.t) / 0.18) % 6];
}
function demonFrame(ctx, d, name, frame, sink = 0) {
  const A = DEMON_ART, strip = sprite('anim_demon_' + name), img = strip || sprite('minion_demon'), k = snapK(0.5);
  if (!img) { ctx.beginPath(); ctx.arc(d.x, d.y - 8, 18, 0, 7); ctx.fillStyle = '#7a1f2a'; ctx.fill(); return; }
  ctx.save(); ctx.translate(d.x, d.y + 14 + Math.round(sink / k) * k); ctx.scale(d.face < 0 ? -1 : 1, 1);
  ctx.drawImage(img, strip ? (frame % A.frames[name]) * A.size : 0, 0, A.size, A.size, -A.cx * k, -A.foot * k, A.size * k, A.size * k);
  ctx.restore();
}
const outBack = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

export const KIT_ZONE = {
  /* The Ranger's Ricochet ring: a golden ring on the ground, brightest when new, fading in its last half second. */
  ricochet(ctx, z) {
    const fade = Math.min(1, z.t * 2), pulse = 0.8 + 0.2 * Math.sin(z.t * 18);
    ctx.globalAlpha = 0.14 * fade; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = '#ffd76a'; ctx.fill();
    ctx.globalAlpha = 0.9 * fade * pulse; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.stroke();
    ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r - 4, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  },
  /* Pulse zones, by look: Hellfire's burning ground, the Infernal golem, the Paladin's Consecration. */
  pulse(ctx, z) {
    const fade = Math.min(1, z.t * 2), flick = 0.85 + 0.15 * Math.sin(z.t * 30);
    if (z.look === 'golem') {
      ctx.globalAlpha = 0.25 * fade; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = '#ff6a3a'; ctx.fill();
      ctx.globalAlpha = fade;
      if (!drawSprite(ctx, frameOf('minion_golem', ((z.t * 4) | 0) % 2 === 1), z.x, z.y - 14, 56)) { ctx.beginPath(); ctx.arc(z.x, z.y - 8, 16, 0, 7); ctx.fillStyle = '#5a3a2a'; ctx.fill(); }
      ctx.globalAlpha = 1; return;
    }
    if (z.look === 'hellfire' && drawShot(ctx, 'hellGround', z, z.x, z.y, 0, null, false, { r: z.r, left: z.t, next: z.next })) return;   /* burning ground (fx/impact.js) */
    if (z.look === 'consecrate' && drawShot(ctx, 'holyGround', z, z.x, z.y, 0, null, false, { r: z.r / drawScale('holyGround'), left: z.t, next: z.next })) return;   /* holy ground (fx/oath.js) */
    const col = z.look === 'consecrate' ? '255,233,160' : '255,106,58';
    ctx.globalAlpha = fade;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fillStyle = 'rgba(' + col + ',' + (0.22 * flick) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(' + col + ',.7)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 5; i++) {   /* little flames (or motes of light) dancing over it */
      const a = i * 1.26 + z.t * 3, rr = z.r * (0.3 + 0.12 * i);
      ctx.beginPath(); ctx.arc(z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr * 0.6, 2.5, 0, 7);
      ctx.fillStyle = z.look === 'consecrate' ? 'rgba(255,251,230,.8)' : 'rgba(255,200,90,.85)'; ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  /* Infernal's meteor: its shadow on the ground, growing as it falls. */
  meteor(ctx, z) {
    if (!marked.has(z)) { marked.add(z); pfxOn('impactMark', z.x, z.y, 0, null, { r: z.r * 2, kind: 'fire', fall: z.t, box: areaBox(z.r * 2, 20) }); }   /* its whole reach glows while it falls (fx/impact.js) */
    const k = 1 - z.t / z.life;
    ctx.beginPath(); ctx.ellipse?.(z.x, z.y, z.r * k, z.r * 0.4 * k, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();   /* its shadow on the ground; the meteor itself is in the sky (KIT_SKY) */
  },
  /* Totems (Totemist): the carved pole for its kind, a flash when it fires, fading in its last half second. */
  totem(ctx, z) {
    ctx.globalAlpha = Math.min(1, z.t * 2);
    ctx.beginPath(); ctx.ellipse?.(z.x, z.y + 14, 13, 4, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill();
    if (z.flash > 0) { ctx.beginPath(); ctx.arc(z.x, z.y - 6, 18 + 20 * z.flash, 0, 7); ctx.fillStyle = TOTEM_GLOW[z.kind]; ctx.fill(); }
    if (!drawSprite(ctx, 'minion_totem_' + z.kind, z.x, z.y - 8, 48)) { ctx.fillStyle = '#7a4b26'; ctx.fillRect(z.x - 5, z.y - 22, 10, 34); }
    ctx.globalAlpha = 1;
  },
  /* Fissure (Earthcaller): a jagged crack along the path (z.pts, from the engine), closing as it fades. */
  fissure(ctx, z) {
    const k = z.t / z.life, pts = z.pts || [];
    if (pts.length < 2) return;
    ctx.globalAlpha = Math.min(1, k * 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, c] of [[7 * k + 2, 'rgba(110,75,40,.9)'], [3 * k + 1, '#1a120a']]) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  /* Soul drain: drawn over the units (drawDrains); nothing on the ground. */
  drain() {},
  /* Judgement: a giant blade drops from above and flashes where it lands. */
  judgement(ctx, z) {
    if (!judged.has(z)) judged.set(z, !!(pfxOn('holySword', z.x, z.y, 0, null, { r: z.r * 2 / drawScale('holySword') }) || pfxOn('judgement', z.x, z.y, 0, null, { r: z.r * 2 })));   /* pixelfx: played once (Dec 19: the sword of light, fx/holy.js; else fx/moments.js) */
    if (judged.get(z)) return;
    const k = 1 - z.t / z.life, drop = Math.min(1, k * 3), y = z.y - 70 * (1 - drop);
    if (!drawSprite(ctx, 'fx_judgement', z.x, y - 18, 56)) {
      ctx.strokeStyle = '#fffbe6'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(z.x, y - 46); ctx.lineTo(z.x, y + 4); ctx.stroke();
      ctx.strokeStyle = '#d9b25a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(z.x - 10, y - 34); ctx.lineTo(z.x + 10, y - 34); ctx.stroke();
    }
    if (drop >= 1) {
      ctx.globalAlpha = Math.max(0, 1 - (k - 0.33) * 1.5);
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (1 + k), 0, 7); ctx.strokeStyle = '#fff0a8'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
};

/* Timed buff rings around heroes, by buff id (render.js draws the ring; others are soft blue). */
/* What falls from the sky (Dec 12): drawn over the heroes and enemies, after the ground pass (render.js), so it is never
   under them or darkened with the ground round an ultimate. */
export const KIT_SKY = {
  /* Infernal's meteor: a fireball falling toward its shadow */
  meteor(ctx, z) {
    const k = 1 - z.t / z.life, y = z.y - 140 * (1 - k), s = 24 + 30 * k;
    /* Dec 12: the Infernal's own meteor is big and falls from high up as things fall: slow at the top, fastest as it lands,
       so its path steepens to the ground (never flattens out); Meteor shower's small ones keep the Hellfire shot */
    if (!z.small && drawShot(ctx, 'infernalShot', z, z.x + 80 * (1 - k), z.y - 20 - 210 * (1 - k * k), 0, null, false, { scale: 2.6 + 0.8 * k })) return;
    if (drawShot(ctx, 'meteorShot', z, z.x + 30 * (1 - k), y, Math.PI / 2 + 0.4, null, false, { scale: z.small ? 1.2 : 1.7 })) return;   /* pixelfx: Hellfire's meteor, big (fx/elements.js) */
    if (!drawSprite(ctx, 'proj_fireball', z.x + 30 * (1 - k), y, s, Math.PI / 2 + 0.4)) { ctx.beginPath(); ctx.arc(z.x, y, s / 3, 0, 7); ctx.fillStyle = '#ff6a3a'; ctx.fill(); }
  },
};
export const BUFF_COLOR = { blessing: 'rgba(255,233,160,.85)', hymn: 'rgba(255,215,106,.55)', heresy: 'rgba(255,106,58,.8)', ancestral: 'rgba(122,208,224,.8)' };
const TOTEM_GLOW = { flame: 'rgba(255,138,61,.3)', frost: 'rgba(143,211,255,.3)', storm: 'rgba(255,228,92,.3)' };
/* Effect icons over enemies for the newer heroes' ailment and curses (render.js merges them into its list). */
export const KIT_AIL_ICON = { corruption: 'ail_corruption', hex: 'ail_hex', doom: 'ail_doom', verdict: 'ail_verdict', purge: 'ail_purge', link: 'ail_link', stun: 'ail_stun' };
export { T };
