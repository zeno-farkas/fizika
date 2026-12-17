/* ==========================================================================
   fig.js – kis, függőség nélküli vektoros (SVG) ábrakészítő fizikaórákhoz.

   Használat egy leckében (a fig.js a <head>-ben, NEM defer-rel töltődik):

     <figure class="fig" id="f-lejto"><figcaption>…</figcaption></figure>
     <script>
     Fig.make('#f-lejto', { x: [-1, 8], y: [-1, 5] }, f => {
       f.ground([-1, 0], [8, 0]);
       f.arrow([0, 0], [3, 2], { color: 'red', label: '\\vec F', at: 'end' });
     });
     </script>

   Koordináták: matematikai (y felfelé nő). Az x/y tartományból és a
   `width` (px, alapért. 560) beállításból számolódik a lépték.
   Minden felirat (label/text) LaTeX MATEK módban értelmeződik; sima
   szöveghez \text{…}-et használj (pl. '\\text{talaj}').
   Színek: 'fg','muted','blue','red','green','orange','purple','teal',
   'brown','gray','yellow','grid','fill' (sötét módban igazodnak), 'ink','paper'
   (témafüggetlen fekete/fehér: fizikailag fekete/fehér tárgyakhoz), 'hatch'
   (csak fill-ként: vonalkázott kitöltés) vagy tetszőleges CSS szín.
   Felirat-horgony (text anchor, labelAt): a pont melyik OLDALÁRA kerül a
   felirat – 'e' = a ponttól jobbra, 'n' = a pont fölé, 'sw' = balra lent.

   Interaktív ábra:
     Fig.make('#f', { x:[0,10], y:[0,5],
                      params: { a: { min: 0, max: 90, value: 30, step: 1, label: '\\alpha', unit: '°' } } },
              (f, p) => { … p.a … });
   Animáció: params-ban egy paraméternél `animate: true` → lejátszás gomb (speed: egység/s, alapból a tartomány 6 s alatt);
   végtelenített lejátszás nincs: a végén mindig megáll, a gomb ekkor ↻ Újra lejátszás (a régi loop: false hatástalan).
   clock: true (az animate mellé; ha a paraméter az ábra ideje, mint a gázszimulációknál): bármely más paraméter
   változásakor a paraméter min-re áll (lejátszás közben onnan megy tovább, egyébként ott áll).
   format: (érték, összes paraméter) => szöveg; buttons: [{label, onClick(p, f)}] saját gombok;
   share: 'kulcs' → az azonos kulcsú ábrák közös csúszkákon osztoznak (a params-ot adó első ábránál látszanak).
   Választó: params: { n: { choices: ['a', 'b'], value: 0 } } → rádiógombok, az érték az index (a check bejárja);
   first: 1 (vagy −1 …) → az első választás értéke, a többié egyesével nő (1-től számozott eseteknél).
   Kijelző: tex: true → KaTeX; a °, %, ′, ″ egység szóköz nélkül; a value a csúszka rácsára igazodik.
   Segédek: Fig.hu(x, d, {group}) → TeX-szám ('{-}2{,}5'), Fig.huText(x, d) → '−2,5', Fig.sci / Fig.sig (normálalak,
   értékes jegyek), Fig.piTex(v) → π-többszörös, Fig.wlColor(nm), Fig.rng(seed), Fig.ode, Fig.roots, Fig.integrate,
   Fig.tone(Hz, {amp, dur}), Fig.V3 (térbeli vektorok). Térbeli rajz: const v = f.view3({yaw, pitch}) → v.P, v.axes, v.arc, v.solid …
   Analízis: f.tangent, f.secant, f.area, f.riemann, f.slopeField, f.trajectory, f.contour, f.arrowOn (nyíl pontsor mentén).
   Tengely: axes({xlog, ylog}) logaritmikus. Egyéb: f.chain (vektor-/fázisvektorlánc), f.conic (Kepler-pálya fókuszból),
   f.load (megoszló terhelés), f.conductor (merőleges vezető), fieldLine({loop, both}), pin({side}).
   L5-höz: f.errorBars, f.histogram, Fig.fit, Fig.stats (mérés); f.gridMap (leképezett rács), f.heatmap (sűrűségtérkép);
   Fig.eig, Fig.modes, Fig.linsolve (mátrixok, normálmódusok); Fig.cumint (integrálfüggvény); V.reflect, V.refract,
   V.hitCircle, V.hitLine, f.toEdge (sugárkövetés). Szín: 'bg' – az ábra mögötti felület (takaráshoz).
   L5 2. tétel: Fig.C (komplex számok), f.levels (energiaszint-diagram szétnyíló feliratokkal), f.flowBox +
   f.flowArrow (folyamatábra, döntési fa), area({fill: x => szín}) (helyfüggő kitöltés, színkép a görbe alatt).
   Akadálymentesség: Fig.make(sel, {alt: 'rövid leírás', …}) → az SVG aria-label-je.
   ========================================================================== */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['fg', 'muted', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'brown', 'gray', 'yellow', 'grid', 'fill', 'ink', 'paper'];
  // 'bg': az ábra mögötti felület színe (oldal, doboz, feladat, csúszkás kártya – mint a text({bg: true}) háttere);
  // takaráshoz (pl. rácsvonalat eltakaró korong), ahol a 'fill' (a vászon színe) a dobozban / kártyán elütne
  const col = c => (c == null ? 'var(--fig-fg)' : c === 'bg' ? 'var(--fig-under, var(--fig-fill))' : COLORS.includes(c) ? `var(--fig-${c})` : c);
  const DEG = Math.PI / 180;

  // ---------- vektor-segédfüggvények (matematikai koordinátákban) ----------
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, k) => [a[0] * k, a[1] * k],
    len: a => Math.hypot(a[0], a[1]),
    norm: a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; },
    perp: a => [-a[1], a[0]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1],
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    mid: (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    polar: (r, deg) => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)],
    rot: (p, deg, c = [0, 0]) => {
      const s = Math.sin(deg * DEG), co = Math.cos(deg * DEG), x = p[0] - c[0], y = p[1] - c[1];
      return [c[0] + x * co - y * s, c[1] + x * s + y * co];
    },
    angle: a => Math.atan2(a[1], a[0]) / DEG,
    // sugárkövetés (pontos törési / visszaverődési törvény vektorosan). d: a beeső sugár iránya (egységvektor),
    // n: a felület egységnormálisa (bármelyik oldalra mutathat). reflect → a visszavert irány;
    // refract(d, n, n1/n2) → a megtört irány, teljes visszaverődésnél null.
    reflect: (d, n) => { const k = 2 * (d[0] * n[0] + d[1] * n[1]); return [d[0] - k * n[0], d[1] - k * n[1]]; },
    refract: (d, n, eta) => {
      let ci = -(d[0] * n[0] + d[1] * n[1]);
      if (ci < 0) { n = [-n[0], -n[1]]; ci = -ci; }        // a normális a beesés oldala felé
      const k = 1 - eta * eta * (1 - ci * ci);
      if (k < 0) return null;
      const t = eta * ci - Math.sqrt(k), r = [d[0] * eta + n[0] * t, d[1] * eta + n[1] * t], l = Math.hypot(r[0], r[1]) || 1;
      return [r[0] / l, r[1] / l];
    },
    // a p + s·d (s > 0) félegyenes metszéspontja: hitCircle – a (c, R) körrel (far: true → a távolabbi metszéspont),
    // hitLine – az a–b szakasszal; nincs metszés: null
    hitCircle: (p, d, c, R, far) => {
      const w = [p[0] - c[0], p[1] - c[1]], dd = d[0] * d[0] + d[1] * d[1], b = (w[0] * d[0] + w[1] * d[1]) / dd;
      const disc = b * b - (w[0] * w[0] + w[1] * w[1] - R * R) / dd;
      if (disc < 0) return null;
      const q = Math.sqrt(disc), s1 = -b - q, s2 = -b + q, s = far ? s2 : (s1 > 1e-9 ? s1 : s2);
      return s > 1e-9 ? [p[0] + d[0] * s, p[1] + d[1] * s] : null;
    },
    hitLine: (p, d, a, b) => {
      const e = [b[0] - a[0], b[1] - a[1]], den = d[0] * e[1] - d[1] * e[0];
      if (Math.abs(den) < 1e-12) return null;
      const w = [a[0] - p[0], a[1] - p[1]], s = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * d[1] - w[1] * d[0]) / den;
      return s > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? [p[0] + d[0] * s, p[1] + d[1] * s] : null;
    },
  };
  // térbeli vektorműveletek (Fig.V3): add, sub, mul, dot, cross, len, norm
  const V3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  // komplex számok (Fig.C): a z = a + bi szám tömbként [a, b]; minden művelet valós számot is elfogad (C.mul(2, z)).
  // add, sub, mul, div, scale(z, k), conj, abs, abs2, arg (radián), inv, exp(z) = e^z, expi(θ) = e^{iθ}, polar(r, θ),
  // sqrt (főág), pow(z, n) (valós kitevő, főág), sum([z1, z2, …]), tex(z, d) → TeX, d tizedesjegyre kerekítve, záró nullák
  // nélkül ('1{,}5 + 0{,}3\,i').
  // Fázisvektor, impedancia, Fabry–Pérot- és rácsösszeg (mértani sor), Jones-vektor, alagúthatás, lépcsőpotenciál.
  const CZ = z => (typeof z === 'number' ? [z, 0] : z);
  const C = {
    add: (a, b) => { a = CZ(a); b = CZ(b); return [a[0] + b[0], a[1] + b[1]]; },
    sub: (a, b) => { a = CZ(a); b = CZ(b); return [a[0] - b[0], a[1] - b[1]]; },
    mul: (a, b) => { a = CZ(a); b = CZ(b); return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; },
    div: (a, b) => { a = CZ(a); b = CZ(b); const n = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n]; },
    scale: (z, k) => { z = CZ(z); return [z[0] * k, z[1] * k]; },
    conj: z => { z = CZ(z); return [z[0], -z[1]]; },
    abs: z => { z = CZ(z); return Math.hypot(z[0], z[1]); },
    abs2: z => { z = CZ(z); return z[0] * z[0] + z[1] * z[1]; },
    arg: z => { z = CZ(z); return Math.atan2(z[1], z[0]); },
    inv: z => C.div(1, z),
    polar: (r, th) => [r * Math.cos(th), r * Math.sin(th)],
    expi: th => [Math.cos(th), Math.sin(th)],
    exp: z => { z = CZ(z); const r = Math.exp(z[0]); return [r * Math.cos(z[1]), r * Math.sin(z[1])]; },
    sqrt: z => { z = CZ(z); const r = Math.hypot(z[0], z[1]); const a = Math.sqrt((r + z[0]) / 2), b = Math.sqrt(Math.max(0, (r - z[0]) / 2)); return [a, z[1] < 0 ? -b : b]; },
    pow: (z, n) => { z = CZ(z); const r = Math.hypot(z[0], z[1]); return r === 0 ? [0, 0] : C.polar(Math.pow(r, n), n * Math.atan2(z[1], z[0])); },
    sum: zs => zs.reduce((s, z) => C.add(s, z), [0, 0]),
    tex: (z, d = 2) => {
      z = CZ(z);
      const re = +z[0].toFixed(d), im = +z[1].toFixed(d);
      if (im === 0) return hu(re);
      const ims = Math.abs(im) === 1 ? 'i' : hu(Math.abs(im)) + '\\,i';
      return re === 0 ? (im < 0 ? '{-}' : '') + ims : hu(re) + (im < 0 ? ' - ' : ' + ') + ims;
    },
  };

  // Felirat-horgonyok: a pont melyik oldalára kerüljön a felirat.
  const ANCH = {
    c: [0, 0], n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0],
    ne: [0.75, 0.75], nw: [-0.75, 0.75], se: [0.75, -0.75], sw: [-0.75, -0.75],
  };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmt = n => (Math.round(n * 100) / 100).toString();
  // szám tizedesvesszővel. d: tizedesjegyek (alapért.: legfeljebb 3, záró nullák nélkül).
  // hu → TeX-be ('{-}2{,}5': a mínusz előjel, nem kivonásjel, \text{} után is); huText → sima szöveg ('−2,5').
  function numStr(x, d) {
    x = +x;
    let t = d == null ? String(Math.round(x * 1000) / 1000) : x.toFixed(d);
    if (/e/.test(t)) t = x.toPrecision(3);
    if (/^-0(\.0*)?$/.test(t)) t = t.slice(1);          // -0 → 0
    return t;
  }
  // o.group: ezres tagolás az egészrészben (TeX: \, – szöveg: keskeny nem törő szóköz). true → ötjegyűtől
  // (a magyar szokás: 12 000, de 4500), szám → ennyi jegytől (pl. 4: 4 500 is).
  const groupInt = (t, o, sep) => {
    const g = o && o.group; if (!g) return t;
    const min = g === true ? 5 : +g, m = /^(-?)(\d+)(.*)$/.exec(t);
    return m && m[2].length >= min ? m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, sep) + m[3] : t;
  };
  const hu = (x, d, o) => { const t = groupInt(numStr(x, d), o, '\\,'); return (t[0] === '-' ? '{-}' + t.slice(1) : t).replace('.', '{,}'); };
  const huText = (x, d, o) => groupInt(numStr(x, d), o, '\u202f').replace('-', '\u2212').replace('.', ',');
  // normálalak n értékes jeggyel: sci(12345, 3) → '1{,}23\\cdot 10^{4}'; {text: true} → '1,23·10⁴' (csúszka-kijelzőbe).
  // A 10^0 szorzó elmarad (sci(4.2, 2) → '4{,}2').
  const SUP = { '-': '\u207b', 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' };
  function sci(x, n = 2, o = {}) {
    x = +x;
    if (!isFinite(x)) return String(x);
    if (x === 0) return '0';
    let e = Math.floor(Math.log10(Math.abs(x)) + 1e-12), m = +(x / Math.pow(10, e)).toPrecision(n);
    if (Math.abs(m) >= 10) { m /= 10; e += 1; }
    const ms = o.text ? huText(m, Math.max(0, n - 1)) : hu(m, Math.max(0, n - 1));
    if (!e) return ms;
    return o.text ? ms + '\u00b710' + String(e).split('').map(c => SUP[c]).join('') : ms + '\\cdot 10^{' + e + '}';
  }
  // n értékes jegy: a [lo, hi) abszolútérték-tartományban helyiértékes alakban (ötjegyűtől ezres tagolással),
  // azon kívül normálalakban. sig(0.0123, 2) → '0{,}012', sig(345678, 3) → '3{,}46\\cdot 10^{5}'.
  // o: {lo: 1e-3, hi: 1e5, text, group}
  function sig(x, n = 3, o = {}) {
    x = +x;
    if (!isFinite(x) || x === 0) return o.text ? huText(x) : hu(x);
    const v = +x.toPrecision(n), a = Math.abs(v), lo = o.lo != null ? o.lo : 1e-3, hi = o.hi != null ? o.hi : 1e5;
    if (a < lo || a >= hi) return sci(x, n, o);
    const e = Math.floor(Math.log10(a) + 1e-12), d = Math.max(0, n - 1 - e), go = { group: o.group != null ? o.group : true };
    return o.text ? huText(v, d, go) : hu(v, d, go);
  }
  // hullámhossz (nm) → látható szín (rgb), témafüggetlen (fizikai szín, mint az 'ink' / 'paper'); 380 nm alatt és
  // 780 nm fölött fekete. k: fényesség (0..1). Színképhez, rácsábrához; vonalnak sötét módban is jól látszik.
  function wlColor(l, k = 1) {
    let r = 0, g = 0, b = 0;
    if (l >= 380 && l < 440) { r = (440 - l) / 60; b = 1; }
    else if (l >= 440 && l < 490) { g = (l - 440) / 50; b = 1; }
    else if (l >= 490 && l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l >= 510 && l < 580) { r = (l - 510) / 70; g = 1; }
    else if (l >= 580 && l < 645) { r = 1; g = (645 - l) / 65; }
    else if (l >= 645 && l <= 780) r = 1;
    let s = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    if (l < 380 || l > 780) s = 0;
    const c = v => Math.round(255 * k * Math.pow(v * s, 0.8));
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }
  // rögzített magú álvéletlen-generátor (az ábra minden betöltéskor és csúszkaállásban ugyanaz):
  // const r = Fig.rng(7); r() → [0, 1); r.gauss() → standard normális eloszlású szám
  function rng(seed = 1) {
    let s = seed >>> 0 || 1;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    r.gauss = () => { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
    return r;
  }
  // közönséges differenciálegyenlet(-rendszer) numerikus megoldása: ode((t, y) => y′, y0, [t0, t1], {n, method})
  // y lehet szám vagy tömb (rendszer, pl. [x, v] → [v, −ω²x]). method: 'rk4' (alapért.) | 'euler' (az Euler-módszer
  // szemléltetéséhez). n: lépésszám (alapért. 200). Visszaad: [[t, y], …] (n + 1 pont; y a megadott alakban).
  function ode(F, y0, span, o = {}) {
    const [t0, t1] = span, n = o.n || 200, h = (t1 - t0) / n, arr = Array.isArray(y0);
    const f = (t, y) => { const r = F(t, arr ? y : y[0]); return arr ? r : [r]; };
    const ax = (y, k, c) => y.map((v, i) => v + c * k[i]);
    let t = t0, y = arr ? y0.slice() : [y0];
    const out = [[t, arr ? y.slice() : y[0]]];
    for (let i = 0; i < n; i++) {
      if (o.method === 'euler') y = ax(y, f(t, y), h);
      else {
        const k1 = f(t, y), k2 = f(t + h / 2, ax(y, k1, h / 2)), k3 = f(t + h / 2, ax(y, k2, h / 2)), k4 = f(t + h, ax(y, k3, h));
        y = y.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      }
      t = t0 + (i + 1) * h;
      out.push([t, arr ? y.slice() : y[0]]);
    }
    return out;
  }
  // gyökök az [a, b] intervallumon: előjelváltás n részintervallumon, majd felezés. roots(x => x*x - 2, [0, 3]) → [1.414…]
  // (érintő gyököt – előjelváltás nélkülit – nem talál). Fordulópontokhoz (U(x) = E), metszéspontokhoz (f − g = 0).
  function roots(fn, span, o = {}) {
    const [a, b] = span, n = o.n || 400, out = [];
    let x0 = a, f0 = fn(a);
    for (let i = 1; i <= n; i++) {
      const x1 = a + (b - a) * i / n, f1 = fn(x1);
      if (f0 === 0) out.push(x0);
      else if (isFinite(f0) && isFinite(f1) && f0 * f1 < 0) {
        let lo = x0, hi = x1, flo = f0;
        for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2, fm = fn(m); if (flo * fm <= 0) hi = m; else { lo = m; flo = fm; } }
        out.push((lo + hi) / 2);
      }
      x0 = x1; f0 = f1;
    }
    if (f0 === 0) out.push(x0);
    return out;
  }
  // határozott integrál (Simpson-szabály, n páros részintervallum): integrate(x => x*x, 0, 1) → 0.3333…
  function integrate(fn, a, b, n = 200) {
    n += n % 2; const h = (b - a) / n; let s = fn(a) + fn(b);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * fn(a + i * h);
    return s * h / 3;
  }
  // integrálfüggvény (primitív függvény) pontsora: cumint(fn, [a, b], {n, c0}) → [[x, c0 + ∫_a^x fn], …] (trapézszabály,
  // n részintervallum, alapért. 400). Munka az út függvényében, potenciál az erőből, töltés az áramból: f.polyline(…).
  function cumint(fn, span, o = {}) {
    const [a, b] = span, n = o.n || 400, h = (b - a) / n;
    let s = o.c0 || 0, y0 = fn(a); const out = [[a, s]];
    for (let i = 1; i <= n; i++) { const x = a + i * h, y1 = fn(x); s += (y0 + y1) / 2 * h; out.push([x, s]); y0 = y1; }
    return out;
  }
  // mérési adatok: stats(értékek) → {n, mean, sd (n − 1-es osztóval), sem = sd/√n}
  function stats(v) {
    const n = v.length, m = v.reduce((s, x) => s + x, 0) / n;
    const sd = n > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / (n - 1)) : 0;
    return { n, mean: m, sd, sem: sd / Math.sqrt(n) };
  }
  // egyenesillesztés legkisebb négyzetekkel: fit(xs, ys, {dy, origin}) vagy fit([[x, y], …], {…}) → y = m·x + b.
  // Visszaad: {m, b, dm, db, n, s, r, chi2, at(x)}. dy: a pontok hibájának tömbje → súlyozott illesztés (w = 1/dy²;
  // dm, db a súlyokból, chi2 = Σ (r/dy)²); dy nélkül dm, db a maradékok szórásából (s, n − 2 szabadsági fok).
  // origin: true → origón átmenő egyenes (b = 0). r: a maradékok tömbje.
  function fit(xs, ys, o) {
    if (Array.isArray(xs[0])) { o = ys; ys = xs.map(p => p[1]); xs = xs.map(p => p[0]); }
    o = o || {};
    const n = xs.length, w = o.dy ? o.dy.map(d => 1 / (d * d)) : xs.map(() => 1), W = w.reduce((s, v) => s + v, 0);
    const sum = f => xs.reduce((s, x, i) => s + w[i] * f(x, ys[i]), 0);
    let m, b, D, mx = 0;
    if (o.origin) { D = sum(x => x * x); m = sum((x, y) => x * y) / D; b = 0; }
    else { mx = sum(x => x) / W; const my = sum((x, y) => y) / W; D = sum(x => (x - mx) * (x - mx)); m = sum((x, y) => (x - mx) * (y - my)) / D; b = my - m * mx; }
    const r = ys.map((y, i) => y - (m * xs[i] + b)), S = r.reduce((s, v, i) => s + w[i] * v * v, 0), dof = n - (o.origin ? 1 : 2);
    const s = dof > 0 ? Math.sqrt(S / dof) : 0, k = o.dy ? 1 : s;
    return { m, b, n, s: o.dy ? null : s, r, chi2: o.dy ? S : null, dm: k / Math.sqrt(D), db: o.origin ? 0 : k * Math.sqrt(1 / W + mx * mx / D), at: x => m * x + b };
  }
  // szimmetrikus mátrix sajátértékei és sajátvektorai (Jacobi-forgatások): eig(A) → {values, vectors}, növekvő
  // sajátértékek szerint; vectors[i] az i-edik (egységnyi hosszú) sajátvektor. Csatolt rezgések, főtengelyek.
  function eig(A) {
    const n = A.length, a = A.map(r => r.slice()), v = A.map((r, i) => r.map((_, j) => (i === j ? 1 : 0)));
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
      if (off < 1e-22) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
      }
    }
    const idx = a.map((_, i) => i).sort((i, j) => a[i][i] - a[j][j]);
    return { values: idx.map(i => a[i][i]), vectors: idx.map(i => v.map(r => r[i])) };
  }
  // normálmódusok: modes(K, m) – K a merevségi (csatolási) mátrix, m a tömegek tömbje (vagy egy szám: mind egyforma).
  // Visszaad: [{omega2, omega, vec}, …] növekvő ω szerint; vec a tömegek kitérései (a legnagyobb abszolút értéke 1).
  function modes(K, m) {
    const n = K.length, ms = Array.isArray(m) ? m : K.map(() => m || 1);
    const e = eig(K.map((r, i) => r.map((k, j) => k / Math.sqrt(ms[i] * ms[j]))));
    return e.values.map((l, i) => {
      const u = e.vectors[i].map((x, j) => x / Math.sqrt(ms[j])), mx = u.reduce((s, x) => (Math.abs(x) > Math.abs(s) ? x : s), 0) || 1;
      return { omega2: l, omega: Math.sqrt(Math.max(0, l)), vec: u.map(x => x / mx) };
    });
  }
  // lineáris egyenletrendszer A·x = b (Gauss-elimináció részleges főelemkiválasztással) → x, szinguláris A-nál null.
  // Kirchhoff-egyenletek, csomóponti potenciálok, illesztési normálegyenletek.
  function linsolve(A, b) {
    const n = A.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-14) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
    }
    const x = new Array(n);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let j = r + 1; j < n; j++) s -= M[r][j] * x[j]; x[r] = s / M[r][r]; }
    return x;
  }
  // a π többszöröse TeX-ben (tengelybeosztáshoz): piTex(Math.PI / 2) → '\\tfrac{\\pi}{2}', piTex(-Math.PI) → '{-}\\pi'
  function piTex(v) {
    const k = v / Math.PI;
    for (const den of [1, 2, 3, 4, 6, 8, 12]) {
      const num = Math.round(k * den);
      if (Math.abs(k * den - num) > 1e-6) continue;
      if (num === 0) return '0';
      const sg = num < 0 ? '{-}' : '', a = Math.abs(num), top = (a === 1 ? '' : a) + '\\pi';
      return sg + (den === 1 ? top : '\\tfrac{' + top + '}{' + den + '}');
    }
    return hu(v);
  }

  // egy TeX-felirat szélességének durva becslése px-ben (a kirajzolás előtt, pl. a tengely rövidítéséhez):
  // a parancsnevek egy jelnek, a \text / \mathrm burok, a kapcsos zárójelek és az indexjelek semminek számítanak
  function texWidth(tex, fs = 17) {
    const t = String(tex).replace(/\\(text|mathrm|mathbf|mathit|mathsf|operatorname|unit)\s*/g, '')
      .replace(/\\[,;:! ]/g, ' ').replace(/\\[a-zA-Z]+\s*/g, 'x').replace(/[{}^_\\]/g, '');
    return 0.52 * fs * t.length;
  }

  function renderTex(node, tex, display) {
    if (window.katex) {
      try { window.katex.render(String(tex), node, { throwOnError: false, strict: 'ignore', displayMode: !!display, macros: Object.assign({}, window.FIZ_MACROS || {}) }); return; }
      catch (e) { /* esik vissza sima szövegre */ }
    }
    node.textContent = tex;
  }

  // =====================================================================
  class Figure {
    constructor(canvas, opts) {
      this.opts = opts;
      this.canvas = canvas;
      const [x0, x1] = opts.x || [0, 10], [y0, y1] = opts.y || [0, 6];
      this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
      this.W = opts.width || 560;
      this.s = this.W / (x1 - x0);                 // px / egység
      this.H = (y1 - y0) * this.s;
      if (opts.height) { this.H = opts.height; this.sy = this.H / (y1 - y0); } else this.sy = this.s;
      this.fs = opts.fontSize || 17;               // felirat betűméret (px, teljes méretnél)
      this.svg = el('svg', { viewBox: `0 0 ${fmt(this.W)} ${fmt(this.H)}`, role: 'img', 'aria-label': opts.alt || 'ábra' });
      canvas.style.maxWidth = (opts.maxWidth || this.W) + 'px';
      canvas.appendChild(this.svg);
      this.defs = el('defs', {}, this.svg);
      this.root = el('g', {}, this.svg);
      this.layer = this.root;
      this.labels = [];
      this._id = Figure._n = (Figure._n || 0) + 1;
      this._pid = 0;
    }
    // koordináta-transzformáció
    X(x) { return (x - this.x0) * this.s; }
    Y(y) { return (this.y1 - y) * this.sy; }
    P(p) { return [this.X(p[0]), this.Y(p[1])]; }
    px(u) { return u * this.s; }                   // egység → px
    u(px) { return px / this.s; }                  // px → egység (x-lépték)
    uy(px) { return px / this.sy; }                // px → egység (y-lépték)
    // px → egység a d (egység)vektor irányában (eltérő x/y léptéknél is helyes)
    _ua(d, px) { const k = Math.hypot(d[0] * this.s, d[1] * this.sy) || this.s; return px / k; }
    _uid(kind) { return `fig${this._id}-${kind}${++this._pid}`; }
    // vonalkázott kitöltés mintája (színenként egyszer)
    _hatch(color, step, ang) {
      const key = [color, step, ang].join('|');
      this._hatches = this._hatches || {};
      if (this._hatches[key]) return this._hatches[key];
      const id = this._uid('hatch');
      const pat = el('pattern', { id, patternUnits: 'userSpaceOnUse', width: step, height: step, patternTransform: `rotate(${-ang})` }, this.defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: step, style: `stroke:${col(color)};stroke-width:1.2` }, pat);
      return (this._hatches[key] = id);
    }

    _style(o, defaults = {}) {
      const d = Object.assign({ color: 'fg', width: 2, fill: 'none' }, defaults, o);
      const fill = d.fill === 'none' ? 'none' : d.fill === 'hatch' ? `url(#${this._hatch(d.hatchColor || (d.color === 'none' ? 'fg' : d.color), d.hatchStep || 7, d.hatchAngle != null ? d.hatchAngle : 45)})` : col(d.fill);
      let st = `stroke:${d.color === 'none' ? 'none' : col(d.color)};stroke-width:${d.width};fill:${fill};`;
      if (d.fillOpacity != null) st += `fill-opacity:${d.fillOpacity};`;
      if (d.opacity != null) st += `opacity:${d.opacity};`;
      if (d.dash) st += `stroke-dasharray:${d.dash === true ? '7 5' : d.dash};`;
      st += `stroke-linecap:${d.cap || 'round'};stroke-linejoin:round;`;
      return st;
    }
    _pathD(pts, close) {
      return pts.map((p, i) => (i ? 'L' : 'M') + fmt(this.X(p[0])) + ' ' + fmt(this.Y(p[1]))).join(' ') + (close ? ' Z' : '');
    }

    // ------------------------------ alapelemek ------------------------------
    path(d, o = {}) { return el('path', { d, style: this._style(o) }, this.layer); }
    line(p, q, o = {}) {
      const e = this.path(this._pathD([p, q]), o);
      if (o.label) this._edgeLabel(p, q, o);
      return e;
    }
    polyline(pts, o = {}) { return this.path(this._pathD(pts), o); }
    polygon(pts, o = {}) { return this.path(this._pathD(pts, true), o); }
    rect(p, w, h, o = {}) {           // p: bal alsó sarok
      return this.polygon([p, [p[0] + w, p[1]], [p[0] + w, p[1] + h], [p[0], p[1] + h]], o);
    }
    // circle(c, r, {px:true}): r px-ben → mindig kör, eltérő x/y léptéknél is
    circle(c, r, o = {}) {
      const rx = o.px ? r : r * this.s, ry = o.px ? r : r * this.sy;
      const e = el('ellipse', { cx: fmt(this.X(c[0])), cy: fmt(this.Y(c[1])), rx: fmt(rx), ry: fmt(ry), style: this._style(o) }, this.layer);
      if (o.label) this.text(c, o.label, { anchor: 'c', color: o.labelColor || o.color });
      return e;
    }
    // forgatott ellipszis: ellipse(c, rx, ry, {angle: fok, ...stílus}); {a0, a1}: csak ellipszisív (fokban)
    ellipse(c, rx, ry, o = {}) {
      if (o.a0 != null || o.a1 != null) return this.arc(c, rx, o.a0 || 0, o.a1 != null ? o.a1 : 360, Object.assign({}, o, { ry, label: null }));
      const [X, Y] = this.P(c);
      const e = el('ellipse', { cx: fmt(X), cy: fmt(Y), rx: fmt(rx * this.s), ry: fmt(ry * this.sy), transform: o.angle ? `rotate(${fmt(-o.angle)} ${fmt(X)} ${fmt(Y)})` : null, style: this._style(o) }, this.layer);
      if (o.label) this.text(c, o.label, { anchor: 'c', color: o.labelColor || o.color });
      return e;
    }
    // ív: középpont, sugár, kezdő és végszög fokban (pozitív irány = óramutatóval ellentétes)
    // {ry, angle}: ellipszisív (r a vízszintes, ry a függőleges féltengely, angle fokban elforgatva)
    arc(c, r, a0, a1, o = {}) {
      const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 3));
      const pts = [];
      if (o.ry != null || o.angle) {
        const ry = o.ry != null ? o.ry : r;
        for (let i = 0; i <= n; i++) { const t = (a0 + (a1 - a0) * i / n) * DEG; pts.push(V.add(c, V.rot([r * Math.cos(t), ry * Math.sin(t)], o.angle || 0))); }
      } else for (let i = 0; i <= n; i++) pts.push(V.add(c, V.polar(r, a0 + (a1 - a0) * i / n)));
      const e = this.polyline(pts, o);
      if (o.arrow) this._head(pts[pts.length - 2], pts[pts.length - 1], o);
      return e;
    }
    // simított görbe pontsorozaton át (Catmull–Rom)
    curve(pts, o = {}) {
      if (pts.length < 3) return this.polyline(pts, o);
      const P = pts.map(p => this.P(p));
      let d = `M${fmt(P[0][0])} ${fmt(P[0][1])}`;
      for (let i = 0; i < P.length - 1; i++) {
        const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p2[0])} ${fmt(p2[1])}`;
      }
      return this.path(d + (o.close ? ' Z' : ''), o);
    }
    point(p, o = {}) {
      const r = o.r || 4;
      const e = el('circle', { cx: fmt(this.X(p[0])), cy: fmt(this.Y(p[1])), r, style: this._style({ color: o.hollow ? (o.color || 'fg') : 'none', width: 1.8, fill: o.hollow ? 'fill' : (o.color || 'fg'), opacity: o.opacity }) }, this.layer);
      if (o.label) this.text(p, o.label, { anchor: o.at || 'ne', color: o.labelColor || o.color, offset: o.offset, bg: o.bg });
      return e;
    }

    // ------------------------------ nyilak ------------------------------
    _head(from, to, o = {}) {
      const a = this.P(from), b = this.P(to);
      const d = V.norm(V.sub(b, a)), n = V.perp(d);
      const h = o.head || Math.max(9, (o.width || 2) * 4.2), w = h * 0.38;
      const base = V.sub(b, V.mul(d, h));
      const pts = [b, V.add(base, V.mul(n, w)), V.sub(base, V.mul(n, w))];
      el('path', { d: 'M' + pts.map(p => fmt(p[0]) + ' ' + fmt(p[1])).join(' L') + ' Z', style: `fill:${col(o.color || 'fg')};stroke:none;${o.opacity != null ? 'opacity:' + o.opacity : ''}` }, this.layer);
      return h;
    }
    // nyíl p-ből q-ba. o: {color, width, label, at:'end'|'mid'|'start', side:'left'|'right'|anchor, double, dash, head: px|'fit', bg}
    arrow(p, q, o = {}) {
      const a = this.P(p), b = this.P(q);
      const L = V.len(V.sub(b, a));
      if (L < 0.5) return;
      const d = V.norm(V.sub(b, a));
      // head: 'fit' → a fej a rövid nyílon kisebb (legfeljebb a hossz ~60 %-a, kétvégűnél a fele). Alapból a fej
      // mérete állandó: a nagyon rövid nyíl így csak „fej” – ezt a leckék irányjelzőnek használják (pl. erővonalon).
      const fit = o.head === 'fit', h0 = (!fit && o.head) || Math.max(9, (o.width || 2) * 4.2);
      const h = fit ? Math.min(h0, L / (o.double ? 2 : 1.6)) : h0;
      const ho = fit ? Object.assign({}, o, { head: h }) : o;
      const b2 = V.sub(b, V.mul(d, Math.min(h * 0.75, L)));
      let a2 = a;
      if (o.double) a2 = V.add(a, V.mul(d, Math.min(h * 0.75, L)));
      el('path', { d: `M${fmt(a2[0])} ${fmt(a2[1])} L${fmt(b2[0])} ${fmt(b2[1])}`, style: this._style(Object.assign({ width: 2 }, o, { cap: 'butt' })) }, this.layer);
      this._head(p, q, ho);
      if (o.double) this._head(q, p, ho);
      if (o.label) this._edgeLabel(p, q, Object.assign({ at: 'end' }, o));
    }
    vector(p, d, o = {}) { return this.arrow(p, V.add(p, d), o); }
    // felirat egy szakasz mentén
    _edgeLabel(p, q, o) {
      const at = o.at || 'mid';
      const t = at === 'end' ? 1 : at === 'start' ? 0 : typeof at === 'number' ? at : 0.5;
      const pos = V.lerp(p, q, t);
      let anchor = o.labelAt;
      if (!anchor) {
        // automatikus: a szakaszra merőlegesen (bal oldalra), végpontnál inkább előre-oldalra
        const d = V.norm(V.sub(q, p));
        let n = o.side === 'right' ? [d[1], -d[0]] : [-d[1], d[0]];
        if (at === 'end') n = V.norm(V.add(V.mul(n, 0.8), V.mul(d, 0.6)));
        if (at === 'start') n = V.norm(V.add(V.mul(n, 0.8), V.mul(d, -0.6)));
        anchor = n;
      }
      this.text(pos, o.label, { anchor, color: o.labelColor || o.color, offset: o.offset, size: o.labelSize, bg: o.bg });
    }

    // ------------------------------ feliratok ------------------------------
    // text(p, tex, {anchor:'c'|'n'|...|[dx,dy], offset(px), color, size(px), display, bg, rotate(fok), opacity})
    // anchor: a pont melyik OLDALÁRA kerül a felirat ('e' → jobbra, 'n' → fölé, 'sw' → balra lent).
    // rotate: elforgatás fokban, az óramutatóval ellentétesen (a felirat középpontja körül).
    text(p, tex, o = {}) {
      this.labels.push({ p, tex, o });
    }
    _flushLabels() {
      // a felirat helye px-ben (a horgony felőli eltolással) és a doboz eltolása (%)
      const L = this.labels.map(({ p, tex, o }) => {
        const [X, Y] = this.P(p);
        const an = o.anchor || 'c', dir = Array.isArray(an) ? an : (ANCH[an] || [0, 0]);
        const off = o.offset != null ? o.offset : (an === 'c' ? 0 : 7);
        const dl = Math.hypot(dir[0], dir[1]) || 1;
        // a felirat dobozát a horgony felé toljuk: dir=(1,0) → bal széle a ponton
        const tx = -50 + 50 * Math.sign(Math.round(dir[0] * 100) / 100) * Math.min(1, Math.abs(dir[0]) * 1.4);
        const ty = -50 - 50 * Math.sign(Math.round(dir[1] * 100) / 100) * Math.min(1, Math.abs(dir[1]) * 1.4);
        return { p, tex, o, x: X + dir[0] / dl * off, y: Y - dir[1] / dl * off, tx, ty };
      });
      // a tengelyek saját számát (pl. az origó „0”-ját) elhagyjuk, ha a lecke ugyanazt a feliratot kézzel ugyanoda írta
      // (régi megkerülés) – különben két egyforma felirat fedné egymást
      const dup = a => a.o._auto && L.some(b => !b.o._auto && String(b.tex) === String(a.tex) && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2 && Math.abs(b.tx - a.tx) < 1 && Math.abs(b.ty - a.ty) < 1 && (b.o.size || this.fs) === (a.o.size || this.fs));
      for (const it of L) {
        if (dup(it)) continue;
        const { tex, o, tx, ty } = it;
        const div = document.createElement('div');
        div.className = 'fig-label';
        div.style.left = (it.x / this.W * 100) + '%';
        div.style.top = (it.y / this.H * 100) + '%';
        div.style.transform = `translate(${tx}%, ${ty}%)` + (o.rotate ? ` rotate(${-o.rotate}deg)` : '');
        const size = o.size || this.fs;
        div.style.fontSize = `max(${Math.min(size, 12)}px, ${size / this.W * 100}cqw)`;
        if (o.color) div.style.color = col(o.color);
        // bg: true → az ábra mögötti felület színe (style.css --fig-under: oldal, doboz, feladat, csúszkás ábra kártyája;
        // így sötét módban sem lesz sötétebb folt), vagy megadott szín
        if (o.bg) { div.style.background = o.bg === true ? 'var(--fig-under, var(--fig-fill))' : col(o.bg); div.style.padding = '0 .15em'; div.style.borderRadius = '3px'; }
        if (o.opacity != null) div.style.opacity = o.opacity;
        if (o._box) div.dataset.fbox = o._box;
        renderTex(div, tex, o.display);
        this.canvas.appendChild(div);
      }
      this.labels = [];
    }

    // ------------------------------ koordináta-rendszer ------------------------------
    // axes({xlabel, ylabel, xticks: lépés|tömb, yticks, grid: true|lépés|[xl, yl], origin:[x,y], xtickLabels:false|'bottom'|'above',
    //       ytickLabels: false|'right', xtickLabelSkip / ytickLabelSkip: [értékek], labelBg, tickBg, ...})
    // xtickFormat / ytickFormat külön is megadható (függvény vagy 'pi'); tickFormat mindkettőre vonatkozik.
    // Ha a két tengely léptéke eltér (height opció), a margók és jelek px-ben helyesek maradnak.
    // Lépésként megadott beosztás: a lépés többszörösei 0-tól (ha a 0 a tengelyen van), különben az origótól;
    // az origón túli rövid szakaszra (a feliratok margója) nem kerül jel.
    // xscale / yscale: 1 ábra-egység hány adategység → ekkor xticks/yticks/grid adategységben, a számok adatértékek.
    // xlog / ylog: logaritmikus tengely – az ábra-koordináta a tízes alapú logaritmus (u = lg x); a jelek egész
    // dekádoknál (xticks: dekádlépés, vagy adatértékek tömbje), közöttük kis jelek (és grid-nél halvány vonalak) a
    // 2…9-szeres értékeknél (minor: false → nincsenek); a szám alapból 10^{k}, a tickFormat az adatértéket (10^u) kapja.
    // A log tengely origója alapból az első egész dekád (pl. x: [-2.6, 3] → 10⁻²): balra / alatta legyen margó a számoknak.
    axes(o = {}) {
      const ux = px => px / this.s, uy = px => px / this.sy;
      const lx = !!o.xlog, ly = !!o.ylog;
      // a megadott xrange / yrange nélkül a tengely helyet hagy a nyílhegyen túli feliratnak (xlabelAt / ylabelAt:
      // 'end') és a rajzterület aljára tett számoknak (xtickLabels: 'bottom'), hogy ne lógjanak ki a vászonból
      const xr = o.xrange || [this.x0 + ux(4), this.x1 - ux(8 + (o.xlabel && o.xlabelAt === 'end' ? 8 + texWidth(o.xlabel, this.fs) : 0))];
      const yr = o.yrange || [this.y0 + uy(4 + (o.xtickLabels === 'bottom' ? 14 : 0)), this.y1 - uy(8 + (o.ylabel && o.ylabelAt === 'end' ? 18 : 0))];
      // log tengelyen az origó alapból az első egész dekád (ettől balra / lefelé maradjon hely a számoknak)
      const dec0 = r => { const k = Math.ceil(r[0] - 1e-9); return k <= r[1] ? k : r[0]; };
      const org = o.origin || [lx ? dec0(xr) : Math.max(this.x0, Math.min(0, this.x1)), ly ? dec0(yr) : Math.max(this.y0, Math.min(0, this.y1))];
      const xs = lx ? 1 : o.xscale || 1, ys = ly ? 1 : o.yscale || 1;
      // beosztás: tömb (adatértékek) vagy lépés; lo..hi a jelek tartománya, a0..a1 a tengely, o0 az origó
      const ticks = (spec, lo, hi, a0, a1, o0, sc) => {
        if (!spec) return [];
        if (Array.isArray(spec)) return sc === 1 ? spec : spec.map(v => v / sc);
        const st = spec / sc, base = a0 <= 1e-9 && a1 >= -1e-9 ? 0 : o0;
        // az origó előtti rész csak margó, ha rövidebb a tengely túloldali részének negyedénél
        const neg = o0 - a0 > 0.25 * (a1 - o0) + 1e-9;
        const from = neg ? lo : Math.max(lo, o0 - 1e-9);
        const out = [];
        for (let k = Math.ceil((from - base - 1e-9) / st); base + k * st <= hi + 1e-9; k++) out.push(base + k * st);
        return out;
      };
      // log tengely: egész dekádok (lépés dekádban), vagy adatértékek tömbje (→ lg); minor: a 2…9-szeres értékek helye
      const logTicks = (spec, lo, hi) => {
        if (spec === false) return [];
        if (Array.isArray(spec)) return spec.map(v => Math.log10(v));
        const st = spec || 1, out = [];
        for (let k = Math.ceil(lo / st - 1e-9); k * st <= hi + 1e-9; k++) out.push(k * st);
        return out;
      };
      const minorOf = (on, spec, lo, hi) => {
        const out = [];
        if (!on || o.minor === false || Array.isArray(spec) || (spec && spec !== 1)) return out;
        for (let e = Math.floor(lo); e <= hi; e++) for (let m = 2; m <= 9; m++) { const u = e + Math.log10(m); if (u >= lo - 1e-9 && u <= hi + 1e-9) out.push(u); }
        return out;
      };
      const xt = lx ? logTicks(o.xticks, xr[0], xr[1] - ux(14)) : ticks(o.xticks, xr[0], xr[1] - ux(14), xr[0], xr[1], org[0], xs);
      const yt = ly ? logTicks(o.yticks, yr[0], yr[1] - uy(14)) : ticks(o.yticks, yr[0], yr[1] - uy(14), yr[0], yr[1], org[1], ys);
      // ha az origóbeli jel számot kap (log tengely, zeroTick), a másik tengely origó előtti rövid (margó-)szakasza
      // áthúzná a számot – ilyenkor (megadott xrange / yrange híján) a másik tengely az origónál kezdődik (log tengely
      // mindig, lineáris csak akkor, ha az origó előtti rész csak margó: rövidebb a túloldali rész negyedénél)
      const zx0 = lx || o.zeroTick === true || o.zeroTick === 'x' || (o.zeroTick && o.zeroTick !== 'y');
      const zy0 = ly || o.zeroTick === true || o.zeroTick === 'y' || (o.zeroTick && o.zeroTick !== 'x');
      const stub = (r, o0) => o0 > r[0] && o0 - r[0] <= 0.25 * (r[1] - o0) + 1e-9;
      if (zx0 && !o.yrange && o.xtickLabels !== false && o.xtickLabels !== 'bottom' && o.xtickLabels !== 'above' && xt.some(v => Math.abs(v - org[0]) < 1e-9) && (ly || stub(yr, org[1]))) yr[0] = org[1];
      if (zy0 && !o.xrange && o.ytickLabels !== false && o.ytickLabels !== 'right' && yt.some(v => Math.abs(v - org[1]) < 1e-9) && (lx || stub(xr, org[0]))) xr[0] = org[0];
      // alapért. számformátum: Fig.hu (tizedesvessző, valódi előjel); 'pi': a π többszörösei (π/2, 3π/4 …);
      // log tengelyen 10^{k} (nem egész dekádnál Fig.sig), a saját formátum az adatértéket (10^u) kapja
      const fmtOf = f => f === 'pi' ? piTex : typeof f === 'function' ? f : v => hu(v);
      const lgv = u => +Math.pow(10, u).toPrecision(12);
      const logFmt = f => typeof f === 'function' ? u => f(lgv(u)) : u => (Math.abs(u - Math.round(u)) < 1e-9 ? '10^{' + hu(Math.round(u)) + '}' : sig(lgv(u), 2));
      const fx0 = fmtOf(o.xtickFormat || o.tickFormat), fy0 = fmtOf(o.ytickFormat || o.tickFormat);
      const fx = lx ? logFmt(o.xtickFormat || o.tickFormat) : xs === 1 ? fx0 : v => fx0(Math.round(v * xs * 1e9) / 1e9);
      const fy = ly ? logFmt(o.ytickFormat || o.tickFormat) : ys === 1 ? fy0 : v => fy0(Math.round(v * ys * 1e9) / 1e9);
      // az origó „0” felirata alapból csak akkor, ha legalább az egyik beosztott tengely értéke az origóban tényleg 0,
      // és ezt nem írja ki már a zeroTick-jel (ha egyik sem 0 – pl. origin: [1.4, 8.5] –, a „0” félrevezetne)
      const zst = (ts, zt, val, txt) => !ts.length ? 'none' : zt ? 'ok' : Math.abs(val) < 1e-9 || txt === '0' ? 'need' : 'bad';
      const sx = zst(xt, zx0, lx ? 1 : org[0] * xs, xt.length && !lx ? fx(org[0]) : '');
      const sy = zst(yt, zy0, ly ? 1 : org[1] * ys, yt.length && !ly ? fy(org[1]) : '');
      const showOrigin = o.originLabel != null && o.originLabel !== false ? true : o.originLabel !== false && (sx === 'need' || sy === 'need');
      // Ha csak az egyik tengely értéke 0 az origóban, és a másiké ott számot kap (zeroTick, log tengely) vagy nem 0
      // (eltolt origó, pl. origin: [x0, 0]), a „0” annak a tengelynek a rendes számhelyére kerül (x: alá, y: balra),
      // nem átlósan az origó alá-balra – ott a másik tengely számának látszana
      const lone = o.originLabel == null && (sx === 'need') !== (sy === 'need') && (sx === 'need' ? sy !== 'none' && o.xtickLabels !== false : sx !== 'none' && o.ytickLabels !== false);
      // ilyenkor (megadott xrange / yrange híján) a másik tengely origó előtti rövid margó-szakasza elmarad, hogy ne húzza át
      // (log tengelyt nem vágunk: ha az az origón túl folytatódik, a „0” elmarad – a vonalára esne)
      const xtl = o.xtickLabels, bottom0 = xtl === 'bottom', lin = !lx && !ly;
      if (lin && lone && !bottom0 && sx === 'need' && !o.yrange && xtl !== 'above' && stub(yr, org[1])) yr[0] = org[1];
      // (xtickLabels: 'bottom' mellett is: az y-tengely „0”-ja ott is a tengely bal oldalára kerül)
      if (lin && lone && sy === 'need' && !o.xrange && o.ytickLabels !== 'right' && stub(xr, org[0])) xr[0] = org[0];
      const xm = minorOf(lx, o.xticks, xr[0], xr[1] - ux(14)), ym = minorOf(ly, o.yticks, yr[0], yr[1] - uy(14));
      if (o.grid) {
        const gx = o.grid === true || lx ? xt : ticks(Array.isArray(o.grid) ? o.grid[0] : o.grid, xr[0], xr[1] - ux(10), xr[0], xr[1], org[0], xs);
        const gy = o.grid === true || ly ? yt : ticks(Array.isArray(o.grid) ? o.grid[1] : o.grid, yr[0], yr[1] - uy(10), yr[0], yr[1], org[1], ys);
        const ytop = Math.max(...yt, ...gy, ...ym, org[1]), xright = Math.max(...xt, ...gx, ...xm, org[0]);
        const sx = v => this._snapX(v), sy = v => this._snapY(v);
        for (const v of xm) this.line([sx(v), yr[0]], [sx(v), ytop], { color: 'grid', width: 0.7 });
        for (const v of ym) this.line([xr[0], sy(v)], [xright, sy(v)], { color: 'grid', width: 0.7 });
        for (const v of gx) this.line([sx(v), yr[0]], [sx(v), ytop], { color: 'grid', width: 1 });
        for (const v of gy) this.line([xr[0], sy(v)], [xright, sy(v)], { color: 'grid', width: 1 });
      }
      this.arrow([xr[0], org[1]], [xr[1], org[1]], { width: 1.5, head: 9 });
      this.arrow([org[0], yr[0]], [org[0], yr[1]], { width: 1.5, head: 9 });
      for (const v of xm) this.line([v, org[1]], [v, org[1] + uy(3)], { width: 1 });
      for (const v of ym) this.line([org[0], v], [org[0] + ux(3), v], { width: 1 });
      // xtickLabelSkip / ytickLabelSkip: ezeknél az (adat)értékeknél a jel megmarad, a szám elmarad
      const skip = (arr, sc, lg) => v => Array.isArray(arr) && arr.some(w => lg ? Math.abs(Math.log10(w) - v) < 1e-9 : Math.abs(w - v * sc) < 1e-9 * Math.max(1, Math.abs(w)));
      const skx = skip(o.xtickLabelSkip, xs, lx), sky = skip(o.ytickLabelSkip, ys, ly);
      const fsT = o.tickSize || 13, tbg = o.tickBg;
      // log tengelyen az origóbeli jel is számot kap (ott nem 0 az érték)
      const zx = zx0, zy = zy0;
      const bottom = o.xtickLabels === 'bottom', above = o.xtickLabels === 'above', right = o.ytickLabels === 'right';
      for (const v of xt) {
        const zero = Math.abs(v - org[0]) < 1e-9;
        if (zero && !zx && !bottom) continue;
        if (!zero || zx) this.line([v, org[1] - uy(4)], [v, org[1] + uy(4)], { width: 1.2 });
        if (skx(v)) continue;
        // alul (bottom) az origóbeli jel is a valódi értékét kapja (nem „0”, ha az origó nem az adat 0-ja)
        if (bottom) this.text([v, yr[0]], zero && !zx ? (o.originLabel != null && o.originLabel !== false ? o.originLabel : Math.abs(v * xs) < 1e-9 ? '0' : fx(v)) : fx(v), { anchor: 's', size: fsT, offset: 6, bg: tbg, _auto: true });
        else if (o.xtickLabels !== false) this.text([v, org[1]], fx(v), { anchor: above ? 'n' : 's', size: fsT, offset: 9, bg: tbg, _auto: true });
      }
      for (const v of yt) {
        if (Math.abs(v - org[1]) < 1e-9 && !zy) continue;
        this.line([org[0] - ux(4), v], [org[0] + ux(4), v], { width: 1.2 });
        if (sky(v)) continue;
        if (o.ytickLabels !== false) this.text([org[0], v], fy(v), { anchor: right ? 'e' : 'w', size: fsT, offset: 9, bg: tbg, _auto: true });
      }
      const free = sx === 'need' ? yr[0] >= org[1] - 1e-9 : xr[0] >= org[0] - 1e-9;
      // xtickLabels: 'bottom' mellett az x-tengely „0”-ját a fenti ciklus írja ki (alul); az y-tengelyét ez
      if (showOrigin && lone && (lin || free) && !(bottom && sx === 'need')) {
        if (sx === 'need') this.text(org, '0', { anchor: above ? 'n' : 's', size: fsT, offset: 9, bg: tbg, _auto: true });
        else this.text(org, '0', { anchor: right ? 'e' : 'w', size: fsT, offset: 9, bg: tbg, _auto: true });
      } else if (showOrigin && !bottom && (lin || o.originLabel != null) && (xt.length || yt.length)) this.text(org, o.originLabel || '0', { anchor: 'sw', size: fsT, offset: 6, bg: tbg, _auto: true });
      // alapértelmezés: x-felirat a nyílhegy fölött-balra, y-felirat a nyílhegytől jobbra (a vásznon belül maradnak);
      // xlabelAt / ylabelAt: 'end' → a nyílhegyen túl (x: jobbra, y: fölötte), vagy tetszőleges horgony; labelBg: háttér
      const lbg = o.labelBg;
      if (o.xlabel) {
        if (o.xlabelAt === 'end') this.text([xr[1], org[1]], o.xlabel, { anchor: 'e', offset: 6, bg: lbg });
        else this.text([xr[1], org[1]], o.xlabel, { anchor: o.xlabelAt || 'nw', offset: 8, bg: lbg });
      }
      if (o.ylabel) {
        if (o.ylabelAt === 'end') this.text([org[0], yr[1]], o.ylabel, { anchor: 'n', offset: 6, bg: lbg });
        else this.text([org[0], yr[1]], o.ylabel, { anchor: o.ylabelAt || 'e', offset: 10, bg: lbg });
      }
      return org;
    }
    grid(step = 1, o = {}) {
      for (let x = Math.ceil(this.x0 / step) * step; x <= this.x1; x += step) this.line([this._snapX(x), this.y0], [this._snapX(x), this.y1], Object.assign({ color: 'grid', width: 1 }, o));
      for (let y = Math.ceil(this.y0 / step) * step; y <= this.y1; y += step) this.line([this.x0, this._snapY(y)], [this.x1, this._snapY(y)], Object.assign({ color: 'grid', width: 1 }, o));
    }
    // rácsvonal képpont közepére igazítva (legfeljebb fél px eltolás): a tört képpontra eső 1 px-es vonal két halvány
    // sorra kenődne, és világos témában szinte eltűnne (1:1 léptéknél, azaz asztali nézetben éles lesz)
    _snapX(x) { return this.x0 + (Math.floor(this.X(x)) + 0.5) / this.s; }
    _snapY(y) { return this.y1 - (Math.floor(this.Y(y)) + 0.5) / this.sy; }
    // függvénygrafikon: plot(x => …, {domain:[a,b], samples, color, width, dash, label, labelAt})
    plot(fn, o = {}) {
      const [a, b] = o.domain || [this.x0, this.x1];
      const n = o.samples || 240;
      const segs = []; let cur = [];
      for (let i = 0; i <= n; i++) {
        const x = a + (b - a) * i / n, y = fn(x);
        if (!isFinite(y) || (o.clip !== false && (y < this.y0 - (this.y1 - this.y0) || y > this.y1 + (this.y1 - this.y0)))) { if (cur.length > 1) segs.push(cur); cur = []; continue; }
        cur.push([x, y]);
      }
      if (cur.length > 1) segs.push(cur);
      for (const s of segs) this.polyline(s, Object.assign({ color: 'blue', width: 2.2 }, o));
      if (o.label) {
        const xl = o.labelX != null ? o.labelX : b;
        this.text([xl, fn(xl)], o.label, { anchor: o.labelAt || 'ne', color: o.labelColor || o.color || 'blue', bg: o.bg });
      }
      // a rajzolt pontsor (pl. arrowOn-hoz); szakadásnál a leghosszabb darab
      return segs.reduce((m, s) => (s.length > m.length ? s : m), []);
    }
    // érintő: tangent(fn, x0, {len, color, width, dash, point, label, labelAt}) – az fn grafikonjának érintője az x0
    // pontban, len hosszan (ábra-egység, a vonal mentén; alapért. a vízszintes tartomány harmada), x0 körül középre.
    // A meredekség numerikus (központi differencia). point: true → pont az érintési helyen. Visszaad: {p, slope, a, b}
    tangent(fn, x0, o = {}) {
      const hh = o.dx || 1e-5 * (this.x1 - this.x0), m = (fn(x0 + hh) - fn(x0 - hh)) / (2 * hh), p = [x0, fn(x0)];
      // a vonal iránya px-ben számolva (eltérő x/y léptéknél is valódi érintő), hossza len ábra-egység (x-léptékben)
      const L = o.len || (this.x1 - this.x0) / 3, dp = V.norm([this.s, m * this.sy]), d = [dp[0] * L / 2, dp[1] * L / 2 * this.s / this.sy];
      const a = V.sub(p, d), b = V.add(p, d);
      this.line(a, b, Object.assign({ color: 'red', width: 1.8 }, o, { label: null }));
      if (o.point) this.point(p, { color: o.color || 'red' });
      if (o.label) this.text(b, o.label, { anchor: o.labelAt || 'e', color: o.labelColor || o.color || 'red', bg: o.bg });
      return { p, slope: m, a, b };
    }
    // húr (szelő): secant(fn, xa, xb, {extend, color, …}) – az (xa, fn(xa)) és (xb, fn(xb)) pontokon át; extend: a két
    // végponton túl ennyivel hosszabb (ábra-egység, a vonal mentén); points: true → a két pont. Visszaad: {a, b, slope}
    secant(fn, xa, xb, o = {}) {
      const A = [xa, fn(xa)], B = [xb, fn(xb)], d = V.norm(V.sub(B, A)), e = o.extend || 0;
      this.line(V.sub(A, V.mul(d, e)), V.add(B, V.mul(d, e)), Object.assign({ color: 'orange', width: 1.8 }, o, { label: null }));
      if (o.points) { this.point(A, { color: o.color || 'orange' }); this.point(B, { color: o.color || 'orange' }); }
      if (o.label) this.text(V.add(B, V.mul(d, e)), o.label, { anchor: o.labelAt || 'e', color: o.labelColor || o.color || 'orange', bg: o.bg });
      return { a: A, b: B, slope: (B[1] - A[1]) / (B[0] - A[0]) };
    }
    // terület a görbe alatt / két görbe között: area(fn, {domain: [a, b], base: 0 | szám | (x => …), fill, fillOpacity,
    // color, samples}); fill függvény is lehet (x => szín, sávonként – pl. színkép a Planck-görbe alatt). Alapból kitöltés körvonal nélkül (color: 'none'); a grafikont külön plot rajzolja.
    // Visszaad: az előjeles terület ∫(fn − base) dx (ábra-egységben; a csúszka-kijelzőhöz, felirathoz).
    area(fn, o = {}) {
      const [a, b] = o.domain || [this.x0, this.x1], n = o.samples || 200;
      const g = typeof o.base === 'function' ? o.base : (() => o.base || 0);
      const top = [], bot = [];
      const fo = o.fillOpacity != null ? o.fillOpacity : 0.18;
      // fill: x => szín – helyfüggő kitöltés függőleges sávokban (pl. a látható tartomány a hullámhossz színével:
      // fill: l => Fig.wlColor(l)); a sávok száma o.strips (alapért. a samples, legfeljebb 400)
      if (typeof o.fill === 'function') {
        // a sávok átlátszatlanok, és 0,75 px-lel átfedik egymást (különben az élsimítás világos réseket hagy), az
        // átlátszóságot a közös csoport adja – így az átfedés sem rajzol sötétebb csíkot
        const m = Math.min(400, o.strips || n), st = Object.assign({}, o, { fill: null, color: 'none', fillOpacity: 1, opacity: null, negFill: null });
        this.group(() => {
          for (let i = 0; i < m; i++) {
            const xa = a + (b - a) * i / m, xb = a + (b - a) * (i + 1) / m, xm = (xa + xb) / 2, ov = Math.sign(b - a) * 0.75 / this.s;
            this.polygon([[xa, g(xa)], [xa, fn(xa)], [xb + ov, fn(xb)], [xb + ov, g(xb)]], Object.assign({}, st, { fill: o.fill(xm) }));
          }
        }, { opacity: fo * (o.opacity != null ? o.opacity : 1) });
        return integrate(x => fn(x) - g(x), a, b, n);
      }
      // negFill: a negatív (base alatti) rész más színnel – előjeles terület szemléltetéséhez
      if (o.negFill) {
        const pos = [], neg = [], base = [];
        for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = fn(x), z = g(x); pos.push([x, Math.max(y, z)]); neg.push([x, Math.min(y, z)]); base.push([x, z]); }
        const rb = base.slice().reverse();
        this.polygon(pos.concat(rb), Object.assign({ color: 'none', width: 1.2 }, o, { fill: o.fill || 'blue', fillOpacity: fo }));
        this.polygon(neg.concat(rb), Object.assign({ color: 'none', width: 1.2 }, o, { fill: o.negFill, fillOpacity: fo }));
        return integrate(x => fn(x) - g(x), a, b, n);
      }
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; top.push([x, fn(x)]); bot.push([x, g(x)]); }
      this.polygon(top.concat(bot.reverse()), Object.assign({ color: 'none', width: 1.2 }, o, { fill: o.fill || 'blue', fillOpacity: fo }));
      return integrate(x => fn(x) - g(x), a, b, n);
    }
    // Riemann-összeg téglalapjai: riemann(fn, [a, b], n, {rule: 'left'|'right'|'mid'|'trap', fill, fillOpacity, color})
    // ('trap': trapézok). Visszaad: az összeg (Σ f(ξ)·Δx, ill. a trapézszabály).
    riemann(fn, span, n, o = {}) {
      const [a, b] = span, dx = (b - a) / n, rule = o.rule || 'left';
      const st = Object.assign({ color: o.color || 'blue', width: 1.2, fill: o.fill || 'blue', fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.2 }, o, { label: null, negFill: null, negColor: null });
      // negFill / negColor: a negatív előjelű (tengely alatti) téglalapok kitöltése / körvonala
      const ns = o.negFill || o.negColor ? Object.assign({}, st, { fill: o.negFill || st.fill, color: o.negColor || o.negFill || st.color }) : st;
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const xa = a + i * dx, xb = xa + dx;
        if (rule === 'trap') { const ya = fn(xa), yb = fn(xb); sum += (ya + yb) / 2 * dx; this.polygon([[xa, 0], [xb, 0], [xb, yb], [xa, ya]], ya + yb < 0 ? ns : st); continue; }
        const y = fn(rule === 'right' ? xb : rule === 'mid' ? xa + dx / 2 : xa);
        sum += y * dx;
        this.polygon([[xa, 0], [xb, 0], [xb, y], [xa, y]], y < 0 ? ns : st);
      }
      return sum;
    }
    // nyílhegy egy pontsor (polyline, plot, fieldLine, trajectory eredménye) mentén: arrowOn(pts, at, o) – at: az
    // ívhossz hányada (0..1) vagy ezek tömbje; a hegy a görbe helyi irányába mutat (reverse: true → visszafelé).
    // o: {color, head, opacity}. Körfolyamat (p–V), pálya, erővonal irányjelzéséhez. Visszaadja a hegy(ek) helyét.
    arrowOn(pts, at = 0.5, o = {}) {
      if (!pts || pts.length < 2) return null;
      const P = pts.map(p => this.P(p)), cum = [0];
      for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + V.len(V.sub(P[i], P[i - 1])));
      const tot = cum[cum.length - 1], ats = Array.isArray(at) ? at : [at], out = [];
      for (const t of ats) {
        const s = Math.max(0, Math.min(1, t)) * tot;
        let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
        const k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), tip = V.lerp(pts[i - 1], pts[i], k);
        // irány: a hegy körüli ~10 px-es húr (simább, mint egyetlen szakasz)
        const back = this._along(pts, P, cum, s - 6), fwd = this._along(pts, P, cum, s + 6);
        const [u, w] = o.reverse ? [fwd, back] : [back, fwd];
        const hp = V.add(tip, V.mul(V.sub(w, u), 0.5));
        this._head(V.sub(hp, V.sub(w, u)), hp, Object.assign({ color: 'fg', head: 10 }, o));
        out.push(tip);
      }
      return Array.isArray(at) ? out : out[0];
    }
    _along(pts, P, cum, s) {
      s = Math.max(0, Math.min(cum[cum.length - 1], s));
      let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
      return V.lerp(pts[i - 1], pts[i], (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1));
    }
    // iránymező (y′ = F(x, y)): slopeField((x, y) => meredekség, {step, len (px), color, width, x, y}) – rácspontonként
    // rövid, irány nélküli szakasz. x / y: a mező tartománya (alapért. az ábráé). Végtelen meredekségnél függőleges.
    slopeField(F, o = {}) {
      const st = o.step || 1, Lp = o.len || 0.7 * st * this.s, [xa, xb] = o.x || [this.x0, this.x1], [ya, yb] = o.y || [this.y0, this.y1];
      const sty = { color: o.color || 'muted', width: o.width || 1.3, opacity: o.opacity };
      for (let x = xa + st / 2; x < xb; x += st) for (let y = ya + st / 2; y < yb; y += st) {
        const m = F(x, y); if (m == null || isNaN(m)) continue;
        const d = isFinite(m) ? [this.s, m * this.sy] : [0, 1], k = Lp / 2 / Math.hypot(d[0], d[1]);
        const e = [d[0] * k / this.s, d[1] * k / this.sy];
        this.line(V.sub([x, y], e), V.add([x, y], e), sty);
      }
    }
    // pálya (fázistrajektória) autonóm rendszerben: trajectory((x, y) => [ẋ, ẏ], start, {t: [0, T], n, arrow, arrowAt,
    // marks, color, width, dash}) – RK4-gyel, valódi időben (a fieldLine-nal szemben, amely csak az irányt követi).
    // marks: k → minden k-adik lépésnél pont (egyenlő időközök). Visszaadja a pontsort.
    trajectory(F, start, o = {}) {
      const [t0, t1] = o.t || [0, 10], sol = ode((t, y) => F(y[0], y[1], t), start.slice(), [t0, t1], { n: o.n || 400 });
      const pts = sol.map(s => s[1]);
      this.polyline(pts, Object.assign({ color: 'blue', width: 1.8 }, o, { arrow: null, label: null }));
      if (o.marks) for (let i = 0; i < pts.length; i += o.marks) this.point(pts[i], { r: 2.5, color: o.color || 'blue' });
      if (o.arrow !== false) this.arrowOn(pts, o.arrowAt != null ? o.arrowAt : 0.5, { color: o.color || 'blue', head: o.head || 9 });
      return pts;
    }
    // szintvonalak: contour((x, y) => érték, szintek, {n, x, y, color, width, dash, colors}) – a „négyzetmasírozás”
    // (marching squares) módszerével n × n-es rácson (alapért. 60). szintek: szám vagy tömb; colors: (szint) => szín.
    // Ekvipotenciális vonalakhoz, potenciálfelület szintvonalaihoz.
    contour(fn, levels, o = {}) {
      const [xa, xb] = o.x || [this.x0, this.x1], [ya, yb] = o.y || [this.y0, this.y1], n = o.n || 60;
      const nx = n, ny = Math.max(2, Math.round(n * (yb - ya) / (xb - xa) * this.sy / this.s)) || n;
      const X = i => xa + (xb - xa) * i / nx, Y = j => ya + (yb - ya) * j / ny;
      const G = []; for (let i = 0; i <= nx; i++) { G.push([]); for (let j = 0; j <= ny; j++) G[i].push(fn(X(i), Y(j))); }
      for (const lv of [].concat(levels)) {
        // a metszéspontok a rácsélekhez kötve (él-kulcs), így a szomszédos cellák darabjai összefűzhetők vonallá
        // (folytonos vonal: a szaggatás nem indul újra cellánként)
        const pt = {}, adj = {};
        const edge = (i1, j1, i2, j2) => {
          const k = i1 < i2 || (i1 === i2 && j1 < j2) ? `${i1},${j1},${i2},${j2}` : `${i2},${j2},${i1},${j1}`;
          if (!pt[k]) { const a = G[i1][j1], b = G[i2][j2], t = (lv - a) / (b - a); pt[k] = [X(i1) + (X(i2) - X(i1)) * t, Y(j1) + (Y(j2) - Y(j1)) * t]; }
          return k;
        };
        const link = (a, b) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); };
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(([a, b]) => G[a][b]);
          if (v.some(z => !isFinite(z))) continue;
          const cr = [];
          for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a < lv) !== (b < lv)) cr.push(edge(...c[e], ...c[(e + 1) % 4])); }
          for (let k = 0; k + 1 < cr.length; k += 2) link(cr[k], cr[k + 1]);
        }
        const used = new Set(), lines = [];
        const walk = (s0) => {
          const out = [s0]; used.add(s0); let cur = s0;
          for (;;) { const nx2 = (adj[cur] || []).find(x => !used.has(x)); if (!nx2) break; used.add(nx2); out.push(nx2); cur = nx2; }
          return out;
        };
        // előbb a nyitott vonalak (egyszomszédú végpontból), aztán a zártak
        for (const k in adj) if (!used.has(k) && adj[k].length === 1) lines.push(walk(k));
        for (const k in adj) if (!used.has(k)) { const w = walk(k); if ((adj[w[w.length - 1]] || []).includes(k)) w.push(k); lines.push(w); }
        const d = lines.filter(l => l.length > 1).map(l => this._pathD(l.map(k => pt[k]))).join(' ');
        if (d) this.path(d, Object.assign({ width: 1.4 }, o, { colors: null, color: o.colors ? o.colors(lv) : (o.color || 'teal') }));
      }
    }
    // paraméteres görbe: param(t => [x,y], {t:[t0,t1], samples})
    param(fn, o = {}) {
      const [a, b] = o.t || [0, 1]; const n = o.samples || 240; const pts = [];
      for (let i = 0; i <= n; i++) pts.push(fn(a + (b - a) * i / n));
      const e = this.polyline(pts, Object.assign({ color: 'blue', width: 2.2 }, o));
      if (o.arrow) this._head(pts[Math.floor(n * 0.55) - 1], pts[Math.floor(n * 0.55)], Object.assign({ color: 'blue' }, o));
      return e;
    }

    // ------------------------------ mérési adatok ------------------------------
    // mérési pontok hibasávval: errorBars(pts, {dy, dx, cap, color, width, point, r}) – pts: [[x, y], …] vagy
    // [[x, y, dy], …] / [[x, y, dy, dx], …]; dy / dx: közös hiba (szám) vagy függvény ((x, y) => hiba), ha a pontban nincs.
    // cap: a sáv végén a keresztvonal fél hossza px-ben (alapért. 4; 0: nincs); point: false → csak a sáv.
    errorBars(pts, o = {}) {
      const c = o.color || 'fg', st = { color: c, width: o.width || 1.3 }, cap = o.cap != null ? o.cap : 4;
      const val = (v, x, y) => (typeof v === 'function' ? v(x, y) : v || 0);
      for (const q of pts) {
        const [x, y] = q, dy = q[2] != null ? q[2] : val(o.dy, x, y), dx = q[3] != null ? q[3] : val(o.dx, x, y);
        if (dy) {
          this.line([x, y - dy], [x, y + dy], st);
          if (cap) for (const yy of [y - dy, y + dy]) this.line([x - this.u(cap), yy], [x + this.u(cap), yy], st);
        }
        if (dx) {
          this.line([x - dx, y], [x + dx, y], st);
          if (cap) for (const xx of [x - dx, x + dx]) this.line([xx, y - this.uy(cap)], [xx, y + this.uy(cap)], st);
        }
        if (o.point !== false) this.point([x, y], { r: o.r || 3.2, color: o.pointColor || c, hollow: o.hollow });
      }
    }
    // hisztogram: histogram(értékek, {x0, w, n, scale, base, fill, fillOpacity, color, counts}) – az [x0 + i·w, x0 + (i+1)·w)
    // osztályokba eső értékek darabszáma oszlopként (magasság: darab · scale, ábra-egységben; base: az oszlopok alja).
    // counts: true → az első argumentum már az osztályok darabszáma. Visszaadja a darabszámok tömbjét.
    histogram(data, o = {}) {
      const w = o.w || 1, x0 = o.x0 != null ? o.x0 : 0, sc = o.scale != null ? o.scale : 1, y0 = o.base || 0;
      let cnt;
      if (o.counts) cnt = data.slice();
      else {
        const n = o.n || Math.max(1, Math.ceil((Math.max(...data) - x0) / w + 1e-9));
        cnt = new Array(n).fill(0);
        for (const v of data) { const i = Math.floor((v - x0) / w + 1e-9); if (i >= 0 && i < n) cnt[i]++; }
      }
      const st = { fill: o.fill || 'blue', fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.3, color: o.color || o.fill || 'blue', width: o.width || 1.2 };
      cnt.forEach((k, i) => { if (k) this.rect([x0 + i * w, y0], w, k * sc, st); });
      return cnt;
    }

    // ------------------------------ leképezések, mezők ------------------------------
    // a koordinátarács képe egy leképezésnél: gridMap((x, y) => [x′, y′], {x: [a, b], y: [c, d], step, n, color, colors,
    // width, dash}) – az x = áll. és y = áll. vonalak képe (step: szám vagy [xlépés, ylépés]; colors: [az x = áll., az
    // y = áll. vonalak színe]; n: pontok vonalanként). Lineáris leképezés (mátrix), forgó / ferde koordináták, polárrács.
    gridMap(fn, o = {}) {
      const [xa, xb] = o.x || [this.x0, this.x1], [ya, yb] = o.y || [this.y0, this.y1], n = o.n || 40;
      const [sx, sy] = Array.isArray(o.step) ? o.step : [o.step || 1, o.step || 1];
      const cs = o.colors || [o.color || 'muted', o.color || 'muted'];
      const st = k => ({ color: cs[k], width: o.width || 1.2, dash: o.dash, opacity: o.opacity });
      for (let x = Math.ceil(xa / sx - 1e-9) * sx; x <= xb + 1e-9; x += sx) { const pts = []; for (let i = 0; i <= n; i++) pts.push(fn(x, ya + (yb - ya) * i / n)); this.polyline(pts, st(0)); }
      for (let y = Math.ceil(ya / sy - 1e-9) * sy; y <= yb + 1e-9; y += sy) { const pts = []; for (let i = 0; i <= n; i++) pts.push(fn(xa + (xb - xa) * i / n, y)); this.polyline(pts, st(1)); }
    }
    // színsűrűség-térkép: heatmap((x, y) => érték, {x, y, n, color, negColor, max, opacity}) – rácscellánként kitöltött
    // téglalap, átlátszatlansága |érték|/max arányos (legfeljebb opacity, alapért. 0,8); a negatív érték negColor színű
    // (alapért. 'red'; a pozitív color, alapért. 'blue'). max: a skála teteje (alapért. a legnagyobb |érték|).
    // Valószínűségsűrűség (|ψ|²), potenciál, hőmérséklet-eloszlás. A szintvonalakat contour rajzolja rá.
    heatmap(fn, o = {}) {
      const [xa, xb] = o.x || [this.x0, this.x1], [ya, yb] = o.y || [this.y0, this.y1], nx = o.n || 40;
      const ny = Math.max(1, Math.round(nx * (yb - ya) / (xb - xa) * this.sy / this.s));
      const dx = (xb - xa) / nx, dy = (yb - ya) / ny, V0 = [];
      let mx = 0;
      for (let i = 0; i < nx; i++) { V0.push([]); for (let j = 0; j < ny; j++) { const v = fn(xa + (i + 0.5) * dx, ya + (j + 0.5) * dy); V0[i].push(v); if (isFinite(v)) mx = Math.max(mx, Math.abs(v)); } }
      const M = o.max || mx || 1, op = o.opacity != null ? o.opacity : 0.8;
      const g = el('g', { style: 'shape-rendering:crispEdges' }, this.layer);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const v = V0[i][j]; if (!isFinite(v) || v === 0) continue;
        const a = op * Math.min(1, Math.abs(v) / M); if (a < 0.004) continue;
        const X0 = Math.round(this.X(xa + i * dx)), X1 = Math.round(this.X(xa + (i + 1) * dx)), Y0 = Math.round(this.Y(ya + (j + 1) * dy)), Y1 = Math.round(this.Y(ya + j * dy));
        el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, style: `fill:${col(v < 0 ? o.negColor || 'red' : o.color || 'blue')};fill-opacity:${Math.round(a * 1000) / 1000};stroke:none` }, g);
      }
      return M;
    }
    // a p pontból d irányban induló félegyenes vége a látható terület (vagy box: [x0, x1, y0, y1]) szélén – sugárkövetéshez
    toEdge(p, d, box) {
      const [x0, x1, y0, y1] = box || [this.x0, this.x1, this.y0, this.y1];
      let s = Infinity;
      if (d[0] > 1e-12) s = Math.min(s, (x1 - p[0]) / d[0]);
      if (d[0] < -1e-12) s = Math.min(s, (x0 - p[0]) / d[0]);
      if (d[1] > 1e-12) s = Math.min(s, (y1 - p[1]) / d[1]);
      if (d[1] < -1e-12) s = Math.min(s, (y0 - p[1]) / d[1]);
      return isFinite(s) ? V.add(p, V.mul(d, Math.max(0, s))) : p.slice();
    }

    // ------------------------------ geometria ------------------------------
    // szög jelölése a csúcsnál, a p1 felőli szártól p2 felé (a rövidebb úton); reflex: true → a 180°-nál nagyobb szög
    angle(vertex, p1, p2, o = {}) {
      const a0 = V.angle(V.sub(p1, vertex)); let a1 = V.angle(V.sub(p2, vertex));
      let A0 = a0, A1 = a1;
      // a kisebbik szög előjeles nagysága (−180…180); reflex: a kiegészítő, 180°-nál nagyobb szög
      // (ugyanattól a p1 felőli szártól, ellenkező irányban) – a pontok sorrendjétől függetlenül
      let d = A1 - A0; while (d > 180) d -= 360; while (d < -180) d += 360;
      if (o.reflex) d = d > 0 ? d - 360 : d + 360;
      A1 = A0 + d;
      const r = o.r || this.u(28);
      this.arc(vertex, r, A0, A1, Object.assign({ width: 1.5 }, o, { label: null }));
      if (o.label) {
        const am = (A0 + A1) / 2;
        const lr = o.labelR || r + this.u(13);
        this.text(V.add(vertex, V.polar(lr, am)), o.label, { anchor: 'c', color: o.labelColor || o.color, size: o.labelSize, bg: o.bg });
      }
    }
    rightAngle(vertex, p1, p2, o = {}) {
      const s = o.size || this.u(11);
      const d1 = V.mul(V.norm(V.sub(p1, vertex)), s), d2 = V.mul(V.norm(V.sub(p2, vertex)), s);
      this.polyline([V.add(vertex, d1), V.add(V.add(vertex, d1), d2), V.add(vertex, d2)], Object.assign({ width: 1.4 }, o));
    }
    // méretvonal: dim(p, q, '\\ell', {offset: egység (merőleges eltolás), color, labelAt, bg, at:'end'|'start'|0..1})
    // offset > 0: a p→q iránytól balra (a p→q vektor 90°-kal az óramutatóval ellentétesen elforgatva), < 0: jobbra.
    // at: 'end' / 'start' → a felirat a méretvonal vége / eleje után, a vonal irányában (nem takar semmit);
    // szám (0..1): a felirat a méretvonal mentén ennyiedrésznél (pl. ha középen egy másik vonalra esne).
    // Ha a felirat a vonal irányába kerülne (pl. függőleges vonal, labelAt 's'), háttérrel takarja a vonalat.
    // Nagyon rövid méretnél (kb. két nyílhegynyi) a nyilak kívülről mutatnak befelé (arrows: 'out' | 'in' kényszeríti).
    dim(p, q, label, o = {}) {
      const d = V.norm(V.sub(q, p)), n = V.perp(d);
      const off = o.offset != null ? o.offset : this.u(14);
      const a = V.add(p, V.mul(n, off)), b = V.add(q, V.mul(n, off));
      const c = o.color || 'muted';
      if (off !== 0) {
        this.line(p, V.add(a, V.mul(n, Math.sign(off) * this.u(4))), { color: c, width: 1 });
        this.line(q, V.add(b, V.mul(n, Math.sign(off) * this.u(4))), { color: c, width: 1 });
      }
      const Lpx = V.len(V.sub(this.P(b), this.P(a)));
      // rövid: kb. két nyílhegynél rövidebb; felirat nélkül (a szerző maga írja mellé) csak arrows: 'out'-tal
      const short = Lpx >= 0.5 && (o.arrows === 'out' || (o.arrows !== 'in' && Lpx < 20 && !!label));
      if (Lpx < 0.5) { /* nulla hosszú: nincs nyíl */ }
      else if (short) {                // rövid: nyilak kívülről befelé
        const e = this._ua(d, 16);
        this.line(V.sub(a, V.mul(d, e * 0.4)), V.add(b, V.mul(d, e * 0.4)), { color: c, width: 1.3 });
        this.arrow(V.sub(a, V.mul(d, e)), a, { color: c, width: 1.3, head: 8 });
        this.arrow(V.add(b, V.mul(d, e)), b, { color: c, width: 1.3, head: 8 });
      } else this.arrow(a, b, { color: c, width: 1.3, head: 8, double: true });
      if (!label) return;
      const lo = { color: o.labelColor || 'fg', offset: 6, bg: o.bg, size: o.labelSize };
      if (o.at === 'end' || o.at === 'start') {
        const e = o.at === 'end' ? d : V.mul(d, -1), end = o.at === 'end' ? b : a;
        const pos = V.add(end, V.mul(e, this._ua(e, short ? 17 : 3)));
        return this.text(pos, label, Object.assign(lo, { anchor: o.labelAt || [e[0], e[1]] }));
      }
      const an = o.labelAt || (off >= 0 ? n : V.mul(n, -1));
      const ad = Array.isArray(an) ? an : (ANCH[an] || [0, 0]);
      const al = Math.hypot(ad[0], ad[1]);
      const par = al ? Math.abs(ad[0] * d[0] + ad[1] * d[1]) / al : 1;
      // a felirat a vonalra esne (középre vagy a vonal irányába): takarja háttérrel
      if (o.bg == null && par > 0.8) lo.bg = true;
      // rövid méretnél a kifelé álló nyilakon túlra
      if (short && al && par > 0.5) lo.offset = 6 + Lpx / 2 + 16;
      // at: 0..1 → a felirat a méretvonal ennyiedrészénél (0 = a p felőli vég), alapból középen
      const tAt = typeof o.at === 'number' ? Math.max(0, Math.min(1, o.at)) : 0.5;
      this.text(V.lerp(a, b, tAt), label, Object.assign(lo, { anchor: an }));
    }
    // vektorlánc (fázisvektorlánc, vektorok összegzése): chain(start, [d1, d2, …], {color, colors, labels, width, head, sum, dash})
    // – a vektorok egymás végéhez fűzve; sum: true | {color, label, dash, width} → az eredő (start → vég) is.
    // labels: feliratok tömbje (a nyilak közepén, bal oldalt; side: 'right'). Visszaadja a csúcspontokat: [start, p1, …, vég].
    chain(start, ds, o = {}) {
      const pts = [start];
      ds.forEach((d, i) => {
        const a = pts[pts.length - 1], b = V.add(a, d); pts.push(b);
        const c = (o.colors && o.colors[i % o.colors.length]) || o.color || 'blue';
        this.arrow(a, b, { color: c, width: o.width || 2, head: o.head || 'fit', dash: o.dash, opacity: o.opacity,
          label: o.labels && o.labels[i], at: 'mid', side: o.side, labelColor: o.labelColor, bg: o.bg });
      });
      if (o.sum) {
        const so = Object.assign({ color: 'red', width: 2.4 }, o.sum === true ? {} : o.sum);
        this.arrow(start, pts[pts.length - 1], Object.assign({ head: 'fit', at: 'mid', side: o.side === 'right' ? 'left' : 'right' }, so));
      }
      return pts;
    }
    // energiaszint-diagram: levels(szintek, {x: [x0, x1], color, width, dash, format, labelAt: 'e' | 'w', size, gap, lead,
    // labelColor}) – szintenként egy vízszintes vonal x0-tól x1-ig. szintek: számok (az energia, ábra-egységben) vagy
    // {E, label, x: [a, b], color, width, dash, labelAt, labelColor} objektumok; format: E => TeX → a címke nélküli szintek
    // felirata (pl. E => Fig.hu(E, 2) + '\\unit{eV}'). A felirat a vonal végén ('e', alapért.) vagy elején ('w') áll; ha az
    // egy oszlopba eső feliratok gap px-nél (alapért. a betűméret 1,15-szöröse) közelebb kerülnének (pl. a hidrogén
    // sűrűsödő szintjei), szétnyílnak, és rövid vezetővonal köti őket a szinthez. Visszaad: [{E, a, b, label}] – az
    // átmenet-nyilakhoz: f.arrow([x, E2], [x, E1]); foton: f.wave(…, {arrow: true}).
    levels(list, o = {}) {
      const [xa, xb] = o.x || [this.x0 + 0.15 * (this.x1 - this.x0), this.x0 + 0.75 * (this.x1 - this.x0)];
      const size = o.size || this.fs, gap = o.gap || size * 1.15, lead = o.lead != null ? o.lead : 16;
      const L = list.map(q => (typeof q === 'number' ? { E: q } : Object.assign({}, q))).map(q => {
        const [a, b] = q.x || [xa, xb], side = q.labelAt || o.labelAt || 'e';
        const label = q.label != null ? q.label : (o.format ? o.format(q.E) : null);
        this.line([a, q.E], [b, q.E], { color: q.color || o.color || 'fg', width: q.width || o.width || 2, dash: q.dash || o.dash, cap: 'butt' });
        return { E: q.E, a, b, label, side, color: q.labelColor || o.labelColor || q.color || o.color };
      });
      // feliratok oszloponként (oldal + végpont): függőleges szétnyitás px-ben, a sorrend megtartásával
      const cols = {};
      L.forEach(q => { if (q.label == null || q.label === '') return; const k = q.side + Math.round(this.X(q.side === 'w' ? q.a : q.b)); (cols[k] = cols[k] || []).push(q); });
      for (const k in cols) {
        const g = cols[k].sort((p, q) => this.Y(p.E) - this.Y(q.E)), y0 = g.map(q => this.Y(q.E)), y = y0.slice();
        for (let it = 0; it < 200; it++) {
          let moved = false;
          for (let i = 1; i < y.length; i++) { const d = gap - (y[i] - y[i - 1]); if (d > 0.01) { y[i - 1] -= d / 2; y[i] += d / 2; moved = true; } }
          if (!moved) break;
        }
        const shifted = y.some((v, i) => Math.abs(v - y0[i]) > 1);
        g.forEach((q, i) => {
          const sg = q.side === 'w' ? -1 : 1, X0 = this.X(sg < 0 ? q.a : q.b);
          if (shifted) {
            const end = [this.x0 + (X0 + sg * (lead - 3)) / this.s, this.y1 - y[i] / this.sy];
            if (Math.abs(y[i] - y0[i]) > 1) this.line([this.x0 + X0 / this.s, q.E], end, { color: 'muted', width: 1 });
            this.text([this.x0 + (X0 + sg * lead) / this.s, end[1]], q.label, { anchor: sg < 0 ? 'w' : 'e', offset: 2, size: o.size, color: q.color });
          } else this.text([this.x0 + X0 / this.s, q.E], q.label, { anchor: sg < 0 ? 'w' : 'e', size: o.size, color: q.color });
        });
      }
      return L.map(({ E, a, b, label }) => ({ E, a, b, label }));
    }
    // folyamatábra, döntési fa doboza: flowBox(c, tex, {w, h, shape: 'round' | 'rect' | 'diamond' | 'oval', fill,
    // fillOpacity, color, width, dash, size, labelColor}) – c a középpont, w × h a méret ábra-egységben (alapért. a felirat
    // becsült szélessége + margó, ill. kb. két sor magas; a rombusz és az ellipszis ennél nagyobb, hogy a felirat beleférjen;
    // hosszabb vagy többsoros feliratnál – '\\begin{gathered}…\\\\…\\end{gathered}' – add meg). Visszaad: {c, w, h, shape, edge(p)}: edge(p) a doboz határpontja a p pont felé.
    flowBox(c, tex, o = {}) {
      const size = o.size || 15, shape = o.shape || 'round';
      // alapméret: a rombuszba és az ellipszisbe csak a közepén fér a felirat, ezért azok nagyobbak (a felirat sarka a
      // határon belül maradjon mobilon is, ahol a felirat legalább 12 px: rombusznál kétszeres szélesség, 3,6 sor magasság)
      const tw = o.w == null && tex != null && tex !== '' ? texWidth(tex, size) : 0;
      const wpx = o.w != null ? o.w * this.s : shape === 'diamond' ? tw * 2 + 24 : shape === 'oval' ? tw * 1.2 + 24 : tw + 24;
      const hpx = o.h != null ? o.h * this.sy : size * (shape === 'diamond' ? 3.6 : 2.2);
      const w = wpx / this.s, h = hpx / this.sy;
      const st = { color: o.color || 'fg', width: o.width || 1.6, fill: o.fill || 'blue', fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.08, dash: o.dash, opacity: o.opacity };
      const [X, Y] = this.P(c);
      if (shape === 'diamond') this.polygon([[c[0] - w / 2, c[1]], [c[0], c[1] + h / 2], [c[0] + w / 2, c[1]], [c[0], c[1] - h / 2]], st);
      else if (shape === 'oval') this.ellipse(c, w / 2, h / 2, st);
      else el('rect', { x: fmt(X - wpx / 2), y: fmt(Y - hpx / 2), width: fmt(wpx), height: fmt(hpx), rx: shape === 'rect' ? null : fmt(Math.min(9, hpx / 3)), style: this._style(st) }, this.layer);
      // _box: a doboz a check.mjs-nek (kilóg-e belőle a felirat – flowOverflow)
      if (tex != null && tex !== '') this.text(c, tex, { anchor: 'c', size, color: o.labelColor, _box: [X, Y, wpx, hpx, shape].map(v => typeof v === 'number' ? fmt(v) : v).join(' ') });
      const edge = p => {
        const dx = (p[0] - c[0]) * this.s, dy = (p[1] - c[1]) * this.sy, ax = Math.abs(dx) / (wpx / 2), ay = Math.abs(dy) / (hpx / 2);
        const k = shape === 'diamond' ? ax + ay : shape === 'oval' ? Math.hypot(ax, ay) : Math.max(ax, ay);
        return k > 1e-12 ? [c[0] + (p[0] - c[0]) / k, c[1] + (p[1] - c[1]) / k] : c.slice();
      };
      // a határ pontja egy adott x-nél (felső él, ha s > 0, alsó, ha s < 0), ill. egy adott y-nál (jobb oldal, ha s > 0)
      const half = a => { a = Math.min(1, Math.abs(a)); return shape === 'diamond' ? 1 - a : shape === 'oval' ? Math.sqrt(1 - a * a) : 1; };
      const edgeX = (x, s = 1) => [x, c[1] + (s < 0 ? -1 : 1) * half((x - c[0]) * this.s / (wpx / 2)) * h / 2];
      const edgeY = (y, s = 1) => [c[0] + (s < 0 ? -1 : 1) * half((y - c[1]) * this.sy / (hpx / 2)) * w / 2, y];
      return { c, w, h, shape, edge, edgeX, edgeY };
    }
    // nyíl két flowBox (vagy pont) között: flowArrow(A, B, {via: [pontok], elbow: 'hv' | 'vh', gap (px), label, labelAt,
    // side, at, color, width, dash, head}) – a dobozok határától a határáig. via: töréspontok; elbow: 'hv' előbb vízszintesen,
    // majd függőlegesen (döntési fa ágai), 'vh' fordítva. A felirat (pl. 'igen' / 'nem': '\\text{igen}') a középső
    // szakaszon, háttérrel. fromX / toX: a nyíl ennél az x-nél lép ki A-ból, ill. be B-be (a doboz felső / alsó élén,
    // a másik végpont felé), x: mindkettő – egyenes függőleges nyíl két, eltérő közepű doboz között; fromY / toY / y
    // ugyanez vízszintesen (a bal / jobb élen). Visszaadja a rajzolt pontsort.
    flowArrow(A, B, o = {}) {
      const cA = A.c || A, cB = B.c || B;
      const ax = o.x != null ? o.x : o.fromX, bx = o.x != null ? o.x : o.toX, ay = o.y != null ? o.y : o.fromY, by = o.y != null ? o.y : o.toY;
      // a végpontok „célpontja”: a doboz közepe, vagy a megadott x / y-ra eltolva
      const aA = A.edge ? [ax != null ? ax : cA[0], ay != null ? ay : cA[1]] : cA, aB = B.edge ? [bx != null ? bx : cB[0], by != null ? by : cB[1]] : cB;
      let via = o.via || [];
      if (!via.length && o.elbow === 'hv') via = [[aB[0], aA[1]]];
      else if (!via.length && o.elbow === 'vh') via = [[aA[0], aB[1]]];
      const nA = via[0] || aB, nB = via[via.length - 1] || aA;
      const end = (X, c, x, y, n) => !X.edge ? c : x != null && X.edgeX ? X.edgeX(x, n[1] - c[1]) : y != null && X.edgeY ? X.edgeY(y, n[0] - c[0]) : X.edge(n);
      const p0 = end(A, cA, ax, ay, nA), p1 = end(B, cB, bx, by, nB);
      const pts = [p0, ...via, p1], g = o.gap != null ? o.gap : 2;
      const pull = (p, q) => { const d = [(q[0] - p[0]) * this.s, (q[1] - p[1]) * this.sy], l = Math.hypot(d[0], d[1]); return l > 2 * g ? [p[0] + (q[0] - p[0]) * g / l, p[1] + (q[1] - p[1]) * g / l] : p; };
      pts[0] = pull(pts[0], pts[1]); pts[pts.length - 1] = pull(pts[pts.length - 1], pts[pts.length - 2]);
      const st = { color: o.color || 'fg', width: o.width || 1.6, dash: o.dash, opacity: o.opacity, head: o.head || 9 };
      if (pts.length > 2) this.polyline(pts.slice(0, -1), st);
      this.arrow(pts[pts.length - 2], pts[pts.length - 1], st);
      if (o.label) {
        const i = Math.floor((pts.length - 1) / 2), a = pts[i], b = pts[i + 1];
        this._edgeLabel(a, b, { label: o.label, at: o.at || 'mid', side: o.side, labelAt: o.labelAt, color: o.labelColor || o.color, bg: o.bg != null ? o.bg : true, labelSize: o.size });
      }
      return pts;
    }
    // kúpszelet a fókuszból: conic(F, e, p, {angle, t: [θ0, θ1], rmax, n, color, width, dash, fill}) – r(θ) = p / (1 + e·cos(θ − angle)),
    // p a fél paraméter (a fókuszon átmenő, a nagytengelyre merőleges húr fele), angle: a pericentrum iránya a fókuszból (fok).
    // e < 1 ellipszis (e = 0 kör), e = 1 parabola, e > 1 hiperbola (a fókusz felőli ág). Kepler-pályákhoz.
    // Visszaad: {pts, at(θ), peri, apo, a, b, center, F2} (apo, a, b, center, F2 csak ellipszisnél; a < 0 hiperbolánál).
    conic(F, e, p, o = {}) {
      const ang = o.angle || 0, n = o.n || 240, R = th => p / (1 + e * Math.cos((th - ang) * DEG));
      const at = th => V.add(F, V.polar(R(th), th));
      const rmax = o.rmax || 3 * Math.hypot(this.x1 - this.x0, this.y1 - this.y0);
      let [t0, t1] = o.t || (e < 1 ? [ang - 180, ang + 180] : [ang - 179, ang + 179]);
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const th = t0 + (t1 - t0) * i / n, d = 1 + e * Math.cos((th - ang) * DEG);
        if (d <= 1e-9 || p / d > rmax) { if (pts.length && pts[pts.length - 1] !== null) pts.push(null); continue; }
        pts.push(at(th));
      }
      const segs = []; let cur = [];
      for (const q of pts) { if (q) cur.push(q); else { if (cur.length > 1) segs.push(cur); cur = []; } }
      if (cur.length > 1) segs.push(cur);
      const st = Object.assign({ color: 'blue', width: 2 }, o, { label: null });
      for (const s of segs) (o.fill && e < 1 ? this.polygon(s, st) : this.polyline(s, st));
      const res = { pts: segs.length === 1 ? segs[0] : [].concat(...segs), at, peri: at(ang), a: p / (1 - e * e) };
      if (e < 1) {
        const a = res.a, c = a * e, u = V.polar(1, ang);
        Object.assign(res, { apo: at(ang + 180), b: a * Math.sqrt(1 - e * e), center: V.sub(F, V.mul(u, c)), F2: V.sub(F, V.mul(u, 2 * c)) });
      }
      return res;
    }
    // megoszló terhelés (nyomás falra, gátra, megoszló súly): load(p, q, t => érték, {n, scale, side, away, color, width,
    // head, envelope, label}) – n nyíl a p→q szakasz mentén (t = 0..1 a szakasz paramétere), hosszuk érték·scale (ábra-egység).
    // A nyilak a side ('left' alapért. | 'right', a p→q iránytól nézve) felől a szakaszra mutatnak (away: true → onnan
    // kifelé); envelope: a nyilak végét összekötő burkológörbe (alapért. true). Visszaadja a nyilak külső végpontjait.
    load(p, q, fn, o = {}) {
      const n = o.n || 8, sc = o.scale != null ? o.scale : 1, d = V.norm(V.sub(q, p));
      const nn = o.side === 'right' ? [d[1], -d[0]] : [-d[1], d[0]], c = o.color || 'red', tips = [];
      const ts = Array.from({ length: n }, (_, i) => n === 1 ? 0.5 : i / (n - 1));
      for (const t of ts) {
        const b = V.lerp(p, q, t), L = fn(t) * sc, e = V.add(b, V.mul(nn, L));
        tips.push(e);
        if (Math.abs(this.px(L)) < 1) continue;
        if (o.away) this.arrow(b, e, { color: c, width: o.width || 1.6, head: o.head || 'fit' });
        else this.arrow(e, b, { color: c, width: o.width || 1.6, head: o.head || 'fit' });
      }
      if (o.envelope !== false) {
        const env = []; for (let i = 0; i <= 40; i++) { const t = i / 40; env.push(V.add(V.lerp(p, q, t), V.mul(nn, fn(t) * sc))); }
        this.polyline(env, { color: c, width: 1.2, opacity: 0.8 });
      }
      if (o.label) this.text(tips[Math.floor(tips.length / 2)], o.label, { anchor: nn, color: o.labelColor || c, bg: o.bg });
      return tips;
    }
    brace(p, q, label, o = {}) {      // kapcsos zárójel p→q bal oldalán
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t), h = o.h || this.u(9);
      const pt = (s, k) => V.add(V.add(p, V.mul(t, s * L)), V.mul(n, k * h));
      this.curve([pt(0, 0), pt(0.06, 0.7), pt(0.25, 0.85), pt(0.45, 0.95), pt(0.5, 1.6), pt(0.55, 0.95), pt(0.75, 0.85), pt(0.94, 0.7), pt(1, 0)], { color: o.color || 'muted', width: 1.4 });
      if (label) this.text(pt(0.5, 1.6), label, { anchor: n, color: o.labelColor || 'fg', offset: 6 });
    }

    // ------------------------------ mechanika ------------------------------
    // talaj/fal vonalkázással: ground(p, q, {side:'below'|'above', hatch: egység})
    ground(p, q, o = {}) {
      const d = V.norm(V.sub(q, p)); let n = V.perp(d);
      if (o.side === 'above' || o.side === 'left') n = V.mul(n, -1);
      const L = V.len(V.sub(q, p)), step = o.hatch || this.u(10), hl = o.depth || this.u(9);
      const c = o.color || 'muted';
      for (let s = step / 2; s < L; s += step) {
        const a = V.add(p, V.mul(d, s));
        this.line(a, V.add(V.sub(a, V.mul(n, hl)), V.mul(d, -hl * 0.8)), { color: c, width: 1.2 });
      }
      this.line(p, q, { color: o.lineColor || 'fg', width: o.width || 2 });
    }
    // test (téglalap) középponttal, elforgatva: box(c, w, h, {angle, label, fill})
    box(c, w, h, o = {}) {
      const ang = o.angle || 0;
      const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(p => V.add(c, V.rot(p, ang)));
      this.polygon(pts, Object.assign({ fill: o.fill || 'blue', fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.18, color: o.color || 'fg', width: 1.8 }, o, { label: null }));
      if (o.label) this.text(c, o.label, { anchor: 'c', color: o.labelColor || 'fg' });
      return pts;
    }
    ball(c, r, o = {}) {
      return this.circle(c, r, Object.assign({ fill: o.fill || 'orange', fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.35, color: o.color || 'fg', width: 1.6 }, o));
    }
    // rugó p és q között: spring(p, q, {coils: 8, amp: egység, lead: egység})
    spring(p, q, o = {}) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t);
      const coils = o.coils || 8, amp = o.amp || this.u(8), lead = o.lead != null ? o.lead : Math.min(this.u(10), L * 0.15);
      const pts = [p, V.add(p, V.mul(t, lead))];
      const m = coils * 2;
      for (let i = 1; i < m; i++) {
        const s = lead + (L - 2 * lead) * i / m;
        pts.push(V.add(V.add(p, V.mul(t, s)), V.mul(n, (i % 2 ? 1 : -1) * amp)));
      }
      pts.push(V.add(p, V.mul(t, L - lead)), q);
      this.polyline(pts, Object.assign({ width: 1.7 }, o));
    }
    // lejtő: incline(p, angleDeg, length, {angleLabel, fill, flip}) → visszaadja a csúcspontokat és az egységvektorokat
    // flip: true → tükrözött lejtő (a p-től balra emelkedik); ekkor a visszaadott b, top, dir, normal, at(s) is a tükrözött
    incline(p, ang, length, o = {}) {
      const sx = o.flip ? -1 : 1;
      const a = p, b = V.add(p, [sx * length * Math.cos(ang * DEG), 0]);
      const top = [b[0], p[1] + length * Math.sin(ang * DEG)];
      this.polygon([a, b, top], { color: 'fg', width: 1.8, fill: o.fill || 'gray', fillOpacity: 0.12 });
      if (o.angleLabel !== false) this.angle(a, b, top, { label: o.angleLabel || '\\alpha', r: this.u(34) });
      const dir = V.norm(V.sub(top, a));
      // normal: a lejtőre merőleges, kifelé (felfelé) mutató egységvektor
      return { a, b, top, dir, normal: o.flip ? V.mul(V.perp(dir), -1) : V.perp(dir), at: s => V.lerp(a, top, s) };
    }
    // csiga: pulley(c, r, {mount: felfüggesztési pont, wrap: [a0, a1] | 'top' | 'bottom' | 'left' | 'right', rope: {color, width}})
    // wrap: a kötél a kerék peremén az a0 → a1 szögek (fok) között – a kerék fölé rajzolva.
    pulley(c, r, o = {}) {
      this.circle(c, r, { color: 'fg', width: 1.8, fill: o.fill || 'fill' });
      if (!o.wrap) { this.point(c, { r: 3 }); if (o.mount) this.line(c, o.mount, { width: 1.8 }); return; }
      if (o.mount) this.line(c, o.mount, { width: 1.8 });
      {
        const W = { top: [0, 180], bottom: [180, 360], left: [90, 270], right: [-90, 90] };
        const [a0, a1] = typeof o.wrap === 'string' ? W[o.wrap] : o.wrap;
        const ro = Object.assign({ width: 1.5, color: 'fg' }, o.rope || {});
        this.arc(c, r, a0, a1, { color: ro.color, width: ro.width });
      }
      this.point(c, { r: 3 });
    }
    // csuklópont / felfüggesztés
    // side: a rögzítés (vonalkázott talp) oldala – 'above' (alapért.: mennyezetről lóg), 'below' (alulról
    // megtámasztott csukló), 'left', 'right' (falon), vagy [dx, dy] irány
    pin(p, o = {}) {
      const s = this.u(10);
      if (o.side && o.side !== 'above') {
        const d = V.norm(Array.isArray(o.side) ? o.side : { below: [0, -1], left: [-1, 0], right: [1, 0] }[o.side] || [0, 1]), n = V.perp(d);
        const k = this._ua(d, 13), w = this._ua(n, 10), base = V.add(p, V.mul(d, k));
        this.polygon([p, V.add(base, V.mul(n, -w)), V.add(base, V.mul(n, w))], { width: 1.5, fill: 'fill' });
        this.ground(V.sub(base, V.mul(n, 1.6 * w)), V.add(base, V.mul(n, 1.6 * w)), { hatch: this.u(7), depth: this.u(6) });   // vonalkázás p-től távolabb
        this.point(p, { r: 3, hollow: true });
        return;
      }
      this.polygon([p, V.add(p, [-s, s * 1.3]), V.add(p, [s, s * 1.3])], { width: 1.5, fill: 'fill' });
      this.ground(V.add(p, [-1.6 * s, s * 1.3]), V.add(p, [1.6 * s, s * 1.3]), { side: 'above', hatch: this.u(7), depth: this.u(6) });
      this.point(p, { r: 3, hollow: true });
    }
    // tömegpont/test mozgásnyommal: trail(points, {color})
    trail(pts, o = {}) { for (const p of pts) this.point(p, Object.assign({ r: 2.5, color: 'muted' }, o)); }

    // ------------------------------ áramkörök ------------------------------
    // Az alkatrész a p→q szakasz közepére kerül, a maradék vezeték.
    // o.color: az alkatrész rajzjelének színe (alapért. fg); o.wireColor: a kivezetéseké
    _component(p, q, len, draw, o) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t);
      const l = Math.min(len, L);
      const a = V.add(p, V.mul(t, (L - l) / 2)), b = V.add(p, V.mul(t, (L + l) / 2));
      this.line(p, a, { width: 1.8, color: o.wireColor }); this.line(b, q, { width: 1.8, color: o.wireColor });
      const loc = (s, k) => V.add(V.add(a, V.mul(t, s * l)), V.mul(n, k));
      draw(loc, l, t, n);
      // a felirat távolsága a vezetéktől px-ben: labelOffset vagy offset (alapért. 16; isource: 20)
      if (o.label) this.text(V.mid(p, q), o.label, { anchor: o.labelAt || n, offset: o.labelOffset != null ? o.labelOffset : o.offset != null ? o.offset : 16, color: o.labelColor, bg: o.bg });
    }
    wire(pts, o = {}) { this.polyline(pts, Object.assign({ width: 1.8 }, o)); }
    node(p, o = {}) { this.point(p, { r: 3.5, color: o.color }); }
    resistor(p, q, o = {}) {
      const w = o.w || this.u(9);
      this._component(p, q, o.len || this.u(52), loc => {
        this.polygon([loc(0, w), loc(1, w), loc(1, -w), loc(0, -w)], { width: 1.8, fill: o.fill || 'fill', color: o.color });
      }, o);
    }
    battery(p, q, o = {}) {           // hosszabb vonal = + pólus (p felőli oldal a +, ha o.flip nincs)
      this._component(p, q, this.u(14), (loc, l) => {
        const [s1, s2] = o.flip ? [1, 0] : [0, 1];
        this.line(loc(s1, this.u(16)), loc(s1, -this.u(16)), { width: 2, color: o.color });
        this.line(loc(s2, this.u(8)), loc(s2, -this.u(8)), { width: 4.2, cap: 'butt', color: o.color });
      }, o);
    }
    cell(p, q, o = {}) { return this.battery(p, q, o); }
    capacitor(p, q, o = {}) {
      this._component(p, q, this.u(12), loc => {
        this.line(loc(0, this.u(14)), loc(0, -this.u(14)), { width: 2.2, color: o.color });
        this.line(loc(1, this.u(14)), loc(1, -this.u(14)), { width: 2.2, color: o.color });
      }, o);
    }
    inductor(p, q, o = {}) {
      const loops = o.loops || 4;
      this._component(p, q, o.len || this.u(56), (loc, l, t, n) => {
        let d = '';
        for (let i = 0; i < loops; i++) {
          const s0 = i / loops, s1 = (i + 1) / loops;
          const A = this.P(loc(s0, 0)), B = this.P(loc(s1, 0));
          const r = V.len(V.sub(B, A)) / 2;
          if (!i) d += `M${fmt(A[0])} ${fmt(A[1])}`;
          d += ` A${fmt(r)} ${fmt(r)} 0 0 ${o.flip ? 0 : 1} ${fmt(B[0])} ${fmt(B[1])}`;
        }
        this.path(d, { width: 1.8, color: o.color });
      }, o);
    }
    lamp(p, q, o = {}) {
      const r = this.u(11);
      this._component(p, q, 2 * r, (loc) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: o.fill || 'fill', color: o.color });
        const k = r * 0.7071;
        this.line(V.add(c, [-k, -k]), V.add(c, [k, k]), { width: 1.5, color: o.color });
        this.line(V.add(c, [-k, k]), V.add(c, [k, -k]), { width: 1.5, color: o.color });
      }, o);
    }
    // mérőműszer: meter(p, q, 'A'|'V'|'G'|…, {r: px, needle: fok}) – needle: mutató a skálán (0 = középen, + jobbra; ±50°),
    // ekkor a betű a körön kívülre kerül, a label-lel szemközti oldalra (a kis körben nem férne el a mutatótól).
    meter(p, q, sym = 'A', o = {}) {
      const r = this.u(o.r || 12);
      this._component(p, q, 2 * r, (loc, l, t, n) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: o.fill || 'fill', color: o.color });
        if (o.needle != null) {
          this._dial(c, r, o.needle, o.color);
          if (sym) this.text(loc(0.5, -r), '\\mathrm{' + sym + '}', { anchor: V.mul(n, -1), offset: 3, size: 12, color: o.color });
        } else this.text(c, '\\mathrm{' + sym + '}', { anchor: 'c', size: 15, color: o.color });
      }, o);
    }
    // középállású skála és mutató egy r sugarú körben (a mutató tengelye a kör alsó részén)
    _dial(c, r, defl, color) {
      const pv = V.add(c, [0, -0.5 * r]);
      this.arc(pv, 1.08 * r, 40, 140, { width: 1, color: 'muted' });
      for (const a of [40, 65, 90, 115, 140]) this.line(V.add(pv, V.polar(0.95 * r, a)), V.add(pv, V.polar(1.08 * r, a)), { width: a === 90 ? 1.6 : 1, color: a === 90 ? (color || 'fg') : 'muted' });
      const dd = Math.max(-52, Math.min(52, defl));
      this.line(pv, V.add(pv, V.polar(1.02 * r, 90 - dd)), { color: 'red', width: 1.8 });
      this.point(pv, { r: 2.2, color: color });
    }
    // kapcsoló: switch(p, q, {closed}). Zárt állásban a vastagabb kar a nyitott érintkezőkörre fekszik
    // (így nem téveszthető össze egy sima vezetékkel).
    switch(p, q, o = {}) {
      this._component(p, q, this.u(34), (loc, l, t, n) => {
        if (o.closed) {
          this.line(loc(0, 0), V.add(loc(1, 0), V.add(V.mul(n, this._ua(n, 3.2)), V.mul(t, this._ua(t, 2)))), { width: 2.6, color: o.color });
          this.point(loc(1, 0), { r: 3, hollow: true, color: o.color });
          this.point(loc(0, 0), { r: 3.4, color: o.color });
        } else {
          this.point(loc(0, 0), { r: 3, color: o.color }); this.point(loc(1, 0), { r: 3, hollow: true, color: o.color });
          this.line(loc(0, 0), loc(0.92, this.u(14)), { width: 1.8, color: o.color });
        }
      }, o);
    }
    source(p, q, o = {}) {            // váltakozó feszültségforrás
      const r = this.u(13);
      this._component(p, q, 2 * r, (loc, l, t, n) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: o.fill || 'fill', color: o.color });
        const pts = [];
        for (let i = 0; i <= 24; i++) { const s = -0.6 + 1.2 * i / 24; pts.push(V.add(V.add(c, V.mul(t, s * r)), V.mul(n, 0.35 * r * Math.sin(Math.PI * s / 0.6)))); }
        this.polyline(pts, { width: 1.5, color: o.color });
      }, o);
    }

    // ideális áramgenerátor: isource(p, q, {label, labelAt, color, wireColor}) – kör, benne nyíl az áram irányában (p → q)
    isource(p, q, o = {}) {
      const r = this.u(13);
      this._component(p, q, 2 * r, (loc, l, t) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: o.fill || 'fill', color: o.color });
        this.arrow(V.sub(c, V.mul(t, 0.68 * r)), V.add(c, V.mul(t, 0.68 * r)), { width: 1.8, head: 7, color: o.color });
      }, Object.assign({ labelOffset: o.offset != null ? o.offset : 20 }, o));
    }
    // dióda: diode(p, q, {led, photo, color, fill, label}) – a háromszög csúcsa (és a katódvonal) q felé: nyitóirány p → q
    // (anód p felől). led: true → két kifelé mutató nyíl (fénykibocsátás), photo: true → két befelé mutató (fotodióda);
    // a nyilak a szakasz bal oldalán (p → q irányból nézve), side: 'right' → a jobb oldalán.
    diode(p, q, o = {}) {
      const s = this.u(10);
      this._component(p, q, 2 * s, (loc, l, t, n) => {
        const col = o.color || 'fg', a = loc(0, 0), b = loc(1, 0);
        this.polygon([V.add(a, V.mul(n, s)), V.sub(a, V.mul(n, s)), b], { width: 1.6, color: col, fill: o.fill || col, fillOpacity: o.fill === 'fill' ? 1 : 0.9 });
        this.line(V.add(b, V.mul(n, s)), V.sub(b, V.mul(n, s)), { width: 2.4, color: col, cap: 'butt' });
        if (o.led || o.photo) {
          const sd = o.side === 'right' ? -1 : 1, nn = V.mul(n, sd), dir = V.norm(V.add(V.mul(nn, 1), V.mul(t, 0.6)));
          for (const k of [-0.25, 0.45]) {
            const base = V.add(loc(0.5 + k, 0), V.mul(nn, 1.25 * s)), tip = V.add(base, V.mul(dir, 1.1 * s));
            if (o.led) this.arrow(base, tip, { width: 1.4, head: 6, color: o.arrowColor || col });
            else this.arrow(tip, base, { width: 1.4, head: 6, color: o.arrowColor || col });
          }
        }
      }, Object.assign({}, o, { labelAt: o.labelAt || ((o.led || o.photo) && o.side !== 'right' ? V.mul(V.perp(V.norm(V.sub(q, p))), -1) : null) }));
    }
    // bipoláris tranzisztor rajzjele: transistor(c, {type: 'npn' | 'pnp', r, flipX, flipY, circle, pins, label, labelAt,
    // color, fill}) – c a kör közepe, r a sugara ábra-egységben (alapért. f.u(22)). Alapállás: a bázis balra, a kollektor
    // fölfelé, az emitter lefelé vezet ki; flipX: a bázis jobbra, flipY: az emitter fölül. Az emitter nyila npn-nél
    // kifelé, pnp-nél befelé mutat. circle: false → kör nélkül; pins: true → kis B, C, E betűk a kivezetéseknél.
    // Visszaad: {B, C, E, c} – a kivezetések végpontjai a körön (ide köss vezetéket: f.wire([[x, y], T.B])).
    transistor(c, o = {}) {
      const R = o.r ? this.px(o.r) : 22, sx = o.flipX ? -1 : 1, sy = o.flipY ? -1 : 1, col = o.color || 'fg';
      const P = (u, v) => [c[0] + sx * this.u(u * R), c[1] + sy * this.uy(v * R)];
      const ve = Math.sqrt(1 - 0.45 * 0.45);
      if (o.circle !== false) this.circle(c, R, { px: true, width: 1.5, color: col, fill: o.fill || 'none' });
      const B = P(-1, 0), C = P(0.45, ve), E = P(0.45, -ve), bx = -0.32;
      this.line(B, P(bx, 0), { width: 1.6, color: col });
      this.line(P(bx, -0.55), P(bx, 0.55), { width: 3.2, color: col, cap: 'butt' });
      this.polyline([P(bx, 0.25), P(0.45, 0.62), C], { width: 1.6, color: col });
      const e0 = P(bx, -0.25), e1 = P(0.45, -0.62);
      this.polyline([e0, e1, E], { width: 1.6, color: col });
      if (o.type === 'pnp') this.arrow(e1, V.lerp(e1, e0, 0.62), { width: 1.6, head: 8, color: col });
      else this.arrow(e0, V.lerp(e0, e1, 0.85), { width: 1.6, head: 8, color: col });
      if (o.pins) {
        const pc = 'muted', ps = 12;
        // a B a bázisvezeték fölött a körön kívül, a C és az E a kivezetés mellett kifelé (nem a körvonalon)
        const h = sx > 0 ? 'w' : 'e', v = sx > 0 ? 'e' : 'w';
        this.text(B, '\\text{B}', { anchor: (o.flipY ? 's' : 'n') + h, size: ps, color: pc, offset: 4 });
        this.text(C, '\\text{C}', { anchor: (sy > 0 ? 'n' : 's') + v, size: ps, color: pc, offset: 4 });
        this.text(E, '\\text{E}', { anchor: (sy > 0 ? 's' : 'n') + v, size: ps, color: pc, offset: 4 });
      }
      if (o.label) this.text(c, o.label, { anchor: o.labelAt || (sx > 0 ? 'e' : 'w'), offset: R + (o.pins ? 18 : 6), color: o.labelColor, bg: o.bg });
      return { B, C, E, c };
    }

    // ------------------------------ elektrosztatika ------------------------------
    // töltés: charge(p, '+'|'-'|'0', {r, label, at, color, opaque, bg}). opaque (alapért. true): átlátszatlan
    // háttérkorong a színezett kitöltés alatt, hogy a mögötte futó vonalak ne látsszanak át a jelen.
    // '0' (vagy bármi más): semleges test – szürke korong jel nélkül.
    charge(p, sign = '+', o = {}) {
      const r = o.r || this.u(11);
      const c = o.color || (sign === '+' ? 'red' : sign === '-' ? 'blue' : 'gray');
      if (o.opaque !== false) this.circle(p, r, { color: 'none', fill: 'fill' });
      this.circle(p, r, { color: c, width: 1.8, fill: c, fillOpacity: 0.18 });
      const k = r * 0.55;
      if (sign === '+' || sign === '-') this.line(V.add(p, [-k, 0]), V.add(p, [k, 0]), { color: c, width: 2 });
      if (sign === '+') this.line(V.add(p, [0, -k]), V.add(p, [0, k]), { color: c, width: 2 });
      if (o.label) this.text(p, o.label, { anchor: o.at || 'ne', offset: r * this.s + 2, bg: o.bg });
    }
    // mágneses tér jele: dot = felénk, cross = tőlünk
    // {r, px, color, width, opacity} – r: a kör sugara ÁBRA-EGYSÉGBEN (alapért. f.u(7), azaz 7 px); px: true → r px-ben
    fieldMark(p, kind = 'dot', o = {}) {
      const rp = !o.r ? 7 : o.px ? o.r : this.px(o.r), st = { color: o.color || 'muted', width: o.width || 1.3, opacity: o.opacity };
      const r = this.u(rp);
      this.circle(p, rp, Object.assign({ px: true }, st));
      if (kind === 'dot') this.point(p, { r: 2.2, color: st.color, opacity: o.opacity });
      else { const kx = this.u(rp * 0.7), ky = this.uy(rp * 0.7); this.line(V.add(p, [-kx, -ky]), V.add(p, [kx, ky]), st); this.line(V.add(p, [-kx, ky]), V.add(p, [kx, -ky]), st); }
      return r;
    }
    // a rajz síkjára merőleges vezető keresztmetszete: conductor(p, 'out' | 'in' | null, {r, color, label, at, bg})
    // 'out': az áram felénk folyik (pont), 'in': tőlünk el (kereszt), null: áram nélkül. Átlátszatlan korong (a mögötte
    // futó indukcióvonal nem látszik át). A fieldMark a mező jele (kisebb, halvány); ez a vezetőé.
    conductor(p, kind = 'out', o = {}) {
      const r = o.r || this.u(11), c = o.color || 'fg';
      this.circle(p, r, { color: 'none', fill: 'fill' });
      this.circle(p, r, { color: c, width: 1.8, fill: c, fillOpacity: 0.12 });
      if (kind === 'out' || kind === 'dot') this.point(p, { r: Math.max(2.4, this.px(r) * 0.22), color: c });
      else if (kind === 'in' || kind === 'cross') { const k = r * 0.62; this.line(V.add(p, [-k, -k]), V.add(p, [k, k]), { color: c, width: 1.8 }); this.line(V.add(p, [-k, k]), V.add(p, [k, -k]), { color: c, width: 1.8 }); }
      if (o.label) this.text(p, o.label, { anchor: o.at || 'ne', offset: this.px(r) + 2, color: o.labelColor, bg: o.bg });
    }
    fieldGrid(x0, x1, y0, y1, step, kind = 'dot', o = {}) {
      for (let x = x0; x <= x1 + 1e-9; x += step) for (let y = y0; y <= y1 + 1e-9; y += step) this.fieldMark([x, y], kind, o);
    }
    // erővonal-mező mintavételezett nyilakkal: vectorField((x,y)=>[Ex,Ey], {step, scale, color, normalize})
    // x / y: a mező tartománya (alapért. az ábráé; pl. fázisportrénál a tengelyek közé)
    vectorField(fn, o = {}) {
      const st = o.step || 1, sc = o.scale || 0.4, [xa, xb] = o.x || [this.x0, this.x1], [ya, yb] = o.y || [this.y0, this.y1];
      for (let x = xa + st / 2; x < xb; x += st) for (let y = ya + st / 2; y < yb; y += st) {
        let v = fn(x, y); if (!v || !isFinite(v[0]) || !isFinite(v[1])) continue;
        const l = V.len(v); if (l < 1e-12) continue;
        if (o.normalize !== false) v = V.mul(v, 1 / l);
        const half = V.mul(v, sc * st / 2);
        this.arrow(V.sub([x, y], half), V.add([x, y], half), { color: o.color || 'muted', width: 1.2, head: 6, opacity: o.opacity });
      }
    }
    // erővonal numerikus követése (RK2): fieldLine(fn, start, {steps, h, dir:+1|-1, stop:(p)=>bool, arrow, arrowAt})
    // dir: -1 → a térrel szemben követ (a nyílhegy ekkor is a tér irányába mutat). Visszaadja a pontsort (a követés sorrendjében).
    // loop: true → zárt vonal (mágneses indukcióvonal): megáll, ha visszaér a kezdőponthoz; both: true → a kezdőponttól
    // mindkét irányba követ (ha a vonal nem zárult), a pontsor a tér irányában halad. Ilyenkor a nyílhegy az arrowAt
    // ívhossz-hányadnál ül (arrowOn), és a visszaadott pontsor zárt vonalnál a kezdőpontba tér vissza.
    fieldLine(fn, start, o = {}) {
      if (o.loop || o.both) return this._fieldLine2(fn, start, o);
      const h = o.h || 0.02, N = o.steps || 2000, dir = o.dir || 1; let p = start; const pts = [p];
      for (let i = 0; i < N; i++) {
        const v1 = V.norm(fn(p[0], p[1])); const m = V.add(p, V.mul(v1, dir * h / 2));
        const v2 = V.norm(fn(m[0], m[1])); p = V.add(p, V.mul(v2, dir * h)); pts.push(p);
        if (p[0] < this.x0 - 1 || p[0] > this.x1 + 1 || p[1] < this.y0 - 1 || p[1] > this.y1 + 1) break;
        if (o.stop && o.stop(p)) break;
      }
      this.polyline(pts, Object.assign({ color: 'blue', width: 1.5 }, o));
      // a nyílhegy a tér irányába mutat (dir: -1-nél is, amikor a követés a térrel szemben halad)
      if (o.arrow !== false && pts.length > 10) { const k = Math.floor(pts.length * (o.arrowAt || 0.4)); const [u, w] = dir < 0 ? [pts[k], pts[k - 1]] : [pts[k - 1], pts[k]]; this._head(u, w, Object.assign({ color: 'blue', head: 8 }, o)); }
      return pts;
    }
    _fieldLine2(fn, start, o) {
      const h = o.h || 0.02, N = o.steps || 2000;
      const out = (p) => p[0] < this.x0 - 1 || p[0] > this.x1 + 1 || p[1] < this.y0 - 1 || p[1] > this.y1 + 1;
      const follow = (dir, loop) => {
        let p = start, far = false; const pts = [p];
        for (let i = 0; i < N; i++) {
          const v1 = V.norm(fn(p[0], p[1])), m = V.add(p, V.mul(v1, dir * h / 2));
          const v2 = V.norm(fn(m[0], m[1])); p = V.add(p, V.mul(v2, dir * h)); pts.push(p);
          const d = V.len(V.sub(p, start));
          if (d > 10 * h) far = true;
          if (loop && far && d < 1.5 * h) { pts[pts.length - 1] = start; return { pts, closed: true }; }
          if (out(p) || (o.stop && o.stop(p))) break;
        }
        return { pts, closed: false };
      };
      const fw = follow(1, !!o.loop);
      let pts = fw.pts;
      if (!fw.closed && o.both) pts = follow(-1, false).pts.slice(1).reverse().concat(fw.pts);
      this.polyline(pts, Object.assign({ color: 'blue', width: 1.5 }, o, { arrow: null }));
      if (o.arrow !== false && pts.length > 10) this.arrowOn(pts, o.arrowAt != null ? o.arrowAt : 0.4, { color: o.color || 'blue', head: o.head || 8, opacity: o.opacity });
      return pts;
    }

    // ------------------------------ optika ------------------------------
    // vékony lencse: lens(x, h, {type:'converging'|'diverging', y0})
    lens(x, h, o = {}) {
      const y0 = o.y0 || 0, top = [x, y0 + h], bot = [x, y0 - h];
      const c = o.color || 'blue';
      if (o.shape) {               // valódi alakú lencse körívekből (bulge: a felület kidomborodása / behorpadása, egység)
        const b = o.bulge || this.u(10), N = 36;
        // körív a (x+e, ±h) végpontok között, középen (x+e+k) – k > 0: jobbra domborodik
        const side = (e, k) => {
          const pts = [];
          if (Math.abs(k) < 1e-9) { pts.push([x + e, y0 + h], [x + e, y0 - h]); return pts; }
          const R = (h * h + k * k) / (2 * Math.abs(k)), cx = x + e + k - Math.sign(k) * R;
          const am = Math.asin(Math.min(1, h / R));
          for (let i = 0; i <= N; i++) { const a = am - 2 * am * i / N; pts.push([cx + Math.sign(k) * R * Math.cos(a), y0 + R * Math.sin(a)]); }
          return pts;
        };
        const kl = o.left != null ? o.left : (o.type === 'diverging' ? b * 0.8 : -b);   // bal felület (− = balra domborodik)
        const kr = o.right != null ? o.right : (o.type === 'diverging' ? -b * 0.8 : b);
        const e = o.type === 'diverging' ? (o.edge != null ? o.edge : b) : (o.edge || 0);  // peremvastagság fele
        const L = side(-e, kl), R = side(e, kr).reverse();
        this.polygon(L.concat(R), { color: c, width: 1.5, fill: c, fillOpacity: o.fillOpacity != null ? o.fillOpacity : 0.12 });
        return;
      }
      this.line(bot, top, { color: c, width: 2.2 });
      const s = this.u(9);
      if (o.type === 'diverging') {
        this.polyline([[x - s, y0 + h + s], top, [x + s, y0 + h + s]], { color: c, width: 2.2 });
        this.polyline([[x - s, y0 - h - s], bot, [x + s, y0 - h - s]], { color: c, width: 2.2 });
      } else {
        this.polyline([[x - s, y0 + h - s], top, [x + s, y0 + h - s]], { color: c, width: 2.2 });
        this.polyline([[x - s, y0 - h + s], bot, [x + s, y0 - h + s]], { color: c, width: 2.2 });
      }
    }
    // tükör: mirror(p, q, {back: 'left'|'right'}) sík tükör vonalkázott hátoldallal
    mirror(p, q, o = {}) { this.ground(p, q, { side: o.back === 'left' ? 'above' : 'below', color: 'muted', hatch: this.u(7), depth: this.u(6), lineColor: o.color || 'blue', width: 2.4 }); }
    // gömbtükör: sphericalMirror(c, R, a0, a1) ívként
    sphericalMirror(c, R, a0, a1, o = {}) { this.arc(c, R, a0, a1, { color: o.color || 'blue', width: 2.4 }); }
    axis(y = 0, o = {}) { this.line([this.x0, y], [this.x1, y], { color: 'muted', width: 1.2, dash: '10 4 2 4' }); }
    // fénysugár töréspontokon át, nyílhegyekkel a szakaszok közepén
    ray(pts, o = {}) {
      const c = o.color || 'orange';
      this.polyline(pts, { color: c, width: o.width || 1.8, dash: o.dash, opacity: o.opacity });
      if (o.arrows !== false) for (let i = 0; i < pts.length - 1; i++) {
        const m = V.lerp(pts[i], pts[i + 1], 0.55), m0 = V.lerp(pts[i], pts[i + 1], 0.5);
        if (V.len(V.sub(pts[i + 1], pts[i])) > this.u(30)) this._head(m0, m, { color: c, head: 9, opacity: o.opacity });
      }
    }
    // tárgy/kép nyíl az optikai tengelyről
    objectArrow(x, h, o = {}) { this.arrow([x, o.y0 || 0], [x, (o.y0 || 0) + h], Object.assign({ color: 'red', width: 2.5 }, o)); }

    // ------------------------------ hullámok ------------------------------
    // wave(p, q, {lambda, amp, phase, end, arrow, color, width}) – end: 'crest' | 'trough' | 'node': a fázist úgy választja,
    // hogy a hullám q-nál hegyen / völgyön / csomóban (lefelé haladva) érjen véget (a phase-t felülírja). Nyílheggyel
    // (fotonhoz) 'crest': a hegy a lapos részen ül, nem lesz „kampó”.
    wave(p, q, o = {}) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t);
      const lam = o.lambda || L / 3, A = o.amp || this.u(10);
      const END = { crest: Math.PI / 2, trough: -Math.PI / 2, node: Math.PI };
      const ph = o.end in END ? END[o.end] - 2 * Math.PI * L / lam : (o.phase || 0);
      const pts = [];
      const N = Math.ceil(L / lam * 40);
      for (let i = 0; i <= N; i++) { const s = L * i / N; pts.push(V.add(V.add(p, V.mul(t, s)), V.mul(n, A * Math.sin(2 * Math.PI * s / lam + ph)))); }
      this.polyline(pts, Object.assign({ color: 'blue', width: 2 }, o));
      // nyílhegy a hullám tényleges végén, a terjedés irányában
      if (o.arrow) { const e = pts[pts.length - 1]; this._head(V.sub(e, V.mul(t, L * 0.01)), e, Object.assign({ color: 'blue' }, o)); }
    }

    // ------------------------------ mágnesség, mérőeszközök ------------------------------
    // rúdmágnes: magnet(p, q, {w, labels, letters, size, fillOpacity, width}) – p a déli (D), q az északi (É) vég.
    // Az északi fél piros, a déli kék. w: vastagság (egység, alapért. a hossz ¼-e). Visszaad: {s, n, mid}
    magnet(p, q, o = {}) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t), w = o.w || L * 0.25;
      const m = V.mid(p, q), P = (sx, k) => V.add(m, V.add(V.mul(t, sx), V.mul(n, k)));
      const op = o.fillOpacity != null ? o.fillOpacity : 0.45, lw = o.width || 1.6;
      this.polygon([P(-L / 2, -w / 2), P(0, -w / 2), P(0, w / 2), P(-L / 2, w / 2)], { fill: o.south || 'blue', fillOpacity: op, width: lw });
      this.polygon([P(0, -w / 2), P(L / 2, -w / 2), P(L / 2, w / 2), P(0, w / 2)], { fill: o.north || 'red', fillOpacity: op, width: lw });
      if (o.labels !== false) {
        const [ls, ln] = o.letters || ['D', 'É'];
        this.text(P(-L / 4, 0), '\\text{' + ls + '}', { size: o.size || 15 });
        this.text(P(L / 4, 0), '\\text{' + ln + '}', { size: o.size || 15 });
      }
      return { s: p, n: q, mid: m };
    }
    // iránytű: compass(c, szög, {r}) – szög: a tű északi (piros) végének iránya fokban; r egységben (alapért. 16 px)
    compass(c, ang, o = {}) {
      const r = o.r || this.u(16);
      this.circle(c, r, { fill: o.fill || 'fill', width: 1.4, color: o.color });
      const d = V.polar(r * 0.82, ang), n = V.polar(r * 0.17, ang + 90);
      this.polygon([V.add(c, d), V.add(c, n), V.sub(c, n)], { fill: 'red', color: 'red', width: 1, fillOpacity: 0.9 });
      this.polygon([V.sub(c, d), V.add(c, n), V.sub(c, n)], { fill: 'blue', color: 'blue', width: 1, fillOpacity: 0.9 });
      this.point(c, { r: 2 });
    }
    // tekercs térhatású csavarvonalként az a→b tengely mentén: solenoid(a, b, {r, turns, part, e, color, width})
    // r: sugár (egység), turns: menetszám, e: a menetek „ellipszisének” fél-szélessége a tengely mentén,
    // part: 'both' (alapért.) | 'back' (a takart hátsó félmenetek halványan) | 'front' – vasmaghoz: back, mag, front.
    // A huzal az a − r·n pontban kezdődik és a b − r·n pontban végződik (n a tengelyre merőleges, balra):
    // visszaad {start, end}.
    solenoid(a, b, o = {}) {
      const t = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a)), nr = V.perp(t);
      const R = o.r || this.u(20), N = o.turns || 6, part = o.part || 'both';
      const e = o.e != null ? o.e : Math.min(R * 0.35, 0.6 * L / N);
      const c = o.color || 'brown', w = o.width || 2.2;
      const draw = which => {
        for (let i = 0; i < N; i++) {
          const s0 = i / N, sm = (i + 0.5) / N, s1 = (i + 1) / N, pts = [];
          for (let k = 0; k <= 18; k++) {
            const ph = (which === 'front' ? -90 + 10 * k : 90 + 10 * k) * DEG;
            const sv = which === 'front' ? s0 + (sm - s0) * (1 + Math.sin(ph)) / 2 : sm + (s1 - sm) * (1 - Math.sin(ph)) / 2;
            pts.push(V.add(a, V.add(V.mul(t, L * sv + e * Math.cos(ph)), V.mul(nr, R * Math.sin(ph)))));
          }
          this.polyline(pts, which === 'front' ? { color: c, width: w } : { color: c, width: w * 0.8, opacity: o.backOpacity != null ? o.backOpacity : 0.4 });
        }
      };
      if (part !== 'front') draw('back');
      if (part !== 'back') draw('front');
      return { start: V.sub(a, V.mul(nr, R)), end: V.sub(b, V.mul(nr, R)) };
    }
    coil(a, b, o = {}) { return this.solenoid(a, b, o); }
    // középállású érzékeny árammérő (galvanométer): galvanometer(c, r, kitérés fokban (+ jobbra), {sym})
    galvanometer(c, r, defl = 0, o = {}) {
      const pv = V.add(c, [0, -0.4 * r]);
      this.circle(c, r, { width: 1.8, fill: o.fill || 'fill', color: o.color });
      this.arc(pv, 1.12 * r, 38, 142, { width: 1.2, color: 'muted' });
      for (const a of [40, 65, 90, 115, 140]) {
        const k = a === 90 ? 0.9 : 0.98;
        this.line(V.add(pv, V.polar(k * r, a)), V.add(pv, V.polar(1.12 * r, a)), { width: a === 90 ? 1.8 : 1.2, color: a === 90 ? 'fg' : 'muted' });
      }
      const dd = Math.max(-52, Math.min(52, defl));
      this.line(pv, V.add(pv, V.polar(1.08 * r, 90 - dd)), { color: 'red', width: 2.2 });
      this.point(pv, { r: 3.5 });
      if (o.sym) this.text(V.add(c, [0, -0.74 * r]), '\\mathrm{' + o.sym + '}', { size: 12 });
    }
    // kétkarú (serpenyős) mérleg: balance(c, {tilt, L, hang, panW, stand, base}) – c a forgáspont, L a fél karhossz,
    // base: az asztal y-koordinátája (ide ér le az állvány talpa; alapért. közvetlenül a serpenyők alatt),
    // tilt fokban (+: a bal oldal lejjebb). Visszaad: {left, right} a serpenyők közepe (a tárgyak ide tehetők), {pivot, ends}.
    balance(c, o = {}) {
      const L = o.L || 3, tilt = o.tilt || 0, h = o.hang != null ? o.hang : 0.55 * L, pw = o.panW || 0.62 * L;
      const E1 = V.add(c, V.rot([-L, 0], tilt)), E2 = V.add(c, V.rot([L, 0], tilt));
      if (o.stand !== false) {
        const yb = o.base != null ? o.base + 0.08 * L : c[1] - h - 0.32 * L;
        this.rect([c[0] - 0.05 * L, yb], 0.1 * L, c[1] - yb, { fill: 'gray', fillOpacity: 0.4, width: 1.3 });
        this.rect([c[0] - 0.4 * L, yb - 0.08 * L], 0.8 * L, 0.08 * L, { fill: 'gray', fillOpacity: 0.55, width: 1.3 });
      }
      // mutató és skála
      for (let k = -3; k <= 3; k++) this.line(V.add(c, V.polar(0.5 * L, 90 + 7 * k)), V.add(c, V.polar(k === 0 ? 0.62 * L : 0.57 * L, 90 + 7 * k)), { width: k === 0 ? 1.8 : 1, color: k === 0 ? 'green' : 'muted' });
      this.line(c, V.add(c, V.rot([0, 0.54 * L], tilt)), { width: 2, color: 'red' });
      this.line(E1, E2, { width: 3.4, color: o.color });
      const pan = E => {
        const x = E[0], y = E[1] - h;
        this.line(E, [x - pw / 2, y], { width: 1.1 }); this.line(E, [x + pw / 2, y], { width: 1.1 });
        const dd = 0.07 * L;
        this.polygon([[x - pw / 2, y], [x + pw / 2, y], [x + pw / 2 - dd, y - dd], [x - pw / 2 + dd, y - dd]], { fill: 'gray', fillOpacity: 0.4, width: 1.4 });
        this.point(E, { r: 2.5 });
        return [x, y];
      };
      const left = pan(E1), right = pan(E2);
      this.point(c, { r: 4 });
      return { left, right, pivot: c, ends: [E1, E2] };
    }
    // földelés jele: earth(p, {dir: [dx,dy] (alapért. lefelé), size: px})
    earth(p, o = {}) {
      const d = V.norm(o.dir || [0, -1]), n = V.perp(d), sz = o.size || 14;
      const lead = this._ua(d, sz * 0.7), w = this._ua(n, sz), gap = this._ua(d, sz * 0.3);
      const c0 = V.add(p, V.mul(d, lead));
      this.line(p, c0, { width: 1.8, color: o.color });
      [1, 0.62, 0.26].forEach((k, i) => {
        const m = V.add(c0, V.mul(d, gap * i));
        this.line(V.add(m, V.mul(n, w * k)), V.sub(m, V.mul(n, w * k)), { width: 1.8, color: o.color, cap: 'butt' });
      });
    }
    // biztosíték: fuse(p, q, {blown, label}) – téglalap a rajta végigfutó huzallal; blown: kiolvadt (piros, megszakadt)
    fuse(p, q, o = {}) {
      const len = o.len || this.u(40), w = o.w || this.u(8);
      this._component(p, q, len, (loc, l) => {
        const cc = o.blown ? 'red' : o.color;
        this.polygon([loc(0, w), loc(1, w), loc(1, -w), loc(0, -w)], o.blown ? { color: 'red', width: 2, fill: 'red', fillOpacity: 0.15 } : { width: 1.8, fill: 'fill', color: cc });
        if (!o.blown) this.line(loc(0, 0), loc(1, 0), { width: 1.6, color: cc });
        else { this.line(loc(0, 0), loc(0.38, 0), { width: 1.6, color: 'red' }); this.line(loc(0.62, 0), loc(1, 0), { width: 1.6, color: 'red' }); }
      }, o);
    }
    // ferde (kavalier) vetületű téglatest: cube3d(p, méret | [w, h, d], {k, angle, fill, fillOpacity, hidden, color, width})
    // p: az elülső lap bal alsó sarka; a mélység k-szoros rövidítéssel, angle irányban (alapért. 0,5 és 45°).
    // hidden: a takart élek szaggatva (alapért. true; false: nincsenek). Visszaad: {P(x,y,z), front, top, side}
    cube3d(p, size, o = {}) {
      const [w, h, d] = Array.isArray(size) ? size : [size, size, size];
      const k = o.k != null ? o.k : 0.5, ang = o.angle != null ? o.angle : 45;
      const D = V.polar(k, ang), P = (x, y, z) => [p[0] + x + D[0] * z, p[1] + y + D[1] * z];
      const fc = o.fill || 'blue', op = o.fillOpacity != null ? o.fillOpacity : 0.18, st = { color: o.color || 'fg', width: o.width || 1.6 };
      if (o.hidden !== false) {
        const hs = Object.assign({}, st, { width: 1.1, dash: '4 3', color: o.color || 'muted' });
        this.line(P(0, 0, d), P(w, 0, d), hs); this.line(P(0, 0, d), P(0, h, d), hs); this.line(P(0, 0, 0), P(0, 0, d), hs);
      }
      const front = [P(0, 0, 0), P(w, 0, 0), P(w, h, 0), P(0, h, 0)];
      const top = [P(0, h, 0), P(w, h, 0), P(w, h, d), P(0, h, d)];
      const side = [P(w, 0, 0), P(w, 0, d), P(w, h, d), P(w, h, 0)];
      this.polygon(side, Object.assign({ fill: fc, fillOpacity: op * 1.6 }, st));
      this.polygon(top, Object.assign({ fill: fc, fillOpacity: op * 0.6 }, st));
      this.polygon(front, Object.assign({ fill: fc, fillOpacity: op }, st));
      if (o.label) this.text(V.mid(front[0], front[2]), o.label, { color: o.labelColor });
      return { P, front, top, side };
    }
    // mérőhenger: cylinder(p, {w, h, max, step, major, level, unit, liquid, k, labels}) – p a talp alsó közepe.
    // w: belső szélesség, h: a cső magassága (egység); a skála 0..max (step: osztás, major: számozott osztás);
    // level: a folyadék szintje skálaértékben (null: üres). Visszaad: {y(v), left, right, bottom, top}
    cylinder(p, o = {}) {
      const w = o.w || 1.4, h = o.h || 6, max = o.max || 100, step = o.step || max / 10, major = o.major || 2 * step;
      const foot = 0.18 * w, x0 = p[0] - w / 2, x1 = p[0] + w / 2, yb = p[1] + foot + 0.12 * w, top = p[1] + foot + h;
      const k = o.k || 0.85 * (top - yb) / max, y = v => yb + v * k;
      this.rect([p[0] - 0.85 * w, p[1]], 1.7 * w, foot, { fill: 'gray', fillOpacity: 0.4, width: 1.3 });
      this.rect([x0, p[1] + foot], w, yb - p[1] - foot, { fill: 'gray', fillOpacity: 0.3, color: 'none' });
      if (o.level != null && o.level > 0) {
        const yl = y(o.level), dip = Math.min(this.uy(4), 0.25 * (yl - yb));
        const surf = []; for (let i = 0; i <= 12; i++) { const u = i / 12; surf.push([x0 + w * u, yl - dip * (1 - Math.pow(2 * u - 1, 2))]); }
        this.polygon([[x0, yb], [x1, yb], ...surf.slice().reverse()], { fill: o.liquid || 'blue', fillOpacity: 0.3, color: 'none' });
        this.polyline(surf, { color: o.liquid || 'blue', width: 1.6 });
      }
      for (let v = step; v <= max + 1e-9; v += step) {
        const vv = Math.round(v / step) * step, yy = y(vv), big = Math.abs(vv / major - Math.round(vv / major)) < 1e-6;
        this.line([x1 - this.u(big ? 10 : 6), yy], [x1, yy], { width: 1.1 });
        if (big && o.labels !== false) this.text([x1, yy], hu(vv), { anchor: 'e', size: 12, offset: 5 });
      }
      this.polyline([[x0 - this.u(3), top + this.uy(2)], [x0, top], [x0, p[1] + foot], [x1, p[1] + foot], [x1, top]], { width: 2 });
      if (o.unit) this.text([x1, top], o.unit, { anchor: 'e', size: 12, offset: 5 });
      return { y, left: x0, right: x1, bottom: yb, top };
    }
    // megvilágított égitest: litDisk(c, r, {sunDir:[dx,dy]} | {phase: 0..1}, {light, dark, lightOpacity, darkOpacity, color})
    // sunDir: felülnézet – a Nap felőli fél világos. phase: holdfázis a Földről nézve (0 újhold, 0,25 első negyed –
    // jobb fele világos, 0,5 telihold, 0,75 utolsó negyed).
    litDisk(c, r, o = {}) {
      this.circle(c, r, { fill: o.dark || 'gray', fillOpacity: o.darkOpacity != null ? o.darkOpacity : 0.55, color: 'none' });
      const pts = [];
      if (o.sunDir) {
        const a = V.angle(o.sunDir);
        for (let i = 0; i <= 36; i++) pts.push(V.add(c, V.polar(r, a - 90 + 5 * i)));
      } else {
        const ph = (((o.phase || 0) % 1) + 1) % 1, al = 360 * ph;
        const e = (al <= 180 ? al : 360 - al) * DEG, side = al <= 180 ? 1 : -1;
        for (let i = 0; i <= 40; i++) { const t = (-90 + 180 * i / 40) * DEG; pts.push([c[0] + side * r * Math.cos(t), c[1] + r * Math.sin(t)]); }
        for (let i = 0; i <= 40; i++) { const t = (90 - 180 * i / 40) * DEG; pts.push([c[0] + side * r * Math.cos(e) * Math.cos(t), c[1] + r * Math.sin(t)]); }
      }
      this.polygon(pts, { fill: o.light || 'yellow', fillOpacity: o.lightOpacity != null ? o.lightOpacity : 0.9, color: 'none' });
      this.circle(c, r, { color: o.color || 'fg', width: o.width || 1.3 });
    }

    // rétegek / csoportok: group(fn, {opacity, rotate, about, clip})
    // clip: csak az alakzaton belül rajzol – pontsor (sokszög), {circle: [c, r]}, {rect: [p, w, h]} vagy {path: 'SVG d'}.
    // A feliratok (HTML) nem vágódnak.
    group(fn, o = {}) {
      const g = el('g', { style: o.opacity != null ? `opacity:${o.opacity}` : null, transform: o.rotate ? `rotate(${-o.rotate} ${fmt(this.X(o.about[0]))} ${fmt(this.Y(o.about[1]))})` : null }, this.layer);
      if (o.clip) g.setAttribute('clip-path', `url(#${this._clipPath(o.clip)})`);
      const prev = this.layer; this.layer = g; fn(this); this.layer = prev; return g;
    }
    clip(shape, fn) { return this.group(fn, { clip: shape }); }
    _clipPath(shape) {
      const id = this._uid('clip');
      const cp = el('clipPath', { id }, this.defs);
      if (Array.isArray(shape)) el('path', { d: this._pathD(shape, true) }, cp);
      else if (shape.circle) { const [c, r] = shape.circle; el('ellipse', { cx: fmt(this.X(c[0])), cy: fmt(this.Y(c[1])), rx: fmt(r * this.s), ry: fmt(r * this.sy) }, cp); }
      else if (shape.rect) { const [p, w, h] = shape.rect; el('path', { d: this._pathD([p, [p[0] + w, p[1]], [p[0] + w, p[1] + h], [p[0], p[1] + h]], true) }, cp); }
      else if (shape.path) el('path', { d: shape.path }, cp);
      return id;
    }
    // szabad SVG elem (haladóknak): raw('circle', {cx, cy, r} px-ben)
    raw(tag, attrs) { return el(tag, attrs, this.layer); }

    // ------------------------------ térbeli (3D) rajz ------------------------------
    // view3({yaw, pitch, origin, scale}): forgatható merőleges (ortografikus) vetítés a rajz síkjára.
    // yaw: a néző vízszintes iránya az x tengelytől (fok, alapért. 35), pitch: a néző magassági szöge (fok, alapért. 22).
    // A z tengely a rajzon függőleges; a vetítés nem tükröz (a jobbsodrású rendszer jobbsodrásúnak látszik).
    // origin: a térbeli origó helye a rajzon (ábra-egységben, alapért. [0, 0]); scale: 1 térbeli egység hány ábra-egység.
    // Visszaad egy v objektumot: v.P([x,y,z]) → [x,y] (rajzpont), v.eye (a néző felé mutató egységvektor), v.depth(p),
    // v.visible(n) (a kifelé mutató n normálisú lap a néző felé néz-e), és rajzolók térbeli pontokkal:
    // v.line / v.arrow / v.vector / v.point / v.text / v.polyline / v.polygon (a 2D megfelelők opcióival),
    // v.axes(L | [Lx,Ly,Lz], {names, neg, color, size, width, ticks}), v.arc(c, u, w, r, a0, a1, {arrow, …}),
    // v.circle(c, n, r, o) (n normálisú körvonal), v.solid(csúcsok, lapok, {fill, fillOpacity, color, width, hidden}).
    view3(o = {}) {
      const f = this, R = DEG, k = o.scale || 1, O2 = o.origin || [0, 0];
      const yaw = o.yaw != null ? o.yaw : 35, pitch = o.pitch != null ? o.pitch : 22;
      const c = Math.cos(yaw * R), s = Math.sin(yaw * R), ce = Math.cos(pitch * R), se = Math.sin(pitch * R);
      const P = v => [O2[0] + k * (-v[0] * s + v[1] * c), O2[1] + k * (-(v[0] * c + v[1] * s) * se + v[2] * ce)];
      const eye = [c * ce, s * ce, se];
      const v3 = {
        P, eye, yaw, pitch,
        depth: p => V3.dot(p, eye),
        visible: n => V3.dot(n, eye) > 0,
        line: (a, b, oo) => f.line(P(a), P(b), oo),
        arrow: (a, b, oo) => f.arrow(P(a), P(b), oo),
        vector: (a, d, oo) => f.arrow(P(a), P(V3.add(a, d)), oo),
        point: (a, oo) => f.point(P(a), oo),
        text: (a, tex, oo) => f.text(P(a), tex, oo),
        polyline: (pts, oo) => f.polyline(pts.map(P), oo),
        polygon: (pts, oo) => f.polygon(pts.map(P), oo),
        // a három tengely: a pozitív fél nyíl, a felirat a nyílhegyen túl (a vetített irányban);
        // neg > 0: a negatív fél halványan, szaggatva (ennyi egység hosszan); ticks: egységnyi beosztás (true vagy lépés)
        axes(L = 4, ao = {}) {
          const Ls = Array.isArray(L) ? L : [L, L, L], names = ao.names || ['x', 'y', 'z'], col0 = ao.color || 'muted';
          const o0 = P([0, 0, 0]);
          for (let i = 0; i < 3; i++) {
            const e = [0, 0, 0]; e[i] = 1;
            if (ao.neg) f.line(o0, P(V3.mul(e, -ao.neg)), { color: 'muted', width: 1, dash: '3 4' });
            const tip = P(V3.mul(e, Ls[i]));
            f.arrow(o0, tip, { color: col0, width: ao.width || 1.3, head: 9 });
            if (ao.ticks) {
              const st = ao.ticks === true ? 1 : ao.ticks, d = V3.mul(i === 2 ? [0, 1, 0] : i === 1 ? [0, 0, 1] : [0, 1, 0], 0.13);
              for (let t = st; t < Ls[i] - 0.3 * st; t += st) { const q = V3.mul(e, t); f.line(P(V3.add(q, d)), P(V3.sub(q, d)), { color: 'muted', width: 1.2 }); }
              if (ao.neg) for (let t = -st; t >= -ao.neg + 1e-9; t -= st) { const q = V3.mul(e, t); f.line(P(V3.add(q, d)), P(V3.sub(q, d)), { color: 'muted', width: 1.2 }); }
            }
            const dv = V.sub(tip, o0);
            if (names[i]) f.text(tip, names[i], { anchor: V.len(dv) > 1e-9 ? V.norm([dv[0] * f.s, dv[1] * f.sy]) : 'ne', color: ao.labelColor || col0, size: ao.size || 16, bg: ao.bg });
          }
        },
        // körív a térben: c középpont, u és w egymásra merőleges egységvektorok (az ív síkja), r sugár, a0 → a1 fokban
        // (u-tól w felé); arrow: nyílhegy a végén. Visszaadja a vetített pontsort.
        arc(cc, u, w, r, a0, a1, oo = {}) {
          const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 4)), pts = [];
          for (let i = 0; i <= n; i++) { const t = (a0 + (a1 - a0) * i / n) * R; pts.push(P(V3.add(cc, V3.add(V3.mul(u, r * Math.cos(t)), V3.mul(w, r * Math.sin(t)))))); }
          f.polyline(pts, Object.assign({ color: 'fg', width: 1.6 }, oo, { arrow: null, label: null }));
          if (oo.arrow) f.arrow(pts[n - 1], pts[n], { color: oo.color || 'fg', width: oo.width || 1.6, head: oo.head || 9, opacity: oo.opacity });
          return pts;
        },
        // n normálisú, r sugarú kör a térben (ellipszisnek látszik)
        circle(cc, n, r, oo = {}) {
          const nn = V3.norm(n), a = Math.abs(nn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
          const u = V3.norm(V3.cross(nn, a)), w = V3.cross(nn, u);
          const pts = []; for (let i = 0; i <= 72; i++) { const t = i * 5 * R; pts.push(P(V3.add(cc, V3.add(V3.mul(u, r * Math.cos(t)), V3.mul(w, r * Math.sin(t)))))); }
          return f.polygon(pts, oo);
        },
        // konvex test: csúcsok (térbeli pontok) és lapok (csúcsindexek körbe). A néző felé néző lapok kitöltve,
        // a takart élek szaggatva (hidden: false → elhagyva). Visszaad: {visible: [lapok láthatósága], P: vetített csúcsok}.
        solid(Vx, faces, so = {}) {
          const ctr = V3.mul(Vx.reduce((a, b) => V3.add(a, b), [0, 0, 0]), 1 / Vx.length);
          const vis = faces.map(fc => {
            const q0 = Vx[fc[0]], nn = V3.cross(V3.sub(Vx[fc[1]], q0), V3.sub(Vx[fc[fc.length - 1]], q0));
            const fm = V3.mul(fc.reduce((a, i) => V3.add(a, Vx[i]), [0, 0, 0]), 1 / fc.length);
            return V3.dot(V3.dot(nn, V3.sub(fm, ctr)) > 0 ? nn : V3.mul(nn, -1), eye) > 1e-9;
          });
          const Pv = Vx.map(P), edges = new Map();
          faces.forEach((fc, j) => fc.forEach((a, i) => {
            const b = fc[(i + 1) % fc.length], key = a < b ? a + ',' + b : b + ',' + a;
            edges.set(key, (edges.get(key) || false) || vis[j]);
          }));
          const st = { color: so.color || 'fg', width: so.width || 1.5 };
          if (so.hidden !== false) for (const [key, shown] of edges) if (!shown) { const [a, b] = key.split(',').map(Number); f.line(Pv[a], Pv[b], { color: so.hiddenColor || 'muted', width: 1, dash: '4 3' }); }
          if (so.fill) faces.forEach((fc, j) => { if (vis[j]) f.polygon(fc.map(i => Pv[i]), { fill: so.fill, fillOpacity: so.fillOpacity != null ? so.fillOpacity : 0.15, color: 'none' }); });
          for (const [key, shown] of edges) if (shown) { const [a, b] = key.split(',').map(Number); f.line(Pv[a], Pv[b], st); }
          return { visible: vis, P: Pv };
        },
      };
      return v3;
    }
  }

  // =====================================================================
  let choiceSeq = 0;               // a rádiógomb-csoportok egyedi name-je
  // a lejátszás gomb feliratai (a gasfig.js is ezeket használja: Fig.PLAY …; a check.mjs a Szünet feliratot keresi)
  const PLAY = '▶ Lejátszás', PAUSE = '❚❚ Szünet', REPLAY = '↻ Újra lejátszás';
  const queue = [];
  let ready = document.readyState !== 'loading';
  function whenReady(fn) { if (ready) fn(); else queue.push(fn); }
  document.addEventListener('DOMContentLoaded', () => { ready = true; while (queue.length) queue.shift()(); });

  // közös paraméterek: Fig.make(sel, {params, share: 'kulcs'}, …) – az azonos kulcsú ábrák egy állapoton osztoznak;
  // csúszkák csak az első params-ot adó ábránál vannak, bármelyik mozgatása mindegyiket újrarajzolja.
  const groups = {};
  function build(host, opts, draw) {
    const canvas = document.createElement('div');
    canvas.className = 'fig-canvas';
    if (opts.share) canvas.dataset.share = opts.share;     // a core.js ez alapján adja a társábrának is a has-params keretet
    const cap = host.querySelector('figcaption');
    host.insertBefore(canvas, cap || null);
    let params = opts.params || null;
    let grp = opts.share ? groups[opts.share] : null;
    // ctl: a csoportnak már van csúszkás ábrája; waiting: a params nélküli társábrák, amelyek a csúszkás ábrára várnak
    // clocks: az időparaméterek (animate + clock: true) visszatekerői – más paraméter változásakor t = min
    if (!grp) grp = { state: {}, renders: [], syncs: [], clocks: [], ctl: false, waiting: null };
    if (opts.share) groups[opts.share] = grp;
    const state = grp.state;
    // a csúszkák az első olyan ábránál vannak, amely params-ot ad (nem feltétlenül a csoport első ábrájánál);
    // a későbbi ábrák params-a csak a még nem ismert kulcsok kezdőértékét adja
    const first = !grp.ctl;
    // a kezdőérték a csúszka rácsára (min + k·step) igazítva – a böngésző a csúszkát úgyis odaigazítja, így az ábra,
    // a kijelző és a csúszka (és a share-társábrák) ugyanazt az értéket mutatják. choices: index 0..n−1.
    const isChoice = p => Array.isArray(p.choices);
    // choices: az első választás értéke p.first (alapból 0), a többié egyesével nő – így egy 1-től számozott
    // csúszka (min: 1, step: 1) a rajzoló kód módosítása nélkül választóvá alakítható
    const ch0 = p => +p.first || 0;
    const snapV = (p, v) => {
      if (isChoice(p)) return ch0(p) + Math.max(0, Math.min(p.choices.length - 1, Math.round((+v || 0) - ch0(p))));
      const pr = document.createElement('input'); pr.type = 'range';
      pr.min = p.min; pr.max = p.max; pr.step = p.step || (p.max - p.min) / 100; pr.value = v;
      return parseFloat(pr.value);
    };
    if (params) for (const k in params) if (!(k in state)) {
      const p = params[k], v0 = p.value != null ? p.value : isChoice(p) ? ch0(p) : p.min, v = snapV(p, v0);
      state[k] = Math.abs(v - v0) < 1e-9 * Math.max(1, Math.abs(v0)) ? v0 : v;
    }
    if (!first) params = null;              // a csúszkák az első csúszkás ábránál vannak
    if (params && opts.share) grp.ctl = true;
    let cur = null;
    const render = () => {
      canvas.textContent = '';
      const f = cur = new Figure(canvas, opts);
      try { draw(f, Object.assign({}, state)); }
      catch (e) {
        console.error('[fig] ' + (host.id || '') + ': ', e);
        const pre = document.createElement('div'); pre.className = 'fig-error'; pre.textContent = 'Ábrahiba: ' + e.message; canvas.appendChild(pre);
      }
      f._flushLabels();
    };
    grp.renders.push(render);
    const renderAll = () => grp.renders.forEach(r => r());
    const syncAll = () => grp.syncs.forEach(s => s());
    // a k paraméter változott: minden más óra (clock) vissza az elejére (a lejátszás folytatódik, ha ment)
    const rewind = k => grp.clocks.forEach(c => { if (c.k !== k) c.rewind(); });
    // share-társábra a csúszkás ábra ELŐTT: az első rajzolás megvárja, hogy a csúszkás ábra beállítsa a kezdőértékeket
    // (különben a paraméterek undefined-ok lennének); ha a csoportban nincs csúszkás ábra, a Fig.make-hívások után rajzol
    if (opts.share && !grp.ctl && !params) {
      if (!grp.waiting) {
        grp.waiting = [];
        Promise.resolve().then(() => { const w = grp.waiting || []; grp.waiting = null; w.forEach(r => r()); });
      }
      grp.waiting.push(render);
    } else {
      render();
      if (params && grp.waiting) { const w = grp.waiting; grp.waiting = null; w.forEach(r => r()); }
    }
    const buttons = opts.buttons || [];
    if (params || buttons.length) {
      const ctr = document.createElement('div'); ctr.className = 'fig-controls';
      // a mértékegység elé nem kerül szóköz: 60°, 45%, 30′ (a magyar helyesírás szerint)
      const TIGHT = { '°': '^\\circ', '%': '\\%', '‰': '‰', '′': '\\prime', '″': '\\prime\\prime' };
      if (params) for (const k in params) {
        const p = params[k];
        // választó (choices: ['a', 'b', …]): rádiógombok; az érték first + a választás indexe. Egy rejtett csúszka
        // tartja az állapotot, így a check.mjs a többi paraméterhez hasonlóan minden állását végigjárja (data-states is).
        if (isChoice(p)) {
          const box = document.createElement('div'); box.className = 'fig-choice'; box.setAttribute('role', 'radiogroup');
          if (p.label) { const name = document.createElement('span'); name.className = 'name'; renderTex(name, p.label); box.appendChild(name); }
          box.setAttribute('aria-label', p.text || k);
          const inp = document.createElement('input'); inp.type = 'range'; inp.hidden = true; inp.tabIndex = -1;
          inp.min = ch0(p); inp.max = ch0(p) + p.choices.length - 1; inp.step = 1; inp.value = state[k];
          inp.setAttribute('aria-label', p.text || k); inp.setAttribute('aria-hidden', 'true');
          const gname = 'fc' + (++choiceSeq);
          const bs = p.choices.map((c, i) => {
            const lab = document.createElement('label'); lab.className = 'fig-radio';
            const r = document.createElement('input'); r.type = 'radio'; r.name = gname; r.value = String(ch0(p) + i);
            const t = document.createElement('span');
            if (p.tex) renderTex(t, c); else t.textContent = c;     // tex: true → a feliratok KaTeX-szel
            r.addEventListener('change', () => { const v = ch0(p) + i; if (!r.checked || state[k] === v) return; state[k] = v; rewind(k); syncAll(); renderAll(); });
            lab.append(r, t); box.appendChild(lab); return r;
          });
          const mark = () => bs.forEach((r, i) => { const on = state[k] === ch0(p) + i; r.checked = on; r.parentElement.classList.toggle('on', on); });
          grp.syncs.push(() => { if (+inp.value !== state[k]) inp.value = state[k]; mark(); });
          inp.addEventListener('input', () => { const v = snapV(p, parseFloat(inp.value)), ch = v !== state[k]; state[k] = v; if (ch) rewind(k); syncAll(); renderAll(); });
          mark(); box.appendChild(inp); ctr.appendChild(box);
          continue;
        }
        const lab = document.createElement('label');
        const name = document.createElement('span'); name.className = 'name'; renderTex(name, p.label || k);
        const inp = document.createElement('input'); inp.type = 'range';
        inp.min = p.min; inp.max = p.max; inp.step = p.step || (p.max - p.min) / 100; inp.value = state[k];
        inp.setAttribute('aria-label', p.text || k);
        const val = document.createElement('span'); val.className = 'val';
        // tex: true → a kijelző TeX (a format TeX-et ad; alapból Fig.hu), a mértékegység álló betűvel
        // format nélkül a lépésköz tizedesjegyeire kerekít (legfeljebb 3), így lejátszás közben sem lesz 40,437 s
        const dec = !p.step || /e/i.test(String(p.step)) ? 3 : Math.min(3, (String(p.step).split('.')[1] || '').length), sc = 10 ** dec;
        const showVal = () => {
          const v = state[k], f = p.format ? p.format(v, Object.assign({}, state)) : null, u = p.unit;
          if (p.tex) renderTex(val, (f != null ? f : hu(Math.round(v * sc) / sc)) + (u ? (u in TIGHT ? TIGHT[u] : '\\,\\mathrm{' + u + '}') : ''));
          else val.textContent = (f != null ? f : String(Math.round(v * sc) / sc).replace('.', ',').replace('-', '\u2212')) + (u ? (u in TIGHT ? '' : ' ') + u : '');
        };
        let clockSlider = null;                    // clock: a csúszka kézi húzása után a gomb felirata
        grp.syncs.push(() => { if (+inp.value !== state[k]) inp.value = state[k]; showVal(); });
        inp.addEventListener('input', () => { const v = parseFloat(inp.value), ch = v !== state[k]; state[k] = v; if (ch) rewind(k); if (clockSlider) clockSlider(); syncAll(); renderAll(); });
        showVal();
        lab.append(name, inp, val); ctr.appendChild(lab);
        if (p.animate) {
          // a végén mindig megáll (nem kezdi újra magától), a gomb ekkor ↻ Újra lejátszás; clock: true – a paraméter az
          // ábra ideje (gázszimulációk): más paraméter (választó, csúszka) változásakor min-re áll, és ha ment, onnan megy tovább
          const clock = !!p.clock;
          const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = PLAY;
          let raf = null, last = 0;
          const speed = p.speed || (p.max - p.min) / 6;   // egység / másodperc
          const label = () => { btn.textContent = raf ? PAUSE : state[k] >= p.max ? REPLAY : PLAY; };
          const tick = ts => {
            if (!last) last = ts;
            const dt = (ts - last) / 1000; last = ts;
            let v = state[k] + speed * dt;
            if (v > p.max) v = p.max;
            state[k] = v; inp.value = v; syncAll(); renderAll();
            if (v >= p.max) { stop(); return; }
            raf = requestAnimationFrame(tick);
          };
          const stop = () => { cancelAnimationFrame(raf); raf = null; last = 0; label(); };
          btn.addEventListener('click', () => { if (raf) stop(); else { if (state[k] >= p.max) state[k] = p.min; raf = requestAnimationFrame(tick); label(); } });
          clockSlider = label;                            // kézzel a végére húzva is ↻ Újra lejátszás
          if (clock) grp.clocks.push({ k, rewind: () => { state[k] = p.min; last = 0; label(); } });
          label();
          ctr.appendChild(btn);
        }
      }
      // saját gombok: buttons: [{label, onClick(p, f)}] – p az élő paraméter-objektum (módosítható), f az ábra;
      // a kattintás után az ábra (és a csúszkák) frissülnek. onClick visszatérési értéke false → nincs újrarajzolás.
      for (const b of buttons) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = b.label;
        btn.addEventListener('click', () => { const r = b.onClick ? b.onClick(state, cur) : null; if (r !== false) { syncAll(); renderAll(); } });
        ctr.appendChild(btn);
      }
      host.insertBefore(ctr, cap || null);
    }
  }

  // egyszerű hang (WebAudio): Fig.tone(frekvencia Hz, {amp: 0..1, dur: s, type: 'sine'|'square'|'triangle'|'sawtooth'})
  let audio = null;
  function tone(freq, o = {}) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = audio || new AC();
      if (audio.state === 'suspended') audio.resume();
      const dur = o.dur != null ? o.dur : 1, amp = Math.max(0, Math.min(1, o.amp != null ? o.amp : 0.3));
      const osc = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime;
      osc.type = o.type || 'sine'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.02);
      g.gain.setValueAtTime(amp, t0 + Math.max(0.02, dur - 0.05));
      g.gain.linearRampToValueAtTime(0, t0 + dur);
      osc.connect(g).connect(audio.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
      return osc;
    } catch (e) { console.warn('[fig] hang: ' + e.message); return null; }
  }

  window.Fig = {
    V,
    V3,
    C,           // komplex számok [re, im]: Fig.C.mul(a, b), div, expi(θ), abs, arg, sqrt, tex … (lásd fent)
    make(sel, opts, draw) {
      if (typeof opts === 'function') { draw = opts; opts = {}; }
      whenReady(() => {
        const host = typeof sel === 'string' ? document.querySelector(sel) : sel;
        if (!host) { console.error('[fig] nincs ilyen elem: ' + sel); return; }
        build(host, opts || {}, draw);
      });
    },
    Figure,
    hu,          // Fig.hu(-2.5, 1) → '{-}2{,}5' (TeX-be); Fig.hu(12000, 0, {group: true}) → '12\\,000'
    piTex,       // Fig.piTex(Math.PI / 2) → '\\tfrac{\\pi}{2}' (a π többszörösei TeX-ben)
    huText,      // Fig.huText(-2.5, 1) → '−2,5' (sima szövegbe, pl. csúszka-kijelző); {group: true} is
    sci,         // Fig.sci(12345, 3) → '1{,}23\\cdot 10^{4}'; {text: true} → '1,23·10⁴'
    sig,         // Fig.sig(x, 3): 3 értékes jegy, 10⁻³ … 10⁵ között helyiértékes alakban, különben normálalakban
    wlColor,     // Fig.wlColor(550) → 'rgb(…)' – a hullámhossz (nm) színe (témafüggetlen)
    rng,         // Fig.rng(seed) → () => [0, 1) álvéletlen, .gauss() normális eloszlású
    ode,         // Fig.ode((t, y) => y′, y0, [t0, t1], {n, method: 'rk4' | 'euler'}) → [[t, y], …]
    roots,       // Fig.roots(fn, [a, b], {n}) → gyökök (előjelváltás + felezés)
    integrate,   // Fig.integrate(fn, a, b, n) → határozott integrál (Simpson)
    cumint,      // Fig.cumint(fn, [a, b], {n, c0}) → [[x, ∫_a^x fn], …] (integrálfüggvény pontsora)
    stats,       // Fig.stats(értékek) → {n, mean, sd, sem}
    fit,         // Fig.fit(xs, ys, {dy, origin}) → {m, b, dm, db, s, chi2, r, at(x)} (legkisebb négyzetek)
    eig,         // Fig.eig(A) → {values, vectors} (szimmetrikus mátrix, növekvő sajátértékek)
    modes,       // Fig.modes(K, m) → [{omega2, omega, vec}] (normálmódusok)
    linsolve,    // Fig.linsolve(A, b) → x (Gauss-elimináció; szinguláris A-nál null)
    tone,
    PLAY, PAUSE, REPLAY,
  };
})();
