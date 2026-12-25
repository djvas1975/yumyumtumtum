// The 0.5b sync engine (lib/sync.js), offline. Run: node tests/sync-engine.test.js
// Spec v0.4 section 6: T-M1 to T-M15 at the engine level (the browser tests run the same cases through the app), the
// clock, lineage, and Dave's Dec 20 additions (uncertain legacy edits to review, unresolved conflicts kept).
const S = require('../lib/sync.js');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };
const T0 = Date.parse('2026-12-23T12:00:00Z');
const iso = ms => new Date(ms).toISOString();
const clk = dev => ({ dev, w: 0, c: 0, off: 0 });
const deep = v => JSON.parse(JSON.stringify(v));

// ---------- clock ----------
{
  const a = clk('dA');
  const s1 = S.hlcNow(a, T0), s2 = S.hlcNow(a, T0), s3 = S.hlcNow(a, T0 - 5000);
  ok(s1 < s2 && s2 < s3, 'clock: stamps from one device always go up, even if the wall clock steps back');
  const b = clk('dB'); S.hlcSeen(b, s3, T0 - 60e3); const s4 = S.hlcNow(b, T0 - 60e3);
  ok(s4 > s3, 'clock: a change made after seeing another device\'s change sorts later (causality), even with a slow clock');
  const x = S.hlcStr(T0, 0, 'dA'), y = S.hlcStr(T0, 0, 'dB');
  ok(x < y && S.hlcParse(x).w === T0 && S.hlcParse(y).dev === 'dB', 'clock: the same instant on two devices is broken by device id, the same way everywhere');
  const c = clk('dC'), fixed = S.clockFix(c, iso(T0 + 3 * 3600e3), T0 - 100, T0 + 100);
  ok(fixed && Math.abs(c.off - 3 * 3600e3) < 1000 && S.hlcNow(c, T0) > S.hlcStr(T0 + 3 * 3600e3 - 1000, 0, 'z'), 'T-M5: a device clock 3 h off is corrected from the server\'s time');
  const d = clk('dD'); ok(!S.clockFix(d, iso(T0 + 30e3), T0, T0) && d.off === 0, 'clock: under 2 minutes off is left alone');
}

// fixtures: a recipe as the 2.6 app saves it, and one that went through 0.5b
const base26 = (extra) => Object.assign({ id: 'r1', title: 'Chicken Tacos', ingredients: ['1 lb chicken', 'tortillas'], steps: ['Cook', 'Serve'], notes: 'Good', tags: ['easy'], rating: 4, madeCount: 8, createdAt: iso(T0 - 9e8), updatedAt: iso(T0 - 1e6) }, extra || {});
function edit(rec, change, hlc, at) { return S.stampEdit(rec, Object.assign({}, rec, change, { updatedAt: iso(at) }), hlc, at); }

// ---------- holidays by hand (Batch 2): holsOff merges item by item, like hols ----------
{
  const B = base26({ title: 'New Year Pozole', hols: ['christmas'] }), ph = clk('phone'), tb = clk('tablet');
  const L = edit(B, { holsOff: ['newyear'] }, ph, T0);                       // phone takes New Year's off
  const R = edit(B, { hols: ['christmas', 'mexindependence'] }, tb, T0 + 1000); // tablet adds Mexican Independence Day
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 2000 }), m2 = S.mergeRecord(B, R, L, { hlc: tb, now: T0 + 2000 });
  ok(S.same(m.rec.holsOff, ['newyear']) && S.same(m.rec.hols.slice().sort(), ['christmas', 'mexindependence']) && !m.reviews.length && S.sameRecord(m.rec, m2.rec),
    'holidays by hand: taken off on the phone, added on the tablet: both kept, nothing to review, both devices the same');
  const L2 = edit(B, { hols: [] }, ph, T0), R2 = edit(B, { holsOff: ['thanksgiving'] }, tb, T0 + 1);
  const m3 = S.mergeRecord(B, L2, R2, { hlc: ph, now: T0 + 2 });
  ok(S.same(m3.rec.hols, []) && S.same(m3.rec.holsOff, ['thanksgiving']), 'holidays by hand: Christmas removed on one, Thanksgiving taken off on the other: both stick');
  ok(S.SETS.indexOf('holsOff') >= 0 && S.SETS.indexOf('hols') >= 0, 'holsOff is a set field, like hols');
}

