(function(){
'use strict';

/* ---------- helpers ---------- */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

/* ---------- icons ---------- */
const I = {
  home:'<path d="M3.5 10.5 12 4l8.5 6.5V19a1 1 0 0 1-1 1H15v-5.5H9V20H4.5a1 1 0 0 1-1-1z"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',speaker:'<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',inbox:'<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>',alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',compare:'<rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="16" rx="2"/>',layers:'<path d="M12 3 2 8l10 5 10-5z"/><path d="m2 13 10 5 10-5"/>',next:'<path d="m9 6 6 6-6 6"/>',
  yums:'<path d="M6.5 3.5h11a1 1 0 0 1 1 1V21L12 17l-6.5 4V4.5a1 1 0 0 1 1-1z"/>',
  bookmark:'<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.5L6 20V5a1 1 0 0 1 1-1z"/>', chef:'<path d="M7 19.5h10M7 16.5h10M7 19.5v-6.2A4.2 4.2 0 1 1 8.6 5.2a4.2 4.2 0 0 1 6.8 0A4.2 4.2 0 1 1 17 13.3v6.2"/>', compass:'<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>', listck:'<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="m8 9 1.2 1.2L11.300 8M8 15l1.200 1.200L11.300 14M13.500 9.500H16M13.500 15.500H16"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  heart:'<path d="M12 20s-7.2-4.5-9.1-8.9C1.6 8 3.4 4.8 6.7 4.8c2 0 3.4 1 5.3 3 1.9-2 3.3-3 5.3-3 3.3 0 5.1 3.2 3.8 6.3C19.2 15.5 12 20 12 20z"/>',
  heartf:'<path fill="currentColor" d="M12 20s-7.2-4.5-9.1-8.9C1.6 8 3.4 4.8 6.7 4.8c2 0 3.4 1 5.3 3 1.9-2 3.3-3 5.3-3 3.3 0 5.1 3.2 3.8 6.3C19.2 15.5 12 20 12 20z"/>',
  more:'<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  ext:'<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  bolt:'<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  grow:'<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  shrink:'<path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/>',
  timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6M18.2 6.8l1.4-1.4"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  star:'<path fill="currentColor" stroke="none" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
  play:'<path fill="currentColor" stroke="none" d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/>',
  globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.5 3.5 5.3 3.5 8.5s-1.2 6-3.5 8.5c-2.3-2.5-3.5-5.3-3.5-8.5s1.2-6 3.5-8.5z"/>',
  camera:'<path d="M4 8h3l1.8-2.5h6.4L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  pin:'<path d="M12 21s6-5.6 6-11a6 6 0 0 0-12 0c0 5.4 6 11 6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  edit:'<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14.5 7.5 3 3"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  folder:'<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  download:'<path d="M12 4v11M7 10.5l5 4.5 5-4.5M5 20h14"/>',
  tree:'<path d="M12 3 6 11h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>', snow:'<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/>', inbox:'<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>', cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', print:'<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  upload:'<path d="M12 20V9M7 13.5 12 9l5 4.5M5 4h14"/>',
  sliders:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  swap:'<path d="M4 8h13l-3.5-3.5"/><path d="M20 16H7l3.5 3.5"/>',
  therm:'<path d="M14 14.6V5a2 2 0 0 0-4 0v9.6a4 4 0 1 0 4 0z"/><path d="M12 10v7"/>',
  cart:'<path d="M3 4h2.2l2.3 11h10.2l2.1-8H6.4"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>',
  pot:'<path d="M4 10h16v6.5A3.5 3.5 0 0 1 16.5 20h-9A3.5 3.5 0 0 1 4 16.5z"/><path d="M2 10h20M9 6.5c0-1 1-1.2 1-2.5M14 6.5c0-1 1-1.2 1-2.5"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  sort:'<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>'
};
const icon = (n, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (I[n] || '') + '</svg>';

/* food art for recipes without a photo */
const G = {
  bowl:'<path d="M8 30h48a24 22 0 0 1-48 0z"/><path d="M22 58h20"/><path d="M24 22c-3-4 3-6 0-10M32 22c-3-4 3-6 0-10M40 22c-3-4 3-6 0-10"/>',
  egg:'<circle cx="28" cy="32" r="18"/><path d="M42 44l14 13"/><circle cx="28" cy="32" r="6"/>',
  cake:'<path d="M8 42 36 18l20 24z"/><path d="M8 42h48v14H8z"/><path d="M8 49h48"/><circle cx="36" cy="11" r="4"/>',
  cup:'<path d="M16 16h32l-4 42H20z"/><path d="M18 28h28"/><path d="M34 16l8-12h8"/>',
  cookie:'<circle cx="32" cy="32" r="24"/><circle cx="24" cy="24" r="2.5"/><circle cx="38" cy="22" r="2.5"/><circle cx="40" cy="38" r="2.5"/><circle cx="25" cy="40" r="2.5"/><circle cx="32" cy="31" r="2"/>',
  sandwich:'<path d="M8 28c0-9 11-16 24-16s24 7 24 16z"/><path d="M6 36c4-3 8 3 12 0s8 3 12 0 8 3 12 0 8 3 12 0 4 3 6 0"/><path d="M8 44h48v4a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z"/>',
  leaf:'<path d="M12 52C12 28 28 12 54 10c0 26-16 42-42 42z"/><path d="M12 52 38 26"/>',
  taco:'<path d="M6 46a26 24 0 0 1 52 0z"/><path d="M11 40c3-4 6 1 9-3s6 1 9-3 6 1 9-3 6 1 9-3 3 2 5 4"/><circle cx="22" cy="31" r="2"/><circle cx="36" cy="28" r="2"/>',
  noodles:'<path d="M8 32h48a24 22 0 0 1-48 0z"/><path d="M40 4 28 30M48 6 32 30"/><path d="M18 32c0-6 4-6 4-12M26 32c0-5 3-6 3-10"/>',
  pizza:'<path d="M10 14c14-6 30-6 44 0L32 58z"/><path d="M10 14c14-6 30-6 44 0"/><circle cx="26" cy="24" r="3"/><circle cx="38" cy="26" r="3"/><circle cx="32" cy="38" r="3"/>',
  sushi:'<rect x="10" y="24" width="44" height="22" rx="10"/><path d="M26 24v22M38 24v22"/><path d="M14 24c4-6 10-8 18-8s14 2 18 8"/>',
  bottle:'<path d="M27 6h10v9l6 8v29a6 6 0 0 1-6 6H27a6 6 0 0 1-6-6V23l6-8z"/><path d="M21 31h22v13H21z"/><path d="M27 15h10"/>',
  flame:'<path d="M32 58c-12 0-18-9-16-19 2-8 9-12 10-22 7 5 8 11 7 16 3-2 5-5 5-9 7 6 10 13 10 19 0 9-7 15-16 15z"/><path d="M32 58c-5 0-8-4-7-8 1-4 5-6 6-11 4 4 8 8 8 12 0 4-3 7-7 7z"/>'
};
const MEALS = ['Breakfast','Lunch','Dinner','Dessert','Snack','Side','Drink'];
const ART = {
  Breakfast:{a:'#FFBE3D',b:'#EF7A26',g:'egg'},
  Lunch:{a:'#F9A640',b:'#DB4F1E',g:'sandwich'},
  Dinner:{a:'#F2653C',b:'#B5262E',g:'bowl'},
  Dessert:{a:'#F47EA2',b:'#962C6B',g:'cake'},
  Snack:{a:'#A4CF4E',b:'#3A8A4E',g:'cookie'},
  Side:{a:'#5EC28C',b:'#1D775C',g:'leaf'},
  Drink:{a:'#52C4C8',b:'#27628C',g:'cup'},
  _:{a:'#9575B8',b:'#3E2A5B',g:'bowl'}
};
const LOGO = '<img class="logo" src="data:image/jpeg;base64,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" alt="" width="128" height="128">';

/* ---------- platforms + link detection ---------- */
const PLAT = {
  web:{name:'Website', ic:'globe'},
  tiktok:{name:'TikTok', ic:'play', video:true},
  instagram:{name:'Instagram', ic:'camera', video:true},
  youtube:{name:'YouTube', ic:'play', video:true},
  facebook:{name:'Facebook', ic:'play', video:true},
  pinterest:{name:'Pinterest', ic:'pin'},
  x:{name:'X', ic:'globe'},
  none:{name:'My recipe', ic:'edit'}
};
const plat = r => PLAT[r.platform] || PLAT.web;
const isVideo = r => !!plat(r).video;
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
function cutNote(r){
  const name = (PLAT[r.platform] || {}).name || 'The site';
  return '<p class="cutnote">' + esc(name) + ' only shared the start of this caption, so some of the recipe may be missing. Tap <b>View on ' + esc(name) + '</b> at the top to see the rest.</p>';
}
function ctaParts(r){
  switch (r.platform) {
    case 'web': return [r.anchor ? 'Jump to the recipe on' : 'Open the original on', (r.siteName && r.siteName.length < 28) ? r.siteName : (hostOf(r.url) || 'the website')];
    case 'tiktok': return ['Watch on', 'TikTok'];
    case 'youtube': return ['Watch on', 'YouTube'];
    case 'instagram': return ['View on', 'Instagram'];
    case 'facebook': return ['View on', 'Facebook'];
    case 'pinterest': return ['View on', 'Pinterest'];
    case 'x': return ['View on', 'X'];
    default: return ['Open', 'the link'];
  }
}
const SMALL = new Set(['a','an','and','or','the','of','with','in','on','for','to','at','by','de','la','con','y']);
function slugTitle(pathname){
  const segs = pathname.split('/').filter(Boolean);
  for (let i = segs.length - 1; i >= 0; i--) {
    let s; try { s = decodeURIComponent(segs[i]); } catch (e) { s = segs[i]; }
    s = s.replace(/\.(html?|php|aspx?)$/i, '');
    if (!/[-_]/.test(s) || !/[a-z]{3}/i.test(s)) continue;
    const w = s.split(/[-_]+/).filter(x => x && !/^\d+$/.test(x));
    while (w.length > 1 && /^recipes?$/i.test(w[w.length - 1])) w.pop();
    if (w.length < 2) continue;
    return w.map((x, j) => (j && SMALL.has(x.toLowerCase())) ? x.toLowerCase() : x.charAt(0).toUpperCase() + x.slice(1).toLowerCase()).join(' ').slice(0, 120);
  }
  return '';
}
function detect(raw){
  const t = String(raw || '').trim();
  if (!t) return null;
  let u;
  try { u = new URL(t); } catch (e) { try { u = new URL('https://' + t); } catch (e2) { return null; } }
  if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|vm|vt)\./, '');
  const path = u.pathname;
  let platform = 'web', source = host, ytId = null, m;
  if (/(^|\.)tiktok\.com$/.test(host)) { platform = 'tiktok'; m = path.match(/\/@([^/]+)/); source = m ? '@' + m[1] : 'TikTok'; }
  else if (/(^|\.)instagram\.com$/.test(host)) { platform = 'instagram'; m = path.match(/^\/([^/]+)\/?$/); source = (m && ['p','reel','reels','explore','tv','stories'].indexOf(m[1]) < 0) ? '@' + m[1] : 'Instagram'; }
  else if (host === 'youtu.be' || /(^|\.)youtube\.com$/.test(host)) {
    platform = 'youtube'; source = 'YouTube';
    ytId = host === 'youtu.be' ? path.slice(1).split('/')[0] : (u.searchParams.get('v') || ((path.match(/\/(shorts|embed|live)\/([\w-]{6,})/) || [])[2]) || null);
    m = path.match(/\/@([^/]+)/); if (m) source = '@' + m[1];
  }
  else if (/(^|\.)facebook\.com$/.test(host) || host === 'fb.watch') { platform = 'facebook'; source = 'Facebook'; }
  else if (/(^|\.)pinterest\.[a-z.]+$/.test(host) || host === 'pin.it') { platform = 'pinterest'; source = 'Pinterest'; }
  else if (host === 'x.com' || host === 'twitter.com') { platform = 'x'; m = path.match(/^\/([^/]+)/); source = m ? '@' + m[1] : 'X'; }
  return { url: u.href, host: host, platform: platform, source: source, ytId: (ytId && /^[\w-]{6,}$/.test(ytId)) ? ytId : null, title: platform === 'web' ? slugTitle(path) : '' };
}
function normUrl(s){
  try {
    const x = new URL(s); x.hash = '';
    Array.from(x.searchParams.keys()).forEach(k => { if (/^(utm_|fbclid|igsh|igshid|si$|is_from_webapp|sender_device|_r$|_t$|feature$)/i.test(k)) x.searchParams.delete(k); });
    return (x.hostname.replace(/^(www|m)\./, '') + x.pathname.replace(/\/$/, '') + x.search).toLowerCase();
  } catch (e) { return String(s).trim().toLowerCase(); }
}

/* ---------- formatting ---------- */
function fmtTime(m){ m = Math.round(+m); if (!m) return ''; if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return r ? h + ' hr ' + r + ' min' : h + ' hr'; }
function timeShort(m){ m = Math.round(+m); if (!m) return '—'; if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return r ? h + 'h ' + r + 'm' : h + ' hr'; }
function fmtDate(iso){ const d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}); }
function greeting(){ const h = new Date().getHours(); const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; const n = (Store.settings.name || '').trim(); return n ? part + ', ' + n : part; }

