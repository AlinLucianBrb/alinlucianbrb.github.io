# Effects spec: every other effect, with the rules but each its own (Dec 11)

Today most effects are the same recipe: a ring on the ground, a few glints, a puff. That's why they blur together.
This spec gives every effect **one signature move** no other effect uses, while all of them share one look language and
follow the rules in CLAUDE.md (Disney's five, the loot reveal, the hit feel).

**Changed Dec 11 (his feedback):**
- **No rings on the ground, anywhere.** The ultimate gets a new look (three options: aura flare, star crest, wings of
  light; `js/game/fx/ult-*.js`, recorded with `node tools/menu-fx-check.mjs <out> ultopts`). The level-up's ground glow,
  the evolution's ground rings and every juice.js `ring` go too.
- **Every effect is a pixelfx effect.** juice.js's hand-made particles (rings, glints, chunks, puffs, shards, coins,
  pillars, flames, slashes) are rebuilt as pixelfx modules: the library's own ones changed to fit where they're close
  (`impacts/crit-hit`, `spawn/coin-drop`, `explosions/*`, `ice/*`, `status/*`, `ui/*`), and our own in `js/game/fx`
  where nothing fits. juice.js keeps only what isn't a picture: the white hit flash, the push back, the shake and the
  coins' count. Before the move: hits happen many times a second, so the cost is measured first (a small frame per
  effect, one canvas update each; today at most 24 play at once). If small effects cost too much, they share one frame.

## The shared look language (what keeps them coherent)
- **Heroes push light outward; enemies pull darkness inward.** A hero's moments are bright, warm and open up. An enemy's
  (boss abilities, curses, summons) start by sucking in, use darker colours with a bright core, and have jagged edges.
- **Each shape means one thing:** the ultimate's own shape (the option he picks) = an ultimate. A column of light = a
  legendary relic. Words = a milestone. An icon = loot or a relic. No other effect uses these shapes (Sanctuary, Prize
  and Win lose their columns). No rings on the ground at all.
- **Damage types keep their colours and their particle:** fire = flames, cold = shards, lightning = sparks, toxic =
  bubbles, holy = gold glints, shadow = puffs, physical = pale glints.
- **Pixel rules:** whole pixels only. Squash and stretch are done the pixel-art way (rows or columns dropped or repeated
  for a frame or two), never by blurring.
- **Timing by weight:** small and common = fast, 2–4 frames (so x3 speed stays calm). Big and rare = a real wind-up and
  a hold on the key frame.

## In a match

### Every hit and kill (the most common, so the lightest)
| Effect | Its signature | Disney's rules used |
|---|---|---|
| Hit | Already: white flash, spray in the hit's direction, push back. Add: the enemy squashes for 1 frame on the hit side. | Squash, timing (1–2 frames) |
| Critical hit | **Hit-stop**: the enemy freezes for 2 frames, then a sharp 4-point star cracks open on it and streaks fly. | Anticipation (the freeze), timing |
| Death | The enemy **sinks** (squashes down 1 frame), then its spirit **stretches up** and rises on an S-curve, breaking into motes from the top down. Bosses also kick dust sideways along the ground. | Anticipation, stretch, arcs, follow-through |
| Kill coin | Pops out **squashed**, spins (thin, wide, thin), flies to the gold counter on a **curve**; the counter bounces when it lands. | Squash, arcs, follow-through |
| Enemy reaches the gate | The gate's torches **flare**, then the screen edge pulses red **twice**, the second weaker. | Follow-through, timing |

### Ailments on enemies (they run for seconds, so slow and quiet)
| Effect | Its signature | Rules |
|---|---|---|
| Burn | Flames **lick upward on S-curves**, an ember drops now and then. | Arcs, follow-through |
| Shock | Sparks **jump in zigzags** between two points on the body, fast. | Timing |
| Chill | Frost **creeps up from the feet**. | Timing |
| Freeze | Ice grows over the body in 3 steps. When it thaws, it **cracks first**, then falls away in chunks that bounce. | Anticipation, follow-through |
| Poison | Bubbles **wobble up** (squash and stretch as they rise) and pop. | Squash, arcs |

