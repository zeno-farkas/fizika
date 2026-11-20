// Tanterv (data/curriculum.json) → assets/js/curriculum.js, "available" jelöléssel
// a ténylegesen létező leckefájlok alapján.  Futtatás:  node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cur = JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8'));
const ids = new Set();
const problems = [];
cur.lessons.forEach((l, i) => {
  if (ids.has(l.id)) problems.push(`duplikált id: ${l.id}`);
  for (const p of l.prereqs || []) if (!ids.has(p)) problems.push(`${l.id}: a(z) ${p} előfeltétel nem korábbi lecke`);
  ids.add(l.id);
  l.available = fs.existsSync(path.join(root, 'lessons', l.level, l.id + '.html'));
});
const out = '/* GENERÁLT FÁJL – ne szerkeszd kézzel. Forrás: data/curriculum.json, generátor: tools/build.mjs */\n'
  + 'window.CURRICULUM = ' + JSON.stringify(cur, null, 1) + ';\n';
fs.writeFileSync(path.join(root, 'assets/js/curriculum.js'), out);
const n = cur.lessons.filter(l => l.available).length;
console.log(`curriculum.js: ${cur.lessons.length} lecke, ebből ${n} elkészült.`);
if (problems.length) { console.log('PROBLÉMÁK:\n  ' + problems.join('\n  ')); process.exitCode = 1; }
