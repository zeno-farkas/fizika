// Leckeoldalak ellenőrzése headless Chrome-mal (DevTools protokoll, Node ≥ 22).
//
//   node tools/check.mjs                         minden lecke (leckek/L1..L5)
//   node tools/check.mjs leckek/L1/x.html …     megadott fájlok (lecke-id vagy egyedi id-előtag is jó: L1-mech-08)
//   node tools/check.mjs --shot leckek/L1/x.html
//        → teljes oldal: tmp/shots/<id>/page.desktop.N.png és page.mobile.N.png (1400 px magas szeletek,
//          minden <details> kinyitva, hogy a megoldásokban lévő ábrák is látszódjanak)
//   node tools/check.mjs --figs leckek/L1/x.html
//        → ábránként külön kép: tmp/shots/<id>/fig-NN-<ábra-id>.{desktop,mobile}.png; csúszkás ábráknál
//          minden vizsgált csúszkaállásban is (….min.png, ….max.png, ….<param>=<érték>.png, ….sN.png; a csúszka
//          nélküli share-társábráról is, a csúszkás ábra állásaiban), és sötét témában is (….desktop.dark.png);
//          minden kép előtt megvárja, hogy a nézetbe görgetett ábra kirajzolódjon (settle)
//   --dark                                       csak a sötét témájú ábraképek (desktop, alapállás)
//   --json                                       gépi feldolgozásra alkalmas kimenet
//   --out <mappa>                                a képek a <mappa>/<id>/ alá (alapért. tmp/shots/; a tmp/ alatt, a projekt
//                                                gyökeréhez képest) – ha többen vizsgálják
//                                                ugyanazt a leckét egyszerre (pl. lektorok), ne töröljék egymás képeit
//
// A képek mappáját (tmp/shots/<id>/, ill. <mappa>/<id>/) minden futás elején kiüríti.
// Futó gázábrák (Gas.figure, gasfig.js): a fenti vizsgálatok után desktopon mindegyiket újraindítja, 3 s lejátszott időt
// léptet (step(), determinisztikus), és hibát jelez, ha a korongvászon üres, egy kijelző üres vagy NaN/undefined/Infinity,
// egy grafikon nem készült el vagy üres, a rajzban NaN van, vagy lejátszás közben hiba keletkezik (gasFig); figyelmeztet, ha egy
// grafikon változó része (update) nem rajzolt semmit (gasGraph). --figs-nél a lejátszott állapotról is kép: ….desktop.gas.png.
// Leckén kívüli fájlnál (nem leckek/L*/ alatt, pl. tmp/<id>/próba.html) a leckeszabályok
// (data-lesson = fájlnév, feladat/megoldás, lesson-head) kimaradnak, a képek: tmp/shots/<fájlnév>/.
//
// Hibát jelez (✗): KaTeX-hibák (ábrafeliratban minden csúszkaállásban; az ismeretlen / rossz módban álló, nyers piros
// szövegként – errorColor – szedett parancs is, pl. \text{…}-ben a \mu), ábrahibák és JS-/konzolhibák (minden csúszkaállásban), renderelatlan $ jelek,
// hiányzó szerkezeti elemek, hibás belső linkek és horgonyok (#id; a futáskor keletkező #sN fejezet- és
// #f<data-key> feladat-azonosítókat is ismeri), vízszintes túlcsordulás mobilon,
// kilógó és egymást takaró ábrafeliratok (MINDEN vizsgált csúszkaállásban), hibás data-states,
// feladatok: hiányzó / hibás (nem 1–64 közötti egész) / ismétlődő data-key (dataKey; csak leckefájlban),
// .check data-answer nélkül, számmezőnél nem ponttal írt számmal, ill. hibás data-tol (checkAnswer), .check vagy ul.mc feladaton kívül (outsideExercise),
// ul.mc 2-nél kevesebb válasszal vagy nem pontosan 1 li[data-correct]-tel (mcSpec).
// Figyelmeztet: görgetendő táblázatok, vonallal áthúzott feliratok (labelOnLine; a vágott – clip – vonalnak csak a látható része
// számít, a később rajzolt átlátszatlan kitöltés alatti rész nem), kis mértékben átfedő vagy egymásba érő ábrafeliratok (labelTouch;
// a nagy átfedés hiba – labelOverlap; a dobozok határesetében a betűk tényleges rajzát nézi), a vászon szélén levágódó betű
// (labelClip: a KaTeX-doboz ≤ 3 px-lel lóg ki, de a jel is), csonkolódó
// csúszkafeliratok, a dobozából kilógó flowBox-felirat (flowOverflow), sortörésnél kettévágott rövid szövegközi képletek, KaTeX betűmetrika-hiány,
// link még nem kész (planned) leckére (plannedLink), a szintminimumnál kevesebb feladat (fewExercises),
// backslash nélküli TeX-parancs gyanúja képletben, pl. «frac12», «x gt 2» (texBackslash),
// JS-stringben egyetlen backslash-sel írt TeX-parancs vagy -köz a szkriptekben, pl. '\nu' helyett '\\nu', '\;' helyett '\\;' kell (jsBackslash),
// a csúszka value-ja nincs a rácson (min + k·step; a fig.js a rácsra igazítja – paramOffStep),
// képlet utáni rag/írásjel a következő sor elején, vagy nyitó zárójel/idézőjel az előző sor végén (orphanGlyph).
// Tájékoztat: szószám (a feladatok nélkül is); hány ábra maradt az alapértelmezett „ábra” aria-labellel
// (defaultAria – a --json kimenet `info` mezőjében is).
//
// Kilépési kód: 0 = nincs hiba (figyelmeztetés lehet), 1 = legalább egy fájlban hiba van,
//               2 = az ellenőrző maga nem tudott lefutni (hibás kapcsoló, hiányzó fájl, Chrome-hiba).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const t0 = Date.now();
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2);
const KNOWN = ['--shot', '--figs', '--dark', '--json', '--out'];
// --out <mappa> (vagy --out=<mappa>): a képek a <mappa>/<id>/ alá kerülnek a tmp/shots/<id>/ helyett – párhuzamosan
// ugyanazt a leckét vizsgáló ügynökök így nem törlik egymás képeit
let OUTROOT = null;
for (let i = 0; i < argv.length; i++) {
  const m = argv[i].match(/^--out(?:=(.*))?$/);
  if (!m) continue;
  OUTROOT = m[1] != null ? m[1] : argv[i + 1];
  if (!OUTROOT || OUTROOT.startsWith('--')) { console.error('A --out után add meg a képek mappáját (pl. --out tmp/shots-lektor)'); process.exit(2); }
  argv.splice(i, m[1] != null ? 1 : 2, '--out'); i--;
  // a projekt gyökeréhez képest; csak a tmp/ alatt (a futás eleji ürítés miatt)
  OUTROOT = path.resolve(root, OUTROOT);
  if (!OUTROOT.startsWith(path.join(root, 'tmp') + path.sep)) { console.error(`A --out mappa a projekt tmp/ mappáján belül legyen (pl. --out tmp/shots-lektor), nem: ${OUTROOT}`); process.exit(2); }
  break;
}
const bad = argv.filter(a => a.startsWith('--') && !KNOWN.includes(a));
if (bad.length) { console.error(`Ismeretlen kapcsoló: ${bad.join(' ')} (ismert: ${KNOWN.join(' ')})`); process.exit(2); }
const SHOT = argv.includes('--shot');
const FIGS = argv.includes('--figs');
const DARK = FIGS || argv.includes('--dark');
const JSONOUT = argv.includes('--json');
const MAXST = 20;          // legfeljebb ennyi csúszkaállás ábránként
const huSec = v => String(v).replace('.', ',');
const GASSEC = 3;          // a futó gázábrák (Gas.figure) ennyi lejátszott másodperc után vizsgálva (legalább a leghosszabb wait + 0,5 s)
const CONC = Math.max(1, parseInt(process.env.FIZCHK_CONC || '4', 10) || 4);   // ennyi fájlt vizsgál egyszerre (képkészítéskor 1)

const cur = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8')); } catch { return null; } })();
const curIds = new Set(cur ? cur.lessons.map(l => l.id) : []);
const lessonFiles = [];
for (const lv of ['L1', 'L2', 'L3', 'L4', 'L5']) {
  const d = path.join(root, 'leckek', lv);
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.html')) lessonFiles.push(path.join('leckek', lv, f));
}
let files = [];
for (const a of argv.filter(a => !a.startsWith('--'))) {
  const p = [path.resolve(a), path.resolve(root, a)].find(x => fs.existsSync(x));
  if (p && fs.statSync(p).isDirectory()) { files.push(...fs.readdirSync(p).sort().filter(f => f.endsWith('.html')).map(f => path.join(p, f))); continue; }
  if (p) { files.push(p); continue; }
  // lecke-id vagy egyedi id-előtag
  const c = lessonFiles.filter(f => path.basename(f, '.html') === a || path.basename(f, '.html').startsWith(a));
  const exact = c.filter(f => path.basename(f, '.html') === a);
  if (exact.length === 1 || c.length === 1) { files.push(path.resolve(root, (exact[0] || c[0]))); continue; }
  console.error(c.length ? `Nem egyértelmű: ${a}\n  ${c.join('\n  ')}` : `Nincs ilyen fájl vagy lecke: ${a}`);
  process.exit(2);
}
if (!files.length) files = lessonFiles.map(f => path.resolve(root, f));

