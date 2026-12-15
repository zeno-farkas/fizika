#!/usr/bin/env node
// tools/test-gas.mjs – az assets/js/gas.js (merevkorong- és merevgömb-gáz) önálló tesztje.
//
//   node tools/test-gas.mjs                     gyors válogatás (kb. 10 s)
//   node tools/test-gas.mjs --all               minden szakasz (kb. 1 perc)
//   node tools/test-gas.mjs maxwell ozmozis     csak ezek a szakaszok
//   node tools/test-gas.mjs --list              a szakaszok neve (* = a gyors válogatásban is)
//   node tools/test-gas.mjs --ujjlenyomat       az ujjlenyomat-táblázat újraszámolása (beillesztésre)
//
// Kilépési kód: 0 = minden rendben, 1 = hibás ellenőrzés, 2 = a teszt maga nem futott le.
// A küszöbök fizikai referenciához kötöttek (elmélet, független nyers számolás), a rögzített
// magok miatt a futás determinisztikus.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let G;
try { G = require(path.join(ROOT, 'assets/js/gas.js')); if (!G || !G.Sim) throw new Error('nincs Gas.Sim'); }
catch (e) { console.error('test-gas: a gas.js nem tölthető be:', e.message); process.exit(2); }
const PI = Math.PI;

let fails = 0, passes = 0;
function check(name, ok, measured, expected) {
  ok ? passes++ : fails++;
  console.log(`  ${ok ? 'jó  ' : 'HIBA'} ${name}: ${measured}${expected !== undefined ? '   (várt: ' + expected + ')' : ''}`);
}
const f = (v, d = 4) => (typeof v === 'number' ? (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d)).replace('.', ',') : String(v));
const mean = a => a.reduce((p, q) => p + q, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / (a.length - 1)); };
const sim = o => new G.Sim(o);

// a sebességek Kolmogorov-távolsága a cdf(v) eloszlásfüggvénytől
function ksSpeeds(speeds, cdf) {
  const v = Float64Array.from(speeds).sort();
  let d = 0;
  for (let k = 0; k < v.length; k++) { const F = cdf(v[k]); d = Math.max(d, Math.abs(F - k / v.length), Math.abs(F - (k + 1) / v.length)); }
  return d;
}
// legkisebb négyzetes egyenes [x, y] pontokra: [a, b], y = a + b x
function line(pts) { const n = pts.length, mx = mean(pts.map(p => p[0])), my = mean(pts.map(p => p[1])); let sxy = 0, sxx = 0; for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; } const b = sxy / sxx; return [my - b * mx, b]; }
// Meter-leolvasások időátlaga: skip után total ideig, win hosszú darabokban
function measure(s, { skip = 0, total, win, inset = 0, each }) {
  s.advance(skip);
  const m = new G.Meter(s, win, inset), r = [];
  const n = Math.round(total / win);
  for (let k = 0; k < n; k++) { const t1 = s.now + win; while (s.now < t1 - 1e-9) { s.advance(Math.min(win / 10, t1 - s.now)); m.sample(); if (each) each(s); } r.push(m.read()); m.reset(); }
  const avg = key => mean(r.map(q => q[key])), err = key => sd(r.map(q => q[key])) / Math.sqrt(r.length);
  return { r, avg, err };
}

const sections = {}, QUICK = ['ujjlenyomat', 'pontos', 'utkozesmentes', 'adiabat', 'harmad', 'termikus', 'diffuzio', 'ozmozis'];