// ---------- duplicates (Batch 3): notDup merges item by item; versionOf is one value ----------
{
  const B = base26({ title: 'Carnitas' }), ph = clk('phone'), tb = clk('tablet');
  const L = edit(B, { notDup: ['rA'] }, ph, T0), R = edit(B, { notDup: ['rB'], versionOf: 'rB' }, tb, T0 + 1000);
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 2000 }), m2 = S.mergeRecord(B, R, L, { hlc: tb, now: T0 + 2000 });
  const srt = r => Object.assign({}, r, { notDup: (r.notDup || []).slice().sort() }); // a set: the order isn't part of it (as with tags, the next sync settles it)
  ok(S.same(m.rec.notDup.slice().sort(), ['rA', 'rB']) && m.rec.versionOf === 'rB' && !m.reviews.length && S.sameRecord(srt(m.rec), srt(m2.rec)),
    'duplicates: "not the same as A" on the phone and "a version of B" on the tablet: both kept, nothing to review, both devices the same');
  ok(S.SETS.indexOf('notDup') >= 0, 'notDup is a set field');
}

// ---------- T-M1, T-M2: different fields, and clearing ----------
{
  const B = base26(), ph = clk('phone'), tb = clk('tablet');
  const L = edit(B, { notes: 'Great with salsa' }, ph, T0);
  const R = edit(B, { rating: 5, tags: ['easy', 'weeknight'] }, tb, T0 + 1000);
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 2000 });
  ok(m.rec.notes === 'Great with salsa' && m.rec.rating === 5 && S.same(m.rec.tags, ['easy', 'weeknight']) && !m.reviews.length, 'T-M1: different fields changed on two devices: both kept, nothing to review');
  const L2 = edit(B, { notes: undefined }, ph, T0); delete L2.notes;
  const R2 = edit(B, { steps: ['Cook', 'Serve', 'Enjoy'] }, tb, T0 + 1000);
  const m2 = S.mergeRecord(B, L2, R2, { hlc: ph, now: T0 + 2000 });
  ok(!('notes' in m2.rec) && m2.rec.steps.length === 3 && !m2.reviews.length, 'T-M2: notes cleared on one device, steps edited on the other: both kept, the notes stay cleared');
  const m2b = S.mergeRecord(B, R2, L2, { hlc: tb, now: T0 + 2000 });
  ok(S.sameRecord(m2.rec, m2b.rec), 'T-M2: the other device reaches the same result');
  // sets: a tag added on one and another tag taken off on the other
  const L3 = edit(B, { tags: ['easy', 'kids'] }, ph, T0), R3 = edit(B, { tags: [] }, tb, T0 + 1);
  const m3 = S.mergeRecord(B, L3, R3, { hlc: ph, now: T0 + 2 });
  ok(S.same(m3.rec.tags, ['kids']) && !m3.reviews.length, 'sets: "kids" added here and "easy" taken off there gives ["kids"], no review');
}

// ---------- T-M3: the same text changed on both, twice, then dismissed ----------
{
  const B = base26(), ph = clk('phone'), tb = clk('tablet');
  const L = edit(B, { notes: 'Phone notes' }, ph, T0), R = edit(B, { notes: 'Tablet notes' }, tb, T0 + 1000);
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 2000 });
  ok(m.rec.notes === 'Tablet notes' && m.reviews.length === 1 && m.reviews[0].field === 'notes' && m.rec._y.alt.notes.v === 'Phone notes', 'T-M3: notes changed on both: the newer kept, the other saved in alt and sent to review');
  const B2 = deep(m.rec);
  const L2 = edit(B2, { notes: 'Phone notes again' }, ph, T0 + 3000), R2 = edit(B2, { notes: 'Tablet notes again' }, tb, T0 + 4000);
  const m2 = S.mergeRecord(B2, L2, R2, { hlc: ph, now: T0 + 5000 });
  ok(Object.keys(m2.rec._y.alt).length === 1 && m2.rec._y.alt.notes.v === 'Phone notes again' && m2.rec._y.alt.notes.n === 2, 'T-M3: the second clash replaces the review item (one item, count 2), not a second one');
  const dismissed = S.dismissAlt(deep(m2.rec), 'notes', ph, false, T0 + 6000);
  const m3 = S.mergeRecord(deep(m2.rec), dismissed, deep(m2.rec), { hlc: tb, now: T0 + 7000 });
  const m3b = S.mergeRecord(deep(m2.rec), deep(m2.rec), dismissed, { hlc: tb, now: T0 + 7000 });
  ok(!m3.rec._y.alt && !m3b.rec._y.alt && !m3.reviews.length && m3.rec.notes === 'Tablet notes again', 'T-M3: dismissing clears it on both devices; it doesn\'t come back from the other copy');
  const took = S.dismissAlt(deep(m2.rec), 'notes', ph, true, T0 + 6500);
  const m4 = S.mergeRecord(deep(m2.rec), deep(m2.rec), took, { hlc: tb, now: T0 + 7000 });
  ok(m4.rec.notes === 'Phone notes again' && !m4.rec._y.alt, '"Use this" on the other value: it becomes the value on both devices, the question gone');
  // unresolved conflicts survive another sync with nothing changed
  const again = S.mergeRecord(deep(m2.rec), deep(m2.rec), deep(m2.rec), { hlc: ph, now: T0 + 8000 });
  ok(again.rec._y.alt && again.rec._y.alt.notes.v === 'Phone notes again' && !again.reviews.length, 'an unresolved conflict stays in the recipe through a sync (no new review item)');
}

