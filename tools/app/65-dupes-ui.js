/* ---------- duplicate check (Batch 3, B3.5): ask before saving one that looks like a recipe you have ---------- */
// Before saving a new recipe from the form, the Inbox or Discover (holiday ideas too), lib/dupes.js (YDup) looks for
// "Already in My Yums" (the same link, tracking codes left out) or "Looks like one you have" (similar name in the same
// dish family, same main ingredient, same method, 60%+ of the ingredients). The person decides: Compare, Keep both,
// Add as a version, Skip. Nothing is ever merged, changed or deleted. The answer is kept on the new recipe (notDup: ids
// it isn't a duplicate of, synced item by item; versionOf: the recipe it's a version of), so a pair is asked about once,
// on both devices. After a sync, recipes that came in from the other device are checked the same way, and pairs show
// at the top of Yums until answered (yyt-dupseen: ids already looked at; yyt-duppairs: pairs waiting).
const DUP_SEEN = 'yyt-dupseen', DUP_PAIRS = 'yyt-duppairs';
function dupList(){ return list().filter(r => !r.sample); }
function dupHit(cand){
  try { const h = YDup.check(cand, dupList()); const id = h.same[0] || h.like[0]; const r = id && Store.recipes.get(id); return r ? {kind: h.same[0] ? 'same' : 'like', r: r, cand: cand} : null; } catch (e) { return null; }
}
function dupWhy(a, b){
  const out = [];
  try {
    const w = YDup.looksAlike(a, b).why, fam = YFor.family(a.title || ''), main = YDup.mainOf(a), m = YDup.methodKey(a);
    const famWord = fam && ((a.title || '').split(/\s+/).map(x => x.replace(/[^\p{L}'-]/gu, '')).find(x => x && (YFor.titleKey(x) === fam || YFor.titleKey(x).replace(/e?s$/, '') === fam.replace(/e?s$/, ''))) || fam);
    if (w.name) out.push(fam ? 'Both are ' + famWord.toLowerCase() : 'Similar names');
    if (w.main && main) out.push('Same main ingredient: ' + (LABEL[main] || main).toLowerCase());
    if (w.method && m) out.push('Same method: ' + YFor.methodLabel(m));
    if (w.overlap) out.push(Math.round(w.overlap * 100) + '% of the ingredients are the same');
  } catch (e) {}
  return out;
}
function dupMini(label, r, tone){
  return '<div class="dupmini"><span class="ibtag ' + tone + '">' + esc(label) + '</span>' + media(r, 'dupic') + '<b>' + esc(r.title || 'Untitled') + '</b><small>' + esc([r.platform && r.platform !== 'none' ? srcLabel(r) : (r.shot && r.shot.creator) || '', r.madeCount ? 'made ' + r.madeCount + '×' : ''].filter(Boolean).join(' · ')) + '</small></div>';
}
function dupAskHTML(hit){
  const c = hit.cand, r = hit.r;
  if (hit.kind === 'same') return '<div class="dialog dupdlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><h3 id="dlg-t">Already in My Yums</h3><p>You saved this link before as “' + esc(r.title || 'Untitled') + '”.</p>'
    + '<div class="dupcol"><button class="btn primary wide" data-dup="open">Open it</button><button class="btn ghost wide" data-dup="both">Save another copy</button><button class="linkbtn dupskip" data-dup="skip">Skip, don\'t save it</button></div></div>';
  return '<div class="dialog dupdlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><h3 id="dlg-t">Looks like one you have</h3><p>Before saving, take a look. Nothing is merged or deleted, and your saved recipe isn\'t changed.</p>'
    + '<div class="duptwo">' + dupMini('New', c, 'blue') + dupMini('In My Yums', r, 'ok') + '</div>'
    + '<ul class="dupwhy">' + dupWhy(c, r).map(t => '<li>' + icon('check') + esc(t) + '</li>').join('') + '</ul>'
    + '<div class="dupcol"><button class="btn ghost wide" data-dup="compare">' + icon('compare') + 'Compare side by side</button><div class="duprow"><button class="btn primary" data-dup="both">Keep both</button><button class="btn soft" data-dup="version">' + icon('layers') + 'Add as a version</button></div><button class="linkbtn dupskip" data-dup="skip">Skip, don\'t save it</button></div></div>';
}
function dupCompareHTML(hit, later){
  const a = hit.cand, b = hit.r, cmp = YDup.compare(a, b), K = {title: 'Name', source: 'From', time: 'Time', servings: 'Servings', cuisine: 'Cuisine'};
  const fv = (k, v) => v == null ? '—' : k === 'time' ? (fmtTime(v) || String(v)) : String(v);
  const rows = cmp.fields.filter(f => f.k !== 'title').map(f => '<div class="cmprow"><span class="lbl2">' + K[f.k] + '</span><div class="cmp2"><span>' + esc(fv(f.k, f.a)) + '</span><span>' + esc(fv(f.k, f.b)) + '</span></div></div>').join('')
    + (cmp.stepsA !== cmp.stepsB ? '<div class="cmprow"><span class="lbl2">Steps</span><div class="cmp2"><span>' + cmp.stepsA + '</span><span>' + cmp.stepsB + '</span></div></div>' : '');
  const only = (t, l, tone) => l.length ? '<p class="lbl2 cmpl">' + t + '</p>' + l.slice(0, 12).map(x => '<p class="cmponly ' + tone + '">' + esc(x) + '</p>').join('') : '';
  return '<div class="dialog dupdlg cmpdlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h3 id="dlg-t">Compare</h3>'
    + '<div class="cmp2 cmphead"><div><span class="ibtag blue">' + (later ? 'Newer' : 'New') + '</span><b>' + esc(a.title || 'Untitled') + '</b></div><div><span class="ibtag ok">' + (later ? 'Older' : 'In My Yums') + '</span><b>' + esc(b.title || 'Untitled') + '</b></div></div>'
    + rows + '<p class="cmpsame">' + cmp.overlap + '% of the ingredients are the same</p>'
    + only(later ? 'Only in the newer one' : 'Only in the new one', cmp.onlyA, 'blue') + only(later ? 'Only in the older one' : 'Only in yours', cmp.onlyB, 'ok')
    + '<p class="ibhint">Neither recipe is changed.</p>'
    + '<div class="dupcol"><div class="duprow"><button class="btn primary" data-dup="both">' + (later ? 'Not the same' : 'Keep both') + '</button><button class="btn soft" data-dup="version">' + (later ? 'Mark as a version' : 'Add as a version') + '</button></div><button class="linkbtn dupskip" data-dup="skip">' + (later ? 'Decide later' : 'Skip, don\'t save it') + '</button></div></div>';
}
// resolves 'open' | 'both' | 'version' | 'skip' | 'back' (the phone's Back or Escape: nothing is decided)
function dupAsk(hit, opts){
  opts = opts || {};
  return new Promise(res => {
    if (modalResolve) closeModal(false);
    modalResolve = v => res(v === false ? 'back' : v || 'skip');
    const m = $('#modal');
    m.innerHTML = opts.compare ? dupCompareHTML(hit, opts.later) : dupAskHTML(hit);
    m.hidden = false; navSync();
    m.onclick = ev => {
      if (ev.target === m) { closeModal('skip'); return; }
      const b = ev.target.closest && ev.target.closest('[data-dup]'); if (!b) return;
      if (b.dataset.dup === 'compare') { m.innerHTML = dupCompareHTML(hit, opts.later); m.scrollTop = 0; modalUp = () => { m.innerHTML = dupAskHTML(hit); }; return; }
      closeModal(b.dataset.dup);
    };
    setTimeout(() => { const f = m.querySelector('[data-dup]'); if (f) f.focus(); }, 30);
  });
}
// the answer on the new recipe
function dupMark(r, ans, otherId){
  if (ans !== 'both' && ans !== 'version') return r;
  const out = Object.assign({}, r, {notDup: Array.from(new Set((r.notDup || []).concat([otherId])))});
  if (ans === 'version') out.versionOf = otherId;
  return out;
}
// the form (new recipes only): true = stop the save for now (the question is open)
function dupFormCheck(){
  if (!F || F.id || F.dupDone) return false;
  const d = F.det;
  const cand = {id: '_new', title: ($('#f-title').value || (d && d.title) || '').trim(), url: d ? d.url : '', platform: d ? d.platform : 'none',
    finalUrl: (F.imp && F.imp.finalUrl) || '', ingredients: $('#f-ing').value.split('\n').map(s => s.trim()).filter(Boolean), steps: $('#f-steps').value.split('\n').map(s => s.trim()).filter(Boolean),
    photoKey: F.photoKey || null, photoUrl: F.photoUrl || null, meal: Array.from(F.meal || [])};
  const hit = dupHit(cand); if (!hit) return false;
  const f = F;
  dupAsk(hit).then(a => {
    if (F !== f) return;
    if (a === 'open') { closeSheet(); go({name: 'recipe', id: hit.r.id}); return; }
    if (a === 'back') return;
    if (a === 'skip') { toast('Not saved. Close the form if you don\'t need it.'); return; }
    F.dupDone = true; F.dupAns = a; F.dupOther = hit.r.id;
    saveEditor();
  });
  return true;
}
// the Inbox: true = stop
async function dupBeforeSave(x){
  const d = x.url ? detect(x.url) : null, s = x.res || x.j || {};
  const cand = {id: '_new', title: (s.title || x.title || '').trim(), url: d ? d.url : '', platform: d ? d.platform : 'none', finalUrl: (x.j && x.j.finalUrl) || '', ingredients: s.ingredients || [], steps: s.steps || [], photoKey: x.photoKey || null, meal: s.meals || []};
  const hit = dupHit(cand); if (!hit) return false;
  const a = await dupAsk(hit);
  if (a === 'open') { go({name: 'recipe', id: hit.r.id}); return true; }
  if (a === 'back') return true;
  if (a === 'skip') { inboxSkip(x.id); return true; }
  x.dupAns = a; x.dupOther = hit.r.id;
  inboxSave(x.id, true);
  return true;
}
// Discover and holiday ideas: true = stop
async function dupDiscover(it, j){
  const d = detect(it.url);
  const cand = {id: '_new', title: (j && j.title) || it.title || '', url: d ? d.url : it.url, platform: d ? d.platform : 'web', finalUrl: (j && j.finalUrl) || '', ingredients: (j && j.ingredients) || it.ingredients || [], steps: (j && j.steps) || [], photoUrl: it.image || null};
  const hit = dupHit(cand); if (!hit) return {go: true};
  const a = await dupAsk(hit);
  if (a === 'open') { closeSheet(); go({name: 'recipe', id: hit.r.id}); return {go: false}; }
  if (a === 'skip' || a === 'back') return {go: false};
  return {go: true, ans: a, other: hit.r.id};
}
// the Inbox shows "Looks like one you have" on a ready item
function dupInboxMark(x){
  try {
    const d = x.url ? detect(x.url) : null, s = x.res || x.j || {};
    const hit = dupHit({id: '_new', title: s.title || x.title || '', url: d ? d.url : '', platform: d ? d.platform : 'none', finalUrl: (x.j && x.j.finalUrl) || '', ingredients: s.ingredients || [], steps: s.steps || []});
    x.dup = hit ? hit.r.id : '';
  } catch (e) { x.dup = ''; }
}
async function dupInboxCompare(id){
  const x = ibById(id); if (!x) return;
  dupInboxMark(x); const r = x.dup && Store.recipes.get(x.dup);
  if (!r) { inboxSave(id, true); return; }
  const s = x.res || x.j || {}, d = x.url ? detect(x.url) : null;
  const hit = {kind: 'like', r: r, cand: {id: '_new', title: s.title || x.title || '', url: d ? d.url : '', platform: d ? d.platform : 'none', ingredients: s.ingredients || [], steps: s.steps || [], time: +s.totalTime || 0, servings: +s.servings || 0, cuisine: s.cuisine || '', source: d ? d.source : ''}};
  const a = await dupAsk(hit, {compare: true});
  if (a === 'skip' || a === 'back') return;
  x.dupAns = a; x.dupOther = r.id; inboxSave(id, true);
}
// after a sync: recipes that came in from the other device, checked once
function dupLoad(k){ try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function dupSave(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function dupScan(){
  const all = dupList(), ids = all.map(r => r.id);
  const seen = dupLoad(DUP_SEEN);
  if (!Array.isArray(seen)) { dupSave(DUP_SEEN, ids); return; } // first time: what's here now isn't new
  const s = new Set(seen), incoming = ids.filter(id => !s.has(id));
  if (!incoming.length) return;
  dupSave(DUP_SEEN, ids);
  let pairs = [];
  try { pairs = YDup.afterSync(incoming, all); } catch (e) { pairs = []; }
  if (!pairs.length) return;
  const old = dupLoad(DUP_PAIRS) || [], key = p => [p.a, p.b].sort().join('|');
  const have = new Set(old.map(key));
  dupSave(DUP_PAIRS, old.concat(pairs.filter(p => !have.has(key(p)))).slice(-20));
  if (['yums', 'home'].indexOf(cur().name) >= 0) refresh();
}
// recipes saved here go straight into "seen" (they were checked when saved)
function dupSeen(id){ const s = dupLoad(DUP_SEEN); if (Array.isArray(s) && s.indexOf(id) < 0) { s.push(id); dupSave(DUP_SEEN, s); } }
function dupPairs(){
  const ps = (dupLoad(DUP_PAIRS) || []).filter(p => { const a = Store.recipes.get(p.a), b = Store.recipes.get(p.b); return a && b && !YDup.answered(a, b); });
  return ps;
}
function dupPairsHTML(){
  const ps = dupPairs(); if (!ps.length) return '';
  return '<section class="sec dupsec"><div class="sec-h"><h2>' + icon('compare') + 'Check these</h2></div><p class="ibhint">These came in from your other device and look like Yums you have. Nothing was merged or deleted.</p>'
    + ps.slice(0, 3).map(p => { const a = Store.recipes.get(p.a), b = Store.recipes.get(p.b); return '<div class="ibitem"><div class="ibt"><span class="ibtag chili">' + (p.kind === 'same' ? 'Same link' : 'Looks like the same recipe') + '</span><b>' + esc(a.title || 'Untitled') + '</b><small>and ' + esc(b.title || 'Untitled') + '</small></div><div class="ibacts"><button class="btn sm primary grow" data-act="duppair" data-a="' + esc(p.a) + '" data-b="' + esc(p.b) + '">Compare</button><button class="btn sm soft" data-act="dupnot" data-a="' + esc(p.a) + '" data-b="' + esc(p.b) + '">Not the same</button></div></div>'; }).join('') + '</section>';
}
function dupAnswerPair(aId, bId, ans){
  const a = Store.recipes.get(aId), b = Store.recipes.get(bId); if (!a || !b) return;
  // the newer one carries the answer (a version of the older one)
  const newer = String(a.createdAt || '') >= String(b.createdAt || '') ? a : b, older = newer === a ? b : a;
  putRecipe(dupMark(newer, ans, older.id));
  dupSave(DUP_PAIRS, (dupLoad(DUP_PAIRS) || []).filter(p => !((p.a === aId && p.b === bId) || (p.a === bId && p.b === aId))));
  refresh();
}
Object.assign(B3_ACTS, {
  ibcompare: t => dupInboxCompare(t.dataset.ib),
  duppair: async t => {
    const a = Store.recipes.get(t.dataset.a), b = Store.recipes.get(t.dataset.b); if (!a || !b) return;
    const newer = String(a.createdAt || '') >= String(b.createdAt || '') ? a : b, older = newer === a ? b : a;
    const ans = await dupAsk({kind: 'like', r: older, cand: newer}, {compare: true, later: true});
    if (ans === 'both' || ans === 'version') dupAnswerPair(a.id, b.id, ans);
  },
  dupnot: t => { dupAnswerPair(t.dataset.a, t.dataset.b, 'both'); toast('Got it. Both stay as they are.'); }
});