/* ---------- examples (shown only when no recipe box is connected yet) ---------- */
const EX_COLS = [
  {id:'c-weeknight', name:'Weeknight Dinners', createdAt:'2026-09-01T18:00:00.000Z', sample:true},
  {id:'c-taco', name:'Taco Tuesday', createdAt:'2026-09-02T18:00:00.000Z', sample:true},
  {id:'c-breakfast', name:'Breakfast', createdAt:'2026-09-03T18:00:00.000Z', sample:true},
  {id:'c-sweets', name:'Desserts', createdAt:'2026-09-04T18:00:00.000Z', sample:true},
  {id:'c-gameday', name:'Game Day', createdAt:'2026-09-05T18:00:00.000Z', sample:true}
];
const EX = [
  {id:'ex-birria', title:'Birria Tacos with Consommé', url:'https://www.tiktok.com/search?q=birria%20tacos', platform:'tiktok', source:'TikTok search', meal:['Dinner'], time:210, servings:6, cuisine:'Mexican', tags:['beef','weekend project'], collections:['c-taco'], ingredients:['3 lb beef chuck roast','4 dried guajillo chiles','2 dried ancho chiles','1 white onion','5 garlic cloves','1 tsp ground cumin','2 bay leaves','Corn tortillas','Oaxaca cheese','Cilantro and diced onion'], notes:'Fry the tortillas in the fat skimmed off the top of the consommé.', rating:5, fav:true, madeCount:2, lastMade:'2026-09-13T01:30:00.000Z', createdAt:'2026-09-25T19:10:00.000Z', sample:true},
  {id:'ex-lemonchicken', title:'One-Pan Lemon Garlic Chicken', url:'https://www.allrecipes.com/search?q=lemon+garlic+chicken', platform:'web', source:'allrecipes.com', meal:['Dinner'], time:40, servings:4, cuisine:'American', tags:['chicken','one pan'], collections:['c-weeknight'], ingredients:[], notes:'', rating:4, fav:false, madeCount:1, lastMade:'2026-09-18T02:00:00.000Z', createdAt:'2026-09-24T22:00:00.000Z', sample:true},
  {id:'ex-smashburger', title:'Crispy Smash Burgers', url:'https://www.youtube.com/results?search_query=smash+burgers', platform:'youtube', source:'YouTube search', meal:['Dinner','Lunch'], time:20, servings:4, cuisine:'American', tags:['burgers','griddle'], collections:['c-weeknight','c-gameday'], ingredients:[], notes:'', rating:0, fav:false, madeCount:0, createdAt:'2026-09-23T20:00:00.000Z', sample:true},
  {id:'ex-oats', title:'Peanut Butter Overnight Oats', url:'https://www.pinterest.com/search/pins/?q=overnight%20oats', platform:'pinterest', source:'Pinterest search', meal:['Breakfast'], time:5, servings:1, cuisine:'', tags:['make ahead'], collections:['c-breakfast'], ingredients:['1/2 cup old-fashioned oats','1/2 cup milk','1/4 cup Greek yogurt','1 tbsp peanut butter','1 tsp honey','Pinch of salt'], notes:'Make 4 jars on Sunday night.', rating:4, fav:true, madeCount:3, lastMade:'2026-09-22T14:00:00.000Z', createdAt:'2026-09-21T15:00:00.000Z', sample:true},
  {id:'ex-tresleches', title:'Tres Leches Cake', url:'https://www.instagram.com/explore/tags/tresleches/', platform:'instagram', source:'#tresleches', meal:['Dessert'], time:90, servings:12, cuisine:'Mexican', tags:['party','cake'], collections:['c-sweets'], ingredients:[], notes:'', rating:0, fav:false, madeCount:0, createdAt:'2026-09-19T19:00:00.000Z', sample:true},
  {id:'ex-tortillasoup', title:'Chicken Tortilla Soup', url:'https://www.seriouseats.com/search?q=chicken+tortilla+soup', platform:'web', source:'seriouseats.com', meal:['Dinner'], time:45, servings:6, cuisine:'Mexican', tags:['soup','chicken'], collections:['c-weeknight'], ingredients:[], notes:'', rating:0, fav:false, madeCount:0, createdAt:'2026-09-17T19:00:00.000Z', sample:true},
  {id:'ex-horchata', title:'Homemade Horchata', url:'https://www.youtube.com/results?search_query=horchata+recipe', platform:'youtube', source:'YouTube search', meal:['Drink'], time:15, servings:8, cuisine:'Mexican', tags:['drinks','no cook'], collections:[], ingredients:[], notes:'Soak the rice overnight first.', rating:0, fav:false, madeCount:0, createdAt:'2026-09-14T19:00:00.000Z', sample:true},
  {id:'ex-wings', title:'Garlic Parmesan Wings', url:'https://www.tiktok.com/search?q=garlic%20parmesan%20wings', platform:'tiktok', source:'TikTok search', meal:['Snack'], time:50, servings:4, cuisine:'American', tags:['wings','air fryer'], collections:['c-gameday'], ingredients:[], notes:'', rating:0, fav:false, madeCount:0, createdAt:'2026-09-10T19:00:00.000Z', sample:true}
];

