// Discover's acceptance rules (3.0): which found recipes may be shown. Plain functions, no network and no screen.
//   YQual.check(item, opts)  -> {ok, why, stars}   why: 'link' | 'source' | 'video' | 'rating' | 'count' | 'low' | 'few' | 'stale' | 'saved' | 'blocked'
//   YQual.select(items, opts) -> {items, hidden: {why: n}}   the ones that pass, best match first, each recipe once
// item: {url, title, rating: {value, best, count, at}, video?, videoOnly?}. rating.count must be the page's own number of
// RATINGS. A missing one is never filled in from reviews, likes or views, and nothing is rounded up to pass.
/* ---- quality: what Discover may show ---- */
const YQual = (function () {
  'use strict';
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
    const q = Array.from(x.searchParams).filter(p => !/^(?:utm_|fbclid|gclid|igsh|si$|ref$|mc_)/i.test(p[0])).map(p => p.join('=')).sort().join('&');
    return h + (x.pathname.replace(/\/+$/, '') || '/') + (q ? '?' + q : '');
  }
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
  return { MIN, stars, canon, hostOf, check, select };
})();
/* ---- end quality ---- */

if (typeof module !== 'undefined') module.exports = YQual;
