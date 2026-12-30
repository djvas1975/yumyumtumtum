// yumyumtumtum recipe discovery.
// GET /api/discover?q=chicken+enchiladas  ->  matching recipes from free recipe sites
// GET /api/discover                       ->  the newest recipes from those sites
// Optional: sites=delish,tasty (only these sites), n=8 (per site), debug=1 (how each site answered),
//           rated=1 (3.0: only recipes whose own page shows 4.5+ stars from 50+ ratings; reads up to 30 pages)
//
// Each item: { title, url, image, source, sourceName, by }
// The phone app ranks these by what Dave likes; this only gathers them.

const { cors, fetchText, decode, clean } = require('../lib/parse');

const enc = encodeURIComponent;
const SITE_TIMEOUT = 8000;

// page: the site's own search results page, read like a browser would
// wp:   the site's built-in WordPress search
const MEX = /mexican|taco|enchilada|salsa|tamale|pozole|birria|carnitas|burrito|quesadilla|tex[- ]mex|elote|churro|mole|fajita|tostada|chilaquiles|menudo|horchata|tortilla/;
const CHI = /chinese|asian|stir[- ]?fry|fried rice|dumpling|lo mein|chow mein|wonton|noodle|szechuan|sichuan|cantonese|bao|kung pao|orange chicken|egg roll/;
const JAP = /japanese|asian|ramen|sushi|teriyaki|katsu|miso|udon|tempura|gyoza|donburi|onigiri/;
const KOR = /korean|asian|bulgogi|kimchi|bibimbap|gochujang|japchae|tteok/;
const THAI = /thai|asian|curry|pad |tom yum|tom kha|larb|satay|basil chicken/;
const VIET = /vietnamese|asian|pho|banh mi|bun |spring roll|lemongrass/;
const INDIAN = /indian|curry|masala|tikka|biryani|dal|daal|paneer|naan|korma|tandoori|samosa|chana/;
const GREEK = /greek|mediterranean|gyro|souvlaki|spanakopita|moussaka|tzatziki|hummus|falafel|middle eastern|lebanese/;
const SOUTH = /southern|soul|cajun|creole|gumbo|jambalaya|fried chicken|collard|cornbread|biscuit|grits|mac and cheese|smothered|oxtail|dumplings/;
const FIL = /filipino|pinoy|adobo|lumpia|pancit|sinigang|asian/;
const BAKE = /bak|cake|cookie|bread|pie|brownie|muffin|dessert|cheesecake|cupcake|biscuit|roll|pastry/;

