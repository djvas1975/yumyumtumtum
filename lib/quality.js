// Discover's acceptance rules (3.0): which found recipes may be shown. Plain functions, no network and no screen.
//   YQual.check(item, opts)  -> {ok, why, stars}   why: 'link' | 'source' | 'video' | 'rating' | 'count' | 'low' | 'few' | 'stale' | 'saved' | 'blocked'
//   YQual.select(items, opts) -> {items, hidden: {why: n}}   the ones that pass, best match first, each recipe once
// item: {url, title, rating: {value, best, count, at}, video?, videoOnly?}. rating.count must be the page's own number of
// RATINGS. A missing one is never filled in from reviews, likes or views, and nothing is rounded up to pass.
/* ---- quality: what Discover may show ---- */
const YQual = (function () {
  'use strict';
  // the sites Discover may show recipes from: the ones YumYum already searched before 3.0 (api/discover.js SOURCES;
  // tests/quality.test.js keeps the two the same). A recipe still needs the rating and the count from its own page
  const SITES = [
    'ambitiouskitchen.com', 'aspicyperspective.com', 'bakerbynature.com', 'beyondkimchee.com', 'blessthismessplease.com',
    'butterbeready.com', 'cafedelites.com', 'carlsbadcravings.com', 'chefsavvy.com', 'chicanoeats.com',
    'chopstickchronicles.com', 'cookwithmanali.com', 'coopcancook.com', 'damndelicious.net', 'delish.com',
    'dimitrasdishes.com', 'dinnersdishesanddesserts.com', 'divascancook.com', 'foxyfolksy.com', 'handletheheat.com',
    'hungryhuy.com', 'hungryinthailand.com', 'iheartrecipes.com', 'inspiredtaste.net', 'jessicagavin.com', 'jocooks.com',
    'joyfulhealthyeats.com', 'koreanbapsang.com', 'kristineskitchenblog.com', 'laurenslatest.com',
    'life-in-the-lofthouse.com', 'livewellbakeoften.com', 'loveandlemons.com', 'maricruzavalos.com',
    'mexicanfoodjournal.com', 'mexicanplease.com', 'mexicoinmykitchen.com', 'ministryofcurry.com',
    'mommyshomecooking.com', 'mygreekdish.com', 'mylatinatable.com', 'omnivorescookbook.com', 'onceuponachef.com',
    'panlasangpinoy.com', 'pickledplum.com', 'pinchofyum.com', 'pipingpotcurry.com', 'rachelcooksthai.com',
    'recipesfromapantry.com', 'recipetineats.com', 'saltandlavender.com', 'simply-delicious-food.com',
    'sixsistersstuff.com', 'skinnytaste.com', 'southernbite.com', 'spendwithpennies.com', 'tasty.co', 'thaicaliente.com',
    'the-girl-who-ate-everything.com', 'theanthonykitchen.com', 'thecountrycook.net', 'theendlessmeal.com',
    'thekitchenmagpie.com', 'thepioneerwoman.com', 'thewoksoflife.com', 'vietworldkitchen.com'
  ];
  // Checked Dec 27, 2026 from Vercel (api/discover op=verify, up to 6 of each site's own recipe pages). Turned off for now:
  // blocked us: Damn Delicious, Mexico in My Kitchen, Divas Can Cook, The Country Cook, Ambitious Kitchen. No count of
  // ratings on the pages read: the rest here. A site comes back when a new check finds ratings on it.
  const OFF = ['ambitiouskitchen.com', 'blessthismessplease.com', 'butterbeready.com', 'coopcancook.com', 'damndelicious.net', 'delish.com', 'dimitrasdishes.com',
    'divascancook.com', 'inspiredtaste.net', 'joyfulhealthyeats.com', 'mexicoinmykitchen.com', 'mygreekdish.com', 'pickledplum.com', 'pinchofyum.com',
    'sixsistersstuff.com', 'thecountrycook.net', 'theendlessmeal.com', 'thepioneerwoman.com', 'vietworldkitchen.com'];
  const ACTIVE = SITES.filter(s => OFF.indexOf(s) < 0);
  // the rating a recipe page publishes for that recipe (schema.org aggregateRating). ratingCount only: a review count is
  // a different number, so a page that gives just that has no rating count here
  function fromPage(ar, at) {
    const r = Array.isArray(ar) ? ar[0] : ar; if (!r || typeof r !== 'object') return null;
    const n = v => { const s = String(v == null ? '' : v).trim().replace(/^(\d{1,3}(?:,\d{3})+)$/, m => m.replace(/,/g, '')); return /^\d+(?:\.\d+)?$/.test(s) ? +s : NaN; };
    const value = n(r.ratingValue), count = n(r.ratingCount), best = r.bestRating == null || r.bestRating === '' ? 5 : n(r.bestRating);
    if (!(value > 0) || !(count > 0) || Math.floor(count) !== count || !(best > 0)) return null;
    return { value: value, best: best, count: count, at: at || new Date().toISOString() };
  }
  // is a rating read on the page `to` really this recipe's? Every address on the way has to be on an approved site, the page
  // has to be on the site the idea came from, and the recipe card has to be about that page (a card can name another one)
  function sameSite(a, b) { const x = hostOf(a), y = hostOf(b); return !!x && !!y && (x === y || x.endsWith('.' + y) || y.endsWith('.' + x)); }
  function provenance(hops, card, approved) {
    const h = (hops || []).filter(Boolean), end = h[h.length - 1]; if (!end || !canon(end)) return { ok: false, why: 'link', url: '' };
    if (h.some(u => !onList(hostOf(u), approved))) return { ok: false, why: 'left', url: canon(end) }; // sent through, or on to, a site nobody approved
    if (!sameSite(h[0], end)) return { ok: false, why: 'moved', url: canon(end) }; // ended on another site, approved or not: not its rating
    if (canon(h[0]) !== canon(end) && !/[^/]/.test(new URL(end).pathname)) return { ok: false, why: 'home', url: canon(end) }; // the recipe is gone and the front page came instead
    const named = [card && card.url, card && card.mainEntityOfPage && (card.mainEntityOfPage['@id'] || card.mainEntityOfPage.url || card.mainEntityOfPage)].filter(u => typeof u === 'string' && /^https?:/.test(u));
    if (named.some(u => !sameSite(u, end))) return { ok: false, why: 'card', url: canon(end) }; // the card says it's another site's recipe
    return { ok: true, why: '', url: end };
  }
  const MIN = { stars: 4.5, count: 50, days: 30 };
  const SCALES = [5, 10, 100]; // published scales that can be read as stars
  const num = v => (typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(v) ? +v : NaN);
  function stars(r) {
    if (!r) return NaN;
    const v = num(r.value), best = r.best == null ? 5 : num(r.best);
    if (!(v > 0) || SCALES.indexOf(best) < 0 || v > best) return NaN;
    return v / best * 5;
  }
  // one address for one recipe: https, no www, tracking codes or #part; '' when it isn't a plain public web address
  function canon(u) {
    let x; try { x = new URL(String(u || '')); } catch (e) { return ''; }
    if (!/^https?:$/.test(x.protocol) || x.username || x.password || x.port) return '';
    const h = x.hostname.toLowerCase().replace(/^www\./, '');
    if (!/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(h) || /\.(?:local|internal|localhost|home|lan)$/.test(h)) return '';
    // each name and value is encoded again on its own, so "a=1%26b=2" (one value, "1&b=2") is never "a=1&b=2" (two)
    const q = Array.from(x.searchParams).filter(p => !/^(?:utm_|fbclid|gclid|igsh|si$|ref$|mc_)/i.test(p[0])).map(p => p.map(encodeURIComponent).join('=')).sort().join('&');
    return h + (plainPath(x.pathname).replace(/\/+$/, '') || '/') + (q ? '?' + q : '');
  }
  // %7E and ~ are one character (RFC 3986: unreserved ones never need encoding); an encoded slash stays an encoded slash
  function plainPath(p) { return p.replace(/%[0-9a-f]{2}/gi, m => { const c = String.fromCharCode(parseInt(m.slice(1), 16)); return /[A-Za-z0-9._~-]/.test(c) ? c : m.toUpperCase(); }); }
  const hostOf = u => canon(u).split(/[/?]/)[0];
  const onList = (h, set) => !!h && Array.from(set || []).some(d => h === d || h.endsWith('.' + d));
  // opts: {approved: domains, blocked: domains, saved: addresses, now, stars, count} (stars and count can only be raised)
  function check(it, o) {
    o = o || {};
    const no = (why, s) => ({ ok: false, why: why, stars: s });
    const c = canon(it && it.url), h = hostOf(it && it.url);
    if (!c) return no('link');
    if (onList(h, o.blocked)) return no('blocked');
    if (!onList(h, o.approved)) return no('source');
    if (it.videoOnly) return no('video');
    const r = it.rating || {}, s = stars(r), n = num(r.count);
    if (!(s > 0)) return no('rating');
    if (!(n >= 0) || Math.floor(n) !== n) return no('count', s);
    if (s < Math.max(MIN.stars, +o.stars || 0)) return no('low', s);
    if (n < Math.max(MIN.count, +o.count || 0)) return no('few', s);
    const age = ((o.now || Date.now()) - Date.parse(r.at)) / 864e5;
    if (!(age >= -1 && age <= MIN.days)) return no('stale', s);
    if (Array.from(o.saved || []).some(u => canon(u) === c)) return no('saved', s);
    return { ok: true, why: '', stars: s };
  }
  function select(items, o) {
    const seen = new Set(), out = [], hidden = {};
    (items || []).forEach(it => {
      const r = check(it, o), c = canon(it.url), why = r.ok && seen.has(c) ? 'twice' : r.why;
      if (why) { hidden[why] = (hidden[why] || 0) + 1; return; }
      seen.add(c); out.push(Object.assign({}, it, { stars: r.stars }));
    });
    return { items: out, hidden: hidden };
  }
  return { MIN, SITES, ACTIVE, provenance, sameSite, fromPage, stars, canon, hostOf, check, select };
})();
/* ---- end quality ---- */

if (typeof module !== 'undefined') module.exports = YQual;
