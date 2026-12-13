"""Generates public/icons/* (original pixel moon-over-hills icon) and public/thumbs/<id>.png (640x360) from
shots/<prefix>.png (strict shots at 2x). Run: python tools/make-assets.py"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def icon():
    g = 32
    im = Image.new('RGB', (g, g), (16, 12, 28))
    d = ImageDraw.Draw(im)
    for y in range(g):  # dusk sky bands
        c = (16 + y, 12 + y // 2, 40 + y * 2) if y < 20 else (24, 20, 40)
        d.line([(0, y), (g, y)], fill=c)
    d.ellipse([18, 5, 26, 13], fill=(246, 222, 150))   # moon
    d.ellipse([21, 5, 28, 12], fill=(16 + 8, 12 + 6, 60))  # crescent bite
    d.polygon([(0, 32), (0, 22), (6, 18), (12, 22), (18, 19), (26, 23), (32, 20), (32, 32)], fill=(34, 30, 58))
    d.polygon([(0, 32), (0, 26), (8, 24), (16, 27), (24, 25), (32, 28), (32, 32)], fill=(22, 20, 40))
    d.rectangle([6, 22, 9, 26], fill=(70, 50, 60)); d.rectangle([7, 23, 8, 24], fill=(255, 190, 90))  # lit window
    for x, y in [(4, 4), (11, 7), (14, 3), (9, 11), (29, 14)]:
        im.putpixel((x, y), (230, 230, 255))
    return im

ic = icon()
for s in (32, 180, 192, 512):
    ic.resize((s, s), Image.NEAREST).save(os.path.join(ROOT, 'public/icons', f'icon-{s}.png'))
ic.resize((512, 512), Image.NEAREST).save(os.path.join(ROOT, 'public/icons/maskable-512.png'))

for wid, shot in {'clocktower': 'ct_hour18', 'glasshouse-village': 'gv_hour19', 'orbital-station': 'os_hour19'}.items():
    p = os.path.join(ROOT, 'shots', shot + '.png')
    if os.path.exists(p):
        Image.open(p).convert('RGB').resize((640, 360), Image.NEAREST).save(os.path.join(ROOT, 'public/thumbs', wid + '.png'), optimize=True)
        print('thumb', wid)
