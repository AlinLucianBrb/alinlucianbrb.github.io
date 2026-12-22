# Every effect in the game, and how each should look (Dec 21, overnight)

Every effect the game plays: the 229 match effects in `js/game/pixelfx.js` USES, the screens' effects (`ui-fx.js`,
`result-fx.js`), and the page's CSS animations. For each: its key, what it is now (from its code), and the ideal version
measured against `EFFECTS-STYLE.md` (his top picks and good picks). Written from the code, not from watching each one,
so every "ideal" is a proposal for him to approve in the studio, one at a time.

**Legend**
- **KEEP**: a favourite or good pick, the bar the rest is measured against. Don't touch unless he names it.
- **P1**: far from the style: a piece in the wrong plane, no focal point, or a bare ring. Fix first.
- **P2**: works, but is missing a layer, life or weight.
- **P3**: polish only.
- Planes: **flat** (on the ground), **up** (like the heroes and the enemies), **fluid** (flows between targets, like
  Soul drain).
- Refs: **SD** Soul drain, **IC** Incantation circle, **HN** Holy nova, **OC** Occult (aura, Hex, Doom), **DG** Demon
  gate, **TB** totem breath, **LC** lightning circle (surge); good picks **LU** Lunar, **IN** Infernalist, **RA** Ranger,
  **SH** base Shaman (Tornado).

The general direction, from his picks:
- Every hero gets one symbol of their own, repeated in the shot, the hit, the mark and the ultimate.
- Every ultimate gets a focal point, a reach that is visible and flat on the ground, and an ending that builds up.
- Every living thing (smoke, auras, streams, fire) breathes, bends, grows and shrinks.
- Every quick thing (slash, arrow, bolt) stays sharp.

---

## 1. Heroes

### Warrior family (Warrior, Sentinel, Commander, Berserker)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| slash | the Warrior's sword arc | up. Keep the library slash's tilted oval; add a white-hot edge that cools down 3 flat steel-blue shades, a trail that thins along an arc. | P2 |
| sweep | over the enemies | up. One arc per swing, sharp, no lingering; sparks fly in the swing's direction. | P3 |
| swordCut | the cut on each enemy hit | up. A short bright gash that closes, white for 2 frames then steel; the enemy's white flash and knock (juice). | P3 |
| slamGather, slamBack, slamFront | Ground slam (he approved v0.177) | KEEP. Check that the floor cracks (back) are flat and the rocks (front) are up. | KEEP |
| quake | Tectonic, Ground slam's quake | flat. One molten rift along the floor (the library's Quake), rocks thrown up on arcs. | P2 |
| boulderHit, boulderCrack | the Sentinel's hit: floor breaking | crack flat (back), chips up. Gold light in the cracks (his colour), like LC's crisp edge. | P2 |
| stonePillar, pillarLand, pillarCrumble | Barricade (Earth spike) | up. Pillar KEEP (library Earth spike). Landing: a flat dust ring + cracks, not a bare ring. | P2 |
| plantBack, plantFront | Sentinel's sword into the ground, a gold seam | seam flat, sword up. Seam should pulse like IC's rim while he holds. | P2 |
| rallyGust, rallyGround, rallyBanner, rallyEnergy | Commander's Rally, remade Dec 22 (v0.191.3): the war banner drops, a gust to his reach, light in each hero, sparks while it lasts | gust and cracks flat, banner up. Rough approved; redrawn on Dec 23; the gust carries the energy as a glowing blue front (his pick of 3). Approved Dec 23. | DONE |
| ultReach | wave out to the reach (Frenzy, roots, Enrage, Moonfall) | flat. Today it is a plain hoop: replace with each hero's own rim (symbols riding it like IC's plus signs, a lit floor inside). | P1 |
| frenzyBack, frenzyFront, frenzyFace, ragePuff, rageAura | Berserker's roar, steam, eyes | pool flat, roar up, steam **living** (breathes). The aura: a flat ring of red heat at his feet, not a halo. | P2 |
| swordShot, ghostLaunch, ghostShatter | Commander's thrown sword | up. Sharp ghost blade, a thin fading trail; shatter into 3-shade shards that fall on arcs. | P3 |