### Boss abilities (enemy language: pull in, dark with a bright core)
| Effect | Its signature | Rules |
|---|---|---|
| Boss arrives | The ground **darkens around it** and the shake builds, then one **stomp**: dust blasts out sideways along the ground. | Anticipation, timing |
| Split | The boss **shudders, stretches sideways and tears** along a bright crack; the two halves bounce apart. | Anticipation, stretch, follow-through |
| Ward (it resists a type) | Specks in the type's colour **get sucked in** and lock into a **shimmering outline** around its body. | Anticipation, arcs |
| Shield breaks | Cracks **spread across the shield** for 2 frames, then it **shatters** into shards that bounce. | Anticipation, follow-through |
| Steal | Coins are **pulled from the gold counter in an arc** into the thief, which **bulges** as each one lands. | Arcs, squash |
| Blink | It **crouches**, smears into a **streak** to where it lands, lands squashed in a puff. | Anticipation, stretch, squash |
| Summon | Dark specks pull in to spots on the ground, then the minions **pop up squashed and spring up**. | Anticipation, squash |
| Enrage, regen, curse (on going) | Keep, but make the puffs and glints sway as they rise. | Arcs |

### Hero abilities
| Effect | Its signature | Rules |
|---|---|---|
| Execute | **Hit-stop**, then one diagonal slash draws across the enemy and **lingers**; the enemy falls apart along it. | Anticipation, timing, follow-through |
| Stun slam (on an enemy) | The enemy is **squashed flat** for a frame, dust **skids out sideways**, stars start circling. | Squash, follow-through |
| Sanctuary | No column (that's legendary). **Feathers of light drift down** on swaying paths into a dome, which settles. | Arcs, follow-through |
| Heresy (a sacrifice) | Embers **flicker up out of the ground** first, then flames lick up around each hero. | Anticipation, arcs |
| Tectonic | The ground **rumbles first** (stones jitter in place), then **cracks run out** along the ground from the hero and stones fly up on arcs and bounce. | Anticipation, arcs, follow-through |
| Trap | **Jaws snap shut** (two arcs closing, squashed on contact), sparks fly. | Squash, timing |
| Ground slam / Fusion orb | The slam: the hero **rises** a few px before it lands. The orb: it **swells** before bursting; debris on arcs; smoke curls up after. No rings. | Anticipation, arcs, follow-through |
| Sword slashes, spell impacts (Pixel Lab sprites) | Check each one; most already have a wind-up frame. Retime the ones that pop on frame 1. | Timing |

### Rewards in a match
| Effect | Its signature | Rules |
|---|---|---|
| Prize enemy (gold drop) | It **pops like a piñata**: bulges, bursts, a fountain of coins on arcs that bounce and then fly to the counter. No column. | Squash, arcs, follow-through |
| Gamble result | Jackpot: coins **rain from the result box**. Small win: a short sparkle. Loss: the box **sags** and a grey puff drops. Each result looks different. | Squash, timing |
| Victory | No column. Each hero **jumps** (squash, stretch, land), and fireworks rise on arcs and burst. | Anticipation, squash, arcs |

## Outside a match
Each screen's moment gets a move that fits what happens there:
| Moment | Its signature | Rules |
|---|---|---|
| Crafting an item | A **hammer-strike rhythm**: the item shakes twice (wind-ups), then one strike with sparks and the item appears with the loot reveal. | Anticipation, timing |
| Turning materials into one | The 5 pieces **orbit inward on a spiral** and fuse with a flash. | Arcs, anticipation |
| Combining gems | The gems **clink together** (squash against each other), then fuse with a bright pulse in the new gem's colour. | Squash, timing |
| Taking a talent | The node **fills like liquid** from the bottom, then pops; on the end of a track, a spark runs along the line. | Timing, follow-through |
| Selling, disenchanting | The item **crumbles into dust** that drifts on a curve to the gold or material counter. | Arcs, follow-through |
| Achievement claimed | The badge **wobbles, stretches, slams** (the loot reveal), then confetti. | Loot reveal |
| Choosing a path, boon, relic chest, equipping, reroll, respec, a new level, a new act | Each keeps its own idea; check each against the rules and fix what pops in on frame 1. | All five |

## Order (one batch at a time, GIFs after each)
0. Done (v0.123.0, v0.124.0): the ultimate (wings of light), and the cost (small effects: own pool, 15 pictures a second).
1. Done (v0.124.0): hits, crits, deaths, coins, the gate.
2. Done (v0.125.0): boss abilities.
3. Done (v0.126.0): hero abilities and ailments. (The Pixel Lab slash and impact sprites' timing is still to check.)
4. Done (v0.127.0): rewards in a match.
5. Done (v0.128.0): the screens outside a match.
