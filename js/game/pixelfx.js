/* Pixel effects (Dec 9): code-drawn pixel art effects from pixelfx, Patch's "Pixel effects" block (patch/pixel-effects,
   MIT; js/vendor/pixelfx, copied by tools/vendor-pixelfx.mjs with only the effects imported below).

   USES is every place the game plays one, as the block's own controls set in code:
     effect     the effect's id in pixelfx (kind/name)
     palette    'own' (its own colours) or one of the 27 ramps in PAL, chosen from the game's colours (fire for burn, ice for
                chill, electric for shock, gold for rewards...)
     speed      how fast it plays (1 = as made); the game's speed (x1/x2/x3) comes on top for the ones on the board
     size       small / medium / large: world px per art px on the board (SIZE), or screen px per art px in the menus
     mirror     plays it facing the other way
     character  always off: the block's stand-in character is never drawn, the game's own heroes and enemies stand in
     seed       the same seed always plays the same way
     backdrop   none: effects are see-through over the board and the menus
   and the game's own: where it lies ('under' the units, 'over' them, or 'screen' over the whole view), lift (px above the
   feet, an enemy's body middle when 'body'), and life (s: how long a looping effect plays before it fades).

   Effects play on the board (board), over the menus (the #pfx canvas, menu) and as the zone's weather (weather). Each
   live effect draws into its own small frame, made into an image every frame on the CPU; at most MAX play at once
   (the oldest goes), and none with "Fewer effects". */
import { snapK } from './pixels.js';
import { IMPACT_MARK, CRATER, HELL_GROUND, together } from './fx/impact.js';
import { createFrame, clearFrame, createFx, composite, PAL } from '../vendor/pixelfx/core/index.js';
import { calm } from '../core/prefs.js';
import * as groundSlam from '../vendor/pixelfx/fx/impacts/ground-slam.js';
import * as plasmaExplosion from '../vendor/pixelfx/fx/explosions/plasma-explosion.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as burning from '../vendor/pixelfx/fx/status/burning.js';
import * as zapHit from '../vendor/pixelfx/fx/lightning/zap-hit.js';
import * as freeze from '../vendor/pixelfx/fx/ice/freeze.js';
import * as acidSplash from '../vendor/pixelfx/fx/nature/acid-splash.js';
import * as snowflakeBurst from '../vendor/pixelfx/fx/ice/snowflake-burst.js';
import * as coinDrop from '../vendor/pixelfx/fx/spawn/coin-drop.js';
import * as portal from '../vendor/pixelfx/fx/arcane/portal.js';
import * as torch from '../vendor/pixelfx/fx/fire/torch.js';
import * as fireflies from '../vendor/pixelfx/fx/weather/fireflies.js';
import * as fog from '../vendor/pixelfx/fx/weather/fog.js';
import * as godRays from '../vendor/pixelfx/fx/weather/god-rays.js';
import * as snow from '../vendor/pixelfx/fx/weather/snow.js';
import * as rain from '../vendor/pixelfx/fx/weather/rain.js';
import * as confetti from '../vendor/pixelfx/fx/ui/confetti.js';
import * as fireworkBurst from '../vendor/pixelfx/fx/explosions/firework-burst.js';
import * as swordSlash from '../vendor/pixelfx/fx/melee/sword-slash.js';   /* Dec 13: the Warrior's references (fx/warrior.js) */
import * as quake from '../vendor/pixelfx/fx/nature/quake.js';
/* the game's own effects, made with the library's drawing tools (js/game/fx) */
import * as levelUpFx from './fx/level-up.js';
import * as relicPop from './fx/relic-pop.js';
import * as legendPop from './fx/legend-pop.js';
import * as evolveBurst from './fx/evolve-burst.js';
import * as tileGlow from './fx/tile-glow.js';
import * as ultWings from './fx/ult-wings.js';
import * as ultCast from './fx/ult-cast.js';
import * as hitFx from './fx/hit.js';
import * as critFx from './fx/crit.js';
import * as spiritFx from './fx/spirit.js';
import * as torchFlare from './fx/torch-flare.js';
import * as bossArrive from './fx/boss-arrive.js';
import * as splitFx from './fx/split.js';
import * as wardFx from './fx/ward.js';
import * as shieldBreak from './fx/shield-break.js';
import * as blinkFx from './fx/blink.js';
import * as summonFx from './fx/summon.js';
import { EXECUTE, SANCTUARY, QUAKE, TRAP, ORB } from './fx/abilities.js';
import { BURN, SHOCK, CHILL, FREEZE, POISON } from './fx/ailments.js';
import * as pinata from './fx/pinata.js';
import { FORGE, SPIRAL, CLINK, CRUMBLE, FILL } from './fx/screen.js';
import { SHARD, LIGHT, SKULLFLAME, FUSION, SHATTER, STARBURST, DARKBURST, FUSION_BURST } from './fx/shots.js';
import { ARROW, DAGGER, PIERCE, SWORD, BOOMERANG, PHYS_HIT, GHOST_LAUNCH, GHOST_SHATTER } from './fx/weapons.js';
import { FIREBALL, ICESHARD, ZAP, FLASK, METEOR, FIRE_HIT, ICE_HIT, SPLASH } from './fx/elements.js';
import { toPicture } from './picture.js';
import { SLASH } from './fx/slash.js';
import { CHAIN_BOLT, JOLT, TORNADO_FX } from './fx/storms.js';
import { HEX_DART, LINK_FX, FLIES, FOUL, FLY_BITE } from './fx/voodoo.js';
import { PLANT, FIRE_JET, FROST_RING, SURGE, FROST_JET, TOTEM_NOVA, TOTEM_BREATH, TOTEM_SCORCH, TOTEM_RIME } from './fx/totems.js';
import { FISSURE, STONE_HIT, UPHEAVAL } from './fx/tectonic.js';
import { SWEEP, SWORD_CUT } from './fx/warrior.js';
import { GROUND_SLAM, SLAM_GATHER } from './fx/slam.js';
import { FRENZY_ROAR, FRENZY_FACE, PLANT_SEAM } from './fx/forms-ult.js';
import { LOOSE, THROW } from './fx/hunters-ult.js';
import { FUSE, PYRE, RIME } from './fx/mages-ult.js';
import { FLICK, RETURN } from './fx/rogues-ult.js';
import { LINK } from './fx/druids-ult.js';
import { SEAMS } from './fx/paladins-ult.js';
import { STRIKE, CRACKLE, BEAM } from './fx/lightning.js';
import { EXPLOSION, MOON, INFERNAL_METEOR, MOONBURST, SPIKES, JUDGEMENT } from './fx/moments.js';
import { TOXIC_BURST, SNOW_GUST, DOOM, BUFF_AURA, RAGE_PUFF, RAGE_AURA, BUFF_MARK } from './fx/cues.js';
import { STONE_PILLAR, PILLAR_CRUMBLE } from './fx/pillar.js';
import { BOULDER_HIT, PILLAR_LAND, REACH } from './fx/warriors.js';
import { HEX_SKULL, STONE_GRIP } from './fx/shamans.js';
import { SONG_MARK, LIGHT_STUCK, SPIRIT_LIGHT } from './fx/saints.js';
import { SUN_BRAND, BLACK_FIRE, SPEAR_STUCK } from './fx/paladins.js';
import { TRIPLE_MARK, ICE_CRUST, FIRE_WAVE, FIRE_RING } from './fx/mages.js';
import { WHIRL, SCATTER, VINE_WRAP, ROOT_RUN, JAWS, RAGE_RING, MOON_MARK } from './fx/druids.js';
import { SCAR, SHADE_RISE, DASH, FAN_REACH, OIL_POOL } from './fx/rogues.js';
import { WIND_HIT, GALE_RING } from './fx/gust.js';
import { GALE_ARROW, WIND_BURST, WIND_RING, WIND_PUSH, WIND_SPIN } from './fx/gale.js';
import { POISON_POOL, POISON_BLAST } from './fx/venom.js';
import { FUSION_MARK, FUSION_BLAST } from './fx/fusion.js';
import { INFERNO_WRAP } from './fx/pyre.js';
import { FROST_NOVA } from './fx/frost.js';
import { STORM_ZONE } from './fx/tempest.js';
import { KNIFE, POISON_HIT } from './fx/knives.js';
import { TOXIC_CLOUD } from './fx/miasma.js';
import { OIL_BLAST } from './fx/oilblast.js';
import * as rootSnare from './fx/roots.js';
import { RAGE_SPATTER, RAGE_MOTE } from './fx/rage.js';
import { BRAMBLE_PATCH, THORN_STAB, THORN_ERUPT } from './fx/bramble.js';
import { MOONBEAM_FX } from './fx/moonbeam.js';
import { FLASK_HIT } from './fx/flasks.js';
import { HOLY_MOTE, HOLY_FLASH, HOLY_NOVA, HOLY_AURA, AURA_WRAP, HOLY_ARROW, HOLY_RISE, HOLY_SWORD, HYMN_GIFT, CONVERT } from './fx/holy.js';
import { PURGE_WINDOW } from './fx/purge.js';
import { PURGE_TORN } from './fx/purge-chains.js';
import { RALLY_BANNER, RALLY_PIECE, RALLY_ENERGY, RALLY_LIT } from './fx/rally-banner.js';
import { CONSECRATE, HOLY_BURN, VERDICT, PURGE_MIST, SENTENCE, HOLY_SPEAR, SPEAR_FADE, FLAME_SPEAR, SPEAR_BLAST, SPEAR_WAVE, SKID, WALL_SLAM, CREED } from './fx/oath.js';
import { AURA_OF_FORM } from './fx/presence.js';
import { DARK_SHOT, DARK_HIT, CORRUPT, CORRUPT_T, DRAIN_FX, DARK_AURA, DARK_WRAP, BOMB, BOMB_BLAST, RED_SHOT, RED_HIT, SUMMON } from './fx/umbra.js';
import { afterglow } from './fx/afterglow.js';   /* Dec 12: light, sparks, stars and embers on top of a big moment */

