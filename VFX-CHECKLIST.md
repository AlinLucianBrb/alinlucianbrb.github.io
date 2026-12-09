# Effects checklist (Dec 9, v0.112.0)

Every effect in a match and on the screens around it, what makes it happen and what you should see. "Calm effects" in the options turns off the ones marked *(calm: off)*.

**Checked by me:** `tools/vfx-audit.mjs` played every base hero and all 27 forms in real matches (enemies with 20x life so each hero attacks, ultimates filled every 2 s).
- No drawing errors and no missing pictures in any of the 12 matches.
- Every hero dealt damage in its own type, and that type's spray showed.

The moments marked *(demo)* happen too rarely to come up in those matches. I set them off with the game's own commands, recorded them and looked at the pictures.

## Every hit and kill
- [ ] **Hit flash**: the enemy flashes white for a moment when a hit lands (not from damage over time). *(calm: off)*
- [ ] **Hit spray by damage type** *(calm: off)*:
  - physical: pale glints
  - fire: small flames
  - cold: ice shards that fall
  - toxic: green bubbles
  - lightning: violet sparks
  - holy: gold glints
  - shadow: purple puffs
  - arcane: pink glints
- [ ] **Blocked hit**: when armour or a resistance stops half the hit or more, you get a dull grey clink (one glint, two sparks) instead of the coloured spray. Easiest to see on brutes hit by physical heroes. *(calm: off)*
- [ ] **Impact picture** on the enemy's body, in the hero's colour (physical, arcane, nature, holy, shadow, lightning).
- [ ] **Critical hit**: a burst of hot streaks on the enemy.
- [ ] **Spirit death**: the enemy's last frame rises in the colour of the blow that killed it, with a ring and that type's spray. Bosses also shake the screen. *(calm: off)*
- [ ] **Kill coin**: a coin pops off the enemy, then flies over the Shop panel into your gold; the gold number bumps. *(calm: off)*
- [ ] **Projectile trails**: a short fading line of pixels behind each shot, in its damage type's colour. Longest when the enemy is far away. *(calm: off)*

## Ailments on enemies *(calm: off)*
- [ ] Burn / Wildfire: flames rising
- [ ] Poison: green bubbles; Corruption: violet bubbles
- [ ] Bleed: red drops; Oiled: brown drops
- [ ] Chill: pale blue glints falling; Frostbite: ice shards
- [ ] Shock: yellow sparks
- [ ] Hex: purple puffs; Doom: dark puffs
- [ ] Verdict / Purge: gold / white glints
- [ ] Freeze: the enemy turns icy blue
- [ ] Stun: three stars going round the enemy's head
- [ ] The small ailment icons over the enemy's life bar