// ---------- T-M4: exactly the same stamp time on both ----------
{
  const B = base26(), ph = { dev: 'dA', w: T0, c: 0, off: 0 }, tb = { dev: 'dB', w: T0, c: 0, off: 0 };
  const L = S.stampEdit(B, Object.assign({}, B, { title: 'Tacos A', updatedAt: iso(T0) }), ph, T0 - 5);
  const R = S.stampEdit(B, Object.assign({}, B, { title: 'Tacos B', updatedAt: iso(T0) }), tb, T0 - 5);
  const onA = S.mergeRecord(B, L, R, { now: T0 + 1 }), onB = S.mergeRecord(B, R, L, { now: T0 + 1 });
  ok(S.hlcParse(S.stampOf(L, 'title')).w === S.hlcParse(S.stampOf(R, 'title')).w && onA.rec.title === onB.rec.title && onA.rec.title === 'Tacos B', 'T-M4: same instant on two devices: the same winner on both (device id), deterministic');
}

// nine other recipes on both sides, so one deletion is 10% of the box (the mass-deletion hold is for more than 20%)
const FILL = Array.from({ length: 9 }, (_, i) => base26({ id: 'f' + i, title: 'Filler ' + i }));
const FILLB = Object.fromEntries(FILL.map(r => [r.id, r]));
// ---------- T-M6: edit vs delete, both orders ----------
{
  const B = base26(), ph = clk('phone'), tb = clk('tablet');
  const edited = edit(B, { notes: 'Edited later' }, tb, T0 + 5000);
  // deleted on the phone at T0, edited on the tablet later: the tablet asks
  const box = (rs, gone, gonev) => ({ recipes: rs, collections: [], settings: {}, gone: gone || {}, gonev: gonev || {} });
  const delStamp = S.stampOf(B);
  const onTablet = S.mergeBox({ recipes: { r1: B } }, box([edited]), box([], { 'r:r1': T0 }, { 'r:r1': delStamp }), { known: ['r1'] }, { hlc: tb, now: T0 + 6000 });
  ok(onTablet.recipes.length === 1 && onTablet.reviews.some(x => x.kind === 'del' && x.where === 'there') && !onTablet.send.some(r => r.id === 'r1') && !onTablet.deleted.length,
    'T-M6: deleted on one device, changed on the other later: kept there, asked about, not sent back yet');
  const onPhone = S.mergeBox({ recipes: { r1: B } }, box([], { 'r:r1': T0 }, { 'r:r1': delStamp }), box([edited]), { known: ['r1'] }, { hlc: ph, now: T0 + 6000 });
  ok(onPhone.recipes.length === 1 && onPhone.restored.indexOf('r1') >= 0 && onPhone.reviews.some(x => x.kind === 'del' && x.where === 'here'), 'T-M6: the deleting device sees the later edit: the recipe comes back with a question, never a silent delete');
  const plain = S.mergeBox({ recipes: Object.assign({ r1: B }, FILLB) }, box([B].concat(FILL)), box(FILL, { 'r:r1': T0 }, { 'r:r1': delStamp }), { known: ['r1'] }, { hlc: tb, now: T0 + 6000 });
  ok(!plain.recipes.some(r => r.id === 'r1') && plain.deleted[0] === 'r1' && !plain.reviews.length, 'T-M6: deleted there and untouched here: the delete applies');
  // legacy marker (a plain time from 2.6) and a record edited after it: review instead of 2.6's silent comeback
  const leg = S.mergeBox({ recipes: { r1: B } }, box([edit(B, { notes: 'after' }, tb, T0 + 9000)]), box([], { 'r:r1': T0 }), { known: ['r1'] }, { hlc: tb, now: T0 + 9500 });
  ok(leg.reviews.some(x => x.kind === 'del'), 'T-M6: a 2.6 delete marker and a later edit here: review');
}

