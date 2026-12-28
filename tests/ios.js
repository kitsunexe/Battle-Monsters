// node tests/ios.js [chromium|webkit] [Bilderordner]   Prueft die iOS-App im Browser: erster Start, Update, abgeschnittene Datei, ohne Internet, Spielstaende.
// Braucht: npm install --no-save playwright
const assert = require('assert'), fs = require('fs'), http = require('http'), path = require('path');
const pw = require('playwright'), engine = process.argv[2] || 'chromium', shots = process.argv[3];
const root = path.join(__dirname, '..'), game = fs.readFileSync(path.join(root, 'battle-monsters.html'));
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let body = game, etag = '"1"', online = true, sent = [];
const server = http.createServer((req, res) => {
  if (!online) return req.socket.destroy();
  const name = decodeURI(req.url.split('?')[0]).replace('/Battle-Monsters/', '');
  if (name === 'battle-monsters.html') {
    const same = req.headers['if-none-match'] === etag;
    sent.push(same ? 304 : 200);
    res.writeHead(same ? 304 : 200, { etag, 'content-type': 'text/html' });
    return res.end(same ? undefined : body);
  }
  const file = path.join(root, name.endsWith('/') ? name + 'index.html' : name);
  if (!file.startsWith(path.join(root, 'ios')) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[file.split('.').pop()] || 'text/plain' }); res.end(fs.readFileSync(file));
}).listen(0, '127.0.0.1', async () => {
  const url = `http://localhost:${server.address().port}/Battle-Monsters/ios/`;
  const browser = await pw[engine].launch();
  try {
    const { defaultBrowserType, ...phone } = pw.devices['iPhone 15'];
    const context = await browser.newContext({ ...phone, locale: 'de-DE' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const shot = name => shots && page.screenshot({ path: path.join(shots, `${engine}-${name}.png`) });
    const open = async () => {
      sent = [];
      await page.goto(url + '?app');
      await page.waitForURL('**/spiel.html', { timeout: 60000 });
      await page.waitForFunction(() => document.readyState === 'complete' && document.querySelector('#main-menu-screen'), null, { timeout: 60000 });
    };
    const mark = () => page.evaluate(() => fetch('spiel.html').then(r => r.text()).then(t => t.length));

    await page.goto(url); await page.waitForSelector('#install li'); await shot('anleitung');
    await open(); assert.deepEqual(sent, [200]); await page.waitForTimeout(6000); await shot('menue');
    assert(await page.evaluate(() => document.fonts.check("12px 'Press Start 2P'")), 'Schrift fehlt');
    assert(await page.evaluate(() => document.body.classList.contains('brainrot')), 'Handy-Ansicht ist nicht an');
    const first = await mark();
    await page.evaluate(() => localStorage.setItem('bm_test', 'bleibt'));
    await open(); assert.deepEqual(sent, [304], 'ohne neue Version wird nichts geladen');

    body = Buffer.concat([game, Buffer.from('\n<!-- neu --></html>')]); etag = '"2"';
    await open(); assert.deepEqual(sent, [200]); const second = await mark(); assert(second > first, 'Update fehlt');
    body = game.subarray(0, 3000000); etag = '"3"';
    await open(); assert.equal(await mark(), second, 'abgeschnittene Datei wurde uebernommen');
    online = false;
    await open(); assert.equal(await mark(), second, 'ohne Internet startet das Spiel nicht');
    assert.equal(await page.evaluate(() => localStorage.getItem('bm_test')), 'bleibt');

    // Sichern geht ueber das Teilen-Menue
    const shared = await page.evaluate(async () => {
      let got = null;
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { value: async d => { got = d.files[0]; }, configurable: true });
      localStorage.setItem('bm_monsters_slot_1', '{"test":1}');
      openBackupModal(); downloadBackup();
      return got && { name: got.name, text: await got.text() };
    });
    assert(shared && /^battle-monsters-.*\.json$/.test(shared.name) && shared.text.length > 2, 'Sicherung kam nicht im Teilen-Menue an');
    await shot('sichern');
    await page.setViewportSize({ width: 734, height: 343 }); await open(); await page.waitForTimeout(6000); await shot('quer');
    assert.deepEqual(errors, []);
    console.log(`iOS-App in Ordnung (${engine})`);
  } catch (e) { console.error(e); process.exitCode = 1; }
  await browser.close(); server.close(); server.closeAllConnections();
});
