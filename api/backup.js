// YumYum and Artistry cloud backup: keeps each person's backup in Dave's private Vercel Blob store.
// Add &app=artistry for Artistry (the crafts app): its own folders (backup/a/…), its own list of people, its own
// ART- codes, and it only takes Artistry backups. Without it, everything is YumYum's, as before.
//
// Dave and his family each have their own phone and their own recovery code. The phone sends its code in
// the x-backup-key header, and each code gets its own folder, backup/u/<hash of the code>/, so nobody can
// see anyone else's backup without their code. Only hashes are kept, never the codes. To keep strangers
// from filling the store, at most MAX_PEOPLE codes can start a backup (listed in backup/_people.json).
//
// POST /api/backup?op=save&day=2026-09-29&daily=1   body: the backup (JSON, under 4 MB)
//      -> <folder>/latest.json; with daily=1 (the phone's first backup that day) also <folder>/days/<day>.json,
//         keeping the newest 30 days
// POST /api/backup?op=photo&id=p-abc         body: the picture (sent as application/octet-stream)
//      -> <folder>/photos/p-abc (saved once; the phone remembers which ones it sent)
// GET  /api/backup?op=info                   -> { ok, latest:{at,size}, days:[{day,at,size}] }
// GET  /api/backup?op=get&day=latest|<day>   -> the backup JSON
// GET  /api/backup?op=photo&id=p-abc         -> the picture
//
// Sync between a person's phone and tablet (same code on both): latest.json is the shared copy.
// GET  /api/backup?op=pull&have=<etag>       -> { ok, same:true, etag } when nothing changed since that etag,
//                                               { ok, etag, backup } when it did, { ok, none:true } when there's none
// POST /api/backup?op=save&if=<etag>|none     -> saves only if the cloud copy is still that one (or there's none yet);
//                                               otherwise { ok:false, conflict:true, etag } and nothing is written,
//                                               so the device pulls, merges, and tries again. Every save answers its etag.
//
// Setup: in Vercel, the project's Storage tab > Create > Blob > Private, connected to this project.
// Until then every call answers { ok:false, needsSetup:true }.
//
// 0.5b (YumYum only; Artistry's requests take the code path below unchanged). The new app adds &sv=3 to every request.
// - Saves use storage's own checks, with no "is it still the same?" read first: if=none writes only if there's nothing
//   yet (create-only), if=<etag> only over that copy (ifMatch). Anything the server can't confirm is answered
//   { ok:false, unknown:true } (never ok), a copy that changed answers { conflict:true, etag } (etag '' = pull it fresh).
//   A save with no "if" is refused. Every answer has the server's time (at); a save echoes the device's write id (wid).
// - The daily copy is create-only, named by the server's date unless the device's is within a day, and never pruned
//   within 30 days. Photos are create-only too; one already there counts only if its bytes hash the same (sha256).
// - GET ?op=photocheck&id=  -> { ok, hash, size } of a photo in the cloud ({ missing:true } when there's none).
// - POST ?op=migrate        -> the person's migration marker (<folder>/migrated.json, create-only). From then on, and
//   also once a new app made the person's first copy, an old app (no sv) is refused with { needsUpdate:true }.
// - Before the marker an old app keeps working, with the same storage-checked saves; its save without "if" is refused.
// - New people are added to the family list with ifMatch (create-only when there's no list), up to 3 tries.

const crypto = require('crypto');
const { cors } = require('../lib/parse');