// ---------------------------------------------------------------------------
// Ujjlenyomat: rögzített forgatókönyvek pályáinak bitpontos összegzése (FNV-1a a helyek, sebességek,
// számlálók bájtjain). A táblázat a prototípus ellenőrzött motorjából való: síkban az előző, külön
// mentett 2D-s motorral (gas2d-ref.js) bitre azonos pályák, térben a független nyers számolással
// egyeztetett 3D-s motoréi. Eltérés: a motor más pályát számol (vagy a JS-motor Math-függvényei
// változtak) – ha a változás szándékos, a többi szakasz fizikai ellenőrzése után: --ujjlenyomat.
const H0 = 60, XM0 = 50;
const SCEN = {
  ideal: { o: { w: 100, h: 60, seed: 3, species: [{ r: 0.15 }], piston: { x: 80, v: 0 }, groups: [{ n: 300, T: 1, speeds: 'equal' }] }, t: 300, act: (s, k) => { if (k === 10) s.scaleEnergy(1.5); } },
  walls: { o: { w: 100, h: 60, seed: 5, species: [{ r: 0.35 }], walls: { left: { T: 5 / 3 }, right: { T: 2 / 3 } }, groups: [{ n: 800, T: 2 / 3 }] }, t: 100 },
  diffusion: { o: { w: 100, h: 60, seed: 7, species: [{ r: 0.35 }, { r: 0.35 }], partitions: [{ x: 50 }], groups: [{ species: 0, n: 400, region: [0, 0, 50, 60] }, { species: 1, n: 400, region: [50, 0, 100, 60] }] }, t: 100, act: (s, k) => { if (k === 1) s.removePartition(); } },
  osmosis: { o: { w: 137, h: H0, seed: 22, splitX: XM0, species: [{ r: 0.1 }, { r: 0.45, m: 4 }, { r: 0.4, fixed: true }], walls: { left: { T: 1 }, bottom: { T: 1 }, top: { T: 1 } },
    piston: { x: 100, min: 60, max: 136, M: 200, F: 250 / (XM0 * H0) * H0, damp: 0.1 }, posts: [{ species: 2, at: G.column(XM0, H0, 0.4, 0.65) }],
    groups: [{ species: 1, n: 100, region: [XM0 + 0.8, 0, 100, H0] }, { species: 0, n: 250, region: [0, 0, XM0 - 0.8, H0] }, { species: 0, n: 150, region: [XM0 + 0.8, 0, 100, H0] }] }, t: 300 },
  mixture: { o: { w: 60, h: 40, seed: 9, species: [{ r: 0.3, m: 1 }, { r: 0.6, m: 4 }, { r: 1, m: 16 }], walls: { bottom: { T: 1.2, C: 50 }, top: { T: 0.8, C: 50 } },
    partitions: [{ x: 30, blocks: [2], T: 1, C: 100 }], groups: [{ species: 0, n: 300, T: 2 }, { species: 1, n: 60, T: 0.5 }, { species: 2, n: 20, T: 0.1, region: [0, 0, 30, 40] }] }, t: 100 },
  driven: { o: { w: 100, h: 60, seed: 11, species: [{ r: 0.15 }], piston: { x: 100, v: -0.05, to: 50 }, groups: [{ n: 500 }] }, t: 300, act: (s, k) => { if (k === 20) s.setPiston({ v: 0.05, to: 100 }); if (k === 5) s.add({ n: 20, T: 3, region: [0, 0, 20, 20] }); } },
  ideal3: { o: { dim: 3, w: 100, h: 60, d: 2, seed: 3, species: [{ r: 0.25 }], piston: { x: 80, v: 0 }, groups: [{ n: 300, T: 1, speeds: 'equal' }] }, t: 200, act: (s, k) => { if (k === 10) s.scaleEnergy(1.5); } },
  osmo3: { o: { dim: 3, w: 137, h: H0, d: 4, seed: 22, splitX: XM0, species: [{ r: 0.1 }, { r: 0.45, m: 4 }, { r: 0.4, fixed: true }], walls: { left: { T: 1 }, bottom: { T: 1 }, top: { T: 1 }, back: { T: 1 } },
    piston: { x: 100, min: 60, max: 136, M: 200, F: 250 / (XM0 * H0 * 4) * H0 * 4, damp: 0.1 }, posts: [{ species: 2, at: G.column(XM0, H0, 0.4, 0.65) }],
    groups: [{ species: 1, n: 100, region: [XM0 + 0.8, 0, 100, H0] }, { species: 0, n: 250, region: [0, 0, XM0 - 0.8, H0] }, { species: 0, n: 150, region: [XM0 + 0.8, 0, 100, H0] }] }, t: 200 },
};
const FP = {                 // a --ujjlenyomat kimenete (2026-12, node 24)
  ideal: { events: 40963, collisions: 3406, hash: 'ab8b0d92' },
  walls: { events: 57643, collisions: 13636, hash: '89faddd1' },
  diffusion: { events: 62625, collisions: 14418, hash: '5d65a198' },
  osmosis: { events: 63334, collisions: 7342, hash: 'b64ad4ec' },
  mixture: { events: 37405, collisions: 10033, hash: '01e5bc8c' },
  driven: { events: 84189, collisions: 8178, hash: '700d6844' },
  ideal3: { events: 64881, collisions: 2164, hash: 'fe8e92e2' },
  osmo3: { events: 58410, collisions: 1701, hash: '894081bc' },
};
function fingerprint(c) {
  const s = sim(structuredClone(c.o));
  let h = 0x811c9dc5;
  const eat = arr => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193) >>> 0; };
  for (let k = 0; k < 30; k++) {
    if (c.act) c.act(s, k);
    s.advance(c.t / 30);
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't']) eat(s[key].subarray(0, s.n));
    eat(s.acc); eat(Float64Array.of(s.collisions, s.events, s.n, s.pistonX()));
  }
  return { events: s.events, collisions: s.collisions, hash: h.toString(16).padStart(8, '0') };
}
sections.ujjlenyomat = () => {
  for (const [name, c] of Object.entries(SCEN)) {
    const t0 = performance.now(), q = fingerprint(c), ms = performance.now() - t0, ref = FP[name];
    const ok = !!ref && ref.events === q.events && ref.collisions === q.collisions && ref.hash === q.hash;
    check(`${c.o.dim === 3 ? '3D' : '2D'} ${name}: pálya = rögzített ujjlenyomat`, ok, `${q.events} esemény, ${q.collisions} ütközés, ${q.hash}  [${f(q.events / ms / 1e3, 2)} M esemény/s]`,
      ref ? `${ref.events}, ${ref.collisions}, ${ref.hash}` : 'nincs a táblázatban');
  }
};

// ---------------------------------------------------------------------------
// nyers 3D-s referencia: minden pár, minden fal, minden esemény (eseményenként O(N²))
function brute(s0, T) {
  const n = s0.n, D3 = s0.dim === 3;
  const P = []; for (let i = 0; i < n; i++) P.push({ x: s0.xAt(i), y: s0.yAt(i), z: s0.zAt(i), vx: s0.vx[i], vy: s0.vy[i], vz: s0.vz[i], r: s0.sr[s0.sp[i]], im: s0.sim_[s0.sp[i]], zf: s0.zf[s0.sp[i]] });
  let t = 0, coll = 0, walls = 0;
  for (;;) {
    let best = Infinity, ev = null;
    for (let i = 0; i < n; i++) {
      const a = P[i];
      if (a.im === 0) continue;
      const wl = (p, v, lo, hi, ax) => { if (v < 0) { const d = (lo - p) / v; if (d < best) { best = d; ev = [i, ax]; } } else if (v > 0) { const d = (hi - p) / v; if (d < best) { best = d; ev = [i, ax]; } } };
      wl(a.x, a.vx, a.r, s0.w - a.r, 'x'); wl(a.y, a.vy, a.r, s0.h - a.r, 'y'); if (D3) wl(a.z, a.vz, a.r, s0.d - a.r, 'z');
      for (let j = 0; j < n; j++) {
        if (j === i || (j < i && P[j].im > 0)) continue;
        const b = P[j], zm = b.zf;
        const dx = b.x - a.x, dy = b.y - a.y, dz = (b.z - a.z) * zm, wx = b.vx - a.vx, wy = b.vy - a.vy, wz = (b.vz - a.vz) * zm;
        const bb = dx * wx + dy * wy + dz * wz; if (bb >= 0) continue;
        const s = a.r + b.r, g = dx * dx + dy * dy + dz * dz - s * s, ww = wx * wx + wy * wy + wz * wz, disc = bb * bb - ww * g;
        if (disc < 0) continue;
        const d = Math.max(0, g / (Math.sqrt(disc) - bb));
        if (d < best) { best = d; ev = [i, j]; }
      }
    }
    if (t + best > T) { for (const a of P) { a.x += a.vx * (T - t); a.y += a.vy * (T - t); a.z += a.vz * (T - t); } break; }
    for (const a of P) { a.x += a.vx * best; a.y += a.vy * best; a.z += a.vz * best; }
    t += best;
    const [i, j] = ev, a = P[i];
    if (typeof j === 'string') { a['v' + j] = -a['v' + j]; walls++; continue; }
    const b = P[j], zm = b.zf, dx = b.x - a.x, dy = b.y - a.y, dz = (b.z - a.z) * zm;
    const dot = dx * (b.vx - a.vx) + dy * (b.vy - a.vy) + dz * (b.vz - a.vz), d2 = dx * dx + dy * dy + dz * dz, k = 2 * dot / (d2 * (a.im + b.im));
    a.vx += k * a.im * dx; a.vy += k * a.im * dy; a.vz += k * a.im * dz; b.vx -= k * b.im * dx; b.vy -= k * b.im * dy; b.vz -= k * b.im * dz;
    coll++;
  }
  return { P, coll, walls };
}

