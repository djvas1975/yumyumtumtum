// A photo picked by hand, and one taken off by hand, always beat one YumYum found by itself (3.2.0.2, ChatGPT's review of 3.2.0.1).
// The real sync engine, both ways round, with and without a last synced copy, over several syncs, and next to a device still on
// 3.1.1.4 (its engine is taken from git). Run: node tests/photo-priority.test.js
const S = require('../lib/sync.js'), cp = require('child_process'), path = require('path'), Module = require('module');
const R = path.join(__dirname, '..'), OLD = (() => { const m = new Module('old-sync'); m._compile(cp.execFileSync('git', ['-C', R, 'show', '3eb17f0:lib/sync.js'], { encoding: 'utf8', maxBuffer: 1 << 24 }), 'old-sync.js'); return m.exports; })();
let fails = 0, n = 0; const ok = (c, m, x) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  -> ' + JSON.stringify(x))); if (!c) fails++; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const T0 = Date.parse('2027-01-01T12:00:00Z'), iso = t => new Date(t).toISOString(), clk = d => ({ dev: d, w: 0, c: 0, off: 0 }), deep = x => JSON.parse(JSON.stringify(x));
const edit = (E, r, ch, dev, at) => { const o = Object.assign({}, r, ch, { updatedAt: iso(at) }); Object.keys(ch).forEach(k => { if (ch[k] === undefined) delete o[k]; }); return E.stampEdit(r, o, clk(dev), at); };
const soup = S.stampEdit(null, { id: 'y1', title: 'Chicken Soup', ingredients: ['1 chicken'], steps: ['Simmer.'], notes: '', createdAt: iso(T0), updatedAt: iso(T0) }, clk('phone'), T0);
const cloud = r => { const o = Object.assign({}, r); if (o.photoKey) { o.photoRef = o.photoKey; delete o.photoKey; } return deep(o); }; // as it goes up
const pic = r => r.photoKey || r.photoRef || null;
// what the app writes for each: a photo from the form, one YumYum found (picAdd, Get it), and Remove photo
const mine = (r, k, dev, at, E) => edit(E || S, r, Object.assign({ photoKey: k, photoRef: undefined, noPic: undefined }, r.picAuto ? { picAuto: undefined } : {}), dev, at), found = (r, k, dev, at) => edit(S, r, { photoKey: k, picAuto: k }, dev, at), off = (r, dev, at) => edit(S, r, { photoKey: null, photoRef: undefined, picAuto: undefined, noPic: true }, dev, at);
const both = (b, x, y, E) => [(E || S).mergeRecord(b, x, cloud(y), { hlc: clk('a'), now: T0 + 9e6 }).rec, (E || S).mergeRecord(b, y, cloud(x), { hlc: clk('b'), now: T0 + 9e6 }).rec];

// ---- ChatGPT's reproduction: no photo on either, the phone picks one, the tablet then finds one, and they sync
{ const m = mine(soup, 'p-mine', 'phone', T0 + 1000), a = found(soup, 'p-found', 'tablet', T0 + 60000);
  eq(both(soup, m, a).map(pic), ['p-mine', 'p-mine'], 'the photo picked by hand wins over a later automatic one, whichever device syncs first'); eq(both(soup, mine(soup, 'p-mine', 'phone', T0 + 90000), a).map(pic), ['p-mine', 'p-mine'], 'and over an earlier one');
  eq(both(null, m, a).map(pic), ['p-mine', 'p-mine'], 'also with no last synced copy to compare with'); ok(both(soup, m, a).every(r => !r.picAuto && r.title === 'Chicken Soup'), 'and it isn\'t marked as found by YumYum');
  // the whole box, several syncs: phone up, tablet down and up, phone down
  const box = r => ({ recipes: [r], collections: [], settings: {}, gone: {}, gonev: {}, keyT: {}, keyH: {} }), B = { recipes: { y1: soup }, cols: {}, settings: {}, keyH: {} }, st = { known: ['y1'] };
  for (const first of ['phone', 'tablet']) { const one = first === 'phone' ? m : a, two = first === 'phone' ? a : m, s1 = S.mergeBox(B, box(one), box(cloud(soup)), st, { hlc: clk('x'), now: T0 + 1e5 }), up1 = s1.send.map(cloud)[0], s2 = S.mergeBox(B, box(two), box(up1), st, { hlc: clk('y'), now: T0 + 2e5 }), up2 = s2.changed ? cloud(s2.send[0]) : up1, s3 = S.mergeBox({ recipes: { y1: up1 }, cols: {}, settings: {}, keyH: {} }, box(one), box(up2), st, { hlc: clk('x'), now: T0 + 3e5 });
    eq([pic(s2.recipes[0]), pic(s3.recipes[0]), s3.changed, s3.reviews.length + s2.reviews.length], ['p-mine', 'p-mine', false, 0], 'whole box, the ' + first + ' first: both end on the picked photo, with nothing left to send or ask'); } }

