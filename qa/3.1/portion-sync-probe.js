// Planning probe only: which shape of data survives two devices tapping at once, through the released sync engine (3.0.0.10, lib/sync.js)?
// Run it on the released engine (this branch's own lib/sync.js is older):
//   git show 80e9b5b:lib/sync.js > /tmp/sync-released.js && node qa/3.1/portion-sync-probe.js /tmp/sync-released.js
const S = require(require('path').resolve(process.argv[2]));
const t0 = 1767225600000, H = (ms, d) => String(t0 + ms).padStart(13, '0') + '.0000.' + d;
const merge = (base, L, R) => S.mergeSettings(base, L, R, {}, {});
const left = (b, evs) => { const seen = new Set(), un = new Set(evs.filter(e => e.y === 'undo').map(e => e.of)); let f = b.fr, z = b.fz; evs.forEach(e => { if (seen.has(e.i) || un.has(e.i)) return; seen.add(e.i); if (e.y === 'eat' || e.y === 'toss') { if (e.w === 'fr') f -= e.n; else z -= e.n; } if (e.y === 'move') { if (e.w === 'fr') { f -= e.n; z += e.n; } else { z -= e.n; f += e.n; } } }); return { f, z }; };
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : '  -> ' + JSON.stringify(x))); };

// A. one stored count per batch (the obvious way)
{ const base = { 'mp:b1': { fr: 4, fz: 4 } };
  const m = merge(base, { settings: { 'mp:b1': { fr: 3, fz: 4 } }, keyH: { 'mp:b1': H(1000, 'phone') } }, { settings: { 'mp:b1': { fr: 3, fz: 4 } }, keyH: { 'mp:b1': H(1001, 'tablet') } });
  console.log('A. one count per batch, both devices tap Ate one: should be 2 left, engine gives', m.settings['mp:b1'].fr);
  const m2 = merge(base, { settings: { 'mp:b1': { fr: 3, fz: 4 } }, keyH: { 'mp:b1': H(1000, 'phone') } }, { settings: { 'mp:b1': { fr: 2, fz: 6 } }, keyH: { 'mp:b1': H(1001, 'tablet') } });
  console.log('   phone eats 1 while tablet freezes 2: should be 1 fridge / 6 freezer, engine gives', JSON.stringify(m2.settings['mp:b1'])); }

// B. each device keeps its own log; the count is worked out from both logs
{ const batch = { fr: 4, fz: 4 }, K = d => 'mpl:b1:' + d;
  const base = { 'mp:b1': batch };
  const P = { settings: { 'mp:b1': batch, [K('phone')]: [{ i: 'p1', y: 'eat', w: 'fr', n: 1 }] }, keyH: { [K('phone')]: H(1000, 'phone') } };
  const T = { settings: { 'mp:b1': batch, [K('tablet')]: [{ i: 't1', y: 'eat', w: 'fr', n: 1 }, { i: 't2', y: 'move', w: 'fr', n: 2 }] }, keyH: { [K('tablet')]: H(1001, 'tablet') } };
  const all = s => Object.keys(s).filter(k => k.startsWith('mpl:b1:')).flatMap(k => s[k]);
  const a = merge(base, P, T), b = merge(base, T, P);
  ok('B1 both logs survive, same answer on both devices', JSON.stringify(left(batch, all(a.settings))) === JSON.stringify(left(batch, all(b.settings))), left(batch, all(a.settings)));
  ok('B2 the count is right (4 - 1 - 1 - 2 = 0 fridge, 6 freezer)', left(batch, all(a.settings)).f === 0 && left(batch, all(a.settings)).z === 6);
  // merging again (retry, or the same copy twice) changes nothing
  const a2 = merge(a.settings, { settings: a.settings, keyH: a.keyH }, { settings: a.settings, keyH: a.keyH });
  ok('B3 syncing the same thing twice changes nothing', JSON.stringify(left(batch, all(a2.settings))) === JSON.stringify(left(batch, all(a.settings))) && !a2.changed);
  // the tablet undoes the phone's tap; the phone eats another meanwhile
  const P2 = { settings: Object.assign({}, a.settings, { [K('phone')]: a.settings[K('phone')].concat([{ i: 'p2', y: 'eat', w: 'fz', n: 1 }]) }), keyH: Object.assign({}, a.keyH, { [K('phone')]: H(3000, 'phone') }) };
  const T2 = { settings: Object.assign({}, a.settings, { [K('tablet')]: a.settings[K('tablet')].concat([{ i: 't3', y: 'undo', of: 'p1' }]) }), keyH: Object.assign({}, a.keyH, { [K('tablet')]: H(3001, 'tablet') }) };
  const c = merge(a.settings, P2, T2);
  ok('B4 undo on one device and a new tap on the other both count', left(batch, all(c.settings)).f === 1 && left(batch, all(c.settings)).z === 5, left(batch, all(c.settings)));
  // both tap the last one
  const one = { fr: 1, fz: 0 }, d = merge({ 'mp:b2': one }, { settings: { 'mp:b2': one, 'mpl:b2:phone': [{ i: 'x', y: 'eat', w: 'fr', n: 1 }] }, keyH: {} }, { settings: { 'mp:b2': one, 'mpl:b2:tablet': [{ i: 'y', y: 'eat', w: 'fr', n: 1 }] }, keyH: {} });
  const l = left(one, Object.keys(d.settings).filter(k => k.startsWith('mpl:b2')).flatMap(k => d.settings[k]));
  console.log('B5 both tap the last portion: the sum is', l.f, '(below zero, so it has to show 0 and ask, not hide it)'); }

// C. what a year of it weighs in the cloud copy (4 MB cap on a save, 197 KB for 66 recipes on Dec 23)
{ const s = {}, H2 = {}, T2 = {}; let n = 0;
  for (let w = 0; w < 52; w++) for (let r = 0; r < 3; r++) { const id = 'b' + w + r; s['mp:' + id] = { r: 'r-abcdefgh1234', t: 'Slow Cooker Chicken Tinga', at: t0 + w * 6048e5, n: 8, fr: 4, fz: 4, k: 'meat' };
    ['ph0ne1', 'tab1e1'].forEach(d => { s['mpl:' + id + ':' + d] = Array.from({ length: 4 }, () => ({ i: 'e' + (n++).toString(36), y: 'eat', w: 'fr', n: 1, at: t0 + n * 1000 })); });
    Object.keys(s).forEach(k => { H2[k] = H(n, 'ph0ne1'); T2[k] = t0 + n; }); }
  console.log('C. a year of weekly sessions, 3 Yums each, every portion logged:', Math.round(JSON.stringify({ s, H2, T2 }).length / 1024), 'KB before any tidying'); }
process.exit(bad ? 1 : 0);