// ---------- T-M7, T-M8: made it ----------
{
  const legacy = base26({ madeCount: 8 }), ph = clk('phone');
  let phone = S.stampEdit(legacy, Object.assign({}, legacy), ph, T0);
  phone = S.madeAdd(phone, 'cook-1', 'phone', T0 + 10);
  phone = S.madeAdd(phone, 'cook-2', 'phone', T0 + 20);
  phone = S.madeAdd(phone, 'cook-2', 'phone', T0 + 30); // a retry after a reload: same id
  ok(phone.madeCount === 10 && S.madeOf(phone).base === 8, 'T-M7: legacy 8 becomes the baseline; two completions make 10; a retry with the same id still 10');
  const tablet26 = Object.assign({}, legacy, { madeCount: 9, updatedAt: iso(T0 + 40) }); // the tablet, still 2.6, marks it made
  const m = S.mergeRecord(legacy, phone, tablet26, { hlc: ph, now: T0 + 50 });
  ok(m.rec.madeCount === 11 && !m.reviews.length, 'T-M7: meanwhile the 2.6 tablet made it once (8 -> 9): total 11, nothing lost, nothing doubled');
  const again = S.mergeRecord(deep(m.rec), deep(m.rec), deep(m.rec), { hlc: ph, now: T0 + 60 });
  ok(again.rec.madeCount === 11, 'T-M7: merging again (restart, retry) stays 11');
  const lower = Object.assign({}, legacy, { madeCount: 7, updatedAt: iso(T0 + 40) });
  const m2 = S.mergeRecord(legacy, phone, lower, { hlc: ph, now: T0 + 50 });
  ok(m2.rec.madeCount === 10 && m2.reviews.some(x => x.field === 'madeCount'), 'T-M8: the 2.6 count went down: no automatic change, asked about');
  const undone = S.madeUndo(phone, 'cook-2', T0 + 70);
  const m3 = S.mergeRecord(deep(phone), undone, deep(phone), { hlc: ph, now: T0 + 80 });
  ok(m3.rec.madeCount === 9, 'made it: undo travels like any change (10 -> 9)');
  const tb = clk('tablet');
  const t2 = S.madeAdd(S.stampEdit(legacy, Object.assign({}, legacy), tb, T0), 'cook-t', 'tablet', T0 + 15);
  const both = S.mergeRecord(legacy, phone, t2, { hlc: ph, now: T0 + 90 });
  ok(both.rec.madeCount === 11, 'made it: two devices each completing = two more (8 + 2 + 1)');
}

// ---------- T-M9: away 200 days, deleted elsewhere 150 days ago ----------
{
  const B = base26(), ph = clk('phone'), now = T0 + 200 * 864e5, delAt = T0 + 50 * 864e5;
  const box = (rs, gone, gonev) => ({ recipes: rs, collections: [], settings: {}, gone: gone || {}, gonev: gonev || {} });
  const m = S.mergeBox({ recipes: Object.assign({ r1: B }, FILLB) }, box([B].concat(FILL)), box(FILL, { 'r:r1': delAt }, { 'r:r1': S.stampOf(B) }), { known: ['r1'] }, { hlc: ph, now });
  ok(!m.recipes.some(r => r.id === 'r1') && m.deleted[0] === 'r1', 'T-M9: back after 200 days, deleted elsewhere 150 days ago (0.5b keeps markers 2 years): no comeback');
  const m2 = S.mergeBox({ recipes: { r1: B } }, box([B]), box([]), { known: ['r1'] }, { hlc: ph, now });
  ok(m2.ambiguous[0] === 'r1' && m2.reviews.some(x => x.kind === 'only') && !m2.send.some(r => r.id === 'r1'), 'T-M9: the marker was pruned by a 2.6 write: "found only on this device", asked about, not sent back');
  const old = S.mergeBox({ recipes: {} }, box([], { 'r:r1': T0 - 800 * 864e5 }), box([]), {}, { hlc: ph, now: T0 });
  ok(!old.gone['r:r1'], 'markers older than 2 years are dropped');
}

// ---------- T-M10 / Dave: an upgrading device with unsent 2.6 edits and no base ----------
{
  const lastPull = T0 - 1e5;
  const cloud = base26({ notes: 'Cloud notes', rating: 5, updatedAt: iso(T0 - 5e4) });
  const here = base26({ notes: 'Unsent phone notes', steps: ['Cook', 'Serve', 'Phone step'], updatedAt: iso(T0 - 4e4) });
  const m = S.mergeRecord(null, here, cloud, { lastPull, now: T0 });
  const fields = m.reviews.map(x => x.field).sort();
  ok(m.rec.notes === 'Unsent phone notes' && fields.indexOf('notes') >= 0 && fields.indexOf('steps') >= 0 && m.rec._y.alt.notes.v === 'Cloud notes', 'T-M10: changed on both since the last pull, no base: text kept AND the other version saved for review (uncertain legacy edits never resolved silently)');
  const onlyHere = S.mergeRecord(null, here, base26({ updatedAt: iso(T0 - 2e5) }), { lastPull, now: T0 });
  ok(onlyHere.rec.notes === 'Unsent phone notes' && onlyHere.rec.steps.length === 3 && !onlyHere.reviews.length, 'T-M10: changed only here since the last pull: this device\'s edits win, no review');
  const eq = S.mergeRecord(null, base26(), base26(), { lastPull, now: T0 });
  ok(!eq.reviews.length && !eq.changed, 'no base, same on both: nothing to do');
}

