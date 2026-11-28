// data-key pótlása a gyakorló feladatokon (egyszeri átállás + utólagos pótlás; többször futtatva sem árt).
//
//   node tools/add-datakeys.mjs                 minden lecke (lessons/L1..L5/*.html)
//   node tools/add-datakeys.mjs L1-mech-08 …    megadott leckék (lecke-id, egyedi id-előtag vagy fájl)
//   --dry                                       nem ír semmit, csak kiírja, mit változtatna
//
// Szabály (docs/AUTHORING.md, „Feladatok”): a data-key a feladat állandó azonosítója a leckén belül
// (egész 1–64, egyedi). Ha a leckében egyetlen feladatnak sincs kulcsa, dokumentumsorrendben 1, 2, 3 …
// kulcsot kap mindegyik. Ha már vannak kulcsok, a meglévőkhöz NEM nyúl, a hiányzók sorrendben a
// legnagyobb + 1, + 2 … kulcsot kapják (és ezt figyelmeztetésként kiírja, mert kézi beszúrásra utal).
// Csak a `<div class="exercise" …>` nyitótagot módosítja (a class attribútum után szúrja be a data-key-t), mást nem.
//
// Kilépési kód: 0 = rendben, 1 = egy fájl nem javítható automatikusan (pl. 64-nél nagyobb kulcs kellene,
// vagy hibás/ismétlődő meglévő kulcs), 2 = hibás hívás.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2);
const KNOWN = ['--dry'];
const badOpt = argv.filter(a => a.startsWith('--') && !KNOWN.includes(a));
if (badOpt.length) { console.error(`Ismeretlen kapcsoló: ${badOpt.join(' ')} (ismert: ${KNOWN.join(' ')})`); process.exit(2); }
const DRY = argv.includes('--dry');
const MAX_KEY = 64;

const lessonFiles = [];
for (const lv of ['L1', 'L2', 'L3', 'L4', 'L5']) {
  const d = path.join(root, 'lessons', lv);
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.html')) lessonFiles.push(path.join(d, f));
}
let files = [];
for (const a of argv.filter(a => !a.startsWith('--'))) {
  const p = [path.resolve(a), path.resolve(root, a)].find(x => fs.existsSync(x) && fs.statSync(x).isFile());
  if (p) { files.push(p); continue; }
  const c = lessonFiles.filter(f => path.basename(f, '.html') === a || path.basename(f, '.html').startsWith(a));
  const exact = c.filter(f => path.basename(f, '.html') === a);
  if (exact.length === 1 || c.length === 1) { files.push(exact[0] || c[0]); continue; }
  console.error(c.length ? `Nem egyértelmű: ${a}\n  ${c.map(f => path.relative(root, f)).join('\n  ')}` : `Nincs ilyen fájl vagy lecke: ${a}`);
  process.exit(2);
}
if (!files.length) files = lessonFiles;

// a feladat nyitótagja: <div class="exercise" …> (az osztálylistában bárhol, de nem „exercises”)
const OPEN = /<div\b(?=[^>]*\sclass="(?:[^"]*\s)?exercise(?:\s[^"]*)?")[^>]*>/g;
const keyOf = tag => { const m = tag.match(/\sdata-key\s*=\s*"([^"]*)"/); return m ? m[1] : null; };

let changedFiles = 0, addedKeys = 0, exit = 0;
const rows = [];
for (const abs of files) {
  const rel = path.relative(root, abs);
  const src = fs.readFileSync(abs, 'utf8');
  // megjegyzésben lévő feladatot nem számozunk (a pozíciókat megtartva kitakarjuk)
  const masked = src.replace(/<!--[\s\S]*?-->/g, c => ' '.repeat(c.length));
  const tags = [...masked.matchAll(OPEN)].map(m => ({ at: m.index, tag: src.slice(m.index, m.index + m[0].length) }));
  const existing = tags.map(t => keyOf(t.tag)).filter(k => k != null);
  const bad = existing.filter(k => !/^[1-9]\d*$/.test(k) || +k > MAX_KEY);
  const dup = existing.filter((k, i) => existing.indexOf(k) !== i);
  if (bad.length || dup.length) {
    rows.push(`✗ ${rel}: ` + [bad.length && `hibás kulcs: ${bad.join(', ')}`, dup.length && `ismétlődő kulcs: ${[...new Set(dup)].join(', ')}`].filter(Boolean).join('; ') + ' – kézzel javítsd (a meglévő kulcsokhoz a szkript nem nyúl)');
    exit = 1; continue;
  }
  const missing = tags.filter(t => keyOf(t.tag) == null);
  if (!missing.length) continue;
  let next = existing.length ? Math.max(...existing.map(Number)) + 1 : 1;
  if (next + missing.length - 1 > MAX_KEY) { rows.push(`✗ ${rel}: ${missing.length} kulcs kellene, de ${MAX_KEY}-nél nagyobb lenne`); exit = 1; continue; }
  const partial = existing.length > 0;
  let out = '', pos = 0; const given = [];
  for (const t of missing) {
    const k = next++; given.push(k);
    const ins = t.tag.replace(/(\sclass="[^"]*")/, `$1 data-key="${k}"`);
    out += src.slice(pos, t.at) + ins; pos = t.at + t.tag.length;
  }
  out += src.slice(pos);
  changedFiles++; addedKeys += missing.length;
  rows.push((partial ? '~ ' : '  ') + `${rel}: ${missing.length} kulcs` + (partial
    ? ` – figyelmeztetés: a leckében már ${existing.length} feladatnak volt kulcsa, a hiányzók a legnagyobb + 1-től kaptak (${given.join(', ')}); ellenőrizd, hogy új feladatok-e`
    : ` (1–${missing.length})`));
  if (!DRY) fs.writeFileSync(abs, out);
}
for (const r of rows) console.log(r);
console.log(`\n${files.length} fájl átnézve; ${DRY ? 'változna' : 'módosítva'}: ${changedFiles} fájl, ${addedKeys} új data-key.` + (DRY ? ' (--dry: semmit nem írtam)' : ''));
process.exitCode = exit;
