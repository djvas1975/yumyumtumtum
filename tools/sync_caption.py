"""Copy the shared readers into the app (the parts in tools/app/, joined into tools/app.html):

- the caption reader from lib/parse.js (the app uses it for "Paste recipe text")
- the ingredient matcher from lib/pantry.js (the app uses it for "What can I cook?")
- the swaps and cookware tips from lib/kitchen.js (the app uses them on the recipe page)
- the food holidays and seasons from lib/holidays.js (the app's Holidays & seasons section)
- the sync engine from lib/sync.js (0.5b: merging the phone's and the tablet's recipes; the app calls it as YSync)
- one recipe on paper from lib/print.js (Batch 2: the recipe menu's Print; the app calls it as YPrint)
- Batch 3: amounts and units (lib/qty.js, lib/convert.js: YQty, YConv), the duplicate check and cooking helpers
  (lib/dupes.js, lib/cookmode.js: YDup, YCook) and the technique cards (lib/techniques.js: YTech)

Run this after changing either one, then rebuild:

    python3 tools/sync_caption.py
    python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/
"""
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
read = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()
parse = read('lib', 'parse.js')
caption = parse[parse.index('/* ---- captions (TikTok'):parse.index('// Bot-check pages')].rstrip() + '\n'
pantry_js = read('lib', 'pantry.js')
pantry = pantry_js[pantry_js.index('/* ---- pantry: what can I cook ---- */'):pantry_js.index('/* ---- end pantry ---- */')].rstrip() + '\n/* ---- end pantry ---- */\n'
kitchen_js = read('lib', 'kitchen.js')
kitchen = kitchen_js[kitchen_js.index('/* ---- kitchen help: swaps and cookware tips ---- */'):kitchen_js.index('/* ---- end kitchen help ---- */')].rstrip() + '\n/* ---- end kitchen help ---- */\n'
hol_js = read('lib', 'holidays.js')
holidays = hol_js[hol_js.index('/* ---- holidays: food holidays and seasons ---- */'):hol_js.index('/* ---- end holidays ---- */')].rstrip() + '\n/* ---- end holidays ---- */\n'

sync_js = read('lib', 'sync.js')
syncer = sync_js[sync_js.index('/* ---- sync engine (lib/sync.js) ---- */'):sync_js.index('/* ---- end sync engine ---- */')].rstrip() + '\n/* ---- end sync engine ---- */\n'

print_js = read('lib', 'print.js')
printer = print_js[print_js.index('/* ---- print: one recipe on paper ---- */'):print_js.index('/* ---- end print ---- */')].rstrip() + '\n/* ---- end print ---- */\n'

fy_js = read('lib', 'foryou.js')
foryou = fy_js[fy_js.index('/* ---- for you: Just for You lanes ---- */'):fy_js.index('/* ---- end for you ---- */')].rstrip() + '\n/* ---- end for you ---- */\n'

def block(name, a, b):
    t = read('lib', name)
    return t[t.index(a):t.index(b)].rstrip() + '\n' + b + '\n'
qty = block('qty.js', '/* ---- qty: ingredient amounts ---- */', '/* ---- end qty ---- */')
conv = block('convert.js', '/* ---- convert: units and temperatures ---- */', '/* ---- end convert ---- */')
dupes = block('dupes.js', '/* ---- duplicates: same link, or looks like one you have ---- */', '/* ---- end duplicates ---- */')
cookm = block('cookmode.js', '/* ---- cook mode: prep list and step ingredients ---- */', '/* ---- end cook mode ---- */')
tech = block('techniques.js', '/* ---- techniques: cooking technique and troubleshooting cards ---- */', '/* ---- end techniques ---- */')
books = block('books.js', '/* ---- books: files, page text and recipes in books ---- */', '/* ---- end books ---- */')
pics = block('pictures.js', '/* ---- pictures: which picture goes with which recipe, and the food collection ---- */', '/* ---- end pictures ---- */')
qual = block('quality.js', '/* ---- quality: what Discover may show ---- */', '/* ---- end quality ---- */')

sys.path.insert(0, os.path.join(ROOT, 'tools'))
import app_parts
app = app_parts.load()
start = '/* the same text reader the recipe reader uses, for pasted recipe text */\n'
end = '/* ---------- add / edit ---------- */'
a = app.index(start) + len(start)
b = app.index(end)
app = app[:a] + caption + '\n/* the same ingredient reader the tests use, for "What can I cook?" */\n' + pantry + '\n' + kitchen + '\n' + holidays + '\n' + syncer + '\n' + printer + '\n' + foryou + '\n' + qty + '\n' + conv + '\n' + dupes + '\n' + cookm + '\n' + tech + '\n' + qual + '\n' + books + '\n' + pics + '\n' + app[b:]
app_parts.save(app)  # back into the parts (50-56 are these copies), and tools/app.html
print('Caption reader, ingredient matcher, kitchen help, holidays, the sync engine, print, Just for You lanes and the Batch 3 libs (amounts, units, duplicates, cooking, tips) copied into tools/app/ (and tools/app.html)')