sections.pontos = () => {
  // (a) a nyers referenciával: kis rendszerek, gömbök + oszlopok
  for (const [name, o, T] of [
    ['gömbök, d = 1,5σ', { dim: 3, w: 12, h: 10, d: 1.5, seed: 31, species: [{ r: 0.5 }], groups: [{ n: 40 }] }, 6],
    ['két méret + 4 oszlop, d = 3', { dim: 3, w: 12, h: 10, d: 3, seed: 32, species: [{ r: 0.4, m: 1 }, { r: 0.8, m: 5 }, { r: 0.5, fixed: true }],
      posts: [{ species: 2, at: [[6, 1], [6, 4], [6, 7], [3, 5]] }], groups: [{ species: 0, n: 30 }, { species: 1, n: 8 }] }, 6],
    ['sűrű, d = 6', { dim: 3, w: 6, h: 6, d: 6, seed: 33, species: [{ r: 0.5 }], groups: [{ n: 60 }] }, 3],
  ]) {
    const s = sim(o), b = brute(s, T);
    s.advance(T);
    let dmax = 0; for (let i = 0; i < s.n; i++) dmax = Math.max(dmax, Math.abs(s.xAt(i) - b.P[i].x), Math.abs(s.yAt(i) - b.P[i].y), Math.abs(s.zAt(i) - b.P[i].z));
    check(`nyers számolás, ${name}: ütközések motor / minden pár`, s.collisions === b.coll && dmax < 1e-6, `${s.collisions} / ${b.coll}, legnagyobb helyeltérés ${f(dmax)}`, 'egyenlő; < 1e-6 (a kerekítés ütközésenként kb. λ/σ-szorosára nő)');
  }
  // (b) hosszú futás: keverék oszlophártyával – energia, átfedés, szivárgás
  const o = { dim: 3, w: 60, h: 30, d: 3, seed: 34, splitX: 30, species: [{ r: 0.2, m: 1 }, { r: 0.6, m: 4 }, { r: 0.4, fixed: true }, { r: 0.35, m: 2 }],
    posts: [{ species: 2, at: G.column(30, 30, 0.4, 0.65) }],
    groups: [{ species: 1, n: 80, region: [31, 0, 60, 30] }, { species: 0, n: 900, T: 2 }, { species: 3, n: 300, T: 0.5 }] };
  const s = sim(o);
  const eta = (900 * 0.2 ** 3 + 80 * 0.6 ** 3 + 300 * 0.35 ** 3) * 4 / 3 * PI / (60 * 30 * 3);
  const e0 = s.energy(); let gmin = Infinity, leak = 0;
  for (let k = 0; k < 20; k++) {
    s.advance(1);
    gmin = Math.min(gmin, s.minGap());
    for (let i = 0; i < s.n; i++) if (s.sp[i] === 1 && s.xAt(i) < 30) leak++;
  }
  check(`keverék oszlopokkal (kitöltés ${f(eta, 3)}, ${s.collisions} ütközés): energiaeltérés`, Math.abs(s.energy() / e0 - 1) < 1e-12, f(s.energy() / e0 - 1), '|·| < 1e-12');
  check('  legkisebb rés (negatív = átfedés)', gmin > -1e-9, f(gmin), '≥ 0');
  check('  oldott gömb az oldószer oldalán', leak === 0, leak, 0);
  check('determinizmus, 3D: azonos mag, 1 vagy 40 advance()-hívás', (() => {
    const a = sim({ dim: 3, w: 20, h: 20, d: 2, seed: 36, species: [{ r: 0.4 }], groups: [{ n: 200 }] }), b = sim({ dim: 3, w: 20, h: 20, d: 2, seed: 36, species: [{ r: 0.4 }], groups: [{ n: 200 }] });
    a.advance(40); for (let k = 0; k < 40; k++) b.advance(1);
    const pa = a.positions3(new Float64Array(3 * a.n)), pb = b.positions3(new Float64Array(3 * b.n));
    return pa.every((v, i) => v === pb[i]) && a.collisions === b.collisions;
  })(), 'azonos');
};

