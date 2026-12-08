"""The loot chest on the result screen (js/game/chest.js): chest/chest_closed.png and chest/chest_open.png (Pixel Lab,
96x96: the closed chest made with create_image_pro_flash in the icons' style, then edit_image_pro_flash opening its lid),
cut to one shared box so the base stays in the same place, and written to assets/chest_closed.png and chest_open.png.
Run from the project folder: python art/pixellab/build_chest.py"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parent.parent / 'assets'
ims = {n: Image.open(HERE / 'chest' / f'chest_{n}.png').convert('RGBA') for n in ('closed', 'open')}
boxes = [im.getbbox() for im in ims.values()]
box = (min(b[0] for b in boxes) - 1, min(b[1] for b in boxes) - 1, max(b[2] for b in boxes) + 1, max(b[3] for b in boxes) + 1)
for n, im in ims.items():
    im.crop(box).save(OUT / f'chest_{n}.png')
    print(n, im.crop(box).size)
