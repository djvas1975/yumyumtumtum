// Just for You lanes (lib/foryou.js, Batch 2 AC-1.3 to AC-1.9), offline. The pools are made up here, shaped like the
// live check of Dec 2026 (one "carnitas" search came back with about 244 cards from 36 sites, the first 15 all carnitas,
// two sites both calling theirs just "Carnitas"), plus a sparse pool, an empty one (everything failed) and a partial one.
//     node tests/discover-lanes.test.js
const Y = require('../lib/foryou.js');
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// ---- a small pretend world ----
const SITES = Array.from({ length: 36 }, (_, i) => 'site' + (i + 1) + '.com');
const CUISINE = [['mexican', /carnitas|taco|enchilada|burrito|quesadilla|pozole|tamale|birria|fajita|chile verde|salsa/], ['italian', /lasagna|pasta|alfredo|parmesan|meatball|risotto/],
  ['asian', /stir fry|fried rice|teriyaki|lo mein|orange chicken|ramen|pho/], ['southern', /dumpling|biscuit|gravy|cornbread|fried chicken|collard/], ['indian', /curry|tikka|masala/]];
const cuisineOf = it => { const t = it.title.toLowerCase(); const c = CUISINE.find(x => x[1].test(t)); return c ? c[0] : ''; };
const catsOf = it => { const t = it.title.toLowerCase(); return /cookie|cake|pie|brownie|cobbler/.test(t) ? ['desserts'] : /lemonade|agua fresca|horchata|cocoa/.test(t) ? ['drinks'] : /side|mashed|green bean|coleslaw|rice pilaf|roasted vegetables|elote/.test(t) ? ['sides'] : ['main']; };
const url = u => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
const mk = (title, i, extra) => Object.assign({ title: title, url: 'https://' + SITES[i % 36] + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', source: SITES[i % 36], image: 'x.jpg' }, extra || {});

const CARN = ['Carnitas', 'Easy Carnitas', 'Slow Cooker Carnitas', 'Instant Pot Carnitas', 'Pork Carnitas', 'Crispy Carnitas', 'The Best Carnitas', 'Mexican Pulled Pork (Carnitas)',
  'Carnitas Tacos', 'Carnitas Burrito Bowls', 'Carnitas Quesadillas', 'Oven Carnitas', 'Authentic Carnitas', 'Carnitas Nachos', 'Carnitas Enchiladas', 'Air Fryer Carnitas',
  'Carnitas Burritos', 'Citrus Carnitas', 'Beer Braised Carnitas', 'Chipotle Carnitas', 'Carnitas Street Tacos', 'Sheet Pan Carnitas', 'Carnitas Tortas', 'Carnitas Salad'];
function carnitasPool() {
  const out = [];
  // 244 cards: 36 sites with about 7 each; many sites use the same names (two call theirs just "Carnitas")
  for (let i = 0; i < 244; i++) out.push(mk(CARN[(i * 7 + Math.floor(i / 36)) % CARN.length] + (i % 5 === 0 ? '' : ' ' + ['', 'Recipe', '', '', ''][i % 5]).trimEnd(), i, { q: 'carnitas' }));
  out.push(mk('Carnitas', 3), mk('Carnitas', 4)); // the two plain "Carnitas" from the live check
  return out;
}
const MIX = ['Chicken Tikka Masala', 'Lasagna Roll Ups', 'Beef Stir Fry', '30-Minute Chicken Fajitas', '20 Minute Shrimp Tacos', 'Easy Fried Rice', 'Chicken and Dumplings',
  'Instant Pot Pot Roast', 'Instant Pot Chicken Curry', 'Instant Pot Chili', 'Slow Cooker Chili', 'Chocolate Chip Cookies', 'Peach Cobbler', 'Mashed Potatoes', 'Green Bean Casserole Side',
  'Roasted Vegetables', 'Strawberry Lemonade', 'Horchata', 'Agua Fresca', 'Hot Cocoa', 'Beef Stew', 'Chicken Noodle Soup', 'Potato Soup', 'Pozole Rojo', 'Christmas Cookies',
  'Thanksgiving Turkey Soup', 'Lemon Garlic Salmon', 'Greek Chicken Bowls', 'Teriyaki Chicken', 'Shepherd\'s Pie', 'Meatball Subs', 'Baked Ziti Pasta', 'Chicken Alfredo',
  'Biscuits and Gravy', 'Cornbread', 'Pho', 'Ramen Noodle Stir Fry', 'BBQ Pulled Chicken Sandwiches', 'Grilled Cheese', '15-Minute Garlic Noodles', 'Sheet Pan Sausage and Peppers',
  'Stuffed Peppers', 'Tuna Casserole', 'Chicken Parmesan', 'Orange Chicken', 'Butter Chicken Curry', 'Elote Side Dish', 'Brownies', 'Apple Pie', 'Banana Bread'];
const mixPool = () => MIX.map((t, i) => mk(t, i * 5 + 2, /Peach Cobbler|Brownies/.test(t) ? {} : /Teriyaki/.test(t) ? { totalTime: 25 } : /Beef Stew/.test(t) ? { totalTime: 150 } : {}));
// taste ranking: Mexican first (Dave saves a lot of it), then the rest in the order they came
const rank = items => items.slice().sort((a, b) => (cuisineOf(b) === 'mexican') - (cuisineOf(a) === 'mexican'));
const HOL = new Set(['christmas', 'thanksgiving', 'turkey', 'new year', 'easter', 'halloween']);
const CTX = { rank: rank, url: url, cuisineOf: cuisineOf, catsOf: catsOf, liked: { cuisines: new Set(['mexican']), families: new Set(['carnita', 'taco']) },
  gear: Y.gearFromSaved(['Instant Pot Carnitas', 'Instant Pot Pozole', 'Instant Pot Rice'], []), season: { name: 'winter', kw: ['soup', 'stew', 'chili', 'cocoa', 'pozole', 'casserole'] },
  holidayWords: HOL, kitchen: true };

// ---- the name and family rules ----
ok(Y.titleKey('The BEST Easy Carnitas!') === Y.titleKey('Carnitas Recipe') && Y.titleKey('Carnitas') === 'carnita', '"The BEST Easy Carnitas!" and "Carnitas Recipe" are the same name');
ok(Y.family('Slow Cooker Carnitas') === 'carnita' && Y.family('Pork Carnitas') === 'carnita' && Y.family('Carnitas Tacos') === 'taco', 'families: slow cooker and pork carnitas are carnitas; carnitas tacos are tacos');
ok(Y.family('Chicken and Dumplings') === 'chicken dumpling' && Y.family('Easy Mac & Cheese') === 'mac cheese', 'two-word families: chicken and dumplings, mac and cheese');
ok(JSON.stringify(Y.timeOf({ title: '30-Minute Chicken Fajitas' })) === '{"min":30,"src":"title"}' && JSON.stringify(Y.timeOf({ title: 'Teriyaki', totalTime: 25 })) === '{"min":25,"src":"card"}', 'times only from the name or the recipe card');
ok(Y.timeOf({ title: 'Quick Weeknight Tacos' }) === null && Y.timeText(null) === 'Time not listed', '"Quick" in a name is not a time: "Time not listed"');
ok(Y.timeText({ min: 20, src: 'title' }) === '20 min · from the name' && Y.timeText({ min: 75, src: 'card' }) === '1 hr 15 min · recipe card', 'a time says where it came from');
ok(Y.methodOf({ title: 'Instant Pot Carnitas' }).m === 'instant pot' && !Y.methodOf({ title: 'Pot Roast' }) && !Y.methodOf({ title: 'Grilled Cheese' }) && Y.methodOf({ title: 'Air Fryer Wings' }).src === 'title', 'methods from the name: Instant Pot yes, pot roast and grilled cheese no');
ok(Y.methodOf({ title: 'Chicken', keywords: 'slow cooker, easy' }).src === 'card', '...or the recipe card\'s keywords');
ok(Y.gearFromSaved(['Instant Pot A', 'Instant Pot B', 'Instant Pot C', 'Air Fryer D'], []).join() === 'instant pot' && Y.gearFromSaved(['x'], ['air fryer']).join() === 'air fryer', 'equipment: set by Dave, or in 3+ saved names');

// ---- searches ----
const pl = Y.plan({ taste: ['carnitas', 'mexican pork', 'pork tacos'], seasonal: 'soup', protein: 'pork' });
ok(pl.length <= 6 && new Set(pl).size === pl.length && pl[0] === '' && pl.indexOf('30 minute pork') >= 0, 'a whole refresh is at most 6 searches, no repeats -> ' + JSON.stringify(pl));
ok(Y.plan({ taste: ['chicken'] }).length === 4 && Y.plan({}).join('|') === '|30 minute dinner|side dish', 'fewer taste searches leave room for the side search');

// ---- the carnitas-style pool: a healthy refresh ----
const pool = carnitasPool().concat(mixPool());
const res = Y.buildLanes(pool, CTX);
const shown = res.lanes.filter(l => !l.lazy), all = [].concat.apply([], shown.map(l => l.items));
console.log('     lanes: ' + res.lanes.map(l => l.key + ' ' + l.items.length).join(', ') + ' | ' + res.distinct + ' distinct of ' + pool.length + ' cards (' + res.pool + ' after removing repeats)');
ok(res.distinct >= 30 && shown.length >= 4, 'healthy pool: 30 or more distinct ideas across at least 4 lanes -> ' + res.distinct + ' in ' + shown.length);
ok(new Set(all.map(i => url(i.url))).size === all.length && new Set(all.map(i => Y.titleKey(i.title))).size === all.length, 'no repeated address or name anywhere');
const first = all.slice(0, 24), count = (a, f) => { const m = {}; a.forEach(x => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; }); return m; };
const max = m => Math.max.apply(null, Object.values(m).concat(0));
ok(max(count(first, i => i.source)) <= 2, 'first 24: at most 2 from one site');
ok(max(count(first, i => Y.family(i.title))) <= 2, 'first 24: at most 2 of one dish family -> ' + JSON.stringify(count(first, i => Y.family(i.title))).slice(0, 160));
ok((count(first, cuisineOf).mexican || 0) <= 9, 'first 24: Mexican (the favorite) at most 9 (under 40%) -> ' + (count(first, cuisineOf).mexican || 0));
ok(shown.every(l => max(count(l.items, cuisineOf)) <= l.items.length / 2), 'every lane: one cuisine at most half -> ' + shown.map(l => l.key + ':' + JSON.stringify(count(l.items, cuisineOf))).join(' '));
const quick = shown.find(l => l.key === 'quick');
ok(quick && quick.items.length && quick.items.every(i => { const t = Y.timeOf(i); return t && t.min <= 30; }) && quick.items.every(i => /min · (from the name|recipe card)/.test(i.timeText)), 'Quick: only stated times of 30 minutes or less, each saying where it came from -> ' + (quick ? quick.items.map(i => i.title + ' (' + i.timeText + ')').join('; ') : 'none'));
ok(all.filter(i => !Y.timeOf(i)).every(i => i.timeText === 'Time not listed'), 'everything else: "Time not listed"');
const gearL = shown.find(l => l.key === 'gear:instant pot');
ok(gearL && gearL.label === 'Your Instant Pot' && gearL.items.every(i => /^Instant Pot · from the name$/.test(i.method)), 'Your Instant Pot: only names that say Instant Pot, saying so');
const sea = shown.find(l => l.key === 'seasonal');
ok(sea && sea.label === 'Good for winter' && sea.items.every(i => !/christmas|thanksgiving|turkey/i.test(i.title)), 'Good for winter: no holiday words (Christmas Cookies and Thanksgiving Turkey Soup left out)');
const newto = shown.find(l => l.key === 'newto');
ok(newto && newto.items.every(i => cuisineOf(i) !== 'mexican' && ['carnita', 'taco'].indexOf(Y.family(i.title)) < 0), 'New to you: nothing Mexican, no carnitas or tacos');
const sides = shown.find(l => l.key === 'sides');
ok(sides && sides.items.every(i => catsOf(i)[0] !== 'main'), 'Sides, desserts & drinks: only those');
ok(res.lanes[2] && res.lanes[2].key === 'usewhat' && res.lanes[2].lazy && !res.lanes[2].items.length, 'Use what you have: a place, loaded only when opened (no ideas taken for it here)');
ok(shown[0].key === 'picked' && shown[0].items.length > 0, 'Picked for you comes first');

// ---- nothing saved, hidden or not eaten ----
const skipU = new Set([url(pool[0].url)]);
const r2 = Y.buildLanes(pool, Object.assign({}, CTX, { skip: it => skipU.has(url(it.url)) || /shrimp|salmon/i.test(it.title) }));
const all2 = [].concat.apply([], r2.lanes.map(l => l.items));
ok(!all2.some(i => url(i.url) === url(pool[0].url) || /shrimp|salmon/i.test(i.title)), 'saved, hidden and "Foods you don\'t eat" ideas never show');

// ---- sparse, failed, partial ----
const sparse = mixPool().slice(0, 9);
const r3 = Y.buildLanes(sparse, CTX);
ok(r3.distinct <= 9 && r3.lanes.filter(l => !l.lazy).every(l => l.items.length > 0), 'sparse 9 cards: the true count (' + r3.distinct + '), only lanes that have something');
const r4 = Y.buildLanes([], CTX);
ok(r4.distinct === 0 && r4.lanes.filter(l => !l.lazy).length === 0, 'everything failed: no lanes, nothing made up');
const r5 = Y.buildLanes(carnitasPool().slice(0, 60).concat(mixPool().slice(20, 32)), Object.assign({}, CTX, { kitchen: false }));
const all5 = [].concat.apply([], r5.lanes.map(l => l.items));
ok(r5.distinct > 0 && r5.distinct < 30 && max(count(all5, i => i.source)) <= 2 && max(count(all5, i => Y.family(i.title))) <= 2 && !r5.lanes.some(l => l.key === 'usewhat'), 'partial (carnitas and a few others answered): fewer ideas, still varied (' + r5.distinct + '); no kitchen, no Use what you have');
ok(r5.lanes.every(l => max(count(l.items, cuisineOf)) <= l.items.length / 2), 'partial: still no lane more than half one cuisine -> ' + r5.lanes.map(l => l.key + ':' + JSON.stringify(count(l.items, cuisineOf))).join(' '));
const r6 = Y.buildLanes(carnitasPool().slice(0, 60), Object.assign({}, CTX, { kitchen: false }));
const all6 = [].concat.apply([], r6.lanes.map(l => l.items));
ok(r6.distinct > 0 && r6.distinct <= 6 && max(count(all6, i => Y.family(i.title))) <= 2, 'only the carnitas search answered (all Mexican, nothing to balance with): a few varied ones, never more than half a lane\'s room (' + r6.distinct + ': ' + all6.map(i => i.title).join(', ') + ')');

// ---- filters (Batch 2 corrective patch): only what the idea says; true counts; any in a group, all across groups ----
const FCTX = { cuisineOf, catsOf: it => /soup|stew/i.test(it.title) ? ['soups'] : /cookie|cobbler/i.test(it.title) ? ['desserts'] : ['main'],
  mainOf: it => ['chicken', 'beef', 'pork'].filter(w => new RegExp('\\b' + w + '\\b', 'i').test(it.title)) };
const FP = [{ title: 'Chicken Tacos', totalTime: 25 }, { title: 'Slow Cooker Beef Stew' }, { title: '30-Minute Chicken Fajitas' }, { title: 'Beef Enchiladas', totalTime: 55 },
  { title: 'Chicken Noodle Soup' }, { title: 'Pork Carnitas', totalTime: 240 }, { title: 'Chocolate Chip Cookies' }, { title: 'Lemon Cod', cuisine: 'Mediterranean' }, { title: 'Grilled Chicken and Pork Skewers' }];
const f0 = Y.filterIdeas(FP, {}, FCTX);
ok(f0.items.length === FP.length && f0.active === 0, 'no filters: every idea');
ok(f0.counts.main.chicken === 4 && f0.counts.main.beef === 2 && f0.counts.main.pork === 2, 'main ingredient counts are the true counts (an idea with two counts in both) -> ' + JSON.stringify(f0.counts.main));
ok(f0.counts.time['30'] === 2 && f0.counts.time['60'] === 3 && !Object.keys(f0.counts.time).some(k => !/^(30|60)$/.test(k)), 'time only from the card or the name: 2 in 30 min, 3 in an hour (Pork Carnitas 240 min in neither) -> ' + JSON.stringify(f0.counts.time));
ok(f0.counts.method['slow cooker'] === 1 && f0.counts.method.grill === 1, 'method from the name -> ' + JSON.stringify(f0.counts.method));
ok(f0.counts.cuisine.Mexican === 4 && f0.counts.cuisine.Mediterranean === 1, 'cuisine from the name, or the card when the name says nothing -> ' + JSON.stringify(f0.counts.cuisine));
const f1 = Y.filterIdeas(FP, { main: ['chicken'] }, FCTX);
ok(f1.items.length === 4 && f1.counts.time['30'] === 2 && f1.counts.main.beef === 2, 'Chicken picked: 4 ideas; other groups count within them, its own group still shows the others (Beef 2)');
const f2 = Y.filterIdeas(FP, { main: ['chicken', 'beef'] }, FCTX);
ok(f2.items.length === 6, 'two picks in one group: either one (6 ideas)');
const f3 = Y.filterIdeas(FP, { main: ['chicken'], time: ['30'] }, FCTX);
ok(f3.items.map(i => i.title).join('|') === 'Chicken Tacos|30-Minute Chicken Fajitas' && f3.active === 2, 'across groups: all of them (Chicken and 30 min or less)');
ok(Y.filterIdeas(FP, { method: ['air fryer'] }, FCTX).items.length === 0, 'a pick nothing has: no ideas (nothing made up)');
ok(Y.facetsOf({ title: 'Easy Dinner' }, FCTX).time.length === 0 && Y.facetsOf({ title: 'Easy Dinner' }, FCTX).method.length === 0, 'an idea that says nothing has no time and no method');

console.log(fails ? '\n' + fails + ' of ' + n + ' FAILED' : '\nAll ' + n + ' lane tests passed');
process.exit(fails ? 1 : 0);