// ---------------------------------------------------------------------------
sections.nyomas = () => {
  // merev gömbök 30 × 30 × 10-es dobozban (σ = 1), a nyomás háromféleképpen:
  //  - a z-falaknak átadott lendület / idő / elérhető terület (a motor könyvelése)
  //  - érintkezési tétel, p = kT·ρ(a falnál), a teljes z-falakon (egyeznie kell az elsővel)
  //  - érintkezési sűrűség csak a z-falak közepén, osztva a doboz közepén számolt sűrűséggel:
  //    szél- és rétegződési hatás nélkül, a Carnahan–Starling-képlettel összevetve
  const r = 0.5, W = 30, H = 30, D = 10, th = G.theory3, dl = 0.05;
  for (const eta0 of [0.01, 0.05, 0.1, 0.2, 0.3]) {
    const N = Math.round(eta0 * (W - 1) * (H - 1) * (D - 1) / (PI / 6));
    const s = sim({ dim: 3, w: W, h: H, d: D, seed: 40, species: [{ r }], groups: [{ n: N }] });
    let smp = 0, nb = 0; const ca = [0, 0, 0], cc = [0, 0, 0];
    const lo = 8, hi = 22, vb = (hi - lo) ** 2 * 3, T = Math.round(Math.min(600, Math.max(100, 3e5 / N)));
    s.advance(20);
    const pz = [], pxy = [], m = new G.Meter(s, T / 10, r);
    for (let k = 0; k < 10; k++) {
      for (let j = 0; j < T; j++) {
        s.advance(0.1); smp++; m.sample();
        for (let i = 0; i < s.n; i++) {
          const a = s.xAt(i), b = s.yAt(i), c = s.zAt(i), mid = a > lo && a < hi && b > lo && b < hi;
          if (mid && c > 3.5 && c < 6.5) nb++;
          const q = Math.floor(Math.min(c - r, D - r - c) / dl);
          if (q < 3) { ca[q]++; if (mid) cc[q]++; }
        }
      }
      const q = m.read(); pz.push(q.pZ); pxy.push(q.p); m.reset();
    }
    const T0 = s.temperature();
    const rho = (c, A) => (15 * c[0] - 10 * c[1] + 3 * c[2]) / 8 / smp / (2 * A * dl);   // másodfokú kiterjesztés az érintkezésig
    const pAll = T0 * rho(ca, (W - 1) * (H - 1)), pMid = T0 * rho(cc, (hi - lo) ** 2), nB = nb / smp / vb;
    const P = mean(pz), eP = sd(pz) / Math.sqrt(10), eA = pAll * 2.3 / Math.sqrt(ca[0] * 3 / 2);
    check(`η = ${f(eta0, 2)} (N = ${N}, t = ${T}): z-fal lendülete / érintkezési tétel`, Math.abs(P / pAll - 1) < 3 * Math.hypot(eP / P, eA / pAll), `${f(P / pAll)} ± ${f(Math.hypot(eP / P, eA / pAll))}  (p = ${f(P)})`, '1, 3σ-n belül');
    const Z = pMid / (nB * T0), cs = th.cs(th.eta(nB, r)), eZ = Z * Math.hypot(2.3 / Math.sqrt(cc[0] * 3 / 2), 1 / Math.sqrt(nb));
    check(`  p/(n kT) a közepén; CS`, Math.abs(Z / cs - 1) < 0.01 + 3 * eZ / Z, `${f(Z)} ± ${f(eZ)}; CS ${f(cs)}   [n = N/V_elérhető és az összes x-, y-fal mellett: ${f(mean(pxy) / (N / ((W - 1) * (H - 1) * (D - 1))) / T0)}, CS ${f(th.cs(eta0))}: a falak megkötnek, a szélek számítanak]`, 'egyenlő, 1 % + 3σ-n belül');
  }
};

sections.boyle = () => {
  // vékony, 4σ mély réteg, minden fal T-n: pV/(N kT) több dugattyúállásnál, majd p ∝ T
  const r = 0.15, H = 30, D = 1.2, N = 500, th = G.theory3;
  const bath = T => ({ left: { T }, bottom: { T }, top: { T }, back: { T }, front: { T } });
  for (const X of [60, 45, 30, 20]) {
    const s = sim({ dim: 3, w: 60, h: H, d: D, seed: 41, species: [{ r }], walls: bath(1), piston: { x: X, v: 0 }, groups: [{ n: N }] });
    const q = measure(s, { skip: 20, total: 3000, win: 300, inset: r });
    const V = (X - 2 * r) * (H - 2 * r) * (D - 2 * r), n = N / V, cs = th.cs(th.eta(n, r));
    check(`Boyle, X = ${X}, V_elérhető = ${f(V, 0)}: pV/(N kT)`, Math.abs(q.avg('p') / n / cs - 1) < 0.005 + 3 * q.err('p') / q.avg('p'), `${f(q.avg('p') / n)} ± ${f(q.err('p') / n)}  (mért T: ${f(q.avg('T'))})`, `tömbi CS ${f(cs)}, ideális 1`);
  }
  const ps = [];
  for (const T of [0.5, 1, 2, 4]) {
    const s = sim({ dim: 3, w: 60, h: H, d: D, seed: 42, species: [{ r }], walls: bath(T), piston: { x: 40, v: 0 }, groups: [{ n: N, T }] });
    ps.push(measure(s, { skip: 20 / Math.sqrt(T), total: 3000 / Math.sqrt(T), win: 300 / Math.sqrt(T), inset: r }).avg('p'));
  }
  check('p(T)/p(1), T = 0,5; 1; 2; 4', ps.every((p, k) => Math.abs(p / ps[1] / [0.5, 1, 2, 4][k] - 1) < 0.015), ps.map(p => f(p / ps[1], 3)).join('; '), '0,5; 1; 2; 4, 1,5 %-on belül');
};

sections.adiabat = () => {
  // elszigetelt gáz lassú összenyomása dugattyúval a felére, majd vissza: T V^(2/3) = állandó
  const r = 0.15, H = 30, D = 1.2, N = 400;
  for (const v of [0.01, 0.04, 0.2]) {
    const s = sim({ dim: 3, w: 40, h: H, d: D, seed: 43, species: [{ r }], piston: { x: 40, v: -v, to: 20.15 }, groups: [{ n: N, T: 1 }] });
    const T1 = s.temperature(), e0 = s.energy();
    s.advance(19.85 / v + 5);
    const T2 = s.temperature(), V1 = 40 - 2 * r, V2 = 20.15 - 2 * r;  // elérhető hosszak; H és D kiesik
    const ideal = G.theory3.adiabaticT(T1, V1, V2);
    // kvázisztatikus merev gömbök a második viriál-együtthatóig: T^(3/2) V e^(−B2 N/V) = áll., B2 = 2πσ³/3
    const B2 = 2 * PI / 3 * (2 * r) ** 3, nv = N / ((H - 2 * r) * (D - 2 * r)), hs = ideal * Math.exp(2 / 3 * B2 * nv * (1 / V2 - 1 / V1));
    s.setPiston({ v, to: 40 }); s.advance(19.85 / v + 5);
    const T3 = s.temperature();
    const okv = (v > 0.03 || Math.abs(T2 / hs - 1) < 0.005) && Math.abs(s.energy() - e0 - s.acc[G.ACC.W]) < 1e-9 * e0;
    check(`dugattyúsebesség ${f(v, 2)} (átlagsebesség 1,6): T2/T1, vissza: T3/T1`, okv, `${f(T2 / T1)}, ${f(T3 / T1)}; energianövekedés − a dugattyú munkája ${f((s.energy() - e0) - s.acc[G.ACC.W])}`, `merev gömbök ${f(hs / T1)}, ideális T V^(2/3) ${f(ideal / T1)}, a 2D-s T V törvény ${f(V1 / V2)} lenne; lassan: 0,5 %-on belül`);
  }
};

