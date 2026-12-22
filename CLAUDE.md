# Test TBD: working notes for Claude

HTML/JS tower defense with heroes, evolutions, talents, relics, items, co-op (up to 4) and leaderboards. Hosted on GitHub
Pages, accounts and data on Supabase. No build step: the browser loads `index.html` and the ES modules directly.
The README's "Structure" section maps every folder; read it before changing something you haven't touched yet.

## The owner
- Alin is a programmer (game dev background), not an artist: he says he can't draw and doesn't know art terms. Explain
  art choices in plain words, and show art (images, GIFs) rather than describing it.
- He steers the game with .docx design docs: unhighlighted = new, green = already done, yellow = changed/revise,
  red = skip for now.
- Balancing and the balance bot are set aside. Don't retune numbers or run balance passes unless he asks.
- Never send his personal details (email etc.) to outside services.

## Every change
1. Keep it modular: `js/content` is data only, `js/engine` is the pure simulation (no DOM, no clock, no `Math.random`:
   use `rng.js`), `js/game` is the browser shell. Extend through the existing tables/registries; no god objects.
2. `npm test` must pass (Node's test runner, ~295 tests). Add or update tests with the change.
3. Check it in a browser: `python3 -m http.server 8765` from the project folder, then Playwright. The Supabase client
   comes from a CDN; stub it (see `tools/evo-check.mjs`). Look for page errors and take a screenshot of what changed.
4. Changelog: add a dated section `## <What changed> (<Mon DD>, v<version>)` to the README, directly ABOVE the newest
   one (the changelog starts after "Changes from the design notes"). Say in it whether SQL or rules changed.
5. Version: bump `GAME_VERSION` in `js/core/version.js` (patch for fixes/art, minor for features). Edit that one line
   only; never rewrite the file. `ENGINE_VERSION` (`js/engine/world.js`) changes only when the rules change.
6. Tell him in the summary whether the SQL changed (he then runs `supabase-update.sql`).

## Rules that are easy to break
- The rules live in ONE place, `js/content/rules.js`; the server's copy is generated from it. Database changes go in
  `sql/` (the parts), then `npm run sql` rebuilds `supabase-setup.sql` and `supabase-update.sql`. Never edit the built
  files by hand. The `sql-sync` test checks they match.
- Do NOT add any tool that checks the SQL against a live database. If an update fails, he will say so and ask for
  `supabase-update.sql` to be fixed.
- `js/config.js` holds his Supabase URL and key. Don't change, overwrite or commit over it.
- No scroll bars anywhere in the game. If something doesn't fit, make the panel bigger.
- `assets/` is built by scripts. Don't hand-edit files there; change the script or its sources and rebuild.

## UI style
Pixel art UI built from the game's own art (`art/pixellab/build_ui.py`): wood/leather/iron/slate frames and textures,
zone colours via `body[data-zone]` and `--zc`, gold plate buttons (`ui_button`). Icons: `build_icons.py` (gems and Rough Stone: sheets `g01`, `g02`); logo and menu
icons: `build_logo_icons.py`; zone pictures and banners: `build_levels.py`; menu scene and fire: `build_scene.py`;
level-select maps (painted act maps, flag, Endless portal): `build_worldmap.py`.
Whole pixels on the screens (`js/core/pixel-ui.js`, v0.129.0): pictures snap to whole steps by themselves; small copies of
pictures shown much smaller come from `build_small.py` (rerun it after adding portraits, items or level pictures). Size
new frames with `calc(N * var(--px))`. `node tools/menu-fx-check.mjs <out> uipx` measures every picture.
He found plain planks tiring and repetitive styles boring: keep variety between screens, avoid frames inside frames.

## Art direction
- Heroes: detailed anime/heroic pixel art at about 128 px, "lots of detail at a low resolution", coloured outlines,
  epic rather than goofy. Enemies (goblins, orcs, trolls) in the same style. Camera: Arknights-like 2.5D board
  (`TILT` 1, `FAR` 1: no perspective and no squash, the same size front and back, since Dec 9).
- Evolutions are the SAME person as the base hero (face, hair, height, build) with gear replaced or added on top, and
  they must look grander so the player sees the progress.
- Attacks: simple, readable at match zoom, 4 frames, and not tiring when sped up x3 or at high attack speed.
- RULE, effects coherence: every effect must match the same style as the others. Build each new effect from the
  pixelfx library (clone `git.patch.gg/patch/pixel-effects`): start from its closest effect and keep its shape and look,
  using its pieces (glow, `Lights`, `Particles`, `Bits`, the `fx/<kind>/_lib.js` helpers). Never draw an effect by hand
  in a style of its own. (Dec 15: the hand-drawn Sentinel pillar didn't match; the library's Earth spike did.)
- IMPORTANT, every effect, particle and animation follows Disney's 1930s rules: 1. Anticipation (a short wind-up or
  gather before the burst), 2. Squash & stretch, 3. Follow-through (things settle, overshoot, trail after the main move),
  4. Timing (fast for light/small, slower for big/heavy; holds on the key moment), 5. Arcs (things move on curves, not
  straight lines). Say in the summary how a new effect uses them.
