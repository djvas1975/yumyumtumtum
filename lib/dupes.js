// Duplicate check (Batch 3, B3.5, AC-1.5.5 and AC-3.6). Plain functions with no network and no screen, so they can be
// tested here (tests/dupes.test.js) and copied into the app. Nothing here changes, merges or deletes a recipe: it only
// says which saved recipes look like the same one, and the person decides (Compare, Keep both, Add as a version, Skip).
//
// Two kinds:
//  - "Already in My Yums": the same recipe by its link, after cleaning it up. Tracking codes are dropped (utm_*, igsh,
//    si, fbclid and the like); a short link counts by the address the reader resolved, when it gave one; TikTok is
//    compared by video id, Instagram by post code (reel, p and tv are one post), YouTube by video id (watch, Shorts,
//    youtu.be, embed and live), Facebook by video, reel or post id, Pinterest by pin id.
//  - "Looks like one you have": all four at once: a similar name in the same dish family, the same main ingredient,
//    the same method (slow cooker, Instant Pot...; none counts as the same), and at least 60% of the ingredients the
//    same (the kitchen matcher's foods, counted against the longer list). "Carnitas" and "Carnitas Tacos" are not alike.
// Pairs the person answered are skipped: r.notDup (ids it's not a duplicate of, kept both ways) and r.versionOf.