sections.maxwell = () => {
  // egyforma sebességekből: 3D-s Maxwell-eloszlás, bármekkora a mélység
  const r = 0.3, th = G.theory3;
  for (const D of [0.9, 1.2, 2.4, 4.8]) {
    const N = 1500, s = sim({ dim: 3, w: 40, h: 40, d: D, seed: 44, species: [{ r }], groups: [{ n: N, speeds: 'equal' }] });
    s.advance(10);
    const per = s.collisions / N;
    s.advance(Math.max(30, 30 * 10 / per));
    const sp = [], vz2 = [], vxy2 = [];
    for (let k = 0; k < 300; k++) { s.advance(1); for (let i = 0; i < s.n; i++) { sp.push(s.speed(i)); vz2.push(s.vz[i] ** 2); vxy2.push((s.vx[i] ** 2 + s.vy[i] ** 2) / 2); } }
    const T = s.temperature(), ks = ksSpeeds(sp, v => th.speedCdf(v, T)), ks2 = ksSpeeds(sp, v => G.theory.speedCdf(v * Math.sqrt(2 / 3), T));
    const m2 = mean(sp.map(v => v * v)), m4 = mean(sp.map(v => v ** 4));
    check(`d = ${f(D / 2 / r, 1)}σ (gömbönként ${f(per, 1)} ütközés 10 alatt): távolság a 3D-s Maxwell-eloszlástól`, ks < 0.006, `${f(ks)}; <v⁴>/<v²>² = ${f(m4 / m2 / m2)}; <vz²>/<vx²+vy²>/2 = ${f(mean(vz2) / mean(vxy2))}; [azonos <v²>-ű 2D-s Maxwelltől: ${f(ks2)}]`, '< 0,006; 5/3 = 1,6667; 1');
  }
};

sections.ekvip = () => {
  // tömegek 1 : 4 : 16, kezdetben szinte minden energia a legkönnyebbé: mindegyiknek ⟨½mv²⟩ = 3/2 kT jut
  const s = sim({ dim: 3, w: 40, h: 30, d: 1.5, seed: 45, species: [{ r: 0.3, m: 1 }, { r: 0.3, m: 4 }, { r: 0.3, m: 16 }],
    groups: [{ species: 0, n: 300, T: 3 }, { species: 1, n: 150, T: 0.05 }, { species: 2, n: 75, T: 0.05 }] });
  s.advance(2000);
  const blk = [];
  for (let b = 0; b < 20; b++) {
    const e = [0, 0, 0], ez = [0, 0, 0], c = [0, 0, 0];
    for (let k = 0; k < 100; k++) { s.advance(3); for (let i = 0; i < s.n; i++) { const q = s.sp[i]; e[q] += s.kinetic(i); ez[q] += 0.5 * s.sm[q] * s.vz[i] ** 2; c[q]++; } }
    const T = s.energy() / s.n / 1.5;
    blk.push([...e.map((v, q) => v / c[q] / 1.5 / T), ...ez.map((v, q) => v / c[q] / 0.5 / T)]);
  }
  const m = [0, 1, 2, 3, 4, 5].map(k => mean(blk.map(b => b[k]))), e = [0, 1, 2, 3, 4, 5].map(k => sd(blk.map(b => b[k])) / Math.sqrt(blk.length));
  const ok = k => Math.abs(m[k] - 1) < Math.max(0.005, 3 * e[k]);
  check('⟨½mv²⟩/(3/2 kT), m = 1, 4, 16', [0, 1, 2].every(ok), [0, 1, 2].map(k => `${f(m[k])} ± ${f(e[k])}`).join('; '), '1 (3σ)');
  check('  z-rész, ⟨½m vz²⟩/(½ kT) (2,5σ mély réteg)', [3, 4, 5].every(ok), [3, 4, 5].map(k => `${f(m[k])} ± ${f(e[k])}`).join('; '), '1 (3σ)');
};

sections.harmad = () => {
  // az 1/3-os tényező: p = n m ⟨v²⟩ / 3 (falnyomás; kis kitöltés; tömeg 2)
  for (const D of [0.6, 2.4]) {
    const r = 0.1, N = 1000, s = sim({ dim: 3, w: 40, h: 40, d: D, seed: 46, species: [{ r, m: 2 }], groups: [{ n: N, T: 1.3 }] });
    let v2 = 0, k = 0;
    const q = measure(s, { skip: 20, total: 600, win: 60, inset: r, each: x => { for (let i = 0; i < x.n; i++) v2 += x.vx[i] ** 2 + x.vy[i] ** 2 + x.vz[i] ** 2; k += x.n; } });
    const n = N / ((40 - 2 * r) ** 2 * (D - 2 * r)), pk = n * 2 * (v2 / k) / 3;
    const cs = G.theory3.cs(G.theory3.eta(n, r)), x = q.avg('p') / pk, e = 3 * q.err('p') / pk;
    check(`d = ${f(D / 0.2, 0)}σ: p / (n m <v²>/3)`, x > 1 - e && x < cs + e, `${f(q.avg('p') / pk)} ± ${f(q.err('p') / pk)}; z-falak ${f(q.avg('pZ') / pk)}; 1/3 helyett 1/2-del: ${f(q.avg('p') / pk * 2 / 3)}`, '1 és a tömbi CS ' + f(cs) + ' között (3σ)');
  }
};