const CHROME = ['google-chrome', 'chromium', 'chromium-browser'].find(c => spawnSync('which', [c]).status === 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------- minimális CDP kliens ----------------
async function launch() {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'fizchk-'));
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files',
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', `--user-data-dir=${prof}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('Chrome nem indult el')), 20000);
    proc.on('error', e => { clearTimeout(t); rej(e); });
    proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
  });
  const port = new URL(wsUrl).port;
  return { proc, prof, port };
}
async function openPage(port) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const info = await r.json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pend = new Map(); const listeners = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method) listeners.forEach(l => l(m));
  };
  ws.onclose = () => { for (const { rej } of pend.values()) rej(new Error('a CDP-kapcsolat megszakadt')); pend.clear(); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const close = async () => { try { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${info.id}`); } catch { } };
  return { send, on: f => listeners.push(f), close };
}
async function evalJSON(page, expression) {
  const r = await page.send('Runtime.evaluate', { expression, returnByValue: true });
  if (r.exceptionDetails) throw new Error('a vizsgáló szkript hibája: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]);
  return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
}

async function load(page, url, width, height, mobile) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  const loaded = new Promise(res => { page.on(m => { if (m.method === 'Page.loadEventFired') res(); }); });
  await page.send('Page.navigate', { url });
  let tm; await Promise.race([loaded, new Promise(r => { tm = setTimeout(r, 15000); })]); clearTimeout(tm);
  await page.send('Runtime.evaluate', { expression: 'document.fonts ? document.fonts.ready.then(() => 1) : 1', awaitPromise: true });
  await sleep(300);
}

// ---------------- a böngészőben futó vizsgálatok ----------------
// Minden oldal betöltése ELŐTT fut (Page.addScriptToEvaluateOnNewDocument): beköti magát a Fig.make-be,
// hogy a csúszkák paraméterneveit (params kulcsai) ismerje, és window.__fizchk alatt adja a vizsgálatokat.
const LIB = String.raw`(() => {
if (window.__fizchk) return;
let _F;
try {
  Object.defineProperty(window, 'Fig', { configurable: true, enumerable: true, get() { return _F; }, set(v) {
    _F = v;
    try {
      if (v && typeof v.make === 'function' && !v.make.__fizw) {
        const om = v.make;
        const nm = function (sel, opts, draw) {
          if (typeof opts === 'function') { draw = opts; opts = {}; }
          const params = (opts && opts.params) || null, share = (opts && opts.share) || null;
          const d2 = typeof draw === 'function' ? function (f) { try { if (f && f.canvas) { f.canvas.__fizParams = params; f.canvas.__fizShare = share; } } catch (e) { } return draw.apply(this, arguments); } : draw;
          return om.call(this, sel, opts, d2);
        };
        nm.__fizw = true; v.make = nm;
      }
    } catch (e) { }
  } });
} catch (e) { }

const T = s => (s || '').replace(/\s+/g, ' ').trim();
// látható szöveg: a KaTeX rejtett MathML-másolata nélkül (különben «hhh | 0,10{,}10,1» lenne belőle)
const visText = e => { let s = ''; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.katex-mathml') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let n; while ((n = w.nextNode())) s += n.textContent; return s.replace(/[\u200b\u2061-\u2064]/g, ''); };
const short = (s, n = 40) => { s = T(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const texOf = k => { const a = k.querySelector('annotation'); return T(a ? a.textContent : k.textContent); };
// a felirat forrásszövege (TeX, a \\text{…} burok nélkül: «város vége», nem «vaˊros veˊge») – így a leckében kereshető
const labText = l => { const a = l.querySelector('annotation'); return T(a ? a.textContent.replace(/\\text\{([^{}]*)\}/g, '$1') : (l.querySelector('.katex-html') || l).textContent.normalize('NFC')).slice(0, 40); };
const fmtV = v => String(Math.round(v * 1e6) / 1e6);
const cw = () => document.documentElement.clientWidth;

// a tényleges vágás vízszintesen: csak a vágó (overflow-x ≠ visible) ősök ∩ a nézet – az ábra (figure.fig, overflow-x: clip)
// lehet szélesebb a vászonnál, a vászonon túli, de az ábrán belüli betű látszik
function clipBox(el) {
  let L = 0, R = cw();
  for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    if (getComputedStyle(a).overflowX !== 'visible') { const ar = a.getBoundingClientRect(); L = Math.max(L, ar.left + a.clientLeft); R = Math.min(R, ar.left + a.clientLeft + a.clientWidth); }
  }
  return { left: L, right: R };
}
// látható vízszintes sáv: az elem doboza ∩ a vágó (overflow-x ≠ visible) ősök ∩ a nézet
function visBox(el) {
  const r = el.getBoundingClientRect(); let L = r.left, R = r.right;
  for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    if (getComputedStyle(a).overflowX !== 'visible') { const ar = a.getBoundingClientRect(); L = Math.max(L, ar.left + a.clientLeft); R = Math.min(R, ar.left + a.clientLeft + a.clientWidth); }
  }
  return { left: Math.max(L, 0), right: Math.min(R, cw()), top: r.top, bottom: r.bottom };
}
// a felirat szövegének doboza (a .fig-label div a jobb szélen összeszűkülhet, a szöveg kilóg belőle)
function textRect(l) { const t = l.querySelector('.katex-html') || l; const r = t.getBoundingClientRect(); return r.width > 0 ? r : l.getBoundingClientRect(); }
// a felirat saját kerete: középpont, el nem forgatott szélesség/magasság, elforgatás (text({rotate}) → CSS rotate)
function labFrame(l, r) {
  const m = getComputedStyle(l).transform; let cos = 1, sin = 0;
  if (m && m !== 'none') { const v = m.match(/matrix\(([^)]*)\)/); if (v) { const [a, b] = v[1].split(',').map(parseFloat); const n = Math.hypot(a, b) || 1; cos = a / n; sin = b / n; } }
  const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
  if (Math.abs(sin) < 1e-3) return { cx, cy, w: r.width, h: r.height, cos: 1, sin: 0 };
  const t = l.querySelector('.katex-html') || l;
  return { cx, cy, w: t.offsetWidth || r.width, h: t.offsetHeight || r.height, cos, sin };
}
// a felirat tényleges „tintája”: betűnként a rajzolt jel befoglaló téglalapja (canvas measureText actualBoundingBox,
// a betű helye Range-ből), plusz a KaTeX törtvonalai, gyökjelei (svg). A KaTeX-doboz a betűk fölött-alatt sok üres
// helyet hagy (strut), ezért az egymásba lógó betűket (pl. egy felső index egy zárójelbe) csak ez látja; és a vászon
// szélén csak ez mondja meg, hogy a betű maga levágódik-e (a doboz széle gyakran 1–3 px-lel túlnyúlik a jelen).
const inkCtx = document.createElement('canvas').getContext('2d');
// a tárolt tinta képernyő-koordinátás: csak egy checkUnit-hívásig érvényes (közben görgetés, újrarajzolás jöhet)
let inkGen = 0;
function inkRects(l) {
  if (l.__fizInk && l.__fizInkGen === inkGen) return l.__fizInk;
  l.__fizInkGen = inkGen;
  const out = [], root = l.querySelector('.katex-html') || l, rg = document.createRange();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const s = n.textContent; if (!s.trim()) continue;
    const cs = getComputedStyle(n.parentElement);
    // tízszeres betűmérettel mér (a canvas az actualBoundingBox értékeit egész képpontra kerekíti), majd visszaoszt
    inkCtx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + (parseFloat(cs.fontSize) * 10) + 'px ' + cs.fontFamily;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i), two = c >= 0xd800 && c < 0xdc00 && i + 1 < s.length, ch = two ? s.slice(i, i + 2) : s[i];
      if (/^[\s​-‏⁡-⁤]$/.test(ch)) continue;
      rg.setStart(n, i); rg.setEnd(n, i + ch.length); if (two) i++;
      const r = rg.getBoundingClientRect(); if (r.width <= 0 && r.height <= 0) continue;
      const m = inkCtx.measureText(ch), fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent;
      // ha a mért előrelépés nem egyezik a kirajzolttal, a canvas más betűtípussal mért (pl. a webfont még nem
      // töltődött be): ezt a jelet kihagyjuk, nehogy téves tintát kapjunk
      if (Math.abs(m.width / 10 - r.width) > 0.1 * r.width + 0.5) continue;
      const base = r.top + (fa + fd > 0 ? fa * r.height / (fa + fd) : r.height * 0.8);
      const ink = { left: r.left - m.actualBoundingBoxLeft / 10, right: r.left + m.actualBoundingBoxRight / 10, top: base - m.actualBoundingBoxAscent / 10, bottom: base + m.actualBoundingBoxDescent / 10 };
      if (ink.right > ink.left && ink.bottom > ink.top) out.push(ink);
    }
  }
  for (const e of root.querySelectorAll('.frac-line, .overline-line, .underline-line, svg')) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }); }
  return (l.__fizInk = out);
}
// két felirat tintája fedi-e egymást (legalább 1 px-es közös téglalap)
function inkHit(a, b) {
  for (const p of inkRects(a)) for (const q of inkRects(b))
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) return true;
  return false;
}
function hasBg(l) { const b = getComputedStyle(l).backgroundColor; return !!b && b !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(b); }
// KaTeX-hibák: a .katex-error (értelmezési hiba), és az ismeretlen vagy rossz módban álló parancs – throwOnError: false
// mellett ez NEM .katex-error, hanem a nyers parancsszöveg KaTeX errorColor (#cc0000) színnel, pl. $L_\text{e,\mu}$
// → piros «\mu» (a \text{…}-ben csak szöveg állhat), vagy egy elírt $\alfa$
const KERRC = 'rgb(204, 0, 0)';
const kRed = e => e && e.style && e.style.color === KERRC && /^\\/.test(e.textContent);
function katexBad(scope) {
  const out = [];
  for (const e of scope.querySelectorAll('.katex-error')) out.push((e.getAttribute('title') || '') + ' ⟨' + e.textContent.slice(0, 80) + '⟩');
  for (const e of scope.querySelectorAll('.katex-html [style*="color"]')) {
    if (!kRed(e)) continue;
    const p = e.parentElement && e.parentElement.closest('.katex-html [style*="color"]');
    if (p && kRed(p)) continue;                       // a külső piros span már jelzi
    const k = e.closest('.katex');
    out.push('ismeretlen vagy itt nem használható parancs: «' + e.textContent.slice(0, 40) + '» nyers piros szövegként jelenik meg (a \\text{…}-ben csak szöveg állhat – a képletrészt tedd a \\text{} után; elírt parancsnév?) – képlet «' + short(k ? texOf(k) : '', 60) + '»');
  }
  return out;
}
// konvex sokszögek közös területe (Sutherland–Hodgman vágás + cipőfűző-képlet) – az elforgatott feliratok átfedéséhez
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function clipArea(A, B) {
  let out = A;
  const sg = polyArea(B) && (B[1][0] - B[0][0]) * (B[2][1] - B[0][1]) - (B[1][1] - B[0][1]) * (B[2][0] - B[0][0]) > 0 ? 1 : -1;
  for (let i = 0; i < B.length && out.length; i++) {
    const a = B[i], b = B[(i + 1) % B.length], inp = out; out = [];
    const side = p => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
  }
  return out.length > 2 ? polyArea(out) : 0;
}
// a felirat kerete sokszögként (elforgatva); k: a magasság ennyiszerese (a KaTeX-doboz „levegője” nélkül: 0,6)
function framePoly(f, k = 1) { const w = f.w / 2, h = f.h * k / 2; return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [f.cx + f.cos * u - f.sin * v, f.cy + f.sin * u + f.cos * v]); }

