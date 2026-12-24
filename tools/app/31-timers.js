/* ---------- timers: up to 4 at once; they keep going with the screen off and ring when done ---------- */
// Web apps can't schedule an alarm with Android (Chrome dropped Notification Triggers), so while a timer runs the app
// plays a very quiet sound that keeps it awake in the background (Chrome only keeps pages that make sound running
// on time; a silent track doesn't count). The lock screen shows the timer through the media controls, and when one
// finishes it rings, vibrates, and shows a notification with Stop and +1 min.
const TM_LS = 'yyt-timers-v1', TM_MAX = 4;
let TIMERS = [], TM_OPEN = false, TM_PAD = null, TM_ARM = null, TM_T = null, TM_I = null, TM_A = null, TM_MODE = '', TM_URLS = null, TM_WAKE = null;
const TM_PRESETS = [[1, '1 min'], [2, '2 min'], [3, '3 min'], [5, '5 min'], [8, '8 min'], [10, '10 min'], [12, '12 min'], [15, '15 min'], [20, '20 min'], [25, '25 min'], [30, '30 min'], [45, '45 min'], [60, '1 hr']];
function tmLoad(){
  try { TIMERS = JSON.parse(localStorage.getItem(TM_LS) || '[]').filter(t => t && t.id && t.dur > 0).slice(0, TM_MAX); } catch (e) { TIMERS = []; }
  // finished while the app was closed: a minute ago or less still rings, older ones just show as done
  TIMERS.forEach(t => { if (t.st === 'run' && t.end <= Date.now()) { t.st = Date.now() - t.end < 60000 ? 'ring' : 'done'; t.doneAt = t.end; } });
}
function tmSave(){ try { localStorage.setItem(TM_LS, JSON.stringify(TIMERS)); } catch (e) {} }
const tmLeft = t => t.st === 'run' ? Math.max(0, t.end - Date.now()) : t.st === 'pause' ? t.left : 0;
const tmBusy = () => TIMERS.filter(t => t.st !== 'done');
function tmFmt(ms){
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0');
}
function tmLen(ms){ const m = Math.round(ms / 60000); return ms < 60000 ? Math.round(ms / 1000) + ' sec' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + m % 60 + ' min' : ''); }
const clockTime = ms => new Date(ms).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
function tmName(){ for (let i = 1; i <= TM_MAX; i++) if (!TIMERS.some(t => t.name === 'Timer ' + i)) return 'Timer ' + i; return 'Timer'; }
function tmStart(ms, name, sub, rid){
  if (!(ms >= 1000)) return null;
  while (TIMERS.length >= TM_MAX && TIMERS.some(t => t.st === 'done')) TIMERS.splice(TIMERS.findIndex(t => t.st === 'done'), 1);
  if (TIMERS.length >= TM_MAX) { toast('All 4 timers are going. Stop one to start another.'); openTimers(); return null; }
  const t = {id:'t' + uid(), name:name || tmName(), sub:sub || '', rid:rid || '', dur:ms, end:Date.now() + ms, left:0, st:'run', at:Date.now()};
  TIMERS.push(t); tmSave();
  tmAudioInit(); tmAskNotify(); tmSchedule(); tmRender();
  return t;
}
function tmFind(id){ return TIMERS.find(t => t.id === id); }
function tmRemove(id){ const i = TIMERS.findIndex(t => t.id === id); if (i >= 0) TIMERS.splice(i, 1); tmCloseNote(id); tmSave(); tmSchedule(); tmRender(); }
function tmPause(id){ const t = tmFind(id); if (!t || t.st !== 'run') return; t.left = tmLeft(t); t.st = 'pause'; tmSave(); tmSchedule(); tmRender(); }
function tmResume(id){ const t = tmFind(id); if (!t || t.st !== 'pause') return; t.end = Date.now() + t.left; t.st = 'run'; tmAudioInit(); tmSave(); tmSchedule(); tmRender(); }
function tmAdd(id, ms){
  const t = tmFind(id); if (!t) return;
  if (t.st === 'run') { t.end += ms; t.dur += ms; }
  else if (t.st === 'pause') { t.left += ms; t.dur += ms; }
  else { t.st = 'run'; t.end = Date.now() + ms; t.dur = ms; tmCloseNote(id); }
  tmAudioInit(); tmSave(); tmSchedule(); tmRender();
}
function tmAgain(id){ const t = tmFind(id); if (!t) return; t.st = 'run'; t.end = Date.now() + t.dur; tmAudioInit(); tmSave(); tmSchedule(); tmRender(); }
// stop the ringing: the timers stay on the list as "Done" so you can see which finished, until cleared
function tmQuiet(){
  TIMERS.forEach(t => { if (t.st === 'ring') { t.st = 'done'; t.doneAt = t.doneAt || Date.now(); tmCloseNote(t.id); } });
  tmSave(); tmSchedule(); tmRender();
}
function tmCheck(){
  let rang = false;
  TIMERS.forEach(t => { if (t.st === 'run' && t.end <= Date.now()) { t.st = 'ring'; t.doneAt = t.end; rang = true; tmNotify(t); } });
  if (rang) { tmSave(); try { if (!document.hidden && navigator.vibrate) navigator.vibrate([500, 250, 500, 250, 500]); } catch (e) {} }
  tmSchedule(); tmRender();
}
function tmSchedule(){
  clearTimeout(TM_T); TM_T = null;
  const next = TIMERS.filter(t => t.st === 'run').reduce((a, t) => Math.min(a, t.end), Infinity);
  if (next < Infinity) TM_T = setTimeout(tmCheck, Math.max(30, next - Date.now() + 15));
  const live = TIMERS.some(t => t.st === 'run' || t.st === 'ring');
  if (live && !TM_I) TM_I = setInterval(tmTick, 250);
  if (!live && TM_I) { clearInterval(TM_I); TM_I = null; }
  tmAudio();
}
let TM_BUZZ = 0;
function tmTick(){
  if (TIMERS.some(t => t.st === 'run' && t.end <= Date.now())) { tmCheck(); return; }
  if (document.hidden) return;
  $$('[data-tleft]').forEach(el => { const t = tmFind(el.dataset.tleft); if (t) el.textContent = tmFmt(tmLeft(t)); });
  $$('[data-tbar]').forEach(el => { const t = tmFind(el.dataset.tbar); if (t) el.style.width = (100 * (1 - tmLeft(t) / t.dur)).toFixed(1) + '%'; });
  tmPill();
  // keep buzzing while something rings and the screen is on
  if (TIMERS.some(t => t.st === 'ring') && Date.now() - TM_BUZZ > 2500) { TM_BUZZ = Date.now(); try { if (navigator.vibrate) navigator.vibrate([500, 250, 500]); } catch (e) {} }
}

