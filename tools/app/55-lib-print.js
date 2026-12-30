/* ---- print: one recipe on paper ---- */
// One recipe on paper (Batch 2 of the Design A+ plan): plain functions with no screen and no network, so the app
// (copied in later by tools/sync_caption.py) and the tests use the same code. Goals: looks like a cookbook page,
// one page for a typical recipe, little ink (black text, thin rules, a small photo or none), easy to read at arm's
// length in a kitchen, nothing cut off between pages.
//
//   YPrint.markup(recipe, opts)  -> '<article id="yprint">…</article>'  (the app puts it in the page and calls print())
//   YPrint.css(opts)             -> the stylesheet: hidden on screen, shown alone when printing
//   YPrint.doc(recipe, opts)     -> a whole HTML page (tests and sample PDFs)
//   YPrint.layout(recipe, opts)  -> 'side' (ingredients beside the steps) or 'stack' (long lists: across, steps below)
//
// opts: source       what the recipe page shows as the source ("Delish", "@mamawgailcooks on TikTok")
//       photo        an image address (data:, blob: or https:) or '' for none; photoSize 'small' (default) or 'none'
//       scale        1 = as written. Batch 3 passes another number with amount(line, scale) (lib/qty.js), which
//                    returns the line with its amounts scaled; this file never changes amounts itself
//       servings     servings to show when scaled (the original is shown beside it)
//       units        true: amount() also changes units (the Units switch), so it's used even at scale 1
//       stepText     a function for each step's text (amounts at the servings and units chosen, unsure ones marked
//                    "(as written)", temperatures in the chosen system); none: as written
//       temps        [{name, temp}] safe temperatures from lib/kitchen.js (USDA / FoodSafety.gov), shown as written
//       gear         ['Large skillet', '9x13 pan'] from the What you'll need list
//       myNotes      true (default): Dave's own notes are printed; false leaves them out
//       boxes        true (default): a box to check off beside each ingredient; false: none
//       paper        css() only: 'letter' or 'a4' sets the page size the print screen starts with (none: the phone's)
//       size         'standard' (default), 'compact' (smaller type and spacing, narrower margins: fewer pages) or
//                    'large' (large print: 14 pt text, one column of steps, bigger boxes). The app's "Automatic" picks
//                    standard or compact by measuring (fewer pages); this file never guesses. Pass it to css() too.
//       nutrition    true: the recipe's nutrition per serving (as listed by the recipe); default false
//       title        css() only: the recipe's name, printed small at the top of page 2 and on ("… (continued)"), so a
//                    loose second page still says what it belongs to (CSS page margin boxes, Chrome 131+; older ones skip it)
//       printedAt    a Date for the footer (tests pass a fixed one)
//       screen       true: also show it on screen (sample pages, tests)
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // text inside a CSS string: quotes and backslashes escaped, < written as \3c so it can't end a <style>, one line, kept short
  const cssStr = s => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); if (s.length > 70) s = s.slice(0, 68).replace(/\s+\S*$/, '') + '…'; return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3c '); };
  const isHead = s => /^##\s/.test(s || '');
  const headText = s => String(s).replace(/^##\s+/, '');
  const list = v => (Array.isArray(v) ? v : (typeof v === 'string' && v.trim() ? v.split('\n') : [])).map(x => String(x == null ? '' : x).trim()).filter(Boolean);
  const count = a => a.filter(x => !isHead(x)).length;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function minutes(m) {
    m = Math.round(+m);
    if (!m || m < 0) return '';
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return r ? h + ' hr ' + r + ' min' : h + (h === 1 ? ' hr' : ' hrs');
  }
  // "www.delish.com/cooking/recipe-ideas/a123/chicken/" -> "delish.com/cooking/recipe-ideas/a123/chicken"
  function shortUrl(u, max) {
    max = max || 64;
    let s = String(u || '').trim();
    if (!/^https?:\/\//i.test(s)) return '';
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }
  function dateText(d) {
    d = d instanceof Date && !isNaN(d) ? d : new Date();
    return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  // ingredients beside the steps fit a typical recipe on one page; a long list goes across the page in two
  // columns with the steps under it, so it doesn't run down a narrow column onto a second page
  function layout(r, size) {
    const ing = list(r && r.ingredients);
    const lines = ing.length, longest = ing.reduce((m, x) => Math.max(m, x.length), 0);
    if (size === 'large') return 'stack';
    if (size === 'compact') return lines > 24 || (lines > 16 && longest > 70) ? 'stack' : 'side';
    return lines > 18 || (lines > 12 && longest > 70) ? 'stack' : 'side';
  }
  const SIZES = ['standard', 'compact', 'large'];
  const sizeOf = o => SIZES.indexOf(o && o.size) >= 0 ? o.size : 'standard';

  function meta(r, o) {
    const out = [];
    const total = minutes(r.time || r.totalTime);
    if (total) out.push(['Total', total]);
    const prep = minutes(r.prepTime), cook = minutes(r.cookTime);
    if (prep) out.push(['Prep', prep]);
    if (cook) out.push(['Cook', cook]);
    const scaled = o.scale && o.scale !== 1;
    if (scaled && o.servings) out.push(['Serves', o.servings + (r.servings ? ' (recipe: ' + r.servings + ')' : '')]);
    else if (r.servings) out.push(['Serves', String(r.servings)]);
    if (r.yieldText && !/^\d+$/.test(String(r.yieldText))) { const y = String(r.yieldText), m = y.match(/^(?:serves|servings?|feeds)\b\s*:?\s*(.+)$/i); if (!m) out.push(['Makes', y.replace(/^(makes|yields?)\s*:?\s*/i, '')]); else if (!scaled) { const at = out.findIndex(x => x[0] === 'Serves'); if (at < 0) out.push(['Serves', m[1]]); else out[at][1] = m[1]; } }
    if (r.cuisine) out.push(['Cuisine', String(r.cuisine)]);
    return out;
  }

  function ingHTML(ing, o) {
    const amt = typeof o.amount === 'function' && ((o.scale && o.scale !== 1) || o.units) ? x => o.amount(x, o.scale || 1) : x => x;
    let h = '', open = false;
    const close = () => { if (open) { h += '</ul>'; open = false; } };
    ing.forEach(x => {
      if (isHead(x)) { close(); h += '<h4 class="yp-sub">' + esc(headText(x)) + '</h4>'; return; }
      if (!open) { h += '<ul class="yp-ing">'; open = true; }
      h += '<li>' + esc(amt(x)) + '</li>';
    });
    close();
    return h;
  }

  function stepsHTML(steps, o) {
    const txt = o && typeof o.stepText === 'function' ? x => o.stepText(x) : x => x;
    let h = '', n = 0, open = false;
    const close = () => { if (open) { h += '</ol>'; open = false; } };
    steps.forEach(x => {
      if (isHead(x)) { close(); h += '<h4 class="yp-sub">' + esc(headText(x)) + '</h4>'; return; }
      if (!open) { h += '<ol class="yp-steps" start="' + (n + 1) + '">'; open = true; }
      n++;
      h += '<li><span class="yp-n">' + n + '</span><p>' + esc(txt(x)) + '</p></li>';
    });
    close();
    return h;
  }

  function markup(r, o) {
    r = r || {}; o = o || {};
    const ing = list(r.ingredients), steps = list(r.steps), tips = list(r.srcNotes), gear = list(o.gear || r.equipment);
    const notes = o.myNotes === false ? '' : String(r.notes || '').trim();
    const nut = o.nutrition && Array.isArray(r.nutrition) ? r.nutrition.filter(x => x && x.label && x.value) : [];
    const temps = (o.temps || []).filter(t => t && t.name && t.temp);
    const photo = o.photoSize === 'none' ? '' : String(o.photo || '');
    const size = sizeOf(o), lay = layout(r, size);
    // large print: one column of ingredients when the lines are long
    const oneCol = size === 'large' && ing.some(x => x.length > 42);
    const url = shortUrl(r.url);
    const source = String(o.source || r.source || r.siteName || '').trim();
    const scaled = o.scale && o.scale !== 1;
    let h = '<article id="yprint" class="yp yp-' + lay + ' yp-' + size + (oneCol ? ' yp-onecol' : '') + (photo ? ' yp-hasphoto' : '') + (o.boxes === false ? ' yp-nobox' : '') + '" lang="en">';
    h += '<header class="yp-head">';
    if (photo) h += '<img class="yp-photo" src="' + esc(photo) + '" alt="">';
    h += '<div class="yp-titles"><h1>' + esc(r.title || 'Untitled recipe') + '</h1>';
    const by = [source, r.author && !source.includes(String(r.author)) ? 'By ' + String(r.author).replace(/^by\s+/i, '') : ''].filter(Boolean);
    if (by.length) h += '<p class="yp-src">' + esc(by.join(' · ')) + '</p>';
    if (r.description) h += '<p class="yp-desc">' + esc(String(r.description).slice(0, 300)) + '</p>';
    h += '</div></header>';
    const m = meta(r, o);
    if (m.length) h += '<dl class="yp-meta">' + m.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>';
    if (scaled) h += '<p class="yp-scaled">Amounts scaled ×' + esc(+(+o.scale).toFixed(2)) + '. Cook times, pan sizes and pressure-cooker times are as written; check them for the new amount.</p>';
    h += '<div class="yp-body">';
    h += '<section class="yp-col-ing"><h2>Ingredients <span>' + count(ing) + '</span></h2>' + (ing.length ? ingHTML(ing, o) : '<p class="yp-none">No ingredients saved.</p>') + '</section>';
    h += '<section class="yp-col-steps"><h2>Directions</h2>' + (steps.length ? stepsHTML(steps, o) : '<p class="yp-none">No written steps saved' + (url ? ': see the original at ' + esc(url) : '') + '.</p>') + '</section>';
    h += '</div>';
    const extra = [];
    if (tips.length) extra.push('<section class="yp-box"><h3>Notes &amp; tips</h3><ul>' + tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></section>');
    if (notes) extra.push('<section class="yp-box yp-mine"><h3>My notes</h3><p>' + esc(notes).replace(/\n/g, '<br>') + '</p></section>');
    if (gear.length) extra.push('<section class="yp-box"><h3>You\'ll need</h3><p>' + gear.map(esc).join(' · ') + '</p></section>');
    if (temps.length) extra.push('<section class="yp-box yp-safe"><h3>Safe temperatures</h3><p>' + temps.map(t => esc(t.name) + ' ' + esc(t.temp)).join(' · ') + '</p><p class="yp-fine">USDA / FoodSafety.gov, measured with a food thermometer.</p></section>');
    if (nut.length) extra.push('<section class="yp-box"><h3>Nutrition per serving</h3><p>' + nut.map(x => esc(x.label) + ' ' + esc(x.value)).join(' · ') + '</p><p class="yp-fine">As listed by the recipe.</p></section>');
    if (extra.length) h += '<div class="yp-extra">' + extra.join('') + '</div>';
    h += '<footer class="yp-foot"><span>' + (url ? esc(url) : esc(source || 'My recipe')) + '</span><span>YumYum · printed ' + esc(dateText(o.printedAt)) + '</span></footer>';
    h += '</article>';
    return h;
  }

  // Sizes are in points so they print the same on Letter and A4. The page margin is set here; the phone's print
  // screen picks the paper. Fonts: the app's heading font when it's loaded, else the phone's own.
  function css(o) {
    o = o || {};
    const show = o.screen ? '#yprint{display:block}' : '#yprint{display:none}';
    return show + `
@page{${o.paper === 'a4' ? 'size:A4;' : o.paper === 'letter' ? 'size:letter;' : ''}margin:${sizeOf(o) === 'compact' ? '9mm 10mm 10mm' : '12mm 12mm 13mm'}}
${o.title ? '@page{@top-left{content:"' + cssStr(o.title) + ' (continued)";font:600 8.5pt/1.2 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#555;vertical-align:bottom;padding-bottom:2.5mm}}@page:first{@top-left{content:none}}' : ''}
@media print{
  html,body{background:#fff!important}
  body>*:not(#yprint){display:none!important}
  #yprint{display:block!important}
}
#yprint{color:#111;background:#fff;font:10.5pt/1.38 Roboto,"Segoe UI",Arial,Helvetica,sans-serif;max-width:7.6in;margin:0 auto;
  -webkit-print-color-adjust:economy;print-color-adjust:economy}
#yprint *{box-sizing:border-box}
#yprint h1,#yprint h2,#yprint h3,#yprint h4{font-family:"Bricolage Grotesque",Roboto,"Segoe UI",Arial,sans-serif;margin:0;color:#111}
.yp-head{display:flex;gap:12pt;align-items:flex-start;border-bottom:1.5pt solid #E0431F;padding-bottom:7pt;break-after:avoid}
.yp-titles{flex:1;min-width:0}
.yp h1{font-size:20pt;line-height:1.12;font-weight:800;letter-spacing:-.01em}
.yp-src{margin:3pt 0 0;color:#444;font-size:9.5pt}
.yp-desc{margin:4pt 0 0;color:#333;font-size:9.5pt;font-style:italic}
.yp-photo{width:1.25in;height:1.25in;object-fit:cover;border-radius:4pt;flex:none;order:2}
.yp-meta{display:flex;flex-wrap:wrap;gap:3pt 16pt;margin:6pt 0 0;padding:0 0 6pt;border-bottom:.5pt solid #bbb}
.yp-meta div{display:flex;gap:4pt;align-items:baseline}
.yp-meta dt{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#555;font-weight:700}
.yp-meta dd{margin:0;font-size:10pt;font-weight:600}
.yp-scaled{margin:5pt 0 0;font-size:8.5pt;color:#333;border-left:2pt solid #E0431F;padding-left:6pt}
.yp-body{margin-top:9pt}
.yp-side .yp-body{display:grid;grid-template-columns:34% 1fr;gap:0 18pt}
.yp-stack .yp-col-ing ul{columns:2;column-gap:18pt}
.yp-stack .yp-col-steps{margin-top:10pt}
.yp h2{font-size:12pt;font-weight:800;margin:0 0 5pt;break-after:avoid}
.yp h2 span{font:600 8.5pt Roboto,Arial,sans-serif;color:#666;margin-left:3pt}
.yp-sub{font-size:9pt;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#333;margin:7pt 0 3pt!important;break-after:avoid}
.yp-ing{list-style:none;margin:0;padding:0}
.yp-ing li{position:relative;padding:1.5pt 0 1.5pt 13pt;break-inside:avoid;font-size:10pt;line-height:1.3}
.yp-ing li::before{content:"";position:absolute;left:0;top:4.5pt;width:6.5pt;height:6.5pt;border:.75pt solid #555;border-radius:1.5pt}
.yp-nobox .yp-ing li{padding-left:0}
.yp-nobox .yp-ing li::before{display:none}
.yp-steps{list-style:none;margin:0;padding:0}
.yp-steps li{display:flex;gap:7pt;margin:0 0 6pt;break-inside:avoid}
.yp-n{flex:none;width:15pt;height:15pt;border-radius:50%;border:1pt solid #111;font:700 8.5pt/13pt Roboto,Arial,sans-serif;text-align:center}
.yp-steps p{margin:0;flex:1;orphans:2;widows:2}
.yp-none{color:#555;font-style:italic;margin:0}
.yp-extra{margin-top:10pt;display:grid;grid-template-columns:1fr 1fr;gap:6pt 14pt;border-top:.5pt solid #bbb;padding-top:7pt}
.yp-box{break-inside:avoid}
.yp-box h3{font-size:9.5pt;font-weight:800;margin:0 0 2pt}
.yp-box p,.yp-box ul{margin:0;font-size:9pt;line-height:1.32}
.yp-box ul{padding-left:12pt}
.yp-mine{grid-column:1/-1}
.yp-fine{color:#555;font-size:7.5pt!important;margin-top:1pt!important}
.yp-foot{display:flex;justify-content:space-between;gap:12pt;margin-top:10pt;padding-top:4pt;border-top:.5pt solid #bbb;color:#555;font-size:7.5pt;overflow-wrap:anywhere}
/* compact: smaller type and spacing, the photo smaller, the extras in three columns. Safe temperatures keep their size. */
#yprint.yp-compact{font-size:9.5pt;line-height:1.3;max-width:7.8in}
.yp-compact h1{font-size:16pt}
.yp-compact .yp-head{padding-bottom:5pt;gap:10pt}
.yp-compact .yp-photo{width:.85in;height:.85in}
.yp-compact .yp-desc{display:none}
.yp-compact .yp-meta{margin-top:4pt;padding-bottom:4pt}
.yp-compact .yp-body{margin-top:6pt}
.yp-compact.yp-side .yp-body{grid-template-columns:33% 1fr;gap:0 14pt}
.yp-compact h2{font-size:11pt;margin-bottom:3pt}
.yp-compact .yp-ing li{font-size:9.25pt;padding-top:1pt;padding-bottom:1pt;line-height:1.25}
.yp-compact .yp-ing li::before{top:3.5pt}
.yp-compact .yp-steps li{margin-bottom:3.5pt;gap:6pt}
.yp-compact .yp-steps p{font-size:9.5pt;line-height:1.3}
.yp-compact .yp-n{width:13pt;height:13pt;font-size:8pt;line-height:11pt}
.yp-compact.yp-stack .yp-col-ing ul{columns:3;column-gap:14pt}
.yp-compact.yp-stack .yp-col-steps{margin-top:7pt}
.yp-compact .yp-extra{grid-template-columns:1fr 1fr 1fr;margin-top:7pt;padding-top:5pt;gap:5pt 12pt}
.yp-compact .yp-box p,.yp-compact .yp-box ul{font-size:8.5pt}
.yp-compact .yp-safe p{font-size:9pt}
.yp-compact .yp-foot{margin-top:6pt}
/* large print: 14 pt text, steps across the page, bigger boxes and numbers, no description */
#yprint.yp-large{font-size:14pt;line-height:1.45}
.yp-large h1{font-size:24pt}
.yp-large .yp-src{font-size:12pt}
.yp-large .yp-desc{display:none}
.yp-large .yp-meta dt{font-size:10pt}
.yp-large .yp-meta dd{font-size:14pt}
.yp-large h2{font-size:17pt;margin-bottom:7pt}
.yp-large h2 span{font-size:12pt}
.yp-large .yp-sub{font-size:12pt}
.yp-large .yp-ing li{font-size:14pt;line-height:1.4;padding:3pt 0 3pt 20pt}
.yp-large .yp-ing li::before{width:11pt;height:11pt;top:6pt;border-width:1.2pt}
.yp-large.yp-onecol .yp-col-ing ul{columns:auto}
.yp-large .yp-col-steps{margin-top:14pt}
.yp-large .yp-steps li{gap:10pt;margin-bottom:10pt}
.yp-large .yp-steps p{font-size:14pt;line-height:1.45}
.yp-large .yp-n{width:22pt;height:22pt;font-size:12pt;line-height:20pt;border-width:1.5pt}
.yp-large .yp-extra{grid-template-columns:1fr;gap:8pt}
.yp-large .yp-box h3{font-size:13pt}
.yp-large .yp-box p,.yp-large .yp-box ul{font-size:12.5pt;line-height:1.4}
.yp-large .yp-safe p{font-size:14pt}
.yp-large .yp-fine{font-size:10pt!important}
.yp-large .yp-foot{font-size:10pt}
`;
  }

  function doc(r, o) {
    o = Object.assign({ screen: true }, o || {});
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc((r && r.title) || 'Recipe') + '</title><style>' + css(Object.assign({ title: r && r.title }, o)) + '</style></head><body>' + markup(r, o) + '</body></html>';
  }

  const YPrint = { markup, css, doc, layout, shortUrl, minutes, SIZES };
  if (typeof module !== 'undefined' && module.exports) module.exports = YPrint;
  else root.YPrint = YPrint;
})(typeof window !== 'undefined' ? window : this);
/* ---- end print ---- */

