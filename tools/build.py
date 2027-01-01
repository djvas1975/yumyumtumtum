"""Builds the installable yumyumtumtum phone app from the same file the claude.ai version uses.

The app's source is the parts in tools/app/ (see tools/app_parts.py). This script first joins them into
tools/app.html (and stops if tools/app.html was edited by hand), then builds from it.

    python3 tools/make_icons.py   # only when the icon changes
    python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/

Writes to the repo root: index.html, manifest.webmanifest, sw.js, icons/, README.md, .nojekyll
"""
import hashlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "app.html")
DIST = os.path.abspath(os.path.join(HERE, ".."))
BASE = sys.argv[1].rstrip("/") + "/" if len(sys.argv) > 1 else ""

# the same small reset the claude.ai page wrapper provides
RESET = (":root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);"
         "padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}"
         "img{max-width:100%}[hidden]{display:none!important}")


def build_index():
    src = open(APP, encoding="utf-8").read()
    cut = src.index('<div id="app">')
    head, body = src[:cut], src[cut:]
    return ("<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content\">\n"  # 3.1: Android's keyboard makes the page shorter instead of covering Yum it
            "<meta name=\"description\" content=\"Dave's recipe box: save recipes and cooking videos from anywhere.\">\n"
            "<link rel=\"manifest\" href=\"manifest.webmanifest\">\n"
            "<link rel=\"icon\" type=\"image/png\" sizes=\"192x192\" href=\"icons/icon-192.png\">\n"
            "<link rel=\"apple-touch-icon\" href=\"icons/icon-192.png\">\n"
            f"<style>{RESET}</style>\n{head}</head>\n<body>\n{body}\n</body>\n</html>\n")


def pic(rel):
    """An icon's address with a fingerprint of the picture (icons/icon-512.png?v=1a2b3c4d).

    Since Chrome 144 (Jan 2026), an installed app's icon only updates when the icon's address in the manifest
    changes; a new picture saved under the same name is ignored. The fingerprint changes whenever the picture
    does, so a new icon reaches installed phones without renaming files.
    """
    try:
        with open(os.path.join(DIST, rel), "rb") as f:
            return rel + "?v=" + hashlib.sha256(f.read()).hexdigest()[:8]
    except OSError:
        return rel


