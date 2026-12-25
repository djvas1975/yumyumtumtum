# Contact sheets of the layout pass: one picture per size and theme with every screen it looked at, labelled.
# Usage: python3 sheets.py <layout output dir> <out dir>
import os, re, sys
from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
shots = os.path.join(src, 'shots')
os.makedirs(out, exist_ok=True)
groups = {}
for f in sorted(os.listdir(shots)):
    m = re.match(r'^(\d+x\d+(?:-dark)?)-(.+)\.jpg$', f)
    if m:
        groups.setdefault(m.group(1), []).append((m.group(2), os.path.join(shots, f)))
for tag, items in groups.items():
    w, h = map(int, tag.split('-')[0].split('x'))
    tw = 220 if w < 700 else 300
    th = round(h * tw / w)
    cols = 7 if w < 700 else 5
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (tw + 10) + 10, rows * (th + 30) + 10), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    for i, (name, p) in enumerate(items):
        x, y = 10 + (i % cols) * (tw + 10), 10 + (i // cols) * (th + 30)
        im = Image.open(p).convert('RGB').resize((tw, th))
        sheet.paste(im, (x, y + 20))
        d.text((x, y + 4), name[:34], fill=(255, 255, 255))
    sheet.save(os.path.join(out, tag + '.jpg'), quality=72)
print('sheets:', len(groups))
