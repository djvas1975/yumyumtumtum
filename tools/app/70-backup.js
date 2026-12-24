/* ---------- backup ---------- */
async function exportBackup(){
  toast('Putting your backup together…');
  const recs = [];
  for (const r of list()) {
    const o = Object.assign({}, r);
    if (r.photoKey && IDB.db) { try { const b = await IDB.get('photos', r.photoKey); if (b) o.photoData = await blobToDataURL(b); } catch (e) {} }
    else if (r.photoId) { try { const res = await fetch('/_blob/' + r.photoId); if (res.ok) o.photoData = await blobToDataURL(await res.blob()); } catch (e) {} }
    delete o.photoKey;
    recs.push(o);
  }
  const data = JSON.stringify({app:'yumyumtumtum', version:1, exportedAt:now(), settings:Store.settings, collections:Array.from(Store.cols.values()), recipes:recs});
  const name = 'yumyum-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  if (Store.downloads) {
    try { await Store.downloads.save({filename:name, data:data}); toast('Backup saved'); }
    catch (e) { if (!(e && e.code === 'declined')) toast("Couldn't save the backup. Try again in a moment."); else hideToast(); }
    return;
  }
  if (window.top === window) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type:'application/json'})); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Backup saved');
    return;
  }
  toast('Downloading a backup is not available in this view.');
}
