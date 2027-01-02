# YumYum (formerly yumyumtumtum): project summary and handoff

Dave's personal Yummly-style recipe app, shown as **YumYum** since v1.5 (Sept 30, 2026). Only the name
people see changed: the web addresses, the GitHub repo, the Vercel project, the phone's storage
(IndexedDB `yumyumtumtum`, `yyt-` keys), and the backup format (`app:'yumyumtumtum'`) keep the old
name on purpose, so nothing on other accounts had to change and old backups still restore. It saves recipes and cooking videos from TikTok,
Instagram, YouTube, Facebook, Pinterest, and any recipe website, organizes them, and opens
the original when it's time to cook. Built with Claude, step by step, starting Sept 26, 2026.
**Live is 3.1.1.4** (`main`, `3eb17f0`, Jan 1, 2027, 3:01 PM PT; rollback point `467474a` = 3.1.0.4); read "3.1.1: the phone's Back button" and "YumYum 3.1" below.
**Branch `yumyum-3.2` (from 3.1.1.4, not merged or released): Enhancement 1, pictures for recipes; read "YumYum 3.2: recipe pictures" first.** Since 3.1.1.4 the main development phase is closed: new features need a plan
approved by Dave and ChatGPT first.
Before it: 3.0.0.10 (Dec 29, 2026, `80e9b5b`). Before that: 2.9.3 (Dec 25, 2026). Before that: **2.8.1** (live until then, `main`, Dec 24, 2026, 7:04 PM PT): Batch 2 (Design A+, Just for You lanes and filters,
Holidays & seasons, Search switch, printing, the T-W2 sync fix); see "Release of Batch 2" below. Before it: 2.7.1 (the new
sync, Milestone 0.5b, Dec 23). Branch `batch-3` (not merged or released) holds the Batch 3 candidate, **2.9.3**, on top of
2.8.1: servings and units, My kitchen, cooking mode, the Recipe Inbox, the duplicate check and tips, with the corrective
patches from ChatGPT's QA of 2.9, 2.9.1 and 2.9.2; see "Batch 3" and the two "Batch 3 corrective patch" sections below.

This file is the handoff for a fresh chat. A Claude session that has this GitHub repo reads
it automatically. In any other chat, attach this file and say what you want changed.

---

## Start a fresh chat
1. Best: start a Claude Code session (claude.ai/code) with the repo **djvas1975/yumyumtumtum**
   connected, so Claude can edit, test, and publish changes itself. The Claude GitHub app is
   already installed on Dave's GitHub account with access to all repos.
2. Tell Claude what to change. Claude edits, tests, and pushes to `main`. The app and the
   recipe reader update on their own within about a minute.
3. On the phone, fully close YumYum and reopen it to get the update.

