"""The Animalic Druid's wolf (Dec 16): a Pixel Lab still (wolf/wolf.png, create_image_pro with the Animalic still as the
style, 4th of 4 candidates; the others are wolf/cand_*.png) padded to 160x160 at [8,22] (wolf/wolf_pad.png) and animated
with animate_image: idle (4 frames), run (8), bite (6). The frames are in wolf/frames/<anim>_<i>.png; frame 0 of each is
the input still, so it is left out.

Writes, into assets/:
  minion_wolf.png           the still on its 160 frame (menus, the path preview's pup, the sprite check)
  anim_wolf_idle.png        strips of 160x160 frames, left to right
  anim_wolf_run.png
  anim_wolf_bite.png
and removes the old minion_wolf_2.png. Stray specks (small separate blobs) are removed from every frame.

The feet are at y 148 of the frame (render.js WOLF_FOOT). Run: python art/pixellab/build_wolf.py
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'wolf')
OUT = os.path.join(HERE, '..', '..', 'assets')
ANIMS = {'idle': 4, 'run': 8, 'bite': 6}
SPECK = 24   # blobs smaller than this many pixels are dropped


def clean(im):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] == 0:
                continue
            blob, stack = [], [(x, y)]
            seen[y][x] = True
            while stack:
                cx, cy = stack.pop()
                blob.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 0:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(blob) < SPECK:
                for bx, by in blob:
                    px[bx, by] = (0, 0, 0, 0)
    return im


def main():
    clean(Image.open(os.path.join(SRC, 'wolf_pad.png'))).save(os.path.join(OUT, 'minion_wolf.png'))
    for name, n in ANIMS.items():
        strip = Image.new('RGBA', (160 * n, 160))
        for i in range(n):
            strip.paste(clean(Image.open(os.path.join(SRC, 'frames', f'{name}_{i + 1}.png'))), (160 * i, 0))
        strip.save(os.path.join(OUT, f'anim_wolf_{name}.png'))
        print('anim_wolf_' + name, n, 'frames')
    old = os.path.join(OUT, 'minion_wolf_2.png')
    if os.path.exists(old):
        os.remove(old)


if __name__ == '__main__':
    main()
