"""Pixel check (Dec 9, js/game/pixels.js): finds art stored bigger than its pixels, so every file can be brought to 1:1.

Run:  python3 tools/pixel_audit.py [folder ...]      (default: assets)
      python3 tools/pixel_audit.py --shot N x0 y0 x1 y1 file.png ...
        a screenshot of a match scaled xN (PNG=1 node tools/menu-fx-check.mjs <out> pixels): the share of the area
        (x0, y0)-(x1, y1) that is made of whole NxN blocks; 100% when the whole board has one pixel size.

For each PNG it finds the block size: the art's pixels drawn as NxN blocks of the file's pixels (a 768 px file with 6 px
blocks is 128 px art). Files with a block size above 1 are listed: shrink them to 1:1 in the script that builds them
(divide by the block size), so the game never draws one art pixel as several file pixels next to art that is 1:1.
"""
import os, sys
from PIL import Image


def block_size(path, sizes=(8, 6, 5, 4, 3, 2), need=0.985):
    """The biggest N for which nearly every pixel equals the top-left pixel of its NxN block (at the best offset)."""
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    if w < 8 or h < 8:
        return 1
    px = im.load()
    step = max(1, (w * h) // 40000)   # sample big sheets
    for n in sizes:
        if w % n and h % n and n > 2:
            pass
        best = 0
        for ox in range(n):
            for oy in range(n):
                same = total = 0
                for i in range(0, w * h, step):
                    x, y = i % w, i // w
                    a = px[x, y]
                    if a[3] == 0:
                        continue
                    bx, by = x - (x - ox) % n, y - (y - oy) % n
                    total += 1
                    same += px[bx, by] == a
                if total:
                    best = max(best, same / total)
            if best >= need:
                break
        if best >= need:
            return n
    return 1


def main(folders):
    found = 0
    for folder in folders:
        for name in sorted(os.listdir(folder)):
            if not name.endswith('.png'):
                continue
            n = block_size(os.path.join(folder, name))
            if n > 1:
                found += 1
                w, h = Image.open(os.path.join(folder, name)).size
                print(f'{name}: {n}x blocks ({w}x{h} file, {w // n}x{h // n} art)')
    print(f'{found} file(s) stored bigger than their pixels')


def near(a, b):
    """The same colour, give or take a soft see-through layer over the canvas (a light, a vignette) shading it by 1-3."""
    return all(abs(p - q) <= 3 for p, q in zip(a, b))


def shot(n, box, files):
    for f in files:
        im = Image.open(f).convert('RGB').crop(box)
        px, (w, h) = im.load(), im.size
        best = 0
        for ox in range(n):
            for oy in range(n):
                same = sum(near(px[x, y], px[x - (x - ox) % n, y - (y - oy) % n]) for y in range(oy, h) for x in range(ox, w))
                best = max(best, same / ((w - ox) * (h - oy)))
        print(f'{os.path.basename(f)}: {best * 100:.2f}% whole {n}x{n} blocks')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == '--shot':
        shot(int(a[1]), tuple(int(v) for v in a[2:6]), a[6:])
    else:
        main(a or ['assets'])