const ROOT = 'backup/';
const MAX_PEOPLE = 10;
const APPS = {
  yumyumtumtum: { dir: 'u/', people: '_people.json', salt: 'yyt:', prefix: /^YUM/, name: 'YumYum', check: o => o.app === 'yumyumtumtum' && Array.isArray(o.recipes), counts: o => ({ recipes: o.recipes.length }) },
  artistry: { dir: 'a/', people: '_artistry.json', salt: 'art:', prefix: /^ART/, name: 'Artistry', check: o => o.app === 'brushglue' && Array.isArray(o.pins), counts: o => ({ pins: o.pins.length }) }
};
const KEEP_DAYS = 30;
const MARKER = 'migrated.json';
const NEEDS_UPDATE = 'This copy of YumYum needs to update. Close it and open it again while online.';
const NO_IF = 'This copy of YumYum needs to update before it can sync. Close it and open it again while online.';
const UNKNOWN = () => ({ ok: false, unknown: true, error: 'The cloud didn’t confirm the save. Nothing is marked synced.' });
const MAX_BACKUP = 4 * 1024 * 1024;
const MAX_PHOTO = 4 * 1024 * 1024;
let BLOB = null; // the @vercel/blob SDK (tests swap in a fake)
let FAKE = false; // true once a test has swapped in a fake store
const blob = () => BLOB || (BLOB = timed(require('@vercel/blob')));

