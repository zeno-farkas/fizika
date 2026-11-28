#!/usr/bin/env node
// tools/test-sync.mjs – az assets/js/sync.js (haladás átvitele) önálló tesztje.
// Használat: node tools/test-sync.mjs [--quick]
//   --quick: a teljes haladás kódján csak minden 7. pozíciót rontja el (gyors futás)
// Kilépési kód: 0 = minden rendben, 1 = hibás teszt, 2 = a teszt maga nem futott le.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const QUICK = process.argv.includes('--quick');

let S, C;
try {
  S = require(path.join(ROOT, 'assets/js/sync.js'));
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/curriculum.js'), 'utf8'), sandbox);
  C = sandbox.window.CURRICULUM;
  if (!C || !Array.isArray(C.lessons) || !C.lessons.length) throw new Error('üres tanterv');
} catch (e) {
  console.error('test-sync: nem tölthető be:', e.message);
  process.exit(2);
}

let fails = 0, passes = 0;
function ok(cond, msg) { if (cond) passes++; else { fails++; console.log('  HIBA:', msg); } }
function section(name) { console.log('• ' + name); }

// ---------- segédek ----------
// throwOn(kulcs, írásszám) → true: az írás dob; cap: a böngészőhöz hasonló kvóta (kulcs+érték hossza összesen)
class MemStorage {
  constructor(init = {}, throwOn = null, cap = Infinity) { this.m = new Map(Object.entries(init)); this.throwOn = throwOn; this.cap = cap; this.writes = 0; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  size() { let n = 0; for (const [k, v] of this.m) n += k.length + v.length; return n; }
  setItem(k, v) {
    v = String(v);
    const after = this.size() - (this.m.has(k) ? k.length + this.m.get(k).length : 0) + k.length + v.length;
    if ((this.throwOn && this.throwOn(k, this.writes)) || after > this.cap) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
    this.writes++; this.m.set(k, v);
  }
  removeItem(k) { this.m.delete(k); }
  snapshot() { return JSON.stringify([...this.m].sort()); }
}
const canon = (prog) => JSON.stringify([...prog].filter(([, p]) => p.done || p.ex.size)
  .map(([id, p]) => [id, !!p.done, [...p.ex].sort((a, b) => a - b)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
const P = (entries) => new Map(entries.map(([id, done, ex]) => [id, { done, ex: new Set(ex) }]));
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
async function rejects(fn) { try { await fn(); return false; } catch { return true; } }

S.setCurriculum(C.lessons);
const ids = C.lessons.map((l) => l.id);
const exCount = (l) => {
  if (l.exercises) return l.exercises;
  const f = path.join(ROOT, 'lessons', l.level, l.id + '.html');
  return fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/class="exercise\b/g) || []).length || 12 : 12;
};

const progEmpty = new Map();
const progL1 = P(C.lessons.filter((l) => l.level === 'L1').map((l) => [l.id, true, range(exCount(l))]));
const progFull = P(C.lessons.map((l) => [l.id, true, range(exCount(l))]));
const progSmall = P([[ids[0], true, []], [ids[3], false, [2, 5]]]);
// véletlenszerű (de rögzített magú) haladás
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const progRand = P(ids.filter(() => rnd() < 0.5).map((id) => [id, rnd() < 0.6, range(64).filter(() => rnd() < 0.2)]));

// ---------- 1. oda-vissza ----------
section('oda-vissza kódolás');
const codes = {};
for (const [name, prog] of Object.entries({ empty: progEmpty, small: progSmall, allL1: progL1, full: progFull, random: progRand })) {
  const code = await S.encode(prog);
  codes[name] = code;
  const back = S.sanitize(await S.decode(code));
  ok(canon(back) === canon(prog), `${name}: a visszafejtett haladás eltér`);
  ok(/^\d+$/.test(code), `${name}: a kód nem csupa számjegy`);
  console.log(`  ${name}: ${S.count(prog).lessons} lecke, ${S.count(prog).exercises} feladat → ${code.length} jegy`);
}
ok(codes.full.length < 2000, `a teljes haladás kódja túl hosszú (${codes.full.length} jegy)`);
ok((S.digitsToBytes(codes.full)[0] & 0x80) !== 0, 'a teljes haladás kódja nincs tömörítve');
ok((S.digitsToBytes(codes.small)[0] & 0x80) === 0, 'a kis kód feleslegesen tömörített');
ok(await S.encode(P([[ids[0], false, []]])) === codes.empty, 'üres bejegyzés nem az üres kódot adja');
// a kulcs határai: 1 és 64 átjut
{
  const pr = P([[ids[5], false, [1, 64]]]);
  ok(canon(S.sanitize(await S.decode(await S.encode(pr)))) === canon(pr), 'az 1-es és 64-es kulcs nem jut át');
}

// ---------- 2. sérült kódok ----------
section('csonkított és elgépelt kódok (pontos egyezés vagy elutasítás)');
for (const name of ['empty', 'small', 'allL1', 'random', 'full']) {
  const code = codes[name], want = canon(S.sanitize(await S.decode(code)));
  let tried = 0, rejected = 0, same = 0, bad = [];
  const judge = async (c, what) => {
    tried++;
    let got;
    try { got = canon(S.sanitize(await S.decode(c))); } catch { rejected++; return; }
    if (got === want) same++; else bad.push(what);
  };
  for (let n = 0; n < code.length; n++) await judge(code.slice(0, n), 'csonkítás ' + n);
  const step = QUICK && code.length > 400 ? 7 : 1;
  for (let i = 0; i < code.length; i += step) for (let d = 0; d <= 9; d++) {
    if (String(d) === code[i]) continue;
    await judge(code.slice(0, i) + d + code.slice(i + 1), `csere ${i}:${code[i]}→${d}`);
  }
  // egy jegy beszúrása / törlése
  for (let i = 0; i <= code.length; i += step) {
    await judge(code.slice(0, i) + '7' + code.slice(i), 'beszúrás ' + i);
    if (i < code.length) await judge(code.slice(0, i) + code.slice(i + 1), 'törlés ' + i);
  }
  // A CRC-8 csak a ≤ 8 bites hibacsomót fogja meg biztosan; egy elgépelt jegy egy 17 jegyes blokkban
  // akár 56 bitet is átírhat, ezért tetszőleges kódnál kb. 1/256 × (kibontás és szerkezet szűrője)
  // eséllyel átjuthat. A tervben rögzített kódokra (üres, kicsi, teljes L1, teljes) ez 0, és annak is
  // kell maradnia; a véletlen kódon csak az arányt ellenőrizzük (< 0,1%).
  if (name === 'random') ok(bad.length / tried < 1e-3, `${name}: túl sok sérült kód adott más haladást (${bad.length}/${tried})`);
  else ok(!bad.length, `${name}: ${bad.length} sérült kód más haladást adott (pl. ${bad.slice(0, 5).join(', ')})`);
  console.log(`  ${name}: ${tried} sérült változat, ${rejected} elutasítva, ${same} azonos, ${bad.length} más haladás` + (bad.length ? ` (${bad.slice(0, 3).join(', ')})` : ''));
}
ok(await rejects(() => S.decode('')), 'az üres kód nem utasítódik el');
ok(await rejects(() => S.decode('12a4')), 'a nem számjegy nem utasítódik el');
ok(await rejects(() => S.decode('9'.repeat(17000))), 'a túl hosszú kód nem utasítódik el');
{ // újabb verzió: értelmes hibaüzenet
  const all = [2]; const b = [...all, S.crc8(all)];
  let msg = ''; try { await S.decode(S.bytesToDigits(b)); } catch (e) { msg = e.message; }
  ok(/újabb változatú/.test(msg), 'az újabb verziójú kód üzenete hiányzik');
}

// ---------- 3. ismeretlen lecke, ismeretlen témakör, slug ----------
section('ismeretlen lecke és témakör, slug-átnevezés');
{
  const unknown = 'L1-mech-63';
  ok(!ids.some((id) => id.startsWith(unknown)), 'a teszthez választott előtag létezik');
  const pr = P([[unknown, true, [1]], [ids[1], true, [2]]]);
  const dec = await S.decode(await S.encode(pr));
  ok(dec.has(unknown), 'a feloldhatatlan előtag nem jön vissza nyers alakban');
  const san = S.sanitize(dec);
  ok(!san.has(unknown) && san.has(ids[1]) && san.size === 1, 'az ismeretlen előtag nem esik ki (vagy a többi is kiesik)');
  // csak előtag jön, a teljes azonosítót a tanterv adja
  const one = C.lessons[7];
  const dec2 = await S.decode(await S.encode(P([[one.id, true, []]])));
  ok(dec2.has(one.id), 'az előtag nem oldódik fel a teljes azonosítóra');
  // ismeretlen témakör-sorszám (15) a bájtokban → sérült
  const w = ((0 << 10) | (15 << 6) | 1) << 3 | 4;
  const all = [1, w >> 8, w & 255];
  ok(await rejects(() => S.decode(S.bytesToDigits([...all, S.crc8(all)]))), 'az ismeretlen témakör nem utasítódik el');
  // slug-átnevezés: a régi azonosítóval készült kód az új azonosítóra fejtődik
  const old = C.lessons[2].id, pre = old.split('-').slice(0, 3).join('-');
  const code = await S.encode(P([[old, true, [3]]]));
  S.setCurriculum(C.lessons.map((l) => (l.id === old ? { id: pre + '-uj-nev' } : l)));
  const dec3 = S.sanitize(await S.decode(code));
  ok(dec3.has(pre + '-uj-nev') && dec3.size === 1, 'slug-átnevezés után nem a új azonosító jön vissza');
  S.setCurriculum(C.lessons);
  // nem tantervi formájú azonosító nem kerül a kódba
  ok(S.toBytes(P([['valami', true, [1]], ['L9-mech-01', true, []], ['L1-xyz-01', true, []]])).length === 0, 'formátumon kívüli azonosító bekerül a kódba');
}

// ---------- 4. 64 feletti kulcs ----------
section('feladatkulcs-korlát (1…64)');
{
  const id = ids[4];
  const pr = P([[id, false, [0, -1, 1.5, 1, 64, 65, 200]]]);
  const dec = S.sanitize(await S.decode(await S.encode(pr)));
  ok(canon(dec) === canon(P([[id, false, [1, 64]]])), 'a 64 feletti / érvénytelen kulcs nem esik ki a kódolásnál');
  const st = new MemStorage({ 'fizika.solved': JSON.stringify({ [id]: [1, 65, '7', 'x', null] }) });
  const loc = S.sanitize(S.readLocal(st));
  ok(canon(loc) === canon(P([[id, false, [1, 7]]])), 'a sanitize nem szűri a tárolt 64 feletti kulcsot');
  // csak 64 feletti kulcs: a lecke kiesik
  ok(S.sanitize(P([[id, false, [65]]])).size === 0, 'csak érvénytelen kulcsú lecke bent marad');
}

// ---------- 5. tárolás: olvasás, összefésülés ----------
section('localStorage olvasása és összefésülés (unió, idempotens)');
{
  const [a, b, c, d] = ids;
  // hibás JSON: üres haladás, nem dob hibát
  ok(S.readLocal(new MemStorage({ 'fizika.done': '{rossz', 'fizika.solved': '[1,2]' })).size === 0, 'a hibás JSON nem üres haladást ad');
  ok(S.readLocal(new MemStorage()).size === 0, 'üres tárhely nem üres haladás');

  const st = new MemStorage({
    'fizika.done': JSON.stringify([a, 'L1-regi-99-torolt']),
    'fizika.solved': JSON.stringify({ [b]: [1, 3], 'L1-regi-99-torolt': [2] }),
    'fizika.theme': JSON.stringify('dark'),
  });
  const before = S.readLocal(st);
  const incoming = P([[a, true, [2]], [b, false, [3, 4]], [c, true, []], [d, false, [9]]]);
  const r1 = S.mergeInto(st, incoming);
  ok(r1.lessons === 1 && r1.exercises === 3, `új jelölések száma hibás: ${JSON.stringify(r1)}`);
  const doneV = JSON.parse(st.getItem('fizika.done')), solvedV = JSON.parse(st.getItem('fizika.solved'));
  ok(JSON.stringify(doneV) === JSON.stringify([a, 'L1-regi-99-torolt', c]), 'a fizika.done nem az unió: ' + JSON.stringify(doneV));
  ok(JSON.stringify(solvedV[b]) === '[1,3,4]' && JSON.stringify(solvedV[a]) === '[2]' && JSON.stringify(solvedV[d]) === '[9]', 'a fizika.solved nem az unió: ' + JSON.stringify(solvedV));
  ok(JSON.stringify(solvedV['L1-regi-99-torolt']) === '[2]', 'a tantervből kikerült lecke meglévő bejegyzése elveszett');
  ok(st.getItem('fizika.theme') === '"dark"', 'a téma beállítás megváltozott');
  // minden korábbi elem megmaradt
  const after = S.readLocal(st);
  ok([...before].every(([id, p]) => after.get(id) && (!p.done || after.get(id).done) && [...p.ex].every((k) => after.get(id).ex.has(k))), 'összefésüléskor elveszett egy korábbi jelölés');
  // idempotens
  const snap = st.snapshot(), w0 = st.writes;
  const r2 = S.mergeInto(st, incoming);
  ok(r2.lessons === 0 && r2.exercises === 0 && st.snapshot() === snap && st.writes === w0, 'a második összefésülés változtatott vagy írt');
  // üres haladás: nem hoz létre kulcsot
  const st0 = new MemStorage();
  S.mergeInto(st0, new Map());
  ok(st0.length === 0, 'üres haladás összefésülése kulcsot hozott létre');
  // kommutatív unió: A←B és B←A ugyanazt adja
  const sx = new MemStorage(), sy = new MemStorage();
  S.mergeInto(sx, progSmall); S.mergeInto(sx, progRand);
  S.mergeInto(sy, progRand); S.mergeInto(sy, progSmall);
  ok(canon(S.readLocal(sx)) === canon(S.readLocal(sy)), 'az összefésülés sorrendfüggő');
  // a rendezett kulcslista megmarad (a core.js addSolved is rendezve írja)
  const ss = new MemStorage({ 'fizika.solved': JSON.stringify({ [a]: [2, 8] }) });
  S.mergeInto(ss, P([[a, false, [5, 1, 10]]]));
  ok(JSON.parse(ss.getItem('fizika.solved'))[a].join() === '1,2,5,8,10', 'a feladatkulcsok nincsenek rendezve');
  // a tárolt kód újraolvasva ugyanaz
  const sf = new MemStorage();
  S.mergeInto(sf, progFull);
  ok(canon(S.sanitize(S.readLocal(sf))) === canon(progFull), 'a teljes haladás nem olvasható vissza a tárhelyről');
  ok(await S.encode(S.sanitize(S.readLocal(sf))) === codes.full, 'a tárhelyről olvasott teljes haladás kódja eltér');
}

// ---------- 6. betelt tárhely: minden vagy semmi ----------
section('betelt tárhely (minden vagy semmi)');
{
  const [a, b] = ids;
  const base = { 'fizika.done': JSON.stringify([a]), 'fizika.solved': JSON.stringify({ [a]: [1] }) };
  const incoming = P([[b, true, [2, 3]], [a, false, [4]]]);
  const cases = {
    'az első írás dob': () => true,
    'csak a fizika.solved írása dob': (k) => k === 'fizika.solved',
    'csak a fizika.done írása dob': (k) => k === 'fizika.done',
    'a fizika.done után betelik (kvóta)': 'cap',
  };
  for (const [name, throwOn] of Object.entries(cases)) {
    for (const init of [base, {}]) {
      const st = new MemStorage(init, null);
      const snap = st.snapshot();
      if (throwOn === 'cap') { // az új fizika.done még befér, a fizika.solved már nem
        const probe = new MemStorage(init);
        S.mergeInto(probe, incoming);
        const newDone = probe.getItem('fizika.done'), oldDone = init['fizika.done'];
        st.cap = st.size() - (oldDone == null ? 0 : 'fizika.done'.length + oldDone.length) + 'fizika.done'.length + newDone.length;
        ok(newDone !== oldDone && probe.getItem('fizika.solved') !== init['fizika.solved'], 'a kvótateszt előkészítése hibás');
      } else st.throwOn = throwOn;
      let msg = '';
      try { S.mergeInto(st, incoming); } catch (e) { msg = e.message; }
      st.throwOn = null; st.cap = Infinity;
      ok(/betelt vagy tiltott/.test(msg), `${name}: nincs tárhely-hibaüzenet`);
      ok(st.snapshot() === snap, `${name}${init === base ? '' : ' (üres tárhely)'}: a tárolt értékek megváltoztak`);
    }
  }
}

// ---------- 7. kód kinyerése szövegből ----------
section('kód kinyerése linkből / szövegből');
{
  const c = codes.small;
  ok(S.extractCode('https://pelda.hu/fizika/index.html#haladas=' + c) === c, 'link');
  ok(S.extractCode('  https://pelda.hu/fizika/index.html#haladas=' + c.slice(0, 5) + '\n ' + c.slice(5) + '  ') === c, 'tördelt link');
  ok(S.extractCode('index.html?x=1&haladas=' + c) === c, '&haladas=');
  ok(S.extractCode(' ' + c.slice(0, 4) + ' ' + c.slice(4) + '\n') === c, 'puszta kód szóközökkel');
  ok(S.extractCode('haladas=' + c) === null, 'elválasztó nélküli haladas= nem utasítódik el');
  ok(S.extractCode('hello 123') === null && S.extractCode('') === null && S.extractCode(null) === null, 'szemét nem utasítódik el');
}

// ---------- 8. setup: kulcsnevek a core.js-ből ----------
section('setup (Node alatt, document nélkül)');
{
  S.setup({ root: '', lessons: C.lessons, store: { doneKey: 'x.done', solvedKey: 'x.solved' } });
  const st = new MemStorage();
  S.mergeInto(st, progSmall);
  ok(st.getItem('x.done') !== null && st.getItem('fizika.done') === null, 'a setup kulcsnevei nem érvényesülnek');
  S.setup({ root: '', lessons: C.lessons, store: { doneKey: 'fizika.done', solvedKey: 'fizika.solved' } });
  ok(S.KEYS.done === 'fizika.done' && S.KEYS.solved === 'fizika.solved', 'a kulcsnevek nem álltak vissza');
}

console.log(`\n${fails ? 'HIBÁS' : 'RENDBEN'}: ${passes} sikeres, ${fails} hibás ellenőrzés`);
process.exit(fails ? 1 : 0);
