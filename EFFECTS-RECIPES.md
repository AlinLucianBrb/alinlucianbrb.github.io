# Effect recipes, with numbers (Dec 22)

How Alin's top picks are built, measured. `EFFECTS-STYLE.md` says what he likes and why; this file says how
much, how fast and how many. Use it when building an effect, then measure the result and compare.

**Where the numbers come from.** `node tools/fx-measure.mjs picks` plays his 8 picks (10 effects: the Occult's aura, bomb
and blast are measured apart; its Hex wrap isn't measured) the way a match plays them; `library` does the same for all 232
pixelfx effects, and `game` for the game's own with their default settings (those that need live values show little). Timings and widths marked (code) are read from the effect itself. px are the effect's own pixels.

**What this can't tell.** Ten effects are a small sample, and a number that his picks share is a clue, not proof of why
he likes them. Whether the motion feels right is his call. What he says about an effect beats a number here.

## 0. Rules from the practice rounds (these come before every number below)

1. **Show what the ability does, to the ones it does it to, in the character's own world.** (Round 1.) Before drawing: what
   happens to the enemy, and who is doing it? Purge strips defenses, so the defenses must be seen, and seen coming off. The
   Inquisitor is a man of the church, so it happens by seals, chains, window light, a cross, not just by gold. A circle on
   the ground is only where it happens. (Soul drain: souls leave the enemies and fill the heart. Demon gate: a demon climbs out.)
2. **Compounding: a chain of steps, each caused by the one before, each louder.** (Round 1.) One good circle is one step and
   reads as plain. Count the steps before building; an ultimate needs about 5 or 6 (Demon gate: the circle burns round,
   runes light, the star draws, the ground cracks, it bursts, the demon climbs, its feet land). Something should add up:
   every enemy makes the next beat stronger, and it all ends in one last big moment.
3. **End at the peak.** (Round 1b.) The last big moment is the end: after it only what is falling settles. Both scenes stamped
   crosses on the enemies after the climax; "they overdo it with the crosses at the end, if they end just there it would be so
   much better". Stacking belongs before the peak. A symbol is said once (the window was already the church), and nothing new
   starts once everything has paid off.
4. **The recipes below are for the parts.** Section 1's nearly empty circle is right for the floor of an effect and is never the
   whole effect.

## 1. What sets his picks apart

| Measured | His picks | The library (middle half) | All the game's big round effects |
|---|---|---|---|
| Solid part of the circle | **3 to 9%** in 7 of 10 | 24 to 62% | half of them 31% or more |
| Seen from above (width / height) | 0.83 to 1 | one-shots 1 to 1.9 (seen from the side) | about 1 |
| Whitest moment | the first 4% of its life (4 of the 5 one-shots) | 4 to 43% | varies |
| Colours making up 85% of it | 3 in the one-shots, 3 to 7 in the loops, 12 in Demon gate | 3 to 7, loops 4 to 10 | 4 to 7 |
| Small loose bits (4 px or less) | 84 or more in 7 of 10 (many are the rim's own dots) | 0 to 16 | 1 to 35 |

**The biggest finding: the circle is nearly empty.** A bright, detailed edge, a faint tint on the floor, a few small bits
inside, and nothing else. The game has 44 different big round effects; only 12 are this open (13% solid or less), and 5 of
those 12 are ones he praised by name: Holy nova, the dark aura, the Storm, the Tornado and the Ranger's ring. The lightning
circle belongs with them (9%). This fits what he said about circles: small dots inside look "busy and low quality", and the
lines and the fire in the middle had to go. So: put the work into the edge, and leave the middle to the heroes and enemies standing in it.

The exceptions are 49% solid (Totem breath), a filled disc (Doom blast) and an object in the middle (Demon gate):
sections 3 and 4.

## 2. Recipe: the living circle
*Incantation circle, Holy nova, Occult aura, Lightning circle, the Storm, the reach under Soul drain and Doom's bomb.*

**The edge**, from outside in (code):
| Ring | Colour | Strength |
|---|---|---|
| the edge, 1 px | white or the lightest shade | 0.9 to 1 |
| the next 1 or 2 px | light shade | 0.6 to 0.8 |
| 1 or 2 px more | the hero's main colour | 0.3 to 0.7 |
| a soft glow round it, 7 to 18 px wide | main colour | 0.3 to 0.7 |

(The Occult's second pixel is its darkest shade instead: a dark line inside the bright one, so it reads as shadow.)

- Quiet circles (auras): 1 to 3 solid px. Loud ones (ultimates): 4 to 6 solid px. Measured: 1.5 Incantation, 3.8 Occult,
  4.9 Holy nova, 4.8 lightning, 5.7 Storm.
- **It crawls.** An aura's edge is 14 dashes, about 60% lit, sliding round at a fifth of a radian a second:
  `sin(angle * 14 - t * 3) > -0.3` is lit, the rest falls to a darker shade (never to nothing).
- **Something of the hero's rides it**: 8 plus signs (Incantation) or 8 runes (Occult), evenly spaced, turning once in
  about 18 s, each twinkling on its own beat; 16 rays pointing out (Holy nova); 6 bolts chasing round (Storm).

**The floor** inside: one flat tint. Light heroes 8 to 10%; lightning 12%, up to 32% at the flash; dark heroes 30 to 36%
(a dark effect has to darken the ground to be seen). The Storm has none: the rain does that job.

**The bits** inside: 1 to 4 per 1000 px², 1 or 2 px each, drifting up slowly (6 to 16 px a second) and gone in about a
second. More than that starts to look busy.

**The pulse** of an aura: one thin ring each time it touches the enemies, crossing in 0.35 s. It says what the aura does: light runs OUT and slows
(outCubic), darkness is drawn IN and speeds up (inCubic).

## 3. Recipe: the breath (a circle that is filled)
*Totem breath.* The one filled circle he put on top, so filling is allowed when the filling itself is the show:
- three flat shades with hard steps (see-through 38%, 55%, 75%), never a smooth fade;
- about half of it is open floor: big torn holes, so it reads as wind and not as a plate;
- it moves fast: a third of its outline is new every picture;
- the same crisp edge as section 2, here 2.4 px, and a white core in the middle;
- the bits are ice, 1 to 2 px, spread evenly out to the edge, each popping up as the front passes it.

## 4. Recipe: the event (one object in the middle)
*Doom's bomb and blast, Demon gate.*
- **It builds.** The bomb's radius grows from 6 to 18 px and its heartbeat goes from 1.1 to 4.7 beats a second. Each beat is a
  double thump (the second 0.22 of a beat later, at 60%). It shakes only in its last 30%, and its reach appears on the
  ground only when it is about 40% full.
- **It sucks in before it bursts**: the blast shrinks to a third in 0.07 s, then opens in 0.16 s.
- **It leaves something**: dark ground, smoke thinning out, chunks falling on arcs. Demon gate: 18 chunks, 34 bits of
  grit, 22 sparks, all in one instant, then only embers.
- **It is drawn in, not faded in**: Demon gate's rings burn round from the front to the back in 0.27 s with a white-hot
  tip and sparks at the burning point. Runes light up one after another.

## 5. Recipe: the living stream
*Soul drain* ("the best animation that we've done ever"). Per stream (code):
- **Bent, and swaying**: bowed to one side by up to 28% of its length (24 px at most), the bow breathing by a quarter,
  once in 2.1 s. Every stream has its own side, amount and beat.
- **Uneven width**: about 10 px across where it is torn off the enemy, 3 px at the hero, with a swelling running along it
  3.5 times a second. Dark inside, a bright outline of 1 to 2 px.
- **Four things moving at four speeds**: the sway (2.1 s), the swelling (0.29 s), 7 bright dashes (0.67 s a trip), the
  torn-off souls (0.6 s a trip, one every 0.22 s).
- **Everything speeds up toward the hero** (progress to the power 1.6 to 1.8). Nothing travels at an even pace.
- **It ends in a reaction**: the soul lands, the heart's radius jumps 2 px, it flashes, and settles in 0.2 s. The heart also
  grows from 4 to 7.5 px in radius over two seconds, so the drain visibly fills it.
- **It grows out and lets go**: out in 0.22 s, and when an enemy is released its tail runs in over 0.35 s.
- Numbers to aim for: about 40% of its surface and 16% of its outline change every picture (library loops: 25% and 10%).

## 6. Timing of a one-shot

| | Gather | Runs out | Holds at its reach | Fades | Whole |
|---|---|---|---|---|---|
| Lightning circle, Totem breath | 0.06 | 0.26 | 0.14 | 0.3 | 0.95 |
| Doom blast | 0.07 | 0.16 | 0.2 to 0.25 | 0.5 to 0.6 | 1.5 |
| Holy nova | 0.15 | its reach at 300 game px a second | 0.28 | 0.55 | up to 2.4 |
| Demon gate | 0.27 | 0.63 (the climb) | 0.35 | 0.8 | 2.3 |

- **Gather, run, hold, fade is very roughly 1 : 3 : 2 : 4** (each one bends it). The hold is what gives weight: without it the ring only passes by.
- It runs out fast and slows down (outCubic); only Holy nova keeps one speed, because it hits each enemy as the ring reaches it.
  Holy nova and Doom's blast overshoot their reach by 2.5 to 3 px and settle in 0.15 s.
- At the reach it gets LOUDER for the hold: Holy nova's edge doubles in thickness, its glow goes from 14 to 18 px, and 10
  sparkles run round it. Then it fades by breaking into dots.
- White belongs to the first few pictures; after that, mostly to the edge and the bits. (Totem breath is the exception: it
  pales as it thins out.)

## 7. What to borrow from the library, and what to change
The library is mostly drawn from the side (its ground rings are flat ovals), so its ground effects have to be opened into
true circles before they fit our board. Upright ones (pillars, funnels, hits, shots) can be used as they are.

| For | Start from | Take |
|---|---|---|
| living circle | arcane/rune-circle, holy/heal-aoe, shadow/hex-sigil | symbols riding the edge; an edge written on by a white-hot tip |
| circle that bursts | explosions/plasma-explosion, lightning/charge-up | two or three thin rings at different speeds; the bits pulled in first |
| breath, wind | ice/frost-breath, water/whirlpool | torn see-through layers; arms winding round a centre |
| event | shadow/dark-explosion, explosions/implosion, spawn/summon-rise, nature/quake | the suck-in before the burst; ground pieces thrown up |
| living stream | shadow/soul-drain, shadow/shadow-tendrils, shadow/life-steal | strands and riders; swaying limbs with a bright edge |
| fire | fire/fire-ring, fire/campfire, fire/torch | many small tongues, each on its own clock |
| fluid, hovering things | arcane/portal, shadow/void-orb, water/water-orb | a dark core, a bright turning edge |

**The shared pieces** (`js/game/fx/edge.js`, built in round 1): `pace` (gather, run, hold, fade on one clock), `livingEdge` (the edge
of section 2: crawling, or written on bit by bit) and `riders` (the hero's signs on it). Use them for every new circle.
**See-through colours over grass:** cyan stays clean at 38%; gold turns olive below about 70%. Judge colours in the studio or in a
strip from `fx-measure`, which both draw like the game; the library's own pictures show glow stronger than it will be.

## 8. Practice rounds
Closed on Dec 22 after round 1b: finished versions side by side cost too much when the idea was wrong. New effects follow
`EFFECTS-WORKFLOW.md` and are logged in its section 3. Kept here for what the round taught.

| # | Effect | My guess, and why | His pick and words | Right? | New rule |
|---|---|---|---|---|---|
| 1 | Purge, the Inquisitor's ultimate (`fx/purge.js`): 1 seals, 2 chain, 3 mist | **1, the seals.** It is written round like Demon gate's circle, his own signs ride the edge, the middle stays empty, and something then happens to those inside (the ring closing in). Second: the chain. Least likely: the mist, because gold cloud hides the ground more than frost did. | 2, then 1, then none of them. "They look good, an improvement over the old animations, but still too plain: they don't have the compounding effects that make an animation great, and they don't match the purge vision. Purge should strip enemies of their defenses in a holy way, since the Inquisitor is a member of the church." | No | Section 0, rules 1 and 2 |
| 1b | Purge again, as a whole scene: 2 (his pick), 4 torn off in chains, 5 judged by the light (a rose window) | 4, the chains: each shield is hooked, pulled and torn, and it grows out of the version he picked; second the window (the most church, but the fullest floor) | 5, the window. "Both are a big improvement, but now they overdo it with the crosses at the end, it feels like if they end just there it would be so much better. Now there are more effects stacked like we talked about, which is good. I like 5 more, but both are interesting ideas." | No (4 guessed first) | Section 0, rule 3. And: what the enemies lose should build something you can see filling up |