// ---------- T-M11: 15 deletions arrive ----------
{
  const box = (rs, gone, gonev) => ({ recipes: rs, collections: [], settings: {}, gone: gone || {}, gonev: gonev || {} });
  const recs = Array.from({ length: 30 }, (_, i) => base26({ id: 'r' + i, title: 'R' + i }));
  const B = {}; recs.forEach(r => { B[r.id] = r; });
  const remain = recs.slice(15), gone = {}, gonev = {};
  recs.slice(0, 15).forEach(r => { gone['r:' + r.id] = T0; gonev['r:' + r.id] = S.stampOf(r); });
  const ph = clk('phone');
  const m = S.mergeBox({ recipes: B }, box(recs), box(remain, gone, gonev), { known: recs.map(r => r.id) }, { hlc: ph, now: T0 + 10 });
  ok(m.recipes.length === 30 && Object.keys(m.held).length === 15 && m.mass && m.reviews.some(x => x.kind === 'mass' && x.n === 15) && !m.deleted.length, 'T-M11: 15 deletions at once: nothing deleted, all held, one question');
  ok(m.send.length === 15 && !m.send.some(r => m.held[r.id]), 'T-M11: held recipes aren\'t sent back (no re-upload)');
  const again = S.mergeBox({ recipes: B }, box(recs), box(remain, gone, gonev), { known: recs.map(r => r.id), held: m.held }, { hlc: ph, now: T0 + 20 });
  ok(again.recipes.length === 30 && Object.keys(again.held).length === 15 && !again.deleted.length, 'T-M11: the held state survives a restart and another sync');
  const few = S.mergeBox({ recipes: B }, box(recs), box(recs.slice(2), { 'r:r0': T0, 'r:r1': T0 }, { 'r:r0': S.stampOf(recs[0]), 'r:r1': S.stampOf(recs[1]) }), { known: recs.map(r => r.id) }, { hlc: ph, now: T0 + 30 });
  ok(few.recipes.length === 28 && few.deleted.length === 2 && !few.mass, 'a couple of deletions just apply');
}

// ---------- T-M12: an outgoing send much smaller than the cloud ----------
{
  const ids = Array.from({ length: 40 }, (_, i) => 'r' + i);
  const c = S.shrinkCheck(ids.slice(0, 28), ids, {});
  ok(c.block && c.unexplained.length === 12, 'T-M12: a send 30% smaller than the cloud copy, with no deletions made here: blocked');
  const gone = {}; ids.slice(28).forEach(id => { gone['r:' + id] = T0; });
  const c2 = S.shrinkCheck(ids.slice(0, 28), ids, gone);
  ok(!c2.block, 'T-M12: the same, when those were deleted on this device: allowed');
}

// ---------- T-M14: settings and lists ----------
{
  const ph = clk('phone');
  const local = { settings: { name: 'Dave', grocery: [{ id: 'g1', name: 'milk', u: T0 }, { id: 'g2', name: 'eggs', u: T0 }] }, keyH: { name: S.hlcStr(T0, 0, 'phone') }, keyT: { name: T0 } };
  const remote = { settings: { name: 'David', grocery: [{ id: 'g1', name: 'milk', done: true, u: T0 + 10 }, { id: 'g3', name: 'bread', u: T0 + 5 }] }, keyH: { name: S.hlcStr(T0 + 50, 0, 'tablet') }, keyT: { name: T0 + 50 } };
  const m = S.mergeSettings({ name: 'D', grocery: [{ id: 'g1', name: 'milk', u: T0 - 1 }] }, local, remote, { 'g:g2': T0 + 20 }, { hlc: ph });
  const names = m.settings.grocery.map(x => x.name).sort();
  ok(m.settings.name === 'David' && S.same(names, ['bread', 'milk']) && m.settings.grocery.find(x => x.id === 'g1').done, 'T-M14: settings newest per key; list items merge one by one; one taken off stays off');
  const blank = S.mergeSettings(null, { settings: { name: 'Dave' } }, { settings: { name: '' } }, {}, {});
  ok(blank.settings.name === 'Dave', 'settings: a blank never beats a value');
}

// ---------- T-M15: every field kept (unknown future fields, photo, provenance) ----------
{
  const B = base26({ x_future: { a: [1, 2] }, aiFill: { src: 'image', lang: 'Spanish' }, photoRef: 'p-123', shot: { app: 'instagram', creator: '@a' } });
  const ph = clk('phone'), tb = clk('tablet');
  const L = Object.assign(edit(B, { notes: 'n2' }, ph, T0), { photoKey: 'p-123' }); delete L.photoRef;
  const R = edit(B, { x_newer: 'from a newer app' }, tb, T0 + 5);
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 10 });
  ok(S.same(m.rec.x_future, { a: [1, 2] }) && m.rec.x_newer === 'from a newer app' && m.rec.aiFill.lang === 'Spanish' && m.rec.shot.creator === '@a' && m.rec.photoKey === 'p-123' && !m.rec.photoRef,
    'T-M15: unknown and newer fields, provenance and the photo are all kept (this device keeps its own photo key)');
}

