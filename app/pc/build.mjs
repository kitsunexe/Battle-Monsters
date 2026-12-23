// node build.mjs <electron-win32-x64.zip> <battle-monsters.html> <Zielordner>   (braucht: npm i resedit, unzip)
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
import * as ResEdit from 'resedit';
const [zip, game, out] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url));
if (fs.existsSync(out)) throw new Error('Zielordner gibt es schon: ' + out);
fs.mkdirSync(out, { recursive: true });
execFileSync('unzip', ['-q', zip, '-d', out]);
for (const f of fs.readdirSync(path.join(out, 'locales'))) if (!['de.pak', 'en-US.pak'].includes(f)) fs.rmSync(path.join(out, 'locales', f));
fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true });
fs.cpSync(path.join(here, 'programm'), path.join(out, 'resources', 'app'), { recursive: true, filter: s => path.basename(s) !== 'Spiel' });
fs.mkdirSync(path.join(out, 'Spiel')); fs.copyFileSync(game, path.join(out, 'Spiel', 'battle-monsters.html'));
fs.copyFileSync(path.join(here, 'LIESMICH.txt'), path.join(out, 'LIESMICH.txt'));
fs.copyFileSync(path.join(here, 'icon.ico'), path.join(out, 'Fuchs.ico'));   // fuer die Desktop-Verknuepfung
const version = JSON.parse(fs.readFileSync(path.join(here, 'programm', 'package.json'))).version, v = version.split('.').map(Number);
const exe = ResEdit.NtExecutable.from(fs.readFileSync(path.join(out, 'electron.exe'))), res = ResEdit.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(here, 'icon.ico')));
const g = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0], L = vi.getAllLanguagesForStringValues()[0];
vi.setFileVersion(...v, 0); vi.setProductVersion(...v, 0);
vi.setStringValues(L, { ProductName: 'Battle Monsters', FileDescription: 'Battle Monsters', CompanyName: 'kami', InternalName: 'Battle Monsters', OriginalFilename: 'Battle Monsters.exe', LegalCopyright: '', FileVersion: version, ProductVersion: version });
vi.outputToResourceEntries(res.entries); res.outputResource(exe);
fs.writeFileSync(path.join(out, 'Battle Monsters.exe'), Buffer.from(exe.generate())); fs.rmSync(path.join(out, 'electron.exe'));
