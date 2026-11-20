// Leckeoldalak ellenőrzése headless Chrome-mal (DevTools protokoll, Node ≥ 22).
//
//   node tools/check.mjs                         minden lecke (lessons/L1..L5)
//   node tools/check.mjs lessons/L1/x.html …     megadott fájlok
//   node tools/check.mjs --shot lessons/L1/x.html
//        → képernyőképek: tmp/shots/<id>.desktop.N.png és <id>.mobile.N.png (1400 px magas szeletek)
//   --json                                       gépi feldolgozásra alkalmas kimenet
//
// Jelzi: KaTeX-hibák, ábrahibák, JS-hibák/konzolhibák, renderelatlan $ jelek,
// hiányzó szerkezeti elemek, hibás belső linkek, vízszintes túlcsordulás mobilon.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argv = process.argv.slice(2);
const SHOT = argv.includes('--shot');
const JSONOUT = argv.includes('--json');
let files = argv.filter(a => !a.startsWith('--'));
if (!files.length) {
  for (const lv of ['L1', 'L2', 'L3', 'L4', 'L5']) {
    const d = path.join(root, 'lessons', lv);
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.html')) files.push(path.join('lessons', lv, f));
  }
}
const CHROME = ['google-chrome', 'chromium', 'chromium-browser'].find(c => spawnSync('which', [c]).status === 0);
const cur = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'data/curriculum.json'), 'utf8')); } catch { return null; } })();
const curIds = new Set(cur ? cur.lessons.map(l => l.id) : []);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------- minimális CDP kliens ----------------
async function launch() {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'fizchk-'));
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files',
    '--no-first-run', '--no-default-browser-check', `--user-data-dir=${prof}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('Chrome nem indult el')), 20000);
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
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const close = async () => { try { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${info.id}`); } catch { } };
  return { send, on: f => listeners.push(f), close };
}

async function load(page, url, width, height, mobile) {
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  const loaded = new Promise(res => { page.on(m => { if (m.method === 'Page.loadEventFired') res(); }); });
  await page.send('Page.navigate', { url });
  await Promise.race([loaded, sleep(15000)]);
  await sleep(600);
}

// a böngészőben futó vizsgálat
const PROBE = `(() => {
  const out = {};
  out.katex = [...document.querySelectorAll('.katex-error')].map(e => (e.getAttribute('title') || '') + ' ⟨' + e.textContent.slice(0, 80) + '⟩');
  out.fig = [...document.querySelectorAll('.fig-error')].map(e => e.textContent);
  out.head = !!document.querySelector('.lesson-head');
  out.canvases = document.querySelectorAll('.fig-canvas svg').length;
  const walker = document.createTreeWalker(document.querySelector('article') || document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement.closest('script,style,.katex,code,pre,.no-math') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const raw = []; let n; while ((n = walker.nextNode())) { if (/\\$|\\\\\\(|\\\\\\[|\\\\frac|\\\\vec|\\^\\{|_\\{/.test(n.textContent)) raw.push(n.textContent.trim().slice(0, 120)); }
  out.rawTex = raw;
  out.scrollW = document.documentElement.scrollWidth; out.clientW = document.documentElement.clientWidth;
  out.height = document.documentElement.scrollHeight;
  // túllógó elemek mobilon
  const wide = [];
  document.querySelectorAll('article *').forEach(e => { const r = e.getBoundingClientRect(); if (r.right > out.clientW + 2 && !e.closest('.katex-display,table,.toc')) wide.push(e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')); });
  out.wide = [...new Set(wide)].slice(0, 8);
  // üres vagy túl kicsi ábrák
  out.emptyFigs = [...document.querySelectorAll('figure.fig')].filter(f => !f.querySelector('.fig-canvas') && !f.querySelector('svg,img')).map(f => f.id || '?');
  return JSON.stringify(out);
})()`;