## Heroes
- [ ] **Placed or moved**: dust and a small ring where the hero lands. *(calm: off)*
- [ ] **Stunned by an enemy**: three stars going round the hero's head.
- [ ] **Ultimate**: two rings run out over the ground, glints spring up, a small shake (plus the ultimate's own effect, below). *(calm: off)*
- [ ] **Level up**: a thin gold column and ring. *(calm: off)*
- [ ] **Evolve**: a tall column and two rings in the form's colour, a shake. *(calm: off)*

## Each hero's own effects (attack, ultimate, what it leaves on the ground)
- [ ] **Warrior** and his three forms: the hand-timed slash; Berserker's double swing and bleed drops; Commander's launch; Sentinel's barricade (a barrier across the road).
- [ ] **Ranger**:
  - arrows (gold for the evolved Ranger, green for the Poacher)
  - the evolved Ranger's ricochet ultimate
  - Boomerang's boomerang
  - the Poacher's traps snapping shut (steel glints)
- [ ] **Mage**:
  - arcane orb
  - Fire Mage: fireball and explosion (rocks thrown out, a small shake)
  - Cold Mage: ice
  - Lightning Mage: bolts and the storm cloud
- [ ] **Rogue**:
  - Assassin's slashes
  - Toxicologist's daggers and poison pool
  - Alchemist's fire and poison flasks and the oil slick
- [ ] **Druid**:
  - seeds and thorns
  - Animalic's wolf
  - Naturist's spikes
  - Lunar's moonfall and moon burst
- [ ] **Priest**:
  - holy orbs and beams
  - Archangel's lance
  - Incantation's aura and Crescendo
  - Gospel's psalm
  - Judgement
  - Sanctuary *(demo)*: the first enemy reaching the gate is sent back, a column of light where it was and a ring at the entrance
- [ ] **Warlock**:
  - shadow orb and drain beam
  - Occult's aura and Doom
  - Summoner's imps and demon gate
  - Infernalist's hellfire and meteor
- [ ] **Paladin**:
  - Heretic's Heresy: every hero flares red, orange when paid in life
  - Inquisitor's verdict and purge
  - Crusader's pin against a wall: a heavy glint, dust, a jolt
- [ ] **Shaman**:
  - lightning chains
  - Witch Doctor's darts
  - Totemist's totems
  - Earthcaller's fissure and Tectonic (a brown ring, rocks thrown up, a shake)
- [ ] **Auras**: a soft disc with a dashed ring, a ripple on each pulse.

## Enemies *(calm: off)*
- [ ] **Boss arrives**: the ground cracks in a dark red ring, dust, a shake.
- [ ] **Execute**: a red and white blade slash across the enemy.
- [ ] **Regenerator healing**: small green glints while it heals.
- [ ] **Summoned bosses** (from the shop, act 3 on) *(demo)*:
  - Splitter: at half life, a violet ring, shards and a puff on each half.
  - Warded: every few seconds, a ring and glints closing in, in the colour of the type it now resists; then a ring at its feet in that colour.
  - Thief: coins drop into it, a red "-N" next to your gold, which shakes red.
  - Blinker: a lavender puff and ring where it leaves and where it lands (at 75%, 50% and 25% life).
  - Charger: glows redder and gives off red steam as it loses life.
- [ ] **Summoner calls minions** *(demo)*: a violet ring at its feet, a puff where each minion appears. When the last minion dies, its violet shield bursts into shards.

## Waves, lives and the end
- [ ] **Wave banners**:
  - "Wave N" when a wave starts
  - "Final wave" (big, red-orange) on the last one
  - "Cursed wave" (violet) after the gamble cursed it *(demo)*; that wave's enemies glow violet and give off violet wisps
  - "Wave N cleared"
- [ ] **Lost life**: the screen's edge flashes red and the lives number shakes. *(calm: off)*
- [ ] **Few lives**: the lives number pulses red at 3 or fewer.
- [ ] **Second Chance** *(demo, needs the talent)*: the lives number flashes pale gold and a "Second Chance" banner shows.
- [ ] **Win**: a column of light and glints on every hero, then the result screen fades in. *(calm: off)*
- [ ] **Loss**: the board turns grey, then the result screen fades in. *(calm: off)*

## Shop and rewards
- [ ] **Gamble** *(demo)*: the burst comes out of the result box under the top bar.
  - Jackpot: sparkles, then coins fly into the gold.
  - A relic: gold sparkles all round the box (two relics: more, with white).
  - Nothing: grey puffs; Cursed: violet puffs.
- [ ] **Boss prize** *(demo)*: a gold ring, a short column, 16 coins that fly to the gold and a "Boss prize +N gold" banner.
- [ ] **Shop tile** *(act 3 on)*: put down, it lands with a ring, dust and glints in its colour; each upgrade sends up a column of light, bigger at each level. *(calm: off)*
- [ ] **Boon chosen** (after a wave) or **map effect** (Endless): a "Boon: …" banner in its colour, glints on every hero, its chip in the top bar flashes. *(calm: off)*
- [ ] **Relic choice opens**: a chest in the middle shakes and bursts open in the colour of the best offer, and the cards fly out of it. A reroll pops the new cards in place. *(calm: off)*
- [ ] **Relic taken** (bought, or won at the gamble): a ring and glints on your heroes in the relic's rarity colour.
- [ ] **Wave's pay**: "+N" rises next to your gold when a wave is cleared (wave gold plus interest).
- [ ] **Legendary relic** *(demo)*: a tall orange-gold column and a ring on each of your heroes, a small shake.

## The result screen
- [ ] **Loot chest** (win or loss with items or Rough Stone): the chest wobbles, stretches up, slams down and opens. A column of light, a ring and glints come out in the colour of the best item, then the items pop out one by one. Click the chest to skip. *(calm: simply open)*
- [ ] **Level up**: a gold "Level N!" springs up under the title with glints. *(calm: no animation)*
- [ ] **Hoard reroll** (needs the talent): the item flips while it rerolls, then comes back in a puff and glints in its new colour; a column of light when it got better.
- [ ] **New act** (the screen after the win that opens an act): the picture flashes in, a ring and glints in the zone's colour, the title springs up, then each unlock pops in.
- [ ] **Title**: "Level cleared!" bounces in and bursts into glints; a lost match's title drops in. *(calm: off)*

## Outside the match *(calm: off)*
- [ ] **Crafting, 5 → 1**: glints fly from the material into the next one, which flashes.
- [ ] **Crafting an item**: sparks off the forge, glints fly to the new item on the right, a column of light and a flash in its rarity's colour.
- [ ] **Gems**: a new gem sparkles; Combine sends glints from the three gems into the new one; putting a gem into a socket (hero page) sparkles on the socket.
- [ ] **Talents**: the taken talents light up one after another in the track's colour; filling a track sends up a column of light.
- [ ] **Achievement claimed**: a gold burst and coins thrown up from the Claim button (violet glints too when it gives a title).
- [ ] **Evolution path chosen** (Heroes, Evolutions): a column of light, a ring and glints on the form's picture.
- [ ] **Putting an item on** (hero page): the slot flashes with glints in the item's colour and the hero hops.
- [ ] **Respec** (talents): glints fly from every talent back to the points counter, which flashes.
- [ ] **Wearing a title** (achievements, top right): the title glints.
- [ ] **Co-op lobby**: a player who joins gets a puff and glints in their colour on their slot.
- [ ] **Level map**: the first time you see a newly opened level, its flag drops in after the zoom and lands with a ring, dust and glints.
- [ ] **Sell**: coins thrown up from the item. **Disenchant**: the item breaks into shards in its rarity's colour.

## Not checked
- **Socketing a gem** was not recorded (the code is the same as a new gem's sparkle).
- **Co-op:** I did not test effects with two players (on the second player's screen).
