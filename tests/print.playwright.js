// One recipe on paper (lib/print.js) in Chromium's print engine: page counts on Letter and A4, nothing cut between
// pages, and sample PDFs and pictures for Dave's design sign-off. The sample recipes are written for this test.
// Not in the quick list (needs Playwright's Chromium; about 20 seconds):
//     node tests/print.playwright.js [output folder]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const P = require('../lib/print.js');
const OUT = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-print-'));
fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const at = new Date(2026, 11, 23, 19, 30);

// a plain stand-in for a recipe photo: warm background and a bowl (no real photo is used in tests)
function placeholderPng() {
  const W = 360, H = 360, row = Buffer.alloc(1 + W * 3), rows = [];
  for (let y = 0; y < H; y++) {
    row[0] = 0;
    for (let x = 0; x < W; x++) {
      const dx = x - 180, dy = y - 205, inBowl = dy > 0 && dx * dx + dy * dy * 2.2 < 130 * 130, rim = Math.abs(dy) < 6 && Math.abs(dx) < 140;
      const steam = y > 70 && y < 150 && [130, 180, 230].some(cx => Math.abs(x - cx - 10 * Math.sin(y / 12)) < 5);
      const c = inBowl || rim ? [250, 246, 238] : steam ? [255, 236, 214] : [224 - y / 8, 110 + x / 12, 60 + y / 10];
      row[1 + x * 3] = c[0]; row[2 + x * 3] = c[1]; row[3 + x * 3] = c[2];
    }
    rows.push(Buffer.from(row));
  }
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
  return 'data:image/png;base64,' + png.toString('base64');
}

