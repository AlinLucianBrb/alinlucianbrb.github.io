/* Ultimates: what a hero does when its energy bar is full. The next attack becomes the ultimate.
   Each has damageMult (for the attack that triggers it) and can do something of its own in onFire(world, hero).
   To add one, register it here and set `ultimate` on a hero or an evolution choice in js/content/data.js. */
import { PROC } from '../content/effect-stats.js';
import { inflict, execute, oneAttack } from './combat.js';
import { applyEffect, lasting } from './effects.js';
import { T, COLS, ROWS } from '../content/data.js';
import { pathPos, knockback } from './enemies.js';
import { ELEMENT_CHANCE } from '../content/combat.js';
import { upgradeOf } from './upgrades.js';
import { liveText } from '../content/live-text.js';
import { relicOf } from './legend-perks.js';
export const ULTIMATES = {};
export const registerUltimate = (id, def) => { ULTIMATES[id] = def; };

registerUltimate('empowered', { name: 'Empowered strike', desc: 'The next attack deals double damage.', damageMult: 2 });   /* the archived heroes' */

/* Empower (Dec 9): the base heroes' ultimate upgrades their attack into a bigger one, instead of doubling it.
   Warrior, Ground slam: every enemy within radius x his range takes scale x his damage and is pushed back knock px.
   Mage, Fusion orb: a big orb flies to the target (speed px/s) and bursts: every enemy within radius px takes scale x her
   damage and is set on fire, chilled and shocked (the ailments of the bolt's three elements, as if each part had caused its own). */
export const EMPOWER = { slam: { radius: 1.6, scale: 2, knock: T }, orb: { radius: 55, scale: 2, speed: 260 } };
registerUltimate('slam', { name: 'Ground slam', desc: 'Slams the ground: every enemy around him takes {' + EMPOWER.slam.scale + '} and is pushed back 1 tile.', replaces: true,
  onFire(w, h, target) {
    const r = h.s.range * EMPOWER.slam.radius;
    if (target) w.fx?.shot?.(h, Math.atan2(target.y - h.y, target.x - h.x));   /* the screen plays his attack (the slam replaces the swing) */
    for (const e of [...w.enemies]) {
      if (e.dead || Math.hypot(e.x - h.x, e.y - h.y) > r + e.def.radius) continue;
      w.attack(h, e, EMPOWER.slam.scale);
      if (!e.dead) knockback(w, e, EMPOWER.slam.knock);
    }
    w.ev.emit('groundSlam', { hero: h, r });
  } });
registerUltimate('fusionorb', { name: 'Fusion orb', desc: 'Hurls a fusion orb that bursts on the target: every enemy around it takes {' + EMPOWER.orb.scale + '} and is set on fire, chilled and shocked.', replaces: true,
  onFire(w, h, target) {
    if (!target) return;
    w.fx?.shot?.(h, Math.atan2(target.y - h.y, target.x - h.x));   /* the screen plays her cast */
    w.projs.push({ type: 'orb', owner: h, target, x: h.x, y: h.y, tx: target.x, ty: target.y, dx: 1, dy: 0, scale: EMPOWER.orb.scale });
  } });
/* The orb bursting at (x, y) (projectiles.js). */
export function orbBurst(w, p) {
  const h = p.owner, r = EMPOWER.orb.radius;
  for (const e of [...w.enemies]) {
    if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > r + e.def.radius) continue;
    const dealt = w.attack(h, e, p.scale) || 0;
    if (e.dead) continue;
    inflict(w, h, e, 'burn', dealt / 3);
    applyEffect(e, 'chill', { t: ELEMENT_CHANCE.chill }, h);
    if (!e.dead) inflict(w, h, e, 'shock', dealt / 3);
  }
  w.ev.emit('orbBurst', { hero: h, x: p.x, y: p.y, r, crit: !!p.crit });   /* crit: for the picture */
}

/* Fire Mage: sets every enemy on the map on fire, as if each had been hit by the Mage. */
registerUltimate('inferno', { name: 'Inferno', desc: 'Sets every enemy on the map on fire.', damageMult: 1,
  onFire(w, h) {
    const u = upgradeOf(h, 'firemage_ult'), ign = relicOf(h, 'firemage');   /* Ignition: it also hits each one */
    for (const e of [...w.enemies]) {
      if (e.dead) continue;
      inflict(w, h, e, 'burn', h.s.damage * (u ? u.burn : 1));
      if (ign) { w.attack(h, e, ign.scale); if (e.dead) continue; }
      if (u) applyEffect(e, 'wildfire', { t: u.seconds, src: h }, h);
    }
  } });