/* sound: a near-silent hum keeps the app awake; the alarm is a loud beep-beep-beep */
function tmWav(secs, rate, f){
  const n = Math.floor(secs * rate), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, f(i / rate))) * 32767, true);
  return URL.createObjectURL(new Blob([buf], {type:'audio/wav'}));
}
function tmUrls(){
  if (TM_URLS) return TM_URLS;
  // about -50 dB: Chrome counts it as sound (its cutoff is near -72 dB), but a phone speaker can't really play a 50 Hz hum that quiet
  const quiet = tmWav(6, 8000, t => 0.0035 * Math.sin(2 * Math.PI * 50 * t));
  // three short beeps, then a pause
  const alarm = tmWav(1.8, 16000, t => { const k = t % 1.8; const on = k < 0.9 && (k % 0.3) < 0.18; const env = on ? Math.min(1, ((k % 0.3)) * 60, (0.18 - (k % 0.3)) * 60) : 0; return env * 0.9 * (Math.sin(2 * Math.PI * 1046 * t) * 0.7 + Math.sin(2 * Math.PI * 2093 * t) * 0.3); });
  return (TM_URLS = {quiet, alarm});
}
// the first start has to come from a tap (phones only let a tap start sound)
function tmAudioInit(){ if (!TM_A) { TM_A = new Audio(); TM_A.loop = true; TM_A.preload = 'auto'; } tmAudio(true); }
function tmAudio(force){
  if (!TM_A) return;
  const want = TIMERS.some(t => t.st === 'ring') ? 'alarm' : TIMERS.some(t => t.st === 'run') ? 'quiet' : '';
  if (want !== TM_MODE) {
    TM_MODE = want;
    if (!want) { TM_A.pause(); try { TM_A.removeAttribute('src'); TM_A.load(); navigator.mediaSession.playbackState = 'none'; navigator.mediaSession.metadata = null; } catch (e) {} return; }
    TM_A.src = tmUrls()[want]; TM_A.volume = 1;
    TM_A.play().catch(() => {});
  } else if (want && (TM_A.paused || force)) TM_A.play().catch(() => {});
  tmMedia();
}
// the lock screen and notification shade show the next timer (the bar moves by itself)
function tmMedia(){
  if (!('mediaSession' in navigator) || !TM_MODE) return;
  const ring = TIMERS.filter(t => t.st === 'ring'), run = TIMERS.filter(t => t.st === 'run').sort((a, b) => a.end - b.end);
  const t = ring[0] || run[0]; if (!t) return;
  const n = ring.length + run.length;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: ring.length ? '⏰ ' + t.name + ' is done!' : '⏱ ' + t.name + ' · done at ' + clockTime(t.end),
      artist: 'YumYum timer' + (n > 1 ? 's · ' + n + ' going' : ''), album: t.sub || 'YumYum',
      artwork: [{src:'icons/icon-192.png', sizes:'192x192', type:'image/png'}, {src:'icons/icon-512.png', sizes:'512x512', type:'image/png'}]});
    navigator.mediaSession.playbackState = 'playing';
    if (!ring.length && navigator.mediaSession.setPositionState) navigator.mediaSession.setPositionState({duration:t.dur / 1000, position:Math.max(0, Math.min(t.dur, t.dur - tmLeft(t))) / 1000, playbackRate:1});
    const stopOrKeep = () => { if (TIMERS.some(x => x.st === 'ring')) tmQuiet(); else if (TM_A) TM_A.play().catch(() => {}); };
    navigator.mediaSession.setActionHandler('pause', stopOrKeep);
    try { navigator.mediaSession.setActionHandler('stop', stopOrKeep); } catch (e) {}
    navigator.mediaSession.setActionHandler('play', () => { if (TM_A) TM_A.play().catch(() => {}); });
  } catch (e) {}
}
// after the app reloads, the first tap anywhere starts the background sound again
document.addEventListener('pointerdown', () => { if (TIMERS.some(t => t.st === 'run' || t.st === 'ring')) tmAudioInit(); }, true);