// One log line per request on Vercel (read with the Vercel connector, runtime logs; Hobby keeps about an hour):
// the op, the answer, how long it took and each storage call (which kind of file, how long, any error's name).
// No recovery codes, folder names or recipe text. Off in the tests (no VERCEL there).
const { AsyncLocalStorage } = require('async_hooks');
const REQ = new AsyncLocalStorage();
const LOGS = () => !!process.env.VERCEL && !FAKE;
const fileKind = p => { p = String(p || ''); return /latest\.json$/.test(p) ? 'latest' : /migrated\.json$/.test(p) ? 'marker' : /\/photos\//.test(p) ? 'photo' : /\/days\//.test(p) ? 'day' : /_people|_artistry/.test(p) ? 'people' : 'other'; };
function timed(sdk) {
  const out = Object.assign({}, sdk);
  ['put', 'get', 'head', 'list', 'del'].forEach(fn => {
    if (typeof sdk[fn] !== 'function') return;
    out[fn] = async (...a) => {
      const L = REQ.getStore(), t = Date.now(), c = { fn, f: fn === 'list' ? 'list' : fileKind(Array.isArray(a[0]) ? a[0][0] : a[0]) };
      if (L) L.calls.push(c);
      try { const r = await sdk[fn](...a); c.ms = Date.now() - t; if (r && r.statusCode) c.st = r.statusCode; if (fn === 'get' && !r) c.st = 404; return r; }
      catch (e) { c.ms = Date.now() - t; c.err = String((e && e.name) || 'Error').slice(0, 40) + (e && e.message ? ': ' + String(e.message).replace(/[0-9a-f]{32,}/g, '…').slice(0, 80) : ''); throw e; }
      finally { if (L && c.ms > 5000) console.log('[backup] slow ' + JSON.stringify({ op: L.op, c })); }
    };
  });
  return out;
}
function logEnd(L, res) {
  try { console.log('[backup] ' + JSON.stringify({ op: L.op, m: L.m, sv: L.sv, st: res.statusCode, ms: Date.now() - L.t0, inKB: L.inKB, ans: L.ans, calls: L.calls })); } catch (e) {}
}
let PEOPLE = {}; // cached lists of code hashes that have a backup folder, per app

module.exports = async (req, res) => {
  if (!LOGS() || req.method === 'OPTIONS') return handle(req, res);
  const q = req.query || {};
  const L = { op: String(q.op || ''), m: req.method, sv: String(q.sv || ''), t0: Date.now(), calls: [], inKB: Math.round((+((req.headers || {})['content-length']) || 0) / 1024) };
  console.log('[backup] start ' + JSON.stringify({ op: L.op, m: L.m, sv: L.sv, inKB: L.inKB }));
  const json = res.json && res.json.bind(res);
  if (json) res.json = o => { try { L.ans = Object.keys(o || {}).filter(k => o[k] === true || k === 'error').map(k => k === 'error' ? 'error=' + String(o.error).slice(0, 80) : k).join(' '); } catch (e) {} return json(o); };
  try { await REQ.run(L, () => handle(req, res)); }
  finally { logEnd(L, res); }
};
async function handle(req, res) {
  if (!cors(req, res)) return;
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-backup-key, x-photo-type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  res.setHeader('Cache-Control', 'private, no-store');
  // Previews never touch the real store (0.5a). Only a production deployment goes on. Anything else, a missing
  // VERCEL_ENV included, is refused here, before the code, the people list or the store is read. The offline tests swap
  // in a fake store (_setBlob) and run with no VERCEL_ENV at all; on Vercel, VERCEL_ENV is always set, so that can't
  // open this door there.
  const env = process.env.VERCEL_ENV;
  if (env !== 'production' && !(FAKE && env === undefined)) {
    res.status(403).json({ ok: false, previewBlocked: true, env: env || 'unset', error: 'Cloud sync is off in previews.' });
    return;
  }
  const qp = req.query || {};
  const op = String(qp.op || '');
  if (!setUp()) { res.status(200).json({ ok: false, needsSetup: true, error: 'Cloud backup isn’t turned on in Vercel yet.' }); return; }
  const A = APPS[String(qp.app || '') === 'artistry' ? 'artistry' : 'yumyumtumtum'];
  const key = normKey((req.headers || {})['x-backup-key'], A);
  if (key.length < 12) { res.status(400).json({ ok: false, error: 'Missing the recovery code.' }); return; }
  const opts = { access: 'private' };
  const oidc = (req.headers || {})['x-vercel-oidc-token'];
  if (oidc) opts.oidcToken = String(oidc);
  const Y = A === APPS.yumyumtumtum, sv = Y && String(qp.sv || '') === '3';
  try {
    const hash = sha(A.salt + key);
    const home = ROOT + A.dir + hash.slice(0, 32) + '/';
    if (Y && !sv) {
      // an old app (2.6): refused once this person moved to the new sync, so it can't overwrite the cloud or its own edits
      const m = await etagOf(home + MARKER, opts);
      if (m === null) { res.status(200).json({ ok: false, unknown: true, error: 'The cloud didn’t answer. It’ll try again later.' }); return; }
      if (m) { res.status(200).json({ ok: false, needsUpdate: true, error: NEEDS_UPDATE }); return; }
    }
    let people = await peopleList(A, opts, false);
    if (people.indexOf(hash) < 0) people = await peopleList(A, opts, true); // someone may have just started on another phone
    if (people.indexOf(hash) < 0) {
      // only sending something (a backup or a photo) can start a new person's folder
      if (req.method !== 'POST' || (op !== 'save' && op !== 'photo')) { res.status(200).json({ ok: false, empty: true, error: 'There’s no backup in the cloud for that code.' }); return; }
      if (people.length >= MAX_PEOPLE) { res.status(200).json({ ok: false, full: true, error: 'The family backup is full (' + MAX_PEOPLE + ' people). Ask Dave to make room.' }); return; }
      if (Y) {
        const j = await peopleJoin(A, opts, hash);
        if (j.full) { res.status(200).json({ ok: false, full: true, error: 'The family backup is full (' + MAX_PEOPLE + ' people). Ask Dave to make room.' }); return; }
        if (!j.ok) { res.status(200).json(UNKNOWN()); return; }
      } else {
        people = people.concat([hash]);
        await blob().put(ROOT + A.people, JSON.stringify({ people }), put(opts, 'application/json'));
        PEOPLE[A.people] = people;
      }
    }

    if (Y && op === 'save' && req.method === 'POST') { await ySave(req, res, qp, A, home, opts, sv); return; }
    if (Y && op === 'photo' && req.method === 'POST') { await yPhoto(req, res, qp, home, opts); return; }
    if (sv && op === 'photocheck') { await yPhotoCheck(res, qp, home, opts); return; }
    if (sv && op === 'migrate' && req.method === 'POST') { await yMigrate(res, qp, home, opts); return; }
    if (op === 'save' && req.method === 'POST') {
      const text = await bodyText(req);
      if (!text) { res.status(400).json({ ok: false, error: 'The backup was empty.' }); return; }
      if (text.length > MAX_BACKUP) { res.status(413).json({ ok: false, error: 'The backup is too big to send in one piece.' }); return; }
      let o; try { o = JSON.parse(text); } catch (e) { o = null; }
      if (!o || !A.check(o)) { res.status(400).json({ ok: false, error: 'That isn’t a' + (A.name === 'Artistry' ? 'n ' : ' ') + A.name + ' backup.' }); return; }
      // sync: write only over the copy this device last saw, so the phone and tablet never wipe out each other's changes
      const want = qp.if == null ? null : bare(qp.if);
      const conflict = etag => { res.status(200).json({ ok: false, conflict: true, etag: etag || '', error: 'Your other device just changed something. Getting it first.' }); };
      if (want !== null) {
        const cur = await etagOf(home + 'latest.json', opts);
        if (cur !== null && cur !== (want === 'none' ? '' : want)) { conflict(cur); return; }
      }
      let saved;
      try { saved = await blob().put(home + 'latest.json', text, Object.assign(put(opts, 'application/json'), want && want !== 'none' ? { ifMatch: quoted(want) } : {})); }
      catch (e) { if (/precondition/i.test((e && (e.name + ' ' + e.message)) || '')) { conflict(await etagOf(home + 'latest.json', opts)); return; } throw e; }
      const etag = bare(saved && saved.etag) || await etagOf(home + 'latest.json', opts) || '';
      // a daily copy with the first save of the day (from any of the person's devices; keeps Vercel's free operations low)
      const day = /^\d{4}-\d{2}-\d{2}$/.test(String(qp.day || '')) ? String(qp.day) : new Date().toISOString().slice(0, 10);
      let daily = String(qp.daily || '') === '1';
      if (daily && await etagOf(home + 'days/' + day + '.json', opts)) daily = false;
      if (daily) {
        await blob().put(home + 'days/' + day + '.json', text, put(opts, 'application/json'));
        const old = (await listAll(home + 'days/', opts)).map(b => b.pathname).sort().reverse().slice(KEEP_DAYS);
        if (old.length) await blob().del(old, opts);
      }
      res.status(200).json(Object.assign({ ok: true, at: new Date().toISOString(), size: text.length, etag }, A.counts(o), { daily }));
      return;
    }
    if (op === 'pull') {
      // has the shared copy changed since this device last saw it? (a 304 from Blob downloads nothing)
      const have = bare(qp.have);
      let r = null;
      try { r = await blob().get(home + 'latest.json', Object.assign({ useCache: false }, have ? { ifNoneMatch: quoted(have) } : {}, opts)); }
      catch (e) { if (!notFound(e)) throw e; }
      const at = Y ? { at: new Date().toISOString() } : {};
      if (!r) { res.status(200).json(Object.assign({ ok: true, none: true, etag: '' }, at)); return; }
      const etag = bare(r.blob && r.blob.etag);
      if (r.statusCode === 304 || (have && etag === have)) {
        try { if (r.stream && r.stream.cancel) await r.stream.cancel(); } catch (e) {}
        // a new app that's holding asks on every check whether the person has moved meanwhile (one head, no download)
        if (sv && String(qp.hold || '') === '1') { const m = await etagOf(home + MARKER, opts); at.migrated = m === null ? null : !!m; }
        res.status(200).json(Object.assign({ ok: true, same: true, etag: etag || have }, at));
        return;
      }
      if (r.statusCode !== 200 || !r.stream) { res.status(404).json({ ok: false, error: 'That backup wasn’t found.' }); return; }
      let o = null; try { o = JSON.parse(await new Response(r.stream).text()); } catch (e) { o = null; }
      if (!o || !A.check(o)) { res.status(200).json({ ok: false, error: 'The cloud copy couldn’t be read.' }); return; }
      // a copy the old app wrote: has this person already moved to the new sync? (false = the new app holds; null = can't tell, it holds)
      if (sv && o.syncv !== 3) { const m = await etagOf(home + MARKER, opts); at.migrated = m === null ? null : !!m; }
      // an old app's pull that passed the marker check and then waited while the person moved: never hand it new-format
      // data (2.6 would merge it over its own unsent edits)
      if (Y && !sv && o.syncv === 3) { res.status(200).json({ ok: false, needsUpdate: true, error: NEEDS_UPDATE }); return; }
      res.status(200).json(Object.assign({ ok: true, etag, backup: o }, at));
      return;
    }
    if (op === 'photo' && req.method === 'POST') {
      const id = cleanId(qp.id);
      if (!id) { res.status(400).json({ ok: false, error: 'Missing the photo id.' }); return; }
      const buf = await bodyBuffer(req);
      if (!buf.length) { res.status(400).json({ ok: false, error: 'The photo was empty.' }); return; }
      if (buf.length > MAX_PHOTO) { res.status(413).json({ ok: false, error: 'That photo is too big.' }); return; }
      const type = /^image\/(jpeg|png|webp|gif)$/.test(String((req.headers || {})['x-photo-type'] || '')) ? String(req.headers['x-photo-type']) : 'image/jpeg';
      await blob().put(home + 'photos/' + id, buf, put(opts, type));
      res.status(200).json({ ok: true, id, size: buf.length });
      return;
    }
    if (op === 'info') {
      const days = (await listAll(home + 'days/', opts)).map(b => ({ day: b.pathname.slice((home + 'days/').length).replace(/\.json$/, ''), at: iso(b.uploadedAt), size: b.size }))
        .sort((a, b) => (a.day < b.day ? 1 : -1));
      const top = (await listAll(home + 'latest', opts)).find(b => b.pathname === home + 'latest.json');
      const mig = sv ? { migrated: !!(await etagOf(home + MARKER, opts)), at: new Date().toISOString() } : {};
      res.status(200).json(Object.assign({ ok: true, latest: top ? { at: iso(top.uploadedAt), size: top.size } : null, days }, mig));
      return;
    }
    if (op === 'get') {
      const day = String(qp.day || 'latest');
      const path = day === 'latest' ? home + 'latest.json' : /^\d{4}-\d{2}-\d{2}$/.test(day) ? home + 'days/' + day + '.json' : '';
      if (!path) { res.status(400).json({ ok: false, error: 'Pick a backup to get.' }); return; }
      const r = await blob().get(path, Object.assign({ useCache: false }, opts));
      if (!r || r.statusCode !== 200) { res.status(404).json({ ok: false, error: 'That backup wasn’t found.' }); return; }
      const text = await new Response(r.stream).text();
      if (Y && !sv) { let g = null; try { g = JSON.parse(text); } catch (e) {} if (!g || g.syncv === 3) { res.status(200).json({ ok: false, needsUpdate: true, error: NEEDS_UPDATE }); return; } }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).send(text);
      return;
    }
    if (op === 'photo') {
      const id = cleanId(qp.id);
      const r = id ? await blob().get(home + 'photos/' + id, opts) : null;
      if (!r || r.statusCode !== 200) { res.status(404).json({ ok: false, error: 'That photo wasn’t found.' }); return; }
      const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
      res.setHeader('Content-Type', (r.blob && r.blob.contentType) || 'image/jpeg');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(buf);
      return;
    }
    res.status(400).json({ ok: false, error: 'Unknown request.' });
  } catch (e) {
    res.status(200).json({ ok: false, error: plain(e) });
  }
};