/* Cold Mage: freezes every enemy on the map for 1 second. (At 2 seconds it fired about every 4 seconds and kept enemies
   frozen half the time: level 5 took the balance bot over two hours.) */
/* Dec 15: "a white nova from its feet that sends out a wave and freezes everyone touched by the wave": the freeze now
   rolls out from the Mage at NOVA_SPEED px/s over the whole map (zones.js nova), each enemy frozen as it reaches it. */
export const BLIZZARD_FREEZE = 1, NOVA_SPEED = 700, NOVA_WAIT = 0.2;   /* NOVA_WAIT: the snowflake at her feet before the wave leaves */
export function blizzardTouch(w, h, e) {
  const u = upgradeOf(h, 'coldmage_ult'), long = relicOf(h, 'coldmage');   /* Long winter: longer, and slowed after */
  applyEffect(e, 'freeze', { t: long ? long.freeze : BLIZZARD_FREEZE }, h);
  if (long) applyEffect(e, 'chill', { t: long.freeze + long.slow }, h);
  if (u) applyEffect(e, 'frostbite', { t: u.seconds }, h);
}
registerUltimate('blizzard', { time: true, name: 'Blizzard', desc: 'A wave of frost rolls out over the map, freezing every enemy it reaches for {t:' + BLIZZARD_FREEZE + '}.', damageMult: 1,
  onFire(w, h) {
    const far = Math.max(...[[0, 0], [COLS * T, 0], [0, ROWS * T], [COLS * T, ROWS * T]].map(([x, y]) => Math.hypot(x - h.x, y - h.y)));
    w.zones.push({ type: 'nova', owner: h, x: h.x, y: h.y, r: -NOVA_WAIT * NOVA_SPEED, far, t: NOVA_WAIT + far / NOVA_SPEED + 0.05, done: [] });
  } });

/* Lightning Mage: a storm over the Mage for 3 seconds, striking everything inside every half second for half a hit
   (each strike shocks, since the Lightning Mage always shocks). */
registerUltimate('storm', { name: 'Storm', desc: 'A storm around the Mage strikes and shocks every enemy inside for {t:3}.', damageMult: 1,
  onFire(w, h) {
    const u = upgradeOf(h, 'lightningmage_ult');
    w.zones.push({ type: 'storm', owner: h, x: h.x, y: h.y, r: h.s.range * 1.3, t: lasting(h, u ? u.seconds : 3), next: 0, every: 0.5 / (relicOf(h, 'lightningmage') || { often: 1 }).often, scale: 0.5, ...(u ? { follow: u.speed } : {}) });
  } });

/* Called by every behavior just before an attack, with the attack's target: returns the damage multiplier for this attack
   (1, or the ultimate's) and empties the bar when the ultimate fires. An ultimate with replaces: true returns 0: the hero
   does not make its normal attack (the ultimate is the attack, like the Marksman's arrow). */
export function attackMult(w, h, target) {
  const u = h.energy >= h.s.energyMax ? ULTIMATES[h.def.ultimate] : null;
  if (!u || buffActive(h, u, w)) return basicAttack(w, h, target);   /* a buff ultimate waits, bar full, until its buff on the caster runs out */
  w.basicNow = null;
  const encore = h.s.encore > 0 && (h.ults + 1) % PROC.encoreEvery === 0;   /* Encore: every 3rd ultimate keeps the bar full, so it comes again at once */
  if (!encore && !(h.s.thrift > 0 && w.rng.combat.next() < h.s.thrift)) h.energy = 0;   /* Second Wind: a chance to keep it */
  h.ults++; h.ultNow = true;
  if (u.onFire) u.onFire(w, h, target);
  w.ev.emit('ultimate', { hero: h, ultimate: u, target });
  return u.replaces ? 0 : (u.damageMult || 1);
}

/* A basic attack (no ultimate this time): its damage multiplier. It also marks the hits that follow, until the behavior's
   charge (w.afterAttack, endAttack below), as the basic attack's (w.basicNow; its projectiles get p.basic), for Ricochet shot
   (procs.js). The Battery, Rhythm, Steady aim and Charged strikes relics. */
