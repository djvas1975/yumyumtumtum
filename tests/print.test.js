// Offline tests for lib/print.js (Batch 2: one recipe on paper). The page itself is checked in
// tests/print.playwright.js (PDF page counts and pictures).
//     node tests/print.test.js
const P = require('../lib/print.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const has = (s, x) => s.indexOf(x) >= 0;
const at = new Date(2026, 11, 23, 19, 30);

const base = {
  title: 'Weeknight Chicken Enchiladas', source: 'example.com', url: 'https://www.example.com/recipes/chicken-enchiladas/?utm_source=x#card',
  time: 45, prepTime: 15, cookTime: 30, servings: 6, cuisine: 'Mexican',
  ingredients: ['## For the sauce', '2 cups red enchilada sauce', '1 tsp cumin', '## Filling', '3 cups shredded chicken', '1 1/2 cups shredded cheese', '8 flour tortillas'],
  steps: ['Heat the oven to 375°F.', '## Assemble', 'Mix the chicken with half the sauce.', 'Roll and bake 20 minutes.'],
  srcNotes: ['Make ahead: up to a day.'], equipment: ['9x13 pan'], notes: 'Kids liked it <b>mild</b> & "cheesy".\nUse corn tortillas next time.',
  nutrition: [{ label: 'Calories', value: '410' }, { label: 'Protein', value: '28 g' }],
};

// 1. what goes on the page
let h = P.markup(base, { printedAt: at, source: 'Example Kitchen', temps: [{ name: 'Chicken', temp: '165°F' }] });
ok(has(h, '<h1>Weeknight Chicken Enchiladas</h1>'), 'title is the page heading');
ok(has(h, 'Example Kitchen'), 'the source label the app passes is shown');
ok(has(h, 'example.com/recipes/chicken-enchiladas') && !has(h, 'utm_source') && !has(h, 'www.'), 'short link: no www, no tracking, no #part');
ok(has(h, '<dt>Total</dt><dd>45 min</dd>') && has(h, '<dt>Prep</dt><dd>15 min</dd>') && has(h, '<dt>Cook</dt><dd>30 min</dd>'), 'total, prep and cook times');
ok(has(h, '<dt>Serves</dt><dd>6</dd>'), 'servings');
{ const P2 = require('../lib/print.js'), f = P2.html && (y => P2.html({title:'T', ingredients:['1 egg'], steps:['Cook it.'], servings:6, yieldText:y}, {})); if (f) { const a = f('Serves 6 to 8'), b = f('24 cookies'); ok(has(a, '<dd>6 to 8</dd>') && !/Serves Serves|Makes/.test(a), 'a range of servings is printed once, as written'); ok(has(b, '<dt>Makes</dt><dd>24 cookies</dd>'), 'a yield says Makes'); } }
ok(has(h, '<h4 class="yp-sub">For the sauce</h4>') && has(h, '<h4 class="yp-sub">Filling</h4>'), 'ingredient group headings, without the ## marker');
ok(!has(h, '## '), 'no ## marker printed anywhere');
ok(has(h, 'Ingredients <span>5</span>'), 'ingredient count leaves out headings');
ok(has(h, '<span class="yp-n">1</span><p>Heat the oven to 375°F.</p>') && has(h, '<ol class="yp-steps" start="2"><li><span class="yp-n">2</span><p>Mix the chicken'), 'steps keep counting across a step heading');
ok(has(h, '&lt;b&gt;mild&lt;/b&gt; &amp; &quot;cheesy&quot;.<br>Use corn'), 'my notes: escaped, line breaks kept');
ok(has(h, 'Make ahead: up to a day.') && has(h, '9x13 pan'), 'notes and tips, and cookware');
ok(has(h, 'Chicken 165°F') && has(h, 'USDA / FoodSafety.gov'), 'safe temperatures shown as given, with their source');
ok(!has(h, 'Calories 410'), 'nutrition is left off unless asked for');
const hn = P.markup(base, { printedAt: at, nutrition: true });
ok(has(hn, 'Calories 410 · Protein 28 g') && has(hn, 'As listed by the recipe.'), 'nutrition: true prints it per serving, credited to the recipe');
// layouts: compact and large print are classes on the page; the safe temperatures are kept in every one
const hc = P.markup(base, { printedAt: at, size: 'compact', temps: [{ name: 'Chicken', temp: '165°F' }] }), hl = P.markup(base, { printedAt: at, size: 'large', temps: [{ name: 'Chicken', temp: '165°F' }] });
ok(/class="yp yp-side yp-compact/.test(hc) && /class="yp yp-stack yp-large/.test(hl) && has(hc, 'Chicken 165°F') && has(hl, 'Chicken 165°F'), 'compact and large print layouts, safe temperatures kept in both');
ok(/class="yp yp-\w+ yp-standard/.test(P.markup(base, { printedAt: at, size: 'nonsense' })), 'an unknown size prints standard');
ok(has(P.css({ size: 'compact' }), 'margin:9mm 10mm 10mm') && has(P.css({}), 'margin:12mm 12mm 13mm') && has(P.css({}), '#yprint.yp-large{font-size:14pt'), 'compact has narrower margins; large print is 14 pt');
ok(P.layout({ ingredients: Array(20).fill('1 cup flour') }) === 'stack' && P.layout({ ingredients: Array(20).fill('1 cup flour') }, 'compact') === 'side' && P.layout({ ingredients: ['a'] }, 'large') === 'stack', 'compact keeps ingredients beside the steps longer; large print always puts the steps across the page');
ok(has(h, 'YumYum · printed Dec 23, 2026'), 'footer with the print date');
ok(!has(h, 'yp-photo'), 'no photo when none is given');
ok(!has(h, 'yp-scaled'), 'no scaling note at the original amounts');

// 2. options
h = P.markup(base, { printedAt: at, myNotes: false });
ok(!has(h, 'My notes') && !has(h, 'corn tortillas'), 'my notes can be left out');
h = P.markup(base, { photo: 'data:image/png;base64,AAAA', printedAt: at });
ok(has(h, '<img class="yp-photo" src="data:image/png;base64,AAAA"'), 'small photo when given');
h = P.markup(base, { photo: 'data:image/png;base64,AAAA', photoSize: 'none', printedAt: at });
ok(!has(h, 'yp-photo'), 'photoSize none leaves the photo out');
h = P.markup(base, { photo: '" onerror="alert(1)', printedAt: at });
ok(!has(h, '" onerror="'), 'a photo address can\'t break out of its attribute');

// 3. scaling is Batch 3's job: this file only calls the hook, never changes amounts itself
let calls = 0;
const amount = (line, s) => { calls++; return line.replace(/^(\d+)/, d => String(+d * s)); };
h = P.markup(base, { amount, printedAt: at });
ok(calls === 0 && has(h, '<li>2 cups red enchilada sauce</li>'), 'at 1x the amount hook isn\'t called and lines are as written');
h = P.markup(base, { amount, scale: 2, servings: 12, printedAt: at });
ok(calls === 5 && has(h, '<li>4 cups red enchilada sauce</li>'), 'scaled: the hook gets each ingredient line once (not headings)');
ok(has(h, '<dt>Serves</dt><dd>12 (recipe: 6)</dd>'), 'scaled: new servings with the original beside it');
ok(has(h, 'Amounts scaled ×2.') && has(h, 'Cook times, pan sizes and pressure-cooker times are as written'), 'scaled: note that times and pans are not scaled (AC-2.2)');
h = P.markup(base, { scale: 2, servings: 12, printedAt: at });
ok(has(h, '<li>2 cups red enchilada sauce</li>'), 'scale without a hook: lines stay as written');

// 4. layout: beside for a typical list, across the page for a long one
ok(P.layout(base) === 'side', 'typical recipe: ingredients beside the steps');
const long = Object.assign({}, base, { ingredients: Array.from({ length: 24 }, (_, i) => (i + 1) + ' tbsp ingredient number ' + (i + 1)) });
ok(P.layout(long) === 'stack', '24 ingredients: across the page in two columns, steps below');
ok(has(P.markup(long, { printedAt: at }), 'class="yp yp-stack'), 'the long layout is marked on the page');
const wordy = Object.assign({}, base, { ingredients: Array.from({ length: 14 }, () => '1 cup of something with a very long description that goes on, finely chopped, divided, at room temperature') });
ok(P.layout(wordy) === 'stack', '14 long lines: across the page too');

// 5. missing pieces
h = P.markup({ title: '', url: 'https://www.tiktok.com/@cook/video/123' }, { printedAt: at, source: '@cook on TikTok' });
ok(has(h, 'Untitled recipe') && has(h, 'No ingredients saved.') && has(h, 'No written steps saved: see the original at tiktok.com/@cook/video/123.'), 'empty recipe: says what\'s missing and where the original is');
ok(!has(h, 'yp-meta') && !has(h, 'yp-extra'), 'no empty time row or empty boxes');
h = P.markup({ title: 'Text recipe', ingredients: '1 cup rice\n2 cups water', steps: 'Boil.\nSimmer 18 minutes.' }, { printedAt: at });
ok(has(h, '<li>1 cup rice</li>') && has(h, '<span class="yp-n">2</span><p>Simmer 18 minutes.</p>'), 'ingredients and steps given as text also work');
h = P.markup({ title: 'Big batch', time: 135, yieldText: 'Makes 24 rolls' }, { printedAt: at });
ok(has(h, '<dd>2 hr 15 min</dd>') && has(h, '<dt>Makes</dt><dd>24 rolls</dd>'), 'long times and "Makes" text');
ok(P.shortUrl('javascript:alert(1)') === '' && P.shortUrl('ftp://x') === '', 'only web links are printed');
ok(P.shortUrl('https://www.example.com/' + 'a'.repeat(100)).length === 64, 'very long links are cut short');

// 6. the stylesheet
const c = P.css();
ok(has(c, '#yprint{display:none}') && has(c, '@media print') && has(c, 'body>*:not(#yprint){display:none!important}'), 'hidden on screen; when printing only the recipe shows');
ok(has(c, '@page{margin:12mm 12mm 13mm}') && !/@page\{[^}]*size/.test(c), 'page margins set; paper size left to the print screen (Letter or A4)');
ok(has(c, 'print-color-adjust:economy'), 'economy color: no background ink');
ok(has(c, '.yp-steps li{display:flex;gap:7pt;margin:0 0 6pt;break-inside:avoid}') && has(c, '.yp-ing li{position:relative;padding:1.5pt 0 1.5pt 13pt;break-inside:avoid'), 'a step or an ingredient is never cut between pages');
ok(has(P.css({ screen: true }), '#yprint{display:block}'), 'screen option shows it (samples and tests)');
ok(/^<!doctype html>/.test(P.doc(base, { printedAt: at })), 'doc() makes a whole page');
// page 2 and on say what they belong to; page 1 doesn't (its title is right there)
const ct = P.css({ title: 'Mom\'s "Best" </style> Tacos' });
ok(has(ct, '@top-left{content:"Mom\'s \\"Best\\" \\3c /style> Tacos (continued)"') && has(ct, '@page:first{@top-left{content:none}}'), 'title on page 2 and on, quotes escaped, no </style>');
ok(!/@top-left/.test(P.css({})), 'no title given: no page header');
ok(/\(continued\)/.test(P.doc(base, { printedAt: at })), 'doc() passes the recipe name for the page header');
const longT = P.css({ title: 'A '.repeat(60) + 'very long name' });
ok(/content:"[^"]{1,72}… \(continued\)"/.test(longT), 'a very long name is shortened in the header');

console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
process.exit(fails ? 1 : 0);
