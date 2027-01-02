# Plan: Yums whose picture isn't the dish

**Status: a proposal. Not approved, nothing built.** It needs Dave's and ChatGPT's approval first. Jan 1, 2027.

## What Dave wants
- A Yum with a good picture of the finished recipe keeps it. Nothing touches those.
- A Yum with no picture gets a food picture. **3.2 does this.**
- A Yum whose picture is something random (the cook's face, an empty pan) gets a food picture too. **3.2 doesn't do this by itself.** It sees that a picture is there, not what is on it.

## What works today, by hand (3.2.0.3)
Edit, Remove photo, save. The food picture takes its place on both devices, and no other photo is looked for. The old picture is gone after that. Tested in `tests/food-pictures.playwright.js`.

## Recommended: Gemini looks at the picture once
Telling a dish from a face needs something that can look at it. Nothing on the phone can do that well, and Gemini's free tier, already in YumYum, can.

1. **Off until Dave turns it on,** as a second switch next to the one for stock photos: "Replace pictures that don't show the dish". It says what is sent before it's on.
2. **What is sent:** the Yum's name and a small copy of its picture, about 256 px. Only for Yums saved from a link, never for recipes from books or typed in. About 65 pictures once, then only new ones.
3. **The question:** does this picture clearly show the finished food? Only a clear no counts. Unsure means the picture stays.
4. **Only what is shown changes.** The Yum's own picture stays saved, synced and backed up. Cards and the recipe page show the food picture, marked Stock photo.
5. **Undo:** "Use the original picture" in the recipe's menu. That answer is kept on both devices and Gemini isn't asked again.

**Size:** one small request in `api/video.js`, one function in the app, one switch, one menu line. No change to sync, backups, the database or approved screens. $0.

## Limits
- YumYum can't tell, for Yums saved before 3.2, whether a picture came from the link or was added by hand. So a photo Dave added to a linked Yum would be sent and judged too. Point 4 keeps it safe, and point 5 brings it back.
- Gemini can be wrong. That's why it only changes what is shown.
- The collection has 16 pictures. A burrito gets the tacos, and fried potatoes get the salad. Sets 2 and 3 matter more once this is on.
- It picks from the collection. It doesn't make a new image for each recipe, as agreed for Enhancement 1.

## When
Recommended as its own small update after 3.2, so 3.2's tested build isn't reopened.

## Questions
1. Dave: is it OK to send small copies of those pictures to Google, with the switch off at first?
2. ChatGPT: do you approve this plan, and a separate release after 3.2?