const SOURCES = [
  { id: 'delish', name: 'Delish', kind: 'page', core: true, home: 'https://www.delish.com',
    search: q => 'https://www.delish.com/search/?q=' + enc(q), latest: 'https://www.delish.com/cooking/recipe-ideas/',
    link: /^\/cooking\/recipe-ideas\/a\d{4,}\/[a-z0-9-]+\/?$/ },
  { id: 'pioneerwoman', name: 'The Pioneer Woman', kind: 'page', core: true, home: 'https://www.thepioneerwoman.com',
    search: q => 'https://www.thepioneerwoman.com/search/?q=' + enc(q), latest: 'https://www.thepioneerwoman.com/food-cooking/recipes/',
    link: /^\/food-cooking\/(recipes|meals-menus)\/a\d{4,}\/[a-z0-9-]+\/?$/ },
  { id: 'tasty', name: 'Tasty', kind: 'page', core: true, home: 'https://tasty.co',
    search: q => 'https://tasty.co/search?q=' + enc(q), latest: 'https://tasty.co/latest',
    link: /^\/recipe\/[a-z0-9-]+\/?$/ },
  { id: 'recipetineats', name: 'RecipeTin Eats', kind: 'wp', core: true, home: 'https://www.recipetineats.com' },
  { id: 'spendwithpennies', name: 'Spend With Pennies', kind: 'wp', core: true, home: 'https://www.spendwithpennies.com' },
  { id: 'cafedelites', name: 'Cafe Delites', kind: 'wp', core: true, home: 'https://cafedelites.com' },
  { id: 'damndelicious', name: 'Damn Delicious', kind: 'wp', core: true, home: 'https://damndelicious.net' },
  { id: 'pinchofyum', name: 'Pinch of Yum', kind: 'wp', core: true, home: 'https://pinchofyum.com' },
  { id: 'onceuponachef', name: 'Once Upon a Chef', kind: 'wp', core: true, home: 'https://www.onceuponachef.com' },
  { id: 'jocooks', name: 'Jo Cooks', kind: 'wp', core: true, home: 'https://www.jocooks.com' },
  // cuisine specialists, asked when the search mentions their kind of food
  { id: 'mexicanplease', name: 'Mexican Please', kind: 'wp', home: 'https://www.mexicanplease.com', topics: MEX },
  { id: 'mexicoinmykitchen', name: 'Mexico in My Kitchen', kind: 'wp', home: 'https://www.mexicoinmykitchen.com', topics: MEX, blockPages: true }, // its recipe pages turn servers away
  { id: 'maricruzavalos', name: 'Maricruz Avalos', kind: 'wp', home: 'https://www.maricruzavalos.com', topics: MEX },
  { id: 'thewoksoflife', name: 'The Woks of Life', kind: 'wp', home: 'https://thewoksoflife.com', topics: CHI },
  { id: 'omnivorescookbook', name: 'Omnivore’s Cookbook', kind: 'wp', home: 'https://omnivorescookbook.com', topics: CHI },
  { id: 'pickledplum', name: 'Pickled Plum', kind: 'wp', home: 'https://pickledplum.com', topics: JAP },
  { id: 'chopstickchronicles', name: 'Chopstick Chronicles', kind: 'wp', home: 'https://www.chopstickchronicles.com', topics: JAP },
  { id: 'koreanbapsang', name: 'Korean Bapsang', kind: 'wp', home: 'https://www.koreanbapsang.com', topics: KOR },
  { id: 'beyondkimchee', name: 'Beyond Kimchee', kind: 'wp', home: 'https://www.beyondkimchee.com', topics: KOR },
  { id: 'rachelcooksthai', name: 'Rachel Cooks Thai', kind: 'wp', home: 'https://rachelcooksthai.com', topics: THAI },
  { id: 'thaicaliente', name: 'Thai Caliente', kind: 'wp', home: 'https://www.thaicaliente.com', topics: THAI },
  { id: 'hungryinthailand', name: 'Hungry in Thailand', kind: 'wp', home: 'https://hungryinthailand.com', topics: THAI },
  { id: 'vietworldkitchen', name: 'Viet World Kitchen', kind: 'wp', home: 'https://www.vietworldkitchen.com', topics: VIET },
  { id: 'hungryhuy', name: 'Hungry Huy', kind: 'wp', home: 'https://www.hungryhuy.com', topics: VIET },
  { id: 'panlasangpinoy', name: 'Panlasang Pinoy', kind: 'wp', home: 'https://panlasangpinoy.com', topics: FIL },
  { id: 'cookwithmanali', name: 'Cook with Manali', kind: 'wp', home: 'https://www.cookwithmanali.com', topics: INDIAN },
  { id: 'pipingpotcurry', name: 'Piping Pot Curry', kind: 'wp', home: 'https://www.pipingpotcurry.com', topics: INDIAN },
  { id: 'ministryofcurry', name: 'Ministry of Curry', kind: 'wp', home: 'https://ministryofcurry.com', topics: INDIAN },
  { id: 'mygreekdish', name: 'My Greek Dish', kind: 'wp', home: 'https://www.mygreekdish.com', topics: GREEK },
  { id: 'dimitrasdishes', name: 'Dimitras Dishes', kind: 'wp', home: 'https://www.dimitrasdishes.com', topics: GREEK },
  { id: 'iheartrecipes', name: 'I Heart Recipes', kind: 'wp', home: 'https://iheartrecipes.com', topics: SOUTH },
  { id: 'divascancook', name: 'Divas Can Cook', kind: 'wp', home: 'https://divascancook.com', topics: SOUTH },
  { id: 'handletheheat', name: 'Handle the Heat', kind: 'wp', home: 'https://handletheheat.com', topics: BAKE },
  // general home-cooking blogs that answer (checked Sept 27, 2026): used by What can I cook and Discover searches
  { id: 'chefsavvy', name: 'Chef Savvy', kind: 'wp', home: 'https://chefsavvy.com', wide: true },
  { id: 'saltandlavender', name: 'Salt & Lavender', kind: 'wp', home: 'https://www.saltandlavender.com', wide: true },
  { id: 'inspiredtaste', name: 'Inspired Taste', kind: 'wp', home: 'https://www.inspiredtaste.net', wide: true },
  { id: 'jessicagavin', name: 'Jessica Gavin', kind: 'wp', home: 'https://www.jessicagavin.com', wide: true },
  { id: 'southernbite', name: 'Southern Bite', kind: 'wp', home: 'https://southernbite.com', wide: true },
  { id: 'thegirlwhoateeverything', name: 'The Girl Who Ate Everything', kind: 'wp', home: 'https://www.the-girl-who-ate-everything.com', wide: true },
  { id: 'bakerbynature', name: 'Baker by Nature', kind: 'wp', home: 'https://bakerbynature.com', topics: BAKE },
  { id: 'carlsbadcravings', name: 'Carlsbad Cravings', kind: 'wp', home: 'https://carlsbadcravings.com', wide: true },
  { id: 'kristineskitchen', name: 'Kristine’s Kitchen', kind: 'wp', home: 'https://kristineskitchenblog.com', wide: true },
  { id: 'lifeinthelofthouse', name: 'Life In The Lofthouse', kind: 'wp', home: 'https://life-in-the-lofthouse.com', wide: true },
  { id: 'recipesfromapantry', name: 'Recipes From A Pantry', kind: 'wp', home: 'https://recipesfromapantry.com', wide: true },
  { id: 'sixsistersstuff', name: 'Six Sisters’ Stuff', kind: 'wp', home: 'https://www.sixsistersstuff.com', wide: true },
  { id: 'skinnytaste', name: 'Skinnytaste', kind: 'wp', home: 'https://www.skinnytaste.com', wide: true },
  { id: 'joyfulhealthyeats', name: 'Joyful Healthy Eats', kind: 'wp', home: 'https://www.joyfulhealthyeats.com', wide: true },
  { id: 'theanthonykitchen', name: 'The Anthony Kitchen', kind: 'wp', home: 'https://www.theanthonykitchen.com', wide: true },
  { id: 'coopcancook', name: 'Coop Can Cook', kind: 'wp', home: 'https://coopcancook.com', wide: true },
  { id: 'butterbeready', name: 'Butter Be Ready', kind: 'wp', home: 'https://butterbeready.com', wide: true },
  // added Nov 21, 2026 (answered both checks from Vercel, "chicken" and "tamales")
  { id: 'chicanoeats', name: 'Chicano Eats', kind: 'wp', home: 'https://chicanoeats.com', topics: MEX },
  { id: 'mexicanfoodjournal', name: 'Mexican Food Journal', kind: 'wp', home: 'https://mexicanfoodjournal.com', topics: MEX },
  { id: 'mylatinatable', name: 'My Latina Table', kind: 'wp', home: 'https://www.mylatinatable.com', topics: MEX },
  { id: 'foxyfolksy', name: 'Foxy Folksy', kind: 'wp', home: 'https://www.foxyfolksy.com', topics: FIL },
  { id: 'livewellbakeoften', name: 'Live Well Bake Often', kind: 'wp', home: 'https://www.livewellbakeoften.com', topics: BAKE },
  { id: 'thecountrycook', name: 'The Country Cook', kind: 'wp', home: 'https://www.thecountrycook.net', wide: true },
  { id: 'ambitiouskitchen', name: 'Ambitious Kitchen', kind: 'wp', home: 'https://www.ambitiouskitchen.com', wide: true },
  { id: 'aspicyperspective', name: 'A Spicy Perspective', kind: 'wp', home: 'https://www.aspicyperspective.com', wide: true },
  { id: 'blessthismess', name: 'Bless This Mess', kind: 'wp', home: 'https://www.blessthismessplease.com', wide: true },
  { id: 'dinnersdishes', name: 'Dinners, Dishes, and Desserts', kind: 'wp', home: 'https://dinnersdishesanddesserts.com', wide: true },
  { id: 'laurenslatest', name: 'Lauren’s Latest', kind: 'wp', home: 'https://laurenslatest.com', wide: true },
  { id: 'loveandlemons', name: 'Love and Lemons', kind: 'wp', home: 'https://www.loveandlemons.com', wide: true },
  { id: 'mommyshomecooking', name: 'Mommy’s Home Cooking', kind: 'wp', home: 'https://mommyshomecooking.com', wide: true },
  { id: 'simplydelicious', name: 'Simply Delicious', kind: 'wp', home: 'https://www.simply-delicious-food.com', wide: true },
  { id: 'theendlessmeal', name: 'The Endless Meal', kind: 'wp', home: 'https://www.theendlessmeal.com', wide: true },
  { id: 'thekitchenmagpie', name: 'The Kitchen Magpie', kind: 'wp', home: 'https://www.thekitchenmagpie.com', wide: true },
  // Edamam's free Developer plan (developer.edamam.com/meal-planner-api, checked Nov 21, 2026): over 2 million recipes from
  // across the web, including big sites that turn this server away (Food Network, Allrecipes...). Off until Dave adds his own
  // EDAMAM_APP_ID and EDAMAM_APP_KEY in Vercel. Its terms: only searches a person asks for (Discover, holiday and category
  // ideas, not What can I cook's bulk reading), and "Powered by Edamam" shown with the results (the app does that).
  { id: 'edamam', name: 'Edamam', kind: 'edamam', keyed: true },
];
// Food Network, Allrecipes, Simply Recipes, Serious Eats and some blogs turn servers away, so they're left out here.
// Tried Nov 21, 2026 and blocked (403) from Vercel: A Couple Cooks, Baking a Moment, Brown Eyed Baker, Cookie and Kate,
// Downshiftology, Favorite Family Recipes, Feel Good Foodie, Iowa Girl Eats, Just a Taste, Muy Delish, Rasa Malaysia,
// Real Housemoms, Shugary Sweets, The BakerMama, The Recipe Rebel, Wholesome Yum. Answered only some of the time (left
// out): Kawaling Pinoy, House of Nash Eats, Julie Blanner, Southern Plate, Taste and Tell, The Cookie Rookie.
// The app offers a button to search them in the browser instead, and reading a single recipe from them still works.