// ---------- new recipes, first run, collections ----------
{
  const box = (rs, cols, gone) => ({ recipes: rs, collections: cols || [], settings: {}, gone: gone || {}, gonev: {} });
  const ph = clk('phone');
  const fresh = base26({ id: 'n1', title: 'New here', createdAt: iso(T0) });
  const m = S.mergeBox({ recipes: {} }, box([fresh]), box([]), { known: [] }, { hlc: ph, now: T0 + 1 });
  ok(m.send.length === 1 && m.changed && !m.reviews.length, 'a new recipe here is sent');
  const first = S.mergeBox(null, box([base26({ id: 'old', createdAt: iso(T0 - 9e8) }), base26({ id: 'new', createdAt: iso(T0) })]), box([]), { lastPull: T0 - 1000 }, { hlc: ph, now: T0 + 1 });
  ok(first.send.map(r => r.id).join() === 'new' && first.ambiguous.join() === 'old', 'first run after the upgrade: made after 2.6\'s last pull = new; older and not in the cloud = asked about');
  const never = S.mergeBox(null, box([base26({ id: 'a' }), base26({ id: 'b' })]), box([]), { neverSynced: true }, { hlc: ph, now: T0 });
  ok(never.send.length === 2 && !never.reviews.length, 'a device that never synced: everything is new');
  const cols = S.mergeBox({ recipes: {}, cols: { c1: { id: 'c1', name: 'Weeknight' } } }, box([], [{ id: 'c1', name: 'Weeknight', updatedAt: iso(T0) }, { id: 'c2', name: 'Party', createdAt: iso(T0) }]), box([], [{ id: 'c1', name: 'Week nights', updatedAt: iso(T0 + 9) }]), {}, { hlc: ph, now: T0 + 10 });
  ok(cols.collections.length === 2 && cols.collections.find(c => c.id === 'c1').name === 'Week nights', 'collections: renamed there, new one here: both kept');
}

// ---------- lineage ----------
{
  ok(S.nextChain(['a', 'b'], 'c').join() === 'a,b,c' && S.nextChain('abcdefgh'.split(''), 'i').length === 8, 'lineage: the chain keeps the last 8 write ids');
  ok(!S.lostWrite({ wid: 'w2', chain: ['w1', 'w2'] }, 'w1') && S.lostWrite({ wid: 'w3', chain: ['w0', 'w3'] }, 'w1') && !S.lostWrite({ wid: 'w1' }, 'w1'), 'lineage: a confirmed write missing from the cloud\'s chain is noticed');
  ok(S.hasWid({ wid: 'w5', chain: ['w4', 'w5'] }, 'w4') && !S.hasWid({ wid: 'w5', chain: ['w5'] }, 'w9'), 'lineage: after an unknown answer the device finds (or not) its own write id');
}

// ---------- fingerprint and health ----------
{
  const a = { recipes: [base26({ id: 'b' }), base26({ id: 'a' })], collections: [], settings: { name: 'D', kroger: 1 } };
  const b = { recipes: [base26({ id: 'a' }), base26({ id: 'b' })], collections: [], settings: { name: 'D' } };
  ok(S.boxSig(a) === S.boxSig(b), 'fingerprint: order and device-only settings don\'t matter');
  const h = S.health({ recipes: [base26({ notes: 'x', rating: 4, madeCount: 3, tags: ['a', 'b'], photoRef: 'p' }), base26({ id: 'r2', notes: '', rating: 0, madeCount: 1, tags: [] })], collections: [{ id: 'c' }], settings: { grocery: [{ id: 1 }], pantry: { items: [{ id: 1 }, { id: 2 }] } } });
  ok(h.recipes === 2 && h.notes === 1 && h.ratings === 1 && h.made === 4 && h.tags === 2 && h.collections === 1 && h.list === 1 && h.kitchen === 2 && h.photos === 1, 'sync health numbers count what Dave can check');
}

