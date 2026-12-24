# YumYum (yumyumtumtum)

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