module.exports = async (req, res) => {
  if (!cors(req, res)) return;
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  const qp = req.query || {};
  const q = clean(String(qp.q || '')).slice(0, 80);
  const n = Math.max(1, Math.min(15, parseInt(qp.n, 10) || 8));
  const want = String(qp.sites || '').split(',').map(s => s.trim()).filter(Boolean);
  const debug = !!qp.debug;
  const limit = debug && qp.wait ? Math.min(25000, parseInt(qp.wait, 10) || SITE_TIMEOUT) : SITE_TIMEOUT;
  let sources;
  if (want.length) sources = SOURCES.filter(s => want.includes(s.id) || (s.trial && want.includes('trial')));
  else if (qp.all) sources = SOURCES.filter(s => !s.trial);
  else sources = SOURCES.filter(s => !s.trial && (s.core || s.wide || (s.keyed && q && keyOn(s)) || (q && s.topics && s.topics.test(q.toLowerCase()))));

  if (qp.op === 'verify') { // which sites publish ratings, checked on their real pages (at most 12 sites and 6 pages each)
    const l = sources.filter(s => s.kind !== 'edamam').slice(0, 12);
    res.setHeader('Cache-Control', 'no-store'); res.status(200).json({ ok: true, at: new Date().toISOString(), sites: await verify(l, 6) }); return;
  }
  const mine = qp.rated ? mineSites(qp.mine) : [];
  if (qp.rated) { // only the sites whose pages were checked and publish ratings (lib/quality.js ACTIVE), and the person's own
    const Y = require('../lib/quality'); if (Y.ACTIVE && !want.length) sources = sources.filter(s => s.kind === 'edamam' || Y.ACTIVE.includes(Y.hostOf(s.home)));
    sources = sources.concat(mine);
  }
  const report = [];
  const lists = await Promise.all(sources.map(async s => {
    const t0 = Date.now();
    const trace = debug ? [] : null;
    try {
      const items = await withTimeout(readSource(s, q, n, trace), limit);
      if (debug) report.push({ id: s.id, ms: Date.now() - t0, count: items.length, sample: items.slice(0, 2).map(x => x.url + ' | ' + x.title + ' | ' + (x.image ? 'photo' : 'no photo')), trace });
      return items;
    } catch (e) {
      if (debug) report.push({ id: s.id, ms: Date.now() - t0, count: 0, error: e.message, trace });
      return [];
    }
  }));
  // take turns between sites so no one site crowds the rest out
  const items = [], seen = new Set();
  for (let i = 0; i < n; i++) for (const l of lists) {
    const it = l[i];
    if (!it || seen.has(it.url)) continue;
    seen.add(it.url);
    items.push(String(it.source).indexOf('my:') === 0 ? Object.assign({}, it, { mine: true }) : it);
  }
  res.setHeader('Cache-Control', debug ? 'no-store' : 's-maxage=21600, stale-while-revalidate=86400');
  if (qp.rated) {
    const r = await rated(items, q, debug, mine.map(s => s.name));
    const o = { ok: true, q, rated: true, items: r.items, read: r.read, found: items.length };
    if (debug) { o.report = report.sort((a, b) => a.id.localeCompare(b.id)); o.pages = r.pages; }
    res.status(200).json(o); return;
  }
  const out = { ok: true, q, items };
  if (debug) out.report = report.sort((a, b) => a.id.localeCompare(b.id));
  res.status(200).json(out);
};