// ---------- uncertain legacy edits on records 0.5b already stamped (e.g. a 2.6 copy after a rollback) ----------
{
  const B = edit(base26(), { notes: 'Fine' }, clk('phone'), T0 - 5e5);   // a 0.5b record, confirmed in the cloud
  const ph = clk('phone');
  // the phone (0.5b) changes the title at T0; the tablet runs 2.6 and changes the title later, at T0 + 60 s
  const L = edit(B, { title: 'Phone Tacos' }, ph, T0);
  const R = Object.assign(deep(B), { title: 'Tablet Tacos', updatedAt: iso(T0 + 60e3) }); // 2.6 keeps _y but doesn't stamp
  ok(S.stampOf(R, 'title') === S.legacyStamp(R) && S.stampOf(L, 'title') < S.stampOf(R, 'title'), 'legacy edit: a 2.6 change to a stamped record counts at its updatedAt (newer than the old stamp)');
  const m = S.mergeRecord(B, L, R, { hlc: ph, now: T0 + 90e3 });
  ok(m.rec.title === 'Tablet Tacos' && m.reviews.length === 1 && m.rec._y.alt.title.v === 'Phone Tacos', 'legacy edit: the newer 2.6 title is shown, the phone\'s title waits in review (nothing lost)');
  // a 2.6 copy's "Made it" on a record with a log counts once; its undo (lower) goes to review
  const L2 = S.madeAdd(deep(B), 'e1', 'phone', T0);                     // 9 here
  const R2 = Object.assign(deep(B), { madeCount: 9, lastMade: iso(T0 + 5e3), updatedAt: iso(T0 + 5e3) }); // 2.6: 8 -> 9
  const m2 = S.mergeRecord(B, L2, R2, { hlc: ph, now: T0 + 1e4 });
  ok(m2.rec.madeCount === 10 && !m2.reviews.length, 'legacy made it: one here plus one from 2.6 on a logged record = 10, counted once');
  const m2b = S.mergeRecord(m2.rec, m2.rec, deep(m2.rec), { hlc: ph, now: T0 + 2e4 });
  ok(m2b.rec.madeCount === 10, 'legacy made it: merging again doesn\'t count it twice');
  const R3 = Object.assign(deep(m2.rec), { madeCount: 9, updatedAt: iso(T0 + 3e4) });          // 2.6 Undo: 10 -> 9
  const m3 = S.mergeRecord(m2.rec, deep(m2.rec), R3, { hlc: ph, now: T0 + 4e4 });
  ok(m3.rec.madeCount === 10 && m3.reviews.some(x => x.field === 'madeCount' && x.other === 9), 'legacy made it: a lower count from 2.6 isn\'t applied, it\'s asked about');
  const kept = S.dismissAlt(m3.rec, 'madeCount', ph, false, T0 + 5e4);
  const m4 = S.mergeRecord(kept, kept, Object.assign(deep(kept), {}), { hlc: ph, now: T0 + 6e4 });
  ok(!(m4.rec._y.alt && m4.rec._y.alt.madeCount) && !m4.reviews.length, 'legacy made it: once answered, the same question doesn\'t come back');
  // stamping a record that 2.6 changed after the last stamp: fields not changed now keep the 2.6 time as their floor
  const E = edit(R, { rating: 2 }, ph, T0 + 1e5);
  ok(E._y.b === S.legacyStamp(R) && S.stampOf(E, 'title') === S.legacyStamp(R) && S.stampOf(E, 'rating') > S.legacyStamp(R) && E._y.at === E.updatedAt, 'legacy edit: stamping it later keeps the 2.6 time for the 2.6 change');
  // a putRecipe with no real change keeps the record looking like a 0.5b one
  const N = S.stampEdit(B, Object.assign({}, B, { updatedAt: iso(T0 + 2e5) }), ph, T0 + 2e5);
  ok(N._y.at === N.updatedAt && N._y.v === B._y.v, 'no change: the version stays, the record isn\'t mistaken for a 2.6 edit');
  const N2 = S.stampEdit(R, Object.assign({}, R, { updatedAt: iso(T0 + 2e5) }), ph, T0 + 2e5);
  ok(S.stampOf(N2, 'title') >= S.legacyStamp(R), 'no change on a 2.6-edited record: it stays flagged (its 2.6 change keeps its time)');
}

