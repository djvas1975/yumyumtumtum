// The book tester's own test: right answers pass, and every kind of quiet mistake is caught. node qa/selftest/books.test.cjs
'use strict';
const assert = require('node:assert/strict'), M = require('../books/make.cjs'), { judge } = require('../books/judge.cjs');
let c = 0; const good = r => ({ title: r.title, ing: r.groups.flatMap(g => (g[0] ? ['## ' + g[0]] : []).concat(g[1])), steps: r.steps.map(s => s.h ? '## ' + s.h : s).map((s, i, a) => i === a.length - 1 && r.end ? s + ' ' + r.end : s), notes: [r.intro, r.note, r.nutrition, r.warning].filter(Boolean), servings: String(r.serves), time: String(r.time), open: (r.trap ? [r.trap] : []).concat(r.asks || []), flags: [] });
for (const r of M.R) { const j = judge(r, good(r), {}); assert.deepEqual(j.wrong, [], r.title); c++; }
const r = M.R[0], bad = (what, f) => { const g = good(r); f(g); assert.ok(judge(r, g, {}).wrong.length, 'not caught: ' + what); c++; };
bad('a number lost from a step', g => { g.steps[3] = g.steps[3].replace(' 25 minutes', ''); });
bad('an amount changed', g => { g.ing[0] = '3 large carrots'; });
bad('a heading as an ingredient', g => { g.ing = g.ing.map(x => x === '## For garnish' ? 'For garnish:' : x); });
bad('closing words as a step', g => { g.steps[4] = g.steps[4].replace(' Enjoy!', ''); g.steps.push('Enjoy!'); });
bad('an ingredient gone', g => { g.ing.splice(2, 1); }); bad('an ingredient invented', g => { g.ing.push('1 cup cream'); }); bad('two swapped', g => { g.ing.splice(0, 2, g.ing[1], g.ing[0]); });
bad('steps run together', g => { g.steps.splice(0, 2, g.steps[0] + ' ' + g.steps[1]); }); bad('the paragraph about the dish gone', g => { g.notes.shift(); }); bad('a note invented', g => { g.notes.push('Freezes well.'); });
bad('servings', g => { g.servings = '6'; }); bad('time', g => { g.time = '40'; }); bad('the name', g => { g.title = 'Carrot Stew'; });
{ const t = M.R.find(x => x.trap), g = good(t); g.open = []; g.notes.push(t.trap); assert.ok(judge(t, g, {}).wrong.length, 'an instruction filed as a note without asking'); g.notes.pop(); assert.ok(judge(t, g, {}).wrong.length, 'an instruction lost'); c += 2; }
{ const w = M.R.find(x => x.warning), g = good(w); g.notes = g.notes.filter(x => x !== w.warning); assert.ok(judge(w, g, {}).wrong.length, 'a warning lost'); c++; }
for (const id of Object.keys(M.EPUBS)) { const b = M.epub(id, 0); assert.equal(b.bytes.subarray(30, 38).toString(), 'mimetype'); assert.notDeepEqual(M.epub(id, 5).bytes, b.bytes); c++; }
{ const w = M.R.find(x => x.asks), g = good(w); g.open = w.asks.slice(); if (w.trap) g.open.push(w.trap); assert.deepEqual(judge(w, g, {}).wrong, []); g.open = [w.trap]; g.ing.push(w.asks[0]); assert.ok(judge(w, g, {}).wrong.some(x => /shopping list/.test(x)), 'an instruction on the shopping list'); g.ing.pop(); assert.ok(judge(w, g, {}).wrong.some(x => /gone/.test(x)), 'an instruction dropped'); c += 3; }
console.log('book tester self-test: all ' + c + ' passed');