## Where everything lives
| What | Where |
|---|---|
| The app (installed on Dave's Android phone from Chrome) | https://djvas1975.github.io/yumyumtumtum/ |
| Code (public repo, branch `main`) | https://github.com/djvas1975/yumyumtumtum |
| Recipe reader + Discover service (Vercel, free Hobby plan, auto-deploys from GitHub) | https://yumyumtumtum.vercel.app |
| claude.ai copy of the app (private, reader and Discover don't work there) | https://claude.ai/artifact/Jm3hSva7uWbKcXmYypsxje |
| **Artistry** (was Brush & Glue), the painting, crafts, holidays, supplies and music-lessons app for Steph (separate app, same repo and Vercel project; see the end of this file) | https://yumyumtumtum.vercel.app/crafts/ |

Dave's recipes live **on his phone** (the browser's IndexedDB). Since v1.4, **Cloud backup** (Me tab)
copies them automatically to a private Vercel Blob store in his own Vercel account (see "Cloud
backup" below). A new chat still can't see them. Before big changes, Dave can tap **Back up now**.

---

## What the app does (v2.0)
- **Bottom bar:** Home, Search, Yums, +, List (with a count badge), Cook (What can I cook?), Me.
  Cook opened from the tab has no back arrow; opened from Home or a category page it does.
- **Home:** greeting, search pill, quick filter chips, **Just for you** (Discover picks),
  **Holidays & seasons** (v2.6, see below), Recently saved, **Browse by cuisine** (scrollable tiles: Mexican, Asian, Italian, Chinese,
  Japanese, Thai, Korean, Vietnamese, Indian, Greek, Mediterranean, Middle Eastern, American,
  Southern, Cajun, BBQ, Caribbean, French, Spanish), **Browse by category** (Main dishes, Sides,
  Marinades, Appetizers, Soups & stews, Salads, Breakfast, Desserts, Baking, Bread, Drinks),
  saved videos, quick fixes, still want to try, cook it again. "Your collections" was taken off Home in v2.2.1
  (Oct 16, 2026; Dave: "I'm not using this and I continue to scroll past it"); collections still live in Yums > My
  collections and the recipe page's Collections button.
- **Category page** (tap a category tile): "What can I make?" card, Dave's saved recipes in that
  category, and "New ideas for you" from the recipe sites, ranked by his taste.
- **Save a recipe:** the + button, or **Share > yumyumtumtum** from TikTok, Instagram, YouTube,
  Chrome, etc. (Android share target). The link is read automatically: photo, ingredients (with
  groups like "For the sauce"), directions, notes and substitutions, cookware, nutrition,
  times, servings, cuisine, meal type. **Paste recipe text** sorts pasted text into the boxes.
  v2.1.1 (Oct 13, 2026; Dave: "when I hit save it clears out what I filled in"): text left in the Paste recipe text box
  used to be thrown away on Save unless "Sort it into the recipe" was tapped. Now `fSortPasted` runs on its own right
  after a paste (the `paste` event, `insertFromPaste`, or 40+ characters with a line break typed in at once, like the
  keyboard's clipboard chip) and again on Save. Text it can't sort goes in as it is (Ingredients box if empty, else
  notes). A pasted list that starts with an ingredient or a heading is read as `'Pasted recipe\n' + text`, so the
  first ingredient isn't taken as the name and dropped.
- **Recipe page:** hero photo, stats, "Get the full recipe" card, rating, I made this,
  collections, jump chips, checkable ingredients and steps, notes, cookware, nutrition, full
  caption (for videos), "Full recipe on [site]" link, and a button that jumps to the recipe
  card on the original site. The More (⋯) menu has **Fill in missing details from the link**.
  v1.2 adds: a **Swap** button on ingredients that have a known substitute (green when you're
  missing it and have what the swap uses), a green "Swaps you can make with what you have" box
  under the kitchen check, a swap sheet with amounts and **Add to notes**, "N things for this
  recipe are on your list · See them", and **Cookware & tips** (the recipe's own cookware, tips for
  the pans and appliances the directions use, what to use if you don't have one, and USDA safe
  temperatures for the meat in it).
  v1.7 (Oct 10, 2026) adds, all free (no AI): a **What you'll need** checklist at the top of Cookware & tips
  (every pan, appliance and tool, each with "Step 3", "On the recipe's cookware list", "Said in the video",
  "Likely: for draining in step 2", or "Suggested: to check the chicken is done"), and for recipes with **no
  written steps** a Directions section with **What they said in the video** (TikTok only: TikTok's own speech
  captions, "Cookware heard" chips; older saves get a "Listen to the video" button) and **Steps from a similar
  recipe** (the closest recipe on the Discover sites, looked up by itself the first time the page opens: photo,
  site, steps, cookware, "Uses 5 of the 6 foods in the video", See the steps, **Use these steps** (or "Use this
  recipe" when there are no ingredients), Open it, Another, and "Not the right dish?" search). Used steps carry
  a note "These steps are from a similar recipe … not this video · Take them out". Dave picked the free version;
  AI-written steps from a video were offered as a later add-on (needs his own Claude API key).
- **When a site blocks the reader (v1.8, Oct 12, 2026):** first the phone asks the site's own WordPress feed
  (automatic; "Got 11 ingredients and 7 steps (your phone read it from the site)"). If the site says no to the phone
  too, the Save sheet (and the recipe page after "Get it") shows **Copy it from the page instead**: Open the page →
  long-press, Select all, Copy → come back → a prompt "Got the recipe copied?" with one button, **Paste the
  recipe**. YumYum finds the recipe card inside the whole page (ingredients, steps, cookware, notes, time, servings).
  If Android won't share the clipboard, the prompt turns into a box: long-press, Paste, Use it.
  Confirmed on Dave's phone Oct 12, 2026: Eating on a Dime's Deviled Egg Macaroni Salad came in through the phone.
- **Timers (v1.9, Oct 12, 2026):** up to 4 at once. Opened from a small stopwatch button at the top right of Home, the
  stopwatch beside the heart on every recipe page, a time chip in a recipe step ("⏱ 20 min", one tap starts it, named
  "Step 4" with the recipe under it), or long-press the app icon > Timers. While timers run, a small dark pill above
  the bottom bar shows the next one ("9:58 +1"); tap it for the panel. Panel: one-tap presets (1 to 45 min, 1 hr) and
  Other (a big keypad, microwave style); each timer has big +1 min / Pause / Stop (Stop asks for a second tap); tap a
  name to rename. When one finishes: full-screen "Pasta is done! Stop" (tap anywhere), +1 / +5 min, beeping, buzzing,
  and a notification with Stop and +1 min; the lock screen shows the timer in the media controls. The screen stays on
  while the panel is open. Finished timers stay as "Done at 6:11 PM" (Again, +1 min, Clear).
- **Video on the recipe page (v2.0, Oct 12, 2026):** a play button beside the timer button (only when the recipe has a
  video) opens a floating player over the recipe: drag it by its dark top bar anywhere, make it bigger or smaller,
  close it (or tap the play button again). **v2.1:** like Android's own picture-in-picture window, one finger on the video
  moves it, two fingers pinch it to any size, and one tap unlocks the video's own buttons (play, pause, sound) for a few
  seconds (gold outline while unlocked). It keeps playing while you scroll and remembers where you put it. Works for
  TikTok, Instagram reels, YouTube (Shorts are tall), Facebook videos, and a website recipe card's own video.
- **Yums** (rebuilt in v1.3 to be Dave's recipe box): count of recipes and how many made, a search
  pill, six smart collections (All Yums, Favorites, Want to try, Made it, Top rated = 4+ stars,
  30 min or less), **Categories** (the same 10 as Home, as photo tiles with counts; tap for his
  saved recipes in that category), a "N recipes not sorted yet" row when some fit no category,
  **Cuisines** (chips with counts, only ones he has), and **My collections**.
  Every collection page (smart, category, cuisine, or his own) has sort chips (Newest, A to Z, Top
  rated, Most made, Quickest). Category pages add "Find new …", which opens the Home category page
  (What can I make + new ideas).
- **Category on each recipe (v1.3):** the recipe page shows "Category: Main dishes · Change". The
  sheet lets Dave pick one or more; that choice (`r.cats`) wins over the automatic one, and "Let
  the app pick again" clears it.
- **Search:** Dave's own recipes with filters (type, time, status, cuisine, meal, source) and
  sorting, plus a **Find new recipes on Delish, Tasty, and more** button.
- **Discover** (Home > Just for you > See all): free recipes from 66 sites (plus Edamam once Dave adds his free keys),
  search, Newest, and cuisine chips. Tap a card for a full preview, one tap saves it, ✕ = "Not for me".
- **What can I cook?** (green card on Home, or long-press the app icon): Dave adds what's in
  his kitchen (type it, or tap foods). It shows his saved recipes and new ones from the recipe
  sites, each marked "Ready to cook", "Have the main stuff" (only spices missing), or "Need
  honey, gochujang", with category chips (All, Main dishes, Sides, …) and a "Ready to cook only"
  filter. Typing "chicken rice beans cheese" without commas adds four foods. Basics (salt,
  pepper, oil, water, butter, sugar, flour) count as on hand; "Usual spices" can be turned on.
  Recipe pages and Discover previews say "You have 7 of 9. Need … Spices: …".
- **List** (grocery list, v1.1): a recipe page's **Add to grocery list** (and the Discover
  preview's) opens a sheet where foods already in the kitchen are checked off ("Have it") and not
  added, optional and spice lines are marked, needed ones are picked, and "Or swap: … (you have
  it)" shows when a swap is on hand. The list is also stand-alone: type anything ("milk, paper
  towels"). **By aisle** (store sections) or **By recipe** (each recipe's items together, with
  Open recipe; items for two recipes show under both). Items merge when two recipes need the
  same food. Check items into "In the cart"; **Done shopping** moves them into the kitchen list.
  ⋯ menu: share the list as text, clear checked, clear all.
- **Deals were removed in v1.2** (Dave's call, Sept 28, 2026). He may build store deals as a
  separate app that ties into this one later. What was learned is under "Deals (removed)" below.
- **Fill in from a video (v2.3, Oct 17, 2026):** a "Fill in from a video" button under the Link box on Save a recipe and
  Edit recipe. Pick a video saved on the phone (a TikTok or reel saved to the gallery), or with a YouTube link "Fill in from
  this video". Google's **Gemini** (free tier, Dave's own key in Vercel) watches and listens and writes the name,
  ingredients (with ## headings), steps, tips, cookware, time, servings, cuisine and meal. A preview card shows it first
  ("It guessed: …", "This replaces what's in Ingredients now", "Adds a picture from the video as the photo"); nothing is
  filled in until **Use it**. Share a video from the gallery to YumYum and it starts by itself. The recipe page then says
  "Gemini wrote this from the video. Check the amounts before you cook." See "Fill in from a video: how it works" below.
- **Fill in from a screenshot (v2.4, Nov 21, 2026):** Dave's Instagram reel was shown only to people signed in, so no
  reader can get it from the link (see the Instagram notes below), and he asked for "something that will automatically do
  this". The closest a web app can get: a "Fill in from a screenshot" button beside "Fill in from a video" (pick 1 to 4
  pictures), and **Share > YumYum** from a screenshot or the gallery, which opens Save a recipe and starts by itself.
  Gemini reads the caption (or a photo of a cookbook or magazine page) and the same preview card and **Use it** follow. The
  recipe page then says "Gemini read this from a screenshot or photo." See "Fill in from a screenshot: how it works" below.
- **Screenshot rescue (v2.4.1, Nov 21, 2026):** ChatGPT (project manager) wrote the spec, Dave approved "option A+". An empty
  form now **fills in by itself** from a screenshot (no Use it), with **Undo**; a form that already has Ingredients or Directions
  still shows the preview and waits for Use it. Recipes in Spanish (or any language) come back in English with amounts, units
  and temperatures kept as written ("Translated from Spanish"). An Instagram link YumYum can't read shows **Can't read this
  recipe?** with **Open in Instagram** (the Instagram app itself) and **Use my screenshot**. The unsaved form survives a trip to
  Instagram, even if Android closes YumYum meanwhile, and a screenshot shared to YumYum lands in it with the reel link kept.
  See "Screenshot rescue: how it works" below.
- **Screenshot recipes like the rest (v2.5, Nov 21, 2026; Dave: "I want these screenshot recipes to be as if the app like the
  rest… I want the app to do a majority of the work"; he picked ideas 1-5 of the brainstorm, "Ok go"):** a link copied in
  Instagram (Share, Copy link) comes along by itself; Gemini cuts the **dish photo** out of the screenshot; the recipe shows
  **Instagram and @creator** like a linked one (with no link, "See @creator on Instagram" opens their page); Play and View on
  Instagram open the **Instagram app** for reels only signed-in people can see (no useless "Get it" card); a screenshot with no
  steps gets **Steps from a similar recipe**. See "Screenshot recipes like the rest: how it works" below.
- **Dish photo fix (v2.5.1, Nov 21, 2026; Dave: "It worked but didnt add a photo"):** his Adobo Pork caption screenshot came
  back with no photo and no creator. Gemini must now always answer who posted it, the app, the language and the photo
  (optional answers can be skipped). When a screenshot has no food in it, the filled card says "No photo of the dish in this
  screenshot" with **Add a photo**: pause the video on the food, screenshot it, pick it, and only the photo is cut out and
  added (the recipe boxes aren't touched). A food-only screenshot on a filled form, and "Just add the photo" on the preview,
  do the same.
- **Holidays & seasons (v2.6, Nov 21, 2026; Dave: "Add holiday/seasonal section"):** a Home row with the holidays in the
  next 45 days ("Thanksgiving · Thursday", "Christmas · In 33 days", "3 saved"), the season ("Fall · Now through Dec 20"),
  and All holidays. A holiday's page: its date and countdown, **Your <holiday> recipes** (saved ones whose name or tags say
  so, or saved from that page), **Ideas for <holiday>** from the recipe sites with course chips (Thanksgiving: Turkey &
  mains, Sides, Pies & desserts, Leftovers), and Coming up. 17 food holidays (New Year's, Super Bowl, Valentine's, St.
  Patrick's, Easter, Cinco de Mayo, Mother's Day, Memorial Day, Father's Day, Fourth of July, Labor Day, Mexican
  Independence Day, Halloween, Día de los Muertos, Thanksgiving, Hanukkah, Christmas) and 4 seasons. See "Holidays &
  seasons: how it works" below.
- **Sync & backup (v2.2, Oct 16, 2026; was Cloud backup):** Dave asked for his phone and tablet to "save and use on both
  devices using same account". The same code on both keeps recipes, photos, collections, kitchen, grocery list, name and
  taste the same; changes show up on the other within a few minutes, and right away when it's opened. A second device:
  Me > Sync & backup > **I have a code** > type the code > Connect (both devices' recipes end up on both; nothing is
  deleted). More: See my code, Bring back an older copy, Turn off sync on this device. See "Sync between devices" below.
- **Cloud backup (v1.4, Me tab):** Turn on shows a recovery code (YUM-XXXX-XXXX-XXXX-XXXX) to save,
  then it backs up by itself; Back up now; More (see my code, restore, turn off); Restore from cloud
  on a new phone (type the code, pick Latest or a day's copy). Dave chose Vercel only (no OneDrive:
  Microsoft makes web apps sign in again every 24 hours, and personal accounts report being blocked
  from registering apps in Azure).
- **Family (v1.6):** Dave's family can use the same app link. Each phone keeps its own recipes,
  kitchen, grocery list, and taste; updates reach everyone. New installs start with no name and a
  "Welcome to YumYum! What should we call you?" card on Home (Skip sets `nameSkip`). Me > **Share
  YumYum** sends the link with install steps. Each person's cloud backup is separate (own code, own
  folder). iPhone: works in Safari via Share > Add to Home Screen, but iOS doesn't support the
  Share-menu target (firt.dev PWA iOS notes: share_target ❌), so they copy a link and use + instead.
  Not tested on an iPhone yet.
- **Me:** name, stats, **What it's learned you like** (taste chips, **Foods you don't eat**
  list, Start over), backup and restore, remove examples, storage info.
- Works offline once installed (service worker). Long-press the icon for Save, What can I cook, Grocery list, and Timers shortcuts.

## How it's built
| File | Purpose |
|---|---|
| `tools/app/` | **The app's source: edit these parts** (since Batch 2 prep, Dec 23, 2026). 34 files split along the old single file's section comments: `00-head.html`, `01-styles.css`, `02-body.html`, `10-base.js` … `90-install-boot.js`, `99-end.html`. Parts 50-54 are copies of `lib/` made by tools/sync_caption.py (edit the lib file). Joined end to end, byte for byte, they are `tools/app.html`. |
| `tools/app.html` | The parts joined (vanilla JS, CSS, views, storage, Discover, taste profile). Kept in the repo as the built copy, like index.html; **don't edit it by hand**: build.py joins the parts first and stops if this file was changed directly (it compares with `tools/app/JOINED.sha256`). |
| `tools/app_parts.py` | The split and join: `python3 tools/app_parts.py check [commit]` proves the parts join to tools/app.html (and to that commit's tools/app.html); `split` cuts an edited tools/app.html back into parts. A part starts at a marker line (`PARTS`); a marker that's missing or appears twice stops it. build.py, sync_caption.py and make_photo_icons.py use its `load()`/`save()`. |
| `tools/build.py` | Wraps app.html into `index.html` and writes `manifest.webmanifest`, `sw.js` (new cache version each build), `README.md`, `.nojekyll`. |
| `index.html`, `manifest.webmanifest`, `sw.js` | Built output. Don't edit by hand. |
| `api/recipe.js` | Recipe reader: `GET /api/recipe?url=...` (add `&debug=1` for a trace). `POST /api/recipe` with `{url, html, ld, title, image, site}` sorts a WordPress post the phone read itself (`parseSent` -> `parsePage`, the same parser as websites, plus `cardLists` for cards with no structured data). |
| `api/discover.js` | Discover: `GET /api/discover?q=...` (no q = newest). Options: `sites=delish,tasty`, `n=8`, `debug=1`, `all=1`. |
| `api/image.js` | Photo proxy: `GET /api/image?url=...` (falls back to the Internet Archive). |
| `api/backup.js` | Cloud backup and sync to the private Vercel Blob store: `POST ?op=save&day=&daily=1[&if=<etag>|none]`, `GET ?op=pull&have=<etag>`, `POST ?op=photo&id=`, `GET ?op=info`, `GET ?op=get&day=latest|<day>`, `GET ?op=photo&id=`. Header `x-backup-key` = the recovery code. Each code gets its own folder `backup/u/<first 32 hex of sha256("yyt:"+code)>/`; at most `MAX_PEOPLE` (10) codes can start one (`backup/_people.json`, hashes only), so strangers can't fill the store. No store yet: `{ok:false, needsSetup:true}`. Uses `@vercel/blob` (package.json). Artistry uses the same endpoint with `&app=artistry` (see the Artistry cloud backup section). |
| `api/video.js` | Fill in from a video with Gemini (free tier). `POST ?op=start` {size,type} -> Gemini's one-time upload address (the phone sends the file there itself); `op=state` {name}; `op=make` {name or youtube, dur, title, caption} -> the recipe as JSON (the video is deleted after); `op=drop` {name}; since v2.4 `op=image` {images:[{data (base64), type}], title, caption} (up to 8 pictures, 1.6 MB each, 3.3 MB together) -> the same recipe JSON (since v2.4.1 plus `language`, '' when English; since v2.5 plus `creator` "@name", `app`, and `photo` {pic, box}). `GET /api/video/<anything>?op=selftest[&only=upload|youtube|image][&yt=<id>][&img=<picture on github.io or vercel.app>]` runs it all with the real key on a sample clip, a YouTube Short and `tests/fixtures/caption-shot.jpg` (a made-up caption screenshot). Key: `GEMINI_API_KEY` (Vercel Secret). Models: `GEMINI_MODEL` or gemini-3.6-flash, gemini-3.8-flash, gemini-3-flash-preview (next one on a 429/404 or when one takes too long); pictures use `PIC_MODELS` (lite first) before those. |
| `api/cook.js` | What can I cook: `GET /api/cook?q=chicken|chicken rice&have=chicken,rice&b=salt,…&x=mexican` (up to 8 searches split on `|`; `have` picks which recipes to read and sorts the answer; `x` adds cuisine sites; `n` default 44, max 48; `debug=1` shows each site, page, and how each recipe matched). Returns `{title,url,image,source,sourceName,ingredients,category,cuisine,totalTime,servings}`. |
| `lib/pantry.js` | Ingredient reader and kitchen matcher (about 210 foods, longest match wins, families like "beans" or "broth", spices kept apart), `splitFoods` for typed lists, `recipeCats` (recipe categories), `AISLES`/`aisleOf` (grocery store sections), and `foodName` (a list item uses the recipe's words: "Potato starch", not "Cornstarch"). |
| `lib/sync.js` | (0.5b branch) The sync engine, no network: hybrid clock (`hlcNow`, `hlcSeen`, `clockFix`), stamps (`stampEdit`, `stampOf`, `_y.at`/`_y.b` for 2.6 edits), three-way merge (`mergeRecord`, `mergeBox`, `mergeSettings`, `mergeItems`), Made it log (`madeAdd`, `madeUndo`, `mergeMade`), review answers (`dismissAlt`), lineage (`nextChain`, `hasWid`, `lostWrite`), `shrinkCheck`, `boxSig`, `health`. Copied into app.html by tools/sync_caption.py (as `YSync`). Tests: tests/sync-engine.test.js. |
| `lib/pictures.js` | (3.2) Which picture goes with which recipe, photos on scanned pages, and the food collection's list and matching (`YPic`). |
| `lib/holidays.js` | Food holidays and seasons (v2.6): `HOLIDAYS` (date rule, days, emoji, colors, food words `kw`, `courses` = [key, label, category, searches]), `HOL_SEASONS`, `holNext`, `holSeason`, `holUpcoming`, `holWhen`, `holMatch`, `holQueries`. Copied into app.html by tools/sync_caption.py. |
| `lib/kitchen.js` | Ingredient swaps (`SWAPS`, `swapFor(line)`, `swapHave(option, pantry)`), cookware tips (`TOOLS`, `TEMPS`, `toolsFor(recipe)`), and the What you'll need list (`GEAR`, `GEAR_LIKELY`, `gearFor(recipe)`, `gearHeard(text)`). Sources are listed at the top of the file. |
| `api/similar.js` | Steps from a similar recipe: `GET /api/similar?q=<dish>&ing=<food ids>&skip=<url|url>` (`debug=1` for each site and score). Searches the Discover sites, reads the closest 6 recipe cards (`readRecipe` from api/recipe.js), returns up to 3 with steps. |
| `lib/parse.js` | Shared helpers: safe fetching, HTML and JSON-LD reading, **caption parser**, `recipeFromPage` (a whole copied page -> its recipe card), archive fallback. |
| `tools/sync_caption.py` | Copies the caption parser (lib/parse.js), the kitchen matcher (lib/pantry.js), and kitchen help (lib/kitchen.js) into app.html. |
| `tests/reader.test.js`, `tests/captions.test.js`, `tests/cook.test.js`, `tests/list.test.js`, `tests/kitchen.test.js`, `tests/backup.test.js`, `tests/similar.test.js`, `tests/timers.test.js` | Offline tests with fake pages, real captions, ingredient matching, grocery sections and names, swaps, cookware tips and the What you'll need list, cloud backup and sync with a fake Blob store, and similar-recipe matching with fake recipe sites. |
| `tests/discover.test.js`, `tests/holidays-yum.test.js` | Discover's Edamam source with a fake internet (off without keys, the key never in debug answers, paywalls and roundups left out, never used by What can I cook), and the holiday dates, countdowns, matching and searches. |
| `tests/holidays.playwright.js` | Holidays & seasons on a phone screen with the clock at Nov 21, 2026 and a pretend Discover (tiles, Thanksgiving page, course chips, saving files it under the holiday, Edamam credit, All holidays, a season, dark mode). About 20 seconds; not in the quick list. |
| `tests/video.test.js` | Fill in from a video: the real api/video.js with a pretend Gemini (start, model fallback on a used-up free limit, tidying Gemini's answer, quote-blocked retry, YouTube, delete after, health check). |
| `tests/video.playwright.js` | The button, sending, preview, Use it, the recipe-page note, YouTube, errors, Cancel, a dropped upload, dark mode, and Share > YumYum (a video, a screenshot, and a plain link) through the real service worker; since v2.4 also Fill in from a screenshot (sizes sent, a long screenshot cut in pieces, a camera photo made smaller, no recipe, not a picture, dark mode); since v2.4.1 the screenshot rescue (fills by itself, Undo, the Instagram card on an Android phone, the kept form); since v2.5 the copied link, the dish photo cut out, @creator, the Instagram app links and similar steps (Playwright + ffmpeg, about two minutes; not in the quick list). Run after building when this feature changes. |
| `tests/sync.playwright.js` | A phone and a tablet syncing through the real api/backup.js on a pretend Blob store (Playwright, about a minute; not in the quick list). Run after building when sync changes. |
| `package.json`, `package-lock.json` | Only for Vercel: the `@vercel/blob` SDK used by api/backup.js. Since 0.5a pinned to exactly **2.9.0** with a lockfile, so every build uses the same SDK (before, `^2.8.0` with no lockfile took the newest 2.x on each build; 2.9.0 came out Nov 9, 2026, so the Nov 21 build most likely had it). Tests fake the store either way. (npm's registry refused `@vercel/blob` inside Claude sessions on Sept 29, 2026; it worked Dec 20.) |
| `vercel.json` | Function time limits (reader 60 s, Discover 30 s, cook 45 s, backup 30 s, similar 30 s, video 180 s; Hobby with Fluid compute allows up to 300 s), and `/api/video/:tag` -> `/api/video` for live checks. |
| `icons/` | App icons. `tools/make_photo_icons.py` makes the current ones from `tools/icon-art.jpg`. |

Browsers can only call the reader from the app's own site (CORS allows https://djvas1975.github.io),
so other websites can't use it as a free proxy. Direct requests with no browser origin (like
Claude's WebFetch checks) still work. It refuses private or internal addresses.

## Making a change (the routine)
1. Edit the parts in `tools/app/` for the app (not tools/app.html, which build.py rewrites from them), or `api/` and `lib/` for the reader or Discover.
2. If the caption section of `lib/parse.js`, or anything in `lib/pantry.js`, `lib/kitchen.js` or `lib/holidays.js`, changed, run `python3 tools/sync_caption.py`.
3. Build: `python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/`
4. Test: `node tests/reader.test.js && node tests/captions.test.js && node tests/cook.test.js && node tests/list.test.js && node tests/kitchen.test.js && node tests/backup.test.js && node tests/similar.test.js && node tests/timers.test.js && node tests/video.test.js && node tests/discover.test.js && node tests/holidays-yum.test.js && node tests/preview-isolation.test.js && node tests/backup.contract.test.js && node tests/preserve.test.js && node tests/sw-preview.test.js && node tests/sync-engine.test.js && node tests/print.test.js && node tests/techniques.test.js && node tests/discover-lanes.test.js && node tests/qty.test.js && node tests/convert.test.js && node tests/dupes.test.js && node tests/cookmode.test.js`
   (since 0.5b also the sync engine; since 0.5a the three before it check the preview guard, the backup server against Vercel Blob's documented rules, and the
   field-by-field checker). Browser tests, not in the quick list: `tests/sync.playwright.js`, `tests/holidays.playwright.js`,
   `tests/video.playwright.js`, Batch 2: `tests/home.playwright.js`, `tests/foryou.playwright.js`, `tests/holidays-hub.playwright.js`,
   `tests/holiday-tags.playwright.js`, `tests/search-switch.playwright.js`, `tests/print-app.playwright.js` (the app's real printed PDFs, measured), `tests/foryou-filters.playwright.js`, `tests/tablet-bars.playwright.js` (Batch 3's layout fixes M1-M4 on a phone and two tablet sizes), Batch 3: `tests/servings.playwright.js`, `tests/kitchen-gear.playwright.js`, `tests/cookmode.playwright.js`, `tests/inbox.playwright.js` (its own server with the real sw.js and a pretend Gemini), `tests/inbox-safety.playwright.js` (2.9.1-2.9.2: interrupted imports, saves and deletes, no item limit, the Gemini first-use choice, retries paused when it's off), `tests/step-amounts.playwright.js` (2.9.1: amounts in steps on the recipe page, in cooking mode and on the printout), `tests/dupes.playwright.js`, `tests/tips.playwright.js`, `tests/back.playwright.js` (3.1.1: the phone's Back), `tests/batch3-compat.playwright.js` (this build and the live 2.8.1 build on one sync, and a rollback), `tests/tw2-soak.playwright.js` (many simultaneous first syncs on a non-atomic store, this build and 2.7.1; `node tests/tw2-soak.playwright.js <scratch> 100 new`), `tests/legacy-harness.playwright.js` (the real 2.6 build and this build syncing, every field
   checked), `tests/app-preview.playwright.js` (preview mode, the carnitas link, the manifest), `tests/sw-preview.playwright.js`
   (service workers on: a leftover 2.6 preview worker removed, the real app's worker the same as 2.6's). Since 0.5b:
   `tests/sync.playwright.js` is the new two-device test (58 checks), `tests/legacy-harness.playwright.js` the old-app
   move and rollback drill (37), `tests/compat-matrix.playwright.js` app {2.6, 0.5b} x server {2.6, 0.5b} x cloud copy
   {old, new} (8 cases); they share `tests/lib/devices.js`.
5. App changes: bump the version text (`APP_VER`, `3.1.1.4` live, `3.2.0.N` on `yumyum-3.2`; Me shows it at the bottom).
   Reader or Discover changes: also bump `READER_V` in app.html. Vercel caches reader answers
   for a day, and the `&v=` value makes phones get fresh ones.
6. Commit as `djvas1975 <djvas1975@users.noreply.github.com>` and push to `main`.
   GitHub Pages updates in about a minute, Vercel in about 45 seconds.
7. Check live with WebFetch, e.g. `https://yumyumtumtum.vercel.app/api/recipe?url=<encoded>&debug=1&v=<new>`.
8. Optional: copy `tools/app.html` to the artifact file and republish the claude.ai copy.

**Gotchas for Claude sessions:** the shell can't reach outside sites (proxy), so use WebFetch
for live checks. WebFetch drops query params named `src` or `t` and long base64-looking
values. Playwright's Chromium works for screenshots of the app. Make a test copy with
`location.protocol === 'https:'` replaced by `true`, because the reader features need https.

## YumYum 3.2: recipe pictures (branch `yumyum-3.2`, Jan 1, 2027; NOT merged, NOT released)
Plan approved by Dave and ChatGPT Jan 1, 2027, 3:17 PM PT: `qa/3.2/PLAN.md` on `ci-verify`. Cut from the live `3eb17f0`. Sync engine, backup service, database, printing, Artistry and the approved screens are unchanged
(84 screens with photos compared pixel by pixel with 3.1.1.4: the same). `api/video.js` got one small new op (`pick`).
- **The order:** a picture the person added, the book's own, the link's own, then YumYum's food collection. The first three are real photos (`photoKey`, synced and backed up as before). **The collection is only shown, never saved.**
- **lib/pictures.js** (`YPic`, part 59d; tests/pictures.test.js) has the rules, no screen: `boxes` (pictures on a PDF page as they're seen: frames, strips, halves; also boxes drawn on the page), `areas` and `fullPhoto` (photos on a scan), `match`
  (pictures to recipes on a page), `caption`, `facing`, `bleed` (a strip that is the edge of the photo on the next page), `inOrder` and `habit` (e-books), `dish`/`food`/`near` (the collection). **Careful one way: "sure" only when no other
  recipe could reasonably own it; else it's offered and the person picks.** A page that doesn't add up (a recipe and a picture left over that would fit each other) is never sure.
- **69b-recipe-pictures.js:** `bookPics` finds them, `bookPicsHTML` is the Picture block on a book's form (tap one, No picture, Crop it from the page = `cropOpen`, in the same `#cmp` layer as Compare so Back and Escape work). Cut once, at the picture's own
  sharpness, up to 2000 px (`PIC_LONG`; was 1400 and compressed twice). `r.book.pic` = {p, b:[x, y, w, h] in points} or {s, n}: where it came from, for printing later. `boxPage` (69-reader.js) is the shared drag-a-box.
- **Yums that have no picture:** `bookPicLate` (from a book on this device, once, when the Yum is opened, only when sure) and `picPump` (from the link, one at a time, at most 6 a visit, not while sync has something waiting, again after 14 days; localStorage
  `yyt-pictry`). `picAdd` looks once more right before saving, so a photo added meanwhile wins. **Remove photo** sets `r.noPic`, and nothing is looked up for it again.
- **The collection:** `vendor/r2/food/<name>.webp` and `-s.webp`, made by `python3 tools/make_food.py <folder>` (names and what they show: `FOOD` in lib/pictures.js, `qa/3.2/FOOD-PICTURES.md`). Set 1 (16, by ChatGPT, Jan 1) is in; sets 2 and 3 later. Worked out when
  shown (`stockKey`), marked **Stock photo** on the recipe page, never printed, never in `hasOwnPhoto`. A missing file: the next closest, then the drawing. Files never change under one address (use `vendor/r3` for a new version).
- **Gemini picks** from the collection only when the switch in Me is on (`yyt-stock-gem`, off at first): names and main ingredients, 30 a request, remembered in `yyt-stock-ai` on the phone. Otherwise, and until it answers, YumYum's own match.
- **Tested on eight of Dave's own cookbooks** (read only, through his Google Drive connector, 10 MB limit; nothing from them is in the repo). What they taught: photos that run across two pages, page numbers beside a chapter's name, captions that name another
  dish, an ornament repeated on every page, text boxes with a picture behind them, e-books that always put the photo first. Not tested: his magazines (50 MB and more).
- **3.2.0.2 (Jan 1, 2027), after ChatGPT's review of 3.2.0.1 (`qa/review/2027-01-01-3.2.0.1.md` on `ci-verify`), three corrections:**
  - **A choice by hand beats an automatic photo in sync.** `r.picAuto` = the name of the photo YumYum found by itself (`foundPhoto(ph)` in 30-reader.js; it counts only while it names the photo that's there, `YSync.autoPhoto`). In `mergeRecord`, changed on
    both: the picked one wins whatever the clocks say; `noPic` on either side beats an automatic photo; a picked photo ends `noPic`; two picked ones: the later, as before. An automatic photo's stamp is the oldest there is (`AUTO`), so a device still on 3.1 prefers the picked one too.
    **Anything that adds a photo by itself goes through `photoOpen(r)` (none there, none on its way as `photoRef`, none taken off) and `foundPhoto`**; that now includes Get it and the late photo after a save. A photo changed to none (`_y.fs.photo`) on an older version counts as taken off.
  - **A picture that says it's another dish is never picked by itself**, only offered: `caption()` says 'no' also when a short one names another kind of dish ("Chicken Pot Pie" for Chicken Soup); `inOrder` checks the description and the line under the picture, `match` (PDF) the caption next to it.
  - **The two weeks** are checked when a lookup is decided (`picTried`), not only when the next one is written down. And Me says what Gemini would be sent before the switch is on.
- **3.2.0.3 (Jan 1, 2027), after ChatGPT's review of 3.2.0.2 (`qa/review/2027-01-01-3.2.0.2.md`):** a photo taken off on 3.1.1.4 leaves only a stamp (`_y.fs.photo`), and 3.1.1.4's own merge puts an automatic photo beside it. `YSync.photoByHand(r)` = that stamp isn't `AUTO`; in `mergeRecord`
  an automatic photo loses to it on either side and becomes `noPic`, whichever device syncs first. `photoOpen` checks it too. A lookup date in the future, by any amount, no longer blocks a retry.
- **Random thumbnails (Dave, Jan 1, 10:21 PM):** he wants a food picture also where the link's picture isn't the dish (a person, an empty pan), and every good picture left alone. Today only by hand: Edit, Remove photo, save. Doing it by itself needs something that looks at the pictures: plan in
  `qa/3.2/RANDOM-THUMBNAILS.md` on `ci-verify`, **not approved, not built**.
- **Tests:** tests/pictures.test.js, tests/photo-priority.test.js, tests/photo-priority.playwright.js (two devices, and one on 3.1.1.4), tests/book-pictures.playwright.js, tests/food-pictures.playwright.js (all three need a network that isn't cut off, or the browser counts as offline), tests/video.test.js (pick); the bot's made-up cookbooks carry a picture per
  recipe with an answer key (`pictures` check).

## 3.1.1: the phone's Back button (branch `yumyum-3.1.1`; released Jan 1, 2027 as 3.1.1.4)
Dave, Jan 1, 2027 (1:10 AM PT), approving 3.1.0.4 after his device checks: "When viewing a Yum, pressing my Samsung phone's system Back button currently closes the app. I want it to return to
the previous screen instead… consistent Back button behavior throughout the app, including closing the keyboard, menus and pop-ups before leaving the current screen. Preserve search results, filters and
scroll positions… Keep this change separate from the approved 3.1.0.4 build." Cut from `291c190`. No screen looks different (84 screens compared pixel by pixel with 3.1.0.4).
- **What was wrong:** menus, forms and questions had no step of their own in the page's history, so Back closed the menu *and* left the Yum, or left YumYum from Save a recipe; tapping a place in the bar added none either,
  so Back left from Yums, Discover, List and Cook; and Chrome skips steps a page adds without a tap since the last Back (its "history manipulation intervention"), so a Yum YumYum opened by itself closed the app.
- **How it works** (21-navigation-sheets.js, "the phone's Back button"): the history is kept exactly as deep as what's open. `navLayers()` = what's over the screen (sheet, paste card, timers, question, Compare, alarm; the same
  order as their z-index), `navDepth()` = `past` + `stack` + layers, each step's state is `{yb: depth}`. `navSync()` runs after anything opens or closes: adds steps at once, takes them off 420 ms later (`navDrop`; a menu that closes to open
  something else uses its step again). `popstate` -> `navBack()` closes one thing. **Never call `history.pushState` or `history.back()` anywhere else; call `navSync()` when something new opens over the screen, and add it to `navLayers` and `navBack`.**
- **Steps only after a tap** (`NAV.act`, reset by every Back and every step of our own). Until the next tap a `CloseWatcher` (Chrome 126+) hears Back instead.
- **Places in the bar:** `past` keeps the stacks left by tapping another place, each place once; Back returns to them, at the same spot, servings included (`leaveRoute`). Tapping Home clears it: from Home, Back leaves. A place opened by a shortcut or a share has nothing before it.
- **A form with something unsaved in it** (`formAsk`, 61-kept-form.js; 3.1.1.4, ChatGPT's review of 3.1.1.3, approved by Dave; 3.1.1.3 closed it and offered Undo): Back asks "Discard this recipe?" (Edit: "Discard your changes?") with **Keep editing** and **Discard**. Back again or a tap outside keeps editing.
  Nothing changed since it opened (`formSig() === F.was`): it closes at once. So does one opened from the Inbox that the person hasn't touched (`F.touch`): it's still in the Inbox. A picture or video being read counts as a change. The X and the kept draft (`draftSave`) work as before, also with the question open.
- **Old steps after Android ended YumYum in the background** (`navLeftovers`): opened again, each old step is a page of its own, so Back only loaded Home again. YumYum goes to the first of them as it starts (Navigation API), so one Back leaves.
- Back on "Looks like one you have" decides nothing (`'back'`; the Inbox item isn't skipped); from Compare it returns to the question. Back stops a ringing timer. Every Search keeps its own words and filters. Scrolling back is YumYum's own now (`scrollRestoration` is manual everywhere, `scrollBack`).
- **Tests:** tests/back.playwright.js ([fix] fail on 3.1.0.4: `YYT_INDEX=<its index.html>`), two checks in tests/library.playwright.js, and **`ci-verify/back/` on `ci-verify`: the installed app on an Android emulator, opened from its icon, real taps, real Back presses and
  the Back gesture** (`targets.json`: 3.1.0.4 has to fail, the new build has to pass). Playwright's goBack doesn't skip steps the way Chrome does, so the Android one is the one that counts.

## YumYum 3.1: ingredients first, two columns, Yums (branch `yumyum-3.1`, Dec 31, 2026; released Jan 1, 2027 as 3.1.0.4)
Cut from 3.0.0.10. Plan: `qa/3.1/PROPOSAL.md` on `ci-verify` (revision 2), reviewed by ChatGPT, build approved by Dave Dec 31, 2026 (8:42 PM PT).
Released Jan 1, 2027, 9:59 AM PT on Dave's OK: merge `467474a`; rollback point `80e9b5b`; record in `ci-verify/release-3.1/RELEASED.md` on `ci-verify`. `APP_VER` 3.1.0.N. Server, sync engine, saved fields, reader libraries and Artistry are unchanged.
- **Recipe page, one column** (`V.recipe`, 20-views.js): shorter photo; time, servings, source, its link and My notes run on together (`.rinfo`); the tabs; then two
  buttons, **Serves** (or Scale) and **Units** (`svHTML`, `SVFOLD`, `data-act="svfold"`), that open the same controls as before (`.svcard`). A chip or unit closes them; − and +,
  and grams/ounces, don't. **The warnings and Show original are in `.svnotes`, always in view, never inside the fold.** What you have is one line (`khaveRow`, `KHOPEN`) that opens
  what's missing, spices and swaps. Swap is an icon (its name is still read out).
- **Two columns** (`roomCols(id)`): 640 px left after the side menu and 500 px tall, by room, not device. `'up'` = photo and name across the top, `'side'` = photo and name over the
  ingredients. Same parts, same order: `.rside` (head, ingredients) and `.rmain` with `.rpane` steps / equip / notes behind three tabs (`recipePane`, the route's `rp`); in one column all three
  are `display:contents`. The ingredients scroll by themselves (`[data-sy]`). Text that doesn't fit -> one column for that width (`recipeFits`, `NOFIT`). No ingredients = always one column.
- **Turning keeps both places (3.1.0.4, ChatGPT's review of 3.1.0.3):** the ingredient at the top of its column and the step at the top on the right, each on its own (`RPL` = {dir, ing, one}; `recipePlace` reads them,
  `recipePlaceBack` puts them back), with the open tab and the checkmarks. A place is the item and how much of it is off the top, **never a scroll number**: upright scrolls `#sec-ing`, sideways scrolls `.rside` with the photo
  and name in it, so the same number is a different ingredient. Read again only once something has moved. One column has one place and keeps the other two for turning back. Same after cooking mode, the timers or a sheet
  (`scrollRestoration` is manual on a recipe). A change of height alone (the browser's address bar) puts nothing back. tests/rotate.playwright.js: [fix] checks fail on 3.1.0.3.
- **Side menu from 720 px** (was 768; `RAIL_AT` and every `min-width:720px` rule).
- **Keyboard:** `interactive-widget=resizes-content` in tools/build.py (not in crafts/): Android makes the page shorter instead of covering Yum it. `ROOM` remembers the height from before the
  keyboard, so the columns don't change; `html.kb` hides the bars at the bottom; the book reader doesn't redraw for it. iPhones ignore it, so they stay as they were. `boxInView` keeps the box being typed in above Yum it, or Done after cooking (the bot found that one on Android's real keyboard, run 29).
- **Cheese** (lib/pantry.js `MAYBE_CHEESE`, `CHEESE_ENDS`; tests/cheese.test.js): "Mexican", "nacho", "Oaxaca", "Chihuahua" and the blends are cheese only when the line says cheese or
  can't be anything else ("2 cups shredded Mexican blend", "8 oz Oaxaca"). Things already on a list aren't rewritten.
- **Yums** is the one name for what's saved (tab, headings, counts, search, Home's title, sync and backup texts). "Recipe" stays for what isn't saved yet and for the recipe itself
  (Save a recipe, Edit recipe, Print recipe). Nothing underneath is renamed.
- Also: hearts you can see in light mode (`--heart`, `--heart-on`), manifest colors #0F0C0A (the phone's button bar; shows up after Chrome updates the installed app), each tip once per
  recipe, "cut into chunks" and "quartered" on the prep list.
- **Books are added by hand** (Dave, Dec 31, 9:13 PM: "I rarely will add but like the function"). The Google Drive connection is parked until he adds books more often. Next after 3.1: meal prep.
- **Tests:** tests/rotate.playwright.js (turning the tablet), tests/v31.playwright.js (checks marked [fix] fail on 3.0.0.10, [stays] pass on both: `YYT_INDEX=<its index.html>`), tests/cheese.test.js. Browser tests open Serves or Units first
  with `fold(p, selector)` from tests/lib/devices.js. tests/foryou.playwright.js now runs on a fixed day (its small pool depended on the month).

## YumYum 3.0: the interface rebuild (branch `yumyum-3.0`, started Dec 26, 2026; released Dec 29, 2026 as 3.0.0.10)
Cut from `batch-4` (`2952617` = 2.9.3 plus the CSS fixes M-3 and M-4). Design and rules: ChatGPT's handoff and four mockups,
`qa/3.0/` on `ci-verify`; status and open questions: `qa/HANDOFF.md` there. Dave approved the dark cookbook look, a Discover tab
of its own, his saved sources and YouTube creators' websites in Discover, and Weight. `APP_VER` is 3.0.0.N, N going up with each
preview build. **No merge or production deploy without Dave's OK after ChatGPT's review and the backup/rollback gate.**
The data, sync, reader, Inbox, print and API code is unchanged; no saved recipe changes shape. Two settings are new to
Weight: `settings.units` can be `'weight'` (2.9.3 and older show that as As written) and `settings.weightUnit` `'g'|'oz'`.
- **Look** (01-styles.css: the tokens on top, and the "3.0" block at the end): dark by default. Me > Appearance: Dark, Light, Match
  phone (localStorage `yyt-theme`, this device only, set in 00-head.html before the first paint). `--fill` is the orange behind
  white text (4.8:1), `--chili` the orange for text, `--edge` control outlines. Headings: Source Serif 4 (Google Fonts, Georgia
  offline). Recipes with no photo get a quiet drawing.
- **Places** (`navHTML`, `rootHead`): Home, Recipes (route `yums`), Discover, List, Cook. Add, Inbox and Me are in the bar on top; on tablets
  in the side rail. Search, Me and the Inbox open on top of the stack, so Back returns. Timers: Cook, every recipe, the rail.
- **Home** (`V.home`): search, quick filters (`HOME_F`), collections, recently saved, Continue cooking. No ideas and no network
  requests. Holidays & seasons moved to Recipes; categories and cuisines were already there.
- **Recipe page** (`V.recipe`): compact photo; the original's link under the name (`origLink`); sticky tabs that jump and follow
  the scroll (`recipeTabsNow`; everything stays on one page); Add to list and Start cooking always at the bottom. Rating, I made
  this, collections and category are under About this recipe.
- **Weight** (lib/convert.js `weight()`, tests/weight.test.js): scaled once from the recipe's number, then changed, rounded only for show.
  Order: the recipe's own weight ("1 cup flour (125 g)"), exact weight to weight, then `WEIGHTS` (USDA Home and Garden Bulletin 72,
  2002, public domain, item numbers in the table), always "about". Anything else stays as written with the reason (`why`):
  count, food, fluid, measure, multi, tiny. Ounces of a liquid are never taken as weight. US and Metric still use only `STAPLES`.
  Steps, cooking mode, print and Add to list follow the units chosen (`plainLine`, `listFrom`); the list used to keep the recipe's own.
- **Discover tab** (67-discover-tab.js, lib/quality.js = `YQual`, tests/quality.test.js): **made-up examples, and only in a preview**; the real app
  says rated recipes aren't connected yet. They go through the real rules: an approved site, 4.5+ stars, 50+ of the page's own ratings,
  checked within 30 days, not saved already; nothing guessed or rounded up. The older Discover (no ratings) is one tap below
  (route `discover` with a key), and is still what Search's New ideas and the tab's search box use.
- **Preview 3 (3.0.0.3, Dec 27, 2026), after ChatGPT's review of preview 2 (approved for continued development, not release):**
  - **One rule for every idea from outside** (`meetsBar` in 41-discover.js -> `YQual.check`): Discover, its search and tabs, holiday and
    category ideas and What can I cook's web results show a recipe only when it's on an approved site (`YQual.SITES`, the 66 the
    finder already asked) and its own page publishes 4.5+ of 5 from 50+ **ratings** (`aggregateRating.ratingCount`; a review count is
    never used). `GET /api/discover?rated=1` reads up to 30 pages a search (3 a site) and answers only with those; the phone checks
    again, so an old saved list can't get through. Edamam ideas never show (no rating of their own). Steps from a similar recipe is
    not a recommendation and is unchanged. The Discover tab's own top list is still made-up examples, preview only.
  - **Weight:** pourable foods in plain "oz" stay as written (honey, yogurt, mayonnaise, soup, spirits, anything melted: `LIQUID_NAME`);
    foods changed in a way the cited weight isn't for (browned, clarified, frozen, grated, light, fat free: `CHANGED`) stay as written.
  - **Links:** encoded values are compared encoded (`YQual.canon`, `YDup.linkKey`): `a=1%26b=2` is not `a=1&b=2`.
  - **Sync tests:** `run()` in tests/sync.playwright.js waits for a sync already running (syncRun returns at once then); T-W1/T-W2 hold both
    first saves until they meet. No check was loosened. T-W2 soak: 100 of 100 clean on 3.0.
- **Next:** ChatGPT's review of preview 3; Dave's Microsoft app registration if he wants to browse OneDrive; new layouts for the other
  screens (Recipes, Search, Add, Inbox, List, Cook, Me). Not built: a weight you type in for one ingredient. Deferred by Dave (Dec 27):
  meal planning, pantry expansion, bulk import, until the redesign and approved features are stable.
- Tests: tests/weight.test.js, tests/quality.test.js, tests/v3.playwright.js; home, holidays, inbox, video and app-preview .playwright.js follow the
  moved places. The quick list is every tests/*.test.js.

## Preview 4 (3.0.0.4, Dec 27, 2026; branch `yumyum-3.0`, NOT released)
After ChatGPT's review of preview 3 (`qa/review/2026-12-27-preview3.md` on `ci-verify`: approved for development, not release). What changed since the
preview 3 notes below, which stay true otherwise:
- **Convert accounts for every line** (lib/books.js `recipes`, `missed`): each recipe has `left` = lines on its part of the page that fit nowhere (`why`: warn,
  amount, num, step, text, page), and the answer has `outside` = lines around the recipes. Warnings above the list go to the notes and are said; a safety
  heading's lines and steps after nutrition facts are directions; nutrition facts go to the notes; a number on its own is asked about (pages are joined with
  `\f`, so a number at a page's top or bottom is named as a page number). Ranges keep the book's words (`times`, `yieldText`, `book.tm`). A glaze or sauce with its
  own list stays with its dish when it's a bare name ("Glaze") or the dish speaks of "the glaze" (`part`, with a button to split); otherwise kept apart and said
  (`near`). Boston cookbook: 851 recipes, 10,477 lines, none that isn't in the book.
- **The form won't save** while a line has no place or the list hasn't been ticked (`bookFormStop`; `book.ok`). **Compare** (`compareOpen`, `#cmp`): page and recipe side by
  side, one above the other on a phone.
- **OneDrive** (68-library.js `OD`, `ODV`): every sign-out, sign-in and ID change starts a new `gen`; anything older is aborted and its answer dropped (`stale`). One
  token renewal at a time (`fresh`). A bad connection or 5xx isn't a sign-out; 401 twice or 403 is. `od.d` = the drive (account) a book came from; another account's
  is refused. Adding makes a reference only (`o<hash>` id), nothing downloads; title, cover and length are learned on first open (`bookLearn`). Paging, search, the
  cookbook folder (`settings.odhome`), progress, Cancel, size and storage checks, `cTag` for changed files. The preview address to register:
  `https://yumyumtumtum-git-yumyum-30-yumyumtumtum.vercel.app/` (the branch's own, `OD_TEST`; it never changes). `OD_CLIENT` takes the ID once there is one.
- **Files that aren't what they say** are refused: zip (duplicate names, sizes, counts, overlaps, CRC, bombs), CBR (duplicates, `__proto__` names, sizes), picture sizes read
  before unpacking (`dims`), PDF canvas caps. Text files aren't cut at 30 MB any more (whole up to 80 MB; web pages up to 30 MB, else refused with the reason).
- **Discover** (67-discover-tab.js): no made-up examples left. Sources: `YQual.ACTIVE` (47 of the 66; the 19 off are listed with why in lib/quality.js, checked with
  `/api/discover?op=verify&sites=`), the sites saved recipes came from (`savedSites`, sent as host names in `mine=`), and saved YouTube creators' own sites. `provenance`:
  every redirect must stay on approved sites and end on the same site, or there's no rating. `settings.dsites` = hidden sites. `READER_V` 19.
- **Screens:** Recipes (chips, then the newest as rows, then categories), Search (rows), Save a recipe (four ways in; The recipe, Details, Keep it organized), Inbox (empty
  state), List (cards by aisle, progress), Cook (Continue cooking on top), Me (jump chips and groups).
- **Tests:** tests/library-hostile.playwright.js (hostile books, wrong files, long files, four modern layouts printed to PDF), tests/lib/zip.js; books (188+), discover, v3, library grew.

## 3.0.0.10 (Dec 28, 2026; branch `yumyum-3.0`, NOT released): after ChatGPT's review of 3.0.0.9
Review: `qa/review/2026-12-28-preview9.md` on `ci-verify`. Four silent mistakes, each reproduced on 3.0.0.9, fixed, and kept in tests/books.test.js ("ChatGPT's review of 3.0.0.9").
- **Food or something to do** (`either`, `foodName`): "Warm water", "Brown onions", "Roast chicken" with no amount are asked about in the list and in the directions (`why: 'either'`).
  "Roll dough", "Chill" are steps, never `##` headings; with no number between numbered steps they're asked about. "Cream of mushroom soup" stays in the list. A food on its own among the directions is asked about.
- **Capitals at the edge of a page** go by the same rules as other lines (`matters`, `care`): "REFRIGERATION REQUIRED", "CHICKEN BROTH" stay. "CHICKEN RECIPES", "THE 20-MINUTE TABLE" are still headers.
- **Pages YumYum adds by itself** always leave a `pages` flag naming them (`joinedFlag`), which has to be ticked; it stays when the person adds another page (`c.auto`).
  Directions beside a recipe that may be a note next to it get an `aside` flag (`beside`; `ASIDE` is an invisible mark in the text that `tidy` removes).
- **Boxes that overlap** (`inBoxes`): each word is read once, known by page and place in the page's list, not by its text. A second finger isn't a box; the boxes are redrawn when the phone turns.
- **Bot:** `boxes` check on every device, with Android's own touch input on the emulator (`qa/yumyum/boxes.cjs`); a new made-up recipe found two more (a first step "1 Grease pan" on the list; steps run together under it).
- Old rules against new on the public-domain Boston cookbook: 7 of 854 recipes changed, each one a line now asked about.

## 3.0.0.8 and 3.0.0.9 (Dec 27-28, 2026; 3.0.0.9 = the rating row wraps on a 300 px wide screen; branch `yumyum-3.0`, NOT released): after ChatGPT's review of 3.0.0.7
Review: `qa/review/2026-12-27-preview7.md` on `ci-verify`. Every reproduction in it failed on 3.0.0.7, was fixed, and is kept in tests/books.test.js and
tests/library-pages.playwright.js (a PDF written at exact coordinates by tests/lib/pdf.js, and a 400-page, 61 MB one).
- **Set aside, never silently** (`furniture`): returns `off` = [{t, line, why, by}]; the reader adds page and x, y (`RD.off`), and the sheet, the form and Compare show it.
  Instructions, warnings, foods, measures and temperatures always stay. A number needs two other pages to bear it out, three after an unfinished sentence. A number at the edge that isn't sure is asked about (`edge`).
- **Instructions aren't ingredients** (`instr`, `DO`, `TWOWAY`, `TOIT`, `HOW`, `MUST`): "Toss with salt", "Do not reuse raw marinade" are asked about, never on the list. Truly two-way ones ("Warm corn tortillas") are asked about too.
- **Layouts:** `cue` (numbered steps, or steps beside a "Directions" heading, in a short right column), `boxes` with names only a little bigger or in capitals,
  sideways words kept on `SIDE` lines (a sentence or warning is asked about), `WIDE` gaps; flag `order` when step numbers don't run or a line looks like two columns.
- **Part of this page** (`partHTML`, `partDraw`, `partText`): the person draws boxes on the page; only the words inside are read, in the order drawn.
- **`whole`:** works from the page with only the rest of a recipe. Added by itself: the next number, a cut sentence. Added and flagged `pages`: a list or a last step that
  stops, when there are no directions. Anything else is `maybe` and offered ("Add page 7").
- **Said before the list** (`NEEDED`): "should rest", "is soaked overnight", "if the dough is sticky" must be placed by the person.
- **Numbers:** "11/2 cups" stays as printed and is flagged; raised or smaller figures on the page do show 1 1/2. `squash` keeps what's inside numbers (1.5 is never 15).
- **Tap targets:** the layout pass's last ones (stars, Swap, Change, sort, chips) are 44 px; its probes follow 3.0.
- **Lesson:** check rule changes against real books old version vs new. Five of Dave's books (932 recipes, read only) caught lists cut at the page's end that no made-up book had.

## 3.0.0.7 (Dec 27, 2026; branch `yumyum-3.0`, NOT released): Dave's own cookbooks
Dave connected Google Drive, so ten of his real cookbooks (5 EPUB, 5 PDF, about 1,200 recipes) went through lib/books.js page by page, read only.
**Their titles, files and text never go in this public repo**; every test line is made up. What they taught it, all general rules:
- Foods with no amount at the end of a list (`foody`, `runsOn`) stay in the list; they used to become step 1 (109 of 389 recipes in one book).
- `timeLine`: a wrapped line like "onion; cover and cook 10 minutes" was taken for a cooking time and **dropped from the directions**.
- Tables and rows (`rows`, `ROW`, `META`, `BARE`): nutrition set in pieces, "Start to Finish: 30 minutes • Oven • Makes"; "11/2 lbs" is 1 1/2; `goesOn`, `MEAS` join broken ingredients.
- PDF pages (`pageText`): `boxes` (recipes in boxes one over another), columns inside columns (`inside`), short lists in two columns (`pairs`), short right columns (`few`),
  small raised fraction figures, words up the side, paragraph ends (`ended`), headings in slightly bigger type.
- `furniture(text, near, at)`: running headers and page numbers, known by the pages around them. Never anything with a food, measure or serving word (it once took "4 egg yolks" for a page number).
- `whole(page, s, e)`: Convert on one PDF page also reads the page before or after when the recipe runs over, and says so.
- The book's words over a list go to the notes with a flag; anything that could be something to do is still asked about.
- A damaged PDF page says so. Not solved: some magazine and reference pages still need a look; the form always shows the page beside the recipe.

## 3.0.0.6 (Dec 27, 2026; branch `yumyum-3.0`, NOT released): the bot tests whole cookbooks
Dave: "Have the bot run these tests and if not capable, rebuild bot". On `ci-verify`: `qa/books/make.cjs` (made-up cookbooks with an answer key, 7 EPUB and
3 PDF layouts, numbers that change with a seed), `judge.cjs` (right / asked / WRONG), `person.cjs` (the steps), `qa/run-books.cjs` (the `books` layer), and a
`cookbook` check on every phone, tablet and the Android emulator. It must fail 3.0.0.5. Never put a real, copyrighted cookbook in the repo. What it found, fixed in lib/books.js:
- "For garnish:" / "Toppings" over items with no amount is a heading (`OPT`, `TAILHEAD`), not something to buy. "Enjoy!" stays with the last step (`BYE`).
- `NUMSTEP` took "20 minutes." at the start of a wrapped line for step 20 and dropped the 20. Lower-case words now need "20." or "Step 20".
- `recipes(t, {flow})`: in e-books a new line is the book's own, so steps written with line breaks aren't run together.
- PDFs: paragraph gaps only a little bigger than line gaps are seen; a long name that nearly reaches the right column no longer mixes the columns.

## 3.0.0.5 (Dec 27, 2026; branch `yumyum-3.0`, NOT released): Dave's first real cookbook on his phone
His Samsung's file picker showed OneDrive and he added an EPUB (his cookbooks are in **Google Drive**, djvas2@gmail, not OneDrive). It opened, and a
recipe converted with name, ingredients, steps and nutrition. Fixed from his screenshots, kept as tests/library-cover.playwright.js:
- A cover that is one `<image>` inside an `<svg>` came out 300x150 and cut off; in flowing books it's now a plain `<img>` (`safePage(..., flow)`).
- Convert on a page with no words says it looks like a cover (EPUB pages have no picture reading, so it no longer promises it).
- `why: 'intro'` (lib/books.js `introLike`): a long paragraph above the list with nothing to do in it goes to the notes, shown and changeable.
  A number, the oven, doing something ahead, or a sentence starting like a step keeps it a question.
- `bookPlace`: "about 70% into the book" when the contents only say "Start". A book's form hides the link box and shows whole boxes.
- **OneDrive needs Azure:** his account has no directory of its own (entra.microsoft.com showed Microsoft's shared one, f8cdef31…). Not created; on hold.

## The Library and the reader (3.0 preview 3, Dec 27, 2026; branch `yumyum-3.0`, NOT released)
Dave asked for his cookbooks, magazines and eBooks inside YumYum, from OneDrive or the device, read as printed, with Convert to YumYum
recipe. Recipes tab > Books (route `books`); Home shows Continue reading once there's a book.
- **Files:** lib/books.js (`YBook`, no screen or network, part 59c), 68-library.js (shelf, adding, OneDrive), 69-reader.js (engines, reader,
  Convert). `vendor/r1/`: free libraries on our own address, loaded only when a book needs them (pdf.js, DOMPurify, mammoth, foliate-js's
  MOBI reader, tesseract.js + English data, libarchive.js; versions and licenses in its README; about 12 MB). The service worker keeps
  them in its own cache `yylib-1`, which app updates don't clear.
- **Opens:** PDF (page by page from the file, never whole in memory), EPUB (flowing and fixed layout), MOBI/AZW (tested) and AZW3 (same library, **no
  AZW3 file tested yet**), CBZ, CBR, DOCX, TXT, HTML, JPG/PNG (several picked together are one book). **Refused with the reason:** DRM (EPUB
  rights/encryption, Kindle encryption flag), password PDFs, KFX, .doc, CB7, zip64. Protection is never worked around.
- **Where things live:** book files and covers in their own IndexedDB `yumyum-books` on the device; never in the Blob store, a backup file or an AI
  service. Synced in `settings`, one key per thing so two devices don't overwrite each other: `bk:<id>` (title, author, categories, favorite,
  OneDrive item), `bp:<id>` (place, saved when a book is closed or the app goes to the background), `bm:<id>:<mark>`; removed ones become
  `{gone}`. The id is a hash of the contents. 2.8.1 and 2.9.3 carry these keys along untouched (tests/library-sync.playwright.js).
- **Safety:** a page is cleaned (no scripts, forms, frames, handlers; links lose their address, YumYum handles the tap), its styles lose every
  outside address, then it's shown in `iframe sandbox="allow-same-origin"` (no scripts) with a CSP that loads nothing from outside; a frame
  that navigates is removed (`stayPut`). The first version left `href="#"`, which could load the app inside the frame: found by the
  hostile-page test and fixed. pdf.js runs no PDF scripts. The zip reader stops zip bombs and names that climb out.
- **Convert** (`YBook.recipes`): only the book's own words, in this order: this page, more pages or chapters (12 at most), or selected text. Two
  columns, wrapped lines, sub-headings, several recipes on a page. Every uncertainty is a flag on the form ("Check before you save"): no name, no
  steps, cut off, no amount, misread amount, points to another page, a food in the steps that isn't in the list, and any line with an
  amount that wasn't placed. Saved as `r.book = {id, t, a, fn, s, e, l, f?, q?}`; the recipe page has YumYum version / Original page.
  Scanned pages: tesseract on the device (English), or Gemini only when tapped, and only those pages' pictures.
- **OneDrive** (`OD`): Microsoft Graph, `Files.Read` only, PKCE, no server or secret. Access token in memory, refresh token in sessionStorage; never synced
  or logged. Tested only against a pretend Microsoft. **It needs an app registration under Dave's own Microsoft account** (Entra portal; personal
  accounts can't register an app without a directory since June 2024, so probably a free Azure account, which asks for a card; not done).
  The client ID is typed in on the OneDrive screen and kept in localStorage `yyt-od-client`. Until then: Choose files.
- **Tests:** tests/books.test.js, tests/library.playwright.js (74, every format, conversion, hostile page, pretend OneDrive), tests/library-sync.playwright.js,
  the bot's `library` check. Books in tests/fixtures/books are invented (`tests/fixtures/make_books.py`).
- **Real-book check (Dec 27):** a public-domain cookbook, *The Boston Cooking-School Cook Book* (Project Gutenberg 65061, its HTML, not kept in the
  repo): 861 recipes found, 860 with a name, and all 9,856 lines returned are word for word in the book. Recipes written as plain
  paragraphs with no ingredient list aren't recognized (on purpose: nothing is guessed); an old community cookbook written that way gave 3.
- **Not done:** modern published cookbooks and magazines in PDF (layouts vary a lot), Dave's phone and tablet, sharing a PDF to YumYum, OCR in other languages,
  PDFs in Chinese/Japanese/Korean that don't carry their own fonts.

## Milestone 0.5a: preview isolation and test harness (Dec 20, 2026; released with 0.5b on Dec 23, 2026)
Part of the redesign plan worked out with ChatGPT (planning and independent QA) and approved step by step by Dave:
*YumYum Optimization Master Handoff v0.1* (ChatGPT), *Consolidated Assessment v0.1* and *Implementation Plan v0.2*
(Claude), *Review and Release Gates v0.3* (ChatGPT), *Milestone 0.5 Safety Spec v0.4* (Claude). Dave's decisions on
Dec 20: build 0.5a on its own branch; storage isolation as proposed; old-device upgrade path A (hold, confirm, then gate);
0.5b only after 0.5a passes independent QA; rely on Vercel's documented conditional writes plus simulated tests (no
second store). **Nothing merges to `main` or deploys to production without Dave's separate OK.** Free services only.
- **Server guard** (api/backup.js, top of the handler): every request is refused (`403 {previewBlocked:true, env}`) unless
  `VERCEL_ENV` is `production`, before the code, the family list or the store is read. Missing `VERCEL_ENV` fails closed.
  The offline tests swap in a fake store with `_setBlob` and run with no `VERCEL_ENV`, which is the only other way in.
  Everything below the guard is unchanged (tests/backup.contract.test.js compares every store call with the 2.6 file).
- **Preview mode** (tools/app.html, a small script at the top of the page): only `djvas1975.github.io`,
  `yumyumtumtum.vercel.app`, `yumyumtumtum-yumyumtumtum.vercel.app` and `yumyumtumtum-git-main-yumyumtumtum.vercel.app` are
  the real app. Anywhere else (Vercel previews, localhost, the claude.ai copy) `window.YYT_PREVIEW` is true: the manifest
  link is removed (not installable, no share target or shortcuts), a "PREVIEW 0.5a · cloud sync off" banner shows, `READER`
  is the page's own address, `cloudFetch` refuses every backup/sync request, Me > Sync & backup only explains it, and
  Share the app is hidden. The browser tests' copies swap the placeholder `'__test_host__'` for `'localhost'` so they run as
  the real app (tests/sync, holidays and video .playwright.js do this).
- Layers in place for previews: (0) Vercel Authentication on preview URLs (project setting, on); (1) the server guard;
  (2) the Blob store connection without Preview (done by Dave Dec 20); (3) preview mode in the app; plus the API's CORS
  only allows `https://djvas1975.github.io` or the page's own address, so a preview page can't call the real API anyway.
- `manifest.webmanifest` `orientation` is now `"any"` (tools/build.py) so the tablet can turn sideways; an installed app
  picks this up when Chrome updates it from the manifest (up to about a day, see "App icon status").
- README's "Nothing is uploaded anywhere" fixed in tools/build.py.
- New tests: tests/preview-isolation.test.js, tests/backup.contract.test.js (with tests/lib/blobstore.js, a pretend store
  following Vercel Blob's documented rules, with switches for a non-atomic store, lost answers and SDK retries; part B
  records today's known weak spots E1-E5 as `KNOWN` for 0.5b to change), tests/preserve.test.js (tests/lib/preserve.js),
  tests/legacy-harness.playwright.js (the 2.6 build from commit 7780dc9 as a phone and this build as a tablet,
  tests/fixtures/box-full.json, every field compared), tests/app-preview.playwright.js. tests/fixtures/backup-2.6.js is
  the 2.6 api/backup.js, kept for the comparison.
- **Service worker off in previews (0.5a, second pass, Dec 20, 2026; asked for by ChatGPT's QA):** in preview mode the app
  registers no service worker and takes no shares (`vfShared`/`vfSharedPics` skip). `previewCleanup()` unregisters only the
  worker of the page's own scope and deletes only YumYum's caches (`yyt-`, `share-in`); it never touches IndexedDB (the
  recipes), localStorage, or other scopes (Artistry's `/crafts/` worker and `bng-` caches stay). sw.js has the same
  `REAL_HOSTS` list: on any other address it caches nothing, adds no fetch or notification handler (so no share target and
  no offline copy), and on activate deletes YumYum's caches and unregisters itself, so an old preview worker that updates
  itself is removed even if its page never reloads. On the real addresses the worker code is byte-for-byte 2.6's
  (tests/sw-preview.test.js compares them). Tests: tests/sw-preview.test.js, tests/sw-preview.playwright.js.
- **Old previews:** 48 preview deployments from the `live-check` branch (Nov 21-22, 2026) ran 2.6 code without the guard.
  Dave chose not to delete them by hand (Dec 20). Vercel's default retention (Hobby: 30 days for previews and production,
  except the last 3 deployments created and the last 3 Ready production ones) removed 47 of them and 16 older production
  deployments by Dec 23 (checked with the connector: a removed one answers not found; deleted ones can be restored for
  30 days in Settings > Security > Recently Deleted Deployments). Left: the newest `live-check` preview
  (`dpl_B7enag7yk…`, Nov 22), kept only as one of the last 3 deployments created; it ages out once newer ones exist.
  Production kept its current deployment and the 2 before it (Hobby rolls back only to the previous one).
- **Layer 2 done (Dec 20, 2026, 8:32 PM, by Dave):** Vercel > Storage > yumyumtumtum-blob > Connections > yumyumtumtum
  row ⋮ > Update Project Connection > Environments: Production only (Preview and Development unchecked), Sensitive on,
  prefix BLOB, no read-write token. Checked with the connector: the store's connection lists only `production`;
  `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY` target Production only; 94 files and 12 MB before and after. Dave's
  phone synced on Dec 23 ("Synced today at 9:30 AM · 66 recipes"). Don't tap **Revoke Token** or **Remove Project
  Connection** on that page.
- **Samsung acceptance (Dec 20 and 23, Dave's phone):** preview shows the bar, isn't offered as an app, keeps no offline
  copy (dinosaur page in Airplane mode), sync panel explains only, saving a recipe works inside the preview, rotates;
  the real app still takes a shared screenshot, opens offline and syncs. Tablet tests skipped by Dave (to be checked
  if a problem shows up). Usage on Dec 20 (store page): 12 MB of 1 GB, 148 of 10,000 simple and 10 of 2,000 advanced
  operations, 9.17 MB of 10 GB transfer.

## Release of Batch 2 (Dec 24, 2026): 2.8.1
- **Approvals.** Dec 24, 7:35 AM: ChatGPT approved v1.1 for device testing. Batch 2 was frozen at `310ddf6` (tree
  `f0a1b44c…`). 7:48 AM, Dave: "I don't have my tablet. move forward"; the tablet checks moved to after release.
  9:34 AM: Dave's phone checks (Part B, 20 steps on the `batch-2` preview) all passed. 3:45 PM: Dave asked for the
  independent browser checks on GitHub Actions. 6:57 PM: ChatGPT validated Dave's backup file and Sync health
  screenshots (66 recipes, 64 photos, 13 tags, 16 kitchen items), and Dave wrote: "I authorize the release of Batch 2,
  version 2.8.1, following the approved release runbook."
- **Independent verification (GitHub Actions, run 1).** Branch `ci-verify`, workflow `.github/workflows/verify.yml`,
  results in `ci-verify/results/run-1/`. It checks out the commit in `ci-verify/target.txt` read-only, one fresh GitHub
  machine per suite (Ubuntu 26.04, Node 22, Chromium 153), with the live app, the API and Gemini blocked in `/etc/hosts`.
  - All 27 offline suites passed (1,839 checks).
  - 595 of 597 browser checks passed; the 2 that failed were the live 2.7.1 build in the T-W2 soak (8 of 100 runs false
    "Synced"). The candidate was clean in 100 of 100 runs.
  - Integrity: every fingerprint matched; a rebuild gave the same index.html.
  - A new layout pass (`ci-verify/layout-pass.js`: 5 sizes, light and dark, 33 screens, overflow, bottom bar, side rail,
    44 px tap areas, errors, compared with 2.7.1) found 3 Minor items new in Batch 2:
    - M1: Discover's Filter and Refresh were 38 px tall.
    - M2: the Holidays/Seasons tabs and the My Yums/New ideas switch were 42 px tall.
    - M3: on tablets, a recipe's last line sat under its bottom bar.

    Per the agreed severity rules they didn't hold the release. They're fixed first in Batch 3, along with two found
    while fixing M3 (M3b, M4; see "Batch 3").
- **Release.**
  - Final checks on `310ddf6`: 27 offline suites (1,839 checks) and the 9 sync and print browser suites (214 checks)
    passed.
  - Prepared release commit `96613b6` on branch `release-2.8.1`: a merge of `310ddf6` into `9a2a695`, the candidate's
    CLAUDE.md kept, tree identical to the candidate.
  - At 7:04 PM PT (03:04 UTC Dec 25), `main` was fast-forwarded `9a2a695..96613b6`.
  - **Rollback point `9a2a695` (2.7.1)**, only under gate RB.
- **Checked live (read-only, 7:06-7:07 PM):**
  - Vercel production `dpl_HQWY54LnSJ3mnkP4Hc4s8TiaLKxt` READY on `96613b6`, with the three production aliases. The
    previous one, `dpl_7J6nQaygd31GBGBPWtx8HsFcm1vc` (2.7.1), is the instant-rollback candidate.
  - GitHub Pages serves sw.js `VERSION 'yyt-20261224-011206'`.
  - `/api/backup?op=info` without a code answers 400 "Missing the recovery code." from the new deployment, with its
    `[backup]` log line.
  - `/crafts/` (Artistry) loads.
  - Dave's phone had been syncing on 2.7.1 just before the push (pulls answering 304).
  - The log `region` field is the region that took the request (Dave's phone: sfo1); both deployments list `iad1` for
    functions.
- **The notes-only CLAUDE.md commit** for this release waits until Dave's phone check after release. A push to `main`
  makes a new production deployment, and on Hobby the instant rollback reaches only the previous one; holding it keeps
  2.7.1 one tap away during the check.
- **Still to do:** Dave's post-release phone check (runbook section 5, phone-only steps for now), the tablet when he has
  it, and Claude's read of the `[backup]` logs and store usage about a day later.

## Release of 0.5b (Dec 23, 2026): 2.7, then 2.7.1
- **9:08 PM, Dave: "Release".** `815db3b` = `--no-ff` merge of `redesign-0.5b` (`e8e5f1d`, v1.1) into `main`; tree identical
  to `e8e5f1d`. Rollback point `7780dc9` (2.6): `git revert -m 1 815db3b`, only after gate RB (never the app without the
  server after the move). All 24 offline and 10 browser suites passed on it. Gate R0 closed before release: the last
  unguarded preview `dpl_B7enag7yk…` answered not found (retention); every remaining preview has the `previewBlocked` guard.
  Dave's tablet was away: phone backup only, tablet updates itself when next opened online.
- **9:22-9:30 PM, Dave's phone (Samsung):** first sync "took too long" (45 s, no answer); 9:23 the hold card, Dave tapped
  All my devices are updated (the move marker was written); then "Syncing…" for about 4 minutes and "Couldn't reach the
  backup", 25 photos failed, 1 change waiting. Ruled out: CORS (a strict two-address Playwright test of the whole move
  with 66 recipes and 25 photos synced in 5 s, scratch harness `xorigin/run.js`), the server being down, Vercel blocking
  the phone (Dave opened `/api/backup?op=info` in Chrome: the JSON answer), the project firewall (no custom rules, no
  attacks), storage reads (a made-up code in a cloud browser on the real app got "No recipes found" at once). Cause **not
  confirmed**; most likely a temporary connection problem between the phone and Vercel (the first request failed before
  the new sync did anything unusual). Vercel's runtime-log tool only shows what the function prints, and the server printed
  nothing then; request stats (Observability Plus) are paid, not used.
- **9:58 PM, 2.7.1 (`616b986`, approved by Dave 9:47 PM):** api/backup.js prints one `[backup]` line per request on Vercel
  (`[backup] start {op}` and `[backup] {op, m, sv, st, ms, inKB, ans, calls:[{fn, f (latest/photo/marker/day/people), ms,
  st, err}]}`, plus `[backup] slow` for a storage call over 5 s; no codes, folders or recipe text; off in the tests). Read
  with the Vercel connector: `get_runtime_logs` (project and team ids under "Screenshot recipes like the rest"), within
  about an hour. App: Sync activity names the failing step ("Couldn't sync (getting the cloud copy|sending photos|sending
  your changes): …"), logs one line per run when photos fail, and the photo loop stops after 2 connection failures in a row.
- **10:05 PM: "Synced today at 10:05 PM · 66 recipes"** on Dave's phone. Server side (logs): pull 304, 25 photo checks all
  matching byte for byte (about 150 ms each; the phone took up to 17 s between some of them), save 197 KB (latest + the
  day copy, 1.6 s). **Dave's cloud copy in the new format: about 197 KB for 66 recipes** (baseline for Batch 4 storage).

## Milestone 0.5b: the new sync (built Dec 23, 2026 on `redesign-0.5b`; released the same night, see above)
Approved by Dave Dec 23, 2026 (9:36 AM PT): build 0.5b on its own branch, previews only on the pretend cloud, nothing merged
or released, free services only. Design: *Milestone 0.5 Safety Spec v0.4* sections 2-3 and 5.2; tests: its section 6 plus
Dave's Dec 20 list (migration races, idempotent recovery, safe rollback, photo content by hash, uncertain legacy edits,
unresolved conflicts). **Release needs Dave's separate OK and follows the release runbook (0.5b QA report).**
- **Server** (api/backup.js, YumYum only; Artistry's path is byte-for-byte the same, tests/backup.contract.test.js part A):
  the new app sends `&sv=3` on every request. Saves need `if` (`none` = create-only put, else `ifMatch`, no pre-check);
  after a failed put the server reads the etag: unreadable -> `{unknown:true}` (never ok), changed -> `{conflict, etag}`
  (`etag:''` when storage claims the same copy). The first new-app save, or `POST op=migrate`, writes the person's move
  marker `<folder>/migrated.json` (create-only). From then on an app without `sv=3` (2.6) gets `{needsUpdate:true}` with
  "This copy of YumYum needs to update. Close it and open it again while online." on every op (fail closed if the marker
  can't be read). Pulls of a copy 2.6 wrote say `migrated` true/false/null; `&hold=1` adds it to unchanged (304) answers.
  Photos: create-only, the answer has the SHA-256 (`hash`); an existing photo counts only if its bytes hash the same
  (`existed`), else `photoMismatch`; `GET op=photocheck&id=` hashes one. Day copies: create-only, server date unless the
  device's day is within 1 day. People list: `ifMatch` with 3 tries. Answers carry the server time `at`; saves echo `wid`.
  The 7 weak spots 0.5a recorded as KNOWN (E1-E5, SDK retry) now pass as fixed.
- **Engine** (lib/sync.js, copied into the app as `YSync`): records carry `_y = {v (version stamp), fs (per-field
  stamps), alt (losing values waiting for Dave), altd (answered), made (Made it log: base + events with ids), at
  (updatedAt this app wrote; a different updatedAt means 2.6 changed it since), b (floor stamp for fields 2.6 may have
  changed), kept (kept on purpose over a delete)}`. Stamps are hybrid-clock strings `<13-digit ms>.<4-digit counter>.<device>`.
  Three-way per field against the last confirmed cloud copy: one side changed -> that side; both -> newer stamp, and for
  text and lists (REVIEW fields) the other value goes to `_y.alt` ("Edited on two devices"); sets (tags, collections,
  meal(s), cats, hols) merge item by item; small values keep the newer and the activity log says so. Merges are
  symmetric (both devices compute the same record; tested over 300 random cases). No base yet (first run after the
  update): 2.6's last pull time decides which side changed. Deletes carry the deleted version (`sync.gonev`); a record
  changed after a delete goes to review; more than 10, or more than 20%, of the recipes deleted elsewhere at once are held (no minimum count since v0.9: 1 of 1 or 2 of 5 is held). A recipe only on this device that
  was in the cloud before is asked about ("Found only on this device"). The cloud file stays readable by 2.6
  (madeCount, lastMade, updatedAt, plain-time `sync.gone`, `sync.keyT`); new: `syncv:3`, `by`, `wid`, `prev`, `chain`
  (last 8), `mig`, `sync.gonev`, `sync.keyH`.
- **App** (tools/app.html, "cloud backup and sync (0.5b)" block): `syncRun` (old name `cloudBackup` kept): pull, merge,
  apply, photos up (each confirmed only when the server's SHA-256 matches this device's), shrink check (a send much smaller
  than the cloud's copy is blocked and asked about), save with a write id; up to 4 rounds, then backoff 30 s / 2 / 10 /
  30 min. A save whose answer is lost is kept in IndexedDB meta `syncSent` and confirmed by its write id on the next pull;
  a confirmed write missing from the cloud's chain counts as lost and is merged again from `syncPrev`. State: meta
  `syncState`, `syncBase` (last confirmed cloud copy), `syncPrev`; 2.6's `yyt-sync-v1` keeps getting its markers, setting
  times and etag so a rollback carries on. **Hold:** a cloud copy written by 2.6 (and no move marker) -> "Waiting for
  your other devices to update": it takes the cloud's changes and sends nothing until Dave taps **All my devices are
  updated** (`syncMigrate`: `op=migrate`, then a normal sync). Status: Synced <time> only when confirmed and nothing
  waits; otherwise "Waiting to send · N changes, N photos · next try", "Offline · …", "Couldn't sync: …". Me › Sync &
  backup › More: Review, Sync health (counts, compare with a downloaded backup file), Sync activity (last 200), Bring
  back an older copy. Review: recipe page card "Edited on two devices" (Keep what's showing / Use the other one);
  Me › Review for deleted-elsewhere, only-here, held deletions and blocked sends. **Made it**: each tap is an event with
  its own id (a second tap within 2 minutes asks "Count it again?"); a 2.6 increase on a logged record counts once, a
  2.6 decrease is asked about. **Restore** (file or cloud copy) is a review import: "Add what's missing" (default; a
  recipe here but different keeps this version and offers the backup's text in Review; a recipe deleted here comes back
  and beats the delete) or "Replace everything" (type REPLACE).
- **Preview:** banner "PREVIEW 0.5b · pretend cloud". Sync runs against a pretend cloud in that browser (`fakeFetch`,
  IndexedDB meta `fakeCloud`), never the network, with tools that act like the other device: change a recipe, edit the
  same recipe on both, delete one you changed, delete 12, an old app's Made it, make the cloud an old app's copy (hold),
  reset. No "I have a code" there, and a real code saved in that browser is never used.
- **Known limits:** a 2.6 copy used after the move (refused, "needs to update") that marks Made it on a recipe the other
  device also marked keeps the higher count when it updates (no base to tell them apart). Photos sent through an older
  server (API-only rollback) show as sent but not checked, and are checked when the new server is back. During the hold,
  two 2.6 devices sync with each other as before.
- **Rollback:** revert the merge on `main` (GitHub Pages and the Vercel API go back together). Never roll back the app
  without the server after the move. Re-releasing later: the move marker is still there, so no hold the second time;
  2.6 copies are refused until updated and keep their unsent edits. Tested: tests/legacy-harness.playwright.js part 6,
  tests/compat-matrix.playwright.js.

- **Corrective patch v0.9 (Dec 23, 2026), after ChatGPT's adversarial QA of v0.8 (`a6eeff8`) found 5 release blockers:**
  (1) **Move marker first:** every `sv=3` save confirms `migrated.json` (`ensureMarker`: head, create-only put when
  missing, re-read on a race; remembered 10 min per warm function) *before* writing any new-format data; can't confirm ->
  `{unknown:true}`, nothing written. In-flight 2.6 requests are refused too: a 2.6 pull or `op=get` whose body turns out to
  be new-format (`syncv:3`) gets `needsUpdate`, and a 2.6 save whose put fails re-reads the marker (there -> `needsUpdate`,
  unreadable -> unknown), so no etag is handed out. (2) **Edit vs delete:** `sync.gonev[k]` holds the deleted recipe's own
  version (`YSync.goneVersion(r)` = its stamp, from `delRecipe` -> `syncGone(k, r)`), not the time of the delete
  (`sync.gone` keeps the time, for 2.6 and for marker expiry). A copy changed since the last synced base, or newer than the
  deleted version, is kept and asked about, on either side, whatever the clocks say. (3) **Mass deletion and shrink
  check:** the extra "more than 2" condition is gone from `mergeBox` and `shrinkCheck` (2 of 5 = 40% is held / blocked;
  the threshold is `> 20%` or `> 10`). (4) **Photo status:** `syncCounts` = {changes, photosUp (waiting + failed),
  photosWaiting, photosFailed, photosOk (confirmed, not `uv`), photosUnverified (`uv`), photosDown, photosMissing
  (`SY.downMiss`, still referenced), review, fields}; `syncStatus` is never `ok` while any photo is waiting, failed,
  unverified, coming down or missing. A failed upload is `{s:'p', err, tries}` and retried (60 s), not an error banner. A
  photo missing from the cloud is looked for again after 10 min, or right away on Sync now (`syncPhotosDown(manual)`).
  Me shows each state ("Getting N photos…", "Waiting for N photos your other device hasn't sent yet", "N photos sent, not
  checked yet"), Sync health has 6 photo rows. (5) **Restore:** `restoreData` keeps `photoRef` until the photo is fetched
  and saved (then `SY.photos[ref]` with its hash), counts `photosLater` and reports it ("sync keeps trying"); restored
  recipes keep their `_y` (open review items, Made it events; `restoreNotes`), and *Replace everything* merges both sides'
  Made it logs and keeps both sides' review items. Tests: tests/qa-blockers.test.js (42; 22 fail on a6eeff8) and
  tests/qa-blockers.playwright.js (19; 14 fail on a6eeff8). The engine tests' one-recipe cases now use 10-recipe boxes.
- **Corrective patch v1.0 (Dec 23, 2026), after ChatGPT's QA of v0.9 (`2e0160c`, 139 independent checks passed, 2 items):**
  (1) **Open deletion conflicts stay open:** a recipe kept here over a delete from another device ("deleted on your
  other device, but it has changes from this device") is passed into every merge as `st.pend` (from `SY.rv` `del:there:` items,
  `syncPend()`), so it stays kept, unsent and asked about over repeated syncs, restarts and the move, whatever the base or
  the clocks say. Before, the second sync lost it: the saved copy no longer had it, so nothing looked unsent, and a 2.6
  delete's time beat the earlier edit. `keepPast` moves such a copy's `updatedAt` (and `_y.at`) just past the delete,
  version and field stamps unchanged, so 2.6's own rule (deletes a copy not newer than the delete) keeps it after a
  rollback; back on 0.5b the question is still open (the cloud copy 2.6 sent stays, the delete stays undecided).
  **Keep it** now outranks the delete it answers on every device: `keptOver` stamps `_y.kept` past the delete's version
  (`hlcSeen`), and a device that deleted it takes back any copy with `keptAfter` (before, a Keep was honored there only
  when the recipe had been edited after the delete; the same applied to "Keep them" on held mass deletions).
  **Delete** leaves it gone everywhere. (2) **Truthful confirmations:** moving to the new sync, turning sync on,
  connecting with a code and Sync now all say `syncReport(await syncSettled())` (the real `syncStatus`, after any sync
  already running): "Synced" only when nothing waits, otherwise "Not synced yet:" with every waiting part named. Before,
  the move said "Synced. Your devices use the new sync now." from `syncRun`'s yes/no while a photo was still coming down.
  Preview tool **Old app: delete a recipe you changed** (`pvolddel`). Tests: tests/qa-v10.test.js (47; 22 fail on
  2e0160c) and tests/qa-v10.playwright.js (23, with the real 2.6 build; 14 fail on 2e0160c).
- **Corrective patch v1.1 (Dec 23, 2026), after ChatGPT's QA of v1.0 (`df11fc6`, 186 independent checks passed, 1 regression):**
  after Keep it, deleting the (unchanged) recipe again brought it back without a question, because the new delete's version
  was the recipe's own stamp, older than the old `_y.kept`. Now a Keep answers one delete and outranks only that one:
  `goneVersion(r)` = the later of the recipe's stamp and its `_y.kept` (a delete of a kept recipe counts the Keep), and
  `keptOver` records `_y.kd` = the time of the delete it answered (carried by `mergeRecord`); `keptAfter` holds only for that
  delete (or an older one). A later delete from a device that never saw the Keep brings the recipe back there and asks
  ("Deleted here, changed on your other device"; `keptStamp` restores, `keptAfter` decides whether to ask, decided before the
  marker is dropped). Tests: tests/qa-v11.test.js (35; 27 fail on df11fc6), tests/qa-v11.playwright.js (11, real app on two
  devices; 7 fail on df11fc6). **Rollback with unresolved deletions (ChatGPT, Dec 23):** never resurrect held mass deletions
  automatically; before any rollback, every device downloads a fresh backup and Dave decides each open deletion item
  explicitly (release runbook, gate RB). Recovery from that file only on Dave's say-so.
- **Release gate R0 (closed at release, Dec 23, 2026; the preview was gone by retention):** the last unguarded preview `dpl_B7enag7yk…` (live-check, Nov 22, 2.6 server, built while the
  store was still connected to Preview) still answers past the "store set up" check (Dec 23 probe without a code:
  "Missing the recovery code"), so it is **not** proven isolated. It sits behind Vercel Authentication (project setting:
  all deployments except the production domains). It must be deleted (Dave: Vercel > Deployments > that one > ⋯ > Delete)
  or gone by retention before release. New previews are isolated (store connected to Production only since Dec 20).
  Rechecked Dec 23, 2026 (v1.0): still READY; Vercel Authentication still on (`all_except_custom_domains`); a plain public
  fetch of it is turned away before the page (production answers the same request), so only someone signed in to Dave's
  Vercel team can reach it. Still to be deleted before release.

## Batch 2: Design A+ (built Dec 23, 2026 on `batch-2`, on top of 2.7.1; released Dec 24, 2026 as 2.8.1)
Boards: claude.ai design artifact "YumYum redesign previews v0.2" (slug 990b7774-7448-483f-8e8e-fbe460089f58), page
"Batch 2 · final for sign-off". **Dave signed off Dec 23, 2026, 10:43 PM ("Approved")**, including no new phone tabs:
the Inbox (Batch 3) goes at the top of Yums with a number on the Yums tab, the Meal plan (Batch 4) shares the List tab
with a switch, and on tablets both get their own places in the side rail. Release needs Dave's separate OK.
What's in it (acceptance criteria from the Implementation Plan v0.2, AC-1.x):
- **Home** (AC-1.1, 1.2; `V.home`, `homeForYouSec`, `homeHolSec`, `homeBrowseSec` in 20-views.js): greeting; a big search
  bar ("Search N Yums or find new ones", with Ingredients -> What can I cook); three quick actions (What can I cook?, Save
  a recipe, Shopping list · N); Just for you (lane chips, 4 ideas on a phone, 8 on a tablet, Refresh, All N); Holidays &
  seasons as two cards (the next holiday with its countdown; the season) opening the two tabs; Recently saved (smaller
  cards); Browse your Yums chips (top 3 categories, top cuisine, Want to try, Cook it again = Made it, Under 30 min, All
  categories). Gone from Home (still in Yums, Search and Discover): the holiday tile row, cuisine and category tiles,
  saved videos, quick fixes, still want to try, cook it again rows, the What can I cook card, "What are we cooking?".
- **Tablet side rail** (AC-1.16; `navHTML`, CSS `@media (min-width:768px)`): logo, Save, Home, Search, Yums, (Inbox and
  Plan: `hidden` until built), List, Cook, then Timers and Me at the bottom; body `padding-left:88px`; the recipe page's
  bottom bar, toasts and the timer pill moved to fit. Phones keep the same 7-place bottom bar.
- **Colors**: the A+ tokens: light `--ink-3` #7D7088 and `--basil` #1F7A52 (more contrast), dark `--ink-3` #A99DB3, new
  `--blue-soft`/`--blue-ink` and `--saffron-ink`. Tap targets 44 px: icon buttons 44, chips 36 tall that take taps 4 px
  above and below (`.chip::before`), card Not for me 34 with a 44 px tap area. Rows: `scroll-padding-inline:16px`.
- **Just for You lanes** (AC-1.3 to 1.11; lib/foryou.js = `YFor`, part 56): see "Just for You lanes: how they work".
- **Holidays & seasons page** (AC-1.12, 1.13): two tabs (route `{name:'hol', key:'_all', ht:'holidays'|'seasons'}`; the
  key is `ht`, because go() treats any route with `tab` as a bottom-bar place with no way back). Holidays: Next up (big,
  countdown), Also coming up, all 17 by month from this month (one that went by this month is last, "December 2027").
  Seasons: now first, then the next three. Super Bowl "date to confirm" unless the year is in `HOL_CHECKED` (2027: Feb 14,
  NFL.com, checked Dec 23, 2026).
- **Holidays by hand** (AC-1.14): recipe ⋯ menu > Holidays (shows which) > "Which holidays is it for?": each tap saved at
  once as `r.hols` (added) / `r.holsOff` (taken off though the name matches), both synced item by item (lib/sync.js SETS),
  "Let YumYum pick again" clears both. `holAuto`, `holMatch`, `holWhy`, `holSet` in lib/holidays.js.
- **Search's My Yums / New ideas switch** (AC-1.15): My Yums is the old Search, New ideas is Discover's search for the
  same words.
- **Print** (one recipe, 1x): ⋯ > Print this recipe, or the **Print recipe** button under the directions > a sheet (paper
  Letter/A4; layout Automatic/Standard/Compact/Large print; photo, boxes, my notes, nutrition; kept on this device only,
  localStorage `yyt-print-v1`) > Print or save as PDF (Android's own print screen). Page 2 and on start with
  "<name> (continued)" (CSS page margin boxes, Chrome 131+). Not checked on Dave's Samsung yet. See the corrective patch.
- **Cloud copy size** line in Me > Sync & backup > More > Sync health (read only).
- **Release candidate:** `APP_VER` 2.8 (2.8.1 after the corrective patch) with a fresh sw.js VERSION (phones pick up the update), so what's tested is what
  ships. tests/batch2-compat.playwright.js runs this build and the live 2.7.1 build (`setup({prev:true})`, commit 616b986)
  on one sync: mixed versions keep each other's edits and the holiday choices, a rollback to 2.7.1 keeps everything.
- **Still open for Batch 2:** the restyle of the other screens beyond the colors and rail (they work on tablets, checked
  at 800x1280), a
  "My equipment" setting (today: `settings.gear` or 3+ saved names), checks on Dave's phone and tablet.
  Deferred on purpose: printing a whole collection as a cookbook (the roadmap said only if it didn't delay release), and
  scaling servings on the printout.

## Batch 2 corrective patch (Dec 24, 2026, 2.8.1; after ChatGPT's QA of v1.0, 1,824 offline checks passed)
One patch for the four items ChatGPT asked for. Nothing else changed; not merged or released.
- **Refresh rotates** on Home and Discover: each screen records what it showed (`DISC.shownBy.home` / `.discover`);
  Refresh counts those as seen once more (`DISC.views`, a count per idea), and `forYouCtx().rank` puts ideas seen fewer
  times first, so every Refresh brings different ideas until the pool cycles round. No new searches unless the feed is
  over 3 hours old. (Before, Home never recorded what it showed, so its Refresh changed nothing.)
- **Print layouts** (lib/print.js `size`): `standard`; `compact` (9.5 pt text, narrower margins 9/10/10 mm, smaller photo,
  three ingredient columns when stacked, extras in three columns; safe temperatures keep 9 pt); `large` (14 pt text and
  safe temperatures, 22 pt step numbers, bigger boxes, steps across the page; a one-column ingredient list is plain, not a
  one-column multicol box, which Chromium left mostly empty pages around). The app's **Automatic** (`printAuto`) lays the
  recipe out off screen inside the app's own page at the paper's printable width (`PRINT_AREA`, +3% for page breaks) and
  uses Compact only when that saves a page. `nutrition: true` prints the recipe's own nutrition (off by default; offered
  only when the recipe has some). The long turkey sample: Standard 2 pages (95% + 25% on Letter), Automatic = Compact,
  one page (94%); Large print 3 pages (92%, 90%, 44%). Checked from the app's real printed output (page.pdf of the app
  page after Print) in tests/print-app.playwright.js, and per layout in tests/print.playwright.js
  (`tests/lib/pagefill.js` measures how full each page is; samples in `tests/fixtures/print-samples.js`).
- **T-W2 (sync)**: cause found with tests/tw2-soak.playwright.js (70 runs each: 2.7.1 failed 5, Batch 2 failed 1; same
  sync code, so chance). Two devices make the first cloud copy at once on a store whose create-only check isn't atomic:
  both are told "saved", one copy lands over the other. The device whose save was lost noticed it (lost-write path), but
  its recipe was already in `SY.known` from its own save, so the merge filed it as "only on this device, but it was in the
  cloud before" (Review) instead of sending it, and the status said Synced. Fix (71-sync.js): `SY.knownBy` = {recipe id:
  write id of the save that first put it in `known`}; settled when the cloud has the recipe or the save
  (`knownSettle`); after a lost save, those recipes are forgotten (`knownForget`) and go up again as new. A first save of
  a code, or one right after a conflict, is read back once (`op=pull`) before Synced; if another save landed over it,
  it goes again at once. New status `ask` (`syncCounts().onlyHere`): while a recipe is only here waiting for an answer in
  Review (only here, kept over a delete, a held big delete), this device says "Not synced yet: N recipes are only on this
  device until you answer in Review", not Synced. Production uses Vercel Blob's documented atomic conditional writes, so
  the double first save is refused and retried there; 2.7.1 has the same weak spot only if a confirmed save is later lost.
- **Just for You filters** (AC from the Implementation Plan v0.2 #7): Discover > For you > Filter: Cuisine, Meal &
  course, Time (30 min or less, 1 hour or less), Method, Main ingredient. Only what the idea's name or recipe card says
  (`YFor.facetsOf`; cuisine `guessCuisine` or the card's, course `catsOf`, time `timeOf`, method `methodOf`, main the
  protein words of TASTE_TERMS). Any in one group, all across groups; each chip shows the true count with the other
  groups' picks (`YFor.filterIdeas`). Filtered: one grid instead of the lanes, the picks above as removable chips, Clear
  all. Kept while the app is open (`DISC.fsel`), not saved or synced. Not on Home.

## Batch 3 (branch `batch-3`, cut Dec 24, 2026 from the 2.8.1 release `96613b6` with `batch-3-prep` merged in; NOT merged)
- **First commit: the layout fixes** (tools/app/01-styles.css; test tests/tablet-bars.playwright.js, 27 checks on
  390×844, 800×1280 and 1280×800):
  - M1: `.fy-top .btn.sm` is 44 px tall.
  - M2: `.seg2 button` has a 44 px minimum height.
  - M3: on tablets the recipe page keeps 112 px at the end (`body[data-route="recipe"] #view`), so the last line clears
    its bottom bar.
  - M3b: on tablets the timer pill (86 px) and messages (96 px, or 146 px with the pill) sit above the recipe's bottom
    bar. On phones, a message now sits above the timer pill on the recipe page; it sat over it, already so in 2.7.1.
  - M4: on tablets the side rail stays on recipe pages. `body[data-route="recipe"] .tabbar{display:block}` in the
    tablet media query; it was hidden by the phone rule, leaving an empty 88 px strip, against AC-1.16.

  M3b and M4 were found while fixing M3. The layout pass didn't catch them: messages and the timer pill come and go,
  and a missing rail has nothing under it to flag.
- `tests/lib/devices.js` HOOK_NEW also exposes `window.__t.ui = {toast, tmStart}`.
- `APP_VER` is **2.9.3** on the candidate (2.9, then 2.9.1, 2.9.2 and 2.9.3 after the corrective patches; a fresh sw.js VERSION, so phones pick up the update).
- **Dave's five decisions (Dec 24, 2026, 7:20 PM, "Go with recommend"; *Batch 3 Implementation Plan v1.0* section 8):**
  1. shares go to the Inbox first, with **Open now** in the message;
  2. cups <-> grams only for the short cited staples list, shown with "about";
  3. ChatGPT confirms each technique card against the live official page; only `checked` cards ship;
  4. read steps aloud in cooking mode (the phone's own speech), no voice commands;
  5. shared screenshots and videos are read by Gemini automatically (links never are). Since 2.9.1 only after the
     first-use choice on each phone (ChatGPT's QA); see the corrective patch.

- **Design boards (B3.0, Dec 24, 2026; Dave signed off 7:31 PM, "Start building"):** the design canvas "YumYum redesign previews v0.2"
  (slug 990b7774-7448-483f-8e8e-fbe460089f58), page **"Batch 3 · for sign-off"** (id `b3`, boards under `project/b3/`,
  made by a script kept outside the repo). 14 boards: servings and units on the recipe (light, dark), Units: US from a Spanish
  screenshot ("about" on staples, yeast stays in grams, 350°F (180°C)), Inbox at the top of Yums (Ready, Reading with Gemini,
  Needs a look, Looks like one you have, Couldn't read; Yums tab badge; "Added to your Inbox · Open now"), Inbox on a
  tablet (rail place, list + detail), Looks like one you have (sheet), Compare, Before you start, Cooking mode (light, dark;
  step ingredients at the chosen servings, time chips, Read aloud, tip button, Show all ingredients, screen stays on),
  Finished (Made it counted once, rating, note), Cooking mode on a tablet, tips on steps with a card sheet (sample wording),
  Me > My kitchen.
- **What's built (Dec 24, 2026, all on `batch-3`, not released).** None of it changes a saved recipe unless the person
  taps something that says so. Commits: `d26a1e8` B3.2, `21d06ac` B3.3, `955aaed` B3.6, `ed30de6` B3.4, `1631005` B3.5,
  `d5519d1` B3.7, `91f8a63` Decision 2 staples, then the compat test and the 2.9 candidate.
  - **B3.2 Servings and units** (tools/app/47-servings-units.js; test tests/servings.playwright.js, 96): a card above the
    ingredients with ½×, 1×, 1½×, 2× and a stepper for any number when the recipe says how many it serves (`data-sv`,
    `data-svd`; not `data-f`, which the click dispatcher reads as a Search filter). The factor (`SCALE[id]`) lasts while
    that recipe or its cooking session is open (`svPrune` in `show()`), never saved or synced. **Units** (As written / US
    / Metric, `data-units`) is one setting, `settings.units` ('us', 'metric' or unset), synced as one value. Lines go
    through `YConv.line` (lib/convert.js, which uses lib/qty.js); a line it can't read shows as written with "as written";
    "Show original" puts the recipe's own words back. Steps change only temperatures (`viewStep`). The grocery list and
    the printout use the same amounts (`scaledLines`; printOpts `scale`, `servings`, `units`, `amount`, `stepText`).
  - **Decision 2 staples** (lib/convert.js `STAPLES`, Dec 24): cups <-> grams only for flour 125 g a cup (FDC 169761) and
    powdered sugar 120 g unsifted (FDC 169656), both read from the FoodData Central API; granulated sugar 200 g (FDC
    169655) and regular butter 227 g (FDC 173410), approved by ChatGPT's QA (Dec 24) from official USDA publications
    (the FDC records themselves couldn't be opened directly); water 240 g. Always shown with "about". Grams -> cups always for these; cups
    -> grams only in Metric with a kitchen scale ticked in My kitchen (else metric keeps a volume). Brown sugar, rice,
    oats, cocoa, honey and milk stay drafts and never cross. Test: tests/convert.test.js (41).
  - **B3.3 My kitchen** (48-my-kitchen.js; tests/kitchen-gear.playwright.js, 44): Me > My kitchen, 20 items in three
    groups (Appliances, Cooking, Tools), saved as `settings.gear` (ids), synced as one value. Once set: Just for You's
    equipment lanes use it (`gearLanes`, no guessing from saved names), What you'll need says "You have it" or what to use
    instead (`gearOwnHTML`), tips for your gear come first, and a ticked kitchen scale lets Metric show grams. Suggestions
    (3+ saved names, e.g. "Air Fryer Wings") need a tap; Not now is kept in `settings.gearNo`.
  - **B3.6 Cooking mode** (49-cook-mode.js; tests/cookmode.playwright.js, 126): Start cooking on the recipe page opens it
    full screen (route `cookmode`). Before you start = `YCook.prepList` at the chosen servings and units, ticks kept on this
    device (localStorage `yyt-prep-v1`, 30 days). Then one step at a time: large text, the ingredients that step uses
    (`YCook.stepUses`), time chips that start timers, **Read aloud** (the phone's own speechSynthesis; no voice commands),
    Show all ingredients (a sheet on phones, a side column on tablets), Back / Next or a 60 px swipe. Wake Lock while open,
    with a plain line when the phone won't keep the screen on. The session `{id, step, f, at, made}` is kept in
    localStorage `yyt-cook-v1` for 12 hours, so leaving the app or a reload comes back to the same step, and Home shows
    Continue cooking. Finished: Made it (the usual log, counted once), a rating, and a note for next time added to My
    notes as "Dec 24: …".
  - **B3.4 Recipe Inbox** (64-inbox.js; tests/inbox.playwright.js, 59, its own server on port 8792 with the real sw.js and
    api/video.js with a pretend Gemini). **This changes how sharing works (Decision 1):** Share > YumYum (a link, a
    screenshot or a video) no longer opens Save a recipe. It adds an Inbox item at once, even offline, goes to Yums and
    says "Added to your Inbox · Open now" (Open now opens Save a recipe as before). Exceptions kept: a shared screenshot or
    video that an unsaved form is waiting for (the 2.4.1 screenshot rescue, `draftJoins`) still goes into that form, and
    previews, the + shortcut, timers and the carnitas link are unchanged. Reading runs in the background while the app is
    open, one item at a time, 4 s apart (`inboxPump`): links with the recipe reader (never Gemini), screenshots and
    videos with Gemini (Decision 5, after the 2.9.1 first-use choice; the same prepPics, `op=image`, video upload and dish-photo crop as the form). "Gemini
    is busy", "free limit" and "slow right now" wait 20, 40 and 60 s and try up to 3 times, then say so. States: Reading,
    Ready (Save saves it in one tap), Needs a look (says what's missing; Edit opens the usual form, with Paste recipe text
    and Use my screenshot), Link only (read when back online), Couldn't read. Skip keeps it 30 days under Skipped. The
    list is IndexedDB meta `inbox` (no limit since 2.9.1; it was 60), the shared files stay in the `share-in` cache as `inbox-<id>-<n>` until
    the item is saved, deleted or its skipped days are up. Nothing in the Inbox syncs or uses Blob: it stays on the phone
    that got the share. Places: the top of Yums with a number on the Yums tab (phones), its own place in the tablet rail.
  - **B3.5 Duplicate check** (65-dupes-ui.js; tests/dupes.playwright.js, 24; lib tests/dupes.test.js, 51): before a new
    recipe is saved from the form, the Inbox or Discover (holiday ideas too), `YDup.check` looks for "Already in My Yums"
    (the same link, tracking codes left out) or "Looks like one you have" (similar name in the same dish family, same main
    ingredient, same method, 60%+ of the ingredients). The dialog says why ("Both are carnitas", "Same method: Instant
    Pot") and offers Compare, Keep both, Add as a version, Skip. Nothing is merged, changed or deleted. The answer goes on
    the new recipe (`notDup`: ids it isn't a duplicate of, now in lib/sync.js SETS, merged item by item; `versionOf`), so
    each pair is asked once, on both devices. After a sync brings recipes from the other device, `dupScan` checks them
    the same way and shows pairs at the top of Yums ("Check these") until answered (localStorage `yyt-dupseen`, ids
    already looked at, seeded on the first run so old recipes aren't asked about; `yyt-duppairs`). lib/dupes.js also
    leaves style words (crispy, easy, best…) and meat words out of the name rule, so "Crispy Instant Pot Carnitas" matches
    "Instant Pot Carnitas".
  - **B3.7 Tips** (66-tips.js; tests/tips.playwright.js, 14): technique and troubleshooting cards (lib/techniques.js) on
    the steps they match (words in the step or cookware it uses, never the title; at most 2 on a step), as "Technique
    tip" or "If something goes wrong" chips that open a sheet with steps, cues, common mistakes, food safety lines, sources
    and the day checked. **Decision 3: only `status: 'checked'` cards show.** In 2.9 all three were drafts (nothing
    showed); since 2.9.1 all three are checked, rebuilt from the sources ChatGPT verified (see the corrective patch).
  - **Preview only: "Preview: try the Inbox"** (`pvInboxHTML` in 64-inbox.js; tests/app-preview.playwright.js): a preview
    has no manifest, so Android can't share to it. In a preview, Yums shows a card to paste a link or pick a screenshot or
    video, which goes in the Inbox exactly as a share would (the files through the `share-in` cache, `inboxAddShare`), read
    by the preview's own reader and Gemini. The real app never shows it. The preview banner no longer names 0.5b.
  - **Mixed versions and rollback** (tests/batch3-compat.playwright.js, 18; `setup({rel:true})` in tests/lib/devices.js
    serves the 2.8.1 build from commit 96613b6): a Batch 3 phone and a 2.8.1 tablet keep each other's Units and My kitchen
    settings, duplicate answers, cooking-mode notes, Made it and edits, the Inbox stays on the phone, rolling the phone
    back to 2.8.1 keeps everything and says Synced, and forward again uses it all. 2.8.1 ignores the new fields; it never
    drops them.
  - **Older tests changed for the new behavior** (nothing else in them): tests/video.playwright.js (shares go to the
    Inbox first), tests/home.playwright.js (the Inbox's rail place on tablets; a hidden badge's text doesn't count),
    tests/sw-preview.playwright.js (a shared link lands in the Inbox; the worker's own part is still compared with 2.6's
    and is the same), tests/inbox.playwright.js (a second copy of a saved recipe is marked "Looks like one you have").
  - **Not checked yet:** Dave's phone (share to the Inbox, the Gemini question, Read aloud, the screen staying on, a real
    Gemini read from the Inbox) and the tablet.

## Batch 3 corrective patch (2.9.3, Dec 25, 2026; after ChatGPT's QA of 2.9.2, approved for Samsung testing; NOT merged)
Small, conservative fallbacks only (commit `c7f05e1`):
- **Tiny amounts** (lib/qty.js): exact teaspoon fractions go down to 1/256 (`tinyTsp`, `exactTiny`), so 1/128 tsp halved is
  1/256 tsp. Anything under 1/128 that isn't exactly 1/256, or anything that would show as 0, keeps the whole line as
  written with `why: 'tiny'`. The page says "Too small to measure at this size. Use a tiny pinch, less than this".
  (2.9.2 showed "about 1/128 tsp", twice the amount.)
- **Lines with more than one amount** (lib/convert.js `otherAmounts`):
  - Covers "1/2 cup flour plus 2 tbsp cornstarch", "1 tsp salt and 1/2 tsp pepper", "3 eggs plus 1 yolk", "1/2 cup sugar,
    divided (1/4 cup for the sauce)" and "2 chicken breasts (about 1 1/2 lb)".
  - At another size such a line is kept as written with `why: 'multi'`, and the page says "It has more than one amount,
    so it isn't changed. Use 2× each".
  - With the Units switch it's kept when anything in it would change.
  - Not counted as a second amount:
    - what the amount reader took (the amounts, a can's size, the counted word)
    - a size in brackets right after the amount or the counted word ("1 package (8 oz)")
    - sizes and cuts ("into 8 wedges", "1 inch")
    - temperatures, times and percents
    - ratios ("80/20")
    - shrimp grades ("31-40 count")
- **Step names** (`ENDS_FOOD`): an ingredient's name in a step counts only when what follows can't be more of a food name.
  - Counts as ending the name: a stop word, punctuation, an adjective (melted…), an article, an "-ly" adverb or an "-ed" word.
  - So "butter beans", "chicken broth", "milk chocolate chips", "cream cheese", "rice vinegar" and "flour mixture" aren't
    "butter", "chicken", "milk", "cream", "rice" or "flour"; they stay as written and marked.
- **Recipe page and print:** `viewLine` returns `why`, and `keptWhy()` words it. The printout adds "(as written)" to a
  kept ingredient line (printOpts `amount`).
- **Thawing card:** "It's also safe to cook food from frozen; it takes about 50% longer. The one exception is a slow cooker:
  thaw all the ingredients before they go in, and never put frozen meat or poultry in one."
  - A matching mistake line was added.
  - The FSIS slow cooker page is now a source.
  - No cooking methods were added: the Big Thaw page names none.
- **Tests:**
  - qty (149), convert (210), techniques (+4).
  - step-amounts.playwright (68: the real page, the warnings, and print at 2× and ½×).
  - 47 of the new offline checks fail on 2.9.2's libraries.
- **Store measured** (connector, read only, Dec 25): 96 files, 12.2 MB, production only, quota not exceeded. The store id
  is `store_PHw9Ya8QzZ3gwvlc`, from the env var's metadata. The value was never read.
- The Batch 4 capacity plan (shared free tier, guardrails G1-G8, gates C0-C3) was delivered as a separate document.

## Batch 3 corrective patch (2.9.2, Dec 25, 2026; after ChatGPT's QA of 2.9.1 at `ca92a00`; NOT merged or released)
ChatGPT accepted the Inbox durability, the end of the eviction, the Gemini consent and the sugar and butter values, and
asked for one focused patch. Commit `178e4c3` on `batch-3`, then the notes. Nothing else changed.
1. **Measurements** (lib/qty.js, lib/convert.js):
   - Under 1/8 tsp an exact fraction stays exact, with denominators up to 128 (1/64, 1/128, 3/64; `tinyTsp`). Anything
     else goes to the nearest small spoon, marked "about", never 0.
   - At 1× an amount already in the chosen system is kept exactly as written: 1/3 tsp is no longer shown as 3/8, and
     8 tbsp is no longer shown as 1/2 cup. In metric, spoons still become ml when they add up to cups.
   - Any amount shown bigger than it really is says "about" (`shown(v) > v × 1.01`), and so does any scaled amount off
     by more than 3%.
   - A staple's density is never used on a mixture or a choice (`MIXED`: or, and, plus, with, mix, blend, substitute,
     /, &): "butter or margarine" stays a volume.
   - A line with both a volume and a weight (`dualOf`/`dualLine`: "1 cup (125 g)", "2 cups/250 g", "1 cup flour
     (125 g)", "250 g flour (2 cups)"):
     - In a chosen system it shows only the recipe's own figure for that system (no density).
     - Scaling scales both together.
     - If either part can't be read, it's left as written.
2. **Steps:**
   - An amount is tied to an ingredient only by its whole name (`ingNames`, `phraseKey`): "almond butter" isn't
     "butter", "sugar" isn't "brown sugar", "broth" isn't "chicken broth".
   - A short list of words only describes a food (`DESC`: all-purpose, kosher, sea, unbleached…), and the existing
     `ADJ` words (chopped, melted…) are ignored.
   - A paired amount after the measure or after the food is read with it (`PAIR_AFTER_UNIT`, `PAIR_AFTER_FOOD`).
   - Anything not tied stays as written, marked.
   - The app's `stepIng` uses `YConv.ingNames` (`ingWords` is kept as an alias).
3. **Temperatures** (`tempParts`/`temps`):
   - Signed and one-digit values are read ("-18 °C", "−18°C", "minus 18 °C", "0 °F"; a degree mark or word is
     needed). -18 °C used to come out as -65 °F.
   - How each is rounded depends on what it's for (`classOf`):

     | Kind | Rounding | Example |
     |---|---|---|
     | Oven, 250 °F / 120 °C and up | 25 °F / 5 °C steps | |
     | Cold limit: fridge, freezer, chill, cool to, "or below", or 41 °F and colder | down | 40 °F -> 4 °C, -18 °C -> -1 °F |
     | Minimum: until, reaches, at least, internal, thermometer, reheat, hold, "to" with a hot value | up | |
     | Warm liquid or the room | nearest degree | |
     | Unclear, both ways, or "between X and Y" | kept as written; marked in steps | |
4. **Gemini** (64-inbox.js):
   - Turning automatic reading off moves every screenshot or video waiting to be read, or waiting to retry, to Not read
     yet ("Paused: automatic reading is off…"). It clears `go`.
   - A read already under way finishes that one call. If Gemini was busy, the item waits instead of retrying.
   - Try again sets `go` for that one item only.
   - After a restart, anything waiting that may not be read is Not read yet.
   - Status and buttons never say Waiting for one that won't be read. The pump's timer counts only readable ones.
5. **Cards** (lib/techniques.js; `reviewed: '2026-12-25'`):
   - Thawing: the refrigerator at 40 °F (4 °C) or below (FoodSafety.gov cold storage chart).
   - Slow cooker:
     - Thaw every ingredient. Never frozen meat or poultry, because it can spend too long thawing (USDA FSIS Ask USDA,
       usda.gov). "Frozen vegetables are fine" is now hidden: MSU says so, USDA says thaw everything.
     - Reheat on the stove, in the microwave or in an oven at 325 °F+ to 165 °F, then hold at 140 °F+ (FSIS Ask USDA
       reheating and hot-holding pages, read with the cloud browser because they're script-rendered).
     - 165 °F for all poultry including ground; 160 °F for ground beef, pork, veal and lamb (FoodSafety.gov chart).
   - Instant Pot:
     - Open only when fully depressurized (float valve down).
     - Natural release vs quick release, with hands, face and skin away and the steam release never covered. How you
       switch it depends on the model, so follow its manual.
     - Natural release for starchy, thick or fatty foods and foods that expand.
     - "Some models show BRN" (Duo manual pp. 13-14, instantpot.com FAQ).
6. **Tests:**
   - tests/qty.test.js (134), tests/convert.test.js (149), tests/techniques.test.js (65).
   - tests/inbox-safety.playwright.js (83): part C covers retries paused, Try again for one item, a busy read under way,
     and a restart.
   - tests/step-amounts.playwright.js (58): the 2.9.2 cases on the real recipe page.
   - tests/tips.playwright.js (16).
7. **Known test timing issue (maintenance, not a defect):** two sync browser checks depend on timing and fail now and
   then:
   - T-M12: the shrink check, when a background sync starts between the setup and the check.
   - T-W2: "the lost write was noticed", which needs the two simulated first saves to really collide.

   Evidence:
   - 2.9.1: 1 failure in 9 runs (Claude's loaded machine and GitHub run 3).
   - The CI-verified 2.9: 1 failure in 4.
   - Every run passed its convergence and data checks (both recipes everywhere, no false Synced).

   To do: make them deterministic. Wait for any running sync before T-M12, and force the collision in T-W2.

## Batch 3 corrective patch (2.9.1, Dec 24, 2026; after ChatGPT's QA of the 2.9 candidate; NOT merged or released)
ChatGPT accepted the 2.9 automated results (CI run 2) and asked for one consolidated patch with a regression test for each
finding. Production stays blocked until it's verified. Commits on `batch-3`: `c0565af` (items 3, 4, 5, 7) and `4984deb`
(items 1, 2, 6), then the notes. Nothing else changed.
1. **The Inbox never loses a share** (64-inbox.js; IndexedDB `putStrict` in 10-base.js; boot in 90-install-boot.js).
   - No item limit: the 60-item eviction is gone. Only items Dave skipped leave by themselves, after their 30 days.
   - A shared screenshot or video: the item is written first (state `importing`, with the share slots), with strict
     durability and read back (`inboxPersistNow`); each file is copied to `inbox-<id>-<n>` and read back at the same
     size (`ibCopyFile`, `ibImport`); the item says so on the phone; only then are the shared originals deleted.
   - If any step fails (phone full, an empty copy, the list can't be written) the share opens Save a recipe as before
     ("Couldn't keep that in your Inbox…") and nothing half-made stays in the Inbox.
   - Saving from the Inbox writes `x.saving = <recipe id>` durably, then the recipe with strict durability, read back
     (`ibRecipeStored`); only then do the item and its files go (`inboxRemove`: `deleting` mark, files, item). A recipe
     that can't be confirmed keeps the item ("…so it's still in your Inbox too"). The form's save does the same.
   - On opening, `inboxRecover` finishes or undoes each mark: `importing` copies again from the slots (unless this
     opening brings a new shared file, which owns the slots), or becomes Couldn't read "…the file is gone. Please share
     it again." (kept, with Delete); `saving` with the recipe there finishes the clean-up (no second copy), without it is
     undone; `deleting` finishes. `ibAskPersist` asks Chrome to keep the storage (at most daily, `yyt-persist-ask`).
   - Test: tests/inbox-safety.playwright.js part A (the app killed mid-import, mid-save before and after the recipe is
     written, failed and empty copies, a failed list write, 70+ items, cut-off deletes and skips).
2. **Gemini first-use choice** (64-inbox.js `gemChoice`/`gemSet`, 62/63 for the form, 20-views.js `geminiPanel`).
   localStorage `yyt-gemini-v1` = `auto` | `ask` (this phone only, not synced). Until it's `auto`, a shared screenshot or
   video waits in the Inbox as **Not read yet** with **Read with Gemini** (that one only, `x.go`); the first time, the
   Inbox asks "Read shared screenshots and videos with Gemini?" (what is sent to whom; Yes, read them for me / Ask me each
   time). Me > **Gemini and your shares** has the switch; the Inbox page says how it's set. A shared screenshot or video
   that joins a waiting form (or that the Inbox couldn't keep) waits in the form with "Read it with Gemini" (and, before
   any answer, "Always read shared ones"). Links never use Gemini. Picking a file with Fill in from a screenshot / video
   is itself the tap, as before. Test: tests/inbox-safety.playwright.js part B; tests/inbox.playwright.js and
   tests/video.playwright.js now set `auto` first (they test automatic reading).
3. **Amounts in steps follow servings and units** (`YConv.step` in lib/convert.js; `stepHTML`/`stepParts` in
   47-servings-units.js; recipe page, cooking mode and the printout). A number with a unit and one of the recipe's own
   ingredient words is scaled and converted like the ingredient line; a number it can't tie to an ingredient stays as
   written and is marked "as written" (with a note under the steps); times, temperatures, pan and piece sizes, step
   numbers and shares ("1/2 of the sauce") never change. Test: tests/step-amounts.playwright.js (51).
4. **Small amounts and staples** (lib/qty.js, lib/convert.js): under 1/8 tsp the 1/16 and 1/32 spoons (never rounded up
   or to 0); a scaled amount no kitchen measure shows closely says "about"; pinches and dashes plural. Staples cross cups
   and grams only when the ingredient's name is exactly a staple's (`nameOf`, `names`): butter beans, water chestnuts,
   peanut butter and the like never do, nor does a line that says "sift". Tests: tests/qty.test.js (120),
   tests/convert.test.js (104).
5. **Safe temperatures**: a converted minimum is never rounded down and a maximum never up (oven heat keeps 25 °F / 5 °C
   steps); the recipe's own value stays in brackets (160 °F -> 72 °C, 74 °C -> 166 °F).
6. **Technique cards** (lib/techniques.js): thawing (USDA FSIS The Big Thaw and Turkey Basics, USDA, MSU Extension E3259),
   slow cooker (MSU Extension E3255, FoodSafety.gov, USDA, USDA FSIS) and Instant Pot "Food Burn" (Instant Brands' Duo
   manual, 2021: pp. 11, 32, 41) rebuilt line by line from those sources, `reviewed: '2026-12-24'`, `status: 'checked'`
   (so they show). What wasn't in the sources or fits only some models is listed in each card's `hidden` and never shown
   (the "no ice crystals" cue, "heat until steaming", power-outage advice, minimum liquid amounts, Sealing and restart,
   sauce on top, other models' messages, America's Test Kitchen). Tests: tests/techniques.test.js (54),
   tests/tips.playwright.js (16), tests/cookmode.test.js. With the cards showing, CI run 3's layout pass found the prep
   list's small tip chip 36 px tall on tablets; `.tipchip.sm` is now 44 px (checked in tests/tips.playwright.js).
7. **Sugar 200 g and butter 227 g a cup**: approved by ChatGPT's QA from official USDA publications; the source text in
   `STAPLES` says so.

## Batch 3 prep (Dec 24, 2026; branch `batch-3-prep`, from the frozen Batch 2 candidate `310ddf6`; lib only, merged into `batch-3`)
Batch 2 was frozen at `310ddf6` on Dec 24 (ChatGPT approved v1.1 for device testing; Dave has no tablet with him, so the
tablet checks move to after release). The *Batch 3 Implementation Plan v1.0* (Claude, Dec 24) is waiting on Dave's 5
decisions. As the roadmap allows during a review, the parts that only touch `lib/` started (not in the app yet):
- **lib/qty.js** (`YQty`): reads the amount at the start of an ingredient line (whole, decimal, `1 1/2`, `1-1/2`, `½`,
  `1½`, ranges, `500g`, word numbers, "half an onion", "a dozen", `1 (14 oz) can`, `2 14.5 oz cans`, `1 cup (240 ml)`,
  `1 cup plus 2 tablespoons`, "juice of 1 lime", "Ground beef - 1 lb"). `rewrite(line, {f, system, density, cross})`
  writes it again: only amounts, unit words (cup/cups, kept abbreviations), containers and counters (cans, cloves,
  bunches), and a short list of counted foods (`NOUNS`: eggs, onions, limes…, only when the word ends the name: "2 lemon
  wedges" stays) change. Units: kitchen fractions (spoons and cups to the eighth, tablespoons to the half, lb/oz to the
  quarter, items to the half with "about"), metric to 5 over 50; a unit changes only when the old one reads badly
  (1/3 tbsp -> 1 tsp, 8 tbsp -> 1/2 cup, 1/3 lb -> 5 1/4 oz, 1500 g -> 1.5 kg). A line it can't read is left exactly as
  written and marked `ok:false, note:'as written'`. NIST kitchen values (1 cup 240 ml, 1 tbsp 15 ml, 1 tsp 5 ml);
  weights exact. Tests: tests/qty.test.js (108).
- **lib/convert.js** (`YConv`): the Units switch. `line(text, {system, f, scale})`: US <-> metric within volume and
  weight (teaspoons and tablespoons stay in metric; cans, counts and sizes stay; the bracketed second amount goes),
  `temps(text, system)`: °F <-> °C with the recipe's own value in brackets, oven heat rounded to 25 °F / 5 °C, cooler
  temperatures to the degree (165 °F = 74 °C); a bare "350" or "2 C" is never touched. `STAPLES`: cups <-> grams for 11
  staples, **all `draft` with no value** until each is confirmed against USDA FoodData Central (Decision 2), so nothing
  crosses yet. Tests: tests/convert.test.js (34; the staples rule is tested with test-only values).
- **lib/dupes.js** (`YDup`, B3.5): `linkKey` cleans a link (tracking codes `utm_*`, `igsh`, `si`, `fbclid`… dropped, www/m.,
  the last slash, `#part` and `/amp` ignored; a `?p=101` kept) and compares TikTok by video id, Instagram by post code
  (reel/p/tv), YouTube by video id (watch, Shorts, youtu.be, embed, live), Facebook by video/reel/post id, Pinterest by pin
  id; a short link counts by the address the reader resolved (`finalUrl`, `mediaUrl`), never guessed. `looksAlike(a, b)`
  needs all four: a similar name in the same dish family (`YFor.family`, method words left out), the same main
  ingredient, the same method, and 60%+ of the needed foods the same (counted against the longer list). `check(cand,
  list)` before saving (`same`/`like`), `afterSync(incomingIds, list)` (each pair once, the same way round on both
  devices), `compare(a, b)` for the Compare screen; `notDup` and `versionOf` on either recipe skip a pair. Never changes,
  merges or deletes anything. Tests: tests/dupes.test.js (47; "Carnitas" vs "Carnitas Tacos" don't match, the same
  link with tracking codes does). `notDup` is in lib/sync.js SETS since
  the app change (B3.5), with the mixed-version test.
- **lib/cookmode.js** (`YCook`, B3.6): `prepList(r)` = Before you start: chop, dice, mince, juice, zest, thaw, soften,
  heat the oven/air fryer, measure out, only where the recipe says so, in its own words and amounts ("Mince 2 cloves
  garlic", "Zest the lemon (1 tsp zest)", "Thaw 1 lb shrimp (if frozen)" with the thawing card); canned or bought-ready
  foods aren't prep; oven and thawing first. `stepUses(r)` = the ingredient lines each step uses (foods, food families,
  plain names, "the sauce ingredients" -> that group, "the spices" -> the spice lines). Tests: tests/cookmode.test.js (33).
- **lib/techniques.js** `match(recipe, gear, opts)`: cards on steps by whole words in a step or cookware the step uses
  (`gearFor` ids), or the recipe's cookware list (step 0); never the title; at most 2 cards a step and 2 steps a card;
  only `checked` cards unless `opts.drafts`. The thawing card no longer matches "frozen" alone ("add the frozen peas").

## Batch 2 prep (Dec 23, 2026; branch `batch-2`, on top of 2.7.1, NOT merged)
Dave and ChatGPT approved the *Accelerated Roadmap v0.1* (Claude) on Dec 23, 2026: finish 0.5b, then Batch 2 (Design A+,
single-recipe printing first; collection cookbook printing only if it doesn't delay release), Batch 3 (recipe and cooking
tools), Batch 4 (planning, grocery, pantry, bulk import after measuring storage). Independent prep started while 0.5b
testing finishes. First built on `batch-2-prep` (from `e8e5f1d`); after the release it was redone on top of 2.7.1 as
`batch-2` (the split regenerated from 2.7.1's tools/app.html: only 71-sync.js changed; the other commits cherry-picked).
- **Byte-identical split** of tools/app.html into tools/app/ (see "How it's built"): on `batch-2` the parts join to
  2.7.1's tools/app.html (SHA-256 76ddb841…0734; `python3 tools/app_parts.py check 616b986`). First verified on
  `batch-2-prep` from a clean clone (e8e5f1d, 54d23580…16d7: deleting tools/app.html and index.html and building from the
  parts gave both back exactly; all suites the same counts).
- **lib/print.js** (not in the app yet): one recipe on paper. Letter and A4 PDFs of three sample recipes in
  tests/print.playwright.js: typical ones fit 1 page, a 23-ingredient recipe 2 pages. Now in the app (see Batch 2 above).
- **lib/techniques.js** (not in the app yet): the card format, 3 draft cards (thawing, slow cooker safety,
  Instant Pot Burn) and a plan for 27 more. Drafts list what to confirm against the live official page (the live FSIS
  pages couldn't be opened from a Claude session on Dec 23, 2026; archive copies and extension pages were used).
- Storage measurement: Dave's cloud copy is about 197 KB for 66 recipes in the new format (server log, Dec 23, 10:05 PM);
  the store had 94 files, 12 MB of 1 GB on Dec 20. A read-only "cloud copy size" line in Sync health (Batch 2) and Dave's
  Vercel Usage page cover the rest.

## Magazine carnitas import (added Nov 7, 2026; documented Dec 20, 2026)
Commits `833689f`, `fb778b3` and `71e97dc` (style `feat:`/`chore:`, a different author email than the usual routine, and
they also edited the built index.html and sw.js by hand) added a one-tap import of a photographed magazine recipe:
opening `?import=magazine-carnitas` saves "Instant Pot Carnitas" as recipe id `r-magazine-instant-pot-carnitas-2026`
(`importMagazineCarnitas` in tools/app.html). Still in the app; opening the link twice keeps one copy (checked in
tests/app-preview.playwright.js). It isn't the same as the carnitas recipe Dave asked ChatGPT for on Dec 20.

## Recipe reader: what works (confirmed live Sept 26, 2026)
- **Websites:** schema.org Recipe data plus WP Recipe Maker, Tasty Recipes, and Mediavine card
  extras. When a site blocks servers (Allrecipes 402, Budget Bytes 403, Food Network 403) it
  reads the Internet Archive's copy instead.
- **TikTok:** reads the post's own page first for the full caption (the part behind "more"),
  with TikTok's oEmbed as a fallback. Handles /t/ and vm. short links and photo slideshows.
  Tested: @jaffryk.ward chicken and dumplings (9 ingredients in 2 groups, 3 steps),
  @mamawgailcooks chicken and dumplings (8 ingredients, 11 steps).
- **Instagram:** the post's `/embed/captioned/` page for the full caption, photo, and creator.
  Tested on a real Crack Chicken Penne post (13 ingredients, 7 steps).
  **v2.3.2 (Nov 21, 2026; Dave's reel `instagram.com/reel/DfL…` failed with "Instagram wouldn't share this post's details"):**
  when the embed comes back empty (the creator turned embedding off, or Instagram hands the server an empty app page),
  the reader asks again as a link-preview bot (`IG_BOTS`: facebookexternalhit, then Twitterbot; `fetchText(..., {plain:true})`
  sends only basic headers): first the embed, then the clean `/reel/<code>/` or `/p/<code>/` page, whose `og:description`
  ("101 likes, 146 comments - someone on November 17, 2026: \"caption\"", or without likes when they're hidden) holds the
  whole caption with its line breaks. Checked from GitHub's servers Nov 21, 2026 on six 2026 reels: as a phone the reel page
  has no preview tags at all; as either bot it has the full caption (the same 2,186 characters the embed gave) and photo.
  Debug: `&debug=1&ig=page` skips the embed to test the bot page path. Private posts still can't be read. `READER_V` 16.
  **v2.3.3 (same day): Dave's reel turned out to be shown only to people signed in to Instagram** (`DfLcvZ0o6o6`: the embed
  said "The link to this photo or video may be broken, or the post may have been removed" (`EmbedBrokenMedia`), and the
  reel page had no preview tags for facebookexternalhit, Twitterbot, Googlebot or a phone, from GitHub and from Vercel,
  while other reels read fine at the same moment; usually a private account or an age-limited post). Nothing outside a
  signed-in Instagram can read those. The reader now answers `{ok:false, error:'Instagram only shows this post to people
  signed in to Instagram, so YumYum can't read it.', hint:'record'}`, and the Save sheet (`F.readHint`) says to
  screen-record the reel with its sound and use Fill in from a video, or Paste recipe text. `READER_V` 17.
  The live-check branch (`live-check`, workflow `.github/workflows/live-check.yml`) runs such checks from GitHub when
  `live-check/urls.txt` changes: plain URLs go through the Vercel reader and a user-agent probe, `findbot <reel>` lists newer
  reels from that page, `save <name> <UA> <url>` keeps a gzipped copy in `live-check/pages/`; results land in
  `live-check/out.txt` (read with `git fetch github live-check; git show github/live-check:live-check/out.txt`).
- **YouTube:** the description, plus it follows a "full recipe" link to the recipe site.
- **Pinterest:** follows the pin to the site it came from. Tested: an Add a Pinch enchiladas pin.
- **Facebook:** best effort, because Facebook often hides posts from outside apps. The page's
  preview text is usually cut off ("…1/2 tsp..."), so the reader (v0.8, `READER_V` 7) looks for the
  whole caption in the page's own data, then in Facebook's embed page (`plugins/video.php` or
  `plugins/post.php` with `show_text=true`). If it still only has the start, it drops the half line,
  sets `captionCut`, and the recipe page says so. Photo: og:image, else the video's cover from the
  page data. Confirmed live Sept 26, 2026 on the foodiligence Korean Popcorn Chicken post
  (`facebook.com/foodiligence/posts/1520738373405084`): the preview stopped at 202 characters, the
  page data had the whole 422-character caption (15 ingredients) and a photo. Reel share links
  (`facebook.com/share/r/…`, `/reel/…`) not yet checked live. That creator keeps the directions
  behind "check my bio", so there are no steps to find in the caption.
- **Caption parser:** handles headings like "Ingredients", "Soup base:", "Dumplings:", "For the
  sauce", captions squashed onto one line (two spaces count as a line break), emoji bullets,
  arrow steps, "Step 1", directions written as sentences, trailing hashtags, calorie lines, and
  "Follow for more" chatter, dash bullets on one line, "cut into 1 in pieces" kept whole, and a
  series name before the dish ("Ep 20: Korean Popcorn Chicken" becomes the title). Since v2.1.1: a can size stays with
  its count ("1 8 oz can tomato sauce", "2 14.5 oz cans", "1 1/2 cups" are one line each; "…beef 1 15 oz can beans"
  splits before the 1), and text that starts with a heading ("Ingredients") has no title instead of the first ingredient.
- **Fill in missing details** replaces the ingredients and steps (and an automatic title) when they
  still match what an earlier read gave (`impSig`) and the new read covers the same caption or more.

## Discover: how it works
- **Nov 21, 2026 check (v2.6, `READER_V` 18):** all 50 sites below still answered from Vercel. 38 new candidates were tried
  twice (searches "chicken" and "tamales", through the live-check branch's new `sum <url>` line, which prints each site's
  count, time and error): 16 answered both times and were added: Mexican (topics): Chicano Eats, Mexican Food Journal, My
  Latina Table; Filipino: Foxy Folksy; baking: Live Well Bake Often; general (`wide`): The Country Cook, Ambitious Kitchen,
  A Spicy Perspective, Bless This Mess, Dinners Dishes and Desserts, Lauren's Latest, Love and Lemons, Mommy's Home
  Cooking, Simply Delicious, The Endless Meal, The Kitchen Magpie. Now 66. Blocked and answered-sometimes ones are listed
  in api/discover.js.
- **Edamam (free sign-up, built but off until Dave adds keys):** Edamam's Recipe Search API plans are paid ($9+/month), but
  its Meal Planner **Developer** plan is free and includes recipe calls on web recipes from third-party sites
  (developer.edamam.com/meal-planner-api, read Nov 21, 2026: "FREE", recipe calls per minute 500; "All plans allow only human,
  end user driven requests"; attribution required: "Powered by" + their logo linking to developer.edamam.com). Its index
  covers big sites that turn Vercel away (Food Network, Allrecipes...). `api/discover.js` source `edamam` (`keyed: true`)
  runs only when `EDAMAM_APP_ID` and `EDAMAM_APP_KEY` are set in Vercel and there's a search; it sends
  `Edamam-Account-User: yumyum` (`EDAMAM_USER` overrides), asks only for label/url/image/images/source, skips paywalled
  sites (`PAYWALL`: NYT Cooking, America's Test Kitchen, Cook's Illustrated/Country, WaPo, WSJ) and roundups, and never puts
  the key in a debug answer. It's not `core`/`wide`/topics, so What can I cook and Similar never use it. The phone shows "Some
  ideas found with Powered by Edamam" (`edamamNote`, a text link for now; swap in their logo image once someone can look
  at it). Edamam's image links may expire (signed S3 links, probably an hour; not confirmed for Edamam); a broken image
  falls back to the photo proxy and then the drawn art, and saving reads the recipe's own page. **To turn it on:** sign up
  free at developer.edamam.com (Meal Planner API, Developer plan, Get Started), Dashboard > Applications > the app's
  Application ID and Key, then Vercel > yumyumtumtum > Settings > Environment Variables: `EDAMAM_APP_ID`, `EDAMAM_APP_KEY`
  (Production and Preview), redeploy. Then check `https://yumyumtumtum.vercel.app/api/discover?q=turkey&n=3&debug=1&sites=edamam`.
- Also looked at (Nov 21, 2026), not built: Spoonacular (free plan with a daily point limit, 50 or 150 points depending on
  the source, backlink required; its pricing page wasn't readable that day), TheMealDB (test key "1" free for personal
  projects, a few hundred recipes; a public app is asked to become a paying supporter).
- **Sites that answer (50, Sept 27, 2026):** Delish, The Pioneer Woman, and Tasty (their own search pages).
  RecipeTin Eats, Spend With Pennies, Cafe Delites, Damn Delicious, Pinch of Yum, Once Upon a
  Chef, and Jo Cooks (WordPress search). Added Sept 27, 2026 (`wide: true`, asked in every
  search): Chef Savvy, Salt & Lavender, Inspired Taste, Jessica Gavin, Southern Bite, The Girl
  Who Ate Everything, Carlsbad Cravings, Kristine's Kitchen, Life In The Lofthouse, Recipes From
  A Pantry, Six Sisters' Stuff, Skinnytaste, Joyful Healthy Eats, The Anthony Kitchen, Coop Can
  Cook, Butter Be Ready, plus Baker by Nature for baking. Cuisine specialists are asked only when
  a search matches their food (or, in What can I cook, when it's a cuisine Dave likes):
  - Mexican: Mexican Please, Mexico in My Kitchen, Maricruz Avalos
  - Chinese: The Woks of Life, Omnivore's Cookbook
  - Japanese: Pickled Plum, Chopstick Chronicles
  - Korean: Korean Bapsang, Beyond Kimchee
  - Thai: Rachel Cooks Thai, Thai Caliente, Hungry in Thailand
  - Vietnamese: Viet World Kitchen, Hungry Huy
  - Filipino: Panlasang Pinoy
  - Indian: Cook with Manali, Piping Pot Curry, Ministry of Curry
  - Greek: My Greek Dish, Dimitras Dishes
  - Southern: I Heart Recipes, Divas Can Cook
  - Baking: Handle the Heat
- **Sites that block servers (left out):**
  - Big recipe sites: Food Network, Allrecipes, Simply Recipes, Serious Eats. Discover shows
    browser search buttons for these, and saving one via Share still works.
  - Blogs: Budget Bytes, Natasha's Kitchen, Isabel Eats, Tastes Better From Scratch, The Recipe
    Critic, Just One Cookbook, Hot Thai Kitchen, Sally's Baking Addiction, The Mediterranean
    Dish, and a few more.
  - Searching Food Network and Allrecipes through the Internet Archive was tried. It took over
    9 seconds, too slow.
  - Tried Sept 27, 2026 and blocked (403): Add a Pinch, Belly Full, Bowl of Delicious, Chelsea's
    Messy Apron, Chili Pepper Madness, Cooking Classy, Dinner at the Zoo, Dinner then Dessert,
    Gimme Some Oven, Hey Grill Hey, Julie's Eats & Treats, Kevin Is Cooking, Kitchen Fun With My
    3 Sons, Creme de la Crumb, Lil' Luna, Mel's Kitchen Cafe, Muy Bueno, Persnickety Plates, Plain
    Chicken, Preppy Kitchen, Spicy Southern Kitchen, Sugar Spun Run, Tastes of Lizzy T, The Chunky
    Chef, The Cozy Cook, The Stay at Home Chef, Well Plated, Averie Cooks, Cookies and Cups, Cooking
    with Karli, Easy Chicken Recipes, Grandbaby Cakes, Half Baked Harvest, Hilda's Kitchen, Kitchen
    Sanctuary, Mom On Timeout, RecipeGirl, Sugar and Soul, The Salty Marshmallow, The Seasoned Mom.
    Mama Maggie's Kitchen timed out; Taste of Home's search returns no recipes.
  - To try more sites: add them to `SOURCES` in api/discover.js with `trial: true` and call
    `/api/discover?q=chicken&n=3&debug=1&sites=trial`. Keep the ones with results as `wide: true`.
- **"Learns what Dave likes":** runs on the phone, free, no AI service. It weighs food words,
  cuisines, and sites from what Dave saves, favorites, rates, marks made, opens, and skips.
  It picks searches (top dish, top cuisine with top protein, one seasonal pick), ranks the
  results with a mix of sites and dishes, and shows a reason like "Like your Chicken & Dumplings".
  Taps and skips are stored in `Store.settings.taste`.
- **Foods you don't eat** (`Store.settings.taste.never`, v0.9): plain foods ("olives") or groups
  (Seafood, Shellfish, Pork, Red meat, Spicy food, Nuts, Dairy, Mushrooms, see `NEVER_GROUPS`).
  Checked with the kitchen matcher, so "olives" doesn't block olive oil. Applied to Just for
  you, every Discover tab and search, the For you searches, and What can I cook web results
  (titles and ingredient lists). Previews warn when a recipe has one. Start over keeps the list.

## What can I cook: how it works (built Sept 27, 2026; widened the same night)
- The kitchen list is `Store.settings.pantry = {items:[{id,name,t}], basics:[ids]}` on the phone.
  Typed foods map to a known food (`lookupFood`: "hamburger" is ground beef, "cheddar" is
  cheese); unknown ones are kept as their own words and still match ("spam"). `splitFoods`
  splits "chicken rice beans cheese" into four.
- `matchRecipe(ingredients, pantry, title)` returns `need/have/missing` for real ingredients and
  `spices` (dried spices and seasonings) apart. `main` = nothing but spices missing ("Have the
  main stuff"); `ready` = nothing missing. Optional lines (garnish, "to serve", a Toppings
  section) and basics don't count; "or" lines need one; a recipe that just says "broth" or
  "cheese" takes any kind; if the list names no meat, the title's meat counts. The "Usual
  spices" basic (`spices`) treats all spices as on hand.
- First version (v0.9) only showed recipes missing 3 or fewer, which hid almost everything: a
  live check with a 12-food kitchen read 40 real recipes (10 to 21 ingredients each) and only
  2 passed, mostly because of spices. Since v1.0 every recipe that uses something you have is
  shown, sorted by fewest real ingredients missing, then fewest spices, then taste, then how
  much of your kitchen it uses.
- Searches (`cookQueries(cat)`): All = each of the top 3 meats alone, top 2 meats with a side,
  top meats with dishes Dave likes, and "meat casserole" (legumes and eggs after real meat).
  Categories have their own searches ("chicken soup", "potato soup", "chili"; "rice side dish";
  "cheese dip"; "breakfast burritos"; "banana dessert"; "homemade bread"; "agua fresca"…).
  The phone sends `have`, `b`, and `x` (Dave's top 2 cuisines) to `/api/cook`, which asks the
  26 general sites plus matching cuisine sites, merges up to ~900 candidates, reads the 44 most
  promising (favoring your foods in the name), and sorts them by match.
- Categories come from `recipeCats({title, category, tags, meal})`: the recipe card's
  recipeCategory and keywords, the saved recipe's meal type, and words in the name ("Salsa
  Chicken" is a main dish, "Easy Salsa" is an appetizer).
- **Marinades** (v2.3.1, Oct 18, 2026, Dave asked for it): "marinade(s)" or "brine(s)" in the name makes a recipe a
  marinade and never a main dish, appetizer or side, even with steak in it or "Main Dish" on its card ("Lisa's Favorite
  Carne Asada Marinade"); a card filed under marinades adds it too but keeps its other categories. "Marinated Cucumber
  Salad" and "Brined Roast Turkey" are not marinades. Tile: a sauce bottle (`G.bottle`), third in the row. New ideas:
  `CAT_Q.marinades` plus "<top meat> marinade"; What can I cook: "<meat> marinade", soy sauce and citrus marinades.
- Results are cached on the phone per search (`COOK.cache`, and the last one in `yyt-cook-v2`)
  for 6 hours, and on Vercel for 6 hours.
- Live check Sept 27, 2026 (v0.9 endpoint): 5 searches, 880 candidates, 40 recipes read, no
  errors, 8.6 seconds.

## Just for You lanes: how they work (built Dec 23, 2026, Batch 2)
- lib/foryou.js (`YFor`, copied into the app as tools/app/56-lib-foryou.js by tools/sync_caption.py; tests
  tests/discover-lanes.test.js and tests/foryou.playwright.js). The app builds the lanes from `feedItems('foryou')` (taste
  ranked, saved/hidden/skipped/never-eaten already out) with `forYouCtx()` in 41-discover.js.
- Searches: `YFor.plan` = newest (''), the taste searches, the seasonal pick, "30 minute <top protein>", "side dish" when
  there's room: at most 6. `fetchDiscover` caches each 3 hours; Home makes no search while the feed is under 6 hours old
  and the taste hasn't changed (`tasteSig`).
- Lanes in order: Picked for you (12), Quick (8; stated time <= 30), Use what you have (only with a kitchen list; loads
  only when "See what you can make" is tapped: What can I cook's `loadCook`, its 6-hour cache, `webMatches('')`),
  New to you (8; not a cuisine in `topCuisines`, not a dish family with 2+ saved), Your <equipment> (8; `settings.gear` or
  equipment in 3+ saved names, up to 2), Sides, desserts & drinks (8), Good for <season> (8; season words, no holiday
  words). Empty lanes aren't shown.
- Specialty lanes keep their best ideas first (scarcest first: equipment, Quick, season, sides, New to you), at most half
  the pool, so Picked for you always has some. Allocation in display order: first 24 cards at most 2 per site, 2 per dish
  family (`YFor.family`: "Carnitas Tacos" are tacos, "Slow Cooker Carnitas" carnitas), 9 of one cuisine; any lane at most
  half one cuisine (topped up with ideas New to you was keeping, else trimmed), except when the whole pool is one cuisine.
- Names compare with `YFor.titleKey` (filler words and plurals out). Times: card `totalTime` or the name ("30-Minute");
  methods from the name or the card's keywords; every one says where it came from ("20 min · from the name").
- Leaving Home and Discover while Just for You is still searching stops its searches (`DISC.fyCtrl`, `stopForYou` from
  `show()`); no error is kept, and the finished ones stay cached. AC-1.9.
- Refresh (`forYouRefresh(where)`): what that screen just showed counts as seen once more (`DISC.views`), so ideas seen
  fewer times come first; no new searches unless the feed is over 3 hours old. Idea sheet: More like this / Less like this (`learn` +-0.8, Undo), Skip for now (`DISC.skip`, this session, Undo),
  Not for me (as before). A partial load says "Some sites didn't answer"; an old copy "Saved from <time>".

## Holidays & seasons: how it works (built Nov 21, 2026, v2.6)
- Data in `lib/holidays.js` (synced into app.html; `HOL_SEASONS` because app.html already has a `SEASONS` for For you's
  seasonal pick). Dates: fixed days, nth/last weekday rules, Easter computus, Hanukkah table (2025-2030, same as Artistry);
  multi-day ones have `days` (New Year's = Dec 31-Jan 1, Christmas = Dec 24-25 for Nochebuena, Día de los Muertos Nov 1-2,
  Mexican Independence Sept 15-16, Hanukkah 8). Super Bowl 2027 lands on Valentine's Day (Feb 14), by the 2nd-Sunday rule.
- Matching saved recipes (`holMatch`): `r.hols` (set when saved from a holiday's ideas: `buildFeed` marks items with
  `it.hol`, `saveDiscovered` copies it), or the title and tags contain one of the holiday's words (word boundaries; "ground
  turkey tacos", "stuffed peppers" and "ranch dressing" are not Thanksgiving). Seasons use looser words (soup is winter).
- Phone: `holHomeSec` (after Just for you), `V.hol` (route `{name:'hol', key:<id>|'_all', course}`), `holFeedHTML`, feed keys
  `h:<id>` (one search from each course) or `h:<id>:<course>` (that course's searches; its category filters the ideas like a
  category page). `go()` now also compares `key`, so one holiday page can open another (before, two pages of the same
  kind with no id counted as the same page).
- Tested Nov 21, 2026: tests/holidays-yum.test.js (dates for 2026-2027, countdowns, coming up, seasons, matching, searches)
  and tests/holidays.playwright.js. **Not confirmed yet on Dave's phone.**

## Cloud backup: how it works (built Sept 29, 2026)
- Storage: a **private** Vercel Blob store connected to the yumyumtumtum Vercel project (Storage tab >
  Create > Blob > Private). Vercel adds `BLOB_STORE_ID` (OIDC) or `BLOB_READ_WRITE_TOKEN`; a redeploy
  picks them up. Hobby plan (checked Sept 29, 2026): 1 GB storage, 2,000 advanced operations (put,
  list) and 10,000 simple operations a month, free; past the limit Blob stops for 30 days, no charge.
- Files, per person in `backup/u/<hash>/`: `latest.json` (recipes, collections, settings; photos
  replaced by `photoRef`), `days/<YYYY-MM-DD>.json` (the first backup of each day, newest 30 kept),
  `photos/<photoKey>` (each photo once). `backup/_people.json` lists the hashes (max 10).
  Since v1.6 (family); before that it was single-owner, but no store existed yet, so nothing moved.
- The whole family shares Dave's free Hobby limits (1 GB, 2,000 advanced ops a month). (Before 2.2, phones backed up at
  most every 10 minutes; since 2.2 sync sends a real change after 15 s, at most every 30 s. See "Sync between devices".)
- Phone (`tools/app.html`, "cloud backup" block): state in localStorage `yyt-cloud-v1`
  `{on, key, last, lastDay, lastRev, lastCount, err, sent}`; `yyt-rev` counts saved changes
  (bumped in `persist`). Backs up 90 s after the last change, at most every 10 minutes, 20 s after
  opening if something changed, and when the app goes to the background. Settings `kroger`, `stores`,
  `mydeals` are left out. Restore uses `restoreData(o, getPhoto)`, shared with the file restore.
  **Correction (Dec 20, 2026):** the old "skip an automatic backup if the phone has less than half the recipes" guard
  is **not in 2.6**; it went away when sync (2.2) replaced plain backup. Milestone 0.5b adds a real shrink guard.
  (Artistry still has its own "under half the ideas" guard.)
- Tested offline end to end (Playwright + the real api/backup.js with a fake store): turn on, photo
  sent once, second backup, wrong code refused, restore on a fresh phone with the photo, and the
  "waiting on Vercel" state.
- **Store created Oct 1, 2026** by Dave from his phone (project > Storage > Create Database > Blob):
  `yumyumtumtum-blob`, **Private**, region SFO1 (San Francisco), default `BLOB` prefix, connected to
  Production and Preview with OIDC (`BLOB_STORE_ID`; the read-write token box was left unchecked). **Since Dec 20,
  2026 (0.5a layer 2):** connected to Production only, so previews can't reach the store; see "Milestone 0.5a" below.
  **Confirmed working live the same day:** Dave's phone (YumYum, reinstalled) showed "Backed up today at 5:08 PM ·
  8 recipes". Artistry uses the same store (`&app=artistry`); its first real backup is still to come (Steph turns it on
  in Studio > Cloud backup).

## Sync between devices: how it works (built Oct 16, 2026, v2.2; live through 2.6, replaced by 0.5b on Dec 23, 2026)
- The shared copy is the person's `latest.json` (the same file the backup always wrote, now `version: 2` with
  `sync: {gone, keyT}`), so old backups, day copies and restores keep working.
- **Server** (api/backup.js): `op=pull&have=<etag>` uses Blob `get(..., {ifNoneMatch})`: nothing changed = a 304, nothing
  downloaded (`{same:true}`); otherwise `{etag, backup}`; no copy = `{none:true}`. `op=save&if=<etag>|none` first checks
  the current etag (`head`) and then writes with `put(..., {ifMatch})` (docs: "Throws `BlobPreconditionFailedError` if
  the ETag doesn't match"), answering `{conflict:true, etag}` without writing when the other device saved first. Etags go
  to the app bare (no quotes) and back to Blob quoted. A save without `if` (an app that hasn't updated) still writes as
  before. The day copy is written once a day, by whichever device saves first that day (checked with `head`).
- **Phone** (tools/app.html, "sync" block; localStorage `yyt-sync-v1` = {etag, sig, gone, keyT, miss, pendMajor,
  pendMinorAt, lastPull, lastPush}): `cloudBackup(how)` (old name kept for the buttons; `true` = Sync now, `'bg'` = going
  to the background) pulls, merges (`syncApply`), and sends only when this device's copy differs from the cloud's
  (`syncSig`, a hash of the sorted data), with `if=` the etag it pulled; a conflict pulls and merges again (up to 4 rounds;
  if the cloud keeps naming the etag the device already has, the next try goes without the check).
- **Merging:** recipes and collections keep the newer `updatedAt` (`putCol` now stamps `updatedAt`; a tie with different
  content takes the cloud's, so both settle on one). Deletes are tombstones in `SYNC.gone` (`r:`/`c:` ids, kept 120 days,
  set by `delRecipe`/`delCol`), so a deleted recipe doesn't come back. Settings: each key's time in `SYNC.keyT` (stamped by
  `putSettings`); newer wins; a blank never beats a filled-in value; two never-stamped values (set before 2.2) go to the
  fuller one. The grocery list and the kitchen merge item by item (`syncMergeItems`: each item's `u`, stamped by
  `syncStampItems` when an item is added or changed; removed items get `g:`/`p:` tombstones), so milk added on the phone
  and eggs checked off on the tablet both stay. Examples (`sample:true`) never sync. `kroger`, `stores`, `mydeals` stay out.
- **Photos:** go up once each (`CLOUD.sent`); a recipe from the other device keeps `photoRef` until `syncPhotos` brings the
  photo down (25 per round; one missing from the cloud waits a day, `SYNC.miss`).
- **When:** 2.5 s after opening, on coming back to the app, every 3 minutes while it's on screen, when back online. A real
  change (recipes, collections, grocery, kitchen, name) goes out 15 s later, at most every 30 s; taste learning, list view
  and nameSkip (`SYNC_MINOR`) ride along, or go out on their own after 30 minutes (15 when leaving the app).
- **Vercel free limits** (Hobby, checked Oct 16, 2026, vercel.com/docs/vercel-blob/usage-and-pricing): simple operations
  (a get or head that misses the cache) 10,000 a month, advanced (put, list) 2,000, shared with the family and Artistry.
  A check is one simple op; a send is one put plus about two heads. About 20 checks an hour per device on screen.
- Tested Oct 16, 2026 (`tests/sync.playwright.js`, 21 checks): phone turns on; tablet connects and gets the recipes,
  photo, collection, name, merged grocery list, keeps its own examples and sends its own recipe up; deletes and edits
  travel; changes on both at once all land on both (conflict round); taste alone doesn't send; a real change goes out by
  itself; checking with nothing new downloads nothing; an old app's backup over the shared copy loses nothing.
  **Not confirmed yet on Dave's phone and tablet.** A recipe deleted on one device before 2.2 (no tombstone then) can come
  back once from the other; deleting it again sticks.

## Yums and categories: how it works (built Sept 29, 2026)
- Collection ids: `_all`, `_fav`, `_try`, `_made`, `_top`, `_quick` (in `SMART`), `cat:<key>` and
  `cat:_none` (your categories via `catsOf`), `cui:<name>` (via `inCuisine`), or a custom collection id.
  `colItems(id)` lists them and `colInfo(id)` names them; `V.col` shows any of them with `rt.sort`.
- `catsOf(r)` returns `r.cats` when Dave picked categories, else the automatic `recipeCats` result.

## Grocery list: how it works (built Sept 28, 2026)
- `Store.settings.grocery = [{id, name, food, detail, recipes:[{id,title}], done, doneAt, t}]`.
  Sections come from `aisleOf(food, name)`. Names use the recipe's words (`foodName`).
  `Store.settings.listView` remembers By aisle or By recipe; the recipe page's "See them" opens
  By recipe scrolled to that recipe (`{name:'list', lview:'recipe', focus:id}`).

## Swaps and cookware tips: how they work (built Sept 28, 2026)
- `swapFor(line)` picks the longest matching swap for an ingredient line (so "buttermilk" beats
  "milk", "coconut milk" and "peanut butter" get none). Each swap has options `{t, d, n, src}`:
  `n` = the foods it uses (pantry ids, inner list = any one of them); `swapHave` says "You have
  this" only when every part is in the kitchen, never for options that use nothing checkable.
- Amounts marked `src:'ext'` come from university extension charts (NDSU FN198 / Purdue
  HHS-784-W, Missouri MP564, Utah State, Arkansas HE-198). `src:'kitchen'` ones are everyday
  like-for-like swaps without invented precision. Half-and-half uses 7/8 cup milk + 1/2 tbsp
  butter (NDSU and Missouri agree; Utah State says 3 tbsp).
- `toolsFor(recipe)` reads the title, directions, and the recipe's cookware list (ingredients only
  for "oil for frying"). It skips false alarms that were tested: "grilled cheese" isn't a grill,
  "mix until blended" isn't a blender, an air fryer isn't deep frying, "brown the beef" in a Dutch
  oven or slow cooker recipe doesn't add a skillet tip, and a stir fry gets the wok tip only.
- Safety facts: FoodSafety.gov temps (poultry 165, ground meat 160, steaks/chops/roasts 145 + 3 min
  rest, fish 145, casseroles 165), USDA deep frying (2 inches of room, thermometer, no water on
  grease fires), Clemson HGIC / USDA slow cookers (thaw first, 1/2 to 2/3 full, vegetables on the
  bottom, lid on), Instant Pot manual (2/3 max, 1/2 for foods that expand, minimum liquid), Pyrex
  (preheat first, no sudden temperature changes, no stovetop or broiler), Waring blender manual (hot
  liquids: small amount, vent the lid, start low).
- Added to the kitchen matcher for this: `cream of tartar` and `molasses` (typing "cream of tartar"
  used to count as heavy cream).

## Deals (removed in v1.2): what was learned
- The Manteca Food 4 Less (131 Spreckels Ave) is run by PAQ, Inc. of Lodi, an employee-owned
  franchisee, not Kroger (Manteca Chamber listing; Progressive Grocer: Kroger "doesn't have any
  administrative control over PAQ's Food 4 Less stores"). Its weekly ad is
  https://myfood4less.com/store/food4less/flyers/weekly. Kroger's API has no stores within 15 miles
  of 95336 (checked with Dave's real keys; his Kroger developer app is `djvas1975recipes`).
- Safeway, Raley's, and Save Mart have no public deals data. Flipp's terms forbid scraping.
- Stores checked Sept 28, 2026: Food 4 Less 131 Spreckels Ave (209) 823-0806; Safeway 1187 S Main St
  (209) 824-1144; Raley's 1280 Lathrop Rd (209) 825-0242; Save Mart 1172 N Main St (209) 239-2267;
  Save Mart 1431 W Yosemite Ave (209) 823-1768.
- The removed code is in git history (commit 3be8028, v1.1.1): `api/deals.js` (Kroger client with
  token cache and test-area fallback) and the Deals tab in `tools/app.html`. Old settings
  (`stores`, `mydeals`, `kroger`) stay on the phone unused.

## Video recipes from what's said (checked Sept 28, 2026; the free part built Oct 10, 2026 in v1.7)
- **Built (v1.7):** the reader asks for TikTok's speech captions on every TikTok (`readTikTok(url, trace, {speech:true})`,
  `speech` in the answer, `READER_V` 11; 12 since v1.8, 13 since v2.0, 14 since v2.0.1, 15 since v2.1.1, 16 since v2.3.2, 17 since v2.3.3, 18 since v2.6 (new Discover sites)); the phone keeps it as `r.speech` (or `r.speechChecked` when TikTok has none) and
  shows it as "What they said in the video" when there are no written steps (collapsed under the steps otherwise).
- Probe: `/api/recipe?url=<video>&debug=1&subs=1` lists the video's own captions and shows the start
  of the caption file. Debug only; normal reads don't change.
- **TikTok: works, free.** TikTok's page data lists its own speech-to-text captions
  (`video.subtitleInfos`, WebVTT, Source `ASR`), and the reader downloaded them from Vercel for both
  videos tried: @jancharles0 7625252149349453070 (435 chars, a one-line caption with no recipe) and
  @mamawgailcooks 7404617088431557931 (5,409 chars).
- **YouTube: not from the server.** Two Shorts (LrCEvNIyX-I, TM7bFFMmK9E) had no `captionTracks` in
  the page Vercel gets.
- **Instagram and Facebook:** they don't share captions of what's said; it would mean downloading
  the video, which their terms don't allow and which they usually block. Not planned.
- Turning a spoken transcript into ingredients and steps well needs an AI model. **Built in v2.3 with Gemini's free
  tier instead** (Dave already pays for ChatGPT and Claude and didn't want another bill; ChatGPT Plus and Claude plans
  don't include API use). See "Fill in from a video" below. Gemini watches the video itself, so Instagram and Facebook
  work too once the video is saved to the phone.

## App icon status
- **In use (v0.7, Sept 26, 2026):** Dave's own pick, a 3D-cartoon "pigging out" picture of him
  (glasses, gray goatee, napkin bib, giant burrito, ramen with chopsticks, orange background).
  He made it in ChatGPT from his selfie. The full-size art is `tools/icon-art.jpg`.
- `tools/make_photo_icons.py [picture]` makes everything from it: rounded `icon-512/192.png`,
  `icon-maskable-512/192.png` (art at 82% so Android's round crop keeps his head and the food,
  edges filled by stretching the picture's own edges), `logo-128.png`, and swaps the embedded
  `LOGO` in app.html (a 256px JPEG). Pass a preview path as a second argument for a check sheet.
  To change the icon again, attach the new picture and run it with that file.
- Older icons, kept only for history: the drawn chef mascot (`tools/make_mascot.py`) and the
  rejected hand-drawn Dave (`tools/make_dave_icons.py`). Claude-drawn portraits of Dave were
  rejected twice. For likeness art, use a picture Dave makes or picks himself.
- The home-screen name follows the manifest `name`/`short_name` the same way (web.dev "How Chrome
  handles updates to the web app manifest": name and short_name are updatable on Android).
- Installed phone icon: Chrome on Android checks the manifest when the app is opened (at most
  once every 24 hours), then swaps the icon after the app is closed and the phone is plugged in
  on Wi-Fi (web.dev "How Chrome handles updates to the web app manifest"). A big name or icon change
  shows a Chrome prompt to accept it (the other choice there uninstalls the app). To force it sooner,
  back up first (Me > Download backup), then uninstall and reinstall from Chrome.
- **Icon addresses carry a fingerprint** (`icons/icon-512.png?v=1a2b3c4d`, added by `pic()` in
  tools/build.py, and by tools/stamp_crafts.js for Artistry). Since Chrome 144 (Jan 2026) an icon only
  updates when its address in the manifest changes ("Icons are now considered unchanged if the icons
  field in the manifest remains the same", developer.chrome.com "A better way to update your web
  apps"). Found Oct 1, 2026: Dave's phone still had the first bowl icon five days after the photo
  icon went live (the file names never changed), and the old name a day after the rename.

## What you'll need and similar recipes: how they work (built Oct 10, 2026, v1.7)
- `gearFor(r)` reads each real step (lowercase, dashes as spaces, "9 x 13" -> "9x13", "12-inch") against `GEAR`
  (about 70 items: appliances, pans, bowls, tools, foil/parchment/wrap). Size words in front count ("Large skillet",
  "6-quart slow cooker", "Cast iron skillet"); some use the recipe's own words ("Baking sheets", "9x13 pan"). The oven
  gets its heat ("Oven, heated to 375°F", also "bake at 350"). Then the recipe's own cookware list (its words), then
  cookware said in the video (`r.speech`), then `GEAR_LIKELY` guesses only when nothing named covers them (colander
  for "drain" but not "drain the grease" or "drain on paper towels", pot for boil/simmer when no pot/pan/cooker is
  named, grater, zester, masher, two forks for shredding meat, rolling pin, pastry brush, mixer for creaming butter,
  blender, food processor, deep pot for frying), a can opener when ingredients have cans, and a thermometer for
  meat or frying oil. False alarms tested: "pot roast", "Instant Pot", "grilled cheese", "baking powder", "bake" in
  an air fryer recipe, serving bowls, "you can use". Checks are kept like ingredient checks (`CHECKS[id]['g:'+gearId]`).
- `gearHeard(text)` (speech): named cookware only; bowl/pan/whisk/oven/foil need "my/the/a/your/big/large" in front.
- Similar recipe (`api/similar.js`): `dishWords` drops emoji, hashtags, "Ep 20:", and filler ("easy", "best",
  "viral"…); style words (slow cooker, air fryer, creamy, crispy…) are a bonus, not required ("fried", "baked",
  "stuffed" stay main words). Searches the whole name and the main words alone on the core/wide sites plus matching
  cuisine sites, keeps names scoring >= 0.34, reads the best 6 (2 per site), and keeps one when it covers 60%+ of
  the main words (2 of 3, both of 2) or 34%+ plus 60% of the video's foods. Sorted by name x2 + food overlap.
- Phone: `findSimilar(id, q)` runs on its own once per recipe when a saved link with no steps opens (`SIM.tried`
  stops repeats after an error), and saves `r.similar = {q, at, items}` so it's instant and offline later. `useSimilar`
  sets `r.steps` and `r.stepsFrom = {title, url, sourceName, ing?, eq?}` (adds ingredients/cookware only if the recipe
  had none); `unSimilar` takes them back out; editing the steps by hand drops `stepsFrom`. Changing a recipe's link
  drops `speech`, `speechChecked`, `similar`.
- Tested offline Oct 10, 2026 (Playwright, light and dark, 390 px): checklist, TikTok with speech + similar, use and
  take out, no match + typed search, Listen to the video.

## When a site blocks the reader: how it works (built Oct 12, 2026, v1.8)
- Dave asked: "is there a way the app can copy and paste by itself when recipe reader is blocked?", then "can it be a
  prompt and one click of a button?" A web app can't read another site's pages (browsers block it), so:
- **WordPress feed, from the phone** (`wpRead(url)` in app.html, called by `readLink` when a website's read fails or
  has no recipe): asks `<site>/wp-json/wp/v2/posts?slug=<last part of the address>&_fields=id,link,title,content,
  yoast_head_json,jetpack_featured_media_url` (then `pages`, then `/?rest_route=`), `credentials:'omit'`, 12 s each;
  a network/CORS error stops it. WordPress core sends `Access-Control-Allow-Origin` for any origin on purpose
  (`rest_send_cors_headers`; core.trac #45477 closed wontfix: "a design decision to expose data from the REST API to
  all origins"). The post's `content.rendered` (the recipe card's markup) and Yoast's schema graph go to `POST
  /api/recipe`, which answers like a normal read with `via:'wordpress'`. Checked Oct 12: Eating on a Dime is WordPress +
  WP Recipe Maker (card id 115242). **Not yet confirmed on Dave's phone** whether that site's feed answers.
- **Copy from the page** (`copyCardHTML`, `cpOpen`, `showCpPrompt`, `cpPaste`, `applyCopied`): shown when `readLink` throws
  with `canCopy` (websites only). `CP = {kind:'form'|'recipe', id, url, at}`; coming back to the app (visibilitychange)
  within 20 minutes shows the `#cpprompt` card once; Paste the recipe reads `navigator.clipboard.readText()` (Android may
  ask once); no text or no permission -> the same card becomes a paste box. Form: fills ingredients and steps (replacing),
  notes/cookware/time/servings when empty. Saved recipe: fills only empty fields, sets `importedAt`.
- `recipeFromPage(text)` (lib/parse.js, synced into the app): the last "Ingredients" heading with an "Instructions"
  heading after it (articles often have their own "Ingredients" talk higher up), from an "Equipment" heading up to 25
  lines above, down to Nutrition / Course / Cuisine / comments; drops WPRM noise (▢, 1x 2x 3x, US Customary - Metric,
  Print/Pin, Cook Mode); time and servings from the 30 lines above. No headings: read like pasted recipe text.
- Tested offline Oct 12, 2026 (Playwright, localhost with real clipboard permissions): feed answers -> boxes filled;
  feed blocked -> copy card, open page, come back, prompt, one tap; clipboard refused -> paste box; saved recipe too.
- Idea: the same phone-side WordPress search could unlock some Discover sites that block the server (Budget Bytes,
  Natasha's Kitchen…), since their wp-json search answers browsers.

## Timers: how they work (built Oct 12, 2026, v1.9)
- Dave asked: 4 timers at once, keep running if the phone sleeps and notify when done, don't let the timer icon take
  over the look ("tuck it away yet make it super easy to access"), easy to use while cooking with messy hands.
- **Why a quiet sound:** a web app can't hand an alarm to Android. Chrome's Notification Triggers were dropped
  ("The development of Notification Triggers API... has ended", developer.chrome.com). Chrome freezes or heavily
  throttles hidden pages, except pages that made sound in the last 30 seconds ("a silent audio track doesn't count",
  developer.chrome.com "Heavy throttling of chained JS timers"). So while a timer runs, `TM_A` (one `<audio>`, loop)
  plays a 50 Hz hum at about -50 dB (`tmWav`, made in the app: counts as sound, can't really be heard), started from the
  tap that starts the timer; a tap anywhere after a reload restarts it. At the end it switches to a beep-beep-beep
  alarm (same element, so it plays in the background). Media Session shows "⏱ Pasta · done at 6:42 PM" with a moving
  progress bar on the lock screen; its pause button stops a ringing alarm.
- **Not yet confirmed on Dave's phone:** that the hum keeps YumYum awake with the screen off for long timers, and that
  the notification shows. If Android still kills it, the dependable fix is a push message from the server at the end
  time, which needs a scheduler (e.g. Upstash QStash, a separate free account) and Web Push keys.
- State: `TIMERS` in localStorage `yyt-timers-v1` = [{id, name, sub, rid, dur, end, left, st:'run'|'pause'|'ring'|'done',
  at, doneAt}] (end times, so they stay right after the app reloads; one that ended over a minute ago shows as done
  without ringing). `tmCheck` rings, `tmQuiet` stops ringing (timers become 'done'), `tmRemove`, `tmAdd`, `tmPause`,
  `tmResume`, `tmAgain`. Notifications: `reg.showNotification` with tag `yt-<id>`, `requireInteraction`, actions
  stop/add1; sw.js (tools/build.py) `notificationclick` posts `{timer:'stop'|'add1'|'open', id}` to the page or opens
  `./?go=timers`. Asks for notification permission on the first timer.
- Screen: `#tpill` (z 45), `#tpanel` (z 66, above sheets, pushes a history entry so the back gesture closes it, Wake
  Lock while open), `#talarm` (z 80, only while ringing and the screen is on). They live outside `#app`, so `refresh()`
  doesn't redraw them. `stepTimes(text)` finds "20 minutes", "10-12 min" (uses the low end), "1 hour and 15 minutes",
  "1 1/2 hours", "½ hour", "forty-five minutes", seconds; skips under 10 s and over 12 h; up to 2 chips a step.
- Tested offline Oct 12, 2026 (Playwright with a controlled clock, localhost): presets, keypad 1:30, two at once,
  lock-screen text, back gesture, step chip, alarm screen, sound switching to the alarm and back to the hum, double-tap
  Stop, timers kept after a reload, light and dark.

## Floating video player: how it works (built Oct 12, 2026, v2.0)
- Dave asked: a video icon next to the timer icon when the recipe has a video, opening a floating media player that
  starts the video and can be moved around so it doesn't cover the written recipe.
- `vidOf(r)` picks the player (`r.mediaUrl` first, else `r.url`): TikTok's official embed player
  `https://www.tiktok.com/player/v1/<id>?autoplay=1&rel=0&description=0&music_info=0` (developers.tiktok.com/doc/embed-player;
  photo posts get none; a share link with no video number returns `{resolve:true}`, and `playVideo` asks the reader once
  for `finalUrl` and saves it as `r.mediaUrl`), Instagram `/reel|tv/<code>/embed/` (not `/p/` posts, which may be photos),
  YouTube `/embed/<id>?autoplay=1&playsinline=1&rel=0`, Facebook `plugins/video.php?href=` for /videos/, /reel/, /watch,
  fb.watch, share/v, share/r, then `r.video` from a website's recipe card.
- Reader: `videoOf(recipe.video)` in api/recipe.js -> `{kind:'youtube'|'vimeo', id}` or `{kind:'file', src, poster}` (an
  .mp4/.m4v/.webm contentUrl, which Mediavine/Raptive players list); script players give none. The phone
  keeps `r.video` and, for social posts, `r.mediaUrl = j.finalUrl`. Changing a recipe's link drops `video`, `mediaUrl`
  and `videoCk`.
- **v2.0.1 (Oct 12, 2026), after Dave's fried rice showed no button** though its page has a YouTube video: many blogs put
  the video in the post, not in the recipe card's data. `parsePage` now tries, in order: the recipe's `video` (an `@id`
  reference is looked up in Yoast's graph via `ldVideos`), any other VideoObject in the structured data, og:video /
  twitter:player, then `pageVideo(html)`: a YouTube/Vimeo player inside the recipe card (WPRM, Tasty, Create), then the
  post (`entry-content`, `post-content`…), and the whole page only when the theme names no post area (so a sidebar
  video isn't picked). `embedIn` counts iframes and `data-src`, WP Rocket / Perfmatters lazy players, `<lite-youtube>`,
  and inside the card/post also watch and youtu.be links (Lazy Load for Videos); playlists (`videoseries`) and
  `live_stream` are skipped. The phone's WordPress read (`via:'wordpress'`) searches the whole post. `READER_V` 14.
  Phone: a website/Pinterest recipe with no `r.video` and `r.videoCk !== READER_V` is read again quietly the first time
  its page opens (`needsVideoCheck`, `videoCheck`, once per reader version; offline doesn't count), and every link read
  sets `videoCk`. **Not confirmed yet** on Dave's fried rice (which site it is isn't known).
- Player `#vplayer` (z 44, outside `#app`): 44px dark bar (6-dot grip, name when wide enough, bigger/smaller, close) and
  the iframe or `<video>`. Drag with pointer events on the bar only (the iframe gets `pointer-events:none` while
  dragging), kept on screen and above the bottom bar; position and size saved in localStorage `yyt-vplayer` as
  fractions of the screen. Tall videos: 44% of the width (70% big); wide: 62% (94% big); Instagram at least 300px.
- **Pinch and move (v2.1, Oct 12, 2026; Dave asked to pinch the screen bigger or smaller):** a web page can't see touches
  inside another site's player, so a clear layer `.vp-touch` covers the video. `vpGestures(el)` (pointer events on the
  bar and the layer): one finger moves it after 8 px, two fingers set `VP.cw` (width as a share of the screen, between
  `vpLimits()` min and max: tall 28% of the width (110px+) up to what fits the screen height; wide 42% (170px+) up to the
  width minus 16px; Instagram 300px+) and keep the spot between the fingers under them; lifting one finger goes on as a
  move. Saved in `yyt-vplayer` as `wt` (tall) / `ww` (wide). The bigger/smaller button goes back to the two presets
  (`vpPreset`) and its icon follows the size. A clean tap (no move, under 450 ms) hides the layer on that tap's click
  (not on pointerup, or the same tap lands on the video) for 5 s (`vpLive`, `#vplayer.live`, saffron outline); a tap
  inside the player moves focus into it (window blur), which makes it 8 s; a tap back on YumYum (window focus) ends it.
  A hint "Pinch to resize / Tap to use its buttons" shows the first 3 opens (`hints`). Tested offline with real touch
  events (CDP `Input.dispatchTouchEvent`): pinch out to the biggest, pinch in to the smallest, one-finger move, tap ->
  layer aside without the tap reaching the video, back after 5 s, size kept after reopening, buttons, TikTok biggest fits.
  **Not checked yet on Dave's phone.**
- Tested offline Oct 12, 2026 (Playwright, stand-in video pages): button only with a video, TikTok player address,
  drag from top right to bottom left and saved, bigger and back, close by the play button, TikTok share link resolved
  once and kept, website mp4, no button without a video. Not checked yet on Dave's phone: whether each site's player
  starts by itself with sound (TikTok lists an autoplay error when the browser blocks it; then tap play once).

## Fill in from a video: how it works (built Oct 17, 2026, v2.3)
- Dave asked: "scan video, listen to video so it can be written and used to add to description boxes" in YumYum. He chose
  Gemini's free API tier (got a key in Google AI Studio, saved it in Vercel as `GEMINI_API_KEY`, a Secret, Production and
  Preview, Oct 17, 2026). Free-tier inputs may be used by Google to improve its products and read by reviewers
  (ai.google.dev pricing page), fine for public recipe videos. The free tier has no bill, so a stranger calling the API
  can at most use up the day's free limit; if billing is ever added to that Google project, add real protection first.
- **Why the phone uploads straight to Gemini:** Vercel takes at most 4.5 MB per request, and Gemini's resumable upload
  wants every piece but the last in multiples of its granularity, which is **8 MB** (live, Oct 17, 2026:
  `x-goog-upload-chunk-granularity: 8388608`). So `op=start` (Vercel, with the key) opens the upload with the app's
  Origin, and the phone sends the whole file in one XMLHttpRequest (`X-Goog-Upload-Command: upload, finalize`, offset 0) to
  the address it got back; the key never reaches the phone. **Confirmed live** (selftest Oct 17, 2026): Google answers the
  preflight and the upload for `https://djvas1975.github.io` (Access-Control-Allow-Origin set, headers allowed), the file
  was ACTIVE in about 2 s, and gemini-3.8-flash wrote an answer in about 5 s (the sample is flowers, so `isRecipe:false`,
  as it should be). A YouTube Short (LrCEvNIyX-I) came back as "Shortcut Chicken and Dumplings", 6 ingredients, 6 steps,
  Southern. **Not confirmed yet from Dave's phone.**
- Phone (tools/app.html, "fill in from a video" block): `F.vf` = {stage 'upload'|'wait'|'write'|'done'|'none'|'error', pct,
  file, yt, name, frame, res}. `videoMeta` reads the length (over 3 minutes and YouTube use Gemini's low media resolution)
  and, when the recipe has no photo yet, a picture from about 40% in (a format Chromium can't play just gets no picture).
  A dropped upload gets one fresh try. `op=state` every 2.5 s (up to 3 minutes), then `op=make` with the name typed so far
  and the caption the reader got. `vfUse` fills the name (when empty or automatic), replaces ingredients and steps, fills
  tips, cookware, time, servings, cuisine and meal only when empty, and sets `F.ai`; Save then stores `r.aiFill =
  {at, src:'file'|'youtube', guesses}` (dropped when both ingredients and steps are changed by hand), shown by `aiNoteHTML`.
  Closing the form or Cancel aborts and deletes the upload (`vfCancel`).
- Server tidying (`tidy` in api/video.js): "Sauce:" / "For the topping:" / "# x" become `## ` headings, bullets and "1." /
  "Step 2:" are taken off, cuisine and meals are matched to the app's own lists, hashtags leave the name. The prompt asks
  for amounts only when shown or said ("about" when estimated), steps in its own words, and a `guesses` list; a
  RECITATION (quoting) block gets one more try asking for its own words.
- **Share a video to YumYum** (manifest `share_target` is now POST multipart to `./share-in` with `files: video/*`): sw.js
  answers that post (GitHub Pages can't), keeps a video in the `share-in` cache (not a `yyt-` cache, so updates don't
  delete it) and redirects to `./?title=&text=&url=` plus `&video=1` when there was a video. Shared links work exactly as
  before. Tested with the real service worker in Playwright. On Dave's phone the share menu changes only after Chrome
  updates the installed app from the new manifest (it checks when the app opens, at most daily); until then sharing
  links works the old way and picking a video inside the form works right away.
- Live check: `https://yumyumtumtum.vercel.app/api/video/<new word each time>?op=selftest` (WebFetch keeps answers by
  path; the whole check can take longer than WebFetch waits, so `&only=upload` or `&only=youtube`, and fetch the same
  address again a minute later to read the finished answer from Vercel's cache).

## Fill in from a screenshot: how it works (built Nov 21, 2026, v2.4)
- Why: some Instagram posts are shown only to people signed in (private accounts, age limits). No server, no "link my
  account" (Meta ended consumer API access Dec 4, 2024; what's left is for Business/Creator accounts and their own posts),
  and not ChatGPT (same sign-in wall; Plus doesn't include API use) can read them. Signing in as Dave from a server would
  break Instagram's terms and risk his account. Dave's phone can see them, so it hands YumYum a screenshot.
- Phone (tools/app.html, "fill in from a screenshot" next to the video block): `#f-ifile` (accept image/*, multiple, first
  4 used), `picStart` makes `F.vf = {src:'image', images, stage:'shrink'|'write'|'done'|'none'|'error'}` and `vfRun` takes the
  picture path: `prepPics` opens each with createImageBitmap (an `<img>` for formats Chrome can't, else a raw JPEG/PNG/WEBP/
  HEIC up to 1.5 MB as it is), makes it at most 1080 wide, cuts anything taller than 2600 into 2200-high pieces with 120 px
  overlap (a scrolling screenshot's words stay readable), at most 8 pieces, JPEG 0.8 (0.62, then 0.45 if the set is over
  3 MB). Then `op=image` with the name typed so far and the caption the reader got. The preview card says "Gemini read the
  recipe", tips to paste the link when the Link box is empty, and never uses the screenshot as the recipe photo. `F.ai.src
  = 'image'`; `aiNoteHTML` shows "Gemini read this from a screenshot or photo." Nothing reads "no recipe": "tap “more” on
  the caption first". The Instagram sign-in-only message now points at the screenshot first, then a screen recording.
- Server (`readPictures`, `picturePrompt` in api/video.js): pictures go inline (`inlineData`) with a prompt to read the
  creator's recipe and ignore the app around it (likes, Follow, "more", hashtags, music, other people's comments), keep
  amounts exactly as written, and list guesses for anything cut off. Same model fallback, quoting retry and `tidy` as videos
  (`writeWith`). Nothing is uploaded or kept. **Models for pictures:** `PIC_MODELS` (`GEMINI_PIC_MODEL` overrides) =
  gemini-3.5-flash-lite, gemini-3.1-flash-lite, then the video models. Timed live Nov 21, 2026 on the fixture (`&model=` in
  the health check; `&only=models` lists what the key can use), all with the same correct answer: 3.5-flash-lite 1.4 s,
  3.1-flash-lite 14.5 s, 3.7-flash 96 s, 3.8-flash 83 to 123 s and once over 170 s. The YouTube check the same hour:
  3.8-flash over 170 s, 3.6-flash 6.6 s (6 steps), 3.5-flash 11.8 s (6 steps), 3.5-flash-lite 2.5 s (only 4 steps), so
  videos now ask **gemini-3.6-flash first**, then 3.8-flash, then 3-flash-preview. Each model gets at most 40 s for
  pictures and 80 s for a video before the next one is asked (`LIMITS`, 160 s in all, under Vercel's 180 s); when every
  model is too slow the app says "Gemini is slow right now. Try again in a few minutes."
- Share: the manifest's share target file field is `media` (video/* and image/*); sw.js reads every file in the post (old
  installs still send `video`), keeps a video as `shared-video` or up to 4 pictures as `shared-image-<i>` in the `share-in`
  cache, and opens `./?image=N`; `vfSharedPics` picks them up. The share menu on Dave's phone offers YumYum for pictures only
  after Chrome updates the installed app from the new manifest (it checks when the app opens, at most daily); the button
  works right away.
- Tested Nov 21, 2026: tests/video.test.js (pretend Gemini: order, prompt, limits, broken data, no recipe, quoting retry,
  free-limit fallback, HEIC as it is, other sites turned away) and tests/video.playwright.js (button, 1080x2523 sent for the
  fixture, preview, Use it, saved note, a 1080x6000 screenshot -> three 1080x2200 pieces plus a 4000x3000 photo -> 1080x810
  in one request of about 270 KB, no recipe, not a picture, shared through the real service worker under both field names,
  dark mode). **Not confirmed yet on Dave's phone.**

## Screenshot rescue: how it works (built Nov 21, 2026, v2.4.1)
- Spec from ChatGPT (PM), approved by Dave: "Instagram reels that fail to import are rare. English is the preferred recipe
  language. Preserve original ingredient quantities and measurement units. Automatically fill empty recipe fields. Keep
  development small, simple, and free of additional paid services." Out of scope: a native app, screen capture, Instagram
  login or scraping, new paid services.
- **Fills in by itself** (`fNothingToReplace`: Ingredients and Directions both empty) -> `vfUse(true)` right after Gemini
  answers. Otherwise the 2.4 preview ("This replaces what's in Ingredients now", Use it). Screenshots only; Fill in from a
  video is unchanged. Title, notes, cookware, time, servings, cuisine and meal are still only filled when empty, and a name
  Dave typed is never replaced.
- **Undo** (`FSNAP` boxes, `fSnap`, `vfUndo`): `F.filled = {res, auto, n, undo, after}`; the card `#f-filled`
  (`filledHTML`: counts, "Translated from Spanish, amounts and units kept as written", "Check: <guesses>", the link tip when
  the Link box is empty, Undo) stays in the form, and the toast has Undo too. Undo puts back the boxes, meals and `F.ai`
  from before; if anything was changed after the fill it asks first ("Undo the fill-in?"). My notes and tags aren't touched.
- **English, units kept** (`picturePrompt` in api/video.js): translate words only, never convert numbers, units or
  temperatures (500 g stays 500 g, 180 °C stays 180 °C, "1/2 taza" -> "1/2 cup"); no steps written -> steps left empty with a
  guess "No steps were written in the screenshot"; missing things ("Oven temperature isn't given") go in `guesses`; the name
  in English too; a total time only when the recipe writes one; a last line repeats "everything you write is in English".
  **Still in Spanish** (`stillSpanish`: Gemini says the language isn't English and 30%+ of the lines have Spanish words
  like "de", "taza", "al gusto", or ñ/¿/-ción): asked once more, firmly ("Your last answer left words in Spanish…"), of the
  next stronger model (gemini-3.6-flash), within what's left of the 160 s; the English answer wins, else the first comes
  back. Found live Nov 21, 2026: gemini-3.5-flash-lite translated a Spanish screenshot once and left the ingredients in
  Spanish the next time.
  `language` in the answer (`tidy` makes English ''); saved as `r.aiFill.lang`; the recipe page says "Gemini read this from a
  screenshot or photo and translated it from Spanish."
- **Can't read this recipe?** (`igCardHTML` in `renderDet`): for an Instagram link whose read failed, or read fine with no
  ingredients or steps (the recipe is in a comment). **Open in Instagram** (`igAppUrl`) is, on Android, an intent link
  `intent://www.instagram.com/reel/<code>/#Intent;scheme=https;package=com.instagram.android;S.browser_fallback_url=<url>;end`
  (Chrome's documented way to open a link in one app: developer.chrome.com/docs/android/intents), because a Chrome tab isn't
  signed in to Instagram and hits the same wall; without the Instagram app it opens the web page; off Android the plain link
  in a new tab. Its click (`ig-open`) sets `F.igAt` and keeps the form first. Coming back (visibilitychange within 30 min)
  turns the card into "Got your screenshot?" with **Use my screenshot** first (it opens `#f-ifile`, Android's picture
  picker). After a fill the card becomes "The link stays saved with the recipe, so you can open the reel later." The reel
  link is never changed; a shared screenshot with no link gets none (the tip says to paste it now or later with Edit).
- **The form is kept** (`draftSave`/`draftLoad`/`resumeDraft`, localStorage `yyt-draft-v1`, 3 hours): saved when YumYum goes
  to the background (visibilitychange hidden, pagehide) and on Open in Instagram; dropped by `editorCleanup` (Save or close).
  It keeps the boxes, link, meals, tags, collections, photo key, the failed or finished link read (`imp` under 60 KB), `F.ai`,
  `F.filled` and `igAt`. On opening: no share or the + shortcut -> the form comes back ("Picked up where you left off.");
  a shared screenshot or video goes into it only when it's waiting for one (a link or Open in Instagram, and Ingredients and
  Directions still empty), else a fresh form; a different shared link starts fresh. Share > YumYum reloads the app, so this
  is what lets a shared screenshot join the reel's form.
- Fix found while testing: `openEditor` over an open form used to run the old form's cleanup on the new one (F became null).
  No tap could do that before; a restored form made it possible. It now closes the old form first.
- **Share menu status (Nov 21, 2026):** after the about://webapks Update below, YumYum was still missing from Dave's
  screenshot Share menu (Samsung, his screenshots of both pages of the Apps list). Likely cause, fixed the same day: since
  v2.3 (Oct 17) the share target's `accept` list mixed file endings (".mp4", ".jpg"…) with MIME types. Chrome copies that
  list as-is to the WebAPK server, which turns it into Android intent filters, and those only take MIME types; two other
  projects found the same (github.com/soulfactorx/pi-desktop-mobile/pull/34: installing failed once extensions were added;
  github.com/tugallo80/renzoderoma-/pull/281: a non-MIME entry may make the server drop the share target). So the installed
  YumYum has probably never picked up the Oct 17 video share either. Now `accept: ["image/*", "video/*"]` only (sw.js still
  sorts files by type or name). **Confirmed on Dave's phone Nov 21, 2026 (about 15 minutes after the fix, after a second
  about://webapks Update): YumYum shows in the screenshot Share menu and reads the shared picture.** Background: the manifest is checked when the app
  opens, at most once every 24 hours; a `share_target` change queues an update that installs after all YumYum windows are
  closed **and the phone is plugged in and on Wi-Fi**. Faster, no reinstall: plug in on Wi-Fi, close YumYum, open Chrome,
  go to `about://webapks`, tap **Update** under YumYum ("Update Status" -> Pending/Scheduled), open YumYum once, close it, wait
  a few minutes ("Successful"). Reinstalling also works but needs a sync/backup check first.
- Tests (Nov 21, 2026): tests/video.test.js (prompt: translate, never convert, no made-up steps, language; `tidy` language)
  and tests/video.playwright.js (empty form fills by itself, card text, Undo, fill again, preview when Ingredients has text,
  Use it, Undo after edits asks first, shared screenshot fills by itself, Android: the card for a sign-in-only reel and for a
  caption with no recipe, the intent link, kept on Open in Instagram, back from Instagram, Use my screenshot opens the picker,
  Spanish amounts and units as given, the link kept and saved, the recipe-page note, kept form after Android closes YumYum,
  closing drops it, desktop link, a screenshot shared into the kept form through the real service worker, and a kept form
  that already has a recipe isn't joined). **Live with the real Gemini** (Nov 21, 2026, live-check `postimg` on made-up
  Instagram-style screenshots): a Spanish cochinita pibil (1 kg, 100 g, 1 taza, 1/2 taza, 250 ml, 2 cucharadas, 180 °C) came
  back in English with every amount, unit and temperature as written in 3 of 3 tries (once through the still-in-Spanish
  retry, 7.8 s; otherwise 1.8 to 4.5 s); an ingredients-only Spanish salsa verde came back with no steps and the guess "No
  steps were written in the screenshot"; an English caption came back with no language. Gemini sometimes still fills Total
  time from a step (120 min for "2 hours" in the oven, overnight marinade not counted) and lists serving items named in a
  step (tortillas, red onion) as ingredients. **Not confirmed yet on Dave's phone**: the intent link opening the Instagram app,
  the kept form after a real background close, and the share menu after the update.

## Screenshot recipes like the rest: how it works (built Nov 21, 2026, v2.5)
- **Server** (`picturePrompt`, `SCHEMA`, `tidy` in api/video.js; pictures only): `creator` (the poster's username, not
  commenters; `handleOf` keeps `@` + letters, numbers, dots, underscores, 2-30), `app` (`APPS`: instagram, tiktok, facebook,
  youtube, pinterest, or ''), `photo` = {pic (1 = first picture sent), box [ymin, xmin, ymax, xmax] 0-1000} around the food
  only, from Gemini's `box_2d` (ai.google.dev image understanding: object detection boxes normalized to 0-1000); `photoOf`
  drops pic 0, broken boxes and anything under 15% of either side.
- **Dish photo** (`cropDish` in app.html): the phone keeps the pieces it sent (`job.sent`), cuts the box out (1% margin,
  at least 240 px each way, no strips thinner than 1:3), and hands it to `handlePhoto` like a picked photo, only when the
  recipe has no photo yet. `F.filled.photo` remembers it; Undo puts back the photo from before (`fSnap` keeps the photo
  fields now). The whole screenshot is still never used as the photo.
- **Copied link** (`clipTry`, `clipLink`, `clipLineHTML`; localStorage `yyt-clip-used`): when a screenshot starts and the Link
  box is empty, if Chrome already allows reading what's copied (`navigator.permissions` `clipboard-read` = granted) the first
  Instagram post/reel, TikTok, Facebook, YouTube or Pinterest link in it goes into the Link box (`onUrlInput`, so a readable
  post also brings its photo and video), shown as "Added the link you copied · Remove". Not yet allowed (`prompt`): the card
  offers **Add the link** (a tap, so Chrome can ask once). A link already saved with a recipe, or the last one used
  (`yyt-clip-used`, set on Save), is skipped, so an old copy never lands on a new recipe. A profile link isn't a post.
- **Who posted it** (`r.shot = {app, creator}`, from `F.ai.shot`): `r.source` becomes "@creator" for social posts and for
  no-link recipes (`srcLabel` for `platform 'none'` shows it); the recipe page's chip shows the app's name and icon even with
  no link (`r.platform` stays 'none', so nothing treats it as a video). No link: the bottom bar is **See @creator on
  Instagram** (`profileUrl`; Instagram through `igAppUrl`) plus a link button that opens Edit.
- **Sign-in-only reels** (`r.igLocked`, set on Save when the reader said `hint:'record'` for that link; dropped when the link
  changes): the hero's Play is a link to the Instagram app, no "Get the recipe from the video" card. **View on Instagram**
  on every Instagram recipe now goes through `igAppUrl` (the app, signed in) on Android (`igTarget`: no new tab there).
- **No steps**: the recipe page's similar-recipe lookup (`findSimilar`) now also runs for screenshot recipes with no link
  (`r.aiFill.src === 'image'`), and says "The screenshot didn't have the steps written out."
- Tested Nov 21, 2026 (tests/video.test.js: prompt asks for creator, app, food box; tidy, `handleOf`, `photoOf`;
  tests/video.playwright.js on an Android phone profile: a copied reel link goes in by itself, the dish is cut out (1080x1039
  from the fixture's top 40%), "Posted by @tia_lupe on Instagram", Undo takes the photo out too, Save keeps link + Instagram +
  @tia_lupe + photo + `igLocked`, the recipe page's Play and View on Instagram are intent links, no Get it card, an already-used
  copied link isn't reused, a no-link recipe shows Instagram + @tia_lupe and "See @tia_lupe on Instagram" (intent link to the
  profile), no steps -> /api/similar asked by itself, and before clipboard permission the card shows Add the link).
  **Live with the real Gemini** (Nov 21, 2026, live-check `postimg` on a made-up reel screenshot: Dave's icon art as the video
  frame, a black bar with "cocina_de_tia_lupe" and Seguir, a Spanish cochinita pibil caption): creator "@cocina_de_tia_lupe"
  and app "instagram" both times; amounts and 180 °C kept; food boxes [155,34,540,895] (burrito and ramen, eyes cut out; the
  old 3% margin pulled in the black bar, so now 1%) and [304,178,527,938] (just the ramen bowl). 7.8 s with the lite model;
  51 s once when the lite answer stayed Spanish and gemini-3.6-flash was slow. Three screenshots inside a minute got "Gemini
  is busy right now" (the free tier's per-minute limit, after a day of testing); one more after a 75 s pause worked.
  **Confirmed on Dave's phone Nov 21, 2026:** the copied-link pickup ("Added the link you copied"). **Not confirmed yet**: the
  dish crop on a real reel.
- **v2.5.1 (same day), after Dave's first real one had no photo and no "Posted by":** `PIC_SCHEMA` (pictures only) makes
  `language`, `creator`, `app` and `photo` (with `pic` and `box_2d`) required, since Gemini can leave optional fields out;
  videos keep `SCHEMA`. The prompt says a reel's video frame counts even with the caption over part of it (box the part the
  text doesn't cover), pick the clearest view when several pictures show food, and `[0, 0, 0, 0]` when none does.
  `logPictures` writes one line per screenshot read to Vercel's runtime logs (`[pictures] {model, retried, ms, pics, kb,
  isRecipe, ing, steps, lang, creator: true/false, app, photo box, photoRaw when photoOf dropped it, tokens}`; no recipe text,
  no username), readable with the Vercel connector (`get_runtime_logs`, project prj_ZBOHiMUWXPNdbego33DabS1tWZCx, team
  team_wcGVYZ4p1Gl2MrgWjYgiCbf1; Hobby keeps logs about an hour). Phone: `addDishPhoto(job, r)` (crop + `handlePhoto`, only
  when the form has no photo) and `dishPhotoDone`; `F.filled.photoWait` while cropping; with no photo `filledHTML` shows "No
  photo of the dish in this screenshot…" and **Add a photo** (`vf-photoshot` sets `F.photoNext`, a 5-minute stamp that
  `picStart` turns into `job.photoOnly`; `vf-pickimg` clears it). A photo-only job, or a picture with food and no recipe
  while Ingredients or Directions have text, adds just the photo; the preview on a filled form has **Just add the photo**
  (`vf-photo`). A photo added this way is part of the fill, so Undo takes it too. Tested (tests/video.test.js 68 checks,
  tests/video.playwright.js 95). **Not confirmed yet on Dave's phone.**

## How Dave likes to work
- Android phone with Chrome. Not a programmer. Plain English, short answers, bottom line first.
- Troubleshooting: one step at a time, using his screenshots.
- Give a recommendation, say what's confirmed and what isn't, and don't overpromise.
- For looks, show a picture and let him choose. He'll say plainly when something misses.

## Ideas not built yet
- **Screenshot recipes like the rest (brainstorm Nov 21, 2026; ideas 1-5 built in v2.5, 6 not).** A screenshot
  recipe with no link has no photo, no source/creator, no Open in Instagram and no video. Ideas, smallest first, all on
  the free Gemini tier: (1) the link comes along by itself: copy the reel's link in Instagram, then share the screenshot;
  YumYum reads a social link copied in the last few minutes from the clipboard (Chrome asks once) and attaches it (today's
  kept form already joins a shared screenshot to a reel link shared first); (2) Gemini reads the @creator and which app
  from the screenshot -> platform icon and "@name" like linked recipes, and Open @name in Instagram when there's no post
  link; (3) the food photo from the screenshot: Gemini object detection (`box_2d` [ymin, xmin, ymax, xmax], 0-1000, per
  ai.google.dev image understanding) finds the dish in a screenshot that shows the video (or a second screenshot of it)
  and YumYum crops it as the recipe photo; (4) View on Instagram and the play button open the Instagram app (`igAppUrl`)
  for reels YumYum knows are sign-in-only (the in-app embed can't show those); (5) Steps from a similar recipe (v1.7) also
  for screenshot recipes missing steps (today it needs `r.url`, app.html `findSimilar` trigger); (6) bigger: keep a shared
  screen recording as the recipe's video on this phone only (IndexedDB; not synced, 1 GB free Blob); Fill in from a video
  already reads it. Not possible: finding the original post from a screenshot (no Instagram search API; scraping breaks
  its terms).
- Holidays: let Dave add or take a recipe off a holiday by hand (today it's by name/tags or saved from the holiday page).
- A small native Android helper with a floating "screenshot this" button over Instagram (option B of the screenshot plan,
  Nov 21, 2026): days of work, a separate app installed from a file, Android asks "Allow screen capture?" every time. Not
  approved; the web-app version (2.4.1) was chosen.
- AI-written steps and cookware from a TikTok's speech (Claude Haiku, under a penny a video, needs Dave's own API key).
- Store deals as a separate app that ties into the grocery list (see "Deals (removed)").
- Fill in from a video using a TikTok's own speech captions (`r.speech`) plus the caption, with no download (Gemini, text only).
- Meal planner (Yummly had one). The grocery list is ready for it.
- An "Add what I need" button on What can I cook results.
- "More like this" row on a recipe page.
- Scale servings and convert units.
- YouTube cooking videos in Discover.

---

# Artistry (formerly Brush & Glue): the painting, crafts and music app, built Sept 30, 2026

**Version 2.2 (Oct 1, 2026).** 2.0 was a full redesign; 2.1 added the practice tools (tuner, metronome, practice timer and
streak); 2.2 added cloud backup. Supplies are also heard in TikTok videos (what's said, not just the caption).

**Version 2.0 (Oct 1, 2026): a full redesign.** Dave asked for "a mix of Pinterest, Instagram, YouTube, Facebook… take
the best of each app and make one really cool, useful, fun app for collecting art, crafts, painting, music tutorials and
more", sharing from social media kept, sorting by kind and **holiday**, learning what "we" like, **supplies gathered for
each shared project** and "I have these supplies and the app tells us what we're missing", "as if we're charging $20 a
month". He saw the first-look screenshots before it went live.

Renamed Artistry on Oct 1, 2026 (v1.2), icon from Dave's picture. Only the name people see changed: the web address
(`/crafts/`), the phone's storage (IndexedDB `brushglue`, cache names `bng-`), and the backup format (`app:'brushglue'`)
keep the old name on purpose, so nothing saved is lost and old backups still restore. The app is for Steph (Dave's
son's mom); see the Learn music section below. It's a separate installable app in this repo (same GitHub and Vercel).

| What | Where |
|---|---|
| The app (install from Chrome on Android) | https://yumyumtumtum.vercel.app/crafts/ (served by Vercel, NOT GitHub Pages, so its scope doesn't sit inside YumYum's) |
| App files | `crafts/index.html` (page shell and all CSS), `crafts/app.js` (all the app's code: views, storage, learning, save sheet, music, backup, updates), `crafts/cats.js` (Painting/Crafts sorter), `crafts/holidays.js` (holidays, dates, countdowns), `crafts/supplies.js` (supply finder and My supplies check; also used by api/idea.js tests), `crafts/music.js` (Learn music data), `crafts/practice.js` (tuner pitch finder, tunings, tap tempo, practice log math), `crafts/fonts/` (Poppins Medium/Bold, Latin subset, OFL.txt), `crafts/manifest.webmanifest`, `crafts/sw.js` (offline and updates; `VERSION` is stamped by `node tools/stamp_crafts.js`), `crafts/icons/` |
| Icons | App icon from Dave's picture `tools/artistry-icon-art.jpg` (ukulele, paint palette, leaves, music notes on a teal tile): `python3 tools/make_artistry_icons.py [picture] [preview.png]` finds the tile, fills its corners, and writes icon-512/192, icon-maskable-512/192 (86% on a blurred copy of itself so round and rounded-square launchers keep the ukulele and palette), logo-128, apple-touch-icon. `tools/make_crafts_icons.py` draws the teal long-press shortcut icons (add, ideas, supplies, music); `--old` redraws the retired red palette icon into tools/old-crafts-icons/. To change the icon again, attach the new picture and run make_artistry_icons.py with it. |
| Post reader | `api/idea.js`: `GET /api/idea?url=` -> `{platform, kind, title, caption, image, width, height, author, siteName, link, supplies, speech}`. `speech` = what's said in a TikTok video: TikTok's own speech-to-text captions (`video.subtitleInfos`, WebVTT, English first, the spoken language (ASR) before translations (MT), 6 s limit; `readTikTok(url, trace, {speech:true})` and `vttText` in api/recipe.js). Confirmed live Oct 1, 2026 on @timmsevitz 7224597108744146218 (1,186 chars; cardstock and glue found). Instagram/TikTok/YouTube/Facebook use the readers exported from api/recipe.js (`module.exports.readers`); Pinterest uses the pin-info widget JSON and then reads the blog the pin links to for its supply list (9 s limit); websites use og tags plus the supply list from a schema.org HowTo card, a Create/WPRM/Tasty card, or the list under a "Supplies"/"Materials"/"What you'll need" heading (`listedSupplies`). |
| Blog finder | `api/crafts.js`: `GET /api/crafts?q=&type=painting|craft|both&n=&page=` -> items `{title,url,image,width,height,sourceName,kind}` from 42 WordPress craft/painting blogs (their `/wp-json/wp/v2/posts?search=`). `debug=1` reports each site; `sites=trial` tries sites marked `trial: true`. Titles must mention the search (unless that leaves fewer than 6). Food posts, giveaways, reviews are skipped. |
| Tests | `node tests/crafts.test.js` (sorter, reader with fake pages, finder, sw.js stamp), `node tests/music.test.js`, `node tests/holidays.test.js` (dates, countdowns, detection), `node tests/supplies.test.js` (real-style captions, blog lists, spoken supplies, check against My supplies), `node tests/practice.test.js` (pitch finder on made-up and plucked string sounds, tunings, tap tempo, streaks) |
| Share health check | `/api/idea/<anything>?selftest=1` reads one real public post from TikTok, Instagram, YouTube (youtu.be link), Facebook (a video and a post) and Pinterest on Vercel and reports title, caption length, photo host, supplies found on the page, and how it would be filed. `&only=facebook,pinterest` runs some; `&add=<url>|<url>` adds up to 4 more. |
| Live-check aliases | `/api/idea/<anything>?url=`, `/api/crafts/<anything>?q=`, `/api/music/<anything>?inst=` (vercel.json rewrites). WebFetch in Claude sessions cached `/api/crafts?...` by path and ignored new query strings, so use a fresh alias path per check. New paths ask Dave to approve the fetch. |

## Design (v2.0)
- Colors from the icon: paper #fff / ink #17201e, mist #eef3f1 surfaces, **teal #0b7a72** (brand, nav, toggles), **coral
  #ff4d5e** (Save, hearts), **sun #ffb51f** (holidays, countdowns, "Need 2", Making), cobalt (painting), mint (have it,
  Ready, Made it), plum (music). Dark mode has its own set (`prefers-color-scheme`). Poppins (self-hosted) for headings,
  buttons and chips; the phone's font for reading. Emoji are the phone's own (Noto on Android).
- The one loud thing: **painted rings** (`paintRing(seed)`: five palette-colored arcs, a little different per item) on the
  Instagram-style circle rows. Topic tiles are paint-dab shapes. The + in the bottom bar is a teal paint dab.
- Bottom bar: Home, Explore, (+ Save), Music, Studio. No all-caps labels.
- What came from where: Pinterest = masonry wall, boards, Save, More like this. Instagram = circle row (holiday
  countdowns, Making, Ready, Practice, creators), double-tap a photo to heart it, Studio profile with stats, highlight
  circles and a grid of her own "Made it" photos. YouTube = lesson player (speed, loop), Keep practicing with a red
  progress bar, creators like subscriptions. Facebook = "You saved this 3 weeks ago" memory card (Make it / Not now,
  snoozes 7 days, kv `memo`), To make / Making / Made it.

## What it does (v2.0)
- **Home:** Artistry mark, shopping-list basket with a count, search. Circle row: + Save, holidays in the next 75 days
  with "4w"/"9d" tags, Making, Ready to make, Practice (a lesson marked Learning), top creators (2+ saves). Memory card
  (5+ saves; an old "To make" project, preferring ones whose holiday is within 45 days, loved, or ready). Filter chips:
  All, Painting, Crafts, Music, the next holiday that has saves, Ready to make, Making. Masonry of everything she saved
  (music lessons included) with platform glyph, play badge, Making/Made it stamps, heart, and "Ready"/"Need 2" (when
  she has 3+ supplies listed) plus the holiday emoji. "Picked for you" row after the first 8. First open: welcome card
  (name, install, share steps, My supplies).
- **Explore:** search (her saves by title, caption, notes, tags, supply names, kind, holiday, creator; songs; blog
  results), Holidays coming up cards, Browse by kind (paint-dab tiles, 9 then "All 29"), Your creators, Ideas for you
  (topic chips incl. the next holiday) with More ideas.
- **Project page:** full-bleed photo (double-tap = love), Play here, title, creator (tap for their page), Open in X,
  heart/share/edit, To make / Making / Made it (Made it = confetti + "Add a photo of yours"), **Supplies card** (have X
  of Y meter, tap a row to mark it on hand, which updates My supplies; "Said in the video" rows from a TikTok's speech;
  "Usually needs" rows when nothing lists any; Add N to my list; Edit), holiday pills with countdowns, kind pill, tags, How it's made (caption), notes, Yours (her
  photos), project page link, More like this (her saves, then blogs; holiday-aware).
- **Holiday page** (`{v:'holiday', k}`): painted-ring header, countdown and date, Ready to make, Your ideas, Ideas for
  the holiday (blog finder, `HOL_Q`). "All" lists every holiday, celebration and season.
- **My supplies** (`{v:'supplies', tab}` from Home basket, Studio, or `?go=supplies`): I have (type with suggestions, or
  tap common supplies by store section; "Count the basics as on hand" switch) and Shopping list (by store section,
  "For <project>", check off, "Bought the checked ones" moves them into I have, Share list as text, Clear checked).
- **Studio:** profile (name via Edit name), saved/made/songs learned, My supplies, Share Artistry (owner only), holiday
  highlight circles, tabs Boards (Everything, Painting, Crafts, Music, Favorites, Want to make, Making now, Made it,
  Ready to make, plus each kind) / Made (3-column grid of her photos) / Taste (lean, favorite kinds, holidays, creators,
  tags, music lately, Not for me), install card, Cloud backup card and Backup file card, version line (5 taps = owner switch).
- **What they said** (TikToks): a section on the project page with the transcript; older TikToks get "Listen to the video for
  supplies" in the ⋯ menu (`listenForSupplies`, sets `speechChecked`). Pins keep `speech`. Search looks in it too.
- **Save sheet** (Share menu or +): reads the post, picks the board (Painting/Crafts/Music) and kind (8 shown, More…),
  **Holiday or season** chips (found ones on, next holidays offered), "Found 5 supplies · You have 2 of 5", tags, notes.
  Saving an Explore idea also reads its blog page in the background for the supply list.
- Learning (free, on the phone): weights save 1, favorite +3, made +2, making +1.5, opens +0.5 each (max 4); kinds, tags,
  holidays and creators; idea ranking adds holidays she saves for and holidays within 45 days.
- Data on each art pin (added at save, or once at startup for older saves): `needs` (from `Supplies.gather`; `needsEdited`
  when she edits), `holidays` (from `Holidays.detect`, editable), `status` 'want'|'making'|'made', `madePhotos` (photo
  keys `<pinId>:m<time>` in the `photos` store). kv: `stash` {have, custom, basics}, `shop` [{k, sid, name, g, pins,
  done}], `profile` {name}, `memo` {snooze}. Backups include all of these and the made photos.
- Share Artistry (v1.3): a button in Studio that sends the link and install steps by text (`shareApp`, `APP_INVITE`),
  only on a phone where it was turned on by opening `https://yumyumtumtum.vercel.app/crafts/?me=dave` once (or 5 taps
  on the version line in Studio; `?me=off` or 5 taps again turns it off). kv `owner`, not in backups.
- Categories (crafts/cats.js): Painting: Acrylic, Watercolor, Paint pouring, Rock painting, Dot art & mandalas,
  Painted pumpkins/glass & more, Oil, Gouache, Spray paint, Furniture & signs, Walls & murals, Drawing & sketching,
  Kids painting. Crafts: Wood, Paper, Resin, Cricut & vinyl, Sewing & fabric, Yarn & crochet, Jewelry & beads, Clay,
  Candles & soap, Wreaths & florals, Glass & mosaic, Holiday & seasonal, Home decor, Kids crafts, Upcycle & DIY,
  Diamond art & kits.
- Holidays (crafts/holidays.js): New Year's, Valentine's, St. Patrick's, Easter (computus), Cinco de Mayo, Mother's Day
  (2nd Sun May), Father's Day (3rd Sun June), Fourth of July, Back to school (Aug 15), Halloween, Día de los Muertos,
  Thanksgiving (4th Thu Nov), Hanukkah (Wikipedia table 2025-2030; no date after that), Christmas, Kwanzaa; plus
  Birthdays & parties, Weddings & showers, Graduation (no date) and the four seasons. Weak words (pumpkin, skull,
  heart…) need a second hint.
- Supplies (crafts/supplies.js): ~150 supplies in 12 store sections with keywords (longest match wins), `fam` for
  stand-ins (any canvas), `basic` for things most homes have, `LIKELY` usual supplies per kind, `listed()` reads lists
  under Supplies/Materials/You'll need headings (bullets, one-line lists, amounts, links and colors in parentheses
  handled), `gather()` = list + things named in the post + said in the video (`spoken()`) + usual ones when fewer than 2,
  `check()` against My supplies. `spoken()`: clear names anywhere; weak words ("jar", "canvas") only within ~110
  characters after "you'll need", "I'm using", "grab"… or when said twice; never "saw", "iron", "oils", "torch".
  "glued"/"gluing" count as glue, "hot glued" as a hot glue gun.

Checked live Sept 30, 2026: the reader read a real public Instagram post through the embed page; the finder returned
60+ real projects for "painted rocks". Oct 1, 2026: the share health check read a real TikTok, Instagram, YouTube,
Facebook (video and post) and Pinterest post, all with photos. Not checked yet: sharing from a real phone.

Sites that answer (Sept 30, 2026) are listed in api/crafts.js; the ones that turned Vercel away are in its comment.
An earlier claude.ai artifact version (https://claude.ai/artifact/2CjJ4k1XatYWvESKhAYXVm) is superseded by this app.

Ideas not built yet: YouTube/TikTok search in Ideas (needs an official API key), store prices for the shopping list,
a speed trainer on the metronome (speeds up every few bars).

## Practice tools (v2.1, Oct 1, 2026)
- Music tab top: practice card (goal ring that fills plum and closes as a painted ring at the goal, "🔥 N days in a row",
  this week, 7 day bars) and Practice / Metronome / Tuner tiles. Home shows a Practice circle with the streak.
- **Tuner** (`{v:'tuner'}`): YIN pitch finder in crafts/practice.js on a 4096-sample mic buffer (halved at 44.1/48 kHz),
  ~14 readings a second, median of the last 5. Tunings: guitar, drop D, ukulele GCEA, low G uke, banjo open G (gDGBD),
  bass, mandolin, violin, B♭ trumpet (shows written notes, = heard + 2 half steps), any note. Auto string or tap to lock
  (plays the note for 2 s and ignores the mic meanwhile). "N cents high. Loosen a little", buzz when in tune. Listens
  only while the page is open and visible; stops on leaving. Tested: test tones within 0.25 cents; Playwright fake mic
  (111 Hz) read "A, 16 cents high".
- **Metronome** (`{v:'metronome'}`): Web Audio clicks scheduled 0.12 s ahead (65 s ahead when the app is hidden, since
  Chrome slows timers; rescheduled on return), 30-250 BPM, tap the beat, beats 2/3/4/6, clicks per beat 1-4, louder
  first beat, beat lights. Keeps going on other pages with a floating bar (`#prpill`) that can stop it.
- **Practice** (`{v:'practice'}`): timer with pause (kept in kv `practice.run`, so it survives closing the app), what
  she's playing and working on, Done/Don't count, daily goal (5-60 min), history by day with delete + undo, Add time
  by hand. Counted automatically: lesson time while a video plays (`flushLesson`, whole minutes, on stop or leaving the
  app) and metronome time (1+ min) unless the timer is running. A day counts for the streak with 1+ minute.
- kv `practice` = {sessions:[{id,t,mins,inst,what,src}], goal, run, met, tun, inst}; backups include sessions and goal.
  Screen stays on (Wake Lock) while the tuner or metronome runs or the timer page is open. `?go=practice|metronome|tuner`.

## Artistry cloud backup (v2.2, Oct 1, 2026)
- Same private Vercel Blob store and endpoint as YumYum, with `&app=artistry`: folders `backup/a/<first 32 hex of
  sha256("art:"+code)>/` (latest.json, days/, photos/), its own people list `backup/_artistry.json` (max 10), codes
  `ART-XXXX-XXXX-XXXX-XXXX`, and it only accepts `app:'brushglue'` backups. YumYum's `u/` folders, `yyt:` hashes and
  `_people.json` are unchanged.
- Phone (crafts/app.js, "cloud backup" block): localStorage `art-cloud-v1` {on,key,last,lastDay,lastRev,lastCount,err,sent}
  and `art-rev` (bumped by `savePin` and `kvSet`, except kv ideas/mfeed/mpicks/owner). Backs up 90 s after a change, at
  most every 30 minutes (10 when she leaves the app), 20 s after opening if something changed. Photos (`<pinId>` and
  Made-it `<pinId>:m<time>`, sent as ids with `:` -> `_`) go up once each; the backup lists them in `photoRefs`.
  `speech` is dropped if a backup passes 3.8 MB. Automatic backups stop if the phone has under half the ideas of the
  last one. Restore from cloud: code -> Latest or a day -> `restoreData` (shared with the file restore; adds, never
  deletes) -> photos -> the phone keeps backing up to the same code.
- Storage: the store Dave created Oct 1, 2026 (see YumYum's Cloud backup section). Cloud backup is **off** on each phone
  until the person taps Studio > Cloud backup > Turn on (shows the ART- code to save). Shares the Hobby limits with YumYum (1 GB, 2,000 advanced operations a month; each photo
  is one).
- Tested offline end to end (Playwright + the real api/backup.js on a pretend store, scratchpad cloud_ui.py): waiting
  state, first backup with 3 photos + a Made-it photo, second backup sends no photos again, wrong code, restore on a
  fresh phone with photos, practice log and supplies. The store exists since Oct 1, 2026 and YumYum's backup worked
  live through it; an Artistry backup hasn't run live yet.

## Changing Artistry (the routine) and how updates reach Steph's phone
1. Edit files in `crafts/` (most changes are in `crafts/app.js` and the CSS in `crafts/index.html`; server parts in
   `api/idea.js`, `api/crafts.js`, `api/music.js`).
2. Run `node tools/stamp_crafts.js` (sets `crafts/sw.js` VERSION from a hash of the app's files, and fingerprints the
   icon addresses in the manifest so a new icon reaches installed phones).
3. Test: `node tests/crafts.test.js && node tests/music.test.js && node tests/holidays.test.js && node tests/supplies.test.js && node tests/practice.test.js`
   (crafts.test fails if step 2 was skipped), plus the YumYum tests if api/recipe.js or lib/ changed. Bump
   `const VERSION = '2.x'` in crafts/app.js for visible changes (2.2 now). If api/idea.js answers change, bump `READER_V`
   in crafts/app.js (4 now): Vercel caches /api/idea answers for a day. For a screen check, serve the repo folder, open
   /crafts/ in Playwright at 390x844 and route `**/api/**` to fakes (the reader features need https, so the test copy
   replaces `location.protocol === 'https:'` in app.js with `true`).
4. Commit as djvas1975 and push to `main`; Vercel deploys in about a minute.
How phones get it (tested Oct 1, 2026, Playwright with a real service worker, again after the v2.0 redesign): the
service worker loads the app's files from the internet first (saved copy only offline or after 4 s), so every open
shows the newest version. If the app sits open in the background, coming back to it after 10+ minutes checks for a new
sw.js; the new version takes over and the page reloads itself (`appUpdated`: right away if no sheet is open, no lesson
playing, no metronome or tuner on, and nothing typed; otherwise a toast "Artistry has an update · Reload", or the reload happens when she leaves
the app). Her saved ideas live in IndexedDB on her phone and are never touched by updates. The home-screen name and
icon are Chrome's (manifest updates, up to about a day).

Share-menu formats checked offline (Oct 1, 2026, `findUrl` in crafts/app.js): TikTok vm./full links with or without
words, Instagram reel/post with `?igsh=…==`, YouTube youtu.be and shorts with `?si=`, Facebook share/r, share/v,
share/p and fb.watch, Pinterest pin.it with words and full pin links, Chrome pages. iPhones have no Share-menu
target for web apps, so there it's Copy link + the Add button.

## Learn music tab (v1.1, built Sept 30, 2026)
Asked for: "a section for playing music" for Dave's son's mom **Steph**, an amateur piano, guitar, drums, ukulele, banjo
and trumpet player who learns from YouTube tutorials. Her go-to genres: alternative, rock, classical, pop, rap, classic
rock, oldies, Motown, country, bluegrass. "A tab by itself", recommendations from her likes, and learn what she's into lately.

**YouTube's public RSS feeds are gone.** Every `youtube.com/feeds/videos.xml` URL returns 404 for everyone since about
Sept 1, 2026 (checked from Vercel Sept 30 with three URL forms and two browser names; others report it too: github.com/miniflux/v2/issues/4261).
Scraping YouTube pages breaks its terms, so it isn't done. Lesson videos inside the app need a free **YouTube Data API
v3 key** in Vercel (Settings > Environment Variables > `YOUTUBE_API_KEY`, then redeploy). The key goes in Vercel only,
never in the repo. Free quota: 10,000 units a day; a search costs 100, a channel's uploads 1, video details 1 per 50.
**Status Sept 30, 2026: no key set yet** (answers say `needsKey: true`).

- Without the key (works now): Songs to learn (147 songs, ranked by her taste, genre chips), song sheet (pick the
  instrument, Lessons on YouTube link, chords/tabs/sheet music links, Want to learn / Learning / Learned it, Not for
  me), Free teachers on YouTube (24 channels), Free places to learn, search shows matching songs + a YouTube search
  button, and Share > Artistry from the YouTube app files the lesson under Music with instrument and genre
  (`musicGuess()` in the Save sheet in crafts/app.js; the Save sheet lets her switch Painting / Crafts / Music).
  Saved lessons play inside the app.
- With the key: Picked for you (up to 4 searches from her taste, refreshed at most every 30 minutes, 6 hours if
  nothing changed), New from free teachers, in-app lesson search, Find a lesson on a song, More lessons like this.
- Lesson page: YouTube IFrame player (falls back to a plain embed if the API script is blocked), Speed 0.5x / 0.75x /
  Normal, Loop a part (Start here / End here / Off, checked every 250 ms), status, favorite, share, Open in YouTube,
  the song's chord/tab/sheet links.
- Learning (on the phone, no AI): events `{t,k,i,g,a,c,w}` in kv `music` (last 500): save 2, song added 2, status
  want 1 / learning 2.5 / learned 3, favorite 3, search 1, look at a song 0.5, every 30 s watched 0.5 (max 8),
  instrument or genre chip 0.3, teacher link 0.5, Not for me -2 (song) / -3 (lesson). Weights halve every 14 days;
  "Lately you're into …" uses the last 21 days. Her chosen instruments and genres start at weight 1. Settings sheet
  (sliders button): instruments, genres, level (Beginner favors easy songs), Start learning over.
- Music pins are `type:'music'`, `kind:'video'|'song'`, `insts`, `genres`, `artist`, `song`, `videoId`, `mstatus`.
  They stay out of Home, Ideas, the art boards and the art taste. Backup/restore includes `music`.
- Files: `crafts/music.js` (INSTRUMENTS, GENRES, 446 artist names -> genres, SONGS, TEACHERS with checked channel ids,
  `detect(text)`, `songLinks()`), `api/music.js` (`?inst=` teacher uploads, `op=search`, `op=resolve` for setup:
  channel ids from @handles), `tests/music.test.js`, music shortcut icon from `tools/make_crafts_icons.py`.
- Checked offline with Playwright (fake API, both modes, light and dark, 390 px). Not checked yet: the live API with
  a real key, and Steph's phone.

Ideas not built yet for music: YouTube Shorts filter, a metronome speed trainer, chord diagrams.