def build_manifest():
    return {
        "id": BASE or "./",
        "name": "YumYum",
        "short_name": "YumYum",
        "description": "Save recipes and cooking videos from TikTok, Instagram, YouTube, and any website.",
        "start_url": BASE or "./",
        "scope": BASE or "./",
        "display": "standalone",
        "orientation": "any",  # 0.5a: the tablet can turn sideways (phones too, like any app)
        "background_color": "#0F0C0A",  # 3.1: the dark app's own color, so the phone's button bar and opening screen match it
        "theme_color": "#0F0C0A",
        "categories": ["food", "lifestyle"],
        "icons": [
            {"src": pic("icons/icon-192.png"), "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": pic("icons/icon-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": pic("icons/icon-maskable-192.png"), "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
            {"src": pic("icons/icon-maskable-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
        "shortcuts": [
            {"name": "Save a recipe", "short_name": "Save", "url": (BASE or "./") + "?add=1",
             "icons": [{"src": pic("icons/shortcut-add.png"), "sizes": "96x96", "type": "image/png"}]},
            {"name": "What can I cook?", "short_name": "What can I cook", "url": (BASE or "./") + "?cook=1",
             "icons": [{"src": pic("icons/shortcut-cook.png"), "sizes": "96x96", "type": "image/png"}]},
            {"name": "Grocery list", "short_name": "Grocery list", "url": (BASE or "./") + "?go=list",
             "icons": [{"src": pic("icons/shortcut-list.png"), "sizes": "96x96", "type": "image/png"}]},
            {"name": "Timers", "short_name": "Timers", "url": (BASE or "./") + "?go=timers",
             "icons": [{"src": pic("icons/shortcut-timer.png"), "sizes": "96x96", "type": "image/png"}]}
        ],
        # Android sends shared links in "text" (sometimes "title"); the app reads all three. Since v2.3 a video file can
        # be shared too, and since v2.4 pictures (a screenshot of a caption, a photo of a cookbook page), which needs a
        # form post: the service worker (sw.js, "share-in") keeps them for the app and sends links on to
        # ./?title=&text=&url= exactly like before. (The field was "video" before 2.4; sw.js reads every file it gets.)
        # MIME types only (v2.4.1): Chrome builds the installed app's Android intent filters from this list, and those
        # take MIME types; file endings like ".mp4" (in since v2.3) can make the update fail or drop the share target.
        # sw.js still tells pictures from videos by type or file name.
        "share_target": {
            "action": (BASE or "./") + "share-in",
            "method": "POST",
            "enctype": "multipart/form-data",
            "params": {"title": "title", "text": "text", "url": "url",
                       "files": [{"name": "media", "accept": ["image/*", "video/*"]}]},
        },
    }


SW = """// yumyumtumtum offline support. VERSION changes on every build so phones pick up updates.
const VERSION = 'yyt-__VERSION__';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
// 0.5a: only the real YumYum gets a working service worker. Anywhere else (a Vercel preview, a local copy) this worker
// takes nothing over and answers no share: it only removes itself and YumYum's own saved copies (yyt- and share-in) from
// that address. It never touches saved recipes (they're in IndexedDB) or another app's worker or caches (Artistry's are
// bng-, under /crafts/). The browser tests swap '__test_host__' for 'localhost', like the check at the top of index.html.
const REAL_HOSTS = ['djvas1975.github.io', 'yumyumtumtum.vercel.app', 'yumyumtumtum-yumyumtumtum.vercel.app', 'yumyumtumtum-git-main-yumyumtumtum.vercel.app', '__test_host__'];
const PREVIEW = REAL_HOSTS.indexOf(self.location.hostname) < 0;
if (PREVIEW) {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => {
    e.waitUntil(caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('yyt-') || k === 'share-in').map(k => caches.delete(k))))
      .then(() => self.registration.unregister()));
  });
}
// everything below is the real app's service worker, unchanged; a preview never adds these handlers
if (!PREVIEW) {
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('yyt-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// a timer's notification: Stop, +1 min, or a tap on it (stops the alarm and opens the timers)
self.addEventListener('notificationclick', e => {
  const d = (e.notification && e.notification.data) || {};
  e.notification.close();
  if (!d.timer) return;
  const msg = {timer: e.action || 'open', id: d.timer};
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    list.forEach(c => c.postMessage(msg));
    const c = list[0];
    if (c) return msg.timer === 'open' && 'focus' in c ? c.focus() : undefined;
    return self.clients.openWindow('./?go=timers');
  }));
});
// Share > YumYum (a link, since v2.3 a video, since v2.4 up to 4 pictures) arrives as a form post to ./share-in. GitHub
// Pages can't take a post, so it's answered here: a video or pictures are kept in the "share-in" cache for the app to
// pick up, and the app opens at ./?title=&text=&url=(&video=1 or &image=N), the same address a shared link always used.
async function shareIn(req) {
  const q = new URLSearchParams();
  try {
    const fd = await req.formData();
    ['title', 'text', 'url'].forEach(k => { const v = fd.get(k); if (typeof v === 'string' && v.trim()) q.set(k, v.trim().slice(0, 2000)); });
    const files = [];
    for (const [, v] of fd.entries()) if (v && typeof v !== 'string' && v.size) files.push(v);
    const isPic = f => /^image\\//.test(f.type || '') || /\\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || '');
    const c = await caches.open('share-in');
    const vid = files.find(f => !isPic(f));
    if (vid) {
      await c.put(new URL('./shared-video', self.registration.scope).href, new Response(vid, {headers: {'content-type': vid.type || 'video/mp4', 'x-name': encodeURIComponent(vid.name || 'video.mp4')}}));
      q.set('video', '1');
    } else {
      const pics = files.filter(isPic).slice(0, 4);
      for (let i = 0; i < pics.length; i++) {
        await c.put(new URL('./shared-image-' + i, self.registration.scope).href, new Response(pics[i], {headers: {'content-type': pics[i].type || 'image/jpeg', 'x-name': encodeURIComponent(pics[i].name || 'picture.jpg')}}));
      }
      if (pics.length) q.set('image', String(pics.length));
    }
  } catch (err) {}
  const qs = q.toString();
  return Response.redirect(new URL('./' + (qs ? '?' + qs : ''), self.registration.scope).href, 303);
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-in')) { e.respondWith(shareIn(req)); return; }
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // the app page: try the network first so updates show up, fall back to the saved copy offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // the Library's reader (3.0): these files never change under one address (vendor/r1, r2…), so a saved copy is always right.
  // Kept apart from the app's own copies, so an update doesn't throw them away and books still open offline
  if (url.origin === location.origin && /\\/vendor\\/r\\d+\\//.test(url.pathname)) {
    e.respondWith(caches.open('yylib-1').then(c => c.match(req.url).then(hit => hit || fetch(req).then(res => { if (res.ok && res.status === 200) c.put(req.url, res.clone()); return res; }))));
    return;
  }
  // app files and fonts: answer from the saved copy right away, refresh it in the background
  if (url.origin === location.origin || /(^|\\.)fonts\\.(googleapis|gstatic)\\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});
}
"""

README = """# YumYum (yumyumtumtum)

Dave's personal recipe box. Save recipes and cooking videos from TikTok, Instagram,
YouTube, Facebook, Pinterest, or any website, organize them into collections, and
tap through to the original when it's time to cook.

## Put it on an Android phone
1. Open the site address in **Chrome**.
2. Tap **Install** on the Home tab (or Chrome's menu, then **Install app**).
3. The YumYum icon shows up on the home screen and in the app drawer.

After it's installed, tap **Share** in TikTok, Instagram, YouTube, or Chrome and pick
**YumYum** to save that link. Long-press the icon for quick **Save**,
**What can I cook?**, **Grocery list**, and **Timers** shortcuts.

## What can I cook?
Tap **What can I cook?** on the Home tab and add what's in your kitchen. It shows your
saved recipes and new ones from the recipe sites that you can make, with what's missing
for each. Suggestions lean toward what you save, cook, rate, and skip, and anything on
your **Foods you don't eat** list (Me tab) never gets suggested.

## Grocery list
On any recipe, tap **Add to grocery list**. What's already in your kitchen gets checked
off, so only what you need goes on the list. The **List** tab keeps it by store section
or by recipe, and you can add anything else too. Tap **Done shopping** to move what's in
the cart into your kitchen.

## Where recipes are stored
On the phone itself (works offline). If **Sync & backup** is turned on (Me tab), a
copy also goes to a private Vercel Blob store in Dave's own Vercel account, under your
own code, so your phone and tablet stay the same and you can get your recipes back on a
new phone. **Me > Download backup** saves a file you keep yourself.

## Files
- `index.html` the app
- `manifest.webmanifest` name, icon, share menu, and shortcut settings
- `sw.js` offline support
- `icons/` app icons
- `tools/` the app source (the parts in `tools/app/`, joined into `app.html`) and the scripts that build this folder from it
"""


def join_parts():
    """tools/app.html = the parts in tools/app/ joined, byte for byte."""
    sys.path.insert(0, HERE)
    import app_parts
    if app_parts.hand_edited():
        sys.exit("tools/app.html was changed by hand. Move the change into the matching part in tools/app/ "
                 "(python3 tools/app_parts.py split cuts the edited file into parts), then build again.")
    app_parts.write_joined(app_parts.load())


def main():
    join_parts()
    os.makedirs(os.path.join(DIST, "icons"), exist_ok=True)
    with open(os.path.join(DIST, "index.html"), "w", encoding="utf-8") as f:
        f.write(build_index())
    with open(os.path.join(DIST, "manifest.webmanifest"), "w", encoding="utf-8") as f:
        json.dump(build_manifest(), f, indent=2)
    with open(os.path.join(DIST, "sw.js"), "w", encoding="utf-8") as f:
        f.write(SW.replace("__VERSION__", time.strftime("%Y%m%d-%H%M%S")))
    with open(os.path.join(DIST, "README.md"), "w", encoding="utf-8") as f:
        f.write(README)
    open(os.path.join(DIST, ".nojekyll"), "w").close()
    print("built", DIST, "base:", BASE or "(relative)")


if __name__ == "__main__":
    main()
