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

/* ---- cook mode: prep list and step ingredients ---- */
const YCook = (function () {
  const P = typeof foodsIn === 'function' ? { foodsIn: foodsIn, foodName: foodName, coreName: coreName, FAMILY: FAMILY, SPICE: SPICE, readIngredient: readIngredient } : require('./pantry');

  // [verb, what the line says]: the first that matches a line wins
  const VERBS = [
    ['Thaw', /\b(thawed|defrosted|thaw|defrost)\b/i],
    ['Soften', /\b(softened|at room temp(erature)?|room temperature)\b/i],
    ['Zest', /\b(zest(ed)?|grated (lemon|lime|orange) (peel|rind))\b/i],
    ['Juice', /\b(juiced|juice of)\b/i],
    ['Mince', /\bminced\b/i],
    ['Dice', /\bdiced\b/i],
    ['Chop', /\b(chopped|chop)\b/i],
    ['Cut', /\bcut (?:up )?(?:into|in) (?!season|until)/i],
    ['Quarter', /\bquartered\b/i],
  ];
  const CUTS = ['Mince', 'Dice', 'Chop', 'Cut', 'Quarter']; // the same knife work: the first one a line asks for
  // "pork shoulder, cut into 2-inch chunks, patted dry" -> "into 2-inch chunks"
  const shape = l => { const m = String(l).match(/\bcut (?:up )?((?:into|in) [^,;()]+)/i); return m ? m[1].split(/\s(?:and|then|for|if|or so)\s/i)[0].replace(/\s+/g, ' ').trim() : ''; };
  // bought ready to use: a can, jar or package of it, or the juice itself
  const READY = /\b(cans?|canned|jars?|jarred|packages?|pkgs?|cartons?|bottled|frozen (diced|chopped)|store[- ]bought)\b/i;
  const TASTE = /\b(to taste|as needed|for serving|pinch)\b/i;
  const HEAD = /^\s*##/;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // "2 cloves garlic, minced" -> "2 cloves garlic"; "1/4 cup chopped fresh cilantro" -> "1/4 cup fresh cilantro"
  function what(line, verb) {
    let s = String(line).replace(/\([^)]*\)/g, ' ').split(/,|;| - | – /)[0];
    if (verb === 'Juice') s = s.replace(/\bjuice of\b/i, ' ');
    if (verb === 'Cut') s = s.replace(/\bcut (?:up )?(?:into|in) .*$/i, ' ');
    if (verb === 'Zest') s = s.replace(/\b(grated\s+)?(zest(ed)?|peel|rind)(\s+of)?\b/gi, ' ');
    s = s.replace(/\b(finely|roughly|coarsely|thinly|freshly|very|well)\s+/gi, ' ')
      .replace(/\b(diced|chopped|minced|quartered|juiced|zested|softened|thawed|defrosted)\b/gi, ' ').replace(/\s+and\s*$|^\s*and\s+/gi, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }
  function prepList(r) {
    const out = [], ings = (r && r.ingredients) || [];
    let under = '';
    ings.forEach((line, i) => {
      const l = String(line || '');
      if (HEAD.test(l)) { under = l.replace(/^\s*#+\s*/, ''); return; }
      if (!l.trim() || TASTE.test(l) && !/\bjuice of|zest\b/i.test(l)) return;
      // a line can ask for more than one ("1 lime, zested and juiced"); knife work counts once
      VERBS.filter(x => x[1].test(l)).filter((x, k, all) => CUTS.indexOf(x[0]) < 0 || !all.some(y => CUTS.indexOf(y[0]) >= 0 && CUTS.indexOf(y[0]) < CUTS.indexOf(x[0]))).forEach(v => {
      const verb = v[0];
      if (READY.test(l) && verb !== 'Thaw') return;                                       // canned diced tomatoes aren't prep
      if (verb === 'Juice' && !/\b(juiced|juice of)\b/i.test(l)) return;
      if (verb === 'Zest' && /\bzest\b/i.test(l) && !P.foodsIn(l).some(id => /lemon|lime|orange|grapefruit|citrus/.test(id))) return;
      const w = what(l, verb).replace(/\s+and\s*$/i, '');
      if (!/[a-z]{3}/i.test(w)) return;
      const opt = P.readIngredient(l, /garnish|topping|to serve|for serving|optional/i.test(under)).optional;
      let text = verb + ' ' + w + (verb === 'Cut' ? ' ' + shape(l) : '');
      if (verb === 'Zest' && !/\b(zest(ed)?|peel|rind) of\b|\bzested\b/i.test(l)) { // "1 tsp lemon zest" -> "Zest the lemon (1 tsp zest)"
        const id = P.foodsIn(l).find(x => /lemon|lime|orange|grapefruit|citrus/.test(x)), name = id ? P.foodName(l, id).toLowerCase() : '';
        const at = name ? w.toLowerCase().lastIndexOf(name) : -1, amt = at > 0 ? w.slice(0, at).trim() : '';
        if (name) text = 'Zest the ' + name + (amt ? ' (' + amt + ' zest)' : '');
      }
      out.push({ id: 'i' + i + (verb === 'Cut' ? 'k' : verb.charAt(0).toLowerCase()), verb, text: text + (verb === 'Thaw' && /if frozen/i.test(l) ? ' (if frozen)' : '') + (verb === 'Soften' ? ' (leave it out to reach room temperature)' : ''),
        from: 'ingredient', line: i, optional: opt, card: verb === 'Thaw' ? 'thaw-safely' : '' });
      });
    });
    // from the steps: heating the oven or another appliance, measuring out, and thawing a step asks for
    const seen = new Set();
    ((r && r.steps) || []).forEach((st, i) => {
      const s = String(st || '');
      const heat = s.match(/\b(?:pre-?heat|heat)\s+(?:the\s+|your\s+)?(oven|air fryer|grill|smoker|griddle)\s+to\s+(\d{2,3})\s*(?:°|degrees|º)?\s*([FC])?\b/i);
      if (heat && !seen.has(heat[1].toLowerCase())) {
        seen.add(heat[1].toLowerCase());
        out.push({ id: 's' + i + 'h', verb: 'Heat', text: 'Heat the ' + heat[1].toLowerCase() + ' to ' + heat[2] + '°' + (heat[3] ? heat[3].toUpperCase() : (/oven|air fryer/i.test(heat[1]) && +heat[2] > 120 ? 'F' : '')), from: 'step', step: i, optional: false, card: '' });
      }
      const meas = s.match(/\bmeasure out ([^.;]+)/i);
      if (meas) out.push({ id: 's' + i + 'm', verb: 'Measure', text: 'Measure out ' + meas[1].trim(), from: 'step', step: i, optional: false, card: '' });
      const th = s.match(/\b(?:thaw|defrost)\s+(?:the\s+)?([a-z][a-z ]{2,30}?)(?:\s+(?:in|overnight|completely|first|before)\b|[.,;]|$)/i);
      if (th && !out.some(x => x.verb === 'Thaw' && x.text.toLowerCase().indexOf(th[1].toLowerCase().trim()) >= 0)) out.push({ id: 's' + i + 't', verb: 'Thaw', text: 'Thaw the ' + th[1].trim(), from: 'step', step: i, optional: false, card: 'thaw-safely' });
    });
    // heating the oven first, then thawing (it takes longest), then the rest in recipe order
    const rank = x => x.verb === 'Thaw' ? 0 : x.verb === 'Heat' ? 1 : 2;
    return out.map((x, k) => [x, k]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(a => a[0]);
  }

  // which ingredient lines each step uses (by the kitchen matcher's foods, food families, and plain names it doesn't
  // know), plus "the sauce ingredients" -> that group, and "the spices" -> the spice lines
  function stepUses(r) {
    const ings = (r && r.ingredients) || [], groups = [], info = [];
    let g = -1;
    ings.forEach((line, i) => {
      const l = String(line || '');
      if (HEAD.test(l)) { groups.push({ name: l.replace(/^\s*#+\s*/, '').replace(/^(for )?(the )?/i, '').toLowerCase().trim(), lines: [] }); g = groups.length - 1; return; }
      const ids = P.foodsIn(l);
      const core = ids.length ? '' : P.coreName(l);
      info.push({ i, ids, fams: ids.map(id => P.FAMILY[id]).filter(Boolean), core: core ? core.split(' ').filter(w => w.length > 2).pop() : '', spice: ids.length && ids.every(id => P.SPICE.has(id)) });
      if (g >= 0) groups[g].lines.push(i);
    });
    return ((r && r.steps) || []).map(st => {
      const s = String(st || ''), low = ' ' + s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ') + ' ', foods = new Set(P.foodsIn(s)), used = new Set();
      info.forEach(x => {
        if (x.ids.some(id => foods.has(id)) || x.fams.some(f => foods.has(f)) || x.core && low.indexOf(' ' + x.core + ' ') >= 0) used.add(x.i);
      });
      groups.forEach(gr => { const key = gr.name.split(/\s+/).pop(); if (key && new RegExp('\\b' + key + '\\b[^.]{0,20}\\bingredients\\b|\\ball (?:of )?the ' + key + '\\b', 'i').test(s)) gr.lines.forEach(i => used.add(i)); });
      if (/\b(spices|seasonings)\b/i.test(s)) info.filter(x => x.spice).forEach(x => used.add(x.i));
      return Array.from(used).sort((a, b) => a - b);
    });
  }

  return { prepList, stepUses, what };
})();
/* ---- end cook mode ---- */

