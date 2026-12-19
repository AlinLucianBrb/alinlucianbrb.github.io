"""The Summoner's Greater Demon (Dec 19): a Pixel Lab still (demon/demon.png, create_image_pro at 192x192 with the Summoner's
still as the style, one candidate) padded to 256x256 at [34,52] (demon/demon_pad.png) and animated with animate_image:
idle (4 frames), walk (8) and claw (8). The frames kept are in demon/frames/<anim>_<i>.png.

Pixel Lab paints glows and streaks of its own around him; the game draws its own effects, so they are removed here:
  - every blob that does not touch him;
  - the red puffs over his head while he walks, which do touch his horns (bright flat reds above the horns' base);
  - the streak across his knee in the last claw frame.

Writes, into assets/, strips of 256x256 frames, left to right:
  anim_demon_idle.png   breathing in, then out again
  anim_demon_walk.png
  anim_demon_claw.png   arm up, rake, follow-through (timed in js/game/kit-art.js DEMON_CLAW)
  minion_demon.png      the still (the sprite check, and while the strips load)
and removes the old minion_demon_2.png. The feet are at y 240 of the frame. Run: python art/pixellab/build_demon.py
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'demon')
OUT = os.path.join(HERE, '..', '..', 'assets')
S = 256
STILL = 'demon_pad'
ANIMS = {'idle': [STILL, 'idle_1', 'idle_2', 'idle_3', 'idle_2', 'idle_1'],
         'walk': ['walk_3', 'walk_4', 'walk_5', 'walk_6', 'walk_7', 'walk_8'],
         'claw': ['claw_6', 'claw_7', 'claw_8']}
PUFF_Y = 72   # above this line, a bright flat red is a puff, not him
HEAD_Y = 80   # down to here, it is the puff's light on his brow (his eyes are lower)


def biggest(im):
    """Keeps only the figure: the largest blob."""
    px = im.load()
    seen, best = set(), []
    for y in range(S):
        for x in range(S):
            if (x, y) in seen or px[x, y][3] == 0:
                continue
            blob, stack = [], [(x, y)]
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                blob.append((cx, cy))
                for nx in (cx - 1, cx, cx + 1):
                    for ny in (cy - 1, cy, cy + 1):
                        if 0 <= nx < S and 0 <= ny < S and (nx, ny) not in seen and px[nx, ny][3] > 0:
                            seen.add((nx, ny))
                            stack.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    out = Image.new('RGBA', (S, S))
    q = out.load()
    for x, y in best:
        q[x, y] = px[x, y]
    return out


def load(name):
    im = Image.open(os.path.join(SRC, name + '.png') if name == STILL else os.path.join(SRC, 'frames', name + '.png')).convert('RGBA')
    px = im.load()
    for y in range(S):
        for x in range(S):
            r, g, b, a = px[x, y]
            if not a:
                continue
            if a < 128:   # a faint ghost of a glow
                px[x, y] = (0, 0, 0, 0)
            elif name.startswith('walk') and y < PUFF_Y and (r > 95 and g < 30 or g >= r > 90):   # its dark edge and its smoke
                px[x, y] = (0, 0, 0, 0)
            elif name.startswith('walk') and y < HEAD_Y and g < 75 and (r > 130 and r > 1.6 * b if y < PUFF_Y else r > 150):
                px[x, y] = (0, 0, 0, 0) if y < PUFF_Y else (40, 14, 22, 255)   # on his brow: shade, not a hole
            elif name == 'claw_8' and x > 144 and 168 < y < 210 and (r > 60 and r > 2.4 * g or r > 150):
                px[x, y] = (0, 0, 0, 0) if r > 150 else (44, 16, 26, 255)   # the streak, and the red it left on his knee
    return biggest(im)


def main():
    load(STILL).save(os.path.join(OUT, 'minion_demon.png'))
    for name, frames in ANIMS.items():
        strip = Image.new('RGBA', (S * len(frames), S))
        for i, f in enumerate(frames):
            strip.paste(load(f), (S * i, 0))
        strip.save(os.path.join(OUT, f'anim_demon_{name}.png'))
        print('anim_demon_' + name, len(frames), 'frames')
    old = os.path.join(OUT, 'minion_demon_2.png')
    if os.path.exists(old):
        os.remove(old)


if __name__ == '__main__':
    main()
