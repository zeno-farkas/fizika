// Leckék kész (ready) állapotba tétele a data/status.json-ban – csak ellenőrzött leckéket.
//   node tools/mark-ready.mjs [--unmark] [--journal <journal.jsonl>] <id|id-előtag>...
// Egy lecke akkor lesz ready, ha a check.mjs szerint hibátlan (ok:true), és --journal esetén
// a munkafolyamat végigment rajta: van fix:<id> eredmény, vagy mindhárom review-*:<id> megvan
// és egyikben sincs high/medium észrevétel. Utána lefuttatja a build.mjs-t.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const statusPath = path.join(root, 'data/status.json');
const cur = JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8'));
const status = fs.existsSync(statusPath) ? JSON.parse(fs.readFileSync(statusPath, 'utf8')) : {};

const argv = process.argv.slice(2);
let unmark = false, journal = null; const pats = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--unmark') unmark = true;
  else if (argv[i] === '--journal') journal = argv[++i];
  else pats.push(argv[i]);
}
if (!pats.length) { console.error('Használat: node tools/mark-ready.mjs [--unmark] [--journal <journal.jsonl>] <id|id-előtag>...'); process.exit(2); }

const ids = [];
for (const p of pats) {
  const exact = cur.lessons.find(l => l.id === p);
  const m = exact ? [exact] : cur.lessons.filter(l => l.id.startsWith(p));
  if (!m.length) { console.error(`Nincs ilyen lecke: ${p}`); process.exit(2); }
  ids.push(...m.map(l => l.id));
}

function journalState(file) {
  const lab = {}, res = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (d.type === 'started') lab[d.key] = d.label;
    else if (d.type === 'result' && lab[d.key]) res[lab[d.key]] = d.result;
  }
  return id => {
    if (res[`fix:${id}`]) return [true, 'javítva'];
    const revs = ['physics', 'prereq', 'visual'].map(k => res[`review-${k}:${id}`]);
    if (revs.every(Boolean)) {
      const bad = revs.flatMap(r => r.issues || []).filter(x => x.severity !== 'low').length;
      return bad ? [false, `${bad} high/medium észrevétel javítatlan`] : [true, 'lektorálva, nem kellett javítani'];
    }
    return [false, 'a munkafolyamat nem ért végig rajta'];
  };
}

const rows = [];
if (unmark) {
  for (const id of ids) { delete status[id]; rows.push([id, 'planned', 'visszavonva']); }
} else {
  const js = journal ? journalState(journal) : null;
  const byId = Object.fromEntries(cur.lessons.map(l => [l.id, l]));
  const cand = [];
  for (const id of ids) {
    const f = path.join('lessons', byId[id].level, id + '.html');
    if (!fs.existsSync(path.join(root, f))) { rows.push([id, 'kihagyva', 'nincs fájl']); continue; }
    if (js) { const [ok, why] = js(id); if (!ok) { rows.push([id, 'kihagyva', why]); continue; } }
    cand.push([id, f]);
  }
  if (cand.length) {
    let out;
    try { out = execFileSync('node', [path.join(root, 'tools/check.mjs'), '--json', ...cand.map(c => c[1])], { cwd: root, maxBuffer: 1 << 28 }).toString(); }
    catch (e) { out = e.stdout ? e.stdout.toString() : ''; if (e.status === 2 || !out.trim()) { console.error('A check.mjs nem futott le:', e.message); process.exit(2); } }
    const results = JSON.parse(out);
    const byFile = Object.fromEntries(results.map(r => [r.file, r]));
    for (const [id, f] of cand) {
      const r = byFile[f];
      if (r && r.ok) { status[id] = 'ready'; rows.push([id, 'ready', 'ok']); }
      else rows.push([id, 'kihagyva', r ? `check: ${r.issues.length} hiba – ${r.issues.slice(0, 2).join(' | ').slice(0, 160)}` : 'nincs check-eredmény']);
    }
  }
}
const sorted = Object.fromEntries(Object.keys(status).sort().map(k => [k, status[k]]));
fs.writeFileSync(statusPath, JSON.stringify(sorted, null, 1) + '\n');
for (const [id, st, why] of rows) console.log(`${st.padEnd(9)} ${id}  ${why}`);
execFileSync('node', [path.join(root, 'tools/build.mjs')], { cwd: root, stdio: 'inherit' });