/* notifications */
function tmAskNotify(){ try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch (e) {} }
async function tmNotify(t){
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker || !navigator.serviceWorker.controller) return;
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('⏰ ' + t.name + ' is done!', {body:(t.sub ? t.sub + ' · ' : '') + tmLen(t.dur) + ' timer. Tap to stop the alarm.', tag:'yt-' + t.id, renotify:true,
      requireInteraction:true, vibrate:[600, 300, 600, 300, 600], icon:'icons/icon-192.png', badge:'icons/icon-192.png', data:{timer:t.id},
      actions:[{action:'stop', title:'Stop'}, {action:'add1', title:'+1 min'}]});
  } catch (e) {}
}
async function tmCloseNote(id){
  try { if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return; const reg = await navigator.serviceWorker.ready; (await reg.getNotifications({tag:'yt-' + id})).forEach(n => n.close()); } catch (e) {}
}
// the notification's buttons, passed on by the service worker
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => {
  const m = e.data || {}; if (!m.timer) return;
  if (m.timer === 'stop') tmQuiet();
  else if (m.timer === 'add1' && m.id) tmAdd(m.id, 60000);
  else { tmQuiet(); openTimers(); }
});

/* what you see: a small pill while timers run, the timer panel, and a full-screen alarm */
function tmEl(id){ let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; el.hidden = true; document.body.appendChild(el); } return el; }
function tmPill(){
  const el = tmEl('tpill');
  const ring = TIMERS.filter(t => t.st === 'ring'), live = TIMERS.filter(t => t.st === 'run' || t.st === 'pause').sort((a, b) => tmLeft(a) - tmLeft(b));
  const off = TM_OPEN || (!ring.length && !live.length);
  document.documentElement.classList.toggle('haspill', !off);
  if (off) { el.hidden = true; return; }
  const t = live[0];
  const html = ring.length ? icon('timer') + '<b>Done!</b>' : icon('timer') + '<b>' + tmFmt(tmLeft(t)) + '</b>' + (live.length > 1 ? '<span>+' + (live.length - 1) + '</span>' : '');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  el.className = ring.length ? 'ring' : '';
  el.setAttribute('role', 'button'); el.setAttribute('aria-label', ring.length ? 'A timer is done. Open timers' : 'Timers: ' + tmFmt(tmLeft(t)) + ' left. Open timers');
  el.dataset.act = 'timers';
  el.hidden = false;
}
function tmCardHTML(t){
  const a = ' data-id="' + t.id + '"';
  const name = '<button class="tc-name" data-act="trename"' + a + '>' + esc(t.name) + icon('edit') + '</button>' + (t.sub ? '<span class="tc-sub">' + esc(t.sub) + '</span>' : '');
  if (t.st === 'ring') return '<button class="tcx ring" data-act="tquiet"' + a + '><span class="tc-top"><b class="tc-name">' + esc(t.name) + '</b>' + (t.sub ? '<span class="tc-sub">' + esc(t.sub) + '</span>' : '') + '</span><span class="tc-done">Done!</span><span class="tc-hint">Tap anywhere here to stop</span></button>';
  if (t.st === 'done') return '<div class="tcx done"><div class="tc-top">' + name + '</div><div class="tc-msg">Done at ' + esc(clockTime(t.doneAt || Date.now())) + ' · ' + esc(tmLen(t.dur)) + '</div>'
    + '<div class="tc-btns"><button class="tb" data-act="tagain"' + a + '>Again</button><button class="tb" data-act="tadd" data-ms="60000"' + a + '>+1 min</button><button class="tb" data-act="tclear"' + a + '>Clear</button></div></div>';
  const armed = TM_ARM && TM_ARM.id === t.id && TM_ARM.until > Date.now();
  return '<div class="tcx ' + t.st + '"><div class="tc-top">' + name + '</div>'
    + '<div class="tc-time"><span data-tleft="' + t.id + '">' + tmFmt(tmLeft(t)) + '</span>' + (t.st === 'pause' ? '<small>Paused</small>' : '<small>Done at ' + esc(clockTime(t.end)) + '</small>') + '</div>'
    + '<div class="tc-bar"><i data-tbar="' + t.id + '" style="width:' + (100 * (1 - tmLeft(t) / t.dur)).toFixed(1) + '%"></i></div>'
    + '<div class="tc-btns"><button class="tb" data-act="tadd" data-ms="60000"' + a + '>+1 min</button>'
    + (t.st === 'pause' ? '<button class="tb go" data-act="tresume"' + a + '>Resume</button>' : '<button class="tb" data-act="tpause"' + a + '>Pause</button>')
    + '<button class="tb stop' + (armed ? ' armed' : '') + '" data-act="tstop"' + a + '>' + (armed ? 'Tap again' : 'Stop') + '</button></div></div>';
}
function tmNewHTML(){
  const r = cur().name === 'recipe' ? Store.recipes.get(cur().id) : null;
  if (TM_PAD) {
    const d = TM_PAD.d.replace(/^0+/, '').slice(-6), p = d.padStart(6, '0');
    const show = (+p.slice(0, 2) ? +p.slice(0, 2) + ':' + p.slice(2, 4) : +p.slice(2, 4)) + ':' + p.slice(4);
    return '<div class="tcx new"><div class="tc-top"><b class="tc-name">Set a time</b>' + (r ? '<span class="tc-sub">' + esc(r.title) + '</span>' : '') + '</div>'
      + '<div class="tpad-show">' + esc(show) + '<small>' + (+p.slice(0, 2) ? 'hours : min : sec' : 'min : sec') + '</small></div><div class="tpad">'
      + ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => '<button data-act="tkey" data-k="' + k + '">' + k + '</button>').join('')
      + '<button data-act="tkey" data-k="x" aria-label="Cancel">' + icon('x') + '</button><button data-act="tkey" data-k="0">0</button><button data-act="tkey" data-k="b" aria-label="Back">' + icon('back') + '</button></div>'
      + '<button class="btn primary big wide" data-act="tpadgo"' + (+d ? '' : ' disabled') + '>Start</button></div>';
  }
  return '<div class="tcx new"><div class="tc-top"><b class="tc-name">Start a timer</b>' + (r ? '<span class="tc-sub">' + esc(r.title) + '</span>' : '') + '</div>'
    + '<div class="tc-presets">' + TM_PRESETS.map(x => '<button class="tp" data-act="tpreset" data-min="' + x[0] + '">' + x[1] + '</button>').join('') + '<button class="tp other" data-act="tpad">Other</button></div>'
    + '<p class="tc-hint2">One tap starts it.</p></div>';
}
function tmRender(){
  tmPill();
  // full-screen alarm when something rings and the screen is on
  const al = tmEl('talarm'), ring = TIMERS.filter(t => t.st === 'ring');
  if (ring.length && !document.hidden) {
    al.innerHTML = '<button class="ta-stop" data-act="tquiet"><span class="ta-ic">' + icon('timer') + '</span><b>' + esc(ring.map(t => t.name).join(', ')) + (ring.length > 1 ? ' are' : ' is') + ' done!</b>'
      + (ring[0].sub ? '<span class="ta-sub">' + esc(ring[0].sub) + '</span>' : '') + '<span class="ta-big">Stop</span><span class="ta-hint">Tap anywhere</span></button>'
      + '<div class="ta-more"><button data-act="tadd" data-ms="60000" data-id="' + ring[0].id + '">+1 min</button><button data-act="tadd" data-ms="300000" data-id="' + ring[0].id + '">+5 min</button></div>';
    al.hidden = false;
  } else al.hidden = true;
  const el = tmEl('tpanel');
  if (!TM_OPEN) { el.hidden = true; return; }
  const busy = tmBusy();
  const order = {ring:0, run:1, pause:2, done:3};
  const list = TIMERS.slice().sort((a, b) => (order[a.st] - order[b.st]) || (tmLeft(a) - tmLeft(b)));
  el.innerHTML = '<div class="tp-head"><div><h2>Timers</h2><p>Up to 4 at once. They keep going with the screen off.</p></div><button class="tp-x" data-act="tclose" aria-label="Close timers">' + icon('x') + '</button></div>'
    + '<div class="tp-list">' + list.map(tmCardHTML).join('') + (busy.length < TM_MAX ? tmNewHTML() : '<p class="tc-full">All 4 timers are going. Stop one to start another.</p>') + '</div>'
    + '<p class="tp-note">Leave YumYum open in the background while timers run. If you swipe it away from your recent apps, the alarm can\'t ring.</p>';
  el.hidden = false;
}
async function tmWakeOn(){ try { if ('wakeLock' in navigator && !TM_WAKE && TM_OPEN && !document.hidden) { TM_WAKE = await navigator.wakeLock.request('screen'); TM_WAKE.addEventListener('release', () => { TM_WAKE = null; }); } } catch (e) {} }
let TM_PUSHED = false;
function openTimers(){
  if (!TM_OPEN) { try { history.pushState({yyt:'timers'}, ''); pushed++; TM_PUSHED = true; } catch (e) {} }
  TM_OPEN = true; TM_PAD = null; document.documentElement.classList.add('tlock'); tmRender(); tmWakeOn();
}
// the phone's back gesture closes the panel too (see the popstate listener)
function closeTimers(fromBack){
  if (!fromBack && TM_PUSHED) { try { history.back(); return; } catch (e) {} }
  TM_PUSHED = false; TM_OPEN = false; TM_PAD = null; document.documentElement.classList.remove('tlock'); tmRender();
  try { if (TM_WAKE) TM_WAKE.release(); } catch (e) {} TM_WAKE = null;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tmCheck(); tmWakeOn(); } });