const bare = e => String(e || '').replace(/^W\//, '').replace(/"/g, '');
const quoted = e => '"' + bare(e) + '"';
const notFound = e => /not.?found/i.test((e && (e.name + ' ' + e.message)) || '');
// a file's etag, or '' when there's no such file
// a file's etag (bare, no quotes), '' when there's no such file, null when Blob couldn't say
async function etagOf(path, opts) {
  try { const h = await blob().head(path, opts); return h ? bare(h.etag) || null : ''; }
  catch (e) { return notFound(e) ? '' : null; }
}
function setUp() { return !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN); }
// "yum-7kq2 9ztm…" -> "7KQ29ZTM…" (Artistry: "art-…")
function normKey(k, A) { return String(k || '').toUpperCase().replace(A.prefix, '').replace(/[^0-9A-Z]/g, '').slice(0, 64); }
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const cleanId = id => String(id || '').replace(/[^\w-]/g, '').slice(0, 80);
const iso = d => { try { return new Date(d).toISOString(); } catch (e) { return ''; } };
const put = (opts, contentType) => Object.assign({}, opts, { contentType, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });

async function peopleList(A, opts, fresh) {
  if (PEOPLE[A.people] && !fresh) return PEOPLE[A.people];
  let r = null;
  try { r = await blob().get(ROOT + A.people, Object.assign({ useCache: false }, opts)); }
  catch (e) { if (!/not.?found/i.test((e && (e.name + ' ' + e.message)) || '')) throw e; }
  let list = [];
  if (r && r.statusCode === 200) { try { list = JSON.parse(await new Response(r.stream).text()).people || []; } catch (e) { list = []; } }
  PEOPLE[A.people] = Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
  return PEOPLE[A.people];
}
async function listAll(prefix, opts) {
  const out = []; let cursor;
  for (let i = 0; i < 10; i++) {
    const r = await blob().list(Object.assign({ prefix, limit: 1000 }, opts, cursor ? { cursor } : {}));
    out.push(...(r.blobs || []));
    if (!r.hasMore || !r.cursor) break;
    cursor = r.cursor;
  }
  return out;
}
async function bodyBuffer(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body), 'utf8');
  const chunks = [];
  for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  return Buffer.concat(chunks);
}
async function bodyText(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return JSON.stringify(req.body);
  return (await bodyBuffer(req)).toString('utf8');
}