// ---- Remove photo is an answer too
{ const x = off(soup, 'phone', T0 + 1000), a = found(soup, 'p-found', 'tablet', T0 + 60000), r = both(soup, x, a); eq(r.map(y => [pic(y), !!y.noPic, !!y.picAuto]), [[null, true, false], [null, true, false]], '"no photo" on one device beats a later automatic photo on the other'); eq(both(soup, off(soup, 'phone', T0 + 90000), a).map(pic), [null, null], 'and an earlier one'); eq(both(null, x, a).map(y => [pic(y), !!y.noPic]), [[null, true], [null, true]], 'also with no last synced copy'); eq(both(null, off(soup, 'phone', T0 + 90000), a).map(y => [pic(y), !!y.noPic]), [[null, true], [null, true]], 'either way round');
  const was = found(soup, 'p-found', 'tablet', T0 + 500), c = cloud(was); eq(both(was, off(was, 'phone', T0 + 1000), edit(S, c, { notes: 'x' }, 'tablet', T0 + 5000)).map(y => [pic(y), y.notes]), [[null, 'x'], [null, 'x']], 'taking off an automatic photo that had synced holds while the other device edits something else');
  eq(both(was, off(was, 'phone', T0 + 9000), mine(was, 'p-mine', 'tablet', T0 + 1000)).map(pic), [null, null], 'two answers by hand: the later one counts (taken off last)'); eq(both(was, off(was, 'phone', T0 + 1000), mine(was, 'p-mine', 'tablet', T0 + 9000)).map(y => [pic(y), !!y.noPic]), [['p-mine', false], ['p-mine', false]], 'two answers by hand: the later one counts (picked last), and "no photo" doesn\'t stay behind');
  const odd = Object.assign(deep(a), { noPic: true }); eq(both(soup, odd, odd).map(pic), [null, null], 'an automatic photo next to "no photo" on both (left by 3.1.1.4) is cleaned up'); }

// ---- everything else stays as it was
{ const m = mine(soup, 'p-1', 'phone', T0 + 1000), m2 = mine(soup, 'p-2', 'tablet', T0 + 5000); eq(both(soup, m, m2).map(pic), ['p-2', 'p-2'], 'two photos picked by hand: the later one, as before'); eq(both(m, mine(m, 'p-3', 'phone', T0 + 9000), m).map(pic), ['p-3', 'p-3'], 'a photo changed on one device only');
  const a = found(soup, 'p-a', 'phone', T0 + 1000), b = found(soup, 'p-b', 'tablet', T0 + 2000), r = both(soup, a, b); eq([pic(r[0]), pic(r[1]), r[0].picAuto === pic(r[0])], ['p-a', 'p-a', true], 'two automatic ones: both devices settle on the same one, still marked'); eq(both(soup, a, soup).map(y => [pic(y), y.picAuto]), [['p-a', 'p-a'], ['p-a', 'p-a']], 'an automatic photo on one device reaches the other');
  const over = mine(a, 'p-mine', 'tablet', T0 + 3000); ok(!S.autoPhoto(Object.assign({}, over, { picAuto: 'p-a' })) && S.autoPhoto(a), 'the mark counts only for the photo it names'); eq(both(a, over, edit(S, a, { notes: 'n' }, 'phone', T0 + 9000)).map(pic), ['p-mine', 'p-mine'], 'a picked photo in place of an automatic one goes to both');
  const link = edit(S, m, { photoKey: 'p-new', photoRef: undefined }, 'tablet', T0 + 4000); eq(both(m, link, m).map(pic), ['p-new', 'p-new'], 'a photo replaced on purpose in the form is a choice like any other');
  const d = edit(S, soup, { photoData: 'data:image/png;base64,AAAA' }, 'phone', T0 + 1000); eq(both(soup, d, found(soup, 'p-x', 'tablet', T0 + 9000)).map(y => [pic(y), !!y.photoData]), [[null, true], [null, true]], 'a picked photo kept inside the recipe itself isn\'t lost to an automatic one'); }

