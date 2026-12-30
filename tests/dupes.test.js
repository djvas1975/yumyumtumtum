// Duplicate check (lib/dupes.js, Batch 3 B3.5): same link after cleaning, and "looks like one you have".
// node tests/dupes.test.js
const D = require('../lib/dupes');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const same = (a, b, m) => ok(D.linkKey(a) && D.linkKey(a) === D.linkKey(b), m + ' -> ' + D.linkKey(a) + ' / ' + D.linkKey(b));
const differ = (a, b, m) => ok(D.linkKey(a) !== D.linkKey(b), m + ' -> ' + D.linkKey(a) + ' / ' + D.linkKey(b));

// ---- the same link after cleaning ----
same('https://www.spendwithpennies.com/easy-chicken-enchiladas/?utm_source=pinterest&utm_medium=social', 'https://spendwithpennies.com/easy-chicken-enchiladas/', 'tracking codes, www and the last slash don\'t matter');
same('http://www.example.com/recipes/pozole-rojo/#wprm-recipe-container-123', 'https://example.com/recipes/pozole-rojo', 'http vs https and the #part don\'t matter');
same('https://example.com/Recipes/Pozole-Rojo/amp/', 'https://example.com/recipes/pozole-rojo/', 'the address\'s case and an AMP copy don\'t matter');
same('https://example.com/carnitas/?fbclid=IwAR0abc&mc_cid=12&mc_eid=34&gclid=x', 'https://example.com/carnitas/', 'Facebook, Mailchimp and ad codes are dropped');
differ('https://example.com/?p=101', 'https://example.com/?p=202', 'a query that names the page is kept (?p=101 vs ?p=202)');
differ('https://example.com/carnitas/', 'https://example.com/carnitas-tacos/', 'two pages on one site are two recipes');
differ('https://siteone.com/carnitas/', 'https://sitetwo.com/carnitas/', 'the same page name on two sites is two recipes');
same('https://www.tiktok.com/@mamawgailcooks/video/7404617088431557931?is_from_webapp=1&sender_device=pc', 'https://www.tiktok.com/@someone_else/video/7404617088431557931', 'TikTok: by video id');
same('https://www.tiktok.com/@a/photo/7404617088431557000?_r=1&_t=8abc', 'https://m.tiktok.com/v/7404617088431557000', 'TikTok photo posts and m. links by id');
differ('https://www.tiktok.com/@a/video/7404617088431557931', 'https://www.tiktok.com/@a/video/7404617088431557932', 'TikTok: two videos differ');
same('https://www.instagram.com/reel/DfLcvZ0o6o6/?igsh=MWQ1ZGUxMzBkMA==', 'https://instagram.com/p/DfLcvZ0o6o6/', 'Instagram: reel and p with the same code, igsh dropped');
same('https://www.instagram.com/reels/DfLcvZ0o6o6/', 'https://www.instagram.com/tv/DfLcvZ0o6o6', 'Instagram: reels and tv too');
same('https://www.youtube.com/watch?v=LrCEvNIyX-I&t=30s&si=abc', 'https://youtu.be/LrCEvNIyX-I?si=xyz', 'YouTube: watch and youtu.be by video id');
same('https://youtube.com/shorts/LrCEvNIyX-I?feature=share', 'https://m.youtube.com/watch?v=LrCEvNIyX-I', 'YouTube: Shorts and m.youtube');
same('https://www.youtube-nocookie.com/embed/LrCEvNIyX-I', 'https://www.youtube.com/live/LrCEvNIyX-I', 'YouTube: embed and live');
same('https://www.facebook.com/foodiligence/posts/1520738373405084?mibextid=abc', 'https://m.facebook.com/foodiligence/posts/1520738373405084', 'Facebook posts by id');
same('https://www.facebook.com/watch/?v=123456789012', 'https://www.facebook.com/somepage/videos/123456789012/', 'Facebook videos: watch?v= and /videos/');
same('https://www.pinterest.com/pin/123456789012345/', 'https://pinterest.co.uk/pin/123456789012345/?mt=login', 'Pinterest pins by id, any country site');
differ('https://pin.it/3xYzAbc', 'https://pin.it/9QrStUv', 'two short pin links differ');
ok(D.linkKey('') === '' && D.linkKey('not a link') === '' && D.linkKey('ftp://x.com/a') === '', 'no link, text or another kind of address gives no key');