export const MODS = {
  'impacts/ground-slam': groundSlam, 'explosions/plasma-explosion': plasmaExplosion, 'impacts/crit-hit': critHit,
  'status/burning': burning, 'lightning/zap-hit': zapHit, 'ice/freeze': freeze, 'nature/acid-splash': acidSplash,
  'ice/snowflake-burst': snowflakeBurst,
  'spawn/coin-drop': coinDrop, 'arcane/portal': portal, 'fire/torch': torch, 'weather/fireflies': fireflies,
  'weather/fog': fog, 'weather/god-rays': godRays, 'weather/snow': snow, 'weather/rain': rain, 'ui/confetti': confetti,
  'explosions/firework-burst': fireworkBurst, 'melee/sword-slash': swordSlash, 'nature/quake': quake,
  'game/level-up': levelUpFx, 'game/relic-pop': relicPop, 'game/legend-pop': legendPop, 'game/evolve-burst': evolveBurst, 'game/tile-glow': tileGlow, 'game/ult-wings': ultWings, 'game/ult-ready': ultWings.READY,
  'game/ult-cast': ultCast, 'game/hit': hitFx, 'game/crit': critFx, 'game/spirit': spiritFx, 'game/torch-flare': torchFlare,
  'game/boss-arrive': bossArrive, 'game/split': splitFx, 'game/ward': wardFx, 'game/shield-break': shieldBreak, 'game/blink': blinkFx,
  'game/summon': summonFx,
  'game/execute': EXECUTE, 'game/sanctuary': SANCTUARY, 'game/heresy': CREED, 'game/quake': QUAKE, 'game/trap': TRAP, 'game/orb': ORB,
  'game/burn': BURN, 'game/shock': SHOCK, 'game/chill': CHILL, 'game/freeze': FREEZE, 'game/poison': POISON, 'game/pinata': pinata,
  'game/forge': FORGE, 'game/spiral': SPIRAL, 'game/clink': CLINK, 'game/crumble': CRUMBLE, 'game/fill': FILL,
  'game/shard': SHARD, 'game/light': LIGHT, 'game/skullflame': SKULLFLAME, 'game/whirl': WHIRL,
  'game/shatter': SHATTER, 'game/starburst': STARBURST, 'game/darkburst': DARKBURST, 'game/scatter': SCATTER,
  'game/fusion': FUSION, 'game/fusion-burst': FUSION_BURST,
  'game/hex-skull': HEX_SKULL, 'game/stone-grip': STONE_GRIP,
  'game/sun-brand': SUN_BRAND, 'game/black-fire': BLACK_FIRE, 'game/spear-stuck': SPEAR_STUCK,
  'game/triple-mark': TRIPLE_MARK, 'game/ice-crust': ICE_CRUST, 'game/fire-wave': FIRE_WAVE, 'game/fire-ring': FIRE_RING,
  'game/vine-wrap': VINE_WRAP, 'game/root-run': ROOT_RUN, 'game/jaws': JAWS, 'game/rage-ring': RAGE_RING, 'game/moon-mark': MOON_MARK,
  'game/boulder-hit': BOULDER_HIT, 'game/pillar-land': PILLAR_LAND, 'game/reach': REACH, 'game/scar': SCAR, 'game/shade-rise': SHADE_RISE, 'game/dash': DASH, 'game/fan-reach': FAN_REACH, 'game/oil-pool': OIL_POOL, 'game/wind-hit': WIND_HIT, 'game/gale-ring': GALE_RING, 'game/arrow': ARROW, 'game/dagger': DAGGER, 'game/pierce': PIERCE, 'game/sword': SWORD,
  'game/boomerang': BOOMERANG, 'game/phys-hit': PHYS_HIT,
  'game/fireball': FIREBALL, 'game/iceshard': ICESHARD, 'game/zap': ZAP, 'game/flask': FLASK, 'game/meteor': METEOR,
  'game/chain-bolt': CHAIN_BOLT, 'game/jolt': JOLT, 'game/tornado': TORNADO_FX, 'game/hex-dart': HEX_DART, 'game/voodoo-link': LINK_FX, 'game/flies': FLIES, 'game/foul': FOUL, 'game/fly-bite': FLY_BITE,
  'game/totem-plant': PLANT, 'game/fire-jet': FIRE_JET, 'game/frost-jet': FROST_JET, 'game/totem-nova': TOTEM_NOVA, 'game/totem-breath': TOTEM_BREATH, 'game/totem-scorch': TOTEM_SCORCH, 'game/totem-rime': TOTEM_RIME, 'game/frost-breath': FROST_RING, 'game/surge': SURGE, 'game/fissure': FISSURE, 'game/stone-hit': STONE_HIT, 'game/upheaval': UPHEAVAL,
  'game/fire-hit': FIRE_HIT, 'game/ice-hit': ICE_HIT, 'game/splash': SPLASH, 'game/slash': SLASH,
  'game/ground-slam': GROUND_SLAM, 'game/slam-gather': SLAM_GATHER, 'game/frenzy-roar': FRENZY_ROAR, 'game/frenzy-face': FRENZY_FACE, 'game/plant-seam': PLANT_SEAM, 'game/loose': LOOSE, 'game/throw': THROW, 'game/fuse': FUSE, 'game/pyre': PYRE, 'game/rime': RIME, 'game/flick': FLICK, 'game/shades-return': RETURN, 'game/link': LINK, 'game/seams': SEAMS, 'game/sweep': SWEEP, 'game/sword-cut': SWORD_CUT,
  'game/strike': afterglow(STRIKE, { at: 0.1, pal: PAL.holy, up: 2, k: 0.8, only: true }), 'game/crackle': CRACKLE, 'game/beam': BEAM,
  'game/explosion': afterglow(EXPLOSION, { at: 0.06, pal: PAL.fire, up: 8, k: 0.45 }),   /* also every Fire Mage shot: a smaller afterglow */
  'game/meteor-blast': afterglow(EXPLOSION, { at: 0.06, pal: PAL.fire, up: 8, k: 1.3 }),   /* the Infernal's meteor landing: the full afterglow */
  'game/moon': MOON,
  'game/song-mark': SONG_MARK, 'game/light-stuck': LIGHT_STUCK, 'game/spirit-light': SPIRIT_LIGHT,
  'game/infernal-meteor': INFERNAL_METEOR, 'game/moonburst': afterglow(MOONBURST, { at: 0, pal: PAL.ice, up: 4 }),
  'game/spikes': afterglow(SPIKES, { at: 0.05, pal: PAL.leaf, up: 6, k: 0.8 }), 'game/judgement': afterglow(JUDGEMENT, { at: 0.16, pal: PAL.holy, up: 4 }),
  /* weight and reach (Dec 13; fx/impact.js): the reach lit while it falls, the crater, the Hellfire ground, the moonbeam's hit */
  'game/impact-mark': IMPACT_MARK, 'game/crater': CRATER, 'game/hell-ground': HELL_GROUND,
  'game/moon-crater': afterglow(together(MOONBURST, CRATER, { kind: 'moon', part: 'front' }), { at: 0, pal: PAL.ice, up: 4, k: 1.2 }),
  'game/fire-crater': afterglow(together(EXPLOSION, CRATER, { kind: 'fire', part: 'front' }), { at: 0.06, pal: PAL.fire, up: 8, k: 1.3 }),
  'game/toxic-burst': TOXIC_BURST, 'game/snow-gust': SNOW_GUST, 'game/doom': afterglow(DOOM, { at: 0.35, pal: PAL.arcane, up: 30, k: 1.1 }), 'game/buff-aura': BUFF_AURA, 'game/rage-puff': RAGE_PUFF, 'game/rage-aura': RAGE_AURA, 'game/buff-mark': BUFF_MARK, 'game/stone-pillar': STONE_PILLAR, 'game/gale-arrow': GALE_ARROW, 'game/wind-burst': WIND_BURST, 'game/wind-ring': WIND_RING, 'game/wind-push': WIND_PUSH, 'game/wind-spin': WIND_SPIN, 'game/poison-pool': POISON_POOL, 'game/poison-blast': POISON_BLAST, 'game/fusion-mark': FUSION_MARK, 'game/fusion-blast': FUSION_BLAST, 'game/inferno-wrap': INFERNO_WRAP, 'game/frost-nova': FROST_NOVA, 'game/storm-zone': STORM_ZONE, 'game/knife': KNIFE, 'game/poison-hit': POISON_HIT, 'game/toxic-cloud': TOXIC_CLOUD, 'game/oil-blast': OIL_BLAST, 'game/root-snare': afterglow(rootSnare, { at: 0.62, pal: PAL.leaf, up: 10, k: 0.6, only: true }), 'game/rage-spatter': RAGE_SPATTER, 'game/rage-mote': RAGE_MOTE, 'game/bramble-patch': BRAMBLE_PATCH, 'game/thorn-stab': THORN_STAB, 'game/thorn-erupt': THORN_ERUPT, 'game/moonbeam': MOONBEAM_FX, 'game/flask-hit': FLASK_HIT,
  'game/consecrate': CONSECRATE, 'game/holy-burn': HOLY_BURN, 'game/verdict': VERDICT, 'game/purge-window': PURGE_WINDOW, 'game/purge-chains': PURGE_TORN, 'game/rally-banner': RALLY_BANNER, 'game/rally-piece': RALLY_PIECE, 'game/rally-energy': RALLY_ENERGY, 'game/rally-lit': RALLY_LIT, /* the second is in the studio only */ 'game/purge-mist': PURGE_MIST, 'game/sentence': SENTENCE,
  'game/holy-spear': HOLY_SPEAR, 'game/spear-fade': SPEAR_FADE, 'game/flame-spear': FLAME_SPEAR, 'game/spear-blast': SPEAR_BLAST, 'game/spear-wave': SPEAR_WAVE, 'game/skid': SKID, 'game/wall-slam': WALL_SLAM,
  'game/presence': AURA_OF_FORM, 'game/dark-shot': DARK_SHOT, 'game/dark-hit': DARK_HIT, 'game/corrupt': CORRUPT, 'game/drain': DRAIN_FX, 'game/dark-aura': DARK_AURA, 'game/dark-wrap': DARK_WRAP,
  'game/bomb': BOMB, 'game/bomb-blast': BOMB_BLAST, 'game/red-shot': RED_SHOT, 'game/red-hit': RED_HIT, 'game/summon': SUMMON,
  'game/holy-mote': HOLY_MOTE, 'game/holy-flash': HOLY_FLASH, 'game/holy-nova': HOLY_NOVA, 'game/holy-aura': HOLY_AURA, 'game/aura-wrap': AURA_WRAP,
  'game/holy-arrow': HOLY_ARROW, 'game/holy-rise': HOLY_RISE, 'game/holy-sword': afterglow(HOLY_SWORD, { at: 0.17, pal: PAL.holy, up: 6, only: true }), 'game/hymn-gift': HYMN_GIFT, 'game/convert': CONVERT, 'game/pillar-crumble': PILLAR_CRUMBLE, 'game/ghost-launch': GHOST_LAUNCH, 'game/ghost-shatter': GHOST_SHATTER
};
export const SIZE = { small: 0.6, medium: 0.8, large: 1.2 };
/* World px per effect pixel a use is drawn at on the board: its size, as a whole number of the board's pixels (pixels.js). */
export const drawScale = key => snapK(SIZE[(USES[key] || {}).size] || 1);
const C = { mirror: false, character: false, seed: 1, backdrop: 'none' };   /* the controls every use shares */
export const USES = {
  /* combat */
  /* hero abilities (js/game/fx/abilities.js; batch 3): light pushed out, no rings on the ground */
  execute:  { ...C, effect: 'game/execute', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* a finishing blow */
  sanctuary: { ...C, effect: 'game/sanctuary', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* sent back: up where it was, down where it lands */
  heresy:   { ...C, effect: 'game/heresy', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* on each hero */
  quake:    { ...C, effect: 'game/quake', palette: 'own', speed: 1, size: 'small', layer: 'under' },   /* Tectonic, the Warrior's Ground slam */
  trap:     { ...C, effect: 'game/trap', palette: 'own', speed: 1, size: 'small', layer: 'under' },
  orb:      { ...C, effect: 'game/orb', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* Empower: the Fusion orb bursting */
  /* hits and kills (Dec 11): the commonest, at the board's own pixel (size 'small'); many: their own larger pool */
  hit:      { ...C, effect: 'game/hit', palette: 'auto', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true },   /* a hit's spray, by damage type */
  crit:     { ...C, effect: 'game/crit', palette: 'auto', speed: 1, size: 'small', layer: 'over', lift: 'body', every: 0.3, many: true },   /* hit-stop, a star cracks open */
  spirit:   { ...C, effect: 'game/spirit', palette: 'auto', speed: 1, size: 'small', layer: 'over', many: true },   /* a death: sinks, its spirit rises */
  /* the base casters' shots (shard: any spell bolt without a look of its own), following their projectile (drawShot), and where they land (PROJECTILES-SPEC.md batch 1;
     js/game/fx/shots.js, after the Pixel Lab sheets) */
  shardShot: { ...C, effect: 'game/shard', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Mage */
  lightShot: { ...C, effect: 'game/light', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Priest */
  skullShot: { ...C, effect: 'game/skullflame', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Warlock */
  leafShot:  { ...C, effect: 'game/whirl', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Druid */
  fusionShot: { ...C, effect: 'game/fusion', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Mage: fire, ice and a spark twisting */
  shardHit:  { ...C, effect: 'game/shatter', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  lightHit:  { ...C, effect: 'game/starburst', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  skullHit:  { ...C, effect: 'game/darkburst', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  leafHit:   { ...C, effect: 'game/scatter', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  fusionHit: { ...C, effect: 'game/fusion-burst', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  /* arrows and thrown weapons and the physical hit (PROJECTILES-SPEC.md batch 2; js/game/fx/weapons.js) */
  arrowShot: { ...C, effect: 'game/arrow', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  dartShot: { ...C, effect: 'game/hex-dart', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  daggerShot: { ...C, effect: 'game/dagger', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  pierceShot: { ...C, effect: 'game/gale-arrow', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Hunter's Piercing shot: wind (fx/gale.js) */
  windHit:  { ...C, effect: 'game/wind-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* where the Hunter's and her Ranger form's arrows land (fx/gust.js) */
  galeRing: { ...C, effect: 'game/gale-ring', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the rings the Piercing shot leaves along its way (render.js galeLane) */
  /* the Warrior's forms (Dec 19, fx/warriors.js) */
  boulderHit: { ...C, effect: 'game/boulder-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the floor breaking under whoever the Sentinel hits */
  boulderCrack: { ...C, effect: 'game/boulder-hit', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* its cracks, under the figures */
  pillarLand: { ...C, effect: 'game/pillar-land', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* his pillar landing */
  ultReach: { ...C, effect: 'game/reach', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* an ultimate's wave out to its reach: Frenzy, Grasping roots, Enrage, Moonfall (game.js ultCue) */
  rallyGust: { ...C, effect: 'game/rally-piece', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the Commander's Rally (fx/rally-banner.js): the gust out to his reach, */
  rallyGround: { ...C, effect: 'game/rally-piece', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the floor cracked where the banner sticks, */
  rallyBanner: { ...C, effect: 'game/rally-piece', palette: 'own', speed: 1, size: 'small', layer: 'stand', foot: 14, fps: 30 },   /* the banner, standing there as long as the buff lasts, */
  rallyLit: { ...C, effect: 'game/rally-lit', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* light spraying off each hero as it fills them, */
  rallyEnergy: { ...C, effect: 'game/rally-energy', palette: 'own', speed: 1, size: 'small', fps: 30 },   /* and sparks drawn into each hero who has it (buff-marks.js) */
  /* the Druid and his forms (Dec 19, fx/druids.js) */
  tripleMark: { ...C, effect: 'game/triple-mark', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* the Mage's, the Cold Mage's: left on whoever they hit (render.js markOn; fx/mages.js) */
  iceCrust: { ...C, effect: 'game/ice-crust', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  fireRing: { ...C, cache: true, effect: 'game/fire-ring', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* the Fire Mage's explosion, out to its reach */
  fireWave: { ...C, effect: 'game/fire-wave', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* the Inferno running over the whole map (game.js ultCue) */
  vineWrap: { ...C, effect: 'game/vine-wrap', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* vines left round whoever a leaf or a thorn hit (render.js vinesOn) */
  rootRun:  { ...C, effect: 'game/root-run', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* the Naturist's attack racing over the floor to its patch */
  jaws:     { ...C, effect: 'game/jaws', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* the wolf's bite */
  rageRing: { ...C, effect: 'game/rage-ring', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 15 },   /* the enraged wolf's reach (drawShot) */
  moonMark: { ...C, effect: 'game/moon-mark', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* a crescent on whoever a moonbeam hit */
  /* the Rogue and her forms (Dec 19, fx/rogues.js) */
  scar:     { ...C, effect: 'game/scar', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* the wound left open after her cuts */
  shadeRise: { ...C, effect: 'game/shade-rise', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* violet fire where the Assassin or a clone steps out */
  dash:     { ...C, effect: 'game/dash', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* her streak there */
  fanReach: { ...C, effect: 'game/fan-reach', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the ground the Fan of knives covers (drawShot) */
  oilPool:  { ...C, effect: 'game/oil-pool', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 12 },   /* the Alchemist's slick (drawShot) */
  windRing: { ...C, effect: 'game/wind-ring', palette: 'own', speed: 1, size: 'small', fps: 0 },   /* the Ranger form's Ricochet ring (render.js ZONE_DRAW) */
  windPush: { ...C, effect: 'game/wind-push', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* where an arrow bounces off it */
  orbitWind: { ...C, effect: 'game/wind-ring', palette: 'own', speed: 1, size: 'small', fps: 0 },   /* the Boomerang form's Spinning blade: the air turning round him (render.js) */
  windSpin: { ...C, effect: 'game/wind-spin', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* on each enemy a boomerang hits */
  poisonPool: { ...C, effect: 'game/poison-pool', palette: 'own', speed: 1, size: 'small', fps: 0 },   /* the Poacher's trap: a pool of boiling poison (render.js) */
  poisonBlast: { ...C, effect: 'game/poison-blast', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the trap going off (game.js) */
  poisonHit: { ...C, effect: 'game/poison-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* the Toxicologist's knife lands */
  knifeShot: { ...C, effect: 'game/knife', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Rogue's Fan of knives (render.js knife) */
  /* the Paladin and his forms (Dec 19, fx/oath.js) */
  holyGround: { ...C, effect: 'game/consecrate', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 20 },   /* Consecration (kit-art.js, drawShot) */
  holyBurn:  { ...C, effect: 'game/holy-burn', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30, rides: true },   /* a tick of it on an enemy */
  sunBrand:  { ...C, effect: 'game/sun-brand', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* left on whoever they hit (render.js slashFx; fx/paladins.js) */
  blackFire: { ...C, effect: 'game/black-fire', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  spearStuck: { ...C, effect: 'game/spear-stuck', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  seals:     { ...C, effect: 'game/verdict', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* Verdict's stacks (kit-art.js drawOaths, drawShot) */
  purgeWindow: { ...C, effect: 'game/purge-window', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the Inquisitor's ultimate: the church window on the ground (fx/purge.js) */
  purgeMace: { ...C, effect: 'game/purge-window', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* the mace's strike that starts it */
  purgeLight: { ...C, effect: 'game/purge-window', palette: 'own', speed: 1, size: 'small', layer: 'over', rides: true, fps: 30 },   /* the light on one enemy, going with it: its armor floats up */
  purgeMist: { ...C, effect: 'game/purge-mist', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 20 },   /* while Purge lasts (drawOaths) */
  sentence:  { ...C, effect: 'game/sentence', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* those Purge kills */
  holySpear: { ...C, effect: 'game/holy-spear', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Crusader's throw */
  spearFade: { ...C, effect: 'game/spear-fade', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  flameSpear: { ...C, effect: 'game/flame-spear', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* his ultimate */
  spearBlast: { ...C, effect: 'game/spear-blast', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  spearWave: { ...C, effect: 'game/spear-wave', palette: 'own', speed: 1, size: 'medium', layer: 'under', many: true, fps: 30 },
  skid:      { ...C, effect: 'game/skid', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* an enemy shoved back */
  wallSlam:  { ...C, effect: 'game/wall-slam', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* it hits the wall */
  /* the Warlock, the Occult and the Summoner (Dec 19, fx/umbra.js) */
  darkShot:  { ...C, effect: 'game/dark-shot', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Warlock's bolt of darkness */
  darkHit:   { ...C, effect: 'game/dark-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  corruption: { ...C, effect: 'game/corrupt', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30, every: CORRUPT_T },   /* shadow pouring off a Corrupted enemy (juice.js ailments), back to back while it lasts */
  soulDrain: { ...C, effect: 'game/drain', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* his ultimate (kit-art.js drawDrains, drawShot) */
  darkAura:  { ...C, effect: 'game/dark-aura', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* the Occult's aura (kit-art.js drawAuras, drawShot) */
  darkWrap:  { ...C, effect: 'game/dark-wrap', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30, every: 0.9 },   /* a pulse Hexes an enemy */
  doomBomb:  { ...C, effect: 'game/bomb', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* Doom's living bomb (kit-art.js drawBombs, drawShot) */
  doomBlast: { ...C, effect: 'game/bomb-blast', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },
  impShot:   { ...C, effect: 'game/red-shot', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Summoner's imps */
  impHit:    { ...C, effect: 'game/red-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* big: the demon's claws */
  summonGround: { ...C, effect: 'game/summon', palette: 'own', speed: 1, size: 'medium', layer: 'under', many: true, fps: 30 },   /* Demon gate's circle; its rubble */
  summonBurst:  { ...C, effect: 'game/summon', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },
  /* the Priest and her forms (Dec 19, fx/holy.js) */
  holyMote:  { ...C, effect: 'game/holy-mote', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Priest's mote of light; Gospel's dancing notes */
  holyFlash: { ...C, effect: 'game/holy-flash', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* where it lands, the body lights up */
  holyNova:  { ...C, effect: 'game/holy-nova', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },   /* the Priest's ultimate */
  holyAura:  { ...C, effect: 'game/holy-aura', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* Incantation's aura (kit-art.js drawAuras, drawShot) */
  auraWrap:  { ...C, effect: 'game/aura-wrap', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30, every: 0.45 },   /* an aura hit wraps the enemy in light */
  holyArrow: { ...C, effect: 'game/holy-arrow', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Archangel's arrow of light */
  holyRise:  { ...C, effect: 'game/holy-rise', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* where it pierces, light floats up */
  songMark: { ...C, effect: 'game/song-mark', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* left on whoever Gospel and the Archangel hit (fx/saints.js; markOn) */
  lightStuck: { ...C, effect: 'game/light-stuck', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  spiritLight: { ...C, effect: 'game/spirit-light', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* over a converted enemy walking back (kit-art.js spirit, drawShot) */
  holySword: { ...C, effect: 'game/holy-sword', palette: 'own', speed: 1, size: 'large', layer: 'over', many: true, fps: 30 },   /* Judgement */
  hymnGift:  { ...C, effect: 'game/hymn-gift', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* Gospel's energy to a hero */
  convert:   { ...C, effect: 'game/convert', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* Conversion */
  flaskHit: { ...C, effect: 'game/flask-hit', palette: 'own', speed: 1, size: 'large', layer: 'over', many: true, fps: 30 },   /* the Alchemist's bottles: smash, then the contents go off (fx/flasks.js) */
  moonBeam: { ...C, effect: 'game/moonbeam', palette: 'own', speed: 1, size: 'large', layer: 'over', many: true, fps: 30 },   /* the Lunar Druid's beams from the sky */
  bramblePatch: { ...C, effect: 'game/bramble-patch', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 20 },   /* the Naturist's thorn patch (fx/bramble.js) */
  thornStab: { ...C, effect: 'game/thorn-stab', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30, every: 0.5 },   /* a patch's hit on an enemy, at most every 0.5 s each */
  thornStabBig: { ...C, effect: 'game/thorn-stab', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  thornErupt: { ...C, effect: 'game/thorn-erupt', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* Bramble spikes on each patch */
  rageSpatter: { ...C, effect: 'game/rage-spatter', palette: 'own', speed: 1, size: 'large', layer: 'over', many: true, fps: 30 },   /* the enraged wolf's bite (fx/rage.js) */
  rageMote: { ...C, effect: 'game/rage-mote', palette: 'own', speed: 1, size: 'large', layer: 'over', many: true, fps: 30 },
  rootSnare: { ...C, effect: 'game/root-snare', palette: 'own', speed: 2.3, size: 'small', layer: 'over', many: true, fps: 30 },   /* the Druid's Grasping roots, round each enemy's legs */
  oilBlast: { ...C, effect: 'game/oil-blast', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the Alchemist's oil catching fire (game.js explode) */
  toxicCloud: { ...C, effect: 'game/toxic-cloud', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 20 },   /* the Toxicologist's Poison flask: a cloud of gas over its pool (render.js) */
  stormZone: { ...C, effect: 'game/storm-zone', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 0 },   /* the Storm: rain and wind in its circle (render.js) */
  frostNova: { ...C, effect: 'game/frost-nova', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the Blizzard: a wave of frost over the whole map (game.js) */
  infernoWrap: { ...C, effect: 'game/inferno-wrap', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* the Inferno: flames wrapping each enemy, riding it (game.js) */
  fusionMark: { ...C, effect: 'game/fusion-mark', palette: 'own', speed: 1, size: 'small', fps: 0 },   /* where the Mage's bomb will land (render.js) */
  fusionBlast: { ...C, effect: 'game/fusion-blast', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the bomb going off (game.js) */
  windBurst: { ...C, effect: 'game/wind-burst', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* on each enemy it goes through */   /* the Marksman's ultimate */
  swordShot: { ...C, effect: 'game/sword', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Commander */
  ghostLaunch: { ...C, effect: 'game/ghost-launch', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* his throw's flash */
  ghostShatter: { ...C, effect: 'game/ghost-shatter', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* the end of its flight */
  boomerangShot: { ...C, effect: 'game/boomerang', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  physHit: { ...C, effect: 'game/phys-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  /* elemental shots, lobbed things, the Fusion orb, the lance, the swarm (PROJECTILES-SPEC.md batch 3; js/game/fx/elements.js) */
  fireShot: { ...C, effect: 'game/fireball', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  iceShot: { ...C, effect: 'game/iceshard', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  zapShot: { ...C, effect: 'game/zap', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },
  flaskShot: { ...C, effect: 'game/flask', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Alchemist's and the Toxicologist's bottles */
  meteorShot: { ...C, effect: 'game/meteor', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Infernalist's Hellfire */
  orbShot: { ...C, effect: 'game/fusion', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Mage's Fusion orb: the fusion bolt, big */
  lanceShot: { ...C, effect: 'game/pierce', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Archangel's lance: the piercing streak, shorter */
  swarmShot: { ...C, effect: 'game/flies', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Witch Doctor's flies (shaman-fx.js drawFlies) */
  /* the Shaman and his forms (Dec 19; fx/storms.js, voodoo.js, totems.js, tectonic.js; played by shaman-fx.js) */
  chainBolt: { ...C, effect: 'game/chain-bolt', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  jolt: { ...C, effect: 'game/jolt', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  tornado: { ...C, effect: 'game/tornado', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* drawShot, over the figures; its reach on the floor: */
  tornadoGround: { ...C, effect: 'game/tornado', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },
  hexSkull: { ...C, effect: 'game/hex-skull', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* left on whoever they hit (fx/shamans.js; markOn) */
  stoneGrip: { ...C, effect: 'game/stone-grip', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  voodooLink: { ...C, effect: 'game/voodoo-link', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  foulTrail: { ...C, effect: 'game/foul', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 15 },
  flyBite: { ...C, effect: 'game/fly-bite', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  totemPlant: { ...C, effect: 'game/totem-plant', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  fireJet: { ...C, effect: 'game/fire-jet', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  totemBreath: { ...C, cache: true, effect: 'game/totem-breath', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* Dec 21: the frost breath made round, to compare with totemNova */
  totemNova: { ...C, cache: true, effect: 'game/totem-nova', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },   /* Dec 21: the cold totem's breath, a circle again */
  frostJet: { ...C, effect: 'game/frost-jet', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },   /* Dec 21: the cold totem's attack */
  totemScorch: { ...C, effect: 'game/totem-scorch', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },   /* Dec 21: what the totems leave on an enemy */
  totemRime: { ...C, effect: 'game/totem-rime', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, rides: true, fps: 30 },
  frostBreath: { ...C, effect: 'game/frost-breath', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 24 },
  surgeGround: { ...C, cache: true, effect: 'game/surge', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 20 },
  surgeBurst: { ...C, cache: true, effect: 'game/surge', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  fissureCrack: { ...C, effect: 'game/fissure', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 30 },
  fissureBurst: { ...C, effect: 'game/fissure', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  stoneHit: { ...C, effect: 'game/stone-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  upheavalGround: { ...C, effect: 'game/upheaval', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 20 },
  upheavalBurst: { ...C, effect: 'game/upheaval', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },
  fireHit: { ...C, effect: 'game/fire-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  iceHit: { ...C, effect: 'game/ice-hit', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  splashHit: { ...C, effect: 'game/splash', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  /* the melee slash over a sword swing (PROJECTILES-SPEC.md batch 4; js/game/fx/slash.js), lying round the hero */
  slash: { ...C, effect: 'game/slash', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  /* the Warrior's (Dec 13; js/game/fx/warrior.js): his swing, a low steel sweep over the wedge he hits (drawn over the
     figures), a cut across each enemy it hits, and his Ground slam, a star of steel-lit rifts to the edge of his
     reach (the rifts under the figures, the slam, rocks and dust over them) */
  sweep: { ...C, effect: 'game/sweep', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* over the enemies (Dec 13) */
  swordCut: { ...C, effect: 'game/sword-cut', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, lift: 'body', fps: 30 },   /* the cut on each enemy hit */
  slamBack:  { ...C, effect: 'game/ground-slam', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* the Ground slam (Dec 20, fx/slam.js): the caved-in floor, the cracks, the slabs */
  slamFront: { ...C, effect: 'game/ground-slam', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* his cut, the floor bursting open before each enemy, rocks */
  slamGather: { ...C, effect: 'game/slam-gather', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* his blade held up */
  /* the Warrior's forms' ultimates (Dec 21, fx/forms-ult.js): what the man does first, then the light answers him */
  frenzyBack: { ...C, effect: 'game/frenzy-roar', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* the Berserker's roar: the pool under him, dust blown off the floor */
  frenzyFront: { ...C, effect: 'game/frenzy-roar', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* his rage drawn in, the roar's waves, each enemy shoved, the steam */
  frenzyFace: { ...C, effect: 'game/frenzy-face', palette: 'own', speed: 1, size: 'medium', fps: 30 },   /* while the Frenzy lasts: burning eyes, steam (render.js frenzyFace, drawShot) */

  plantBack: { ...C, effect: 'game/plant-seam', palette: 'own', speed: 1, size: 'medium', layer: 'under', fps: 30 },   /* the Sentinel's seam of gold, from his sword to the stone */
  plantFront: { ...C, effect: 'game/plant-seam', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* his sword going into the ground */
  /* the Hunter's family (Dec 21, fx/hunters-ult.js) */
  loose: { ...C, effect: 'game/loose', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },   /* the arrows the Ranger and the Poacher loose for their ultimates */
  throwOrbit: { ...C, effect: 'game/throw', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* the Boomerang's throw */
  /* the Mage's family (Dec 21, fx/mages-ult.js): the power gathering into the staff and leaving from it */
  fuse: { ...C, effect: 'game/fuse', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* the Fusion orb forming at the staff */
  pyre: { ...C, effect: 'game/pyre', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* the Inferno's streams of fire */
  rime: { ...C, effect: 'game/rime', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* the Blizzard going down the staff */
  /* the Rogue's family (Dec 21, fx/rogues-ult.js) */
  flick: { ...C, effect: 'game/flick', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },   /* a glint at her hand as a throw leaves it */
  shadesReturn: { ...C, effect: 'game/shades-return', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* the Assassin's clones streaming back into her */
  stream: { ...C, effect: 'game/link', palette: 'own', speed: 1, size: 'medium', layer: 'over', many: true, fps: 30 },   /* Dec 21: a stream from the Druid's staff to what he calls: the wolf, the moon (fx/druids-ult.js) */   /* not 'link': that is the Witch Doctor's ailment, whose effect plays on each linked enemy by its name (juice.js) */
  seams: { ...C, effect: 'game/seams', palette: 'own', speed: 1, size: 'medium', layer: 'over', fps: 30 },   /* Dec 21: the Paladin's hammer landing, holy fire running out from it (fx/paladins-ult.js) */
  /* lightning (PROJECTILES-SPEC.md batch 5; js/game/fx/lightning.js): a bolt from the sky, the crackle where a chain lands, every beam */
  strike: { ...C, effect: 'game/strike', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  crackle: { ...C, effect: 'game/crackle', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  beam: { ...C, effect: 'game/beam', palette: 'own', speed: 1, size: 'small', layer: 'over', lift: 'body', many: true, fps: 30 },
  /* the last ability pictures (PROJECTILES-SPEC.md batch 6; js/game/fx/moments.js), on the ground where they happen */
  explosion: { ...C, effect: 'game/explosion', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  meteorBlast: { ...C, effect: 'game/meteor-blast', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },
  infernalShot: { ...C, effect: 'game/infernal-meteor', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Infernalist's ultimate meteor, falling */
  moonShot: { ...C, effect: 'game/moon', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 0 },   /* the Lunar Druid's moon, falling */
  impactMark: { ...C, effect: 'game/impact-mark', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* the reach lit while the moon or meteor falls */
  craterGround: { ...C, effect: 'game/crater', palette: 'own', speed: 1, size: 'small', layer: 'under', fps: 30 },   /* its crater and cracks, under the figures (part 'back') */
  moonCrater: { ...C, effect: 'game/moon-crater', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* Moonfall landing: the burst, the dust wall, rocks */
  fireCrater: { ...C, effect: 'game/fire-crater', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* the Infernal's meteor landing */
  hellGround: { ...C, effect: 'game/hell-ground', palette: 'own', speed: 1, size: 'small', layer: 'under', many: true, fps: 20 },   /* Hellfire's burning ground, while it burns (drawShot) */
  moonburst: { ...C, effect: 'game/moonburst', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  spikes: { ...C, effect: 'game/spikes', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  judgement: { ...C, effect: 'game/judgement', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },
  /* moments that had no picture of their own (Dec 12 notes; fx/cues.js) */
  toxicBurst: { ...C, effect: 'game/toxic-burst', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, fps: 30 },   /* the Poacher's arrow bursting */
  blizzard: { ...C, effect: 'game/snow-gust', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* one gust of Blizzard, several across the map */
  doomWave: { ...C, effect: 'game/doom', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* the Occult's Doom */
  ragePuff: { ...C, effect: 'game/rage-puff', palette: 'own', speed: 1, size: 'medium', layer: 'over' },   /* Frenzy ending: a puff of smoke off him */
  stonePillar: { ...C, effect: 'game/stone-pillar', palette: 'own', speed: 1, size: 'small', fps: 0 },   /* the Sentinel's Barricade (the library's Earth spike), standing (render.js drawPillars) */
  pillarCrumble: { ...C, effect: 'game/pillar-crumble', palette: 'own', speed: 1, size: 'small', layer: 'over', fps: 30 },   /* and as it ends */
  buffMark: { ...C, effect: 'game/buff-mark', palette: 'own', speed: 1, size: 'small', fps: 30 },   /* a buff's mark over the head or under the feet (buff-marks.js) */
  rageAura: { ...C, effect: 'game/rage-aura', palette: 'own', speed: 1, size: 'small', fps: 30 },   /* Frenzy's aura round the hero, behind him (render.js rageGlow, drawShot) */   /* Frenzy's aura round the hero, behind him (render.js rageGlow, drawShot) */
  presence: { ...C, effect: 'game/presence', palette: 'own', speed: 1, size: 'small', fps: 20 },   /* what lives round each evolved form: shards, rocks, embers, notes (render.js presence, drawShot); small: the hero's own pixel size */
  buffAura: { ...C, effect: 'game/buff-aura', palette: 'own', speed: 1, size: 'medium', fps: 30 },   /* medium: 2 art px a dot, so it still reads on a big hero */   /* a timed buff, while it lasts (drawShot) */
  /* boss abilities (Dec 11): the enemy look, things pull in, dark with a bright core */
  bossArrive: { ...C, effect: 'game/boss-arrive', palette: 'own', speed: 1, size: 'small', layer: 'under' },   /* the ground darkens, a stomp */
  split:    { ...C, effect: 'game/split', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* a crack, it tears */
  ward:     { ...C, effect: 'game/ward', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* specks sucked in */
  shieldBreak: { ...C, effect: 'game/shield-break', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* cracks, it shatters */
  blink:    { ...C, effect: 'game/blink', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* crouch, streak, land */
  summon:   { ...C, effect: 'game/summon', palette: 'auto', speed: 1, size: 'small', layer: 'under', many: true },   /* a minion pops up */
  gateFlare: { ...C, effect: 'game/torch-flare', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* an enemy got through */
  burn:     { ...C, effect: 'game/burn', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, every: 1.2 },   /* ailments: js/game/fx/ailments.js */
  shock:    { ...C, effect: 'game/shock', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, every: 1 },
  chill:    { ...C, effect: 'game/chill', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, every: 0.85 },   /* back to back while it lasts (Dec 13): a loop, melting away once it ends */
  freeze:   { ...C, effect: 'game/freeze', palette: 'own', speed: 1, size: 'small', layer: 'over', every: 1, once: true },   /* as it freezes (game.js), then the tint (juice-looks.js FROZEN) */
  thaw:     { ...C, effect: 'game/freeze', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* it falls away (mode 'thaw') */
  poison:   { ...C, effect: 'game/poison', palette: 'own', speed: 1, size: 'small', layer: 'over', many: true, every: 2 },
  /* moments on a hero: each its own shape, so they can be told apart (Dec 9). Wings of light are an ultimate, a
     column a legendary relic (juice.js), words a milestone, an icon a relic. palette 'auto': made from the colour the
     moment gives (the form's, the rarity's, the tile's). */
  levelUp:  { ...C, effect: 'game/level-up', palette: 'own', speed: 1, size: 'medium', layer: 'over' },   /* gold arrows, LEVEL UP */
  evolve:   { ...C, effect: 'game/evolve-burst', palette: 'auto', speed: 1, size: 'medium', layer: 'over' },   /* a burst, the form's name */
  relic:    { ...C, effect: 'game/relic-pop', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* the relic's icon pops up */
  legendary: { ...C, effect: 'game/legend-pop', palette: 'auto', speed: 1, size: 'small', layer: 'over' },   /* its own moment: a beam from the sky, LEGENDARY (fx/legend-pop.js) */
  tile:     { ...C, effect: 'game/tile-glow', palette: 'auto', speed: 1, size: 'medium', layer: 'under', flat: true },   /* a shop tile upgraded */
  ultCast:  { ...C, effect: 'game/ult-cast', palette: 'auto', speed: 1, size: 'medium', layer: 'over' },
  ultCastBack: { ...C, effect: 'game/ult-cast', palette: 'auto', speed: 1, size: 'medium', layer: 'under' },   /* its column and light, behind the hero */   /* every ultimate's own moment (fx/ult-cast.js): gather, a column of light, a fountain of sparks */
  ultimate: { ...C, effect: 'game/ult-wings', palette: 'auto', speed: 1, size: 'medium', layer: 'under' },   /* wings of light, behind the hero */
  ultReady: { ...C, effect: 'game/ult-ready', palette: 'auto', speed: 1, size: 'medium' },   /* the same wings, up while the ultimate is ready (render.js drawHero, behind him) */
  prize:    { ...C, effect: 'game/pinata', palette: 'own', speed: 1, size: 'small', layer: 'over' },   /* a boss's prize: it pops like a pinata */
  /* the map's life: where the enemies come in, the torches at the gate they head for */
  portal:   { ...C, effect: 'arcane/portal', palette: 'shadow', speed: 0.8, size: 'small', layer: 'under' },
  torch:    { ...C, effect: 'fire/torch', palette: 'own', speed: 1, size: 'small', layer: 'over' },
  /* menus */
  claim:    { ...C, effect: 'ui/confetti', palette: 'gold', speed: 1.2, size: 'large' },   /* an achievement claimed */
  legendPick: { ...C, effect: 'game/legend-pop', palette: 'auto', speed: 1, size: 'large' },   /* a beam of light onto a Legendary relic's card (result-fx.js relicChest; bare) */
  /* the screens' moments (js/game/fx/screen.js; ui-fx.js fx): 1 effect px = 3 window px */
  forge:    { ...C, effect: 'game/forge', palette: 'own', speed: 1, size: 'large' },   /* crafting: tap, tap, strike */
  spiral:   { ...C, effect: 'game/spiral', palette: 'auto', speed: 1, size: 'large' },   /* materials turned into one */
  clink:    { ...C, effect: 'game/clink', palette: 'auto', speed: 1, size: 'large' },   /* gems combined */
  crumble:  { ...C, effect: 'game/crumble', palette: 'auto', speed: 1, size: 'large' },   /* an item sold or disenchanted */
  fill:     { ...C, effect: 'game/fill', palette: 'auto', speed: 1, size: 'large' },   /* a talent taken */
  victory:  { ...C, effect: 'explosions/firework-burst', palette: 'own', speed: 1.2, size: 'large' }
};
/* The zone's weather over the whole view, by zone (js/content/zones.js), and by map effect (it wins). alpha: how strong. */
export const WEATHER = {
  zone: {
    1: { ...C, effect: 'weather/god-rays', palette: 'gold', speed: 1, alpha: 0.35 },   /* Green Meadow: sunbeams */
    2: { ...C, effect: 'weather/fireflies', palette: 'leaf', speed: 1, alpha: 0.8 },   /* Deep Forest: fireflies */
    3: { ...C, effect: 'weather/fog', palette: 'smoke', speed: 1, alpha: 0.35 },   /* Mire: low fog */
    4: { ...C, effect: 'weather/god-rays', palette: 'ember', speed: 0.8, alpha: 0.3 },   /* Red Canyon: hot light */
    5: { ...C, effect: 'weather/snow', palette: 'ember', speed: 0.7, alpha: 0.7 }   /* Ashlands: falling ash and embers */
  },
  map: { storm: { ...C, effect: 'weather/rain', palette: 'water', speed: 1, alpha: 0.5 } }
};
export const MAX = 24, MAX_MANY = 120, PICS = 15;
/* The caps on effects (Dec 13: "remove the effects cap for now"): on, at most MAX (and MAX_MANY) play at once, a use with
   every plays on one figure at most that often, and juice.js thins its particles when busy or sped up. Off: every effect
   plays, every time. */
export const CAPS = { on: false };   /* at once: the bigger effects; the small common ones (use.many) */

/* A dark-to-light ramp of 8 made from one colour (#rrggbb): black into it, then it into white. */
export function rampOf(color) {
  const c = String(color || '#ffd84a').replace('#', ''), rgb = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) || 0);
  const at = t => '#' + rgb.map(v => Math.round(t < 0.5 ? v * (0.15 + 1.7 * t) : v + (255 - v) * (t - 0.5) * 2)).map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  return [0.05, 0.2, 0.32, 0.42, 0.5, 0.65, 0.82, 1].map(at);
}
/* The pixels of a loaded image ({ w, h, c: 32-bit colours as the library keeps them }), kept per image; null without a page. */
const cells = new WeakMap();
export function imageCells(img) {
  if (!img || !img.width || typeof document === 'undefined') return null;
  if (cells.has(img)) return cells.get(img);
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const x = cv.getContext && cv.getContext('2d'); if (!x || !x.getImageData) return null;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, img.width, img.height).data, c = new Uint32Array(img.width * img.height);
  for (let i = 0; i < c.length; i++) c[i] = ((d[i * 4 + 3] << 24) | (d[i * 4 + 2] << 16) | (d[i * 4 + 1] << 8) | d[i * 4]) >>> 0;
  const out = { w: img.width, h: img.height, c }; cells.set(img, out);
  return out;
}

/* One live effect: the block's instance, its frame and the canvas it is shown through. opts: the effect's own options for
   this time (a palette made from a colour with color, an icon, a name...). */
function make(use, x, y, extra = {}, opts = {}) {
  const mod = MODS[use.effect];
  if (!mod) return null;
  const { color, box, startIn, endAt, fps, ...own } = opts;   /* box: [w, h, ox, oy] for this time (a frame that fits a big enemy); startIn, endAt: game seconds before it begins, and its own time when it ends early (one step of a longer scene: it costs nothing before and after); fps: its pictures a second for this time (at x3 a third of its rate looks as smooth as x1) */
  if (startIn || endAt || fps) extra = { ...extra, startIn, endAt, fps };
  const [w, h] = box ? box : mod.meta.size || [320, 180], [ox, oy] = box ? [box[2], box[3]] : mod.meta.origin || [w / 2, h / 2];
  const pal = use.palette === 'auto' ? (color ? rampOf(color) : null) : use.palette !== 'own' && PAL[use.palette] ? PAL[use.palette] : null;
  const fx = createFx(mod, { x: ox, y: oy, flip: !!use.mirror, seed: use.seed || 1, ...(pal ? { palette: pal } : {}), ...own });
  if (use.cache) extra = { ...extra, ckey: use.effect + '|' + w + 'x' + h + '|' + (use.mirror ? 1 : 0) + JSON.stringify(own) + (pal ? pal.join() : '') };   /* drawn once, shown again (step) */
  const old = spare.get(w + 'x' + h);   /* a canvas a finished effect left (making one costs more than drawing in it) */
  if (old && old.length) return { ...old.pop(), use, fx, ox, oy, x, y, t: 0, phase: (born++ % 4) / 4, ...extra };
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : null;
  let c2 = cv && cv.getContext && cv.getContext('2d'), img = c2 && c2.createImageData && c2.createImageData(w, h);
  if (!img || !img.data) c2 = img = null;   /* no real canvas (the tests' stand-in): it plays, unseen */
  return { use, fx, frame: createFrame(w, h), img, cv, c2, w, h, ox, oy, x, y, t: 0, phase: (born++ % 4) / 4, ...extra };
}
/* Canvases of finished effects, by size, for the next ones; given back empty (their last picture is cleared). */
const spare = new Map(), SPARE = 6, BIG = 40000;   /* BIG: effect px in a frame; a bigger picture changes at most 30 times a second, the rest 60 */
let born = 0;
function giveBack(p) {
  if (!p.c2) return;
  const key = p.w + 'x' + p.h, l = spare.get(key) || spare.set(key, []).get(key);
  if (l.length >= SPARE || (p.w * p.h > 4 * BIG && l.length >= 2)) return;
  p.frame.color.fill(0); p.frame.light.fill(0); p.c2.clearRect(0, 0, p.w, p.h);
  l.push({ frame: p.frame, img: p.img, cv: p.cv, c2: p.c2, w: p.w, h: p.h });
}
/* Dec 21 ("keep only one and reuse it every time"): the pictures of a big effect that plays the same way again and again (an
   ultimate) are kept, by its options, the first time it is drawn; later ones show the kept pictures instead of drawing
   them. Only the rows with something in them are kept; the oldest effects' pictures go past CACHE_MAX bytes. */
const CACHE = new Map(), CACHE_MAX = 220e6;
let cacheBytes = 0;
function keep(p, pic) {
  let e = CACHE.get(p.ckey); if (!e) CACHE.set(p.ckey, e = { pics: [], bytes: 0 });
  if (e.pics[pic]) return;
  if (!p.rows) { e.pics[pic] = { rows: null }; return; }
  const [a, b] = p.rows, h = b - a, cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(p.w, h) : Object.assign(document.createElement('canvas'), { width: p.w, height: h });
  cv.getContext('2d').drawImage(p.cv, 0, a, p.w, h, 0, 0, p.w, h);
  e.pics[pic] = { cv, rows: p.rows }; e.bytes += p.w * h * 4; cacheBytes += p.w * h * 4;
  for (const [k, old] of CACHE) { if (cacheBytes <= CACHE_MAX) break; if (k === p.ckey) continue; cacheBytes -= old.bytes; CACHE.delete(k); }
}
/* Dec 21: draws a kept effect's pictures ahead, a little each frame (PREWARM_MS at most), so the first time it plays it is
   already kept. key: a USES key with cache; opts: exactly what playOn will be given. Nothing if already kept or queued. */
const jobs = [], queued = new Set(), PREWARM_MS = 3;
export function prewarm(key, opts = {}) {
  const use = USES[key]; if (!use || !use.cache || calm() || typeof document === 'undefined') return;
  const p = make(use, 0, 0, {}, opts); if (!p || !p.c2 || queued.has(p.ckey) || CACHE.has(p.ckey)) return;
  queued.add(p.ckey); jobs.push(p);
}
function runJobs() {
  const end = performance.now() + PREWARM_MS;
  while (jobs.length && performance.now() < end) {
    const p = jobs[0], fps = p.use.fps || 30, dt = 1 / fps;
    p.fx.update(dt * (p.use.speed || 1)); p.t += dt;
    const pic = Math.floor(p.t * fps + 1e-6);
    if (p.fx.done() || pic > 600) { jobs.shift(); queued.delete(p.ckey); giveBack(p); continue; }
    if (CACHE.get(p.ckey)?.pics[pic]) continue;
    clearFrame(p.frame); p.fx.draw(p.frame, 'back'); p.fx.draw(p.frame, 'front');
    const was = p.rows; p.rows = toPicture(p.frame, p.img.data);
    const a = Math.min(was ? was[0] : p.h, p.rows ? p.rows[0] : p.h), b = Math.max(was ? was[1] : 0, p.rows ? p.rows[1] : 0);
    if (b > a) p.c2.putImageData(p.img, 0, 0, 0, a, p.w, b - a);
    keep(p, pic);
  }
}
/* Steps it and makes its picture; false once it has ended. */
function step(p, dt) {
  p.t += dt;
  if (p.use.life && p.t >= p.use.life) p.fx.stop();
  p.fx.update(dt * (p.use.speed || 1));
  if (p.fx.done() || (p.endAt && p.t >= p.endAt)) { giveBack(p); p.c2 = null; return false; }
  if (!p.c2) return true;
  const own = p.fps ? p.fps : p.use.fps !== undefined ? p.use.fps : p.use.many ? PICS : p.fx.meta && p.fx.meta.fps || 0, fps = (own || (p.w * p.h > BIG ? 30 : 60)) / (p.use.many && !p.ckey && busy() ? 2 : 1);   /* use.fps: its own rate (0: up to 60; a 143 Hz screen needs no more) */   /* the small common ones change picture PICS times a
     second (stepped, like the old pieces), a looping one (torch, portal) at the rate it was made for: far cheaper */
  const pic = Math.floor(p.t * fps + p.phase);   /* phase: the ones born together change their pictures in different frames */
  if (pic === p.pic) return true;
  if (p.off) { p.pic = -1; p.rows = null; return true; }   /* off screen: no picture (made again once it is back) */
  p.pic = pic;
  if (p.ckey) {   /* kept from an earlier time: show that picture */
    const e = CACHE.get(p.ckey), got = e && e.pics[pic];
    if (got) { CACHE.delete(p.ckey); CACHE.set(p.ckey, e); p.show = got.rows ? got : null; p.rows = got.rows; return true; }
    p.show = null;
  }
  clearFrame(p.frame); p.fx.draw(p.frame, 'back'); p.fx.draw(p.frame, 'front');
  const was = p.rows; p.rows = toPicture(p.frame, p.img.data);   /* the rows with something in them, or null (picture.js) */
  const a = Math.min(was ? was[0] : p.h, p.rows ? p.rows[0] : p.h), b = Math.max(was ? was[1] : 0, p.rows ? p.rows[1] : 0);   /* the rows that changed */
  if (b > a) p.c2.putImageData(p.img, 0, 0, 0, a, p.w, b - a);
  if (p.ckey) keep(p, pic);
  return true;
}
/* Adds p; when MAX play already, the oldest that does not stay (not the portal or the torches) goes. */
function add(list, p) {
  if (!p) return null;
  const many = !!p.use.many, cap = many ? MAX_MANY : MAX;
  if (CAPS.on && list.reduce((n, q) => n + (!!q.use.many === many), 0) >= cap) { const i = list.findIndex(q => !q.kept && !!q.use.many === many); if (i < 0) return null; list.splice(i, 1); }
  list.push(p); return p;
}

/* ---- on the board ---- */
export const board = [];
/* Plays use (a USES key) at (x, y) on the board; body: the enemy's body middle above its feet (for lift 'body'). who:
   the enemy or hero it plays on; a use with every (s, real time) plays on the same one at most that often, and only when
   nothing else has started on it for ONE_AT_A_TIME s (an orb's burst burns, chills and shocks at once: one shows). */
export const ONE_AT_A_TIME = 0.8;
const lastOn = new WeakMap();
export function playOn(key, x, y, body = 0, who = null, opts = {}) {
  const use = USES[key];
  if (who && use && use.every) {   /* its own pace (not a cap: with the caps off, one ailment no longer hides the others) */
    const seen = lastOn.get(who) || {}, now = performance.now() / 1000;
    if (now - (seen[key] ?? -1e9) < use.every || (CAPS.on && now - (seen.any ?? -1e9) < ONE_AT_A_TIME)) return null;
    seen[key] = seen.any = now; lastOn.set(who, seen);
  }
  if (use && use.many && !use.cache && !use.every && busy() && (skip++ & 1)) return null;   /* busy: every other small one left out */
  return use && !calm() ? add(board, make(use, x, y, { lift: use.lift === 'body' ? body : use.lift || 0, k: SIZE[use.size] || 1, rides: (use.every || use.rides) && who && who.x !== undefined ? who : null }, opts)) : null;
}
/* A looping effect that stays (the portal, the torches) until clearBoard. */
/* ---- shots: an effect that follows something moving (a projectile), drawn where it is each frame ---- */
/* who (the projectile) -> its effect; shown even with "Fewer effects" (it is the shot itself). Gone once not drawn for a
   moment (sweepShots, from tickBoard). */
const shots = new Map();
export const shotCount = () => shots.size;
/* live: more for the effect to read each frame, kept on its aim (an arrow's kind, the piercing shot's wind-up) */
export function drawShot(ctx, key, who, x, y, ang, unsquash, big = false, live = null) {
  const use = USES[key]; if (!use) return false;
  const now = performance.now() / 1000;
  let s = shots.get(who);
  if (!s || s.use !== use) {
    const aim = { a: ang, big, vx: 0, vy: 0, ...live };
    s = make(use, 0, 0, { k: SIZE[use.size] || 1, aim, last: now }, { aim, color: live && live.color });   /* live.color: its colour, for a palette 'auto' use */
    if (!s) return false;
    shots.set(who, s);
  }
  const dt = Math.max(0, Math.min(0.1, now - s.last)), k = snapK(s.k); s.last = now;   /* never backwards (a clock that was reset) */
  /* how fast it moves, in the effect's px a second, measured where it shows on the screen (the view smooths the
     simulation's steps): what it drops behind is moved back by it, so it stays put */
  const m = ctx.getTransform ? ctx.getTransform() : null, sx = m ? m.a * x + m.c * y + m.e : x, sy = m ? m.b * x + m.d * y + m.f : y, z = (m ? Math.hypot(m.a, m.b) : 1) * k;
  if (s.px !== undefined && dt > 0) { s.aim.vx = (sx - s.px) / z / dt; s.aim.vy = (sy - s.py) / z / dt; }
  s.px = sx; s.py = sy; s.aim.a = ang; s.seen = now;
  if (live) { Object.assign(s.aim, live); if (live.hw !== undefined) { s.aim.h = live.hw / k; s.aim.hmax = (live.hmaxw || live.hw) / k; } }   /* hw: its height above the ground, world px */
  if (!step(s, dt)) { shots.delete(who); return false; }
  if (!s.c2 || !s.rows) return true;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, unsquash ? unsquash() : 1);
  /* whole pixels of the board (pixels.js) */
  ctx.drawImage(s.cv, -s.ox * k, -s.oy * k, s.w * k, s.h * k);
  ctx.restore();
  return true;
}
export function sweepShots(now = performance.now() / 1000) { for (const [who, s] of shots) if (now - s.seen > 0.3) shots.delete(who); }
export function keepOn(key, x, y) { const p = playOn(key, x, y); if (p) p.kept = true; return p; }
export function clearBoard() { board.length = 0; }
/* view: [x0, y0, x1, y1], the world on screen (game.js); an effect wholly outside it goes on in time but makes no
   pictures (Dec 21, speed: zoomed in, most of the board is off screen) */
/* Dec 21, a soft cap: the frame time, smoothed. Only while frames run slow (under ~40 a second) the small common effects
   (use.many, not the kept ones) change their pictures half as often and every other new one is left out; the rest of the
   time nothing is trimmed. */
let lastT = 0, frameMs = 16, skip = 0;
export const busy = () => frameMs > 25;
export function tickBoard(dt, view = null) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (lastT) frameMs += (Math.min(100, now - lastT) - frameMs) * 0.1;
  lastT = now;
  sweepShots();
  if (jobs.length) runJobs();
  let j = 0;
  for (const p of board) {
    if (p.rides && !p.rides.dead) { p.x = p.rides.x; p.y = p.rides.y; }   /* an ailment rides on its enemy (where it died, once dead) */
    p.off = !!view && (() => { const k = p.k || 1, m = 40; return p.x + (p.w - p.ox) * k < view[0] - m || p.x - p.ox * k > view[2] + m || p.y - p.lift + (p.h - p.oy) * k < view[1] - m || p.y - p.lift - p.oy * k > view[3] + m; })();
    if (p.startIn > 0 && (p.startIn -= dt) > 0) { board[j++] = p; continue; }   /* waiting its turn */
    if (step(p, dt)) board[j++] = p;
  }
  board.length = j;
}
/* Draws the board's effects of one layer; at(ctx, x, y, fn) places a picture at a spot on the board (sprites.js), lying on
   the ground; standing up (unsquash) unless the use is flat (a tile's glow). */
/* layer 'stand': things that stand on the board (a use's foot: how far below its spot it touches the ground, world px), drawn
   among the heroes and enemies, front to back: render.js asks which there are (standing) and draws each in its turn (only). */
export const standing = () => board.filter(p => p.use.layer === 'stand' && p.c2 && p.rows);
export function drawBoard(ctx, layer, at, unsquash, only = null) {
  for (const p of only ? [only] : board) {
    if ((p.use.layer || 'over') !== layer || !p.c2 || !p.rows) continue;
    const up = p.use.flat ? 1 : unsquash();
    at(ctx, p.x, p.y, () => {
      ctx.save(); ctx.translate(p.x, p.y - p.lift * up); ctx.scale(1, up);
      const k = snapK(p.k);   /* whole pixels of the board (pixels.js) */
      const [a, b] = p.rows;
      if (p.show) ctx.drawImage(p.show.cv, 0, 0, p.w, b - a, -p.ox * k, (a - p.oy) * k, p.w * k, (b - a) * k);   /* a kept picture */
      else ctx.drawImage(p.cv, 0, a, p.w, b - a, -p.ox * k, (a - p.oy) * k, p.w * k, (b - a) * k);
      ctx.restore();
    });
  }
}

/* ---- the zone's weather, over the land ---- */
let sky = null;
export function setWeather(zone, mapEffect) {
  const use = calm() ? null : WEATHER.map[mapEffect] || WEATHER.zone[zone] || null;
  if (sky && sky.use === use) return;
  sky = use ? make(use, 0, 0) : null;
}
/* In the world (Dec 12: the light belongs to the land, so it pans and zooms with it): centred on (x, y), k world px an
   effect px, its edges fading out so a zoomed-out view never shows where it ends. */
const FADE = 28;   /* effect px */
let soft = null;
function softEdges(w, h) {
  if (soft && soft.w === w && soft.h === h) return soft;
  const mk = () => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const mask = mk(), out = mk(), m = mask.getContext('2d'), img = m.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(1, Math.min(x + 0.5, w - x - 0.5, y + 0.5, h - y - 0.5) / FADE);
    img.data[(y * w + x) * 4 + 3] = Math.round(255 * e * e * (3 - 2 * e));
  }
  m.putImageData(img, 0, 0);
  return (soft = { w, h, mask, out, o: out.getContext('2d') });
}
export function drawWeather(ctx, dt, x, y, k) {
  if (!sky) return;
  step(sky, dt);
  if (!sky.c2) return;
  const s = softEdges(sky.w, sky.h);
  s.o.globalCompositeOperation = 'copy'; s.o.drawImage(sky.cv, 0, 0);
  s.o.globalCompositeOperation = 'destination-in'; s.o.drawImage(s.mask, 0, 0);
  ctx.save(); ctx.globalAlpha = sky.use.alpha ?? 1; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.out, x - sky.w * k / 2, y - sky.h * k / 2, sky.w * k, sky.h * k);
  ctx.restore();
}

/* ---- over the menus: the #pfx canvas, fixed over the whole window, drawn only while something plays ---- */
const menu = [];
let layerCv = null, raf = 0, last = 0;
function menuLayer() {
  if (layerCv || typeof document === 'undefined' || !document.body || !document.body.appendChild) return layerCv;
  layerCv = document.createElement('canvas'); layerCv.id = 'pfx';
  Object.assign(layerCv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '9999', imageRendering: 'pixelated' });
  document.body.appendChild(layerCv);
  return layerCv;
}
/* Plays use at (x, y) in the window (CSS px), e.g. the middle of a button. Give the result a follow() returning [x, y] (or
   null) to keep it on something that moves. */
export const menuK = key => (SIZE[(USES[key] || {}).size] || 1) * 2.5;   /* window px per effect px */
export function playMenu(key, x, y, opts = {}) {
  const use = USES[key], cv = use && !calm() && menuLayer();
  if (!cv) return null;
  const p = add(menu, make(use, x, y, { k: menuK(key) }, opts));
  if (p && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  return p;
}
/* The same at a share of the window (0 to 1 across, 0 to 1 down). */
export const playMenuAt = (key, fx, fy) => (typeof innerWidth === 'undefined' ? null : playMenu(key, innerWidth * fx, innerHeight * fy));
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000), cv = layerCv, dpr = window.devicePixelRatio || 1;
  last = now;
  if (cv.width !== Math.round(innerWidth * dpr)) { cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
  let j = 0;
  for (const p of menu) {
    if (p.follow) { const at = p.follow(); if (at) { p.x = at[0]; p.y = at[1]; } }   /* stays on a moving thing (a card still flying in) */
    if (step(p, dt)) { menu[j++] = p; if (p.c2) ctx.drawImage(p.cv, p.x - p.ox * p.k, p.y - p.oy * p.k, p.w * p.k, p.h * p.k); }
  }
  menu.length = j;
  raf = menu.length ? requestAnimationFrame(frame) : 0;
  if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
}
