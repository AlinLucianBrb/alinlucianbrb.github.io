# Pixel Lab art to make when the credits refill (Dec 15)

Since v0.121.0 the match board is drawn at one pixel size: **80 art pixels per tile** (the heroes' own size), then
scaled up by a whole number (`js/game/pixels.js`). The art below doesn't fit that size yet. It needs about 105–130
generations, plus retries. Show each piece before building it in.

## 1. Ground tileset (the most important one)
- Now: 32 px art stretched to 80 px per tile (2.5x), so its pixels are uneven.
- Make: the grass and dirt road corner-matching (Wang) set at **80 px per tile**, same look as now: grass a little higher
  than the road, with a low bank between them.
- Tool: `create_topdown_tileset` goes up to 64 px only; `create_tiles_pro` with `tile_feature: "tileset"` goes to 96, so
  try 80 there. About 15–25 generations.
- Check: the old "64 px" set came out as 32 px art with every pixel doubled. Run `python3 tools/pixel_audit.py` on the new
  file; it must show no block size above 1.
- Then: the extra all-grass and all-road tiles (flowers, stones, clover, leaves; damp patch, ruts, a stone), inpainted
  with the border kept. 5 generations each; 4 to 9 of them.
- Build: put the sources in `art/pixellab/terrain/`, set `TS` in `build_terrain.py` to 80 and run it.

## 2. Small enemies
Drawn at their own size they are now bigger than they should be. Make each at its intended height, at 1:1:

| Enemy | Should be | Art height at 80 px a tile |
|---|---|---|
| Goblin (runner) | 1.05 tiles | ~84 px |
| Minion | 0.85 tiles | ~68 px |
| Half-boss (bossHalf) | 1.3 tiles | ~104 px |

- For each: a still (6 generations) and the 8-frame walk (4–8 generations). About 12 each.
- Then set their `height` and `foot` in `ENEMY_ANIM` / `VARIANTS` in `js/game/sprites.js`.

## 3. Bigger bosses (talk with Alin first, on Dec 15)
Since v0.121.0 every enemy is drawn at its own pixels, and their art is about the same height (128–131 px), so orcs,
trolls and bosses all stand about 1.6 tiles tall. Before, the boss was stretched to 1.85 tiles next to a 1.4-tile orc.
Alin wants bosses **at least 20–25% taller** than the other enemies.
- Make: the warlord at **~160 px tall** (about 2 tiles), a bigger still and its 8-frame walk. All the bosses (Splitter,
  Charger, Warded, Thief, Blinker) are recoloured copies of it, built for free by `build_enemy_variants.py`.
- The Summoner also uses the warlord art but should stay smaller than a boss: it keeps the current art.
- Cost: about 12 generations a try (the walk at 256x256 frames is the larger part), about 25 with a retry.
- To discuss: should the troll (brute, tough) also be bigger again, about 145 px? It used to be a bit bigger than the orcs
  (1.65 vs 1.4 tiles) and is now the same height. Similar cost.

## 4. Small scenery
Also bigger than before. Remake at 1:1:

| Scenery | Should be | Art size |
|---|---|---|
| Rock | 0.75 tiles | ~60 px |
| Flowers | 0.55 tiles | ~44 px |
| Mushrooms | 0.5 tiles | ~40 px |

## 5. Later (no rush)
- Icons, projectiles and most effects are drawn 2x (even pixels, but a second pixel size). Remake the ones that show the
  most at 1:1, or leave them.
- The pixel effects (level up, relic pop, evolution...) are drawn 2x; they could be redrawn at 1:1 with bigger letters.
- The weather overlay (e.g. the Ashlands' falling ash) is drawn at whole multiples, so its pixels are bigger than the heroes'.
- The screens outside a match (v0.129.0) draw every picture at a whole step (x1 to x5) nearest the size their layout
  asks for, so different pictures there have different pixel sizes: the menu icons x2-x3 next to 1x coins and stat icons,
  the hero screen's portrait x4, the menu valley x3-x5, the world map x2-x3, the act pictures in lists shrunk to small
  copies (art/pixellab/build_small.py). To bring them to one size, remake the big ones bigger (or the small ones smaller).
  `node tools/menu-fx-check.mjs <out> uipx` lists each screen's sizes (`UIPX=1` lists every picture, `VIEW=1920x1080`).

## 6. Portal and gate torches (off since v0.138.0, Dec 12)
- Why off: the old ones (a flat purple swirl, thin torch sticks, both effects only) "dont fit the style of the game".
  `GATE_ART` in `js/game/game.js` switches them back on; the effects are kept (`portal`, `torch`, `gateFlare` in
  `js/game/pixelfx.js`, `fx/torch-flare.js`: the torches flare when an enemy gets through).
- Painted options already made (Pixel Lab Pro Flash, 96x96, styled on the forest rock, 5 generations each), in
  `art/pixellab/terrain/`, side by side on the board in `portal_torch_options.png`:
  - `portal_a.png` mossy stone arch with a purple swirl; `portal_b.png` ring of rune stones with goblin banners;
    `portal_c.png` goblin gate of logs and bones.
  - `torch_a.png` stone pillar with an empty fire bowl; `torch_b.png` wooden post with an empty iron cage.
- Plan when we come back: he picks one of each (or asks for new ones); a build script copies them into `assets/`; the
  art is drawn 1:1 on the board, the swirl and flames stay animated effects on top; the two torches stand either side
  of the road (across it, not along it).

## Checking
- `PNG=1 node tools/menu-fx-check.mjs <out> pixels`, then
  `python3 tools/pixel_audit.py --shot 2 <x0> <y0> <x1> <y1> <out>/pixels/003.png` on a part of the board: 100% means one
  pixel size there.
