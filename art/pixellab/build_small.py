"""Smaller copies of pictures the screens show much smaller than their art (Dec 11, js/core/pixel-ui.js SMALL).

A picture drawn at 0.3x its size comes out with uneven pixels, so the screens use a copy made 2, 4 or 8 times smaller,
drawn at a whole step. Each art pixel of the copy is the most common colour of its d x d block (so the copy keeps the
picture's own colours, no blur), and a block is see-through when most of it is.

Run from the project folder:  python3 art/pixellab/build_small.py      (writes assets/small/<name>_<d>.png)
"""
import os, re
from collections import Counter
from PIL import Image

SRC, OUT = 'assets', os.path.join('assets', 'small')
RULES = [(re.compile(r'^(portrait_[a-z0-9_]+)\.png$'), (2, 4, 8)), (re.compile(r'^((?:item|level|zone)_[a-z0-9_]+)\.png$'), (2, 4))]


def shrink(im, d):
    im = im.convert('RGBA')
    w, h = im.size[0] // d, im.size[1] // d
    src, out = im.load(), Image.new('RGBA', (w, h))
    px = out.load()
    for y in range(h):
        for x in range(w):
            block = [src[x * d + i, y * d + j] for j in range(d) for i in range(d)]
            solid = [c for c in block if c[3] >= 128]
            if len(solid) * 2 < len(block):
                continue
            px[x, y] = Counter(c[:3] for c in solid).most_common(1)[0][0] + (255,)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    made = 0
    for f in sorted(os.listdir(SRC)):
        for rx, ds in RULES:
            m = rx.match(f)
            if not m:
                continue
            im = Image.open(os.path.join(SRC, f))
            for d in ds:
                if im.size[0] % d == 0 and im.size[0] // d >= 8:
                    shrink(im, d).save(os.path.join(OUT, '%s_%d.png' % (m.group(1), d)), optimize=True)
                    made += 1
    print('small copies:', made)


if __name__ == '__main__':
    main()
