# YumYum app review and next-version proposal

Revision 3, Dec 31, 2026 (evening). Written by Claude for Dave and ChatGPT. **3.1 is approved and built on its own branch; it is not released. The Google Drive connection is parked. Each phase still needs Dave's own OK.**

## Bottom line

**3.1 is built on branch `yumyum-3.1` and waits for ChatGPT's review.** It changes how the app looks and reads, and nothing Dave has saved.

- **3.1, polish:** ingredients-first recipe page, two-column tablet layout both ways, the keyboard fix, two bug fixes and "Yums" as the one name.
- **Google Drive books: parked.** Dave adds books by hand with the file picker YumYum already has.
- **Next, meal prep:** batch cooking with portions in the fridge and freezer. No meal planner.
- **Cost:** $0 for both. With Google Drive parked, the open billing question goes away too.

## Decisions

| Decision | Who | Status |
| --- | --- | --- |
| Build 3.1 | Dave | **Approved** Dec 31, 8:42 PM PT |
| Google Drive connection and its test | Dave | **Parked** Dec 31, 9:13 PM PT. He rarely adds books and is fine adding them by hand. Comes back if that changes |
| Build meal prep | Dave | After 3.1 is released |
| Release any version | Dave | Asked separately each time |

Settled by Dave on Dec 29: meal prep instead of a meal planner, and Yums is the word everywhere. His Dec 29 choice to replace OneDrive with Google Drive waits with the connection, so the OneDrive button stays as it is for now.

## Version 3.1: polish

### What changes

| # | Change | How |
| --- | --- | --- |
| 1 | Recipe page on phones: ingredients first | Shorter photo. Scale and Serves fold into one button, Units into another. At normal size, six ingredients fit on the first screen, up from none |
| 2 | Recipe page on tablets: two columns, sideways **and upright** | Goes by the room left after the side menu, not the device. At least 640 px wide and 500 px tall gets two columns. Anything smaller, or larger text that doesn't fit, gets one |
| 3 | Side menu on upright tablets | Comes on at 720 px. Today it needs 768, and the 753 px tablet size tested misses it |
| 4 | Keyboard no longer covers the save button | Chrome's own setting (`interactive-widget=resizes-content`) shrinks the page to fit above the keyboard. The bottom bars step out of the way while typing, and the tablet layout doesn't flip to one column |
| 5 | "Mexican" foods read as cheese | See below. It's wider than first reported |
| 6 | Invisible favorite hearts in light mode | The empty heart gets a color that shows on light rows. Dark mode doesn't change |
| 7 | Yums as the one name | See below |
| 8 | Clean-ups | Phone button bar matches the dark app. Each tip shows once per recipe. The prep list catches "cut into chunks" and "quartered" |

The look stays: same colors, type, photos and buttons. No feature is removed.

### Pictures

Phone, ingredients first:

![Recipe page on a phone today, where controls fill the first screen, beside the proposed page, where six ingredients show](A-recipe-phone.jpg)

Tablet, sideways:

![Recipe page on a tablet held sideways: one narrow column today, two columns proposed](B-recipe-tablet.jpg)

Tablet, upright (new in this revision). The same made-up recipe at double size: today three ingredients and no steps fit. In two columns, seven ingredients and all five steps do.

![Recipe page on a tablet held upright: one column today, two columns proposed, with the scaling warning and original amounts still showing](E-tablet-portrait.jpg)

### What has to stay in view

Drawing the upright tablet turned up a trap. **The "Cook times, pan sizes and pressure-cooker times don't scale" warning sits inside the same card as the scale buttons** (`svHTML` in `47-servings-units.js`). Folding that card away would hide it, so these are rules for the build:

| Item | In 3.1 |
| --- | --- |
| Warnings about scaling, units and weight | On their own line under the two buttons. Always open, never inside a menu |
| "As written" tags and the reason an amount wasn't changed | On the ingredient, as today |
| Original amounts and Show original | On the ingredient and beside the heading, as today |
| "Gemini read this, check the amounts" and "caption cut off" notes | With the ingredients, as today |
| "These steps are from a similar recipe" | Above the steps, as today |
| "Edited on two devices" review card | Above both columns |
| My notes | Link under the name, plus a Notes tab on tablets that's marked when there are notes |
| Where the recipe came from, and its link or cookbook page | Under the name, as today |
| Safe cooking temperatures | In Cookware & tips, one tap away on tablets. Phones keep everything on one page |

### The "Mexican" bug

The app takes several words as cheese even with no cheese on the line. Run on the released code:

- **Read as cheese today:** Mexican Coke, rice, chorizo, beer and lime. Also nacho chips, Chihuahua chiles, Oaxaca mole paste and "Italian blend vegetables".
- **Fix:** those words count as cheese only when the line says cheese or can't be anything else, like "2 cups shredded Mexican blend".
- **Reach:** the same reader feeds the shopping list, "You have 2 of 5", What can I cook and Foods you don't eat, so all of them improve.
- **Not touched:** anything already on Dave's list. An old "Mexican" item stays until he clears it.

### Yums: the wording rule

- **Yums** is for what Dave has saved: the tab, headings, counts, search boxes and Home's "Your cookbook" title.
- **Recipe** stays for something not saved yet, and for the recipe itself: "Save a recipe", "Edit recipe", "Print recipe".
- **Nothing underneath is renamed.** The database, saved fields, sync, web addresses and backup files keep their names, so old backups still restore and new ones still open in 3.0.0.10.

### Tests 3.1 has to pass

A check for a fix has to fail on 3.0.0.10 first, so we know it catches the problem. A check that something stays has to pass on it.

| Change | New check |
| --- | --- |
| Phone recipe page | At least five full ingredients on the first screen at 390×844. Every control on today's page still works, by name |
| Two columns | 753×1205, 800×1280, 1205×753 and 1280×800, plus 130% text and turning the tablet mid-recipe. Nothing runs off the side, and your place and checkmarks stay |
| Must stay in view | Each row of the table above, at 1×, 2×, US, Metric and Weight, on phone and tablet |
| Keyboard | On the emulator's real keyboard, Yum it shows above it on the tablet and phones, and two columns stay two. Also the note box, search and the book reader. This becomes a required check |
| Mexican foods | 40 or more food lines, cheese and not cheese. Old rules against new on the public-domain cookbook, with every changed line listed for review |
| Hearts | Measured contrast in light and dark, on every screen with a heart |
| Yums wording | Reads the words on every screen, including screen-reader labels, against the rule |
| Clean-ups | Bar color, one tip per recipe, the new prep words |

Then the full gate, before ChatGPT's review of the build:

- All 34 offline and 37 browser test suites, plus the QA bot on every phone and tablet it covers.
- **Data drill:** 3.0.0.10 and 3.1 syncing together, updating, rolling back and going forward again. Every field and photo compared. Backup files opened both ways.
- **Offline:** the installed app updates, then opens with no connection.
- **Artistry:** its files and backup code are identical before and after.

Dave's part is about six quick checks: three on the phone and three on the tablet.

### Not in 3.1

Home and Collections changes, Discover card text, and phones held sideways. They're in the design review further down and can wait.

## Google Drive books (parked; was version 3.2)

**Parked by Dave on Dec 31, 2026. Kept here as the plan to start from if adding books by hand gets old. Nothing below is being built or tested.**

New books in Dave's Cookbooks folder show up on the shelf by themselves. **Test first, then build.**

![The Yums tab with its new name, beside the Books page with Google Drive linked and new books marked](C-yums-books.jpg)

### How YumYum gets in