// ---------- 0.5b, YumYum only ----------
const shaBuf = b => crypto.createHash('sha256').update(b).digest('hex');
const isPre = e => /precondition/i.test((e && (e.name + ' ' + e.message)) || '');
const createOnly = (opts, type) => Object.assign(put(opts, type), { allowOverwrite: false });
const ifMatchPut = (opts, type, etag) => Object.assign(put(opts, type), { ifMatch: quoted(etag) });
async function ySave(req, res, qp, A, home, opts, sv) {
  const text = await bodyText(req);
  if (!text) { res.status(400).json({ ok: false, error: 'The backup was empty.' }); return; }
  if (text.length > MAX_BACKUP) { res.status(413).json({ ok: false, error: 'The backup is too big to send in one piece.' }); return; }
  let o; try { o = JSON.parse(text); } catch (e) { o = null; }
  if (!o || !A.check(o)) { res.status(400).json({ ok: false, error: 'That isn’t a YumYum backup.' }); return; }
  if (sv && (o.syncv !== 3 || typeof o.wid !== 'string' || !o.wid)) { res.status(400).json({ ok: false, error: 'That copy is missing its sync details.' }); return; }
  const want = qp.if == null ? '' : bare(qp.if);
  if (!want) {
    // an unchecked save could wipe out a newer copy: the new app never sends one, an old one is told to update
    if (sv) { res.status(400).json({ ok: false, missingIf: true, error: 'A save has to say which copy it replaces.' }); return; }
    res.status(200).json({ ok: false, error: NO_IF }); return;
  }
  const path = home + 'latest.json', at = new Date().toISOString();
  const conflict = etag => res.status(200).json({ ok: false, conflict: true, etag: etag || '', at, error: 'Your other device just changed something. Getting it first.' });
  if (sv && !(await ensureMarker(home, opts, o, at))) { res.status(200).json(UNKNOWN()); return; }
  let saved;
  try { saved = await blob().put(path, text, want === 'none' ? createOnly(opts, 'application/json') : ifMatchPut(opts, 'application/json', want)); }
  catch (e) {
    // an old app's save that passed the marker check and then waited while the person moved: told to update
    if (!sv) { const m = await etagOf(home + MARKER, opts); if (m === null) { res.status(200).json(UNKNOWN()); return; } if (m) { res.status(200).json({ ok: false, needsUpdate: true, error: NEEDS_UPDATE }); return; } }
    const cur = await etagOf(path, opts);
    if (cur === null) { res.status(200).json(UNKNOWN()); return; }
    if (want === 'none') { if (cur) conflict(cur); else res.status(200).json(UNKNOWN()); return; }
    if (isPre(e)) { conflict(cur === want ? '' : cur); return; } // the cloud says it's the same copy: pull it fresh
    res.status(200).json(UNKNOWN()); return;
  }
  const etag = bare(saved && saved.etag) || await etagOf(path, opts) || '';
  let daily = false;
  if (String(qp.daily || '') === '1') {
    const sday = at.slice(0, 10), dday = /^\d{4}-\d{2}-\d{2}$/.test(String(qp.day || '')) ? String(qp.day) : '';
    const day = dday && Math.abs(Date.parse(dday + 'T00:00:00Z') - Date.parse(sday + 'T00:00:00Z')) <= 864e5 ? dday : sday;
    try { await blob().put(home + 'days/' + day + '.json', text, createOnly(opts, 'application/json')); daily = true; } catch (e) { daily = false; }
    if (daily) {
      try {
        const keep = new Date(Date.parse(sday + 'T00:00:00Z') - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
        const old = (await listAll(home + 'days/', opts)).map(b => b.pathname).sort().reverse().slice(KEEP_DAYS)
          .filter(p => (p.slice((home + 'days/').length).replace(/\.json$/, '')) < keep);
        if (old.length) await blob().del(old, opts);
      } catch (e) {}
    }
  }
  res.status(200).json(Object.assign({ ok: true, at, size: text.length, etag }, A.counts(o), { daily }, sv ? { wid: o.wid } : {}));
}
// the person's move marker must exist before any new-format data is written, so an old app can never pull or
// overwrite it: confirmed here (written create-only when missing); false = can't confirm, so nothing is written.
// A confirmed marker is remembered for 10 minutes per warm function (the marker is never deleted by the app).
const MARKED = new Map();
async function ensureMarker(home, opts, o, at) {
  if (MARKED.get(home) > Date.now() - 10 * 60e3) return true;
  let m = await etagOf(home + MARKER, opts);
  if (m === null) return false;
  if (!m) {
    try { await blob().put(home + MARKER, JSON.stringify({ at, by: { dev: cleanId(o.by && o.by.dev), ver: String((o.by && o.by.ver) || '').slice(0, 20) }, first: true }), createOnly(opts, 'application/json')); m = 'new'; }
    catch (e) { m = await etagOf(home + MARKER, opts); } // written by another request meanwhile (create-only), or not at all
  }
  if (!m) return false;
  MARKED.set(home, Date.now());
  return true;
}
async function yPhoto(req, res, qp, home, opts) {
  const id = cleanId(qp.id);
  if (!id) { res.status(400).json({ ok: false, error: 'Missing the photo id.' }); return; }
  const buf = await bodyBuffer(req);
  if (!buf.length) { res.status(400).json({ ok: false, error: 'The photo was empty.' }); return; }
  if (buf.length > MAX_PHOTO) { res.status(413).json({ ok: false, error: 'That photo is too big.' }); return; }
  const type = /^image\/(jpeg|png|webp|gif)$/.test(String((req.headers || {})['x-photo-type'] || '')) ? String(req.headers['x-photo-type']) : 'image/jpeg';
  const path = home + 'photos/' + id, hash = shaBuf(buf);
  try { await blob().put(path, buf, createOnly(opts, type)); res.status(200).json({ ok: true, id, size: buf.length, hash }); return; }
  catch (e) {
    // already there (this one sent before, its answer lost): it counts only if it's the same picture, byte for byte
    let r = null;
    try { r = await blob().get(path, Object.assign({ useCache: false }, opts)); } catch (e2) { if (!notFound(e2)) { res.status(200).json(UNKNOWN()); return; } }
    if (!r || r.statusCode !== 200 || !r.stream) { res.status(200).json(UNKNOWN()); return; }
    const have = Buffer.from(await new Response(r.stream).arrayBuffer());
    if (shaBuf(have) === hash) { res.status(200).json({ ok: true, id, size: buf.length, hash, existed: true }); return; }
    res.status(200).json({ ok: false, photoMismatch: true, id, error: 'A different photo is already saved under that name.' });
  }
}
async function yPhotoCheck(res, qp, home, opts) {
  const id = cleanId(qp.id);
  if (!id) { res.status(400).json({ ok: false, error: 'Missing the photo id.' }); return; }
  let r = null;
  try { r = await blob().get(home + 'photos/' + id, Object.assign({ useCache: false }, opts)); }
  catch (e) { if (!notFound(e)) { res.status(200).json(UNKNOWN()); return; } }
  if (!r || r.statusCode !== 200 || !r.stream) { res.status(200).json({ ok: false, missing: true, id }); return; }
  const have = Buffer.from(await new Response(r.stream).arrayBuffer());
  res.status(200).json({ ok: true, id, size: have.length, hash: shaBuf(have) });
}
async function yMigrate(res, qp, home, opts) {
  const at = new Date().toISOString();
  const body = JSON.stringify({ at, by: { dev: cleanId(qp.dev), ver: String(qp.ver || '').slice(0, 20) } });
  try { await blob().put(home + MARKER, body, createOnly(opts, 'application/json')); MARKED.set(home, Date.now()); res.status(200).json({ ok: true, migrated: true, at }); }
  catch (e) {
    const m = await etagOf(home + MARKER, opts);
    if (m) { res.status(200).json({ ok: true, migrated: true, already: true, at }); return; }
    res.status(200).json(UNKNOWN());
  }
}
// add a person to the family list without losing anyone another phone added at the same moment
async function peopleJoin(A, opts, hash) {
  for (let i = 0; i < 3; i++) {
    let r = null, etag = '', list = [];
    try { r = await blob().get(ROOT + A.people, Object.assign({ useCache: false }, opts)); }
    catch (e) { if (!notFound(e)) continue; }
    if (r && r.statusCode === 200) {
      etag = bare(r.blob && r.blob.etag);
      try { list = JSON.parse(await new Response(r.stream).text()).people || []; } catch (e) { continue; }
    }
    list = Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
    if (list.indexOf(hash) >= 0) { PEOPLE[A.people] = list; return { ok: true }; }
    if (list.length >= MAX_PEOPLE) return { full: true };
    const next = list.concat([hash]);
    try { await blob().put(ROOT + A.people, JSON.stringify({ people: next }), etag ? ifMatchPut(opts, 'application/json', etag) : createOnly(opts, 'application/json')); PEOPLE[A.people] = next; return { ok: true }; }
    catch (e) { /* someone else changed it, or the answer was lost: read it again */ }
  }
  return {};
}
function plain(e) {
  const m = String((e && e.message) || e || '');
  if (/suspended|limit|quota/i.test(m)) return 'Vercel’s free storage limit was reached. Backups will work again next month.';
  if (/access denied|unauthorized|forbidden|token/i.test(m)) return 'Vercel didn’t let the backup in. The storage may need to be connected to the project again.';
  return 'The backup didn’t go through. It’ll try again later.';
}

module.exports._setBlob = b => { BLOB = b; FAKE = !!b; PEOPLE = {}; };
module.exports.MAX_PEOPLE = MAX_PEOPLE;