const SAMPLES = [
  { file: 'typical-website', opts: { source: 'Example Kitchen', photo: placeholderPng(), temps: [{ name: 'Chicken', temp: '165°F' }], gear: ['9x13 baking dish', 'Medium saucepan', 'Large bowl'] }, maxPages: 1,
    r: { title: 'Weeknight Chicken Enchiladas', url: 'https://www.example.com/recipes/weeknight-chicken-enchiladas/', time: 45, prepTime: 15, cookTime: 30, servings: 6, cuisine: 'Mexican',
      ingredients: ['## Sauce', '2 tbsp olive oil', '1 small onion, diced', '2 cloves garlic, minced', '2 cups red enchilada sauce', '1 tsp ground cumin', '## Filling and topping', '3 cups cooked chicken, shredded', '4 oz cream cheese, softened', '1 1/2 cups shredded Monterey Jack, divided', '8 flour tortillas (8 inch)', '2 green onions, sliced', 'Sour cream, to serve'],
      steps: ['Heat the oven to 375°F. Lightly oil a 9x13 baking dish.', 'Warm the oil in a medium saucepan over medium heat. Cook the onion 4 minutes, until soft, then add the garlic for 30 seconds.', 'Stir in the enchilada sauce and cumin and simmer 5 minutes.', 'In a large bowl, mix the chicken, cream cheese, 1 cup of the cheese and 1/2 cup of the sauce.', 'Spread 1/2 cup sauce in the dish. Fill each tortilla with the chicken mix, roll it up and set it seam side down.', 'Pour the rest of the sauce over the top and sprinkle with the rest of the cheese.', 'Bake 20 to 25 minutes, until bubbling. Top with green onions and serve with sour cream.'],
      srcNotes: ['Make ahead: assemble, cover and refrigerate up to 1 day; add 10 minutes to the baking time.', 'Corn tortillas work too; warm them first so they don\'t crack.'],
      notes: 'Kids liked it with mild sauce. Doubled the cheese last time.', nutrition: [{ label: 'Calories', value: '410' }, { label: 'Protein', value: '28 g' }, { label: 'Carbs', value: '31 g' }] } },
  { file: 'social-video', opts: { source: '@grandmascooking on TikTok', gear: ['Dutch oven', 'Medium bowl'] }, maxPages: 1,
    r: { title: 'Easy Chicken and Dumplings', url: 'https://www.tiktok.com/@grandmascooking/video/7400000000000000000', time: 60, servings: 6, cuisine: 'Southern',
      ingredients: ['## Soup', '4 tbsp butter', '1 onion, chopped', '3 carrots, sliced', '3 celery stalks, sliced', '1/3 cup flour', '8 cups chicken broth', '3 cups cooked chicken', '## Dumplings', '2 cups flour', '1 tbsp baking powder', '1 tsp salt', '3/4 cup milk', '4 tbsp melted butter'],
      steps: ['Melt the butter in a Dutch oven and cook the onion, carrots and celery 6 to 8 minutes.', 'Sprinkle in the flour, stir 1 minute, then slowly whisk in the broth. Bring to a simmer.', 'Add the chicken and season with salt and pepper.', 'For the dumplings, stir the flour, baking powder and salt in a bowl, then add the milk and melted butter until just mixed.', 'Drop spoonfuls of dough onto the simmering soup, cover and cook 15 minutes without lifting the lid.', 'Check that the dumplings are cooked through in the middle and serve.'],
      notes: '' } },
  { file: 'long-recipe', opts: { source: 'Example Kitchen', temps: [{ name: 'Turkey (thickest part of thigh and breast)', temp: '165°F' }], gear: ['Roasting pan with rack', 'Food thermometer', 'Medium saucepan', 'Whisk'] }, maxPages: 2,
    r: { title: 'Holiday Roast Turkey with Herb Butter and Pan Gravy', url: 'https://www.example.com/recipes/holiday-roast-turkey-with-herb-butter-and-pan-gravy/', time: 270, prepTime: 30, cookTime: 240, servings: 12, cuisine: 'American',
      description: 'A whole turkey roasted with herb butter under the skin, with gravy from the pan drippings.',
      ingredients: ['## Turkey', '1 whole turkey (12 to 14 lb), thawed, giblets removed', '1 onion, quartered', '1 lemon, halved', '1 head garlic, halved crosswise', '4 sprigs fresh thyme', '2 sprigs fresh rosemary', '1 tsp kosher salt', '1/2 tsp black pepper', '2 cups chicken broth, for the pan', '## Herb butter', '1 cup (2 sticks) unsalted butter, softened', '2 tbsp chopped fresh sage', '1 tbsp chopped fresh thyme', '1 tbsp chopped fresh rosemary', '2 cloves garlic, grated', '1 tsp lemon zest', '1 tsp kosher salt', '## Gravy', 'Pan drippings', '1/4 cup flour', '3 cups turkey or chicken broth', '1 tbsp butter', 'Salt and pepper, to taste', '1 tsp soy sauce, optional', '1 tbsp chopped parsley'],
      steps: ['Take the turkey out of the refrigerator 1 hour before roasting. Heat the oven to 325°F with a rack in the lowest position.', 'Mix the softened butter with the sage, thyme, rosemary, garlic, lemon zest and salt.', 'Pat the turkey dry inside and out. Loosen the skin over the breast and thighs with your fingers.', 'Spread half the herb butter under the skin and rub the rest over the outside.', 'Put the onion, lemon, garlic and herb sprigs in the cavity. Tuck the wing tips under and tie the legs loosely.', 'Set the turkey on the rack in the roasting pan and pour the broth into the pan.', 'Roast about 3 to 3 1/2 hours, basting every 45 minutes. Cover the breast loosely with foil if it browns too fast.', 'Check with a food thermometer in the thickest part of the thigh and breast, not touching bone.', 'Move the turkey to a board, cover loosely with foil and rest 30 minutes before carving.', '## Gravy', 'Pour the drippings into a measuring cup and let the fat rise. Spoon 1/4 cup of the fat into a saucepan.', 'Whisk the flour into the fat over medium heat and cook 2 minutes, until golden.', 'Slowly whisk in the broth and 1 cup of the drippings without the fat. Simmer 5 to 8 minutes, until thick.', 'Stir in the butter and soy sauce, season, and finish with parsley.'],
      srcNotes: ['Thaw a frozen turkey in the refrigerator, allowing about 24 hours for every 4 to 5 pounds.', 'Leftovers: refrigerate within 2 hours and use within 3 to 4 days.'],
      notes: 'Started at 11 for a 4 pm dinner. Needed the extra 30 minutes.' } },
];

