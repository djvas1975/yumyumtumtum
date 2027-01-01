"""YumYum's own food pictures (3.2): makes the app's small copies and lists them in lib/pictures.js.

    python3 tools/make_food.py <folder with tacos.jpg, soup.png ...>

The names and what each one shows are in lib/pictures.js (FOOD) and qa/3.2/FOOD-PICTURES.md on ci-verify. Each picture becomes
vendor/r2/food/<name>.webp (1080 x 720, the recipe page) and <name>-s.webp (660 x 440, cards). Pictures already there stay.
To change a picture that phones may have saved already, use a new folder (vendor/r3/food): these files never change under one
address. Then run tools/sync_caption.py and tools/build.py.
"""
import os
import re
import sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT = os.path.join(ROOT, 'vendor', 'r2', 'food')
LIB = os.path.join(ROOT, 'lib', 'pictures.js')
src = open(LIB, encoding='utf-8').read()
keys = re.findall(r"^    \['([a-z-]+)', '", src[src.index('const FOOD = ['):src.index('const BY = {}')], re.M)
os.makedirs(OUT, exist_ok=True)


def save(im, w, h, name, q):
    k = max(w / im.width, h / im.height)
    r = im.resize((max(w, round(im.width * k)), max(h, round(im.height * k))), Image.LANCZOS)
    x, y = (r.width - w) // 2, (r.height - h) // 2
    r.crop((x, y, x + w, y + h)).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)


for f in sorted(os.listdir(sys.argv[1])) if len(sys.argv) > 1 else []:
    k, ext = os.path.splitext(f)
    if ext.lower() not in ('.jpg', '.jpeg', '.png', '.webp'):
        continue
    if k not in keys:
        raise SystemExit(f + ': not a name in the collection')
    im = Image.open(os.path.join(sys.argv[1], f)).convert('RGB')
    if im.width < 1080 or im.height < 720:
        raise SystemExit(f + ': smaller than 1080 x 720')
    save(im, 1080, 720, k, 76)
    save(im, 660, 440, k + '-s', 72)
have = [k for k in keys if os.path.exists(os.path.join(OUT, k + '.webp')) and os.path.exists(os.path.join(OUT, k + '-s.webp'))]
line = '  const HAVE = [' + ', '.join("'" + k + "'" for k in have) + '];'
new, n = re.subn(r'^  const HAVE = \[.*?\];', line, src, flags=re.M)
assert n == 1
open(LIB, 'w', encoding='utf-8').write(new)
print(len(have), 'of', len(keys), 'pictures,', round(sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT)) / 1e6, 2), 'MB in all')
