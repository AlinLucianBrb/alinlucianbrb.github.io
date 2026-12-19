/* Pixel-art sprites, built by `python3 art/build.py` into assets/ (see the Art section of the README).
   Sprites load in the background the first time they are asked for. Until one has loaded (or if it fails, or there is no
   browser to load it, as in the tests), get() returns null and the renderer draws its plain shapes instead, so the game
   never waits for art. Images are drawn with smoothing off so the pixels stay sharp. */
import { LEGENDARIES } from '../content/legendaries.js';
import { HEROES, RELICS } from '../content/data.js';
import { MATCH_RELICS, relicDef } from '../content/match-relics.js';
import { ITEMS } from '../content/items.js';
import { MATERIALS } from '../content/crafting.js';
import { ENEMIES } from '../engine/enemies.js';
import { ULTIMATES } from '../engine/ultimates.js';
import '../engine/kits/index.js';   /* the hero kits register their ultimates (their icons are listed below) */

import { TILT, project, scaleAt } from './camera.js';
import { snapK } from './pixels.js';

const BASE = new URL('../../assets/', import.meta.url);
export const spriteUrl = name => new URL(name + '.png', BASE).href;

/* Every sprite the game uses (a test checks that each one is in assets/). */
/* Ability icons on the hero buttons: the basic attack icon for each hero and evolution (ultimates use ability_ult_<id>). */
export const ATTACK_ICON = {
  warrior: 'atk_sword', berserker: 'atk_twin', commander: 'atk_launch', sentinel: 'atk_sword',
  ranger: 'atk_arrow', marksman: 'atk_line', boomeranger: 'atk_boomerang', hunter: 'atk_arrow_toxic',
  mage: 'atk_arcane', firemage: 'atk_fire', coldmage: 'atk_cold', lightningmage: 'atk_lightning',
  rogue: 'atk_twin', assassin: 'atk_blink', toxicologist: 'atk_daggers', alchemist: 'atk_flask',
  druid: 'atk_seed', animalic: 'atk_wolf', naturist: 'atk_thorns', lunar: 'atk_moonbeam',
  priest: 'atk_smite', incantation: 'atk_aura_holy', archangel: 'atk_lance', gospel: 'atk_psalm',
  warlock: 'atk_shadow', occult: 'atk_aura_shadow', summoner: 'atk_imp', infernalist: 'atk_hellfire',
  paladin: 'atk_hammer', heretic: 'atk_flail', inquisitor: 'atk_chain', crusader: 'atk_spear',
  shaman: 'atk_lightning', witchdoctor: 'atk_dart', totemist: 'atk_totem', earthcaller: 'atk_fissure'
};
export const attackIcon = def => 'ability_' + (ATTACK_ICON[def.form || def.id] || 'atk_sword');
/* an ultimate without a picture of its own yet borrows one (Dec 15: the Rogue's Fan of knives shows the crossed daggers) */
const ULT_ICON = { fan: 'atk_daggers', roots: 'ult_grasp', nova: 'ult_blessing', tornado: 'ult_storm' };
export const ultimateIcon = def => 'ability_' + (ULT_ICON[def.ultimate] || 'ult_' + def.ultimate);
/* An ultimate relic's icon (js/content/legendaries.js): the picture of its form's basic attack or ultimate, the one it powers
   up, alone like every relic icon (relicu_: no slot, no rim; build_icons.py). */
export function ultRelicIcon(l) {
  const c = HEROES.flatMap(h => h.evolutions.flatMap(st => st.choices)).find(c => c.id === l.form);
  return (l.slot === 'attack' ? attackIcon({ form: l.form }) : ultimateIcon({ ultimate: c ? c.ultimate : '' })).replace(/^ability_/, 'relicu_');
}
/* A relic's icon (art/relics.py): relic_ and its name in lower case, every run of other characters turned into "_". */
/* A relic's icon: a match relic names its own (match-relics.js), the others are relic_<name>. */
export const relicIcon = name => (relicDef(name) && relicDef(name).icon) || 'relic_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
/* Animated heroes (the 128 px style, made with Pixel Lab; the source files are in art/pixellab/). Each animation is a sheet of
   square frames side by side, the figure facing left. foot: where the feet touch the ground on a frame (the hero stands on
   that point); attack.swings: which way the attack art swings; height: the figure's height in frame pixels; tiles: how tall it is drawn on the map, in tiles. A hero without
   an entry (and every evolved form, for now) uses its old two-frame sprite. portrait: the still image for the menus. */