ChatGPT's suggestion holds up. Vercel can prove to Google which app is asking, so **there's no permanent key to store or leak**. Vercel's page says it's [available on all plans](https://vercel.com/docs/oidc/gcp).

1. The YumYum backend shows Google a short-lived proof from Vercel. Google accepts it only from this project's live version.
2. Google hands back a temporary pass for a read-only helper account, good for [up to an hour](https://docs.cloud.google.com/iam/docs/reference/credentials/rest/v1/projects.serviceAccounts/generateAccessToken).
3. The helper account can see one thing: the Cookbooks folder Dave shared with it, as a viewer.
4. The pass stays on the backend. It never goes to the phone or tablet, or into a log.

**Still open:** Google's setup page says to [verify that billing is enabled](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-providers). Google also says its [IAM service is free](https://cloud.google.com/iam/pricing), so this may be standard wording. I couldn't confirm it either way. If Google refuses without a card, we stop and bring Dave the choices. I won't switch to a stored key on my own.

### Who can open the books

- Only Dave's account. The backend compares the sync code his devices already send with one allowed account, kept in Vercel's secret settings.
- A family member's code gets turned away, same as a wrong one. If the setting is missing, everyone is turned away.
- Dave never types or sends his sync code to set this up. The app shows a one-way "Books ID" to copy instead.
- **Catch:** sync has to be on, and a new sync code means updating that ID once.

### Downloads

- Books stream through the backend and are never kept there, in Vercel Blob or in any cache.
- **They come in pieces of about 8 MB.** Vercel's free plan [ends any request at 5 minutes](https://vercel.com/docs/functions/limitations), streams included. A 120 MB book in one go would be cut off on anything slower than about 3.2 Mbps.
- An interrupted download picks up at the last finished piece. The OneDrive code in 3.0 starts over.
- A book counts as downloaded only when its size and Google's [SHA-256 checksum](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) both match.
- Unfinished pieces get their own storage on the device. Changing the version of the existing book storage would lock 3.0.0.10 out of the shelf after a rollback. I tried it in Chromium and the older version gets an error.

### When something changes in Drive

Each book is tied to its Drive file ID and its checksum, not its name. YumYum already tells books apart by their contents, using the size and four small samples. The backend can read those samples without the whole file, so a book already on the shelf is recognized instead of added twice.

| In Drive | On the shelf |
| --- | --- |
| Renamed | Same book. The title updates only if Dave hasn't changed it himself |
| Moved to a subfolder | Same book |
| Moved out, unshared or deleted | Marked "Not in your Drive folder". Offline copy, bookmarks and Yums stay. It reconnects if the file comes back |
| Replaced with a new version | "Newer copy in Drive". The old copy stays until Dave taps Update. Bookmarks stay, marked as possibly a little off |
| Deleted, then uploaded again | Reconnects by checksum |
| Same file in two places | One book |
| PDF and EPUB of one title | Two books. YumYum won't guess that they match |
| Drive doesn't answer, or sends an empty list | Nothing changes. That never counts as a deletion |

Yums converted from a book are full copies, so they stay whatever happens in Drive.

### OneDrive

The OneDrive button stays through 3.2, moved below Google Drive. It comes out in a later release, after Google Drive has worked on both of Dave's devices.

### The test

It uses its own Vercel project, its own Google project and made-up books. The real app, repo, recipes and Cookbooks folder aren't touched.

| # | Test | Passes when |
| --- | --- | --- |
| 1 | Setup with no card | Everything works with no billing account attached |
| 2 | No stored key | It works with no Google key anywhere. A preview version is refused |
| 3 | A 120 MB cookbook | Arrives whole on a phone-sized browser, checksum matches |
| 4 | New books | A file added to the folder shows up on the next check, with the time measured |
| 5 | Wrong people | No code, a wrong code, a family code, a missing setting and a file outside the folder are all refused |
| 6 | Taking access away | After the folder is unshared, listing and downloads stop. The delay is measured |
| 7 | Interruptions | Lost connection, app closed, pass expired and backend cut off mid-book. It resumes, and never saves a damaged book |
| 8 | Offline | A downloaded book opens after a restart with no connection. A full device gets a clear message |
| 9 | Drive changes | Every row of the table above |
| 10 | Nothing left behind | No Google pass in any answer or log. Nothing written to Blob |
| 11 | Free limits | Measured use, worked out for 28 books on two devices, stays under 25% of every limit |

Dave's part is one time: make a free Google project, paste in a setup script or follow my steps, and share a test folder. Claude does the rest and brings the results to ChatGPT.

## Next: meal prep (was version 3.3)

Cook several Yums in one session, then keep track of what's in the fridge and freezer. The first version tracks **cooked portions**. Ingredients chopped or marinated ahead can come later if Dave wants them.

1. **Pick** the Yums and set portions for each.
2. **Shop** from one combined list, after checking what's already at home.
3. **Prep** from one list for every dish.
4. **Cook** in a suggested order, longest first. Dave can move things around. If a Yum has no time, it says so instead of guessing.
5. **Put away:** how many portions go in the fridge and the freezer.
6. **Eat:** tap Ate one, Freeze one, Thaw one or Toss. Undo works on any of them, from either device.

![Planning a prep session, beside the shopping screen that asks whether there's enough of what's already in the kitchen](D-meal-prep.jpg)

![Putting portions away in the fridge and freezer, beside the list of what's ready to eat with dates and undo](F-meal-prep-portions.jpg)

### Shopping

- The kitchen list knows Dave has onions, not how many. So those foods are asked about: **Enough** or **Buy**. Anything he skips goes on the list.
- Amounts are added together only when they can be: 6 cloves and 4 cloves, or 1 tablespoon and 2 teaspoons. A can and 2 cups are both listed. Today's list only puts amounts side by side.
- Add to list on a single recipe keeps working the way it does now.

### Storage dates

Two dates in the fridge, using both ends of USDA's 3 to 4 days. One in the freezer, and it's about taste. The day it's cooked is day 0, so food cooked Sunday has Wednesday as day 3.

| Food | Eat by | Toss after | Best quality in the freezer | Official range |
| --- | --- | --- | --- | --- |
| Cooked meat or poultry | Day 3 | Day 4 | 2 months | [3 to 4 days, 2 to 6 months](https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts) |
| Soups and stews | Day 3 | Day 4 | 2 months | 3 to 4 days, 2 to 3 months |
| Casseroles with eggs | Day 3 | Day 4 | 2 months | 3 to 4 days, 2 to 3 months |
| Pizza | Day 3 | Day 4 | 1 month | 3 to 4 days, 1 to 2 months |
| Egg, chicken, ham, tuna or pasta salad | Day 3 | Day 4 | Freezer not offered | 3 to 4 days, doesn't freeze well |
| **Rice, or a dish with rice in it** | **Day 1** | **Day 3** | 3 months | See below |
| Anything else | Day 3 | Day 4 | 3 months | [3 to 4 days, 3 to 4 months](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety) |

- **Rice is stricter on purpose.** US guidance treats it like other leftovers, [3 to 4 days](https://extension.usu.edu/answers/articles/how-long-can-cooked-rice-sit-out). Scotland's food agency says to chill it [within an hour if possible, eat it within 24 hours and reheat it only once](https://www.foodstandards.gov.scot/consumers/food-safety/at-home/rice). YumYum uses the stricter date for "Eat by" and suggests freezing the rest that day.
- **One question at put-away:** did it go in within 2 hours (1 hour above 90°F)? If not, YumYum gives no dates and says USDA's advice is to throw it out.
- **Freezer dates say "best quality until", never "safe until".** Food kept at 0°F stays safe.
- **Thawed portions don't start over.** Days already spent in the fridge count, and there's always at least one day left to eat it. USDA allows 3 to 4 days after thawing, so this is stricter. It's my rule, for ChatGPT to check.
- YumYum guesses the kind of food from the recipe, shows its guess, and Dave can change it.
- **Missing source:** that chart has no row for cooked fish or shellfish. It needs an official one before 3.3 is built.

### Two devices at once

I ran this through the sync engine that's live now. If YumYum saved one count per dish, **two taps at the same time would lose one**: four portions, one eaten on each device, and it says three left.

So each device keeps its own log, and the count is worked out from both. In the same test every tap counted, syncing twice changed nothing, and an undo on one device worked alongside a new tap on the other.

- If both devices log the last portion, it shows 0 and asks which is right. It never hides it.
- The logs travel inside the settings that already sync, the way bookmarks do. Backup files keep their format.
- A year of weekly sessions with three Yums adds about 125 KB (estimate). Dave's cloud copy was 197 KB on Dec 23, and the limit is 4 MB.

### Left out of 3.3

Minute-by-minute schedules, calories, amounts in the kitchen list, and ingredients prepped ahead.

## Later

1. **Search inside the cookbooks,** once Google Drive works. Type "enchiladas" and see which books have it, and the page. It would run on the device, over books that are downloaded. Scanned pages wouldn't be covered at first.
2. **Add many links at once.**
3. **Hands-free next step.** Stays off unless Dave changes his mind.

## Operating costs

$0 a month, on the accounts already in use plus one free Google Cloud project.

| Service | Used for | Cost | Limit to watch |
| --- | --- | --- | --- |
| Vercel, data through the backend | Book downloads | $0, Hobby plan | [10 GB a month](https://vercel.com/docs/plans/hobby), shared with sync and Artistry. All 28 books on both devices is about 1.2 GB, one time |
| Vercel, storage | Sync and backup | $0 | About 13 MB of 1 GB. Books never go here |
| Google Drive access | Listing and reading books | $0 on the [standard tier](https://developers.google.com/workspace/drive/api/guides/limits) | Far above what this needs. From April 2027, going over gets slowed down, not billed |
| Google sign-in service | The temporary pass | $0, to be confirmed by the test | Whether it works with no card |
| GitHub, Gemini | Hosting, tests, reading videos | $0 | No change |

**The 10 GB is the one to respect.** Going over a Vercel limit can pause that feature for 30 days, and sync uses the same allowance. So 3.2 gets a monthly cap on book downloads, set after the test shows real numbers.

## Risks

| Risk | How it's handled |
| --- | --- |
| A layout change hides a warning or a feature | The must-stay-in-view table is a test, on every size |
| 3.1 affects saved recipes, photos or sync | Nothing stored changes. The data drill compares every field, both directions |
| The keyboard setting shifts other screens | Every screen with a text box is tested with the keyboard open |
| A stolen Google key | There isn't one to steal |
| Someone else opens the books | One allowed account. Family codes are refused |
| Private book titles reach the public repo or the logs | Tests use made-up books. Titles and file names aren't logged |
| Books use up the free allowance and pause sync | Monthly cap, and the test measures it first |
| A rollback breaks the bookshelf | Existing book storage keeps its version |
| Drive hiccup looks like deleted books | An error or empty list never removes anything |
| Portion counts go wrong between devices | One log per device, tested with both tapping at once |
| Food dates taken as a guarantee | Official ranges, the strict end first, and "when in doubt, throw it out" |
| Artistry breaks | Its files aren't touched and are compared before and after |

## Questions for ChatGPT

1. If Google refuses to work without a card, do you prefer holding 3.2, or a read-only key locked in Vercel's secret settings?
2. Is Dave's sync code enough to identify his account, or do you want a separate sign-in on top of it?
3. Do you agree with the rice dates and the thawing rule?
4. Is 640 px by 500 px the right line for two columns, or would you set it somewhere else?

## Background: how YumYum compares

YumYum matches or beats the paid apps on saving recipes and on cookbooks. All six also have a meal planner. YumYum is skipping that on purpose, because Dave wouldn't use one.

|  | YumYum 3.0 | [Paprika 4](https://www.paprikaapp.com/) | [Samsung Food](https://play.google.com/store/apps/details?id=com.foodient.whisk) | [ReciMe](https://play.google.com/store/apps/details?id=com.recime.app) | [Recipe Keeper](https://recipekeeperonline.com/) | [Pestle](https://apps.apple.com/us/app/pestle-recipe-manager/id1574776971) | [Crouton](https://apps.apple.com/us/app/crouton-recipe-manager/id1461650987) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Runs on Samsung | Yes | Yes | Yes | Yes | Yes | No, Apple only | No, Apple only |
| Cost | $0 | Free to 50 recipes, then [$14.99/yr](https://tapas.cooking/blog/best-recipe-apps-for-android/) | Free core, extras [$59.99/yr](https://www.plantoeat.com/?p=9210) | 5 imports a week free, then [$39.99/yr](https://tapas.cooking/blog/best-recipe-apps-for-android/) | One-time purchase per platform | Free start, then Pro | Free start, then paid upgrade |
| Store rating | Not in a store | 4.9 ([version 3](https://play.google.com/store/apps/details?id=com.hindsightlabs.paprika.android.v3)) | 4.4 | 4.7 | Not checked | 4.7 | 4.8 |
| Saves from TikTok and Instagram | Yes | Paid tier | Websites only | Yes | Yes | Yes | Websites and photos |
| Meal planner | **No** | Yes | Yes | Yes | Yes | Yes, 14 days | Yes, can fill itself |
| Step-by-step cooking | Yes, reads steps aloud | Yes, voice commands | Paid tier | Yes | Through Alexa | Yes, hands-free | Yes, hands-free |
| Your own cookbook files | Opens PDF and EPUB, converts a recipe beside the page | Scans pages, paid tier | Scans photos, paid tier | Scans photos | Scans photos and PDFs | Scans pages | Scans pages |

What their users complain about is useful too:

- **ReciMe:** a December 2026 reviewer says it can't pull a recipe out of the video itself, and calls the yearly price greedy. Another reports repeated "no internet connection" errors.
- **Samsung Food:** reviewers in 2024 and 2025 said saved recipes take too many taps to reach, and that adding to the list ignores what's already in the kitchen.
- **Pestle:** one reviewer wishes for a way to star favorites.

YumYum already covers the video, saved-recipe, kitchen and favorites complaints. For Instagram, the video has to be saved to the phone first.

## Background: strengths and weaknesses

**What YumYum does better**

- Saves from links, videos, screenshots, pasted text and cookbooks, with no weekly limit in the app.
- Cooking mode shows only the ingredients for the step you're on, with one-tap timers and steps read aloud.
- Built-in kitchen help: ingredient swaps, a cookware checklist, safe temperatures, and tips when something goes wrong. Only Paprika lists swaps, and only on Apple devices.
- Works offline, syncs phone and tablet, and backs up to storage you own, at $0.

**Where it's weaker**

- Nothing yet for cooking several meals ahead.
- The recipe page asks for too many choices before it shows the food.
- Sideways on a tablet, a recipe is one narrow column with empty space on both sides.
- Some things have two names: Yums and Recipes, Cook and cooking mode.
- It has a lot of features, and they're all visible at once. The Cook tab alone has 131 things to tap, counting its folded lists.

## Background: design review

I ran the released 3.0.0.10 build with 12 sample recipes and looked at 11 screens on a phone and a tablet, upright and sideways, plus light mode on the phone. Dave's own collection may show things the samples don't.

| Question | Answer | Why |
| --- | --- | --- |
| Modern and professional? | Yes | The dark cookbook look, serif headings and big food photos work well together |
| Comparable to premium apps? | Mostly | Home, Discover and cooking mode are. The recipe page and tablet layout aren't yet |
| Cheap or outdated? | No | The phone's button bar turning bright orange under the dark app is the one cheap-looking spot |
| Cluttered? | In three places | Top of the recipe page, the Cook tab, and the Books page with three orange Add buttons |
| Consistent? | Mostly | Same colors and buttons throughout. The wording is what drifts |
| Easy on a phone? | Yes, upright | Sideways, a recipe shows only the photo, not even its name |
| Easy on a tablet? | Upright yes, sideways no | Sideways shows no ingredients without scrolling |

### Every feature, one line each

| Area | Verdict | What I'd do |
| --- | --- | --- |
| Home | Improve | Show more recipes per screen. It repeats much of the Recipes tab |
| Collections | Improve | Use a different photo per tile. In the sample, one carnitas photo covered three tiles |
| Search and filters | Fix | In light mode, empty favorite hearts are white on white here and on Recipes |
| Importing and social sharing | Keep | On paper, ahead of most of the paid apps |
| Screenshot to recipe | Keep |  |
| Recipe Inbox | Keep |  |
| Cookbook library | Improve | OneDrive sits at the top but doesn't work yet. Google Drive belongs there |
| PDF and EPUB reader | Keep | Nobody else in this comparison has one |
| Cookbook conversion | Keep | Doubtful lines get flagged. The known split-recipe case is next in the parser |
| Cooking mode | Keep | The best screen in the app. The prep list missed "cut into chunks" and "quartered" |
| Scaling | Improve | Fold Scale and Serves into one control |
| Weight and measurements | Keep | Fold the switch into one button |
| Shopping list | Fix | Foods starting with "Mexican" are read as cheese. In a test, Mexican Coke, rice, chorizo and three others became one item named "Mexican" under Dairy. 2.9.3 had this too |
| Discover | Keep | Drop the "checked Dec 29" text from each card |
| Holidays and seasons | Keep |  |
| Techniques and troubleshooting | Improve | The same tip shows twice on one recipe |
| Printing | Keep |  |
| Offline | Keep |  |
| Backup and sync | Keep | 68 recipes synced after the release |

"Keep" on importing, printing, offline and sync rests on bot run 28 and regression run 13. I didn't retest those for this review.

## Sources

Product pages were checked Dec 29, 2026, and are the companies' own claims. I didn't install the other apps. Google, Vercel, Chrome and food safety pages were checked Dec 31, 2026.

- Vercel: [connecting to Google without a key](https://vercel.com/docs/oidc/gcp), [function limits](https://vercel.com/docs/functions/limitations), [free plan limits](https://vercel.com/docs/plans/hobby)
- Google: [setup for outside services](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-providers), [temporary passes](https://docs.cloud.google.com/iam/docs/reference/credentials/rest/v1/projects.serviceAccounts/generateAccessToken), [IAM pricing](https://cloud.google.com/iam/pricing), [Drive file details](https://developers.google.com/workspace/drive/api/reference/rest/v3/files), [partial downloads](https://developers.google.com/workspace/drive/api/guides/manage-downloads), [Drive limits and pricing](https://developers.google.com/workspace/drive/api/guides/limits)
- Chrome: [how the keyboard resizes a page](https://developer.chrome.com/blog/viewport-resize-behavior)
- Food safety: [FoodSafety.gov cold storage chart](https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts), [USDA leftovers](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety), [Utah State University Extension on rice](https://extension.usu.edu/answers/articles/how-long-can-cooked-rice-sit-out), [Food Standards Scotland on rice](https://www.foodstandards.gov.scot/consumers/food-safety/at-home/rice)
- Paprika: [official site](https://www.paprikaapp.com/), [Google Play listing for version 3](https://play.google.com/store/apps/details?id=com.hindsightlabs.paprika.android.v3)
- Samsung Food: [Google Play](https://play.google.com/store/apps/details?id=com.foodient.whisk), [Plan to Eat's review](https://www.plantoeat.com/?p=9210), written by a competitor
- ReciMe: [Google Play](https://play.google.com/store/apps/details?id=com.recime.app)
- Recipe Keeper: [official site](https://recipekeeperonline.com/)
- Pestle: [App Store](https://apps.apple.com/us/app/pestle-recipe-manager/id1574776971)
- Crouton: [App Store](https://apps.apple.com/us/app/crouton-recipe-manager/id1461650987)
- Prices and limits: [Tapas' Android comparison](https://tapas.cooking/blog/best-recipe-apps-for-android/), also written by a competitor