/* ---- duplicates: same link, or looks like one you have ---- */
const YDup = (function () {
  const F = typeof YFor !== 'undefined' ? YFor : require('./foryou');
  const P = typeof foodsIn === 'function' ? { foodsIn: foodsIn, KIND: KIND, readIngredient: readIngredient } : require('./pantry');

  // query codes that only say where a link was shared from
  const TRACK = /^(utm_.*|igsh|igshid|si|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|_ga|_gl|ref|ref_src|ref_url|referrer|share|feature|is_from_webapp|sender_device|sender_web_id|web_id|_r|_t|epik|mibextid|rdid|s|source|sh|story_fbid_share|tt_from|u_code|preview_pb|_d|checksum|sec_uid|share_app_id|share_item_id|share_link_id|social_share_type|timestamp|user_id|utm|amp)$/i;
  const hostOf = u => u.hostname.toLowerCase().replace(/^(www|m|mobile|mbasic|web)\./, '');

  // the key two links share when they're the same recipe ('' when it isn't a link)
  function linkKey(url, resolved) {
    const raw = String(resolved || url || '').trim();
    if (!/^https?:\/\//i.test(raw)) return '';
    let u; try { u = new URL(raw); } catch (e) { return ''; }
    const h = hostOf(u), path = u.pathname.replace(/\/+$/, ''), q = u.searchParams;
    let m;
    if (/(^|\.)tiktok\.com$/.test(h)) {
      if ((m = path.match(/\/(?:video|photo|v)\/(\d{8,})/))) return 'tiktok:' + m[1];
      if (h === 'vm.tiktok.com' || h === 'vt.tiktok.com') return 'tiktok-short:' + path.split('/')[1];
      if ((m = path.match(/^\/t\/([^/]+)/))) return 'tiktok-short:' + m[1];
    }
    if (/(^|\.)instagram\.com$/.test(h) && (m = path.match(/\/(?:p|reels?|tv)\/([A-Za-z0-9_-]{5,})/))) return 'ig:' + m[1];
    if (h === 'youtu.be' && (m = path.match(/^\/([A-Za-z0-9_-]{6,})/))) return 'yt:' + m[1];
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) {
      if (q.get('v')) return 'yt:' + q.get('v');
      if ((m = path.match(/\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{6,})/))) return 'yt:' + m[1];
    }
    if (/(^|\.)facebook\.com$/.test(h)) {
      if ((m = path.match(/\/(?:videos|reel|posts|permalink)\/(?:[^/]*\/)?(\d{6,})/))) return 'fb:' + m[1];
      if (q.get('v')) return 'fb:' + q.get('v');
      if (q.get('story_fbid')) return 'fb:' + q.get('story_fbid');
      if ((m = path.match(/^\/share\/[a-z]\/([^/]+)/))) return 'fb-share:' + m[1];
    }
    if (h === 'fb.watch') return 'fb-share:' + path.split('/')[1];
    if (/(^|\.)pinterest\.[a-z.]+$/.test(h) && (m = path.match(/\/pin\/(?:[^/]*--)?(\d{6,})/))) return 'pin:' + m[1];
    if (h === 'pin.it') return 'pin-short:' + path.split('/')[1];
    // any other site: its address without the tracking codes, the page's #part or a final "amp"
    // (names and values are encoded again one by one: "a=1%26b=2" is one value, not two, so it never matches "a=1&b=2")
    const keep = Array.from(q).filter(p => !TRACK.test(p[0])).map(p => p.map(encodeURIComponent).join('=')).sort();
    const plain = path.replace(/%[0-9a-f]{2}/gi, m => { const c = String.fromCharCode(parseInt(m.slice(1), 16)); return /[A-Za-z0-9._~-]/.test(c) ? c : m; });
    return 'web:' + h + plain.toLowerCase().replace(/\/amp$/, '') + (keep.length ? '?' + keep.join('&') : '');
  }
  // every key a saved recipe answers to: its link, and the address the reader resolved for it (video or final page)
  const keysOf = r => [linkKey(r && r.url, r && r.finalUrl), linkKey(r && r.url), linkKey(r && r.mediaUrl)].filter((k, i, a) => k && a.indexOf(k) === i);
  const sameLink = (a, b) => { const kb = keysOf(b); return keysOf(a).some(k => kb.indexOf(k) >= 0); };

  // the name without the method words, so "Slow Cooker Chicken Chili" and "Chicken Chili" compare on the dish
  const METHOD_WORDS = new Set(F.titleKey('instant pot pressure cooker instapot slow cooker crock pot crockpot air fryer fried fry sheet pan one pot pan skillet grilled grill bbq barbecue baked oven stovetop').split(' '));
  // and without words that only describe it ("Crispy", "Easy", "Copycat") or name its meat (the main ingredient is its own
  // rule): "Crispy Instant Pot Carnitas" and "Slow Cooker Pork Carnitas" are both carnitas
  const STYLE_WORDS = new Set(F.titleKey('crispy crunchy creamy cheesy spicy juicy tender saucy smoky sticky zesty quick simple easy ultimate perfect classic authentic homemade best favorite famous copycat delicious amazing').split(' ').filter(Boolean));
  const isMeat = w => P.foodsIn(w).some(id => P.KIND[id] === 'p');
  const words = t => F.titleKey(t).split(' ').filter(w => w && !METHOD_WORDS.has(w) && !STYLE_WORDS.has(w) && !isMeat(w));
  function similarName(a, b) {
    if (F.family(a) !== F.family(b)) return false;
    const A = new Set(words(a)), B = new Set(words(b));
    if (!A.size || !B.size) return false;
    let both = 0; A.forEach(w => { if (B.has(w)) both++; });
    return both / (A.size + B.size - both) >= 0.6;
  }
  // the main ingredient: the first meat or protein in the name, else in the ingredient list
  function mainOf(r) {
    const p = ids => ids.filter(id => P.KIND[id] === 'p')[0] || '';
    return p(P.foodsIn(r && r.title)) || p([].concat.apply([], ingLines(r).map(l => P.foodsIn(l))));
  }
  const methodKey = r => { const m = F.methodOf({ title: r && r.title }); return m ? m.m : ''; };
  const ingLines = r => (r && r.ingredients || []).filter(l => l && !/^##/.test(String(l).trim()));
  // the foods the recipe really needs (not garnishes or "to serve")
  function foodsOf(r) {
    const s = new Set();
    ingLines(r).forEach(l => { const x = P.readIngredient(l); if (!x.optional) x.ids.forEach(id => s.add(id)); });
    return s;
  }
  function overlap(a, b) {
    const A = foodsOf(a), B = foodsOf(b);
    if (!A.size || !B.size) return 0;
    let both = 0; A.forEach(id => { if (B.has(id)) both++; });
    return both / Math.max(A.size, B.size);
  }
  // all four rules at once; why says which held, for the Compare screen and the tests
  function looksAlike(a, b) {
    const why = { name: similarName(a && a.title, b && b.title), main: mainOf(a) === mainOf(b), method: methodKey(a) === methodKey(b), overlap: overlap(a, b) };
    return { match: why.name && why.main && why.method && why.overlap >= 0.6, why };
  }

  // the person already answered for this pair (on either recipe, either device)
  const answered = (a, b) => (a.notDup || []).indexOf(b.id) >= 0 || (b.notDup || []).indexOf(a.id) >= 0 || a.versionOf === b.id || b.versionOf === a.id;

  // before saving: which saved recipes this one would duplicate. list: the saved recipes (examples are skipped)
  function check(cand, list) {
    const out = { same: [], like: [] };
    (list || []).forEach(r => {
      if (!r || r.id === cand.id || r.sample || answered(cand, r)) return;
      if (sameLink(cand, r)) out.same.push(r.id);
      else if (looksAlike(cand, r).match) out.like.push(r.id);
    });
    return out;
  }
  // after a sync: pairs to flag among the recipes that just came in and everything saved, each pair once
  function afterSync(incomingIds, list) {
    const byId = new Map((list || []).filter(r => r && !r.sample).map(r => [r.id, r])), seen = new Set(), pairs = [];
    (incomingIds || []).forEach(id => {
      const a = byId.get(id); if (!a) return;
      byId.forEach(b => {
        if (b.id === a.id || answered(a, b)) return;
        const key = [a.id, b.id].sort().join('|'); if (seen.has(key)) return;
        const kind = sameLink(a, b) ? 'same' : looksAlike(a, b).match ? 'like' : '';
        if (kind) { seen.add(key); pairs.push({ a: key.split('|')[0], b: key.split('|')[1], kind }); }
      });
    });
    return pairs;
  }

  // Compare: what's different between two recipes, line by line, without changing either
  const lineKey = l => String(l || '').toLowerCase().replace(/[^a-z0-9½¼¾⅓⅔⅛\/. ]/g, ' ').replace(/\s+/g, ' ').trim();
  function compare(a, b) {
    const list = (x, y) => { const ky = new Set((y || []).map(lineKey)); return (x || []).filter(l => !/^##/.test(String(l).trim()) && !ky.has(lineKey(l))); };
    const val = (r, k) => r && r[k] != null && r[k] !== '' ? r[k] : null;
    const fields = ['title', 'source', 'time', 'servings', 'cuisine'].filter(k => String(val(a, k)) !== String(val(b, k))).map(k => ({ k, a: val(a, k), b: val(b, k) }));
    return { fields, onlyA: list(a && a.ingredients, b && b.ingredients), onlyB: list(b && b.ingredients, a && a.ingredients),
      stepsA: (a && a.steps || []).length, stepsB: (b && b.steps || []).length, overlap: Math.round(overlap(a, b) * 100) };
  }

  return { linkKey, keysOf, sameLink, similarName, mainOf, methodKey, foodsOf, overlap, looksAlike, answered, check, afterSync, compare };
})();
/* ---- end duplicates ---- */

if (typeof module !== 'undefined') module.exports = YDup;
