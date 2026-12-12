# Projectiles and attacks spec: pixelfx, with the Pixel Lab pictures as the reference (Dec 11)

**What stays Pixel Lab:** the heroes, their idle and attack animations (the body swinging the sword, drawing the bow,
casting), the enemies, the minions, the ground and every icon.

**What becomes pixelfx:** everything a hero *throws or leaves in the air* when attacking: every projectile in flight,
the slash over a sword swing, the impact where a shot lands, the lightning strike and chain. The Pixel Lab sheets
(`assets/proj_*`, `assets/fx_*`) stay in the repo as the **reference**: each pixelfx version copies its sheet's shape,
colours and outline, then gets the Disney rules and one signature move. Once a batch is in, its sheets are no longer
loaded by the game.

## Why
- **One pixel size.** The sheets are drawn at 0.38–0.7 of their size and turned to any angle, so their pixels come out
  uneven and tilted. pixelfx draws on the board's own pixel grid: whole pixels, never turned (a shot pointing a new
  way is drawn pointing that way, not a picture rotated).
- **Timing we control.** The sheets play their frames at a fixed rate. pixelfx shots can wind up at launch, stretch with
  speed, trail behind and squash on landing, and stay calm at x3.
- **Fewer files to keep in step:** one module per family, with its colours as options.

## The shared rules (from EFFECTS-SPEC.md, kept)
- Damage types keep their colour and particle: fire = flames, cold = shards, lightning = sparks, toxic = bubbles,
  holy = gold glints, shadow = puffs, physical = pale glints.
- Heroes push light outward (bright core, warm, open shapes).
- Small and common = fast and light: a shot's trail is at most 3–5 pieces, an impact 3–4 pictures.
- No rings on the ground.

## How a shot is made (batch 1 builds it once, the rest reuse it)
- **A moving effect:** a pixelfx effect that follows the shot each frame (`pixelfx.js` `follow`), its head at the
  shot's point, its trail drawn behind it inside the effect.
- **Direction:** the module gets the shot's angle and draws the shape pointing that way on its own grid. The angle is
  snapped to 16 directions, so a homing shot turns in clean steps.
- **Disney's rules on every shot:**
  1. Anticipation: a 1–2 picture gather or muzzle flash at the hero's hand before the shot leaves.
  2. Squash & stretch: the head stretches along its path while it flies (longer when fast), and squashes on landing.
  3. Follow-through: the trail lags and thins out; after the hit, a few motes keep flying on.
  4. Timing: arrows and darts are instant and thin; orbs and skulls are heavier, with a slower wobble.
  5. Arcs: lobbed things (flasks, hellfire) fly on a curve with their shadow on the ground; leaves and skull flames
     wave side to side.
- **Cost:** shots are the most common effect. They use the `many` cap (120 at once) and change picture 15 times a
  second. Batch 1 measures the cost with many shots at x3 (`menu-fx-check fxperf`) before the rest are made.

## The list (the Pixel Lab reference for each, then its signature)