function tmRename(id){
  const t = tmFind(id); if (!t) return;
  const v = window.prompt('Name this timer', t.name);
  if (v != null && v.trim()) { t.name = v.trim().slice(0, 30); tmSave(); tmRender(); tmMedia(); }
}
// times written in a step: "simmer 20 minutes", "bake 10-12 min", "1 hour and 15 minutes", "1 1/2 hours"
const TM_WORDS = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, fifteen:15, twenty:20, thirty:30, forty:40, 'forty five':45, sixty:60};
function stepTimes(s){
  const text = String(s || '').replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/[–—]/g, '-');
  const out = [], used = [];
  const num = x => { x = String(x).trim().toLowerCase(); if (TM_WORDS[x] != null) return TM_WORDS[x]; const f = x.match(/^(\d+)?\s*(\d+)\/(\d+)$/); if (f) return (+(f[1] || 0)) + f[2] / f[3]; return parseFloat(x); };
  const N = '(\\d+(?:\\.\\d+)?(?:\\s+\\d\\/\\d)?|\\d\\/\\d|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty(?:[ -]five)?|sixty)';
  const both = new RegExp('(?<![\\w/])' + N + '\\s*(?:hours?|hrs?)\\s*(?:and\\s*)?' + N + '\\s*(?:minutes?|mins?)\\b', 'gi');
  let m;
  while ((m = both.exec(text)) && out.length < 2) { const ms = (num(m[1]) * 60 + num(m[2])) * 60000; out.push({ms, label:tmLen(ms)}); used.push([m.index, m.index + m[0].length]); }
  const one = new RegExp('(?<![\\w/])' + N + '(?:\\s*(?:-|to)\\s*(\\d+(?:\\.\\d+)?))?\\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b', 'gi');
  while ((m = one.exec(text)) && out.length < 2) {
    if (used.some(u => m.index >= u[0] && m.index < u[1])) continue;
    const a = num(m[1].replace('-', ' ')), b = m[2] ? parseFloat(m[2]) : 0, u = m[3].toLowerCase();
    const mult = /^h/.test(u) ? 3600000 : /^m/.test(u) ? 60000 : 1000;
    const ms = Math.round(a * mult);
    if (!(ms >= 10000) || ms > 12 * 3600000) continue;
    const unit = mult === 3600000 ? 'hr' : mult === 60000 ? 'min' : 'sec';
    out.push({ms, label:b ? (Math.round(a * 100) / 100) + '–' + b + ' ' + unit : tmLen(ms)});
  }
  return out.filter((x, i) => out.findIndex(y => y.ms === x.ms) === i);
}

