"""The app's source lives in parts (tools/app/), split along the section comments of the old single file.

tools/app.html is the parts joined end to end, byte for byte, with nothing added between them. It stays in the repo
as the built copy (like index.html), so its history and every reader of it keep working. Edit the parts, never
tools/app.html: build.py joins them and stops if tools/app.html was changed by hand.

    python3 tools/app_parts.py check            # the parts join to tools/app.html exactly
    python3 tools/app_parts.py check <commit>   # ...and to tools/app.html at that commit (needs git)
    python3 tools/app_parts.py split            # cut tools/app.html into parts (only to redo the split)

Other scripts use load() and save(text): save() cuts the text at the same markers, writes the parts and the joined
tools/app.html, and records the joined file's SHA-256 in tools/app/JOINED.sha256.
"""
import hashlib
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
APP = os.path.join(HERE, 'app.html')
DIR = os.path.join(HERE, 'app')
STAMP = os.path.join(DIR, 'JOINED.sha256')

# Each part starts at a line of the file. ('line', text, n): the n-th line that is exactly `text`;
# ('after', text, n): the line after it. A marker that isn't found the right number of times stops the split.
PARTS = [
    ('00-head.html', None),
    ('01-styles.css', ('after', '<style>', 1)),
    ('02-body.html', ('line', '</style>', 1)),
    ('10-base.js', ('after', '<script>', 2)),
    ('20-views.js', ('line', '/* ---------- views ---------- */', 1)),
    ('21-navigation-sheets.js', ('line', '/* ---------- navigation ---------- */', 1)),
    ('30-reader.js', ('line', '/* ---------- recipe reader (installed phone app) ---------- */', 1)),
    ('31-timers.js', ('line', '/* ---------- timers: up to 4 at once; they keep going with the screen off and ring when done ---------- */', 1)),
    ('32-video-player.js', ('line', "/* ---------- the recipe's video in a floating player you can drag out of the way ---------- */", 1)),
    ('33-copy-page.js', ('line', "/* ---------- copy it from the page: when a site won't let the reader in at all ---------- */", 1)),
    ('34-no-steps-similar.js', ('prefix', '/* ---------- recipes with no written steps:', 1)),
    ('40-taste.js', ('prefix', '/* ---------- taste: learns what you like', 1)),
    ('41-discover.js', ('prefix', '/* ---------- discover: free recipes', 1)),
    ('42-cook.js', ('prefix', '/* ---------- what can I cook:', 1)),
    ('43-kitchen-ui.js', ('prefix', '/* ---------- swaps and cookware tips on the recipe page', 1)),
    ('44-holidays-ui.js', ('prefix', '/* ---------- holidays & seasons (v2.6)', 1)),
    ('45-categories.js', ('prefix', '/* ---------- recipe categories:', 1)),
    ('46-grocery.js', ('prefix', '/* ---------- grocery list:', 1)),
    # 50-59: copied in from lib/ by tools/sync_caption.py; edit the lib file, not these parts
    ('47-servings-units.js', ('prefix', '/* ---------- servings and units on the recipe page (Batch 3', 1)),
    ('48-my-kitchen.js', ('prefix', '/* ---------- my kitchen: the equipment you have', 1)),
    ('49-cook-mode.js', ('prefix', '/* ---------- cooking mode (Batch 3', 1)),
    ('50-lib-captions.js', ('line', '/* the same text reader the recipe reader uses, for pasted recipe text */', 1)),
    ('51-lib-pantry.js', ('line', '/* the same ingredient reader the tests use, for "What can I cook?" */', 1)),
    ('52-lib-kitchen.js', ('line', '/* ---- kitchen help: swaps and cookware tips ---- */', 1)),
    ('53-lib-holidays.js', ('line', '/* ---- holidays: food holidays and seasons ---- */', 1)),
    ('54-lib-sync.js', ('line', '/* ---- sync engine (lib/sync.js) ---- */', 1)),
    ('55-lib-print.js', ('line', '/* ---- print: one recipe on paper ---- */', 1)),
    ('56-lib-foryou.js', ('line', '/* ---- for you: Just for You lanes ---- */', 1)),
    ('57-lib-qty-convert.js', ('line', '/* ---- qty: ingredient amounts ---- */', 1)),
    ('58-lib-dupes-cook.js', ('line', '/* ---- duplicates: same link, or looks like one you have ---- */', 1)),
    ('59-lib-techniques.js', ('line', '/* ---- techniques: cooking technique and troubleshooting cards ---- */', 1)),
    ('59b-lib-quality.js', ('line', '/* ---- quality: what Discover may show ---- */', 1)),
    ('59c-lib-books.js', ('line', '/* ---- books: files, page text and recipes in books ---- */', 1)),
    ('59d-lib-pictures.js', ('line', '/* ---- pictures: which picture goes with which recipe, and the food collection ---- */', 1)),
    ('60-editor.js', ('line', '/* ---------- add / edit ---------- */', 1)),
    ('61-kept-form.js', ('prefix', '/* ---------- v2.4.1: keep an unsaved Save/Edit form', 1)),
    ('62-fill-video-screenshot.js', ('prefix', '/* ---------- fill in from a video (Gemini', 1)),
    ('63-fill-undo-photo.js', ('prefix', '/* v2.4.1 screenshot fill-in: Undo.', 1)),
    ('64-inbox.js', ('prefix', '/* ---------- recipe inbox (Batch 3', 1)),
    ('65-dupes-ui.js', ('prefix', '/* ---------- duplicate check (Batch 3', 1)),
    ('66-tips.js', ('prefix', '/* ---------- technique and troubleshooting tips', 1)),
    ('67-discover-tab.js', ('prefix', '/* ---------- Discover tab (3.0)', 1)),
    ('68-library.js', ('prefix', '/* ---------- the Library (3.0 preview 3)', 1)),
    ('69-reader.js', ('prefix', '/* ---------- the reader (3.0 preview 3)', 1)),
    ('69b-recipe-pictures.js', ('prefix', '/* ---------- recipe pictures (3.2)', 1)),
    ('70-backup.js', ('line', '/* ---------- backup ---------- */', 1)),
    ('71-sync.js', ('prefix', '/* ---------- cloud backup and sync (0.5b)', 1)),
    ('72-sync-health-restore.js', ('prefix', '/* ---------- Sync health:', 1)),
    ('73-pretend-cloud.js', ('prefix', '/* ---------- the pretend cloud (previews only)', 1)),
    ('80-events.js', ('line', '/* ---------- events ---------- */', 1)),
    ('90-install-boot.js', ('line', '/* ---------- install + sharing (installed phone app only) ---------- */', 1)),
    ('99-end.html', ('line', '</script>', 2)),
]