/* ---------- store ---------- */
const DEFAULT_SETTINGS = {name:''};
const CACHE_KEY = 'yyt-cloud-cache-v1', LOCAL_KEY = 'yyt-local-v1';
const Store = {mode:'starting', db:null, assets:null, downloads:null, recipes:new Map(), cols:new Map(), settings:Object.assign({}, DEFAULT_SETTINGS)};
function fill(o){
  Store.recipes = new Map((o.recipes || []).filter(r => r && r.id).map(r => [r.id, r]));
  Store.cols = new Map((o.collections || []).filter(c => c && c.id).map(c => [c.id, c]));
  Store.settings = Object.assign({}, DEFAULT_SETTINGS, o.settings || {});
}
const snapshotObj = () => ({recipes:Array.from(Store.recipes.values()), collections:Array.from(Store.cols.values()), settings:Store.settings});
function readLS(k){ try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function writeLS(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
let saveT = 0;
function saveSoon(key){ clearTimeout(saveT); saveT = setTimeout(() => { const ok = writeLS(key, snapshotObj()); if (!ok && key === LOCAL_KEY) toast('This device is out of room. Download a backup and remove a few photos.'); }, 300); }
function loadExamples(){ fill({recipes:EX.map(r => Object.assign({}, r)), collections:EX_COLS.map(c => Object.assign({}, c))}); }
const list = () => Array.from(Store.recipes.values());
const customCols = () => Array.from(Store.cols.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

/* phone storage (IndexedDB): recipes, collections, settings, and photos as files */
const IDB = {
  db: null,
  open(){
    return new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('no indexedDB')); return; }
      const rq = indexedDB.open('yumyumtumtum', 1);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        ['recipes', 'collections'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, {keyPath:'id'}); });
        ['meta', 'photos'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); });
      };
      rq.onsuccess = () => { IDB.db = rq.result; res(IDB.db); };
      rq.onerror = () => rej(rq.error);
      rq.onblocked = () => rej(new Error('blocked'));
    });
  },
  req(store, mode, fn, opts){
    return new Promise((res, rej) => {
      const tx = opts ? IDB.db.transaction(store, mode, opts) : IDB.db.transaction(store, mode); const r = fn(tx.objectStore(store));
      tx.oncomplete = () => res(r ? r.result : undefined);
      tx.onerror = tx.onabort = () => rej(tx.error);
    });
  },
  all: s => IDB.req(s, 'readonly', st => st.getAll()).then(x => x || []),
  get: (s, k) => IDB.req(s, 'readonly', st => st.get(k)),
  put: (s, v, k) => IDB.req(s, 'readwrite', st => (k === undefined ? st.put(v) : st.put(v, k))),
  // a write that's on disk when it resolves ('strict' durability where the browser offers it; others ignore the option)
  putStrict: (s, v, k) => IDB.req(s, 'readwrite', st => (k === undefined ? st.put(v) : st.put(v, k)), {durability: 'strict'}),
  del: (s, k) => IDB.req(s, 'readwrite', st => st.delete(k))
};
const clone = o => JSON.parse(JSON.stringify(o));
const PHOTO_URLS = new Map(), photoLoading = new Set();
function loadPhoto(key){
  if (photoLoading.has(key) || !IDB.db) return;
  photoLoading.add(key);
  IDB.get('photos', key).then(b => { if (b) { PHOTO_URLS.set(key, URL.createObjectURL(b)); refresh(); } }).catch(() => {});
}
function delPhotoKey(key){ if (!key || !IDB.db) return; IDB.del('photos', key).catch(() => {}); const u = PHOTO_URLS.get(key); if (u) { URL.revokeObjectURL(u); PHOTO_URLS.delete(key); } }
function maybeDeletePhotoKey(key, exceptId){ if (!list().some(r => r.id !== exceptId && r.photoKey === key)) delPhotoKey(key); }
const onPhone = () => Store.mode === 'local' && Store.local === 'idb';

