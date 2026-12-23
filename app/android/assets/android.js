// Zusaetze der Android-App. Sie werden beim Laden angehaengt, die Spieldatei bleibt unveraendert.
(function () {
  // Dateien speichern: eine WebView kann blob-Downloads nicht selbst.
  const blobs = new Map(), make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = function (b) { const u = make.call(URL, b); if (b instanceof Blob) blobs.set(u, b); return u; };
  URL.revokeObjectURL = function (u) { blobs.delete(u); drop.call(URL, u); };
  const save = a => {
    const blob = a.hasAttribute('download') && blobs.get(a.href);
    if (!blob) return false;
    const r = new FileReader();
    r.onload = () => BMAndroid.save(a.download || 'battle-monsters', blob.type.split(';')[0], r.result.slice(r.result.indexOf(',') + 1));
    r.readAsDataURL(blob);
    return true;
  };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!save(this)) click.call(this); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[download]'); if (a && save(a)) e.preventDefault(); }, true);

  if (!navigator.share) navigator.share = d => BMAndroid.share(d.title || '', d.text || d.url || '') ? Promise.resolve() : Promise.reject(new Error('share'));

  // Zurueck-Taste: true, wenn das Spiel auf Esc reagiert hat.
  window.bmBack = () => {
    const key = type => new KeyboardEvent(type, { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true });
    const target = document.activeElement || document.body, handled = !target.dispatchEvent(key('keydown'));
    target.dispatchEvent(key('keyup'));
    return handled;
  };
})();