/* Which attack frame shows `sec` seconds into a swing, or -1 once it is over. An attack plays at its fps, or with its own
   per-frame durations (ms); those are squeezed to fit `period` (the hero's time between attacks) when it attacks faster. */
export function attackFrame(part, sec, period = Infinity) {
  if (!part.durations) { const f = Math.floor(sec * part.fps); return f < part.frames ? f : -1; }
  const total = part.durations.reduce((a, b) => a + b, 0) / 1000, k = Math.min(1, period / total);
  let t = sec / k * 1000;
  for (let i = 0; i < part.durations.length; i++) { if (t < part.durations[i]) return i; t -= part.durations[i]; }
  return -1;
}
/* How long (s) a hand-timed attack takes to reach its last frame, the strike: its slash effect waits that long, so it shows
   when the blade lands rather than during the wind-up. 0 for attacks played at an fps. */
export function strikeDelay(part, period = Infinity) {
  if (!part || !part.durations) return 0;
  const d = part.durations, total = d.reduce((a, b) => a + b, 0) / 1000, k = Math.min(1, period / total);
  return d.slice(0, part.strike != null ? part.strike : d.length - 1).reduce((a, b) => a + b, 0) / 1000 * k;   /* strike: the frame the blade lands on (default the last) */
}
/* A hero's time between attacks, s (its cooldown at its attack or cast speed); Infinity when it has no stats. */
export const attackPeriod = t => (t && t.s && t.s.cooldown ? t.s.cooldown / ((t.s[(t.def && t.def.rate) || 'speed']) || 1) : Infinity);
export const HERO_ANIM = {
  warrior: { frame: 192, foot: [91, 185], height: 125, tiles: 1.6, portrait: 'portrait_warrior',
    idle: { name: 'anim_warrior_idle', frames: 4, fps: 5 },
    /* hand-timed on a bigger frame (art/pixellab/build_attacks.py): the raise held, a smear as the blade comes down, the strike held low */
    attack: { name: 'anim_warrior_attack', frames: 3, frame: 256, foot: [115, 235], durations: [340, 60, 450], swings: 'left' } },
  ranger: { frame: 160, foot: [80, 140], height: 123, tiles: 1.6, muzzle: [40, 42], portrait: 'portrait_ranger',
    idle: { name: 'anim_ranger_idle', frames: 4, fps: 5 }, attack: { name: 'anim_ranger_attack', frames: 4, fps: 10, swings: 'left' } },
  mage: { frame: 160, foot: [66, 141], height: 124, tiles: 1.6, muzzle: [25, 25], portrait: 'portrait_mage',
    idle: { name: 'anim_mage_idle', frames: 4, fps: 5 }, attack: { name: 'anim_mage_attack', frames: 4, fps: 10, swings: 'left' } },
  rogue: { frame: 160, foot: [74, 140], height: 122, tiles: 1.6, portrait: 'portrait_rogue',
    idle: { name: 'anim_rogue_idle', frames: 4, fps: 5 }, attack: { name: 'anim_rogue_attack', frames: 4, fps: 12, swings: 'left' } },
  druid: { frame: 160, foot: [88, 141], height: 123, tiles: 1.6, muzzle: [47, 25], portrait: 'portrait_druid',
    idle: { name: 'anim_druid_idle', frames: 4, fps: 5 }, attack: { name: 'anim_druid_attack', frames: 4, fps: 10, swings: 'left' } },
  priest: { frame: 160, foot: [74, 140], height: 123, tiles: 1.6, muzzle: [47, 25], portrait: 'portrait_priest',
    idle: { name: 'anim_priest_idle', frames: 4, fps: 5 }, attack: { name: 'anim_priest_attack', frames: 4, fps: 10, swings: 'left' } },
  warlock: { frame: 160, foot: [75, 140], height: 123, tiles: 1.6, muzzle: [37, 50], portrait: 'portrait_warlock',
    idle: { name: 'anim_warlock_idle', frames: 4, fps: 5 }, attack: { name: 'anim_warlock_attack', frames: 4, fps: 10, swings: 'left' } },
  paladin: { frame: 160, foot: [86, 140], height: 123, tiles: 1.6, portrait: 'portrait_paladin',
    idle: { name: 'anim_paladin_idle', frames: 4, fps: 5 }, attack: { name: 'anim_paladin_attack', frames: 4, fps: 12, swings: 'left' } },
  shaman: { frame: 160, foot: [75, 141], height: 123, tiles: 1.6, muzzle: [27, 43], portrait: 'portrait_shaman',
    idle: { name: 'anim_shaman_idle', frames: 4, fps: 5 }, attack: { name: 'anim_shaman_attack', frames: 4, fps: 10, swings: 'left' } }
};
/* Evolved forms (art/pixellab/build_evolutions.py): the same person as the base hero in new or upgraded gear, animated the
   same way (idle loop, attack), drawn a little taller than the base heroes (FORM_TILES) so the evolution reads as
   progress. base: the hero it evolves from (its muzzle, unless the form has its own, and swing side are reused); foot and height in frame pixels. */