let bootDone; const bootP = new Promise(r => { bootDone = r; });
const queue = new Map();
function persist(coll, id, body){
  if (Store.mode === 'starting') { bootP.then(() => persist(coll, id, body)); return; }
  if (Store.mode === 'local') {
    try { cloudChanged(coll === 'meta' && CHG_MINOR); } catch (e) {}
    if (Store.local !== 'idb') { saveSoon(LOCAL_KEY); return; }
    const p = body ? (coll === 'meta' ? IDB.put('meta', clone(body), id) : IDB.put(coll, clone(body))) : IDB.del(coll, id);
    p.catch(() => toast("Couldn't save that change on this phone. Try again."));
    return;
  }
  const path = coll + '/' + id;
  const data = body ? JSON.parse(JSON.stringify(body)) : null;
  enqueue(path, () => data ? Store.db.doc(path).set(data) : Store.db.doc(path).delete());
}
function enqueue(path, fn){
  let s = queue.get(path);
  if (!s) { s = {running:false, next:null}; queue.set(path, s); }
  if (s.running) { s.next = fn; return; }
  runQ(path, s, fn);
}
async function runQ(path, s, fn){
  s.running = true;
  try { await fn(); }
  catch (e) {
    if (e && e.code === 'unavailable') { await sleep(600 + Math.random() * 600); try { await fn(); } catch (e2) { writeErr(e2); } }
    else writeErr(e);
  }
  s.running = false;
  if (s.next) { const n = s.next; s.next = null; runQ(path, s, n); } else queue.delete(path);
}
function writeErr(e){
  const c = e && e.code;
  if (c === 'quota_exceeded') toast('Your Yums are full. Delete a few to save new ones.');
  else toast("Couldn't save that change. Check your connection and try again.");
}
function putRecipe(r){ const prev = Store.recipes.get(r.id); r = Object.assign({}, r, {updatedAt:now()}); try { r = syncStampRec(prev, r); } catch (e) {} Store.recipes.set(r.id, r); refresh(); persist('recipes', r.id, r); return r; }
function delRecipe(id){ const r = Store.recipes.get(id); if (r && !r.sample) { try { syncGone('r:' + id, r); } catch (e) {} } Store.recipes.delete(id); refresh(); persist('recipes', id, null); if (r && r.photoId) maybeDeleteAsset(r.photoId, id); if (r && r.photoKey) maybeDeletePhotoKey(r.photoKey, id); }
function putCol(c){ c = Object.assign({}, c, {updatedAt:now()}); Store.cols.set(c.id, c); refresh(); persist('collections', c.id, c); }
function delCol(id){
  const c0 = Store.cols.get(id); if (c0 && !c0.sample) { try { syncGone('c:' + id); } catch (e) {} }
  Store.cols.delete(id);
  list().forEach(r => { if ((r.collections || []).indexOf(id) >= 0) putRecipe(Object.assign({}, r, {collections:r.collections.filter(x => x !== id)})); });
  persist('collections', id, null); refresh();
}
let CHG_MINOR = false;
function putSettings(s){
  try { s = syncStampSettings(s); } catch (e) {} // when each setting changed, and each grocery and kitchen item (for the phone/tablet sync)
  Store.settings = Object.assign({}, Store.settings, s); refresh();
  CHG_MINOR = Object.keys(s).every(k => SYNC_MINOR.has(k));
  persist('meta', 'settings', Store.settings);
  CHG_MINOR = false;
}
function newCol(name){
  const hit = customCols().find(c => (c.name || '').toLowerCase() === name.toLowerCase());
  if (hit) return hit;
  const c = {id:'c-' + uid(), name:name.slice(0, 60), createdAt:now()};
  putCol(c); return c;
}
function deleteAsset(id){ if (Store.assets && id) Store.assets.delete(id).catch(() => {}); }
function maybeDeleteAsset(assetId, exceptId){ if (!list().some(r => r.id !== exceptId && r.photoId === assetId)) deleteAsset(assetId); }

