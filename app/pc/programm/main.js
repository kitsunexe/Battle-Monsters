// Battle Monsters als PC-Programm: zeigt Spiel/battle-monsters.html in einem eigenen Fenster.
// Beim Start holt update.js die neueste Spieldatei von GitHub in den Ordner "Spiel".
const { app, BaseWindow, WebContentsView, screen, protocol, session, dialog, shell, net } = require('electron');
const fs = require('fs');
const path = require('path');
const { updateGame } = require('./update');

// Diese zwei Namen nie aendern: an ihnen haengen die Spielstaende.
const SAVE_FOLDER = 'Battle Monsters';          // %APPDATA%\Battle Monsters
const ORIGIN = 'app://battle-monsters';

app.setPath('userData', path.join(app.getPath('appData'), SAVE_FOLDER));
app.setAppUserModelId('kami.battlemonsters');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

const GAME_FILE = app.isPackaged
  ? path.join(path.dirname(process.execPath), 'Spiel', 'battle-monsters.html')
  : path.join(__dirname, 'Spiel', 'battle-monsters.html');
const WINDOW_FILE = path.join(app.getPath('userData'), 'fenster.json');
const UPDATE_STATE = path.join(app.getPath('userData'), 'update.json');
const UPDATE_LOG = path.join(app.getPath('userData'), 'update.log');
const START_ANYWAY_MS = 20000;   // bei langsamem Internet startet so lange spaeter die alte Version
const ASSETS = { '/pc.js': 'text/javascript', '/font.css': 'text/css', '/latin.woff2': 'font/woff2', '/latin-ext.woff2': 'font/woff2' };
const FONT_IMPORT = /@import url\((['"])https:\/\/fonts\.googleapis\.com\/css2\?family=Press\+Start\+2P[^'"]*\1\)/g;

async function serve(request) {
  const url = new URL(request.url);
  if (url.pathname === '/') {
    // Die Schrift kommt aus dem Programm statt aus dem Internet, pc.js bringt den Knopf EXIT GAME mit.
    const html = (await fs.promises.readFile(GAME_FILE, 'utf8')).replace(FONT_IMPORT, "@import url('/font.css')");
    const end = html.lastIndexOf('</body>'), cut = end < 0 ? html.length : end;
    return new Response(html.slice(0, cut) + '<script src="/pc.js"></script>' + html.slice(cut), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
    });
  }
  if (ASSETS[url.pathname]) {
    return new Response(await fs.promises.readFile(path.join(__dirname, url.pathname.slice(1))), {
      headers: { 'content-type': ASSETS[url.pathname] }
    });
  }
  if (url.pathname === '/fenster') {            // OPTIONS > DISPLAY in pc.js fragt und setzt hier den Fenstermodus
    if (request.method === 'POST') setMode(await request.text());
    return Response.json({ mode });
  }
  return new Response('', { status: 404 });
}

// Fenstermodi: 'fullscreen' = Vollbild, 'borderless' = randloses Fenster ueber den ganzen Bildschirm, 'window' = Fenster mit Rahmen.
const MODES = ['fullscreen', 'borderless', 'window'];
let win = null, view = null;
let mode = 'fullscreen', bigMode = 'fullscreen';   // bigMode: wohin F11 aus dem Fenster zurueckschaltet

function readMode() {
  try {
    const saved = JSON.parse(fs.readFileSync(WINDOW_FILE, 'utf8'));
    if (MODES.includes(saved.big) && saved.big !== 'window') bigMode = saved.big;
    if (MODES.includes(saved.mode)) mode = saved.mode;
    else if (saved.fullscreen === false) mode = 'window';      // Datei aus Version 1.1.0 und aelter
  } catch {}
}

// Ein Fenster kann seinen Rahmen nicht nachtraeglich ablegen. Deshalb gibt es fuer "randlos" ein eigenes,
// und das laufende Spiel (view) zieht ohne Neuladen um.
function openWindow(display) {
  const old = win, borderless = mode === 'borderless', area = display.workArea;
  const width = Math.min(1280, area.width), height = Math.min(800, area.height);
  const place = borderless ? display.bounds
    : { x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height };
  const next = new BaseWindow({
    ...place, title: 'Battle Monsters', backgroundColor: '#050508', autoHideMenuBar: true,
    ...(borderless
      ? { frame: false, thickFrame: false, resizable: false, movable: false, maximizable: false, fullscreenable: false, hasShadow: false, roundedCorners: false }
      : { minWidth: 640, minHeight: 480, fullscreen: mode === 'fullscreen' })
  });
  win = next;
  next.borderless = borderless;
  next.setMenu(null);
  if (borderless) next.setBounds(place);          // noch einmal, falls die Bildschirme verschieden skaliert sind
  if (mode === 'window') next.maximize();
  const fit = () => { if (win === next) { const { width, height } = next.getContentBounds(); view.setBounds({ x: 0, y: 0, width, height }); } };
  next.contentView.addChildView(view);
  fit();
  next.contentView.on('bounds-changed', fit);
  next.on('focus', () => { if (win === next) view.webContents.focus(); });
  next.on('close', event => {
    if (win !== next || view.webContents.isDestroyed()) return;
    event.preventDefault();                       // erst das Spiel ordentlich beenden, 'destroyed' schliesst dann das Fenster
    view.webContents.close({ waitForBeforeUnload: true });   // mit true speichert das Spiel beim Schliessen noch
    setTimeout(() => app.exit(), 5000).unref();   // falls das Spiel haengt
  });
  if (old) old.destroy();
  next.focus();
  view.webContents.focus();
}

function setMode(wanted) {
  if (!win || !MODES.includes(wanted) || wanted === mode) return;
  mode = wanted;
  if (mode !== 'window') bigMode = mode;
  if (win.borderless || mode === 'borderless') {
    openWindow(screen.getDisplayMatching(win.getBounds()));
  } else {
    win.setFullScreen(mode === 'fullscreen');
    if (mode === 'window') win.maximize();
  }
  try { fs.writeFileSync(WINDOW_FILE, JSON.stringify({ mode, big: bigMode })); } catch {}
  view.webContents.executeJavaScript(`window.pcShowMode && pcShowMode('${mode}')`).catch(() => {});
}

function createWindow() {
  view = new WebContentsView({
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false }
  });
  view.setBackgroundColor('#050508');
  const wc = view.webContents;
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { event.preventDefault(); setMode(mode === 'window' ? bigMode : 'window'); }
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (event, url) => { if (!url.startsWith(ORIGIN + '/')) event.preventDefault(); });
  wc.on('destroyed', () => { const last = win; win = null; if (last && !last.isDestroyed()) last.destroy(); });
  // Aufloesung oder Skalierung geaendert: das randlose Fenster wieder genau auf den Bildschirm legen.
  screen.on('display-metrics-changed', () => { if (win && win.borderless) win.setBounds(screen.getDisplayMatching(win.getBounds()).bounds); });

  readMode();
  openWindow(screen.getPrimaryDisplay());
  start();
}

