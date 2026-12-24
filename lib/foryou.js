// Just for You lanes (Batch 2, AC-1.3 to AC-1.9): which ideas go in which lane, kept varied, with honest times and
// methods. Plain functions with no network and no screen: tools/sync_caption.py copies the marked part into the app,
// and tests/discover-lanes.test.js tests it here.
//
// The rules (Implementation Plan v0.2):
//  - distinct: no repeated address (the app's normUrl), no repeated name (titleKey drops "easy", "best", plurals...)
//  - in the first 24 cards shown (lanes in order): at most 2 from one site, at most 2 of one dish family ("Carnitas",
//    "Slow Cooker Carnitas", "Pork Carnitas" are one family), and one cuisine at most 9 of 24 (under 40%)
//  - in any lane, one cuisine is at most half of it
//  - Quick only has ideas whose recipe card or name says 30 minutes or less; a time or a method always says where it
//    came from ("recipe card", "from the name"); with nothing said it's "Time not listed"
//  - a lane is shown only when it has something; nothing is padded
//  - at most 6 searches for a whole refresh (plan())

/* ---- for you: Just for You lanes ---- */
const YFor = (function () {
  const FILL = new Set(['the', 'a', 'an', 'best', 'easy', 'easiest', 'simple', 'homemade', 'recipe', 'recipes', 'perfect', 'ultimate', 'authentic',
    'classic', 'my', 'our', 'favorite', 'favourite', 'amazing', 'delicious', 'healthy', 'copycat', 'style', 'how', 'to', 'make', 'and', 'with',
    'of', 'for', 'in', 'on', 'from', 'scratch', 'way', 'ever', 'really', 'super', 'traditional', 'restaurant', 'famous']);
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  const sing = w => w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 3 && /[^s]s$/.test(w) && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
  // the name with the filler taken out: "The BEST Easy Carnitas!" and "Carnitas Recipe" are both "carnita"
  const titleKey = t => norm(t).split(' ').filter(w => w && !FILL.has(w)).map(sing).join(' ');

  // dish families, longest first; the one that ends latest in the name wins ("Carnitas Tacos" are tacos)
  const FAM = ['mac and cheese', 'pot roast', 'pot pie', 'stir fry', 'fried rice', 'sheet pan dinner', 'shepherd pie', 'chicken and dumpling',
    'carnita', 'taco', 'enchilada', 'burrito', 'quesadilla', 'tamale', 'pozole', 'posole', 'birria', 'fajita', 'nacho', 'tostada', 'chilaquile',
    'flauta', 'empanada', 'soup', 'stew', 'chili', 'curry', 'casserole', 'lasagna', 'pasta', 'spaghetti', 'alfredo', 'salad', 'sandwich', 'slider',
    'burger', 'pizza', 'wing', 'meatball', 'meatloaf', 'roast', 'noodle', 'ramen', 'pho', 'dumpling', 'pie', 'cake', 'cupcake', 'cookie', 'brownie',
    'bar', 'bread', 'muffin', 'pancake', 'waffle', 'smoothie', 'dip', 'salsa', 'guacamole', 'skewer', 'kabob', 'bowl', 'wrap', 'frittata', 'quiche',
    'omelet', 'cheesecake', 'cobbler', 'crisp', 'pudding', 'rice', 'bean', 'potato', 'chop', 'steak', 'thigh', 'breast', 'tender', 'nugget',
    'shrimp', 'salmon', 'fish', 'egg', 'biscuit', 'roll', 'gravy', 'sauce', 'marinade', 'lemonade', 'agua fresca', 'tea', 'cocktail', 'margarita']
    .map(titleKey).sort((a, b) => b.length - a.length);
  function family(title) {
    const k = ' ' + titleKey(title) + ' ';
    let best = '', end = -1;
    FAM.forEach(f => { const i = k.lastIndexOf(' ' + f + ' '); if (i >= 0 && (i + f.length > end || (i + f.length === end && f.length > best.length))) { best = f; end = i + f.length; } });
    if (best) return best;
    const w = k.trim().split(' ');
    return w[w.length - 1] || '';
  }

  // a time only when the recipe card or the name says it
  function timeOf(it) {
    const t = +(it && (it.totalTime || it.time));
    if (t > 0) return { min: Math.round(t), src: 'card' };
    const n = norm(it && it.title);
    let m = n.match(/\b(\d{1,3}) ?(?:minute|minutes|min|mins)\b/);
    if (m && +m[1] > 0) return { min: +m[1], src: 'title' };
    m = n.match(/\b(?:1|one) ?hour\b/);
    if (m) return { min: 60, src: 'title' };
    return null;
  }
  const timeText = t => !t ? 'Time not listed' : (t.min < 60 ? t.min + ' min' : Math.floor(t.min / 60) + ' hr' + (t.min % 60 ? ' ' + (t.min % 60) + ' min' : ''))
    + ' · ' + (t.src === 'card' ? 'recipe card' : 'from the name');

  const METHODS = [['instant pot', 'Instant Pot', ['instant pot', 'pressure cooker', 'instapot']], ['slow cooker', 'slow cooker', ['slow cooker', 'crock pot', 'crockpot']],
    ['air fryer', 'air fryer', ['air fryer', 'air fried', 'air fry']], ['sheet pan', 'sheet pan', ['sheet pan']], ['one pot', 'one pot', ['one pot', 'one pan', 'one skillet']],
    ['grill', 'grill', ['grilled', 'grill', 'bbq', 'barbecue']]];
  // a method only when the name (or the card's category or keywords) says it
  function methodOf(it) {
    const look = (text, src) => { const n = (' ' + norm(text) + ' ').replace(/ grilled cheese /g, ' '); const m = METHODS.find(x => x[2].some(w => n.indexOf(' ' + w + ' ') >= 0)); return m ? { m: m[0], label: m[1], src: src } : null; };
    return look(it && it.title, 'title') || look(it && [it.category, it.keywords, it.method].filter(Boolean).join(' '), 'card');
  }
  const methodLabel = m => (METHODS.find(x => x[0] === m) || [m, m])[1];

  // up to 6 searches for a whole refresh: newest, Dave's taste searches (with the seasonal one), then a quick and a side
  function plan(o) {
    o = o || {};
    const q = [''].concat(o.taste || []);
    if (o.seasonal) q.push(o.seasonal);
    q.push('30 minute ' + (o.protein || 'dinner'));
    q.push(o.side || 'side dish'); // only when there's room: the Sides lane also takes them from the other searches
    return q.filter((x, i) => q.indexOf(x) === i).slice(0, 6);
  }

  // Lanes, in the order they're shown. pool: the ideas (any order); ctx:
  //   rank(items, laneKey) -> the same items, best first (the app's taste ranking)
  //   skip(it)             -> true for saved, hidden, "Not for me" and foods Dave doesn't eat
  //   url(u)               -> the address to compare (the app's normUrl)
  //   cuisineOf(it)        -> 'mexican' or ''      catsOf(it) -> ['sides', ...]
  //   liked                -> {cuisines:Set, families:Set} that Dave already saves a lot of (for New to you)
  //   gear                 -> ['instant pot']: equipment lanes (set by Dave, or seen in 3+ of his saved names)
  //   season               -> {name:'winter', kw:[...]}    holidayWords -> Set of every holiday's words
  //   kitchen              -> true: show "Use what you have" (loaded only when opened)
  //   size                 -> {picked:12, other:8}; first -> 24
  function buildLanes(pool, ctx) {
    ctx = ctx || {};
    const rank = ctx.rank || (x => x), url = ctx.url || (u => String(u || '').toLowerCase()), cuisineOf = ctx.cuisineOf || (() => ''),
      catsOf = ctx.catsOf || (() => []), skip = ctx.skip || (() => false);
    const liked = ctx.liked || { cuisines: new Set(), families: new Set() };
    const size = Object.assign({ picked: 12, other: 8 }, ctx.size || {}), FIRST = ctx.first || 24, CU_FIRST = Math.floor(FIRST * 0.4 - 1e-9);
    // distinct pool: first copy of each address and each name
    const seenU = new Set(), seenT = new Set(), items = [];
    pool.forEach(it => {
      if (!it || !it.url || !it.title || skip(it)) return;
      const u = url(it.url), t = titleKey(it.title);
      if (!t || seenU.has(u) || seenT.has(t)) return;
      seenU.add(u); seenT.add(t);
      items.push(Object.assign({}, it, { _u: u, _t: t, _fam: family(it.title), _cu: (cuisineOf(it) || '').toLowerCase(), _site: it.source || it.sourceName || hostOf(it.url), _time: timeOf(it), _m: methodOf(it) }));
    });
    const holW = ctx.holidayWords || new Set();
    const hasWord = (it, words) => { const n = ' ' + norm(it.title) + ' '; return (words || []).some(w => n.indexOf(' ' + norm(w) + ' ') >= 0); };
    const season = ctx.season || null, gear = (ctx.gear || []).slice(0, 2);
    const DEFS = [
      { key: 'picked', label: 'Picked for you', size: size.picked, test: () => true },
      { key: 'quick', label: 'Quick', note: '30 minutes or less, by the recipe card or the name', size: size.other, test: it => it._time && it._time.min <= 30 },
      ctx.kitchen ? { key: 'usewhat', label: 'Use what you have', lazy: true } : null,
      { key: 'newto', label: 'New to you', size: size.other, test: it => !liked.families.has(it._fam) && !(it._cu && liked.cuisines.has(it._cu)) },
    ].concat(gear.map(g => ({ key: 'gear:' + g, label: 'Your ' + methodLabel(g), size: size.other, test: it => it._m && it._m.m === g })))
      .concat([
        { key: 'sides', label: 'Sides, desserts & drinks', size: size.other, test: it => catsOf(it).some(c => c === 'sides' || c === 'desserts' || c === 'drinks') },
        season ? { key: 'seasonal', label: 'Good for ' + season.name, size: size.other, test: it => hasWord(it, season.kw) && !Array.from(holW).some(w => hasWord(it, [w])) } : null,
      ]).filter(Boolean);
    // the specialty lanes keep their best ideas for themselves, the scarcest lane first (equipment, Quick, the season,
    // sides, then New to you), so Picked for you or an earlier lane doesn't take them all
    const reserved = new Map(), ORDER = ['gear:', 'quick', 'seasonal', 'sides', 'newto'];
    DEFS.filter(d => d.key !== 'picked' && !d.lazy).sort((a, b) => ORDER.findIndex(k => a.key.indexOf(k) === 0) - ORDER.findIndex(k => b.key.indexOf(k) === 0))
      .forEach(d => rank(items.filter(it => !reserved.has(it._u) && d.test(it)), d.key).slice(0, d.size).forEach(it => { if (reserved.size < items.length / 2) reserved.set(it._u, d.key); }));
    // (at most half the ideas are kept back this way, so Picked for you always has some)
    // when every idea is the same cuisine (only one search answered), there's nothing to balance with: up to half a lane
    const cus = new Set(items.map(it => it._cu || '?')), mono = cus.size === 1 && !cus.has('?');
    const used = new Set(), siteN = {}, famN = {}, cuN = {};
    let pos = 0;
    const lanes = [];
    DEFS.forEach(d => {
      if (d.lazy) { lanes.push({ key: d.key, label: d.label, lazy: true, items: [] }); return; }
      const cands = rank(items.filter(it => !used.has(it._u) && d.test(it) && (!reserved.has(it._u) || reserved.get(it._u) === d.key)), d.key);
      const out = [], laneCu = {};
      const take = it => {
        if (out.length >= d.size) return false;
        if (it._cu && (laneCu[it._cu] || 0) + 1 > Math.floor(d.size / 2)) return false;
        if (pos < FIRST) {
          if ((siteN[it._site] || 0) >= 2 || (famN[it._fam] || 0) >= 2 || (it._cu && (cuN[it._cu] || 0) >= CU_FIRST)) return false;
          siteN[it._site] = (siteN[it._site] || 0) + 1; famN[it._fam] = (famN[it._fam] || 0) + 1; if (it._cu) cuN[it._cu] = (cuN[it._cu] || 0) + 1;
        }
        out.push(it); used.add(it._u); if (it._cu) laneCu[it._cu] = (laneCu[it._cu] || 0) + 1; pos++;
        return true;
      };
      for (const it of cands) { if (out.length >= d.size) break; take(it); }
      // one cuisine over half: first try to balance it with ideas New to you was keeping (or nobody was)
      const over = () => Object.keys(laneCu).find(c => laneCu[c] > out.length / 2);
      if (!mono && over()) {
        const extra = rank(items.filter(it => !used.has(it._u) && d.test(it) && it._cu !== over() && (!reserved.has(it._u) || reserved.get(it._u) === 'newto')), d.key);
        for (const it of extra) { if (!over() || out.length >= d.size) break; take(it); }
      }
      // a short lane: one cuisine still at most half of it (the last ones of it go back)
      if (!mono) Object.keys(laneCu).forEach(c => {
        while (laneCu[c] > out.length / 2) {
          let i = out.length - 1; while (i >= 0 && out[i]._cu !== c) i--;
          if (i < 0) break;
          const x = out.splice(i, 1)[0]; used.delete(x._u); laneCu[c]--;
        }
      });
      if (out.length) lanes.push({ key: d.key, label: d.label, note: d.note || '', items: out.map(clean) });
    });
    return { lanes: lanes, distinct: lanes.reduce((n, l) => n + l.items.length, 0), pool: items.length };
  }
  function clean(it) {
    const o = Object.assign({}, it, { timeText: timeText(it._time), method: it._m ? methodLabel(it._m.m) + ' · ' + (it._m.src === 'card' ? 'recipe card' : 'from the name') : '' });
    ['_u', '_t', '_fam', '_cu', '_site', '_time', '_m'].forEach(k => { delete o[k]; });
    return o;
  }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  // equipment Dave uses: set by him, or seen in the names of 3 or more of his saved recipes
  function gearFromSaved(titles, set) {
    if (set && set.length) return set.slice(0, 2);
    const n = {};
    (titles || []).forEach(t => { const m = methodOf({ title: t }); if (m && m.m !== 'grill' && m.m !== 'one pot') n[m.m] = (n[m.m] || 0) + 1; });
    return Object.keys(n).filter(k => n[k] >= 3).sort((a, b) => n[b] - n[a]).slice(0, 2);
  }

  // Filters on the For you page (Batch 2 corrective patch): cuisine, meal & course, time, method and main ingredient, each
  // only from what the idea itself says: its name, or its recipe card's cuisine, category, keywords and time. Nothing is
  // guessed from a photo or a site. One group: any picked value matches; across groups: all of them must. Each chip's
  // count is the true number of ideas that match it with the other groups' picks.
  //   ctx: cuisineOf(it) -> 'Mexican' or '', catsOf(it) -> ['main', ...], mainOf(it) -> ['chicken', ...]
  const FGROUPS = [['cuisine', 'Cuisine'], ['course', 'Meal & course'], ['time', 'Time'], ['method', 'Method'], ['main', 'Main ingredient']];
  function facetsOf(it, ctx) {
    ctx = ctx || {};
    const t = timeOf(it), m = methodOf(it), cu = String((ctx.cuisineOf && ctx.cuisineOf(it)) || it.cuisine || '').trim();
    return {
      cuisine: cu ? [cu.charAt(0).toUpperCase() + cu.slice(1).toLowerCase()] : [],
      course: ((ctx.catsOf && ctx.catsOf(it)) || []).slice(),
      time: t ? (t.min <= 30 ? ['30', '60'] : t.min <= 60 ? ['60'] : []) : [],
      method: m ? [m.m] : [],
      main: ((ctx.mainOf && ctx.mainOf(it)) || []).slice()
    };
  }
  function filterIdeas(items, sel, ctx) {
    sel = sel || {};
    const F = (items || []).map(it => [it, facetsOf(it, ctx)]);
    const on = g => sel[g] && sel[g].length;
    const match = (f, skip) => FGROUPS.every(x => x[0] === skip || !on(x[0]) || sel[x[0]].some(v => f[x[0]].indexOf(v) >= 0));
    const counts = {};
    FGROUPS.forEach(x => { const g = x[0], c = counts[g] = {}; F.forEach(y => { if (match(y[1], g)) y[1][g].forEach(v => { c[v] = (c[v] || 0) + 1; }); }); });
    return { items: F.filter(y => match(y[1])).map(y => y[0]), counts, active: FGROUPS.reduce((n, x) => n + (on(x[0]) ? sel[x[0]].length : 0), 0) };
  }
  const timeLabel = v => v === '30' ? '30 min or less' : v === '60' ? '1 hour or less' : v;

  return { norm, titleKey, family, timeOf, timeText, methodOf, methodLabel, plan, buildLanes, gearFromSaved, FGROUPS, facetsOf, filterIdeas, timeLabel };
})();
/* ---- end for you ---- */

if (typeof module !== 'undefined') module.exports = YFor;
