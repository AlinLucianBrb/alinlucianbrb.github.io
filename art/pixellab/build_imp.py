"""The Summoner's imp (Dec 19): a Pixel Lab still (imp/imp.png, create_image_pro_flash at 80x80 with a crop of the Greater
Demon as the style) padded to 96x96 at [8,10] (imp/imp_pad.png) and animated with animate_image: fly (4 frames) and cast (4),
in imp/frames/. 7 generations in all. The cast only ever pulls the arm in, so its release is a flying frame, where the hand
is out. Frames of 96x96, left to right, into assets/:
  anim_imp_fly.png    the wings up, and down again
  anim_imp_cast.png   the arm drawn in, held at the chest, thrown out (timed in js/game/kit-art.js IMP_CAST)
  minion_imp.png      the still (the sprite check, and while the strips load)
and removes the old minion_imp_2.png. Run: python art/pixellab/build_imp.py
"""
import os
from PIL import Image
from build_wolf import clean

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'imp')
OUT = os.path.join(HERE, '..', '..', 'assets')
S = 96
STILL = 'imp_pad'
ANIMS = {'fly': [STILL, 'fly_2', 'fly_3', 'fly_4', 'fly_3', 'fly_2'], 'cast': ['cast_2', 'cast_4', 'fly_2']}


def redden(im):
    """Charcoal skin to crimson, the dark outline kept: several imps fly together in front of the Summoner's dark robe and
    must not melt into it or each other. Horns, claws and glowing cracks (light, or already bright red) stay."""
    px = im.load()
    for y in range(S):
        for x in range(S):
            r, g, b, a = px[x, y]
            v = max(r, g, b)
            if not a or v < 34 or (r > 120 and g > 75):
                continue
            if r < 165:
                px[x, y] = (min(226, int(38 + v * 1.45)), min(90, int(g * 0.95 + 6)), min(90, int(b * 0.9 + 6)), 255)
    return im


def load(name):
    return redden(clean(Image.open(os.path.join(SRC, name + '.png') if name == STILL else os.path.join(SRC, 'frames', name + '.png'))))


def main():
    load(STILL).save(os.path.join(OUT, 'minion_imp.png'))
    for name, frames in ANIMS.items():
        strip = Image.new('RGBA', (S * len(frames), S))
        for i, f in enumerate(frames):
            strip.paste(load(f), (S * i, 0))
        strip.save(os.path.join(OUT, f'anim_imp_{name}.png'))
    old = os.path.join(OUT, 'minion_imp_2.png')
    if os.path.exists(old):
        os.remove(old)


if __name__ == '__main__':
    main()