function basicAttack(w, h, target) {
  const s = h.s, root = h.echoOf || h;
  let k = s.battery > 0 ? 1 - s.battery : 1;
  if (s.charged > 0) gainEnergy(root, s.charged * root.s.energyMax);   /* Charged strikes: the bar fills on basic attacks too */
  if (s.rhythm > 0) {   /* Rhythm: more on the same target; an attack without one keeps the count */
    if (target) { if (root.rhythmOn === target) root.rhythmN = Math.min(PROC.rhythmMost, (root.rhythmN || 0) + 1); else { root.rhythmOn = target; root.rhythmN = 0; } }
    k *= 1 + s.rhythm * (root.rhythmN || 0);
  }
  if (s.steady > 0) k *= 1 + s.steady * Math.min(PROC.steadyMost, root.still || 0);   /* Steady aim: waves without moving */
  w.basicNow = h; h.projMark = w.projs.length;
  root.basicK = k;   /* what minions made by basic attacks hit with (the Summoner's imps, the Totemist's totems) */
  return k;
}
/* After an attack (behaviors.js charge): the projectiles it fired are the basic attack's. */
export function endAttack(w, h) {
  if (w.basicNow !== h) return;
  for (let i = h.projMark || 0; i < w.projs.length; i++) if (w.projs[i].owner === h) w.projs[i].basic = true;
  w.basicNow = null;
}

/* An ultimate's description for a hero: "{6}" in it is damage of its own (not a boost to an attack the hero already makes),
   shown as the number it deals with these stats ("about 156 damage"), or without stats as "6 times his damage". */
export function ultDesc(u, s) {
  if (!u) return '';
  return liveText(u.desc, s);   /* {N}, {t:N}...: js/content/live-text.js */
}

/* Ultimates that put something lasting on the caster (a buff, or a state like the wolf's rage) are not cast again while it
   lasts: u.buff names the buff id, or u.active(h, w) says whether its effect is still on (w: only at the attack;
   the Occult's Doom waits there while everyone in his aura carries a bomb). */
export function buffActive(h, u, w = null) {
  if (u.active) return !!u.active(h, w);
  return !!(u.buff && h.buffs && h.buffs.some(b => b.id === u.buff && b.t > 0));
}

/* Called by every behavior after an attack. The attack that fired the ultimate does not refill the bar. */
export function gainEnergy(h, amount) {
  h.energy = Math.min(h.s.energyMax, h.energy + amount);
}

/* The Hunter: charges for a moment, then looses an arrow that flies through every enemy in a straight line (aimed at the
   attack's target) for 3x a hit each. It replaces the normal arrow. */
registerUltimate('piercing', { name: 'Piercing shot', desc: 'Charges a powerful arrow that pierces every enemy in its path for triple damage.', replaces: true,
  onFire(w, h, target) {
    const tx = target ? target.x : h.x + 1, ty = target ? target.y : h.y, len = Math.hypot(tx - h.x, ty - h.y) || 1;
    w.projs.push({ type: 'pierce', owner: h, x: h.x, y: h.y, dx: (tx - h.x) / len, dy: (ty - h.y) / len, charge: 0.35, dist: 0, max: 1000, hit: new Set(), scale: 3 });
  } });

/* Boomerang Ranger: a boomerang spins around the Ranger for 6 seconds, hitting every enemy it touches for 3x (each one at
   most every 0.4 s). Several at once are spread evenly around the circle (see the orbit projectile). */
export const ORBIT_SCALE = 3, ORBIT_REHIT = 0.4;   /* each touch hits for 3x, each enemy at most every 0.4 s */
registerUltimate('orbit', { name: 'Spinning blade', desc: 'A boomerang spins around the hero for {t:6}, hitting everything it touches for {3} each time.', damageMult: 1,
  onFire(w, h) {
    const n = (upgradeOf(h, 'boomeranger_ult') || { blades: 1 }).blades;
    const razor = relicOf(h, 'boomeranger');   /* Razor wind: hits more often, and harder */
    for (let k = 0; k < n; k++) w.projs.push({ type: 'orbit', owner: h, x: h.x, y: h.y, t: lasting(h, 6), rot: 0, hitT: new Map(), scale: ORBIT_SCALE * (razor ? 1 + razor.more : 1), rehit: ORBIT_REHIT / (razor ? razor.often : 1) });
  } });

