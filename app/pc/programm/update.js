// Holt beim Start die neueste Spieldatei von GitHub. Ohne Internet startet einfach die vorhandene.
const fs = require('fs');
const crypto = require('crypto');

const GAME_URL = process.env.BM_UPDATE_URL || 'https://raw.githubusercontent.com/kitsunexe/Battle-Monsters/main/battle-monsters.html';
const ANSWER_MS = 6000;    // so lange auf eine Antwort von GitHub warten
const STALL_MS = 15000;    // Abbruch, wenn so lange nichts mehr ankommt

// Nur eine vollstaendige Spieldatei darf die alte ersetzen.
function looksComplete(buf) {
  return buf.length > 1000000
    && buf.subarray(0, 5000).toString('utf8').includes('<title>Battle Monsters')
    && buf.subarray(-200).toString('utf8').trimEnd().endsWith('</html>');
}

// Ergebnis: true, wenn eine neue Version eingesetzt wurde. Wirft nie.
async function updateGame({ fetch, gameFile, stateFile, onFound = () => {}, log = () => {} }) {
  const stop = new AbortController();
  let timer = setTimeout(() => stop.abort(), ANSWER_MS);
  const temp = gameFile + '.neu';
  try {
    let state = {};
    try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch {}
    const res = await fetch(GAME_URL, { signal: stop.signal, cache: 'no-store', headers: state.etag ? { 'If-None-Match': state.etag } : {} });
    if (res.status === 304) return false;
    if (!res.ok) throw new Error('GitHub antwortet mit ' + res.status);
    onFound();
    const parts = [];
    for await (const part of res.body) {
      clearTimeout(timer); timer = setTimeout(() => stop.abort(), STALL_MS);
      parts.push(Buffer.from(part));
    }
    const buf = Buffer.concat(parts);
    if (!looksComplete(buf)) throw new Error('Die geladene Datei ist unvollstaendig');
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    // Auf GitHub liegt noch dieselbe Version wie beim letzten Mal: eine von Hand eingesetzte Datei bleibt.
    const isNew = sha !== state.sha;
    if (isNew) {
      fs.writeFileSync(temp, buf);
      fs.renameSync(temp, gameFile);
    }
    fs.writeFileSync(stateFile, JSON.stringify({ etag: res.headers.get('etag'), sha, date: new Date().toISOString() }));
    log(isNew ? 'Neue Version eingesetzt: ' + sha.slice(0, 12) : 'Keine neue Version');
    return isNew;
  } catch (e) {
    log('Kein Update: ' + e.message);
    try { fs.rmSync(temp, { force: true }); } catch {}
    return false;
  } finally { clearTimeout(timer); }
}

module.exports = { updateGame, looksComplete };