async function readSource(s, q, n, trace) {
  if (s.kind === 'wp') return fromWordPress(s, q, n, trace);
  if (s.kind === 'edamam') return fromEdamam(s, q, n, trace);
  const url = q ? s.search(q) : s.latest;
  const { text } = await fetchText(url, { trace });
  return cardsFromPage(text, s).slice(0, n);
}

/* ---------- a site's own search results page ---------- */
function cardsFromPage(html, s) {
  const re = /<a\b[^>]*?\bhref\s*=\s*["']([^"'#]+)["'][^>]*>/gi;
  const hits = [];
  let m;
  while ((m = re.exec(html))) {
    let abs;
    try { abs = new URL(decode(m[1]), s.home); } catch (e) { continue; }
    if (abs.hostname.replace(/^www\./, '') !== new URL(s.home).hostname.replace(/^www\./, '')) continue;
    if (!s.link.test(abs.pathname)) continue;
    hits.push({ url: s.home + abs.pathname, tag: m[0], at: m.index });
  }
  const out = [];
  const done = new Set();
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (done.has(h.url)) continue;
    done.add(h.url);
    // this card's html: from its first link to the next card's link
    let j = i + 1;
    while (j < hits.length && hits[j].url === h.url) j++;
    const seg = html.slice(h.at, Math.min(j < hits.length ? hits[j].at : html.length, h.at + 6000));
    const all = hits.filter(x => x.url === h.url).map(x => x.tag).join(' ');
    const title = cardTitle(all, seg, h.url);
    if (!title || ROUNDUP.test(title)) continue;
    out.push({ title, url: h.url, image: cardImage(seg), source: s.id, sourceName: s.name, by: '' });
  }
  return out;
}
function cardTitle(tags, seg, url) {
  const attr = name => { const m = tags.match(new RegExp('\\b' + name + '\\s*=\\s*"([^"]{3,160})"', 'i')); return m ? m[1] : ''; };
  let t = attr('data-vars-ga-call-to-action') || attr('aria-label') || attr('title');
  if (!t) {
    const m = seg.match(/<(h[1-6]|span|div|p)\b[^>]*class=["'][^"']*(title|headline|name)[^"']*["'][^>]*>([\s\S]{3,300}?)<\/\1>/i);
    if (m) t = m[3];
  }
  if (!t) { const m = seg.match(/<img\b[^>]*\balt=["']([^"']{3,160})["']/i); if (m) t = m[1]; }
  t = clean(decode(String(t).replace(/<[^>]+>/g, ' ')));
  if (!t || /^(read more|view recipe|get the recipe|save|image)$/i.test(t)) t = slugTitle(url);
  return t.slice(0, 140);
}
function cardImage(seg) {
  const re = /\b(?:data-src|data-lazy-src|src|data-srcset|srcset)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(seg))) {
    // srcset: pick the size nearest a phone-card width
    const opts = decode(m[1]).trim().split(/,\s+(?=https?:)/).map(x => { const p = x.trim().split(/\s+/); return { u: p[0], w: parseInt(p[1], 10) || 0 }; });
    const first = (opts.length > 1 ? opts.slice().sort((a, b) => Math.abs(a.w - 640) - Math.abs(b.w - 640))[0] : opts[0]).u;
    if (!/^https?:\/\//.test(first)) continue;
    if (/\.svg(\?|$)|\/icons?\/|sprite|logo|avatar|placeholder|blank\.gif|data:image/i.test(first)) continue;
    if (/\.(jpe?g|png|webp|avif)(\?|$)/i.test(first) || /hips\.hearstapps\.com|img\.buzzfeed\.com|\/images?\//i.test(first)) return first;
  }
  return '';
}

/* ---------- WordPress recipe blogs ---------- */
async function fromWordPress(s, q, n, trace) {
  const url = s.home + '/wp-json/wp/v2/posts?per_page=' + Math.min(20, n + 4)
    + (q ? '&search=' + enc(q) + '&orderby=relevance' : '')
    + '&_embed=wp:featuredmedia&_fields=link,title,date,jetpack_featured_media_url,yoast_head_json.og_image,_links,_embedded';
  const { text } = await fetchText(url, { trace, headers: { Accept: 'application/json' } });
  let arr;
  try { arr = JSON.parse(text); } catch (e) { throw new Error('Not a recipe list.'); }
  if (!Array.isArray(arr)) throw new Error('Not a recipe list.');
  return arr.map(p => {
    const og = p.yoast_head_json && Array.isArray(p.yoast_head_json.og_image) && p.yoast_head_json.og_image[0];
    const fm = p._embedded && Array.isArray(p._embedded['wp:featuredmedia']) && p._embedded['wp:featuredmedia'][0];
    const sizes = (fm && fm.media_details && fm.media_details.sizes) || {};
    const pick = sizes.medium_large || sizes.large || sizes['1536x1536'] || sizes.full || null;
    return {
      title: clean(decode(String((p.title && p.title.rendered) || '').replace(/<[^>]+>/g, ' '))),
      url: p.link, image: (pick && pick.source_url) || p.jetpack_featured_media_url || (og && og.url) || (fm && fm.source_url) || '',
      source: s.id, sourceName: s.name, by: ''
    };
  }).filter(x => x.title && x.url && !ROUNDUP.test(x.title)).slice(0, n);
}
/* ---------- Edamam (Dave's own free keys) ---------- */
const keyOn = s => s.kind === 'edamam' ? !!(process.env.EDAMAM_APP_ID && process.env.EDAMAM_APP_KEY) : false;
// recipe sites that need a paid subscription to see the recipe
const PAYWALL = /(^|\.)(nytimes\.com|americastestkitchen\.com|cooksillustrated\.com|cookscountry\.com|washingtonpost\.com|wsj\.com)$/;
async function fromEdamam(s, q, n, trace) {
  const id = process.env.EDAMAM_APP_ID, key = process.env.EDAMAM_APP_KEY;
  if (!id || !key) throw new Error('Off: needs EDAMAM_APP_ID and EDAMAM_APP_KEY in Vercel.');
  if (!q) return []; // Edamam only searches
  const url = 'https://api.edamam.com/api/recipes/v2?type=public&q=' + enc(q) + '&app_id=' + enc(id) + '&app_key=' + enc(key)
    + ['label', 'url', 'image', 'images', 'source'].map(f => '&field=' + f).join('');
  let text;
  try {
    // no trace here: the address has the key in it, and debug answers are public
    ({ text } = await fetchText(url, { headers: { Accept: 'application/json', 'Edamam-Account-User': process.env.EDAMAM_USER || 'yumyum' } }));
  } catch (e) {
    if (trace) trace.push('edamam failed: ' + String(e.message || e).replace(key, '•••'));
    throw new Error(String(e.message || e).replace(key, '•••'));
  }
  let j;
  try { j = JSON.parse(text); } catch (e) { throw new Error('Not a recipe list.'); }
  const hits = Array.isArray(j.hits) ? j.hits : [];
  if (trace) trace.push('edamam ' + hits.length + ' hits for "' + q + '"');
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  return hits.map(h => h && h.recipe).filter(Boolean).map(r => {
    const im = r.images || {};
    return {
      title: clean(decode(String(r.label || ''))).slice(0, 140),
      url: String(r.url || ''),
      image: (im.LARGE && im.LARGE.url) || (im.REGULAR && im.REGULAR.url) || r.image || '',
      source: 'edamam', sourceName: clean(String(r.source || '')) || host(r.url), by: 'edamam'
    };
  }).filter(x => x.title && /^https?:\/\//.test(x.url) && host(x.url) && !PAYWALL.test(host(x.url)) && !ROUNDUP.test(x.title)).slice(0, n);
}

// "25 Best Chicken Recipes", gift guides, meal plans: not a single recipe
const ROUNDUP = /^(over |top |the |our )?\d+\+?\s|\b(recipes|ideas|roundup|round-up|meal plan|gift guide|giveaway|what i ate|favorites of|best of \d{4}|menu|everything you need to know|guide to|lunchbox|freezer stash|what (is|are) )\b|^what (is|are)\b|\?$/i;

/* ---------- helpers ---------- */
const SMALL = new Set(['a', 'an', 'and', 'or', 'the', 'of', 'with', 'in', 'on', 'for', 'to', 'at', 'by', 'de', 'la', 'con', 'y']);
function titleCase(s) {
  return s.trim().split(/\s+/).map((w, i) => (i && SMALL.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
function slugTitle(u) {
  try {
    const parts = new URL(u).pathname.split('/').filter(Boolean);
    return titleCase(parts[parts.length - 1].replace(/-recipe$/, '').replace(/-/g, ' '));
  } catch (e) { return ''; }
}
function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('Took too long.')), ms); })]).finally(() => clearTimeout(t));
}