function staticChecks(abs, src) {
  const issues = [];
  const base = path.basename(abs, '.html');
  const m = src.match(/data-lesson="([^"]+)"/);
  if (!m) issues.push('hiányzik a <body data-lesson="…">');
  else if (m[1] !== base) issues.push(`data-lesson (${m[1]}) ≠ fájlnév (${base})`);
  if (cur && m && !curIds.has(m[1])) issues.push(`az id nincs a tantervben: ${m[1]}`);
  const nEx = (src.match(/class="exercise[ "]/g) || []).length, nSol = (src.match(/class="solution[ "]/g) || []).length;
  if (!nEx) issues.push('nincs .exercise feladat');
  if (nSol < nEx) issues.push(`${nEx} feladat, de csak ${nSol} megoldás`);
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

const results = [];
let browser = null;
if (CHROME) browser = await launch();
try {
  for (const f of files) {
    const abs = path.resolve(root, f), rel = path.relative(root, abs), base = path.basename(abs, '.html');
    const src = fs.readFileSync(abs, 'utf8');
    const issues = staticChecks(abs, src);
    const shots = [];
    if (browser) {
      for (const [mode, w, h, mob] of [['desktop', 1280, 900, false], ['mobile', 390, 844, true]]) {
        const page = await openPage(browser.port);
        const errs = [];
        page.on(m => {
          if (m.method === 'Runtime.exceptionThrown') errs.push('JS-kivétel: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
          if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push('Konzol: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
          if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errs.push('Napló: ' + m.params.entry.text.slice(0, 300) + (m.params.entry.url ? ' (' + m.params.entry.url.split('/').slice(-2).join('/') + ')' : ''));
        });
        await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Page.enable');
        await load(page, 'file://' + abs, w, h, mob);
        const res = JSON.parse((await page.send('Runtime.evaluate', { expression: PROBE, returnByValue: true })).result.value);
        if (mode === 'desktop') {
          issues.push(...[...new Set(errs)]);
          res.katex.slice(0, 20).forEach(e => issues.push('KaTeX: ' + e));
          if (res.katex.length > 20) issues.push(`… és még ${res.katex.length - 20} KaTeX-hiba`);
          res.fig.forEach(e => issues.push('Ábra: ' + e));
          res.rawTex.slice(0, 10).forEach(t => issues.push('Renderelatlan TeX: «' + t + '»'));
          if (!res.head) issues.push('a core.js nem futott le (nincs lesson-head)');
          const nFig = (src.match(/Fig\.make\(/g) || []).length;
          if (res.canvases < nFig) issues.push(`${nFig} Fig.make hívás, de csak ${res.canvases} ábra jött létre`);
          res.emptyFigs.forEach(id => issues.push(`üres <figure id="${id}">`));
        } else {
          if (res.scrollW > res.clientW + 2) issues.push(`mobilon vízszintesen túlcsordul (${res.scrollW}px > ${res.clientW}px): ${res.wide.join(', ')}`);
        }
        if (SHOT) {
          const outDir = path.join(root, 'tmp', 'shots'); fs.mkdirSync(outDir, { recursive: true });
          const H = Math.min(res.height, 30000), seg = 1400;
          for (let y = 0, i = 1; y < H; y += seg, i++) {
            const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: w, height: Math.min(seg, H - y), scale: 1 } });
            const out = path.join(outDir, `${base}.${mode}.${i}.png`);
            fs.writeFileSync(out, Buffer.from(shot.data, 'base64')); shots.push(path.relative(root, out));
          }
        }
        await page.close();
      }
    }
    results.push({ file: rel, ok: !issues.length, issues, shots });
    if (!JSONOUT) {
      console.log(issues.length ? `✗ ${rel}\n    - ${issues.join('\n    - ')}` : `✓ ${rel}`);
      if (shots.length) console.log('    képek: ' + shots.join(' '));
    }
  }
} finally {
  if (browser) { browser.proc.kill(); await sleep(300); fs.rmSync(browser.prof, { recursive: true, force: true }); }
}
const bad = results.filter(r => !r.ok).length;
if (JSONOUT) console.log(JSON.stringify(results, null, 1));
else console.log(`\n${results.length} fájl, ${bad} hibás.` + (CHROME ? '' : ' (Chrome nem található: csak statikus ellenőrzés)'));
process.exitCode = bad ? 1 : 0;