const FORM_TILES = 1.78;
const FORMS = {
  alchemist: { focus: 60, base: 'rogue', foot: [65, 139], height: 122, idle: 4, attack: 4 },
  animalic: { focus: 67, base: 'druid', foot: [65, 138], height: 122, idle: 4, attack: 4 },
  archangel: { focus: 63, base: 'priest', foot: [65, 139], height: 126, idle: 4, attack: 4 },
  assassin: { focus: 56, base: 'rogue', foot: [65, 139], height: 123, idle: 4, attack: 4 },
  berserker: { focus: 56, base: 'warrior', foot: [63, 139], height: 125, idle: 4, attack: 4, durations: [250, 70, 300, 180], strike: 2 },
  boomeranger: { focus: 63, base: 'ranger', foot: [70, 139], height: 123, idle: 4, attack: 4 },
  coldmage: { focus: 41, base: 'mage', foot: [54, 139], height: 125, idle: 4, attack: 4 },
  commander: { focus: 53, base: 'warrior', foot: [59, 139], height: 125, idle: 4, attack: 4, durations: [250, 70, 300, 180], strike: 2 },
  crusader: { focus: 55, base: 'paladin', foot: [66, 139], height: 126, idle: 4, attack: 4 },
  earthcaller: { focus: 66, base: 'shaman', foot: [58, 139], height: 123, idle: 4, attack: 3 },
  firemage: { focus: 42, base: 'mage', foot: [52, 139], height: 126, idle: 4, attack: 4 },
  gospel: { focus: 60, base: 'priest', foot: [67, 139], height: 122, idle: 4, attack: 4 },
  heretic: { focus: 59, base: 'paladin', foot: [63, 139], height: 123, idle: 4, attack: 3 },
  hunter: { focus: 58, base: 'ranger', foot: [70, 139], height: 125, idle: 4, attack: 4 },
  incantation: { focus: 61, base: 'priest', foot: [69, 139], height: 125, idle: 4, attack: 4 },
  infernalist: { focus: 55, base: 'warlock', foot: [81, 140], height: 127, idle: 4, attack: 3 },
  inquisitor: { focus: 62, base: 'paladin', foot: [65, 139], height: 125, idle: 4, attack: 3 },
  lightningmage: { focus: 42, base: 'mage', foot: [53, 139], muzzle: [30, 32], height: 125, idle: 4, attack: 4 },
  lunar: { focus: 60, base: 'druid', foot: [66, 138], height: 124, idle: 4, attack: 4 },
  marksman: { focus: 54, base: 'ranger', foot: [69, 139], height: 124, idle: 4, attack: 4 },
  naturist: { focus: 58, base: 'druid', foot: [90, 139], height: 126, idle: 4, attack: 4 },
  occult: { focus: 63, base: 'warlock', foot: [58, 140], height: 126, idle: 4, attack: 4 },
  sentinel: { focus: 69, base: 'warrior', foot: [87, 139], height: 125, idle: 4, attack: 4, durations: [250, 70, 300, 180], strike: 2 },
  summoner: { focus: 59, base: 'warlock', foot: [60, 140], height: 127, idle: 4, attack: 3 },
  totemist: { focus: 62, base: 'shaman', foot: [58, 139], height: 126, idle: 4, attack: 4 },
  toxicologist: { focus: 61, base: 'rogue', foot: [65, 139], height: 122, idle: 4, attack: 4 },
  witchdoctor: { focus: 58, base: 'shaman', foot: [58, 139], height: 126, idle: 4, attack: 4 }
};
for (const [id, f] of Object.entries(FORMS)) {
  const b = HERO_ANIM[f.base];
  HERO_ANIM[id] = { id, frame: 160, focus: f.focus, foot: f.foot, height: f.height, tiles: FORM_TILES, muzzle: f.muzzle || b.muzzle, portrait: 'portrait_' + id, form: true,
    idle: { name: 'anim_' + id + '_idle', frames: f.idle, fps: 5 },
    /* a hand-timed attack (art/pixellab/build_attacks.py) is drawn on a 256 px frame with the still placed 48 px right and 95 px
       lower than in the idle frame, so its feet sit where the idle's do */
    attack: f.durations ? { name: 'anim_' + id + '_attack', frames: f.durations.length, frame: 256, foot: [f.foot[0] + 48, f.foot[1] + 95], durations: f.durations, strike: f.strike, swings: 'left' }
      : { name: 'anim_' + id + '_attack', frames: f.attack, fps: b.attack.fps || 12, swings: 'left' } };
}
/* Attacks not played for now (Dec 13: "Remove the animation attack for now, when we get credits, will make attacks animation
   that fits them"): these heroes stand in their idle loop, facing their target, while their swing's effects play. Their art
   stays in assets/; take an id out of this list to play it again. */
