// Zusaetze der iOS-App. index.html haengt sie beim Laden an, die Spieldatei bleibt unveraendert.
(function () {
  // Dateien speichern: in einer Home-Bildschirm-App oeffnet ein Download nur eine Vorschau. Das Teilen-Menue hat "In Dateien sichern".
  const blobs = new Map(), make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = function (b) { const u = make.call(URL, b); if (b instanceof Blob) blobs.set(u, b); return u; };
  URL.revokeObjectURL = function (u) { blobs.delete(u); drop.call(URL, u); };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const blob = this.hasAttribute('download') && blobs.get(this.href);
    if (blob && navigator.canShare) {
      const file = new File([blob], this.download || 'battle-monsters', { type: blob.type.split(';')[0] });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') click.call(this); });
        return;
      }
    }
    click.call(this);
  };

  // Die App fuellt den Bildschirm schon. Das Vollbild des iPads wuerde nur einen Schliessen-Knopf ueber das Spiel legen.
  for (const f of ['requestFullscreen', 'webkitRequestFullscreen']) if (f in Element.prototype) Element.prototype[f] = undefined;

  // Nach einem Anruf oder der Bildschirmsperre haelt iOS den Ton an ("interrupted"). Die naechste Beruehrung weckt ihn.
  const wake = () => { try { if (audioCtx.state !== 'running') audioCtx.resume(); } catch (e) { /* Spiel laedt noch */ } };
  addEventListener('touchend', wake, true);

  // Der Bildschirm bleibt an, solange das Spiel zu sehen ist.
  const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
  document.addEventListener('visibilitychange', awake);
  addEventListener('touchend', awake, { once: true });
  awake();
})();