// ---------- "Keep it": a record found only here, or deleted on the other device, goes back up ----------
{
  const ph = clk('phone');
  const r1 = edit(base26({ id: 'k1' }), { notes: 'x' }, ph, T0);
  const base = { recipes: { k1: deep(r1) }, cols: {}, settings: {} };
  const local = { recipes: [edit(r1, { notes: 'kept here' }, ph, T0 + 1e3)], collections: [], settings: {}, gone: { 'r:k1': T0 + 500 }, gonev: {} };
  const remote = { recipes: [], collections: [], settings: {}, gone: { 'r:k1': T0 + 500 }, gonev: { 'r:k1': S.hlcStr(T0 + 500, 0, 'tablet') } };
  const a = S.mergeBox(base, local, remote, {}, { hlc: ph, now: T0 + 2e3 });
  ok(a.reviews.some(x => x.kind === 'del' && x.where === 'there') && !a.send.some(r => r.id === 'k1'), 'keep: deleted on the tablet, changed here later -> review, not sent (also when the marker is already known here)');
  const b = S.mergeBox(base, local, remote, { keep: { k1: 1 } }, { hlc: ph, now: T0 + 3e3 });
  ok(b.send.some(r => r.id === 'k1') && !b.gone['r:k1'] && !b.reviews.length && b.changed, 'keep: after "Keep it" it goes up and its delete marker is cleared');
  // a marker this device already had (from an earlier sync) beside a record still here: never a silent local delete
  const local2 = { recipes: [deep(r1)].concat(FILL), collections: [], settings: {}, gone: { 'r:k1': T0 + 500 }, gonev: {} };
  const c = S.mergeBox({ recipes: Object.assign({}, base.recipes, FILLB), cols: {}, settings: {} }, local2, { recipes: FILL, collections: [], settings: {}, gone: {}, gonev: {} }, {}, { hlc: ph, now: T0 + 4e3 });
  ok(!c.recipes.some(r => r.id === 'k1') && c.deleted.indexOf('k1') >= 0, 'keep: an unchanged record whose deletion was already seen is deleted as a deletion from elsewhere (reported, can be held)');
}

// ---------- both devices compute the same record (no endless re-sending), over many random edits ----------
{
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const vals = { title: ['A', 'B', 'C'], notes: ['', 'n1', 'n2'], rating: [0, 3, 5], tags: [['x'], ['x', 'y'], ['y', 'z'], []], servings: [2, 4, undefined] };
  let bad = 0, loops = 0;
  for (let i = 0; i < 300; i++) {
    const ph = clk('phone'), tb = clk('tablet'), t = T0 + i * 1e5;
    const B = edit(base26({ id: 'q' + i }), { notes: 'start' }, clk('x'), t - 5e4);
    const change = (rec, h, at) => { const c = {}; Object.keys(vals).forEach(f => { if (rnd(2)) c[f] = vals[f][rnd(vals[f].length)]; }); const n = edit(rec, c, h, at); Object.keys(c).forEach(f => { if (c[f] === undefined) delete n[f]; }); return n; };
    const L = change(B, ph, t), R = change(B, tb, t + rnd(3) * 1000);
    const a = S.mergeRecord(B, L, R, { hlc: clk('phone'), now: t + 1e4 }).rec;
    const b = S.mergeRecord(B, R, L, { hlc: clk('tablet'), now: t + 1e4 }).rec;
    if (!S.sameRecord(a, b)) bad++;
    // after one exchange: the phone sends a, the tablet merges it into its b: nothing more to send either way
    const c = S.mergeRecord(B, deep(b), deep(a), { hlc: clk('tablet'), now: t + 2e4 });
    const d = S.mergeRecord(B, deep(a), deep(c.rec), { hlc: clk('phone'), now: t + 3e4 });
    if (d.changed && !S.sameRecord(d.rec, c.rec)) loops++;
  }
  ok(!bad, 'symmetry: merging phone-into-tablet and tablet-into-phone gives the same record (300 random cases, ' + bad + ' differ)');
  ok(!loops, 'convergence: after one exchange neither device has anything left to send (300 random cases, ' + loops + ' keep going)');
}

// ---------- T-M10 at the box level: the first merge after updating uses 2.6's last pull time ----------
{
  const ph = clk('phone'), lastPull = T0 - 1e5;
  const old = base26({ id: 'u1', updatedAt: iso(T0 - 5e5) });                         // unchanged here since the last pull
  const mine = base26({ id: 'u2', notes: 'mine', updatedAt: iso(T0 - 1e4) });        // changed here after it
  const both = base26({ id: 'u3', notes: 'here', updatedAt: iso(T0 - 1e4) });
  const remote = { recipes: [Object.assign(deep(old), { notes: 'from the cloud', updatedAt: iso(T0 - 5e4) }), base26({ id: 'u2', updatedAt: iso(T0 - 5e5) }), Object.assign(base26({ id: 'u3' }), { notes: 'there', updatedAt: iso(T0 - 2e4) })], collections: [], settings: {}, gone: {}, gonev: {} };
  const m = S.mergeBox(null, { recipes: [old, mine, both], collections: [], settings: {}, gone: {}, gonev: {} }, remote, { known: [], lastPull }, { hlc: ph, now: T0 });
  const g = id => m.recipes.find(r => r.id === id);
  ok(g('u1').notes === 'from the cloud' && g('u2').notes === 'mine' && m.reviews.filter(x => x.kind === 'field').map(x => x.id).join() === 'u3', 'T-M10 (box): no base: changed on one side since the last pull -> that side; on both -> review (only u3)');
}

console.log(`${passes} passed, ${fails} failed`);
console.log(fails ? 'sync engine tests FAILED' : 'All sync engine tests passed');
process.exit(fails ? 1 : 0);
