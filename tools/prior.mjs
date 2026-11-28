// Mit tud a tanuló egy adott lecke előtt?   node tools/prior.mjs <lecke-id | egyedi id-előtag> [--full]
// Kiírja: a lecke tantervi adatait, a teljes (tranzitív) előfeltétel-láncot,
// és az összes korábbi lecke címét + bevezetett fogalmait (--full nélkül csak az
// azonos és alacsonyabb szintek tömörítve, a lánc részletesen), végül a későbbi
// leckéket, amelyek anyagát nem szabad előre venni (közvetlen ráépülők, azonos témakör).
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const C = JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8'));
const arg = process.argv.slice(2).find(a => !a.startsWith('--')); const full = process.argv.includes('--full');
if (!arg) { console.error('Használat: node tools/prior.mjs <lecke-id vagy egyedi id-előtag, pl. L1-csill-01> [--full]'); process.exit(2); }
// pontos id, különben egyedi előtag (pl. „L1-csill-01” → L1-csill-01-fold-hold-naprendszer)
let idx = C.lessons.findIndex(l => l.id === arg);
if (idx < 0) {
  const cand = C.lessons.filter(l => l.id.startsWith(arg));
  if (cand.length > 1) { console.error(`Nem egyértelmű: „${arg}” – ${cand.length} lecke illik rá:\n` + cand.map(l => `  ${l.id} – ${l.title}`).join('\n')); process.exit(1); }
  if (!cand.length) { console.error('Nincs ilyen lecke: ' + arg); process.exit(1); }
  idx = C.lessons.indexOf(cand[0]);
}
const id = C.lessons[idx].id;
const L = C.lessons[idx], by = Object.fromEntries(C.lessons.map(l => [l.id, l]));
const chain = new Set(); const walk = i => { for (const p of by[i].prereqs) if (!chain.has(p)) { chain.add(p); walk(p); } }; walk(id);
const exists = l => fs.existsSync(path.join(root, 'lessons', l.level, l.id + '.html'));
const lv = C.levels.find(x => x.id === L.level);
console.log(`# ${L.id} – ${L.title}\nSzint: ${lv.id} ${lv.name} (${lv.audience})\nBelépő matematika a szinten: ${lv.mathAssumed}\n`);
console.log(`Összefoglaló: ${L.summary}\nKözvetlen előfeltételek: ${L.prereqs.join(', ') || '–'}\nBevezetendő fogalmak: ${L.concepts.join('; ')}\nTámaszkodhat: ${L.uses.join('; ')}\nVázlat:\n${L.outline.map(o => '  - ' + o).join('\n')}\n`);
console.log(`## Előfeltétel-lánc (tranzitív, ${chain.size} lecke) – ezek fogalmai biztosan ismertek`);
for (const l of C.lessons.slice(0, idx)) if (chain.has(l.id)) console.log(`- ${l.id}${exists(l) ? ' [kész: lessons/' + l.level + '/' + l.id + '.html]' : ''} – ${l.title}: ${l.concepts.join('; ')}`);
console.log(`\n## Minden további korábbi lecke (tájékoztató – ami nincs az előfeltétel-láncban, azt helyben el kell magyarázni vagy jelezni kell (curriculumNotes; amíg a kimeneti sémában nincs ilyen mező: frameworkNotes))`);
for (const l of C.lessons.slice(0, idx)) if (!chain.has(l.id)) console.log(full ? `- ${l.id} – ${l.title}: ${l.concepts.join('; ')}` : `- ${l.id} – ${l.title}`);
const next = C.lessons.slice(idx + 1).filter(l => l.prereqs.includes(id));
console.log(`\n## Erre a leckére közvetlenül épülő későbbi leckék (ezeknek kell majd az itt tanított tudás)\n${next.map(l => `- ${l.id} – ${l.title}: ${l.uses.join('; ')}`).join('\n') || '–'}`);
console.log(`\n## Erre a leckére épül (ne vedd előre az anyagukat):\n${next.map(l => `- ${l.id} – ${l.title}: ${l.concepts.join('; ')}`).join('\n') || '–'}`);
const sameTopicLater = C.lessons.slice(idx + 1).filter(l => l.topic === L.topic);
console.log(`\n## Ugyanebben a témakörben később jövő leckék – az anyagukat NE használd, ne vedd előre:\n${sameTopicLater.map(l => `- ${l.id} – ${l.title}: ${l.concepts.join('; ')}`).join('\n') || '–'}`);
