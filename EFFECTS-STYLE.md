# The effects Alin likes, and the style to copy (Dec 21)

A list of every effect he has called good, what they have in common, and a checklist for bringing every other effect
up to them. Taken from his words (design docs, calls) and from reading their code. Use it before changing any effect.
The numbers behind them (sizes, speeds, timing, how full a circle is) are in `EFFECTS-RECIPES.md` (Dec 22).

## 1. The list

**Named again on the call (Dec 21), his own top picks:**
- the Incantation's circle, its basic aura (`HOLY_AURA`);
- the Priest's ultimate, Holy nova (`HOLY_NOVA`): "really good";
- the Warlock's ultimate, Soul drain (`DRAIN_FX`);
- the Occult's basic attack, its dark aura and Hex wrap (`DARK_AURA`, `DARK_WRAP`), and its ultimate, Doom's living bomb
  and blast (`BOMB`, `BOMB_BLAST`).
- the Summoner's ultimate, Demon gate (`SUMMON`): the circle burning into the ground with its runes, the ground cracking
  and bursting, rubble, dust and embers as the demon climbs out.
- the Totemist's cold attack made today (`TOTEM_BREATH`, the frost ultimate): flat on the ground, 3 flat shades with a
  crisp dotted rim, a white core in the middle, many small ice pieces inside filling out to the reach;
- the Totemist's lightning circle (`SURGE` 'storm', the lightning surge): one bright edge band running out flat on the
  ground, jagged cracks from the totem, a yellow tint inside, a crisp dotted rim held at the reach.
- the Lightning Mage's ultimate, the Storm (`STORM_ZONE`, `fx/tempest.js`), added Dec 22 once its ring of clouds was
  removed: rain falling only inside the circle, wind curling round it, a solid flat band of light with lightning running
  round the edge, bolts from the sky.
- the Commander's ultimate, Rally (`RALLY_BANNER`, `fx/rally-banner.js`), approved Dec 23: a banner of blue light drops from the sky
  and breaks the floor, a round gust with a glowing front runs to the reach, each ally lights up from feet to head as it hits him,
  comets feed him while it lasts, and it burns away from the top down. One light for every piece, each step causing the next.
(The fire ring was taken off the top picks: an improvement, not a favourite.)

What these share: a circle on the ground that is alive (it turns, runes or plus signs ride it, a ripple on each
pulse), a soft lit floor inside a crisp rim, things that build up over time (the bomb grows and beats faster, Crescendo
streams light out, the nova holds at its reach), and one clear focal point.

| Effect | Where | What he said |
|---|---|---|
| Warlock: Soul drain (ultimate) | `fx/umbra.js` DRAIN_FX | "on a whole another level as complexity" (Dec 20); the bar for every ultimate |
| Warlock: dark shot, Corruption | `fx/umbra.js` DARK_SHOT, CORRUPT | one of his five favourite heroes (Dec 19) |
| Occult: dark aura, Hex wrap, Doom bomb | `fx/umbra.js` DARK_AURA, DARK_WRAP, BOMB, BOMB_BLAST | favourite; named again Dec 21 |
| Summoner: imps' darts, Demon gate | `fx/umbra.js` RED_SHOT, SUMMON | favourite |
| Priest: holy mote, flash, Holy nova | `fx/holy.js` | favourite |
| Incantation: holy aura, aura wrap | `fx/holy.js` HOLY_AURA, AURA_WRAP | favourite |
| Lunar Druid: moon, crater, moon mark | `fx/moonbeam.js`, `druids.js` | "on point, they express the class fantasy and they look good" (Dec 13); confirmed Dec 21 |
| Infernalist: meteor, crater | `fx/pyre.js`, `game/infernal-meteor` | same (Dec 13); confirmed Dec 21 |
| Ranger: gold arrow, ricochet ring (ultimate) | `fx/gust.js`, `fx/hunters-ult.js` | "a strong pick" (Dec 21 call) |
| Shaman (base form): his attack and the Tornado | `fx/storms.js`, `fx/tempest.js` | on the list (Dec 21 call) |
| Totemist: lightning totem attack | `fx/storms.js` CHAIN_BOLT, JOLT | likes it (Dec 21) |
| Totemist: lightning surge | `fx/totems.js` SURGE 'storm' | "lightning looks amazing"; "why does the Surge look so much better" (Dec 21) |
| Totemist: fire jet | `fx/totems.js` FIRE_JET | likes it (Dec 21) |
| Totemist: totem breath (frost ultimate) | `fx/totems.js` TOTEM_BREATH | "I like the idea how we made it"; better once flat like the lightning (Dec 21) |
| Fire surge (flat fire ring) | `fx/totems.js` SURGE 'flame' | "an improvement" once the flames lay flat (Dec 21) |
| Library references he approved | Frost breath, Snowflake burst, Torch/Campfire, Fire ring, Earth spike, Sword slash, Quake | chosen as the models to copy |

