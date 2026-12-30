# YumYum app review and next-version proposal

Dec 29, 2026, updated 10:30 PM with Dave's decisions. Written by Claude for Dave and ChatGPT. **Draft for review. No build is approved yet.**

## Bottom line

**YumYum 3.0 looks like a paid app and doesn't need another redesign.** It needs a tighter recipe page, a real tablet layout, two bug fixes, the Google Drive book link and a meal prep feature.

- **Best thing about it:** saving from social media and your own cookbooks. None of the six apps I compared opens your PDF and EPUB cookbooks and converts a recipe with the page beside it.
- **Biggest design problem:** on a phone, a recipe opens to controls. Not one full ingredient shows until you scroll. Pestle and Crouton put ingredients right under the title.
- **Biggest opportunity:** meal prep. The six apps focus on planning which day to eat what. Dave wants help cooking in batches instead.
- **Cost of everything proposed here:** $0.

Nothing in this proposal has been built. Each release needs Dave's approval after ChatGPT's review.

## How YumYum compares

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

## Strengths and weaknesses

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

## Design review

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

## Recommended features

### Essential

**1. Google Drive cookbook link.** Link one Drive folder once. New books show up on the shelf by themselves on both devices, and a book downloads when it's opened.

- Dave's Cookbooks folder has 28 PDF and EPUB files, about 600 MB. The largest is 115 MB.
- Recommended setup: a free Google "service account", a helper login that can only read the one folder shared with it. Its key stays in Vercel's secret settings, never in the app or the public repo.
- Why not a normal Google sign-in: Google [ends sign-ins after 7 days](https://developers.google.com/identity/protocols/oauth2) for unpublished test apps, and the read-only permission [covers the whole Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).
- **Not proven yet.** [One guide](https://docs.n8n.io/integrations/builtin/credentials/google/service-account) says newer service accounts can't reach personal Drives. [Another](https://mastra.ai/integrations/file-storage/google-drive.md) says reading a shared folder works. A small test settles it before anything is built.

**2. Meal prep.** Pick a few Yums to cook in one session. YumYum handles the shopping, the prep order and what's ready to eat afterward.

- Set the portions for each dish. One shopping list covers the whole session and skips what's already in the kitchen.
- One prep list covers every dish, so the garlic gets minced once. The longest cook goes first.
- Afterward, enter how many portions went in the fridge and freezer, then tap Ate one as you use them.
- Dates follow [USDA's leftover rules](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety): 3 to 4 days in the fridge, 3 to 4 months in the freezer, and reheat to 165°F.
- This would set YumYum apart. [One review](https://www.plantoeat.com/?p=9210) says Samsung Food can't track leftovers, frozen meals or batch cooking. Two apps built for it, [Batch Cooking](https://apps.apple.com/app/id6817080370) and [PrepFlow](https://apps.apple.com/us/app/-/id6760470318), are iPhone only.
- Left out of the first version: a minute-by-minute schedule for cooking several dishes at once.

### Optional

- **Search inside your cookbooks.** Type "enchiladas" and see which of your books has it, and the page. [CookShelf](https://apps.apple.com/app/id6743496454) does this from its own index of 15,000 titles, and one reviewer found none of their Taste of Home books in it. YumYum would read the actual files, so scanned pages without text wouldn't be covered at first.
- **Add many links at once.** Paste a list and let the Inbox work through it.
- **Hands-free next step.** Paprika, Pestle and Crouton have it. Dave chose read-aloud without voice commands on Dec 24, so this stays off unless he changes his mind.

### Not worth it

- **A weekly meal planner.** All six apps have one, but Dave wouldn't use it.

* **Pantry amounts and expiration dates.** Too much typing to keep up. The kitchen list already covers the useful part.
* **AI weekly menus, recipe communities and grocery delivery.** They're built to sell subscriptions, and YumYum doesn't need them.
* **Calorie calculating.** YumYum already shows a recipe's own numbers when the site gives them.

## Interface improvements and mockups

The current look stays. These pictures are the real app with the layout changed, using sample recipes and made-up book titles.

### Recipe page on a phone: ingredients first

A shorter photo, and Scale, Serves and Units folded into two buttons. Six ingredients fit on the first screen, up from zero. Every control is still there, one tap away.

![Recipe page on a phone today, where controls fill the first screen, beside the proposed page, where six ingredients show](A-recipe-phone.jpg)

### Recipe page on a tablet, sideways: two columns

Ingredients stay on the left while directions scroll on the right. Cookware, tips and notes become tabs.

![Recipe page on a tablet held sideways: one narrow column today, two columns proposed](B-recipe-tablet.jpg)

### The Yums tab, and Books linked to Google Drive

Google Drive takes OneDrive's place at the top of Books. **Yums** becomes the one name for saved recipes: the tab, the headings, the search boxes, and Home's "Your cookbook" title. "Recipe" stays for something you haven't saved yet, as in Discover.

![The Yums tab with its new name, beside the Books page with Google Drive linked and new books marked](C-yums-books.jpg)

### Meal prep, in the Cook tab

The Cook tab gets two halves: What can I make? and Meal prep. That also clears up what the tab is for, without adding a sixth button to the bottom bar.

![Planning a prep session with portions and what to do first, beside a list of portions left in the fridge and freezer](D-meal-prep.jpg)

### Smaller clean-ups

- Match the phone's button bar to the dark app.
- Turn the tablet's side menu on when it's held upright too. The cutoff is just above the 753-pixel width I tested.
- Show each tip once per recipe, and add "cut into chunks" and "quartered" to the prep list.

## Priorities

Size is relative. For scale, the 2.9 release, a large one, went from branch to production in under a day with ChatGPT's reviews. 3.0 took about three days.

| Order | Item | Usefulness | Complexity | Size | Type |
| --- | --- | --- | --- | --- | --- |
| 1 | Shopping list "Mexican" bug and invisible hearts in light mode | High | Low | Small | Essential |
| 2 | Recipe page, ingredients first | High | Low | Small | Essential |
| 3 | Two-column recipe on tablets | High | Medium | Medium | Essential |
| 4 | Google Drive cookbook link | High | Medium | Medium | Essential |
| 5 | Meal prep | High | Medium | Large | Essential |
| 6 | Orange bar, repeated tips, prep list, wording | Medium | Low | Small | Essential |
| 7 | Search inside cookbooks | High for this collection | High | Large | Optional |
| 8 | Add many links at once | Low to medium | Low | Small | Optional |
| 9 | Hands-free next step | Medium | Medium | Medium | Optional |

## Operating costs

Everything proposed runs at $0 a month on the accounts already in use, plus one free Google Cloud project.

| Service | Used for | Cost | Limit to watch |
| --- | --- | --- | --- |
| Google Drive access | Listing and downloading books | $0 on the [Standard tier](https://developers.google.com/workspace/drive/api/guides/limits) | Very high limits. From April 2027, projects past them are slowed down unless they sign up to pay |
| Vercel | Backend, sync and backup | $0, Hobby plan | Recipe storage is at 13 MB of 1 GB. Books must never be stored there |
| GitHub | App hosting and the QA bot | $0 | None expected |
| Gemini | Reading videos and screenshots | $0, free tier | No change from today |

The Google project should be created without a payment card attached, so it can't be billed.

## Risks to what already works

| Risk | How it's handled |
| --- | --- |
| The Google key leaks | It lives only in Vercel's secret settings, reads one folder and can't change anything. Dave can cut it off by unsharing the folder |
| Someone else sees the books | The folder link answers only to Dave's own sync code, not to other family members' codes |
| Private book titles end up in the public repo | Tests use made-up books only, same as now |
| 600 MB fills the phone | Nothing downloads until a book is opened or kept offline |
| A book is deleted or renamed in Drive | The shelf says so and keeps bookmarks and converted recipes. It never deletes a downloaded copy by itself |
| Meal prep upsets sync | Each batch of portions syncs as its own item, so "Ate one" on two devices counts twice, not once. Tested against 3.0.0.10 on the other device before release |
| Layout changes hide a feature | The bot checks that every current recipe control still works on every phone and tablet size |
| Artistry breaks | The new backend piece is a separate file. Artistry's files and backup path stay untouched and get checked after release |

## Implementation phases

1. **3.1, polish:** both bug fixes, the ingredients-first recipe page, the two-column tablet layout, Yums as the one name, and the small clean-ups. Nothing stored changes, so it's the safest place to start.
2. **3.2, Google Drive books:** starts with the connection test, which can run while 3.1 is in review. If the test fails, we stop and choose another route before building. The OneDrive button comes out in this release, when Google Drive goes in.
3. **3.3, meal prep:** prep sessions, one shopping and prep list, and portions left in the fridge and freezer. It needs 3.1's shopping list and prep list fixes first.
4. **Later, if wanted:** search inside cookbooks, then adding many links at once.

Every phase follows the same path: ChatGPT reviews the plan, Claude builds on a separate branch, the QA bot and regression tests run, ChatGPT reviews the result, and Dave decides on the release. Production stays on 3.0.0.10 until then. Dave's own testing stays at a few phone and tablet checks per release.

## Decisions and questions

**Decided by Dave, Dec 29**

- Meal prep instead of a meal planner.
- Google Drive replaces the OneDrive button.
- Yums is the word everywhere.

**Still open for Dave**

- Approve the 3.1 build, after ChatGPT's review.
- The order: polish, Google Drive, then meal prep. It stands unless he wants meal prep sooner.

**For ChatGPT**

1. Is the one-folder service account the right choice, or is there a safer free way that doesn't ask Dave to sign in every week?
2. Should books download straight from Google with a short-lived pass, or go through the YumYum backend? A pass for the phone would open the whole shared folder until it expires.
3. What should happen on the shelf when a book is moved, renamed, replaced or deleted in Drive?
4. How should the same book in PDF and EPUB, or in two folders, show up once?
5. Does ingredients-first hide anything that should stay in view, especially the "as written" warnings?
6. What would you cut from the first version of meal prep? And should some foods, like rice, eggs or seafood, get shorter dates than USDA's general 3 to 4 days?

## Sources

Checked Dec 29, 2026. Feature lists come mostly from each company's own page, so they're claims, not tests. I didn't install the other apps.

- Paprika: [official site](https://www.paprikaapp.com/), [Google Play listing for version 3](https://play.google.com/store/apps/details?id=com.hindsightlabs.paprika.android.v3)
- Samsung Food: [Google Play](https://play.google.com/store/apps/details?id=com.foodient.whisk), [Plan to Eat's review](https://www.plantoeat.com/?p=9210), written by a competitor
- ReciMe: [Google Play](https://play.google.com/store/apps/details?id=com.recime.app)
- Recipe Keeper: [official site](https://recipekeeperonline.com/)
- Pestle: [App Store](https://apps.apple.com/us/app/pestle-recipe-manager/id1574776971)
- Crouton: [App Store](https://apps.apple.com/us/app/crouton-recipe-manager/id1461650987)
- Prices and limits: [Tapas' Android comparison](https://tapas.cooking/blog/best-recipe-apps-for-android/), also written by a competitor
- Google: [sign-in rules](https://developers.google.com/identity/protocols/oauth2), [Drive permissions](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [Drive limits and pricing](https://developers.google.com/workspace/drive/api/guides/limits)
- Food storage: [USDA, Leftovers and Food Safety](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety)
