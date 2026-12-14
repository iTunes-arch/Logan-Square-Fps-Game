"""Cut the CTA photo textures used in the game out of the source photos.

The source photos are Wikimedia Commons images (credits in CREDITS.md). Each
one is perspective-corrected into a flat texture with PIL. Run:

    python3 tools/photos/make.py

Outputs go to src/photos/ as WebP. tools/california/stationtex.py reads them
for the California poster atlas, and src/station.ts for the Logan Square ads.
"""
import os
from PIL import Image, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', 'photos')


def src(name):
    return Image.open(os.path.join(HERE, 'src', name)).convert('RGB')


def rectify(im, tl, tr, br, bl, size):
    """Map the quad (tl, tr, br, bl) in `im` onto a size[0] x size[1] image."""
    data = (*tl, *bl, *br, *tr)
    return im.transform(size, Image.QUAD, data, resample=Image.BICUBIC)


def grade(im, contrast=1.06, colour=1.04):
    im = ImageEnhance.Contrast(im).enhance(contrast)
    return ImageEnhance.Color(im).enhance(colour)


def save(im, name, q=88):
    im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6)
    print(name, im.size)


def main():
    os.makedirs(OUT, exist_ok=True)
    # Rules of Conduct poster behind glass (Eric Fischer, CC BY 2.0).
    rules = rectify(src('rules.jpg'), (236, 82), (720, 80), (729, 1193), (257, 1184), (448, 1024))
    rules = grade(rules)
    save(rules, 'rules')
    # Stainless notice board (Eric Fischer, CC BY 2.0): the middle column
    # with "Dial 911", No Smoking, the farecard plaque and the yellow
    # platform-safety signs.
    board = rectify(src('notices.jpg'), (282, 70), (606, 72), (606, 632), (282, 634), (384, 664))
    save(grade(board), 'notices')
    # Ventra vending machine front (Eric Fischer, CC BY 2.0).
    vend = rectify(src('ventra.jpg'), (484, 62), (832, 64), (806, 700), (486, 694), (384, 704))
    save(grade(vend, 1.04, 1.0), 'ventra')
    # Logan Square ad case (512 x 768): the poster on a black mat.
    mat = Image.new('RGB', (512, 768), (18, 19, 21))
    p = rules.resize((330, 754), Image.LANCZOS)
    mat.paste(p, ((512 - 330) // 2, 7))
    save(mat, 'ad-rules')
    save(board.resize((512, 768), Image.LANCZOS), 'ad-notices')


if __name__ == '__main__':
    main()