// short links: the resolved address counts when the reader gave one
const short = { id: 's1', url: 'https://vm.tiktok.com/ZMabc123/', finalUrl: 'https://www.tiktok.com/@a/video/7404617088431557931' };
const full = { id: 's2', url: 'https://www.tiktok.com/@a/video/7404617088431557931?_r=1' };
ok(D.sameLink(short, full), 'a TikTok short link and the full link match once the reader resolved it');
ok(!D.sameLink({ id: 'x', url: 'https://vm.tiktok.com/ZMabc123/' }, full), 'an unresolved short link doesn\'t match a full one (no guessing)');
ok(D.sameLink({ id: 'x', url: 'https://vm.tiktok.com/ZMabc123/' }, { id: 'y', url: 'https://vm.tiktok.com/ZMabc123' }), 'the same short link twice matches');
ok(D.sameLink({ id: 'a', url: 'https://www.facebook.com/share/r/1AbCdE/', mediaUrl: 'https://www.facebook.com/reel/987654321012' }, { id: 'b', url: 'https://www.facebook.com/reel/987654321012/?mibextid=x' }), 'a Facebook share link matches by the video address the reader kept (mediaUrl)');

// ---- looks like one you have ----
const rec = (id, title, ingredients, extra) => Object.assign({ id, title, ingredients, steps: ['Cook.'], url: '' }, extra || {});
const ENCH = ['2 cups shredded chicken', '10 corn tortillas', '2 cups red enchilada sauce', '1 1/2 cups shredded cheddar cheese', '1 small onion, diced', '1 tsp cumin', 'cilantro, for garnish'];
const ench1 = rec('e1', 'Easy Chicken Enchiladas', ENCH);
const ench2 = rec('e2', 'The Best Chicken Enchiladas!', ['3 cups cooked chicken, shredded', '12 corn tortillas', '1 (15 oz) can red enchilada sauce', '2 cups cheddar cheese', '1 onion, chopped', '2 cloves garlic', 'sour cream, to serve']);
let x = D.looksAlike(ench1, ench2);
ok(x.match, 'two chicken enchiladas with mostly the same ingredients look alike -> ' + JSON.stringify(x.why));
const carn = rec('c1', 'Carnitas', ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano']);
const carnTacos = rec('c2', 'Carnitas Tacos', ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano', '12 corn tortillas']);
x = D.looksAlike(carn, carnTacos);
ok(!x.match && !x.why.name, '"Carnitas" and "Carnitas Tacos" are not alike (two dish families), even with the same pork -> ' + JSON.stringify(x.why));
const sc = rec('t1', 'Slow Cooker Chicken Tortilla Soup', ['1 lb chicken breasts', '1 can black beans', '1 can corn', '1 can diced tomatoes', '4 cups chicken broth', '1 onion', 'tortilla strips, for topping']);
const ip = rec('t2', 'Instant Pot Chicken Tortilla Soup', sc.ingredients);
x = D.looksAlike(sc, ip);
ok(!x.match && x.why.name && !x.why.method, 'slow cooker vs Instant Pot of the same soup: a different method, not flagged -> ' + JSON.stringify(x.why));
ok(D.looksAlike(sc, rec('t3', 'Crockpot Chicken Tortilla Soup', sc.ingredients)).match, '"Crockpot" and "Slow Cooker" are the same method');
const beef = rec('b1', 'Beef Chili', ['2 lb ground beef', '2 cans kidney beans', '1 can diced tomatoes', '1 onion', '2 tbsp chili powder', '1 tsp cumin']);
const turkey = rec('b2', 'Turkey Chili', ['2 lb ground turkey', '2 cans kidney beans', '1 can diced tomatoes', '1 onion', '2 tbsp chili powder', '1 tsp cumin']);
x = D.looksAlike(beef, turkey);
ok(!x.match && !x.why.main, 'beef chili vs turkey chili: a different main ingredient, not flagged -> ' + JSON.stringify(x.why));
const ench3 = rec('e3', 'Chicken Enchiladas', ['2 cups chicken', '8 flour tortillas', '1 can green chiles', '1 cup sour cream', '1 can cream of chicken soup', '2 cups Monterey Jack']);
x = D.looksAlike(ench1, ench3);
ok(!x.match && x.why.name && x.why.overlap < 0.6, 'same name, mostly different ingredients (green chile and cream vs red sauce): not flagged -> overlap ' + x.why.overlap.toFixed(2));
x = D.looksAlike(rec('v1', 'Chicken Tikka Masala', []), rec('v2', 'Chicken Tikka Masala', []));
ok(!x.match, 'two with no ingredients aren\'t flagged by name alone (the same link catches real copies)');
ok(D.looksAlike(rec('k1', 'Chocolate Chip Cookies', ['2 1/4 cups flour', '1 cup butter', '3/4 cup sugar', '3/4 cup brown sugar', '2 eggs', '2 cups chocolate chips', '1 tsp baking soda']),
  rec('k2', 'Best Ever Chocolate Chip Cookies', ['2 cups all-purpose flour', '1 cup butter, softened', '1 cup brown sugar', '1/2 cup sugar', '2 large eggs', '12 oz chocolate chips', '1 tsp baking soda'])).match,
  'two chocolate chip cookies (no meat on either side) look alike');
ok(D.mainOf(carn) === 'pork' && D.mainOf(ench1) === 'chicken' && D.methodKey(sc) === 'slow cooker' && D.methodKey(ench1) === '', 'main ingredient and method read from the name and list');
ok(D.foodsOf(ench1).has('cilantro') === false, 'a garnish doesn\'t count toward the ingredients compared');

// ---- before saving ----
const saved = [ench1, carn, beef, rec('ex', 'Chicken Enchiladas', ENCH, { sample: true }), Object.assign({}, full, { title: 'Chicken and Dumplings', ingredients: [] })];
let c = D.check(Object.assign({}, ench2, { id: 'new1' }), saved);
ok(c.same.length === 0 && c.like.join() === 'e1', 'a new enchilada recipe: "Looks like one you have" Easy Chicken Enchiladas; the example recipe is skipped -> ' + JSON.stringify(c));
c = D.check({ id: 'new2', title: 'Dumplings', url: 'https://www.tiktok.com/@zzz/video/7404617088431557931?is_from_webapp=1' }, saved);
ok(c.same.join() === 's2', 'a TikTok saved again from another share: "Already in My Yums" -> ' + JSON.stringify(c));
c = D.check(Object.assign({}, ench2, { id: 'new3', notDup: ['e1'] }), saved);
ok(!c.like.length, '"Keep both" on the new recipe is remembered: not asked again');
c = D.check(Object.assign({}, ench2, { id: 'new4' }), [Object.assign({}, ench1, { notDup: ['new4'] })]);
ok(!c.like.length, '"Keep both" remembered on the saved recipe counts too (either side)');
c = D.check(Object.assign({}, ench2, { id: 'new5', versionOf: 'e1' }), saved);
ok(!c.like.length && !c.same.length, 'a recipe added as a version of another isn\'t flagged against it');
ok(D.check(ench1, saved).like.length === 0, 'a recipe is never its own duplicate');

// ---- after a sync ----
const phone = { id: 'p-1', title: 'Pozole', url: 'https://example.com/pozole/?utm_source=ig', ingredients: [] };
const tablet = { id: 't-1', title: 'Pozole Rojo', url: 'https://www.example.com/pozole/', ingredients: [] };
let pairs = D.afterSync(['t-1'], [phone, tablet, ench1, ench2]);
ok(pairs.length === 1 && pairs[0].kind === 'same' && pairs[0].a === 'p-1' && pairs[0].b === 't-1', 'the same link saved on the phone and the tablet before syncing: flagged once, as the same recipe -> ' + JSON.stringify(pairs));
const pairsOther = D.afterSync(['p-1'], [tablet, phone, ench2, ench1]);
ok(JSON.stringify(pairsOther) === JSON.stringify(pairs), 'the other device finds the same pair, the same way round (both devices agree)');
pairs = D.afterSync(['e2', 'e1'], [ench1, ench2]);
ok(pairs.length === 1 && pairs[0].kind === 'like', 'two recipes that came in together and look alike: one pair, not two');
ok(D.afterSync(['t-1'], [Object.assign({}, phone, { notDup: ['t-1'] }), tablet]).length === 0, 'Keep both made on one device holds after the sync (notDup travels with the recipe)');
ok(D.afterSync(['zzz'], [phone, tablet]).length === 0 && D.afterSync([], [phone, tablet]).length === 0, 'nothing new, or an id that isn\'t there: nothing flagged');

// ---- compare, and nothing changed ----
const cmp = D.compare(ench1, ench2);
ok(cmp.fields.some(f => f.k === 'title') && cmp.onlyA.length > 0 && cmp.onlyB.indexOf('2 cloves garlic') >= 0 && cmp.overlap >= 60, 'Compare lists the different name and the lines only in each -> ' + cmp.onlyB.join(' / '));
const frozen = JSON.stringify([ench1, ench2, carn, carnTacos, phone, tablet, saved]);
D.check(ench2, saved); D.afterSync(['t-1', 'e2'], [phone, tablet, ench1, ench2]); D.compare(carn, carnTacos); D.looksAlike(sc, ip);
ok(JSON.stringify([ench1, ench2, carn, carnTacos, phone, tablet, saved]) === frozen, 'nothing is changed, merged or deleted by any check');

// names: describing words and the meat don't make a different dish (the main ingredient is its own rule)
ok(D.similarName('Crispy Instant Pot Carnitas', 'Instant Pot Carnitas'), 'names: "Crispy Instant Pot Carnitas" and "Instant Pot Carnitas" are the same dish');
ok(D.similarName('Slow Cooker Pork Carnitas', 'Slow Cooker Carnitas'), 'names: "Slow Cooker Pork Carnitas" and "Slow Cooker Carnitas" are the same dish');
ok(!D.similarName('Easy Chicken Enchiladas', 'Chicken Enchiladas Verdes'), 'names: "Chicken Enchiladas Verdes" is still its own (verdes isn\'t a describing word)');
{
  const cc = { id: 'cc', title: 'Chicken Chili', ingredients: ['1 lb chicken', '1 can beans', '1 onion', '1 tsp cumin'], steps: ['Simmer.'] };
  const bc = { id: 'bc', title: 'Beef Chili', ingredients: ['1 lb ground beef', '1 can beans', '1 onion', '1 tsp cumin'], steps: ['Simmer.'] };
  ok(D.similarName(cc.title, bc.title) && !D.looksAlike(cc, bc).match, 'names: chicken and beef chili have the same dish name, but a different main ingredient, so not alike');
}

// 3.0 preview 3: encoded values
differ('https://www.example.com/r?a=1%26b=2', 'https://www.example.com/r?a=1&b=2', 'an encoded & is part of one value');
differ('https://www.example.com/r?q=1%2C2', 'https://www.example.com/r?q=1&q=2', 'a comma in a value is not two values');
differ('https://www.example.com/a%2Fb', 'https://www.example.com/a/b', 'an encoded slash is not a slash');
same('https://www.example.com/r?q=a+b&p=2', 'https://example.com/r?p=2&q=a%20b', 'the same values written two ways, in another order');
same('https://www.example.com/pozole%2drojo', 'https://example.com/pozole-rojo/', 'a dash that didn\'t need encoding');

console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed\nAll duplicate tests passed');
process.exit(fails ? 1 : 0);