- IMPORTANT, `EFFECTS-WORKFLOW.md` (Dec 22): read it before making or changing any effect. Big ones go idea in words, his
  pick, a rough version, then the finish; every effect passes its check (section 2) before he sees it; after each one,
  log his corrections and what they teach there. The goal is fewer rounds.
- Effects work in small steps (Dec 21), in the effects studio (`studio.html`, `js/studio/fx-studio.js`), not in a match:
  change only what he names; make the change, check it alone in the studio (or `tools/`-style frame strips), then once
  in a match before calling it done. Where it isn't obvious, offer 2-3 variants as options he can compare side by side.
  He tweaks sliders and pastes back the Copy line; put those values in the code. Served by `python tools/serve.py` (no
  caching), the studio reloads by itself when an effect file is saved, so he watches each edit land.
- Loot (and relics) appear in this order: 1. wobble + squash, 2. stretch, 3. slam, 4. light, 5. shockwave, 6. effect
  particles. (The result screen's loot chest does this, `result-fx.js`.)
- Hits feel good: 1. the enemy turns white for just a few frames, 2. a sound (later, when audio comes), 3. particles fly
  out in the direction of the hit, 4. the enemy bounces / is pushed back a little (drawn only, not real knockback).
  (`juice.js` onHit does 1, 3 and 4.)
- One pixel size on the board (`js/game/pixels.js`, since v0.121.0): 80 art px a tile, the board drawn 1:1 and scaled by a
  whole number. Never scale art by a number that is not whole. `PIXEL-ART-TODO.md` lists the art still to remake.

## Art pipeline (Pixel Lab)
Art is made with the Pixel Lab MCP tools and built into `assets/` by the Python scripts in `art/pixellab/`.
Pixel Lab downloads may be blocked from a shell; save images from the tool results instead. Max ~8 jobs at once.

**Evolved forms** (`art/pixellab/evolutions/`, built by `build_evolutions.py`):
- `<form>.png` is the still: the base hero's still edited with `edit_image_pro_flash` (same pose and person, new gear).
  `stills.txt` records the Pixel Lab job of each still; `v1/` keeps replaced ones.
- Idle: `animate_image` (4 frames) on the still padded to 160x160 (`pixelart_workbench draw`, offset [32,14] for
  96-wide art, [16,14] for 128-wide). Frames go in `frames/<form>_<idle|attack>_<i>.png`; `frames.txt` lists them,
  with `useNNN` to keep only the on-model frames.
- The build writes `anim_<form>_idle/attack.png`, `portrait_/hero_<form>.png` and `entries.json` (foot, height,
  frame counts). Copy those into the `FORMS` table in `js/game/sprites.js`. `focus` = median x of the opaque pixels in
  rows 12-42% of the figure in `portrait_<form>.png`.

**Hand-timed attacks** (`art/pixellab/attacks/`, built by `build_attacks.py`). This is the method that works; use it
for every hero and form:
1. Pad the still to 256x256 at offset [64,109] (feet at y 235). Save it as `attacks/<name>_0_stance.png`.
2. `estimate_skeleton` on it, then pose 4 skeletons by hand (move the sword arm, lean the torso a few px, keep the hips
   and legs exactly on the stance) and run `animate_with_skeleton_v3` (direction south-west, view low top-down, a short
   description of the look). The figure stays on-model and the feet stay locked. ~3 generations per animation.
   `attacks/warrior_forms_skeletons.json` is the Warrior forms' overhead slash (wind-up, swing, strike, recover).
3. Save the frames as `<name>_1_..` to `<name>_4_..`, removing stray specks (small separate blobs).
4. Add the durations to `DURATIONS` in `build_attacks.py` and run it. Forms with a stance file there are skipped by
   `build_evolutions.py`'s attack output.
5. In `sprites.js`, a form gets `durations: [...]` and `strike: <index>` (the frame the blade lands on; the slash
   effect waits for it). Its attack foot is the idle foot + [48, 95] (the still sits 48 px right and 95 px lower in
   the 256 frame), so idle and attack line up.
   Timing used for the Warrior forms: 250 / 70 / 300 / 180 ms; the game squeezes it to fit faster attacks.
6. Review: `tools/capture-attack.mjs` records a hero attacking in a match at x1 then x3. Turn the screenshots into a
   GIF and show it to him before calling it done.

Base heroes' animations: `art/pixellab/anim_<hero>_*.png`; the base Warrior's attack is the hand-timed one in
`attacks/warrior_*` (two-handed overhead slash, 340 / 60 / 450 ms).

## Where things stand (Nov 22)
- Done: every evolution has animated art; the Warrior and his three forms have the hand-timed attack.
- Sprites (Dec 22): "Don't bother with animating the sprites, I want to change all of them." No new animations for the current
  heroes, forms or enemies (this replaces the old plan to redo the other heroes' evolution attacks).
- Still on old art: the old minions (imp, wolf, totems).
