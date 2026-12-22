# Test TBD

HTML/JS tower defense with accounts, a main menu, co-op for up to 4 players and leaderboards. No build step.

## Structure
```
CLAUDE.md                  working notes for Claude Code: conventions, every-change checklist, the art pipeline
index.html                 page shell: one <section> per screen
js/main.js                 boot: registers screens, picks the first one
js/config.js               your Supabase URL and key (and optional CAPTCHA site key)
js/core/                   bus.js (events), screens.js, tooltip.js, state.js, rules.js, version.js (the version in the menu corner)
js/services/api.js         the only file that talks to Supabase
js/screens/                login, menu, levels (level, then heroes), lobby (co-op), heroes, inventory, talents, achievements, relics (the relic book), leaderboard, settings, play;
                           loadout.js holds what they share (items, equipment, saving the lineup)

js/content/                WHAT the game contains (plain data, no logic)
  rules.js                 the rules the server also uses (XP, rewards, waves, spawn timing, bosses, drops, co-op): ONE place
  effect-stats.js          stats that do something in a fight (relics, item bonuses, talent notables); the engine side is procs.js
  (core) prefs.js          the player's settings, kept on this browser; keys.js (game): the list of keys
  live-text.js             the numbers in ability texts, from a hero's real stats
  legendaries.js           ultimate relics, one per evolved form (called legendary relics before v0.88); the engine side is legendaries.js and legend-perks.js (what attacks and ultimates ask)
  match-effects.js, map-effects.js   the double-edged match effects (from act 4) and the act 5 maps' effects
  shop.js                  the match shop: ground effects, the gamble, summoned bosses
  crafting.js              materials, disenchanting and crafting (the server's copy is generated from it)
  upgrades.js              the level-30 upgrades: two per form, basic attack or ultimate
  unlocks.js               what each act unlocks (the server's copy is generated from it)
  data.js                  heroes (and archived ones for later), energy defaults, attributes, relics (now gear bonuses), rarities, levels
  hero-kits.js             what each hero and form does with its own kit (burns, bleeds, freezes, fires bolts...): relics with `needs` follow it
  match-relics.js          the 30 Legendary relics (no rarity), the relic price, and the odds of rarities and Legendary relics
  previews.js              what each evolution path shows before level 15 (the form previews)
  items.js                 items that drop after matches (one slot per hero)
  talents.js               the talent tracks (20 of 5) and allocation rules
  format.js                display text for modifiers
js/engine/                 HOW the game works (no page, no clock, no Math.random)
  world.js                 the simulation: createWorld(), step()
  commands.js              every player action: place, move, evolve, wave, auto, buyRelic, reroll, banish, choose
  rng.js                   seeded random numbers
  replay.js                command logs: exportLog(), replay(), verify()
  hash.js                  fingerprint of a world (tests)
  snapshot.js              cloneWorld(): an exact copy of a match in memory, which plays on by itself (the bot's look ahead)
  ultimates.js             what a hero does when its energy bar is full
  stats.js, behaviors.js, enemies.js, enemy-abilities.js (special enemies), projectiles.js, effects.js, meter.js
  aura.js                  auras: heroes whose ring pulses on everything inside (Incantation, Occult)
  preview.js               evolution paths at work: the path's tags, the preview's echo of the form, its growth
  kits/                    the newer heroes, one file each (priest, warlock, paladin, shaman) plus common.js; each registers
                           its attacks, ultimates and zones into the shared tables
js/vendor/pixelfx/         Patch's pixelfx library (MIT): its core and the effects the game uses, copied by
                           tools/vendor-pixelfx.mjs (don't edit by hand)
js/game/                   the browser shell around the engine
  game.js                  input -> commands, the loop, background play
  render.js                canvas drawing: the painted board, sprites, effects (shapes while the art loads)
  pixelfx.js               pixel effects from Patch's pixelfx library: where each plays and its settings (USES, WEATHER)
  sprites.js               loads the pixel art from assets/; the list of every sprite the game uses
  ui.js                    HUD, hero panel, relic picker
  meter-ui.js              the damage meter (raid-meter style); meter-rows.js turns its numbers into rows (no DOM)
  kit-art.js               how the newer heroes' things look: auras, minions, totems, their projectiles and zones
  saved-run.js             keeps the run on this browser, so a refresh does not lose it
  replay-file.js           Save replay: downloads a finished match as a file (for tools/replay.mjs)
  fx-lab.js                the effects lab (index.html?lab): any hero or form next to target dummies, its ultimate at a key
  relic-book.js            the relic book's entries: every relic and boon, the heroes it helps and its damage types, and the filters
js/studio/fx-studio.js     the effects studio (studio.html): one effect at a time, apart from the game; its settings as
                           sliders, up to 3 side by side, Copy to send the values, Reload code keeps what is set
js/net/                    co-op
  lockstep.js              keeps every player's game in step (host and guests)
  channel.js               a lobby's live channel (Supabase Realtime: messages and who is here)
  direct.js                direct connections between the players (WebRTC) for private lobbies, with the channel as the fallback
  session.js               the lobby this browser is in, shared by the Lobby and Play screens

assets/                    the pixel art the game loads (built by python3 art/build.py; do not edit by hand)
art/                       the scripts that draw the art (Python + Pillow); art/out/ is their working folder (not kept in git)
tests/                     run with: npm test
tools/bot.mjs              a bot that plays through the same commands as a player
tools/explore.mjs          the explorer: a tester bot that tries every command and choice and checks the world: npm run explore
tools/bench.mjs            the bot benchmark: a fixed set of runs scored, compared with the last score: npm run bench
tools/replay.mjs           plays a saved replay back next to the bot: node tools/replay.mjs <file> [--look]
tools/balance-report.mjs   quick win-rate table: npm run balance
tools/balance/             the full balance report (experiments, analysis, HTML report): npm run balance:report
                           and the difficulty check per level: npm run balance:tune
tools/build-sql.mjs        builds the two SQL files from sql/ and js/content: npm run sql
tools/maps.mjs             designs the preset maps (js/content/maps.js): npm run maps
tools/fx-measure.mjs       measures effects as they play (timing, edge, how full): node tools/fx-measure.mjs picks|library|game
tools/ult-check.mjs        the match check of an ultimate: pictures standing and walking, frame rate with a crowd (Playwright)
tools/evo-check.mjs        browser check of evolved forms in a match (Playwright); capture-attack.mjs records an attack;
                           meter-check.mjs screenshots the damage meter in a match
                           match-check.mjs screenshots the match HUD and its windows (relic, evolve, keys, result)
                           craft-check.mjs screenshots the Inventory's Crafting and Gems tabs
                           evotab-check.mjs screenshots the hero page's Evolutions tab
tools/rules-sql.mjs        writes the database's rule_* functions from js/content/rules.js (used by build-sql)
sql/                       the database, in parts (tables, functions, permissions); edit these, not the built files
.github/workflows/test.yml runs the tests on GitHub on every push
supabase-setup.sql         database setup for a new project (built by npm run sql)
supabase-update.sql        updates an existing project (built by npm run sql; safe to run again)
```

## How the engine works
- **Engine vs. shell.** `js/engine` holds every game rule and never touches the page, the clock or `Math.random`. `js/game` turns clicks into commands, runs the loop and draws. The same engine runs in the browser, in the tests and in the bot, and could run on a server.
- **Commands.** The only way to change a game is `apply(world, { type, ..., p })`: place, move, evolve, wave, leave (co-op), auto, playOnPick, buyRelic, reroll, banish, choose. A command is checked, applied and recorded with the tick it happened on; a refused command changes nothing. To add a player action, add an entry to `COMMANDS` in `commands.js`.
- **Seeded randomness.** Each run gets a seed. Separate random streams for the map and for relics mean, for example, that rerolling relics never changes the map.
- **Command logs.** A seed plus the list of commands replays a run exactly: `replay(log)` gives the same final state, and `verify(log)` checks the result a log claims. The Play screen receives the log when a run ends (`onRunEnd`), ready for a future step where the server re-plays runs to stop cheating.
- **Engine version.** `ENGINE_VERSION` in `world.js` must go up whenever a rule change would make old logs play out differently; `replay` refuses logs from another version, and a run saved on the browser before such an update is dropped instead of resumed. (Now 18.)
- **Game version.** `GAME_VERSION` in `js/core/version.js` is shown in the bottom-right corner of the main menu, next to the engine version. Bump it with every update you publish.
- **Players.** A world has one player (solo) or 2 to 4 (co-op). Each player has their own heroes, talents, gear, gold, relics and relic choices; the map, the enemies, the lives and the waves are shared. Commands carry `p`, the player (0 in solo). `playerView(world, i)` is the world as player i sees it (their gold, relics...), which is what the HUD draws.
- **Golden rule:** game state changes only through commands and `step()`. Setting values directly (like `world.gold = 500`) breaks replays.

## One place for the rules
The numbers the server has to agree with the game on (account XP per level, match rewards, waves and spawn timing, the kill cap, boss waves, the minimum run time, item drops, co-op sizes) live only in `js/content/rules.js`; item rolls and prices in `js/content/items.js`, levels and rarities in `data.js`. The game imports them, and `npm run sql` writes the database's copy as small `rule_*` functions (`rule_xp_need`, `rule_run_xp`, `rule_kill_cap`, `rule_min_run`, `rule_rarity`, `rule_rank`, `item_price`...) that `start_run`, `finish_run`, `save_loadout` and the lobby functions call. To change a rule: edit `rules.js`, run `npm run sql`, run `supabase-update.sql`. A test fails if the SQL files were not rebuilt.

## Saved runs
A solo run is kept on this browser every few seconds and when the page is hidden (its seed and commands, a few KB). After a refresh or a closed tab, the menu shows **Resume run · Level N, wave W**: the run is played back to where it was and waits, paused. **Give it up** throws it away. A saved run lasts 24 hours and is per account. Co-op matches are not saved (they cannot go on without the others).

## Co-op
- **Play solo**, **Create lobby** or **Join lobby** on the menu.
- **Create lobby:** public, or private with a password; pick a level (one you have unlocked). The lobby gets a 5-character name (letters and numbers) to share.
- **Join lobby:** type the name, or pick from the list of open lobbies (🔒 = private: it asks for the password).
- **In the lobby:** 4 slots, each player in their colour, with the heroes they bring (Change picks them, like before a solo match). The host (♛) picks the level and starts once at least 2 players are connected. If the host leaves before the start, the next player becomes host.
- **The match:** everyone shares the map, the enemies, the lives and the waves; heroes, relics and gold are each player's own. Enemies have ×2 life with 2 players, ×3 with 3, ×4 with 4. Every kill pays every player its bounty. A wave starts when everyone has pressed Ready (or has Auto-start on). Nothing pauses: the relic and evolve pickers stay open while the match goes on. Each player's heroes stand on a ring of their colour; the bar under the wave counter shows everyone's gold and who is ready; the damage meter has a row per player's hero. You can look at anyone's heroes, but only move and evolve your own. The host sets the game speed.
- **Leaving:** a player who leaves (or whose tab closes) is out after 5 seconds; their heroes stay and keep fighting, and waves stop waiting for them. If the host leaves, the match ends for everyone and each player's run is saved as it stands.
- **Rewards:** each player saves their own run, with their own talents' bonuses and drops. The level only has to be unlocked for the host, so friends can bring someone along; a level you clear in co-op unlocks the next one for you only if it was your next level.
- **Leaderboards:** one tab per mode (Solo, 2, 3 and 4 players), each with its own records.
- **How it stays in step:** every game runs the same deterministic engine, and only commands travel (Supabase Realtime, on the lobby's channel). The host's game is the clock: it applies everyone's commands and sends them, with the tick each happened on, to the others, who never run ahead of the host. To balance Realtime traffic (Supabase limits messages per second for the whole project) against delay, it sends 3 times a second, plus an early turn as soon as someone acts, so a guest's command comes straight back. The other players' games play smoothly about half a second behind the host, so a guest's own clicks take effect about 0.5 s later; until then they show as pending (a faded hero where you placed or moved it, Ready already pressed, the relic button busy). The numbers are `TURN_MS` and `IDLE_MS` in `js/net/lockstep.js`. Every few seconds a fingerprint of the world goes along, so a guest notices if it ever falls out of step. A lost message is asked for again. Realtime is on by default in Supabase; nothing to set up.
- **Direct connections (private lobbies):** in a lobby with a password (friends), the players' browsers connect to each other directly (WebRTC, `js/net/direct.js`): the host links to each guest, and the match's messages go over those links instead of Supabase, so a match costs Supabase only the few messages that set the links up. A player whose network blocks direct connections plays through Supabase as before, without anyone noticing. Public lobbies always go through Supabase, because a direct connection shows each player the others' IP addresses. What arrives over a direct link is checked (JSON, small enough, an event that side may send), and a guest's commands are stamped with that guest's own seat, so nobody can act for someone else. Hover the players' bar at the top of a match to see how it is connected.

## Tests and the balance bot
- `npm test` runs everything (needs Node 22). Tests cover the random numbers, stat math, talents, every command, each hero's behavior, enemies and waves, winning and losing, replays, the browser shell on a fake page, and checks that the SQL files still match the game rules (wave counts, rewards, timings, talent trees). GitHub runs them on every push.
- `npm run bench` runs the **bot benchmark** (`tools/bench.mjs`): 120 runs (10 levels from every act at the player level and gear a player usually has there, 6 teams, 2 seeds; the shop from act 3 and match effects from act 4) on every core, about 3 minutes. A run's score is how far it got (0 to 100) plus the lives kept when it won; the total is the average. It prints the score by level against the last run, and the runs that changed most. Change the bot, run it, keep the change only if the score goes up (a change that does nothing moves it by up to about 1). `--opt skill=average` scores another skill (`weak`, `average`, `strong`), `--opt look=false` tries the bot with other options, `--save name` / `--vs name` keep and compare named results, `--quick` plays a quarter (30 runs, under a minute).
- **Replays** (`tools/replay.mjs`): the end of a solo match has a **Save replay** button that downloads the match as a small file (every command given, nothing personal; nothing is sent anywhere). `node tools/replay.mjs <file>` plays it back and prints, wave by wave, each placement, relic, evolution and shop step next to what the smart bot would have done at that moment (`--look`: also the strong bot's look ahead for relics and forms; `--from` / `--to` pick waves), then how often the bot agreed. A replay plays back only on the engine version it was made with.
- `npm run explore` runs the **explorer** (`tools/explore.mjs`), a tester bot rather than a player: it plays 40 matches (`node tools/explore.mjs 200 5` plays 200 with seed 5) solo, in co-op with 2 to 4 players and in endless, with random talents and gear (with gems), and makes varied, legal choices through every command: placing, moving and swapping, every form and level-30 upgrade, relics with rerolls and banishes, legendaries, match effects and map votes, the shop's tiles, gambles and summoned bosses, Auto-start, leaving a co-op match, retiring. It mostly picks what it has seen least, so a run reaches everything. After every wave it checks the world (every number a real number, no negative gold or lives, no relic owned twice, energy within its bar, heroes on the map), and at the end it plays the match's log again (replay and resume) and checks it ends the same; it also copies the match (cloneWorld) at two random moments and checks each copy, played on with the same commands, ends exactly like the match. The report lists the problems (with level, seed and wave to repeat them), how much of each list came up (relics offered and taken, forms, upgrades, legendaries, effects, map effects, gamble outcomes, tiles, ultimates, commands) and what never did. `npm test` runs a short version.
- `npm run balance` plays every level with four bot strategies and prints win rates. Options: `--runs 8 --stages 1,2,3 --strategies trio,ranger --level 10 --form lightningmage,hunter` (`--level` is the player level, so talents are included; `--form` picks each hero's evolution, for example `berserker,lightningmage,hunter`). The bot is not clever, so treat results as a yardstick for comparing changes, not as how hard a level feels to a person.
- `npm run balance:report` runs the full balance experiments (about 3,000 games: some 25 minutes on two cores, a few minutes on eight; it uses every core) and writes `tools/balance/out/balance-report.html`: open it in a browser. Options: `--quick` (one seed, fewer settings, a sample of the teams: a few minutes), `--seeds 5` (steadier, slower), `--comp-seeds 2` (every team twice), `--only comps,relics` (rerun some experiments, keep the rest), `--workers N`. Each run keeps the previous results, and the report shows what changed since then in colour, so run it before and after a balance change. Its last experiment is the **difficulty curve** (below).
- `npm run balance:tune` is the quick difficulty check (a few minutes): every level at its point on the progression curve, played by the weakest and strongest tenth of teams (ranked by the last report's team runs) and by the single worst and best team, against the targets. `--levels 4,5`, `--every 1` (every team of each tenth, steadier), `--try changes.json` tries changes in memory without editing the game, e.g. `{ "stages": { "5": { "hpMult": 6, "growth": 1.1 } }, "forms": { "marksman": 1.8 }, "hex": 0.3 }`.
  - **The progression curve** (`PROGRESSION` in `tools/balance/suites.mjs`): level 1 at player level 1 with no gear, level 2 at 5 with no gear, level 3 at 10 with common gear, level 4 at 20 with rare, level 5 at 30 with epic. **The targets** (`TARGET`): the weakest tenth of teams clears a level about 40% of the time. Teams with Lunar Druid or Earthcaller are left out of the ranking: their crowd control (slowing or stunning whole crowds) helps the whole team far more than any other form, so they clear far more often. A 60% target for the strongest tenth would need every team within about 20% of the others in strength; they are several times apart, so the strongest teams clear most of the time.
  - **What it measures.** *Heroes and forms*: every evolution form alone on levels 1 and 2 (player level 30, epic gear, taken as the evolution path): win rates, how fast it kills bosses and how many get through, ultimates. *Teams*: every team of three different heroes (84) with every combination of their forms (2,268 games) on level 5 (where even the best teams rarely win, so nothing a support adds to a strong team is cut off by the win): each form's **team value** (how much further its teams get than the average team, so it counts everything a hero adds: curses, slows, buffs, energy, not only its own damage), the best and worst teams, and the pairs that work well or badly together (synergy: how much better the teams with both do than their two team values add up to). Team value is also split by how strong the two teammates are: **as a partner** (the strongest third of its teams) and **as a carry** (the weakest third), each against the other forms in that spot. Multipliers such as Verdict, Hex, Heresy and Rally show their worth as partners. A form's **power** (0 to 100) depends on its role, set in `tools/balance/roles.mjs`: damage forms are half how far they get alone and half team value; semi-supports (Inquisitor, Commander, Heretic, Gospel, Incantation, Witch Doctor) a quarter alone and three quarters value as a partner; supports (Occult) value as a partner only. *Difficulty*: every level at player levels 1, 10, 20 and 30 (gear none, common, rare, epic) with three lineups: win rate, how far runs get, lives lost per wave, and where lost runs end. *Relics*: every match relic given before wave 1 to six teams it does something for (by the offers' own rules: Conductor only to teams with fire and lightning, Thunderhead only to lightning teams), on level 5, against the same team and seed without it, plus how often the bot buys each one. *Gear and talents*: player level against gear tier on level 4. At the top, **What stands out** lists the weak and strong forms, levels that are too hard or too easy, big steps between levels, bosses that get through and relics that do nothing.
  - **Progress** is how far a run got: waves cleared plus how much of the last wave was done (the share of its enemies killed; on a boss wave, half that and half the share of the boss's health taken off), over the level's waves, plus up to 0.25 for lives kept on a win, so close runs and two wins can still be told apart.
  - **Three skills** (`SKILLS` in tools/bot.mjs): `strong` (the default) is the smart bot below; `average` decides the same way but by fixed values, without trying relics, legendaries, match effects and summoned bosses ahead; `weak` is the first bot (the best tile once, the first form, relics by how many heroes they touch). On the benchmark: weak 93.1 (16 wins of 120), average 96.4 (31), strong 101.1 (45). The report's **Player skill** section (`tools/balance/skill.mjs`) plays every level (1 to 25) with every team of three heroes (84, each with the forms that make the most sense together on paper) at all three skills, each with its own gear: Common for weak, Rare for average, Epic for strong, at the item level of the previous zone's last level (the first zone: level 1-1's), and the player level of someone who beat every earlier level once. Targets: weak 40%, average 60%, strong 80% (`SKILL_TARGET`). It then plays a sample of the teams again with each level's enemy health multiplied by other factors and suggests the factor that comes closest to the three targets (nothing in the game changes). `--only skill` runs just this part (6,300 games plus the search; the quick run about 20 minutes).
  - **The smart bot** plays like a good player: it places each hero where its real range covers the most path not already covered by the others; values a relic offer by how much it adds to the team's damage (or gold); picks an evolution (and a level-30 upgrade) by playing each choice ahead through the next boss wave and keeping the one that kills it with the fewest lives lost; tries each relic offer, legendary and match effect (and none) ahead for a minute (two for legendaries and effects) and takes the one that dealt the most and lost the fewest lives, adding the long-term part of gold and growing relics the look ahead cannot see; each try plays in a copy of the match (`cloneWorld`, js/engine/snapshot.js), a few milliseconds to make; moves a hero after it evolves if a much better spot is free; puts supports where they help the others (a curse aura or the Inquisitor, whose Verdict stacks pay off only when the others hit the same enemies, where the others' ranges overlap the path, a blessing aura or Gospel among as many heroes as possible) and moves them again after every evolution; and buys relics freely while keeping gold for the next evolution. Match relics are valued by what they do for the team (an element's relic by how much of the damage is that element, a placement relic by where the heroes stand, gold relics by how much of the run is left); it banishes relics that do nothing for the team and rerolls poor offers while rerolls are free or cheap. Legendaries and match effects are chosen the same way (none when every effect would hurt), level-30 upgrades by the same look ahead as the forms, and its talents are whole tracks: the team's own combat types first, then Energy, then the tracks that help in a match. With `effects: true` it plays with match effects, with `shop: true` it uses the shop (Greed tiles under its best heroes, upgraded with spare gold, and a summoned boss when the last waves cost no lives and a copy of the match that summons it does better over two minutes). Gear is generated per tier to suit each hero (`tools/balance/gear.mjs`), and runs can start with relics (`relics` in `createWorld`, saved in the log so replays match).
  - Files: `suites.mjs` (the experiments and their settings), `skill.mjs` (the player-skill experiment and the health search), `run.mjs` (worker threads), `smart.mjs` (the smart bot), `collect.mjs` (the measurements), `analyze.mjs` (numbers and flags), `report.mjs` (the page).

## Levels and zones
- **25 levels in 5 zones** of 5 (`js/content/zones.js`): Green Meadow (levels 1-1 to 1-5, the five levels from before), Deep Forest, Mire, Red Canyon and Ashlands. Each zone has its picture (`assets/level_<zone>.png`), shown on its levels. A level is called by its code, "zone-level" (1-3 is Green Meadow's third), in the level list, the HUD, the leaderboard, lobbies and saved runs. A level unlocks when the previous one is cleared; the level screen shows the five zones (each with its levels cleared, or Locked) and the chosen zone's levels, opening on the zone you are working on.
- **Waves:** 15 on the first level, 10 more each level, up to 55 at the end of act 1 (every level after 1-5 has 55) (`LEVEL_WAVES` in `data.js`).
- **Enemy health** (`STAGES` in `data.js`): Green Meadow's five levels are tuned (see the balance pass); the others follow a formula, not balanced yet: each level's last wave is 12% tougher than the one before and its first wave 4% tougher (`LATER`).
- **Preset maps** (`js/content/maps.js`): every level has its own fixed map, the same in every match, not a random one. The paths twist and turn: about 14 turns on level 1-1 down to 4 on level 5-5 (the lower the level, the longer and twistier the road). They run from the left edge to the right edge and never touch themselves, not even diagonally. `npm run maps` (`tools/maps.mjs`) designed them with a seeded search; change its `SEED` or `TURNS` and run it again for new ones.
- The leaderboard shows levels cleared, then the furthest wave on the level a player is working on, with a tab for solo and one for each co-op size.

## Game screen and controls
The map fills the window and the HUD floats on top: level, wave and lives in the top middle; your relics down the left; Menu top right, with the selected hero's details under it; the damage meter bottom right (tabs for damage, DPS and kills over the wave or the match, hover a hero for its breakdown, the arrow folds it); gold, the hero cards, Relic, Start wave (its right-hand AUTO part toggles Auto-start) and speed at the bottom. Hover any hero card or button for a tooltip.

- **Hero cards are indicators.** Each shows the hero's portrait, name and level, and its two abilities as icons, like an action bar: the basic attack darkens and clears clockwise as its cooldown runs (with the seconds left on longer cooldowns), and the ultimate clears as the energy bar fills and glows gold when it is ready. Cards stay after a hero is fully evolved and show the evolved form's icons. The icons are dim until the hero is on the map. Hover a card for the hero's description, its tags (the ones relics, talents and items refer to, like Melee, Projectile, Spell, Physical, Fire), its damage type and the ailments its hits can inflict, and its ultimate; hover an icon for that ability. The map no longer shows a level badge or energy bar on heroes.
- **Keep playing while choosing:** a box in the relic picker. Off by default, the match waits while you choose; on, it carries on behind the picker (which turns see-through) while other actions still wait for your choice. The setting is remembered on this browser for later matches (it is a command in the run log, so replays play the same way).

| Action | Mouse / touch | Keys |
|---|---|---|
| Choose a hero to place, or select a placed one | click its card | 1-3 |
| Place it / select a hero | click a tile | |
| Move a hero | click and hold it on the map, then let go on a free tile (or on another of your heroes: the two swap places) | M, then click a tile |
| Evolve a hero | the ▲ Evolve button above its card (it shows the cost), then a form in the picker | E (selected hero) |
| Move the map | drag (any mouse button), or drag with one finger | arrows or WASD |
| Zoom | mouse wheel, pinch, or the + / − buttons | + / − |
| Fit the map to the screen | Fit button | F |
| Buy a relic | Relic | Space (or R) |
| Pick a relic in the relic picker | click it | 1 / 2 / 3 |
| Start the wave | Start wave (AUTO is red while Auto-start is off, green when on) | Enter |
| Pause | Menu (asks before quitting; in co-op it only asks, the match goes on) | P (Esc resumes; not in co-op) |
| Game speed | speed button: 1x, 2x from act 3, 3x in endless | |

- The camera fits the map into the space the HUD leaves free (a little closer than an exact fit) whenever a run starts or the window changes size (until you move or zoom it yourself; Fit returns to that view).
- **2.5D view:** the board is seen through a tilted perspective camera, Arknights style (see True perspective): the ground is squashed in depth (`TILT` in `js/game/camera.js`) and narrows toward the far side (`FAR`) while heroes, enemies and their health bars stand upright on it (`upright()` in `js/game/sprites.js`), each with a shadow and smaller further back, with a haze over the far side, a sunken road and upright scenery around the board. Heroes and enemies are drawn front to back, so whoever is nearer covers the ones behind. Range rings and ground effects lie flat on the board, so they look like ellipses.
- Every run, including Retry after a win or a loss, starts with Auto-start off and unpaused.

## Background play
- The game runs on a fixed time step, so it plays the same at any frame rate. When the tab is hidden or the window is minimized, a timer keeps it running, and it catches up on any time the browser paused (up to 30 minutes).
- Heroes cannot be controlled while the tab is hidden, so turn on Auto-start before switching away. A paused game stays paused in the background.

## Heroes, energy, evolution and items
- **Nine classes:** Warrior (melee swing), Hunter (fast arrows that fly to their target), Mage (a fusion bolt that flies to its target: fire, cold and lightning in equal parts), Rogue (two quick strikes, with a knack for critical hits), Druid (thorny bolts that can root enemies in place), Priest (holy bolts and a Blessing for the heroes around her), Warlock (shadow bolts that Corrupt), Paladin (a heavy hammer, part of it holy) and Shaman (chain lightning). The four newer ones are described in "The newer heroes" below. In a match, the hero cards follow your lineup order (key 1 first). The Thief, Frost Mage (with its slow), Fire Mage and Lightning Mage are kept in `HERO_ARCHIVE`, with their behaviors and relics, for the advanced variants later.
- **Lineup:** after clicking a level (Play), players choose up to 3 different heroes to bring, then press Start. "Next level" after a win goes to the same choice. In a match each hero is placed once, for free; gold goes to evolutions and relics.
- **Heroes screen:** one card per hero; click one to open its page. **Information**: the five gear slots on the left, one line each (the item worn, or how many free items fit). Click a slot to see every free item that fits it, best first; hover an item for its stats, click it to equip; Remove takes the worn one off. Hover a worn item for its stats. The page fits the game window with no scrolling, the hero's picture in the middle (a placeholder until there is art), stats on the right (attributes, damage with where the bonuses come from, range, speed, energy, ultimate). **Evolutions**: the evolution tree, from the base hero to each form with its attack and ultimate.
- **Inventory screen** (main menu, under Heroes): every item you own as an icon on a grid, framed in the rarity colour. Worn items come first. Hover one for its rarity, slot, archetype, bonuses, who wears it and its price; click one to sell it.
- **Attributes:** strength, dexterity and intellect. Every hero has all three and one of its own (Warrior, Paladin and Shaman strength; Hunter and Rogue dexterity; Mage, Druid, Priest and Warlock intellect; evolved forms keep it, except a form with its own `attribute`: the Animalic Druid is dexterity, and the two values swap so nothing is lost). Each point of a hero's own attribute is +1% increased damage (`ATTRIBUTE_DAMAGE`). Every point of every attribute also has side effects (`ATTRIBUTE_EFFECTS`): **strength** +0.25% range and 0.1% penetration (a share of armor ignored, and points off every resistance, never below 0), **dexterity** +0.1% crit chance and +0.005 crit damage, **intellect** +0.3% cast speed and +0.5% energy from attacks. Item and relic bonuses Brawn, Finesse and Insight give a named attribute, Prowess the main one (it follows a form that changes attribute). Heroes start with 10 in their own attribute. **Each hero level** gives +3 to its own attribute, +1 to the other two, and +1% range and attack and cast speed (`HERO_LEVELS.perLevel`), so a level 10 hero has 37 in its own attribute (+37% damage).
- **Energy and ultimates:** every hero has an energy bar (blue under the hero; gold and glowing when full). It fills by `energyPerAttack` per attack and `energyPerSecond` during waves; the defaults are in `ENERGY` in `data.js` (2 per attack, so about 50 attacks to an ultimate; 0 per second), and both are ordinary stats that talents, relics and items can change. When the bar is full, the next attack is the ultimate. An ultimate that puts a buff or a lasting state on the caster (Frenzy, Rally, Heresy, Blessing, Ancestral call, Nature's grasp, Enrage, Crescendo, Doom, Demon gate: `buff` or `active` on the ultimate) is not cast again while that lasts; the bar waits full.
- **Hero levels:** during a match, every hero on the field gains XP from each kill (Grunt and Runner 1, Brute 3), whoever landed it. Level 2 takes 10 XP and each level after takes 2 more, so level 15 comes near the end of level 1-1 and level 30 (the most) around wave 26. Each level adds +3% damage. The rules are `HERO_LEVELS` in `data.js` (set `perLevel` to `[]` for no bonus). Levels show as a badge on the hero, on its card and in the hero panel.
- **Hero cards** (bottom bar) are small: the name with the level next to it, and "150 gold · place it" until the hero is on the map (the price turns red while you cannot afford it). A hero with no evolution left has no card any more (select it on the map).
- **Hero panel** (select a hero on the map): the name and level; under it damage dealt, kills and ultimates this match (with icons); XP, and energy right under it; strength, dexterity and intellect (the hero's own attribute in its colour: strength red, dexterity green, intellect blue; hover one for where it comes from); then **Stats**, one line each with its icon (hover a line for its base value and every bonus: the attribute, Talents and Items each as one line, each relic, the hero level, buffs); then **Items**, the hero's gear as icons (hover one for its item level and bonuses). What the ultimate does is on its icon in the hero's card. The panel fits without scrolling.
- **Evolution:** once a hero reaches the evolution's level (10 for now), an **▲ Evolve · 500** button pops up above its card, dimmed until you have the gold. Clicking it (or E with the hero selected) opens the evolution picker: like the relic picker, it pauses the game and shows the three forms side by side; Cancel or Esc closes it. Every evolution gives +25% to all the base hero's stats: damage, range, attack and cast speed and the three attributes (`EVOLVE_BONUS`). Every hero chooses one of three forms:
  - **Berserker** (Warrior): swings twice in quick succession (0.15 s apart, counting as one attack for energy), and every hit makes the enemy bleed. Ultimate *Frenzy*: +50% damage and attack speed for 5 seconds.
  - **Commander** (Warrior): throws the sword in a straight line out to its range (base 110), hitting every enemy in the way once. Ultimate *Rally*: for 5 seconds, every hero within 220 px (the Commander too) gets double energy per attack (shown as sparks drawn into them; his war banner stands as long as it lasts).
  - **Sentinel** (Warrior): the normal swing. Ultimate *Barricade*: puts a wall on the path just ahead of the enemy it attacked; for 1 second, enemies pile up against it (a zone of type `barrier`).
  - The **Hunter**'s own ultimate is *Piercing shot*: charges for a moment, then an arrow flies straight through every enemy in line for 3x a hit; it replaces the normal arrow (an ultimate with `replaces: true`).
  - **Ranger** (Hunter): arrows fly straight at the target and on, through every enemy in their way, to a little past his range (`js/engine/kits/hunter.js`). Ultimate *Ricochet ring*: a ring on the toughest enemy in range for 2.5 seconds; he shoots into it, and an arrow that flies in cannot leave: it bounces off the edge, 20% faster each time, hitting the enemies inside again and again (each at most every 0.2 s) until the ring ends.
  - **Boomerang** (Hunter): throws the old Thief's boomerang (it flies faster with attack speed). Ultimate *Spinning blade*: a boomerang circles him for 6 seconds, hitting everything it touches for 3x a hit (`ORBIT_SCALE`); several at once are spaced evenly around the circle.
  - **Poacher** (Hunter): arrows deal toxic damage. Ultimate *Toxic traps*: lays 3 traps on path tiles in range: under the enemies in range first, then toward the entrance (`groundSpots` in `ultimates.js`); an enemy stepping on one makes it burst for 4x a hit of toxic damage to everything close by (at most 6 traps at once, see `TRAP` in `ultimates.js`).
  - **Fire Mage:** fire bolts that always burn. Ultimate *Inferno*: sets every enemy on the map on fire.
  - **Cold Mage:** cold bolts that slow enemies to half speed (the old Frost Mage chill). Ultimate *Blizzard*: freezes every enemy on the map for 1 second (`BLIZZARD_FREEZE` in `js/engine/ultimates.js`).
  - **Lightning Mage:** lightning bolts that always shock. Ultimate *Storm*: for 3 seconds, strikes every enemy around the Mage (1.3× its range) every half second for half a hit, shocking them.
  - **Rogue** (base): strikes twice in quick succession (like the Berserker's double swing), dexterity, 10% crit chance. Ultimate *Mark*: every enemy on the map is marked for 6 seconds; hits against a marked enemy, from any hero, get +25% crit chance and +50% crit damage (`MARK`).
  - **Assassin** (Rogue): teleports behind the strongest, toughest enemy in range (the one with the most life left) and strikes it once, for double damage (range 130). Ultimate *Shadow clones*: clones appear behind every enemy on the map and strike each one twice.
  - **Toxicologist** (Rogue): throws two toxic daggers at the strongest, toughest enemy in range; each one poisons. Ultimate *Poison flask*: a bottle lands where that enemy is and leaves a puddle for 6 seconds that poisons every enemy in it once a second (`POISON_POOL`).
  - **Alchemist** (Rogue): throws two concoctions at the strongest, toughest enemy in range: a fire one that burns, then a toxic one that poisons. Ultimate *Flammable puddles*: 3 puddles on the path (under enemies in range first, then toward the entrance) for 8 seconds; enemies in them move at half speed, and a burning enemy in one makes it explode for 3x a fire hit to everything within 64 px (`OIL`).
  - **Druid** (base): a spell caster (intellect, cast speed) that shoots thorny bolts of physical damage; each hit has a 15% chance (`rootChance`) to **root** the enemy, holding it in place for 1 second. Ultimate *Nature's grasp*: for 6 seconds every hero within 180 px (the Druid too) gets +10% chance to root the enemies it hits (`GRASP`; a green ring shows on them).
  - **Animalic Druid** (Druid): the bolt is replaced by a **wolf** that runs after the enemy furthest along the path within the Druid's range and bites everything in a cone in front of it; its bites bleed, and they are the Druid's hits (damage, crits, ailments, energy, the damage meter), at the Druid's cast speed. Without a target it trots back to the Druid. Ultimate *Enrage*: for 6 seconds the wolf is bigger, with twice the reach and twice the damage (`WOLF`, `ENRAGE`).
  - **Naturist Druid** (Druid): grows a patch of **thorns** on the path just ahead of the enemy furthest along within range, one per cast (so cast speed grows them faster). Each patch lasts 1.5 seconds and hits every enemy standing in it for 45% of a hit four times a second; up to 8 patches at once (`THORNS`). Ultimate *Bramble spikes*: every patch erupts, hitting each enemy standing in one (or right next to it) once for 4x a hit, however many patches it stands in (`SPIKES`).
  - **Lunar Druid** (Druid): **moonlight** beams every enemy in range at once for 70% of a hit of cold damage each, slowing them for 1 second (`MOONBEAM`). Ultimate *Moonfall*: a moon falls where the targeted enemy will be in 0.6 seconds and smashes everything within 70 px for 5x a cold hit (`MOON`).
  Evolutions are data: a hero's `evolutions` is a list of steps `{ level, cost, choices }`, and each choice can change the name, colour, damage type, ultimate, on-hit effects and stats (see `evolvedDef` in `data.js`). Ultimates are registered in `ultimates.js`; areas like the storm are zones in `js/engine/zones.js`.
- **Items:** every boss you defeat drops an item, a win drops one more, and a loss has a chance (up to 50%, more for surviving longer). Item find from talents adds to the chance. The server rolls the drops, so they cannot be faked. Equip items on the hero's page (Heroes screen).
- **Item level:** 3 × the level you beat (on a loss, the level below; levels count 1 to 25): item level 3 from level 1-1, 6 from 1-2, up to 75 from 5-5. Every stat on an item counts 0.5 + 0.05 × its item level times: item level 3 gives 65%, 10 gives 100%, 30 gives 200%, 75 gives 425% (`ILVL` in `js/content/items.js`). Items from before item levels count as 10, so they keep their values. Tooltips start with the item level and the multiplier; the bonuses and the item's own stat show at their scaled values.
- **Gear:** five slots per hero: helm, body armour, legs, boots and a trinket (`SLOTS` in `js/content/items.js`). Item types: Helm, Body Armour, Leggings, Boots, and the Power Charm (a trinket with +5 damage of its own).
- **Item rarity and bonuses:** items have the relic rarities (Common 55%, Uncommon 28%, Rare 13%, Epic 4%). A Common item has at least 1 bonus, an Uncommon 2, a Rare 3, an Epic 4; each further bonus has a 30% chance, up to 4 (`ROLL`). An item never has the same bonus twice.
- **Bonuses are hero relics only:** damage, range, speed, crits, energy and the minion relics (`ITEM_BONUSES`: relics whose modifiers all work on heroes). Gold, XP, lives and relic luck (Prospector, Tax collector, Compound interest, Four-leaf clover, Reinforced gate) no longer roll on gear; old items that have one show it greyed out as "no longer works on gear", and it does nothing. Bonuses help only the hero wearing the item, and only if it has the tags (Whetstone needs a melee hero).
- **Bonus ranks:** each bonus has its own rank, 1 to 4, rolled separately; a rank 3 Whetstone gives what a Rare Whetstone relic gives. The item's rarity does not decide the ranks but makes higher ones likelier (`ROLL.rankWeights`, in %, ranks 1/2/3/4): Common 70/22/7/1, Uncommon 45/35/15/5, Rare 25/35/28/12, Epic 10/25/35/30. So a Common item can roll a rank 4 bonus and an Epic one a rank 1. Tooltips and the hero page show each bonus in its rank's colour (white, green, blue, purple) with its rank. The server rolls the ranks in `finish_run` and stores them in `player_items.bonus_ranks`; items from before ranks count each bonus at the item's rarity. Items from before rarities are Common with no bonuses, and an old single item becomes the hero's trinket.
- **Item types:** every slot has a plain item (Helm, Body Armour, Leggings, Boots, Power Charm) and one per archetype: **melee** (Great Helm, Plate Armour, Plate Greaves, Sabatons, Bloodstone Ring), **projectile** (Leather Hood, Leather Jerkin, Leather Trousers, Ranger Boots, Feather Charm), **spell** (Circlet, Silk Robe, Silk Wraps, Silk Slippers, Arcane Amulet) and **minion** (Beast Mask, Hide Armour, Fur Leggings, Fur Boots, Fang Necklace). On an archetype item each bonus has a 60% chance (`ROLL.affinityChance`) to come from that archetype's bonuses (`AFFINITY`: melee Whetstone, Wide swing, Quick hands, Cruelty; projectile Fine arrows, Long barrels, Quick hands, Keen edge; spell Arcane focus, Split bolt, Quick incantation, Battle focus; minion Pack leader, Feral haste, Hunting instinct, Savage bite), else from all of them; bonuses never repeat. Tooltips name the archetype. The server keeps each type's archetype (`item_types.affinity`) and each bonus's archetypes (`item_bonuses.tags`), generated from `js/content/items.js`.
- **Selling items** (Inventory): click an item, then Sell, then again to confirm; it is gone and its price goes to your account gold. Worn items have to be taken off first. The price is a base by rarity (5, 15, 40, 100) plus 5 gold per bonus rank (`SELL`, `sellPrice`); the server's `sell_item` works out the same price itself (`item_price`) and checks the item is yours and not worn. Tooltips show the price.
- **Talents:** you get 1 talent point per account level, and the account level stops at **100**, so a player at level 100
  owns all **100 talents**. They are shared by every hero and laid out as **20 tracks of 5**, taken in order: the first
  three are the same (the track's two stats, for example Melee: +3% melee damage and +2% melee attack speed), the fourth,
  the **mastery**, gives more of both (+9% and +6%), and the fifth, the **notable**, is only the track's unique effect.
  Respec is free.
  - **Combat** (left column, 12), by type. The main types: Melee (damage | attack speed; notable *Deadly Strikes*: melee crit
    chance is rolled twice), Projectile (damage | range; *Deadeye*: more damage the farther the target), Spell (damage | cast
    speed; *Arcane Flow*: a chance to cast again), Minion (minion damage | minion speed; *Bloodbond*: a minion's kill gives its
    hero 3 energy). The damage types: Physical (damage | armor penetration; *Relentless*: +10% damage for every second an
    enemy has been in the hero's range, up to +100%, starting again when it leaves), Fire, Cold and Lightning (damage of that type |
    penetration; *Pyromancy*: burning enemies stagger, *Hoarfrost*: every 5th cold
    hit on a chilled enemy freezes it for 1 s, *Thunderstruck*: shock jumps; their mastery adds the ailment's chance), Toxic (damage | poison chance; *Plaguebearer*:
    stronger poison, poisoned enemies cannot heal), Shadow (damage | corruption chance; *Shatter Will*: corruption lowers
    defenses), Holy (damage | added holy damage; *Judgement*: a killing holy hit passes its extra damage to the nearest enemy).
    Last, Energy (energy per second | duration; *Second Wind*: a 20% chance to keep the energy when an ultimate is cast).
  - **Quality of life** (right column, 8): Economy (interest and its limit | wave gold; *Compounding*: double interest on a boss
    wave), Merchant (cheaper relics | cheaper rerolls; *Grand Bazaar*: a 4th relic to choose
    from), Relics (rerolls | banishes; *Relic Hunter*: a free reroll every wave), Training (heroes start at a higher level |
    evolve earlier and cheaper; *Veterans*: the first evolution of each match is free), Rewards (gold | XP at the end of a
    match; *Pioneer*: +50% of both on a level you have not cleared yet), Loot (item rarity luck | item find; *Hoard*: once per
    match, reroll one item you found), Head Start (starting gold | lives; *Second Chance*: the first life lost each match is given back), Bounty (hero XP |
    gold per kill; *Trophy Hunter*: heroes get twice the XP from bosses).
  - Crit chance and crit damage are no longer talents (items and relics still give them). Pioneer and Hoard are applied by the server: `finish_run` adds Pioneer's bonus, and `reroll_drop` rerolls one item
    of a finished run (only one, only an item from that run that is not worn, within an hour); the end-of-match screen shows a
    **Reroll an item** button for it.
  - Hero talents target **tags** (melee, projectile, spell, fire...), so they reach every hero with the tag, evolved forms included.
  - **The screen:** every track at once, in two columns. Click a talent to take it and the ones before it in its track (the
    tooltip says how many points); click a taken one to give it back with the ones after it.
  - Talent ids start with `t6_`; `supabase-update.sql` refunds points spent in any older tree.
- **Timed buffs:** Frenzy and Rally are buffs on the hero (`h.buffs`, added with `w.addBuff`). They are modifiers that last a few seconds; getting the same buff again refreshes it instead of stacking. The hero panel lists them as "Buff", and a coloured ring shows around the hero while one is active.
- Talents, items, evolutions and relics are all modifiers, so they stack, and the hero panel shows where each bonus comes from. Bonuses from the same source are shown as one line whatever their rarity (a Common and a Rare Sharpened rounds: "+15% · Sharpened rounds ×2"), and the relic strip shows one chip per relic with the copies added together. All talent nodes count as one source, so each stat has a single "Talents" line (for example "+16% · Talents ×3").
- **Match relics** (since v0.88): each offer is a stat relic from `data.js` (`RELICS`, the same ones that are item bonuses) at a rarity, and copies add up; or, about 1 offer in 100, a **Legendary relic** (`MATCH_RELICS` in `match-relics.js`): 27 rules for the player's own heroes, with no rarity and never twice. Some are only offered when your heroes fit (`needs`: what their kits do, `hero-kits.js`: burn, chill, shock, poison + corruption, fire + shock, ailments, damage over time). Stat relics are plain numbers only (Split bolt is the one exception): the old rule relics (`gearOnly`: Executioner, Momentum, Thunderhead...) are only item bonuses, and the retired ones (`RETIRED` in `data.js`: First blood, Giant slayer, Shatter, Trophy hunter, Tempo, Dark pact, Blasphemy, Holy water) are never offered and never rolled on new items, but keep working on the items that have them (`ITEM_BONUSES` in `items.js`).
- **Relic rarities** are whole multiples of the Common version: Uncommon 2×, Rare 3×, Epic 4×. Relics are written at Common strength in `data.js`. Odds: Common 55, Uncommon 28, Rare 13, Epic 4, Legendary 1 (weights, `relicTier`); relic luck raises the rarer ones.
- **Relic strength:** relics are 15% of their earlier values (`RELIC_POWER` in `data.js`, one number to tune them all), for example Sharpened rounds +3.75% damage per Common. Exceptions: **Prospector** is a 25% chance (per Common) of +2 gold per kill; chances add up, and past 100% it rolls again (200% is a sure +4, 250% is +4 and a 50% chance of +2 more). **Compound interest** keeps its full strength (5% up to 60 gold per Common), **Tax collector** is half its old value (+25% wave gold), **Reinforced gate** gives whole lives (1, 2, 2, 3), and **Split bolt** is a 15% chance per Common of hitting one more target.
- **Relic prices:** 48 gold, then 12 more for each one bought (48, 60, 72...), with no cap (`RELIC_PRICE`). Merchant talents make them cheaper.
- **Ultimate relics** (`js/content/legendaries.js`, since v0.89): after the first boss wave that is not the last (wave 28 of a 55-wave level; in endless, the first boss once a hero has evolved) each player picks one, free and once per match, from one card per evolved form it has on the map. The id is the form's id (`p.legendary`); `statsFor` puts it on that player's hero of that form (`h.urelic`), and the attack or ultimate asks `relicOf(hero, form)` where its effect happens. Since v0.92 each one pushes its form's role (`role`: damage, support or control); none uses the passives' shapes any more.
- **Rerolls and banishes:** rerolls are free while the Relics talents give you some, then cost a quarter of the relic's price (a quarter more each time; Merchant talents make them cheaper). Banishes come only from the Relics talents; without any, the button is not shown. The relic picker shows each offer as a card in its rarity's colour, with the relic's icon big above its name, and the odds under the cards.

## Changes from the design notes (Nov 10)
- **Hunter tree renamed:** the Ranger is now the **Hunter**, and its forms the **Ranger**, **Boomerang** and **Poacher** (the ids stay ranger, marksman, boomeranger and hunter, so saves, art and talents keep working).
- **Energy** is a tenth of what it was; **buff ultimates** wait while their buff lasts (see Energy and ultimates).
- **Scaling:** attributes have new side effects, levels raise every stat, evolutions give +25% to all stats, and the swing arc stat is gone (Wide swing is no longer a relic or an item bonus; the Martial cluster gives melee attack speed instead). See Attributes.
- **Damage** rolls between a min and a max; **armor and resistances** work alike; enemies are slower; "toughest" means the toughest kind first. See Damage types and Defenses.
- **Duration** relic (and item bonus): +7.5% (Common) to the duration of buffs, debuffs and damage over time, stat `duration`. Effects take it from the hero that applies them (`applyEffect(e, id, eff, by)`, `addBuff(..., by)`).
- **Relic icons** (`python3 art/relics.py`, `relicIcon()` in sprites.js): one per relic, on the relic chips and in the picker.
- **Pixel UI:** a pixel font, framed panels and buttons, a logo, a menu background, level pictures and icons everywhere (see Art).
- **Kits:** Heresy (+100% when paid), Purge (armor and resistances alike), Occult (no damage), locusts (whole path), Witch Doctor darts (unlinked first), totems (never replaced; surge pulses 3 times), Infernal (knockback, no golem), Hellfire (spreads), Incantation (smaller aura, range 70), Crusader (can stand on the path, and then rides only along it).
- **Texts:** attack descriptions describe only the attack, ultimate tooltips only the ultimate, and the hero tooltip the hero (its attribute, delivery and source, tags, damage type). Ultimates that deal damage of their own write it as `{N}` in their description; `ultDesc()` shows it as the number it deals with the hero's stats ("about 156 damage"); "x2 damage" is kept for boosts to an attack the hero already makes. "At level 10, choose a path" is gone from the descriptions.
- **Choosing heroes for a level** starts with none picked; you can clear them all, but Start waits for at least one.
- **Balance (bot):** lineups of three at a level-10 player win levels 1 and 2 every time and level 3 about two times in three; levels 4 and 5 are out of reach for the bot now (they reach waves 21 to 27). Solo heroes have a harder time on level 2 than before, since ultimates are now rare. The bot no longer evolves into the Occult when it plays alone, since that form deals no damage.

## Purge's window in glowing yellow (Dec 23, v0.191.4)
Alin on the Inquisitor's ultimate: "It looks good, I would change the colors on the floor with just glowing yellow." Art only: no
rules, no SQL.
- **The floor** (`js/game/fx/purge.js`): the window's red, blue and gold panes are all one yellow now, lighter towards the middle
  of each pane, as if lit from inside. Each lit pane also throws its light on the ground around it, in four soft steps that breathe.
- **It fills from the middle to the edge**, as one circle with a bright front, instead of a slice for each enemy: "it should fill
  from middle to the edges", "at the same time as the rays and the shields, not after those are done". The light starts with the
  first ray and reaches the edge as the last shield breaks, with one enemy or a crowd.
- **Shorter:** over at 1.5 s, before 2.45 ("already everything is in place at second 1, and it should end around 1.5"). Every shield is
  broken by 0.95 s, however many enemies there are, the window blazes at 1.1, and the armor, the glass and the edge are gone 0.4 s
  later. Purge's mist on the enemies follows right after.
- The last blaze floods the ground with the same yellow, and the glass that flies apart is yellow too.
- **Speed:** with 16 enemies about 3 frames a second more than before in the test browser (x1: 41, before 38; x3: 34, before 31).

## The Commander's Rally: the war banner (Dec 23, v0.191.3)
The Commander's ultimate, remade: the first effect made the new way (`EFFECTS-WORKFLOW.md`: the idea in words, a rough version,
then the finish). What Rally does is the same: no rules, no SQL (engine version still 75).
- **What you see** (`js/game/fx/rally-banner.js`): his war banner drops from the sky in a pillar of light and sticks in the ground
  beside him; the floor breaks open and light stays in the cracks. It snaps open and a gust of wind runs out to exactly his reach,
  its front glowing blue with the banner's energy, nearly white at the edge; behind an ally it is plain air again: he took it.
  Each hero the gust hits, nearest first, fills with light from feet to head in a flash that leaps out over the top; then comets
  of light are drawn into them as long as the buff lasts. The banner has a heartbeat: its lily lights up and the light runs down the
  pole into the ground. When it is nearly over the light goes out of the flag and comes back; then it vaporizes from the top down,
  its flakes tumbling up, and the pole burns down like a fuse. The Battle standard's longer reach and Duration show by themselves.
- The banner stands on the board (`layer: 'stand'` in `pixelfx.js`): heroes and enemies in front of it are drawn over it. Cast
  again while it stands, the old one goes as the new one lands.
- **Gone:** the blue ring with rank chevrons, the ribbons to each hero, the small banner over each head and the chevrons rising
  round them (`rallyCall`, `rallyMark`). With "Fewer effects" on, only the plain ring on each hero shows, as before.
- In the studio the slider `glow` sets how brightly the gust shines (1 in the match).
- **New tool:** `tools/fx-look.mjs`, big stills from the studio side by side, to compare an effect with a favourite piece by piece.
- Disney's rules: he raises his sword and a shadow grows where the banner will land (anticipation); it lands leaning and swings
  back, heroes duck and stretch (squash and stretch); cracks cool, rocks bounce, the ribbons and the cloth keep waving
  (follow-through); a fast drop and flash, a slow end (timing); rocks, leaves, comets and flakes fly on curves (arcs).
- **Speed:** quicker to draw than the old one: with 16 enemies at x3 its casts run at 41 to 48 frames a second, before 18 to 43.

## Purge, judged by the light (Dec 22, v0.191.2)
The Inquisitor's ultimate, remade in the first practice round of the effects training: "Purge should strip enemies of their
defenses in a holy way, since the inquisitor is a member of the church." Art only: no rules, no SQL.
- **What you see** (`js/game/fx/purge.js`): the mace strikes and a church's rose window is drawn on the ground in thin gold, out to
  exactly her reach. A shaft of light falls on each enemy in it, nearest first: its shield shows, cracks, and its armor floats up
  the light, steel to gold to white. Every enemy stripped fills its part of the window with coloured glass; when it is full it
  blazes and the glass flies apart. The blaze is the end: crosses stamped on the enemies after it were tried and taken out.
- The light walks with its enemy (one small effect riding on each, up to 16, the nearest); the enemy is drawn lifted a little,
  flashes and lands (`juice.js` `raise`, `flash`). The Purged mist starts once the window has broken, with no second shield.
- Disney's rules: light is drawn into the mace and a thin line comes before each shaft (anticipation); shields stretch in, the
  enemy lands squashed; dust, plates and glass carry on after; fast to strip, the blaze held; armor and glass fly on curves.
- **Speed:** turning an effect into its picture (`js/game/picture.js`) is about 2.4 times faster, for every effect, with the same
  pixels. With 16 enemies in it Purge was slower than the old one; its shields no longer work out pixels they don't have, and at
  x2 and x3 it keeps x1's pictures a second (`fps` in `playOn`), so it now matches the old one. An effect can start later and end early in a longer scene (`startIn`, `endAt` in `pixelfx.js`) and costs nothing outside it.
- The second look, chains tearing the shields off, stays in the studio (`game/purge-chains`) for another ability.
- The studio can stage a whole ultimate: its hero in the middle, enemies that react (`meta.stage`).
- `EFFECTS-WORKFLOW.md`: how effects are made from now on (idea in words, rough, finish), the check each must pass before it is
  shown, built from every past correction, and a score of corrections per effect. `tools/ult-check.mjs` is its match check;
  the lab can have 16 dummies.
- `EFFECTS-RECIPES.md`: recipes with numbers from Alin's favourite effects, and the rules the practice rounds add.
  `tools/fx-measure.mjs` measures any effect. `tools/serve.py` no longer refuses files when several pages load at once.

## The Storm without its clouds (Dec 22, v0.191.1)
- The Lightning Mage's Storm no longer has the ring of small thunderclouds circling its edge (`js/game/render.js`
  ZONE_SPRITE storm); the rain, the wind, the lightning on the edge and the bolts are unchanged. It is now one of his top
  picks (`EFFECTS-STYLE.md`), marked KEEP in `EFFECTS-PLAN.md`. No rules or SQL changed (engine version still 75).

## The first effects brought up to his picks, CLOUD-TASKS 1-8 (Dec 21, v0.191.0)
Done overnight in a cloud session from `CLOUD-TASKS.md`, one commit per task; each is a proposal for him to look at in the
studio. No rules or SQL changed (engine version still 75).
- **The ultimate's reach** (`ultReach`, `fx/warriors.js` REACH: the Commander's Rally and the Lunar's Moonfall): no plain
  hoop. Light gathers, a white-hot band runs out over a lit floor, then a crisp dotted rim (the lightning surge's) holds at
  the reach with the hero's symbol riding it and turning slowly: rank chevrons (royal), crescents (moon), claw rakes
  (blood), roots and leaves (leaf).
- **The ultimates' stream** (`stream`, `fx/druids-ult.js` LINK, every hero's weapon-to-target stream): fluid like Soul
  drain. It sways, the bend running down it; it swells in the middle and thins at both ends while waves run along it; bright
  dashes ride it, quicker near the end; each tint carries its own small symbol on a dark bead (`TOKEN`: a plus for gold, a
  diamond for sand and ember, a drop for blood and venom, a crescent for moon, a star for azure, a fang for amber).
- **The Rally** (`rallyCall`, `fx/forms-ult.js`): the ribbons to each hero sway, swell and thin the same way. The mark over
  each hero (`rallyMark`) is now the Commander's banner: it drops in on its pole, lands with a squash and a white flash, and
  its cloth waves (a gold chevron, a swallowtail end).
- **The Assassin's shadows return** (`shadesReturn`, `fx/rogues-ult.js`): each stays joined to its clone until it lands,
  wide and dark where it is torn off, thinning toward her, swaying, shadow smoking off it, a wisp dragged faster and
  faster; she swells with each shadow she takes back, then breathes out.
- **The Fire Mage's explosion** (`fireRing`, `fx/mages.js` FIRE_RING): the Totemist's flat fire ring (one band, flat flames
  pointing out, a warm tint, a crisp rim closing into a circle). The Infernalist's hellfire keeps its old wall. `SURGE`
  takes `top`, where its light gathers.
- **The Blizzard's frost** (`frostNova`, `fx/frost.js`): flat like the totem breath: a wave of 3 see-through shades with
  hard steps, a crisp dotted rim, and hundreds of small ice bits popping up white as it passes; no crystals standing up
  out of the flat frost.
- **The enraged wolf's reach** (`rageRing`, `fx/druids.js`): a lit amber floor, a crisp rim over the licking edge, and claw
  rakes riding it, beating with its rage.
- **The Witch Doctor** (`fx/voodoo.js`): the link between enemies is a living stream (sways, swells and thins, a bright core
  where it is thick); the swarm of flies breathes, swelling and drawing in, its edge thinning as flies roam out.
- Disney's rules in each: a gather before every burst (anticipation); bands thick then thin, the banner's squash, streams
  swelling (squash and stretch); rims held, tails running in, bits winking out (follow-through); quick bands, slow holds
  (timing); streams on bent, swaying curves, bits hopping on arcs (arcs).
- Tests: one per task in `tests/pixelfx.test.mjs`.

## The Totemist's ultimate, faster effects, the Witch Doctor fix, the effects style guide (Dec 21, v0.190.0)
Worked out live in the effects studio, one small step at a time. No rules or SQL changed (engine version still 75).
- **Frost ultimate: the totem breath.** The library's Frost breath made round (`TOTEM_BREATH`, `js/game/fx/totems.js`):
  a white-hot core, a cold cloud rolling out to the reach in three flat shades of blue with hard edges (the game's look,
  like the lightning), a crisp dotted rim, streaks, puffs, snow, tumbling crystals and about 70 small ice bits that pop up
  as the wave reaches them. A crit adds a snowflake spinning up in the core, a star flare, a frost shockwave and ice
  shards. It keeps the surges' beats (0.06 s wind-up, out in 0.26 s, gone by 0.75 s). `shaman-fx.js` plays it for the
  frost surge.
  Speed: its cloud's noise is worked out once a frame on a polar grid, and the outer band it can't reach is skipped, so it
  takes about 8 ms a frame instead of about 40 (the ultimate was dropping frames).
- **Kept pictures** (`js/game/pixelfx.js`, a use with `cache: true`): the surges, the totem breath and the cold totem's
  nova are drawn once per look and their pictures kept (only the rows in use; the oldest dropped past 220 MB); later
  ones show the kept pictures. Their options now repeat exactly: one seed, and the first two pulses alike (the last one
  bigger and lingering). `prewarm()` draws them ahead, 3 ms a frame at most, as soon as a totem is planted, so the
  first ultimate does not stutter either. In the lab: the worst frame during the ultimate went from about 80 ms to 21 ms
  (first cast) and 14 ms (later ones).
- **Off screen:** an effect wholly outside the view (zoomed in) keeps its time but makes no pictures (`tickBoard`'s view).
- **Soft cap:** only while frames run slow (smoothed over 25 ms), the small common effects change pictures half as often
  and every other new one is left out; otherwise nothing is trimmed. (The old count caps, `CAPS`, stay off.)
- The fire ring's soot stain went (it hardly showed under the tint); the frost cloud is worked out per 2x2 block, its
  noise once a frame on a polar grid; the 7 lines from the frost core are gone.
- **Flat fire:** the fire ring's flames lie on the ground, pointing out (`flatFire` in `small-fire.js`), instead of
  standing up, so they match the flat circle like the frost and the lightning.
- **A fire front like fire:** each direction of the fire ring runs out at its own time and pace (many small tongues round
  the circle, not big lobes), the flames and the warm tint following that ragged front, and all of it closes into a perfect
  circle by the end of the run-out, all but small dents, which bigger, broader flat fires fill out past the full circle.
- **Effects style guide and plan:** `EFFECTS-STYLE.md` (the effects he picked as best and good, what they share, a
  checklist, the planes rule), `EFFECTS-PLAN.md` (every effect in the game, its ideal version and a priority) and
  `CLOUD-TASKS.md` (the overnight tasks for a cloud session).
- **Fix, the Witch Doctor's frame drops:** the heroes' ultimate stream (v0.185) was named `link`, the same as the Witch
  Doctor's link ailment, whose effect plays on every linked enemy by its name, again and again: about 60 big streams
  played at once. The stream is now `stream`; a test checks the name stays free. In the lab: 148 slow frames in 8 s, now 3.

## The effects studio: effects on their own, apart from the game (Dec 21, v0.189.0)
- New page `studio.html` (open it from the local server, or on the site as /studio.html). It shows one effect at a
  time at its size on the board, looping, next to an orc for scale, with no match, no account and no loading.
- Its settings are sliders, tick boxes and text fields, changed live. Up to 3 panes side by side (a liked effect next
  to a new one, or two versions). Speed x0.25 to x3, whole-number zoom, pause, one frame on, a time bar to scrub.
- Copy puts the effect's name and the changed values on the clipboard, to paste to Claude. Reload code (R) re-reads
  the effect files and keeps everything set (it lives in the address, so a link brings back the same set-up).
- Live: opened from `python tools/serve.py` (http://localhost:8765/studio.html), the studio reloads by itself within a
  second or two whenever an effect file is saved, so a change shows up while you watch. `tools/serve.py` is the plain
  Python server but it tells the browser never to keep old copies of the files (otherwise a reload can show old code).
- Nothing in the game changed. No rules, no SQL.

## Totems: the fire shoots three, the lightning chains, the cold is a circle again (Dec 21, v0.188.0)
- Rules changed (engine version 75): the fire totem shoots a fire bolt at each of the 3 nearest enemies every second
  (it was 1), each burning. The lightning totem casts chain lightning: it strikes the nearest, then leaps to the next
  nearest within 90 px of it, up to 3, 15% weaker each leap (it struck 3 at once, all from the totem). Numbers per
  hit are unchanged, so the fire totem deals about 3x what it did.
- The cold totem (it hits everything in its reach at once) shows a circle again: the cold drawn in, then a band of cold
  bursting out past its reach and settling back on it, flakes thrown out. The lightning bolts go totem → first →
  second → third.
- No SQL changes.

## The Totemist: a frost jet, quick marks on enemies, fire and frost surges like the lightning (Dec 21, v0.187.0)
Kept as they were: the fire jet, the lightning totem's attack and the lightning surge.
- The cold totem has its own attack: a jet of cold to each target (up to five), the fire jet's twin in ice colours, with
  ice glinting in it and a puff of frost where it lands. It replaces the thin ring of cold.
- What the fire and frost totems leave on an enemy is now built like the lightning's crackle and is just as quick: a
  squashed flash, flames licking over it with embers rising (fire), or frost shards snapping up round its feet with glints
  and falling flakes (frost), gone in about half a second. The flame column and the ice crust are gone.
- The fire and frost surges (the ultimate) take the lightning's shape: one band of fire or cold at the edge and jagged
  cracks of fire or cold running out to it from the totem, a lighter ground, a few flames or shards standing up from the
  edge. The rings in between are gone.
- Code: `fx/totems.js` (FROST_JET, TOTEM_SCORCH, TOTEM_RIME, a shared `jet` painter, SURGE), `shaman-fx.js`.
- Art only: no rules changed, no SQL changes.

## The ultimates' crits on the same rule (Dec 21, v0.186.2)

The last ultimates whose crits kept their old, smaller size now use the 2x rule (`fx/crit-look.js`):
- Archangel, Judgement: a critical sword lands twice as hard: its light, its white flash and the dome of air twice as
  big, 2.5 times the stone chips and sparks. The blade keeps its size.
- The Infernalist's meteor and the Lunar Druid's moon: a critical landing bursts twice as big with 2.5 times the rocks and
  sparks; the dust bank still stops at the real reach.
- Druid, Entangling roots: critical roots twice as tall and twice as many (10).
- The Fire Mage's wave of flame: twice as tall, 2.5 times the tongues. The Mage's Fusion orb: 2.5 times the sparks as it
  forms.
Art only: no rules, no SQL.

## Critical hits twice as big (Dec 21, v0.186.1)

"Crits still hard to see, make them 2x": a critical effect's main size is now 2 times a normal one's (was 1.7), and the gold
star on the enemy is twice as big (was 1.5). Still 2.5 times the particles. One number each (`js/game/fx/crit-look.js`,
`fx/crit.js`). Art only: no rules, no SQL.

## Critical hits stand out: bigger, more particles, one rule for all (Dec 21, v0.186.0)

"The crits are still hard to tell apart from a normal hit". Before, each effect had its own crit size, mostly 1.3 to 1.5
times a normal one, and in flight a critical shot was only 1.3 times as big. Now there is one rule for every hero
(`js/game/fx/crit-look.js`): a critical effect's main size is 1.7 times a normal one's, with 2.5 times the particles
(sparks, bits, flames). The ~60 places that set a crit size or a particle count use it; small details (a trail's
length, how long a fade takes) keep their own numbers. The gold star that cracks open on a critically hit enemy
(`fx/crit.js`) is half as big again, with 2.5 times the streaks. The freeze and the shake are unchanged. Art only: no rules,
no SQL.

## The Archangel, Gospel and Infernalist act out their ultimates (Dec 21, v0.185.0)

The last three forms of the pass. The Priest, Incantation, Warlock, Occult and Summoner are your favourites and the
reference for the others, so they are left as they are. Each of the three now raises her or his own weapon (the attack
drawings, `render.js` POSES), and a stream runs out of it (`game.js` streamTo). Art only: no rules, no SQL.

- Archangel, Judgement: she raises her staff and a stream of light rises from it to above the one she judges; the sword
  falls when it arrives (its picture waits, `kit-art.js`). The light sent up from her body ("call") is gone.
- Gospel, Conversion: her book blazes and a gold stream runs from it to the enemy she converts; the light wraps it as
  the stream lands. The spreading swell is gone.
- Infernalist, Infernal: he raises his staff's flame and sends a stream of fire up into the sky, then the meteor comes
  down on the biggest group.

## The Shaman's family acts out their ultimates (Dec 21, v0.184.0)

The same way as the other families: his own staff or hammer first (his attack drawings, `render.js` POSES), then a stream
from it to what it starts (`game.js` streamTo, fx/druids-ult.js LINK). What you asked for on Dec 19 stays: the Tornado, the
swarm of flies, the totems' pulses, the ground heaving. Art only: no rules, no SQL.

- Shaman, Tornado: he thrusts his blazing staff and the wind runs from it to where the tornado forms. The storm cast (bolts
  from the sky) is gone.
- Witch Doctor, Plague of flies: he flings out his hand and green plague pours from his skull staff to the gate, where the
  swarm sets off.
- Totemist, Totem surge: his staff blazes and blue power runs from it to every one of his totems.
- Earthcaller, Tectonic shift: he slams his hammer down as the ground heaves. The big white blob at the start is now a
  small flash (`fx/tectonic.js`), and the cast's white burst is gone.

## The Paladin's family acts out their ultimates (Dec 21, v0.183.0)

The same way as the other families: her own weapon first (her attack drawings, `render.js` POSES), then what it starts
(`fx/paladins-ult.js`). What you asked for on Dec 19 stays: the holy burning ground, the Heresy reaching every hero, the
Purge's mist and execution, the Crusader's great spear. Art only: no rules, no SQL.

- Paladin, Consecration: she swings her hammer overhead and slams it down; seams of holy fire run out from where it lands,
  and the ground catches fire as they reach its edge. The column from the sky is gone. (The ground already burns in the
  rules from the start; it and its first burns only show once the hammer has landed, `js/game/hide.js`.)
- Heretic, Heresy: she lifts her flail and a stream of red shadow runs from it to every other hero, nearest first; each
  takes the buff as it lands. This replaces the wall of black fire across the map.
- Inquisitor, Purge: she lifts her flail and gold streams run to every enemy she judges; the mist rolls out as they land.
  The burst at her is gone.
- Crusader, Spear throw: she throws with her own throwing drawing, a glint at her hand.
- The effects lab puts allies beside the Heretic, so the Heresy has someone to reach.

## The Druid's family acts out their ultimates (Dec 21, v0.182.0)

The same way as the other families: his staff first (his attack drawings, `render.js` POSES), the power gathering into it,
then what it starts (`fx/druids-ult.js`). What you asked for stays: the roots holding each enemy, the bigger wolf, the
thorns erupting, the falling moon. Art only: no rules, no SQL.

- Druid, Grasping roots: green gathers into his staff and runs down it into the floor; roots race over the floor to every
  enemy in reach, and each is caught as its roots arrive. The column from the sky and the big green ring round him are gone.
- Naturist Druid, Bramble spikes: the same gather down the staff; the thorns erupt once it reaches the floor, and her roots
  race to each patch as before.
- Animalic Druid, Enrage: he thrusts his staff at the wolf and an amber stream flies to it, bursting on it as it grows. The
  torn ring round him is gone (the wolf's own reach stays).
- Lunar Druid, Moonfall: he holds up his moon-orb and moonlight streams from it up into the sky, to the moon as it starts to
  fall.

## The Rogue's family acts out their ultimates (Dec 21, v0.181.0)

The same way as the other families: first what she does with her own hands (her attack drawings, `render.js` POSES), then
what she started answers her (`fx/rogues-ult.js`). What you asked for on Dec 15 stays: the Rogue's waves of knives, the
Assassin's shadow clones, the Toxicologist's pools, the Alchemist's puddles. Art only: no rules, no SQL.

- Rogue, Fan of knives: she throws with her own throwing drawing on every wave, a glint at her hand as each leaves it. The
  column of light from the sky is gone (`ult-cast.js` LOOK: quick).
- Assassin, Shadow clones: once the clones have struck, their shadows stream back into her, nearest first.
- Toxicologist, Poison flask: she throws the bottle, a splash of poison at her hand.
- Alchemist, Flammable puddles: she lobs a tumbling bottle for each puddle, and each opens where its bottle lands. The
  puddles still slow enemies from the start (the rules); they only show once their bottle lands.

## The Mage's family acts out their ultimates (Dec 21, v0.180.0)

The same way as the Warrior's and the Hunter's: first what the Mage does with the staff (the attack drawings, `render.js`
POSES), then the power gathers into its head and leaves from it (`fx/mages-ult.js`). What you asked for on Dec 15 stays:
the Inferno's red screen and burning enemies, the Blizzard's white wave from the feet, the Storm's rain and lightning.
Art only: no rules, no SQL.

- Mage, Fusion orb: draws the staff back and thrusts it; fire, frost and lightning spiral into its crystal and fuse, and the
  orb is born there before it flies. The column of light from the sky is gone (`ult-cast.js` LOOK: quick).
- Fire Mage, Inferno: raises the staff, embers spiral into its head, it flares, and a stream of fire arcs from it to every
  enemy, nearest first; each catches fire when its stream lands. The wall of flame across the map is replaced by the
  streams (the Heresy keeps its own).
- Cold Mage, Blizzard: frost spirals into the staff, then a white streak runs down it into the floor, where the wave starts.
- Lightning Mage, Storm: raises the staff to the sky and a bolt strikes it; then the storm.
- The Hunter's arrows (v0.179.0) now show their white core: the thick streams were drawn without it.

## The Hunter's family acts out their ultimates (Dec 21, v0.179.0)

The same way as the Warrior's forms: first what she does with her own bow or boomerang (her attack drawings, `render.js`
POSES), then what she started answers her (`fx/hunters-ult.js`). What each had and you asked for stays: the wind gathering
round the Hunter's arrow, the Ranger's ring of wind, the wind round the Boomerang, the Poacher's boiling pools. Art only:
no rules, no SQL.

- Hunter, Piercing shot: she draws and holds her bow while the wind gathers, then looses it. The column of light from the
  sky is gone (`ult-cast.js` LOOK: quick): an archer's power is in her bow.
- Ranger, Ricochet ring: she shoots one gold arrow into the toughest enemy, and her ring opens where it lands.
- Boomerang, Spinning blade: she throws it; a crescent of green air sweeps from her hand out to the circle, and the blade
  and its wind start there.
- Poacher, Toxic traps: she lobs three green arrows high, one after another, and a trap opens where each lands. A trap laid
  under an enemy still goes off at once (the rules), but its burst now shows when its arrow lands (`render.js` hideUntil).

## The Berserker, Commander and Sentinel act out their ultimates (Dec 21, v0.178.0)

Done the way the Ground slam was: first what the man does, played with his own attack drawings (`render.js` POSES, in
place of slamFrame), then the light answers him (`fx/forms-ult.js`). Art only: no rules, no SQL.

- Berserker, Frenzy: his rage is drawn into his chest, he throws his blade up and roars. Curved red shards of the roar
  burst out of him, one to each enemy in reach, which is shoved, red streaks flung off it. Steam pours off his shoulders.
  While the Frenzy lasts his eyes burn and steam keeps rising (`render.js` frenzyFace). The red ring is gone.
- Commander, Rally: he raises his sword, the light runs up it, sparks are drawn to its point. He gives the order: a star of
  light bursts off the point, then a ribbon of royal light leaps to each hero it reaches, nearest first, and his stripes
  land on them as it arrives. The wave out to its reach follows the order. The lab puts two more heroes near him.
- Sentinel, Barricade: he drives his sword into the ground; the floor splits round the blade and a seam of gold runs from it
  to where the stone bursts up, beating for as long as he holds it (he stays bent over his sword that long), then it shuts.
- Their ultimates no longer play the war-cry flames (`ult-cast.js` LOOK: quick). These ultimates don't hit, so they have no
  crit.

## The Warrior's Ground slam is a ground slam again (Dec 20, v0.177.0)

The giant magic sword of v0.176.0 looked rich, but "the ultimate lost its character". Now his swing and the ground are the
show (`fx/slam.js`, in place of `fx/blades.js`). Art only: no rules, no SQL.

- He does it himself: his overhead cut (the hand-timed `anim_warrior_attack`) plays for the ultimate, and he stays bent
  over the blow until the ground settles (`render.js` slamFrame). His basic attack still has no animation (`ATTACK_OFF`).
- The light runs up his raised blade, pebbles lift; a crescent comes down; great slabs stand up where it lands.
- The floor caves in as far as he reaches, with a broken rim; cracks lit from below run to each enemy and slabs burst up
  round it. Two aftershocks, each weaker, then the slabs drop and the cracks shut. A critical slam: everything bigger.

## The Warrior's Ground slam, a new look (Dec 20, v0.176.0)

The motion of v0.175.0 was right, the look was not: many small pale swords, nothing to look at first. Put next to Soul
drain and drawn again the same way: one thing in the middle, everything running into it, dark shapes with a strong blue rim
and a white heart. Art only: no rules, no SQL.

- A giant gold-hilted sword hangs over him, drops and stands at his back. Dark rifts with running light tear out to the
  enemies, and a small copy of the sword drops through each one and follows it (`fx/blades.js`).
- The copies break and their light flies back on bent paths into the sword's jewel, which swells with each; the blade fills,
  goes white and bursts. His reach is a thin turning ring. A critical slam: everything bigger.
- Gone: the rows of swords, the grey dust over him, the orange embers of his war cry, the old rifts (QUAKE_STAR).

## The Warrior's Ground slam, animated like Soul drain (Dec 20, v0.175.0)

A trial of the new bar: ultimates as alive as the Warlock's, not one burst that fades. Art only: no rules, no SQL.

- While his blade comes down, steel glints are dragged into it and pebbles shiver up (`fx/blades.js` SLAM_GATHER).
- The blow runs out along the cracks and swords burst out of the ground as it passes, up to a ring of them at the edge of
  his reach (SLAM_BLADES; the plain circle is gone). They quiver, and light beats out through them twice.
- They break from the edge inward; the splinters fly back on bent paths, faster and faster, into his sword, which flares
  with each and rings out at the last. A critical slam: bigger swords, more light.

## Gospel, the Archangel and the Infernalist, brought up to the favourites (Dec 20, v0.174.0)

The last of the list: every hero has now had the same pass (one strong colour, a shot to follow from the hand, something
that stays on the enemy, an ultimate that shows its full reach). Art only: no rules and no SQL changed.

- **Gospel**: her notes are big and edged, and fly with golden light streaming behind. The song stays on the enemy: a
  golden staff winds round it with the notes riding on it (`fx/saints.js` SONG_MARK). Bigger notes fly to the heroes she
  gives energy to. Conversion: a solid shaft of light, large feathers, a ring thrown out; the converted enemy keeps a
  turning pixel halo and leaves notes behind as it walks back (SPIRIT_LIGHT; it was a plain drawn circle).
- **Archangel**: a bigger arrow of light with two pairs of feathers and a golden tail. It stays standing in the enemy with
  light streaming up to the sky, then goes up in feathers (LIGHT_STUCK). Judgement: its reach is a solid band that thins
  away instead of breaking into dots, with thicker cracks.
- **Infernalist**: whoever his fire hits burns in dark red hellfire (the Inferno's flames in his own colours). The
  Infernal lands with a thick wall of fire out to the edge of its reach.
- **Speed**: the burnt ground under Hellfire and craters is worked out once and kept, not again every frame (about a third
  cheaper), and the Infernal throws up less dust. That pays for his new flames: his ultimate costs about what it did.
- Critical hits are bigger for all of these.

## The Shaman and his forms, brought up to the favourites (Dec 20, v0.173.0)

Sixth family on the list, with the same recipe: one strong colour, an attack to follow, something left on the enemy, and an
ultimate that shows its whole reach. Visuals only: no rules and no SQL changed (the engine stays 74).

- **Shaman** (electric blue): thicker chain lightning in a stronger blue, and the current keeps crawling over every enemy it
  hit. Tornado: thick blades of wind chase each other round the edge of its reach, and its lashes are thicker.
- **Witch Doctor** (spirit green): a new green of his own, bluer than goblin skin and grass, so it reads on both. The dart is
  bigger with a glowing tail. A skull in green fire hangs over the enemy it hits, then bursts. The links are thick twisted
  cords with beads of poison running along them. The flies' trail is a smooth bank of gas instead of scattered dots.
- **Totemist** (fire, ice and lightning): each totem's element stays on the enemy: flames, ice crystals or crawling current.
  The flame jet is bigger and the frost ring is solid. The white circle that flashed on every enemy twice a second now comes
  only with a critical hit or the Surge.
- **Earthcaller** (molten orange): the cracks are wider and glow longer. Stones with molten rock between them close round the
  enemy's legs, then crumble and roll away. Tectonic shift: a thick wave of molten rock crosses the map, and the stones
  catch each enemy as it passes.
- Crits: all of these marks are bigger.
- New file `js/game/fx/shamans.js`: the skull and the stones.

## The Paladin and his forms, brought up to the favourites (Dec 20, v0.172.0)

Fifth family on the list, with the same recipe: one strong colour, a blow to follow, something left on the enemy, and an
ultimate that shows its whole reach. Visuals only: no rules and no SQL changed (the engine stays 74).

- **Paladin** (gold): a solid golden swing. The hammer burns a sun into each enemy it hits: it bursts open, turns, then folds
  with a flash. Consecration keeps its look, with a thicker rim.
- **Heretic** (blood red and black): a deep red swing, and black fire with crimson edges burning on the enemy, licks breaking
  off the top. Heresy: a wave of black fire runs from him over the whole map, and each hero bursts into flames as it passes.
- **Inquisitor** (gold): a wide solid sweep and an open golden wound. The Verdict seals and their ring are bigger, so the
  stacks are easier to count. Purge: a thick golden wave out to his reach, where it closes like the bars of a cell; the mist
  is gold instead of grey, and thinner over the upper body so the enemy stays visible.
- **Crusader** (bright gold): a bigger spear with a tail of light from his hand, and a spear of light left standing in each
  enemy, quivering, then breaking apart. Great spear: its shove is now a thick wave of gold.
- Crits: the sun, the black fire, the wound and the standing spear are all bigger.
- New file `js/game/fx/paladins.js`: the sun, the black fire and the standing spear.

## The Mage and his forms, brought up to the favourites (Dec 20, v0.171.0)

Fourth family on the list, with the same recipe: one strong colour, a shot to follow, something left on the enemy, and an
ultimate that shows its whole reach. Visuals only: no rules and no SQL changed (the engine stays 74).

- **Mage** (fire, ice and lightning): the three shards fly bigger and drag thick ribbons of their colours. After the hit, the
  three circle the enemy, then draw in and pop. Fusion orb: a solid ring in the three colours marks where it will land, and it
  bursts in a ring of fire and a ring of ice, with flames, crystals and arcs standing on the edge. Everyone it catches gets the mark.
- **Fire Mage** (orange): a big fireball with a long tail of flame. It explodes in a ring of fire that shows how far the
  explosion reaches, and flames keep burning on the target. Inferno: a wall of flame runs over the whole map, and each enemy
  it passes is engulfed in flames as tall as its body.
- **Cold Mage** (ice blue): a bigger lance with a tail of frost. Crystals burst out of the enemy, stand a moment, then crack
  off and fall. Blizzard: the wave is thick and white, and the crystals it raises are about twice as tall.
- **Lightning Mage** (gold): thicker chain lightning, and current keeps crawling over every enemy it hit. Storm: a lit edge with
  lightning running round it, heavier rain, stronger wind, and bolts that splash where they strike.
- Crits: each of these is bigger and keeps its colour; the Storm's bolts now have a critical version too.
- Things shrink or thin out instead of fading, because fading turns into scattered dots at this pixel size. That includes the
  ice spikes on any frozen enemy and the Shaman's chain lightning. A mark's pace now follows the match's speed (`markOn`).
- New file `js/game/fx/mages.js`: the circling mark, the ice crust and the wave of flame.

## The Druid and his forms, brought up to the favourites (Dec 19, v0.170.0)

Third family on the list, with the same recipe: one strong colour, a shot to follow, something left on the enemy, and an
ultimate that shows its whole reach. Visuals only: no rules and no SQL changed (the engine stays 74; it only tells the
screen when the thorns erupt and whether it is a critical hit).

- **Druid** (spring green): the leaf is much bigger, flies point first and drags a thick tail of green wind. Where it lands
  it cuts, and vines wind round the enemy, open their leaves, then snap. Grasping roots: roots run out over the ground to the
  edge of his range, and living green roots climb each enemy to the waist, at the board's fine pixels, then break into leaves.
- **Naturist** (spring green): her attack now races over the floor from her to the patch, thorns popping up along it. The
  patch is mossy ground with a bright rim. Hits leave thorny vines on the enemy. Bramble spikes: the thorns are a little
  taller and much finer, the ring shows how far they reach, and a critical one is bigger.
- **Animalic** (amber): two rows of fangs snap shut on each enemy bitten and leave two open, dripping wounds. Enrage: a
  roar runs out to as far as the wolf hunts, the wolf gets an amber rim, and the ground it can bite is lit while it rages.
- **Lunar** (moon blue, light polish): the beams are bluer, a crescent stays on each enemy hit and then wanes, and
  Moonfall sends a wave of moonlight to the edge of its reach.
- Critical hits are bigger in all of these. New effects: `js/game/fx/druids.js`; changed: `roots.js`, `bramble.js`,
  `moonbeam.js`, and `REACH` in `warriors.js` (it can now grow roots).

## The Warrior and his forms, brought up to the favourites (Dec 19, v0.169.0)

The third family on the list. Only the drawing changed: no rules, no SQL, engine still 74. New pieces in `js/game/fx/warriors.js`.

- **Every blade swing** (the Warrior, Sentinel, Berserker, and so also the Rogue, Assassin and the Paladin's family): the band is
  thicker and stays a moment longer, with solid speed lines inside it instead of a dotted smear. A crit's keeps the hero's colour.
- **Warrior** (steel): each cut leaves an open wound that snaps shut. Ground slam: the blow runs out as a ring of light and lights
  the whole edge of his reach; the cracks are wider and stay lit about twice as long (1.8 s in all, 1.2 before).
- **Sentinel** (gold and stone): the floor breaks under whoever he hits, gold light in the cracks, rocks thrown up; gold wounds.
  Barricade: a much broader wall that lands with a ring of dust and gold light, and two jolts of the screen.
- **Commander** (royal blue): a bigger sword on a thick blue tail; it leaves blue wounds. Rally: a blue wave runs out to its whole
  reach with rank stripes marching inside it, and every hero it reached gets his stripes stamped over him.
- **Berserker** (blood red): his wounds drip to the floor and leave stains. Frenzy: a roar with a torn red edge rolls out, and the
  aura is now five flames off his head and shoulders (the single point looked like a hat).
- **Crits**: bigger swings, cuts, wounds, broken floor and sword, with their flashes, freeze and shake.
- Disney's rules: light gathers before a wave or the wall, the stripes drop in small (anticipation); they land wide and
  overshoot, waves start thick and thin out (squash and stretch); cracks cool, blood drips, dust rolls on (follow-through); blows
  fast, dust and rims slow (timing); rocks, blood and sparks fall on curves (arcs).

## The Rogue and her forms, brought up to the favourites (Dec 19, v0.168.0)

The second family on the list (27 heroes were left after the Hunter's). Only the drawing changed: no rules, no SQL, engine still 74
(one drawing call, the Assassin's old white zigzag, was taken out of `js/engine/behaviors.js`). New pieces in `js/game/fx/rogues.js`.

- **Rogue** (teal and steel): each cut leaves an open, glowing wound that snaps shut with a flash about half a second later. Fan of
  knives: bigger steel knives on silver tails, the ground they cover lit as a wedge with a wave of light for every throw.
- **Assassin** (violet): a streak from where she stands to where she strikes; her shadow and the clones are brighter, stand in
  violet fire and stay longer; her two strikes leave a crossed wound.
- **Toxicologist** (violet and acid, so he no longer looks like the Poacher): bigger knives on a tail of acid; violet fumes and
  two threads of acid climb the enemy after the hit. The poison cloud was drawn in flat strips seen from the side: it is now a
  round mound seen from above, with a ripple running out to its edge.
- **Alchemist** (fire and green): bigger bottles with a thicker trail; each burst marks all the ground it splashes. The oil is live
  now (it was an old picture): black with a moving sheen, an amber rim, bubbles, and a faint ring where the blast will reach.
- **Crits**: bigger cuts and wounds, knives, fumes, flames and splashes, with a star flash.
- Disney's rules: the wound swells before it snaps, the oil gathers before it spreads (anticipation); it overshoots and settles,
  the dash leaves long and thins (squash and stretch); wounds, fumes and sheen go on after (follow-through); dash and snap fast,
  oil and gas slow (timing); drops, smoke and threads curve (arcs).

## The Hunter and her forms, brought up to the favourites (Dec 19, v0.167.0)

"Every hero should have effects as amazing as" the Warlock's, Occult's, Summoner's, Priest's and Incantation's. What those five
share and the others lacked: one strong colour, a shot the eye can follow from the hand to the enemy, something that stays on
whoever it hit, and an ultimate whose whole reach shows. First family: the Hunter (the weakest). Only the drawing changed:
no rules, no SQL, engine still 74. New pieces in `js/game/fx/gust.js`.

- **A colour each**: the Hunter's wind is blue, the Ranger's gold, the Boomerang's green, the Poacher's is yellow-green poison (they
  shared one pale grey-blue).
- **Arrows** (Hunter, Ranger, Poacher): half again as big, dragging a thick tail of wind (or poison) with two bands twisting round it.
- **Hits**: a white cut, three blades of wind torn on through the enemy, then a small whirlwind left turning round it for about
  half a second (poison fumes for the Poacher).
- **Hunter's Piercing shot**: a bigger gale behind the great arrow, rings of air punched open all along its way so the whole lane
  shows, bigger bursts on the enemies, and the cast light is now blue like her wind.
- **Ranger's Ricochet ring**: a thicker golden wall, the ground inside lit, arrows on the ground pointing in (nothing gets out).
- **Boomerang**: a bigger wooden blade in a disc of spinning wind; thicker rings on the enemies; Spinning blade lights the ground
  it sweeps, with curved arms of air turning with the blades.
- **Poacher**: the burst fills its whole radius with poison; the trap pools glow, and a ripple runs out to their reach.
- **Crits**: all of these are bigger, with a longer tail, two more blades and a star flash.
- Disney's rules: a pinch before each cut and a small bright ring before it opens (anticipation); long tails, the flash flattened
  across the blow (squash and stretch); the whirlwind and the lane's rings live on after the hit (follow-through); quick arrows,
  slower whirls (timing); everything turns or bends (arcs).

## The evolutions' own effects, live (Dec 19, v0.166.0)

- **What was painted into the evolution sprites is now a live effect round the hero** (`js/game/fx/presence.js`), so new sprites can
  be clean. 17 forms: Assassin (violet smoke), Cold Mage (circling ice, snow), Earthcaller (circling rocks), Fire Mage and
  Infernalist (staff fire, burning hem, embers), Gospel (light from the book, notes, crosses), Heretic (violet fire round the flail),
  Incantation (staff sun, halo, motes), Archangel (staff light, feathers), Lightning Mage (arcs at the staff and hand), Lunar
  (crescent, stars, falling glints), Naturist (leaves and petals), Occult (runes round the tablet, smoke), Summoner (turning sigil,
  red sparks), Witch Doctor (ghost fire behind the skull, circling wisps), Toxicologist (dripping blades), Totemist (fire, ice and
  lightning on the totem). The other forms had nothing painted in.
- Drawn behind and in front of the figure at its own pixel size, mirrored with it, flaring on each attack and following the staff or
  hand through the attack's frames. "Fewer effects" turns them off. A new sprite only needs new positions in the `PRESENCE` table.
- The current sprites still have their painted effects too, until the new ones come.
- New `tests/presence.test.mjs`. No SQL change, no rules change.

## Chain lightning for the Lightning Mage, one crit rule, our camera's floor, faster effects (Dec 19, v0.165.0)

- **Lightning Mage**: her attack is chain lightning: it strikes at once, then leaps to 3 more enemies within 80 px for 35% of the
  damage. Her level 30 upgrade Arc: 5 leaps within 95 px for 50%. First-guess numbers. The old beam and its `chainHit` are gone.
- **Crits**: everything one attack hits shares one roll (`oneAttack` in `js/engine/combat.js`), also what lands later: meteors, the
  moon, traps, oil, thorns, roots, bursts. Every critical hit freezes and shakes the screen and plays its bigger look; at most once
  every 0.25 s (0.6 s for hits that tick), so a fast ultimate doesn't stutter (`critLands` in `js/game/game.js`).
- **The floor** (`js/game/fx/floor.js`): the pixelfx library is made for side-scrollers, so marks on the ground were thin ovals
  and debris landed on one line. Now a mark on the floor is a true circle, debris lands all over a patch of floor, dust rolls out
  all round, and rings round a body are rounder. New effects take `FLOOR`, `WRAP`, `FloorParticles`, `FloorBits`, `FloorDrops`,
  `scorch` and `stain` from there.
- **Frame rate** (`js/game/pixelfx.js`): effects draw a new picture at most 60 times a second (30 for the big ones), not on every
  frame of a fast screen; the ones born together take turns; finished effects give their canvas to the next ones; only the
  rows that changed are sent to the screen. Wide rings and discs and the Frost nova's wave visit only the pixels they colour.
- The Witch Doctor's ultimate is `flies` in the code too (it was still `locusts`).
- The rules changed (engine 74); the SQL did not.

## The Shaman's and his forms' attacks, hits, crits and ultimates (Dec 19, v0.164.0)

- **Shaman**: his lightning leaps from his staff to one enemy after another, striking each (`js/game/fx/storms.js`). His
  ultimate is now an attack, **Tornado**: it follows the first enemy for 3 s and hits everyone in it every 0.3 s.
- **Witch Doctor**: a poisoned blowdart with a trail; green threads and motes show who is linked. Plague of flies is a big
  swarm that leaves a poisonous trail (it really poisons, for 2.5 s) (`fx/voodoo.js`).
- **Totemist**: totems drop in and attack with fire, frost or lightning; Totem surge has its own pulse for each element
  (`fx/totems.js`).
- **Earthcaller**: the fissure tears open with light, stone teeth and rocks; Tectonic shift crosses the whole map, and enemies
  are thrown back as its wave reaches them (`fx/tectonic.js`).
- Critical hits are bigger in all of them. What plays when: `js/game/shaman-fx.js`.
- Every effect on the board is cheaper to draw: only the rows with something in them, unlit pixels copied as they are
  (`js/game/picture.js`); wide rings and discs visit only the pixels they colour (`fx/wide.js`).
- The rules changed (engine 73); the SQL did not.

## The Paladin's and his forms' attacks, hits, crits and ultimates (Dec 19, v0.163.0)
From his Dec 19 list. The effects are in `js/game/fx/oath.js`, built from the pixelfx library's holy and fire effects.
Rules changed: `ENGINE_VERSION` 72. SQL not changed.
- **Paladin.** The normal swing. **Consecration** is burning holy ground: a floor lit from within, a sun turning on it and
  flames round its whole edge, flaring with each tick. What it hits is set on fire (rule: it burns). A critical tick drops
  a column of light and a tall fire on the enemy.
- **Heretic.** The normal swing. **Heresy** puts small black flames with a crimson rim at the sides of every hero it helps,
  so it can be told from the other buffs; more and taller flames when he paid a life for it.
- **Inquisitor.** The normal swing (rule: it hits everyone in its arc, it was the toughest enemy only), and each hit adds
  Verdict. A ring of small seals circles the enemy, **one for each stack**; at 10 they turn white. The level 30 upgrade
  "Forked chain" had no more use and is now "Heavy sentence": each hit adds 2 Verdict.
- **Purge.** A ring of holy mist rolls out; a shield cracks in two over everyone it reaches (armour and resistances lost), and
  the mist stays round them as long as they are weakened. An enemy it executes is bound by chains, turns to gold, and
  breaks into light under a falling blade.
- **Crusader** (rule: a spear that flies). He throws a holy spear wrapped in an aura through everyone on its path, half a
  tile past his range; each one it passes gets the swing's cut.
- **Great spear** (rule: one crit roll for the whole throw, and it flies a little slower). A huge burning spear lands, stands
  in the ground quivering and burns out. Enemies slide back to the nearest wall, leaving skid marks; the wall cracks
  where they hit, with a freeze and a shake.
- Critical hits are bigger on every attack and ultimate that deals damage.

## The Warlock's, the Occult's and the Summoner's attacks, hits, crits and ultimates (Dec 19, v0.162.0)
From his Dec 19 list. The effects are in `js/game/fx/umbra.js`, built from the pixelfx library's shadow effects (Void orb,
Soul drain, Dark explosion) and its Summon rise. Rules changed: `ENGINE_VERSION` 71. SQL not changed.
- **Warlock.** He shoots a ball of darkness that leaves a dark, smoking trail; it bursts into a black star and splashes past
  the enemy. Curls of shadow pour off a Corrupted enemy for as long as the Corruption lasts.
- **Soul drain** (rule): drains every enemy in his range for 2.5 seconds (it was the toughest one, for 2), still 5x a hit each
  in all and +10% for each Corruption or Poison stack. The first that dies gives the heroes nearby 20 energy, once a drain.
  A stream of darkness runs out of each of them into a black heart that swells over him.
- **Occult.** The aura is Incantation's in darkness: a dark floor, a ring with runes, smoke off its edge, and rings of
  darkness that close over everyone each pulse Hexes. It deals no damage, so it has no crit.
- **Doom** (rule): a living bomb on the toughest enemy in the aura, until it dies (it was everyone in the aura, for 4
  seconds). Its carrier takes +50% more damage. The bomb grows, beats faster and cracks as the enemy's life runs down, then
  marks its reach on the ground. The death blows it up for 25% of the enemy's max life within 70 px (it was 10% within 50).
  While everyone in the aura carries a bomb, the full bar waits. Spreading doom still Dooms those it catches for 2 seconds.
- **Summoner.** Imps shoot small red bolts with a red trail (rule: real shots that fly, they used to hit at once; each rolls
  its own crit) and keep a little distance from the target so the shots can be seen.
- **Demon gate.** A summoning circle burns into the ground, the ground bursts and the Greater Demon climbs out in 0.9
  seconds (rule: it starts fighting, and its 8 seconds start, once it is out). Its claws have their own red hit.
- **The Greater Demon has new art** (Pixel Lab, `art/pixellab/build_demon.py`; sources in `art/pixellab/demon/`): charcoal
  and molten red in the Summoner's own style, half as tall again as a hero, at the heroes' pixel size. He breathes, walks
  and rakes: the arm goes up just before a hit is due and comes down as it lands.
- **The imps have new art** to match (`art/pixellab/build_imp.py`): small crimson devils that beat their wings, draw
  an arm in before a shot and are knocked back by it. Nothing of the Summoner's is blue any more.
- Critical shots, hits, drain ticks and claws are bigger, with a star. Soul drain no longer keeps its targets solid white.

## The Priest's and her forms' attacks, hits, crits and ultimates; Holy nova (Dec 19, v0.161.0)
All new effects are in `fx/holy.js`, built from the library's holy effects (Sunburst's rays, Smite's hammer and shockwave,
Halo's ring, its plus signs and feathers). Every one has a crit look: bigger, with more light and a star.
- **Priest**
  - Her shot is now a small twinkling mote of light shedding sparks. Where it lands the body lights up: rays shoot out
    and draw back, a ring of light rolls out, and plus signs float up.
  - **New ultimate, Holy nova** (replaces Blessing): light gathers at her feet, then a ring of holy light rolls out to
    her range (300 px/s) and hits each enemy it reaches once for 2x a hit, each with its own crit roll. At its reach it
    holds and glows heavily, then fades as the light rises off it. Each enemy hit lights up. Blessing stays in the
    code for old saves.
- **Incantation**
  - The aura is drawn as holy light: a gold floor inside a turning ring of light, with plus signs riding it like runes,
    motes rising, and a ripple on each pulse.
  - Each enemy the aura burns is wrapped in rings of light rising up its body, with motes spiralling round it; a crit
    drops a column of light on it with a star.
  - **Crescendo now grows the aura** to twice its size over 0.6 s instead of jumping, and shrinks it back over the last
    0.4 s. While it grows, light streams out to the edge and rays push it outward.
- **Archangel**
  - Her lance is now an arrow of light, fletched with two feathers of light. It still pierces. Each enemy it pierces
    flashes, and its light floats up to the sky in motes, little feathers and a thread of light.
  - Judgement: a glint in the sky and the reach marked on the ground, then a huge winged sword of gold light drops,
    slams in with a flash and a ground shake, a shockwave and glowing cracks, stands shining, and comes apart from the
    point up into light floating back to the sky.
- **Gospel**
  - Her shots are motes with two notes of light dancing round them, leaving notes in the air; where they land, notes
    float up.
  - Each Psalm sends notes of light on an arc to every hero she gives energy to; they burst there in a ring, with plus
    signs rising.
  - Conversion: light pours down on the enemy, motes spiral in round it, darkness peels off it as ash, then a flash, a
    halo forms over it, and feathers of light burst out.
- **Rules:** ENGINE_VERSION 70 (Holy nova; Crescendo's growth). The Psalm and Conversion now also send events for the
  effects (no rule change). No SQL change.

## The Alchemist's bottles land in two beats (Dec 16, v0.160.1)
- Each of the Alchemist's two bottles now has its own two-beat impact (`fx/flasks.js`, used by render.js `flaskHit`).
  - **Beat 1, the smash:** a white flash squashed flat on the ground, glass shards flung out, and the liquid thrown up in
    a crown of drops (the library's drops, as in Acid splash) that land in a spreading stain.
  - **Beat 2, 0.16 s later, the contents go off.** Fire: flames roar up out of the stain, with a column, embers, smoke
    and a ring of heat rolling out. Toxic: a puff of green gas blooms and billows up (the library's Gas), with bubbles
    popping in the stain.
  - A crit is bigger, with twice the drops and flames, and a star on the second beat.
- Effects only: no rule change (ENGINE_VERSION stays 69), no SQL change.

## The Mage's, Rogue's and Druid's attacks, hits, crits and ultimates, and a new wolf (Dec 16, v0.160.0)
- **Every shot now decides its crit when it is made.** That covers every caster's bolt, the bottles, the Piercing shot,
  the boomerangs, the spinning blades and the Fusion orb (`world.js` CRIT_AT_CAST). A critical shot looks bigger in flight
  and freezes and shakes on its hit, like a critical swing.
- **Fire Mage**
  - The fireball is half again as big, with a tongue of flame streaming behind it (the library's fire tongue) and flames
    left burning in the air.
  - Its explosion is sized to its burst radius. A critical one is half again as big, with twice the flames and a star.
  - Inferno: the board turns red for a moment, and every enemy is wrapped in a ring of leaping flames that burn down into
    smoke (`fx/pyre.js`, render.js `tintScreen`).
- **Cold Mage**
  - The shot is the library's Ice lance, turned to where it flies: a faceted spear with a pulse of light, rings of cold air
    sliding off it, and frost and crystals left behind.
  - It shatters on hit into a flash, flung shards and a ring of frost. A crit makes this bigger, with a star.
  - Blizzard is now a nova. A snowflake spins up at her feet, then a white wave rolls out over the whole map, ice crystals
    standing up where it passes (`fx/frost.js`). **Rule:** each enemy is frozen when the wave reaches it (700 px/s, after
    0.2 s), not all at once (`zones.js` nova). The wave still reaches every enemy.
- **Lightning Mage**
  - The spark is bigger, with forks and a buzzing trail.
  - Its jump to a second enemy is a thick bolt with a big crackle where it lands. Crits are bigger.
  - Storm: rain falls inside its circle, gusts of wind curl round it and spray marks its edge (`fx/tempest.js`). The bolts
    from the sky are unchanged.
- **Rogue**
  - **Rule:** the new ultimate is Fan of knives, replacing Mark. It throws a fan of 5 knives every 0.3 s for 1.5 s at the
    leading enemy. Each knife flies 2.6x his range and cuts every enemy in its way once for half a hit, like the
    Commander's blade (`zones.js` fan, `projectiles.js` knife).
  - The knives are steel with a brass guard and fade at the end of their flight (`fx/knives.js`). Each hit leaves a steel
    cut.
  - The ultimate icon borrows the crossed daggers for now.
- **Assassin**
  - **Rule:** the clone strikes twice.
  - The clone is a dark shadow figure with a rim in the form's colour (`sprites.js` drawShadow), stepping out of smoke.
  - **Rule:** Shadow clones mark every enemy struck: +10% critical damage against it for 2.5 s. Each clone is drawn the same
    shadow way.
- **Toxicologist**
  - **Rule:** its two knives are thrown one after the other (the second 0.15 s later) and fly as fast as arrows (620).
    The Alchemist's two flasks are thrown the same way.
  - The knives are poisoned steel with a poison trail. Each lands with a green splat: drops thrown out with the blow,
    vapour, and bubbles that pop (`fx/knives.js` POISON_HIT).
  - Poison flask: its pool is now a cloud of violet poison gas lit green from inside, the library's Poison cloud, with a
    glowing edge showing its reach (`fx/miasma.js`). The Poacher's tar puddles look different.
- **Alchemist**
  - Oil catching fire has its own explosion, the library's Barrel explosion without the barrel (`fx/oilblast.js`).
    Flames run along the slick, then a white flash, a fireball and a column of fire. Burning fuel lands and keeps
    burning, and black smoke rolls up.
- **Druid**
  - **Rule:** the leaf flies as fast as an arrow (620, was 460).
  - The leaf leaves a trail of wind and green motes, and cuts on impact with a bright slash. A crit makes the leaf bigger,
    and its hit gets a second slash and a star.
  - **Rule:** the new ultimate is Grasping roots, replacing Nature's grasp. Roots burst up under every enemy in the
    Druid's range: 2x a hit to each, and each is held for 0.5 s. The roots are the library's Root snare round each
    enemy's legs (`fx/roots.js`). The ultimate icon borrows Nature's grasp's.
- **Animalic Druid: a new wolf** (Pixel Lab, `art/pixellab/build_wolf.py`; sources in `art/pixellab/wolf/`)
  - A big grey-brown wolf with amber highlights, leaves, bone and skull charms, made in the Animalic Druid's own style.
    It has idle (4 frames), run (8) and bite (6) animations at the heroes' pixel size; the old 64 px wolf is gone.
  - The bite is hand-timed by the swing rules: a quick crouch back, the lunge with the jaws open, a hold on the snap,
    then it settles. The lunge moves it forward a few whole pixels.
  - Enrage: the wolf is drawn twice as big. Each bite flings drops of the form's amber from its jaws (the library's blood
    drops), and amber motes rise off its fur (`fx/rage.js`).
  - The rules didn't change: Enrage still doubles the wolf's reach and damage and makes it run 25% faster.
- **Naturist Druid** (`fx/bramble.js`, all from the library's Thorns)
  - Each thorn patch is a split ring glowing green on the floor. Small hooked thorns punch up round it one after another,
    with a collar of leaves, and sink when the patch ends.
  - An enemy in a patch is stabbed by a thorn coming up under it (at most every 0.5 s each).
  - Bramble spikes: a ring of big thorns erupts on every patch, each bigger than the last, ending with the biggest in the
    middle, in bursts of dirt, chips and green light. Each enemy hit gets a tall thorn of its own.
- **Lunar Druid**
  - Its beams now fall from the sky instead of looking like lightning: one shaft of the library's Holy pillar in moonlight
    (`fx/moonbeam.js`). A pale halo opens above the enemy, the light pours down, lands in a flash and burns two silver rings
    round its feet. A crit is wider and whiter, with more sparks and a star.
- The Rogue's Fan of knives numbers (5 knives, half a hit, 2.6x his range) and the Druid's roots (2x a hit) are first
  guesses, not balanced.
- ENGINE_VERSION 69 (the rule changes above). No SQL change.

## The Mage's braided fusion bolt, a hit of all three elements and the Fusion bomb (Dec 15, v0.159.0)
- The fusion bolt is half again as big, with twice the embers, frost flakes and sparks. The fireball, ice shard and spark
  spin round each other faster, and each leaves a ribbon of its colour behind, braided where they crossed
  (`js/game/fx/shots.js` FUSION).
- Its hit shows all three: a ball of flame swelling out with smoke after, a ring of frost spikes on the ground and shards
  flung out, and lightning arcs with a white flash (FUSION_BURST).
- Critical fusion bolts and Fusion orbs are rolled when cast, like arrows. A critical bolt is a third bigger with more of
  everything and a white glint. Its hit is 1.7 times bigger with a four-point star, and it lands with the freeze and the
  shake of a critical swing.
- Ultimate: the Fusion orb is now a big bomb lobbed on an arc (drawn only). While it flies, a ring on the ground marks
  exactly where it will hurt: the three colours chase round it, an inner ring closes in as it comes, and bits of all three
  are drawn in. On impact it pinches to a white point, then the fire, a frost ring and lightning burst out to that ring.
  Flames, frost spikes and sparks stand along the edge, then settle into smoke (`js/game/fx/fusion.js`). A critical bomb is
  bigger and freezes and shakes.
- Rules: only when a crit is rolled changed (ENGINE_VERSION 68). The bolt and the orb roll at cast instead of at the hit;
  the chance and damage are the same. No SQL change.

## The Poacher's traps are the library's Toxic puddle; bigger critical shots (Dec 15, v0.158.1)
- The traps' pools looked weird as a flat disc seen from above. They are now the library's Toxic puddle drawn as it is,
  boiling harder:
  - a lens of tar lying on the path, lit from inside by green veins, with a glowing rim and an oily sheen;
  - glossy bubbles that dome, stretch and pop;
  - vapour curling up.
  They still drop in as a gob, show their reach with a faint ring of beads, and burst as before.
- Critical Poacher arrows: more than the arrow grows now.
  - The trail has three times the drops and bigger, twice-as-many vapour puffs.
  - The burst is 1.7x bigger, with twice the gas, motes and bubbles, a white flash and a four-point star.
- No rule change and no SQL change.

## The Poacher's poison trail, burst ring and boiling traps (Dec 15, v0.158.0)
- New `js/game/fx/venom.js`, built from the library's Toxic puddle (tar lit by veins, glowing rim, oily sheen, bubbles
  that dome and pop, vapour ribbons) and Acid splash (crown, beads, steam).
- Poison arrows leave a trail: drops falling off them and puffs of green vapour hanging along their way, rising and
  fading. Critical ones are bigger, with twice the trail and a glint.
- Their burst now shows its reach: a ripple of poison races flat over the ground out to exactly the splash radius and
  holds there a moment before breaking into beads. A critical arrow's burst is bigger.
- Toxic traps are pools of boiling poison:
  - each drops in as a gob that splats into a pool;
  - then it boils, with bubbles doming and popping and vapour curling up;
  - a faint turning ring of beads marks how far its blast will reach;
  - it fades out in its last second.
- When stepped on, the pool heaves up, bursts into a crown, the poison races out to exactly its reach and holds there,
  gas rolls out, and beads fly and splat.
- No rule change (the burst event also says whether the arrow was critical, for the picture) and no SQL change.

## The Boomerang form's critical throws and blades (Dec 15, v0.157.0, engine 67)
- Rule change (engine 67; old replays won't play back the same): the Boomerang form's boomerang and the ultimate's
  spinning blades are rolled critical or not when he throws them (`world.js`, like the Hunter's arrows). Every hit
  agrees with the throw, out and back. A blade keeps its one roll for all its hits, as before.
- A critical boomerang, in the same colours: 40% bigger, twice the air circles and sparks, a glint at its heart.
- Its hits get a bigger wind spin with a third ring and more specks, and its first hit freezes and shakes, like a
  critical swing.
- Critical spinning blades: bigger, a brighter heart in the air each one drags, bigger wind spins, and the freeze and
  shake at each blade's first hit.
- No SQL change.

## The Boomerang form's air circles and spinning blades (Dec 15, v0.156.0, engine 66)
- Rule changes (engine 66; old replays won't play back the same):
  - The boomerang leaves his hand at about 2x speed, slows to about a third at the turn, then picks up again on the way
    back (`projectiles.js` boomPace). The whole flight takes the same time as before.
  - Spinning blade: each blade past the first makes them all spin 30% faster (ORBIT_SPIN, ORBIT_MORE).
- The thrown boomerang is a bit bigger, and as it spins it throws off rings of air that flare white, swell, cool and break
  into dots behind it (the library Spin slash's ring). Sparks fly off its tips and speed lines peel off it, longer the
  faster it flies.
- Each enemy it hits (out and back), and each hit of a spinning blade, gets a quick ring of wind that whirls once round
  its middle, behind it and back in front, then breaks up (`fx/gale.js` WIND_SPIN).
- Spinning blade: a ring of air turns round him with the blades, and each blade drags a bright wake of air behind it,
  showing which way they spin (WIND_RING with spin and leads). More blades turn it faster.
- No SQL change.

## The Ranger form's wind arrows and spinning wind ring (Dec 15, v0.155.0)
- The Ranger form's arrows cut the wind like the Hunter's, keeping their gold fletching:
  - streaks and eddies of air trail behind them;
  - each enemy they go through gets the wind hit;
  - critical ones are bigger and freeze and shake at their first enemy.
- Ricochet ring: a ring of spinning wind (`fx/gale.js` WIND_RING) instead of the flat gold circle.
  - Streaks of wind race round its edge at several heights, mostly one way, with dust and motes carried round.
  - Its near half is drawn over the enemies and its far half under them.
  - It whirls open past its size and settles; as it ends it slows, loosens and blows apart.
- Where an arrow bounces off the ring's wall, the wall bulges and a gust shoves the arrow back in (WIND_PUSH).
- No rule change and no SQL change.

## The Hunter's critical shots (Dec 15, v0.154.0, engine 65)
- Rule change: arrows (from the Hunter and his forms) and the Piercing shot are rolled critical or not when he shoots
  (`world.js`, `combat.js` rollAttack), the same roll their first hit used to make. Every enemy a shot hits agrees with
  it. Old replays and saved runs won't play back the same, so the engine version is now 65.
- A critical arrow, in the same colours as a normal one (like a critical swing):
  - it pops out longer with an overshoot and glows;
  - it sheds twice the wind and has a glint running along it;
  - its hit is bigger, with twice the puffs and streaks of wind;
  - it lands with the same freeze and shake as a critical swing.
- A critical Piercing shot:
  - its arrow and wind bands are a size bigger, with twice the wind and a brighter release flash;
  - a glint runs along it;
  - its wind bursts are half again as big, with more streaks, puffs and sparks;
  - it freezes and shakes at its first enemy.
- No SQL change.

## The Hunter's wind arrows and Piercing shot (Dec 15, v0.153.0)
- His basic arrow is quick and swift and cuts the wind, built from the effects library's Arrow
  (`js/game/fx/weapons.js`, the plain arrow).
  - Streaks of air peel off its head and feathers and stay hanging where it passed, and little eddies spin off it.
  - A thin wind line runs along its path.
  - Two fading copies just behind it make it look too fast to follow.
  - On a hit: a flash and sparks, plus a puff and streaks of wind going on through. No arrow is left stuck in the
    enemy and no cut.
- His Piercing shot (`js/game/fx/gale.js`, built from the library's Arrow and Tornado pieces):
  - The charge: wind spirals in round the bow, an arrow forms in it, and a glint shows at its tip.
  - The release: a flash, and a cone of air blown back.
  - The flight: a really big arrow, about as long as he is tall, wrapped in two bands of wind turning round it. It
    leaves streaks, eddies and puffs of wind hanging behind it, then fades over the last part of its flight.
  - Each enemy it goes through gets a small wind explosion: a pinch, a flash, streaks of wind curling out, puffs and
    sparks.
- Disney's rules:
  - Anticipation: the wind gathering for the whole charge; the burst's pinch.
  - Squash & stretch: the arrows leave long and settle; the hit flashes are squashed across the blow.
  - Follow-through: the streaks and puffs hang and drift off; the burst's streaks curl on.
  - Arcs: the bands turning round the arrow, the spiralling wind, the curling burst.
  - Timing: the arrows fast; the charge holds; the release a flash; the fade slow.
- No rule or SQL change.

## The Sentinel's pillar matches the other effects (Dec 15, v0.152.2)
- My hand-drawn rock didn't match the style of the other effects. The pillar is now built from the effects library's
  own Earth spike (patch/pixel-effects, `fx/nature/earth-spike.js`), sized up for our heroes, using the library's
  stone spike, tumbling rocks, grit, dust, sparks and lights (`js/game/fx/pillar.js`).
- The look:
  - a faceted stone spike with a lit and a shaded side and rock layers, plus two smaller shards leaning out;
  - slabs of ground shoved up round its foot;
  - light glints up its ridge.
  - Its cracks glow in the Sentinel's sandy gold instead of the library's orange.
- While it's up:
  - Coming up: the ground cracks with glowing seams and heaves into a trembling mound. The spike rams up white for an
    instant, with a flare at its tip, in a burst of rocks, grit, sparks, dust and light. Rubble rains back down.
  - Standing: pebbles trickle off it.
  - Near its end: cracks run up it with light inside and grit dribbles out.
- When it ends: it flashes, splits along its ridges, the halves part and tip outward and crumble from the top into
  tumbling rocks, and the stumps sink.
- Disney's rules:
  - Anticipation: the glowing cracks and the heaving mound; the glowing cracks before it splits.
  - Squash & stretch: it and the slabs pop up with an overshoot.
  - Follow-through: rocks, grit and dust fly, bounce and settle; the stumps sink last.
  - Arcs: everything falls on curves.
  - Timing: it breaks through in 0.09 s and holds; the split and crumble take about a second.
- No rule or SQL change.

## The Sentinel's pillar is earth and rock, with more effects (Dec 15, v0.152.1)
- The neat brick pillar is gone. A spire of brown-grey rock bursts out of the path instead (`js/game/fx/pillar.js`).
  - It has three flat faces (lit left, front, shaded right), split lines across it and a broken, angular top.
  - Dirt with pebbles is caked on its lower part, and a mound of loose dirt sits round its foot.
- More effects:
  - Before it comes: the ground splits in cracks and puffs dust.
  - As it bursts up: rocks, clods and pebbles are thrown out and bounce once where they land, and a ring of dust rolls
    out low over the ground.
  - While it stands: dirt trickles down its sides and wisps of dust drift off its foot.
  - Near its end: it trembles, cracks spread up it and bits break off.
  - When it ends: it breaks into rocks and clods that fall on arcs and bounce, under a rising cloud of dust.
- Disney's rules:
  - Anticipation: the cracks and dust first; the tremble before it breaks.
  - Squash & stretch: up thin and tall with an overshoot, then a squash as it settles.
  - Follow-through: everything thrown off falls back and bounces, and the dust settles.
  - Arcs: the rocks, clods and pebbles.
  - Timing: a fast rise (0.2 s), a heavy stand, a slower break (0.9 s).
- No rule or SQL change.

## The Sentinel's Barricade is a stone pillar (Dec 15, v0.152.0)
- The flat wooden wall is gone. Where the barrier holds the enemies, a square stone pillar about one and a quarter tiles
  tall rises out of the path (`js/game/fx/pillar.js`).
  - It is drawn after the units, so it stands over the enemies it stops.
  - Its bricks are lit from above with a darker side, and a rune in the Sentinel's sandy gold glows on its face.
  - In its last 0.35 seconds it trembles and cracks spread over it.
  - When the barrier ends it crumbles where it stood: shaded blocks fall, the top ones furthest, and dust rolls out.
- Disney's rules:
  - Anticipation: the ground cracks and puffs dust first.
  - Squash & stretch: it shoots up thin and tall, overshoots, then squashes wide as it settles.
  - Follow-through: chips of rock flung off the ground fall back on arcs, the dust settles, and it trembles before it
    breaks.
  - Arcs: the falling blocks.
  - Timing: a fast rise (0.2 s), a heavy stand, a slower crumble (0.85 s).
- The Sentinel's basic attack is his swing, already done.
- No rule or SQL change.

## The Commander's critical throw stays blue (Dec 15, v0.151.2)
- A swing doesn't change colour on a crit, so neither does the throw.
- The gold is gone: the blade, its trail, the throw's flash, the cuts and the bursts stay blue on a crit.
- The orange sparks I had added on each crit hit are gone too.
- A crit throw is still bigger and sheds more sparks, with a bigger flash, a longer cut, and the freeze and shake.
- The small gold star on a crit hit stays; it is the crit star every attack uses, swings included.
- No rule or SQL change.

## The Commander's critical throw follows the swing's rules (Dec 15, v0.151.1)
- A critical throw now feels like a critical swing:
  - a much bigger blade, half again its size (the swing's band gets 1.7 times thicker);
  - more effects: about twice the sparks, motes and stars along its trail, a bigger throw flash with more sparks, and
    extra sparks sprayed along the blow on each enemy as well as the gold cut and burst;
  - a short freeze and a small shake as it reaches its first enemy. This is the swing's own `critLands` in `game.js`,
    called through `onSwordCrit` in `render.js`.
- The Rogue's Mark exception is gone (the Mark is being removed); a throw's look follows only its one roll.
- No rule or SQL change.

## The Commander's critical throw; Rally's own particles (Dec 15, v0.151.0, engine 64)
- **Critical throw**: the Commander's throw is critical or not as a whole, like a swing, and it is now known the moment
  he throws.
  - The roll is made at the throw (`rollAttack` in `js/engine/combat.js`) instead of at the first hit. The odds are the
    same, and every enemy the sword hits shares that one roll.
  - Because the random numbers are drawn in a different order, `ENGINE_VERSION` goes from 63 to 64. Replays and saved
    runs from before do not play back.
  - On a crit the throw flash, the blade, its trail and sparks, the cuts and the bursts are all gold-white instead of
    blue, and the blade is a size bigger.
  - A Rogue's Mark can still make one enemy critical on a plain throw; that hit bursts gold.
- **Rally**: no pool of light any more. Each buff from an ultimate now has its own particles, so up to 3 buffs can be
  told apart, and the other buffs will get their own later (`js/game/buff-marks.js`). Rally's particles are rank
  chevrons, royal blue with a gold top edge (a soldier's stripes, some double), rising round the hero from the knees
  past the shoulders.
  - Disney's rules:
    - Anticipation, squash & stretch: each chevron pops in small and grows with an overshoot.
    - Follow-through, arcs: it rises slowing, swaying side to side, and fades at the top.
    - Timing: a few at a time, slow.
- Rules changed (the crit roll's timing); no SQL change.

## Rally is blue light at the feet, not an icon (Dec 15, v0.150.1)
- The banner over the head read as an icon. Buffs now show on the body itself, and each buff owns one look in its own
  colour, so up to 3 can show at once without mixing. The looks:
  - **feet**: a soft light pooling on the ground under the hero, with motes rising past the legs;
  - **rim**: a thin outline round the figure;
  - **sheen** and **weapon glow**: still to come.

  If two buffs on one hero own the same look, the later one takes the next free look it lists (`js/game/buff-marks.js`).
- **Rally**: a royal-blue pool of light under each buffed hero's feet, with blue motes rising in front of the legs and
  fading. It pulses smoothly in the last 1.2 seconds.
  - Disney's rules:
    - Anticipation, squash & stretch: the pool swells in with an overshoot.
    - Follow-through, arcs: each mote rises, slowing and swaying side to side.
    - Timing: slow and steady.
- No rule or SQL change.

## Buffs show quietly in their own spot; Rally's banner; a flashier spectral sword (Dec 15, v0.150.0)
- **Buff marks** (`js/game/buff-marks.js`): a buff from an ultimate is not flashy, but each one shows where it can be
  told apart. A hero has up to 3, and there are three spots that never overlap:
  - over the head: a small floating mark;
  - round the body: a thin rim in the buff's colour;
  - at the feet: a glyph lying on the ground.

  Each buff lists the spots it prefers and takes the first free one, in the order the buffs came. It pulses smoothly in
  its last 1.2 seconds. Buffs without a mark yet keep their old look; only Rally has one so far.
- **Rally**: a small royal-blue war banner floats over each buffed hero's head. It has a gold pole and a pale star, and
  its cloth waves out to a swallowtail. If the head spot is taken, a blue chevron lies at the feet instead. The blue
  aura and rim from v0.149.0 are gone.
  - Disney's rules:
    - Anticipation: a glint first.
    - Squash & stretch: it pops up with an overshoot.
    - Follow-through, arcs: the wave grows toward the free end.
    - Timing: a slow bob.
- **Spectral sword**, flashier:
  - a blue flash and a ring of light at his hand when he throws it;
  - a longer, brighter ribbon behind it, with more sparks and stars;
  - a blue starburst on each enemy it passes, as well as the cut;
  - at the end of its flight it breaks into blue shards that spin away on arcs, fall and fade.
- No rule or SQL change.

## The Commander's spectral sword, and Rally glows blue (Dec 14, v0.149.0)
- **Basic attack**: the thrown steel sword is now a spectral sword (`SWORD` in `js/game/fx/weapons.js`).
  - It is a big blade of blue light, about twice the old one, flying point first. It has a white core, a soft blue glow
    and three fading after-images strung out behind it.
  - Each enemy it passes gets a blue cut along its flight (`swordCuts` in `render.js`).
  - Disney's rules:
    - Anticipation: a blue glint gathers at his hand first.
    - Squash & stretch, follow-through: it leaves long, with its after-images stretched out, and settles with a little
      overshoot.
    - Timing: heavy and steady, not flickering.
    - Arcs: the motes it sheds drift up and sideways on curves.
- **Rally**: every hero it reaches gets the same look as the Berserker's Frenzy, in royal blue. That is a rim round the
  figure and a rising aura behind it, a white-hot burst when it starts, a smooth pulse in the last 1.2 seconds and a blue
  puff when it ends. `GLOWS` in `render.js` lists which buffs wear it and their colours. The old small blue motes for
  Rally are gone.
- No rule or SQL change.

## Frenzy's aura wraps his body, thinner, no cut at his head (Dec 14, v0.148.3)
- The aura now wraps his body only, a little wider than him: legs, torso, shoulders and head, centred on his head and
  following his stance. It no longer reaches out to his sword arm or his cape. His height and head come from his
  picture; the body's shape is a person's outline (`BODY` in `js/game/fx/cues.js`).
- One outline from his feet up through his head into the point. Before, the body part and the point were two shapes
  meeting at his head, which left a clear cut there.
- Thinner: a smaller margin round him, a thinner bright edge and a smaller licking edge.
- No rule or SQL change.

## Frenzy is smooth, faster and cheap (Dec 14, v0.148.2)
- **Performance**: in the lab, Frenzy took a frame from about 16.5 ms to 24 ms. Now it adds about 1 ms.
  - The red rim was 24 to 36 extra draws of his picture every frame; it is now baked once per picture and drawn once.
  - The aura's licking-edge noise is only worked out near its edge, not for every pixel of the aura.
  - Its canvas is smaller.
- **Smooth**:
  - The aura no longer pops on each heartbeat (the heartbeat stays on the rim); it breathes gently instead.
  - The last 1.2 seconds pulse smoothly, faster as the end nears, instead of switching hard on and off.
  - The light streaks fade in at his feet and out at the top instead of jumping back down.
  - The wisps grow in instead of appearing at full size.
- **More energy**: the edge is now tall, narrow tongues that race up his sides about 2.5 times faster. The streaks and
  wisps fly faster too.
- No rule or SQL change.

## Frenzy's aura fits the Berserker and is shorter (Dec 14, v0.148.1)
- The aura now follows his own outline, read row by row from his picture, a few pixels out. It is wider on his sword and
  cape sides and close where he is slim, with the outline smoothed into curves. It is mirrored when he faces right.
- Its top curves in round his head into one point about a third of his height. Before, the aura reached about one and a
  half times his height.
- The look (bright edge, red bands, see-through heart, licking edge, rising streaks, wisps off the point, the heartbeat,
  the burst, the end flicker and the smoke puff) is unchanged.
- No rule or SQL change.

## Frenzy is an aura round the Berserker (Dec 14, v0.148.0)
- The separate fires on him are gone. Frenzy is now one flame-shaped aura round his whole body, drawn behind him so he
  stands inside it, in the Super Saiyan manner. It is a soft teardrop, rounded under his feet, widest at his body, and
  rising into one flowing point well above his head.
- Its edge keeps licking upward, with a bright edge, red bands and a see-through heart. Streaks of light rise through it
  and wisps tear off the point and fly up.
- It bursts in big after his war cry and settles, swells on each beat of the red rim's heartbeat, flickers in the last
  1.2 seconds and ends in the smoke puff.
- Disney's rules: anticipation and squash & stretch (the war cry, then the aura bursts in with an overshoot and settles),
  timing (it swells on the heartbeat), arcs (its edge licks up in curves that bend as they climb), follow-through (wisps
  tear off the point and thin as they rise; the smoke puff when it ends).
- No rule or SQL change.

## Frenzy's flames are the library's Campfire (Dec 14, v0.147.2)
- Frenzy's flames now follow the library's Campfire recipe instead of Burning's small tongues. There are three fire bodies:
  one on his hair, and one on each shoulder and arm.
- Each is a cluster of tongues, the tallest in the middle, that leap and lean outward together. Puffs of flame tear off
  the tips and burn out, some into smoke. Licks rise off them, embers drift up and cool, and a warm glow breathes with them.
- The colours are Campfire's, pulled to blood red but keeping its yellow-white core, and the tongues keep its proportions.
- They still flare on each heartbeat of the red rim and grow in with an overshoot when Frenzy starts.
- Disney's rules: anticipation and squash & stretch (they grow in with an overshoot after the war cry), follow-through (the
  puffs burn out into smoke, the embers cool and blink out), timing (they flare on the heartbeat; the tongues leap at
  their own pace), arcs (the tips sweep outward, the embers wander up on curves).
- No rule or SQL change.

## Frenzy's flames come from the pixel effects library (Dec 14, v0.147.1)
- Frenzy's flames are now the library's own fire, from its Burning effect, in blood red. Each flame is a layered tongue (a
  dark rim, red, bright red, a white-hot heart) whose rows ripple. They stand on hot spots round his outline: a crown on
  his head, his shoulders, his sides, his sword arm and his cape.
- As in Burning, they flare on each beat of the red rim's heartbeat, throw sparks that stream up and cool, and trail thin
  smoke behind him.
- They are drawn at his own pixel size, so they are as finely detailed as he is.
- Disney's rules: timing (they flare on the heartbeat), arcs (their tips sweep outward as they rise, the sparks curve up),
  follow-through (the sparks cool and blink out, the smoke drifts off), anticipation and squash & stretch (they grow in
  with a small overshoot when Frenzy starts).
- No rule or SQL change.

## Frenzy is easy to spot (Dec 14, v0.147.0)
- While the Berserker's Frenzy is on, a **blood-red rim hugs his whole figure**: his own shape in red, 2 art px wide with a
  darker edge outside it, drawn under him so only the rim shows. It beats like a heart (two thumps, a rest).
- **Tall blood-red flames** rise off his sides, leaning out, up past his head. Before, it was a few small flame flecks at his
  legs in the same red as his cape.
- **Start**: the rim bursts in thick and white-hot after his war cry and settles to red in a third of a second.
- **End**: the rim and flames flicker in the buff's last 1.2 seconds, then a puff of dark red smoke with falling embers
  comes off him.
- Disney's rules: anticipation (the war cry, then the burst), squash & stretch (the rim shrinks back to size), follow-through
  (the smoke swells and thins, the embers fall after it), timing (the heartbeat's two quick thumps and a rest; the
  flicker speeds the eye to the end), arcs (the flames bend outward as they rise, the smoke rises on a curve, the embers
  fall on one).
- No rule or SQL change.

## Swings go from top to bottom (Dec 14, v0.146.3)
- The swing band always starts at its upper end on the screen and sweeps down, whichever way the hero faces. Before, it
  went bottom to top when facing left. This applies to all eight swing heroes. A quick second swing (Berserker, Rogue)
  still comes from the other side, bottom to top.
- No rule or SQL change.

## Fix: the game froze when coins kept landing (the lab with "Walk" and "Can die") (Dec 13, v0.146.2)
- Spent screen particles go back to a pool and are reused, but a reused one kept some fields from its last life. A coin's
  flight timer survived, so the glint made when the next coin reached the gold counter could count as an arriving coin.
  That glint made another glint, which reused another old coin, and so on, freezing the game. It could happen in any
  match once coins had landed, and showed up fastest with dying dummies in the lab. A reused particle now starts clean. A
  test checks that a jackpot's 14 coins count as exactly 14.
- No rule or SQL change.

## The Warrior's attack animation is off for now; the swing effects cost a third as much (Dec 13, v0.146.1)
- **No attack animation for the Warrior and his forms** (Berserker, Commander, Sentinel) until new attack art is made. They
  stay in their idle loop, facing their target, while the band, cut and slam play. The art stays in `assets/`; the list is
  `ATTACK_OFF` in `js/game/sprites.js`.
- **Performance**: in the lab at x3 with 10 walking dummies, the Warrior took 28 ms a frame on average (77 ms for the
  slowest 5% of frames), against 19 ms for a hero without the new swing. Most of it was the game blending each effect's
  canvas, which costs by canvas size. The band's canvas now covers only the slice it sweeps, its two parts are one effect,
  and the cut's canvas is about a third the size. Now 18 ms on average and 28 ms for the slowest 5% (Ranger: 17 / 22).
- No rule or SQL change.

## Quick second swings come from the other side; a crit Ground slam (Dec 13, v0.146.0)
- **Double swings**: the heroes that hit twice in a row (Berserker, Rogue) swing their second hit from the other side.
  The band sweeps the wedge the opposite way, its sparks fly the other way, and the second cut crosses the first into an X.
- **Crit Ground slam**: the slam crits as a whole (one roll for every enemy it hits). A crit gets wider cracks lit whiter
  for longer, a bigger white star and flash, more sparks and rocks, and sparks spitting from the cracks, in his colour. It
  also freezes about twice as long and shakes harder, with a third aftershock.
- Fix: the slam's hits no longer give sparks and cuts to his next basic swing.
- No rule or SQL change.

## Every swing works like the Rogue's: one band, cut and crit for all eight blade heroes (Dec 13, v0.145.0)
- **Timing**: the Warrior's wind-up now plays ahead of his hit, starting when his next attack is about to fire at an enemy
  in reach. His blade comes down on the hit, and the hit, flash, band, cut and kills all happen on that frame, like the
  Rogue's. The delay from v0.144.2 is gone.
- **One swing for all**: Warrior, Berserker, Sentinel, Rogue, Assassin, Paladin, Heretic and Inquisitor all show the band
  over what they hit (riding out to its reach), a cut on each enemy hit, an X on a quick second hit, and a crit with a
  bigger cut, a short freeze and a small shake. Each uses its own colour; the Warrior is steel.
- The Assassin's and the Inquisitor's slashes now come after their hits, so the screen shows them together. Display only:
  no rule change, engine version unchanged, no SQL change.

## The Warrior's hits flash when his blade lands, with the cut (Dec 13, v0.144.2)
- Fix: the enemy's white flash, push-back and spray came from the engine's hit, a moment before his hand-timed swing
  lands, while the band and cut wait for the blade. A swing's hit reactions now wait too and play from the swing itself as
  the blade lands. The crit freeze and shake do the same, so they keep in step through pauses and speed changes. This
  includes the Berserker's quick extra swings. Heroes without a hand-timed swing (the Rogue) are unchanged.
- No rule or SQL change.

## The Warrior's swing band rides out from him to the edge of his reach (Dec 13, v0.144.1)
- The band starts close to him and moves out to the edge of his reach while it shows, fast at first and easing in at the
  edge. It is thinner near him and full width at the edge, still sweeping across the area he hits. Its dotted trace is
  left at the edge.
- No rule or SQL change.

## The Warrior's hits cut: a slash on each enemy, bigger on a crit, an X on a quick second swing (Dec 13, v0.144.0)
- **Swing band**: now drawn over the enemies instead of under them. The Ground slam's rifts stay on the floor.
- **Every hit**: a cut across the enemy's body, along the swing and leaned a little so it reads as a slash. A glint comes
  first, then a white flash, and sparks fly the way the blade goes. It is quick, about a quarter of a second.
- **Crit**: the same cut, much bigger and thicker, with its accent and sparks in the form's colour. The game freezes
  briefly and the screen shakes a little, on crits only. The band also stays longer, glows stronger and throws sparks
  along its whole edge.
- **Berserker**: a second swing that hits the same enemy while the first cut still shows crosses it into an X.
- No rule or SQL change.

## No light beam on the Warrior's Ground slam; a Crit row in the effects lab (Dec 13, v0.143.1)
- **Ground slam**: the light column from above is gone. Its moment is now a war cry (streaks flung out sideways, dust
  blown out) before the slam lands.
- **Critical swing**: much thicker and whiter than a normal one, with a stronger glow.
- **Effects lab**: a Crit row (His own / 50% / 100%) adds crit chance to the hero, so critical attacks can be seen. The
  Warrior's own chance is only about 0.4%, so a crit almost never happened there before.
- No rule or SQL change.

## The Warrior's swing shows where it hits, his Ground slam is a star of rifts, and an attack crits as a whole (Dec 13, v0.143.0)
- **Swing**: a low steel band lies on the floor at the edge of his reach, over exactly the 120° wedge he hits, with a faint
  smear inside it. It shows only with the swing. Sparks and a glint fly where it crosses each enemy it hits. A critical swing
  is whiter and thicker, with more sparks. The Warrior is plain steel; Berserker and Sentinel use their own colour.
- **Ground slam** (about 1.2 s): a white star flat on the floor and a short freeze as his blade lands, a dent and a dust
  column. Thick rifts tear out to the edge of his reach, one toward each enemy in it (up to 8), plus more until there are 6.
  Each has a lit lip, a dark wall and cold steel-white light deep inside. Rocks are thrown out and bounce, dust bursts from
  the cracks, and the screen jolts once. The slabs are gone.
- **Rules**: a critical hit is now decided per attack, not per enemy. One swing is critical or not for every enemy it
  hits, and every projectile one attack fires shares the same result (a Berserker's quick extra swings too). A Rogue's Mark
  still adds its chance per enemy. Ailment ticks still roll per hit. Engine version 62 → 63, so saved runs from before
  can't be resumed. No SQL change.

## The Warrior's slash and Ground slam keep the library's key points (Dec 13, v0.142.1)
- Before this redo, all 232 of the library's effects were rendered and studied for what makes each one work.
- Sword slash (`js/game/fx/warrior.js`):
  - The crescent now stands up over him on the library's tilted oval, from behind his head down to low in front, facing the enemy. It's the library's own shape, 2.4 times as big to match our 125 px heroes.
  - The rest is the library's too: the two-frame whip, the white edge cooling to blue, the echo, the dotted trace, the tip glint, and warm sparks bouncing on the floor.
  - The flat ring round his feet is gone.
- Ground slam:
  - The Quake is now ONE rift along the floor through his feet, out to both edges of his reach. It is thick and molten in the middle and lit on its lip.
  - It keeps the library's three jolts and timing (3.1 s): slabs heave along it and drop back askew, stones hop, big dust puffs burst out all along it, then it cools, closes and leaves a scar.
  - Its detail is drawn twice as big for our heroes, still at one pixel size. Its glow is a little stronger than the library's, to show on the brighter board.
- No rule change, no SQL change.

## The Warrior's slash and Ground slam after the library's Sword slash and Quake (Dec 13, v0.142.0)
- Basic attack (`js/game/fx/warrior.js`, SWORD_SLASH). It follows the pixelfx library's Sword slash, laid round his arc on the board:
  - a crescent whips round in two pictures, white on its rim and cooling to deep blue as it trails off;
  - a thinner echo follows a beat behind, and a dotted trace of the blade's path lingers;
  - the tip glints, sparks fly off it and shavings off the arc.
  The Berserker and the Sentinel swing it in their own colour, and a critical hit is gold. The other melee heroes keep the old slash.
- Ultimate, Ground slam (GROUND_QUAKE). It follows the library's Quake, made round:
  - the ground jolts three times, each jolt weaker, and the screen shakes with each one;
  - six rifts tear out to the edge of his reach, lit on their lip and glowing deep inside;
  - a few slabs of floor heave up and drop back askew, and pebbles hop and bounce;
  - dust bursts out of the splits and puffs up where each rift ends;
  - then the rifts close and the slabs sink back.
  The rifts lie under the figures, and the flying parts are drawn over them. The library's dark stone leans toward the board's earth colour.
- The library's own two effects are now in `js/vendor/pixelfx` (copied by `tools/vendor-pixelfx.mjs`), as references.
- No rule change, no SQL change.

## The spinning moonlight on the Lunar Druid's targets is gone (Dec 13, v0.141.4)
- The moonlight with the circling crescent that v0.141.0 and v0.141.2 put on every enemy her beam hits is removed. The
  effects on her targets are the ones from before, plus the chill fixed in v0.141.3.
- No rule change, no SQL change.

## The chill at the enemies' feet moves, loops and melts (Dec 13, v0.141.3)
- Fixed: with the caps off (v0.141.1), an ailment's effect (the frost at the feet of a chilled enemy, burn, poison...)
  started again on every frame, so copies piled up and looked frozen in place. Each ailment plays at its own pace again;
  that pace is not a cap. With the caps off, one ailment no longer hides the others on the same enemy.
- Ailment effects ride on their enemy instead of staying where they started, and melt where it died.
- The chill starts again as the last one ends, so it loops while the enemy stays chilled (the Lunar Druid's beam keeps it
  chilled) and melts away once it is not.
- No rule change, no SQL change.

## The moonlight on the Lunar Druid's targets moves, loops and fades (Dec 13, v0.141.2)
- The moonlight her beam puts on an enemy now rides on the enemy instead of staying where it was hit. While the beam keeps
  hitting it, it goes round again and again: a sliver of moonlight drops on it, a silver star opens wide and closes, moon
  dust falls off it, a crescent circles it and a soft glow holds. When the hits stop (a little longer than the time
  between two of her attacks) or the enemy dies, it fades out in under half a second (`render.js` moonlight,
  `fx/impact.js` MOON_HIT).
- No rule change, no SQL change.

## No effect caps for now, the moonbeam on every hit, new ground effects (Dec 13, v0.141.1)
- The caps on effects are off for now (`CAPS.on` in `js/game/pixelfx.js`): every effect plays, every hit flashes and sprays,
  nothing is thinned when the board is busy or sped up. The tests still check the caps with the switch on.
- The Lunar Druid's moonbeam: its moonlight now lands on each enemy the beam touches, straight from the beam itself
  (before, it waited for the damage, and hits too close together were skipped).
- The ground under Moonfall, the meteor and Hellfire is redrawn with the pixelfx library's own ground parts (the ones its
  Ground slam uses): cracks that glow and cool with embers flickering in them, faceted rocks that tumble and bounce, big
  rolling dust, scorched blotches instead of a flat dark circle, library fires. The moon's cracks are frost-blue and
  barely glow (they looked like lightning); the thin dust ring at the edge is gone (it read as a ring). While the moon or
  the meteor falls, its shadow grows and dust lifts off all round the edge of its reach.
- Fixed: an effect drawn each frame could fill its whole box white when the clock jumped back.
- No rule change, no SQL change.

## Weight and reach: Moonfall, the Infernal's meteor, Hellfire, the moonbeam (Dec 13, v0.141.0)
From his notes: the Lunar Druid's and the Infernalist's effects are "on point", but their ultimates "don't have weight
on impact and also its not clear how big their range is"; the Lunar Druid's hits did not show on every hit; Hellfire was
too small and its burning ground still had the old look. New effects in `js/game/fx/impact.js`, in the pixelfx look.
- **The reach, before it lands:** while the moon or the meteor falls, the ground under it darkens and lights up over its
  whole reach (exactly the radius it hits), stronger each moment, with motes (the moon) or embers (the meteor) pulled
  in to the middle.
- **Weight when it lands:** the picture holds for a moment (a freeze-frame, solo only), a hard shake, and every enemy in
  reach is thrown back from the middle (drawn only). The landing is squashed flat on the ground, then light shoots up;
  a crater opens with cracks running out to the edge of the reach (frost-lit for the moon, glowing and cooling for the
  meteor, small fires where they end); rocks are thrown out on arcs and bounce; a cloud of dust rolls out and stops at the
  edge of the reach. The old burst and the afterglow are still in it.
- **The Lunar Druid's beam** now lands on every enemy it hits: a sliver of moonlight drops on it, a silver star and a
  crescent of light open, moon dust drifts down. (Before, each hit only had the small cold spray, and the frost puff of
  the chill shows at most every 2 seconds, so most hits looked like nothing.)
- **Hellfire** is three times its old size. Its burning ground is new: it splashes out when the ball lands, the earth is
  charred over the whole reach with a ragged edge, flames lick up all over it, cracks of lava glow, it surges on each
  tick of damage and dies down into smoke and embers.
- The effects lab no longer lists the burning ground on its own (it only burns under a zone).
- No rule change, no SQL change.

## Effects lab (Dec 12, v0.140.0)
From his note: "can you make a tool where i can see the animations/effects in actions? instead of playing until they
evolve and get to use an ultimate".
- **Open `index.html?lab`** (locally or on the live site: `…/index.html?lab`; `?lab=12` picks the level). It opens a match at
  once, with no login and nothing sent to the server or saved: one hero next to the middle of the road and target
  dummies on the road beside him (`js/game/fx-lab.js`, the panel at the top right).
- **Every hero and every form** (36 buttons, or `[` and `]`): the hero changes on the spot, with that form's look,
  attack and ultimate. **U** (or Cast now) fires the ultimate at once; "Every 3 s" keeps casting it; "Never" shows only
  the basic attack.
- **Speed** ×0.25, ×0.5, x1, x2, x3, Pause and Next frame, to see the wind-up, the hit and the follow-through slowly.
- **Targets:** any enemy type, 1 to 10 dummies, standing or walking, that never die (or "Can die", to see the kills;
  they come back). The lives never run out.
- **Effect:** plays any single effect from the game's list (hits, ailments, boss moves, hero moments) on a dummy or
  at the hero's feet; x5 plays it five times. Moments: Level up and Evolve as the game plays them; Zoom and Fit.
- No rule change, no SQL change.

## Ultimates that look like ultimates (Dec 12, v0.139.0)
From his note: "the ultimates dont actually look like ultimates", "more umf, more particles, pleasant to the eye".
- **Every ultimate's own moment fits how it works** (`fx/ult-cast.js`, `LOOK`; "if archangel shoots down a sword, why
  it needs the beam from its body?"): sparks spiral into the hero, a flash, then a burst that shows where the power goes.
  Power sent up to the sky when something falls (Judgement's blade, the Infernal's meteor; Moonfall adds a crescent over
  his head); light rolled out over his range (Purge, Crescendo, Mark, Conversion, Heresy); a war cry (Frenzy, Rally, Enrage); a
  ring of fire (Inferno); frost (Blizzard); bolts round him (Storm); dark smoke (Doom, Demon gate); leaves (Spikes);
  rocks thrown up (Tectonic); melting into shadow (Clones); and a short flash when what he throws, lays or wakes is the
  show (Spear, Traps, Poison flask, Oil, Locusts, Totem surge, Barricade, Spinning blade, Ricochet). No beam from the
  body any more. Played twice, behind the hero and in front of him.
- **The Infernal's meteor** is as big as the moon: a dark rock with glowing cracks, wrapped in fire, trailing flame,
  smoke and embers, and it lands with the full blast (the Meteor shower's small ones stay as they were).
- **Moonfall is a moon falling**: a big moon (about 1.3 tiles across) with round craters and a lit side, a comet tail
  of moonlight and stars shed behind it.
- **They fall as things fall**: slow at the top and fastest as they land, so the path steepens into the ground (before,
  the moon and the meteor slowed down and flattened out just before landing).
- **Falling things are drawn over the heroes and enemies** (`SKY` in render.js, `KIT_SKY` in kit-art.js): before, the meteor
  was drawn with the zones on the ground, under the units and darkened with the ground round the ultimate.
- **A spotlight**: the ground darkens round the hero for about a second (render.js `spotOn`), so the moment stands out.
- **Afterglow** on the ultimates' own pictures (`fx/afterglow.js`): Judgement, Moonfall, the Naturist's spikes, Doom
  and the Crusader's spear get real light, a flare, a spark fountain, lingering stars and embers. The explosion (also
  the Fire Mage's shots) gets a smaller one.
- The flat stepped light ovals on the ground are now smooth light (`moments.js` groundLight).
No rule change, no SQL change.

## Missing visual cues, gamble odds, the Legendary light (Dec 12, v0.138.0)
From the Dec 12 notes ("Visual cues are necessary and mandatory"):
- **Blizzard** now shows: a wave of snow gusts sweeps across the whole board (gather, then streaks curving down, flakes,
  frost glints), before the freeze lands on each enemy (`fx/cues.js` SNOW_GUST).
- **Doom** (Occult): a violet flame gathers at the hero and shoots up, wisps fly out, then a skull pops over each enemy
  in range (DOOM).
- **The Poacher's arrow burst**: a toxic gas bubble pops at the enemy's body, gas and drops spill out on arcs and sink
  (TOXIC_BURST). The engine emits a `burst` event for the picture only.
- **Timed buffs** (Frenzy, Rally, Nature's grasp and others): an aura rises around the hero while it lasts, in front of
  the figure with its back half dimmer: flames, leaves or motes of the buff's colour (BUFF_AURA). The old ring stays for
  "Fewer effects".
- **Relic choice**: the Legendary light follows its card while it is still flying out of the chest, so it no longer sits
  beside a Legendary in place 2-4.
- **Portal and gate torches are off** for now ("they dont fit the style"). Painted options and the plan are kept in
  `PIXEL-ART-TODO.md` (section 6); `GATE_ART` in `game.js` turns the old ones back on.
- **Gamble odds**: 40% nothing, 20% jackpot (4x), 20% two relics, 20% curse; the plain "one relic" outcome is gone.
  This is a rule change: engine 62. No SQL change.

## The board is 14 x 6 (Dec 12, v0.137.0)
- **Wider and shallower:** the board is 14 tiles wide and 6 deep (was 12 x 8), as picked from the Dec 12 mockup. It fits a
  wide screen better, so the camera shows everything a little bigger.
- **New roads:** every level got a new road from `npm run maps` (same seed, same turn counts: 10 turns on the first levels
  down to 4 on the last). Most roads are about as long as before (20-31 tiles); levels 14-21 are 3-6 tiles shorter, since the
  board is less deep. No balance pass was done.
- **Rules changed** (the map is part of the match), so the engine version is now 61: replays and runs recorded before
  this one no longer play back. **No SQL change:** the server does not check the board.
- Tests that searched for a free tile up to row 8 now use the new size; the bot's shop test uses another seed, because on
  the new level 12 road the old seed lost before it could buy a tile.

## Relics, sun rays and the ultimate's wings, from the Dec 12 notes (Dec 12, v0.136.0)
- **The weather lives on the land.** The zone's light and weather (the Meadow's sun rays, fireflies, fog, ash, rain) used to
  be painted over the screen, so they slid along when the camera moved. They are now laid over the world, centred on the
  board (3 world px a pixel, 6 of the board's), and pan and zoom with it; their edges fade out, so a zoomed-out view never
  shows where they end (`pixelfx.js` drawWeather, `render.js` sky).
- **A relic pops only over the heroes it helps, half as big.** Fine arrows shows over the ranged heroes, not the Warrior; a
  whole-match relic (Four-leaf clover) over everyone; a Legendary relic over the heroes with what it needs; an ultimate relic
  over its form only. The rule is `relicHelps` in `relic-book.js` (the relic book uses the same one). The pop is drawn at the
  small size, landing just over the head, and its sparks, rays and twinkles are in the rarity's own colour instead of white.
- **Relic icons are the picture alone.** No dark slot and no rim on any relic icon now (`build_icons.py` writes relic_* bare,
  and relicu_* for the ultimate relics, which used the ability icons with their gold slot). The match's chips and the choice
  cards keep their own frames and rarity glow.
- **A Legendary relic has its own moment** (`fx/legend-pop.js`), for both the Legendary relics and the ultimate ones:
  1. anticipation: gold motes swirl in on arcs to a point over the hero's head and the light gathers there, 2. squash &
  stretch: the icon bursts out of it squashed, stretches up and settles, 3. follow-through: a star of light and a fountain of
  sparks falling on arcs, LEGENDARY pops up over it letter by letter, three motes circle it while it hangs, 4. timing: a slow
  gather, a sudden burst, a long hold, a slow float away, 5. arcs: the motes' spiral, the sparks' curves. He picked this look
  ('spiral', `STYLE` in `fx/legend-pop.js`) over the other one kept there ('beam': light falls from the sky and the icon rides
  down it). It replaces the bigger copy of the relic pop and its column.
- **The ultimate's wings stay up while it is ready** (`fx/ult-wings.js` READY): when the energy bar fills, the wings fold in a
  touch, sweep open on arcs, overshoot and settle, then beat slowly, a feather drifting off now and then, until the ultimate
  fires. They turn with the hero: their root sits on his back and the wing behind him is the long one, easing across when he
  turns. The ultimate starts from them: they fold tight (anticipation), then burst open as before. Fixed on the way: the left
  wing bent back in behind the hero, so only one wing showed; the two now mirror each other.
- **The relic choice too.** Each card lands with glints in its own rarity's colour (they were all the best offer's colour,
  a third of them white). A Legendary relic's card stands out: after it lands, gold motes swirl in to its icon (the same
  moment, light only), the icon bursts (squashed, then springing back) with gold glints, and it keeps a slow golden shine
  while the choice is open (`result-fx.js` legendMoment, `.legend` cards in `ui.js`). The ultimate relic choice, all
  Legendary, gets it on every card, one after another.
- Board size (12x8 or 14x6): a mockup only, nothing changed.
- No rules or SQL changed.

## The last ability moments as pixel effects (Dec 12, v0.135.0)
Batch 6, the last of `PROJECTILES-SPEC.md`, in `js/game/fx/moments.js` (the hero abilities stay in `fx/abilities.js`),
after the Pixel Lab sheets `fx_explosion`, `fx_moon`, `fx_moonburst`, `fx_spikes`, `fx_judgement` (kept as the reference,
shown only with "Fewer effects" on). No rings on the ground: light and dust are pushed out over it instead.
- **Explosion** (the Infernal's meteor, Fire Mage splash, totems, procs): a hot ball squashed flat for a moment, then it
  bursts into a boiling fireball stretched upwards, flames and embers thrown out, smoke rolling up after, its light and
  dust pushed out over the ground.
- **Infernal's meteor**: Hellfire's flaming rock, big, falling on its curve with flame and smoke behind it.
- **Moonfall**: a pale cratered moon falling on an arc from the side, motes trailing behind; where it lands, a flash
  squashed on the ground, pale light racing out, moon rock and frost thrown on arcs, motes drifting up.
- **Bramble spikes**: thorny spikes shoot up out of the ground in a wave from the middle out, past their height and back,
  then sink; dirt thrown up.
- **Judgement**: a glint up high, then a great sword of light drops point-first and slams in: a flash, sparks and dirt,
  light pushed out; it stays lodged, shining, and fades.
- **Crusader's spear landing** (left from batch 2): a flash, then a wave of dust and gold light shoved out.
- No longer loaded: `proj_fireball`.
- `tools/menu-fx-check.mjs`: scenes `moments`, `moments3` (all of them on a wave).
No SQL or rules changed.

## Lightning as pixel effects (Dec 12, v0.134.0)
Batch 5 of `PROJECTILES-SPEC.md`, in `js/game/fx/lightning.js`, after the Pixel Lab sheets `fx_strike` and
`fx_impact_lightning` (kept as the reference, and shown only with "Fewer effects" on).
- **Strike from the sky** (the storm map effect, Thunder, the Lightning Mage's storm): a faint flicker up high, then the
  bolt cracks down in two jagged steps, a flash squashed flat on the ground, sparks bouncing out and an afterglow that
  flickers out.
- **Beams** (chain lightning and every other drawn line between two points: the Paladin's chain and thrust, the Warlock's
  drain, totems, procs): a crackling bolt with a glow, a coloured body and a white heart, re-forked every other picture,
  with small side forks and sparks; it thins and flickers out. Each gets a frame just around its two ends.
- **Crackle** where a chain bolt or a lightning shot lands: a pop of light, short forks crackling round it, sparks.
- Fix (from v0.133.0): the hero's colour now reaches the melee slash's edge (an option named `color` was being taken
  for the palette before it reached the effect; the effects' own colour option is now `tint`).
- `tools/menu-fx-check.mjs`: scenes `bolts`, `bolts3` (strikes, chains and beams in a match).
No SQL or rules changed.

## The melee slash as a pixel effect (Dec 12, v0.133.0)
Batch 4 of `PROJECTILES-SPEC.md`, in `js/game/fx/slash.js`, after the Pixel Lab sheet `fx_slash2` (kept as the reference).
- Every sword arc (the Warrior's, Rogue's and Paladin's swings, their forms, the Rogue's double swing, echoes) is now a
  crescent drawn along the blade's arc: its head sweeps from one end to the other in a few pictures, a white-hot leading
  edge that shines with the hero's colour on its rim, fading inwards into a see-through smear tinted by the hero; thick
  at the head and thin at its tail, then flung a little outwards while its tail is eaten away, sparks flying off the head.
  A critical hit's slash is gold, as before. It still waits for the blade to land on hand-timed attacks.
- Each slash gets a frame just around its arc (`slashBox`), so a long reach costs little (about 0.4 ms a picture).
- The old Pixel Lab sheets only show with "Fewer effects" on. The full-circle sweeps (auras, slams) are unchanged.
- `tools/menu-fx-check.mjs`: scenes `slashes`, `slashes3` (the three melee heroes' forms on a wave, at x1 and x3).
No SQL or rules changed.

## Elemental and lobbed shots as pixel effects (Dec 12, v0.132.0)
Batch 3 of `PROJECTILES-SPEC.md`, in the same style (glow, light, particles left hanging in the air), in
`js/game/fx/elements.js`; the Pixel Lab sheets stay as the reference.
- **Fire, cold and lightning bolts** (the evolved Mage forms and any elemental bolt): a boiling fireball whose tail
  flickers, shedding flames, embers and smoke, bursting into flame; a pale-blue ice crystal leaving frost and cold mist,
  shattering into ice; a zigzag of lightning struck again every picture and jittering sideways, spitting sparks.
- **Bottles**: the Alchemist's are lobbed on an arc with their shadow under them (in the drawing only: in the rules they
  are still homing bolts; `flaskArc` in `render.js` lifts them by how far they have flown against what is left to the
  target, so they come down as they hit), tumbling (a lit rag in the fire one's neck, green bubbles from the toxic one),
  and smash on the ground into fire or a green splash; the Toxicologist's poison flask is lobbed high with its shadow on the ground
  under it, growing as it falls, and smashes in a big green splash where it lands.
- **Hellfire** (Infernalist): a dark-red meteor lobbed on its arc, pointing along its curve, trailing flame and smoke,
  its shadow coming in under it; it lands in flame and smoke.
- **Fusion orb** (Mage's Empower): the fusion bolt, big, in a glow pulsing through its three colours.
- **Lance of light** (Archangel): the piercing shot's streak, shorter.
- **Swarm of locusts** (Witch Doctor): a buzzing cloud of little bodies circling over the path, their wings flickering.
- Shadows and splashes on the ground are blended (see-through), not dithered.
- No longer loaded: `proj_ice_shard`, `proj_spark`, `proj_flask_fire`, `proj_flask_toxic`, `proj_hellfire`
  (`proj_fireball` stays for the Infernal's falling meteor).
- `tools/menu-fx-check.mjs`: scene `elementbench` (each one close up), `lobs`, `lobs3` (all of them fired in a match).
No SQL or rules changed.

## Arrows and thrown weapons as pixel effects (Dec 12, v0.131.0)
Batch 2 of `PROJECTILES-SPEC.md`, in the same style as the casters' shots (glow, light, particles left hanging in the air),
in `js/game/fx/weapons.js`; the Pixel Lab sheets stay as the reference.
- **Arrows**: a steel head, a wooden shaft and fletching, a pale streak of air behind. The Marksman's are gold with gold
  twinkles, the Hunter's green and dripping poison.
- **Dart** and the **Toxicologist's dagger**: short blades spinning end over end; the dagger leaves green bubbles that pop.
- **Piercing shot** (Marksman): light pulled in round the bow for the whole wind-up, a flash, then a long white-gold streak
  shedding motes.
- **Commander's sword**: steel, a brass guard and a blue gem, a wake of air either side and a glint running on the blade.
- **Crusader's spear**: a long shaft with a leaf-shaped steel tip and pale-gold light along it.
- **Boomerang** (and the blades orbiting in its ultimate): a green chevron spinning, a blur of its spin behind it.
- **Physical hit** (arrows, darts, daggers and any shot without a hit of its own, and a kill with no spirit): a flash
  squashed across the blow, a four-point glint that swells and shrinks, sparks sprayed with the blow. An arrow sticks in
  the target and quivers for two pictures, then blinks out.
- `drawShot` can pass more for a shot to read each frame (an arrow's kind, the piercing shot's wind-up).
- No longer loaded: `proj_arrow*`, `proj_dart`, `proj_dagger_toxic`, `proj_piercing`, `proj_sword`, `proj_boomerang`,
  `fx_impact_physical`, and batch 1's `proj_bolt_arcane`, `proj_seed`, `proj_holy`, `proj_shadow`.
- `tools/menu-fx-check.mjs`: scene `weaponbench` (each one close up), `shotsr`, `shotsr3` (the Ranger in a match).
No SQL or rules changed.

## The casters' shots as pixel effects (Dec 11, v0.130.0)
Batch 1 of `PROJECTILES-SPEC.md`: the shots of the base Mage, Priest, Warlock and Druid and where they land are now pixel
effects made the way the pixelfx library's own are (glow, lights, simulated particles), in `js/game/fx/shots.js`. The
Pixel Lab sheets stay as the reference for shape and colour.
- **Mage**: the fusion bolt, a boiling fireball, an ice shard and a spark of lightning twisting round each other, each
  leaving its own trail (embers and puffs of fire, frost flakes, sparks); it lands in a burst of fire, ice and arcs.
- **Priest**: a white-hot heart in a flickering gold star, a beam of light behind, twinkles left in the air; it lands as a
  star of light that opens, holds and draws back, with a ring of light rolling out.
- **Warlock**: a bobbing skull wrapped in purple flame that curls off behind it, with smoke and embers; it squashes, then
  bursts into dark fire with pink cracks.
- **Druid**: a leaf whirling on a wavy path in green light, pollen and small leaves falling off it; it scatters into
  leaves that flutter down.
- **Any other spell bolt** without a look of its own: a violet crystal with a light at its tip, sparkles streaming off;
  it shatters into splinters.
- A shot follows its projectile (`drawShot` in `pixelfx.js`): it is told how fast it moves, so what it drops stays where
  it was dropped; it is drawn every frame, its shapes in 16 directions on the grid (never a turned picture), and stays on
  with "Fewer effects" (it is the shot itself). Each starts with a gather of light at the hand. About 0.3-0.45 ms a shot
  a frame.
- The old sheets (`proj_shard`, `proj_lightbolt`, `proj_skullflame`, `proj_leaf`, the `proj_orb_*` and the arcane,
  holy, shadow and nature impacts) are no longer loaded.
- `tools/menu-fx-check.mjs`: scenes `shotbench` (each shot close up), `shots`, `shots3` (x3), `shotsd` (the Druid).
No SQL or rules changed.

## Whole pixels: fixes (Dec 11, v0.129.1)
Fixes to v0.129.0, after Alin saw blurry pictures and cooldown fades bigger than their icons:
- Big pictures (hero portraits in the hero list and the match) were sometimes drawn from a tiny copy blown up 15x
  (blocky): a small copy is now only used for a picture shown smaller than its art (`pickStep`, SHRINK).
- Pictures that the screens drew smooth (`image-rendering:auto`, from when they were scaled unevenly) blurred at 2x and
  3x: every snapped picture, the backdrops and the card frame are drawn pixel-sharp now.
- An icon that fills its box (the ability icons under their cooldown sweep) now resizes its box too, so the sweep covers
  exactly the icon.
- Every picture keeps the space its layout gave it, centred in it, so labels, rows and grids stay where they were (the
  menu's labels, the achievement cards); pictures of one row share one step (the menu icons, the crafting types); icons
  in a row can no longer be squeezed narrower than tall.
- `node tools/menu-fx-check.mjs <out> uipx` now also checks for blurry pictures, small copies blown up and overlays
  bigger than their picture, on 18 screens (login, settings, leaderboard, the hero list and page, a match with three
  heroes fighting, the result chest...). All clean at 1280x720 and 1920x1080.
- No rule change, no SQL change.

## Whole pixels on the screens outside a match (Dec 11, v0.129.0)
Outside a match, almost every picture was drawn at an uneven size (about 270 of 280 measured on ten screens, from 0.16x
to 4x), so their pixels came out different sizes. Now every picture is drawn at a whole number of screen pixels per art
pixel, the whole step nearest the size the screen asked for ("whole steps"; a single pixel size for everything would
have shrunk the hero portrait and menu icons, and is left for when the art is remade, PIXEL-ART-TODO.md).
- `js/core/pixel-ui.js` snaps every picture as a screen puts it on the page, and again when the window changes size.
  Backgrounds drawn to cover a box (banners, act pictures) get a whole-step size too.
- Pictures shown much smaller than their art (the relic book's hero faces, the act pictures in the achievements, small
  item icons) use copies made 2, 4 or 8 times smaller by `art/pixellab/build_small.py` (`assets/small/`; each new pixel
  is the most common colour of its block, so no blur).
- Frames, buttons and the wood/leather/iron/slate textures are drawn at `--px`, one pixel size picked from the window
  (1 up to twice 1280x720, 2 from 2560x1440). The menu valley, the camp scene and the world and act maps fill the window
  at a whole step (they may lose a thin edge or show a thin dark margin).
- `node tools/menu-fx-check.mjs <out> uipx` measures every picture on ten screens (`UIPX=1` lists each uneven one,
  `VIEW=1920x1080` another window): all whole now, except a picture inside a pulsing animation. `tests/pixel-ui.test.mjs`.
- No rule change, no SQL change.

## The Pixel Lab effect sheets no longer pop in whole (Dec 11, v0.128.1)
Every effect sheet was measured (how much of its shape shows on each frame). The slashes, the crit, the physical hit,
the swing and the explosions already build up; five impacts (arcane, holy, nature, shadow, lightning) showed 60-100% of
their shape on frame 1, and the lightning strike all of it.
- Those impacts now open out from their middle over their first 0.07 s (a window round their centre that widens, so the
  pixels stay one size: they are too small to scale), then play their frames (`render.js` FX `grow`, `GROW`).
- The lightning strike flickers faintly for 0.05 s before it lands (`FLICKER`).
- `node tools/menu-fx-check.mjs <out> sheets` plays them; `tests/fx-sheets.test.mjs`.
- No rule change, no SQL change.

## The screens' moments, each with its own move (Dec 11, v0.128.0)
Batch 5 of `EFFECTS-SPEC.md`, the last one: pixelfx effects in `js/game/fx/screen.js`, played on the window's effect
layer through `ui-fx.js` `fx()` (1 effect pixel = 3 window px):
- Crafting: a hammer rhythm: tap, tap (the anvil shakes), a held beat, then one strike: a flat white star and sparks
  thrown up that fall and bounce on the anvil. The new item then comes out with the loot reveal (wobble and squash,
  stretch, slam, then light and glints).
- Turning materials into one: the pieces circle slowly, then orbit inward on a spiral into the next counter and fuse in
  a flash.
- Combining gems: the gems fly in from their sockets, squash against each other with a clink, then a diamond of light
  swells in the new gem's colour and pops into sparkles.
- Taking a talent: the node fills like a liquid from the bottom, its surface sloshing, then pops; a track's end sends a
  spark along the line instead of a column of light.
- Selling and disenchanting: the item cracks into dust (gold, or its material's colour) that drops a little and drifts
  away on a curve; selling also throws coins.
- An achievement claimed: its card gets the loot reveal, then the burst, coins and confetti (the confetti no longer
  comes before the server answers).
- Every "made" flash (equipping, a new gem, a reroll...) now crouches a little before it brightens instead of starting
  big on its first frame. The rings on the ground under a chosen path and a newly opened level are gone (the result
  chest keeps its shockwave: it is step 5 of the loot reveal).
- No rule change, no SQL change.

## Rewards in a match: a pinata prize, three gamble looks, heroes jumping on a win (Dec 11, v0.127.0)
Batch 4 of `EFFECTS-SPEC.md`:
- A boss's prize pops like a pinata (`js/game/fx/pinata.js`): a ball of gold light swells where it fell and wobbles
  (flat, tall, flat), bursts in a white star with gold shards arcing out and bouncing, and only then the coins come out,
  bounce and fly to the gold counter. No ring, no column.
- The gamble's results each look different: a jackpot pops the result box (squashed, then stretched up), glints rain out
  of it and coins fly to the gold; a relic is a short sparkle on the box; nothing sags the box and one grey puff drops
  off it; a curse sags it and violet puffs rise.
- The win: no column. Each hero jumps for joy, one after another: a crouch, up stretched on an arc, down squashed, a
  smaller second hop, with dust where it lands (it plays though the game has stopped); the fireworks stay.
- `node tools/menu-fx-check.mjs <out> rewardfx` records them.
- No rule change, no SQL change.

## Hero abilities and ailments, each with its own move (Dec 11, v0.126.0)
Batch 3 of `EFFECTS-SPEC.md`: pixelfx effects in `js/game/fx/abilities.js` and `js/game/fx/ailments.js`, the hero look
(light pushed out), and no rings on the ground anywhere now (the hero landing and the tile laid down lost theirs too).
- Execute: a hair-thin line flicks across, then a curved slash sweeps over the enemy and its edges drift apart; a glint.
- Pin (the Crusader): the light pulls tight to a point, bursts in a flat star on the enemy, dust rolls out sideways; the
  enemy squashes a little.
- Sanctuary: a thin line, then a column of light widens where the enemy was and lifts off with motes spiralling up; a
  drop of light falls where it lands and splashes flat.
- Heresy: on each hero a red core swells at the chest, flames lick up both sides and embers arc out.
- Tectonic and the Warrior's Ground slam: the ground trembles, cracks race out, rocks pop up along them and bounce.
- Trap: the jaws open wider, snap shut and bounce, steel glints spring out.
- Fusion orb: it shrinks and brightens, bursts flat then tall, and fire, cold and lightning sparks curl out.
- Ailments, again every so often while they last: burn (flames on curves from hot spots, embers drop), shock (a spark
  point, then zigzags jump across the body), chill (frost climbs from the feet in steps, then melts), freeze (ice shards
  snap up from the ground in three steps; when it ends, cracks run up and the ice falls away), poison (bubbles wobble up
  and pop, a drip falls).
- `node tools/menu-fx-check.mjs <out> abilityfx` records them all.
- No rule change, no SQL change.

## Boss abilities in the enemy look (Dec 11, v0.125.0)
Batch 2 of `EFFECTS-SPEC.md`. Enemies pull in first, dark with a bright core (heroes push light out). Pixelfx effects in
`js/game/fx/`, no rings on the ground:
- A boss arrives (`boss-arrive.js`): the ground under it darkens and spreads while specks are pulled in and the shake
  builds in three steps, then a stomp: dust blasts out sideways along the ground and pebbles bounce.
- Split (`split.js`): it shudders while a bright crack runs down it, then tears: the crack's edges sweep apart to the two
  halves, shards fly and bounce, and both halves land squashed.
- Ward (`ward.js`): specks in the resisted type's colour are sucked in on spirals and lock on; it then wears a shimmering
  outline in that colour (a band of light runs down it) instead of a ring at its feet.
- Shield breaks (`shield-break.js`): cracks spread across the summoner's bubble, then it shatters into pieces that bounce.
- Steal: coins are pulled out of your gold counter on an arc into the thief, which gulps (squashes) as each lands.
- Blink (`blink.js`): it crouches while specks pull in where it leaves, streaks to where it lands (unseen meanwhile) and
  lands squashed in a flat puff.
- Summon (`summon.js`): specks pull in to a dark hole at each minion's spot; the minion pops up squashed and springs up.
- Enrage, regen and curse wisps sway as they rise.
- `juice.js`: `squeeze` (an enemy drawn shorter or unseen for a moment, rows dropped so its pixels stay one size),
  `shudder`, `drawWard`. `node tools/menu-fx-check.mjs <out> bossfx` records all seven.
- No rule change, no SQL change.

## Hits, crits, deaths, coins and the gate, each with its own move (Dec 11, v0.124.0)
Batch 1 of `EFFECTS-SPEC.md`, now pixelfx effects (`js/game/fx/`) at the board's own pixel:
- Hit (`hit.js`): a white contact star, long along the blow for one picture, then the damage type's pieces fly on with
  the blow: glints, flames licking up swaying, shards that fall and bounce, wobbling bubbles that pop, zigzag sparks,
  puffs; a grey clink when armour stopped it. The enemy is also drawn squashed (rows dropped) while it flashes white.
- Critical hit (`crit.js`): a hit-stop (the enemy is held still for two pictures while a point of light pinches in),
  then a star cracks open, long along the blow, springs back and snaps shut; hot streaks fly on and bend down. The old
  crit sprite is gone.
- Death (`spirit.js`): the enemy sinks squashed in its own colours, flashes white, rises as a lit copy of itself (its
  shading kept, a bright edge) in the colour of the blow, stretched, on an S-curve, and breaks into motes from the top
  down. A boss also kicks dust out sideways. No ring, no impact sprite.
- Kill coin: pops out squashed, stretches as it rises, spins, crouches for a picture, flies to the counter on a curve and
  lands with a glint.
- An enemy gets through: the gate's torches duck, then flare up tall (`torch-flare.js`), and the screen's edge pulses red
  twice, the second weaker.
- Cost: the small common effects have their own pool (120) and change picture 15 times a second; the torches and portal
  at the 30 they were made for. 123 small effects at once add about 1.4 ms a frame in a headless browser.
  `node tools/menu-fx-check.mjs <out> fxperf` measures it, `hits` records the batch.
- No rule change, no SQL change.

## The ultimate spreads wings of light (Dec 11, v0.123.0)
- An ultimate no longer draws rings on the ground. Wings of light in the hero's colour sit folded tight up his back while
  they gather light (anticipation), sweep open upward on curves, overshoot and settle, beat once, and shed feathers that
  drift down swaying (follow-through). The hero flashes white and the view shakes as they open. It's a pixelfx effect
  (`js/game/fx/ult-wings.js`); juice.js keeps only the shake.
- The evolution lost its rings on the ground too (the light gathering at the chest and the burst stay).
- `EFFECTS-SPEC.md`: the plan for every other effect. Each gets its own signature move, all share one look, there are
  no rings on the ground, and every effect becomes a pixelfx effect.
- No rule change, no SQL change.

## Hero moments with Disney's rules (Dec 9, v0.122.0)
The moments on a hero follow the animation rules now kept in CLAUDE.md (anticipation, squash & stretch, follow-through,
timing, arcs), and a relic comes out the way loot does (wobble + squash, stretch, slam, light, shockwave, particles):
- Relic: its icon wobbles squashed at the hero's chest, stretches as it shoots up (with a smear), slams in over his head,
  sinks and springs back, flashes, sends a shockwave ring and throws sparks out on arcs. A legendary relic does the same,
  twice as big, riding up a column of light that flares when it lands.
- Level up: gold motes gather in to his feet first; the arrows launch fast, long while fast and squat as they slow, the
  outer two curving out; LEVEL UP crouches, jumps stretched, lands squashed and springs back.
- Evolution: light spirals in to his chest and a ring pulls in on the ground before the burst; the hero's white flash and
  the shake wait for it. Shards fly on arcs, stretched while fast, and bounce once. The form's name lands letter by letter.
- Tile upgrade: the square pulls in, snaps out past the tile and settles, with a shockwave square.
- Ultimate: a ring pulls in to the hero's feet before the rings snap out; the flash and shake come with them; the glints
  are thrown up and fall back.
- `js/game/fx/_moves.js`: the shared moves (keyframes, a spring, squash and stretch done with whole pixels, sparks on arcs).
- CLAUDE.md keeps the rules: Disney's five, the loot reveal in six steps, and what makes a hit feel good.
- No rule change, no SQL change.

## One pixel size on the match screen (Dec 9, v0.121.0)
Scaling pixel art by a number that is not whole makes its pixels uneven (nearest filter) or blurry (smooth filter), and a
2x picture next to a 1x one gives the scene two pixel sizes. Now the board is drawn as one picture at 1:1 and scaled up whole:
- `js/game/pixels.js`: the board's pixel size is the heroes' own, 2 art pixels per world px (80 a tile). The board is drawn
  into a picture at that size, then scaled to the screen x1, x2, x3... with hard edges (`render.js` draw).
- The zoom goes in those whole steps (`camera.js`): the +/- buttons and keys move one step, the wheel and pinch snap to the
  nearest. The picture sits on whole pixels.
- The ground is no longer squashed (`TILT` 1): squashing it dropped one row of its pixels in every 8.
- Heroes, forms and enemies are drawn at their own pixels with hard edges (no smooth filter). Other pictures (icons,
  projectiles, effects, scenery, pixel effects, particles, weather) are drawn at a whole number of the board's pixels, at
  least 1:1, never 1.6x.
- Not yet right, waiting for new Pixel Lab art after Dec 15: the ground tiles (32 px art, now 2.5 board pixels each), the
  small enemies (goblin, minion, half-boss: drawn at their own size, so bigger than before), the rocks, flowers and mushrooms
  (bigger than before), and the icons, projectiles and effects drawn 2x.
- `tools/pixel_audit.py` lists art files stored bigger than their pixels, and with `--shot` checks a screenshot of a match is
  made of whole blocks (`PNG=1 node tools/menu-fx-check.mjs <out> pixels` takes one).
- No rule change, no SQL change.

## Hero moments you can tell apart (Dec 9, v0.120.0)
Every moment on a hero used to be a column, a ring and some glints, so they all looked alike. Now each has its own shape,
made with pixelfx's drawing tools as the game's own effects (`js/game/fx/`):
- Ultimate: the rings on the ground stay (only an ultimate has rings), and the hero flashes white for a moment.
- Level up: gold arrows rise up the hero and LEVEL UP jumps up over the head. No column, no ring.
- Relic: the relic's own icon pops up over the hero's head on a star of rays in its rarity's colour, then floats away.
- Legendary relic: the same icon pop, twice as big and orange, on a column of light behind the hero (the only moment with a column).
- Evolution: the hero flashes white, a burst of rays and shards in the new form's colour, and the form's name stamps in over the head a letter at a time.
- Shop tile upgrade: the tile's square lights up from its edges, flat on the ground (a new tile still gets its ring and dust).
- The old looks stay only as the fallback when pixel effects can't play. `pixelfx.js` can now make a palette from one colour
  and draw an effect flat on the ground. The old collect-burst and holy-pillar effects were removed from the vendored copy.
- No rule change, no SQL change.

## Fix: the game did not load on GitHub Pages (Dec 9, v0.119.1)

v0.119.0's pixel effects library has helper files named `_lib.js`. GitHub Pages builds the site with Jekyll, which leaves
out every file whose name starts with `_`, so they were missing on the live site and the game stopped loading. An empty
`.nojekyll` file now tells GitHub Pages to serve every file as it is (a test checks it is there). No rule or SQL change.

## Pixel effects from Patch's pixelfx: combat, the map's life, rewards (Dec 9, v0.119.0)

The game now plays code-drawn pixel art effects from pixelfx, Patch's "Pixel effects" block (patch/pixel-effects, MIT).
Each place it plays one sets the block's controls in code (`USES` and `WEATHER` in `js/game/pixelfx.js`): the effect,
a palette from the game's colours, speed, size, mirror off, seed, and the block's stand-in character always off.
- **Combat:** the Warrior's Ground slam raises a dust cloud; the Fusion orb bursts as a pixel plasma explosion in fire colours;
  critical hits flash gold; burning enemies catch fire, shocked ones get a zap, frozen ones ice over, poisoned ones splash
  acid, cold hits throw snowflakes. Each enemy shows one at a time, and the same one at most every few seconds.
- **The map's life:** a dark portal where the enemies come in, torches either side of where they head, and weather by
  zone: sunbeams in the Green Meadow, fireflies in the Deep Forest, fog in the Mire, hot light in the Red Canyon, falling
  embers in the Ashlands, rain on the storm map.
- **Rewards:** a gold burst on a level up, a gold pillar on an evolution, coins from a boss's prize, gold confetti on an
  achievement's Claim, fireworks on a win.
- At most 24 on the board at once; none with "Fewer effects". The old effects stay where pixelfx doesn't play.
- `js/vendor/pixelfx` holds the library's core, its licence and only the 20 effects used; `tools/vendor-pixelfx.mjs`
  copies them from a clone of the block. `tools/menu-fx-check.mjs`: the `pfxforest` and `pfxash` scenes.
- No rule or SQL change.

## Empower upgrades the attack: Ground slam and Fusion orb (Dec 9, v0.118.0)

Empower (the base Warrior's and Mage's ultimate) no longer doubles the next attack: it turns it into a bigger one.
- **Warrior, Ground slam**: he raises his sword and slams the ground; every enemy within 1.6x his range takes 2x his damage
  and is pushed back 1 tile (bosses less, as with every knockback). A ring and dust spread from him as the blade lands.
- **Mage, Fusion orb**: she hurls a big orb of fire, cold and lightning at her target (it flies on to the spot if the target
  dies); it bursts there, and every enemy within 55 px takes 2x her damage and is set on fire, chilled and shocked. Rings
  in the three colours, an explosion.
- Their evolved forms keep their own ultimates. New icons: the Fusion orb's (Pixel Lab, `art/pixellab/icons/a11.png`); the
  Ground slam keeps the old Empowered strike's fist.
- `EMPOWER` in `js/engine/ultimates.js` (the numbers), the `orb` projectile in `js/engine/projectiles.js`.
- Rules changed: `ENGINE_VERSION` 60. No SQL change.
- `tools/menu-fx-check.mjs`: the `empower` scene.

## Achievements screen rebuilt to grow (Dec 9, v0.117.0)

- **Tabs, a list, cards**: the tabs along the top are the groups (Acts, Heroes), the list down the left the group's
  categories (each act and Endless, each hero) with their picture, how many goals are done, a bar, and a gold mark with
  how many wait to be claimed. The chosen category gets a banner (its picture, name, progress) and its goals as cards,
  ready ones first and claimed ones last, as many as fit the window, with a pager when there are more (no scroll bars).
- **Made to grow**: `GROUPS` and `CATEGORIES` in `js/content/achievements.js` decide the tabs and the list; a goal goes
  in a category by its act, Endless or hero, or by `cat`. Adding goals, categories or tabs needs no change to the screen.
- A tab shows how many goals in it wait to be claimed; "N to claim" (top right) jumps to the next one. The screen opens on
  a category with something to claim.
- `tools/menu-fx-check.mjs`: the `achheroes` scene (it also checks that nothing on the screen scrolls).
- No SQL change; rules unchanged.

## Wind: swaying trees and drifting leaves (Dec 9, v0.116.0)

- **A breeze**: the trees around the map step their leaves 1 art pixel downwind and back, each on its own beat; bushes
  half as much. Only the top of the crown moves fully, the next part half as far, the trunk not at all, in whole pixels,
  so it reads like hand-made pixel animation (no new art: `drawSwaying` in `js/game/render.js`).
- **Gusts**: every few seconds a gust sweeps across the land from left to right, so the trees further along bend a moment
  later, up to 2 more pixels.
- **Leaves and dust** drift across the screen, faster and more of them in a gust (`js/game/wind.js`).
- It runs on the real clock (no faster at x3) and is off with "Fewer effects". The screen only: rules unchanged.
- `tools/menu-fx-check.mjs`: the `wind` scene; `tests/wind.test.mjs`.
- No SQL change.

## The Mage's fusion bolt; arcane is gone (Dec 9, v0.115.0)

- **Fusion bolt**: the Mage's basic attack is now a third fire, a third cold and a third lightning (it was arcane), so its
  hits can burn, chill and shock (the 5% element chance of each part). It flies as a small fireball, ice shard and spark
  twisting round each other, with a trail of all three colours. Its tags: Spell, Projectile, Fire, Cold, Lightning, so fire,
  cold and lightning talents, relics and gear count for it (`damageType: 'fire'` with `convert` in `js/content/data.js`).
- **Its forms keep one element**: the Fire, Cold and Lightning Mage drop the mix and the other two tags (`convert: null`).
  A Mage on a path leans its bolt toward that element: 20% to 50% of it more (`previewConvert` in `js/engine/preview.js`).
- **No more arcane damage**: the type, its gem (Amethyst), its colours and labels are removed. The Elemental gem family is
  Fire, Cold and Lightning.
- **Shock opens enemies to every damage type**: a shocked enemy takes 25% more from every hit (it opened them to arcane
  only), on top of a type's own link (frozen and shocked: physical +25% twice). Shock still lowers defenses too.
  `RING_ALL` in `js/content/synergies.js`; the hero pages say it under "Hits harder".
- **The Mage's relic offers**: with no path, fire, cold and lightning relics (Spreading flames, Permafrost, Thunderhead,
  Conductor); with a path, only that element's (tests/relic-offers.test.mjs).
- Rules changed: `ENGINE_VERSION` 59 (old replays of matches with a Mage play out differently).
- **SQL changed**: run `supabase-update.sql`. The Amethyst rows leave the gem list, and arcane gems you already own become
  Rubies (fire) of the same rarity and item level.
- `tools/menu-fx-check.mjs`: the `fusion` scene.

## Combat feel: hits, the boss bar, a boss's entrance, summoned bosses count (Dec 9, v0.114.0)

Already in the game before this: the white flash on a hit and the boss's arrival effect (ring, dust, shake).
- **Hits** spray their pieces away from the hero that struck (they flew to either side before) and push the enemy back
  a few px for a moment, half as far for a boss. The push is drawn only: the enemy does not really move
  (`onHit(..., from)`, `pushOf` in `js/game/juice.js`).
- **The boss bar** (`js/game/boss-bar.js`, `#bossBar`): the toughest boss on the field, its name over a big bar at the
  top. The fill drains over 0.75 s, a pale ghost of the life it had follows 0.4 s later, a hit flashes and jolts the
  bar; green, amber from half its life, red from a quarter.
- **A boss's entrance**: solo, when a boss comes onto the map (a wave's or a summoned one, not a split half), the match
  holds still for 0.9 s so it can be seen; its arrival effect and the idles go on (`BOSS_HOLD` in `js/game/game.js`).
  Co-op never holds.
- **Summoned bosses count**: each one killed (not one that got through) counts as a boss for the achievements, and at
  the end of the match gives an item (50%) or the Rough Stone of a boss (2). `SUMMONS` in `js/content/rules.js` (the
  shop's cooldown moved there); `finish_run` takes `p_summoned`, at most `rule_summon_cap` (one, then 5 waves). The game
  sends it only when there are some.
- `tools/menu-fx-check.mjs`: the `boss` scene.
- **SQL changed**: run `supabase-update.sql` (finish_run gets a sixth argument, two new rule functions). The rules of the
  match did not change.

## Camera: tilt 0.88, the same size front and back (Dec 9, v0.113.1)

- `js/game/camera.js`: `TILT` 0.88 (was 0.8) and `FAR` 1 (was 0.8). The map's far side is no longer shrunk, so heroes,
  enemies and trees at the back are the same size as at the front, and a hero's range is a plain oval.
- With `FAR` 1 there is no perspective, and the pinhole formulas would divide by zero, so `project`, `unproject` and
  `zoomAt` have a flat case (`X = x - OX`, `Y = TILT * (y - OY)`); a `FAR` below 1 still works as before.
- The camera tests check the angle (the far edge as wide as the near one, the depth squashed by the tilt) instead of
  the horizon, which a flat camera does not have.
- No rules or SQL changed.

## Fixes from the Dec 9 notes: coins, range circle, HUD gap, where gold comes from, item stats (Dec 9, v0.113.0)

- **Coins from kills**: every kill that pays now shows its coin at every speed (at x2 and x3 some were skipped on
  purpose, which read as gold missing). Summoned minions, which pay nothing, no longer show one.
- **Range circle**: drawn through the camera point by point, so its far half is smaller than its near half, matching
  the range the game really uses (before, it was scaled by the hero's own depth and came out too big at the back).
- **HUD gap**: the match's HUD keeps an 18 px gap from the screen's edge (`--edge` in `index.html`).
- **Where gold comes from**: under the gold, "Wave clear +N" (what clearing this wave pays), the interest line (as
  before) and "Kills +N this wave". The engine gives the HUD `wavePay` and a `killGold` event; the pay itself is the
  same as before (`waveCleared` now uses `wavePay`).
- **Item stats** are a table in the tooltip: the number in its own column (gold), the stat, and the rank as four small
  squares in the rank's colour, rows striped (`splitStat` in `js/content/items.js`, `row` lines in `js/core/tooltip.js`).
  Before, each bonus was one sentence in its rank's colour with "(rank N)", hard to read with several.
- **Relics tab**: no tooltip on the relic cards (they already show everything); hero and damage-type buttons say just
  their name.
- `tools/menu-fx-check.mjs`: scenes `socket`, `hop`, `boonheroes`, `mapvote`, `hud`, and still shots of screens.
- No rules or SQL changed.

## Game feel, part 8: shop tiles and boons (Dec 9, v0.112.0)

- **Shop tiles**: a tile put down lands with a ring, dust and glints in its colour (gold for Greed, violet for Conduit);
  each upgrade sends up a column of light and a ring, bigger at each level (`onTile` in `js/game/juice.js`). The shop
  tells the screen with a new `tile` event (`js/engine/shop.js`, an event only: the rules did not change).
- **A boon or map effect chosen** (the vote after a wave, solo or co-op, and Endless's map vote): a "Boon: …" (or
  "Map: …") banner in its colour, glints on every hero, and its chip in the top bar flashes.
- `tools/menu-fx-check.mjs`: the `tile` and `boon` scenes.
- No rules or SQL changed.

## Game feel, part 7: the relic chest, a new act, gear, rerolls and the last quiet moments (Dec 9, v0.111.0)

- **Relic choice**: when it opens, a chest in the middle shakes and bursts open in the colour of the best offer, and the
  three cards fly out of it to their places (a reroll pops the new cards in where they are). The cards can be picked at
  once while it plays (`relicChest` in `js/game/result-fx.js`).
- **New act screen**: the zone's picture flashes in, a ring runs out under it and glints fly in the zone's colour, the
  title springs up, then each thing the act unlocks pops in after the other (`milestoneFx`).
- **Putting an item on** (hero page): the slot flashes with glints in the item's rarity colour and the hero hops.
- **Hoard reroll** (result screen): the item flips while the server rolls it, then comes back in a puff and glints in its
  new colour, with a column of light when it got better.
- **Respec** (talents): a glint flies from every talent given back to the points counter, which flashes.
- **Wearing a title** (achievements): the title glints.
- **Co-op lobby**: a player who joins gets a puff and glints in their colour on their slot.
- **Level map**: the first time you see a newly opened level, its flag waits for the map to zoom in, then drops in and
  lands with a ring, dust and glints.
- "Fewer effects" turns all of these off.
- `js/game/ui-fx.js` now also gives the screens `q` and `later` (they had their own copies).
- `tools/menu-fx-check.mjs` records the new moments too.
- No rules or SQL changed.

## Game feel, part 6: the loot chest and the screens outside the match (Dec 8, v0.110.0)

- The result screen's loot comes out of a chest (`js/game/result-fx.js`; art `assets/chest_closed.png`, `chest_open.png`,
  built by `art/pixellab/build_chest.py`). The chest wobbles and squashes, stretches up, slams down and opens, a column of
  light rises out of it, a ring runs over the ground, and glints fly out, all in the colour of the best item inside.
  Then the items pop out one by one. Clicking the chest skips to the end.
- An account level up shows a gold "Level N!" with a burst of glints under the result title.
- The "Level cleared!" title bounces in with a burst of glints; a lost match's title drops in heavily.
- The other screens share one effects layer over the window (`js/game/ui-fx.js`, the match's own pixel pieces):
  - Crafting: 5 → 1 sends glints from one material into the next; making an item flares the forge, and the new item flies
    to the right and lights up in its rarity's colour.
  - Gems: a new gem sparkles; combining sends the three gems into the new one; a gem put into a socket sparkles.
  - Talents: taken talents light up one after another; a full track sends up a column of light.
  - Achievements: claiming one gives a gold burst and a fountain of coins (violet glints when it has a title).
  - Heroes: choosing an evolution path puts a column of light and a ring on the form's picture.
  - Inventory: selling throws up coins; disenchanting breaks the item into shards in its rarity's colour.
- "Fewer effects" turns all of these off (the chest is simply open).
- `tools/menu-fx-check.mjs` records each of them with the server stubbed.
- Tests: the fake browser (`tests/fake-dom.mjs`) now keeps every frame request, like a real one, so the effects layer no
  longer pushes out the game's own frames.
- No rules or SQL changed.

## The cursed wave shows (Dec 8, v0.109.1)

- A wave cursed by the gamble starts with a violet "Cursed wave" banner ("x2" when cursed twice), and its enemies glow
  violet and give off violet wisps (`setCursed` in `js/game/juice.js`).
- The wave banners sit a little lower, so they no longer cover the gamble's result box.
- `tools/capture-juice.mjs`: DEMO=6 plays it.
- No rules or SQL changed.

## Game feel, part 5: summoned bosses' abilities, relics, the wave's pay, healing (Dec 8, v0.109.0)

The last moments that showed nothing (`js/game/juice.js`; colours in `BOSS_LOOK`, `js/game/juice-looks.js`):
- Summoned bosses:
  - Splitter: a violet ring, shards and a puff on each half, a small shake.
  - Warded: a ring and glints closing in, in the colour of the damage type it now resists, then a ring at its feet in
    that colour for as long as the ward lasts.
  - Thief: coins drop into it and a "-N" in red rises next to your gold, which shakes red.
  - Blinker: a puff and a ring where it leaves and where it lands.
  - Charger: it glows redder and gives off red steam as it loses life (and so speeds up).
- Regenerators: small green glints while they heal.
- A relic taken (bought or from the gamble): a ring and glints on your heroes in the relic's rarity colour.
- The wave's pay (with interest): "+N" rises next to your gold.
- The engine now also sends `split`, `ward`, `steal`, `blink`, `relic` and `wavePay` events for these. Nothing
  the rules read changed, so the engine version stays.
- `tools/capture-juice.mjs`: DEMO=5 plays them. `VFX-CHECKLIST.md` lists them.
- No rules or SQL changed.

## Effects check and checklist (Dec 8, v0.108.2)

- `tools/vfx-audit.mjs`: plays every base hero and all 27 forms in real matches (enemies with 20x life, ultimates filled)
  and reports the events, effect pieces, projectiles and zones seen, missing pictures and drawing errors, with pictures.
- `VFX-CHECKLIST.md`: every effect in a match, what makes it happen and what it looks like, to check by hand.
- No game, rules or SQL changes.

## The gamble and boss prize effects show (Dec 8, v0.108.1)

- The gamble's effects were drawn on the board under the Shop panel, so they could not be seen. Effects on the screen
  itself now have their own layer over the panels (`#fxTop`, `drawScreen` in `js/game/juice.js`), and the gamble's
  burst comes out of its result box: a jackpot throws coins that fly into the gold, a relic bursts gold sparkles (two
  relics: more, with white), nothing and a curse let grey or violet puffs off it.
- Coins flying to the gold are drawn on that layer too, so they reach the counter instead of going under the panel.
- Boss prize: it looked like an ordinary kill coin. Now a gold ring, a short column of light, a fountain of 16 coins and a
  "Boss prize +N gold" banner.
- `tools/capture-juice.mjs`: DEMO=4 uses the real shop commands (gambles with set outcomes, a summoned boss killed).
- No rules or SQL changed.

## Game feel, part 4: rewards, the end, few lives, projectile trails, blocked hits (Dec 8, v0.108.0)

The last effects on the list (`js/game/juice.js`; colours in `TRAIL`, `BLOCKED` and `REWARD`, `js/game/juice-looks.js`):
- Legendary relic: a tall gold column of light and a ring on every hero, and a small shake.
- Gamble: a shower of coins to the gold on a jackpot, gold glints on a relic, a grey puff on nothing.
- Second Chance: the lives counter flashes pale gold and a "Second Chance" banner shows.
- Boss prize: coins burst from the enemy and fly to the gold.
- The end: a win lights a column on each hero; a loss turns the board grey. The result screen fades in a moment later.
- Few lives: the lives counter pulses red at 3 or fewer.
- Projectile trails: a short fading line of pixels behind each shot, in its damage type's colour (fewer when sped up;
  off with calm effects).
- Blocked hits: a hit that armour or a resistance mostly stopped (half or more) gives a dull grey clink instead of the
  type's spray.
- `tools/capture-juice.mjs`: DEMO=3 plays the rewards and the win.
- No rules or SQL changed.

## Game feel, part 3: the moments that had no effect, wave banners (Dec 7, v0.107.0)

The events the game already sent but nothing showed now have an effect (`js/game/juice.js`; their colours in `MOMENT`,
`js/game/juice-looks.js`):
- Execute: a red and white blade slash across the enemy and a glint where it ends.
- An enemy summoner calls its minions: a violet ring at its feet and a puff where each one appears; when its last minion
  falls, the violet shield bursts into shards.
- Kit moments: the Crusader pinning an enemy against a wall (a heavy glint, dust, a jolt); Sanctuary (a column of holy
  light where the enemy was, a ring where it lands at the start); Heresy (every hero flares red, orange when paid in
  life); Tectonic (a brown ring round the Earthcaller, rocks thrown up, a shake); a trap snapping shut (steel glints).
- Heroes: dust and a ring when one is placed or moved; three stars going round its head while an enemy has it stunned.
- Wave banners: "Wave N" (smaller, quicker) when a wave starts and "Final wave" (bigger, in red-orange) on the last one,
  next to "Wave N cleared".
- `tools/capture-juice.mjs`: DEMO=2 plays each of these moments in turn; drawing errors are reported too.
- No rules or SQL changed.

## Game feel, part 2: damage types, ailments, big moments, coins and lives (Dec 6, v0.106.0)

More code-drawn effects in the same pixel style (`js/game/juice.js`); how each damage type and ailment looks is a table,
`js/game/juice-looks.js` (add a line there for a new one).
- Damage types: where a hit lands, a little spray of its type: fire embers, cold shards, toxic bubbles, lightning sparks,
  holy and arcane glints, shadow wisps, steel glints for physical (with the hit flash, at most every 0.3 s an enemy).
- Spirit deaths take the colour of the blow that killed (gold for physical, orange for fire, pale blue for cold...) and
  throw that type's spray; a boss's death adds a second, wider ring.
- Ailments on the enemy's body: flames while burning, bubbles while poisoned or corrupted, drops while bleeding or oiled,
  frost while chilled, sparks while shocked, wisps while hexed or doomed, glints for Verdict and Purge; a frozen enemy
  wears an icy tint and a stunned one has stars going round its head.
- Big moments: a column of gold light, a ring and glints when a hero levels up; a wide column in the new form's colour,
  two rings, a fountain of glints and a short shake when it evolves; a boss walks in with a dark red ring, dust and a
  shake; "Wave N cleared" rises in the middle of the board in the menu's outlined pixel letters.
- Gold and lives: a coin pops off every kill and flies to the gold counter, which jumps as it lands (fewer coins when sped
  up); when an enemy gets through, the screen's edge flashes red in stepped bands and the lives shake red.
- All of it is off with Settings, Effects: Fewer (the wave banner still shows, without moving).
- `tools/capture-juice.mjs`: DEMO=1 records the whole screen and plays a level-up, an evolution, a lost life and a wave
  clear; LIGHT=1 records a smaller window with fewer pictures, to run while the game is being played.
- No rules or SQL changed.

## Game feel: hit flashes, spirit deaths, ultimate rings and a little screen shake (Dec 6, v0.105.0)

New screen-only effects drawn by code, `js/game/juice.js`, on top of the sprite effects. They follow the effect art's
look (`assets/fx_*.png`): every piece is a tiny pixel sprite baked once, shaded in three or four tones with an outline
in a dark shade of its own colour (never black), glints are the four-pointed stars of the hit and crit art, and pieces
shrink a pixel at a time and change in steps (about 12 pictures a second) instead of fading.
- Hit flash: an enemy shows in warm white for a moment when a hit lands (not from damage over time), at most every 0.3 s
  for the same enemy, so volleys do not make it flicker.
- Enemy deaths, "Spirit" (Alin's pick of three): the enemy's last picture in pale gold rises and thins out, a gold ring
  runs out on the ground and glints drift up. The other two looks stay in the code (`JUICE.death`: `shatter`, shaded
  chunks of the enemy's colours that fall and bounce; `impact`, shatter with a big glint and a small shake).
- Ultimates: two rings in the hero's colour run out over the ground and glints spring up round the hero.
- Screen shake: small, for ultimates, explosions and the death of a brute or boss; weaker when sped up.
- Fewer pieces at x2 and x3 and in big fights; Settings, Effects: Fewer turns all of it off.
- `tools/capture-juice.mjs`: records the effects in a match at x1 and x3, stepping the page's clock 1/30 s a picture
  so the GIFs are smooth.
- No rules or SQL changed.

## Attack and ultimate tooltips on the hero screens (Dec 4, v0.104.1)
- Heroes and Pick your heroes: hovering the attack icon shows the basic attack, and the ultimate icon shows the
  ultimate (name, what it does, energy). Before, the whole card showed the basic attack, even over the ultimate icon.
- The card itself now shows the hero: role and attribute, damage, range and speed, damage type, and what a click does.
- The same tooltips are on the icons of the Evolutions tab and of the evolve choice in a match. They come from one module
  (`js/game/ability-tips.js`).
- A tooltip inside another one (an icon on a card) now wins while the pointer is on it. Moving back onto the card shows
  the card's tooltip again, instead of hiding it.
- No SQL or rules changed.

## The Evolutions tab as a tree (Dec 4, v0.104.0)
- The hero page's **Evolutions** tab no longer shows three cards full of small text. It reads left to right like a tree:
  the hero, big; a gold branch marked **Level 15** and the price; then one row per form: its picture (in its colour),
  name, damage type, one line on its attack, its attack and ultimate icons and a gold **Choose path** (a chosen one lights
  up and says "Your path"); then an arrow marked **Level 30** and its price and the form's three upgrades as icons with their names
  (Basic attack, Passive, Ultimate). A passive upgrade shows the ailment it works with.
- The rest is in tooltips: hover a form's picture for its attack and its preview before level 15, an icon for the attack
  or ultimate, an upgrade for what it does, Choose path for what the path does before level 15.
- `tools/evotab-check.mjs` screenshots the tab for any heroes, at any window size, with a path chosen.
- No rule or number changed. **SQL: unchanged.**

## Crafting and Gems laid out as a forge and a jeweller's bench (Dec 4, v0.103.0)
- **Crafting** has no boxes or rows of plate buttons now. Left: the four materials with their counts in their rarity
  colour; clicking one picks the rarity of the item to make (the Rarity row is gone), and the gold "5 → 1" and "All"
  between two materials turn one into the next. Middle: the item to make, big, glowing in its rarity colour, with its name
  and item level; under it first the kind of set (General, Melee, Projectile, Spell, Minion, as icons), then the slot (the
  five item pictures of that set), the chosen one lit with a gold line; then the price and a big gold Craft. Right: the last item made with its
  bonuses (nothing there until you make one). Your gold sits under the materials.
- **Gems:** the bag is on the left (10 x 6 a page), and the right side has your Rough Stone and gold, the two gem
  families (their picture, the four gems they can make, the price, Craft) and a combine bench: three sockets, an arrow
  and the gem they make. Clicking a gem in the bag puts it on the bench **together with two more of the same type and
  rarity** (the same stat first, then ones not in an item), so combining is one click and Combine. Click a gem on the bench
  to take it off. The gem just made glows in the bag.
- `tools/craft-check.mjs` screenshots both tabs (and a crafted item) at any window size and reports scroll bars.
- No rule or number changed. **SQL: unchanged.**

## Shorter text on the menu screens; Relic book cards no longer cut their text (Dec 4, v0.102.1)
- **Relic book:** many Legendary cards and Dark covenant cut off their text, and Giants drew two lines on top of each
  other. The kind line was "Legendary relic · Ultimates and energy" and wrapped onto a second line. Cards now say just the
  kind (Relic, Legendary, Ultimate, Boon), and the long group names are shorter everywhere: Ultimates and energy → Energy,
  Crits and hits → Crits, Gold and growth → Gold, Risk and reward → Risk. Pestilence and Dark covenant are shorter.
- **Filler gone** ("now and later", "from now on", "so ultimates come sooner", "Copies add up", "rolled when it is put
  on"): Melting pot, Fine taste, Hoarder, Giants, Battle focus, Four-leaf clover, Compound interest, Embers.
- **Screens:** the empty Inventory line, the Gems tab's notes, the Settings key for 1, 2, 3 and the hero page's Combos line
  ("from Cold Mage, Totemist and Lunar Druid") are shorter.
- No rule or number changed. **SQL: unchanged.**
- `tools/text-check.mjs <out> [minChars]` opens every screen outside a match (and its tabs), screenshots it, lists the
  longest texts and the Relic book cards whose text is cut off or runs into the card's foot.

## Short tooltips, one template for all (Dec 4, v0.102.0)
- **One tooltip template** (`js/core/tooltip.js`): the name in its colour, a grey tag saying what it is ("Uncommon relic",
  "Ground effect", "Main attribute"), a few short effect lines, then the price in gold, grey hints (keys, "Click to equip")
  and a red line when it cannot be used. Numbers are gold everywhere; numbers your bonuses raised are green (also on the
  Heroes pages, where they were yellow). Lines in their own colour (an item bonus's rank, a bonus's source) keep it.
- **Everything uses it:** the match (relic button, hero cards, attack and ultimate, owned relics, the hero window's stats,
  attributes, XP and energy, gear, the shop, the boss, boons and the map effect, the damage meter, relic and evolution
  choices) and the menus (items, gems, Rough Stone, materials, talents, acts and levels, the Relic book, Settings). The
  browser's own plain tooltips (`title`) are gone.
- **Much less text:** the relic button tooltip went from about 14 lines to 3, the hero card from 17 to 6, Auto-start from 8
  to 2. Explanations of what the screen already shows and repeated hints are gone. Item tooltips put the slot and item
  level in one line and count the empty sockets. The longest texts were shortened: 17 evolved forms, the Duration relic,
  Pestilence, Hex mark, Cruel streak, Steady aim, Impale, Brambles, Alpha wolf, the Heretic path, the gamble outcomes,
  the summoned bosses, the ground effects, the meter's tabs and Settings.
- No rule or number changed (`ENGINE_VERSION` stays). **SQL: unchanged.**
- `tools/tip-check.mjs <out>` screenshots each kind of tooltip and prints how many lines it takes (`GAME_URL` for another
  server). The tests' stand-in DOM reads text split into spans (`textOf` in `tests/fake-dom.mjs`).

## The last old pieces in the new style (Dec 3, v0.101.1)
- **Relic book:** no framed boxes; each relic stands on a soft shade washed with its kind's colour, its icon glowing, the
  name in outlined pixel text; it lifts on hover. The hero and damage filters are pictures that glow when chosen; Prev,
  Next and the sorting are gold words (the chosen sort underlined).
- **Settings:** the keys under "Keys in a match" are white words, like the match's Keys; the setting names in the pixel font.
- **Inventory:** Sort, Slot and Rarity are gold words with a small arrow instead of plain boxes; the labels and the
  disenchant line in the pixel font.
- **Hero page gear:** no slot boxes; each slot is its icon and name on a soft shade, a gold edge and gold "Empty" on hover.
  "none" is gone (Empty already says it).
- **In the match:** the shop's tiles and gamble are icons on a glow in their colour with the price under them (no gold
  plates); **Paused** is a big gold word; the gamble result sits on a soft shade with a big title; the boss button is its
  icon on a red glow with what it pays; the hero cards lose their plate edge (colour strip and selection glow kept), and
  "Evolve · 500" above them is a gold word.
- **Evolution choices:** no card boxes; the evolved hero's picture fades into the dark, the name big beside it; the whole
  choice lifts on hover. No "Key 1" labels.
- **Tooltips** everywhere: a dark shade with soft edges instead of the slate frame.
- No SQL or rules change.

## The match in the main menu's style (Dec 3, v0.101.0)
- The match screen now follows the main menu: no wooden, leather or iron frames and no gold plates around the HUD.
  Outlined pixel words and icons stand on soft shadows that come in from the edges of the screen: along the top, in
  from the top corners and rising from the bottom, like the menu's bottom row.
  - **Top:** Level, Wave and Lives as words with big numbers.
  - **Shop:** the title, the gold big, and **Relic** a glowing violet word (relics keep their colour).
  - **? and Menu** are words; the Quit question too, Quit in red and Resume in gold.
  - **Bottom:** no box around the heroes; **Start** a big glowing gold word, **AUTO** (green when on) and the speed
    words under it. Zoom (+ − Fit) words down the left edge.
  - The selected hero's details and the damage meter sit on a soft dark shade instead of a frame.
  - Every button hovers like the menu: it lifts, grows a little, glows and turns gold.
- The match's windows (choosing a relic or an evolution, Keys, the result, a new act): the board darkened, the title big
  outlined gold text, the main button a glowing gold word (Next level, Close, Continue), the rest frameless words. On the
  result, Retry, Save replay and Back to menu sit in one row under Next level. The keys in Keys are gold words.
- Buttons and text are easy to tell apart: **what can be clicked is gold**, and most buttons have an icon (Relic, Menu,
  Start, Next level, Back to menu, Reroll); **what is only read is white**. Words that an icon already says are gone:
  Level, Wave and Lives are their icon and number, the shop is the coin and the gold, without "Shop" or "Gold" (the words
  stay in the tooltips). AUTO has a small light, green when on. The keys in Keys are white, since they are not buttons.
  A cleared level no longer repeats "You beat all 15 waves." under "Level cleared!".
- **Choosing a relic** is fully in the new style: no card boxes. Each relic is its icon, big, glowing in its rarity's
  colour, with the name, the rarity and what it does under it; the whole relic is the button and lifts on hover. No
  "Key 1" labels (the keys are in Keys). Your gold is the coin and the number; the odds and "Keep playing while choosing"
  (now a small light like AUTO) in the pixel font.
- **The result** is fully in the new style: the heroes in the pixel font without lines (name in the hero's colour, the
  numbers in white), and the match in numbers as icons and values (kills, bosses, lives, relics, gold, time; the names
  are the tooltips).
- The board behind a window (relic, evolution, Keys, result) is softly blurred, so the window is the only thing to read.
- Hero cards, evolution cards and relic chips keep their own look: they are the content.
- `tools/match-check.mjs` screenshots the match and each of its windows.
- No SQL or rules change.

## The damage meter's breakdown on hover (Dec 3, v0.100.1)
- Hovering a hero on the damage meter opens its breakdown in a slate box that follows the mouse like the other tooltips (by
  source and by damage type as bars, then hits, crits, biggest hit and kills), and it keeps up with the fight while it is
  open. No click needed. On a touch screen a tap opens it and a tap elsewhere closes it (`js/game/meter-ui.js`).
- UI only: no rule, engine or SQL change.

## A damage meter like a raid meter (Dec 3, v0.100.0)
Alin wanted the meter at the polish of WoW's Details!, in the game's own pixel style (`js/game/meter-ui.js`, `meter-rows.js`).
- **Rows:** each hero's face (the top of its portrait or form still), name and numbers (no rank number: the order says it) sit on a full-height bar in its
  colour (co-op: the player's colour). Alin picked the "ember" look of three: dark glass tinted by the colour, with a bright
  edge at the end of the bar (the others were a flat enamel bar and dyed leather). The bars are measured against the top hero, so the leader's bar is always full; they
  grow smoothly, and when the order changes the rows slide to their new place.
- **Header:** tabs for what is counted (**Damage**, **DPS**, **Kills**) and one button for over what (**Match**, or
  **Wave N**: the wave being played, or the one just played between waves). The choice is kept on this browser. The arrow
  folds the meter.
- **Breakdown:** click a hero for its damage by source (basic attacks, ultimate, minions and totems, ailments, zones and
  effects) and by damage type, each as a bar, plus hits, crit rate, biggest hit and kills (on hover since v0.100.1).
- The meter is wider (280-350 px), has no scroll bar, and uses the pixel font at its crisp 18 px.
- Engine: `js/engine/meter.js` keeps a second set of numbers for the current wave, and counts kills and the biggest hit per row
  (still no DOM or clock). Not a rule change: ENGINE_VERSION stays 58, replays play the same. SQL unchanged.
- `tools/meter-check.mjs` plays a match and screenshots the meter and a breakdown; with a frame count it also films the meter
  while it switches tabs and opens a breakdown (for a GIF).

## Enemy health for an 80% win rate; Melting pot +1% a relic (Dec 3, v0.99.3)

Alin's difficulty target is now one number: the average bot wins 80% of the time on every level (the old 40/60/80% for
weak, average and strong did not fit, since the bots are not built as players of those skills). Before this the average
and the strong bot won 100% of the time on every level, 1-1 to 5-5.
- Melting pot: +1% damage for every relic (6% before). By the end of a level the bot holds about 53 relics, so it was +320%
  damage, and with Glass cannon and Adrenaline it made acts 4 and 5 need 10 to 18 times the health (4-1 at 10 times the
  health: 14 of 14 wins with the votes, 1 of 14 without).
- `LEVEL_HP` (data.js): every level's enemy health times a measured factor, about 2 to 4.5 in acts 1 to 3 and 3 to 6.6
  in acts 4 and 5 (the votes and the shop). Found by playing 14 paper teams per level with the average bot (Rare gear from
  the previous zone) at more and more health until it won 80%. 1-1 stays as it was: a new player is level 1 with no gear.
- Check at the new health: the average bot wins 80% on average over 1-2 to 5-5 (each level 64% to 93% on 14 games).
- The skill test (`tools/balance/skill.mjs`) plays the average and the strong bot only, aims at 80% for the average one
  (`AIM`, `SKILL_TARGET`) and shows the strong one without a target.
- Fixed: the replay tool did not note the lives a match started with, so the bot's "lives lost" read 0 there and it
  disagreed with itself on Reinforced gate once lives were being lost.
- Rules changed: ENGINE_VERSION 58. No SQL change.

## Every attack aims at the enemy furthest along; all 27 forms within 30% (Dec 3, v0.99.2)

The Assassin and the Toxicologist lost to crowds, not bosses: they aimed at the toughest enemy in range (the most life left)
while the small ones walked past (13% and 17% of their lost lives on boss waves, about 22% for the others), and more damage
only went into enemies the team would have killed anyway. Aiming them at the enemy furthest along the path, like the other
forms, was worth 3.5 waves of the climb test each.
- Every basic attack now goes for the enemy furthest along the path in range: the Assassin (and Killing spree), Toxicologist
  (and the Third dagger), Alchemist and Inquisitor (and the Forked chain). `pickStrongest` stays for the ultimates that aim at
  the toughest (Judgement, Conversion, Soul drain, Spear throw, Ricochet ring) and for later use. Texts updated.
- The pairs climb further with them (wave 36.4 on average, 34 before), which lifted the forms whose value is not their own
  damage: the Occult's Hex slows 10% (15% before; making Hexed enemies take less damage barely moved it) and the Naturist's
  `FORM_TUNING` is 0.14 (0.2). The Assassin back to 2.2 (3.3).
- The Occult's texts said 25% (out of date since Dec 2): now 13% more damage taken and 10% slower; Dark covenant 28%.
- Climb test: every form within 30% of the average, from the Heretic (-24%) to the Occult (+29%); the typical gap between
  forms 0.15 (0.18 in v0.99.1, 0.35 in v0.99.0). The Occult and Naturist were re-run alone (they are in none of the test pairs)
  and merged with the full run.
- Rules changed: ENGINE_VERSION 57. No SQL change.

## Balance by the climb test: 26 of 27 forms within 30% (Dec 3, v0.99.1)

The climb test of v0.99.0 (gear, relics and talents included) still had 11 forms more than 30% off the average: the
three-part test had found the big gaps, but once the forms were close on it its order no longer matched the climb test
(rank agreement about 0). So the numbers were moved by what the climb test measured, in two rounds:
- `FORM_TUNING` down: Animalic Druid 0.35 (1), Naturist 0.2 (0.4), Lunar 0.52 (1), Earthcaller 0.55 (1), Commander 1 (1.7),
  Gospel 1.75 (2.35), Summoner 1.25 (1.6); the Occult's Hex: enemies take 13% more (17%).
- Up: Crusader 5 (3), Totemist 1.8 (0.6), Alchemist 2 (1), Heretic 0.8 (0.4), Assassin 3.3 (1.65), Toxicologist 4 (2).
- Climb test after it: every form between -25% and +27% of the average except the Toxicologist (-39%); before: Animalic +123%,
  Commander +58%, Naturist +44% ... Toxicologist and Totemist -47%. The typical gap between forms halved (0.35 to 0.18).
- The Assassin and the Toxicologist hardly climb with more damage: doubling it doubled their share of the damage but moved
  their waves very little. They need a kit change, not a number.
- Rules changed: ENGINE_VERSION 56 (old replays play out differently). No SQL change.

## Every form within 30% of the average; crowd tools in the forms; the climb and three-part tests (Dec 2, v0.99.0)
The forms that hit one enemy at a time fell behind in the big late waves. Most already had a crowd tool, but only as one of
three level-30 upgrades. Now they have it from their first evolution (`burst` in `js/content/data.js`, run by the same hooks
as the upgrades, `boltHit` in `js/engine/upgrades.js`), and the level-30 attack upgrade is a bigger version of it:
- Alchemist: flasks splash 35% of the hit within 35 px. Volatile mix: 70% within 55 px.
- Poacher: arrows burst for 25% of the hit and poison within 35 px. Bursting arrows: 50%, twice the poison, 55 px.
- Fire Mage: bolts explode for 35% within 35 px. Fireball: 70% within 55 px.
- Lightning Mage: bolts jump to 1 more enemy for 50%. Arc: 3 more for 70%.
- Cold Mage (new): a bolt also slows the enemies within 35 px of its target.
- Toxicologist (new, `outbreak`): when an enemy she poisoned dies, her poison stacks on it jump to the 2 enemies nearest to it
  (within 60 px) with the time they had left.
- Assassin (new, `bane`): 50% more damage to bosses and big enemies (Ironhide, Brute, Summoner, Regenerator).

The climb test (`node tools/roles.mjs --climb`, `CLIMB` in `tools/roles.mjs`): the role test's "adds" bunched up, because a
team that already wins or already loses gets no credit for more power. Here enemy health grows 5% faster per wave, so every
team falls somewhere, and how far it got says how much enemy health it can take. Each form is compared with the average
form in the same pair, level and seed, so the pair and the seed's luck cancel out: **power** +20% means its teams hold 20%
tougher enemies. With 4 seeds (2112 runs, about 48 minutes) a form's number is good to about ±8%. Before and after the
kit change:
- Cold Mage -21% to +19%; Alchemist -45% to -32%; Poacher -46% to -35%; Fire Mage -22% to -14%; Lightning Mage -26% to
  -21%; Assassin -43% to -35%; Toxicologist -48% to -49% (no change).
- Still far ahead: Lunar Druid +278%, Animalic Druid +169%, Naturist Druid +97%, then Berserker +46% and Incantation +44%.
  The bottom: Toxicologist -49%, Boomerang -42%, Crusader -37%, Poacher -35%, Assassin -35%.

The three-part test (`node tools/dps.mjs`, every form in about 8 seconds, no bot): Alin's split of what a form can give a
team. Each form at level 30, on its best tile, against enemies that cannot die, measured three ways:
- damage: its own damage per second, in a crowd (a grunt every 0.35 s) and against one Brute at a time;
- buffs and debuffs: how much more two plain heroes next to it deal, against enemies that stand still (so slows cannot help);
- crowd control: the share of the enemies' walking time it takes (slows, roots, stuns, freezes, pushes).
The parts add up in "heroes" (1 = the median form's damage) with weights fitted to the climb test (`WEIGHTS`: crowd damage
60% and single 40%, buffs x3, crowd control x10; the same weights came out of the climb runs before and after the kit
change), and the score is also shown on the climb test's scale. The fit explains about half of the climb test's differences
(0.42 for a form left out of the fit): use it to see which part of a form is off and to try numbers in seconds
(`--forms lunar=0.25`), then confirm with the climb test. It cannot see relics, gear, talents, executes or on-kill
effects: the Animalic Druid scores average here but very high in the climb test.

The balance pass (Alin: every form within 30% of the average, tuned bare at level 30 so every form starts even; gear, relics
and talents come on top and the climb test checks them):
- The Lunar Druid's moonlight hits at most 4 enemies (`MOONBEAM.max`, the ones furthest along the path) instead of every
  enemy in range: its slow held whole crowds, and no damage number could bring it down (at a quarter of its damage, with no
  root and the shortest slow, it was still 71% over). With the limit it sits at the average with its damage unchanged.
- The Poacher's burst reaches 45 px (35 before; Bursting arrows 55): at 35 it rarely reached a second enemy.
- `FORM_TUNING` (damage per second, half damage and half speed): Poacher 4, Crusader 3, Boomerang 2.5, Witch Doctor 2.4,
  Gospel 2.35, Inquisitor 2.25, Toxicologist 2, Commander 1.7, Assassin 1.65, Summoner 1.6, Ranger 1.6, Fire Mage 1.55,
  Sentinel 1.5, Archangel 1.05; below 1 for the forms carried by crowd damage, slows or auras: Cold Mage, Totemist and
  Incantation 0.6, Berserker, Heretic and Naturist 0.4. The Occult's Hex: enemies take 17% more (25% before).
- Three-part test after it: every form between -21% (Poacher) and +19% (Cold Mage) of the average.
- The benchmark (the bot on the campaign levels) scores about the same: 114.9 (114.9 before) and 112.8 (114.0) on seeds 13
  and 14, with a few fewer wins (93 of 120, 98 before; 85, 93 before). New baselines `bench-v990` and `bench-v990s`.
- Rules changed: ENGINE_VERSION 55 (old replays play out differently). No SQL change.

## Faster bot: quarter-length look ahead; role tuning rounds (Dec 2, v0.98.3)
- A run of the balance bot spent 81% of its time in the look ahead (copies of the match played forward to compare choices:
  relic picks 40%, the summoned-boss check 24%, the level-30 upgrade 16%). Every look ahead is now a quarter as long
  (`LOOKAHEAD` in `tools/balance/smart.mjs`), Alin's choice: the benchmark runs 2.8 times faster (366 s to 130 s, 433 s
  to 139 s) and the bot scores about 2 points lower (114.9 against 118.2, and 114.0 against 114.3 on seeds 13 and 14), so
  balance numbers from it may need about 5% of slack. Half as long scored the same in half the time. New baselines:
  `bench-v982` and `bench-v982s`.
- `node tools/roles.mjs --tune N [--from]`: rounds that move each form's `FORM_TUNING` number (the Occult's Hex) toward the
  round's average. Three rounds did not settle: the average fell each round, and the forms that hit one enemy at a time
  (Alchemist, Toxicologist, Poacher, Assassin) added no more even at four times the damage. Their kits need work first; no
  number was changed in the game.
- Tools only: no rule, SQL or engine change.

## Role tests: what each form adds to a team (Dec 2, v0.98.2)
The first step of the balance pass agreed with Alin: heroes first, enemy health last. `node tools/roles.mjs` (about 40
minutes on every core; `--quick` for one level) plays every evolved form with the same eight pairs of damage forms
(`ROLE_PAIRS`, each damage form in one pair) on levels 5, 13 and 23, two seeds, with 1.5 times the enemy health so the teams
do not all win, and the same pairs alone. Per form, by its role (`role` in `js/content/legendaries.js`):
- **adds**: how much further the team gets with it than the pair alone (the benchmark's run score). One number for every role;
- **share** of the team's damage (the carry test), **pair dmg**: the pair's damage with it, up to the last wave both runs
  cleared (the support test), **held**: the share of the enemies' time that crowd control took (the control test, a new
  measure in `tools/balance/collect.mjs`: how far short of full speed enemies moved, knockback included).
- First results (Dec 2, ±3 per form): the three Druid forms are far ahead (Lunar 30, Animalic 27, Naturist 23); most forms
  add 6 to 18; the weakest are Alchemist 2, Totemist 3, Toxicologist 4, Cold mage 4, Poacher 6 and Crusader 6. The supports
  Occult, Incantation and Commander add as much as a good damage form. Saved in `tools/balance/out/roles.json`.
- Tools only: no rule, SQL or engine change.

## The bot no longer trades lives for a summoned boss (Dec 1, v0.98.1)
From Alin's Rogue (Assassin) / Priest (Incantation) / Paladin (Crusader) test on level 25 (he won with 5 lives).
- On his setup the weak bot lost at wave 25, the average bot won with 20 lives, and the strong bot won with 15: it summoned
  a boss at wave 7, killed it, but 5 ordinary enemies got through while the heroes were busy with it. Its look ahead counts a
  killed boss as worth far more than a few lives, so it took the trade; a player would not, for a little gold.
- Now the strong bot summons only when the copy that summons loses no more lives than the copy that does not (`lookAhead` in
  `tools/balance/smart.mjs` also returns each try's lives lost). On his setup it now wins with all 20 lives.
- Benchmark: score 116.5 → 118.2, wins 101 → 102 of 120; on seeds 13 and 14: 113.0 → 114.3, wins 89 → 89 (new
  baselines `v981` and `v981s`). The other choices in his game checked out (Prey on the cursed works with the Rogue's own Mark).
- Bot only: no rule, SQL or engine change.

## Totems on the path, Naturist thorns spread, live relic and boon counters, a better damage meter (Dec 1, v0.98.0)
From Alin's Dec 1 notes (the Greed change is left for later).
- **Totemist:** totems now stand on the path near him (within his range), each on its own tile, among the enemies, so Totem
  surge hits them; they no longer take grass tiles a hero could stand on (`totemSpots` in `js/engine/kits/shaman.js`).
- **Naturist Druid:** each new thorn patch goes in front of the furthest enemy in range that has no patch in front of it yet,
  so the patches spread over the enemies instead of piling up on the first one (`thornSpot` in `js/engine/behaviors.js`).
- **Melting pot:** the damage bonus keeps up with your relics (+6% for every relic you have, now and later; `meltMods` in
  `js/engine/match-effects.js`), and a message says which relic it took.
- **Live counters** (`js/game/live-relics.js`): a small number on the relic icons in the shop card and on the boons at the top,
  with a line per hero in the tooltip: Encore (ultimate 1 of 3), Steady aim (bonus from waves in place), Precision (crit
  damage from crit chance above 100%), Lone wolf (on/off), Brotherhood, Last stand, Bounty Board (waves until it pays),
  Hoarder (relic 1 of 3), Melting pot (its bonus and the relic it took), Blood money (interest crossed out).
- **Precision** also adds its crit damage to the Crit dmg value in the hero window, with a line saying where it comes from.
- **Hero window:** the rows of match relic effects (Encore, Steady aim, Rhythm...) are gone; they are on the relic icons now.
- **Gamble:** a small number on its icon shows the gambles left this wave.
- **Damage meter:** each row shows damage, damage per second and share, with the form's name; hovering a row shows the
  breakdown (basic attacks, ultimate, minions and totems, ailments, zones and effects), the damage types, kills, hits and
  crit rate. Each hit is tagged with its source in `js/engine/combat.js` (`js/engine/meter.js` keeps the totals).
- Bot benchmark with the new rules: 116.5, 101 of 120 wins (was 115.1, 95): teams get a little further, mostly with the
  Shaman or the Druid. It is the new baseline (`v980`).
- Rules changed (ENGINE_VERSION 54: totems, thorns, Melting pot), so older replays may play out differently. SQL unchanged.

## The bot picks its first hero by trying each (Dec 1, v0.97.4)
- The bot placed the shortest-range hero first. On Alin's Totemist / Cold mage / Naturist match that was the Mage, which
  alone cannot hold the first waves at 5-5: every bot lost at wave 4 with no gold for a second hero.
- The smart bots (average and strong) now try each hero alone for 90 s (`LOOKAHEAD.firstSeconds`) and start with the
  one that holds best; the others follow, shortest range first. On Alin's match both now start with the Druid and reach
  wave 47 (Alin: 40).
- Bot benchmark: 115.1, 95 of 120 wins (was 114.4, 93); seeds 13-14: 112.3, 87 wins (was 113.1, 89). Even overall.
- Rules unchanged, SQL unchanged.

## The bot plays like Alin's Earthcaller / Gospel / Commander match (Dec 1, v0.97.3)
- Conduit under the carry: the bot's first ground effect is a Conduit (not Greed) when the teammates around its top
  damage hero are mostly supports, so their attributes and crits feed the carry (`firstTile` in `tools/bot.mjs`).
- Four-leaf clover is valued by what it brings: rarer relics and more Legendary ones on the relic buys still to come
  (`cloverValue` in `tools/balance/smart.mjs`; worth a lot early, little late or once luck is high). Before, it counted
  as a plain 1-point relic and was rarely taken.
- Upgrades (evolution choices) are tried for 150 s instead of 60 s, long enough for ultimates and team buffs to show.
- On Alin's match the average bot now wins with all 20 lives (it lost at wave 45) and stacks 13 clovers; the strong bot
  still wins. Both still choose Aftershock / Recall over Broken ground / War cry, and make the Commander the carry.
- Bot benchmark: 114.35, 93 of 120 wins (was 114.05, 91); on seeds 13-14: 113.1, 89 wins (was 111.8, 86).
- Rules unchanged, SQL unchanged.

## The bot places minion heroes with the team (Dec 1, v0.97.2)
- Compared on Alin's 5-5 matches (`tools/bot.mjs` playRun has a new `talents` option, to play a replay with the player's
  own talents): the bot put the Summoner and the Witch Doctor at the end of the path, where the others had already killed
  everything (0-1% and 4% of the damage, against 6% and 15% for Alin).
- The Summoner and the Totemist (ranged minions: imps go to the hero's target, totems stand by it) are now placed like a
  curse support, where the other heroes' ranges overlap the path, and the spread rule no longer counts them as covering
  the path (`supportKind` 'team' in `tools/balance/smart.mjs`). On Alin's Heretic / Sentinel / Summoner match the
  strong bot now wins it. How far teams get on the bot benchmark is unchanged: 114.1 against 114.1 on the usual seeds
  (one close match flipped each way), 111.8 against 111.6 on two other seeds (`node tools/bench.mjs --seeds 13,14`, new).
- Tried and left out, the benchmark got worse: the Witch Doctor (its links did as well on a tile of its own) and the
  Animalic Druid (its wolves fight by its side).
- Rules unchanged, SQL unchanged.

## The balance bot plays much better (Dec 1, v0.97.1)
Before tuning enemy health per level (each level should need the previous zone's gear), the bot has to play decently. On
the bot benchmark (`tools/bench.mjs`, 120 runs over every act) the strong bot now wins **92 of 120** (was 55), score
114.1 (was 105.1); on 5-5, 10 of 12 (was 2). The game itself is unchanged.
- **The carry gets the best tile** (`swapPair`, `tools/balance/smart.mjs`): heroes are placed shortest range first, which
  left a long-range carry (the Hunter in Alin's 5-5 runs) in a corner covering 20 path tiles instead of 28. Two damage
  heroes now trade places when that raises their damage by over 5%.
- **Gambling**: the bot gambles when that is the cheaper way to a relic (about 1.4 gambles' price per relic,
  `GAMBLE_PER_RELIC` in `tools/bot.mjs`) and nothing got through last wave.
- **Relic values**: gold relics are worth the relics their gold will buy at the prices still to come (early copies pay,
  late ones do not); extra lives are worth little until lives are being lost; energy and duration relics count by how
  much they raise the stat, so a tenth copy is worth less than the first.
- **Look ahead only where it can tell**: trying relics, legendaries and votes in copies of the match now happens only
  while lives are being lost. When the team kills everything as it comes, every copy dealt the same damage and the pick
  was close to random (the strong bot did worse than the average one). Forms are tried against 3 times the enemy health,
  so a stronger form shows.
- The replay tool (`tools/replay.mjs`) shows a move onto a teammate as a swap, compared with the bot's.
- Not done: moving without trying the move ahead (worse), summoning bosses for the average bot (it lost runs before).
- Rules unchanged, SQL unchanged.

## Relics get much dearer; gold relics stop paying for themselves late (Nov 30, v0.97.0)
- Two played matches (2-1 and 5-5, all talents) ended with 135+ relics and 47k / 211k gold unspent; in 2-1 about 78% of all
  gold came from gold relics (Compound interest, Prospector, Tax collector). Stacking them was the safest plan.
- A relic now costs **4% more** than the last one on top of the old +12: 48, 62, 78, 94... about 630 for the 20th, 1300 for
  the 30th, 4600 for the 50th (before: 288, 408, 648). `RELIC_PRICE.growth` and `relicPrice` in
  `js/content/match-relics.js`. Merchant talents, Hoarder, rerolls and Bounty Board follow the price as before.
- Gold relics pay a fixed amount, so early copies still pay back in a few waves, but late ones never do: a Compound interest
  bought as the 40th relic (about 2500 gold) needs 40+ waves to repay its 60 a wave.
- Bot check on 5-5 (Hunter, Shaman, Warlock, average bot, 3 seeds): about half as many relics (36-44 instead of 64-111);
  always taking gold relics now does worst (dies at waves 38-39) where before it did best.
- Rules changed: ENGINE_VERSION 53. SQL unchanged.

## Every element causes its ailment (Nov 30, v0.96.0)
- New rule: every hit that carries an element can cause its ailment, **5%** of the time, **25% on a critical hit**: fire
  burns, cold chills, lightning shocks, toxic poisons, shadow corrupts. Only the part of the hit of that element counts (a
  Paladin's holy never burns; added fire damage from gear lets any hero burn). It is added to the hero's own chance (kits keep
  theirs: the Fire Mage still always burns, the Warlock corrupts half the time; talents keep their chances), capped at 100%.
  A chill from it lasts 1.5 s and counts for Permafrost. Bleed, freeze and root still come only from heroes' own chances.
  `ELEMENT_AILMENTS` and `ELEMENT_CHANCE` in `js/content/combat.js`, rolled in `attack` (`js/engine/combat.js`).
- **Gems** no longer roll ailment chances: every gem is added damage of its type plus its penetration (Ruby fire, Sapphire
  cold, Topaz lightning, Hematite armor; new: Emerald **toxic penetration**, Obsidian **shadow penetration**). Gems players
  already own with a chance are turned into their type's penetration at the same value (`sql/56-gems.sql`).
- The retired **Blasphemy** item bonus (old items only) gives shadow penetration instead of corruption chance.
- Hero kits (`hero-kits.js`) follow: the Poacher now poisons (toxic hits) and the Heretic corrupts (shadow hits), so
  Cruel Streak, Pestilence, Embers and Rot can be offered for them.
- Rules changed: ENGINE_VERSION 52. **SQL changed** (gem kinds and the gem update): run `supabase-update.sql`.

## Permafrost: chilling hits can freeze; chill is cold only (Nov 30, v0.95.0)
- **Permafrost** (Legendary relic) is now: chilling hits have a **15% chance to freeze** the enemy (it was: your heroes'
  freezes last 50% longer). Any hit that chills counts: the Cold Mage's bolts, the Lunar Druid's beams, the Totemist's frost
  totems. The freeze is a normal one for that hit (`inflict`), so cold damage from every source becomes crowd control. `chillFreeze` in `js/engine/combat.js`.
- Offered when your heroes chill enemies (`needs: ['chill']`): Cold Mage, Lunar Druid, Totemist, and heroes with no path
  that could become one. The relic book lists the Mage, Druid and Shaman.
- **Chill and slow are now different effects.** Chill comes only from cold damage (above, and Blizzard's Long winter). The
  slows of other damage (the Crusader's Impale, the Earthcaller's Tectonic upgrade) are a new plain **Slowed** effect
  (`slow` in `js/engine/effects.js`): just as strong (half speed), but Permafrost, Hoarfrost, Cruel Streak and the "frozen
  and chilled shatter" synergy only count chill. What asks for "slowed" enemies counts both: Deep freeze, Easy prey, Venom
  bearer, Elemental attunement.
- The Cold Mage's **Deep freeze** (level 30: hits on slowed enemies have a 25% chance to freeze) is unchanged and stacks
  with Permafrost.
- Rules changed: ENGINE_VERSION 51. SQL unchanged.

## Relics go to the heroes they help (Nov 30, v0.94.0)
- Checked every relic by playing each hero and form with and without it. Fixes:
  - **Rhythm** now builds up for the **Shaman**: his chain lightning now passes on which enemy it hits first.
  - The **Summoner's imps** and the **Totemist's totems** take the basic-attack relics: they hit with the bonus of the
    basic attack that made them (Rhythm, Steady aim, and Battery's minus). `basicK` on the hero, set in `basicAttack`.
  - **Cruel Streak** counts **bleed** too.
- New `js/content/hero-kits.js`: what each hero and form does with its own kit (the effects it puts on enemies, and
  `multishot` for the attacks that use the targets stat). A relic's `needs` now reads tags and kit words, so it is offered
  only when the heroes on the map (an evolved hero or one with a path counts only as that form; a basic hero with no path as
  every form it could become) have them:
  - Cruel Streak: heroes that cause ailments; Pestilence and Embers: damage over time;
  - Spreading flames: burn; Permafrost: freeze (no longer the Lunar Druid); Thunderhead: shock; Conductor: fire damage and
    shock; Rot: poison and corruption; Split bolt: the attacks that can hit more targets (Mage forms, the base Druid, Priest
    and Warlock, the Gospel). Spreading flames and Conductor now work for any hero that burns or deals fire damage (the
    Totemist's flame totem).
  - The minion relics already followed the path (a Totemist gets them, an Earthcaller does not); now tested.
- The relic book lists only those heroes and says what a relic needs in its tooltip ("Offered when your heroes ...").
- Tests: `tests/hero-kits.test.mjs` plays every form and checks its kit against what it really does.
- Rules changed: ENGINE_VERSION 50. SQL unchanged.

## Relic book (Nov 30, v0.93.0)
- New screen, **Relic book** (menu dock, between Talents and Achievements): every relic a player can get in a match and the
  boons, 86 in all, so players can see what to build toward and hunt for.
- Tabs by kind (All, Relics, Legendary, Ultimate, Boons, each in its source colour). Filters: a hero (what helps it or any of
  its forms) and a damage type (what is about it); click again to clear. Order: book order, by group, or by name.
- Each card: icon, name, kind and group, what it does (stat relics at Common; the tooltip gives the other rarities), and who
  it helps (hero faces, "Every hero" or "Your whole team") with its damage types. Ultimate relics name their form and slot.
- The cards fill the window a page at a time (as many as fit, Prev / Next): no scroll bar.
- The tags come from the relics themselves (`js/game/relic-book.js`): stat relics by the heroes their modifiers touch (and
  `lineup`), Legendary relics by `needs`, ultimate relics by their form. Tests: `tests/relic-book.test.mjs`.
- Display only: rules, ENGINE_VERSION and SQL unchanged.

## Ultimate relics push each form's role (Nov 30, v0.92.0)
- The 27 ultimate relics are redone from the spec ("Ultimate relics spec.docx"): each makes its evolved form better at its
  role. Damage forms hit much harder, support forms buff more and further, control forms hold enemies longer.
- **Damage (16):** Rampage (Frenzy +100% damage, 2 s longer), Killing ring (arrows in the Ricochet ring deal double), Razor
  wind (Spinning blade hits twice as often, +50%), Ignition (Inferno also hits each enemy for 3 bolts), Overcharge (the storm
  strikes twice as often), Thousand cuts (4 clone strikes), Potent brew (puddle twice as big, double poison), Unstable oil
  (unchanged), Alpha wolf (Enrage twice as long, triple bites), Full moon (Moonfall double damage, 50% wider), Wrath of heaven
  (Judgement double damage, kills under 40%), Demon pact (twice as long, cleaves 50% harder), Meteor shower (unchanged),
  Zealotry (Heresy +100%, or +150% paid), Final verdict (unchanged), Black swarm (locusts poison three times as hard, twice
  as wide).
- **Support (5):** Battle standard (Rally twice as far, +20% attack speed), Choir (aura 50% wider, +30% attack and cast speed
  inside), Sermon (Psalms give 6 energy, twice as far), Dark covenant (Hex +40% damage taken, aura 30% wider), Spirit totems
  (heroes within 2 tiles of a totem get +15% damage and attack speed).
- **Control (6):** Bulwark (enemies held by the Barricade stay stunned 1.5 s after), Snare traps (root 3 s, no extra damage),
  Long winter (Blizzard freezes 2.5 s, slowed 3 s after), Brambles (root 2 s), Impale (Spear throw stuns twice as long, pushed
  enemies slowed 50% for 3 s), Quake (Tectonic shift stuns 1.5 s). The usual limit on how long one enemy can be held applies.
- Gone with the old effects: the Choir slow and the Bulwark curse (effects.js), the Quake zone, the Lance of heaven width,
  and the ultimate relic parts of `passiveMult`/`extraStacks` and the Heretic's flail.
- Rules changed: ENGINE_VERSION 49 (replays from v0.91 no longer play back). SQL unchanged.

## Each source has its own colour and label (Nov 30, v0.91.0)
- New `js/content/sources.js`: one label and colour for each kind of reward. Stat relics keep their rarity colours and are
  labelled "Common relic", "Rare relic"...; Legendary relics are orange ("Legendary relic · group"); ultimate relics red
  ("Ultimate relic", was salmon); boons teal ("Boon", were lilac); level-30 upgrades the hero's colour ("Level-30 upgrade ·
  slot", their lines in the hero tooltips were green). `LEGENDARY_RELIC.color` and `LEGENDARY.color` come from this table.
- Relic chips: the tooltip says "Relic · Common + Rare" or "Legendary relic · group".
- Hero stat tooltips: each bonus line says and is coloured by where it comes from (Legendary relic, Ultimate relic, Boon; before,
  Legendary relics showed as "Relic" in Common white and boons as "Effect").
- Boon vote: each card is teal with a "Boon" tag; the title reads "choose a boon"; the boons in the bar at the top are teal and
  their tooltip says "Boon for the whole match". The unlock is called Boons.
- Display only: rules, ENGINE_VERSION and SQL unchanged.

## Damage sources: one job each (Nov 30, v0.90.0)
From his "Damage sources" document: the relics, boons and level-30 upgrades blended together, so each source now does one
kind of thing. Stat relics are plain numbers, Legendary relics are rules for your own heroes, boons are trade-offs for the
whole match, the level-30 upgrade is the hero's own kit, and the ultimate relic pushes one evolved hero further.
- **Stat relics** (25): First blood, Giant slayer, Shatter, Trophy hunter, Tempo, Dark pact, Blasphemy and Holy water are
  taken out. They are never offered and never rolled on new items, but items that already have them keep them.
  Thunderhead moved to the Legendary relics. The minion relics are stronger: Pack leader +8% minion damage, Feral haste +5%
  minion attack speed, Hunting instinct +6% minion crit chance, Savage bite +10% minion crit damage (at Common).
- **Legendary relics** (27):
  - Taken out: Executioner, Ambush, Vanguard, Rear Guard, Hazard Pay, Fever, Body Count, Swarm, Alpha, Reckless.
  - Changed: Wildfire is now **Spreading flames** (the Fire Mage has an upgrade called Wildfire). **Permafrost**: your
    heroes' freezes last 50% longer. **Chain reaction**: crits hit another enemy for 25%. **Lone wolf** +100%.
    **Last stand** +5% damage per life lost.
  - Moved here: **Thunderhead** (25% chance for lightning to strike again on shocked enemies), **Pestilence** (the old
    Plague: an enemy that dies passes its damage over time on and explodes for twice what was left), **Precision** (+25%
    crit chance, and crit chance above 100% turns into crit damage, as the old Overload).
  - New: **Embers** (damage over time can crit, rolled when it is put on), **Charged strikes** (each basic attack also
    fills 3% of the ultimate bar), **Thick of battle** (heroes attack 5% faster for each enemy in their range, up to +50%),
    **Far sight** (+30% range, and hits in the outer third of the range deal +50%). From v0.90's first plan: **Rhythm**,
    **Steady aim**, **Ricochet shot**.
- **Boons** (7): Fine taste, Melting pot, Glass cannon, Adrenaline, Giants, Blood money and the new **Hoarder** (the old
  Collector: every 3rd relic you take from then on counts twice, but relics cost 20% more). **Fine taste** now makes every
  stat relic offered Epic (still 35% weaker). Overcharge (Battery is the same trade), Long shot, Precision, Slow burn and
  the four basic-attack boons of v0.90's first plan are gone.
- **Ultimate relics** come after the first boss that is not the last wave: wave 28 of a 55-wave level (level 3 and 4 at
  their middle boss; level 1 and 2 have none). In endless they come after a boss wave once one of your heroes has evolved.
  Their effects are unchanged for now; the new role effects come with their own spec.
- **Level-30 upgrades:** most passives now deal +100% against their debuff (Venom rage, Storm-forged, Hold the line, Open
  wounds, Grounded, Prey on the cursed, Cracked ice (frozen only), Easy prey, Venom thorns, Charged moonlight, Divine wrath,
  Hellspawn, Fuel, Kindred dark, Pin the fallen (rooted or frozen), Fault line). Read the wounds and Weight of sin +25% per
  different debuff; Blood in the water and Purifying hymn up to +100%; Septic adds 3 stacks; Deep freeze 25%; Elemental
  attunement +50%. The Witch Doctor's passive is now **Venom bearer**: his poison deals double damage on slowed, rooted or
  frozen enemies. The Totemist's Overcharge is now **Storm totems**.
- **Talent:** Judgement (Holy) is now **Divine overflow** (the Archangel's ultimate is called Judgement).
- Rules changed: ENGINE_VERSION 48 (replays saved with v0.89 no longer play back). **SQL changed:** the item bonuses new
  items can roll (run `supabase-update.sql`).

## Ultimate relics: one for each evolved form (Nov 30, v0.89.0)
- **The relic chosen after wave 25 is now an ultimate relic for one of your evolved heroes:** one card for each evolved
  form you have on the map (up to 3), free, once per match. It powers up that form's basic attack or its ultimate, and
  only that hero gets it. With no evolved hero there is no choice.
- The 14 old ones (Plague, Iron gate, Bladestorm, Arcane echo, Collector...) are gone. The 27, by hero:
  - **Warrior:** Berserker, Rampage (ultimate): frenzy also gives the heroes within 2 tiles +25% attack speed while it lasts; Commander, Sword rain (attack): every 4th throw launches 3 swords in a fan; Sentinel, Bulwark (ultimate): enemies stopped by the Barricade take +50% damage from everyone for 3 seconds.
  - **Hunter:** Ranger, Split arrow (attack): every 4th shot is 3 piercing arrows in a fan; Boomerang, Serrated edge (attack): boomerang hits always make enemies bleed; Poacher, Snare traps (ultimate): traps deal twice the damage and root the enemies they hit for 2 seconds.
  - **Mage:** Fire Mage, Kindling (attack): bolts deal +50% damage to burning enemies; Cold Mage, Frostbreak (attack): hits deal triple damage to frozen enemies (Blizzard freezes them all); Lightning Mage, Overcharge (ultimate): the storm lasts twice as long.
  - **Rogue:** Assassin, Ambush (attack): strikes on an enemy at full life deal double damage; Toxicologist, Venom blades (attack): each poison she inflicts adds 2 stacks at once; Alchemist, Unstable oil (ultimate): oil puddles explode every 2 seconds on their own, burning or not.
  - **Druid:** Animalic Druid, Alpha wolf (attack): the wolf always bites twice as far, as when enraged; Naturist Druid, Brambles (attack): thorns last twice as long, and the first enemy to step into each patch is rooted for 1 second; Lunar Druid, Full moon (ultimate): moonfall freezes the enemies it hits for 1 second.
  - **Priest:** Incantation, Choir (attack): the aura slows enemies inside by 20%, and is 10% wider for each other hero inside it; Archangel, Lance of heaven (attack): every 3rd lance is twice as wide and deals double damage; Gospel, Miracle (ultimate): sanctuary turns back 2 enemies a wave, and Conversion lasts twice as long.
  - **Warlock:** Occult, Spreading hex (ultimate): during Doom, the explosions Hex every enemy they hit for 4 seconds; Summoner, Demon pact (ultimate): the Greater Demon stays twice as long; Infernalist, Meteor shower (ultimate): 3 smaller meteors follow the first, for half its damage each.
  - **Paladin:** Heretic, Martyr (attack): the flail grows 6% stronger for each life lost (instead of 3%); Inquisitor, Final verdict (attack): verdict stacks up to 15, and at 15 stacks a non-boss under 25% life dies; Crusader, Lance storm (ultimate): he throws 3 spears in a fan.
  - **Shaman:** Witch Doctor, Toxic darts (attack): each dart adds 2 poison stacks at once; Totemist, Ancient totems (ultimate): totems last twice as long, and Totem surge pulses 5 times; Earthcaller, Quake (ultimate): tectonic shift heaves a second time 1 second later.
- None of them repeats what a level-30 upgrade already does. The Cold Mage's is called Frostbreak, since Shatter is
  already a stat relic.
- The card shows the attack's or the ultimate's icon, the form, and which of the two it changes.
- Rules changed: ENGINE_VERSION 47 (replays saved with v0.88 no longer play back). No SQL change.

## Relics as before, the 27 become Legendary, ultimate relics, a gamble that never takes (Nov 30, v0.88.0)
From his two 5-5 replays: heroes reach level 30 around wave 24 of 55, relics at 400 × 1.6 stopped at about 9, and both
matches ended with 18-22k gold unspent ("you mostly wait for gold to buy a new relic").
- **Relics are back as they were before v0.81:** the stat relics (Sharpened rounds, Keen edge, Brawn...) at Common,
  Uncommon, Rare or Epic, copies adding up, for **48 gold, then 12 more each** (48, 60, 72...).
- **The 27 build-defining relics are now Legendary relics:** about 1 offer in 100 is one (orange card, never twice). The
  eight old stat relics that have a Legendary version are no longer offered as stat relics.
- **Four-leaf clover is back:** relic luck makes rarer relics and Legendary relics turn up more often. The odds of each
  rarity and of a Legendary relic show under the relic choice.
- **Ultimate relics:** the relics chosen after wave 25 (Plague, Iron gate, Bladestorm...) are now called ultimate relics,
  with their own colour. Redoing them as one per evolved form comes next.
- **The gamble never takes a relic:** its 15% went to "a random relic" (19%, was 11%) and the jackpot (17%, was 10%).
  Relics won keep the rarity they were drawn at. The result shows as a bigger message under the top bar: the gamble's
  icon, a title, and each relic won with its icon in its rarity's colour.
- Rules changed: ENGINE_VERSION 46 (replays saved with v0.87 no longer play back). No SQL change.

## Save replay, and the bot next to the player (Nov 29, v0.87.0)
- The end of a solo match has a **Save replay** button: it downloads the match as a small file (the game version and every
  command given; nothing personal, nothing sent to the server).
- `node tools/replay.mjs <file>` plays a replay back and prints, wave by wave, lives and gold, each placement (path tiles it
  covers, and the bot's best tile), each relic and legendary choice (every offer with the bot's value, the player's pick
  and the bot's), each evolution, shop step and vote. `--look` adds the strong bot's look ahead for relics and forms. At the
  end: how often the bot agreed. This is how the bot learns from how Alin plays.
- `logSetup` (js/engine/replay.js): the match setup of a log, shared by the replay and the tool.
- Tests: the tool plays a match back to the same end as the replay; a bot match agrees with itself; a replay from another
  engine version is refused; the file name. No rule or SQL changes.

## Bot placement: no tiles it cannot build on, moves tried ahead; plans to follow (Nov 29, v0.86.1)
- Alin beat level 5-5 with no gear (Lunar Druid, Cold Mage, Occult); the bot won it once in 84 games. The biggest gap was
  where it put its heroes: it ranked tiles the map does not allow building on (decorations) first, so a hero often ended
  up far down its list (on 5-5 the Occult covered 7 of the 24 path tiles, the Lunar Druid sat in a corner). The smart bot
  now skips those tiles, and with look ahead it moves a hero after an evolution only when a copy of the match that moves
  does better than one that stays (with tougher enemies in the copies, so the damage shows how long the heroes reach them).
  Quick benchmark: 93.3 to 94.3; his team on 5-5 now reaches wave 42 to 51 (was 36 to 42).
- Tried and dropped: grouping every hero where it covers the most (5-5 up to wave 54 of 55, but the benchmark fell from
  101.1 to 99.0), and trying the spread, grouped and in-between tiles ahead (quick benchmark 90.5). Which one pays off
  shows late in a match, too late for a short look ahead. Following his plan (relics for the ultimates, no Reckless,
  Energy talents first) or a Conduit under the carry did not help the bot.
- The bot can follow a plan, for experiments: `prefer` / `avoid` (relics it always / never takes), `talentsFirst`
  (talent tracks taken first), `carryTile` (the tile under its best hero: Greed or Conduit).
- Tests: no tile the map forbids; the plan options. No rule or SQL changes.

## Player skill: every level and team at three skills, against 40/60/80% (Nov 29, v0.86.0)
- The balance report's **Player skill** section now plays every level (1 to 25) with every team of three heroes (84) at
  three skills: weak (the first bot, Common gear), average (the smart bot by fixed values, Rare gear) and strong (the
  smart bot trying its choices ahead, Epic gear). Gear is five items with bonuses that suit the hero, at the item level of
  the previous zone's last level (the first zone: level 1-1's); the player level is that of someone who beat every earlier
  level once (from the XP rules). Each team takes the forms that make the most sense together on paper: debuffs that open
  enemies to a teammate's damage (the synergy ring), at most one support, something that hits groups; ties go to forms
  used less, so 26 of the 27 forms are played.
- Targets: weak 40%, average 60%, strong 80% win rate. For each level a sample of the teams plays again with the enemy
  health multiplied by other factors, and the report suggests the factor closest to the three targets. Nothing in the game
  changes.
- The simulated gear now carries an item level (before, it counted as item level 10 at every level, far too weak for the
  later zones).
- First (quick) results: gear decides far more than the bot's skill. With Epic gear even the weak bot wins almost every
  level; with Common gear even the strong bot loses from level 18 on. So the three skills land far apart (weak 0-21%,
  average and strong 90-100% on most levels), and no single enemy health can hit 40/60/80 at once.
- Tests: item and player levels, the paper teams, the jobs and gear by skill, the health fit. No rule or SQL changes.

## Weak, average and strong bots; the bot summons bosses only when it pays (Nov 28, v0.85.0)
- The balance bot has three skills (`skill: 'weak' | 'average' | 'strong'` in tools/bot.mjs). Strong is the smart bot with
  its look ahead, average the same without it (fixed values for relics, legendaries and effects), weak the first bot.
  On the benchmark: weak 93.1 (16 wins of 120), average 96.4 (31), strong 101.1 (45).
- The balance report has a new **Player skill** table: the benchmark's ten levels (every act, at the usual player level
  and gear) played by all three bots, with win rate, waves and progress. It adds 360 games to the full report (about
  6 minutes on 16 cores for the quick report, which plays half).
- Found with the benchmark: the strong bot summoned a boss from the shop whenever three waves went by without losing a life,
  and that lost runs from act 3 on. It now tries the summon in a copy of the match first (two minutes) and summons only when
  that copy does better: score 94.5 to 101.1, wins 33 to 45.
- Measured relic values instead of the remaining guesses (rerolls, banishes, gold relics) were tried and made no difference,
  so they were left as they are.
- Tests: the three skills, the skill suite and its table. No rule or SQL changes.

## The bot tries its choices ahead, and a benchmark scores it (Nov 28, v0.84.0)
- The engine can copy a match in memory (`cloneWorld` in js/engine/snapshot.js): the copy is the same match and plays on
  exactly like it with the same commands. About 2 ms, where replaying the match from its log took 100 ms or more.
- The smart bot now tries each relic offer, legendary and match effect ahead in copies (a minute, two for legendaries and
  effects) instead of guessing their worth; evolutions and level-30 upgrades use copies too (the same choices as before,
  only faster: `npm test` went from 30 s to 21 s).
- New `npm run bench` (tools/bench.mjs): 120 runs over every act, scored. The bot went from **89.9 to 94.5** and from
  **24 to 33 wins** of 120. Looking two minutes ahead instead of one added only +0.8 (a change that does nothing moves it by
  about 0.5) for 55% more time, so it stays at one minute.
- The explorer also copies each match twice and checks the copies end the same.
- Tests: tests/snapshot.test.mjs (mid-wave, independence, path previews, co-op, endless), the benchmark and the look ahead.
  No rule or SQL changes.

## The smart bot knows the new game (Nov 28, v0.83.0)
- Talents: the bot takes whole tracks of the new talent tree, its team's own combat types first (a fire team takes Fire,
  melee heroes Melee), then Energy, then Training, Head Start, Merchant, Relics, Economy and Bounty. It used the old tree's
  names, so it had been picking almost at random.
- Match relics: valued by what each does for the team instead of by rarity (there is none now). It banishes relics that do
  nothing for the team and rerolls poor offers while rerolls are free or cheap.
- Legendaries, match effects (votes at waves 15, 30, 45) and level-30 upgrades are chosen for the team; upgrades use the same
  look ahead as the forms (it always took the first one before).
- New options for runs: `effects: true` (match effects) and `shop: true` (Greed tiles, upgrades, summoned bosses).
- The balance report's relic test now tests the 27 match relics (one copy each, only on teams the offers allow).
- Starting relics (only the balance tools use them) can be match relics. No rule or SQL changes.

## The explorer: a tester bot (Nov 28, v0.82.1)
- New `npm run explore` (`tools/explore.mjs`): a bot that tries every part of the game instead of trying to win. Solo,
  co-op (2 to 4 players, someone sometimes leaves) and endless (sometimes retiring), random talents and gear with gems,
  every command, every form and upgrade, relics with rerolls and banishes, legendaries, match effects, map votes, the shop.
  It checks the world after every wave and replays each match's log, and reports problems and anything that never came up.
- First wide runs (about 250 matches): no crashes, no broken numbers, every replay the same. Every relic, form, upgrade, legendary,
  effect, map effect, gamble outcome, tile and command came up.
- Tests: a short explorer run in `npm test`. No rule or SQL changes.

## Co-op: private lobbies play over direct connections (Nov 28, v0.82.0)
- In a private lobby (with a password) the players' games now connect to each other directly (WebRTC) and the match's
  messages go over those links, not through Supabase Realtime. Setting up takes about 7 messages per player; after that the
  match sends nothing through Supabase, so co-op no longer eats into the project's Realtime message allowance.
- If a direct connection cannot be made (some office and mobile networks block them), that player's match goes through
  Supabase as before; the others stay direct.
- Public lobbies still go through Supabase: a direct connection would show each player the others' IP addresses.
- Safety: messages over a direct link are checked and dropped if wrong; a guest can only act as itself (its commands are
  stamped with its own seat); the host takes no turns and a guest no commands from anyone.
- Hover the players' bar at the top of a co-op match to see whether it is direct or through the server.
- **SQL:** no change. Rules: no change (`ENGINE_VERSION` stays 45).

## Four-leaf clover removed, the gamble gives fewer relics (Nov 28, v0.81.1)
- **Four-leaf clover** is gone: its relic luck only made rarer relics likelier, and match relics have no rarity. Old
  items that still have it already showed it as "no longer works on gear".
- **The gamble** now gives 0.15 relics on average (was about 0.57): a random relic 11% (was 43%), two relics 2% (was 7%),
  nothing 57% (was 20%). Buying relics is the way to get the one you want; the gamble is a long shot.
- **SQL:** no change. Rules change: `ENGINE_VERSION` 45.

## Match relics: fewer, build-defining, no rarity (Nov 28, v0.81.0)
- The match offers a new list of **27 relics** (`js/content/match-relics.js`) that change how a build plays instead of
  adding a few percent. No rarity, and you never get the same one twice. The 28 plain stat relics (Sharpened rounds, Keen
  edge, Brawn...) are no longer offered in a match; they stay as item bonuses.
  - Damage types: **Wildfire** (fire: a burning enemy that dies sets 2 close by on fire), **Conductor** (fire + lightning:
    fire hits on shocked enemies explode for 30%), **Permafrost** (cold: the first hit on each frozen enemy +100%), **Rot**
    (toxic + shadow: your poison never runs out on a corrupted enemy).
  - Debuffs: **Cruel Streak** (+4% per different ailment on the enemy), **Hex Mark** (the first of your heroes to hit an
    enemy deals 12% less to it, the others 12% more).
  - Crits and hits: **Chain reaction**, **Momentum**, **Opening Volley** (the first hit on each enemy +40%).
  - Enemy health: **Executioner** (hits kill enemies under 10% life, not bosses), **Ambush** (+100% for the first 5 s of a
    boss wave).
  - Placement: **Lone wolf** (+6% with no other hero within 3 tiles), **Brotherhood** (+25% per hero on the 8 tiles
    around), **Vanguard** (your hero closest to where enemies come in +20%), **Rear Guard** (your hero closest to the gate
    attacks 20% faster).
  - Ultimates and energy: **Overflow** (15 energy to your other heroes), **Afterglow** (+50% damage for 4 s after an
    ultimate), **Battery** (energy 40% faster, normal attacks 15% weaker), **Encore** (every 3rd ultimate is cast twice).
  - Minions, for the Summoner only, one or the other: **Swarm** (twice the imps, half as long), **Alpha** (one imp, 3 times
    the damage).
  - Risk and reward: **Last stand**, **Hazard Pay** (50 gold per life lost), **Reckless** (+100% damage, leaks cost 5 times
    the lives).
  - Gold and growth: **Fever** (+1% per 200 gold you hold, no cap now), **Body Count** (+1% per 50 kills, up to 50%),
    **Bounty Board** (every 10 waves, half the price of your next relic).
- Relics for some heroes are offered only when your heroes fit (an element both need, or the Summoner).
- **Price:** 400 gold, then 1.6 times the last (640, 1024, 1638...), with no cap: about 6 or 7 relics in a full level.
- **Merchant:** its chance of more offers is now cheaper rerolls (-5% three times, -15% on the fourth). **Grand Bazaar**:
  a 4th relic to choose from.
- **Collector** (legendary): a relic that would count twice is twice as strong instead.
- **Death mark** (Rogue legendary) now kills under 15% life (was 8%), so it stays ahead of Executioner.
- Match effects: **Fine taste** now gives a 4th relic to choose from (relics still 35% weaker after it); **Melting pot**
  gives +6% damage per relic you have and takes one at random. The gamble can no longer raise a relic's rarity (its
  chance went to "a random relic").
- The relic picker has no rarity tag or odds; each card shows the relic's group. New relics use existing icons for now.
- **SQL:** no change (the gear bonuses are the same). Rules change: `ENGINE_VERSION` 44.

## Talents: three the same, a bigger fourth, the notable alone, each type its own damage; Second Chance (Nov 26, v0.80.0)
- Every track now follows one rule: the first three talents are the same (the track's two stats), the fourth gives more of
  both (what the notable used to add), and the fifth is only the unique effect. A full track gives about what it did
  before; Relics now gives 5 rerolls and 5 banishes (was 4), and Training starts heroes at level 6 and evolves them at
  level 10 (was 5 and 11).
- Head Start's notable is back to the first idea: **Second Chance**, the first life lost each match is given back.
- Each combat track gives its own type of damage and says so: Melee "+3% melee damage", Physical "+3% physical damage",
  Fire "+4% fire damage" and so on, with the second stat "for melee heroes" etc. Fire, Cold and Lightning used to give flat
  added damage to every hero; now they give % damage of that type to the heroes that deal it (the Fire Mage, the
  Infernalist...), and their penetration and ailment chance are for those heroes too. A base hero without the tag (the
  Mage is arcane) gets nothing from them until it evolves into a form that has it.
- Modifiers for some heroes only now name them everywhere (talents, relics): "+2% cast speed for spell heroes".
- The fourth talent's tooltip no longer says "(mastery)" after "Mastery".
- **SQL changed** (run `supabase-update.sql`): the talent numbers. Talent ids are the same, so nobody loses points. Rules
  change: `ENGINE_VERSION` 43.

## Talents: 12 combat tracks by type, 8 quality of life, each ending in a unique effect (Nov 26, v0.79.0)
- From the design notes. Combat is now grouped by type: Melee, Projectile, Spell, Minion, then the damage types Physical,
  Fire, Cold, Lightning, Toxic, Shadow, Holy, then Energy. Quality of life: Economy, Merchant, Relics, Training, Rewards,
  Loot, Head Start, Bounty. Still 5 talents a track and 100 in all.
- Each track's last talent has its own effect (the list is in the Talents part of "Heroes, energy, evolution and items").
  New ones: Relentless (Physical), Hoarfrost (Cold), Judgement (Holy), Bloodbond (Minion), Second Wind (Energy),
  Compounding, Grand Bazaar, Relic Hunter, Veterans, Pioneer, Hoard and Trophy Hunter. Head Start's notable is numbers only.
- Gone: the Might and Precision tracks (so talents no longer give crit chance or crit damage), and the "5th melee hit
  twice" and splash notables (they stay as relic effects).
- End of a match: with Hoard, a **Reroll an item** button; click it, then the item, and the server replaces it with a new
  random one of the same item level.
- The talent icons now show at their own size (no blur).
- **SQL changed** (run `supabase-update.sql`): the new talent list (ids `t6_`, points in the old tracks are refunded once),
  two new talent columns (`reward_new`, `reward_reroll`), the run remembers its drops and rerolls, `finish_run` pays the
  first-clear bonus, and the new `reroll_drop`. Rules change: `ENGINE_VERSION` 42 (a run saved in the browser before the
  update is dropped).

## Talents: 20 tracks of 5, and level 100 owns them all (Nov 26, v0.78.0)
- The branching tree is gone. Talents are now 20 tracks of 5 (100 in all), taken in order: the start, the first stat, the
  second stat, a mastery (both stats again) and the notable. A full track gives exactly what its old cluster gave. The 50
  attribute path nodes (+1 to all attributes each) are gone.
- One talent point per account level, from level 1, and the account level stops at 100: at level 100 a player owns every
  talent. The menu shows "Max level" there.
- The Talents screen shows every track at once in two columns (combat, quality of life): click a talent to take it and the
  ones before it, click a taken one to give it back with the ones after it. No zooming or dragging.
- Talent ids start with `t5_`; points spent in the old tree are refunded once.
- **SQL changed** (run `supabase-update.sql`): the new talent list, `rule_max_level()`, `save_talents` allows one point per
  level up to 100, `finish_run` stops levelling at 100, and the refund. Rules change: `ENGINE_VERSION` 41 (a run saved in
  the browser before the update is dropped).

## Heroes and Inventory centered (Nov 25, v0.77.8)
- The Heroes list and the Inventory now sit in the middle of the window instead of at the top; their small top line
  (item count, messages) stays at the top. An open hero's page is unchanged.
- No SQL or rule changes.

## Every menu in the main menu's style (Nov 25, v0.77.7)
- Login, world map, choosing heroes, lobbies, Heroes, Inventory, Talents, Leaderboard, Achievements and Settings now
  follow the main menu:
  - the painted valley behind them (darkened so the content reads), instead of the camp scene;
  - **Back** is the same everywhere: a frameless left arrow and "Back" in the top left corner;
  - **titles** are big outlined gold pixel text on a faint halo, no banner plates;
  - **tabs and setting choices** are frameless words, the chosen one gold and underlined;
  - the **main action** of a screen (Log in, Start, Create lobby, Join, Start match) is a glowing gold word like Play solo;
  - smaller actions (Respec, zoom, selling, paging, Refresh, the title picker) are frameless words;
  - **boxes** (lists, the settings panels, the inventory grid, the talent tree) lose their wooden frames for a soft shade;
  - every one of them hovers like the main menu: it lifts, grows a little, glows and turns gold, eased.
- Content cards (heroes, items, evolutions, achievement cards, talent nodes) keep their own look.
- The pixel font is used only at sizes it is crisp at (18, 27, 36 px).
- No SQL or rules change.

## Menu: the button names move on hover too (Nov 25, v0.77.6)
- On every menu button (Play solo, the lobbies, Resume run and the bottom row) the name now moves with its icon on
  hover: it lifts 3 px, grows a little, turns gold and glows, eased over 0.12 s. Before, only the colour changed.
- No SQL or rules change.

## Menu: Play and lobby buttons crisp and hovering like the bottom row (Nov 25, v0.77.5)
- Play solo, Create lobby, Join lobby and Resume run now look as clean as the bottom row: their text uses the pixel
  font only at sizes it is crisp at (multiples of 9 px: 45, 27, 18; the bottom row moved to 18 too), and their icons
  are drawn at exactly twice their size, so no pixel comes out uneven.
- They hover exactly like the bottom row (one shared rule now): the icon lifts 3 px, grows a little and glows, and the
  name turns gold, eased over 0.12 s. Before, Play solo grew all at once without the icon moving.
- No SQL or rules change.

## Menu: no boxes left, everything painted into the scene (Nov 25, v0.77.4)
- The whole menu now matches the bottom row: outlined pixel text and icons on soft shadows, no frames or gold plates.
- **Play solo** is one big glowing gold word with its play icon; **Create lobby** and **Join lobby** sit under it as icon
  and name, like the bottom row. Resume run (when there is one) is a large gold word above them.
- **Profile** (top right): no box. The name big, the title in gold, then level, a thin XP bar and the gold, on a soft
  shadow coming in from the corner.
- **Logo:** a little bigger, on a faint dark halo so it stands off the cliffs. The version text in the corner is dimmer.
- No SQL or rules change.

## Menu: icon buttons along the bottom (Nov 25, v0.77.3)
- Heroes, Inventory, Talents, Achievements, Leaderboard, Settings and Log out are now separate icon buttons in a row
  along the bottom of the screen: just a big icon and its name under it in the pixel font, no frame. A soft dark shadow
  rises from the bottom edge of the screen so they stand out from the grass and the road (on hover the icon lifts and
  glows and the name turns gold).
- Under the logo on the left stay only the ways to play: Resume run (when there is one), Play solo, Create and Join lobby.
- Talents shows its free points as a red badge, like Achievements shows the goals ready to claim.
- No SQL or rules change.

## Menu: the logo and buttons centred on the left (Nov 25, v0.77.2)
- The logo and the buttons stand halfway down the left side of the menu instead of at the top left. The profile box
  stays at the top right.
- No SQL or rules change.

## A new menu: a painted valley, buttons on the left (Nov 25, v0.77.1)
- The login and main menu now stand in a sunny valley painted by Pixel Lab, laid out like the picture he gave: a big oak
  close to the camera over the top right, a dirt road from the bottom right, a river with a water mill, a village with
  chimney smoke, cliffs, hills and blue mountains (`art/pixellab/ui/menu_valley_a.png`, built into `assets/ui_menu.png`
  by `build_scene.py`; `menu_valley_b/c` are the sunset and watchtower options he passed on).
- The menu moved off the middle so the valley shows: the logo at the top left with the buttons under it, and one account
  box at the top right with the name, title, level, XP and gold.
- The campfire glow and sparks are gone from the menu (there is no campfire in the valley). The other screens keep the
  darkened camp scene behind them.
- No SQL or rules change.

## Achievements: titles, gold and materials, by act and by hero (Nov 25, v0.77.0)
- A new **Achievements** screen (menu, with a medal icon and a red badge counting goals ready to claim). It fills the
  whole window and has two tabs:
  - **Acts:** a column per act under its zone picture, and one for Endless. Each act has three goals: win every level
    (a title, e.g. "Meadowwalker"), win 15 matches, and kill 30 bosses (title "Bane of the ..."). Endless: reach waves
    25, 50 and 100 (the last gives the title "the Endless").
  - **Heroes:** a block per hero with three goals: win 5 and 25 matches with the hero in the lineup, and win a level of
    Act 5 with it (the hero's title: Warlord, Hawkeye, Arcanist, Shadowstep, Wildheart, Lightbringer, Soulbinder,
    Oathkeeper, Stormcaller).
- Every goal shows a progress bar and its reward: gold, crafting materials (later acts pay rarer ones) and maybe a title.
  Finished goals light up gold with a Claim button. 45 goals, 20 titles. Cosmetics are left for later.
- **Titles:** the picker at the top right wears one unlocked title; it shows in gold under your name in the menu.
- The goals are defined in one place, `js/content/achievements.js`; the server gets a copy (`achievement_defs`).
- Progress counts from matches finished after the update (wins per level, bosses per level, wins per hero and act); the
  Endless goals use the best wave already on record.
- **SQL changed:** run `supabase-update.sql` (new tables `achievement_defs`, `player_progress`, `player_achievements`,
  a `title` column on profiles, `sql/57-achievements.sql`, and `finish_run` now counts the match). No rules change.

## The hero page fills the whole window (Nov 25, v0.76.1)
- A hero's page is no longer a framed box under a banner: the hero stands big in the middle of the game window on a
  glow of its colour, the name above it, gear down the left edge and stats down the right, both fading into the scene.
  The Evolutions tab uses the same open page. The list of heroes is unchanged.
- The item chooser opens beside the gear list instead of over it.
- The "Sets up" line is gone from the hero page (that information will live somewhere else); "Hits harder" stays.
- No SQL or rules change.

## Synergies: debuffs open enemies to other damage, and a third level-30 choice (Nov 25, v0.76.0)
- **The ring:** every damage type has one debuff that opens enemies to it. An enemy with that debuff takes +25% from that
  type's part of every hit (not from damage over time): Bleeding → Toxic, Poisoned → Fire, Burning → Cold, Frozen or
  Slowed → Physical, Shocked → Arcane, Rooted → Lightning, Corrupted → Holy, Hexed / Doomed / Marked / under Verdict →
  Shadow. No hero is opened by its own debuff, so lineups chain them (Druid roots → Shaman hits harder and shocks →
  arcane hits harder).
- **Level 30 now offers three upgrades:** the basic attack, a new **passive**, or the ultimate (keys 1, 2, 3). Each of
  the 27 passives feeds on debuffs, mostly ones other heroes put on enemies: e.g. Berserker +30% to poisoned enemies,
  Hunter +4% per Poison stack, Marksman +15% per different debuff, Fire Mage's burns twice as hard on poisoned enemies,
  Cold Mage's freezes twice as long on burning ones, Toxicologist's poison stacks twice on bleeding ones, Gospel's Psalm
  gives Revelation (+20% to debuffed enemies), Occult's Hexed dead pass their burn/bleed/poison/Corruption on.
- **Soul drain** deals +10% for every Corruption or Poison stack on the drained enemy (10 stacks: double).
- Hero pages have a **Combos** part (what makes its damage hit harder and who sets it up; what it and its forms set up),
  and the Evolutions tab and the in-match picker say who sets each passive up.
- First numbers; not balanced yet. Rules change: `ENGINE_VERSION` 40. No SQL change.

## Gems: Rough Stone, crafting, combining and sockets (Nov 25, v0.75.0)
- New material, **Rough Stone**: 2 for every boss killed, and on a win 2 × the act number more (Act 5 win: +10).
  Endless and lost matches give the boss stones only. The result screen and loot row show what you got.
- Inventory has a third tab, **Gems**: craft an Elemental gem (Amethyst, Ruby, Sapphire, Topaz) or a Primal gem
  (Hematite, Emerald, Pearl, Obsidian) for 10 Rough Stone + 100 gold. You get a Common gem of a random type of that
  family, with one random stat from that type's pool (e.g. Ruby: added fire damage, burn chance or fire penetration).
- Pick 3 gems of the same type and rarity to combine them into one of the next rarity (up to Epic); it keeps one of
  the three stats at random and the highest item level. A gem gives its value × (rarity + 1) × its item-level bonus.
- Every item has 2 sockets. On a hero's page, open a gear slot to put gems in or take them out (free). Selling or
  disenchanting an item gives its gems back. The gem bag holds 200.
- Gems unlock with crafting (Act 2).
- Art: gem and stone icons made with Pixel Lab (`art/pixellab/icons/g01.png`, `g02.png`, built by `build_icons.py`).
- **SQL changed**: run `supabase-update.sql` (Rough Stone on the profile, the `player_gems` and `gem_kinds` tables,
  `craft_gem`, `combine_gems`, `socket_gem`, and `finish_run` now gives stones). No engine rules change.

## The world map is one painted land (Nov 25, v0.74.0)
- The world map is a painted picture of the whole land: the meadow, the deep forest, the mire, the red canyon and the
  ashlands, with the road running through all five and the demon citadel at the far right as the destination.
- Each act's button stands on its stretch of the road. Moving the pointer over an open act lights up its part of the
  picture; clicking anywhere on it zooms into that act.
- Acts not reached yet are hidden under pixel fog with a ragged edge; the citadel's shape still shows through.
  (With every level unlocked for testing, no fog shows.)
- Art: `art/pixellab/build_worldmap.py` builds `assets/worldmap.png` and the fog (`worldfog_<N>.png`); the act borders
  are in `art/pixellab/worldmap/world_zones.json` and `WORLD_ART` in `js/content/world-map.js`.
- No SQL or rules change.

## Act 5 has its painted map: every act has one (Nov 25, v0.73.4)
- Act 5, the Ashlands, has its painted map: the road comes in at the top left past a summoners' circle raising
  skeletons and a fallen dragon's bones, crosses the lava past a fire-breathing dragon and a gate of obsidian knights,
  and ends at the demon lord's citadel under the erupting volcano, the end of the world. The Endless portal stands
  in the ash by the lava.
- All five acts now have their painted maps (first versions, to be retouched). The drawn road stays as the fallback
  for an act without a picture.
- No SQL or rules change.

## Act 4 has its painted map (Nov 25, v0.73.3)
- Act 4, the Red Canyon, has its painted map: the road comes in low on the left along a dry riverbed, past broken
  wagons, harpy nests on stone pillars and a mossy rock golem, then climbs the stairs around a great mesa to the
  wyvern on its hoard at the top. The Endless portal stands in the dry riverbed.
- The title banner on the map is narrower, so it no longer hides a flag near the top of a map.
- No SQL or rules change.

## Act 3 has its painted map (Nov 25, v0.73.2)
- Act 3, the Mire, has its painted map: the road comes in at the top left past a lizardfolk village on stilts, turns
  into boardwalks over the swamp by a wreck with drowned sailors, and ends at the witches' coven around a bubbling
  cauldron. The Endless portal stands in the water on the left.
- A first version, to be retouched later: the picture has 7 painted stone stops, the levels use five of them.
- The level card now goes to the bottom corner with no flags under it (when both are clear, the one away from the
  flag you clicked).
- No SQL or rules change.

## Act 2 has its painted map (Nov 25, v0.73.1)
- Act 2, the Deep Forest, now has its own painted map with its own layout: the road comes in on the left between
  dark trees with faces, dips past a fairy garden and a ring of white birches, crosses a glowing stream on stepping
  stones and climbs through a runed arch to the shrine of the deer forest spirit (the boss). The Endless portal stands
  by the stream.
- The level card is narrower and goes to the side away from the flag you clicked, so it never covers it.
- `build_worldmap.py` fills see-through edge rows and columns that Pixel Lab sometimes leaves (they showed as a light
  line at the edge); Act 1's map was rebuilt with the fix.
- No SQL or rules change.

## Act 1 has its painted map (Nov 25, v0.73.0)
- Inside Act 1 the level screen shows a painted map of the Green Meadow over the whole window: a hamlet, a stone bridge
  over a river, a great oak with a shrine, a ruined watchtower and a goblin camp, with the road painted between them.
- Each level is a flag standing on its painted stone stop: red with a check when cleared, glowing with "Next" on the
  next one, grey when locked. Once the campaign is finished, the Endless portal (runed stones around a violet swirl)
  stands on its own below the village.
- The other acts keep the drawn road until their maps are painted. Art: `art/pixellab/worldmap/` (Pixel Lab jobs in
  `jobs.txt`), built by `build_worldmap.py` into `assets/zonemap_1.png`, `map_flag.png` and `map_portal.png`; the stops'
  places are in `ZONE_ART` in `js/content/world-map.js`.
- No SQL or rules change.

## World map: Endless apart, one Back button (Nov 25, v0.72.1)
- Endless is not shown on the map until the whole campaign is finished. Then it stands on its own in the top right of
  each act, with a ring around it, off the dotted road. The road joins only the five levels (`ENDLESS_SPOT` in
  `js/content/world-map.js`).
- One Back button, in the top left: it reads "◀ World map" inside an act and "Back" on the world map. The level card
  now sits at the bottom.
- No SQL or rules change.

## World map for choosing levels (Nov 25, v0.72.0)
- Play solo now opens a world map that fills the whole window (the title, the level card and Back float over it):
  the five acts sit one after another along a road, each with its name, how many
  levels are cleared and the item levels it drops. "You are here" marks the act you are in; locked acts are greyed out.
- Clicking an act zooms into it: its levels go from left to right along the road, Endless at the end. "Next" marks
  the next level. Hovering a level (or an act) shows its details; clicking a level shows a card with them and
  "Choose heroes" (clicking the level again does the same). "◀ World map" and Back zoom out again.
- A prototype without art: the positions live in `js/content/world-map.js` (`WORLD`, `ZONE_PATH`). With fewer
  effects on, the zoom is skipped.
- No SQL or rules change.

## Unused files removed (Nov 25, v0.71.1)
- **Pictures the game no longer loads** are gone from `assets/`, and the scripts no longer draw them: the Crusader's old
  horse and its charge and cavalry icons, the removed Bulk order relic, three unused UI pieces, the old back and resume
  icons, and an unused chill picture.
- **Working folders are no longer kept in git:** `art/out/` (the art scripts refill it) and `tools/balance/out/` (the
  balance report writes it). Both are in `.gitignore` now.
- **Old art sources removed:** replaced UI pictures (`art/pixellab/ui/old`), drafts (`art/pixellab/drafts`) and old attack
  attempts (`art/pixellab/attacks/old`). Everything is still in the git history.
- **`supabase-cleanup-old-prototypes.sql` removed** (the one-time script for the earlier prototypes' tables).
- The game itself is unchanged. No rules change; the built SQL only lost a comment that pointed to the removed file, so
  there is nothing to run.

## Where to farm, 2x speed in Act 2, milestone screens (Nov 24, v0.71.0)
- **What each place drops, on the level screen.** Each zone shows the item levels its levels drop (Green Meadow 3–15, Deep
  Forest 18–30 ... Ashlands 63–75); each level shows its item level and how many items a win gives (one, plus one per boss:
  "Items: level 24 · 3 on a win"); the Endless button says its items start at item level 75; and the hero choice before a
  level repeats the line for that level. Nothing about the drops changed, only what the game tells you.
- **2x speed unlocks in Act 2** (was Act 3), so the 55-wave levels of Act 2 can be played faster. It works on levels of
  Act 2 or later; 3x is still for Endless.
- **A new act gets its own screen** after the win that opens it, over the result screen: the zone's picture, "Act 2 · Deep
  Forest", the item levels its levels drop, and each thing the act unlocks with its icon and one line on what it does.
  Continue shows the result screen. **Finishing the campaign** (beating 5-5) gets one too: Endless is open in every zone.
- **Epic items** on the result screen come first and big: the icon with a glow, "Epic item!", the name in its colour, and
  every bonus written out. The other items stay small icons as before.
- **A hero's first evolution into a form** shows the form big over the board for a few seconds: its picture over a glow in
  its colour, "Your Hunter evolved", and the form's name. Once per form, remembered on this browser; it does not pause the
  game, and a click hides it.
- No rules or SQL change for now: while UNLOCK_ALL is on, the server opens everything anyway. When it is switched off, the
  rebuilt SQL (`npm run sql`) carries the new act for 2x speed.

## Hero and evolution cards like in a match, whole-number range, Crusader's reach 1 tile (Nov 23, v0.70.1)
- **The hero cards on the Heroes screen and the hero choice before a level** now look exactly like the hero cards in a
  match, only bigger: no gold frame and no picture window. The whole hero stands on the left of the card over a glow in
  their colour, the name in the outlined pixel font with a fading line under it, the attack and ultimate icons underneath.
  A picked hero gets the gold glow of the selected hero in a match.
- **Evolutions look the same way.** On the Evolutions tab, the top of each card (the hero and each form) is such a hero
  card: the form standing on the left over its colour, the name, its damage type, and its attack and ultimate icons; the
  description and the level 30 upgrades are under it. The card is tinted by the form's colour, and the chosen path glows
  gold. The evolution choice during a match shows each form as one of these cards too, with its key in the corner.
- **Range is a whole number** in the hero window, its tooltip and the Heroes screen.
- **The Crusader's spear reaches 1 tile** (was 2) before range bonuses; the thrown spear still reaches 4 tiles.
- Rules changed (engine 39: a match saved before the update cannot be resumed). No SQL change.

## The shop always on screen, a readable hero window, loot as items (Nov 23, v0.70.0)
- **The shop is always on screen**, as a card at the left edge (no more hover tab): "Shop", your gold (with interest), the
  shop's icons, the Relic button, and the relics you own. The map is fitted beside it.
- **Relics** show as small icons, 4 a row; a number on the icon is how many copies you have, and the name, rarities and what
  they do are in the tooltip.
- **Start, Auto and Speed** are a small block beside the hero cards: Start on top, Auto and Speed under it. Gold and the
  Relic button moved to the shop card.
- **Summoned bosses** have 5 times the life (three times a wave boss's) and pay twice the gold (300 + 30 a wave, was 150 + 15).
- **The hero window** (click a hero) has a fixed width, so it no longer jumps as numbers change, and every value has its word:
  Dealt / Kills / Ults, XP and Energy bars, Str / Dex / Int, and one stat per line with its name (the full name and where it
  comes from stay in the tooltip).
- **Attributes and damage are whole numbers**, rounded up (damage 35 (27–44) instead of 34.6 (26.5–43.3)).
- **The items a match drops** show on the result screen as icons, like in the inventory (rarity colour and letter); hover one
  for its name and bonuses.
- **The Heroes screen and the hero choice before a level** use the same cards as the heroes in a match: the gold button frame,
  the hero's colour along the top, the hero in a framed window, and the attack and ultimate icons.
- Rules changed (engine 38: a match saved before the update cannot be resumed). No SQL change.

## Ranger's ring bigger and at an angle, Crusader's reach (Nov 23, v0.69.1)
- **Ricochet ring** is 1.5x bigger: 75 px across from the centre, about 1.9 tiles (Wide ring doubles that).
- Arrows in the ring bounce off at an angle, so each one goes round the ring in a turning star instead of back and forth
  on one line; every pass still runs 12 px from the centre, so the enemy the ring is on keeps getting hit (`RING.miss`).
  Every other arrow turns the other way.
- **Crusader:** his range is 2 tiles (80, was 140), before range bonuses from levels and evolution. *Spear throw* now reaches 4
  tiles, a fixed distance: the spear flies to the toughest enemy within 4 tiles of him, and every enemy within 4 tiles is
  pushed (`SPEAR.reach`).
- Rules changed (engine 37: a match saved before the update cannot be resumed). No SQL change.

## Hunter, Ranger and Crusader reworks (Nov 23, v0.69.0)
- **Hunter:** his ultimate is now *Piercing shot* (the Ranger's old one): a charged arrow through every enemy in a line for 3x.
- **Ranger:** arrows fly straight through every enemy in their way, one hit each, to a little past his range. Ultimate
  *Ricochet ring*: a golden ring on the toughest enemy in range for 2.5 seconds (longer with Duration). While it is up he shoots
  into it; his arrows cannot leave the ring, they bounce off its edge 20% faster each time and keep hitting the enemies inside
  until the ring ends. Second evolution: *Gathering force* (each enemy an arrow goes through makes it 15% stronger for the
  next) or *Wide ring* (twice as big, 4 seconds). They replace Broadheads and Triple shot.
- **Crusader:** on foot, no more horse; he keeps his art (spear and shield) and can still stand on the path. His attack is a
  spear lunge through every enemy in a line as far as his range; the toughest of them takes 20% more for each other enemy hit.
  Ultimate *Spear throw* (instead of Cavalry): a spear flies into the toughest enemy in range, then every enemy in range is
  pushed back 2.5 tiles along the path. The path's corners and the entrance are walls: an enemy that slams into one is stunned
  for the part of the push it missed (up to 1.5 s if it hits at once) and takes damage only for the part it travelled (at
  least 20%); one that hits no wall takes the full 4x. Second evolution: *Long spear* (the lunge reaches 50% further) or
  *Pinned* (a wall slam deals double damage). They replace Return charge and Second wave.
- Path previews: the Ranger's every 5th arrow and the Crusader's every 6th attack are the new attacks.
- New icons for Ricochet ring, Spear throw, the lunge and the Ranger's arrows (`a10` sheet, `build_icons.py`).
- Rules changed (engine 36: a match saved before the update cannot be resumed). No SQL change.

## Energy over time (Nov 23, v0.68.0)
- **The energy bar fills over time while a wave is on**: 2 a second for every hero (50 seconds to an ultimate), whatever its
  attack or cast speed. Attacks give no energy; when the bar is full the ultimate fires on the hero's next attack, as before.
  So an ultimate build stacks energy gain, duration and damage, and attack speed stays a basic-attack stat.
- What gave "energy from attacks" now gives energy gain (% faster): intellect, the Battle focus relic and item bonus, Rally
  ("doubles energy gain"), Overcharge. Gifts of energy stay as they were (Psalm, Soul drain, Overflow, Ancestors' gift).
- The Incantation and the Occult fill at the normal rate (they had a lower one for their fast pulses); "every Nth" path previews
  no longer hand out the energy of the attack they replace.
- The Energy talents: Focus (energy gain) and, instead of Trickle, Linger (+duration); the start node and Second Wind give both.
- Rules changed (engine 35: a match saved before the update cannot be resumed). No SQL change.

## Duration for every ultimate; tooltips with the real numbers (Nov 23, v0.67.0)
- **The Duration stat now lengthens everything an ultimate leaves behind**, with no cap: the Lightning Mage's storm, the spinning
  blade, traps, the barricade, puddles, the poison pool, Enrage, Consecration, Crescendo, Conversion's spirit, Soul drain (the
  same damage a second, for longer), Doom, the demon and the Infernal's burning ground; and what attacks and relics make: thorn
  patches, imps, totems, Hellfire's burning ground, the Poacher's pools, Momentum, the burn stagger and the Frenzy extension
  (`lasting` in `js/engine/effects.js`). Before, it only lengthened buffs, effects on enemies and damage over time. Only
  animations and travel times (a falling blade or meteor) are not durations.
- Ability texts use the hero's actual stats (gear, relics, levels, talents, evolution): an ultimate's damage and seconds, the Shaman's jumps, the Druid's root and the Warlock's Corruption chances. A number that differs from the
  hero's own (level 1, nothing equipped) is yellow. In the match's hero tooltips, the evolve window and a hero's page.
- The marks are in the texts (`{5}`, `{t:6}`, `{s:jumps}`, `{p:rootChance}`); `js/content/live-text.js` fills them in.
- Rules changed (engine 34: a match saved before the update cannot be resumed). No SQL change.

## Act unlocks only from their act on; the keep-playing box is back (Nov 23, v0.66.1)
- What an act unlocks for matches works on that act's levels and later ones (and Endless), never back on an earlier act's:
  evolution paths from Act 2 levels, the shop and 2x speed from Act 3, match effects from Act 4 (also in co-op, by the level
  being played). Crafting is outside matches and stays open once Act 2 is reached (`inMatch` in `js/content/unlocks.js`).
- "Keep playing while choosing" is back in the relic choice (solo), as well as on the Settings screen.
- No rules or SQL changed (engine 33).

## The shop and relics in a card at the left edge; a boss button (Nov 23, v0.66.0)
- No Shop button or window. Hovering the left edge of the match (or tapping its tab) shows a card with the shop and the relics
  you own; it hides again when the mouse leaves.
- The shop is a small "Shop" title and icons with their price: the two ground effects (click one, then its tile; a solo match
  waits until it is placed), the gamble, and a button for each tile you own (its level; click to upgrade). The details are in
  the tooltips; the last gamble's result shows for 5 seconds under the top bar.
- Summoning a boss is its own button at the end of the bottom bar, with what it pays or how many waves until it can come.
- 7 new icons (Pixel Lab, sheet u01). Key G gambles; B is gone. The shop no longer pauses the match.
- No rules or SQL changed (engine 33).

## Less text (Nov 23, v0.65.1)
- Explanations the screens repeated are gone or moved into tooltips: the hero descriptions on the hero cards (on hover now), the
  hints under the Heroes list, the inventory, the talent tree and the evolve window, "No path" lines, the stat breakdowns on a
  hero's page (hover a stat), the notes on Settings (hover a row), "+25% to all its stats" and the ultimate's text on evolve
  cards (hover a card), the relic odds (on the Reroll button) and "Affects" when a relic helps every hero on the map.
- Shorter: gear slots say "9 free", locked acts just "Locked" (what they unlock on hover), the shop's and the vote's notes.
- "Keep playing while choosing" is only on the Settings screen now.
- No rules or SQL changed (engine 33).

## Inventory sorting and pages, a match summary (Nov 23, v0.65.0)
- **Inventory:** sort (best first, newest, item level, rarity, slot) and filter by slot and rarity; 40 items a page with page
  buttons, so all 200 fit; items that came since the last visit say New (remembered on this browser, per account).
- **End of a match:** a summary under the result: each of your heroes with its level, damage, share and kills, then kills,
  bosses, lives left, relics, the legendary, gold left and the match time.
- Tab to move through the heroes was left out: 1, 2 and 3 already select them, and Tab moves between buttons.
- No rules or SQL changed (engine 33).

## Easier to read and to use by keyboard; Settings (Nov 23, v0.64.0)
- **Fixes:** the Heroes screen and a hero's page fit the window (no scrolling); item pictures in the gear slots were pushed down
  and showed only their top edge; a highlighted gear slot turned gold and its text could not be read; "Empty" is readable.
- **Keyboard:** a window over the match (relic, evolution, effect vote, shop, keys, the end) takes the focus, and the controls
  behind it cannot be reached; tooltips close when one opens. The evolution window answers 1, 2, 3 and shows each form.
- **Text:** never below 12 px (at 1280x720 some was 9 px); the talent tree's names are bigger and its nodes brighter; the hero
  panel's close button and the damage meter's button are bigger.
- **Keys window:** H, ? or the ? button in a match lists every key (`js/game/keys.js`).
- **Settings** (kept on this browser, `js/core/prefs.js`): text size (Normal, Large, Larger), fewer effects (no hit and kill
  flashes, nothing pulses; the default when the computer asks for reduced motion), rarity letters on items and relics (C, U, R,
  E; on by default), the game speed and Auto-start a solo match begins with, and "keep playing while choosing".
- No rules or SQL changed (engine 33).

## Everything open for testing (Nov 22, v0.63.1)
- **All levels, Endless and everything the acts unlock are open**, for every player: `UNLOCK_ALL` in `js/content/rules.js` (false, `npm run
  sql` and `supabase-update.sql` put the locks back). Levels opened early say "Open (testing)"; the levels really cleared are kept as
  before, and a level won out of order does not move the player's progress or the leaderboard.
- **SQL changed: run `supabase-update.sql`** (the server checks the locks too). Match rules unchanged (engine 33).

## Legendary relics (Nov 22, v0.63.0)
- **After wave 25 each player chooses one of 4 legendary relics**, for free, once per match: one for each of their heroes on the map and
  the rest (at least one) for everyone. Not on a level's last wave, so 1-1 and 1-2 have none; endless has it. In co-op the match goes on.
- For everyone: Plague, Overload, Perpetual motion, Iron gate, Collector. For one class, in every form: Bladestorm (Warrior), Ricochet
  (Hunter), Arcane echo (Mage), Death mark (Rogue), Overgrowth (Druid), Lasting light (Priest), Soul harvest (Warlock), Day of wrath
  (Paladin), Ancestors' gift (Shaman).
- Added to the proposal where it would have done nothing: Overload also gives +25% crit chance; Lasting light also gives a short damage
  buff on each of the Priest's attacks (the Archangel has no other buffs); Soul harvest strengthens the Occult's Hex.
- 14 icons with an orange rim (Pixel Lab, sheets l01 and l02).
- Rules changed (engine 33: a match saved before the update cannot be resumed). No SQL change.

## Relics and talents that do something (Nov 22, v0.62.0)
- **14 new relics** (Executioner, First blood, Giant slayer, Shatter, Chain reaction, Thunderhead, Momentum, Overflow, Lone wolf,
  Brotherhood, Last stand, Trophy hunter, Fever, Tempo): every offer has at least one; the plain ones stay. They are **item bonuses**
  too, for the wearer. Each is a hero stat (`js/content/effect-stats.js`; `js/engine/procs.js` does them), so anything can give it.
- **Combat talents:** the ten notables got an effect and keep half their numbers: Might splashes, Fire staggers, Sunder turns Corruption
  into lost defenses, Toxins stops healing, Precision rolls crits twice, Cold hits the frozen harder, Lightning's shock jumps, Sorcery casts
  again, Marksmanship gains by distance, Martial lands every 5th hit twice. The tree keeps its shape: no points are refunded.
- Extra hits never cause more extra hits. Momentum, Overflow, Trophy hunter and Fever have ceilings (PROC).
- 14 relic icons (Pixel Lab, sheets r04 and r05).
- Rules changed (engine 32: a match saved before the update cannot be resumed). **SQL changed: run `supabase-update.sql`** (the item
  bonuses the server can roll).

## Endless (Nov 22, v0.61.0)
- **One per zone**, opened by beating 5-5 (`ENDLESS` in `data.js`, `ENDLESS_RULES` in `rules.js`): a button under the zone's levels, and
  in the co-op level list. Each run is on one of the zone's five maps; the same difficulty everywhere.
- **The next step after 5-5:** 4% tougher on wave 1 and 12.5% on wave 55, growing on at that pace; defenses go on past 60% to 99%. A boss
  every 10 waves, the special enemies again every 55.
- **Before wave 1** one of three map effects is chosen; match effects come after waves 10, 20 and 30. In co-op both are votes.
- **3x speed.** A run ends when the lives are gone or the player quits: quitting saves it (in co-op, for the player who leaves).
- **Items:** one per boss defeated (item find from talents adds its share), each at an item level in the bracket of 25 waves
  reached (500 waves: 475 to 500), never below 75. The inventory still holds 200.
- **Leaderboard:** an Endless board, the best wave, for solo and each number of players.
- Where the bot's runs end (21 games each): level 80 with item level 75 gear, wave 58 in the middle; level 100: 61; with item level 150,
  72; with 300, 84. One run reached 416: a Gospel's Conversion kills any enemy that is not a boss, whatever its life.
- Rules changed (engine 31: a match saved before the update cannot be resumed). **SQL changed: run `supabase-update.sql`** (endless
  runs, drops, records and the board).

## Match and map effects, campaign resistances (Nov 22, v0.60.0)
- **Match effects** (from act 4; `js/content/match-effects.js`, engine `js/engine/match-effects.js`): after clearing waves 15, 30 and
  45 (not a level's last wave) choose one of three double-edged effects, or none, for the rest of the match; never the same twice. Ten
  of them. Solo the match waits; in co-op everyone votes for 20 seconds, the most votes win and a tie is drawn by lot.
- **Map effects** (act 5; `js/content/map-effects.js`, engine `js/engine/map-effects.js`): 5-1 Mud, 5-2 Fog, 5-3 Ley lines, 5-4 Storm,
  5-5 Overgrown (the tiles beside the road cannot be used; melee heroes get 50% more range). Shown on the level screen.
- **Campaign resistances:** at most 60%, which a grunt reaches on the last wave of 5-5 (`CAMPAIGN_CAP`, `THREAT_PER_LEVEL`); 99% is kept
  for endless. Crowd control resistance per threat went up so it stays about as strong at 5-5 (CC.perThreat).
- **Enemy health after 1-5** rises 12.5% a level (was 8%), so the game still gets harder: without the 99% walls the bot won every level.
  42 bot games a level: 100% up to 4-3, 88% at 4-5, then with the map effects 100 / 69 / 86 / 86 / 86% on 5-1 to 5-5. Act 1 health is unchanged.
- **Fixed:** the relic list did not refresh when a gamble raised a relic's rarity.
- Rules changed (engine 30: a match saved before the update cannot be resumed). Running `supabase-update.sql` is not needed for this
  version (one line of the unlock list changed).

## The match shop (Nov 22, v0.59.0)
- Unlocked in **act 3**: a Shop button beside Relic (key B). It pauses a solo match, like the relic picker. The data is
  `js/content/shop.js`; the engine side is `js/engine/shop.js`, `tiles.js` and `boss-gimmicks.js`; the window `js/game/shop-ui.js`.
- **Ground effects** (also the tile upgrades): bought for a tile, there for the match, at most 4 per player, 3 levels.
  **Greed:** the kills of the hero on it pay ×2 / 2.5 / 3. **Conduit:** the hero on it takes 50 / 60 / 70% of the damage, attributes,
  crits and penetration of its owner's heroes on the 8 tiles around; they lose it. Range, speed and energy do not move.
- **Gamble:** 150 gold, 50 more each time, 3 times a wave: relics won, lost or raised, a jackpot, or a cursed wave (+30% life,
  double gold).
- **Summon a boss:** during a wave, then 5 waves of waiting; it pays 150 + 15 per wave, and each one is 15% tougher and pays 25%
  more. Five gimmicks (Splitter, Charger, Warded, Thief, Blinker), the next one always shown. 5 lives if it gets through; no
  items and not a kill. Recoloured warlord walks.
- Rules changed (engine 29: a match saved before the update cannot be resumed). The SQL files changed by one line that the server
  does not use yet (the unlock list), so running `supabase-update.sql` is not needed for this version.

## Disenchanting and crafting (Nov 22, v0.58.0)
- Unlocked in **act 2** (`js/content/unlocks.js`); the numbers are `js/content/crafting.js`, the server side `sql/52-crafting.sql`.
- **Disenchant** (Inventory, Items tab): an item becomes 3 of its rarity's material (Scrap, Dust, Essence, Core); one at a time, or
  every unworn item of a rarity. It asks for a second click, and worn items have to come off first.
- **Crafting** (Inventory, Crafting tab): 5 of a material make 1 of the next. 9 of a material plus gold (25 / 75 / 200 / 500) make an
  item: the player picks the rarity, slot and kind (general, melee, projectile, spell, minion); the server rolls its bonuses and
  ranks like a drop's, at the item level of the highest level beaten.
- Drops and crafting use one roll on the server (`roll_item`); the item level rule is generated too (`rule_item_level`).
- **Fixed:** evolution paths were not loaded at login, so they seemed to be lost after a refresh.
- Four material icons (Pixel Lab, `art/pixellab/icons/m01.png`).
- **SQL changed: run `supabase-update.sql`** (a materials column, the crafting functions). Match rules did not change.

## Evolutions at levels 15 and 30 (Nov 22, v0.57.0)
- **Level 15:** the first evolution (a form) is at level 15 (was 10). Form previews grow until level 14 (was 9).
- **Level 30:** a second evolution: an upgrade of either the basic attack or the ultimate, two per form, 54 in all
  (`js/content/upgrades.js`; 500 gold, no stats, the form keeps its art and shows two stars). Each is a new effect. The numbers
  are data; the effect lives with the attack or ultimate it changes (look for `upgradeOf`), or, for bolts and kills, in
  `js/engine/kits/upgrades.js`. Training talents lower both levels.
- The evolution picker, hero cards, tooltips and the hero page show the upgrades. The hero page's Evolutions tab has a new layout
  that fits the window (it used to run off the bottom).
- "The strongest, toughest enemy" (Assassin, Archangel, Inquisitor...) now ranks the special enemies: an Ironhide comes before a
  brute. They used to count as the weakest kind.
- **Enemy health lowered (the game starts gently and gets harder with progress):** a grunt has 28 life on the first wave of 1-1 (was
  68) and 230 on its last (was 426), up to 50 and 4500 on 1-5 (was 124 and 27,226); each level after 1-5 ends 8% tougher than the
  one before (was 12%). Checked with the balance bot at each level's usual player level and gear (42 games a level): the smart
  bot wins every act 1 level, then 100% at 2-1 down to 76% at 5-5; the simple bot 90 / 100 / 86 / 62 / 52% in act 1 and 19% at 2-1.
- Rules changed (engine 28: a match saved before the update cannot be resumed). No SQL changes.

## Line endings (Nov 22, v0.56.1)
- **.gitattributes** keeps every text file on LF line endings on every computer: Git on Windows turned them into CRLF when
  switching branches, which made three SQL tests fail there. No game, rule or SQL changes.

## Acts, special enemies and stun limits (Nov 22, v0.56.0)
- **Acts:** the five zones are the acts. Act 1 goes 15, 25, 35, 45, 55 waves and every level after it has 55. Enemy health per
  level was not retuned: with more waves, 1-5 ends about 7x tougher than before, and so do the levels after it.
- **Unlocks** (`js/content/unlocks.js`): reaching act 2 (beating 1-5) unlocks picking evolution paths before a match; heroes
  still evolve in a match before that. Paths saved earlier are kept, just not used until then. Winning 1-5 (and so on) says
  what it unlocked; the level screen's act tabs show it too.
- **Game speed:** 1x to start with, 2x from act 3. 3x is no longer a talent (Overdrive keeps its hero XP and end-of-match XP) and
  will come with endless mode.
- **Special enemies** (`SPECIALS` in `rules.js`, `ENEMIES` in `enemies.js`, `enemy-abilities.js`): they replace some of their wave.
  **Stunner** (waves 7, 27, 47) stuns the nearest hero for 1.5 s every 6 s; **Ironhide** (13, 43) has high life and defenses at
  normal speed; **Unstoppable** (18, 28, 38) cannot be frozen, rooted or stunned; **Regenerator** (22, 52) heals, faster the more
  life it is missing; **Summoner** (27) calls 3 minions up to 3 times and cannot be hurt while one lives. Minions give no gold or
  XP and are not kills. They use recoloured walks (`art/pixellab/build_enemy_variants.py`).
- **Crowd control limit** (`CC` in `enemies.js`): an enemy can be held (freeze, root, stun) at most 2.5 s in every 5 s, less its
  crowd control resistance, which grows with the wave and the level; bosses start with 30%.
- Rules changed (engine 27: a match saved before the update cannot be resumed). **SQL changed: run `supabase-update.sql`** (waves
  per level, and paths only once unlocked).

## Tests on Node 26 (Nov 22, v0.55.4)
- `npm test` passes on Node 26 as well as Node 22: Node 26's own localStorage printed a warning that two tests counted as a
  drawing error, so tests/setup.mjs removes it. Tests that need a localStorage still set a fake one.
- **.gitignore** keeps node_modules out of the repository. No game, rule or SQL changes.

## Notes for Claude Code (Nov 22, v0.55.3)
- **CLAUDE.md** at the top of the project: what to do on every change (tests, browser check, changelog, version, SQL),
  the rules that are easy to break, the UI and art direction, and the Pixel Lab art pipeline step by step.
- **tools/evo-check.mjs** and **tools/capture-attack.mjs**: the browser checks used for the art (they need Playwright:
  `npm i -D playwright`). The Warrior forms' attack skeletons are kept in art/pixellab/attacks/. No game, rule or SQL changes.

## Warrior evolutions: new attack animation (Nov 22, v0.55.2)
- The Berserker, Commander and Sentinel share one new 4-frame attack: wind-up (sword raised over the head), swing, strike (held), recover. It is kept light on purpose, so it reads at match zoom and doesn't get tiring at x3 or with high attack speed.
- Made like the Warrior's, with Pixel Lab's skeleton animation from each form's still, posed by hand, so the face, armour and cape stay the same in every frame and the feet never move. Drawn on a 256 px frame (the idle stays 160) so the swing has room; the feet line up with the idle's.
- Hand timing: wind-up 0.25 s, swing 0.07 s, strike 0.30 s, recover 0.18 s, squeezed to fit when the hero attacks faster. Since the strike is no longer the last frame, an attack entry can now say which frame is the strike (`strike`), and the slash effect lands on it.
- Sources in art/pixellab/attacks/ (form_0_stance … form_4_recover), built by build_attacks.py; build_evolutions.py now leaves these forms' attack sheets alone. No rule or SQL changes.

## The Warrior's swing, redone from a reference (Nov 19, v0.55.1)
- **Two-handed overhead slash:** both hands raise the sword overhead (blade cocked back over his shoulder) and hold, a steel smear arc sweeps down, and he ends leaning into the cut with the blade down to the ground. Timing: raise 0.34 s, smear 0.06 s, strike 0.45 s.
- **Made with Pixel Lab's skeleton animation:** a skeleton with sword and cape joints, posed frame by frame. The upper body follows a 3-frame sword-slash reference; the legs stay exactly on his idle stance, so he does not drift or shift his feet. The smear is drawn by hand on the middle frame.
- Same 256 px attack frame and hand timing as 0.55.0; the slash effect still lands with the strike. No rule or SQL changes. The previous attempts are kept in art/pixellab/attacks/old/.

## A real swing for the Warrior (Nov 19, v0.55.0)
- **New attack animation:** he raises the sword, holds a coiled wind-up, then cuts down and follows through until the blade nearly touches the ground. Three hand-picked frames on a bigger 256 px canvas so the swing has room (art/pixellab/build_attacks.py, sources in art/pixellab/attacks/; the old sheet is kept in attacks/old/).
- **Hand timing:** an attack can now give each frame its own time on screen (raise 0.08 s, wind-up 0.32 s, strike 0.45 s) instead of one fps. When the hero attacks faster than that, the timing is squeezed to fit, so the strike is never cut off.
- **The slash lands with the blade:** for hand-timed attacks the slash effect waits for the strike frame instead of showing during the wind-up. The hit itself (damage) still happens when the attack starts, as before: no rule or SQL changes.
- The evolutions keep their current attacks for now; they get the same treatment once the Warrior's is settled.

## Longer maces (Nov 19, v0.54.2)
- The Heretic's and Inquisitor's mace handles are longer, so the mace head rests on the ground and they lean on it like a cane. Both forms re-animated (their attacks are 3 frames). No rule or SQL changes.

## Eight evolutions redrawn (Nov 19, v0.54.1)
- **Commander:** one cape, red with white fur only (no second cape, no blue).
- **Sentinel:** the shield is strapped to his arm.
- **Marksman (Ranger):** a new look, a white and gold hooded cloak, gilded armour, a gold bow and a full quiver, so she reads clearly as the upgrade.
- **Naturist (Druid):** grander: antler crown, a cloak of leaves, bark armour and a glowing crystal staff.
- **Infernalist (Warlock):** the staff now burns red like the rest of him.
- **Heretic and Inquisitor (Paladin):** the flails are gone; both carry a round spiked mace on a solid handle.
- **Witch Doctor (Shaman):** a new look: skull-topped staff with green spirit fire, a bone mask and a ragged moss cloak.
- Each was re-animated (idle and attack). Frames that drifted off-model were left out, so the Infernalist, Heretic and Inquisitor have 3-frame attacks. No rule or SQL changes.

## Every evolution has its own animated art (Nov 19)
- All 27 evolved forms are drawn in the heroes' style (art/pixellab/build_evolutions.py, sources in art/pixellab/evolutions). Each is its base hero edited in Pixel Lab: the same face, hair, height and build, with new or upgraded gear, so the evolution reads as the same person, grander.
- Each form has an idle loop and an attack like the base heroes (anim_<form>_idle/attack.png), and a portrait (portrait_<form>.png) used on its hero card in the match. A few attack frames that drifted off-model were left out (frames.txt says which).
- Evolved heroes are drawn taller on the map than base heroes (1.78 tiles instead of 1.6), so the progress is visible. The evolution cards on the hero page show the new art, bigger.
- The Crusader still rides the old horse sprite when mounted (only the rider is new).

## Plain buttons in the Relic button's style (Nov 18)
- Then gold (v0.53.2): plain buttons are amber-gold plates like Play solo and Start, with dark text (a touch softer than Start, which keeps its shine). Unselected tabs are a duller gold, the selected one bright.
- Plain buttons and tabs are no longer wooden: they are smooth enamel plates like the Relic button, in slate blue (lighter on hover, darker when pressed or off). Start, Quit, Relic and "on" keep their colours.

## Every icon in the heroes' style; last web shapes gone (Nov 18)
- All 183 small icons are new (art/pixellab/build_icons.py, from Pixel Lab sheets in art/pixellab/icons): stats, damage types, ailments, HUD and talent icons (icon_*), every attack and ultimate (ability_*, on a dark slot with a bronze rim, gold for ultimates), every relic (relic_*, violet rim) and every item (item_<type>_<rarity>: Common a little duller, Epic with a faint violet glow). Same names as before, so nothing in the code changed for them. The old icons are kept in art/pixellab/ui/old/icons.
- Items fill their inventory slot, with the rarity as a soft glow and a thin line under the item instead of a thick coloured box. Empty gear slots are sunken slots instead of dashed boxes.
- The last rounded corners are gone (inventory cells, item squares, gear slots, relic chips, damage meter bars), and the hero page headings are warm parchment instead of green.

## New logo, menu icons, zone pictures, page banners and motion (Nov 17)
- Logo (art/pixellab/build_logo_icons.py): a Pixel Lab emblem (a shield with an oak leaf and crossed swords) beside the name in the game's pixel font, set in shaded gold over a bronze extrusion.
- Main menu icons: new 32 px Pixel Lab icons (play, lobby, key, helmet, chest, sapling, trophy, gear, door), drawn small and smooth.
- Zone pictures (art/pixellab/build_levels.py, level_1..5.png): a road through each zone with its enemies marching on it, built from the match art and graded per zone (bright meadow, dark forest, violet misty mire, red canyon, ash with an ember glow).
- Page banners: Heroes, Inventory, Leaderboard, Settings and Choose a level open with their title on a strip of game art (the heroes lined up, the camp, or the chosen zone's picture).
- Motion: the menu's campfire flickers and throws sparks (ui_scene_glow.png, ui_scene_embers_0..3.png, laid over the scene with the same fit), a slow shine runs across Start and Play solo, and a ready ultimate's icon breathes. All of it stops under "reduce motion".
- The old pictures are kept in art/pixellab/ui/old.

## UI materials, zone colours, lighter HUD (Nov 17)
- Each kind of box has its own material (art/pixellab/build_ui.py, "UI materials" in index.html), so the screens are no longer all the same wood:
  - ornate wood (gold leaves, brackets): only the main menu panel;
  - plain wood over planks: structure (HUD pieces, lists, talents, the menu's name and gold boxes);
  - stitched leather with brass corners: hero things (the hero window, the hero page, gear pop-ups, inventory);
  - bolted iron: warnings and confirmations (Quit, Paused, the network banner);
  - black slate with a gold hairline: tooltips;
  - a thin bronze card frame: cards that repeat in a grid (heroes, evolutions, levels, relics).
- The palette is warm now (bronze lines, warm greys) instead of the old teal-green. Web-style pieces are gone: attribute pills are sunken slots, the coloured stripe on hero and evolution cards is a soft wash of the hero's colour, the dividers are bronze. XP and energy bars have a shiny fill.
- Zone colours: the five zones (meadow green, forest teal, mire violet, canyon orange, ash red) tint the match HUD's glow and numbers, the overlay titles, the chosen zone tab and the level cards.
- The hero window is tinted at the top in the hero's colour.
- Lighter match HUD: translucent dark wood with no planks, and the hero cards lost their bronze frame (the gold glow shows the selected one).
- Font rule: the pixel font for short labels and numbers (the hero window, the Quit question, HUD labels), the smooth font only for sentences.

## Buttons in the frames' style (Nov 17)
- Every button is a 32 px plate (slice 10): a 2 px bronze rim lit from the top-left, an ink line, a top-lit face, bronze corner caps with rivets, and a dark lip that disappears when pressed.
- Plain buttons and tabs have a dark wooden face with faint grain. Start, Quit, Relic and the "on" state keep their colours as enamel faces (Start with a deeper gold rim, "on" with a bright one).

## Quieter planks (Nov 17)
- Darker still (v0.49.2): the planks and the card shading are near-black wood.
- The plank texture behind panels is much calmer: wide boards (24 px), barely different tones, soft seams, faint grain, one joint per board, no knots. Big panels like the hero window and the evolutions page no longer tire the eye.
- Cards that sit on a plank panel (hero cards, evolution cards, level cards) have a smooth dark-wood gradient instead, so wood is not stacked on wood.

## Plank panels, detailed frames and a new menu scene (Nov 17)
- Panels: a carved wooden frame (lit outer edge, grained wood, a groove, a bronze strip with rivets repeating along the sides, bronze corner brackets, gold leaves) over dark wooden planks (ui_planks*.png, a seamless tile with boards, seams, joints, nails and knots). Light planks for cards, darker ones for tooltips.
- The menu background is rebuilt from the game's own art (art/pixellab/build_scene.py): a forest clearing at night made from the match tileset and trees, a dirt road, and the heroes resting around a campfire by a tent (fire and tent made in Pixel Lab). The old scene is kept in art/pixellab/ui/old.

## UI kit in the heroes' style, first pass (Nov 17)
- New frames for every panel, button, tab, slot, input and bar (art/pixellab/build_ui.py, which writes assets/ui_*.png; the old kit is kept in art/pixellab/ui/old).
- Drawn at 1 screen pixel per art pixel, like the heroes: dark oiled wood with a bronze bead and an ink outline, gold leaf ornaments on the corners of the big panels (cut from a Pixel Lab frame), and bronze-rimmed buttons with a soft top-lit face and a lip.
- The CSS keeps the old layout borders; only the slices changed ("UI kit v2" block at the end of the style sheet).

## No scroll bars; hero window below the Quit question (Nov 17)
- No scroll bars anywhere in the game. Long lists still scroll with the mouse wheel or a swipe.
- The hero window is a little wider (250 px) and grows to fit everything, items included, without scrolling.
- The hero window now starts below the Menu / "Quit this match?" row, so they never overlap.

## Full portraits on the hero cards (Nov 17)
- The portrait is no longer cut or faded on its right side. The whole picture shows, running behind the name and skill icons (staffs and weapons included).

## Portraits blend into the hero cards (Nov 17)
- No frame around the portrait anymore. It fills the card's left side, head to waist, over a soft glow in the hero's colour, and fades into the card on its right and bottom edges.

## Styled hero cards (Nov 17)
- Each card is tinted by its hero's colour (stronger when selected, with a gold outline).
- The portrait sits in a framed window lit from behind in the hero's colour.
- The name is in the pixel font with an outline, the level is a small badge, the price is a coin and the number, and the hotkey is a small keycap. The skill icons sit in bevelled slots.

## Hero cards and action buttons, second pass (Nov 17)
- Hero cards are as tall as the bottom bar. The portrait fills the card's left edge from top to bottom, mirrored where needed so every hero looks right, into the card. Name, level and price sit on top, and the two skill icons (42 px) fill the rest.
- Start wave is now just "Start" ("Start 5s" while Auto counts down). Relic, Start, Auto and Speed are narrower and shorter.
- Fixed: js/core/version.js was emptied by the v0.46.1 build, so the main menu failed to load. It is restored.

## More top-down camera (Nov 17)
- The camera looks down more steeply: TILT 0.8 (was 0.62) and FAR 0.8 (was 0.72) in js/game/camera.js. The field is deeper on screen and the far rows shrink less. Rules are unchanged.

## In-match UI rework (Nov 17)
- A hero is selected by clicking anywhere on its sprite, not only its tile (the front-most hero wins when two overlap). Right-click on the sprite starts moving it.
- The hero panel is compact: icons and short values only (attributes, XP and energy bars, a 3-column stats grid, items). Hover any icon for its name and exact value. New stat icons for every damage type and ailment. A close button sits in its header.
- The Quit popup now sits above the hero panel.
- Relic, Start wave, Auto and Speed buttons are smaller.
- Hero cards are redone: a zoomed portrait (head to waist) on the left, then name, level and price ("150 gold"), with bigger skill icons.

## Auto-start glow (Nov 17)
- The Auto-start button no longer has the spinning wheel: while it is on, a bright green border glows and pulses around it. With the system's reduced-motion setting on (for example Windows with animations turned off) the glow stays, it just does not pulse; before, the wheel simply did not show then. Game version 0.45.1.

## Accessibility and QoL from playtest feedback (Nov 17)
- **Auto-start button:** while it is on, it is green with a small spinning pixel wheel before AUTO and a slow glow; off, it stays red and still (no motion with the system's reduced-motion setting). The tooltip says so.
- **Moving heroes:** no more click-and-hold dragging. Select a hero (click it on the map, click its card, or its number key), then press **M** or **right-click**: the grid and the hero's range show at the pointer; click the new tile to move it there (onto one of your heroes swaps them, as before). Right-click again or **Esc** cancels. Right-clicking one of your heroes selects it and starts moving it in one go. Dragging with any button still pans the map.
- **Nothing picked by default:** a match starts with no hero picked, and placing a hero no longer picks the next one by itself. Pick one with its card at the bottom or its number key (Esc un-picks it).
- **Relic rerolls for gold again:** free rerolls from the Relics talents are used first; after that a reroll costs a quarter of what the relic cost, one quarter more for each gold reroll of the same choice (a 48 gold relic: 12, 24, 36...). The button always shows in the picker with its price, and your gold is shown next to it (`w.rerollCost`, `REROLL_GOLD` in world.js).
- **Corruption only from shadow damage:** that was already the rule in combat; the leaks were relics. Blasphemy now gives corruption chance only to shadow heroes, and it and Dark pact are only offered with the Warlock (they were offered to the Paladin, who deals no shadow damage).
- **Choosing heroes:** the screen's title is just "Pick your 3 heroes" (the long explanation is gone).
- Engine version 26 (the reroll rule and the relic pool changed). Game version 0.45.0.

## Each caster has its own shot (Nov 17)
- The four casters no longer fire the same orb in different colours. New Pixel Lab art in the heroes' style (flat colour areas, a few sharp accents, made large and drawn small), each animated: the **Mage** fires a violet crystal shard with trailing sparkles (`proj_shard`), the **Priest** a golden diamond of light with a halo ring and a beam tail (`proj_lightbolt`), the **Warlock** a ragged shadow flame with a tiny skull at its head (`proj_skullflame`), the **Druid** a whirling leaf with little leaves trailing (`proj_leaf`). The Ranger's arrow and the Shaman's chain lightning are unchanged.
- Matching hits: the shard shatters into crystals, the light bursts into a golden star of rays, the flame puffs into shadow smoke with tendrils, the leaf scatters into leaves (`fx_impact_*`, replaced). Every impact now fades out over its last 40%.
- FX entries can carry `k` (a shot's size) and `m` (a size multiplier for impacts). The orbs stay as a fallback while the new sheets load. Only the drawing changed. Game version 0.44.0.

## No hard border around the field (Nov 17)
- The map's grass no longer stops at a straight line: it fades into the darker forest floor over about two and a half tiles past the map's edge, along a wobbly line, broken up block by block (4 px blocks, kept or dropped at random by how far along the fade they are), so it reads as grass thinning out rather than a rectangle (`grassFade` in render.js).
- The outline of the buildable area (dark shadow and light line) is drawn only while a hero is being placed or moved, together with the grid. Hovering outside the map still shows the red cross. Game version 0.43.0.

## Forest that thickens away from the map (Nov 17)
- The scenery around the map now follows the distance from it (`placeForest` in render.js): thick forest far out (up to two trees a tile), thinning toward the map, where bushes, rocks, flowers and mushrooms take over and the first rows are open. Trees vary a little in size.
- A handful of small things now sit on the field itself (flowers, mushrooms, the odd stone or little bush, about one tile in twenty, never on or beside the road), so the map doesn't look cut out of the land. They are only pictures: heroes can still stand on those tiles, and they are drawn under the units. Seeded, so each map always looks the same. Game version 0.42.0.

## Grid only while placing (Nov 17)
- The map's tile grid is drawn only while a hero is being placed (a hero card picked) or moved; the rest of the time the ground is clean. A little stronger when it shows. Game version 0.41.1.

## New, calmer tileset with more variety (Nov 17)
- The grass-and-road tileset is remade in Pixel Lab with a fixed calm palette (the muted greens and browns from the retune, plus a few accent colours): flatter grass with fewer tufts, smooth packed dirt with a few pebbles, the same soil bank along the road.
- More variety: six all-grass variants (white and yellow wildflowers, grey stones, a darker clover patch, plain grass, red and purple flowers, fallen leaves and a twig) and three road variants (a damp patch, faint cart ruts, a flat stone with sprouts), inpainted into the plain tiles with their edges kept so they join everything. On the map they are picked freely (plain tiles most of the time); in the forest they repeat every 4 tiles, as the board view needs.
- `calm()` is gentler now, since the new tiles are already muted. The previous tiles are kept in art/pixellab/terrain/v1. Only the drawing changed. Game version 0.41.0.

## Calmer ground (Nov 17)
- The grass and road are toned down so the units stand out on them: less saturation, and most of the contrast of the grass tufts and the road's speckles and streaks taken out (`calm()` in art/pixellab/build_terrain.py, before the meadow/forest colouring). The dark bank soil along the road is left as it was. Only the drawing changed. Game version 0.40.1.

## Enemies and scenery redrawn closer to the heroes' look (Nov 17)
- The style rule from now on: like the heroes, art is dense but drawn small, with most areas flat (one or two shades) and the detail carried by a few sharp marks, so the eye fills in the rest. No all-over rendered texture or soft gradients.
- New enemy art in that style, with new 8-frame walks: a **female goblin** (dagger, buckler, tied-back hair), a **female orc** (axe, round shield, long braid), a leaner **troll** (spiked club, plank shield) and a less cluttered **orc warlord** (cleaver, skull tower shield, horned helm, red cape). Made with the Paladin as the style reference and a 28-colour cap. ENEMY_ANIM foot points and heights updated.
- New scenery in the same style (oak, pine, bush, rock, wildflowers, mushrooms): big flat clumps with sparse sharp highlights instead of fine leaf texture.
- The first versions are kept in art/pixellab/drafts/v1 and art/pixellab/terrain/v1. Only the drawing changed. Game version 0.40.0.

## New terrain in the Pixel Lab style (Nov 16)
- The ground is redrawn in the heroes' style, keeping the old layout: green grass on the map, a dirt road sunk a little below it, and a dark forest floor around it with trees, bushes, rocks, flowers and mushrooms.
- The grass and road are a Pixel Lab Wang tileset (64 px tiles, the grass raised over the road by a low bank of soil and roots, drawn into the tiles). Tiles are placed on a grid shifted by half a tile: each tile's corners are the centres of four cells, grass unless the cell is road, so the road runs through the middle of its cells with smooth, rounded bends. The all-grass and all-road tiles have extra variants (inpainted middles, edges kept) so the ground repeats less.
- The forest floor is the same set, darkened and cooled; the map's grass is drawn over it, clipped to the map, so the road crosses from forest to map without a seam. The grass is warmed a little toward the old olive green.
- New scenery: an oak, a pine, a bush, a mossy rock, wildflowers and red mushrooms (deco2_*), taller trees than before.
- Built by `python3 art/pixellab/build_terrain.py` from art/pixellab/terrain/ into assets/terrain.png + terrain.json (`terrain()` in sprites.js, `paintTerrain` in render.js). The old tile sheet (art/tiles.py) is still the fallback if the new one can't load. Only the drawing changed. Game version 0.39.0.

## Enemies in the new style: goblins, orcs, trolls (Nov 16)
- Every enemy has new Pixel Lab art in the heroes' style, with an 8-frame walk: the runner is a **goblin** (dagger and buckler), the grunt an **orc** (axe and round shield), the brute a **troll** (spiked club and plank shield) and the boss an **orc warlord** (cleaver, skull tower shield, horned helm, red cape).
- They face the way they walk: the art faces left and is mirrored while an enemy walks right. The walk steps with the distance walked, so fast goblins patter and the boss stomps.
- Sizes (`ENEMY_ANIM` in js/game/sprites.js, drawn with `drawEnemyArt`): goblin 1.05 tiles tall, orc 1.4, troll 1.65, warlord 1.85 (heroes are 1.6). Health bars, ground shadows, impact heights and the Gospel Priest's converted spirit follow the new art. The old 64 px sprites stay as a fallback while the sheets load.
- Sources in art/pixellab/ (anim_goblin_walk, anim_orc_walk, anim_troll_walk, anim_warlord_walk; the base designs are in drafts/). Only the drawing changed. Game version 0.38.0.

## Melee slash back to the old arc (Nov 16)
- The sword/hammer/dagger swing is the old crescent again: thrown out from the hero toward the target, lying on the ground, with the thin arc in the hero's colour. Its art is new, made with Pixel Lab's VFX tool (`fx_slash2`, 13 frames: a clean steel-white crescent with a few sparks trailing it), sized so it stops at the swing's reach. The old `fx_slash` stays as a fallback. Only the drawing changed. Game version 0.37.1.

## Attack effects in the new style (Nov 16)
- **New effect art** made with Pixel Lab's effect workbench (saved in `art/pixellab/`, copied to `assets/` by `art/build.py`): animated orbs for the Mage (arcane violet), Priest (holy gold), Warlock (shadow purple) and Druid (nature green), a new arrow for the Hunter, a sword swing crescent for melee heroes, and impacts: an arcane, holy, shadow and nature burst, a physical hit star, a lightning crackle and a critical-hit burst.
- **Where they play:** each bolt plays its impact on the enemy's body when it lands; melee swings show the new crescent (a little longer than the hit itself, so it reads); critical hits burst with hot streaks; kills flash a hit star; the Shaman's chain lightning is drawn as a flickering jagged bolt with a crackle on every enemy it strikes. Sheets, frame sizes and anchors are in `FX` (`js/game/render.js`).
- Evolved forms' projectiles (fire, ice, sparks, toxic, flasks, daggers...) and zone effects keep their old art for now. Only the drawing changed. Game version 0.37.0.

## Shots leave the staff, bow or hand (Nov 16)
- **Bolts, arrows and seeds now leave the hero where its attack art holds them** (the Hunter's bow, the tip of the Mage's, Druid's and Priest's staff, the Warlock's reaching hand), and arrive at the middle of the enemy's body, no longer flying from the hero's feet to the enemy's feet. Each animated hero has a `muzzle` point in `HERO_ANIM` (`js/game/sprites.js`), measured on its first attack frame and mirrored with the art; heroes without the new art shoot from their chest.
- **The Shaman's chain lightning** starts at the head of his totem staff and jumps between the enemies' bodies.
- Only the drawing changed (`shotFrom`, `projView` in `js/game/render.js`): the engine still flies shots between the same ground points, so hits and timing are unchanged. Game version 0.36.1.

## Paladin and Shaman attacks remade (Nov 16)
- **Paladin:** a new 4-frame attack made from her standing pose: she winds the hammer back, swings it over her head and smashes it down to her left (a few sparks fly on impact), then steadies it. The hammer stays rigid, its handle at 90 degrees to the head, in every frame.
- **Shaman:** a new 4-frame cast made from his standing pose (facing left): he levels the whole totem staff toward the target with both hands in front of his body, the bird head flashing blue, and holds it. Game version 0.36.0.

## Paladin and Shaman attack fixes, take two (Nov 16)
- **Paladin:** her smash pose is redrawn so the hammer is built right: the handle meets the hammer head at 90 degrees, with the head standing on its striking face.
- **Shaman:** his cast pose is redrawn so the arm holding the staff comes from his near shoulder in front of his body (it used to pass behind his head), with the open hand reaching forward. The cast holds that pose. Game version 0.35.3.

## Paladin and Shaman attack fixes (Nov 16)
- **Paladin:** the hammer no longer bends while she smashes. The in-between frames that stretched its handle are replaced by her smash pose, so the hammer keeps its shape (raised, then smashed down and held).
- **Shaman:** his free hand no longer slips behind his body at the end of his cast; the frame that did it is gone and the cast ends on the frame where both hands are clear. Game version 0.35.2.

## The Shaman looks left (Nov 15)
- The Shaman's art is mirrored so he looks to the left like the other heroes (same design; his staff is now in the other hand), and his cast was redrawn from the mirrored pose. Game version 0.35.1.

## The Shaman in the new style: every hero done (Nov 15)
- **The Shaman is now a storm shaman in the 128 px style** (made with Pixel Lab, see Art): a black topknot with beaded braids, blue lightning-stripe markings, a grey wolf-pelt mantle, a leather and teal kilt, fur-trimmed boots and a carved totem staff topped with a winged bird head holding a blue storm stone. On the map he plays a 4-frame idle loop and, on every chain lightning, a 4-frame cast (totem staff thrust toward the target with the other hand raised as the lightning leaves, then lowered, 0.4 s), facing his target. His portrait shows in the menus.
- The `chain` behavior now tells the screen when it fires (`g.fx.shot`, like the `bolt` behavior), so the Shaman's attack animation plays with every chain. The rules are unchanged.
- **All nine base heroes now use the 128 px style.** Evolved forms keep their old sprites for now. Game version 0.35.0.

## The Paladin in the new style (Nov 15)
- **The Paladin is now a short-haired paladin in the 128 px style** (made with Pixel Lab, see Art): polished silver plate with gold trim, a white tabard with a gold sun, a royal-blue half-cape, armoured high-heeled boots and a heavy war hammer. On the map she plays a 4-frame idle loop and, on every swing, a quick 4-frame overhead smash toward her target (hammer raised above her head, brought down to the ground in front of her, then lifted, 0.33 s). Her portrait shows in the menus; her evolved forms keep their old sprites for now. Game version 0.34.0.

## The Warlock in the new style (Nov 15)
- **The Warlock is now a hooded warlock in the 128 px style** (made with Pixel Lab, see Art): pale skin, long black hair, a horned hood, a charcoal coat with crimson lining and silver trim, a spiked shoulder mantle, a chained grimoire at his hip and a twisted black staff with a crescent holding a violet crystal. On the map he plays a 4-frame idle loop and, on every shot, a 4-frame cast (crescent staff raised and the clawed hand reaching toward the target as the shadow bolt leaves, then lowered, 0.4 s), facing his target. His portrait shows in the menus; his evolved forms keep their old sprites for now. Game version 0.33.0.

## The Priest in the new style (Nov 15)
- **The Priest is now a petite blonde priestess in the 128 px style** (made with Pixel Lab, see Art): a white and cream dress with gold trim, a short capelet, long gloves, white high heels that bring her to almost the others' height (a few pixels shorter), and a gold staff topped with a sun disc. She is drawn at the same pixel scale as the other heroes, so she stays a little shorter in the game too. On the map she plays a 4-frame idle loop and, on every shot, a 4-frame cast (staff raised toward the target with the other hand open as the holy bolt leaves, 0.4 s), facing her target. Her portrait shows in the menus; her evolved forms keep their old sprites for now. Game version 0.32.0.

## The Druid in the new style (Nov 15)
- **The Druid is now a forest druid in the 128 px style** (made with Pixel Lab, see Art): auburn hair with braids, a headband with small branch antlers, a mantle of leaves over a moss-green tunic, and a gnarled staff wrapped around an amber stone. On the map he plays a 4-frame idle loop and, on every shot, a 4-frame cast (staff raised toward the target and the other hand thrown forward as the seed leaves, then lowered, 0.4 s), facing his target. His portrait shows in the menus; his evolved forms keep their old sprites for now. Game version 0.31.0.

## The Rogue in the new style (Nov 15)
- **The Rogue is now a pale assassin with long black hair and blunt bangs in the 128 px style** (made with Pixel Lab, see Art): dark leather, a teal sash and a curved dagger in each hand. On the map she plays a 4-frame idle loop and, on every strike, a quick 4-frame slash toward her target (slash, blade raised, slash again, 0.33 s); her two strikes 0.15 s apart restart it, so they read as two quick slashes. Her portrait shows in the menus; her evolved forms keep their old sprites for now. Game version 0.30.0.

## The Mage in the new style (Nov 15)
- **The Mage is now a silver-haired battle mage in the 128 px style** (made with Pixel Lab, see Art): a long navy and violet coat with gold trim and a tall staff topped with a cyan crystal. On the map he plays a 4-frame idle loop and, on every cast, a 4-frame attack (staff thrust toward the target as the bolt leaves, then brought back, 0.4 s), facing his target. His portrait shows in the menus. His evolved forms (Fire, Cold and Lightning Mage) keep their old sprites for now. Game version 0.29.0.

## The Hunter in the new style (Nov 15)
- **The Hunter is now a red-haired archer in the 128 px style** (made with Pixel Lab, see Art): leather armor, a green cloak and a longbow. On the map she plays a 4-frame idle loop and, on every shot, a 4-frame bow attack (held at full draw as the arrow leaves, then lowered, 0.4 s), facing her target. Her portrait shows in the menus. Her evolved forms keep their old sprites for now.
- Ranged heroes now tell the screen when they shoot (`g.fx.shot` in the `bolt` behavior, like `fx.slash` for melee swings), so their attack animation plays with every shot. The rules are unchanged. Game version 0.28.0.

## Zoom keeps the camera angle (Nov 15)
- Zooming used to slide the whole picture around the pointer, which moved the horizon and changed the angle the board was seen from depending on where you zoomed. Now the picture is pinned to the screen (at the middle of the map's near edge, where Fit puts it) and zooming moves the camera over the board instead, so the same spot stays under the pointer and the view always has the same angle. Resizing the window keeps your zoom and place. Game version 0.27.0.

## Camera and quality of life (Nov 15)
- **The camera travels over the board:** dragging the map (or the arrow keys) moves the camera across and into the board at the same height, as a real camera would: going forward brings the far side closer and bigger. It used to slide the picture up and down. Fit returns to the start. (`cam.ox`, `cam.oy` in `js/game/camera.js`, limited so the board stays in view.)
- **The land goes on:** more land is painted around the map (12 tiles to the sides, 16 behind, 8 in front), and past it the forest carries on to the horizon, so the world never ends on screen. The board is drawn for the camera's view and redrawn only when the camera moves.
- **Hovering a hero** lights it up with a gold glow around its figure (as in WoW); while you carry a hero, the one it would swap with glows blue.
- **After a move** a hero rests for a second before attacking again; it now pulses, see-through, until it is ready.
- **Moving a hero onto another of your heroes swaps the two** (both rest for a second). While you carry it, the hero under the pointer glows blue and is shown faded where it would go. In co-op you cannot swap with an ally's hero.
- Engine version 25 (moving onto your own hero now swaps), game version 0.26.0.

## True perspective (Nov 15)
- **The board is seen through a perspective camera:** its far side is smaller and narrower than its near side, and grid lines run toward the far side like on a real table (`project()` in `js/game/camera.js`: a pinhole camera, so straight lines stay straight; `FAR` sets how much smaller the far side is). The painted board is warped into that view once per map; every hero, enemy, ring and effect is drawn with the perspective of the point it stands on (`at()` in `js/game/sprites.js`), and clicks are mapped back through the same camera, so they still land on the right tile.
- **Standing scenery:** the trees, bushes, rocks and flowers around the board stand upright with shadows instead of being painted flat into the ground; no tall tree stands right in front of the board.
- **The Warrior's feet are no longer cut off:** the animation frames from Pixel Lab had lost the bottom rows of the figure; they are restored from the original art (`art/pixellab/`).
- The camera starts a bit closer (`FIT_CLOSER` 1.12). The soil edge under the board's near side is gone. Game version 0.25.0.

## More depth on the board (Nov 14)
- Every hero and enemy casts a soft shadow; units further back are drawn a little smaller (perspective); the back of the board fades into a cool haze; the road lies lower than the grass, with a bank of dark soil along its far edge (worked out from the painted road); the camera is tilted a bit more (`TILT` 0.62). Heroes and enemies stand with their feet on their spot. Game version 0.24.0.

## 2.5D board, bigger tiles (Nov 13)
- **Maps are 12 × 8 tiles** (were 16 × 10); each level has a new preset path from `npm run maps` (10 turns on the first levels down to 4 on the last, every level's map different). The tiles are the same size in the game's world, so ranges, speeds and stats are unchanged, but the map is smaller, so the camera shows every tile, hero and enemy bigger. Paths are shorter (about 25–34 tiles, were 34–45), so enemies reach the gate sooner: the levels are harder until they are rebalanced.
- **Tilted 2.5D view** with upright characters, drawn front to back (see Controls). The camera starts a little closer than an exact fit. The Warrior is drawn 1.6 tiles tall.
- Engine version 24 (the maps changed: replays and saved runs from before do not carry over), game version 0.23.0.

## New art style (Nov 13)
- **The Warrior in the 128 px style** (made with Pixel Lab, see Art): a knight in steel and gold with a red cape. On the map he plays a 4-frame idle loop and a quick 4-frame overhead chop (sword raised above his head, then brought down in front of him, 0.33 s) every time he attacks, faces his target and stands a little taller than the old sprites. His portrait shows on the Heroes page and when choosing heroes for a level. His evolved forms and the other heroes keep their old sprites for now. Game version 0.22.0.

## Polish (Nov 13)
- **Relic offers follow the heroes on the map** (with none placed yet: the lineup). A form takes priority: an evolved hero, or one with a path, counts only as its form; a basic hero with no path as itself and every form it could become. So with only a Warrior placed you never see spell relics, even with a Mage in the lineup (`relicFits` in `js/engine/commands.js`).
- **Relic picker:** no Reroll button without rerolls, no gold line, a big icon above each name, cards in their rarity's colour.
- **Hero panel** reworked (see Heroes): tally under the name, energy under XP, no ultimate text, stats one line each with icons and their bonuses on hover, items as icons with their stats on hover; item bonuses add up as one "Items" line, like talents.
- **Choosing heroes for a level** looks like the Heroes page (picture, gear, path) in compact cards that fit the screen; "Gear & path" on a card opens that hero's page, and Back returns to the choice with your picks kept. The level cards no longer repeat the zone's name.
- **Hero page gear (0.21.0):** the gear slots are compact lines; click one to choose from the items that fit, hover for stats. The whole page fits the window without scrolling.
- Wording: "+x% damage (all heroes)" is now "+x% damage"; item bonuses show their rank as "(rank x)".
- New icons for kills and ultimates (`python3 art/icons.py`). Engine version 23 (the relic pool changed), game version 0.20.0.

## Changes from the design notes (Nov 12)
- **Crusader:** rides along the path to the **last enemy in range** (the one furthest from the gate), trampling everyone on the way, then back to his post; either way along the path, at most 6 tiles (`CHARGE`).
- **Earthcaller nerfed:** Fissure's mini stun 0.15 s (was 0.25), and it casts slower (cooldown 1.15 s, was the Shaman's 0.9).
- **Knockbacks 50% stronger:** Crusader trample 0.75 tiles (was 0.5), Cavalry and the Infernal meteor 1.5 (was 1), Tectonic shift 2.25 (was 1.5), the Sentinel path's push 0.12-0.3 (was 0.08-0.2); an enemy can be pushed back up to 3 tiles a wave (was 2), a boss 35% of a push (was 25%) (`KNOCKBACK` in `js/engine/enemies.js`).
- **Zones, preset maps and item levels** (see Levels and zones, and Items). Run **supabase-update.sql**: the database now allows 25 levels and keeps each item's level.
- The balance tools still cover Green Meadow (the tuned zone) only. Engine version 22, game version 0.19.0.

## Gold in a match (Nov 11, evening)
- A match starts with **150 gold** (Wealth talents add to it), **placing a hero costs 150**, and **every evolution costs 500** (Gate talents still make it cheaper). So you place one hero at the start and buy the others as gold comes in. `START_GOLD`, `HERO_COST` and `EVOLVE_COST` in `data.js`.
- The bot buys its heroes the same way: the first at the start, the next ones as soon as it has the gold, before relics and evolutions.
- Tests place heroes for free so they can set up a board in one go (`PAY_FOR_HEROES.on = false` in `tests/setup.mjs`); the tests about paying turn it back on.
- **Levels retuned for it:** paying for heroes and evolutions left the weakest teams clearing levels 1 and 2 almost never (0–3%) and levels 3–5 about 40%. Enemy health is now 3.4 / 4 / 4.95 / 5.65 / 6.2 (was 5.2 / 5.2 / 5.35 / 6.1 / 6.55), so the weakest tenth of teams clears each level about 55–60% of the time again.
- Engine version 21 (old saved runs cannot be resumed), game version 0.18.0.

## Changes from the design notes (Nov 11)
- **Relic offers fit the match:** a relic is offered only if it does something for one of the heroes brought into the match, as they can play in it: the basic hero, and its chosen path's form (with no path chosen, any of its forms). A Berserker-path Warrior never sees spell, projectile or minion relics; with no path, the Commander's thrown sword still makes projectile relics count. Economy and gate relics (gold, interest, lives, relic luck) help every team and are always in the pool. `relicFits` in `js/engine/commands.js`.
- **Bulk order removed** (the relic that made evolutions cheaper). The Gate talents still lower evolution costs.
- **Totemist path:** a Shaman on the Totemist path keeps one totem at a time and now cycles Flame, Frost, Storm as each expires (it used to plant Flame every time). The Totemist himself also takes the missing kinds in turn after the last one he planted.
- Already in the game: an ultimate that buffs its caster is not cast again until that buff runs out.
- **Easier as a result:** every relic a team buys now helps, so the weakest tenth of teams clears a level about 50–65% of the time instead of about 40%. Kept on purpose; the level health stays as tuned in the balance pass below.
- Engine version 20 (the relic pool changed), game version 0.17.0.

## Balance pass (Nov 11)
- **Weak forms buffed** toward the middle of the pack, by damage output split evenly between damage per hit and attack (or cast) speed (`FORM_TUNING` in `data.js`; 1.44 = 20% more damage and 20% faster): Ranger, Hunter and Crusader 1.6 (the cap), Sentinel 1.5, Boomerang 1.4, Toxicologist 1.35; the supports Witch Doctor 1.25, Inquisitor 1.2, Gospel 1.1, Commander and Archangel 1.05; the Occult's Hex makes enemies take 25% more damage (was 20%). No form was made weaker. Found by playing every team many times with the balance tools.
- **Levels retuned** to the progression curve (see Levels): levels 1 and 2 were cleared by every team, and levels 4 and 5 were much harder at their stage than level 3. Enemy health is now 5.2 / 5.2 / 5.35 / 6.1 / 6.55 (was 1 / 1.2 / 1.5 / 2 / 2.5), growing 14% / 11.8% / 10.5% / 10.3% / 10.5% a wave (was 14% to 18%). Level 1 is now a real fight for a new account.
- **Engine version 19**: replays saved before this pass do not play back the same.
- **Bug fixed**: the Earthcaller's crack could reach past the end of the path when the leading enemy was at the gate, and the game crashed.

## Hero taxonomy, evolution paths and previews
Design: the "Hero taxonomy and evolution paths" section of the design doc.
- **Axes (tags).** Every hero is sorted by **delivery** (melee, projectile, trap, aura, area), **damage type** (physical, arcane, fire, cold, lightning, toxic, holy, shadow) and **source** (attack, spell, minion; totems are minions), plus its attribute. A hero is classified by its main attack, never its ultimate. A form adds tags and never loses its base hero's delivery or source, but a new damage type replaces the old one's tag (a Fire Mage is not arcane). The bolt casters (Mage, Priest, Warlock, Shaman, Druid) are projectile heroes, so projectile bonuses help them; the Commander is melee + projectile. The Mage's damage type, once called "spell", is now **arcane**; "spell" is only a source.
- **Gear that does not fit.** An item bonus whose tags the wearer lacks (as it will play, its path's tags included) counts as its general version at 80% (`FALLBACK` in items.js): damage for one kind of hero becomes damage, a speed becomes the speed the hero uses, minion crits become crits, Wide swing and Split bolt a little range. Without a path the hero's base tags decide, so plan with a path to specialise.
- **Evolution paths.** On a hero's Evolutions tab the player can choose its path (or none); it is saved on the account (`profiles.paths`, `save_paths`) and free to change between matches. A hero with a path evolves only into that form (the Evolve picker shows just that one; the `evolve` command refuses another). A hero without one chooses in the match, as before. Paths travel in the match setup, the command log and co-op (the lobby shows them).
- **Previews** (`js/content/previews.js`, `js/engine/preview.js`): a hero with a path shows a piece of its form from level 1, growing until level 9, and carries the form's tags from the start. It never changes the ultimate. Four shared patterns: *every Nth attack* is the form's own attack (an "echo" of the hero runs the form's behavior at 75% of the form's damage; the base attack slows by N/(N-1) so the hero is not simply stronger, and the echo's attack still fills the energy bar); *conversion* of part of the damage to the form's element with its ailment chance; a weaker permanent *companion* (pup, one imp, one totem) or a smaller *aura*, paid for with 20% of the hero's own damage; and small *effects* (the Sentinel's push, the Inquisitor's Verdict stacks, the Gospel's energy, the Crusader's horse). The echo's hits are credited to the hero; it never has energy of its own. On the map a path shows as a ring in the form's colour under the hero, brighter as it grows; echoes draw like the form (a smaller wolf, a ghost rider, the aura ring).
- **Balance (bot, level-10 player, solo, level 2):** a path makes most heroes a little steadier before level 10, most of all the casters with a companion or aura (Druid, Priest, Warlock); attack heroes barely change. Lineups of three still win levels 1 and 2 every time. Tune a preview in previews.js; `npm run balance -- --paths on --form animalic,...` plays with paths.

## The newer heroes
Each has a kit in `js/engine/kits/` and evolves at level 10 for 500 gold, like the others. Every form gives +25% to all the base hero's stats.
- **Priest** (spell, intellect, Holy): *Smite*, bolts of light. Ultimate *Blessing*: heroes within her range (her too) deal +30% damage for 5 s.
  - **Incantation:** no attack. A holy **aura** (radius = her range) pulses on every enemy inside, and heroes inside get *Hymn* (+15% attack and cast speed). Ultimate *Crescendo*: for 5 s the aura is twice as wide and deals triple damage.
  - **Archangel:** a lance of light that pierces every enemy in a line. *Wings:* she can be **moved onto a path tile** (enemies walk under her). Ultimate *Judgement*: a giant blade falls on the toughest enemy in range for 8x; a non-boss left under 25% life dies.
  - **Gospel:** each Psalm gives +3 energy to every hero within 100 px. *Sanctuary:* once a wave, the first enemy (not a boss) to reach the gate is turned back to the entrance. Ultimate *Conversion*: the toughest non-boss in range leaves the fight (it counts as defeated) and its spirit walks back down the path for 6 s, striking every enemy it meets.
- **Warlock** (spell, intellect, Shadow): shadow bolts with a 50% chance to **Corrupt**. Ultimate *Soul drain*: drains the toughest enemy in range for 5x over 2 s; if it dies, heroes within 150 px gain 20 energy.
  - **Occult:** no attack and **no damage**. A shadow aura **Hexes** every enemy inside (+20% damage taken from everything, 15% slower). Ultimate *Doom*: for 4 s Hexed enemies take +50% more, and any that die explode for 10% of their life as shadow damage to the enemies around them.
  - **Summoner:** each cast summons an **imp** (up to 3, 10 s each) that hovers by the enemies and throws small bolts; imps use the minion stats. Ultimate *Demon gate*: a Greater Demon fights for 8 s, cleaving everything around it. Summons are spectral blue so they never look like the (red and purple) enemy demons.
  - **Infernalist:** *Hellfire*, a fireball lobbed where the target will be: it bursts and leaves burning ground for 2 s. It aims at enemies that are not in its burning ground yet, so the ground spreads instead of piling up. Always burns, and a burn **jumps** to the nearest enemy when the burning one dies. Ultimate *Infernal*: a meteor crashes into the biggest group (6x a hit) and knocks every enemy it hits back a tile.
- **Paladin** (melee, strength): a heavy hammer, 30% of its damage **converted** to Holy. Ultimate *Consecration*: the ground around him burns holy for 5 s.
  - **Heretic:** a burning shadow flail (half fire, always burns), 3% stronger for every life lost this run (**blood price**). Ultimate *Heresy*: every hero on the map deals +50% damage for 8 s, or **+100%** if he can pay 1 life for it. Ultimates fire by themselves, so the price is capped: at most 3 lives a match per Heretic, and never at 5 lives or fewer. In co-op the lives are everyone's.
  - **Inquisitor:** a long chain flail at the toughest enemy in range; each hit adds a stack of **Verdict** (+5% damage taken from everything, up to 10, for 5 s). Ultimate *Purge*: every enemy in range loses 30 points of armor and of every resistance alike for 6 s; a non-boss under 15% life dies.
  - **Crusader:** **mounted**. His attack is a charge: he rides from his post onto the nearest stretch of path within his range, gallops 3 tiles down it toward the oncoming enemies, trampling each one he passes once and **knocking it back** half a tile, then rides back. Ultimate *Cavalry*: three phantom riders gallop the whole path from the gate to the entrance, hitting every enemy once (2x) and pushing it back a tile.
- **Shaman** (spell, strength, Lightning): chain lightning that jumps to 2 more enemies (10% shock). Ultimate *Ancestral call*: heroes within his range attack and cast 25% faster for 6 s.
  - **Witch Doctor:** fast poison darts (always poison) at the enemy furthest along that is not linked yet (if every enemy in range is linked, the first); each **Voodoo-links** its target with up to 2 enemies near it for 4 s: 30% of the damage any of them takes goes to the others. Ultimate *Plague of locusts*: a swarm flies the whole path, from the gate back to the entrance, poisoning everything it passes.
  - **Totemist:** each cast plants a missing **totem** on a free grass tile near him (next to the path first; up to 3, one of each kind, 12 s each; a standing totem is never replaced): Flame (fire bolts that burn), Frost (slows and chills everything near it) and Storm (lightning at 3 enemies). Totems take up their tile (no hero can be placed there while one stands) and fight with his minion stats. Ultimate *Totem surge*: every totem stands its full time again and pulses 3 times, 0.35 s apart, for 4x a hit around itself.
  - **Earthcaller:** *Fissure*, the path cracks for 2 tiles behind the leading enemy in range, hitting everyone on that stretch and **stunning** them for 0.25 s. Ultimate *Tectonic shift*: every enemy on the map takes 2x and is pushed back 1.5 tiles.
- **Shared mechanics:** auras (`aura.js`: pulses are hits, with flat added damage at 50% per pulse; energy only from pulses that touch an enemy), curses (`EFFECTS` in `effects.js`: Hex, Doom, Verdict, Purged, Voodoo link, Stunned; one of each kind, bosses take half the extra damage), **knockback** (`knockback` in `enemies.js`: never past the entrance, bosses a quarter, at most 2 tiles per enemy per wave), **execute** (`combat.js`), effects that act when their enemy is hurt or dies (`EFFECT_HOOKS`), and things that can stop a leak (`LEAK_GUARDS`). Ground zones that pulse (Consecration, burning ground, the golem) and lobbed projectiles are in `kits/common.js`.
- **Relics** for them: **Holy water** (+4.5% damage to holy heroes per Common, offered with a Priest or Paladin), **Dark pact** (+4.5% to shadow heroes) and **Blasphemy** (+3% corruption chance), offered with a Warlock or Paladin. The minion relics now come with a Druid, Warlock or Shaman. All three can roll on gear.
- **Balance (bot, level-10 player, 4 runs per row, solo):** on level 1 most new forms win like the old heroes; on level 2 the Warlock forms and the Shaman's Earthcaller and Totemist hold up best. The Priest is weak alone (a support hero: her worth is in what she adds to others), and the Crusader and Inquisitor lose to bosses alone but win every run in a lineup of three. Tune with `npm run balance -- --strategies priest,priest3,warlock,paladin,shaman --form incantation,occult,heretic,witchdoctor`.

## Damage types, defenses and ailments
Used by the heroes' evolutions and by enemy defenses:
- **Critical hits:** every hero has `critChance` (0 for most, 10% for the Rogue) and `critDamage` (1.5: a crit deals 150%). A hit is rolled once for a crit, only when there is a chance (so heroes without crits use no random rolls); a Rogue's Mark adds to both against the marked enemy. Critical hits flash gold on the enemy. Relics (and item bonuses): **Keen edge** (+3% crit chance per Common), **Cruelty** (+7.5% crit damage).
- **Minion stats** (the Animalic Druid's wolf): the wolf fights with the Druid's stats, then its own counterparts on top (`MINION` in `data.js`, `minionStats` in `stats.js`): `minionDamage` multiplies its damage (and added damage of every type), `minionSpeed` its attack speed, and `minionCritChance` / `minionCritDamage` add to the Druid's crits. Relics (and item bonuses), offered only when a Druid is in the match: **Pack leader** (+4.5% minion damage per Common), **Feral haste** (+3% minion attack speed), **Hunting instinct** (+3% minion crit chance), **Savage bite** (+7.5% minion crit damage). The hero panel shows the minion stats for heroes with a minion.
- **Cast speed:** spell casters (the Mage and its forms, `rate: 'castSpeed'`) attack at their cast speed instead of attack speed, so attack-speed bonuses (Quick hands, the Speed talents, Frenzy) do not help them; **Quick incantation** (+3% cast speed per Common, spell heroes) does. The hero panel shows "Casts per second" for them.
- **Penetration** (hits only, not damage over time): `armorPen` ignores that share of the enemy's armor; `firePen`, `coldPen` and `lightningPen` take that many points off the enemy's resistance, after the 99% cap (like shock). They come from the Sunder, Fire, Cold and Lightning talent clusters.
- **Damage types:** physical, arcane (the Mage's; once called spell), fire, cold, lightning, toxic, **holy** and **shadow**. Holy causes no ailment but ignores half of the enemy's resistance (`HOLY_RES_IGNORED`); shadow's ailment is **Corruption**, damage over time that stacks like poison (up to 10) and grows with every stack (10 stacks: each one does twice as much). Each hero deals its own type (`damageType`: Warrior and Hunter physical, Mage arcane, and its evolutions fire, cold or lightning) and can gain added damage of any type (`fireDamage`, `arcaneDamage`, ...). Arcane damage causes no ailment. **Damage is between a min and a max:** every hit rolls within ±25% of the damage stat (`DAMAGE_SPREAD`, stat `spread`; the tests turn the roll off with `DAMAGE_ROLL`, see tests/setup.mjs).
- **Defenses:** enemies have `armor` (a share of physical hits blocked; it does not stop damage over time) and a resistance for every other damage type, and they work and grow the same way: one value per type of enemy (`def`) per point of **threat**, for armor and every resistance alike. Both cap at 99% (negative means extra damage). Threat is 0 on wave 1, +1 per wave, and each level after the first adds 25% to that growth (`threat` in `js/engine/enemies.js`). Brutes and Bosses have more, Runners less. Shock and Purge take points off armor and resistances alike. Enemies move 35% slower than the first versions (`ENEMY_SPEED`). **"The toughest enemy"** (the Rogue's forms, the Inquisitor, Judgement, Soul drain...) is the toughest kind in range first, boss > brute > grunt > runner even at 1 life (`TOUGHNESS`), then the one with the most life.
- **Bosses:** the last wave of every level ends with a boss, and from level 3 on the middle wave has one too (`isBossWave`). It replaces the wave's last enemy, has 12× a Grunt's life, moves slowly, costs 10 lives if it gets through, and pays 20× gold and 25 XP. **The final boss must die:** if the last wave's boss gets through, the level is lost, whatever lives are left. Every boss defeated guarantees an item at the end of the match. The HUD shows "Boss" on boss waves ("Boss next" before one), and bosses wear a crown.
- **Ailments** (`js/content/combat.js`), each with a chance stat on heroes (`bleedChance`, ...):
  bleed (physical hits; damage over time, strongest counts), poison (physical or toxic hits; toxic damage over time, stacks up to 20), burn (fire hits; damage over time, strongest counts), shock (lightning hits; for 2 s the enemy's armor is halved and every resistance drops by 20 points, so with no resistance it takes 20% extra non-physical damage), freeze (cold hits; enemy stops, longer for bigger hits, up to 1.5 s), root (any hit; the enemy is held in place for 1 s; the Druid has 15% to start, and talents, relics or items with `rootChance` add more).
- Every attack goes through `attack()` in `js/engine/combat.js` and damage over time through `dotDamage()`; ailment rolls use the match's seeded random numbers, so replays stay exact. The damage meter credits damage over time to the hero that caused it.
- To try it, give a relic, talent node or item a modifier such as `{ stat: 'burnChance', type: 'flat', value: 0.25, scope: ['all'] }` together with `fireDamage`.

## Relic luck and interest
- **Relic luck** (`relicLuck`, from the Four-leaf clover relic, back in v0.88) makes rarer relics and Legendary relics more likely: each tier's weight is multiplied by 1 + luck once per step above Common (Legendary is step 4). The relic picker and the Relic button's tooltip show the current odds.
- With Compound interest, the gold box shows what the next wave clear pays in interest and how much gold earns the full amount.

## Art
Pixel art, drawn by scripts in `art/`. Run `python3 art/build.py` (needs Python 3 with Pillow and NumPy, and fontTools for the font) to redraw everything and copy what the game uses into `assets/`; each script also writes a preview image to `art/out/`.
- **In the game:** `js/game/sprites.js` loads the sprites in the background and lists every file the game uses (a test checks they are all in `assets/`). Until a sprite has loaded, or if it is missing, the game draws its old plain shapes, so it never waits for art. Everything is drawn with smoothing off, so pixels stay sharp at any zoom.
- **The board** is painted once per map into an offscreen canvas at 64 pixels a tile (grass on the map, forest floor with trees, bushes, rocks and flowers in a margin of 8 tiles around it, and the road autotiled from its neighbours), then scaled to the map (`T` = 40 pixels a tile) and squashed by the tilt. A faint grid stays on the map for placing heroes.
- **On the map:** heroes show their sprite (the evolved form after evolving), with a soft gold glow when the ultimate is ready; enemies show theirs with the health bar and an icon per ailment above it (bleed, burn, poison, slow, freeze, shock; slow and freeze have their own icons). Zones lie on the ground and are drawn under heroes and enemies. Projectiles turn toward where they fly; melee swings use the slash frames; critical hits and kills flash a hit spark; the Alchemist's oil explodes with the explosion frames; zones (poison pool, oil, barricade, trap) use their sprites, the barricade a little see-through. The Lightning Mage's storm is a faint dark area ringed by small thunderclouds at their own size (a big storm never stretches the art), and each strike is a bolt of lightning coming down from the sky (`fx_strike`). The Assassin's clone is clearly visible.
- **In the menus:** hero cards, the hero page and the evolution tree show the heroes' sprites; the HUD hero buttons show a small one and the ability icons (`art/abilities.py`: one per basic attack, `ability_atk_*`, and per ultimate, `ability_ult_<id>`; `ATTACK_ICON` in `js/game/sprites.js` says which hero uses which); item icons show the item's picture for its type and rarity, framed in the rarity colour (the initials while it loads).
- **Sizes:** tiles, items and heroes are 64x64 images; small things are 32x32 or 16x16. Everything is drawn at half resolution (32x32 art pixels in a 64x64 tile) and scaled up 2x with hard edges, so every asset has the same chunky pixel size. Draw new art the same way so the pixel sizes never mix.
- **Style:** one fixed palette (`PALETTE` in `art/tiles.py`), light from the top left, solid clusters of pixels with no anti-aliasing, a 1-pixel dark outline on sprites and none on ground tiles.
- **Terrain** (`python3 art/tiles.py`): grass, dirt and forest floor are each a seamless 4x4-tile texture (16 tiles; pick one by the cell's position, x % 4 and y % 4). The path has 47 autotile variants (`pathmask_<sides>`, plus `pathedge_<sides>` drawn on top), named by the path neighbours in N, E, S, W, NE, SE, SW, NW order, with a diagonal counting only when both sides next to it are path. `tiles.json` maps names to sheet positions. Decorations: two trees (64x64), and a bush, a rock, flowers and mushrooms (32x32).
- **Menus and HUD** (the pixel UI): everything is generated, nothing is downloaded.
  - `python3 art/font.py`: **TBD Pixel**, the game's own pixel font (`assets/tbd-pixel.woff`, built with fontTools from glyphs drawn on a 7+2-row grid). Titles, buttons, labels and numbers use it; body text stays in the system font. It is crisp at multiples of 9 px (18 px for buttons and numbers, 27 px for titles).
  - `python3 art/ui.py`: the **UI kit**: `ui_panel`, `ui_panel_light`, `ui_tooltip` (stone frames with gold rivets), `ui_button` and its hover, pressed, gold (`go`), red (`bad`), purple (`relic`) and on/off versions, `ui_tab`/`ui_tab_on`, and sunken `ui_slot`, `ui_input`, `ui_bar`. The page uses them as 9-slice border images (the "Pixel UI kit" block at the end of the styles in `index.html`): panels and tooltips slice at 10 px, buttons and tabs at 8, slots, inputs and bars at 6.
  - `python3 art/scenes.py`: the **logo** (`ui_logo`), the **dusk valley** behind every menu screen (`ui_scene`: brighter behind the login and main menu, darker behind the others) and a **picture per level** (`level_1` to `level_5`: Green Meadow, Deep Forest, Mire, Red Canyon, Ashlands; the names are `name` in `STAGES`).
  - `python3 art/icons.py`: small **icons** (`icon_*`): gold, XP, lives, wave and level in the HUD and the menu; the three attributes (on the hero panel's attribute chips and the hero page); the stats on the hero page; one per main-menu button; and one per **talent cluster** (`icon_talent_<cluster>`, drawn on each cluster's notable in the talent tree).
  - A test (`tests/ui-art.test.mjs`) checks that every asset the page names exists, and every level picture and cluster icon.
- **Relic icons** (`python3 art/relics.py`): one 32x32 icon per relic, coloured by kind (red damage, gold gold, blue energy and speed, brown minions, green attributes...), named `relic_<name>` (see `relicIcon()` in sprites.js). Add a glyph there for every new relic; a test checks they all exist.
- **The newer heroes' art** (`python3 art/kits.py`): their ability icons, the holy, shadow, Hellfire and dart projectiles, the Judgement blade, the imp, Greater Demon, lava golem, warhorse and the three totems (`minion_*`, two frames where they move), and the icons for Corruption and the curses (`ail_corruption`, `hex`, `doom`, `verdict`, `purge`, `link`, `stun`). Their hero sprites come from `heroes.py` like everyone's (new parts: priest's cowl, halo, winged helm and wings, horned hood, Inquisitor's hat, crusader's helm, feathered and bone masks; holy staff, spear of light, tome, eye staff, hammer, flails, lance, maul, carved totem staff).
- **Heroes** (`python3 art/heroes.py`): a 64x64 sprite for every hero and evolution (`hero_<id>.png`). They share one hand-drawn figure (one character per art pixel) and are put together from parts: colours (cloak, torso as leather, plate or robe, the accent in the hero's colour, the eye glow), a head (hood, helm, horned or plumed helm, great helm, mage hood, pelt hood, goggles, antlered hood), a weapon (bow, sword, axe, staff, daggers, boomerang, flask, nature staff, moon staff, totem), a back item (quiver) and a left-hand item (shield, dagger). The outline and ground shadow are added automatically. Heroes are tall and heroic, in dark, muted clothing so they stand out on the grass. To add a hero, add an entry to `HEROES`.
- **Enemies** (`python3 art/enemies.py`): `enemy_<id>.png`, 64x64 each, all armoured demons in one style: skin in the enemy's colour, black spiked armour with ember accents, horns, burning eyes under angry brows. The figure's size follows the enemy's size in the game: the Runner (a winged imp) is smallest, then the Grunt (a footsoldier with a cleaver), the Brute (a hulking demon with two spiked maces) and the Boss (a demon lord with great horns, wings, a cape and a cleaver).
- **Projectiles and effects** (`python3 art/effects.py`): projectiles point right and are rotated by the game to where they fly (`proj_*`: arrows with red, gold or green fletching, arcane bolt, fireball, ice shard, lightning spark, toxic dagger, fire and toxic flasks, boomerang at 32x32; the Commander's sword and the Marksman's piercing shot at 64x64). Animated effects are horizontal strips of frames (`fx_hit` 4 x 32x32, `fx_slash` 3 x 64x64 pointing right, `fx_explosion` 5 x 64x64). Ailment icons over enemies are 16x16 (`ail_bleed`, `burn`, `poison`, `chill`, `shock`). Zones are one 64x64 tile (`zone_poison`, `oil`, `storm`, `barrier`; `zone_trap` is 32x32). Solid objects get the dark outline; light and magic don't, and use see-through shades. The Druid adds a thorny seed (`proj_seed`), the wolf (`minion_wolf`, drawn facing where it runs), bramble patches (`zone_thorns`) and their spikes (`fx_spikes`), the falling moon (`fx_moon`) and its impact (`fx_moonburst`), and a root icon (`ail_root`).
- **Animation:** heroes, enemies and the wolf have a second frame (`hero_<id>_2`, `enemy_<id>_2`, `minion_wolf_2`, made by the same scripts): heroes breathe (head, cloak and weapon one art pixel lower), on their own beat; enemies bob as they walk, stepping every 9 px along the path (so faster ones step faster and rooted or frozen ones stand still); the wolf's legs alternate as it runs. The animation follows the game clock, so it pauses with the game.
- **Items** (`python3 art/items.py`): `item_<type>_<rarity>.png`, 64x64, for all 25 item types in `js/content/items.js` and rarity 0 (Common) to 3 (Epic). Melee items are heavy plate with crimson cloth, projectile items leather with green cloth, spell items blue silk with gold trim, minion items fur and bone. Each type is drawn once; the rarity picks the materials: worn iron and leather (Common), steel with bronze trim and a green gem (Uncommon), polished steel with gold trim and a blue gem (Rare), dark steel with gold trim, a purple gem and a glow (Epic). A new item type needs one more drawing in `ITEMS`.

## Extending the game
Everything in combat flows through `hit()` in `js/engine/world.js`, which emits `damage` and `kill` events. Pieces react to events instead of calling each other.
- **New relic:** add an entry to `RELICS` in `data.js`: a list of modifiers like `{ stat: 'damage', type: 'inc', value: 0.3, scope: ['cold'] }`. `inc` values add together, `more` values multiply, `flat` values add to the base. Scope is a list of hero tags, `['all']`, or `'global'` for economy stats.
- **New hero with its own mechanics:** add it to `HEROES` in `data.js`, write its kit in `js/engine/kits/<hero>.js` (register behaviors with `registerBehavior`, ultimates with `registerUltimate`, zones into `ZONES`, projectiles into `PROJECTILES`) and import it in `kits/index.js`; its look goes in `js/game/kit-art.js`, its art in `art/kits.py` and `art/heroes.py`. Then run `npm run sql`.
- **New hero using an existing behavior:** add an entry to `HEROES` with its tags, base stats, ultimate and evolutions, and a tree with `addTree` in `talents.js`. Then run `npm run sql`.
- **New item:** add it to `ITEMS` in `js/content/items.js`, then run `npm run sql` and run the update SQL. It starts dropping right away.
- **New ultimate:** `registerUltimate('id', { name, desc, damageMult, onFire(world, hero) })` in `js/engine/ultimates.js`, then set `ultimate: 'id'` on a hero.
- **New evolution step:** add another entry to a hero's `evolutions` list.
- **New hero behavior:** add `registerBehavior('kind', { update(g, hero, dt) {} })` in `js/engine/behaviors.js`.
- **New status effect:** add it to `EFFECTS` in `js/engine/effects.js`, then list it in a hero's `applies` field.
- **New projectile:** add it to `PROJECTILES` in `js/engine/projectiles.js` (and its look to `PROJ_DRAW` in `js/game/render.js`: a sprite from `art/effects.py`, added to `SPRITES` in `js/game/sprites.js`, with a shape as fallback) and spawn it from a behavior.
- **New hero or evolution art:** add an entry to `HEROES` in `art/heroes.py` with the same id, run `python3 art/build.py`; the game picks it up by id.
- **Animated hero (the new 128 px style):** made with Pixel Lab. Put `portrait_<id>.png` (the still image for the menus) and the sheets `anim_<id>_idle.png` and `anim_<id>_attack.png` (square frames side by side, the figure facing left) in `art/pixellab/` (`art/build.py` copies them into `assets/`), then add the hero to `HERO_ANIM` (every base hero is there) in `js/game/sprites.js`: frame size, where the feet are on a frame, the figure's height, frames and speed of each animation, and which way the attack swings. The hero then plays its idle loop on the map, plays its attack on every swing, faces its target, and shows its portrait in the menus. Evolved forms keep their old sprites for now.
- **New enemy:** add it to `ENEMIES` in `js/engine/enemies.js` (with its armor and resistance per point of threat) and return it from `waveEnemyType`.
- **New talent:** change a track in `K` in `talents.js`, or where it is listed in `COMBAT_CLUSTERS` / `QOL_CLUSTERS` (keep 100 talents for 100 levels), then run `npm run sql` and run `supabase-update.sql` in Supabase (a test fails until the SQL files are rebuilt).

## Setup
1. **Database:** in Supabase, open SQL Editor, paste `supabase-setup.sql` and run it. (Already set up earlier? Run `supabase-update.sql` instead; it is safe to run more than once.)
2. **Auth setting:** Authentication > Providers > Email: turn **Confirm email** off (the exact menu wording may differ).
3. **Config:** put your Project URL and publishable key in `js/config.js`.
4. **Run it:** the game uses ES modules, so opening `index.html` by double-click will not work. Test locally with `python3 -m http.server` in this folder and open http://localhost:8000, or push to GitHub Pages.

## How accounts work
- Passwords are hashed and stored by Supabase Auth. The game never stores or sees a stored password.
- Players log in with a **username**. Supabase signs in with an email-style address, so the username is mapped to a private internal address (`username@players.testtbd.app`, set in `config.js`). The **real email** the player types is saved in their profile, must be unique, and is never shown to other players.
- Level, XP, gold and best wave live in the database. The browser cannot write them directly; only the `finish_run` function can, and it validates each run.

## Security
What the server enforces (all in `supabase-setup.sql` / `supabase-update.sql`):
- **Run records:** a result is accepted only for a run the server saw start (`start_run`), once, within 24 hours. Starting a new run cancels the unfinished one, so runs cannot be started in parallel.
- **Minimum time:** a run must take at least as long as the enemies need to spawn at 3x speed (the Overdrive talent; 75% of it for tolerance), and at least 15 seconds. Clearing level 1 takes at least about 49 seconds, level 5 about 2.5 minutes.
- **Rate limit:** at most 30 saved runs per hour per player.
- **Talents:** the server has a copy of the talent tree and rejects unknown nodes and nodes that do not connect to its start. It also keeps each node's reward bonuses (`reward_gold`, `reward_xp`, `reward_loot`), so `finish_run` applies the Rewards talents itself: more gold and XP, and item find (every full 100% drop chance is an item, the rest a chance of one more). After changing `js/content/talents.js`, run `npm run sql`, then run `supabase-update.sql` in the SQL Editor.
- **Usernames:** 3-16 letters, numbers or underscores. Reserved names (admin, moderator...), a starter list of offensive words and look-alikes of existing names (0/o, 1/l/i) are rejected, even if someone skips the sign-up form. Add rows to `blocked_names` to block more.
- **Boss items:** `finish_run` takes the number of bosses defeated and rejects more than the boss waves the run reached (the same rule as `bossWavesUpTo` in `enemies.js`), and a win without the final boss.
- **Items and lineups:** only the server creates items (in `finish_run`, which also rolls their rarity, bonuses from the `item_bonuses` table and each bonus's rank) and only `sell_item` removes them; players can read their own items but not change them. `save_loadout` only accepts known heroes, at most 3 different ones, and items the player owns, each in the slot its type goes in and worn once. Each run records the lineup and equipment it started with.
- **Co-op:** lobbies, their members and passwords live in private tables, reached only through the lobby functions (`create_lobby`, `list_lobbies`, `join_lobby`, `lobby_ping`, `set_lobby_stage`, `leave_lobby`, `start_lobby`). Passwords are stored salted and hashed and never sent back. Lobbies hold 4 players; members who stop pinging for 45 seconds are dropped. A co-op run can only be started for a lobby the player is in, whose host started it within the last 10 minutes, on the lobby's level; it records how many played, and goes to that mode's leaderboard.
- **Permissions:** players can only call the functions the game needs, and cannot read or write the private tables directly.

What it cannot stop: someone who writes a script that plays slowly and sends believable numbers. They would still gain XP at roughly real-time speed, up to the hourly limit. Stopping that means re-playing each run on the server, which is a bigger project.

### Optional: CAPTCHA on login and sign-up (Cloudflare Turnstile)
1. In Cloudflare, create a Turnstile widget for your site's domain (for GitHub Pages, `yourname.github.io`). Copy the site key and the secret key.
2. In Supabase: Authentication > Bot and Abuse Protection > turn on CAPTCHA protection, choose Cloudflare Turnstile and paste the **secret** key.
3. Add the **site** key to `js/config.js`: `export const CAPTCHA_SITE_KEY = 'your-site-key';`
Do steps 2 and 3 together: with CAPTCHA on in Supabase but no site key in the game, nobody can log in.

## Known limits
- **The real email is not verified**, because sign-up uses the internal address. Someone could register with an email that isn't theirs, and password reset by email does not work yet. Real email login, verification and recovery are the next step if you want them.
- If sign-up says the email is invalid, Supabase rejected the internal domain. Change `AUTH_DOMAIN` in `config.js` to a domain you own.
- **Co-op trusts the players' games:** the host's game decides the order of everyone's commands, and the server checks each player's run like a solo one. A cheating host could only spoil their own match.
- **No host migration yet:** if the host leaves, the co-op match ends.
- **Cheating is limited, not impossible.** See "Security" below: runs are checked by the server for plausibility, but the game itself runs in the browser.
