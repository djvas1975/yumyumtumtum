/* ---- sync engine (lib/sync.js) ---- */
// YumYum sync engine (Milestone 0.5b, spec v0.4 sections 2.2 and 3). Plain functions, no screen and no network: the app
// (tools/app.html, copied in by tools/sync_caption.py) and the tests (tests/sync-engine.test.js) use the same code.
//
// The shared cloud copy stays readable by the 2.6 app (only fields are added), so a rollback never breaks anything:
// recipes keep updatedAt, madeCount and lastMade; sync.gone keeps 2.6's plain times and sync.keyT its numbers. New:
//   recipe._y = { v, fs, alt, made }   v = this version's stamp, fs = per-field stamps, alt = unresolved losing values,
//                                       made = the "Made it" log { base, ev: { id: {at, dev} }, gone: { id: at } }
//   file: syncv 3, by {dev, ver}, wid (write id), prev, chain (last 8 write ids), mig {at, dev}
//   sync.gonev { 'r:<id>': stamp of the version deleted }, sync.keyH { key: stamp }
// Stamps are hybrid logical clock strings "<13-digit ms>.<4-digit counter>.<device id>": they sort as text, a change
// made after seeing another device's change always sorts later, and the device id breaks exact ties.
(function (root) {
  'use strict';
  const SYNCV = 3, CHAIN = 8, MASS_N = 10, MASS_PCT = 0.2, KEEP_GONE = 2 * 365 * 864e5;
  // fields people edit as text or ordered lists: a change on both devices goes to review (the other value kept in alt)
  const REVIEW = ['title', 'ingredients', 'steps', 'notes', 'srcNotes', 'description', 'servings', 'time', 'totalTime', 'prepTime', 'cookTime', 'url', 'source', 'equipment', 'yieldText'];
  // lists merged as sets (added on either side stays, taken off on either side stays off): never a conflict
  const SETS = ['tags', 'collections', 'meal', 'meals', 'cats', 'hols', 'holsOff', 'notDup']; // holsOff: holidays taken off by hand (Batch 2); notDup: recipes this one isn't a duplicate of (Batch 3)
  // kept apart: bookkeeping, the made-it count, and the photo (one "photo" value: the cloud's photoRef or the local key).
  // picAuto (3.2) names the photo YumYum found by itself. A photo with any other name was picked by the person
  const META = ['id', '_y', 'updatedAt', 'createdAt', 'sample', 'madeCount', 'lastMade', 'photoKey', 'photoRef', 'photoId', 'photoData', 'picAuto'];
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const tms = v => typeof v === 'number' ? v : (Date.parse(v || '') || 0);
  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (isObj(v)) { const o = {}; Object.keys(v).sort().forEach(k => { if (v[k] !== undefined) o[k] = canon(v[k]); }); return o; }
    return v;
  }
  const unset = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length);
  const key = v => unset(v) ? 'null' : JSON.stringify(canon(v));
  const same = (a, b) => key(a) === key(b);
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));

  // ---------- hybrid logical clock ----------
  const pad = (n, w) => { const s = String(Math.max(0, Math.floor(n))); return s.length >= w ? s : '0'.repeat(w - s.length) + s; };
  const hlcStr = (w, c, dev) => pad(w, 13) + '.' + pad(c, 4) + '.' + String(dev || 'x');
  function hlcParse(s) { const m = /^(\d{13})\.(\d{4})\.(.+)$/.exec(String(s || '')); return m ? { w: +m[1], c: +m[2], dev: m[3] } : null; }
  // st = { dev, w, c, off }   (off = this device's clock offset from the server, in ms)
  function hlcNow(st, wall) {
    const now = Math.floor((wall == null ? Date.now() : wall) + (st.off || 0));
    if (now > st.w) { st.w = now; st.c = 0; } else st.c++;
    return hlcStr(st.w, st.c, st.dev);
  }
  function hlcSeen(st, stamp, wall) {
    const p = hlcParse(stamp); if (!p) return;
    const now = Math.floor((wall == null ? Date.now() : wall) + (st.off || 0));
    const w = Math.max(now, st.w, p.w);
    st.c = w === st.w && w === p.w ? Math.max(st.c, p.c) + 1 : w === st.w ? st.c + 1 : w === p.w ? p.c + 1 : 0;
    st.w = w;
  }
  // the server's time on a confirmed save: correct this device's clock only when it's more than 2 minutes off
  function clockFix(st, serverAt, sentAt, gotAt) {
    const srv = tms(serverAt); if (!srv) return false;
    const mid = (sentAt + gotAt) / 2, diff = srv - mid;
    if (Math.abs(diff) > 2 * 60e3) { st.off = Math.round(diff); return true; }
    if (st.off && Math.abs(diff) < 60e3) st.off = 0;
    return false;
  }
  // a record or field written by the 2.6 app has no stamp: its updatedAt is used, never re-stamped
  const legacyStamp = r => hlcStr(tms(r && (r.updatedAt || r.createdAt)), 0, 'legacy');
  // _y.at is the updatedAt this app wrote with its last stamp: a different updatedAt means a copy of the app that doesn't
  // stamp (2.6, e.g. after a rollback) changed the record since, so every field counts as changed at that updatedAt
  const legacyEdited = r => !!(r && r._y && r._y.at && r.updatedAt && r._y.at !== r.updatedAt);
  // _y.b: the record's legacy stamp when this app first stamped it; fields it hasn't stamped since are at least that old
  function stampOf(r, f) {
    if (!r || !r._y || legacyEdited(r)) return legacyStamp(r);
    const y = r._y;
    if (!f) return y.v || legacyStamp(r);
    const a = (y.fs && y.fs[f]) || '', b = y.b || '';
    return (a > b ? a : b) || y.v || legacyStamp(r);
  }

  // ---------- "Made it" ----------
  const madeTotal = m => m.base + Object.keys(m.ev).filter(id => !m.gone[id]).length;
  function madeOf(r) {
    const m = r && r._y && r._y.made;
    if (m && typeof m === 'object') {
      const out = { base: +m.base || 0, ev: Object.assign({}, m.ev || {}), gone: Object.assign({}, m.gone || {}) };
      // the count was changed by a copy of the app that doesn't keep the log (2.6): more = completions it added
      // (counted once, in the baseline); fewer = an undo there, asked about, never applied by itself
      if (r.madeCount != null) { const d = (+r.madeCount || 0) - madeTotal(out); if (d > 0) out.base += d; else if (d < 0) out.low = -d; }
      return out;
    }
    return { base: Math.max(0, +(r && r.madeCount) || 0), ev: {}, gone: {}, legacy: true };
  }
  function madeLast(m, r) {
    let t = tms(r && r.lastMade);
    Object.keys(m.ev).forEach(id => { if (!m.gone[id]) t = Math.max(t, tms(m.ev[id].at)); });
    return t;
  }
  // three-way: events are a union (each completion has its own id, so retries and reloads count once); the 2.6 count is
  // a baseline. A 2.6 device's increase while this device kept a log is added to the baseline; a decrease goes to review.
  // nb (no base only): { lc, rc } = each side changed since this device's last pull
  function mergeMade(b, l, r, nb) {
    const B = b ? madeOf(b) : null, L = madeOf(l), R = madeOf(r);
    const out = { base: 0, ev: Object.assign({}, L.ev, R.ev), gone: Object.assign({}, L.gone, R.gone) };
    let review = null;
    const legacyDelta = (logSide, legacySide) => {
      const from = B ? madeTotal(B) : madeTotal(logSide), d = legacySide.base - from;
      if (d > 0) return logSide.base + d;
      // lower with no base to compare: only a question when the old app changed it since the last pull (an undo there);
      // otherwise that copy is just behind
      if (d < 0 && (B || !nb || (legacySide === L ? nb.lc : nb.rc))) review = { here: madeTotal(logSide), there: legacySide.base };
      return logSide.base;
    };
    if (L.legacy && R.legacy) out.base = Math.max(L.base, R.base);
    else if (L.legacy) out.base = legacyDelta(R, L);
    else if (R.legacy) out.base = legacyDelta(L, R);
    else if (B && !B.legacy) out.base = B.base + (L.base - B.base) + (R.base - B.base);
    else out.base = Math.max(L.base, R.base);
    out.base = Math.max(0, out.base);
    const low = L.low || R.low || 0;
    if (low && !review) review = { here: madeTotal(out), there: Math.max(0, madeTotal(out) - low) };
    return { made: out, review };
  }

  // ---------- one record, three ways ----------
  // B = this device's copy of what the cloud last confirmed (or null), L = here, R = the cloud's.
  // ctx: { hlc, lastPull (2.6's last pull time, for records with no base), who: { here, there } }
  // Returns { rec, reviews: [{field, kept, other, keptStamp, otherStamp}], logs: [text], changed (rec differs from R) }
  function photoVal(r) { return r ? (r.photoKey || r.photoRef || null) : null; }
  const autoPhoto = r => !!(r && r.picAuto && r.picAuto === photoVal(r));
  // the stamp of a photo YumYum found by itself: older than any choice, so a device still on 3.1 prefers the person's too
  const AUTO = hlcStr(0, 0, 'auto');
  // a person changed the photo here. Next to no photo, or to one YumYum found, that change was taking one off: 3.1 and older
  // leave only this stamp, not noPic, and their merge puts an automatic photo beside it
  const photoByHand = r => { const s = r && r._y && r._y.fs && r._y.fs.photo; return !!s && s !== AUTO; };
  function mergeRecord(b, l, r, ctx) {
    ctx = ctx || {};
    const rec = {}, reviews = [], logs = [];
    const fields = new Set(Object.keys(l).concat(Object.keys(r), b ? Object.keys(b) : []).filter(f => META.indexOf(f) < 0));
    const ly = l._y || {}, ry = r._y || {};
    const fs = Object.assign({}, ry.fs || {});
    Object.keys(ly.fs || {}).forEach(f => { if (String(ly.fs[f]) > String(fs[f] || '')) fs[f] = ly.fs[f]; });
    const alt = Object.assign({}, ry.alt || {}, ly.alt || {});
    // review items Dave already answered on either device (the stamp of the value he dismissed or took)
    const altd = Object.assign({}, ry.altd || {});
    Object.keys(ly.altd || {}).forEach(f => { if (String(ly.altd[f]) > String(altd[f] || '')) altd[f] = ly.altd[f]; });
    // the same field on both with different alt entries: the newer losing value is the one still to look at
    Object.keys(ly.alt || {}).forEach(f => { const a = ly.alt[f], b2 = ry.alt && ry.alt[f]; if (a && b2) alt[f] = String(a.s || '') >= String(b2.s || '') ? a : b2; });
    // no base: which side changed since this device's last pull (2.6 left that time)
    let nb = null;
    if (!b) {
      const lp = ctx.lastPull || 0, lc = tms(l.updatedAt) > lp, rc = tms(r.updatedAt) > lp;
      nb = { onlyL: lc && !rc, onlyR: rc && !lc, lc, rc };
    }
    const win = (f, lv, rv) => {
      const ls = stampOf(l, f), rs = stampOf(r, f);
      return ls > rs ? { v: lv, s: ls, o: rv, os: rs, side: 'L' } : { v: rv, s: rs, o: lv, os: ls, side: 'R' };
    };
    for (const f of fields) {
      const lv = l[f], rv = r[f], bv = b ? b[f] : undefined;
      let v;
      if (same(lv, rv)) v = lv;
      else if (SETS.indexOf(f) >= 0 && (Array.isArray(lv) || Array.isArray(rv) || Array.isArray(bv))) {
        const arr = x => Array.isArray(x) ? x : (unset(x) ? [] : [x]);
        const bs = arr(bv).map(key), ls = arr(lv), rs = arr(rv);
        const lk = ls.map(key), rk = rs.map(key);
        const out = [], seen = new Set();
        const add = x => { const k = key(x); if (seen.has(k)) return; seen.add(k); out.push(x); };
        // keep what either side has, unless the other side took it off since the base
        rs.forEach((x, i) => { const k = rk[i]; if (lk.indexOf(k) >= 0 || bs.indexOf(k) < 0) add(x); });
        ls.forEach((x, i) => { const k = lk[i]; if (rk.indexOf(k) >= 0 || bs.indexOf(k) < 0) add(x); });
        v = out;
      } else if (b) {
        if (same(lv, bv)) v = rv;
        else if (same(rv, bv)) v = lv;
        else {
          const w = win(f, lv, rv); v = w.v;
          if (REVIEW.indexOf(f) >= 0) reviews.push({ field: f, kept: w.v, other: w.o, keptStamp: w.s, otherStamp: w.os, from: w.side === 'L' ? 'there' : 'here' });
          else logs.push({ field: f, kept: w.v, other: w.o });
        }
      } else {
        // no base: the side that changed since the last pull wins; changed on both (or can't tell): text to review
        if (nb.onlyL) v = lv;
        else if (nb.onlyR) v = rv;
        else {
          const w = { v: tms(l.updatedAt) > tms(r.updatedAt) ? lv : rv, o: tms(l.updatedAt) > tms(r.updatedAt) ? rv : lv };
          v = w.v;
          if (REVIEW.indexOf(f) >= 0) reviews.push({ field: f, kept: w.v, other: w.o, keptStamp: stampOf(l, f) > stampOf(r, f) ? stampOf(l, f) : stampOf(r, f), otherStamp: '', from: v === lv ? 'there' : 'here', noBase: true });
          else logs.push({ field: f, kept: w.v, other: w.o, noBase: true });
        }
      }
      if (v !== undefined) rec[f] = clone(v);
    }
    // photo: three-way on the photo's name; this device's key is kept when it's the same picture
    const lp = photoVal(l), rp = photoVal(r), bp = b ? photoVal(b) : null;
    const la = autoPhoto(l), ra = autoPhoto(r);
    let photo = lp === rp ? lp : b && lp === bp ? rp : b && rp === bp ? lp
      // changed on both: one picked by the person beats one YumYum found, whichever came later (3.2)
      : lp && rp && la !== ra ? (la ? rp : lp) : la && ra ? (lp < rp ? lp : rp)
      : b ? (stampOf(l, 'photo') > stampOf(r, 'photo') ? lp : rp) : (tms(l.updatedAt) >= tms(r.updatedAt) ? lp : rp);
    // "No photo" (noPic) is the person's answer too: on either side it beats a photo YumYum found. A photo they picked ends it
    let auto = !!photo && ((photo === lp && la) || (photo === rp && ra));
    // (a picked photo that couldn't go in the photo storage is in the recipe itself, as photoData)
    const kept = (!lp && l.photoData) || (auto && !rp && r.photoData) || null;
    if (auto && kept) { photo = null; auto = false; }
    else if (auto && (rec.noPic || l.noPic || r.noPic || photoByHand(l) || photoByHand(r))) { photo = null; auto = false; rec.noPic = true; }
    else if (photo && rec.noPic) delete rec.noPic;
    if (auto) rec.picAuto = photo;
    if (photo) { if (photo === l.photoKey) rec.photoKey = photo; else rec.photoRef = photo; }
    else if (kept) rec.photoData = kept;
    // made it
    const mm = mergeMade(b, l, r, nb);
    const made = mm.made;
    rec.madeCount = madeTotal(made);
    const last = madeLast(made, l.lastMade && tms(l.lastMade) > tms(r.lastMade) ? l : r);
    if (last) rec.lastMade = new Date(last).toISOString();
    if (mm.review) { const ms = [stampOf(l), stampOf(r)].sort().pop(); reviews.push({ field: 'madeCount', kept: rec.madeCount, other: mm.review.there, made: mm.review, keptStamp: ms, otherStamp: ms }); }
    // a repeated conflict on the same field replaces the older alt entry and keeps a count
    reviews.forEach(x => { const prev = alt[x.field]; alt[x.field] = { v: clone(x.other), s: x.otherStamp, n: (prev && prev.n || 0) + 1, at: ctx.now || Date.now() }; });
    // an alt that was answered on either device, or whose losing value is now the kept value, is dropped
    Object.keys(alt).forEach(f => { if (same(alt[f].v, rec[f]) || (altd[f] && String(altd[f]) >= String(alt[f].s || ''))) delete alt[f]; });
    // bookkeeping
    rec.id = l.id || r.id;
    if (l.sample !== undefined || r.sample !== undefined) rec.sample = l.sample !== undefined ? l.sample : r.sample;
    rec.createdAt = [l.createdAt, r.createdAt].filter(Boolean).sort((x, y) => tms(x) - tms(y))[0];
    if (!rec.createdAt) delete rec.createdAt;
    const tookL = tms(l.updatedAt) >= tms(r.updatedAt);
    rec.updatedAt = tookL ? l.updatedAt : r.updatedAt;
    const v = [ly.v, ry.v].filter(Boolean).sort().pop();
    const yb = [ly.b, ry.b].filter(Boolean).sort().pop();
    rec._y = { v: v || undefined, fs, alt, altd, made, b: yb, at: (tookL ? ly : ry).at };
    if (!rec._y.v) delete rec._y.v;
    if (!rec._y.b) delete rec._y.b;
    const kp = [ly.kept, ry.kept].filter(Boolean).sort().pop(); if (kp) rec._y.kept = kp;
    const kd = Math.max(+ly.kd || 0, +ry.kd || 0); if (kd) rec._y.kd = kd; // which delete the Keep answered (its time)
    if (!rec._y.at) delete rec._y.at;
    if (!Object.keys(alt).length) delete rec._y.alt;
    if (!Object.keys(altd).length) delete rec._y.altd;
    const changed = !sameRecord(rec, r);
    // the result is a new version when it differs from both sides: stamp it so every device sorts it after both
    if (changed && !sameRecord(rec, l) && ctx.hlc) {
      rec._y.v = hlcNow(ctx.hlc, ctx.now);
      rec.updatedAt = new Date(Math.max(tms(l.updatedAt), tms(r.updatedAt), ctx.now || Date.now())).toISOString();
      rec._y.at = rec.updatedAt;
      // either side may have been written by a copy that doesn't stamp: keep that as the floor for unstamped fields
      const lb = [legacyEdited(l) || !l._y ? legacyStamp(l) : '', legacyEdited(r) || !r._y ? legacyStamp(r) : '', rec._y.b || ''].sort().pop();
      if (lb) rec._y.b = lb;
    }
    return { rec, reviews, logs, changed };
  }
  // two copies of a record count as the same when everything but local bookkeeping matches
  function strip(r) {
    if (!r) return r;
    const o = Object.assign({}, r);
    const p = photoVal(r); delete o.photoKey; delete o.photoRef; delete o.photoId; if (p) o._photo = p;
    if (o._y) {
      const y = o._y = Object.assign({}, o._y); delete y.v;
      if (y.at && y.at === r.updatedAt) delete y.at;
      // a 2.6 record and the same record with an empty 0.5b note attached are the same record
      if (y.fs && !Object.keys(y.fs).length) delete y.fs;
      if (y.alt && !Object.keys(y.alt).length) delete y.alt;
      if (y.altd && !Object.keys(y.altd).length) delete y.altd;
      if (y.made && !Object.keys(y.made.ev || {}).length && !Object.keys(y.made.gone || {}).length && (+y.made.base || 0) === (+r.madeCount || 0)) delete y.made;
      if (!Object.keys(y).length) delete o._y;
    }
    return o;
  }
  const sameRecord = (a, b) => JSON.stringify(canon(strip(a))) === JSON.stringify(canon(strip(b)));

  // a change made on this device: stamp exactly the fields that changed, and the version
  function stampEdit(prev, next, hlc, now) {
    const out = Object.assign({}, next);
    const y = Object.assign({}, next._y || (prev && prev._y) || {});
    const fs = Object.assign({}, y.fs || {});
    // a record this app hasn't stamped, or one a copy that doesn't stamp changed since: its unstamped fields date from then
    const lb = prev && (!prev._y || legacyEdited(prev)) ? legacyStamp(prev) : '';
    const fields = new Set(Object.keys(next).concat(prev ? Object.keys(prev) : []).filter(f => META.indexOf(f) < 0));
    let any = !prev;
    fields.forEach(f => { if (!prev || !same(prev[f], next[f])) any = true; });
    const photoChanged = prev && photoVal(prev) !== photoVal(next);
    if (photoChanged) any = true;
    if (prev && (+prev.madeCount || 0) !== (+next.madeCount || 0)) any = true;
    if (!any) {
      // nothing changed: keep the notes as they were (a legacy-edited record stays flagged)
      const ky = next._y || (prev && prev._y);
      if (ky) { out._y = Object.assign({}, ky); if (!(prev && legacyEdited(prev)) && out.updatedAt) out._y.at = out.updatedAt; }
      return out;
    }
    const s = hlcNow(hlc, now);
    fields.forEach(f => { if (prev && !same(prev[f], next[f])) fs[f] = s; });
    if (!prev) fields.forEach(f => { fs[f] = s; });
    if (photoChanged) fs.photo = autoPhoto(next) ? AUTO : s;
    out._y = Object.assign({}, y, { v: s, fs });
    if (lb && lb > (y.b || '')) out._y.b = lb;
    if (out.updatedAt) out._y.at = out.updatedAt; else delete out._y.at;
    if (!out._y.made) out._y.made = madeOf(prev || next), delete out._y.made.legacy;
    return out;
  }
  // "Made it": a new completion with its own id (saved before anything is sent, so a retry counts it once)
  function madeAdd(r, id, dev, at) {
    const m = madeOf(r); delete m.legacy; delete m.low;
    if (!m.ev[id]) m.ev[id] = { at: new Date(at || Date.now()).toISOString(), dev };
    const out = Object.assign({}, r, { madeCount: madeTotal(m), lastMade: new Date(madeLast(m, r) || at || Date.now()).toISOString() });
    out._y = Object.assign({}, r._y || {}, { made: m });
    return out;
  }
  function madeUndo(r, id, at) {
    const m = madeOf(r); delete m.legacy; delete m.low;
    if (m.ev[id]) m.gone[id] = new Date(at || Date.now()).toISOString();
    else if (m.base > 0) m.base--;
    const out = Object.assign({}, r, { madeCount: madeTotal(m) });
    out._y = Object.assign({}, r._y || {}, { made: m });
    return out;
  }
  // Dave answered a review item: keep this value (useOther false) or take the other one (true)
  function dismissAlt(r, f, hlc, useOther, now) {
    const a = r._y && r._y.alt && r._y.alt[f]; if (!a) return r;
    const next = JSON.parse(JSON.stringify(r));
    if (useOther) { if (a.v === undefined || a.v === null) delete next[f]; else next[f] = a.v; }
    delete next._y.alt[f]; if (!Object.keys(next._y.alt).length) delete next._y.alt;
    const out = stampEdit(r, next, hlc, now);
    out._y = Object.assign({}, out._y, { altd: Object.assign({}, (r._y && r._y.altd) || {}, { [f]: a.s || hlcStr(0, 0, 'x') }) });
    if (!useOther) out._y.v = hlcNow(hlc, now);
    return out;
  }
  // what a delete on this device records as the deleted version (the recipe's own version, not the time of the delete)
  // The version a delete deletes: the recipe's own stamp, or its "Keep it" stamp when that's later (v1.1). A recipe kept
  // over an earlier delete and then deleted again on purpose: this delete counts the Keep, so the old Keep can't bring it back.
  const goneVersion = r => { const s = stampOf(r), kp = r && r._y && r._y.kept ? String(r._y.kept) : ''; return kp > s ? kp : s; };
  // A recipe kept here over a delete from another device, while Dave hasn't answered yet. 2.6 deletes any copy whose
  // updatedAt isn't newer than the delete's time, so after a rollback to 2.6 this copy would be lost. Its updatedAt moves
  // just past the delete (and _y.at with it, so this app doesn't read the move as a 2.6 edit). Its version and field
  // stamps stay what they were: nothing about the recipe itself counts as changed.
  function keepPast(l, goneAt, now) {
    const gt = tms(goneAt);
    if (!l || !gt || tms(l.updatedAt || l.createdAt) > gt) return l;
    // the version and the field stamps it had before (for a record 2.6 wrote or changed, its updatedAt) are written in,
    // so moving updatedAt changes neither
    const y = Object.assign({}, l._y || {}), le = legacyEdited(l), ls = legacyStamp(l);
    if (!y.v || le) { y.v = ls; if (!y.b || y.b < ls) y.b = ls; }
    const t = new Date(Math.max(tms(now) || Date.now(), gt + 1000)).toISOString();
    y.at = t;
    return Object.assign({}, l, { updatedAt: t, _y: y });
  }
  const lastMadeId = r => { const m = madeOf(r); return Object.keys(m.ev).filter(id => !m.gone[id]).sort((a, b) => tms(m.ev[b].at) - tms(m.ev[a].at))[0] || ''; };

  // ---------- the whole box ----------
  // base: { recipes: {id: rec}, cols: {id: col}, settings, keyH } or null (first run after the upgrade)
  // local / remote: { recipes: [..], collections: [..], settings, gone: {k: time}, gonev: {k: stamp}, keyT, keyH }
  // st: { known: [ids], lastPull, neverSynced, held: {id: {...}}, decisions }
  // Returns the merged box plus what needs a person: reviews (by recipe), held mass deletions, and a log.
  function mergeBox(base, local, remote, st, ctx) {
    st = st || {}; ctx = Object.assign({ now: Date.now() }, ctx || {}, { lastPull: st.lastPull || 0 });
    const now = ctx.now;
    const byId = a => { const m = new Map(); (a || []).forEach(x => { if (x && x.id != null && !x.sample) m.set(String(x.id), x); }); return m; };
    const L = byId(local.recipes), R = byId(remote.recipes), B = base ? base.recipes || {} : null;
    const gone = Object.assign({}, remote.gone || {}), gonev = Object.assign({}, remote.gonev || {});
    // markers: newest of each; a 2.6 write may have pruned some, so every write adds this device's back (union)
    Object.keys(local.gone || {}).forEach(k => { if (tms(local.gone[k]) > tms(gone[k])) gone[k] = local.gone[k]; });
    Object.keys(local.gonev || {}).forEach(k => { if (String(local.gonev[k] || '') > String(gonev[k] || '')) gonev[k] = local.gonev[k]; });
    Object.keys(gone).forEach(k => { if (now - tms(gone[k]) > KEEP_GONE) { delete gone[k]; delete gonev[k]; } });
    const localGone = local.gone || {}, remoteGone = remote.gone || {};
    const known = new Set((st.known || []).map(String));
    const held = Object.assign({}, st.held || {});
    // Dave answered "Keep it" for these (found only here, deleted on the other device, or a held deletion): they go up
    const keep = st.keep || {};
    // still waiting for Dave's answer ("deleted on your other device, but it has changes from this device"): kept here on every
    // sync until he picks Keep it or Delete, whatever the base or the clocks say now (v1.0)
    const pend = st.pend || {};
    const out = new Map(), reviews = [], logs = [], incomingDel = [], ambiguous = [], restored = [];
    let changed = false; // the merged box differs from the cloud's (this device has something to send)
    // a delete marker: gone = when it was deleted (for keeping markers 2 years), gonev = the version of the recipe that
    // was deleted (from 0.5b on; a 2.6 marker has only the time). A copy newer than that version was changed after it.
    const delVersion = k => gonev[k] || hlcStr(tms(gone[k]), 0, 'legacy');
    const editedAfter = (rec, k) => stampOf(rec) > delVersion(k);
    // "Keep it" over a delete (v1.0): the keep counts as after the delete it answers, whatever this device's clock says,
    // and the copy is newer than the delete for 2.6 too. The device that deleted it takes it back without asking.
    // v1.1: a Keep answers one delete, and outranks only that one (or an older one). _y.kd is that delete's time. A later
    // delete made after seeing the Keep counts the Keep (goneVersion), so the Keep doesn't outrank it; a later delete from a
    // device that hadn't seen the Keep brings the recipe back there and asks (keptStamp, but not keptAfter).
    const keptStamp = rec => (rec && rec._y && rec._y.kept ? String(rec._y.kept) : '');
    const keptAfter = (rec, k) => !!(keptStamp(rec) && keptStamp(rec) > delVersion(k) && (!rec._y.kd || tms(gone[k]) <= +rec._y.kd));
    const keptOver = (rec, k) => {
      if (!gone[k]) return rec;
      const y = Object.assign({}, rec._y || {});
      if (!(y.kept && String(y.kept) > delVersion(k))) { const h = Object.assign({ dev: 'x', w: 0, c: 0, off: 0 }, ctx.hlc || {}); hlcSeen(h, delVersion(k), now); y.kept = hlcNow(h, now); }
      y.kd = Math.max(+y.kd || 0, tms(gone[k]));
      return keepPast(Object.assign({}, rec, { _y: y }), gone[k], now);
    };
    const ids = new Set(Array.from(L.keys()).concat(Array.from(R.keys())));
    for (const id of ids) {
      const l = L.get(id), r = R.get(id), b = B ? B[id] : undefined, k = 'r:' + id;
      if (held[id] && !keep[id]) { if (l) out.set(id, l); continue; } // held: kept here, not sent, until Dave decides
      if (keep[id] && l && !r) { out.set(id, keptOver(l, k)); delete gone[k]; delete gonev[k]; changed = true; continue; }
      if (l && r) {
        // both have it; a delete marker on either side loses to a record edited after the version it deleted
        if (gone[k] && !editedAfter(l, k) && !editedAfter(r, k) && !keep[id]) {
          if (pend[id]) {
            // the delete is still waiting for Dave (it came back into the cloud, e.g. from 2.6 after a rollback): kept,
            // the marker stays, and the question stays
            const m = mergeRecord(b, l, r, ctx), kr = keepPast(m.rec, gone[k], now);
            out.set(id, kr); if (m.changed || kr !== m.rec) changed = true;
            reviews.push({ id, kind: 'del', where: 'there', title: kr.title });
            continue;
          }
          incomingDel.push(id); continue;
        }
        const m = mergeRecord(b, l, r, ctx);
        let mrec = m.rec;
        if (gone[k]) { if (keep[id]) mrec = keptOver(mrec, k); delete gone[k]; delete gonev[k]; changed = true; }
        out.set(id, mrec); if (m.changed || mrec !== m.rec) changed = true;
        m.reviews.forEach(x => reviews.push(Object.assign({ id, kind: 'field', title: m.rec.title }, x)));
        m.logs.forEach(x => logs.push(Object.assign({ id, title: m.rec.title }, x)));
      } else if (l) {
        // a record deleted on this device isn't here anymore, so a delete marker next to one that is here came from
        // another device (now, or on an earlier sync while it waited for Dave's answer)
        if (gone[k]) {
          // deleted on the other device: unless this one changed it after the version that was deleted
          // changed here and not sent yet (differs from the last synced copy, so no clock decides it), or newer than the
          // version that was deleted: kept here and asked about. No base yet: changed since the last pull.
          const unsent = b ? !sameRecord(l, b) : tms(l.updatedAt) > (st.lastPull || 0);
          if (unsent || editedAfter(l, k) || pend[id]) { out.set(id, keepPast(l, gone[k], now)); reviews.push({ id, kind: 'del', where: 'there', title: l.title }); continue; }
          incomingDel.push(id); continue;
        }
        // only on this device, no delete marker: new here, or something the cloud lost (to review, never re-sent silently)
        const isNew = B ? (!b && !known.has(id)) : st.neverSynced ? true : known.size ? !known.has(id) : tms(l.createdAt) > (st.lastPull || 0);
        if (isNew) { out.set(id, l); changed = true; }
        else { out.set(id, l); ambiguous.push(id); reviews.push({ id, kind: 'only', title: l.title }); }
      } else if (r) {
        if (localGone[k]) {
          // deleted here; changed on the other device after the deleted version: bring it back and ask
          // the cloud's copy changed since the last copy this device synced (someone edited it, whatever their clock
          // said), or it's newer than the version deleted here: it comes back and is asked about
          if ((b && !sameRecord(r, b)) || editedAfter(r, k) || keptStamp(r) > delVersion(k)) {
            // kept on the other device over this very delete: back without asking; any other case is asked about
            // (decided before this device's delete marker is dropped)
            const ask = !keptAfter(r, k);
            out.set(id, r); restored.push(id); delete gone[k]; delete gonev[k]; changed = true;
            if (ask) reviews.push({ id, kind: 'del', where: 'here', title: r.title });
            continue;
          }
          changed = true; continue; // the delete goes out with this device's next save
        }
        out.set(id, r);
      }
    }
    // a lot of deletions arriving at once: nothing is deleted, they're held and asked about
    const localCount = L.size;
    let mass = null;
    if (incomingDel.length > MASS_N || (localCount && incomingDel.length / localCount > MASS_PCT)) {
      mass = { ids: incomingDel.slice(), at: now };
      incomingDel.forEach(id => { held[id] = { at: now }; out.set(id, L.get(id)); });
      reviews.push({ kind: 'mass', ids: incomingDel.slice(), n: incomingDel.length });
    }
    const deleted = mass ? [] : incomingDel;
    // what goes to the cloud: not the held ones, not the ones only on this device, not ones deleted there and changed here
    const keepOut = new Set(Object.keys(held).filter(id => !keep[id]).concat(ambiguous, reviews.filter(x => x.kind === 'del' && x.where === 'there' && !R.has(String(x.id))).map(x => x.id)));
    // collections: small values, newest wins, the loser logged
    const LC = byId(local.collections), RC = byId(remote.collections), BC = base ? base.cols || {} : null;
    const cols = new Map();
    new Set(Array.from(LC.keys()).concat(Array.from(RC.keys()))).forEach(id => {
      const l = LC.get(id), r = RC.get(id), k = 'c:' + id;
      if (l && r) {
        if (gone[k] && tms(gone[k]) >= Math.max(tms(l.updatedAt || l.createdAt), tms(r.updatedAt || r.createdAt))) return;
        const b = BC ? BC[id] : null;
        let w = same(l.name, r.name) ? l : b ? (same(l.name, b.name) ? r : same(r.name, b.name) ? l : (stampOf(l) > stampOf(r) ? l : r)) : (tms(l.updatedAt) >= tms(r.updatedAt) ? l : r);
        if (!same(l.name, r.name) && b && !same(l.name, b.name) && !same(r.name, b.name)) logs.push({ col: id, kept: w.name, other: (w === l ? r : l).name });
        cols.set(id, w); if (!same(w.name, r.name)) changed = true;
      } else if (l) { if (gone[k] && tms(gone[k]) >= tms(l.updatedAt || l.createdAt)) return; cols.set(id, l); if (!localGone[k] || !gone[k]) changed = true; }
      else if (r) { if (localGone[k] && tms(localGone[k]) >= tms(r.updatedAt || r.createdAt)) { changed = true; return; } cols.set(id, r); }
    });
    // settings: three-way per key, the newer stamp on a real conflict; lists item by item; a blank never beats a value
    const sm = mergeSettings(base ? base.settings || {} : null, local, remote, gone, ctx);
    if (sm.changed) changed = true;
    sm.logs.forEach(x => logs.push(x));
    const recipes = Array.from(out.values());
    const send = recipes.filter(r => !keepOut.has(String(r.id)));
    // something to send: a record that differs from the cloud's, one the cloud lacks, one the cloud has and this won't
    const sendIds = new Set(send.map(r => String(r.id)));
    if (send.some(r => !R.has(String(r.id)) || !sameRecord(r, R.get(String(r.id))))) changed = true;
    if (Array.from(R.keys()).some(id => !sendIds.has(id) && !keepOut.has(id))) changed = true;
    if (Object.keys(gone).some(k => !same(gone[k], remoteGone[k]))) changed = true;
    return { recipes, send, collections: Array.from(cols.values()), settings: sm.settings, keyT: sm.keyT, keyH: sm.keyH, gone, gonev, reviews, logs, held, mass, deleted, ambiguous, restored, changed };
  }
  const SKIP_SET = ['kroger', 'stores', 'mydeals'];
  function mergeItems(L, R, pre, gone) {
    L = Array.isArray(L) ? L : []; R = Array.isArray(R) ? R : [];
    const lm = new Map(L.filter(x => x && x.id).map(x => [String(x.id), x])), rm = new Map(R.filter(x => x && x.id).map(x => [String(x.id), x]));
    const u = x => +x.u || tms(x.t) || 0, out = [], seen = new Set();
    R.concat(L).forEach(x => {
      if (!x || !x.id) return; const id = String(x.id); if (seen.has(id)) return; seen.add(id);
      const a = lm.get(id), b = rm.get(id);
      const w = !a ? b : !b ? a : u(b) > u(a) ? b : u(a) > u(b) ? a : (key(b) > key(a) ? b : a);
      const g = tms(gone[pre + id]) || 0;
      if (w && (!g || g < u(w))) out.push(w);
    });
    return out;
  }
  function mergeSettings(bs, local, remote, gone, ctx) {
    const ls = local.settings || {}, rs = remote.settings || {}, lH = local.keyH || {}, rH = remote.keyH || {}, lT = local.keyT || {}, rT = remote.keyT || {};
    const out = {}, keyT = Object.assign({}, rT), keyH = Object.assign({}, rH), logs = [];
    let changed = false;
    const stamp = (H, T, k) => H[k] || (T[k] ? hlcStr(tms(T[k]), 0, 'legacy') : '');
    new Set(Object.keys(ls).concat(Object.keys(rs))).forEach(k => {
      if (SKIP_SET.indexOf(k) >= 0) { if (ls[k] !== undefined) out[k] = ls[k]; return; }
      const lv = ls[k], rv = rs[k], bv = bs ? bs[k] : undefined, sl = stamp(lH, lT, k), sr = stamp(rH, rT, k);
      let v;
      if (k === 'grocery') v = mergeItems(lv, rv, 'g:', gone);
      else if (k === 'pantry') {
        const lp = lv || {}, rp = rv || {}, rest = x => { const o = Object.assign({}, x); delete o.items; return o; };
        v = Object.assign({}, sl > sr ? Object.assign({}, rest(rp), rest(lp)) : Object.assign({}, rest(lp), rest(rp)), { items: mergeItems(lp.items, rp.items, 'p:', gone) });
      } else if (same(lv, rv)) v = lv;
      else if (unset(lv)) v = rv;
      else if (unset(rv)) v = lv;
      else if (bs && same(lv, bv)) v = rv;
      else if (bs && same(rv, bv)) v = lv;
      else { v = sl > sr ? lv : sr > sl ? rv : (key(rv) > key(lv) ? rv : lv); if (bs) logs.push({ setting: k, kept: v, other: v === lv ? rv : lv }); }
      if (v !== undefined) out[k] = v;
      if (!same(v, rv)) changed = true;
      const ws = sl > sr ? sl : sr; if (ws) keyH[k] = ws;
      const wt = Math.max(tms(lT[k]), tms(rT[k])); if (wt) keyT[k] = wt;
    });
    return { settings: out, keyT, keyH, logs, changed };
  }

  // ---------- lineage: write ids, and noticing a confirmed write that went missing ----------
  const nextChain = (chain, wid) => (Array.isArray(chain) ? chain : []).filter(x => x !== wid).concat([wid]).slice(-CHAIN);
  // the cloud copy no longer includes this device's last confirmed write: it was lost (a race on a store whose
  // conditional write isn't atomic, or a stale restore); the device's changes count as not sent yet
  function lostWrite(cloud, lastWid) {
    if (!lastWid || !cloud) return false;
    if (cloud.wid === lastWid) return false;
    const ch = Array.isArray(cloud.chain) ? cloud.chain : [];
    if (ch.indexOf(lastWid) >= 0) return false;
    // the chain only holds the last few writes: if it's full and doesn't reach back, it can't tell; treat as lost
    return true;
  }
  const hasWid = (cloud, wid) => !!cloud && (cloud.wid === wid || (Array.isArray(cloud.chain) && cloud.chain.indexOf(wid) >= 0));

  // ---------- before a send: never send a box much smaller than the cloud's unless the deletions were made here ----------
  function shrinkCheck(payloadIds, cloudIds, localGone) {
    const p = new Set(payloadIds.map(String)), removed = cloudIds.map(String).filter(id => !p.has(id));
    const unexplained = removed.filter(id => !localGone['r:' + id]);
    const n = cloudIds.length;
    const block = unexplained.length > MASS_N || (n > 0 && unexplained.length / n > MASS_PCT);
    return { removed, unexplained, block };
  }
  // a deterministic fingerprint of what would be sent (two devices with the same box get the same one)
  function boxSig(o) {
    const byId = a => (Array.isArray(a) ? a.slice() : []).filter(x => x && x.id != null && !x.sample).map(strip).sort((x, y) => String(x.id) < String(y.id) ? -1 : 1);
    const st = Object.assign({}, o.settings || {}); SKIP_SET.forEach(k => { delete st[k]; });
    if (st.grocery) st.grocery = byId(st.grocery);
    if (st.pantry && st.pantry.items) st.pantry = Object.assign({}, st.pantry, { items: byId(st.pantry.items) });
    const t = JSON.stringify(canon({ s: st, c: byId(o.collections), r: byId(o.recipes), g: (o.sync || {}).gone || {} }));
    let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36) + '.' + t.length;
  }
  // counts for Me > Sync (and for a downloaded backup file), to compare before and after
  function health(o) {
    const rs = (o.recipes || []).filter(r => r && !r.sample);
    const set = o.settings || {};
    const count = (f) => rs.reduce((n, r) => n + (Array.isArray(r[f]) ? r[f].length : 0), 0);
    return {
      recipes: rs.length,
      notes: rs.filter(r => !unset(r.notes)).length,
      ratings: rs.filter(r => +r.rating > 0).length,
      made: rs.reduce((n, r) => n + (+r.madeCount || 0), 0),
      tags: count('tags'),
      collections: (o.collections || []).filter(c => c && !c.sample).length,
      list: Array.isArray(set.grocery) ? set.grocery.length : 0,
      kitchen: set.pantry && Array.isArray(set.pantry.items) ? set.pantry.items.length : 0,
      photos: rs.filter(r => r.photoKey || r.photoRef || r.photoData || r.photoId).length,
      review: rs.reduce((n, r) => n + (r._y && r._y.alt ? Object.keys(r._y.alt).length : 0), 0)
    };
  }

  const api = { SYNCV, CHAIN, MASS_N, MASS_PCT, REVIEW, SETS, META, canon, same, unset, key, tms, hlcStr, hlcParse, hlcNow, hlcSeen, clockFix, legacyStamp, stampOf,
    madeOf, madeTotal, mergeMade, madeAdd, madeUndo, lastMadeId, goneVersion, keepPast, dismissAlt, mergeRecord, sameRecord, stampEdit, autoPhoto, photoByHand, mergeBox, mergeItems, mergeSettings, nextChain, lostWrite, hasWid, shrinkCheck, boxSig, health };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.YSync = api;
})(typeof self !== 'undefined' ? self : this);
/* ---- end sync engine ---- */