/* ---------- search state ---------- */
const SEARCH_DEFAULT = () => ({q:'', kind:'', time:0, status:'', cuisine:'', meals:[], plats:[], sort:'new'});
let S = SEARCH_DEFAULT();
const SORTS = {new:'Newest first', old:'Oldest first', az:'A to Z', quick:'Quickest', rating:'Highest rated', made:'Most made'};
function sorted(arr, key){
  const a = arr.slice(); const t = r => Date.parse(r.createdAt) || 0;
  switch (key) {
    case 'old': return a.sort((x, y) => t(x) - t(y));
    case 'az': return a.sort((x, y) => (x.title || '').localeCompare(y.title || ''));
    case 'quick': return a.sort((x, y) => (x.time || 1e9) - (y.time || 1e9));
    case 'rating': return a.sort((x, y) => (y.rating || 0) - (x.rating || 0) || t(y) - t(x));
    case 'made': return a.sort((x, y) => (y.madeCount || 0) - (x.madeCount || 0) || t(y) - t(x));
    default: return a.sort((x, y) => t(y) - t(x));
  }
}
function hay(r){
  return [r.title, r.source, r.cuisine || guessCuisine(r), r.notes, plat(r).name].concat(r.tags || [], r.meal || [], r.ingredients || [], (r.collections || []).map(id => (Store.cols.get(id) || {}).name)).filter(Boolean).join(' \n ').toLowerCase();
}
function filterList(){
  const toks = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  return list().filter(r => {
    if (S.kind === 'video' && !isVideo(r)) return false;
    if (S.kind === 'web' && r.platform !== 'web') return false;
    if (S.time && !(r.time && r.time <= S.time)) return false;
    if (S.status === 'try' && r.madeCount) return false;
    if (S.status === 'made' && !r.madeCount) return false;
    if (S.status === 'fav' && !r.fav) return false;
    if (S.meals.length && !S.meals.some(m => (r.meal || []).indexOf(m) >= 0)) return false;
    if (S.plats.length && S.plats.indexOf(r.platform || 'web') < 0) return false;
    if (S.cuisine && !inCuisine(r, S.cuisine)) return false;
    if (toks.length) { const h = hay(r); if (!toks.every(x => h.indexOf(x) >= 0)) return false; }
    return true;
  });
}
const activeCount = () => (S.kind ? 1 : 0) + (S.time ? 1 : 0) + (S.status ? 1 : 0) + (S.cuisine ? 1 : 0) + S.meals.length + S.plats.length;
function fOn(k, v){ if (k === 'meal') return S.meals.indexOf(v) >= 0; if (k === 'plat') return S.plats.indexOf(v) >= 0; if (k === 'time') return S.time === +v; return S[k] === v; }
function toggleF(k, v){
  if (k === 'meal' || k === 'plat') { const arr = k === 'meal' ? S.meals : S.plats; const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); return; }
  if (k === 'sort') { S.sort = v; return; }
  if (k === 'time') { v = +v; S.time = S.time === v ? 0 : v; return; }
  S[k] = S[k] === v ? '' : v;
}