sections.termikus = () => {
  // mind a hat fal T = 1-en; a gáz T = 3-ról (m = 1) és 0,2-ről (m = 5) indul
  const bath = { T: 1 };
  const s = sim({ dim: 3, w: 30, h: 30, d: 1.2, seed: 47, species: [{ r: 0.2, m: 1 }, { r: 0.2, m: 5 }], walls: { left: bath, right: bath, bottom: bath, top: bath, back: bath, front: bath }, groups: [{ species: 0, n: 300, T: 3 }, { species: 1, n: 300, T: 0.2 }] });
  s.advance(200);
  const sp = [[], []], e = [0, 0], c = [0, 0];
  for (let k = 0; k < 600; k++) { s.advance(1); for (let i = 0; i < s.n; i++) { const q = s.sp[i]; sp[q].push(s.speed(i)); e[q] += s.kinetic(i); c[q]++; } }
  for (const q of [0, 1]) {
    const m = q ? 5 : 1, T = e[q] / c[q] / 1.5, ks = ksSpeeds(sp[q], v => G.theory3.speedCdf(v, 1, m));
    check(`m = ${m} fajta: T és a távolság a T = 1-es 3D-s Maxwell-eloszlástól`, Math.abs(T - 1) < 0.01 && ks < 0.01, `T = ${f(T)}, távolság ${f(ks)}`, '1; < 0,01');
  }
  // energiakönyvelés véges hőkapacitású (C = 200) falakkal körben
  const w = { T: 1.5, C: 200 }, w2 = { T: 0.5, C: 200 };
  const s2 = sim({ dim: 3, w: 30, h: 30, d: 1.2, seed: 48, species: [{ r: 0.2 }], walls: { left: w, right: w2, bottom: { ...w2 }, top: { ...w }, back: { ...w }, front: { ...w2 } }, groups: [{ n: 400, T: 1 }] });
  const tot = x => x.energy() + [0, 1, 2, 3, 4, 5].reduce((a, k) => a + x.wallT[k] * x.wallC[k], 0);
  const E0 = tot(s2); s2.advance(500);
  check('véges hőkapacitású falak: (gáz + falak) energiájának eltérése', Math.abs(tot(s2) / E0 - 1) < 1e-12, f(tot(s2) / E0 - 1), '0');
};

// állandósult hővezetés a T1 és T2 hőmérsékletű x-falak között; κ/κ_Enskog és a profil
function conduction({ D, seed, N, W = 60, H = 30, r = 0.5, T1 = 1.5, T2 = 0.75, warm = 400, total = 1500, B = 12 }) {
  const s = sim({ dim: 3, w: W, h: H, d: D, seed, species: [{ r }], walls: { left: { T: T1 }, right: { T: T2 } }, groups: [{ n: N, T: (T1 + T2) / 2 }] });
  s.advance(warm);
  const pr = new G.Profile(s, B, Infinity, r), m = new G.Meter(s, total + 1);
  for (let t = 0; t < total; t += 0.5) { s.advance(0.5); pr.sample(); m.sample(); }
  const q = m.read(), A = (H - 2 * r) * (D - 2 * r);
  const mid = [], all = [];
  for (let k = 0; k < B; k++) { all.push([pr.x(k), pr.T(k), pr.density(0, k)]); if (k >= 2 && k < B - 2) mid.push([pr.x(k), pr.T(k)]); }
  const [, slope] = line(mid), Tm = mean(mid.map(p => p[1])), nm = mean(all.slice(2, B - 2).map(p => p[2]));
  const flux = (q.qLeft - q.qRight) / 2 / A, kap = -flux / slope, th = G.theory3.conductivity(nm, r, Tm);
  // a T^(3/2) egyenessége (κ ∝ √T): az egyenestől való legnagyobb eltérés, T1^(3/2) − T2^(3/2)-höz mérve
  const p32 = mid.map(([x, T]) => [x, T ** 1.5]), [a32, b32] = line(p32);
  const dev = Math.max(...p32.map(([x, y]) => Math.abs(y - a32 - b32 * x))) / (T1 ** 1.5 - T2 ** 1.5);
  const devT = (() => { const [a, b] = line(mid); return Math.max(...mid.map(([x, y]) => Math.abs(y - a - b * x))) / (T1 - T2); })();
  return { ratio: kap / th, kap, th, inout: (q.qLeft + q.qRight) / Math.abs(q.qLeft), dev, devT, all, n: nm, T: Tm, lambda: G.theory3.meanFreePath(nm, r) };
}

sections.hovezetes = () => {
  // σ = 1, n ≈ 0,08 (szabad úthossz ≈ 3), doboz 60 × 30 × 16σ, falak 1,5 és 0,75. A réteg falai
  // növelik a κ-t (a fal mellett kevesebb a partner): 1,43 / 1,23 / 1,09 / 1,05 × Enskog 2 / 4 / 8 / 16σ
  // mélységnél, ezért csak a legvastagabb réteget vetjük össze a tömbi elmélettel
  const c = conduction({ D: 16, seed: 50, N: 0.075 * 60 * 30 * 16 });
  check('bejövő hő = kimenő hő: (q_bal + q_jobb)/q_bal', Math.abs(c.inout) < 0.03, f(c.inout), '0, 3 %-on belül');
  check('T^(3/2) egyenes a középső 8 sávban (legnagyobb eltérés / (T1^1,5 − T2^1,5))', c.dev < 0.02, `${f(c.dev)} (maga a T: ${f(c.devT)})`, '< 0,02');
  check(`κ / Enskog 3D (n = ${f(c.n)}, T = ${f(c.T)}, λ = ${f(c.lambda, 2)})`, Math.abs(c.ratio - 1) < 0.08, `${f(c.ratio)} (κ = ${f(c.kap)}, elmélet ${f(c.th)})`, '1, 8 %-on belül');
};

// két megjelölt fél kölcsönös diffúziója a válaszfal eltávolítása után; az első koszinuszmódus
function interdiff({ D, N, seeds, W = 30, H = 20, r = 0.5, tmax = 60, seed0 = 100, times = [10, 30, 60], B = 10 }) {
  const L = W - 2 * r, ts = [], amp = [], prof = times.map(() => new Float64Array(B)), tot = times.map(() => new Float64Array(B));
  for (let t = 2; t <= tmax; t += 2) { ts.push(t); amp.push(0); }
  for (let k = 0; k < seeds; k++) {
    const s = sim({ dim: 3, w: W, h: H, d: D, seed: seed0 + k, species: [{ r }, { r }], partitions: [{ x: W / 2 }],
      groups: [{ species: 0, n: N / 2, region: [0, 0, W / 2, H] }, { species: 1, n: N / 2, region: [W / 2, 0, W, H] }] });
    s.removePartition();
    for (let j = 0; j < ts.length; j++) {
      s.advance(ts[j] - s.now);
      let a = 0, c = 0;
      for (let i = 0; i < s.n; i++) if (s.sp[i] === 0) { a += Math.cos(PI * (s.xAt(i) - r) / L); c++; }
      amp[j] += a / c / seeds;
      const q = times.indexOf(ts[j]);
      if (q >= 0) for (let i = 0; i < s.n; i++) { const b = Math.min(B - 1, Math.floor((s.xAt(i) - r) / L * B)); tot[q][b]++; if (s.sp[i] === 0) prof[q][b]++; }
    }
  }
  // a(t) = (2/π) e^(−D q² t): ln a illesztése, ahol a > 0,05
  const pts = ts.map((t, j) => [t, Math.log(amp[j] / (2 / PI))]).filter((p, j) => amp[j] > 0.05);
  const [a0, b] = line(pts), Dm = -b / (PI / L) ** 2;
  let dev = 0;
  times.forEach((t, q) => { for (let k = 0; k < B; k++) dev = Math.max(dev, Math.abs(prof[q][k] / tot[q][k] - G.theory3.stepDiffusion((k + 0.5) * L / B, t, Dm, L, L / 2))); });
  const n = N / (L * (H - 2 * r) * (D - 2 * r));
  return { Dm, th: G.theory3.diffusion(n, r, 1), a0, dev, n };
}

