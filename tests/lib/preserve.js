// Field-by-field comparison of recipe boxes, for the sync harness: proves every field of every record survived,
// including fields this version doesn't know (x_* in tests/fixtures/box-full.json), except changes a test lists as
// intended. Usage:
//   const { diffRecords } = require('./lib/preserve');
//   const problems = diffRecords(expectedById, actualById, { ignore: ['updatedAt'], intended: { 'fx-web': ['notes'] } });
//   problems is [] when nothing unintended changed; otherwise a list of 'id.path: expected X, got Y'.
const canon = v => {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => { if (v[k] !== undefined) o[k] = canon(v[k]); }); return o; }
  return v;
};
const show = v => { const s = JSON.stringify(v); return s === undefined ? 'missing' : s.length > 60 ? s.slice(0, 57) + '...' : s; };

function diffValue(a, b, at, out) {
  a = canon(a); b = canon(b);
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => diffValue(a[k], b[k], at + '.' + k, out));
    return;
  }
  out.push(at + ': expected ' + show(a) + ', got ' + show(b));
}

function diffRecords(expected, actual, opts) {
  opts = opts || {};
  const ignore = new Set(opts.ignore || []), intended = opts.intended || {}, out = [];
  const ids = new Set(Object.keys(expected).concat(Object.keys(actual)));
  ids.forEach(id => {
    const e = expected[id], a = actual[id];
    if (!e) { out.push(id + ': not expected, but present'); return; }
    if (!a) { out.push(id + ': missing'); return; }
    const skip = new Set(intended[id] || []);
    new Set(Object.keys(e).concat(Object.keys(a))).forEach(k => {
      if (ignore.has(k) || skip.has(k)) return;
      diffValue(e[k], a[k], id + '.' + k, out);
    });
  });
  return out;
}

const byId = list => Object.fromEntries((list || []).map(r => [r.id, r]));
module.exports = { diffRecords, diffValue, canon, byId };
