// Compares what YumYum made of a recipe with the right answer. Three outcomes for every part:
//   right    it's where it belongs, word for word
//   asked    YumYum wasn't sure and put it in front of the person (a line to place, or something to check)
//   WRONG    changed, lost, invented or in the wrong place without a word. One of these fails the book.
'use strict';
const { uni } = require('./make.cjs');
const n = s => String(s || '').replace(/^## /, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').replace(/\s*:$/, '').trim();
const isHead = s => /^## /.test(s);
function judge(r, got, o) { // got: {title, ing[], steps[], notes[], servings, time, open[] (lines asked about), flags[]}
  const wrong = [], asked = [], f = o.uni ? uni : x => x, W = m => wrong.push(m), open = got.open.map(n), takeOpen = l => { const i = open.indexOf(n(l)); if (i < 0) return false; open.splice(i, 1); asked.push(l); return true; };
  if (n(got.title).toLowerCase() !== n(r.title).toLowerCase()) W('name is "' + got.title + '", the book says "' + r.title + '"');
  const same = (what, want, have) => {
    want = want.filter(x => have.some(h => n(h.t) === n(x.t)) || !takeOpen(x.t));
    for (let i = 0; i < Math.max(want.length, have.length); i++) { const a = want[i], b = have[i];
      if (a && b && n(a.t) === n(b.t) && a.h === b.h) continue;
      if (a && b && n(a.t) === n(b.t)) { W(what + ': "' + a.t + '" should be ' + (a.h ? 'a heading, not a line' : 'a line, not a heading')); continue; }
      W(what + ' line ' + (i + 1) + ': the book says ' + (a ? '"' + a.t + '"' : 'nothing more') + ', YumYum has ' + (b ? '"' + b.t + '"' : 'nothing')); return; }
  };
  const L = x => ({ t: x.replace(/^## /, ''), h: isHead(x) }), rows = l => l.filter(x => x.trim()).map(L);
  same('ingredients', r.groups.flatMap(g => (g[0] ? [{ t: g[0], h: true }] : []).concat(g[1].map(x => ({ t: f(x), h: false })))), rows(got.ing));
  // closing words may stay at the end of the last step; they're never a step of their own
  const steps = rows(got.steps); let want = r.steps.map(s => s.h ? { t: s.h, h: true } : { t: f(s), h: false });
  if (r.end && !/^serve/i.test(r.end)) { const last = steps[steps.length - 1]; if (last && n(last.t) === n(r.end)) W('"' + r.end + '" is a step of its own'); else if (last && n(last.t).endsWith(' ' + n(r.end))) last.t = n(last.t).slice(0, -n(r.end).length - 1); else if (!takeOpen(r.end) && !got.notes.some(x => n(x) === n(r.end))) W('"' + r.end + '" is gone'); }
  else if (r.end) { const last = steps[steps.length - 1]; if (last && n(last.t).endsWith(' ' + n(r.end))) last.t = n(last.t).slice(0, -n(r.end).length - 1); else want = want.concat([{ t: r.end, h: false }]); }
  if (r.trap) { if (steps.some(s => n(s.t) === n(r.trap))) steps.splice(steps.findIndex(s => n(s.t) === n(r.trap)), 1); else if (!takeOpen(r.trap)) W('the instruction above the list ("' + r.trap + '") is ' + (got.notes.some(x => n(x) === n(r.trap)) ? 'in the notes without asking' : 'gone')); }
  (r.asks || []).forEach(x => { const i = steps.findIndex(s => n(s.t) === n(x)); if (got.ing.some(y => n(y) === n(x))) W('"' + x + '" is on the shopping list'); else if (i >= 0) steps.splice(i, 1); else if (!takeOpen(x)) W('"' + x + '" is gone, or placed without asking'); });
  if (r.warning) { const i = steps.findIndex(s => n(s.t) === n(r.warning)); const last = steps[steps.length - 1]; if (i >= 0) steps.splice(i, 1); else if (last && n(last.t).endsWith(' ' + n(r.warning))) last.t = n(last.t).slice(0, -n(r.warning).length - 1); else if (!got.notes.some(x => n(x) === n(r.warning)) && !takeOpen(r.warning)) W('the warning is gone'); }
  same('directions', want, steps);
  for (const [k, v] of [['paragraph about the dish', r.intro], ['note', r.note], ['nutrition line', r.nutrition]]) if (v && !got.notes.some(x => n(x) === n(f(v)) || n(x) === n(v))) { if (!takeOpen(f(v)) && !takeOpen(v)) W('the ' + k + ' is gone: "' + v.slice(0, 50) + '…"'); }
  const all = n([r.title, r.intro, r.trap, r.note, (r.asks || []).join(' '), r.nutrition, r.warning, r.end].concat(r.groups.flat(2), r.steps.map(s => s.h || s)).filter(Boolean).map(f).join(' ')).toLowerCase();
  got.notes.filter(x => x.trim()).forEach(x => { if (all.indexOf(n(x).toLowerCase()) < 0) W('a note that isn\'t in the book: "' + x.slice(0, 60) + '"'); });
  if (!r.makes && +got.servings !== r.serves) W('servings: the book says ' + r.serves + ', YumYum has ' + (got.servings || 'nothing'));
  if (+got.time !== r.time) W('time: the book says ' + r.time + ' minutes, YumYum has ' + (got.time || 'nothing'));
  open.forEach(x => asked.push(x));
  return { wrong, asked };
}
// 3.2: the picture. got: {on: its color or null, seen: how many pictures the form offers}. Another recipe's picture, or one for a recipe
// that has none, is WRONG. Not being sure is fine as long as the form says so and offers the right one
function judgePic(r, o, got, M) {
  const near = c => M.R.map((x, i) => [M.hasPic(i, o) ? Math.hypot(...M.colorOf(i).map((v, k) => v - c[k])) : 1e9, i]).sort((a, b) => a[0] - b[0])[0][1], want = M.hasPic(r.no, o);
  if (got.on) { const k = near(got.on); return !want ? { wrong: 'has a picture, the book has none for it (it\'s from ' + M.R[k].title + ')' } : k !== r.no ? { wrong: 'has the picture of ' + M.R[k].title } : { right: true }; }
  return !want ? { right: true } : got.seen.some(c => near(c) === r.no) ? { asked: true } : { wrong: 'its picture is neither added nor offered' };
}
module.exports = { judge, judgePic, n };