// ---------- ábraegységek és csúszkák ----------
let U = null;
function units() {
  if (U) return U;
  U = []; const byKey = new Map();
  const figs = [...document.querySelectorAll('figure.fig')];
  [...document.querySelectorAll('.fig-canvas')].forEach((cv, ci) => {
    const fig = cv.closest('figure.fig'), host = cv.parentElement, key = fig || cv;
    let u = byKey.get(key);
    if (!u) { u = { fig, host, fi: fig ? figs.indexOf(fig) : -1, id: (fig && fig.id) || (host && host.id) || ('#' + (ci + 1)), canvases: [], ctrs: [], params: [], err: [] }; byKey.set(key, u); U.push(u); }
    u.canvases.push(cv);
    const ds = (host && host.getAttribute('data-states')) || (fig && fig.getAttribute('data-states'));
    if (ds && !u.dsRaw) u.dsRaw = ds;
    let ctr = cv.nextElementSibling;
    if (!(ctr && ctr.classList.contains('fig-controls'))) ctr = host && host.querySelector(':scope > .fig-controls');
    if (!ctr) return;
    u.ctrs.push(ctr);
    const inps = [...ctr.querySelectorAll('input[type=range]')];
    const spec = cv.__fizParams || null, keys = spec ? Object.keys(spec) : [];
    inps.forEach((inp, j) => {
      const k = keys.length === inps.length ? keys[j] : (inp.getAttribute('aria-label') || ('p' + (j + 1)));
      if (inp.__fizDef == null) inp.__fizDef = parseFloat(inp.value);
      const sv = spec && keys.length === inps.length && spec[k] && !Array.isArray(spec[k].choices) ? spec[k].value : null;
      u.params.push({ k, inp, min: parseFloat(inp.min), max: parseFloat(inp.max), step: parseFloat(inp.step) || 0, def: inp.__fizDef, ctr,
        anim: !!(spec && keys.length === inps.length && spec[k] && spec[k].animate),
        off: typeof sv === 'number' && Math.abs(sv - inp.__fizDef) > 1e-9 * Math.max(1, Math.abs(sv)) ? sv : null });
    });
  });
  // közös állapotú ábrák (Fig.make share: …): a csúszkás ábra állásaiban a társait is vizsgáljuk
  for (const u of U) {
    u.others = [];
    if (!u.params.length) continue;
    const keys = new Set(u.canvases.map(c => c.__fizShare).filter(Boolean));
    if (keys.size) for (const v of U) if (v !== u) for (const c of v.canvases) if (keys.has(c.__fizShare)) u.others.push({ cv: c, id: v.id });
  }
  return U;
}
const probeInp = document.createElement('input'); probeInp.type = 'range';
function snap(p, v) { probeInp.min = p.min; probeInp.max = p.max; probeInp.step = p.inp.step; probeInp.value = String(v); return parseFloat(probeInp.value); }
function plan(u) {
  if (u.plan) return u.plan;
  const P = u.params, st = [], seen = new Set(), notes = [];
  const sig = vals => P.map(p => fmtV(vals[p.k])).join('|');
  const add = (name, suffix, vals, soft) => { const s = sig(vals); if (seen.has(s)) return false; seen.add(s); st.push({ name, suffix, vals, soft: !!soft }); return true; };
  const base = {}; P.forEach(p => base[p.k] = p.def);
  add('alap', '', base);
  if (!P.length) {
    if (u.dsRaw) u.err.push('data-states: ennek az ábrának nincs csúszkája' + (u.canvases.some(c => c.__fizShare) ? ' (közös állapotnál a csúszkás ábrára tedd)' : ''));
    return (u.plan = { states: st, notes, err: u.err, warn: [] });
  }
  const one = P.length === 1;
  const vmin = {}, vmax = {}; P.forEach(p => { vmin[p.k] = snap(p, p.min); vmax[p.k] = snap(p, p.max); });
  add(one ? P[0].k + '=' + fmtV(vmin[P[0].k]) : 'min', 'min', vmin);
  add(one ? P[0].k + '=' + fmtV(vmax[P[0].k]) : 'max', 'max', vmax);
  if (u.dsRaw) {
    let arr = null;
    try { arr = JSON.parse(u.dsRaw); } catch (e) { u.err.push('data-states: hibás JSON (' + e.message + ')'); }
    if (arr && !Array.isArray(arr)) { u.err.push('data-states: tömböt várok, pl. [{"k":1},{"k":2,"m":3}]'); arr = null; }
    (arr || []).forEach((o, i) => {
      const v = Object.assign({}, base); const nm = [];
      for (const k in o) {
        const p = P.find(q => q.k === k);
        if (!p) { u.err.push('data-states: nincs ilyen paraméter: ' + k + ' (van: ' + P.map(q => q.k).join(', ') + ')'); continue; }
        if (typeof o[k] !== 'number') { u.err.push('data-states: ' + k + ' értéke nem szám'); continue; }
        v[k] = snap(p, o[k]); nm.push(k + '=' + fmtV(v[k]));
      }
      if (!add(nm.join(', ') || 'alap', 's' + (i + 1), v)) {
        const dup = st.find(x => sig(x.vals) === sig(v));
        notes.push(u.id + ': a data-states ' + (i + 1) + '. eleme (' + (nm.join(', ') || 'alap') + ') = a(z) «' + dup.name + '» állás – külön s' + (i + 1) + ' kép nem készül');
      }
    });
  }
  // paraméterenkénti végigjárás (a többi alapállásban): ≤ 8 lépésnél minden érték, különben 25/50/75 %;
  // animált paraméternél még egy, a tartománnyal nem összemérhető pont (38,2 %): egész periódusú animációnál a
  // 25/50/75 % gyakran mind ugyanabba a fázisba esik (pl. t = 1, 2, 3 egységnyi periódusnál)
  const sweeps = P.map(p => {
    const n = p.step > 0 ? Math.round((p.max - p.min) / p.step) + 1 : Infinity;
    const vs = n <= 8 ? Array.from({ length: n }, (_, i) => p.min + i * p.step) : (p.anim ? [0.25, 0.5, 0.75, 0.382] : [0.25, 0.5, 0.75]).map(t => p.min + t * (p.max - p.min));
    // az animáció köztes (38,2 %-os) állása „puha”: ami csak itt hibás, az figyelmeztetés (a régi leckék ellenőrzése ne
    // váljon hibássá egy új vizsgált állás miatt)
    return vs.map(x => snap(p, x)).map((x, i) => ({ name: p.k + '=' + fmtV(x), suffix: p.k + '=' + fmtV(x), vals: Object.assign({}, base, { [p.k]: x }), soft: p.anim && i === 3 }));
  });
  const all = [];
  for (let i = 0; sweeps.some(s => i < s.length); i++) for (const s of sweeps) if (i < s.length) all.push(s[i]);
  let capped = 0;
  for (const s of all) { if (seen.has(sig(s.vals))) continue; if (st.length >= ${MAXST}) { capped++; continue; } add(s.name, s.suffix, s.vals, s.soft); }
  if (capped) notes.push(u.id + ': ' + capped + ' csúszkaállás kimaradt (legfeljebb ${MAXST} állapot ábránként)');
  for (const p of P) if (p.off != null) (u.warn = u.warn || []).push(p.k + ': a value (' + fmtV(p.off) + ') nincs a csúszka rácsán (min + k·step), ezért ' + fmtV(p.def) + ' lett – igazítsd a value-t, a step-et vagy a min-t (és a szöveget)');
  return (u.plan = { states: st, notes, err: u.err, warn: u.warn || [] });
}
function pauseAnim(u) { for (const c of u.ctrs) for (const b of c.querySelectorAll('button')) if (/Szünet|❚❚/.test(b.textContent)) b.click(); }
// az animált (idő)paraméterek utoljára: a clock: true idő más paraméter változásakor 0-ra áll (fig.js), így a
// data-states és a bejárt állások ugyanazt a képet adják, akármilyen sorrendben állnak a params-ban
function apply(u, vals) {
  pauseAnim(u);
  for (const p of [...u.params.filter(q => !q.anim), ...u.params.filter(q => q.anim)]) {
    const v = vals[p.k];
    if (v == null || parseFloat(p.inp.value) === v) continue;
    p.inp.value = String(v);
    p.inp.dispatchEvent(new Event('input', { bubbles: true }));
    p.inp.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

// ---------- feliratvizsgálatok egy ábrán (az aktuális állásban) ----------
function strokeItems(svg) {
  const items = [];
  for (const e of svg.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect')) {
    if (e.closest('defs,marker,clipPath,mask,pattern,symbol')) continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const s = cs.stroke;
    if (!s || s === 'none' || s === 'transparent' || /rgba\(.*,\s*0\)$/.test(s)) continue;
    const sw = parseFloat(cs.strokeWidth) || 0; if (sw <= 0) continue;
    const st = e.getAttribute('style') || '';
    if (/--fig-grid/.test(st) || /--fig-grid/.test(e.getAttribute('stroke') || '')) continue;    // rácsvonal
    let op = parseFloat(cs.strokeOpacity); if (isNaN(op)) op = 1;
    for (let a = e; a && a !== svg; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
    if (op < 0.25) continue;
    const ctm = e.getScreenCTM(); if (!ctm) continue;
    const r = e.getBoundingClientRect(), pad = sw * Math.hypot(ctm.a, ctm.b) / 2 + 1;
    const cm = st.match(/stroke:\s*var\(--fig-([a-z]+)\)/);
    // vágás (fig.js group({clip}) / clip()): a vonal csak a vágóalakzaton belül látszik
    const clips = [];
    for (let a = e; a && a !== svg; a = a.parentElement) {
      const cp = a.getAttribute('clip-path'), m = cp && cp.match(/url\(["']?#([^"')]+)["']?\)/);
      const node = m && svg.querySelector('[id="' + m[1] + '"]');
      const am = node && a.getScreenCTM();
      if (node && am) clips.push({ inv: am.inverse(), shapes: [...node.children].filter(s => typeof s.isPointInFill === 'function') });
    }
    items.push({ e, clips, inv: ctm.inverse(), swPx: sw * Math.hypot(ctm.a, ctm.b), l: r.left - pad, r: r.right + pad, t: r.top - pad, b: r.bottom + pad,
      what: (cs.strokeDasharray && cs.strokeDasharray !== 'none' ? 'szaggatott ' : '') + 'vonal' + (cm && cm[1] !== 'fg' ? ' (' + cm[1] + ')' : '') });
  }
  return items;
}
// átlátszatlan (≥ 95 %) egyszínű kitöltésű alakzatok – ami alattuk fut, az nem látszik (a vágott alakzat nem számít)
function fillItems(svg) {
  const out = [];
  for (const e of svg.querySelectorAll('path,polygon,circle,ellipse,rect')) {
    if (e.closest('defs,marker,clipPath,mask,pattern,symbol')) continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const f = cs.fill;
    if (!f || f === 'none' || /url\(/.test(f) || f === 'transparent' || /rgba\(.*,\s*0(\.\d+)?\)$/.test(f)) continue;
    let op = parseFloat(cs.fillOpacity); if (isNaN(op)) op = 1;
    let clipped = false;
    for (let a = e; a && a !== svg; a = a.parentElement) { op *= parseFloat(getComputedStyle(a).opacity); if (a.getAttribute('clip-path')) clipped = true; }
    if (op < 0.95 || clipped) continue;
    const ctm = e.getScreenCTM(); if (!ctm) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    out.push({ e, inv: ctm.inverse(), l: r.left, r: r.right, t: r.top, b: r.bottom });
  }
  return out;
}
function checkUnit(u, withOthers) {
  inkGen++;
  const res = { out: [], clip: [], overlap: [], touch: [], online: [], ferr: [], kerr: [], fbox: [] };
  for (const { cv, fid } of u.canvases.map(c => ({ cv: c, fid: '' })).concat(withOthers ? u.others.map(o => ({ cv: o.cv, fid: o.id })) : [])) {
    for (const e of cv.querySelectorAll(':scope > .fig-error')) res.ferr.push({ fid, t: T(e.textContent).slice(0, 200) });
    for (const t of katexBad(cv)) res.kerr.push({ fid, t: T(t) });
    const R = cv.getBoundingClientRect(); if (R.width < 2) continue;
    const V = visBox(cv);
    const ls = [...cv.querySelectorAll(':scope > .fig-label')].map(l => ({ l, r: textRect(l), d: l.getBoundingClientRect(), t: labText(l) })).filter(x => x.r.width > 0);
    for (const x of ls) { x.fr = labFrame(x.l, x.r); x.rot = x.fr.sin !== 0; }
    for (const x of ls) {
      const left = Math.min(x.r.left, x.d.left), right = Math.max(x.r.right, x.d.right);
      const dx = Math.max(V.left - left, right - V.right), dy = Math.max(R.top - x.r.top, x.r.bottom - R.bottom);
      if (dx > 3) res.out.push({ fid, t: x.t, px: Math.round(dx), h: 1 });
      else if (dy > 14) res.out.push({ fid, t: x.t, px: Math.round(dy), h: 0 });
      else if (dx > -4 && !x.rot) {
        // a KaTeX-doboz legfeljebb 3 px-lel lóg ki (nem hiba) – de maga a betű levágódik-e?
        const ink = inkRects(x.l); if (!ink.length) continue;
        const K = clipBox(cv), cut = Math.max(K.left - Math.min(...ink.map(q => q.left)), Math.max(...ink.map(q => q.right)) - K.right);
        if (cut > 1.5) res.clip.push({ fid, t: x.t, px: Math.max(1, Math.round(cut)) });
      }
    }
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
      const a = ls[i].r, b = ls[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ls[i].rot || ls[j].rot) {
        // elforgatott felirat: a befoglaló téglalap túl nagy – a két (elforgatott) keret tényleges közös területét nézzük
        if (w <= 0 || h <= 0) continue;
        const fa = ls[i].fr, fb = ls[j].fr, m = Math.min(fa.w * fa.h, fb.w * fb.h);
        if (clipArea(framePoly(fa), framePoly(fb)) > 0.25 * m) res.overlap.push({ fid, a: ls[i].t, b: ls[j].t });
        else if (clipArea(framePoly(fa, 0.6), framePoly(fb, 0.6)) > 0.05 * m) res.touch.push({ fid, a: ls[i].t, b: ls[j].t });
        continue;
      }
      if (w > 2 && h > 2 && w * h > 0.25 * Math.min(a.width * a.height, b.width * b.height))
        res.overlap.push({ fid, a: ls[i].t, b: ls[j].t });
      else if (w > -1 && h > 2) {
        // kisebb, de látható átfedés vagy összeérés (egy rövid felirat sarka belecsúszik a másikba, két felirat
        // egymásba ér): a KaTeX-doboz függőleges „levegőjét” (felül-alul 20 %) levágva is fedik egymást, vagy
        // egymás mellett 1 px-nél közelebb állnak → figyelmeztetés (labelTouch)
        const ia = { t: a.top + 0.2 * a.height, b: a.bottom - 0.2 * a.height }, ib = { t: b.top + 0.2 * b.height, b: b.bottom - 0.2 * b.height };
        const h2 = Math.min(ia.b, ib.b) - Math.max(ia.t, ib.t);
        if (h2 > 2 && (w * h2 > 0.08 * Math.min(a.width * a.height, b.width * b.height) || h2 > 0.3 * Math.min(ia.b - ia.t, ib.b - ib.t)))
          res.touch.push({ fid, a: ls[i].t, b: ls[j].t });
        // a dobozok csak a „levegőjükkel” fedik egymást – de a betűk maguk (pl. egy felső index egy zárójelbe lóg)?
        else if (w > 0 && h > 0 && inkHit(ls[i].l, ls[j].l)) res.touch.push({ fid, a: ls[i].t, b: ls[j].t });
      }
    }
    // folyamatábra-doboz (flowBox) felirata kilóg a dobozból (a doboz alapmérete csak a felirat becsült szélessége)
    const svg = cv.querySelector(':scope > svg'); if (!svg) continue;
    const vb = svg.viewBox && svg.viewBox.baseVal;
    if (vb && vb.width > 0) {
      const kx = R.width / vb.width, ky = R.height / vb.height;
      for (const x of ls) {
        const fb = x.l.dataset.fbox; if (!fb || x.rot) continue;
        const [X, Y, bw, bh, shape] = fb.split(' '), cx = R.left + parseFloat(X) * kx, cy = R.top + parseFloat(Y) * ky, hw = parseFloat(bw) * kx / 2, hh = parseFloat(bh) * ky / 2;
        if (!(hw > 0 && hh > 0)) continue;
        const ink = inkRects(x.l); let worst = 0;
        for (const q of ink.length ? ink : [x.r]) for (const [px, py] of [[q.left, q.top], [q.right, q.top], [q.left, q.bottom], [q.right, q.bottom]]) {
          const ax = Math.abs(px - cx) / hw, ay = Math.abs(py - cy) / hh;
          const m = shape === 'diamond' ? ax + ay : shape === 'oval' ? Math.hypot(ax, ay) : Math.max(ax, ay);
          // px-ben, a középpontból a sarok felé mérve
          if (m > 1) worst = Math.max(worst, (1 - 1 / m) * Math.hypot(px - cx, py - cy));
        }
        if (worst > 1.5) res.fbox.push({ fid, t: x.t, px: Math.round(worst) });
      }
    }
    // vonal fut át a feliraton
    const cand = ls.filter(x => !hasBg(x.l));
    if (!cand.length) continue;
    const items = strokeItems(svg), occ = fillItems(svg), pt = svg.createSVGPoint();
    // takarás: a vonal fölé (később) rajzolt átlátszatlan kitöltés (pl. f.circle({fill: 'bg'}), golyó, test) eltakarja
    for (const it of items) it.occ = occ.filter(o => o.e !== it.e && (it.e.compareDocumentPosition(o.e) & Node.DOCUMENT_POSITION_FOLLOWING) && !(o.r < it.l || o.l > it.r || o.b < it.t || o.t > it.b));
    for (const x of cand) {
      // a szövegdoboz belső ~70 %-án sűrű „vízszintes” és „függőleges” pásztázó vonalak (1 px-es lépéssel,
      // hogy a vékony vonalak se csússzanak át a minták között) – elforgatott feliratnál (text rotate) a felirat
      // saját irányában, nem a befoglaló téglalapjában
      const r = x.r, fr = labFrame(x.l, r), cx = fr.cx, cy = fr.cy, c = fr.cos, sn = fr.sin;
      const iw = fr.w * 0.7, ih = fr.h * 0.7;
      const ex = (Math.abs(c) * iw + Math.abs(sn) * ih) / 2, ey = (Math.abs(sn) * iw + Math.abs(c) * ih) / 2;
      const nx = Math.max(4, Math.min(16, Math.round(iw / 4))), ny = Math.max(3, Math.min(6, Math.round(ih / 3)));
      const scr = (u, v) => [cx + c * u - sn * v, cy + sn * u + c * v];
      let best = null;
      for (const it of items) {
        if (it.r < cx - ex || it.l > cx + ex || it.b < cy - ey || it.t > cy + ey) continue;
        if (it.swPx > 0.5 * fr.h) continue;      // vastag sáv (pl. cső): a felirat rajta ül, nem áthúzza
        const hit = (u, v) => {
          const [sx, sy] = scr(u, v); if (sx < it.l || sx > it.r || sy < it.t || sy > it.b) return false; pt.x = sx; pt.y = sy;
          try {
            if (!it.e.isPointInStroke(pt.matrixTransform(it.inv))) return false;
            for (const c of it.clips) { const q = pt.matrixTransform(c.inv); if (!c.shapes.some(s => s.isPointInFill(q))) return false; }
            for (const o of it.occ) if (sx >= o.l && sx <= o.r && sy >= o.t && sy <= o.b && o.e.isPointInFill(pt.matrixTransform(o.inv))) return false;
            return true;
          } catch (e) { return false; }
        };
        let rows = 0, cols = 0;
        for (let j = 0; j < ny; j++) { const v = -ih / 2 + ih * (j + 0.5) / ny; for (let u = -iw / 2; u <= iw / 2; u += 1) if (hit(u, v)) { rows++; break; } }
        for (let i = 0; i < nx; i++) { const u = -iw / 2 + iw * (i + 0.5) / nx; for (let v = -ih / 2; v <= ih / 2; v += 1) if (hit(u, v)) { cols++; break; } }
        const score = Math.max(rows / ny, cols / nx);
        if ((rows >= 0.6 * ny || cols >= 0.4 * nx) && (!best || score > best.score)) best = { score, what: it.what };
      }
      if (best) res.online.push({ fid, t: x.t, what: best.what });
    }
  }
  return res;
}
function controls(u) {
  const out = [];
  for (const c of u.ctrs) {
    if (c.getBoundingClientRect().width < 2) continue;
    const V = visBox(c);
    for (const lab of c.querySelectorAll('label')) {
      const r = lab.getBoundingClientRect(); if (r.width < 1) continue;
      const name = lab.firstElementChild;
      const txt = short(labText(name || lab), 40);
      let why = '';
      if (r.right > V.right + 1 || r.left < V.left - 1) why = 'kilóg a sávból (' + Math.round(Math.max(r.right - V.right, V.left - r.left)) + 'px)';
      else for (const e of [lab, ...lab.children]) if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') { why = 'nem fér el (' + e.scrollWidth + 'px > ' + e.clientWidth + 'px)'; break; }
      if (!why && name) { const nr = name.getBoundingClientRect(), kr = (name.querySelector('.katex-html') || name).getBoundingClientRect(); if (kr.right > nr.right + 2 && kr.right > r.right - 1) why = 'a felirat szövege kilóg'; }
      if (why) out.push(u.id + ': «' + txt + '» ' + why);
    }
  }
  return out;
}

// ---------- oldalszintű vizsgálatok ----------
function cbChain(e) {
  const s = []; let x = e;
  while (x && x !== document.body && x !== document.documentElement) {
    const p = getComputedStyle(x).position; let y;
    if (p === 'fixed') return null;
    if (p === 'absolute') { y = x.parentElement; while (y && y !== document.body && y !== document.documentElement && getComputedStyle(y).position === 'static' && getComputedStyle(y).transform === 'none') y = y.parentElement; }
    else y = x.parentElement;
    if (!y) break; s.push(y); x = y;
  }
  return s;
}
function ctxOf(e) {
  const c = e.closest('figure,table,p,li,h1,h2,h3,h4,blockquote,.box,.exercise,dd,dt');
  if (!c) return '';
  if (c.tagName === 'FIGURE') return 'ábra ' + (c.id ? '#' + c.id : '«' + short(visText(c.querySelector('figcaption') || c)) + '»');
  if (c.tagName === 'TABLE') { const tr = c.querySelector('tr'); return 'táblázat «' + short(tr ? [...tr.cells].map(x => T(visText(x))).join(' | ') : visText(c)) + '»'; }
  return c.tagName.toLowerCase() + ' «' + short(visText(c)) + '»';
}
function describe(e) {
  const k = e.closest('.katex') || e.querySelector(':scope > .katex');
  const what = k ? 'képlet «' + short(texOf(k), 50) + '»' : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : '');
  const c = ctxOf(k || e);
  return what + (c && !(c.startsWith('p ') && !k && e.tagName === 'P') ? ' – ' + c : '');
}
function wideCulprits() {
  const W = cw() + 2, found = [];
  const esc = new Map();
  const escapes = e => {
    if (esc.has(e)) return esc.get(e);
    let v = false;
    const r = e.getBoundingClientRect();
    if (r.right > W && (r.width > 0 || r.height > 0) && !e.closest('.toc,.scrim')) {
      const ch = cbChain(e);
      v = !!ch && !ch.some(a => a !== document.body && getComputedStyle(a).overflowX !== 'visible' && a.getBoundingClientRect().left + a.clientLeft + a.clientWidth <= W);
    }
    esc.set(e, v); return v;
  };
  for (const e of document.body.querySelectorAll('*')) if (escapes(e) && !(e.parentElement && e.parentElement !== document.body && escapes(e.parentElement))) found.push(describe(e) + ' (' + Math.round(e.getBoundingClientRect().right) + 'px)');
  return [...new Set(found)].slice(0, 8);
}
function brokenInline() {
  const out = [];
  document.querySelectorAll('article .katex').forEach(k => {
    if (k.closest('.katex-display,.fig-label,.fig-controls,.check')) return;
    const html = k.querySelector(':scope > .katex-html'); if (!html) return;
    // a core.js nowrap-ragasztása az utolsó kivételével minden .base-t egy .kgrp-be tesz
    const bases = [...html.querySelectorAll(':scope > .base, :scope > .kgrp > .base')];
    for (let i = 0; i + 1 < bases.length; i++) {
      const a = bases[i].getBoundingClientRect(), b = bases[i + 1].getBoundingClientRect();
      if (!(b.top > a.top + 0.5 * a.height && b.left < a.left)) continue;
      // csak a rövid képleteket, és csak ha az egyik fél nagyon rövid lett (pl. «g =» | «9,81 N/kg», «P = U·» | «I»)
      const tex = texOf(k);
      if (tex.length > 25) return;
      const t = bs => T(bs.map(x => visText(x)).join(' ')).replace(/\s+([=+−⋅:<>≈])\s*/g, '$1').replace(/([=+−⋅:<>≈])\s+/g, '$1'), A = t(bases.slice(0, i + 1)), B = t(bases.slice(i + 1));
      if (Math.min(A.replace(/\s/g, '').length, B.replace(/\s/g, '').length) > 3) return;
      out.push('«' + A + '» | «' + B + '»' + (k.closest('table') ? ' (táblázatban)' : ''));
      return;
    }
  });
  return out;
}
// a képlet utáni rag/írásjel (-t, -ban, «.», «,», «)» …) a következő sor elejére tört, vagy a képlet előtti
// nyitójel («(», «„», «[») az előző sor végén maradt (a core.js nowrap-ragasztása ezt hivatott megakadályozni)
function orphans() {
  const out = [];
  const charRect = (t, i) => { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); return r.getClientRects()[0]; };
  document.querySelectorAll('article .katex').forEach(k => {
    if (k.closest('.katex-display,.fig-label,.fig-controls,.check,.exercise-head,.toc')) return;
    if (!k.getClientRects().length) return;
    const bs = k.querySelectorAll(':scope > .katex-html > .base, :scope > .katex-html > .kgrp > .base');
    const fb = (bs[0] || k).getBoundingClientRect(), lb = (bs[bs.length - 1] || k).getBoundingClientRect();
    if (!lb.width) return;
    const tex = short(texOf(k), 40);
    // a szomszédos szövegcsomópont: az auto-render (és a nowrap-ragasztás) a .katex-et soron belüli <span>-be teheti
    const adj = dir => { let x = k; while (x && !x[dir] && x.parentElement && x.parentElement.tagName === 'SPAN') x = x.parentElement; return x && x[dir]; };
    const z = adj('nextSibling'), a = adj('previousSibling');
    // szóközzel elválasztva is (pl. „$x$ -et”, „( $x$”): ott a törés a szóköznél jön, és a motor nem ragaszt
    const mz = z && z.nodeType === 3 ? /^(\s*)(?:[.,;:!?)\]”»…]|[-‑]\p{L})/u.exec(z.data) : null;
    if (mz) {
      const r = charRect(z, mz[1].length);
      if (r && r.top >= lb.bottom - 2 && r.left < lb.left) out.push('«' + tex + '» | «' + short(z.data.trim(), 8) + '»');
    }
    const ma = a && a.nodeType === 3 ? /[(\[„“«](?=\s*$)/u.exec(a.data) : null;
    if (ma) {
      const r = charRect(a, ma.index);
      if (r && r.bottom <= fb.top + 2 && r.left > fb.left) out.push('«' + ma[0] + '» | «' + tex + '»');
    }
  });
  return out;
}
function words() {
  const art = document.querySelector('article') || document.body;
  const REJ = 'script,style,noscript,svg,.katex,.katex-display,.fig-label,.fig-canvas,.fig-controls,.fig-error,figure.fig > :not(figcaption),.lesson-head,.prereq,.lesson-foot,.toc,.exercise-head,.box-title,.check,summary,button';
  const h2 = [...art.querySelectorAll('h2')].find(h => /Gyakorló feladatok/i.test(h.textContent));
  let ex = art.querySelector('section.exercises');
  if (!ex && h2 && h2.parentElement.querySelector('h2') === h2 && h2.parentElement !== art) ex = h2.parentElement;
  const next = h2 ? [...art.querySelectorAll('h2')].find(h => h.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_PRECEDING) : null;
  const inEx = n => ex ? ex.contains(n) : (h2 && (h2.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) && !(next && (next.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)));
  const w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(REJ) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let tot = 0, exw = 0, n;
  while ((n = w.nextNode())) { const c = n.textContent.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length; tot += c; if (inEx(n)) exw += c; }
  return { total: tot, noExercises: tot - exw };
}
function page() {
  const out = {};
  out.katex = katexBad(document);
  out.fig = [...document.querySelectorAll('.fig-error')].map(e => e.textContent);
  out.head = !!document.querySelector('.lesson-head');
  out.canvases = document.querySelectorAll('.fig-canvas svg').length;
  const walker = document.createTreeWalker(document.querySelector('article') || document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement.closest('script,style,.katex,code,pre,.no-math') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const raw = []; let n; while ((n = walker.nextNode())) { if (/\$|\\\(|\\\[|\\frac|\\vec|\^\{|_\{/.test(n.textContent)) raw.push(n.textContent.trim().slice(0, 120)); }
  out.rawTex = raw;
  out.scrollW = document.documentElement.scrollWidth; out.clientW = cw();
  out.height = document.documentElement.scrollHeight;
  out.wide = out.scrollW > out.clientW + 2 ? wideCulprits() : [];
  out.wideMath = [...document.querySelectorAll('.katex-display')].filter(e => e.scrollWidth > e.clientWidth + 2)
    .map(e => short(texOf(e), 90) + ' (' + e.scrollWidth + 'px > ' + e.clientWidth + 'px)');
  out.wideTables = [...document.querySelectorAll('article table')].map((e, i) => ({ e, i })).filter(x => x.e.scrollWidth > x.e.clientWidth + 2)
    .map(x => { const tr = x.e.querySelector('tr'); return (x.i + 1) + '. «' + short(tr ? [...tr.cells].map(c => T(visText(c))).join(' | ') : visText(x.e)) + '»'; });
  out.emptyFigs = [...document.querySelectorAll('figure.fig')].filter(f => !f.querySelector('.fig-canvas') && !f.querySelector('svg,img')).map(f => f.id || '?');
  out.controls = [].concat(...units().map(controls));
  out.brokenInline = brokenInline();
  out.orphans = orphans();
  out.defaultAria = document.querySelectorAll('.fig-canvas > svg[aria-label="ábra"]').length;
  out.words = words();
  return out;
}
function prepare() { document.querySelectorAll('details').forEach(d => d.open = true); document.body.classList.remove('toc-open'); units(); }
function figRect(fi, pad) { const f = document.querySelectorAll('figure.fig')[fi]; let r = f.getBoundingClientRect();
  if (pad != null && (r.top < pad || r.bottom > innerHeight - pad)) { scrollTo(scrollX, Math.max(0, r.top + scrollY - pad - 4)); r = f.getBoundingClientRect(); } return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, id: f.id || '' }; }
// képkészítés előtt: a nézetbe görgetett ábra legyen kirajzolva. A görgetés után a böngésző a következő képkockáig
// nem raszterizálja az új területet, és a Page.captureScreenshot (optimizeForSpeed) addig üres / félig rajzolt
// képet ad (vászon, kártyaháttér, KaTeX nélkül) – ezért két requestAnimationFrame-et várunk, és ellenőrizzük,
// hogy a vásznakon van-e SVG-tartalom, és az ábraaláírás KaTeX-e elkészült-e (különben újra várunk, max. ~1 s).
function figReady(fi) {
  const f = document.querySelectorAll('figure.fig')[fi]; if (!f) return true;
  for (const cv of f.querySelectorAll('.fig-canvas')) { const s = cv.querySelector(':scope > svg'); if (!s && !cv.querySelector('.fig-error')) return false; if (s && !s.querySelector('g') ) return false; }
  const cap = f.querySelector('figcaption');
  if (cap) { const w = document.createTreeWalker(cap, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.katex') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let n; while ((n = w.nextNode())) if (/\$|\\\(/.test(n.textContent)) return false; }
  return true;
}
const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
async function settle(fi) {
  if (document.fonts) await document.fonts.ready;
  for (let i = 0; i < 20; i++) { await frame(); if (figReady(fi)) return true; await new Promise(r => setTimeout(r, 50)); }
  return false;
}
const plans = () => units().map(u => Object.assign({ id: u.id, fi: u.fi, others: [...new Set(u.others.map(o => { const f = o.cv.closest('figure.fig'); return f ? [...document.querySelectorAll('figure.fig')].indexOf(f) : -1; }).filter(i => i >= 0 && i !== u.fi))] }, plan(u)));
function runState(ui, si) { const u = units()[ui], s = plan(u).states[si]; apply(u, s.vals); return checkUnit(u, si > 0); }
function runAll() { return units().map((u, ui) => { const p = plan(u); const r = p.states.map((s, si) => runState(ui, si)); apply(u, p.states[0].vals); return r; }); }
function reset(ui) { const u = units()[ui]; apply(u, plan(u).states[0].vals); }
let shotCss = null;
function shotMode(on) {   // képkészítés közben a ragadós fejléc ne takarja a nézetbe görgetett ábrát
  if (on && !shotCss) { shotCss = document.createElement('style'); shotCss.textContent = '.site-header{visibility:hidden !important}'; document.head.appendChild(shotCss); }
  if (!on && shotCss) { shotCss.remove(); shotCss = null; scrollTo(0, 0); }
}
// ---------- futó gázábrák (gasfig.js: Gas.figure) ----------
// minden Gas.figures[id]: újrakezdés, majd sec (de legalább a kijelzők legnagyobb wait-je + 0,5) másodpercnyi lejátszott idő step()-pel (rögzített mag és lépések:
// determinisztikus), utána: nem üres korongvászon, kijelző NaN/undefined/Infinity nélkül, megrajzolt grafikonok
const BADNUM = /NaN|undefined|Infinity|null|∞/;
function gasRun(sec) {
  const G = window.Gas && window.Gas.figures;
  if (!G) return { n: 0, figs: [] };
  const figs = [...document.querySelectorAll('figure.fig')];
  return { n: Object.keys(G).length, figs: Object.keys(G).map(id => {
    const g = G[id], host = document.getElementById(id), r = { id, fi: host ? figs.indexOf(host) : -1, sec: Math.max(sec, (+g.wait || 0) + 0.5), err: [], warn: [] };
    if (!host) { r.err.push('nincs ilyen id-jű elem'); return r; }
    try { g.pause(); g.reset(); g.step(r.sec); }
    catch (e) { r.err.push('hiba lejátszás közben (step): ' + String((e && e.message) || e).slice(0, 200)); return r; }
    // korongvászon: legyen rajta (nem átlátszó) képpont
    const cv = host.querySelector('.gas-canvas');
    if (!cv) r.err.push('nincs korongvászon (.gas-canvas)');
    else if (!cv.width || !cv.height) r.err.push('a korongvászon mérete 0 (rejtett ábra?)');
    else {
      try {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let k = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i]) { k++; break; }
        if (!k) r.err.push('a korongvászon üres (egy korong sem látszik)');
      } catch (e) { r.err.push('a korongvászon nem olvasható: ' + e.message); }
    }
    // számkijelzők
    for (const it of host.querySelectorAll('.gas-readout .item')) {
      const name = T(visText(it.querySelector('.name') || it));
      for (const nd of it.querySelectorAll('.num')) {
        const t = T(nd.textContent);
        if (!t) r.err.push('a(z) «' + name + '» kijelző üres');
        else if (BADNUM.test(t)) r.err.push('a(z) «' + name + '» kijelző: «' + short(t, 30) + '»');
      }
    }
    // grafikonok: van SVG, van rajta valami; az update rajzolt-e (gas-dyn csoport)
    host.querySelectorAll('.gas-graph').forEach((b, k) => {
      const svg = b.querySelector('.fig-canvas > svg'), nm = (k + 1) + '. grafikon';
      if (!svg) { if (!b.querySelector('.fig-error')) r.err.push(nm + ': nem készült el'); return; }
      const shapes = [...svg.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect')].filter(e => !e.closest('defs,clipPath,marker,pattern,mask'));
      if (!shapes.length) r.err.push(nm + ': üres');
      const dyn = svg.querySelector('g.gas-dyn');
      if (dyn && !dyn.firstElementChild) r.warn.push(nm + ': a változó rész (update) ' + String(r.sec).replace('.', ',') + ' s után sem rajzolt semmit');
    });
    // NaN / Infinity a rajzolt SVG-k koordinátáiban (a doboz overlay-e és a grafikonok)
    const bad = new Set();
    for (const svg of host.querySelectorAll('.fig-canvas > svg')) for (const e of svg.querySelectorAll('*'))
      for (const a of ['d', 'points', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'transform']) {
        const v = e.getAttribute(a); if (v && /NaN|Infinity/.test(v)) bad.add(e.tagName + '[' + a + ']');
      }
    if (bad.size) r.err.push('NaN/Infinity a rajzban: ' + [...bad].slice(0, 5).join(', '));
    return r;
  }) };
}
function gasReset() { const G = window.Gas && window.Gas.figures; if (G) for (const id in G) try { G[id].reset(); } catch (e) { } }
window.__fizchk = { shotMode, prepare, page, plans, runState, runAll, reset, figRect, settle, gasRun, gasReset };
})()`;

// ---------------- statikus (forrásszöveg-alapú) vizsgálatok ----------------
// Kész (ready) leckék: az assets/js/curriculum.js `available` mezője (a build.mjs a data/status.json alapján írja).
const avail = (() => {
  try {
    const s = fs.readFileSync(path.join(root, 'assets/js/curriculum.js'), 'utf8');
    const j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
    return new Map(j.lessons.map(l => [l.id, !!l.available]));
  } catch { return null; }
})();
// a feladatok minimális száma szintenként (docs/AUTHORING.md §3: „legalább 6 (L4–L5-ben 8–12)”)
const MIN_EX = { L1: 6, L2: 6, L3: 6, L4: 8, L5: 8 };
const MAX_KEY = 64;        // a haladás-átviteli kód ennyi feladatkulcsot kezel leckénként
const az = n => (n === 1 || /^5/.test(String(n)) ? 'az' : 'a');   // névelő számjegy előtt: az 1., az 5., a 2.
const lineAt = (src, i) => { let n = 1; for (let j = src.indexOf('\n'); j !== -1 && j < i; j = src.indexOf('\n', j + 1)) n++; return n; };
const decodeEnt = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const attrsOf = s => { const a = {}; for (const m of (s || '').matchAll(/([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''; return a; };
const hasCls = (a, c) => (' ' + (a.class || '').trim().split(/\s+/).join(' ') + ' ').includes(' ' + c + ' ');
// elhagyható záró tagú és üres elemek: ezeket nem tesszük a verembe
const NOSTACK = new Set(['p', 'li', 'dt', 'dd', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'option', 'colgroup', 'caption',
  'br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'wbr', 'col', 'area', 'base', 'embed', 'track', 'param']);

// Egyszerű HTML-bejárás: feladatok (data-key, .check, ul.mc), id-k, h2-k, szövegrészek (TeX), szkriptek.
function scanHtml(src) {
  // megjegyzések kiszűrése (a pozíciók megmaradnak)
  const s = src.replace(/<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, ' '));
  const out = { exercises: [], checks: [], mcs: [], ids: new Set(), h2: 0, texts: [], scripts: [], attrTex: [] };
  const stack = [];
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>\/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
  let last = 0, m;
  const exOf = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].ex) return stack[i].ex; return null; };
  while ((m = tagRe.exec(s))) {
    if (m.index > last) out.texts.push({ t: s.slice(last, m.index), at: last });
    last = tagRe.lastIndex;
    const close = m[1] === '/', name = m[2].toLowerCase();
    if (close) {
      const i = stack.map(x => x.name).lastIndexOf(name);
      if (i >= 0) stack.length = i;
      continue;
    }
    const a = attrsOf(m[3]);
    if (a.id) out.ids.add(a.id);
    if (name === 'h2') out.h2++;
    for (const k of ['data-label', 'data-unit']) if (a[k]) out.attrTex.push({ t: decodeEnt(a[k]), at: m.index, what: k });
    if (name === 'script' || name === 'style') {
      const end = s.toLowerCase().indexOf('</' + name, last);
      const stop = end < 0 ? s.length : end;
      if (name === 'script' && !a.src) out.scripts.push({ code: s.slice(last, stop), at: last });
      tagRe.lastIndex = last = stop;
      continue;
    }
    const ent = { name };
    if (hasCls(a, 'exercise')) { ent.ex = { key: a['data-key'], hasKey: 'data-key' in a, at: m.index, n: out.exercises.length + 1 }; out.exercises.push(ent.ex); }
    if (hasCls(a, 'check')) out.checks.push({ answer: a['data-answer'], type: a['data-type'], tol: a['data-tol'], at: m.index, ex: exOf() });
    if (name === 'ul' && hasCls(a, 'mc')) { ent.mc = { li: 0, correct: 0, at: m.index, ex: exOf() }; out.mcs.push(ent.mc); }
    if (name === 'li') {
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].name === 'ul' || stack[i].name === 'ol') { const mc = stack[i].mc; if (mc) { mc.li++; if ('data-correct' in a) mc.correct++; } break; }
    }
    if (!NOSTACK.has(name) && !/\/>$/.test(m[0])) stack.push(ent);
  }
  if (last < s.length) out.texts.push({ t: s.slice(last), at: last });
  return out;
}

// TeX-darabok egy szövegrészben (a KaTeX auto-render elválasztói: $$…$$, \[…\], $…$, \(…\))
const TEXRE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$]+?)\$|\\\(([\s\S]+?)\\\)/g;
// elveszett backslash gyanúja: TeX-parancsnév backslash nélkül («frac12», «5 gt 3», «Delta t»)
// (a gt/lt/le/ge csak két operandus között, szóközökkel: «x gt 2» – a «v_0 - gt», «-gt^2» a g·t szorzat)
const BARE = /(?<![\\a-zA-Z])(frac|sqrt|cdot|times|Delta|alpha|omega)(?![a-zA-Z])|(?<=[\w})]\s+)(gt|lt|le|ge)(?=\s+[\w{(\\])/;
const stripText = t => t.replace(/\\(?:text|textbf|textit|mathrm|mathit|mathbf|operatorname|unit|label|tag)\s*\{[^{}]*\}/g, ' ');
// TeX-parancsok, amelyek JS-stringben egyetlen backslash-sel elrontódnak ('\nu' → sortörés + u, '\theta' → tab + heta, '\alpha' → alpha)
const TEXCMD = new Set(('alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma tau upsilon phi varphi chi psi omega ' +
  'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega frac dfrac tfrac sqrt cdot cdots ldots dots times div pm mp le leq ge geq ne neq lt gt approx sim simeq equiv propto infty ' +
  'vec hat bar overline underline dot ddot tilde widehat overrightarrow text textbf mathrm mathbf mathit mathcal boldsymbol unit liter dd vv abs avg left right big Big ' +
  'circ quad qquad sum prod int oint iint partial nabla to rightarrow leftarrow Rightarrow Leftrightarrow mapsto sin cos tan tg ctg arctg log ln exp lim max min ' +
  'angle perp parallel binom displaystyle ell hbar prime langle rangle lvert rvert lVert rVert mid odot otimes oplus cap cup subset in notin forall exists neg land lor setminus emptyset ' +
  'begin end aligned cases matrix pmatrix color colorbox boxed hspace vspace kern mathrel mathbin mathop limits nolimits uparrow downarrow updownarrow leftrightarrow ' +
  'triangle Box square degree checkmark not newline').split(/\s+/));

function staticChecks(abs, src, isLesson) {
  const issues = [], warnings = [], info = {};
  const E = (k, t, n = 1) => issues.push({ k, t, n }), Wn = (k, t, n = 1) => warnings.push({ k, t, n });
  const base = path.basename(abs, '.html');
  const m = src.match(/data-lesson="([^"]+)"/);
  const H = scanHtml(src);
  const nEx = H.exercises.length;
  if (isLesson) {
    if (!m) E('static', 'hiányzik a <body data-lesson="…">');
    else if (m[1] !== base) E('static', `data-lesson (${m[1]}) ≠ fájlnév (${base})`);
    const nSol = (src.match(/class="solution[ "]/g) || []).length;
    if (!nEx) E('static', 'nincs .exercise feladat');
    if (nSol < nEx) E('static', `${nEx} feladat, de csak ${nSol} megoldás`);
    const lv = (m ? m[1] : base).slice(0, 2);
    if (nEx && MIN_EX[lv] && nEx < MIN_EX[lv]) Wn('fewExercises', `kevés gyakorló feladat: ${nEx} (${lv}-ben legalább ${MIN_EX[lv]}, lásd AUTHORING §3)`);
  }
  if (isLesson && cur && m && !curIds.has(m[1])) E('static', `az id nincs a tantervben: ${m[1]}`);

  // ---- feladatok: data-key (állandó azonosító a „megoldva” állapothoz és a haladás átviteléhez) ----
  // leckeszabály: a leckek/L*/ mappán kívüli fájlokra (tmp/…, leckek/_dev/…) nem vonatkozik
  const exLabel = ex => `${ex.n}. feladat (${lineAt(src, ex.at)}. sor)`;
  const keyed = H.exercises.filter(x => x.hasKey);
  if (isLesson && nEx && !keyed.length) E('dataKey', `egyik feladatnak sincs data-key attribútuma (${nEx} feladat) – pótold: node tools/add-datakeys.mjs`, nEx);
  else if (isLesson) {
    const seen = new Map();
    for (const ex of H.exercises) {
      if (!ex.hasKey) { E('dataKey', `${exLabel(ex)}: nincs data-key (új feladat: a lecke eddigi legnagyobb kulcsa + 1)`); continue; }
      if (!/^[1-9]\d*$/.test(ex.key) || +ex.key > MAX_KEY) { E('dataKey', `${exLabel(ex)}: hibás data-key="${ex.key}" (1–${MAX_KEY} közötti egész kell)`); continue; }
      if (seen.has(ex.key)) E('dataKey', `${exLabel(ex)}: ismétlődő data-key="${ex.key}" (már ${az(seen.get(ex.key).n)} ${seen.get(ex.key).n}. feladaté)`);
      else seen.set(ex.key, ex);
    }
  }
  // ---- .check és ul.mc ----
  for (const c of H.checks) {
    const where = c.ex ? exLabel(c.ex) : `${lineAt(src, c.at)}. sor`;
    if (c.answer == null || !c.answer.trim()) E('checkAnswer', `${where}: .check data-answer nélkül`);
    else if (c.type !== 'text' && !/^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(c.answer)) E('checkAnswer', `${where}: a .check data-answer értéke („${c.answer}”) nem ponttal írt szám – szöveges válaszhoz data-type="text" kell`);
    if (c.tol != null && !/^\s*(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*%?\s*$/i.test(c.tol)) E('checkAnswer', `${where}: a data-tol értéke („${c.tol}”) nem szám vagy százalék`);
    if (!c.ex) E('outsideExercise', `${where}: .check feladaton (.exercise) kívül – a megoldott-állapot csak feladathoz kötődhet`);
  }
  for (const mc of H.mcs) {
    const where = mc.ex ? exLabel(mc.ex) : `${lineAt(src, mc.at)}. sor`;
    if (!mc.ex) E('outsideExercise', `${where}: ul.mc feladaton (.exercise) kívül`);
    if (mc.correct !== 1 || mc.li < 2) E('mcSpec', `${where}: az ul.mc-ben ${mc.li} válasz és ${mc.correct} helyes (li data-correct) van – legalább 2 válasz és pontosan 1 helyes kell`);
  }

  // ---- linkek ----
  const idsCache = new Map();
  // egy fájl horgonyai: a forrásban lévő id-k + a futás közben generáltak (h2: s1…sN, feladat: f<data-key>)
  const anchorsOf = (file, h) => {
    if (idsCache.has(file)) return idsCache.get(file);
    if (!h) { try { h = scanHtml(fs.readFileSync(file, 'utf8')); } catch { h = null; } }
    const r = h && { ids: h.ids, h2: h.h2, nEx: h.exercises.length, keys: new Set(h.exercises.filter(x => x.hasKey).map(x => x.key)) };
    idsCache.set(file, r); return r;
  };
  const anchorOk = (A, frag) => {
    if (A.ids.has(frag)) return true;
    let q;
    if ((q = frag.match(/^s(\d+)$/))) return +q[1] >= 1 && +q[1] <= A.h2;
    if ((q = frag.match(/^f(\d+)$/))) return A.keys.size ? A.keys.has(q[1]) : +q[1] >= 1 && +q[1] <= A.nEx;
    return false;
  };
  const plannedSeen = new Set();
  for (const lm of src.matchAll(/href="([^"#:]*)(?:#([^"]*))?"/g)) {
    const [, file, frag] = lm;
    if (!file && frag == null) continue;
    if (file && !/\.html$/.test(file)) continue;
    const target = file ? path.resolve(path.dirname(abs), file) : abs;
    const tid = path.basename(target, '.html');
    if (file && !fs.existsSync(target)) {
      if (!curIds.has(tid)) E('static', `hibás link: ${file}`);
      else if (avail && !avail.get(tid) && !plannedSeen.has(tid)) { plannedSeen.add(tid); Wn('plannedLink', `link még nem kész (planned) leckére: ${file}`); }
      continue;
    }
    if (file && curIds.has(tid) && avail && !avail.get(tid) && !plannedSeen.has(tid)) { plannedSeen.add(tid); Wn('plannedLink', `link még nem kész (planned) leckére: ${file}`); }
    if (frag) {
      const A = anchorsOf(target, target === abs ? H : null);
      if (A && !anchorOk(A, decodeURIComponent(frag))) E('brokenAnchor', `hibás horgony: ${file || ''}#${frag} – ${file ? 'a céloldalon' : 'az oldalon'} nincs id="${frag}"`);
    }
  }
  const idc = {}; for (const im of src.matchAll(/\sid="([^"]+)"/g)) idc[im[1]] = (idc[im[1]] || 0) + 1;
  for (const k in idc) if (idc[k] > 1) E('static', `ismétlődő id="${k}"`);
  for (const sm of src.matchAll(/Fig\.make\(\s*['"]#([^'"]+)['"]/g)) if (!idc[sm[1]]) E('static', `Fig.make('#${sm[1]}'): nincs ilyen id`);
  if (!/assets\/js\/fig\.js/.test(src) && /Fig\.make/.test(src)) E('static', 'a fig.js nincs betöltve');
  // futó gázábra: Gas.figure('#id') és a három szkript sorrendben (fig.js, gas.js, majd gasfig.js)
  // (csak a beágyazott szkriptekben: a szövegben, megjegyzésben említett Gas.figure nem számít)
  const gasCode = H.scripts.map(x => x.code).join('\n'), nGas = (gasCode.match(/Gas\.figure\(/g) || []).length;
  for (const sm of gasCode.matchAll(/Gas\.figure\(\s*['"]#([^'"]+)['"]/g)) if (!idc[sm[1]]) E('static', `Gas.figure('#${sm[1]}'): nincs ilyen id`);
  if (nGas) {
    const at = n => src.search(new RegExp('<script[^>]*\\ssrc="[^"]*assets/js/' + n + '\\.js"'));
    const [fj, gj, gf] = ['fig', 'gas', 'gasfig'].map(at);
    if (fj < 0 || gj < 0 || gf < 0) E('static', 'Gas.figure: hiányzik a ' + [['fig.js', fj], ['gas.js', gj], ['gasfig.js', gf]].filter(x => x[1] < 0).map(x => x[0]).join(', ') + ' (sorrend: fig.js, gas.js, gasfig.js)');
    else if (!(fj < gf && gj < gf)) E('static', 'Gas.figure: a gasfig.js a fig.js és a gas.js UTÁN töltődjön');
  }

  // ---- elveszett backslash a TeX-ben (szövegben, data-label/data-unit attribútumban) ----
  const texHits = [];
  const texCheck = (tex, at) => {
    const b = BARE.exec(stripText(tex));
    if (b) texHits.push(`«${tex.replace(/\s+/g, ' ').trim().slice(0, 60)}» (${b[1] || b[2]}, ${lineAt(src, at)}. sor)`);
  };
  for (const seg of H.texts) { const t = decodeEnt(seg.t); for (const x of t.matchAll(TEXRE)) texCheck(x[1] ?? x[2] ?? x[3] ?? x[4], seg.at); }
  for (const a of H.attrTex) texCheck(a.t, a.at);
  if (texHits.length) Wn('texBackslash', `${texHits.length} képletben backslash nélküli TeX-parancs gyanúja (elveszett \\?): ` + texHits.slice(0, 6).join(', ') + (texHits.length > 6 ? ', …' : ''), texHits.length);

  // ---- JS-stringben egyetlen backslash-sel írt TeX-parancs (a Fig.-hívások feliratai: '\\nu' kell, nem '\nu') ----
  const jsHits = [];
  const STR = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g;
  for (const sc of H.scripts) {
    if (!/\b(Fig|Gas)\b/.test(sc.code)) continue;
    for (const x of sc.code.matchAll(STR)) {
      const lit = x[0]; if (lit[0] === '/') continue;
      if (lit[0] === '`' && /String\.raw\s*$/.test(sc.code.slice(Math.max(0, x.index - 12), x.index))) continue;
      const body = lit.slice(1, -1);
      for (let i = 0; i < body.length; i++) {
        if (body[i] !== '\\') continue;
        const n = body[i + 1];
        if (n === '\\') { i++; continue; }
        const w = (body.slice(i + 1).match(/^[a-zA-Z]+/) || [''])[0];
        // TeX-köz és -jel egyetlen backslash-sel: a JS a '\;' '\,' '\!' '\:' '\ ' '\{' '\}' '\%' '\_' '\#' '\&' '\|' backslash-ét
        // elhagyja ('\;(\mathrm{MeV})' → «; (MeV)»)
        if (!w && n && ';,!: {}%_#&|'.includes(n)) {
          const nm = n === ' ' ? '\\ (szóköz)' : '\\' + n;
          jsHits.push(`«${lit.slice(0, 50)}» (${nm}: a JS elhagyja a backslash-t; \\\\${n === ' ' ? ' ' : n} kell, ${lineAt(src, sc.at + x.index)}. sor)`);
          i += 1; continue;
        }
        if (w && TEXCMD.has(w)) {
          const esc = { n: 'sortöréssé', t: 'tabulátorrá', r: 'kocsivissza-jellé', f: 'lapdobássá', b: 'backspace-szé', v: 'függőleges tabulátorrá' }[n];
          jsHits.push(`«${lit.slice(0, 50)}» (\\${w}: a JS ${esc ? 'a \\' + n + '-t ' + esc + ' alakítja' : 'elhagyja a backslash-t'}; \\\\${w} kell, ${lineAt(src, sc.at + x.index)}. sor)`);
        }
        i += Math.max(1, w.length);
      }
    }
  }
  if (jsHits.length) Wn('jsBackslash', `${jsHits.length} JS-stringben egyetlen backslash-sel írt TeX-parancs vagy -köz: ` + jsHits.slice(0, 6).join(', ') + (jsHits.length > 6 ? ', …' : ''), jsHits.length);

  return { issues, warnings, info, nGas };
}

// csúszkaállásonkénti eredmények összevonása: ugyanaz a hiba több állásban → egy sor, az állások listájával
function aggregate(plan, results) {
  const groups = new Map();
  let soft = false;
  const put = (kind, key, msg, st, px, fid) => {
    const k = kind + '\u0000' + fid + '\u0000' + key;
    let g = groups.get(k); if (!g) { g = { kind, msg, st: [], px: 0, fid, hard: false }; groups.set(k, g); }
    if (!g.st.includes(st)) g.st.push(st); g.px = Math.max(g.px, px || 0); if (!soft) g.hard = true;
  };
  results.forEach((r, si) => {
    const st = plan.states[si].name; soft = !!plan.states[si].soft;
    r.out.forEach(o => put('labelOut', o.t + o.h, px => `«${o.t}» ${px}px-lel kilóg a vászonból ` + (o.h ? '(vízszintesen – levágódik)' : '(függőlegesen: túl a csúszkás ábra kártyáján, ill. az aláírásba / a csúszkákba lóg)'), st, o.px, o.fid));
    r.overlap.forEach(o => put('labelOverlap', o.a + '\u0000' + o.b, () => `«${o.a}» és «${o.b}»`, st, 0, o.fid));
    r.online.forEach(o => put('labelOnLine', o.t, () => `«${o.t}» feliratot ${o.what} húzza át`, st, 0, o.fid));
    (r.touch || []).forEach(o => put('labelTouch', o.a + '\u0000' + o.b, () => `«${o.a}» és «${o.b}» részben fedi egymást`, st, 0, o.fid));
    (r.fbox || []).forEach(o => put('flowOverflow', o.t, px => `«${o.t}» felirata ${px} px-lel kilóg a flowBox dobozából – add meg a doboz w-jét (h-ját), vagy rövidítsd a feliratot`, st, o.px, o.fid));
    (r.clip || []).forEach(o => put('labelClip', o.t, px => `«${o.t}» betűjéből ${px} px levágódik a vászon szélén (a KaTeX-doboz legfeljebb 3 px-lel lóg ki, de a jel maga is)`, st, o.px, o.fid));
    if (si > 0) (r.ferr || []).forEach(o => put('figError', o.t, () => o.t, st, 0, o.fid));   // alapállásban a page() már jelzi
    if (si > 0) (r.kerr || []).forEach(o => put('katexState', o.t, () => o.t, st, 0, o.fid));
  });
  const n = plan.states.length;
  return [...groups.values()].map(g => {
    let sts = '';
    if (!(g.st.length === 1 && g.st[0] === 'alap')) sts = g.st.length === n && n > 2 ? ' [minden állásban]' : ' [' + (g.st.length > 5 ? g.st.slice(0, 5).join('; ') + `; … (${g.st.length} állás)` : g.st.join('; ')) + ']';
    return { kind: g.kind, soft: !g.hard, text: (g.fid ? `${g.fid} (${plan.id} csúszkáival)` : plan.id) + `${sts}: ${g.msg(g.px)}` + (g.hard ? '' : ' (csak az animáció köztes állásában – figyelmeztetés, de javítsd)') };
  });
}

function shotDir(abs, isLesson) {
  const base = path.basename(abs, '.html');
  const shotsRoot = OUTROOT || path.join(root, 'tmp', 'shots');
  let d = path.join(shotsRoot, base);
  if (!isLesson && curIds.has(base)) d = path.join(shotsRoot, base + '.copy');
  return { d, shotsRoot };
}
function emptyDir(d, shotsRoot) {
  const rd = path.resolve(d);
  if (!rd.startsWith(path.resolve(shotsRoot) + path.sep)) throw new Error('nem törlök a képek mappáján kívül: ' + rd);
  if (fs.existsSync(rd)) for (const f of fs.readdirSync(rd)) fs.rmSync(path.join(rd, f), { recursive: true, force: true });
  fs.mkdirSync(rd, { recursive: true });
}

async function checkFile(browser, abs) {
  const rel = path.relative(root, abs);
  const isLesson = /^leckek\/L[1-5]\/[^/]+\.html$/.test(rel.split(path.sep).join('/'));
  const src = fs.readFileSync(abs, 'utf8');
  const SC = staticChecks(abs, src, isLesson);
  const I = SC.issues, W = SC.warnings, info = SC.info;
  const notes = [], shots = [];
  const addI = (k, t, n = 1) => { I.push({ k, t, n }); }, addW = (k, t, n = 1) => { W.push({ k, t, n }); };
  let words = null, nStates = 0;
  const nGas = SC.nGas;
  const { d: outDir, shotsRoot } = shotDir(abs, isLesson);
  if (browser && (SHOT || FIGS || DARK)) emptyDir(outDir, shotsRoot);
  if (browser) {
    for (const [mode, w, h, mob] of [['desktop', 1280, 900, false], ['mobile', 390, 844, true]]) {
      const page = await openPage(browser.port);
      try {
        const errs = [];
        page.on(m => {
          if (m.method === 'Runtime.exceptionThrown') errs.push('JS-kivétel: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
          if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push('Konzol: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').replace(/\n\s*at [\s\S]*$/, '').replace(/\s+/g, ' ').trim().slice(0, 300));
          if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errs.push('Napló: ' + m.params.entry.text.slice(0, 300) + (m.params.entry.url ? ' (' + m.params.entry.url.split('/').slice(-2).join('/') + ')' : ''));
        });
        await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable');
        await page.send('Page.addScriptToEvaluateOnNewDocument', { source: LIB });
        await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
        await load(page, 'file://' + abs, w, h, mob);
        const ok = await evalJSON(page, 'JSON.stringify(!!window.__fizchk)');
        if (!ok) throw new Error('a vizsgáló szkript nem töltődött be az oldalba');
        await page.send('Runtime.evaluate', { expression: '__fizchk.prepare()' });
        await sleep(150);
        const res = await evalJSON(page, 'JSON.stringify(__fizchk.page())');
        const M = mode === 'desktop' ? 'desktop' : 'mobil';
        if (mode === 'desktop') {
          if (errs.some(e => /ERR_FILE_NOT_FOUND/.test(e)) && /\.\.\/\.\.\/assets\//.test(src) && !isLesson)
            notes.push('tipp: a „../../assets/…” útvonal csak két mappamélységben működik (leckek/L1/x.html, tmp/<mappa>/x.html)');
          res.katex.slice(0, 20).forEach(e => addI('katex', 'KaTeX: ' + e));
          if (res.katex.length > 20) addI('katex', `… és még ${res.katex.length - 20} KaTeX-hiba`, res.katex.length - 20);
          res.fig.forEach(e => addI('figError', 'Ábra: ' + e));
          res.rawTex.slice(0, 10).forEach(t => addI('rawTex', 'Renderelatlan TeX: «' + t + '»'));
          if (isLesson && !res.head) addI('head', 'a core.js nem futott le (nincs lesson-head)');
          const nFig = (src.match(/Fig\.make\(/g) || []).length;
          if (res.canvases < nFig) addI('figCount', `${nFig} Fig.make hívás, de csak ${res.canvases} ábra jött létre`);
          res.emptyFigs.forEach(id => addI('emptyFig', `üres <figure id="${id}">`));
          res.wideMath.forEach(t => addI('wideMath', 'Túl széles képlet (desktop): ' + t));
          words = res.words;
        } else {
          if (res.scrollW > res.clientW + 2) addI('overflow', `mobilon vízszintesen túlcsordul (${res.scrollW}px > ${res.clientW}px): ${res.wide.join('; ') || '(a kilógó elem nem azonosítható)'}`);
          res.wideMath.forEach(t => addI('wideMath', 'Túl széles képlet mobilon – tördeld (aligned) vagy rövidítsd: ' + t));
          if (res.wideTables.length) addW('wideTable', `${res.wideTables.length} táblázat mobilon csak vízszintes görgetéssel fér el: ${res.wideTables.join('; ')}`, res.wideTables.length);
          if (res.brokenInline.length) addW('brokenInline', `${res.brokenInline.length} rövid szövegközi képletet mobilon kettévág a sortörés: ` + res.brokenInline.slice(0, 6).join(', ') + (res.brokenInline.length > 6 ? ', …' : ''), res.brokenInline.length);
        }
        res.controls.forEach(t => addW('controlLabel', `Csúszkafelirat csonkolódik (${M}): ` + t));
        if (res.orphans.length) addW('orphanGlyph', `Képlet melletti rag/írásjel másik sorba tört (${M}): ${res.orphans.length}: ` + res.orphans.slice(0, 6).join(', ') + (res.orphans.length > 6 ? ', …' : ''), res.orphans.length);
        if (mode === 'desktop' && res.defaultAria) { info.defaultAria = res.defaultAria; notes.push(`${res.defaultAria} ábra alapértelmezett „ábra” aria-labellel (Fig.make alt: … nélkül)`); }
        // ábrák csúszkaállásai
        const plans = await evalJSON(page, 'JSON.stringify(__fizchk.plans())');
        if (mode === 'desktop') {
          plans.forEach(p => { p.err.forEach(e => addI('dataStates', `${p.id}: ${e}`)); (p.warn || []).forEach(e => addW('paramOffStep', `${p.id}: ${e}`)); notes.push(...p.notes); nStates += p.states.length; });
        }
        let all;
        if (!FIGS) all = await evalJSON(page, 'JSON.stringify(__fizchk.runAll())');
        else all = plans.map(() => null);
        // képek
        const figN = await evalJSON(page, "JSON.stringify(document.querySelectorAll('figure.fig').length)");
        const shoot = async (fi, suffix) => {
          // függőlegesen 16 px margó: a megengedett (legfeljebb 14 px-es) függőleges feliratkilógás is látsszon a képen
          const pad = 6, padY = 16;
          // az ábrát a nézetbe görgetjük: így nem kell az egész oldalt újrarajzolni (captureBeyondViewport lassú)
          const r = await evalJSON(page, `JSON.stringify(__fizchk.figRect(${fi}, ${padY}))`);
          if (r.w < 2 || r.h < 2) return;
          // a görgetés / állásváltás után megvárjuk a kirajzolást (lásd settle: különben üres vagy félig rajzolt kép)
          const ready = await page.send('Runtime.evaluate', { expression: `__fizchk.settle(${fi})`, awaitPromise: true, returnByValue: true });
          if (ready.result && ready.result.value === false) notes.push(`${r.id || 'ábra ' + (fi + 1)}${suffix ? ' [' + suffix + ']' : ''} (${mode}): a kép készítésekor az ábra még nem volt kész (üres vászon vagy renderelatlan aláírás) – nézd meg a képet`);
          // egész képpontra kerekített kivágás: tört eltolásnál a képernyőkép újramintavételez, és a vízszintes
          // 1 px-es vonalak (rács) két halvány sorra kenődnének – a képen eltűnnének, a böngészőben nem
          const cx = Math.floor(Math.max(0, r.x - pad)), cy = Math.floor(Math.max(0, r.y - padY));
          const cw = Math.ceil(r.x + r.w + pad) - cx, ch = Math.ceil(r.y + r.h + padY) - cy;
          const shot = await page.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, captureBeyondViewport: ch > h, clip: { x: cx, y: cy, width: cw, height: ch, scale: mode === 'mobile' ? 2 : 1 } });
          const out = path.join(outDir, `fig-${String(fi + 1).padStart(2, '0')}-${r.id || 'nn'}.${mode}${suffix ? '.' + suffix : ''}.png`);
          fs.writeFileSync(out, Buffer.from(shot.data, 'base64')); shots.push(path.relative(root, out));
        };
        if (FIGS || DARK) await page.send('Runtime.evaluate', { expression: '__fizchk.shotMode(true)' });
        if (FIGS) {
          for (let ui = 0; ui < plans.length; ui++) {
            all[ui] = [];
            for (let si = 0; si < plans[ui].states.length; si++) {
              all[ui].push(await evalJSON(page, `JSON.stringify(__fizchk.runState(${ui}, ${si}))`));
              if (plans[ui].fi >= 0) { await shoot(plans[ui].fi, plans[ui].states[si].suffix); }
              // a közös állapotú (share) társábrák képe is, minden nem alapállásban (az alapállásút a saját egysége adja)
              if (si > 0) for (const ofi of plans[ui].others || []) await shoot(ofi, plans[ui].states[si].suffix);
            }
            await page.send('Runtime.evaluate', { expression: `__fizchk.reset(${ui})` });
          }
          const done = new Set(plans.map(p => p.fi));
          for (let fi = 0; fi < figN; fi++) if (!done.has(fi)) await shoot(fi, '');
        }
        if (DARK && mode === 'desktop') {
          await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
          await sleep(250);
          for (let fi = 0; fi < figN; fi++) await shoot(fi, 'dark');
          await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
        }
        // futó gázábrák (Gas.figure): GASSEC s (vagy a leghosszabb wait + 0,5 s) lejátszás után (csak desktopon: a mobil ugyanazt számolná);
        // --figs-nél a lejátszott állapotról is kép (….desktop.gas.png), utána vissza a kezdőállapotba
        if (mode === 'desktop' && nGas) {
          const gr = await evalJSON(page, `JSON.stringify(__fizchk.gasRun(${GASSEC}))`);
          if (gr.n < nGas) addI('gasFig', `${nGas} Gas.figure hívás, de csak ${gr.n} futó gázábra jött létre`);
          for (const g of gr.figs) {
            g.err.forEach(e => addI('gasFig', `Gázábra ${g.id} (${huSec(g.sec)} s lejátszás után): ${e}`));
            g.warn.forEach(e => addW('gasGraph', `Gázábra ${g.id} (${huSec(g.sec)} s lejátszás után): ${e}`));
            if (FIGS && g.fi >= 0) await shoot(g.fi, 'gas');
          }
          if (gr.figs.length) notes.push(`${gr.figs.length} futó gázábra vizsgálva ${[...new Set(gr.figs.map(g => huSec(g.sec)))].join('/')} s lejátszás után`);
          await page.send('Runtime.evaluate', { expression: '__fizchk.gasReset()' });
        }
        if (FIGS || DARK) { await page.send('Runtime.evaluate', { expression: '__fizchk.shotMode(false)' }); await sleep(100); }
        plans.forEach((p, ui) => aggregate(p, all[ui]).forEach(a => {
          const lab = { labelOut: `Ábrafelirat (${M}): `, labelOverlap: `Ábrafeliratok átfedése (${M}): `, labelOnLine: `Ábrafeliratot vonal húzza át (${M}): `, labelTouch: `Ábrafeliratok részleges átfedése (${M}): `, labelClip: `Ábrafelirat a vászon szélén (${M}): `, flowOverflow: `Folyamatábra-felirat a dobozon kívül (${M}): `, figError: `Ábrahiba csúszkaállásban (${M}): `, katexState: `KaTeX-hiba ábrafeliratban csúszkaállásban (${M}): ` }[a.kind];
          if (a.soft || a.kind === 'labelOnLine' || a.kind === 'labelTouch' || a.kind === 'labelClip' || a.kind === 'flowOverflow') addW(a.kind, lab + a.text); else addI(a.kind, lab + a.text);
        }));
        // JS-/konzolhibák: a csúszkaállások bejárása UTÁN, hogy a nem alapállásban keletkezők is látsszanak.
        // A KaTeX „No character metrics” üzenete csak figyelmeztetés (a jel kirajzolódik, legfeljebb rosszul igazodik).
        for (const e of new Set(errs)) {
          // a fig.js „[fig] f-x: Error: …” konzolüzenete ugyanaz, mint a már jelzett ábrahiba
          const fm = e.match(/^Konzol: \[fig\] .*?Error: (.*)$/);
          if (fm && I.some(x => (x.k === 'figError') && x.t.endsWith('Ábrahiba: ' + fm[1]))) continue;
          const metr = /No character metrics for/.test(e);
          if (mode === 'desktop') (metr ? addW : addI)(metr ? 'katexMetrics' : 'js', metr ? 'KaTeX: nincs betűmetrika – ' + e.replace(/^Konzol: /, '') : e);
          else if (!I.some(x => x.t === e) && !W.some(x => x.t.endsWith(e.replace(/^Konzol: /, '')))) (metr ? addW : addI)(metr ? 'katexMetrics' : 'js', '(mobil) ' + e);
        }
        if (SHOT) {
          const H0 = await evalJSON(page, 'JSON.stringify(document.documentElement.scrollHeight)');
          const H = Math.min(H0, 160000), seg = 1400;
          if (H0 > H) notes.push(`teljes oldalas kép (${mode}): csak az első ${H} px (az oldal ${H0} px magas)`);
          for (let y = 0, i = 1; y < H; y += seg, i++) {
            const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: w, height: Math.min(seg, H - y), scale: 1 } });
            const out = path.join(outDir, `page.${mode}.${i}.png`);
            fs.writeFileSync(out, Buffer.from(shot.data, 'base64')); shots.push(path.relative(root, out));
          }
        }
      } finally { await page.close(); }
    }
  }
  if (nStates) notes.unshift(`${nStates} ábraállapot vizsgálva`);
  // a desktopon és mobilon szó szerint egyező üzenetek összevonása
  const merge = L => {
    const out = [], at = new Map();
    for (const x of L) {
      const m = x.t.match(/^(.*?) \((desktop|mobil)\): ([\s\S]*)$/);
      const key = m && m[1] + '\u0000' + m[3];
      if (m && at.has(key) && at.get(key).mode !== m[2]) { const o = at.get(key); o.x.t = `${m[1]} (desktop+mobil): ${m[3]}`; at.delete(key); continue; }
      const o = { k: x.k, t: x.t, n: x.n }; out.push(o);
      if (m) at.set(key, { x: o, mode: m[2] });
    }
    return out;
  };
  const MI = merge(I), MW = merge(W);
  const counts = {}; for (const x of MI.concat(MW)) counts[x.k] = (counts[x.k] || 0) + x.n;
  const issues = MI.map(x => x.t), warnings = MW.map(x => x.t);
  return { file: rel, ok: !issues.length, issues, warnings, shots, words, notes, counts, info, lesson: isLesson, shotDir: shots.length ? path.relative(root, outDir) : null };
}

function report(r) {
  if (JSONOUT) return;
  const wtxt = r.words ? ` (${r.words.total} szó, a gyakorló feladatok nélkül ${r.words.noExercises})` : '';
  console.log((r.issues.length ? `✗ ${r.file}${wtxt}\n    - ${r.issues.join('\n    - ')}` : `✓ ${r.file}${wtxt}`));
  for (const w of r.warnings) console.log('    ~ figyelmeztetés: ' + w);
  // a képekhez tartozó megjegyzések (állapotszám, ismétlődő data-states elem) csak képkészítéskor
  const nt = SHOT || FIGS || DARK ? r.notes : r.notes.filter(n => !/ábraállapot vizsgálva$|külön s\d+ kép nem készül$/.test(n));
  if (nt.length) console.log('    · ' + nt.join('\n    · '));
  if (r.shots.length) console.log(`    ${r.shots.length} kép: ${r.shotDir}/`);
}

let exit = 0;
const results = [];
let browser = null;
try {
  if (CHROME) browser = await launch();
  const conc = (SHOT || FIGS || DARK || !browser) ? 1 : CONC;
  const slots = new Array(files.length);
  let next = 0, printed = 0;
  const flush = () => { while (printed < files.length && slots[printed]) { report(slots[printed]); results.push(slots[printed]); printed++; } };
  const worker = async () => {
    while (next < files.length) {
      const i = next++, abs = files[i];
      let r;
      try { r = await checkFile(browser, abs); }
      catch (e) {
        exit = 2;
        r = { file: path.relative(root, abs), ok: false, issues: ['az ellenőrzés nem futott le: ' + e.message], warnings: [], shots: [], words: null, notes: [], counts: { internal: 1 }, lesson: null, shotDir: null };
      }
      slots[i] = r; flush();
    }
  };
  await Promise.all(Array.from({ length: Math.min(conc, files.length) }, worker));
} catch (e) {
  console.error('check.mjs: ' + e.message);
  exit = 2;
} finally {
  if (browser) { browser.proc.kill(); await sleep(300); fs.rmSync(browser.prof, { recursive: true, force: true }); }
}
const nBad = results.filter(r => !r.ok).length, nWarn = results.filter(r => r.warnings.length).length;
if (!exit && nBad) exit = 1;
if (JSONOUT) console.log(JSON.stringify(results, null, 1));
else {
  const tot = {}, inf = {}; results.forEach(r => { for (const k in r.counts) tot[k] = (tot[k] || 0) + r.counts[k]; for (const k in r.info || {}) inf[k] = (inf[k] || 0) + r.info[k]; });
  console.log(`\n${results.length} fájl, ${nBad} hibás, ${nWarn} figyelmeztetéssel (${((Date.now() - t0) / 1000).toFixed(0)} s).` + (CHROME ? '' : ' (Chrome nem található: csak statikus ellenőrzés)')
    + (Object.keys(tot).length ? '\nTalálatok ellenőrzésenként: ' + Object.entries(tot).map(([k, v]) => `${k} ${v}`).join(', ') : '')
    + (Object.keys(inf).length ? '\nTájékoztatás: ' + Object.entries(inf).map(([k, v]) => `${k} ${v}`).join(', ') : '')
    + `\nKilépési kód: ${exit} (${['nincs hiba', 'van hibás fájl', 'az ellenőrző nem tudott lefutni'][exit]})`);
}
process.exitCode = exit;
