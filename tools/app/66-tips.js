/* ---------- technique and troubleshooting tips on steps (Batch 3, B3.7) ---------- */
// Cards from lib/techniques.js (YTech), matched to steps by words in the step or cookware the step uses, never the
// recipe's title; at most 2 on a step. Decision 3: only cards whose sources ChatGPT confirmed against the live official
// page (status 'checked') ever show; drafts never do. They're labeled "Technique tip" or "If something goes wrong" and
// kept apart from the recipe's own words. With My kitchen set, cards for equipment you have come first. A card opens in
// a sheet with its steps, cues, common mistakes, safety lines (as written by the source), sources and the day checked.
const TIP_CACHE = new Map(); // recipe id -> {sig, by}
function tipCard(id){ try { return (YTech.CARDS || []).find(c => c.id === id && c.status === 'checked') || null; } catch (e) { return null; } }
function tipsFor(r){
  if (typeof YTech === 'undefined' || !r) return {};
  const sig = JSON.stringify([r.steps || [], r.equipment || [], (Store.settings && Store.settings.gear) || null, (YTech.CARDS || []).map(c => c.status).join()]);
  const hit = TIP_CACHE.get(r.id); if (hit && hit.sig === sig) return hit.by;
  let by = {};
  try { by = YTech.match(r, gearFor(r)) || {}; } catch (e) { by = {}; }
  // equipment you have first
  const mine = typeof gearList === 'function' ? (gearList() || []) : [], own = c => ((c && c.match && c.match.gear) || []).some(g => mine.some(k => (KITCHEN_GEAR[k] || []).indexOf(g) >= 0));
  Object.keys(by).forEach(k => { by[k] = by[k].filter(id => tipCard(id)).sort((a, b) => own(tipCard(b)) - own(tipCard(a))); if (!by[k].length) delete by[k]; });
  TIP_CACHE.set(r.id, {sig: sig, by: by});
  return by;
}
const tipLabel = c => c.kind === 'trouble' ? 'If something goes wrong' : 'Technique tip';
function tipChip(c, cls){ return '<button class="tipchip ' + (c.kind === 'trouble' ? 'warn' : 'ok') + (cls ? ' ' + cls : '') + '" data-act="tipopen" data-tip="' + esc(c.id) + '">' + icon(c.kind === 'trouble' ? 'alert' : 'bulb') + '<span>' + tipLabel(c) + ' · ' + esc(c.title) + '</span></button>'; }
// stepIdx: the step's index in r.steps (headings counted, as YTech numbers them); -1 = before the steps
function stepTipsHTML(r, stepIdx, where){
  const by = tipsFor(r), ids = by[String(stepIdx + 1)] || [];
  if (!ids.length) return '';
  return '<div class="tips' + (where === 'cook' ? ' cmtips' : '') + '">' + ids.map(id => tipChip(tipCard(id))).join('') + '</div>';
}
function prepTipHTML(item){ const c = item && item.card && tipCard(item.card); return c ? tipChip(c, 'sm') : ''; }
function tipSheet(id){
  const c = tipCard(id); if (!c) return;
  const L = (t, a, ord) => a && a.length ? '<p class="lbl2 tipl">' + t + '</p><' + (ord ? 'ol' : 'ul') + ' class="tiplist">' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</' + (ord ? 'ol' : 'ul') + '>' : '';
  const day = c.reviewed ? new Date(c.reviewed + 'T12:00:00').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : '';
  openSheet(sheetHead(tipLabel(c)) + '<div class="sh-body tipbody"><h3 class="tipt">' + esc(c.title) + '</h3>'
    + L('What to do', c.steps, true) + L('How to tell', c.cues) + L('Common mistakes', c.mistakes)
    + (c.safety && c.safety.length ? '<div class="tipsafe">' + icon('alert') + '<div><b>Food safety</b>' + c.safety.map(x => '<p>' + esc(x) + '</p>').join('') + '</div></div>' : '')
    + '<div class="tipsrc"><b>Sources</b>' + (c.sources || []).map(s => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.org + ': ' + s.title) + '</a>').join('')
    + '<p>Written ahead of time in plain words, not made up by AI' + (day ? ', and checked against these pages on ' + esc(day) : '') + '.</p></div></div>'
    + '<div class="sh-foot"><button class="btn primary wide" data-act="closesheet">Got it</button></div>', {full: true, label: tipLabel(c)});
}
Object.assign(B3_ACTS, { tipopen: t => tipSheet(t.dataset.tip) });
