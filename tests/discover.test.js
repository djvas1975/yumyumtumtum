// Offline tests for Discover's sources (api/discover.js): Edamam stays off without Dave's keys, and with keys it asks
// Edamam the right way, keeps the key out of debug answers, and skips paywalled sites and roundups.
const path = require('path');
const R = path.join(__dirname, '..');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };

(async () => {
  const asked = [];
  const edamam = JSON.stringify({ hits: [
    { recipe: { label: 'Classic Roast Turkey', url: 'https://www.foodnetwork.com/recipes/classic-roast-turkey', source: 'Food Network', image: 'https://edamam-product-images.s3.amazonaws.com/a.jpg', images: { LARGE: { url: 'https://edamam-product-images.s3.amazonaws.com/large.jpg' } } } },
    { recipe: { label: 'Perfect Turkey', url: 'https://cooking.nytimes.com/recipes/1-perfect-turkey', source: 'NYT Cooking', image: 'https://x/b.jpg' } },
    { recipe: { label: '25 Best Turkey Recipes', url: 'https://www.allrecipes.com/gallery/turkey/', source: 'Allrecipes', image: 'https://x/c.jpg' } },
    { recipe: { label: 'Herb Butter Turkey &amp; Gravy', url: 'https://www.allrecipes.com/recipe/1/herb-turkey/', source: 'Allrecipes', image: 'https://x/d.jpg' } }
  ] });
  global.fetch = async (url, opts) => {
    asked.push({ url, headers: (opts && opts.headers) || {} });
    if (/api\.edamam\.com/.test(url)) {
      if (/app_key=bad/.test(url)) return { status: 401, ok: false, url, headers: new Map(), text: async () => '{"status":"error"}' };
      return { status: 200, ok: true, url, headers: new Map([['content-type', 'application/json']]), text: async () => edamam };
    }
    if (/wp-json/.test(url)) return { status: 200, ok: true, url, headers: new Map([['content-type', 'application/json']]), text: async () => '[]' };
    return { status: 200, ok: true, url, headers: new Map([['content-type', 'text/html']]), text: async () => '<html></html>' };
  };
  const D = require(path.join(R, 'api/discover.js'));
  const call = q => new Promise(resolve => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(o) { resolve({ code: this.code, body: o }); }, end() { resolve({ code: this.code }); } };
    D({ method: 'GET', headers: {}, query: q }, res);
  });

  // no keys: never asked
  delete process.env.EDAMAM_APP_ID; delete process.env.EDAMAM_APP_KEY;
  asked.length = 0;
  const r0 = await call({ q: 'thanksgiving turkey', n: '3' });
  ok(r0.code === 200 && !asked.some(a => /edamam/.test(a.url)), 'no keys in Vercel: Edamam is never asked');
  const r0d = await call({ q: 'turkey', n: '2', debug: '1', sites: 'edamam' });
  const rep0 = (r0d.body.report || [])[0] || {};
  ok(rep0.count === 0 && /needs EDAMAM_APP_ID/.test(rep0.error || ''), 'debug says it needs the keys -> ' + rep0.error);

  // keys set: asked with the user header, results tidied
  process.env.EDAMAM_APP_ID = 'abc123'; process.env.EDAMAM_APP_KEY = 'secretkey999';
  asked.length = 0;
  const r1 = await call({ q: 'thanksgiving turkey', n: '3' });
  const e = asked.find(a => /api\.edamam\.com/.test(a.url));
  ok(e && /type=public/.test(e.url) && /q=thanksgiving%20turkey/.test(e.url) && /field=label/.test(e.url) && e.headers['Edamam-Account-User'] === 'yumyum', 'keys set: asks Edamam with the search and the user header');
  const ed = (r1.body.items || []).filter(x => x.by === 'edamam');
  ok(ed.length === 2 && ed[0].title === 'Classic Roast Turkey' && ed[0].sourceName === 'Food Network' && /large\.jpg$/.test(ed[0].image), 'Food Network turkey comes back with its large photo -> ' + JSON.stringify(ed.map(x => x.title)));
  ok(!ed.some(x => /nytimes/.test(x.url)) && !ed.some(x => /^25 /.test(x.title)) && ed.some(x => x.title === 'Herb Butter Turkey & Gravy'), 'paywalled NYT Cooking and a "25 Best" roundup are left out; HTML entities decoded');
  asked.length = 0;
  await call({ n: '3' });
  ok(!asked.some(a => /edamam/.test(a.url)), 'no search (newest recipes): Edamam isn\'t asked');
  const r2 = await call({ q: 'turkey', n: '2', debug: '1', sites: 'edamam' });
  ok(!JSON.stringify(r2.body).includes('secretkey999'), 'the key never shows in a debug answer');
  process.env.EDAMAM_APP_KEY = 'bad';
  const r3 = await call({ q: 'turkey', n: '2', debug: '1', sites: 'edamam' });
  ok((r3.body.report || [])[0] && r3.body.report[0].count === 0 && !JSON.stringify(r3.body).includes('app_key=bad'), 'a wrong key: no results, and the key isn\'t shown');

  // What can I cook and Similar recipes never use Edamam (its terms: only searches a person asks for)
  const cookSrc = require('fs').readFileSync(path.join(R, 'api/cook.js'), 'utf8'), simSrc = require('fs').readFileSync(path.join(R, 'api/similar.js'), 'utf8');
  const keyed = D.SOURCES.filter(s => s.keyed);
  ok(keyed.length === 1 && !keyed[0].core && !keyed[0].wide && !keyed[0].topics && /s\.core \|\| s\.wide/.test(cookSrc) && /s\.core \|\| s\.wide/.test(simSrc), 'Edamam is not core, wide or a topic site, so What can I cook and Similar never pick it');
  ok(D.SOURCES.filter(s => s.trial).length === 0 && D.SOURCES.filter(s => s.kind === 'wp').length >= 60, 'no trial sites left; ' + D.SOURCES.length + ' sources');

  // 3.0: rated=1 reads each recipe's own page and answers only with the ones that meet the rule
  const page = ar => '<html><script type="application/ld+json">' + JSON.stringify(Object.assign({ '@context': 'https://schema.org', '@type': 'Recipe', name: 'Pork Chili', recipeIngredient: ['1 lb pork', '1 onion', '1 can beans'], recipeInstructions: 'Cook.' }, ar ? { aggregateRating: Object.assign({ '@type': 'AggregateRating' }, ar) } : {})) + '</script></html>';
  const PAGES = { good: { ratingValue: '4.8', ratingCount: '312' }, few: { ratingValue: 5, ratingCount: 49 }, low: { ratingValue: 4.49, ratingCount: 900 }, reviews: { ratingValue: 4.9, reviewCount: 800 }, none: null };
  const posts = JSON.stringify(Object.keys(PAGES).map(k => ({ title: { rendered: 'Pork Chili ' + k }, link: 'https://www.spendwithpennies.com/' + k + '/' })).concat([{ title: { rendered: 'Pork Chili elsewhere' }, link: 'https://not-approved.example/good/' }]));
  asked.length = 0;
  global.fetch = async url => { asked.push({ url: String(url) }); const u = String(url), k = u.replace(/\/$/, '').split('/').pop();
    if (/wp-json/.test(u)) return { status: 200, ok: true, url: u, headers: new Map([['content-type', 'application/json']]), text: async () => posts };
    return { status: 200, ok: true, url: u, headers: new Map([['content-type', 'text/html']]), text: async () => page(PAGES[k]) }; };
  const rr = await call({ q: 'pork chili', n: '8', sites: 'spendwithpennies', rated: '1', debug: '1' });
  const cap = asked.filter(a => !/wp-json/.test(a.url));
  ok(rr.body.rated && rr.body.items.length === 1 && /\/good\//.test(rr.body.items[0].url) && rr.body.items[0].rating.count === 312 && rr.body.items[0].rating.value === 4.8, 'rated: only the recipe with its own 4.8 from 312 ratings comes back -> ' + rr.body.items.map(x => x.url).join());
  ok(cap.length <= 4 && !cap.some(a => /not-approved/.test(a.url)), 'rated: at most 4 pages a site, and never a site that isn\'t approved -> ' + cap.length);
  PAGES.few = { ratingValue: 4.9, ratingCount: 1 }; const why = {};
  // ChatGPT's review of preview 3: an approved address that sends the reader to another site brings no rating with it
  { const Y = require(path.join(R, 'lib/quality.js')), card = (x) => '<script type="application/ld+json">' + JSON.stringify(Object.assign({ '@type': 'Recipe', name: 'Pork Chili', recipeIngredient: ['1 lb pork', '1 can beans', '1 onion'], aggregateRating: { ratingValue: 4.9, ratingCount: 900 } }, x)) + '</script>', A = 'https://www.spendwithpennies.com/';
    const HOP = { [A + 'gone/']: 'https://not-approved.example/best/', [A + 'swap/']: 'https://www.jocooks.com/other/', [A + 'round/']: 'https://tracker.example/r', 'https://tracker.example/r': A + 'back/', [A + 'home/']: A, [A + 'old/']: A + 'new-name/', [A + 'www/']: 'https://spendwithpennies.com/www/' }, BODY = { [A + 'theirs/']: card({ url: 'https://not-approved.example/x/' }), [A + 'own/']: card({ mainEntityOfPage: { '@id': A + 'own/' } }) };
    const f0 = global.fetch, seen = {}; for (const k of ['gone', 'swap', 'round', 'home', 'old', 'www', 'theirs', 'own']) { global.fetch = async u => { u = String(u); if (/wp-json/.test(u)) return { status: 200, ok: true, headers: new Map([['content-type', 'application/json']]), text: async () => JSON.stringify([{ title: { rendered: 'Pork Chili' }, link: A + k + '/' }]) }; return HOP[u] ? { status: 301, ok: false, headers: new Map([['location', HOP[u]]]), text: async () => '' } : { status: 200, ok: true, headers: new Map(), text: async () => BODY[u] || card() }; }; const x = await call({ q: 'pork ' + k, n: '2', sites: 'spendwithpennies', rated: '1', debug: '1' }); seen[k] = x.body.items.length ? x.body.items[0].url : (x.body.pages[0] || {}).why; } global.fetch = f0;
    ok(JSON.stringify(seen) === JSON.stringify({ gone: 'left', swap: 'moved', round: 'left', home: 'home', old: A + 'new-name/', www: 'https://spendwithpennies.com/www/', theirs: 'card', own: A + 'own/' }), 'rated: sent to an unapproved site, to another approved one, through a stranger and back, to the front page, or a card about someone else\'s page: no rating; a renamed page on the same site keeps its own, under its new address -> ' + JSON.stringify(seen));
    ok(Y.ACTIVE.length === 47 && Y.ACTIVE.every(h => Y.SITES.includes(h)) && !Y.ACTIVE.includes('damndelicious.net'), 'the sites that are on are the 47 of the 66 whose pages were checked and publish ratings');
    const m = D.mineSites('budgetbytes.com,www.Example-Kitchen.com,tiktok.com,127.0.0.1,localhost,delish.com,cooking.nytimes.com,a b,https://x.com/,m.youtube.com'); ok(m.map(s => s.name).join() === 'budgetbytes.com,example-kitchen.com', 'the person\'s own sites: plain web sites only, no social apps, private addresses, paywalls or ones already asked -> ' + m.map(s => s.name));
    global.fetch = async u => { u = String(u); asked.push({ url: u, headers: {} }); return /wp-json/.test(u) ? { status: 200, ok: true, headers: new Map(), text: async () => /example-kitchen/.test(u) ? JSON.stringify([{ title: { rendered: 'My Pork Chili' }, link: 'https://example-kitchen.com/pork-chili/' }]) : '[]' } : { status: 200, ok: true, headers: new Map(), text: async () => card() }; }; asked.length = 0; const y = await call({ q: 'pork chili', rated: '1', mine: 'example-kitchen.com' }); global.fetch = f0; ok(y.body.items.length === 1 && y.body.items[0].mine === true && y.body.items[0].rating.count === 900 && !asked.some(a => /damndelicious|delish\.com|pinchofyum/.test(a.url)), 'a saved-from site is searched and rated like the rest; sites that are off aren\'t asked'); }
  for (const k of ['few', 'low', 'reviews', 'none']) { const posts2 = JSON.stringify([{ title: { rendered: 'Pork Chili' }, link: 'https://www.spendwithpennies.com/' + k + '/' }]); const f0 = global.fetch; global.fetch = async u => /wp-json/.test(String(u)) ? { status: 200, ok: true, url: String(u), headers: new Map([['content-type', 'application/json']]), text: async () => posts2 } : f0(u); const x = await call({ q: 'pork ' + k, n: '2', sites: 'spendwithpennies', rated: '1', debug: '1' }); why[k] = x.body.items.length + ' ' + (x.body.pages[0] || {}).why; global.fetch = f0; }
  ok(JSON.stringify(why) === '{"few":"0 few","low":"0 low","reviews":"0 rating","none":"0 rating"}', 'rated: too few, too low, only a review count, and no rating are all left out -> ' + JSON.stringify(why));
  console.log(fails ? '\n' + fails + ' FAILED' : '\nAll discover tests passed');
  process.exit(fails ? 1 : 0);
})();