export const ATTACK_OFF = new Set(['warrior', 'berserker', 'commander', 'sentinel']);
for (const id of ATTACK_OFF) if (HERO_ANIM[id]) HERO_ANIM[id].attack.off = true;
/* Animated enemies (Pixel Lab, the same style as the heroes; sources in art/pixellab/): an 8-frame walk loop facing left,
   mirrored when the enemy walks right. foot: where the feet touch the ground; height: the figure's height in frame pixels;
   tiles: how tall it is drawn, in tiles. The walk moves one frame per stride/8 px walked, so faster enemies step faster. */
export const ENEMY_ANIM = {
  runner: { name: 'anim_goblin_walk', frame: 160, frames: 8, foot: [76, 153], height: 113, tiles: 1.05 },
  grunt:  { name: 'anim_orc_walk', frame: 160, frames: 8, foot: [72, 155], height: 130, tiles: 1.4 },
  brute:  { name: 'anim_troll_walk', frame: 160, frames: 8, foot: [83, 154], height: 131, tiles: 1.65 },
  boss:   { name: 'anim_warlord_walk', frame: 160, frames: 8, foot: [79, 153], height: 128, tiles: 1.85 }
};
/* Special enemies: a recoloured walk of one of the above (art/pixellab/build_enemy_variants.py), at their own size. */
const VARIANTS = {
  stunner:  { of: 'grunt', tiles: 1.4 },
  regener:  { of: 'brute', tiles: 1.5 },
  immune:   { of: 'grunt', tiles: 1.45 },
  summoner: { of: 'boss', tiles: 1.5 },
  tough:    { of: 'brute', tiles: 1.75 },
  minion:   { of: 'runner', tiles: 0.85 },
  bossSplitter: { of: 'boss', tiles: 1.75 }, bossHalf: { of: 'boss', tiles: 1.3, art: 'bossSplitter' }, bossCharger: { of: 'boss', tiles: 1.75 },
  bossWarded: { of: 'boss', tiles: 1.75 }, bossThief: { of: 'boss', tiles: 1.75 }, bossBlinker: { of: 'boss', tiles: 1.75 }
};
for (const [id, v] of Object.entries(VARIANTS)) ENEMY_ANIM[id] = { ...ENEMY_ANIM[v.of], name: 'anim_' + (v.art || id) + '_walk', tiles: v.tiles };
/* An enemy's walk frame, standing on (x, y) (upright space), facing left (face -1) or right (1); alpha optional. Returns false
   until its art has loaded. d: the distance it has walked, in px. */