/* ---------- cuisines ---------- */
// tiles on Home, in this order; [first color, second color, drawing]
const CUISINE_TILES = [
  ['Mexican', '#F2653C', '#B5262E', 'taco'], ['Asian', '#F5A63B', '#C0461F', 'noodles'], ['Italian', '#6CBF5A', '#2C7A3E', 'pizza'],
  ['Chinese', '#E8503A', '#8E1B1B', 'noodles'], ['Japanese', '#F27A8C', '#9C2A4E', 'sushi'], ['Thai', '#7ACB6A', '#2E8757', 'bowl'],
  ['Korean', '#EF6A4A', '#9E2A22', 'bowl'], ['Vietnamese', '#58C4B4', '#1E7A74', 'noodles'], ['Indian', '#F7B733', '#C9621A', 'bowl'],
  ['Greek', '#5FA8E8', '#2B5BA8', 'leaf'], ['Mediterranean', '#4FB8C9', '#23707E', 'leaf'], ['Middle Eastern', '#E0A650', '#9A5A1E', 'cookie'],
  ['American', '#E85A4F', '#2E4A8C', 'sandwich'], ['Southern', '#F0B35A', '#A8581E', 'egg'], ['Cajun', '#E8743B', '#8A2E14', 'bowl'],
  ['BBQ', '#8A4B2E', '#3E1E12', 'flame'], ['Caribbean', '#FFC24D', '#2E9E6B', 'leaf'], ['French', '#8FA8E8', '#3E4E9E', 'cake'],
  ['Spanish', '#F7C04A', '#C43A1E', 'bowl']
];
// a tile that gathers several cuisines
const CUISINE_GROUPS = {
  'Asian': ['asian', 'chinese', 'japanese', 'thai', 'korean', 'vietnamese', 'filipino', 'indian', 'indonesian', 'malaysian', 'taiwanese', 'cantonese', 'szechuan', 'sichuan'],
  'Mediterranean': ['mediterranean', 'greek', 'middle eastern', 'lebanese', 'turkish', 'moroccan'],
  'Southern': ['southern', 'soul food'],
  'BBQ': ['bbq', 'barbecue', 'barbeque']
};
// best guess from the recipe's name and tags when it doesn't say its cuisine
const CUISINE_GUESS = [
  ['Southern', /\bchicken (and|&|n'?) dumplings\b/],
  ['Mexican', /\b(tacos?|birria|enchiladas?|quesadillas?|burritos?|fajitas?|tamales?|pozole|carnitas|guacamole|salsa|tres leches|horchata|elote|chilaquiles|tostadas?|mole|al pastor|carne asada|menudo|sopes?|tex[- ]mex|mexican|churros?|tortillas?|fideo|arroz con pollo)\b/],
  ['Thai', /\b(pad thai|thai|tom yum|tom kha|green curry|red curry|massaman|larb|pad see ew|panang)\b/],
  ['Korean', /\b(bulgogi|kimchi|bibimbap|gochujang|japchae|korean|tteokbokki)\b/],
  ['Vietnamese', /\b(pho|banh mi|vietnamese|bun cha)\b/],
  ['Japanese', /\b(ramen|sushi|teriyaki|katsu|tempura|miso|udon|onigiri|yakitori|gyoza|donburi|japanese|matcha)\b/],
  ['Indian', /\b(tikka|masala|biryani|naan|dal|daal|samosas?|paneer|korma|vindaloo|tandoori|indian|chana)\b/],
  ['Chinese', /\b(fried rice|lo mein|chow mein|kung pao|orange chicken|dumplings?|wontons?|mapo|bao|char siu|egg rolls?|sesame chicken|general tso|sweet and sour|chinese|beef and broccoli)\b/],
  ['Greek', /\b(gyros?|tzatziki|souvlaki|spanakopita|moussaka|greek)\b/],
  ['Middle Eastern', /\b(hummus|falafel|shawarma|kebabs?|kabobs?|tabbouleh|baba ganoush|shakshuka)\b/],
  ['Cajun', /\b(gumbo|jambalaya|etouffee|étouffée|cajun|creole|po'? ?boy)\b/],
  ['Italian', /\b(pasta|spaghetti|lasagna|risotto|carbonara|alfredo|pizza|gnocchi|marinara|bolognese|tiramisu|focaccia|bruschetta|pesto|ziti|fettuccine|penne|italian|parmigiana|cacio e pepe)\b/],
  ['Southern', /\b(biscuits|grits|collard|fried chicken|cornbread|chicken and dumplings|hush ?puppies|shrimp and grits)\b/],
  ['BBQ', /\b(brisket|pulled pork|ribs|bbq|barbecue|smoked)\b/],
  ['Caribbean', /\b(jerk|plantains?|oxtail|jamaican|cuban|puerto rican|caribbean)\b/],
  ['French', /\b(croissants?|crepes?|crêpes?|ratatouille|coq au vin|quiche|french toast|french onion|souffle|soufflé)\b/],
  ['Spanish', /\b(paella|tapas|gazpacho|spanish)\b/],
  ['American', /\b(burgers?|mac and cheese|meatloaf|wings|hot dogs?|sloppy joes?|pot roast|pancakes|american)\b/]
];
function guessCuisine(r){
  const text = [r.title, (r.tags || []).join(' ')].join(' ').toLowerCase();
  for (const [name, re] of CUISINE_GUESS) if (re.test(text)) return name;
  return '';
}
const cuisineOf = r => (r.cuisine || guessCuisine(r) || '').toLowerCase();
function inCuisine(r, name){
  const c = cuisineOf(r); if (!c) return false;
  const want = CUISINE_GROUPS[name] || [name.toLowerCase()];
  return want.some(w => c.indexOf(w) >= 0);
}
function cuisineRowHTML(all){
  const known = CUISINE_TILES.map(t => t[0].toLowerCase());
  const extra = [];
  all.forEach(r => { const c = (r.cuisine || '').trim(); if (c && known.indexOf(c.toLowerCase()) < 0 && !CUISINE_TILES.some(t => CUISINE_GROUPS[t[0]] && CUISINE_GROUPS[t[0]].some(w => c.toLowerCase().indexOf(w) >= 0)) && extra.indexOf(c) < 0) extra.push(c); });
  const tiles = CUISINE_TILES.concat(extra.map(c => [c, '#9575B8', '#3E2A5B', 'bowl'])).map(t => {
    const items = all.filter(r => inCuisine(r, t[0]));
    return {t:t, items:items};
  });
  const withRecipes = tiles.filter(x => x.items.length), empty = tiles.filter(x => !x.items.length);
  return '<div class="row scroll-x" data-sx="cuis">' + withRecipes.concat(empty).map(x => {
    const pic = x.items.find(r => photoSrc(r));
    return '<button class="cuis' + (x.items.length ? '' : ' none') + '" data-hf="cuisine:' + esc(x.t[0]) + '" aria-label="' + esc(x.t[0]) + ', ' + plural(x.items.length, 'Yum') + '">'
      + artHTML({a:x.t[1], b:x.t[2], g:x.t[3]}) + (pic ? imgHTML(pic) : '')
      + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(x.t[0]) + '</b><small>' + (x.items.length ? plural(x.items.length, 'Yum') : 'Nothing yet') + '</small></span></button>';
  }).join('') + '</div>';
}

/* ---------- smart collections ---------- */
const SMART = {
  _all:{name:'All Yums', ic:'yums', tone:'chili'},
  _fav:{name:'Favorites', ic:'heartf', tone:'berry'},
  _try:{name:'Want to try', ic:'clock', tone:'saffron'},
  _made:{name:'Made it', ic:'pot', tone:'basil'},
  _top:{name:'Top rated', ic:'star', tone:'plum'},
  _quick:{name:'30 min or less', ic:'bolt', tone:'sky'}
};
// ids: smart ones (_fav), your categories (cat:main, cat:_none), cuisines (cui:Mexican), or your own collections
function colItems(id){
  const all = list();
  if (id === '_all') return all;
  if (id === '_fav') return all.filter(r => r.fav);
  if (id === '_try') return all.filter(r => !r.madeCount);
  if (id === '_made') return all.filter(r => r.madeCount > 0);
  if (id === '_top') return all.filter(r => (r.rating || 0) >= 4);
  if (id === '_quick') return all.filter(r => r.time && r.time <= 30);
  if (id === 'cat:_none') return all.filter(r => !catsOf(r).length);
  if (id.indexOf('cat:') === 0) return all.filter(r => catsOf(r).indexOf(id.slice(4)) >= 0);
  if (id.indexOf('cui:') === 0) return all.filter(r => inCuisine(r, id.slice(4)));
  return all.filter(r => (r.collections || []).indexOf(id) >= 0);
}
// what to call a collection, and whether it fills itself
function colInfo(id){
  if (SMART[id]) return {name:SMART[id].name, auto:true};
  if (id === 'cat:_none') return {name:'Not sorted yet', auto:true, kind:'cat'};
  if (id.indexOf('cat:') === 0) return catBy(id.slice(4)) ? {name:catLabel(id.slice(4)), auto:true, kind:'cat', key:id.slice(4)} : null;
  if (id.indexOf('cui:') === 0) return {name:id.slice(4), auto:true, kind:'cui'};
  const c = Store.cols.get(id); return c ? {name:c.name, auto:false} : null;
}

/* ---------- building blocks ---------- */
function artFor(r){ return ART[(r.meal || [])[0]] || ART._; }
function artHTML(a){ return '<span class="art" style="--a:' + a.a + ';--b:' + a.b + '"><svg viewBox="0 0 64 64" aria-hidden="true">' + G[a.g] + '</svg></span>'; }
function photoSrc(r){
  if (r.photoKey) { const u = PHOTO_URLS.get(r.photoKey); if (u) return u; loadPhoto(r.photoKey); }
  if (r.photoId) return '/_blob/' + r.photoId;
  if (r.photoData) return r.photoData;
  if (r.photoUrl) return r.photoUrl;
  if (r.platform === 'youtube') { const d = detect(r.url); if (d && d.ytId) return 'https://i.ytimg.com/vi/' + d.ytId + '/hqdefault.jpg'; }
  return null;
}
// 3.2: with no photo of its own, a picture from the food collection (69b), and after that the drawing. big: the recipe page
function imgHTML(r, big){ const s = photoSrc(r), f = s ? (r.photoKey || r.photoRef ? '' : stockUrl(stockKey(r), big)) : stockSrc(r, big); return s || f ? '<img data-ph' + (s ? (f ? ' data-fb="' + esc(f) + '"' : '') : ' data-stock') + ' src="' + esc(s || f) + '" alt="" loading="lazy" decoding="async">' + (big && !s ? STOCKB : '') : ''; }
const STOCKB = '<span class="stockb">Stock photo</span>';
function media(r, cls){
  return '<div class="media' + (cls ? ' ' + cls : '') + '">' + artHTML(artFor(r)) + imgHTML(r, cls === 'hero-media')
    + (isVideo(r) ? '<span class="vbadge">' + icon('play') + esc(plat(r).name) + '</span>' : '')
    + (r.sample ? '<span class="ex">Example</span>' : '') + '</div>';
}
function srcLabel(r){
  if (r.platform === 'none') return (r.shot && r.shot.creator) || 'My recipe';
  if (r.platform === 'web') return r.source || hostOf(r.url);
  return (r.source && r.source.charAt(0) === '@') ? r.source : plat(r).name;
}
function card(r, big){
  const meta = [srcLabel(r), r.time ? fmtTime(r.time) : ''].filter(Boolean).join(' · ');
  return '<article class="card' + (big ? ' big' : '') + '" data-open="' + esc(r.id) + '" tabindex="0" role="link" aria-label="' + esc(r.title || 'Untitled') + '">'
    + media(r)
    + '<button class="heart' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.id) + '" aria-pressed="' + (!!r.fav) + '" aria-label="' + (r.fav ? 'Remove from Favorites' : 'Add to Favorites') + '">' + icon(r.fav ? 'heartf' : 'heart') + '</button>'
    + '<div class="card-body"><h3>' + esc(r.title || 'Untitled') + '</h3><p class="meta">' + esc(meta) + '</p></div></article>';
}
function cellHTML(r){ return '<span class="cell">' + artHTML(artFor(r)) + imgHTML(r) + '</span>'; }
function mosaic(items, extra){
  const pics = items.slice(0, 4); const cls = extra ? ' ' + extra : '';
  if (!pics.length) return '<span class="mosaic none' + cls + '">' + icon('folder') + '</span>';
  if (pics.length === 1) return '<span class="mosaic one' + cls + '">' + cellHTML(pics[0]) + '</span>';
  return '<span class="mosaic' + cls + '">' + [0, 1, 2, 3].map(i => pics[i] ? cellHTML(pics[i]) : '<span class="cell"></span>').join('') + '</span>';
}
function colTile(c){
  const items = sorted(colItems(c.id), 'new');
  return '<button class="coltile" data-col="' + esc(c.id) + '">' + mosaic(items) + '<span class="ct-name">' + esc(c.name) + '</span><span class="ct-n">' + plural(items.length, 'Yum') + '</span></button>';
}
const newColTile = () => '<button class="coltile" data-act="newcol"><span class="mosaic none dashed">' + icon('plus') + '</span><span class="ct-name">New collection</span><span class="ct-n">Group your Yums your way</span></button>';
function sec(title, body, link){
  let a = '';
  if (link) { const attr = link.col ? 'data-col="' + link.col + '"' : link.tab ? 'data-tab="' + link.tab + '"' : link.go ? 'data-go="' + link.go + '"' : 'data-hf="' + link.hf + '"'; a = '<button class="link" ' + attr + '>See all</button>'; }
  return '<section class="sec"><div class="sec-h"><h2>' + title + '</h2>' + a + '</div>' + body + '</section>';
}
const rowHTML = (items, big, key) => '<div class="row scroll-x" data-sx="' + key + '">' + items.map(r => card(r, big)).join('') + '</div>';
const backBar = (inner) => '<header class="topbar"><div class="wrap pagehead"><button class="iconbtn" data-act="back" aria-label="Back">' + icon('back') + '</button>' + (inner || '') + '</div></header>';
// a yield in the recipe's own words: "Serves 6 to 8" stays that, "24 cookies" and "Yield: 24" get "Makes"
const yieldSays = y => { const t = String(y || '').trim(); return !t || /^\d+$/.test(t) || /^(?:serves?|servings?|feeds|para)\s*:?\s*\d+$/i.test(t) ? '' /* the servings line already says it */ : /^(?:serves?|servings?|feeds|para|enough)\b/i.test(t) ? t.replace(/^([A-Z])([A-Z]+)\b/, (m, a, b) => a + b.toLowerCase()) : 'Makes ' + t.replace(/^(?:makes|yields?)\s*:?\s*/i, ''); };
