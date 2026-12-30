/* ---------- Sync health: the numbers Dave can compare with a downloaded backup file ---------- */
function healthOf(o){ return YSync.health(o); }
// Batch 2: how big the last cloud copy this device confirmed is (read only; one send can be at most 3.9 MB). Photos are
// separate files and aren't counted.
function cloudSizeText(){
  if (!CLOUD.on || !SY.base || !SY.base.o) return '—';
  let n = 0; try { n = new Blob([JSON.stringify(SY.base.o)]).size; } catch (e) { return '—'; }
  const t = n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  return t + ' of 3.9 MB';
}
function openHealth(fileH, fileName){
  const c = syncCounts(), h = healthOf({recipes:list(), collections:Array.from(Store.cols.values()), settings:Store.settings});
  const rows = [['Recipes', h.recipes, 'recipes'], ['With notes', h.notes, 'notes'], ['Rated', h.ratings, 'ratings'], ['Times made (all recipes)', h.made, 'made'], ['Tags', h.tags, 'tags'], ['Collections', h.collections, 'collections'], ['Grocery list items', h.list, 'list'], ['Kitchen items', h.kitchen, 'kitchen'], ['With a photo', h.photos, 'photos']];
  const cell = (k, v) => { if (!fileH) return ''; const fv = fileH[k]; return '<td class="' + (fv === v ? 'same' : 'diff') + '">' + (fv == null ? '—' : fv) + '</td>'; };
  const t = '<table class="hgrid"><tr><th></th><th>Here</th>' + (fileH ? '<th>' + esc(fileName || 'File') + '</th>' : '') + '</tr>'
    + rows.map(x => '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td>' + cell(x[2], x[1]) + '</tr>').join('')
    + [['Photos confirmed in the cloud', c.photosOk], ['Photos sent, not checked yet', c.photosUnverified], ['Photos waiting to send', c.photosWaiting], ['Photos that couldn\'t be sent yet', c.photosFailed], ['Photos coming down', c.photosDown], ['Photos missing from the cloud', c.photosMissing]]
      .map(x => '<tr><td>' + x[0] + '</td><td>' + (CLOUD.on ? x[1] : '—') + '</td>' + (fileH ? '<td>—</td>' : '') + '</tr>').join('')
    + '<tr><td>Cloud copy size</td><td>' + cloudSizeText() + '</td>' + (fileH ? '<td>—</td>' : '') + '</tr>'
    + '<tr><td>To review</td><td>' + c.review + '</td>' + (fileH ? '<td>' + (fileH.review || 0) + '</td>' : '') + '</tr>'
    + '<tr><td>App version</td><td>' + APP_VER + '</td>' + (fileH ? '<td>—</td>' : '') + '</tr>'
    + '<tr><td>Sync version</td><td>' + YSync.SYNCV + (SY.hold ? ' (holding)' : '') + '</td>' + (fileH ? '<td>—</td>' : '') + '</tr></table>';
  const diffs = fileH ? rows.filter(x => fileH[x[2]] !== x[1]).length : 0;
  openSheet(sheetHead('Sync health') + '<div class="sh-body"><p class="dhint">What\'s on this device right now. To check nothing went missing, download a backup before a change, then compare it here after. Nothing is sent anywhere.</p>' + t
    + (fileH ? '<p class="cstat ' + (diffs ? 'warn' : 'ok') + '">' + (diffs ? plural(diffs, 'number') + ' differ from the file. Recipes you added or deleted since explain it; anything else, send Claude a screenshot.' : icon('check') + '<span>Every number matches the file.</span>') + '</p>' : '')
    + '<div class="acts"><label class="btn ghost" for="hfile">' + icon('upload') + 'Compare with a backup file</label><input type="file" id="hfile" class="vh" accept=".json,application/json"></div></div>', {label:'Sync health'});
}
async function healthFile(file){
  let o = null; try { o = JSON.parse(await file.text()); } catch (e) {}
  if (!o || o.app !== 'yumyumtumtum' || !Array.isArray(o.recipes)) { toast("That file isn't a YumYum backup."); return; }
  openHealth(healthOf(o), file.name.replace(/\.json$/i, '').slice(0, 24));
}
function openActivity(){
  const items = (SY.log || []).slice().reverse().slice(0, 200);
  openSheet(sheetHead('Sync activity') + '<div class="sh-body">' + (items.length ? '<ul class="slog">' + items.map(x => '<li><time>' + esc(whenText(new Date(x.at).toISOString())) + '</time>' + esc(x.t) + '</li>').join('') + '</ul>' : '<p class="dhint">Nothing yet. What sync does on its own shows up here.</p>') + '</div>', {label:'Sync activity'});
}
function newRecoveryCode(){
  const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let s = '';
  crypto.getRandomValues(new Uint8Array(16)).forEach(x => { s += A[x % A.length]; });
  return 'YUM-' + s.match(/.{4}/g).join('-');
}
const normCode = c => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^YUM/, '');
const fmtCode = c => { const n = normCode(c); return n.length === 16 ? 'YUM-' + n.match(/.{4}/g).join('-') : String(c || '').trim().toUpperCase(); };
const localDay = () => new Date().toLocaleDateString('en-CA');
async function cloudFetch(query, init, key){
  // every backup and sync request goes through here; a preview answers from its pretend cloud and never sends one
  if (PREVIEW) return fakeFetch(query, init);
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 45000);
  try {
    // sv=3: the new sync (the server refuses an app without it once the person has moved)
    return await fetch(READER + '/api/backup?' + query + '&sv=3', Object.assign({}, init || {}, {signal:ctrl.signal, cache:'no-store', headers:Object.assign({'x-backup-key':key || CLOUD.key}, (init || {}).headers || {})}));
  } catch (e) {
    if (e && e.name === 'AbortError') throw Object.assign(new Error('The backup took too long. It\'ll try again later.'), {network:true});
    throw Object.assign(new Error('Couldn\'t reach the backup. Check your connection.'), {network:true});
  } finally { clearTimeout(tm); }
}
async function cloudJSON(query, init, key){
  const res = await cloudFetch(query, init, key);
  let j = null; try { j = await res.json(); } catch (e) {}
  const ra = +(res.headers && res.headers.get && res.headers.get('retry-after')) || 0;
  if (res.status === 429) throw Object.assign(new Error('The cloud asked YumYum to slow down. It\'ll try again soon.'), {retryAfter:ra || 60, network:true});
  if (!j) throw Object.assign(new Error('The backup service didn\'t answer right. It\'ll try again later.'), {unknown:true});
  if (!j.ok && j.app !== 'yumyumtumtum') throw Object.assign(new Error(j.error || 'The backup didn\'t go through.'), {needsSetup:!!j.needsSetup, wrongKey:!!j.wrongKey, empty:!!j.empty, conflict:!!j.conflict, etag:j.etag || '', unknown:!!j.unknown, needsUpdate:!!j.needsUpdate, photoMismatch:!!j.photoMismatch, missing:!!j.missing, missingIf:!!j.missingIf, previewBlocked:!!j.previewBlocked, retryAfter:ra});
  return j;
}
function whenText(iso){
  const d = new Date(iso); if (isNaN(d)) return '';
  const t = d.toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});
  const day = d.toLocaleDateString('en-CA'); const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
  return day === localDay() ? 'today at ' + t : day === y ? 'yesterday at ' + t : fmtDate(iso) + ' at ' + t;
}
function sharePanel(){
  if (!onPhone() || PREVIEW) return '';
  return '<section class="panel"><h2>Share YumYum</h2><p>Send the app to family. Each person gets their own recipes, kitchen, and grocery list on their own phone, and the app updates for everyone by itself.</p><div class="acts"><button class="btn ghost" data-act="shareapp">' + icon('ext') + 'Share the app</button></div></section>';
}
async function shareApp(){
  if (PREVIEW) { toast('Sharing the app is off in this preview'); return; }
  const url = 'https://djvas1975.github.io/yumyumtumtum/';
  const text = 'Here\'s YumYum, my recipe app. Open the link, then tap Install (Android) or Share > Add to Home Screen (iPhone). Your recipes stay on your own phone.';
  if (navigator.share) { try { await navigator.share({title:'YumYum', text:text, url:url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copyText(text + ' ' + url);
}
function cloudPanel(){
  if (!onPhone()) return '';
  const s = syncStatus(), c = s;
  const how = PREVIEW ? '' : '<p class="hint">To use YumYum on your tablet too (or a new phone): on that one, go to Me > Sync &amp; backup > <b>I have a code</b> and type this same code.</p>';
  const waits = () => [c.changes ? plural(c.changes, 'change') : '', c.photosUp ? plural(c.photosUp, 'photo') : ''].filter(Boolean).join(', ');
  const next = SY.nextAt && SY.nextAt > Date.now() ? ' · next try ' + timeText(SY.nextAt) : '';
  let st;
  if (s.k === 'off') st = '<p>Keeps your recipes, photos, collections, kitchen, and grocery list the same on your phone and tablet, and backs them up to private cloud storage, all by itself.</p>';
  else if (s.k === 'busy') st = '<p class="cstat"><span class="spin sm"></span>Syncing…</p>';
  else if (s.k === 'hold') st = '<div class="holdcard"><b>Waiting for your other devices to update</b><p>The cloud copy was saved by an older YumYum. This device takes its changes, but won\'t send any of its own until every device that uses this code has the new YumYum. Open YumYum on your other phone or tablet while online, so it updates and shows this same screen.</p>'
    + (waits() ? '<p class="cstat warn">Waiting here: ' + esc(waits()) + '</p>' : '') + '<p class="hint">Only use YumYum on this device? Tap the button too.</p><div class="acts"><button class="btn primary" data-act="syncmigrate">All my devices are updated</button></div></div>';
  else if (s.k === 'setup') st = '<p class="cstat warn">Waiting on the storage to be set up in Vercel. Syncing starts as soon as it is.</p>';
  else if (s.k === 'fail') st = '<p class="cstat bad">Couldn\'t sync: ' + esc(SY.err) + '</p>' + (waits() ? '<p class="hint">Waiting to send: ' + esc(waits()) + esc(next) + '</p>' : next ? '<p class="hint">' + esc(next.slice(3)) + '</p>' : '') + how;
  else if (s.k === 'pend') {
    const head = waits() ? 'Waiting to send · ' + waits() : c.photosDown ? 'Getting ' + plural(c.photosDown, 'photo') + ' from your other device'
      : c.photosMissing ? 'Waiting for ' + plural(c.photosMissing, 'photo') + ' your other device hasn\'t sent yet' : c.photosUnverified ? plural(c.photosUnverified, 'photo') + ' sent, not checked yet' : 'On. The first sync is coming up.';
    st = '<p class="cstat warn">' + (navigator.onLine === false ? 'Offline · ' : '') + esc(head) + esc(next) + '</p>' + (SY.okAt ? '<p class="hint">Last synced ' + esc(whenText(SY.okAt)) + '</p>' : '') + how;
  }
  else if (s.k === 'ask') st = '<p class="cstat warn">' + esc(plural(c.onlyHere, 'recipe') + (c.onlyHere === 1 ? ' is' : ' are') + ' only on this device until you answer in Review') + '</p>' + (SY.okAt ? '<p class="hint">Everything else synced ' + esc(whenText(SY.okAt)) + '</p>' : '') + how;
  else st = '<p class="cstat ok">' + icon('check') + '<span>Synced ' + esc(whenText(SY.okAt)) + ' · ' + plural(list().filter(r => !r.sample).length, 'recipe') + '</span></p>' + how;
  if (s.k !== 'off') {
    if (c.photosFailed) st += '<p class="hint">' + plural(c.photosFailed, 'photo') + ' couldn\'t be sent yet. YumYum tries again by itself.</p>';
    if (c.photosUnverified) st += '<p class="hint">' + plural(c.photosUnverified, 'photo') + ' went to the cloud, but the cloud couldn\'t confirm ' + (c.photosUnverified === 1 ? 'it' : 'them') + ' yet. YumYum checks again on the next sync.</p>';
    if (c.photosDown && waits()) st += '<p class="hint">' + plural(c.photosDown, 'photo') + ' from your other device still coming down.</p>';
    if (c.photosMissing) st += '<p class="hint">' + plural(c.photosMissing, 'photo') + ' from your other device ' + (c.photosMissing === 1 ? 'isn\'t' : 'aren\'t') + ' in the cloud yet. Open YumYum on that device so it can send ' + (c.photosMissing === 1 ? 'it' : 'them') + '.</p>';
    if (SY.hlc && Math.abs(SY.hlc.off || 0) > 2 * 60e3) st += '<p class="hint">This device\'s clock is off by ' + Math.round(Math.abs(SY.hlc.off) / 60e3) + ' minutes. Syncing uses the cloud\'s time instead.</p>';
    if (c.review) st += '<button class="revcard" data-act="rvlist">' + icon('swap') + '<span><b>' + plural(c.review, 'thing') + ' to review</b><small>Nothing was thrown away. Tap to pick what to keep.</small></span></button>';
  }
  const pv = PREVIEW ? '<p class="cstat warn">This is a preview. Sync here uses a pretend cloud kept in this browser. It never reaches your real recipes or your real code.</p>' : '';
  return '<section class="panel" id="cloudp"><h2>Sync &amp; backup</h2>' + pv + st + '<div class="acts">'
    + (CLOUD.on ? '<button class="btn primary" data-act="cloudnow"' + (CLOUD_BUSY ? ' disabled' : '') + '>' + icon('upload') + 'Sync now</button><button class="btn ghost" data-act="cloudmenu">' + icon('more') + 'More</button>'
      : '<button class="btn primary" data-act="cloudon">Turn on</button>' + (PREVIEW ? '' : '<button class="btn ghost" data-act="cloudjoin">' + icon('download') + 'I have a code</button>') + '<button class="btn ghost" data-act="synchealth">Sync health</button>')
    + '</div>' + (PREVIEW ? fakeToolsHTML() : '') + '</section>';
}
function redrawCloud(){ const p = $('#cloudp'); if (p) p.outerHTML = cloudPanel(); rvRedraw(); }
function codeSheet(title, intro, code, foot){
  openSheet(sheetHead(title) + '<div class="sh-body"><p class="dhint">' + intro + '</p><div class="codebox" aria-label="Recovery code">' + esc(code) + '</div>'
    + '<div class="acts"><button class="btn ghost" data-act="cloudcopy" data-code="' + esc(code) + '">' + icon('copy') + 'Copy</button>' + (navigator.share ? '<button class="btn ghost" data-act="cloudshare" data-code="' + esc(code) + '">' + icon('ext') + 'Share</button>' : '') + '</div>'
    + '<p class="hint">Keep it private. Anyone with this code could see your backup.</p></div>' + foot, {label:title});
}
function openCloudOn(){
  if (PREVIEW) { CLOUD_PENDING = PV_CODE; cloudStart(); return; }
  CLOUD_PENDING = CLOUD.key || newRecoveryCode();
  codeSheet('Turn on sync & backup', 'This is your <b>code</b>. Type the same code on your tablet to keep the two in sync, and use it to get your recipes back on a new phone. Save it somewhere safe, like a note or an email to yourself.', CLOUD_PENDING,
    '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="cloudstart">I saved it. Turn on</button></div>');
}
async function cloudStart(){
  if (normCode(CLOUD.key) !== normCode(CLOUD_PENDING)) syncResetFor();
  Object.assign(CLOUD, {on:true, key:CLOUD_PENDING, err:'', lastRev:-1}); saveCloud();
  closeSheet(); redrawCloud();
  await syncRun(true);
  toast('Sync is on. ' + syncReport(await syncSettled()));
}
function cloudMenu(){
  menuSheet((PREVIEW ? [] : [mi('cloudcode', 'edit', 'See my code')]).concat([mi('rvlist', 'swap', 'Review'), mi('synchealth', 'check', 'Sync health'), mi('syncactivity', 'clock', 'Sync activity'), mi('cloudrestore', 'download', 'Bring back an older copy'), mi('cloudoff', 'x', 'Turn off sync on this device', '', 'danger')]), 'Sync & backup');
}
async function cloudOff(){
  closeSheet();
  const ok = await confirmBox({title:'Turn off sync on this device?', msg:'Your recipes stay here and in the cloud. This device just stops syncing and backing up. You can turn it back on with the same code.', ok:'Turn off'});
  if (!ok) return;
  CLOUD.on = false; saveCloud(); redrawCloud(); toast('Sync is off on this device');
}
// restore on a new phone, join from a second device, or bring back an older copy
let CR = null;
function openCloudRestore(){ closeSheet(); setTimeout(() => { CR = {step:'code', code:CLOUD.key ? fmtCode(CLOUD.key) : '', err:'', busy:false}; openSheet(crHTML(), {label:'Bring back an older copy'}); if (PREVIEW) crFind(); }, 60); }
function openCloudJoin(){ closeSheet(); setTimeout(() => { CR = {step:'join', code:'', err:'', busy:false}; openSheet(crHTML(), {label:'I have a code'}); }, 60); }
function crHTML(){
  const head = sheetHead(CR.step === 'join' ? 'I have a code' : 'Bring back an older copy');
  const status = (CR.err ? '<p class="readst bad">' + esc(CR.err) + '</p>' : '') + (CR.busy ? '<p class="readst"><span class="spin sm"></span>' + esc(CR.busy) + '</p>' : '');
  if (CR.step === 'join') return head + '<div class="sh-body"><p class="dhint">Type the code from your other device. It\'s under Me > Sync &amp; backup > More > See my code there, and starts with YUM.</p><div class="field"><label class="lbl" for="cr-code">Code</label><input class="inp" id="cr-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="YUM-XXXX-XXXX-XXXX-XXXX" value="' + esc(CR.code) + '"></div>'
    + '<p class="hint">Your recipes from both devices end up on both. Nothing on this device gets deleted.</p>' + status + '</div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="crjoin"' + (CR.busy ? ' disabled' : '') + '>Connect</button></div>';
  if (CR.step === 'code') return head + '<div class="sh-body"><p class="dhint">Type your recovery code. It starts with YUM.</p><div class="field"><label class="lbl" for="cr-code">Recovery code</label><input class="inp" id="cr-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="YUM-XXXX-XXXX-XXXX-XXXX" value="' + esc(CR.code) + '"></div>' + status + '</div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="crfind"' + (CR.busy ? ' disabled' : '') + '>Find my backup</button></div>';
  const rows = [];
  if (CR.info.latest) rows.push(['latest', 'Latest backup', whenText(CR.info.latest.at)]);
  CR.info.days.forEach(d => rows.push([d.day, new Date(d.day + 'T12:00:00').toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'}), 'Copy from that day']));
  return head + '<div class="sh-body"><p class="dhint">Pick a backup. Next you choose: add what\'s missing here (recipes already here stay), or replace everything.</p><div class="crlist">'
    + rows.map(x => '<button class="crrow' + (CR.pick === x[0] ? ' on' : '') + '" data-crpick="' + x[0] + '" aria-pressed="' + (CR.pick === x[0]) + '"><span class="crdot"></span><span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></span></button>').join('') + '</div>' + status + '</div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="crgo"' + (CR.busy ? ' disabled' : '') + '>Next</button></div>';
}
function crRedraw(){ const b = $('#sheet .sheet'); if (b && CR) b.innerHTML = crHTML(); }
async function crFind(){
  const i = $('#cr-code'); CR.code = PREVIEW ? PV_CODE : (i ? i.value : CR.code);
  if (normCode(CR.code).length < 12) { CR.err = 'That code looks too short. It\'s YUM plus 16 letters and numbers.'; crRedraw(); return; }
  CR.err = ''; CR.busy = 'Looking for your backup…'; crRedraw();
  try {
    const j = await cloudJSON('op=info', {}, fmtCode(CR.code));
    if (!j.latest && !j.days.length) throw Object.assign(new Error(''), {empty:true});
    CR.info = j; CR.step = 'pick'; CR.pick = j.latest ? 'latest' : j.days[0].day; CR.busy = '';
  } catch (e) {
    CR.busy = ''; CR.err = e.wrongKey || e.empty ? 'No backup found for that code. Check it and try again.' : e.needsSetup ? 'Cloud backup isn\'t set up in Vercel yet.' : e.message;
  }
  crRedraw();
}
async function crJoin(){
  const i = $('#cr-code'); CR.code = i ? i.value : CR.code;
  if (normCode(CR.code).length < 12) { CR.err = 'That code looks too short. It\'s YUM plus 16 letters and numbers.'; crRedraw(); return; }
  const key = fmtCode(CR.code);
  CR.err = ''; CR.busy = 'Connecting…'; crRedraw();
  try {
    const p = await cloudJSON('op=pull', {}, key);
    if (p.none || !p.backup) throw Object.assign(new Error(''), {empty:true});
    CR.busy = 'Bringing in ' + plural(p.backup.recipes.filter(r => r && !r.sample).length, 'recipe') + '…'; crRedraw();
    if (normCode(CLOUD.key) !== normCode(key)) syncResetFor();
    Object.assign(CLOUD, {on:true, key:key, err:''}); saveCloud();
    closeSheet(); CR = null; redrawCloud();
    await syncRun(true); // the cloud's recipes come in, this device's own go up, and the photos come down
    const st = await syncSettled();
    toast('Connected. ' + plural(list().filter(r => !r.sample).length, 'recipe') + ' on this device now. ' + syncReport(st));
  } catch (e) { if (!CR) return; CR.busy = ''; CR.err = e.wrongKey || e.empty ? 'No recipes found for that code. Check it and try again.' : e.needsSetup ? 'Sync isn\'t set up in Vercel yet.' : e.message; crRedraw(); }
}
async function crGo(){
  if (!CR || !CR.pick) return;
  const key = fmtCode(CR.code);
  CR.err = ''; CR.busy = 'Getting your backup…'; crRedraw();
  try {
    const o = await cloudJSON('op=get&day=' + encodeURIComponent(CR.pick), {}, key);
    if (!o || o.app !== 'yumyumtumtum' || !Array.isArray(o.recipes)) throw new Error('That backup couldn\'t be read.');
    const getPhoto = async ref => { const r = await cloudFetch('op=photo&id=' + encodeURIComponent(ref), {}, key); return r.ok ? await r.blob() : null; };
    CR = null; closeSheet();
    setTimeout(() => restoreChoose(o, getPhoto, async () => {
      if (normCode(CLOUD.key) !== normCode(key)) syncResetFor();
      Object.assign(CLOUD, {on:true, key:key, err:''}); saveCloud(); redrawCloud();
      syncRun(true);
    }), 80);
  } catch (e) { if (!CR) return; CR.busy = ''; CR.err = e.wrongKey ? 'That code doesn\'t match your backup.' : e.message; crRedraw(); }
}

/* ---------- restoring a backup (a file, or a copy from the cloud) is a review import, never a blind overwrite ----------
   Default: add what's missing here; a recipe that's here but different keeps this device's version and offers the
   backup's text in Review. "Replace everything" needs the word REPLACE typed, and counts as a deliberate edit. */
function restorePlan(o){
  let add = 0, diff = 0, same = 0;
  o.recipes.forEach(r0 => {
    if (!r0 || !r0.id || !r0.title) return;
    const L = Store.recipes.get(String(r0.id));
    if (!L) add++;
    else if (YSync.REVIEW.some(f => !YSync.same(L[f], r0[f]) && !YSync.unset(r0[f]))) diff++;
    else same++;
  });
  return {add:add, diff:diff, same:same};
}
let RESTORE = null;
function restoreChoose(o, getPhoto, after){
  const p = restorePlan(o), cols = Array.isArray(o.collections) ? o.collections : [];
  RESTORE = {o:o, getPhoto:getPhoto, after:after};
  openSheet(sheetHead('Restore this backup?') + '<div class="sh-body"><p class="dhint">' + plural(o.recipes.length, 'recipe') + ' and ' + plural(cols.length, 'collection') + ' in it' + (o.exportedAt ? ', from ' + esc(whenText(o.exportedAt)) : '') + '.</p>'
    + '<ul class="rplan"><li><b>' + p.add + '</b> aren\'t on this device</li><li><b>' + p.diff + '</b> are here but different</li><li><b>' + p.same + '</b> are the same as here</li></ul>'
    + '<div class="rvitem"><div><b>Add what\'s missing</b><small>Recipes already here stay as they are. Where the backup\'s text is different, it waits in Review so you can pick.</small></div><div class="acts"><button class="btn primary" data-act="rsadd">Add what\'s missing</button></div></div>'
    + '<div class="rvitem"><div><b>Replace everything with this backup</b><small>The backup\'s version of every recipe in it wins, here and then on your other devices.</small></div><div class="acts"><button class="btn danger" data-act="rsreplace">Replace everything…</button></div></div>'
    + '</div><div class="sh-foot"><button class="btn ghost big" data-act="closesheet">Cancel</button></div>', {label:'Restore this backup?'});
}
function restoreReplaceAsk(){
  openSheet(sheetHead('Replace everything?') + '<div class="sh-body"><p class="dhint">Every recipe in the backup replaces the one here. Changes made since the backup are lost, also on your other devices once it syncs. Type <b>REPLACE</b> to go ahead.</p>'
    + '<div class="field"><label class="lbl" for="rs-word">Type REPLACE</label><input class="inp" id="rs-word" autocomplete="off" autocapitalize="characters" spellcheck="false"></div></div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn danger" data-act="rsreplacego">Replace everything</button></div>', {label:'Replace everything?'});
}
async function restoreGo(mode){
  if (!RESTORE) return;
  if (mode === 'replace') { const w = $('#rs-word'); if (!w || w.value.trim().toUpperCase() !== 'REPLACE') { toast('Type REPLACE to replace everything'); if (w) w.focus(); return; } }
  const R = RESTORE; RESTORE = null; closeSheet();
  toast('Restoring…');
  const n = await restoreData(R.o, R.getPhoto, mode);
  toast((mode === 'replace' ? 'Replaced ' + plural(n.replaced + n.added, 'recipe') + ' from the backup' : 'Added ' + plural(n.added, 'recipe') + (n.reviewed ? '. ' + plural(n.reviewed, 'recipe') + ' to review' : ''))
    + (n.photosLater ? '. ' + plural(n.photosLater, 'photo') + (n.photosLater === 1 ? ' isn\'t' : ' aren\'t') + ' back yet; ' + (CLOUD.on ? 'sync keeps trying.' : 'turn on sync to get ' + (n.photosLater === 1 ? 'it' : 'them') + ' from the cloud.') : ''));
  if (R.after) await R.after();
}
async function restoreBackup(file){
  let o = null;
  try { o = JSON.parse(await file.text()); } catch (e) {}
  if (!o || o.app !== 'yumyumtumtum' || !Array.isArray(o.recipes)) { toast("That file isn't a YumYum backup."); return; }
  restoreChoose(o, null, null);
}
// puts a backup's recipes, collections, and settings on this phone. getPhoto(ref) brings back photos kept in the cloud.
// the sync notes a restored recipe keeps: the backup's (or, when it's replacing one here, both: open review items
// from either, and every Made it completion from either; nothing that happened is dropped)
function restoreNotes(L, r0){
  const B = r0 && r0._y ? clone(r0._y) : null, H = L && L._y ? L._y : null;
  if (!B && !H) return null;
  if (!H) return B;
  const y = Object.assign({}, clone(H), B || {});
  y.alt = Object.assign({}, H.alt || {}, (B && B.alt) || {}); if (!Object.keys(y.alt).length) delete y.alt;
  y.altd = Object.assign({}, H.altd || {}); Object.keys((B && B.altd) || {}).forEach(f => { if (String(B.altd[f]) > String(y.altd[f] || '')) y.altd[f] = B.altd[f]; }); if (!Object.keys(y.altd).length) delete y.altd;
  y.made = YSync.mergeMade(null, L, r0).made;
  return y;
}
async function restoreData(o, getPhoto, mode){
  mode = mode || 'add';
  const cols = Array.isArray(o.collections) ? o.collections : [];
  let added = 0, reviewed = 0, replaced = 0, got = 0, photosLater = 0;
  const refs = o.recipes.filter(r => r && r.photoRef && (mode === 'replace' || !Store.recipes.get(String(r.id)))).length;
  cols.forEach(c => { if (c && c.id && c.name && (mode === 'replace' || !Store.cols.get(String(c.id)))) putCol({id:String(c.id), name:String(c.name).slice(0, 60), createdAt:c.createdAt || now(), sample:!!c.sample}); });
  for (const r0 of o.recipes) {
    if (!r0 || !r0.id || !r0.title) continue;
    const id = String(r0.id), L = Store.recipes.get(id);
    if (L && mode !== 'replace') {
      // here already: keep this device's version; the backup's different text waits in Review
      if (L.sample) continue;
      const alt = {};
      YSync.REVIEW.forEach(f => { if (!YSync.same(L[f], r0[f]) && !YSync.unset(r0[f])) alt[f] = {v:clone(r0[f]), s:SY.ready ? YSync.hlcNow(SY.hlc) : '', n:1, at:Date.now(), from:'backup'}; });
      if (Object.keys(alt).length) { const y = Object.assign({}, L._y || {}); y.alt = Object.assign({}, y.alt || {}, alt); putRecipe(Object.assign({}, L, {_y:y})); reviewed++; }
      continue;
    }
    const r = Object.assign({}, r0); delete r.photoKey;
    // its sync notes come along: review items still open and the Made it history are kept. A replaced recipe also keeps
    // what's open on this device, and no completion recorded here or in the backup is dropped.
    r._y = restoreNotes(L, r0);
    if (!r._y) delete r._y; else if (r._y.made) r.madeCount = YSync.madeTotal(r._y.made);
    if (r.photoRef) {
      // the photo reference stays until the photo is really on this phone, so a photo that can't be fetched now is
      // fetched later by sync (or still waits in the cloud), never dropped
      const ref = cleanRef(r.photoRef); r.photoRef = ref;
      let b = null;
      if (getPhoto && onPhone()) {
        try { b = await getPhoto(ref); } catch (e) { b = null; }
        got++; if (got % 5 === 0 || got === refs) toast('Getting photos: ' + got + ' of ' + refs + '…');
      }
      let saved = false;
      if (b && b.size) { try { await IDB.put('photos', b, ref); saved = true; } catch (e) {} }
      if (saved) { r.photoKey = ref; delete r.photoRef; delete r.photoData; delete r.photoId; CLOUD_SENT_ADD(ref); try { SY.photos[ref] = {s:'c', h:await sha256Hex(b)}; } catch (e) {} }
      else if (L && L.photoKey === ref) { r.photoKey = ref; delete r.photoRef; } // already on this phone
      else { photosLater++; delete SY.downMiss[ref]; }
    }
    if (r.photoData) {
      const b = dataURLToBlob(r.photoData);
      if (b && Store.mode === 'cloud' && Store.assets) { try { const up = await Store.assets.upload(b, {type:/^image\/(png|jpeg|gif|webp)$/.test(b.type) ? b.type : 'image/jpeg'}); r.photoId = up.id; delete r.photoData; } catch (e) {} }
      else if (b && onPhone()) { try { const key = 'p-' + uid(); await IDB.put('photos', b, key); r.photoKey = key; delete r.photoData; delete r.photoId; } catch (e) {} }
      if (r.photoData) { delete r.photoId; if (Store.mode === 'cloud' && r.photoData.length > 180000) delete r.photoData; }
    } else if (Store.mode !== 'cloud') delete r.photoId;
    if (!L) {
      // brought back on purpose: wins over a delete marker here or on the other device
      delete SYNC.gone['r:' + id]; delete SY.gonev['r:' + id]; SY.keep[id] = 1; added++;
      if (SY.ready) r._y = Object.assign({}, r._y || {}, {kept:YSync.hlcNow(SY.hlc)});
    } else replaced++;
    putRecipe(r);
  }
  saveSync(); saveSY();
  if (o.settings && typeof o.settings.name === 'string' && (mode === 'replace' || !Store.settings.name)) putSettings({name:o.settings.name.slice(0, 40)});
  if (o.settings && o.settings.pantry && Array.isArray(o.settings.pantry.items) && !hasKitchen()) putSettings({pantry:o.settings.pantry});
  if (o.settings && Array.isArray(o.settings.grocery) && !groceryList().length) putSettings({grocery:o.settings.grocery});
  if (o.settings && o.settings.taste && Array.isArray(o.settings.taste.never)) { const T = tasteStore(); putSettings({taste:Object.assign({}, T, {never:neverList().concat(o.settings.taste.never.filter(x => typeof x === 'string' && !neverList().some(y => y.toLowerCase() === x.toLowerCase())))})}); }
  if (o.settings && o.settings.taste && o.settings.taste.w && !Object.keys(tasteStore().w || {}).length) putSettings({taste:Object.assign({}, o.settings.taste, {never:neverList()})});
  if (o.settings) { const bk = {}; Object.keys(o.settings).forEach(k => { if (/^b[kpm]:/.test(k) && o.settings[k] && typeof o.settings[k] === 'object' && !Store.settings[k]) bk[k] = o.settings[k]; }); if (Object.keys(bk).length) putSettings(bk); } // the bookshelf
  if (o.settings && o.settings.listView && !Store.settings.listView) putSettings({listView:o.settings.listView});
  syncLog('Restored a backup: ' + plural(added, 'recipe') + ' added' + (replaced ? ', ' + replaced + ' replaced' : '') + (reviewed ? ', ' + reviewed + ' to review' : '') + (photosLater ? '; ' + plural(photosLater, 'photo') + ' not brought back yet (sync keeps trying)' : '') + '.');
  return {added:added, reviewed:reviewed, replaced:replaced, photosLater:photosLater};
}