export function drawEnemyArt(ctx, type, d, x, y, face = -1, T = 40) {
  const A = ENEMY_ANIM[type], img = A && get(A.name);
  if (!img) return false;
  const k = snapK((T * A.tiles) / A.height), stride = T * A.tiles * 0.9, f = Math.floor(Math.max(0, d) / (stride / A.frames)) % A.frames;
  ctx.save();   /* its own pixels at the board's 1:1 (pixels.js), hard edges */
  ctx.translate(x, y); ctx.scale(face > 0 ? -k : k, k * unsquash());
  ctx.drawImage(img, f * A.frame, 0, A.frame, A.frame, -A.foot[0], -A.foot[1], A.frame, A.frame);
  ctx.restore();
  return true;
}
/* How tall an enemy is drawn, in px (0 without animated art). */
export const enemyHeight = (type, T = 40) => { const A = ENEMY_ANIM[type]; return A ? A.height * snapK((T * A.tiles) / A.height) : 0; };
export const heroAnim = def => HERO_ANIM[def.form || def.id] || null;   /* every hero and form is animated */
/* The image of a hero for the menus: its portrait when it has one, otherwise its sprite. */
export const heroPortrait = id => (HERO_ANIM[id] ? HERO_ANIM[id].portrait : 'hero_' + id);
/* The in-match hero card shows the hero from the head to about the waist: the picture to use, how far across it the figure
   is (its middle, in the picture's pixels), and its size. Base heroes use their 128 px portrait; an evolved form its
   64 px sprite (for now). */
const PORTRAIT_FOCUS = { druid: 51, mage: 40, paladin: 57, priest: 55, ranger: 58, rogue: 53, shaman: 79, warlock: 46, warrior: 56 };
/* Portraits drawn looking to the viewer's left; on the card they are mirrored so every hero looks right, into the card. */
const PORTRAIT_FACES_LEFT = new Set(['druid', 'mage', 'paladin', 'priest', 'ranger', 'rogue', 'warlock', 'warrior']);
export function cardPicture(def) {
  if (!def.form && HERO_ANIM[def.id]) return { name: HERO_ANIM[def.id].portrait, focus: PORTRAIT_FOCUS[def.id] || 64, size: 128, flip: PORTRAIT_FACES_LEFT.has(def.id) };
  if (def.form && HERO_ANIM[def.form]) return { name: HERO_ANIM[def.form].portrait, focus: HERO_ANIM[def.form].focus || 64, size: 128, flip: PORTRAIT_FACES_LEFT.has(def.id) };   /* a form: its own still, framed like its base hero */
  return { name: heroSprite(def), focus: 32, size: 64 };
}
/* Sizes a hero card's picture so the figure from the head to the waist (about 62 of a portrait's 128 px) fills the frame,
   centred on the figure (--s: the scale, --f: the figure's middle in picture px, --z: the picture's size). */
