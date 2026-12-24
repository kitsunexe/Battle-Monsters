// node tests/update.js <battle-monsters.html>   Prueft die Spieldatei und die Update-Suche gegen einen kleinen Testserver.
const assert = require('assert'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const game = fs.readFileSync(process.argv[2]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')), gameFile = path.join(dir, 'spiel.html'), stateFile = path.join(dir, 'update.json');
let body = game, etag = '"1"', status = 200;
const server = http.createServer((req, res) => {
  if (status !== 200) { res.writeHead(status); return res.end(); }
  if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
  res.writeHead(200, { etag }); res.end(body);
}).listen(0, async () => {
  process.env.BM_UPDATE_URL = `http://127.0.0.1:${server.address().port}/`;
  const { updateGame, looksComplete } = require('../desktop/programm/update');
  const run = () => updateGame({ fetch, gameFile, stateFile }), now = () => fs.readFileSync(gameFile);
  assert(looksComplete(game), 'Die Spieldatei ist unvollstaendig');
  fs.writeFileSync(gameFile, 'alt');
  assert.equal(await run(), true); assert(now().equals(game));
  assert.equal(await run(), false);
  fs.writeFileSync(gameFile, 'von Hand');                       // gleiche Version auf GitHub: Datei von Hand bleibt
  assert.equal(await run(), false); assert.equal(now().toString(), 'von Hand');
  etag = '"1b"'; assert.equal(await run(), false); assert.equal(now().toString(), 'von Hand');
  body = Buffer.concat([game, Buffer.from('\n')]); etag = '"2"';
  assert.equal(await run(), true); assert(now().equals(body));
  body = game.subarray(0, 3000000); etag = '"3"';               // abgeschnitten: alte Version bleibt
  assert.equal(await run(), false); assert.equal(now().length, game.length + 1);
  status = 500; assert.equal(await run(), false); assert.equal(now().length, game.length + 1);
  server.close(); server.closeAllConnections(); fs.rmSync(dir, { recursive: true });
  console.log('Update-Suche in Ordnung');
});