// ---- one device still on 3.1.1.4
{ const m = mine(soup, 'p-mine', 'phone', T0 + 1000, OLD), a = found(soup, 'p-found', 'tablet', T0 + 60000), old = OLD.mergeRecord(soup, m, cloud(a), { hlc: clk('a'), now: T0 + 9e6 }).rec; eq(pic(old), 'p-mine', 'the phone on 3.1.1.4 keeps its picked photo when the tablet\'s automatic one is already in the cloud'); eq(pic(S.mergeRecord(soup, a, cloud(m), { hlc: clk('b'), now: T0 + 9e6 }).rec), 'p-mine', 'and the tablet takes it');
  const back = S.mergeRecord(cloud(a), a, cloud(old), { hlc: clk('b'), now: T0 + 9.1e6 }); eq([pic(back.rec), !!back.rec.picAuto && back.rec.picAuto === pic(back.rec)], ['p-mine', false], 'after that the tablet has the picked photo, not marked automatic'); }

// ---- many random cases: the same answer on both devices, and a choice by hand never loses to an automatic photo
{ let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; }; let bad = 0, lost = 0, loops = 0;
  for (let i = 0; i < 600; i++) { const t = T0 + i * 1e5, base = [soup, mine(soup, 'p-0', 'x', t - 5e4), found(soup, 'p-0', 'x', t - 5e4), off(soup, 'x', t - 5e4)][rnd(4)], act = (k, dev, at) => { const z = rnd(5); if (z === 0) return [mine(base, 'p-' + k, dev, at), 'hand']; if (z === 1 && !pic(base) && !base.noPic) return [found(base, 'p-' + k, dev, at), 'auto']; if (z === 2 && pic(base)) return [off(base, dev, at), 'off']; if (z === 3) return [edit(S, base, { notes: 'n' + k }, dev, at), '']; return [base, '']; };
    const [L, a] = act('l', 'phone', t + rnd(5) * 1000), [Q, c] = act('r', 'tablet', t + rnd(5) * 1000 + 7), b = rnd(4) ? base : null, [x, y] = both(b, L, Q); if (!S.sameRecord(x, y)) bad++; if (!b) continue;
    const hand = [[L, a], [Q, c]].filter(z => z[1] === 'hand').map(z => pic(z[0])); if (hand.length && a !== 'off' && c !== 'off' && hand.indexOf(pic(x)) < 0) lost++; if ([a, c].indexOf('off') >= 0 && !hand.length && pic(x)) lost++; if (x.noPic && pic(x)) lost++;
    const z = S.mergeRecord(base, deep(y), cloud(x), { hlc: clk('tablet'), now: t + 9e6 + 1e4 }); if (S.mergeRecord(cloud(z.rec), deep(x), cloud(z.rec), { hlc: clk('phone'), now: t + 9e6 + 2e4 }).changed) loops++; }
  eq([bad, lost, loops], [0, 0, 0], '600 random cases: the same on both devices, nothing chosen by hand lost, and no endless re-sending'); }
console.log(fails ? '\n' + fails + ' of ' + n + ' failed' : '\nall ' + n + ' passed'); process.exit(fails ? 1 : 0);
