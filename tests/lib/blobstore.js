// A pretend Vercel Blob store for the backup tests, following the behavior Vercel documents and the @vercel/blob SDK
// (2.9.0) implements. It's shared by tests/backup.contract.test.js now and the 0.5b sync tests later.
//
// Documented behavior it follows (vercel.com/docs/vercel-blob, read Dec 20, 2026):
// - put() to an existing pathname fails unless allowOverwrite is true (create-only by default).
// - put(..., {ifMatch}) only succeeds if the blob's ETag still matches; otherwise BlobPreconditionFailedError.
//   (The SDK turns allowOverwrite on by itself when ifMatch is given, and refuses ifMatch with allowOverwrite:false.)
// - get(..., {ifNoneMatch}) answers 304 with no body when the ETag matches.
// - head() of a missing blob throws BlobNotFoundError.
// Not documented, so these are switches the tests turn on to show what would happen:
// - atomic:false   checks and writes happen with a pause between them, so two writes can interleave (a store whose
//                  conditional write isn't atomic).
// - fail(op, how)  the next call of that op fails: 'network' (nothing happens, the SDK would retry), 'unknown' (an error
//                  from the store), 'landed-lost' (put: the write happens but the answer is lost; the SDK then retries
//                  the same request, which for a conditional write comes back as precondition failed),
//                  'precondition' (put: storage says the copy changed although it didn't: an inconsistent answer).
// - fail(op, how, match)  as above, but only for a path containing `match` (e.g. 'migrated.json').
// - hold(op, match)  the next call of that op on a path containing `match` waits, right before it touches the file,
//                  until the returned release() is called (a request paused mid-flight).
// The exact error text Vercel uses for "already exists" is UNCONFIRMED; tests match on the error name only.
function makeStore(opts) {
  opts = Object.assign({ atomic: true }, opts || {});
  const files = new Map(), ops = [], failures = [], holds = [];
  let n = 0;
  const tick = () => new Promise(r => setImmediate(r));
  const err = (name, msg) => Object.assign(new Error(msg), { name });
  const takeFail = (op, p) => { const i = failures.findIndex(f => f.op === op && (!f.match || String(p).indexOf(f.match) >= 0)); return i < 0 ? null : failures.splice(i, 1)[0].how; };
  const waitHold = async (op, p) => { const i = holds.findIndex(h => h.op === op && String(p).indexOf(h.match) >= 0); if (i < 0) return; const h = holds.splice(i, 1)[0]; h.reached(); await h.gate; };
  const quoted = e => '"' + e + '"';
  const store = {
    files, ops,
    fail(op, how, match) { failures.push({ op, how, match }); return store; },
    clearFails() { failures.length = 0; return store; },
    hold(op, match) { let release, reached; const gate = new Promise(r => { release = r; }); const at = new Promise(r => { reached = r; }); holds.push({ op, match, gate, reached }); return { release, reached: at }; },
    etag(p) { const f = files.get(p); return f ? f.etag : null; },
    text(p) { const f = files.get(p); return f ? f.body.toString() : null; },
    async put(p, body, o) {
      o = o || {};
      ops.push('put ' + p + (o.ifMatch ? ' ifMatch' : '') + (o.allowOverwrite === false ? ' createOnly' : o.allowOverwrite ? ' overwrite' : ''));
      if (o.ifMatch && o.allowOverwrite === false) throw err('BlobError', 'ifMatch and allowOverwrite: false are contradictory.');
      await waitHold('put', p);
      const how = takeFail('put', p);
      if (how === 'network' || how === 'unknown') throw err(how === 'network' ? 'TypeError' : 'BlobUnknownError', how === 'network' ? 'fetch failed' : 'Unknown error');
      if (how === 'precondition') throw err('BlobPreconditionFailedError', 'Precondition failed: ETag mismatch.');
      const check = () => {
        const cur = files.get(p);
        if (o.ifMatch) { if (!cur || quoted(cur.etag) !== o.ifMatch) throw err('BlobPreconditionFailedError', 'Precondition failed: ETag mismatch.'); }
        else if (!o.allowOverwrite && cur) throw err('BlobError', 'This blob already exists');
      };
      check();
      if (!opts.atomic) await tick();
      const write = () => { const etag = 'e' + (++n); files.set(p, { body: Buffer.isBuffer(body) ? body : Buffer.from(String(body)), contentType: o.contentType, uploadedAt: new Date(Date.now() + n), etag }); return etag; };
      const etag = write();
      if (how === 'landed-lost') {
        // the SDK retries the same request; a conditional one now fails because our own write changed the ETag
        if (o.ifMatch) throw err('BlobPreconditionFailedError', 'Precondition failed: ETag mismatch.');
        if (!o.allowOverwrite) throw err('BlobError', 'This blob already exists');
      }
      return { pathname: p, etag: quoted(etag) };
    },
    async get(p, o) {
      o = o || {};
      ops.push('get ' + p + (o.ifNoneMatch ? ' ifNoneMatch' : ''));
      await waitHold('get', p);
      const how = takeFail('get', p); if (how) throw err('BlobUnknownError', 'Unknown error');
      const f = files.get(p); if (!f) return null;
      if (o.ifNoneMatch && o.ifNoneMatch === quoted(f.etag)) return { statusCode: 304, stream: null, blob: { etag: quoted(f.etag) } };
      return { statusCode: 200, stream: new Response(f.body).body, blob: { contentType: f.contentType, etag: quoted(f.etag), size: f.body.length } };
    },
    async head(p) {
      ops.push('head ' + p);
      await waitHold('head', p);
      const how = takeFail('head', p); if (how) throw err('BlobUnknownError', 'Unknown error');
      const f = files.get(p); if (!f) throw err('BlobNotFoundError', 'The requested blob does not exist');
      return { size: f.body.length, uploadedAt: f.uploadedAt, etag: quoted(f.etag) };
    },
    async list(o) {
      ops.push('list ' + o.prefix);
      return { blobs: Array.from(files.keys()).filter(k => k.indexOf(o.prefix) === 0).map(k => ({ pathname: k, size: files.get(k).body.length, uploadedAt: files.get(k).uploadedAt })), hasMore: false };
    },
    async del(l) { [].concat(l).forEach(k => { ops.push('del ' + k); files.delete(k); }); }
  };
  return store;
}

// Calls a backup handler like Vercel would, and resolves with {status, body (parsed JSON or text), headers}.
function call(api, { method = 'GET', query = {}, headers = {}, body } = {}) {
  return new Promise(resolve => {
    const res = { code: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; },
      json(o) { resolve({ status: this.code, body: o, headers: this.h }); }, send(b) { resolve({ status: this.code, body: b, headers: this.h }); }, end() { resolve({ status: this.code, body: null, headers: this.h }); } };
    Promise.resolve(api({ method, query, headers: Object.assign({ origin: 'https://djvas1975.github.io' }, headers), body }, res)).catch(e => resolve({ status: 'threw', body: String(e) }));
  });
}

module.exports = { makeStore, call };