/* Where ground effects go (Hunter's traps, Alchemist's puddles): path tiles within the hero's range, first under the
   enemies in range (the ones furthest along first), then the tiles closest to the entrance. Returns up to n of
   { i (path index), x, y }, skipping the path indices in `taken`. */
export function groundSpots(w, h, n, taken = new Set()) {
  const r2 = h.s.range * h.s.range, out = [], used = new Set(taken);
  const spot = i => { const [cx, cy] = w.path[i]; return { i, x: (cx + 0.5) * T, y: (cy + 0.5) * T, ok: cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS }; };
  const add = i => { if (out.length >= n || used.has(i)) return; const c = spot(i); if (!c.ok || (c.x - h.x) ** 2 + (c.y - h.y) ** 2 > r2) return; used.add(i); out.push(c); };
  const near = w.enemies.filter(e => !e.dead && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= r2).sort((a, b) => b.d - a.d);
  for (const e of near) add(Math.max(0, Math.min(w.path.length - 1, Math.round(e.d / T))));
  for (let i = 0; i < w.path.length && out.length < n; i++) add(i);
  return out;
}

/* Hunter: lays up to 3 traps on path tiles within range: under the enemies in range first, then toward the entrance
   (groundSpots). A trap bursts when an enemy steps on it, dealing 4x a hit of toxic damage to everything close by.
   At most 6 of a Hunter's traps are out at once (the oldest goes). */
export const TRAP = { count: 3, max: 6, scale: 4, radius: 34, trigger: 14, life: 20 };
registerUltimate('traps', { name: 'Toxic traps', desc: 'Lays 3 traps under enemies or toward the entrance that burst with heavy toxic damage when stepped on.', damageMult: 1,
  onFire(w, h) {
    const taken = new Set(w.zones.filter(z => z.type === 'trap').map(z => z.cell));
    const u = upgradeOf(h, 'hunter_ult'), max = u ? u.max : TRAP.max;
    const snare = relicOf(h, 'hunter');   /* Snare traps: they root */
    for (const c of groundSpots(w, h, u ? u.count : TRAP.count, taken)) w.zones.push({ type: 'trap', owner: h, cell: c.i, x: c.x, y: c.y, r: TRAP.radius, t: lasting(h, TRAP.life), scale: TRAP.scale,
      ...(u ? { pool: { radius: u.radius, seconds: u.seconds } } : {}), ...(snare ? { root: snare.root } : {}) });
    const mine = w.zones.filter(z => z.type === 'trap' && z.owner === h);
    for (let k = 0; k < mine.length - max; k++) mine[k].t = 0;
  } });

/* Berserker: Frenzy, +50% damage and attack speed for 5 seconds (more, so it multiplies everything else). */
export const FRENZY = { seconds: 5, mods: [{ stat: 'damage', type: 'more', value: 0.5 }, { stat: 'speed', type: 'more', value: 0.5 }] };
registerUltimate('frenzy', { buff: 'frenzy', name: 'Frenzy', desc: '+50% damage and attack speed for {t:5}.', damageMult: 1,
  onFire(w, h) {
    const r = relicOf(h, 'berserker');   /* Rampage: more damage, and longer */
    h.frenzyMore = 0;
    w.addBuff(h, 'frenzy', 'Frenzy', r ? [{ stat: 'damage', type: 'more', value: r.more }, FRENZY.mods[1]] : FRENZY.mods, FRENZY.seconds + (r ? r.longer : 0));
  } });

/* Commander: Rally, doubles the energy every hero within 220 px (the Commander too) gets from attacks, for 5 seconds. */
export const RALLY = { seconds: 5, radius: 220, mods: [{ stat: 'energyPerSecond', type: 'inc', value: 1 }] };
export const rallyReach = h => { const flag = relicOf(h, 'commander'); return RALLY.radius * (flag ? flag.wider : 1); };   /* Battle standard: further */
registerUltimate('rally', { buff: 'rally', name: 'Rally', desc: 'Doubles energy gain for nearby heroes, the Commander included, for {t:5}.', damageMult: 1,
  onFire(w, h) {
    const flag = relicOf(h, 'commander'), radius = rallyReach(h);   /* Battle standard: further, and faster */
    const mods = [...RALLY.mods, ...(upgradeOf(h, 'commander_ult') || { mods: [] }).mods, ...(flag ? [{ stat: 'speed', type: 'more', value: flag.speed }] : [])];
    for (const o of w.heroes) if ((o.x - h.x) ** 2 + (o.y - h.y) ** 2 <= radius ** 2) w.addBuff(o, 'rally', 'Rally', mods, RALLY.seconds, h);
    w.fx?.slash(h.x, h.y, 0, Math.PI, radius, 0.5, 'rgba(127,179,255,.3)');   /* a soft flash: it covers a big area */
  } });

