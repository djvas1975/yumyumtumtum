# Enhancement 1: recipe pictures and AI thumbnails (YumYum 3.2)

**Approved by Dave and ChatGPT, Jan 1, 2027, 3:17 PM PT.** Implementation is approved. **Merging and releasing need Dave's separate OK.**

- **Status: built as 3.2.0.1, reviewed, corrected as 3.2.0.2 and 3.2.0.3, ready to be checked again** (`qa/HANDOFF.md`).
- Starts from the live 3.1.1.4 (`main`, `3eb17f0`).
- Branch **`yumyum-3.2`**, `APP_VER` 3.2.0.N.
- Dave's words: one focused release candidate "without unnecessary development or testing cycles". If something gets disproportionately complicated, "report the limitation and recommend the simplest alternative before expanding the scope."

## 1. Approved scope
**Cookbooks and magazines:** better picture extraction from PDF, EPUB and scanned pages; the right picture for each converted recipe, also with several recipes on a page; a simple pick-or-crop when it isn't certain; image quality good enough for cookbook-style printing later.

**Automatic thumbnails, in this order:**
1. a picture the person added
2. the original cookbook or magazine picture
3. the recipe website's, social post's or video's own picture
4. a food photo from our own reusable collection, chosen by Gemini where practical, with local matching as the fallback

**Existing Yums:** pictures are found for Yums without one. An existing photo is never overwritten. Fallback pictures don't rewrite saved recipes. Real photos sync and back up as they do now.

**Limits:** $0; reuse the code and photo storage there is; no unnecessary database or backend changes; approved interface and functions kept; no change to Artistry, Google Drive, branding, printables or meal prep. No paid APIs, and no new image generated per recipe.

## 2. How it will work
### Book pictures (new `lib/pictures.js`, `YPic`: plain rules, no screen, tested on their own)
| Kind | Today (3.1.1.4) | 3.2 |
| --- | --- | --- |
| PDF | the biggest picture on the page, only when there's one recipe | every picture's place on the page (cut-off edges respected, photos stored in strips joined), then matched to recipes |
| EPUB, Word, web page, Kindle | the biggest picture of the open chapter, only with one recipe | every picture in reading order, matched to the recipe it sits with |
| Scanned page, photo of a page | nothing | photo areas found on the page itself, on the phone |
| Page read by Gemini | cut from the small picture that was sent | the same place, cut from the full-size page |
| Full-page photo facing the recipe | ignored | used when it can only belong to that recipe, or when it names the dish |

- **Matching:** by distance to the recipe's own name and text, sharing a column, and one picture per recipe. A picture is added by itself only when no other recipe could reasonably own it. Otherwise nothing is added and the form asks.
- **The form** (Convert only): a Picture block with the pictures found on those pages, "None of these", and "Crop it from the page": drag a box, like Part of this page does today.
- **Quality:** cut at the picture's own resolution, up to 2000 px on the long side (1400 today, re-compressed twice). That prints about 6.5 inches wide at 300 dpi. Where it came from (page and box) is kept in the recipe's existing `book` field, so a later print feature can go back to the book.
- **Book Yums saved without a picture:** when the book is on that device, its picture is looked for once, when the Yum is opened, and added only if it's certain.

### Website, social and video pictures for existing Yums
For a Yum with a link and no picture, the existing reader is asked again in the background: one at a time, only while YumYum is open and online, a few per opening, and a link that has none isn't asked again for two weeks. Only the picture is used; nothing else in the recipe changes. It's checked again right before saving, so a photo added meanwhile wins. A photo still coming down from sync counts as a photo.

### The food collection
- Files: `vendor/r2/food/`, two sizes each. That folder is already kept for offline use by the service worker, so it needs no change.
- **Nothing is written to the recipe.** Which picture to show is worked out when it's shown. Sync, backups and a rollback never see it.
- Local matching reads the dish from the name ("Chicken Tortilla Soup" is a soup, "Tacos with Salsa" are tacos), then the main food, then the category.
- Gemini picks from the collection for Yums with no picture, up to 30 in one request, and the answer is remembered on that device. The local match shows right away and stays when Gemini is off, busy or offline. It's a small addition to the existing `api/video.js`; there's no new service or key. It sends names and a few ingredients to Google, so it's **a switch in Me that starts off**, next to the one for shares.
- The recipe page marks these as **Stock photo**. They never print as if they were the dish.
- Missing files never break anything: the next best picture is used, then today's drawing.

## 3. Pictures needed from ChatGPT
`qa/3.2/FOOD-PICTURES.md` has the list, size, format and names. YumYum works before they arrive (drawings, as now) and with only part of them.

## 4. Not changing
Sync engine, backup service, database, photo storage, printing, Artistry, service worker, and the layout of every approved screen. New on screen: the Picture block when converting, the small Stock photo label, and one switch in Me.

## 5. Tests
- New offline suite for the rules: matching, page areas, dish names.
- New browser suite with made-up books: PDF with several recipes and pictures, facing photo, scan, EPUB with pictures before or after each name, uncertain cases, crop, print size.
- Existing photos kept in every path; two devices; backup and restore; rollback to 3.1.1.4 and forward again.
- Then the existing bot, regression suites, layout pass and data drill once on the candidate.

## 6. Known limits, accepted up front
- Scanned pages: a photo that fades into a white page may be found a little small. Crop fixes it.
- Two recipes sharing one picture, or a picture exactly between them: the form asks.
- Instagram posts only shown to signed-in people still have no picture to fetch.
