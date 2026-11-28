// Tanterv (data/curriculum.json) + státusz (data/status.json) → assets/js/curriculum.js
// Egy lecke akkor "available" (a nyitóoldalon és a linkekben elérhető), ha a státusza "ready"
// ÉS a fájlja létezik. A lektorálatlan vázlatok (planned) így nem jelennek meg késznek.
// Státuszt csak a tools/mark-ready.mjs írjon.   Futtatás:  node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cur = JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8'));
const statusPath = path.join(root, 'data/status.json');
const status = fs.existsSync(statusPath) ? JSON.parse(fs.readFileSync(statusPath, 'utf8')) : {};
const ids = new Set();
const problems = [];
const drafts = [];
cur.lessons.forEach(l => {
  if (ids.has(l.id)) problems.push(`duplikált id: ${l.id}`);
  for (const p of l.prereqs || []) if (!ids.has(p)) problems.push(`${l.id}: a(z) ${p} előfeltétel nem korábbi lecke`);
  ids.add(l.id);
  const file = path.join(root, 'lessons', l.level, l.id + '.html');
  const exists = fs.existsSync(file);
  l.status = status[l.id] === 'ready' ? 'ready' : 'planned';
  l.available = l.status === 'ready' && exists;
  if (l.status === 'ready' && !exists) problems.push(`${l.id}: ready, de nincs fájl`);
  if (l.status !== 'ready' && exists) drafts.push(l.id);
  if (l.available) l.exercises = (fs.readFileSync(file, 'utf8').match(/class="exercise[ "]/g) || []).length;
});
for (const id of Object.keys(status)) if (!ids.has(id)) problems.push(`status.json: ismeretlen id: ${id}`);
const out = '/* GENERÁLT FÁJL – ne szerkeszd kézzel. Forrás: data/curriculum.json + data/status.json, generátor: tools/build.mjs */\n'
  + 'window.CURRICULUM = ' + JSON.stringify(cur, null, 1) + ';\n';
fs.writeFileSync(path.join(root, 'assets/js/curriculum.js'), out);
const n = cur.lessons.filter(l => l.available).length;
console.log(`curriculum.js: ${cur.lessons.length} lecke, ebből ${n} kész (ready), ${drafts.length} vázlat (planned, de a fájl létezik).`);
if (drafts.length) console.log(`  vázlatok: ${drafts.slice(0, 10).join(', ')}${drafts.length > 10 ? ` … (+${drafts.length - 10})` : ''}`);
if (problems.length) { console.log('PROBLÉMÁK:\n  ' + problems.join('\n  ')); process.exitCode = 1; }
