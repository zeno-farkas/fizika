// Leckeoldalak ellenőrzése headless Chrome-mal (DevTools protokoll, Node ≥ 22).
//
//   node tools/check.mjs                         minden lecke (lessons/L1..L5)
//   node tools/check.mjs lessons/L1/x.html …     megadott fájlok (lecke-id vagy egyedi id-előtag is jó: L1-mech-08)
//   node tools/check.mjs --shot lessons/L1/x.html
//        → teljes oldal: tmp/shots/<id>/page.desktop.N.png és page.mobile.N.png (1400 px magas szeletek,
//          minden <details> kinyitva, hogy a megoldásokban lévő ábrák is látszódjanak)
//   node tools/check.mjs --figs lessons/L1/x.html
//        → ábránként külön kép: tmp/shots/<id>/fig-NN-<ábra-id>.{desktop,mobile}.png; csúszkás ábráknál
//          minden vizsgált csúszkaállásban is (….min.png, ….max.png, ….<param>=<érték>.png, ….sN.png),
//          és sötét témában is (….desktop.dark.png – ezt a --figs magától elkészíti)
//   --dark                                       csak a sötét témájú ábraképek (desktop, alapállás)
//   --json                                       gépi feldolgozásra alkalmas kimenet
//
// A képek mappáját (tmp/shots/<id>/) minden futás elején kiüríti.
// Leckén kívüli fájlnál (nem lessons/L*/ alatt, pl. tmp/<id>/próba.html) a leckeszabályok
// (data-lesson = fájlnév, feladat/megoldás, lesson-head) kimaradnak, a képek: tmp/shots/<fájlnév>/.
//
// Hibát jelez (✗): KaTeX-hibák, ábrahibák és JS-/konzolhibák (minden csúszkaállásban), renderelatlan $ jelek,
// hiányzó szerkezeti elemek, hibás belső linkek, vízszintes túlcsordulás mobilon,
// kilógó és egymást takaró ábrafeliratok (MINDEN vizsgált csúszkaállásban), hibás data-states.
// Figyelmeztet: görgetendő táblázatok, vonallal áthúzott feliratok (labelOnLine), csonkolódó
// csúszkafeliratok, sortörésnél kettévágott rövid szövegközi képletek, KaTeX betűmetrika-hiány.
// Tájékoztat: szószám (a feladatok nélkül is).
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
const KNOWN = ['--shot', '--figs', '--dark', '--json'];
const bad = argv.filter(a => a.startsWith('--') && !KNOWN.includes(a));
if (bad.length) { console.error(`Ismeretlen kapcsoló: ${bad.join(' ')} (ismert: ${KNOWN.join(' ')})`); process.exit(2); }
const SHOT = argv.includes('--shot');
const FIGS = argv.includes('--figs');
const DARK = FIGS || argv.includes('--dark');
const JSONOUT = argv.includes('--json');
const MAXST = 20;          // legfeljebb ennyi csúszkaállás ábránként
const CONC = Math.max(1, parseInt(process.env.FIZCHK_CONC || '4', 10) || 4);   // ennyi fájlt vizsgál egyszerre (képkészítéskor 1)

