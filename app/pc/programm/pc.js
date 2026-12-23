// Zusaetze der PC-Version. Das Programm haengt sie beim Laden an, die Spieldatei bleibt unveraendert.
(function () {
  try { Object.assign(DE_EXACT, { 'EXIT GAME': 'SPIEL BEENDEN', 'Exit the game? Unsaved progress will be lost!': 'Spiel beenden? Was nicht gespeichert ist, ist weg!',
    'DISPLAY': 'ANZEIGE', 'FULLSCREEN': 'VOLLBILD', 'BORDERLESS': 'RANDLOS', 'WINDOW': 'FENSTER',
    'Borderless: a window without a frame that fills the whole screen. F11 switches to the window and back.': 'Randlos: ein Fenster ohne Rahmen, das den ganzen Bildschirm füllt. F11 wechselt zum Fenster und zurück.' }); } catch (e) {}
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

  // OPTIONS > DISPLAY: Vollbild, randloses Fenster oder Fenster. Den Modus kennt main.js (/fenster).
  const lang = document.querySelector('#options-modal [data-lang]'), langRow = lang && lang.parentElement.parentElement;
  if (langRow) {
    const row = document.createElement('div'); row.id = 'pc-display'; row.className = 'bg-slate-950 p-3 border border-slate-700 space-y-2';
    row.innerHTML = '<div class="text-amber-300 font-bold">DISPLAY</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px"></div>'
      + '<p class="text-[8px] text-slate-400 leading-relaxed">Borderless: a window without a frame that fills the whole screen. F11 switches to the window and back.</p>';
    const buttons = [['fullscreen', 'FULLSCREEN'], ['borderless', 'BORDERLESS'], ['window', 'WINDOW']].map(([mode, text]) => {
      const b = button('pc-display-' + mode, text, () => fetch('/fenster', { method: 'POST', body: mode }));
      b.dataset.mode = mode; row.children[1].append(b); return b;
    });
    window.pcShowMode = mode => buttons.forEach(b => {
      b.className = 'rpg-btn py-1 font-bold text-[8px] ' + (b.dataset.mode === mode ? 'bg-amber-700 text-white' : 'bg-slate-800 text-slate-400'); b.style.padding = '6px 2px';
    });
    pcShowMode('');
    fetch('/fenster').then(r => r.json()).then(r => pcShowMode(r.mode)).catch(() => {});
    langRow.after(row);
  }

  // Sehen die Menues einer neuen Spielversion anders aus, kommt der Knopf in die Ecke, damit er nie fehlt.
  if (!list && !last) { const b = button('pc-exit-corner', 'EXIT GAME', ask); b.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;padding:8px;font:10px "Press Start 2P",monospace;color:#f87171;background:#101016;border:1px solid #475569'; document.body.append(b); }
})();