/* Sentinel: Barricade, blocks the path for 1 second right in front of the enemy the Sentinel is attacking, so that enemy
   and everything behind it stop at once. (Placed further ahead it would block nothing: enemies cover about 50 px a second.) */
export const BARRICADE = { seconds: 1, ahead: 4 };
registerUltimate('barricade', { name: 'Barricade', desc: 'Blocks the path in front of the enemies, stopping them for {t:1}.', damageMult: 1,
  onFire(w, h, target) {
    if (!target) return;
    const d = Math.min(target.d + BARRICADE.ahead, (w.path.length - 1.01) * T), i = d / T, k = Math.floor(i), f = i - k;
    const a = w.path[k], b = w.path[k + 1] || a, u = upgradeOf(h, 'sentinel_ult');
    w.zones.push({ type: 'barrier', owner: h, d, x: (a[0] + 0.5 + (b[0] - a[0]) * f) * T, y: (a[1] + 0.5 + (b[1] - a[1]) * f) * T,
      r: T / 2, t: lasting(h, u ? u.seconds : BARRICADE.seconds), ...(u ? { burst: { radius: u.radius, scale: u.scale } } : {}), ...(relicOf(h, 'sentinel') ? { stun: relicOf(h, 'sentinel').stun } : {}) });   /* Bulwark: the held ones stay stunned after */
  } });

/* ---- Rogue ---- */
/* Rogue: marks every enemy on the map for 6 seconds. Hits against a marked enemy have +25% crit chance and +50% crit damage. */
export const MARK = { seconds: 6, chance: 0.25, dmg: 0.5 };
/* Rogue (Dec 15): "The ultimate is changed to a fan of knives. The rogue throws relentlessly waves of knives in a cone for
   1.5 sec every 0.3. fan works as the blade of commander": a wave of FAN.knives knives every FAN.every s for FAN.seconds,
   spread over FAN.cone at the leading enemy within reach (zones.js fan); each flies straight out to FAN.reach x his range
   and cuts every enemy in its way once for FAN.scale of his hit (projectiles.js knife), each knife critical or not from
   the throw. The old Mark is kept for the Assassin's clones' mark (and the archived ultimates). */
export const FAN = { seconds: 1.5, every: 0.3, knives: 5, cone: Math.PI / 3, reach: 2.6, scale: 0.5, speed: 520 };
registerUltimate('fan', { name: 'Fan of knives', desc: 'Throws a fan of ' + FAN.knives + ' knives every ' + FAN.every + ' seconds for {t:' + FAN.seconds + '}; each knife cuts every enemy in its way for {' + FAN.scale + '}.', damageMult: 1,
  onFire(w, h, target) {
    w.zones.push({ type: 'fan', owner: h, x: h.x, y: h.y, r: h.s.range * FAN.reach, t: lasting(h, FAN.seconds), waves: Math.round(lasting(h, FAN.seconds) / FAN.every), next: 0, a: target ? Math.atan2(target.y - h.y, target.x - h.x) : 0 });
  } });
registerUltimate('mark', { name: 'Mark', desc: 'Marks every enemy on the map for {t:6}: +25% crit chance and +50% crit damage against them.', damageMult: 1,
  onFire(w, h) { for (const e of w.enemies) if (!e.dead) applyEffect(e, 'mark', { t: MARK.seconds, chance: MARK.chance, dmg: MARK.dmg }, h); } });

/* Assassin: clones appear behind every enemy on the map and strike each one twice. It replaces the normal strike.
   Dec 15: each clone is the basic attack's shadow (its 'shade' event: the picture), and every enemy struck is marked for
   SHADE_MARK.seconds: critical hits on it deal SHADE_MARK.dmg more damage (the Mark effect with no extra chance). */
