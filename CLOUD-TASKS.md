# Overnight tasks for the cloud session (Dec 21)

Read first: `CLAUDE.md`, `EFFECTS-STYLE.md` (what makes his picks good), `EFFECTS-PLAN.md` (every effect, its ideal
version and priority). Work only on effects; change nothing else.

## Tasks, in order
1. **ultReach** (`fx/warriors.js` REACH): replace the plain hoop with a flat rim in the hero's colour, his symbol riding
   it like the Incantation circle's plus signs, a lit floor inside and a crisp dotted edge (the lightning circle's).
2. **stream** (`fx/druids-ult.js` LINK, used by every hero's ultimate): make it fluid like Soul drain: it bends, swells
   and thins as it flies, several layers at different speeds; give each tint its own small symbol riding it.
3. **rallyCall / rallyMark** (`fx/forms-ult.js`): the ribbon to each hero fluid like Soul drain; the mark over the head
   the Commander's banner.
4. **shadesReturn** (`fx/rogues-ult.js`): the clones' shadows flow back into her like Soul drain; she swells as each lands.
5. **fireRing** (`fx/mages.js`, the Fire Mage's explosion): flat, built like the Totemist's fire ring in `fx/totems.js`
   SURGE 'flame' (one band, flat flames pointing out, warm tint, crisp rim).
6. **frostNova** (`fx/frost.js`, Blizzard): flat frost spreading like the totem breath (`fx/totems.js` TOTEM_BREATH: 3
   flat shades, ice bits inside, dotted rim).
7. **rageRing** (`fx/druids.js`, the wolf's reach): no bare ring; amber symbols riding a flat rim, lit floor.
8. **Witch Doctor** (`fx/voodoo.js`): the link between enemies fluid (Soul drain); the flies living (the swarm swells
   and thins).
9. If time is left: the P2 rows of `EFFECTS-PLAN.md`, Rogue family first, then Druid, then Paladin.

## Rules for every task
- Never touch an effect marked KEEP.
- Build from the pixelfx library pieces and the favourites' code (`fx/umbra.js`, `fx/holy.js`, `fx/totems.js`,
  `fx/storms.js`); never hand-draw a style of its own.
- Planes: every piece flat on the ground or standing up like the heroes, a mix only where it looks right (the Tornado,
  the Lunar moon); things flowing between targets may be fluid (Soul drain).
- Disney's 5 rules in each; crits stay at 2x size, 2.5x particles.
- A big effect that plays the same way every time: `cache: true` in USES. Never name a USES key after an ailment.
- One commit per task, on a branch of its own (never main), message ending with the Co-Authored-By line. Do not push to
  main and do not merge.
- `npm test` must pass after each task; add or update a test for each.
- One README changelog section for the night (above the newest), and one `GAME_VERSION` minor bump, line 5 only.
- No Pixel Lab, no SQL, no rules or balance changes, never touch `js/config.js`.
- In the morning report: what changed per task, how it uses the Disney rules, what was not done.