// Erst nach einem Update suchen, dann das Spiel laden. Dauert das Laden zu lange, laeuft es im
// Hintergrund weiter und gilt ab dem naechsten Start.
async function start() {
  const de = app.getLocale().startsWith('de');
  const splash = text => 'data:text/html;charset=utf-8,' + encodeURIComponent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:#050508;color:#fbbf24;font:20px monospace">${text}</body>`);
  const log = text => { try { fs.writeFileSync(UPDATE_LOG, new Date().toISOString() + ' ' + text + '\n'); } catch {} };
  const update = updateGame({
    fetch: net.fetch, gameFile: GAME_FILE, stateFile: UPDATE_STATE, log,
    onFound: () => { if (win && !view.webContents.getURL().startsWith(ORIGIN)) view.webContents.loadURL(splash(de ? 'Neue Version wird geladen ...' : 'Loading new version ...')).catch(() => {}); }
  });
  await Promise.race([update, new Promise(done => setTimeout(done, START_ANYWAY_MS))]);
  if (win) view.webContents.loadURL(ORIGIN + '/').catch(() => {});
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    if (!fs.existsSync(GAME_FILE)) {
      dialog.showErrorBox('Battle Monsters', 'Die Spieldatei fehlt:\n' + GAME_FILE + '\n\nBitte das ZIP ganz entpacken und den Ordner zusammenlassen.');
      app.quit();
      return;
    }
    const ses = session.defaultSession;
    ses.setSpellCheckerEnabled(false);          // sonst laedt Chromium Woerterbuecher aus dem Internet
    protocol.handle('app', serve);
    // Vollbild macht das Programm selbst (F11), damit Esc im Spiel nur das Menue oeffnet.
    ses.setPermissionRequestHandler((wc, permission, done) => done(permission === 'clipboard-sanitized-write'));
    // Spielstaende laufend auf die Festplatte schreiben, auch falls der PC abstuerzt.
    setInterval(() => ses.flushStorageData(), 5000);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