// rated=1 (3.0): read the most promising recipes' own pages for the rating and rating count they publish, and answer only
// with the ones that meet Discover's rule (4.5 of 5 or better from 50 or more ratings, lib/quality.js). The phone checks
// again. A page that can't be read, that gives no count of ratings, or that sends the reader on to another site, is left
// out; nothing is filled in. extra: the person's own sites (mine=), asked and read under the same rule.
const RATED_READ = 48, RATED_PER_SITE = 4, RATED_PAGE = 7000;
async function rated(items, q, debug, extra) {
  const YQual = require('../lib/quality'), { quickRecipe } = require('./cook'), approved = YQual.SITES.concat(extra || []);
  const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2).map(w => w.length > 4 ? w.replace(/(es|s)$/, '') : w);
  const blocked = new Set(SOURCES.filter(s => s.blockPages).map(s => s.id)), per = {}, pick = [], live = new Set(YQual.ACTIVE || []);
  // sites whose pages were checked and do publish a count of ratings are read first
  const score = it => { const t = it.title.toLowerCase(); return words.filter(w => t.includes(w)).length + (live.has(YQual.hostOf(it.url)) || it.mine ? 1.5 : 0); };
  items.map((it, i) => ({ it, s: score(it) * 10 - i / 50 })).sort((a, b) => b.s - a.s).forEach(({ it }) => {
    if (pick.length >= RATED_READ || blocked.has(it.source) || (per[it.source] || 0) >= RATED_PER_SITE) return;
    if (!approved.includes(YQual.hostOf(it.url))) return;
    per[it.source] = (per[it.source] || 0) + 1; pick.push(it);
  });
  const pages = [];
  const got = await Promise.all(pick.map(async it => {
    try {
      const r = await withTimeout(quickRecipe(it.url, approved), RATED_PAGE);
      const x = Object.assign({}, it, { url: r.url || it.url, image: it.image || r.image, rating: r.rating, category: r.category, cuisine: r.cuisine, totalTime: r.totalTime, servings: r.servings });
      const c = r.moved ? { ok: false, why: r.moved } : YQual.check(x, { approved });
      if (debug) pages.push({ url: it.url, rating: r.rating, ok: c.ok, why: c.why });
      return c.ok ? x : null;
    } catch (e) { if (debug) pages.push({ url: it.url, error: e.message }); return null; }
  }));
  const seen = new Set();
  return { items: got.filter(x => x && !seen.has(YQual.canon(x.url)) && seen.add(YQual.canon(x.url))), read: pick.length, pages };
}
// the person's own sites (the ones their saved recipes came from, sent as plain host names): searched through the same open
// WordPress door as the others. A site that doesn't have it, or says no, is left alone
const NOT_MINE = /(?:^|\.)(?:tiktok|instagram|facebook|fb|youtube|youtu|pinterest|pin|google|twitter|x|reddit|github|vercel|amazon|apple|microsoft)\.[a-z.]+$/;
function mineSites(v) {
  const YQual = require('../lib/quality'), have = new Set(SOURCES.map(s => { try { return new URL(s.home).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }));
  return [].concat(v || []).flatMap(x => String(x).split(',')).map(h => YQual.hostOf('https://' + h.trim())).filter((h, i, a) => h && a.indexOf(h) === i && !have.has(h) && !NOT_MINE.test(h) && !PAYWALL.test(h)).slice(0, 6)
    .map(h => ({ id: 'my:' + h, name: h, home: 'https://' + h, kind: 'wp', mine: true }));
}
// op=verify: does a site's own recipe page publish a rating and a count? Used to decide which sites are turned on
async function verify(list, n) {
  const YQual = require('../lib/quality'), { quickRecipe } = require('./cook');
  return Promise.all(list.map(async s => {
    const o = { id: s.id, host: new URL(s.home).hostname.replace(/^www\./, ''), found: 0, read: 0, rated: 0, pass: 0, sample: [] };
    try {
      const its = (await Promise.all(['', 'chicken', 'cake'].map(q => withTimeout(readSource(s, q, 6, null), 8000).catch(e => { o.error = e.message; return []; })))).flat(), seen = new Set();
      const l = its.filter(x => !seen.has(x.url) && seen.add(x.url)); o.found = l.length; if (l.length) delete o.error;
      // spread over the list: the newest ones rarely have ratings yet
      const pick = l.filter((x, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n);
      await Promise.all(pick.map(async x => { try { const r = await withTimeout(quickRecipe(x.url), 8000); o.read++; if (r.moved) o.moved = r.moved; if (r.rating) { o.rated++; if (YQual.check({ url: r.url, rating: r.rating }, { approved: YQual.SITES }).ok) o.pass++; if (o.sample.length < 2) o.sample.push({ url: r.url, value: r.rating.value, best: r.rating.best, count: r.rating.count }); } } catch (e) { o.error = e.message; } }));
    } catch (e) { o.error = e.message; }
    return o;
  }));
}
module.exports.SOURCES = SOURCES;
module.exports.cardsFromPage = cardsFromPage;
module.exports.readSource = readSource;
module.exports.mineSites = mineSites;