const cur = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8')); } catch { return null; } })();
const curIds = new Set(cur ? cur.lessons.map(l => l.id) : []);
const lessonFiles = [];
for (const lv of ['L1', 'L2', 'L3', 'L4', 'L5']) {
  const d = path.join(root, 'lessons', lv);
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.html')) lessonFiles.push(path.join('lessons', lv, f));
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
function hasBg(l) { const b = getComputedStyle(l).backgroundColor; return !!b && b !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(b); }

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
      u.params.push({ k, inp, min: parseFloat(inp.min), max: parseFloat(inp.max), step: parseFloat(inp.step) || 0, def: inp.__fizDef, ctr });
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
  const add = (name, suffix, vals) => { const s = sig(vals); if (seen.has(s)) return; seen.add(s); st.push({ name, suffix, vals }); };
  const base = {}; P.forEach(p => base[p.k] = p.def);
  add('alap', '', base);
  if (!P.length) {
    if (u.dsRaw) u.err.push('data-states: ennek az ábrának nincs csúszkája' + (u.canvases.some(c => c.__fizShare) ? ' (közös állapotnál a csúszkás ábrára tedd)' : ''));
    return (u.plan = { states: st, notes, err: u.err });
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
      add(nm.join(', ') || 'alap', 's' + (i + 1), v);
    });
  }
  // paraméterenkénti végigjárás (a többi alapállásban): ≤ 8 lépésnél minden érték, különben 25/50/75 %
  const sweeps = P.map(p => {
    const n = p.step > 0 ? Math.round((p.max - p.min) / p.step) + 1 : Infinity;
    const vs = n <= 8 ? Array.from({ length: n }, (_, i) => p.min + i * p.step) : [0.25, 0.5, 0.75].map(t => p.min + t * (p.max - p.min));
    return vs.map(x => snap(p, x)).map(x => ({ name: p.k + '=' + fmtV(x), suffix: p.k + '=' + fmtV(x), vals: Object.assign({}, base, { [p.k]: x }) }));
  });
  const all = [];
  for (let i = 0; sweeps.some(s => i < s.length); i++) for (const s of sweeps) if (i < s.length) all.push(s[i]);
  let capped = 0;
  for (const s of all) { if (seen.has(sig(s.vals))) continue; if (st.length >= ${MAXST}) { capped++; continue; } add(s.name, s.suffix, s.vals); }
  if (capped) notes.push(u.id + ': ' + capped + ' csúszkaállás kimaradt (legfeljebb ${MAXST} állapot ábránként)');
  return (u.plan = { states: st, notes, err: u.err });
}
function pauseAnim(u) { for (const c of u.ctrs) for (const b of c.querySelectorAll('button')) if (/Szünet|❚❚/.test(b.textContent)) b.click(); }
function apply(u, vals) {
  pauseAnim(u);
  for (const p of u.params) {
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
    items.push({ e, inv: ctm.inverse(), swPx: sw * Math.hypot(ctm.a, ctm.b), l: r.left - pad, r: r.right + pad, t: r.top - pad, b: r.bottom + pad,
      what: (cs.strokeDasharray && cs.strokeDasharray !== 'none' ? 'szaggatott ' : '') + 'vonal' + (cm && cm[1] !== 'fg' ? ' (' + cm[1] + ')' : '') });
  }
  return items;
}
function checkUnit(u, withOthers) {
  const res = { out: [], overlap: [], online: [], ferr: [] };
  for (const { cv, fid } of u.canvases.map(c => ({ cv: c, fid: '' })).concat(withOthers ? u.others.map(o => ({ cv: o.cv, fid: o.id })) : [])) {
    for (const e of cv.querySelectorAll(':scope > .fig-error')) res.ferr.push({ fid, t: T(e.textContent).slice(0, 200) });
    const R = cv.getBoundingClientRect(); if (R.width < 2) continue;
    const V = visBox(cv);
    const ls = [...cv.querySelectorAll(':scope > .fig-label')].map(l => ({ l, r: textRect(l), d: l.getBoundingClientRect(), t: labText(l) })).filter(x => x.r.width > 0);
    for (const x of ls) {
      const left = Math.min(x.r.left, x.d.left), right = Math.max(x.r.right, x.d.right);
      const dx = Math.max(V.left - left, right - V.right), dy = Math.max(R.top - x.r.top, x.r.bottom - R.bottom);
      if (dx > 3) res.out.push({ fid, t: x.t, px: Math.round(dx), h: 1 });
      else if (dy > 14) res.out.push({ fid, t: x.t, px: Math.round(dy), h: 0 });
    }
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
      const a = ls[i].r, b = ls[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2 && w * h > 0.25 * Math.min(a.width * a.height, b.width * b.height))
        res.overlap.push({ fid, a: ls[i].t, b: ls[j].t });
    }
    // vonal fut át a feliraton
    const svg = cv.querySelector(':scope > svg'); if (!svg) continue;
    const cand = ls.filter(x => !hasBg(x.l));
    if (!cand.length) continue;
    const items = strokeItems(svg), pt = svg.createSVGPoint();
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
        const hit = (u, v) => { const [sx, sy] = scr(u, v); if (sx < it.l || sx > it.r || sy < it.t || sy > it.b) return false; pt.x = sx; pt.y = sy; try { return it.e.isPointInStroke(pt.matrixTransform(it.inv)); } catch (e) { return false; } };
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
    const bases = [...html.children].filter(b => b.classList.contains('base'));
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
  out.katex = [...document.querySelectorAll('.katex-error')].map(e => (e.getAttribute('title') || '') + ' ⟨' + e.textContent.slice(0, 80) + '⟩');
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
  out.words = words();
  return out;
}
function prepare() { document.querySelectorAll('details').forEach(d => d.open = true); document.body.classList.remove('toc-open'); units(); }
function figRect(fi, pad) { const f = document.querySelectorAll('figure.fig')[fi]; let r = f.getBoundingClientRect();
  if (pad != null && (r.top < pad || r.bottom > innerHeight - pad)) { scrollTo(scrollX, Math.max(0, r.top + scrollY - pad - 4)); r = f.getBoundingClientRect(); } return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, id: f.id || '' }; }