sections.diffuzio = () => {
  // mint a κ-nál: a bezártság növeli a D-t, ezért a tömbi összevetés 16σ mélységnél
  const c = interdiff({ D: 16, N: 2 * Math.round(0.09 * 29 * 19 * 15 / 2), seeds: 40 });
  check(`kölcsönös diffúzió, 16σ mély réteg, n = ${f(c.n)}: mért D / Chapman–Enskog 3D`, Math.abs(c.Dm / c.th - 1.02) < 0.08, `${f(c.Dm / c.th)} (D = ${f(c.Dm)}, elmélet ${f(c.th)}; ln a tengelymetszete: ${f(c.a0)})`, '1,02 (magasabb Sonine-rendek), 8 %-on belül');
  check('  profilok t = 10, 30, 60-kor a mért D-jű 1D-s megoldáshoz képest: legnagyobb sáveltérés', c.dev < 0.04, f(c.dev), '< 0,04 (40 futás; a sávzaj ≈ 0,01)');
};

sections.ozmozis = () => {
  // oszlophártya x = 25-nél (r 0,4, rés 0,65), rögzített dugattyú 50-nél: az r 0,1-es oldószer átfér, az r 0,45-ös oldott anyag nem
  const H = 30, D = 2, XM = 25, X = 50, RP = 0.4, RO = 0.1, RS = 0.45, Nu = 60;
  const res = [];
  let leak = 0;
  for (let k = 0; k < 4; k++) {
    const s = sim({ dim: 3, w: 60, h: H, d: D, seed: 60 + k, splitX: XM, species: [{ r: RO }, { r: RS, m: 4 }, { r: RP, fixed: true }],
      piston: { x: X, v: 0 }, posts: [{ species: 2, at: G.column(XM, H, RP, 0.65) }],
      groups: [{ species: 1, n: Nu, region: [XM + 0.8, 0, X, H] }, { species: 0, n: 150, region: [0, 0, XM - 0.8, H] }, { species: 0, n: 150 - Nu, region: [XM + 0.8, 0, X, H] }] });
    const q = measure(s, { skip: 300, total: 2000, win: 200, each: x => { for (let i = 0; i < x.n; i++) if (x.sp[i] === 1 && x.xAt(i) < XM) leak++; } });
    res.push({ dp: q.avg('pRight') - q.avg('pLeft'), mem: q.avg('pMembrane'), T: q.avg('T'), nB: mean(q.r.map(z => z.nB[0])), nA: mean(q.r.map(z => z.nA[0])) });
  }
  const T = mean(res.map(z => z.T)), Vgeo = (X - XM) * H * D, Lx = X - RS - (XM + RP + RS), Vx = Lx * H * D;
  const dp = res.map(z => z.dp), mem = res.map(z => z.mem);
  check(`Δp (véglapok) / (N kT/V), V = (elérhető x-hossz ${f(Lx, 2)}) × H × d`, Math.abs(mean(dp) / (Nu * T / Vx) - 1) < 0.1, `${f(mean(dp) / (Nu * T / Vx))} ± ${f(sd(dp) / 2 / (Nu * T / Vx))} [magonként: ${dp.map(v => f(v / (Nu * T / Vx), 2)).join('; ')}]; a ${f(X - XM)} dobozhosszal: ${f(mean(dp) / (Nu * T / Vgeo))}`, '1, 10 %-on belül');
  check('  a hártyára ható eredő nyomás / a véglapok Δp-je', Math.abs(mean(mem) / mean(dp) - 1) < 0.05, f(mean(mem) / mean(dp)), '1');
  console.log(`  info   oldószersűrűség, oldat oldala / oldószer oldala: ${f(mean(res.map(z => z.nB / (X - XM - RP) / (z.nA / (XM - RP)))))}   (tájékoztató, nem ellenőrzés; ≈ 1, híg)`);
  check('  oldott gömb az oldószer oldalán', leak === 0, leak, 0);
};

