// tests/lib/preserve.js catches what it must: a dropped field, a changed value, a missing or extra record, a change deep
// inside an object, and lets through only what a test says is intended. Run: node tests/preserve.test.js
const { diffRecords, byId } = require('./lib/preserve');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const base = byId([{ id: 'a', title: 'A', notes: 'n', x_future: { deep: [1, { k: true }] }, updatedAt: 1 }, { id: 'b', title: 'B', rating: 3 }]);
const copy = () => JSON.parse(JSON.stringify(base));

ok(diffRecords(base, copy()).length === 0, 'identical boxes: no differences');
{ const c = copy(); c.a.updatedAt = 2; ok(diffRecords(base, c).length === 1 && diffRecords(base, c, { ignore: ['updatedAt'] }).length === 0, 'an ignored field (updatedAt) is skipped, and only when asked'); }
{ const c = copy(); delete c.a.x_future; const d = diffRecords(base, c); ok(d.length === 1 && /a\.x_future: expected .* got missing/.test(d[0]), 'a dropped unknown field is caught: ' + d[0]); }
{ const c = copy(); c.a.x_future.deep[1].k = false; const d = diffRecords(base, c); ok(d.length === 1 && /a\.x_future\.deep/.test(d[0]), 'a change deep inside a field is caught: ' + d[0]); }
{ const c = copy(); c.b.rating = 4; ok(diffRecords(base, c).length === 1 && diffRecords(base, c, { intended: { b: ['rating'] } }).length === 0, 'an intended change passes only for that record and field'); }
{ const c = copy(); c.b.rating = 4; ok(diffRecords(base, c, { intended: { a: ['rating'] } }).length === 1, 'an intended change on another record doesn\'t hide this one'); }
{ const c = copy(); delete c.b; ok(diffRecords(base, c).join() === 'b: missing', 'a missing record is caught'); }
{ const c = copy(); c.z = { id: 'z' }; ok(diffRecords(base, c).join() === 'z: not expected, but present', 'an extra record is caught'); }
{ const c = copy(); c.a.notes = undefined; ok(diffRecords(base, c).length === 1, 'a value set to undefined counts as missing'); }
{ const c = copy(); c.a = Object.assign({}, { x_future: c.a.x_future, notes: c.a.notes, title: c.a.title, id: 'a', updatedAt: 1 }); ok(diffRecords(base, c).length === 0, 'key order doesn\'t matter'); }
console.log(fails ? fails + ' FAILED' : 'All preserve checker tests passed');
process.exit(fails ? 1 : 0);