def sha(b):
    return hashlib.sha256(b).hexdigest()


def _find(lines, marker):
    kind, text, n = marker
    hits = [i for i, l in enumerate(lines)
            if (l.rstrip('\n') == text if kind in ('line', 'after') else l.startswith(text))]
    # strict: the line must appear exactly n times (the n-th is used), so an edit that adds or drops one is caught
    if len(hits) != n:
        raise SystemExit(f'split: expected {n} line(s) matching {kind} {text!r}, found {len(hits)}')
    i = hits[n - 1]
    return i + 1 if kind == 'after' else i


def split(text):
    """[(name, text)] in order; joining the texts gives `text` back exactly."""
    lines = text.splitlines(keepends=True)
    starts = [0] + [_find(lines, m) for _, m in PARTS[1:]]
    if starts != sorted(starts) or len(set(starts)) != len(starts):
        raise SystemExit('split: markers out of order: ' + ', '.join(f'{p[0]}@{s + 1}' for p, s in zip(PARTS, starts)))
    out = []
    for k, (name, _) in enumerate(PARTS):
        end = starts[k + 1] if k + 1 < len(starts) else len(lines)
        out.append((name, ''.join(lines[starts[k]:end])))
    if ''.join(t for _, t in out) != text:
        raise SystemExit('split: the parts do not join back to the same text')
    return out


def names():
    return [n for n, _ in PARTS]


def load():
    """The parts joined: the whole app, exactly as tools/app.html."""
    missing = [n for n in names() if not os.path.exists(os.path.join(DIR, n))]
    if missing:
        raise SystemExit('missing parts in tools/app/: ' + ', '.join(missing))
    extra = sorted(f for f in os.listdir(DIR) if f not in names() and f != os.path.basename(STAMP) and not f.startswith('.'))
    if extra:
        raise SystemExit('tools/app/ has files that are not in PARTS (add them to tools/app_parts.py): ' + ', '.join(extra))
    out = []
    for n in names():
        with open(os.path.join(DIR, n), 'rb') as f:
            out.append(f.read())
    return b''.join(out).decode('utf-8')


def write_joined(text):
    data = text.encode('utf-8')
    with open(APP, 'wb') as f:
        f.write(data)
    with open(STAMP, 'w', encoding='utf-8') as f:
        f.write(sha(data) + '  tools/app.html\n')


def save(text):
    """Write `text` back as parts (cut at the same markers) and as tools/app.html."""
    os.makedirs(DIR, exist_ok=True)
    for name, part in split(text):
        with open(os.path.join(DIR, name), 'wb') as f:
            f.write(part.encode('utf-8'))
    write_joined(text)


def hand_edited():
    """True when tools/app.html isn't the file the parts last produced (someone edited it directly)."""
    if not os.path.exists(APP) or not os.path.exists(STAMP):
        return False
    with open(APP, 'rb') as f:
        now = sha(f.read())
    with open(STAMP, encoding='utf-8') as f:
        was = f.read().split()[0]
    return now != was


def check(commit=None):
    joined = load().encode('utf-8')
    with open(APP, 'rb') as f:
        app = f.read()
    ok = joined == app
    print(f'parts joined   {sha(joined)}  {len(joined)} bytes, {len(names())} parts')
    print(f'tools/app.html {sha(app)}  {len(app)} bytes  ' + ('SAME' if ok else 'DIFFERENT'))
    if commit:
        old = subprocess.run(['git', 'show', f'{commit}:tools/app.html'], cwd=ROOT, capture_output=True, check=True).stdout
        same = joined == old
        print(f'{commit}:tools/app.html {sha(old)}  {len(old)} bytes  ' + ('SAME' if same else 'DIFFERENT'))
        ok = ok and same
    if not ok:
        raise SystemExit('check FAILED')
    print('check passed')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    if cmd == 'split':
        with open(APP, 'rb') as f:
            save(f.read().decode('utf-8'))
        for n in names():
            with open(os.path.join(DIR, n), 'rb') as f:
                print(f'{n:32} {sum(1 for _ in f.read().splitlines()):6} lines')
    elif cmd == 'check':
        check(sys.argv[2] if len(sys.argv) > 2 else None)
    else:
        raise SystemExit(__doc__)