const plans = () => units().map(u => Object.assign({ id: u.id, fi: u.fi }, plan(u)));
function runState(ui, si) { const u = units()[ui], s = plan(u).states[si]; apply(u, s.vals); return checkUnit(u, si > 0); }
function runAll() { return units().map((u, ui) => { const p = plan(u); const r = p.states.map((s, si) => runState(ui, si)); apply(u, p.states[0].vals); return r; }); }
function reset(ui) { const u = units()[ui]; apply(u, plan(u).states[0].vals); }
let shotCss = null;
function shotMode(on) {   // képkészítés közben a ragadós fejléc ne takarja a nézetbe görgetett ábrát
  if (on && !shotCss) { shotCss = document.createElement('style'); shotCss.textContent = '.site-header{visibility:hidden !important}'; document.head.appendChild(shotCss); }
  if (!on && shotCss) { shotCss.remove(); shotCss = null; scrollTo(0, 0); }
}
window.__fizchk = { shotMode, prepare, page, plans, runState, runAll, reset, figRect };
})()`;

function staticChecks(abs, src, isLesson) {
  const issues = [];
  const base = path.basename(abs, '.html');
  const m = src.match(/data-lesson="([^"]+)"/);
  if (isLesson) {
    if (!m) issues.push('hiányzik a <body data-lesson="…">');
    else if (m[1] !== base) issues.push(`data-lesson (${m[1]}) ≠ fájlnév (${base})`);
    const nEx = (src.match(/class="exercise[ "]/g) || []).length, nSol = (src.match(/class="solution[ "]/g) || []).length;
    if (!nEx) issues.push('nincs .exercise feladat');
    if (nSol < nEx) issues.push(`${nEx} feladat, de csak ${nSol} megoldás`);
  }
  if (isLesson && cur && m && !curIds.has(m[1])) issues.push(`az id nincs a tantervben: ${m[1]}`);
  for (const lm of src.matchAll(/href="([^"#:]+\.html)(#[^"]*)?"/g)) {
    const target = path.resolve(path.dirname(abs), lm[1]);
    if (!fs.existsSync(target) && !curIds.has(path.basename(target, '.html'))) issues.push(`hibás link: ${lm[1]}`);
  }
  const idc = {}; for (const im of src.matchAll(/\sid="([^"]+)"/g)) idc[im[1]] = (idc[im[1]] || 0) + 1;
  for (const k in idc) if (idc[k] > 1) issues.push(`ismétlődő id="${k}"`);
  for (const sm of src.matchAll(/Fig\.make\(\s*['"]#([^'"]+)['"]/g)) if (!idc[sm[1]]) issues.push(`Fig.make('#${sm[1]}'): nincs ilyen id`);
  if (!/assets\/js\/fig\.js/.test(src) && /Fig\.make/.test(src)) issues.push('a fig.js nincs betöltve');
  return issues;
}

// csúszkaállásonkénti eredmények összevonása: ugyanaz a hiba több állásban → egy sor, az állások listájával
function aggregate(plan, results) {
  const groups = new Map();
  const put = (kind, key, msg, st, px, fid) => {
    const k = kind + '\u0000' + fid + '\u0000' + key;
    let g = groups.get(k); if (!g) { g = { kind, msg, st: [], px: 0, fid }; groups.set(k, g); }
    if (!g.st.includes(st)) g.st.push(st); g.px = Math.max(g.px, px || 0);
  };
  results.forEach((r, si) => {
    const st = plan.states[si].name;
    r.out.forEach(o => put('labelOut', o.t + o.h, px => `«${o.t}» ${px}px-lel kilóg a vászonból ` + (o.h ? '(vízszintesen – levágódik)' : '(függőlegesen)'), st, o.px, o.fid));
    r.overlap.forEach(o => put('labelOverlap', o.a + '\u0000' + o.b, () => `«${o.a}» és «${o.b}»`, st, 0, o.fid));
    r.online.forEach(o => put('labelOnLine', o.t, () => `«${o.t}» feliratot ${o.what} húzza át`, st, 0, o.fid));
    if (si > 0) (r.ferr || []).forEach(o => put('figError', o.t, () => o.t, st, 0, o.fid));   // alapállásban a page() már jelzi
  });
  const n = plan.states.length;
  return [...groups.values()].map(g => {
    let sts = '';
    if (!(g.st.length === 1 && g.st[0] === 'alap')) sts = g.st.length === n && n > 2 ? ' [minden állásban]' : ' [' + (g.st.length > 5 ? g.st.slice(0, 5).join('; ') + `; … (${g.st.length} állás)` : g.st.join('; ')) + ']';
    return { kind: g.kind, text: (g.fid ? `${g.fid} (${plan.id} csúszkáival)` : plan.id) + `${sts}: ${g.msg(g.px)}` };
  });
}

function shotDir(abs, isLesson) {
  const base = path.basename(abs, '.html');
  const shotsRoot = path.join(root, 'tmp', 'shots');
  let d = path.join(shotsRoot, base);
  if (!isLesson && curIds.has(base)) d = path.join(shotsRoot, base + '.copy');
  return { d, shotsRoot };
}
function emptyDir(d, shotsRoot) {
  const rd = path.resolve(d);
  if (!rd.startsWith(path.resolve(shotsRoot) + path.sep)) throw new Error('nem törlök a tmp/shots mappán kívül: ' + rd);
  if (fs.existsSync(rd)) for (const f of fs.readdirSync(rd)) fs.rmSync(path.join(rd, f), { recursive: true, force: true });
  fs.mkdirSync(rd, { recursive: true });
}

async function checkFile(browser, abs) {
  const rel = path.relative(root, abs);
  const isLesson = /^lessons\/L[1-5]\/[^/]+\.html$/.test(rel.split(path.sep).join('/'));
  const src = fs.readFileSync(abs, 'utf8');
  const I = staticChecks(abs, src, isLesson).map(t => ({ k: 'static', t, n: 1 })), W = [];
  const notes = [], shots = [];
  const addI = (k, t, n = 1) => { I.push({ k, t, n }); }, addW = (k, t, n = 1) => { W.push({ k, t, n }); };
  let words = null, nStates = 0;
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
            notes.push('tipp: a „../../assets/…” útvonal csak két mappamélységben működik (lessons/L1/x.html, tmp/<mappa>/x.html)');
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
        // ábrák csúszkaállásai
        const plans = await evalJSON(page, 'JSON.stringify(__fizchk.plans())');
        if (mode === 'desktop') {
          plans.forEach(p => { p.err.forEach(e => addI('dataStates', `${p.id}: ${e}`)); notes.push(...p.notes); nStates += p.states.length; });
        }
        let all;
        if (!FIGS) all = await evalJSON(page, 'JSON.stringify(__fizchk.runAll())');
        else all = plans.map(() => null);
        // képek
        const figN = await evalJSON(page, "JSON.stringify(document.querySelectorAll('figure.fig').length)");
        const shoot = async (fi, suffix) => {
          const pad = 6;
          // az ábrát a nézetbe görgetjük: így nem kell az egész oldalt újrarajzolni (captureBeyondViewport lassú)
          const r = await evalJSON(page, `JSON.stringify(__fizchk.figRect(${fi}, ${pad}))`);
          if (r.w < 2 || r.h < 2) return;
          const shot = await page.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, captureBeyondViewport: r.h + 2 * pad > h, clip: { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.w + 2 * pad, height: r.h + 2 * pad, scale: mode === 'mobile' ? 2 : 1 } });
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
        if (FIGS || DARK) { await page.send('Runtime.evaluate', { expression: '__fizchk.shotMode(false)' }); await sleep(100); }
        plans.forEach((p, ui) => aggregate(p, all[ui]).forEach(a => {
          const lab = { labelOut: `Ábrafelirat (${M}): `, labelOverlap: `Ábrafeliratok átfedése (${M}): `, labelOnLine: `Ábrafeliratot vonal húzza át (${M}): `, figError: `Ábrahiba csúszkaállásban (${M}): ` }[a.kind];
          if (a.kind === 'labelOnLine') addW(a.kind, lab + a.text); else addI(a.kind, lab + a.text);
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
          const H = Math.min(H0, 40000), seg = 1400;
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
  return { file: rel, ok: !issues.length, issues, warnings, shots, words, notes, counts, lesson: isLesson, shotDir: shots.length ? path.relative(root, outDir) : null };
}

function report(r) {
  if (JSONOUT) return;
  const wtxt = r.words ? ` (${r.words.total} szó, a gyakorló feladatok nélkül ${r.words.noExercises})` : '';
  console.log((r.issues.length ? `✗ ${r.file}${wtxt}\n    - ${r.issues.join('\n    - ')}` : `✓ ${r.file}${wtxt}`));
  for (const w of r.warnings) console.log('    ~ figyelmeztetés: ' + w);
  const nt = SHOT || FIGS || DARK ? r.notes : r.notes.filter(n => !/ábraállapot vizsgálva$/.test(n));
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
  const tot = {}; results.forEach(r => { for (const k in r.counts) tot[k] = (tot[k] || 0) + r.counts[k]; });
  console.log(`\n${results.length} fájl, ${nBad} hibás, ${nWarn} figyelmeztetéssel (${((Date.now() - t0) / 1000).toFixed(0)} s).` + (CHROME ? '' : ' (Chrome nem található: csak statikus ellenőrzés)')
    + (Object.keys(tot).length ? '\nTalálatok ellenőrzésenként: ' + Object.entries(tot).map(([k, v]) => `${k} ${v}`).join(', ') : '')
    + `\nKilépési kód: ${exit} (${['nincs hiba', 'van hibás fájl', 'az ellenőrző nem tudott lefutni'][exit]})`);
}
process.exitCode = exit;