**What he turned down** (the other half of the lesson):
- Flat shapes with a few dots (Dec 11), and a hand-drawn rock pillar (Dec 15). Neither matched the library's look.
- Plain rings and hoops, and shared pieces recoloured for another hero (Dec 20).
- A giant magic sword for the Warrior. It looked rich, but it read as another class: "lost its character".
- Busy small dots inside a circle ("looks busy and low quality"); a "heart" campfire in the middle.
- The icy-ferns version of the breath: "missing all the great things".
- Flames standing up on a flat ring ("breaks the immersion"); the frost cloud's seven lines.
- Pale 1 px lines and slow fades. They dither into dots.

## 2. What the good ones share

**A. One idea that says who the hero is.** Soul drain *takes* souls into a black heart. The moon *falls*. The Priest's
light *rises*. Before the look, ask what the person physically does and what the ability's name says.

**B. One focal point that everything runs into or out of.** The heart over the Warlock's hands, the staff's head,
the totem, the point of impact. Streams, sparks and rings all start or end there.

**C. A strong silhouette made of 3 or 4 flat shades with hard edges.** Body dark, a strong coloured rim, a white core
(Void orb, the lightning band, the totem breath's three shades). No soft airbrush gradients. A crisp, dotted white/bright
line on the edge (the lightning surge's rim) is what makes it look finished.

**D. One strong colour per hero, with white for the hottest moment.** Everything starts white-hot and cools down its
colour ramp (about 100 library effects do this). Warm sparks against a cool body.

**E. Several layers moving at different speeds.** In Soul drain the stream, the wisps on it, the heart's beat and the
smoke all move at their own pace. One layer alone looks flat.

**F. Cause and effect you can follow.** The soul lands, then the heart gulps. The stream reaches the totem, then the
surge goes off. The shot is followed from hand to enemy, and something stays on the enemy after the hit.

**G. A visible reach.** The ultimate's full radius is lit or ringed before or as it hits. Dust and fire stop at the edge.

**H. Weight on the big moments.** A flash, a short hold (freeze-frame), a shake, debris and a crater for anything heavy.
Small things are quick, big things are slow and hold.

**I. IMPORTANT, needs serious attention: two planes, mixed only when it looks right, and a third kind.** Every piece of
an effect belongs to one of two planes and is drawn in it, or to the third kind below:
- *Flat on the ground* (lying in the board's plane, seen from above like the tiles): rings, circles, auras, reach marks,
  ground fire, frost clouds, cracks, craters, scorch and puddles. Examples: the lightning surge, the totem breath, the
  Incantation circle, the flat fire ring. Flames and spikes that belong to the ground lie flat too, pointing outward.
- *Standing up* (at the same angle as the heroes and the enemies, facing the camera): the heroes' and enemies' own
  effects (hits, wraps, marks on a body), shots in the air, totems, meteors, swords, pillars, rising smoke and motes.
A piece in the wrong plane breaks the picture: flames standing up on a flat ring looked wrong ("breaks the immersion",
Dec 21) until they were laid flat. Where an effect has both (a meteor landing on a crater, a demon climbing out of a
circle), split them: the ground part in `part: 'back'` on the ground layer, the upright part in front, each in its own
plane.
A mix can look good: the Shaman's ultimate (the Tornado) stands up like the heroes over a flat swirl on the ground, and
it works. The Lunar Druid's ultimate does the same and works too: the moon falls upright out of the sky onto its flat,
lit reach and crater. What reads well there (my reading): the upright piece is a whole object of its own (the funnel) standing ON
the flat part, as a hero stands on the board. What fails: a piece that is part of a flat shape but stands up (flames
along a flat ring's edge), or a flat shape that should stand (a hit drawn as a ground ring). So: mixing is allowed when
it looks right; check it in the studio next to the Tornado or the Lunar Druid's moon, and when in doubt keep to one plane.
*The third kind, fluid* (a category of its own, Dec 21): the Warlock's ultimate, Soul drain, belongs to neither plane
and looks good. Its streams of darkness flow from the enemies, over the board, up into the heart over his hands: they
bend through the air from ground level to body height, so they read as living matter moving in space, not as a drawing
on the floor or a flat card standing up. What makes it work (my reading): soft, flowing, curved shapes with no hard
outline tied to a plane; they connect things in both planes (enemy bodies standing, the heart above the hero); they
keep moving. Use it for things that travel between targets: streams, drains, links, souls.

**J. Alive, not stamped.** Shapes are redrawn every frame with noise (flame tongues lick, the rim crawls). Fronts are
uneven but end clean (the fire ring: many small tongues, closing into a circle). Things speed up as they travel.

**J+. Living, where it fits (his words, Dec 21).** Soul drain is "the best animation that we've done ever" because "it's
looking alive. It's a living thing. It moves. It bends. It gets smaller. It gets bigger." Its shapes never hold one form:
they breathe, bend, swell and shrink all the time, each part at its own pace. Use this for effects that ARE something
alive or flowing: streams, drains, souls, smoke, auras, curses, swarms, fire. Not for everything (he said it won't work
for every animation): crisp, fast things (a slash, an arrow, a lightning bolt, a crit flash) should stay sharp and quick,
and solid things (a sword, a rock, a totem) keep their shape.

**K. Built from the library's pieces.** Glow, `Lights`, `Particles` (motes, sparks, embers, smoke), `burn()`,
`flameBlade`, `band`, the `_lib.js` helpers. Keep the reference's shape and scale it about 2.4x for shapes and 2x for
detail.

**L. Disney's five rules**, always: a gather first, squash on impact, things trailing and settling after, timing by
weight, and movement on curves.

**M. Clean.** Nothing unrelated: no stray dust, no busy inside dots, no extra hearts. Fewer, bigger pieces.

## 3. Checklist for any effect
For building it. Before showing it, the shorter check in `EFFECTS-WORKFLOW.md`, section 2, also has to pass.

1. In one sentence: what does the hero physically do, and what does the name promise? (A)
   And what is seen happening to the enemy? Is it a chain of 5 or 6 steps that builds up? (Dec 22: `EFFECTS-RECIPES.md`, section 0.)
2. Which favourite or library effect is closest? Copy its shape and timing, then recolour. (K)
3. Where is the focal point? Does everything start or end there? (B)
4. Silhouette: 3 or 4 flat shades, a coloured rim, a white core, a crisp edge line? (C, D)
5. At least two layers moving at different speeds? (E)
6. Can you follow it from the hero to the enemy, and does something stay on the enemy? (F)
7. For an ultimate: is its reach visible, and does it land with weight and a hold? (G, H)
8. IMPORTANT: is every piece in the right plane, flat on the ground or upright like the heroes and enemies? Where
   both are mixed, does it look right, like the Tornado or the Lunar moon? Things flowing between targets may be fluid, like Soul
   drain. (I)
9. Alive: noise, licking, an uneven front that ends clean? If it is something living or flowing: does it breathe,
   bend, grow and shrink like Soul drain? (J, J+)
10. Anticipation, squash, follow-through, timing, arcs: name each in the summary. (L)
11. Remove anything that doesn't serve the idea. (M)
12. Compare it next to a favourite in the studio before showing it. Crits at 2x size with 2.5x particles.
13. Speed: a big effect that plays the same way each time is kept (`cache: true`, pixelfx.js), and never named after
    an ailment.

## 4. Suggested order for applying it everywhere

Check each family against the list side by side with Soul drain and the lightning surge. Fix the biggest gaps first:
1. pieces in the wrong plane, flat and upright mixed where it doesn't look right (I): the most important;
2. effects with no focal point (B);
3. soft or pale silhouettes (C).
One hero at a time, in the studio, with his say on each.