export const SHADE_MARK = { seconds: 2.5, dmg: 0.1 };
registerUltimate('clones', { name: 'Shadow clones', desc: 'Clones appear behind every enemy on the map and strike each one twice; each is marked: +10% critical damage against it for {t:' + SHADE_MARK.seconds + '}.', replaces: true,
  onFire(w, h) {
    const strikes = (relicOf(h, 'assassin') || { strikes: 2 }).strikes;   /* Thousand cuts: more strikes each */
    for (const e of [...w.enemies]) {
      if (e.dead) continue;
      const len = Math.hypot(e.x - h.x, e.y - h.y) || 1, bx = e.x + (e.x - h.x) / len * 16, by = e.y + (e.y - h.y) / len * 16, a = Math.atan2(e.y - by, e.x - bx);
      w.ev?.emit('shade', { hero: h, x: bx, y: by, enemy: e });
      for (let k = 0; k < strikes && !e.dead; k++) { const own = w.attackRoll; w.attackRoll = {}; w.attack(h, e, 1); w.attackRoll = own; w.fx?.slash(bx, by, a + (k % 2 ? 0.5 : -0.5), Math.PI / 3, 26, 0.18, '#c9a6ff', h); }
      if (!e.dead) applyEffect(e, 'mark', { t: lasting(h, SHADE_MARK.seconds), chance: 0, dmg: SHADE_MARK.dmg }, h);
      const u = upgradeOf(h, 'assassin_ult'); if (u) execute(w, h, e, u.execute);
    }
  } });

/* Toxicologist: throws a bottle at the strongest, toughest enemy in range; it leaves a puddle of poison for 6 seconds that
   poisons every enemy in it once a second (each time as if hit by the Toxicologist). The daggers are thrown as usual. */
export const POISON_POOL = { seconds: 6, radius: 44, every: 1 };
registerUltimate('poisonflask', { name: 'Poison flask', desc: 'A bottle of poison leaves a puddle that poisons every enemy walking through it.', damageMult: 1,
  onFire(w, h, target) {
    if (!target) return;
    w.projs.push({ type: 'flask', owner: h, x: h.x, y: h.y, sx: h.x, sy: h.y, tx: target.x, ty: target.y, t: 0,
      dur: Math.max(0.2, Math.hypot(target.x - h.x, target.y - h.y) / 320), land: 'poisonpool' });
  } });

/* Alchemist: 3 flammable puddles on the path (under enemies in range first, then toward the entrance) for 8 seconds. Enemies
   in a puddle move at half speed; a burning enemy in one makes it explode: 3x a fire hit to everything within 64 px. */
export const OIL = { count: 3, seconds: 8, radius: 28, blast: 64, scale: 3 };
registerUltimate('oil', { name: 'Flammable puddles', desc: 'Flammable puddles slow enemies; a burning enemy in one makes it explode.', damageMult: 1,
  onFire(w, h) {
    const taken = new Set(w.zones.filter(z => z.type === 'oil').map(z => z.cell));
    for (const c of groundSpots(w, h, OIL.count, taken)) w.zones.push({ type: 'oil', owner: h, cell: c.i, x: c.x, y: c.y, r: OIL.radius, t: lasting(h, OIL.seconds) });
  } });

/* ---- Druid ---- */
/* Druid (Dec 15): Grasping roots, roots burst up under every enemy in the Druid's range: ROOTS.scale x a hit to each,
   and each is held (rooted) for ROOTS.seconds. Nature's grasp below is kept for tools and old saves. */
export const ROOTS = { seconds: 0.5, scale: 2 };
registerUltimate('roots', { name: 'Grasping roots', desc: 'Roots burst up under every enemy in range: {2} to each, and hold it for {t:0.5}.', damageMult: 1,
  onFire(w, h) {
    const r2 = h.s.range * h.s.range;
    for (const e of [...w.enemies]) {
      if (e.dead || (e.x - h.x) ** 2 + (e.y - h.y) ** 2 > r2) continue;
      oneAttack(w, h, crit => { w.ev?.emit('rootsUp', { enemy: e, hero: h, crit }); w.attack(h, e, ROOTS.scale); });
      if (!e.dead) applyEffect(e, 'root', { t: lasting(h, ROOTS.seconds) }, h);
    }
  } });