### Batch 1: the base casters' shots and their impacts (the most seen) (DONE, v0.130.0)
Built in `js/game/fx/shots.js`, drawn by `drawShot` in `pixelfx.js` (`SHOT_FX`/`HIT_FX` in `render.js`). The look he
approved is the pixelfx library's own (glow, `Lights`, simulated `Particles`), not flat shapes: a first try with flat
shapes and a few dots was turned down. Later batches follow it: a glowing head, a trail of particles that hangs in the
air (the shot's speed comes in `aim.vx/vy`), a landing with a flash, light, a ring and particles. Found while
building it: the base Mage shoots the **fusion bolt** (fire, ice and a spark), so the fusion bolt moved here from batch 3
(the three twist round the line it flies and land in a burst of all three); the crystal shard is the look of every other
spell bolt without one of its own. Check them close up with `node tools/menu-fx-check.mjs <out> shotbench`, in a match
with `shots`, `shots3` (x3) and `shotsd` (the Druid).
| Shot | Reference | Signature move |
|---|---|---|
| Mage | `proj_shard` + `fx_impact_arcane` | A violet crystal shard with a sparkle trail; on landing it **shatters** into 4–6 crystal splinters flying outward. |
| Priest | `proj_lightbolt` + `fx_impact_holy` | A gold bolt with a ring round its head; on landing a **star of light opens** (8 rays), held 1 picture, then shrinks. |
| Warlock | `proj_skullflame` + `fx_impact_shadow` | A skull trailing purple flame that waves; on landing the skull **bursts into a dark cloud** with pink cracks. |
| Druid | `proj_leaf` + `fx_impact_nature` | A whirling leaf flying on a wavy path; on landing it **scatters** into small leaves spinning out and settling. |

### Batch 2: arrows and thrown weapons (physical) (DONE, v0.131.0)
Built in `js/game/fx/weapons.js`. The sword does not stop in a target (it flies through enemies to its range), so it has
no thunk: it gets the physical hit like the rest. The spear's landing (the push-back) is left for batch 6 with the other
ability moments. Check them close up with `node tools/menu-fx-check.mjs <out> weaponbench`.
| Shot | Reference | Signature move |
|---|---|---|
| Arrows (plain, gold Marksman, toxic Hunter) | `proj_arrow*` | Thin and fast, a short pale streak behind; it **sticks and quivers** for 2 pictures where it hits. |
| Dart, toxic dagger | `proj_dart`, `proj_dagger_toxic` | A short blade that **spins** end over end; the toxic one drips a green bubble trail. |
| Marksman's piercing shot | `proj_piercing` | A gather of light on the bow (anticipation), then a long white-gold streak that **stretches** across the screen. |
| Commander's sword, Crusader's spear | `proj_sword`, spear shape | A blade pointing where it flies; at the end it **thunks** into the target with a short shake. |
| Boomerang | `proj_boomerang` | A green boomerang **spinning** on its curved path out and back. |
| Physical impact | `fx_impact_physical` | Pale 4-point glints spraying in the hit's direction (matches the hit effect). |

### Batch 3: elemental shots and lobbed things (DONE, v0.132.0)
Built in `js/game/fx/elements.js`. The seed was done in batch 1 (the Druid's leaf). The spark's landing keeps the
lightning sheet until batch 5. The Infernal's falling meteor (an ultimate's zone, not a shot) still uses `proj_fireball`:
it goes with batch 6. Check them close up with `node tools/menu-fx-check.mjs <out> elementbench`, in a match with `lobs`.
| Shot | Reference | Signature move |
|---|---|---|
| Fireball | `proj_fireball` | A flame ball whose tail **flickers** and sheds embers. |
| Ice shard | `proj_ice_shard` | A pale-blue shard with frost specks; shatters into ice bits. |
| Spark | `proj_spark` | A zig-zag spark that **jitters** sideways as it flies. |
| Seed | `proj_seed` | A seed **tumbling** with a green speck trail. |
| Flasks (fire, toxic), Hellfire | `proj_flask_*`, `proj_hellfire` | **Lobbed on an arc** with a shadow below that grows as it falls; bursts into flame or bubbles. |
| Fusion orb (Mage's Empower) | three shards in three colours | Like the fusion bolt (done in batch 1), bigger. |
| Lance of light, swarm of locusts | shapes today | The lance stretches out like the piercing shot; the swarm is a buzzing cloud of specks. |

### Batch 4: the melee slash over the sword swing (DONE, v0.133.0)
Built in `js/game/fx/slash.js`; every sword arc uses it (one crescent, sized by the reach, so the old small `fx_slash` /
`fx_swing` need no version of their own). Check it with `node tools/menu-fx-check.mjs <out> slashes,slashes3`.
| Effect | Reference | Signature move |
|---|---|---|
| Slash (hand-timed attacks) | `fx_slash2` | A white crescent flung out when the blade lands, in the hero's colour along the edge, **following the blade's arc** and thinning from its tail. |
| Old slash / swing | `fx_slash`, `fx_swing` | The same crescent, smaller, for heroes without a hand-timed attack. |

### Batch 5: lightning (DONE, v0.134.0)
Built in `js/game/fx/lightning.js`. Every beam (not only lightning) is drawn as the pixel bolt, as the old canvas beam
was. Check with `node tools/menu-fx-check.mjs <out> bolts,bolts3`.
| Effect | Reference | Signature move |
|---|---|---|
| Lightning strike | `fx_strike` | A faint flicker, then a bolt **cracks down** in two jagged steps and leaves sparks. |
| Chain lightning | `fx_impact_lightning` + the beam | A crackling line that **jumps** from target to target, a small crackle on each. |

### Batch 6: the last ability sheets (DONE, v0.135.0)
Built in `js/game/fx/moments.js`, with the Infernal's meteor (Hellfire's, big) and the spear's landing. No rings on the
ground (README v0.126.0): light and dust pushed out instead. Check with `node tools/menu-fx-check.mjs <out> moments`.
| Effect | Reference | Signature move |
|---|---|---|
| Explosion | `fx_explosion` | A squash-then-burst fireball with smoke rolling up. |
| Moonfall | `fx_moon`, `fx_moonburst` | The moon **falls on an arc**, then bursts in pale light. |
| Spikes | `fx_spikes` | Spikes **shoot up** from the ground in a wave. |
| Judgement | `fx_judgement` | A sword of light comes down and slams. |

## Checking
- Each batch: `npm test`, then a recording of the shots in a match at x1 and x3 (GIF), and the cost check.
- `node tools/menu-fx-check.mjs <out> uipx` stays clean; on the board, `tools/pixel_audit.py --shot` shows one pixel
  size where the shots fly.