// ---------------------------------------------------------------------------
sections.utkozesmentes = () => {
  // collide: false – a mozgók átrepülnek egymáson: minden gömb pályája a falak közti tükrözés, ami
  // zárt alakban is felírható (kiterített koordináta); a falbecsapódások száma és lendülete is
  const refl = (u, a, w) => { const q = (((u - a) % (2 * w)) + 2 * w) % (2 * w); return q < w ? a + q : a + 2 * w - q; };
  const flips = (u0, u1, a, w) => Math.floor((u1 - a) / w) - Math.floor((u0 - a) / w);   // a falak (a, a + w) átlépései
  for (const [name, o] of [
    ['3D, d = 4σ', { dim: 3, w: 40.5, h: 30, d: 2, seed: 50, species: [{ r: 0.25 }], groups: [{ n: 300, T: 1.5 }], collide: false }],
    ['2D', { w: 40.5, h: 30, seed: 51, species: [{ r: 0.25 }], groups: [{ n: 300, T: 1.5 }], collide: false }],
  ]) {
    const s = sim(o), D3 = s.dim === 3, r = 0.25, T = 400;
    const x0 = Float64Array.from(s.x.subarray(0, s.n)), y0 = Float64Array.from(s.y.subarray(0, s.n)), z0 = Float64Array.from(s.z.subarray(0, s.n));
    const v0 = [Float64Array.from(s.vx.subarray(0, s.n)), Float64Array.from(s.vy.subarray(0, s.n)), Float64Array.from(s.vz.subarray(0, s.n))];
    s.advance(T);
    let dmax = 0, hitsR = 0, hitsAll = 0, J = 0, dv = 0;
    for (let i = 0; i < s.n; i++) {
      const ax = [[x0[i], v0[0][i], s.w], [y0[i], v0[1][i], s.h]];
      if (D3) ax.push([z0[i], v0[2][i], s.d]);
      const now = [s.xAt(i), s.yAt(i), s.zAt(i)];
      ax.forEach(([u, v, L], k) => {
        const u1 = u + v * T, n = Math.abs(flips(u, u1, r, L - 2 * r));
        dmax = Math.max(dmax, Math.abs(refl(u1, r, L - 2 * r) - now[k]));
        hitsAll += n;
        if (k === 0) {
          // a jobb falat (x = w − r) a kiterített koordináta páratlan sorszámú falai jelentik
          const m = v > 0 ? Math.floor((u1 - r + L - 2 * r) / (2 * (L - 2 * r))) - Math.floor((u - r + L - 2 * r) / (2 * (L - 2 * r)))
            : Math.floor((u - r + L - 2 * r) / (2 * (L - 2 * r))) - Math.floor((u1 - r + L - 2 * r) / (2 * (L - 2 * r)));
          hitsR += m; J += m * 2 * Math.abs(v);
        }
      });
      dv = Math.max(dv, Math.abs(Math.abs(s.vx[i]) - Math.abs(v0[0][i])), Math.abs(Math.abs(s.vy[i]) - Math.abs(v0[1][i])), Math.abs(Math.abs(s.vz[i]) - Math.abs(v0[2][i])));
    }
    const sumHits = s.hits.reduce((p, q) => p + q, 0);
    check(`${name}, 300 gömb, ütközések nélkül: ütközések száma; |v_x|, |v_y|, |v_z| változása`, s.collisions === 0 && dv === 0, `${s.collisions}; ${f(dv)}`, '0; 0');
    check('  hely a zárt alakú tükrözéshez képest', dmax < 1e-8, f(dmax), '< 1e-8');
    check('  becsapódások: jobb fal; összes fal (sim.hits) – zárt alakból', s.hits[1] === hitsR && sumHits === hitsAll && sumHits === s.wallHits, `${s.hits[1]}; ${sumHits} (wallHits ${s.wallHits})`, `${hitsR}; ${hitsAll}`);
    check('  a jobb falnak átadott lendület', Math.abs(s.acc[G.ACC.JR] / J - 1) < 1e-12, `${f(s.acc[G.ACC.JR], 3)}`, `Σ 2m|v_x| = ${f(J, 3)}`);
  }
  // ütközésekkel: a falbecsapódások összege = wallHits; a kikapcsolás nem érinti az oszlopokat
  const a = sim({ dim: 3, w: 40, h: 30, d: 2, seed: 52, species: [{ r: 0.25 }], groups: [{ n: 300 }] });
  a.advance(200);
  check('ütközésekkel: sim.hits összege = wallHits; ütközések', a.hits.reduce((p, q) => p + q, 0) === a.wallHits && a.collisions > 0, `${a.hits.reduce((p, q) => p + q, 0)} = ${a.wallHits}; ${a.collisions}`, 'egyenlő; > 0');
  const H = 20, XM = 15, b = sim({ dim: 3, w: 40, h: H, d: 2, seed: 53, splitX: XM, species: [{ r: 0.1 }, { r: 0.45, m: 4 }, { r: 0.4, fixed: true }], collide: false,
    posts: [{ species: 2, at: G.column(XM, H, 0.4, 0.65) }], groups: [{ species: 1, n: 60, region: [XM + 0.8, 0, 40, H] }, { species: 0, n: 100 }] });
  let leak = 0, gone = 0;
  for (let k = 0; k < 50; k++) { b.advance(10); for (let i = 0; i < b.n; i++) if (b.sp[i] === 1 && b.xAt(i) < XM) leak++; }
  for (let i = 0; i < b.n; i++) if (b.sp[i] === 0 && b.xAt(i) < XM) gone++;
  check('ütközések nélkül, oszlophártya: oldott gömb a hártya bal oldalán; átjutott oldószer; ütközések (mind oszloppal)', leak === 0 && gone > 0 && b.collisions > 0, `${leak}; ${gone}; ${b.collisions}`, '0; > 0; > 0');
};

// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
if (args.includes('--list')) { console.log(Object.keys(sections).map(s => s + (QUICK.includes(s) ? '*' : '')).join(' ')); process.exit(0); }
if (args.includes('--ujjlenyomat')) {
  const out = {};
  for (const [name, c] of Object.entries(SCEN)) out[name] = fingerprint(c);
  for (const [name, q] of Object.entries(out)) console.log(`  ${name}: { events: ${q.events}, collisions: ${q.collisions}, hash: '${q.hash}' },`);
  process.exit(0);
}
const bad = args.filter(a => a.startsWith('--') && a !== '--all');
if (bad.length) { console.error('test-gas: ismeretlen kapcsoló: ' + bad.join(' ') + ' (ismert: --all --list --ujjlenyomat)'); process.exit(2); }
const named = args.filter(a => !a.startsWith('--'));
const todo = named.length ? named : args.includes('--all') ? Object.keys(sections) : QUICK;
for (const name of todo) if (!sections[name]) { console.error(`test-gas: nincs ilyen szakasz: ${name}; ismertek: ${Object.keys(sections).join(' ')}`); process.exit(2); }
const T0 = performance.now();
try {
  for (const name of todo) {
    const t0 = performance.now();
    console.log(`• ${name}`);
    sections[name]();
    console.log(`  (${f((performance.now() - t0) / 1000, 1)} s)`);
  }
} catch (e) { console.error('test-gas: a teszt nem futott le:', e.stack || e.message); process.exit(2); }
console.log(`\n${passes} jó, ${fails} hibás ellenőrzés (${f((performance.now() - T0) / 1000, 1)} s${todo === QUICK ? '; gyors válogatás, minden szakasz: --all' : ''}).`);
process.exit(fails ? 1 : 0);