/* Druid: Nature's grasp, for 6 seconds every hero within 180 px (the Druid too) has +10% chance to root the enemies it hits. */
export const GRASP = { seconds: 6, radius: 180, mods: [{ stat: 'rootChance', type: 'flat', value: 0.1 }] };
registerUltimate('grasp', { buff: 'grasp', name: "Nature's grasp", desc: 'For {t:6}, heroes near the Druid (the Druid too) have +10% chance to root the enemies they hit.', damageMult: 1,
  onFire(w, h) {
    for (const o of w.heroes) if ((o.x - h.x) ** 2 + (o.y - h.y) ** 2 <= GRASP.radius ** 2) w.addBuff(o, 'grasp', "Nature's grasp", GRASP.mods, GRASP.seconds, h);
    w.fx?.slash(h.x, h.y, 0, Math.PI, GRASP.radius, 0.5, 'rgba(143,191,90,.35)');
  } });

/* Animalic Druid: Enrage, the wolf grows bigger and stronger for 6 seconds: twice the reach and twice the damage. */
export const ENRAGE = { seconds: 6 };
registerUltimate('enrage', { active: h => h.rage > 0, name: 'Enrage', desc: 'The wolf grows bigger and stronger for {t:6}: twice the reach and twice the damage.', damageMult: 1,
  onFire(w, h) { h.rage = lasting(h, ENRAGE.seconds) * (relicOf(h, 'animalic') || { times: 1 }).times; } });   /* Alpha wolf: longer */

/* Naturist Druid: Bramble spikes, every thorn patch of the Druid erupts: each enemy standing in one (or close to it) takes
   4x a hit, once, however many patches it stands in. */
export const SPIKES = { scale: 4, reach: 1.3, show: 0.45 };
registerUltimate('spikes', { name: 'Bramble spikes', desc: 'Every thorn patch erupts in spikes: {4} to each enemy standing in one.', damageMult: 1,
  onFire(w, h) { h.erupt = true; } });
export function erupt(w, h) {
  const hit = new Set(), root = upgradeOf(h, 'naturist_ult');
  oneAttack(w, h, crit => { for (const z of w.zones) {
    if (z.type !== 'thorns' || z.owner !== h) continue;
    z.spikeT = SPIKES.show; w.ev?.emit('spikesUp', { zone: z, crit });
    const r2 = (z.r * SPIKES.reach) ** 2;
    for (const e of w.enemies) if (!e.dead && !hit.has(e) && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= r2) { hit.add(e); w.ev?.emit('thornHit', { enemy: e, big: true, crit }); w.attack(h, e, SPIKES.scale); if (root && !e.dead) { applyEffect(e, 'root', { t: root.seconds }, h); } }
  } });
}

/* Lunar Druid: Moonfall, a moon falls where the targeted enemy will be in 0.6 seconds and smashes everything within 70 px
   for 5x a hit of the Druid's cold damage (which also slows). */
export const MOON = { fall: 0.6, radius: 70, scale: 5 };
const landing = { x: 0, y: 0 };
registerUltimate('moonfall', { name: 'Moonfall', desc: 'A moon falls on the enemies and smashes everything around it for {5}.', damageMult: 1,
  onFire(w, h, target) {
    if (!target) return;
    pathPos(w.path, Math.min(w.path.length - 1.001, (target.d + target.speed * MOON.fall) / T), landing);
    const full = relicOf(h, 'lunar');   /* Full moon: harder, and wider */
    w.zones.push({ type: 'moonfall', owner: h, x: landing.x, y: landing.y, r: MOON.radius * (full ? full.wider : 1), t: MOON.fall, fall: MOON.fall, scale: MOON.scale * (full ? full.scale : 1) });
    const u = upgradeOf(h, 'lunar_ult');   /* smaller moons after it, where the target will be by then */
    for (let k = 1; u && k <= u.moons; k++) {
      const fall = MOON.fall + k * u.gap;
      pathPos(w.path, Math.min(w.path.length - 1.001, (target.d + target.speed * fall) / T), landing);
      w.zones.push({ type: 'moonfall', owner: h, x: landing.x, y: landing.y, r: MOON.radius * u.radius, t: fall, fall, scale: MOON.scale * u.scale });
    }
  } });
