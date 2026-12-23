// Zusaetze der PC-Version. Das Programm haengt sie beim Laden an, die Spieldatei bleibt unveraendert.
(function () {
  try { Object.assign(DE_EXACT, { 'EXIT GAME': 'SPIEL BEENDEN', 'Exit the game? Unsaved progress will be lost!': 'Spiel beenden? Was nicht gespeichert ist, ist weg!' }); } catch (e) {}
  const quit = () => window.close();
  const ask = () => {
    const text = 'Exit the game? Unsaved progress will be lost!';
    if (typeof gameConfirm === 'function') gameConfirm(text, quit); else if (window.confirm(text)) quit();
  };
  const button = (id, text, onclick) => { const b = document.createElement('button'); b.id = id; b.textContent = text; b.onclick = onclick; return b; };

  const list = document.querySelector('#main-menu-screen .mm-list');
  if (list) { const b = button('pc-exit-main', 'EXIT GAME', quit); b.style.animationDelay = '0.65s'; list.append(b); }

  const last = document.getElementById('menu-main-btn');
  if (last) {
    const b = button('pc-exit-game', '> EXIT GAME', () => { if (typeof toggleTopMenuDropdown === 'function') toggleTopMenuDropdown(false); ask(); });
    b.className = last.className; last.after(b);
  }

  // Sehen die Menues einer neuen Spielversion anders aus, kommt der Knopf in die Ecke, damit er nie fehlt.
  if (!list && !last) { const b = button('pc-exit-corner', 'EXIT GAME', ask); b.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;padding:8px;font:10px "Press Start 2P",monospace;color:#f87171;background:#101016;border:1px solid #475569'; document.body.append(b); }
})();