const pages = buf => { const m = buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g); return m ? m.length : 0; };

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 816, height: 1056 } });
  for (const s of SAMPLES) {
    await page.setContent(P.doc(s.r, Object.assign({ printedAt: at }, s.opts)), { waitUntil: 'load' });
    for (const fmt of ['Letter', 'A4']) {
      const pdf = await page.pdf({ format: fmt, preferCSSPageSize: true, printBackground: false });
      const n = pages(pdf);
      fs.writeFileSync(path.join(OUT, s.file + '-' + fmt + '.pdf'), pdf);
      ok(n >= 1 && n <= s.maxPages, s.file + ' on ' + fmt + ': ' + n + ' page(s), at most ' + s.maxPages);
      if (n > 1) {
        // a second page says what it belongs to; the first page doesn't repeat it above the title
        const f = path.join(OUT, s.file + '-' + fmt + '.pdf'), txt = p => require('child_process').execFileSync('pdftotext', ['-f', p, '-l', p, f, '-']).toString();
        ok(/\(continued\)/.test(txt(2)) && /Holiday Roast Turkey/.test(txt(2).split('(continued)')[0]) && !/\(continued\)/.test(txt(1)), s.file + ' on ' + fmt + ': page 2 starts with the recipe name (continued), page 1 doesn\'t');
      }
    }
    // nothing cut between pages: every step and ingredient stays whole (checked on Letter with the print layout)
    await page.emulateMedia({ media: 'print' });
    const lay = await page.evaluate(() => ({ cls: document.getElementById('yprint').className, steps: document.querySelectorAll('.yp-steps li').length, ing: document.querySelectorAll('.yp-ing li').length,
      over: Array.from(document.querySelectorAll('#yprint *')).some(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') }));
    ok(lay.steps === s.r.steps.filter(x => !/^## /.test(x)).length && lay.ing === s.r.ingredients.filter(x => !/^## /.test(x)).length, s.file + ': every step and ingredient printed');
    ok(!lay.over, s.file + ': nothing cut off sideways');
    ok(lay.cls.includes(s.file === 'long-recipe' ? 'yp-stack' : 'yp-side'), s.file + ': ' + (s.file === 'long-recipe' ? 'long list across the page' : 'ingredients beside the steps'));
    await page.screenshot({ path: path.join(OUT, s.file + '.png'), fullPage: true });
    await page.emulateMedia({ media: 'screen' });
  }
  // inside the app: the recipe prints alone, the app's screens are hidden
  await page.setContent('<style>' + P.css() + '</style><div id="app"><h1>APP SCREEN</h1></div><nav class="tabbar">TABS</nav>' + P.markup(SAMPLES[1].r, { printedAt: at }), { waitUntil: 'load' });
  const onScreen = await page.evaluate(() => ({ app: getComputedStyle(document.getElementById('app')).display, rec: getComputedStyle(document.getElementById('yprint')).display }));
  await page.emulateMedia({ media: 'print' });
  const inPrint = await page.evaluate(() => ({ app: getComputedStyle(document.getElementById('app')).display, nav: getComputedStyle(document.querySelector('.tabbar')).display, rec: getComputedStyle(document.getElementById('yprint')).display }));
  ok(onScreen.rec === 'none' && onScreen.app !== 'none', 'in the app: the print copy is hidden on screen');
  ok(inPrint.rec === 'block' && inPrint.app === 'none' && inPrint.nav === 'none', 'in the app: printing shows only the recipe');
  await b.close();
  console.log('output: ' + OUT);
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
