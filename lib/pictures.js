// Recipe pictures (3.2): which picture on a book's page belongs to which recipe, where photos sit on a scanned page, and
// which picture from YumYum's own food collection fits a Yum that has none. Plain rules: no screen, no network, no AI.
// Copied into the app by tools/sync_caption.py (as YPic) and used by api/video.js for the collection's list.
// Everything here is careful in one direction: a picture is "sure" only when no other recipe could reasonably own it.
// Otherwise it's only offered, and the person picks.

/* ---- pictures: which picture goes with which recipe, and the food collection ---- */
const YPic = (function () {
  const clean = t => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const sq = t => clean(t).replace(/[^\p{L}\p{N}]+/gu, '');

  /* ---------- pictures on a PDF page ---------- */
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const rect = (t, x0, y0, x1, y1) => { const P = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(p => [t[0] * p[0] + t[2] * p[1] + t[4], t[1] * p[0] + t[3] * p[1] + t[5]]), X = P.map(p => p[0]), Y = P.map(p => p[1]); return [Math.min.apply(null, X), Math.min.apply(null, Y), Math.max.apply(null, X), Math.max.apply(null, Y)]; };
  const cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  // every picture drawn on the page, as what's really seen of it (a picture can be cut off by its frame or the page's edge).
  // fn, args, O: pdf.js's list of drawing steps and their names; view: page units to points from the top left corner
  function boxes(fn, args, O, view, W, H) {
    let m = [1, 0, 0, 1, 0, 0], clip = [0, 0, W, H], pend = false; const st = [], out = [], frames = [];
    const save = () => st.push([m, clip]), back = () => { const s = st.pop(); if (s) { m = s[0]; clip = s[1]; } };
    for (let i = 0; i < fn.length; i++) {
      const f = fn[i], a = args[i] || [];
      if (f === O.save) save(); else if (f === O.restore) back();
      else if (f === O.transform) m = mul(m, a);
      else if (f === O.paintFormXObjectBegin) { save(); if (a[0]) m = mul(m, a[0]); if (a[1]) clip = cut(clip, rect(mul(view, m), a[1][0], a[1][1], a[1][2], a[1][3])); }
      else if (f === O.paintFormXObjectEnd) back();
      else if (f === O.clip || f === O.eoClip) pend = true;
      else if (f === O.constructPath) { const b = a[2]; if (pend && b && b.length >= 4 && isFinite(b[0])) clip = cut(clip, rect(mul(view, m), b[0], b[1], b[2], b[3])); else if (!pend && a[0] !== O.endPath && b && b.length >= 4 && isFinite(b[0])) { const r = cut(rect(mul(view, m), b[0], b[1], b[2], b[3]), clip), w = r[2] - r[0], h = r[3] - r[1]; if (w > W * 0.25 && h > H * 0.12 && w * h < W * H * 0.9) frames.push({ x: r[0], y: r[1], w: w, h: h }); } pend = false; }
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject) {
        const t = mul(view, m), r = cut(rect(t, 0, 0, 1, 1), clip), iw = f === O.paintImageXObject ? +a[1] : +(a[0] && a[0].width), w = r[2] - r[0], h = r[3] - r[1];
        if (w > 1 && h > 1) out.push({ x: r[0], y: r[1], w: w, h: h, d: iw > 0 ? iw / Math.max(1, Math.hypot(t[0], t[1])) : 0 });
      }
    }
    const l = sift(join(out, W, H), W, H); l.frames = frames.slice(0, 200); return l; // frames: boxes drawn or tinted on the page, which keep a recipe and its picture together
  }
  // some programs cut one photo into strips: thin ones that touch are one picture again, and so are two that fill the page's whole
  // width, one right under the other. Two whole photos that touch stay two
  function join(l, W, H) {
    l = l.slice(); const thin = b => Math.min(b.w, b.h) < Math.max(b.w, b.h) * 0.3, near = (a, b, e) => Math.abs(a - b) <= e;
    for (let go = true; go;) { go = false;
      for (let i = 0; i < l.length && !go; i++) for (let j = 0; j < l.length; j++) { if (i === j) continue; const a = l[i], b = l[j], wide = W && a.w > W * 0.95 && b.w > W * 0.95 && a.h + b.h > H * 0.8; if (!thin(a) && !thin(b) && !wide) continue;
        const up = near(a.x, b.x, 2) && near(a.w, b.w, 3) && near(a.y + a.h, b.y, 2), side = near(a.y, b.y, 2) && near(a.h, b.h, 3) && near(a.x + a.w, b.x, 2); if (!up && !side) continue;
        l[i] = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x), h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y), d: Math.max(a.d, b.d) }; l.splice(j, 1); go = true; break; } }
    return l;
  }
  const share = (a, b) => { const c = cut([a.x, a.y, a.x + a.w, a.y + a.h], [b.x, b.y, b.x + b.w, b.y + b.h]); return c[2] > c[0] && c[3] > c[1] ? (c[2] - c[0]) * (c[3] - c[1]) : 0; };
  // what could be a photo of a dish: not a logo, a rule or an ornament, and the same place only once. full: it covers the whole page
  function sift(l, W, H, least) { // least: the smallest share of the page that counts (a small photo in a box: about 1 1/4 by 3/4 inch)
    const out = [];
    l.map(b => Object.assign(b, { a: b.w * b.h / (W * H) })).filter(b => b.a >= (least || 0.012) && Math.min(b.w, b.h) >= W * 0.085 && Math.max(b.w, b.h) <= Math.min(b.w, b.h) * 4).sort((a, b) => b.a - a.a)
      .forEach(b => { const s = out.find(o => share(o, b) > 0.9 * Math.max(o.w * o.h, b.w * b.h)); if (s) { s.d = Math.max(s.d, b.d); return; } b.full = b.a > 0.85; out.push(b); });
    return out;
  }

  /* ---------- photos on a scanned page ---------- */
  // px: the page drawn small (RGBA, about 420 wide). text: boxes of words if they're known, in the same pixels. Returns boxes in those pixels.
  // A photo is a block where the paper doesn't show through. Print on paper always lets it through.
  function areas(px, w, h, text) {
    const C = 6, gw = Math.floor(w / C), gh = Math.floor(h / C), hist = new Map(); let n = 0;
    for (let i = 0; i < px.length; i += 16) { const r = px[i], g = px[i + 1], b = px[i + 2]; n++; if (r + g + b < 420) continue; const k = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4, e = hist.get(k); if (e) { e[0]++; e[1] += r; e[2] += g; e[3] += b; } else hist.set(k, [1, r, g, b]); }
    let top = null; hist.forEach(e => { if (!top || e[0] > top[0]) top = e; }); if (!top || top[0] < n * 0.08) return [];
    const P = [top[1] / top[0], top[2] / top[0], top[3] / top[0]], ink = i => Math.max(Math.abs(px[i] - P[0]), Math.abs(px[i + 1] - P[1]), Math.abs(px[i + 2] - P[2])) > 30 ? 1 : 0;
    let G = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let c = 0; for (let j = 0; j < C; j++) for (let k = 0; k < C; k++) c += ink(((y * C + j) * w + x * C + k) * 4); G[y * gw + x] = c > C * C * 0.62 ? 1 : 0; }
    (text || []).forEach(t => { for (let y = Math.max(0, Math.floor(t.y / C)); y <= Math.min(gh - 1, Math.floor((t.y + t.h) / C)); y++) for (let x = Math.max(0, Math.floor(t.x / C)); x <= Math.min(gw - 1, Math.floor((t.x + t.w) / C)); x++) G[y * gw + x] = 0; });
    const grow = (g, v) => { const o = new Uint8Array(g.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let hit = v ? 0 : 1; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const yy = y + j, xx = x + k, q = yy < 0 || xx < 0 || yy >= gh || xx >= gw ? (v ? 0 : 1) : g[yy * gw + xx]; if (v ? q : !q) hit = v ? 1 : 0; } o[y * gw + x] = hit; } return o; };
    G = grow(grow(grow(grow(G, 1), 0), 0), 1); // small gaps closed, then thin things (rules, big letters) taken out
    const seen = new Uint8Array(G.length), out = [];
    for (let s = 0; s < G.length; s++) { if (!G[s] || seen[s]) continue; const q = [s]; seen[s] = 1; let x0 = gw, y0 = gh, x1 = 0, y1 = 0, c = 0;
      while (q.length) { const p = q.pop(), x = p % gw, y = (p - x) / gw; c++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(z => { if (z[0] < 0 || z[1] < 0 || z[0] >= gw || z[1] >= gh) return; const k = z[1] * gw + z[0]; if (G[k] && !seen[k]) { seen[k] = 1; q.push(k); } }); }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (c < bw * bh * 0.55) continue;
      // the edge to the pixel: each side moves until the paper shows along most of it
      const R = [x0 * C, y0 * C, Math.min(w, (x1 + 1) * C), Math.min(h, (y1 + 1) * C)], col = x => { let k = 0; for (let y = R[1]; y < R[3]; y += 2) k += ink((y * w + x) * 4); return k > (R[3] - R[1]) / 2 * 0.5; }, row = y => { let k = 0; for (let x = R[0]; x < R[2]; x += 2) k += ink((y * w + x) * 4); return k > (R[2] - R[0]) / 2 * 0.5; };
      for (let k = 0; k < C && R[0] > 0 && col(R[0] - 1); k++) R[0]--; for (let k = 0; k < C && !col(R[0]); k++) R[0]++; for (let k = 0; k < C && R[2] < w && col(R[2]); k++) R[2]++; for (let k = 0; k < C && !col(R[2] - 1); k++) R[2]--;
      for (let k = 0; k < C && R[1] > 0 && row(R[1] - 1); k++) R[1]--; for (let k = 0; k < C && !row(R[1]); k++) R[1]++; for (let k = 0; k < C && R[3] < h && row(R[3]); k++) R[3]++; for (let k = 0; k < C && !row(R[3] - 1); k++) R[3]--;
      const b = { x: R[0], y: R[1], w: R[2] - R[0], h: R[3] - R[1], d: 0 }, words = (text || []).filter(t => share(t, b) > t.w * t.h * 0.6).length; if (words > 3 || flat(px, w, b)) continue; // a tinted box of text, or plain color
      out.push(b); }
    return sift(out, w, h, 0.025).filter(b => !b.full);
  }
  // a photo that fills a scanned page, not a page of print: it runs off at least one edge, where print has its white margin all around
  function fullPhoto(px, w, h) {
    if (flat(px, w)) return false; const hist = new Map(); let top = null; for (let i = 0; i < px.length; i += 16) { if (px[i] + px[i + 1] + px[i + 2] < 420) continue; const k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4, e = hist.get(k) || [0, px[i], px[i + 1], px[i + 2]]; e[0]++; hist.set(k, e); if (!top || e[0] > top[0]) top = e; } if (!top) return true;
    const e = Math.max(3, Math.round(w * 0.03)), side = (x0, y0, x1, y1) => { let n = 0, c = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; n++; if (Math.max(Math.abs(px[i] - top[1]), Math.abs(px[i + 1] - top[2]), Math.abs(px[i + 2] - top[3])) <= 30) c++; } return c / n; }, S = [side(0, 0, w, e), side(0, h - e, w, h), side(0, 0, e, h), side(w - e, 0, w, h)];
    return Math.min.apply(null, S) < 0.5 && S.reduce((a, x) => a + x, 0) < 2.8;
  }
  // plain color or a soft pattern, not a photo: one shade fills most of it, or it hardly changes
  function flat(px, w, b) {
    b = b || { x: 0, y: 0, w: w, h: px.length / 4 / w }; const hist = new Map(); let n = 0, s = 0, ss = 0;
    for (let y = Math.floor(b.y); y < b.y + b.h - 1; y += 2) for (let x = Math.floor(b.x); x < b.x + b.w - 1; x += 2) { const i = (y * w + x) * 4, l = (px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10, k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4; n++; s += l; ss += l * l; hist.set(k, (hist.get(k) || 0) + 1); }
    if (!n) return true; let most = 0; hist.forEach(v => { if (v > most) most = v; }); return Math.sqrt(Math.max(0, ss / n - s / n * (s / n))) < 9 || most > n * 0.72;
  }

  /* ---------- whose words are whose ---------- */
  // words on a page put into lines: [{t, x, y, w, h}], y from the top of the letters
  function lines(items) {
    const L = []; items.filter(i => i.s && i.s.trim() && !i.r).slice().sort((a, b) => a.y - b.y || a.x - b.x).forEach(i => {
      const l = L.slice(-14).reverse().find(l => Math.abs(l.b - i.y) < Math.max(i.h, l.h) * 0.4 && i.x >= l.x + l.w - 3 && i.x - (l.x + l.w) < Math.max(i.h, l.h) * 0.9);
      if (l) { l.t += (i.x - (l.x + l.w) > i.h * 0.12 ? ' ' : '') + i.s; l.w = Math.max(l.w, i.x + i.w - l.x); l.h = Math.max(l.h, i.h); } else L.push({ t: i.s, x: i.x, b: i.y, w: i.w, h: i.h }); });
    return L.map(l => ({ t: l.t.replace(/\s+/g, ' ').trim(), x: l.x, y: l.b - l.h, w: l.w, h: l.h * 1.2 }));
  }
  const inkOf = r => ({ title: sq(r.title), text: [(r.ingredients || []), (r.steps || []), (r.notes || []).concat((r.left || []).map(x => x.t || x))].map(l => l.map(x => sq(String(x).replace(/^## /, ''))).join('')).join('|') });
  // for each line: the one recipe it belongs to (-1: none, or more than one has it), and whether it's that recipe's name
  function owners(texts, recipes) {
    const R = recipes.map(inkOf);
    return texts.map(t => { const q = sq(t), q2 = q.replace(/^\d{1,2}(?=\p{L})/u, ''); if (q.length < 4) return { r: -1 };
      const named = R.map((r, i) => r.title && (r.title === q || (q.length >= 5 && r.title.indexOf(q) >= 0 && q.length > r.title.length * 0.3) || (r.title.length >= 6 && q.indexOf(r.title) === 0 && q.length < r.title.length * 1.6)) ? i : -1).filter(i => i >= 0);
      if (named.length === 1) return { r: named[0], title: true };
      const hit = R.map((r, i) => r.text.indexOf(q) >= 0 || (q2.length >= 5 && r.text.indexOf(q2) >= 0) ? i : -1).filter(i => i >= 0); return { r: hit.length === 1 ? hit[0] : -1 }; });
  }
  const FILL = /^(?:the|and|with|for|from|recipe|recipes|best|easy|homemade|classic|style|your|our|quick|simple|perfect|page|opposite|photo|photograph|picture)$/;
  // words printed near a picture (or kept with it) that name the dish
  function names(text, title) { const have = new Set(clean(text).split(/[^\p{L}\p{N}]+/u)), w = clean(title).split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 2 && !FILL.test(x)); return w.length > 0 && w.every(x => have.has(x)); }

  // the words on a photo's page, set against the recipe: 'yes' they name it (by its name, or the same words stand on the recipe's page),
  // 'no' they name something else, '' they say nothing either way
  const PLAIN = /^(?:images?|img|figures?|fig|illustrations?|graphics?|cover|file|missing|inline|untitled|decorative|descriptions?|alt|text|jpe?g|png|gif|webp|svg)$/;
  function caption(words, title, page) {
    const w = clean(words).replace(/\b(?:page|opposite|photo(?:graph)?(?:ed)?(?: by [^,.]*)?|recipe)\b|\d+/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 2 && !FILL.test(x) && !PLAIN.test(x)); if (!w.length) return '';
    if (names(words, title)) return 'yes'; const q = sq(String(words || '').replace(/\b(?:page\s*)?\d+\b/gi, '')); if (q.length >= 8 && sq(page).indexOf(q) >= 0) return 'yes';
    const t = new Set(clean(title).split(/[^\p{L}\p{N}]+/u)); if (w.length >= 2 && !w.some(x => t.has(x))) return 'no';
    // a short one that names another kind of dish: "Chicken Pot Pie" shares a word with Chicken Soup and isn't one
    const a = w.length <= 5 && !w.every(x => t.has(x)) ? dish(words) : '', b = a && dish(title); return a && b && a !== b ? 'no' : '';
  }
  // a line next to a picture that is its caption, and names a dish that isn't this one
  const stray = (t, title) => t.split(' ').length <= 10 && !!dish(t) && caption(t, title) === 'no';

  /* ---------- pictures to recipes on one page ---------- */
  // a picture with words printed on it is a background for them (a caption of a few words is fine)
  const under = (p, text) => text.reduce((n, l) => n + (share(l, p) > l.w * l.h * 0.6 ? l.t.split(' ').length : 0), 0) > 12;
  const gap = (p, l) => { const dx = Math.max(0, l.x - (p.x + p.w), p.x - (l.x + l.w)), dy = Math.max(0, l.y - (p.y + p.h), p.y - (l.y + l.h)); return !dx ? dy : !dy ? dx * 1.25 : (dx + dy) * 1.5 + 24; };
  // pics: boxes in points; text: lines() of the page; recipes: everything Convert found there. For each recipe: {pick (index or -1), sure}
  function match(pics, text, recipes, W, H, frames) {
    const own = owners(text.map(l => l.t), recipes), n = recipes.length, res = recipes.map(() => ({ pick: -1, sure: false }));
    const mine = recipes.map((r, i) => text.filter((l, k) => own[k].r === i).map(l => l)), name = recipes.map((r, i) => text.filter((l, k) => own[k].r === i && own[k].title)), other = text.filter((l, k) => own[k].r < 0 && l.t.length > 12);
    // a picture with a lot of words on it is a background, and one that fills the page isn't the picture of one recipe here
    const P = pics.map((p, i) => Object.assign({ i: i }, p)).filter(p => !p.full && !under(p, text)).sort((a, b) => b.a - a.a).slice(0, 9).sort((a, b) => a.y - b.y || a.x - b.x);
    if (!P.length || !n) return res;
    const all = mine.map(l => l.length ? { x0: Math.min.apply(null, l.map(z => z.x)), y0: Math.min.apply(null, l.map(z => z.y)), x1: Math.max.apply(null, l.map(z => z.x + z.w)), y1: Math.max.apply(null, l.map(z => z.y + z.h)) } : null), big = Math.max.apply(null, P.map(p => p.a));
    const cost = P.map(p => mine.map((l, r) => { if (!l.length) return Infinity; let d = Math.min(Math.min.apply(null, l.map(z => gap(p, z))), name[r].length ? Math.min.apply(null, name[r].map(z => gap(p, z))) * 0.8 : Infinity); const b = all[r], cx = p.x + p.w / 2, cy = p.y + p.h / 2; if (cx > b.x0 && cx < b.x1 && cy > b.y0 && cy < b.y1) d *= 0.4; return d + (1 - p.a / big) * H * (n === 1 ? 0.12 : 0.03); }));
    // a caption under or beside it that names one of the dishes settles it
    P.forEach((p, k) => { const cap = text.filter((l, j) => own[j].r < 0 && gap(p, l) < H * 0.05).map(l => l.t).join(' '), hit = cap ? recipes.map((r, i) => names(cap, r.title) ? i : -1).filter(i => i >= 0) : []; if (hit.length === 1) { cost[k] = cost[k].map((c, r) => r === hit[0] ? 0 : c + H * 0.3); p.cap = hit[0]; p.said = true; }
      // or names a dish that isn't this one: then the picture is only offered. Running headers at the page's edge and a paragraph of text aren't captions
      const by = text.filter((l, j) => own[j].r < 0 && gap(p, l) < H * 0.05); p.not = r => by.length <= 3 && by.some(l => gap(p, l) < H * 0.035 && l.y > H * 0.08 && l.y + l.h < H * 0.92 && stray(l.t, recipes[r].title)); });
    // a box around one recipe and a picture, and around no other recipe: they belong together
    const inside = (a, f) => a.x + a.w / 2 > f.x && a.x + a.w / 2 < f.x + f.w && a.y + a.h / 2 > f.y && a.y + a.h / 2 < f.y + f.h;
    P.forEach((p, k) => { if (p.cap != null) return; for (const f of (frames || []).filter(f => inside(p, f) && f.w * f.h > p.w * p.h * 1.3).sort((a, b) => a.w * a.h - b.w * b.h)) { const q = mine.map(l => l.filter(z => inside(z, f)).length), r = q.findIndex((c, i) => c >= 3 && c >= mine[i].length * 0.6); if (r >= 0 && q.every((c, i) => i === r || !c)) { p.cap = r; cost[k] = cost[k].map((c, i) => i === r ? Math.min(c, H * 0.02) * 0.2 + (1 - p.a / big) * H * 0.03 : c + H * 0.3); return; } } });
    const U = H * 0.3, K = recipes.map((r, i) => i).filter(i => mine[i].length || P.some(p => p.cap === i)).slice(0, 9);
    if (!K.length) { if (n === 1) res[0] = { pick: P.slice().sort((a, b) => b.a - a.a)[0].i, sure: false }; return res; }
    const solve = (fp, fr, U) => { let best = { c: Infinity, o: null }; const go = (k, used, c, o) => { if (c >= best.c) return; if (k === P.length) { const t = c + U * (K.length - o.filter(x => x >= 0).length); if (t < best.c) best = { c: t, o: o.slice() }; return; } for (const r of k === fp ? [fr] : K) { if (used >> r & 1 || !(cost[k][r] < Infinity) || (k !== fp && cost[k][r] > U)) continue; o.push(r); go(k + 1, used | 1 << r, c + cost[k][r], o); o.pop(); } if (k !== fp) { o.push(-1); go(k + 1, used, c, o); o.pop(); } }; go(0, 0, 0, []); return best; };
    const B = solve(-1, -1, U), B2 = solve(-1, -1, H * 3); if (!B.o) return res; // B2: as if every recipe that can have one has one. When that gives a picture to someone else, the page isn't understood
    B.o.forEach((r, k) => { if (r < 0) return; const p = P[k], alt = Math.min.apply(null, [Infinity].concat(K.filter(x => x !== r).map(x => solve(k, x, U).c)));
      // words that aren't any recipe's and sit closer than the recipe does: maybe another recipe, or an article
      const near = gap2(p, mine[r]), strange = other.filter(l => gap(p, l) < near - 2).length;
      res[r] = { pick: p.i, sure: (p.cap === r || (B2.o && B2.o[k] === r && alt - B.c > H * 0.03 && cost[k][r] < H * 0.2 && strange < 4)) && (p.said || !p.not(r)) }; });
    // recipes left without one still get the closest picture offered
    const taken = res.filter(x => x.sure).map(x => x.pick);
    K.forEach(r => { if (res[r].pick < 0) { const k = P.map((p, i) => i).filter(i => taken.indexOf(P[i].i) < 0).sort((a, b) => cost[a][r] - cost[b][r])[0]; if (k != null && cost[k][r] < U) res[r].pick = P[k].i; } });
    return res;
  }
  const gap2 = (p, l) => l.length ? Math.min.apply(null, l.map(z => gap(p, z))) : Infinity;

  /* ---------- a photo on a page of its own, across from the recipe ---------- */
  // before, after: {photo, names} for the pages next to the recipe; num: the page number printed on the recipe's first page (0: none).
  // In a printed book even numbers are on the left and odd ones on the right, so the page across is known
  function facing(o) {
    const b = o.before || {}, a = o.after || {}; if (b.photo && b.names && !(a.photo && a.names)) return { side: 'before', sure: true }; if (a.photo && a.names && !(b.photo && b.names)) return { side: 'after', sure: true };
    const across = o.num ? (o.num % 2 ? 'before' : 'after') : ''; if (across && (o[across] || {}).photo && !(across === 'after' && o.long)) return { side: across, sure: !o.several };
    if (a.photo !== b.photo && (a.photo || b.photo)) return { side: a.photo ? 'after' : 'before', sure: false }; return a.photo ? { side: 'before', sure: false } : null;
  }
  // a picture that fills one side of the page from top to bottom is often the edge of a photo on the page next to it
  const bleed = (b, W, H) => b.h > H * 0.9 && b.w < W * 0.62 ? (b.x < W * 0.03 ? 'before' : b.x + b.w > W * 0.97 ? 'after' : '') : '';
  // the number printed at the top or bottom of a page, when the pages around it count the same way
  // "27", "Soups 27" or "28 Soups" count: whether it's really the page's number is settled by printed()
  const edgeNum = (text, H) => { const l = (text || []).filter(l => l.y + l.h < H * 0.1 || l.y > H * 0.9).map(l => (l.t.match(/^(\d{1,4})(?:\s+\D+)?$/) || l.t.match(/^\D+\s(\d{1,4})$/) || [])[1]).filter(Boolean); return l.length === 1 ? +l[0] : 0; };
  const printed = (me, around) => me && around.some(x => x.n && x.n - me === x.d) ? me : 0;

  /* ---------- pictures to recipes in an e-book: by reading order ---------- */
  // tokens: [{s: words} or {pic: index, alt, area}], each with path: the boxes of the page it sits in. For each recipe {pick, sure}
  function inOrder(tokens, recipes) {
    const own = owners(tokens.map(t => t.s || ''), recipes), res = recipes.map(() => ({ pick: -1, sure: false })), pos = recipes.map(() => null);
    own.forEach((o, i) => { if (o.r < 0) return; const p = pos[o.r]; if (!p) pos[o.r] = { a: i, b: i }; else if (i - p.b < 60) p.b = i; });
    const len = [0]; tokens.forEach((t, i) => { len[i + 1] = len[i] + (t.s ? t.s.length : 0); });
    const depth = (x, y) => { const a = tokens[x].path || [], b = tokens[y].path || []; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
    const P = tokens.map((t, i) => t.pic != null ? { i: i, pic: t.pic, alt: t.alt || '', area: t.area || 0 } : null).filter(Boolean), K = pos.map((p, r) => p ? Object.assign({ r: r }, p) : null).filter(Boolean).sort((a, b) => a.a - b.a); if (!P.length || !K.length) return res;
    // a picture whose description, or the short line under it, names something else is offered, never picked by itself. The words
    // right next to it are left out of "the same words stand on the page": they're often the same caption again
    const not = (p, r) => { const n = tokens[p.i + 1], said = p.alt.trim() && caption(p.alt, recipes[r].title, tokens.filter((t, i) => t.s && (own[i].r === r || (own[i].r < 0 && Math.abs(i - p.i) > 1))).map(t => t.s).join(' ')); return said === 'no' || (said !== 'yes' && !!n && !!n.s && own[p.i + 1].r < 0 && stray(n.s, recipes[r].title)); };
    // one recipe and one picture, and not much else there
    if (recipes.length === 1 && P.length === 1 && own.reduce((n, o, i) => n + (o.r < 0 && tokens[i].s ? tokens[i].s.length : 0), 0) < 2500) { res[0] = { pick: P[0].pic, sure: !not(P[0], 0) }; return res; }
    const big = Math.max.apply(null, P.map(p => p.area).concat(1)), named = P.map(p => { const h = p.alt ? K.map((k, j) => names(p.alt, recipes[k.r].title) ? j : -1).filter(j => j >= 0) : []; return h.length === 1 ? h[0] : -1; });
    const C = P.map((p, x) => K.map((k, j) => { if (named[x] === j) return 0; let c = p.i > k.a && p.i < k.b ? 0 : p.i < k.a ? (len[k.a] - len[p.i]) / 24 + 0.5 : (len[p.i] - len[k.b + 1]) / 24 + 0.5;
      if (!(p.i > k.a && p.i < k.b)) { const o = K[p.i < k.a ? j - 1 : j + 1]; if (o) { const me = depth(p.i, p.i < k.a ? k.a : k.b), you = depth(p.i, p.i < k.a ? o.b : o.a); if (me < you) c += 8; } } // the other recipe shares its box on the page
      if (named[x] >= 0) c += 20; return c + (p.area ? (1 - p.area / big) * 1.5 : 0); }));
    const U = 20, n = P.length, m = K.length, F = [], B = [];
    for (let x = 0; x <= n; x++) { F.push([]); for (let j = 0; j <= m; j++) F[x][j] = !x || !j ? j * U : Math.min(F[x - 1][j], F[x][j - 1] + U, F[x - 1][j - 1] + C[x - 1][j - 1]); }
    for (let x = n; x >= 0; x--) { B[x] = []; for (let j = m; j >= 0; j--) B[x][j] = x === n || j === m ? (m - j) * U : Math.min(B[x + 1][j], B[x][j + 1] + U, B[x + 1][j + 1] + C[x][j]); }
    const T = F[n][m], via = (x, j) => F[x][j] + C[x][j] + B[x + 1][j + 1];
    K.forEach((k, j) => { const l = P.map((p, x) => x).filter(x => C[x][j] < U && via(x, j) <= T + 1e-6).sort((a, b) => C[a][j] - C[b][j])[0]; if (l == null) { const c = P.map((p, x) => x).sort((a, b) => C[a][j] - C[b][j])[0]; if (C[c][j] < U) res[k.r].pick = P[c].pic; return; }
      const alt = Math.min.apply(null, [Infinity].concat(K.map((q, z) => z === j ? Infinity : via(l, z)))); res[k.r] = { pick: P[l].pic, sure: named[l] === j || (alt - T > 2.5 && C[l][j] < 12 && !not(P[l], k.r)) }; });
    return res;
  }

  // where this book puts a photo that has a page of its own: kinds is the book in order, 'P' a photo alone, 'R' a recipe with no picture of
  // its own there, '' anything else. Only photos with such a recipe on one side and not on the other say something. Three or more, all the same way, settle it
  function habit(kinds) { let b = 0, a = 0; kinds.forEach((k, i) => { if (k !== 'P') return; const l = kinds[i - 1] === 'R', r = kinds[i + 1] === 'R'; if (r && !l) b++; if (l && !r) a++; }); return b >= 3 && !a ? 'before' : a >= 3 && !b ? 'after' : ''; }

  /* ---------- the food collection: which picture fits a Yum with none ---------- */
  // [name, what it shows, the closest one when this one isn't there, what it looks for in a Yum's name]
  const FOOD = [
    ['tacos', 'meat tacos', 'dinner', /tacos?|taquitos?|flautas?|fajitas?|tostadas?|gorditas?|sopes|taquizas?/],
    ['enchiladas', 'red enchiladas', 'casserole', /enchiladas?|enfrijoladas|enmoladas|chile rellenos?|chiles? rellenos?|tamales?/],
    ['soup', 'chicken and vegetable soup', 'stew', /soups?|sopas?|caldos?|bisque|chowder|minestrone|albondigas|consomme|broth|borscht/],
    ['chili', 'thick chili with beans', 'stew', /chili(?! (?:powder|flakes|oil|lime|crisp|sauce|garlic|verde))|chilli|chili verde|chile (?:verde|colorado)|con carne/],
    ['pasta-red', 'spaghetti with red sauce', 'pasta-creamy', /spaghetti|pasta|penne|rigatoni|ziti|ravioli|bolognese|marinara|goulash|linguine|manicotti|stuffed shells|lasagna|lasagne|gnocchi|tortellini|orzo/],
    ['pasta-creamy', 'fettuccine in a creamy sauce', 'pasta-red', /alfredo|fettuccine|carbonara|stroganoff|cacio e pepe|(?:creamy|garlic|parmesan|chicken|cajun|boursin|shrimp|scampi|lemon|salmon|tuscan) (?:\w+ )?(?:pasta|penne|linguine|gnocchi|tortellini|orzo)|tetrazzini/],
    ['casserole', 'a golden baked casserole', 'dinner', /casseroles?|pot pies?|shepherd'?s pie|cottage pie|tamale pie|gratin|stuffed peppers|bake/],
    ['chicken', 'golden baked chicken', 'chicken-skillet', /chicken|pollo|turkey|pavo|cornish hens?|drumsticks|thighs/],
    ['beef', 'sliced steak', 'dinner', /steaks?|beef|brisket|pot roast|roast|meatloaf|carne asada|barbacoa|birria|short ribs|bistec|milanesa/],
    ['pork', 'tender pulled pork', 'dinner', /pork|carnitas|puerco|ham|al pastor|pibil|tenderloin|sausages?|chorizo|bratwurst/],
    ['fish', 'a cooked salmon fillet', 'dinner', /salmon|fish|cod|tilapia|tuna|halibut|trout|mahi mahi|catfish|pescado|crab cakes?|fish cakes?|salmon cakes?|lobster|crab/],
    ['burger', 'a cheeseburger', 'sandwich', /burgers?|cheeseburgers?|hamburgers?|sloppy joes?|patty melts?|smash ?burgers?/],
    ['salad', 'a green salad', 'vegetables', /salads?|ensaladas?/],
    ['cake', 'a frosted cake', 'cookies', /cakes?|cupcakes?|cheesecakes?|tres leches|pastel|trifle|tiramisu|shortcake|bundt|roll cake/],
    ['cookies', 'a pile of cookies', 'brownies', /cookies?|snickerdoodles?|biscotti|shortbread|macarons?|macaroons?|galletas?|biscochos/],
    ['dinner', 'a home-cooked dinner plate', '', null],
    ['stew', 'beef stew', 'soup', /stews?|guisado|guiso|gumbo|jambalaya|ragout|goulash soup|etouffee|dumplings/],
    ['fried-chicken', 'crispy fried chicken', 'chicken', /fried chicken|chicken (?:tenders|strips|nuggets|fingers)|crispy chicken|chicken fried (?:steak|chicken)|popcorn chicken|karaage|katsu/],
    ['chicken-skillet', 'chicken in a pan with sauce', 'chicken', /skillet chicken|chicken (?:skillet|marsala|piccata|cacciatore|adobo|scampi)|smothered chicken|marry me chicken|creamy (?:\w+ ){0,2}chicken|tuscan chicken|butter chicken/],
    ['shrimp', 'shrimp with garlic and herbs', 'fish', /shrimps?|prawns?|camarones|camaron|scampi|scallops?/],
    ['pizza', 'a whole pizza', '', /pizzas?|calzones?|stromboli|flatbread pizza/],
    ['sandwich', 'a stacked sandwich', 'burger', /sandwich(?:es)?|grilled cheese|paninis?|subs?|tortas?|blt|sliders?|philly cheesesteaks?|cheesesteaks?|hot dogs?|melts?|wraps?|gyros?/],
    ['stir-fry', 'meat and vegetable stir fry', 'rice', /stir[- ]?fry|stir[- ]?fried|beef and broccoli|chicken and broccoli|kung pao|bulgogi|teriyaki|sweet and sour|general tso'?s|orange chicken|sesame chicken|mongolian beef/],
    ['rice', 'seasoned rice', 'dinner', /rice|arroz|risotto|pilaf|paella|biryani|burrito bowls?|bibimbap/],
    ['beans', 'cooked pinto beans', 'chili', /beans|frijoles|lentils?|chickpeas|black[- ]eyed peas|refried/],
    ['potatoes', 'roasted potatoes', 'vegetables', /potatoes|potato|fries|papas|hash ?browns?|tater tots?|latkes/],
    ['vegetables', 'roasted vegetables', 'salad', /vegetables?|veggies?|broccoli|asparagus|brussels sprouts|cauliflower|zucchini|squash|green beans|carrots|corn|elotes?|cabbage|spinach|mushrooms?|eggplant|greens|nopales|calabacitas|okra/],
    ['eggs', 'a breakfast plate of eggs', '', /eggs?|omelets?|omelettes?|frittatas?|quiches?|huevos|migas|chilaquiles|breakfast (?:\w+ )?(?:burritos?|tacos?|casserole|skillet|sandwich(?:es)?)|benedict/],
    ['pancakes', 'pancakes with syrup', '', /pancakes?|waffles?|french toast|crepes?|hotcakes/],
    ['bread', 'a sliced homemade loaf', '', /breads?|loaf|rolls|buns|biscuits|cornbread|focaccia|bagels?|pretzels?|naan|tortillas|baguettes?|brioche|conchas?|pan dulce|donuts?|doughnuts?|cinnamon rolls?|croissants?|dough/],
    ['pie', 'a fruit pie', 'cake', /pies?|tarts?|cobblers?|crisp|crumble|galettes?|turnovers?|pecan pie|empanadas de|strudel/],
    ['sauce', 'a bowl of sauce', '', /sauces?|salsas?|marinades?|dressings?|gravy|rubs?|seasoning|pesto|chimichurri|vinaigrette|brines?|glaze|jams?|syrup|mole|adobo|aioli|chutney/],
    ['burrito', 'a burrito cut in half', 'tacos', /burritos?|chimichangas?|quesadillas?|crunch ?wraps?|mulitas/],
    ['pozole', 'red pozole', 'soup', /pozole|posole|menudo|birria consomme/],
    ['curry', 'curry with rice', 'stew', /curry|curries|tikka masala|korma|vindaloo|masala|dal|dahl/],
    ['noodles', 'a bowl of noodles', 'stir-fry', /noodles?|ramen|lo mein|chow mein|pad thai|udon|yakisoba|pho|soba|japchae|pancit|drunken noodles/],
    ['wings', 'saucy chicken wings', 'fried-chicken', /wings|buffalo chicken bites|drumettes/],
    ['dip', 'guacamole with chips', 'bites', /dips?|guacamole|queso|hummus|nachos|pico de gallo|bean dip|salsa verde|ceviche/],
    ['bites', 'small party appetizers', '', /bites|poppers|egg rolls?|spring rolls?|potstickers|wontons?|empanadas?|pinwheels?|skewers|kabobs?|kebabs?|deviled eggs|bruschetta|crostini|stuffed mushrooms|lumpia|samosas?|appetizers?|cheese balls?|pigs in a blanket|dumplings? rolls/],
    ['meatballs', 'meatballs in sauce', 'pasta-red', /meatballs?/],
    ['ribs', 'glazed barbecue ribs', 'pork', /ribs|bbq|barbecue|burnt ends/],
    ['mac-cheese', 'macaroni and cheese', 'pasta-creamy', /mac(?:aroni)?(?: and| &| n| 'n'?)? cheese|chili mac|macaroni/],
    ['pasta-salad', 'cold pasta salad', 'salad', /(?:pasta|macaroni|potato|tuna|egg|chicken|orzo|tortellini) salad|coleslaw|slaw/],
    ['drink', 'a cold fruit drink', '', /drinks?|smoothies?|lemonade|limeade|agua fresca|aguas frescas|punch|juice|margaritas?|cocktails?|mocktails?|sangria|iced tea|sweet tea|milkshakes?|shakes?|micheladas?|horchata|slush(?:ies|y)?|spritzers?/],
    ['hot-drink', 'a mug of hot chocolate', 'drink', /hot chocolate|hot cocoa|lattes?|coffee|champurrado|atole|cider|chai|cappuccino|tea/],
    ['brownies', 'a stack of brownies', 'cookies', /brownies?|blondies?|fudge|bars|truffles?|rice krispies? treats?/],
    ['muffins', 'muffins', 'bread', /muffins?|scones?/],
    ['frozen', 'ice cream', 'cake', /ice creams?|sorbets?|popsicles?|paletas?|gelato|puddings?|flan|mousse|custard|panna cotta|parfaits?|frozen yogurt|sundaes?|jello|creme brulee|arroz con leche/]
  ];
  const BY = {}; FOOD.forEach(f => { BY[f[0]] = { label: f[1], next: f[2], re: f[3] ? new RegExp('(?:^|[^\\p{L}\\p{N}])(' + f[3].source + ')(?=$|[^\\p{L}\\p{N}])', 'gu') : null }; });
  // foods that are often only part of the dish: "Steak and Eggs" is a steak, "Chicken and Rice" is chicken
  const WEAK = new Set(['chicken', 'beef', 'pork', 'fish', 'shrimp', 'beans', 'vegetables', 'potatoes', 'eggs', 'rice', 'sauce']);
  const find = t => { const hits = []; FOOD.forEach(f => { const re = BY[f[0]].re; if (!re) return; re.lastIndex = 0; let m; while ((m = re.exec(t))) { const b = m.index + m[0].length; hits.push({ k: f[0], a: b - m[1].length, b: b }); re.lastIndex = b; } }); return hits; };
  // the dish is the last dish word before "with", "in", "de"\u2026: Chicken Tortilla Soup is a soup, Tacos with Salsa are tacos, Taco Sauce is a sauce
  function dish(title) {
    const t = clean(title).replace(/[\u2018\u2019]/g, '\'').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().replace(/arroz con leche/g, 'rice pudding').replace(/chil[ei] con carne/g, 'chili'), head = t.split(/,| (?:with|w\/|in|over|on|topped|served|for|con|de|del|a la|al|from|using)(?= )/)[0];
    for (const s of head !== t ? [head, t] : [t]) {
      const h = find(s).filter((x, i, l) => !l.some(y => y !== x && y.a <= x.a && y.b >= x.b && y.b - y.a > x.b - x.a)).sort((x, y) => y.b - x.b || (y.b - y.a) - (x.b - x.a)); if (!h.length) continue;
      if (WEAK.has(h[0].k)) { const i = Math.max(s.lastIndexOf(' and ', h[0].a), s.lastIndexOf(' & ', h[0].a)), p = i > 0 && h.find(x => x.b <= i); if (p) return p.k; }
      return h[0].k;
    }
    return '';
  }
  const CAT = { marinades: 'sauce', soups: 'soup', salads: 'salad', breakfast: 'eggs', desserts: 'cake', bread: 'bread', baking: 'bread', drinks: 'drink', apps: 'bites', sides: 'vegetables' };
  const MEAT = [[/^(?:chicken|turkey|ground turkey|ground chicken|rotisserie chicken)$/, 'chicken'], [/^(?:shrimp)$/, 'shrimp'], [/^(?:salmon|fish|tuna|cod|tilapia|crab)$/, 'fish'], [/beef|steak/, 'beef'], [/^(?:pork|ham|bacon|sausage|chorizo|carnitas)$/, 'pork']];
  // r: {title, cats: YumYum's categories, foods: foods in its list, most important first}. '' when there's nothing to go by: the drawing stays
  function food(r) { const d = dish(r.title); if (d) return d; if (/\b(?:oats|oatmeal|granola|porridge|cereal)\b/.test(clean(r.title))) return ''; const c = r.cats || [], k = ['marinades', 'soups', 'salads', 'desserts', 'drinks', 'breakfast', 'apps', 'bread', 'baking', 'sides'].find(x => c.indexOf(x) >= 0); if (k) return CAT[k]; for (const f of r.foods || []) { const m = MEAT.find(x => x[0].test(f)); if (m) return m[1]; } return c.indexOf('main') >= 0 ? 'dinner' : ''; }
  // the picture that's there: this one, or the closest one that is
  function near(k, have) { for (let i = 0, s = new Set(); k && !s.has(k) && i < 12; i++, k = (BY[k] || {}).next) { if (have.indexOf(k) >= 0) return k; s.add(k); } return ''; }
  const HAVE = ['tacos', 'enchiladas', 'soup', 'chili', 'pasta-red', 'pasta-creamy', 'casserole', 'chicken', 'beef', 'pork', 'fish', 'burger', 'salad', 'cake', 'cookies', 'dinner']; // pictures in vendor/r2/food, written by tools/make_food.py

  return { boxes, join, sift, areas, flat, fullPhoto, lines, owners, names, match, under, caption, facing, bleed, edgeNum, printed, inOrder, habit, FOOD: FOOD.map(f => ({ k: f[0], t: f[1] })), dish, food, near, HAVE };
})();
/* ---- end pictures ---- */

module.exports = YPic;