export function frameHero(frame, cp) {
  /* mirrored pictures: the figure's middle is measured from the other side */
  frame.className = 'pframe' + (cp.flip ? ' flip' : '');
  frame.style.setProperty?.('--z', String(cp.size)); frame.style.setProperty?.('--f', String(cp.flip ? cp.size - cp.focus : cp.focus));
  frame.style.setProperty?.('--s', String(cp.size === 128 ? 1.3 : 1.9));
}
/* The pieces of the in-match hero card, for the hero cards on other screens (Heroes, choosing heroes for a level): the
   picture in its frame, and the basic attack and ultimate icons. */
export function heroFrame(def) {
  const frame = document.createElement('span'), cp = cardPicture(def);
  frame.append(spriteImg(cp.name, 'pix')); frameHero(frame, cp);
  return frame;
}
export function heroAbilities(def) {
  const box = document.createElement('span'); box.className = 'habil';
  for (const icon of [attackIcon(def), ultimateIcon(def)]) { const b = document.createElement('span'); b.className = 'ab'; b.append(spriteImg(icon, 'pix')); box.append(b); }
  return box;
}
/* The top of an evolution card, like a hero card in a match: the hero (or form) on the left over a glow in its colour, the
   name and a line under it, the attack and ultimate icons. */
export function heroBand(def, name, sub) {
  const band = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
  band.className = 'heroband'; b.textContent = name; s.className = 'muted'; s.textContent = sub;
  band.append(heroFrame(def), b, s, heroAbilities(def));
  return band;
}
const heroIds = HEROES.flatMap(h => [h.id, ...(h.evolutions || []).flatMap(s => s.choices.map(c => c.id))]);
export const SPRITES = [...new Set([
  ...heroIds.flatMap(id => ['hero_' + id, 'hero_' + id + '_2']),            /* _2: the second animation frame */
  ...Object.values(HERO_ANIM).flatMap(a => [a.portrait, a.idle.name, a.attack.name]),
  ...Object.values(ENEMY_ANIM).map(a => a.name),
  ...Object.keys(ENEMIES).filter(id => !VARIANTS[id]).flatMap(id => ['enemy_' + id, 'enemy_' + id + '_2']),   /* the older still art, shown until the walk has loaded */
  ...Object.keys(ITEMS).flatMap(id => [0, 1, 2, 3].map(r => 'item_' + id + '_' + r)),
  /* the shots are pixelfx now (js/game/fx/shots.js, weapons.js, elements.js); their Pixel Lab sheets are the reference */
  ...['flame', 'frost', 'storm'].map(n => 'minion_totem_' + n),
  'minion_golem', 'minion_golem_2', 'minion_imp', 'anim_imp_fly', 'anim_imp_cast',
  'minion_demon', 'anim_demon_idle', 'anim_demon_walk', 'anim_demon_claw',
  ...MATERIALS.map(m => m.icon),
  'fx_judgement', ...RELICS.map(r => relicIcon(r.name)), ...MATCH_RELICS.map(r => r.icon), ...Object.values(LEGENDARIES).map(ultRelicIcon),
  'fx_swing', 'fx_slash2', 'fx_crit',   /* the casters' shots and their impacts are pixelfx now (fx/shots.js) */
  'fx_impact_lightning',
  'fx_hit', 'fx_slash', 'fx_explosion', 'fx_strike', 'fx_spikes', 'fx_moon', 'fx_moonburst', 'minion_wolf', 'anim_wolf_idle', 'anim_wolf_run', 'anim_wolf_bite',
  ...['bleed', 'burn', 'poison', 'slow', 'freeze', 'shock', 'root', 'corruption', 'hex', 'doom', 'verdict', 'purge', 'link', 'stun'].map(n => 'ail_' + n),
  ...['poison', 'oil', 'storm_cloud', 'barrier', 'trap', 'thorns'].map(n => 'zone_' + n),
  ...Object.values(ATTACK_ICON).map(n => 'ability_' + n), ...Object.keys(ULTIMATES).map(n => 'ability_' + (ULT_ICON[n] || 'ult_' + n)),
  ...['tree', 'tree_2', 'bush', 'rock', 'flowers', 'mushrooms'].map(n => 'deco_' + n),
  ...['tree_oak', 'tree_pine', 'bush', 'rock', 'flowers', 'mushrooms'].map(n => 'deco2_' + n),
  'tiles', 'terrain'
])];