### Hunter family (Hunter, Ranger, Boomerang, Poacher)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| arrowShot, windHit | arrow, wind where it lands | up. Keep it quick and sharp; the wind puff curls (arcs). | P3 |
| pierceShot, galeRing | Piercing shot and the rings it leaves | arrow up; the rings along its lane are flat and ride the ground. | P2 |
| windRing, windPush | Ranger's Ricochet ring | KEEP (good pick RA). | KEEP |
| loose | arrows loosed for the ultimates | up, on arcs. | P3 |
| orbitWind, throwOrbit, boomerangShot, windSpin | Boomerang's spinning blade | the air ring round him flat; the blade up and spinning with squash on each turn. | P2 |
| windBurst | Marksman's ultimate through each enemy | up, sharp. | P3 |
| toxicBurst, poisonPool, poisonBlast | Poacher's traps | pool flat and **living** (bubbles swell and pop, edge breathes, like DG's circle); blast up from the pool. | P2 |

### Rogue family (Rogue, Assassin, Toxicologist, Alchemist)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| daggerShot, knifeShot, fanReach, flick | knives, Fan of knives' ground | knives up and sharp. The reach is flat, lit inside with a crisp edge (LC). | P2 |
| scar | the wound left open | up on the body, closes over 0.4 s. | P3 |
| dash, shadeRise, shadesReturn | Assassin's streak, clones' violet fire, return | streak sharp; the clones' return **fluid** like SD (shadows bend back into her and she swells with each). | P1 |
| poisonHit | Toxicologist's knife lands | up; a green splash on arcs. | P3 |
| flaskShot, flaskHit | bottles, smash | up, the bottle spins on an arc, squash on the smash. | P3 |
| toxicCloud | gas over the pool | **living**: swells, drifts, thins (SD's breathing). Lies low over the flat pool. | P2 |
| oilPool, oilBlast | Alchemist's slick and fire | pool flat (glossy 3 shades + a crisp rim). The fire: flat flames along the ground first (like the flat fire ring), then upright tongues over it. | P2 |

### Mage family (Mage, Fire, Cold, Lightning, Fusion)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| shardShot, shardHit, fusionShot, fusionHit, orbShot | Mage's bolts | up. One symbol per element twisting together; hits sharp. | P3 |
| fireShot, fireHit, iceShot, iceHit, zapShot, splashHit | element shots and hits | up. | P3 |
| tripleMark, iceCrust | marks left on enemies | up on the body. He disliked ice crusts on enemies (Totemist): make it a quick rime, like TOTEM_RIME. | P2 |
| fireRing | Fire Mage's explosion to its reach | flat ring, built like the flat fire ring/LC (one band, flat flames out, a warm tint, a crisp rim). | P1 |
| fireWave, pyre, infernoWrap | Inferno: streams, wave, flames on each | streams **fluid** (SD); flames on enemies up and **living**. | P2 |
| frostNova, rime, blizzard | Blizzard over the map | flat frost spreading like TB (3 flat shades, ice bits inside, a dotted rim); the gusts up. | P1 |
| fuse, fusionMark, fusionBlast, orb | Fusion orb forming, mark, blast | mark flat (crisp rim, a lit floor); blast with weight (hold, shake, flat scorch). | P2 |
| stormZone, and its bolts from the sky | the Storm, the Lightning Mage's ultimate | KEEP (top pick since Dec 22, its ring of clouds removed). | KEEP |
| crackle, beam | lightning | sharp and quick. | P2 |

### Priest family (Priest, Incantation, Archangel, Gospel)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| holyMote, holyFlash | Priest's mote, the flash | KEEP. | KEEP |
| holyNova | Priest's ultimate | KEEP (top pick HN). | KEEP |
| holyAura, auraWrap | Incantation's circle | KEEP (top pick IC). | KEEP |
| holyArrow, holyRise, lanceShot, lightStuck, songMark | Archangel | up; feathers on arcs. | P3 |
| hymnGift | Gospel's energy to a hero | notes on arcs, **fluid** path like SD (bends, grows as it nears). | P2 |
| convert, spiritLight | Conversion | up; keep. | P3 |
| holySword, judgement | Judgement | sword up; its reach flat with IC's rim and plus signs riding it. | P2 |

### Warlock family (Warlock, Occult, Summoner, Infernalist)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| darkShot, darkHit, corruption | Warlock's bolt, Corruption | KEEP. | KEEP |
| soulDrain | Soul drain | KEEP (top pick SD). | KEEP |
| darkAura, darkWrap, doomBomb, doomBlast, doomWave | Occult | KEEP (top pick OC). | KEEP |
| impShot, impHit, summonGround, summonBurst, summon | Summoner, Demon gate | KEEP (top pick DG). | KEEP |
| meteorShot, infernalShot, fireCrater, meteorBlast, hellGround, impactMark | Infernalist | KEEP (good pick IN). | KEEP |

### Paladin family (Paladin, Heretic, Inquisitor, Crusader)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| sunBrand | left on whoever they hit | up; the sun symbol, held, then wanes like the Lunar's moon mark. | P3 |
| seams, holyGround, holyBurn | Consecration: hammer, holy fire, ground | ground flat, IC-like (a lit floor, a rim with sun symbols riding it, a pulse). Burn ticks up. | P2 |
| heresy, blackFire | Heretic | the red streams to each hero **fluid** (SD); black fire on each hero up and **living**. | P2 |
| purgeWindow, purgeLight, purgeMace | Inquisitor | **done** (v0.191.2, practice round 1): the church window that fills as each enemy is stripped. | done |
| seals, purgeMist, sentence | Inquisitor | mist **living**, low over a flat reach; seals up over the head. | P2 |
| holySpear, spearFade, flameSpear, spearBlast, spearWave, spearStuck, skid, wallSlam | Crusader | spear up, sharp; the wave flat (LC); skid marks flat. | P2 |

### Druid family (Druid, Naturist, Animalic, Lunar)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| leafShot, leafHit, vineWrap | Druid's leaf | leaf up on arcs; vines **living** (they wind, swell, snap). | P3 |
| rootRun, rootSnare, spikes | roots racing, Grasping roots | roots flat while they race (like the fire ring's uneven front), up as they grip. | P2 |
| bramblePatch, thornStab, thornErupt | Naturist's patch | patch flat with a crisp rim and a lit floor; thorns up. | P2 |
| jaws, rageRing, rageSpatter, rageMote | Animalic's wolf | ring flat with amber symbols riding it (no bare ring). | P1 |
| stream | the staff's stream (all ults) | **fluid** like SD: bend, swell and thin as it flies; it is the same for every hero, give each its own symbol riding it. | P1 |
| moonBeam, moonMark, moonShot, moonCrater, moonburst | Lunar | KEEP (good pick LU). | KEEP |

### Shaman family (Shaman, Witch Doctor, Totemist, Earthcaller)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| tornado, tornadoGround | Shaman's Tornado | KEEP (good pick SH). | KEEP |
| chainBolt, jolt | lightning totem's attack | KEEP. | KEEP |
| surgeGround, surgeBurst (storm) | lightning circle | KEEP (top pick LC). | KEEP |
| totemBreath | frost ultimate | KEEP (top pick TB). | KEEP |
| surgeGround, surgeBurst (flame) | fire ring | flat; done tonight, needs his look. | P3 |
| fireJet, frostJet, totemScorch, totemRime | totems' attacks | fire jet KEEP; frost jet copies it. | KEEP |
| totemNova, frostBreath | cold totem's attack | flat like TB, smaller. | P2 |
| totemPlant | a totem planted | up; a flat dust ring + cracks. | P3 |
| dartShot, hexSkull, voodooLink, swarmShot, foulTrail, flyBite | Witch Doctor | the link between enemies **fluid** (SD-like); flies **living** (swarm swells and thins). | P1 |
| fissureCrack, fissureBurst, upheavalGround, upheavalBurst, stoneHit, stoneGrip | Earthcaller | cracks flat, rocks up. | P2 |

## 2. Enemies (what plays on them)
| Key | Now | Ideal | Pri |
|---|---|---|---|
| hit, physHit | a hit's spray by damage type | up; white flash, sparks in the hit's direction, a knock (juice: done). | P3 |
| crit | hit-stop, a star cracks open | up, 2x (done). | P3 |
| burn, shock, chill, freeze, thaw, poison | ailments | up on the body and **living** (flames lick, poison bubbles, frost creeps), quick like JOLT. | P2 |
| spirit | a death: sinks, its spirit rises | up; the spirit **fluid**, curling as it rises. | P2 |
| execute | a finishing blow | up, sharp, a short hold. | P3 |
| bossArrive | the ground darkens, a stomp | darkening flat with a crisp rim (OC-like), the stomp with weight (shake, dust). | P2 |
| split | a crack, it tears | up. | P3 |
| ward, shieldBreak | specks sucked in, shatter | up; shatter into 3-shade shards on arcs. | P3 |
| blink | crouch, streak, land | up. | P3 |
| sanctuary | sent back to the start | up; a **fluid** streak back along the path. | P2 |
| gateFlare | an enemy got through | flat flare at the gate + up flames. | P3 |
| prize | a boss's prize pops | follows the loot order (wobble, stretch, slam, light, shockwave, particles). | P3 |

## 3. Match moments and the board
| Key | Now | Ideal | Pri |
|---|---|---|---|
| ultCast, ultCastBack | every ultimate's column and light | up. A gather (anticipation) into the hero's focal point, his own symbol. | P2 |
| ultimate, ultReady | wings of light | up. | P3 |
| levelUp, evolve | gold arrows, a burst with the form's name | up; evolve with weight (hold, white, the form's symbol). | P2 |
| relic, legendary, legendPick | relic pop, legendary beam | the loot order. | P3 |
| buffMark, buffAura, presence | buffs, the form's presence | aura flat at the feet with a crisp rim (IC), marks up. | P2 |
| tile | a shop tile upgraded | flat glow with a crisp rim. | P3 |
| trap, orb | traps, Empower | flat. | P3 |
| portal, torch | the gate, torches (library) | KEEP. | KEEP |
| weather (zones 1-5), map storm, victory | weather, fireworks | up; KEEP. | KEEP |

## 4. Screens (ui-fx.js, result-fx.js) and the menu
| Where | Effects | Ideal | Pri |
|---|---|---|---|
| Crafting | forge (tap, tap, strike), spiral | anticipation taps, a slam with a hold, sparks on arcs. | P3 |
| Gems | clink | the two gems pulled together (arcs), a flash, a ring with the gem's colour. | P3 |
| Inventory | crumble (sold, disenchanted) | shards on arcs, dust that settles. | P3 |
| Talents | fill, and the 30 talent icons' own effects (overload, embers, thunder, permafrost, ...) | each talent's effect in the same 3-shade style; fill as a gather then a burst. | P2 |
| Achievements | claim (library confetti) | keep, with a light column first. | P3 |
| Result screen | loot chest, relic chest (loot order) | KEEP (follows his 6-step order). | KEEP |
| Page CSS (index.html, 40 animations) | evorise, chestSlam, lootPop, waveBanner, goldPop, livesHurt, ... | all already use squash and holds; check each for the 5 Disney rules and the timing. | P3 |
| Menu scene, level select | fire, torches, flag drop, the Endless portal | KEEP. | KEEP |

---

## Order of work (overnight, then with him)
1. **P1, the planes and the bare rings**: ultReach (a hoop), stream (shared by every hero), shadesReturn,
   fireRing, frostNova/Blizzard, rageRing, the Witch Doctor's link and flies.
2. **P2** family by family, starting with the weakest (Rogue, Druid, Paladin).
3. **P3** polish.
Every change checked alone in the studio next to its reference, one at a time, with his say before the next family.
