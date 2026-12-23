// Battle Monsters als PC-Programm: zeigt Spiel/battle-monsters.html in einem eigenen Fenster.
// Beim Start holt update.js die neueste Spieldatei von GitHub in den Ordner "Spiel".
const { app, BrowserWindow, protocol, session, dialog, shell, net } = require('electron');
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
  return new Response('', { status: 404 });
}

let win = null;

function readFullscreen() {
  try { return JSON.parse(fs.readFileSync(WINDOW_FILE, 'utf8')).fullscreen !== false; } catch { return true; }
}
function toggleFullscreen() {
  const on = !win.isFullScreen();
  win.setFullScreen(on);
  if (!on) win.maximize();
  try { fs.writeFileSync(WINDOW_FILE, JSON.stringify({ fullscreen: on })); } catch {}
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 640, minHeight: 480,
    title: 'Battle Monsters', backgroundColor: '#050508', autoHideMenuBar: true,
    fullscreen: readFullscreen(),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false }
  });
  win.setMenu(null);
  if (!win.isFullScreen() && !readFullscreen()) win.maximize();

  const wc = win.webContents;
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { event.preventDefault(); toggleFullscreen(); }
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (event, url) => { if (!url.startsWith(ORIGIN + '/')) event.preventDefault(); });
  win.on('closed', () => { win = null; });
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
    onFound: () => { if (win && !win.webContents.getURL().startsWith(ORIGIN)) win.loadURL(splash(de ? 'Neue Version wird geladen ...' : 'Loading new version ...')).catch(() => {}); }
  });
  await Promise.race([update, new Promise(done => setTimeout(done, START_ANYWAY_MS))]);
  if (win) win.loadURL(ORIGIN + '/').catch(() => {});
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