const canLoad = () => typeof Image !== 'undefined';
const cache = new Map();

/* The image for a sprite, or null while it is not ready. */
export function get(name) {
  let img = cache.get(name);
  if (img === undefined) {
    if (!canLoad()) return null;
    img = new Image();
    img.onerror = () => cache.set(name, null);
    img.src = spriteUrl(name);
    cache.set(name, img);
  }
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/* The tile sheet's index (tiles.json: tile name -> position on the sheet), or null while it is loading. */
let tileIndex, tileReq = null;
export function tiles() {
  const img = get('tiles');
  if (!img) return null;
  if (tileIndex === undefined && !tileReq && typeof fetch === 'function') {
    tileReq = fetch(new URL('tiles.json', BASE)).then(r => r.json()).then(j => { tileIndex = j; }, () => { tileIndex = null; });
  }
  return tileIndex ? { img, index: tileIndex.tiles, columns: tileIndex.columns, size: tileIndex.size } : null;
}

/* The Pixel Lab terrain sheet (art/pixellab/build_terrain.py: terrain.png + terrain.json): { img, index, columns, size },
   'wait' while it is still loading, or null if it could not load (the old tile sheet is used then). */
let terrainIndex, terrainReq = null;
export function terrain() {
  const img = get('terrain');
  if (img === null && cache.get('terrain') === null) return null;
  if (!img) return canLoad() ? 'wait' : null;
  if (terrainIndex === undefined && !terrainReq && typeof fetch === 'function') {
    terrainReq = fetch(new URL('terrain.json', BASE)).then(r => r.json()).then(j => { terrainIndex = j; }, () => { terrainIndex = null; });
  }
  if (terrainIndex === undefined) return typeof fetch === 'function' ? 'wait' : null;
  return terrainIndex ? { img, index: terrainIndex.tiles, columns: terrainIndex.columns, size: terrainIndex.size } : null;
}

/* Starts loading everything, so the art is there by the time a match begins. */
export function preload() { if (canLoad()) { for (const n of SPRITES) get(n); tiles(); terrain(); } }

/* Perspective (camera.js): the canvas draws the picture (the view through the camera) with a plain zoom-and-offset
   transform; at(ctx, x, y, fn) sets up the view around one world point (x, y) so fn can draw in world coordinates there:
   things at that depth are scaled by the perspective and squashed by the tilt. Close to (x, y) this matches the camera
   exactly (a unit, a ring, a small effect); far from it, it drifts, so each thing is drawn at its own point. at() always
   starts from the picture transform, so calls can nest. */
let picture = null;
export const setPicture = m => { picture = m; };
export function at(ctx, x, y, fn) {
  const [X, Y] = project(x, y), s = scaleAt(y);
  ctx.save();
  if (picture) ctx.setTransform(...picture);
  ctx.translate(X, Y); ctx.scale(s, s * TILT); ctx.translate(-x, -y);
  try { fn(); } finally { ctx.restore(); }
}

/* The board is drawn tilted (camera.js TILT: depth squashed), but characters and other sprites stand upright on it.
   upright(ctx, x, y, fn) undoes the squash around the ground point (x, y) while fn draws (a unit with its health bar,
   say); drawSprite does it by itself around the sprite's centre unless it is already inside upright(). depth: a scale for
   perspective (things further back are drawn a little smaller), applied around the same ground point. */
let standing = 0;
export const unsquash = () => (standing ? 1 : 1 / TILT);
export function upright(ctx, x, y, fn, depth = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(depth, depth / TILT); ctx.translate(-x, -y);
  standing++;
  try { fn(); } finally { standing--; ctx.restore(); }
}

/* Draws a sprite centred on (x, y) at size s (square), upright, turned by angle a; returns false when it is not loaded. */
export function drawSprite(ctx, name, x, y, s, a = 0, frame = -1, frames = 1) {
  const img = get(name);
  if (!img) return false;
  const fw = img.naturalWidth / frames, fh = img.naturalHeight, sx = frame < 0 ? 0 : Math.min(frames - 1, frame) * fw, u = unsquash();
  const k = snapK(s / Math.max(fw, fh)), w = fw * k, h = fh * k;   /* about s across, in whole pixels of the board (pixels.js) */
  if (a || u !== 1) {
    ctx.save(); ctx.translate(x, y); if (u !== 1) ctx.scale(1, u); if (a) ctx.rotate(a);
    ctx.drawImage(img, sx, 0, fw, fh, -w / 2, -h / 2, w, h); ctx.restore();
  } else ctx.drawImage(img, sx, 0, fw, fh, x - w / 2, y - h / 2, w, h);
  return true;
}

/* A sprite as a shadow (Dec 15, the Assassin's clone: "replaced with a shadowy figure that you can see"): its shape
   filled with one dark colour, a one-pixel rim of another round it, the inside lit a little from above so it still
   reads as a figure. Made once per sprite and colours, then drawn like drawSprite (same size and place). */
const shadows = new Map();
function shadowOf(name, fill, rim) {
  const key = name + fill + rim;
  if (shadows.has(key)) return shadows.get(key);
  const img = get(name);
  if (!img || !img.naturalWidth || typeof document === 'undefined') return null;
  const W = img.naturalWidth + 2, H = img.naturalHeight + 2, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = cv.getContext('2d');
  c.drawImage(img, 1, 1);
  const d = c.getImageData(0, 0, W, H), a = d.data, out = c.createImageData(W, H), o = out.data, hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const F = hex(fill), Rm = hex(rim), op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 40;
  let top = H; for (let y = 0; y < H && top === H; y++) for (let x = 0; x < W; x++) if (op(x, y)) { top = y; break; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (op(x, y)) { const lit = Math.max(0, 1 - (y - top) / (H * 0.5)) * 0.35, lum = (a[i] + a[i + 1] + a[i + 2]) / 765 * 0.25; for (let k = 0; k < 3; k++) o[i + k] = Math.round(F[k] + (Rm[k] - F[k]) * (lit * 0.5 + lum)); o[i + 3] = 255; }
    else if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) { for (let k = 0; k < 3; k++) o[i + k] = Rm[k]; o[i + 3] = 255; }
  }
  c.putImageData(out, 0, 0);
  const s = { cv, w: img.naturalWidth, h: img.naturalHeight };
  shadows.set(key, s); return s;
}
export function drawShadow(ctx, name, x, y, size, fill = '#140a24', rim = '#9b6bd6') {
  const s = shadowOf(name, fill, rim);
  if (!s) return false;
  const k = snapK(size / Math.max(s.w, s.h)), u = unsquash();
  ctx.save(); ctx.translate(x, y); if (u !== 1) ctx.scale(1, u);
  ctx.drawImage(s.cv, 0, 0, s.w + 2, s.h + 2, -(s.w / 2 + 1) * k, -(s.h / 2 + 1) * k, (s.w + 2) * k, (s.h + 2) * k); ctx.restore();
  return true;
}

/* The sprite name for a hero (its evolved form if it has one). */
export const heroSprite = def => 'hero_' + (def.form || def.id);
/* A sprite's animation frame: frame 1 is the plain name, frame 2 adds _2 (falls back to frame 1 until it has loaded). */
export const frameOf = (name, two) => (two && get(name + '_2') ? name + '_2' : name);
/* An <img> of a sprite for the menus, drawn with sharp pixels. It removes itself if the file cannot load. */
export function spriteImg(name, cls = 'pix') {
  const img = document.createElement('img');
  img.className = cls; img.alt = ''; img.draggable = false;
  img.onerror = () => img.remove?.();
  img.src = spriteUrl(name);
  return img;
}
