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
   Animáció: params-ban egy paraméternél `animate: true` → lejátszás gomb.
   format: (érték, összes paraméter) => szöveg; buttons: [{label, onClick(p, f)}] saját gombok;
   share: 'kulcs' → az azonos kulcsú ábrák közös csúszkákon osztoznak (csak az elsőnél látszanak).
   Segédek: Fig.hu(x, d) → TeX-szám ('{-}2{,}5'), Fig.huText(x, d) → '−2,5', Fig.tone(Hz, {amp, dur}).
   ========================================================================== */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['fg', 'muted', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'brown', 'gray', 'yellow', 'grid', 'fill', 'ink', 'paper'];
  const col = c => (c == null ? 'var(--fig-fg)' : COLORS.includes(c) ? `var(--fig-${c})` : c);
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
  const hu = (x, d) => { const t = numStr(x, d); return (t[0] === '-' ? '{-}' + t.slice(1) : t).replace('.', '{,}'); };
  const huText = (x, d) => numStr(x, d).replace('-', '\u2212').replace('.', ',');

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
      if (o.label) this.text(p, o.label, { anchor: o.at || 'ne', color: o.labelColor || o.color, offset: o.offset });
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
    // nyíl p-ből q-ba. o: {color, width, label, at:'end'|'mid'|'start', side:'left'|'right'|anchor, double, dash}
    arrow(p, q, o = {}) {
      const a = this.P(p), b = this.P(q);
      const L = V.len(V.sub(b, a));
      if (L < 0.5) return;
      const d = V.norm(V.sub(b, a));
      const h = o.head || Math.max(9, (o.width || 2) * 4.2);
      const b2 = V.sub(b, V.mul(d, Math.min(h * 0.75, L)));
      let a2 = a;
      if (o.double) a2 = V.add(a, V.mul(d, Math.min(h * 0.75, L)));
      el('path', { d: `M${fmt(a2[0])} ${fmt(a2[1])} L${fmt(b2[0])} ${fmt(b2[1])}`, style: this._style(Object.assign({ width: 2 }, o, { cap: 'butt' })) }, this.layer);
      this._head(p, q, o);
      if (o.double) this._head(q, p, o);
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
      this.text(pos, o.label, { anchor, color: o.labelColor || o.color, offset: o.offset, size: o.labelSize });
    }

    // ------------------------------ feliratok ------------------------------
    // text(p, tex, {anchor:'c'|'n'|...|[dx,dy], offset(px), color, size(px), display, bg, rotate(fok)})
    // anchor: a pont melyik OLDALÁRA kerül a felirat ('e' → jobbra, 'n' → fölé, 'sw' → balra lent).
    // rotate: elforgatás fokban, az óramutatóval ellentétesen (a felirat középpontja körül).
    text(p, tex, o = {}) {
      this.labels.push({ p, tex, o });
    }
    _flushLabels() {
      for (const { p, tex, o } of this.labels) {
        const div = document.createElement('div');
        div.className = 'fig-label';
        const [X, Y] = this.P(p);
        let an = o.anchor || 'c';
        let dir = Array.isArray(an) ? an : (ANCH[an] || [0, 0]);
        const off = o.offset != null ? o.offset : (an === 'c' ? 0 : 7);
        const dl = Math.hypot(dir[0], dir[1]) || 1;
        const ox = dir[0] / dl * off, oy = -dir[1] / dl * off;
        div.style.left = ((X + ox) / this.W * 100) + '%';
        div.style.top = ((Y + oy) / this.H * 100) + '%';
        // a felirat dobozát a horgony felé toljuk: dir=(1,0) → bal széle a ponton
        const tx = -50 + 50 * Math.sign(Math.round(dir[0] * 100) / 100) * Math.min(1, Math.abs(dir[0]) * 1.4);
        const ty = -50 - 50 * Math.sign(Math.round(dir[1] * 100) / 100) * Math.min(1, Math.abs(dir[1]) * 1.4);
        div.style.transform = `translate(${tx}%, ${ty}%)` + (o.rotate ? ` rotate(${-o.rotate}deg)` : '');
        const size = o.size || this.fs;
        div.style.fontSize = `max(${Math.min(size, 12)}px, ${size / this.W * 100}cqw)`;
        if (o.color) div.style.color = col(o.color);
        if (o.bg) { div.style.background = o.bg === true ? 'var(--bg)' : col(o.bg); div.style.padding = '0 .15em'; div.style.borderRadius = '3px'; }
        renderTex(div, tex, o.display);
        this.canvas.appendChild(div);
      }
      this.labels = [];
    }

    // ------------------------------ koordináta-rendszer ------------------------------
    // axes({xlabel, ylabel, xticks: lépés|tömb, yticks, grid: true|lépés|[xl, yl], origin:[x,y], xtickLabels:false|'bottom', ...})
    // xtickFormat / ytickFormat külön is megadható; tickFormat mindkettőre vonatkozik.
    // Ha a két tengely léptéke eltér (height opció), a margók és jelek px-ben helyesek maradnak.
    // Lépésként megadott beosztás: a lépés többszörösei 0-tól (ha a 0 a tengelyen van), különben az origótól;
    // az origón túli rövid szakaszra (a feliratok margója) nem kerül jel.
    // xscale / yscale: 1 ábra-egység hány adategység → ekkor xticks/yticks/grid adategységben, a számok adatértékek.
    axes(o = {}) {
      const ux = px => px / this.s, uy = px => px / this.sy;
      const org = o.origin || [Math.max(this.x0, Math.min(0, this.x1)), Math.max(this.y0, Math.min(0, this.y1))];
      const xr = o.xrange || [this.x0 + ux(4), this.x1 - ux(8)];
      const yr = o.yrange || [this.y0 + uy(4), this.y1 - uy(8)];
      const xs = o.xscale || 1, ys = o.yscale || 1;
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
      const xt = ticks(o.xticks, xr[0], xr[1] - ux(14), xr[0], xr[1], org[0], xs), yt = ticks(o.yticks, yr[0], yr[1] - uy(14), yr[0], yr[1], org[1], ys);
      if (o.grid) {
        const gx = o.grid === true ? xt : ticks(Array.isArray(o.grid) ? o.grid[0] : o.grid, xr[0], xr[1] - ux(10), xr[0], xr[1], org[0], xs);
        const gy = o.grid === true ? yt : ticks(Array.isArray(o.grid) ? o.grid[1] : o.grid, yr[0], yr[1] - uy(10), yr[0], yr[1], org[1], ys);
        const ytop = Math.max(...yt, ...gy, org[1]), xright = Math.max(...xt, ...gx, org[0]);
        for (const v of gx) this.line([v, yr[0]], [v, ytop], { color: 'grid', width: 1 });
        for (const v of gy) this.line([xr[0], v], [xright, v], { color: 'grid', width: 1 });
      }
      this.arrow([xr[0], org[1]], [xr[1], org[1]], { width: 1.5, head: 9 });
      this.arrow([org[0], yr[0]], [org[0], yr[1]], { width: 1.5, head: 9 });
      const dflt = v => String(Math.round(v * 1000) / 1000).replace('.', '{,}').replace('-', '-');
      const fx0 = o.xtickFormat || o.tickFormat || dflt, fy0 = o.ytickFormat || o.tickFormat || dflt;
      const fx = xs === 1 ? fx0 : v => fx0(Math.round(v * xs * 1e9) / 1e9), fy = ys === 1 ? fy0 : v => fy0(Math.round(v * ys * 1e9) / 1e9);
      const fsT = o.tickSize || 13;
      const zx = o.zeroTick === true || o.zeroTick === 'x' || (o.zeroTick && o.zeroTick !== 'y');
      const zy = o.zeroTick === true || o.zeroTick === 'y' || (o.zeroTick && o.zeroTick !== 'x');
      const bottom = o.xtickLabels === 'bottom';
      for (const v of xt) {
        const zero = Math.abs(v - org[0]) < 1e-9;
        if (zero && !zx && !bottom) continue;
        if (!zero || zx) this.line([v, org[1] - uy(4)], [v, org[1] + uy(4)], { width: 1.2 });
        if (bottom) this.text([v, yr[0]], zero && !zx ? (o.originLabel != null && o.originLabel !== false ? o.originLabel : '0') : fx(v), { anchor: 's', size: fsT, offset: 6 });
        else if (o.xtickLabels !== false) this.text([v, org[1]], fx(v), { anchor: 's', size: fsT, offset: 9 });
      }
      for (const v of yt) {
        if (Math.abs(v - org[1]) < 1e-9 && !zy) continue;
        this.line([org[0] - ux(4), v], [org[0] + ux(4), v], { width: 1.2 });
        if (o.ytickLabels !== false) this.text([org[0], v], fy(v), { anchor: 'w', size: fsT, offset: 9 });
      }
      if (o.originLabel !== false && !bottom && (xt.length || yt.length)) this.text(org, o.originLabel || '0', { anchor: 'sw', size: fsT, offset: 6 });
      // alapértelmezés: x-felirat a nyílhegy fölött-balra, y-felirat a nyílhegytől jobbra (a vásznon belül maradnak);
      // xlabelAt / ylabelAt: 'end' → a nyílhegyen túl (x: jobbra, y: fölötte), vagy tetszőleges horgony
      if (o.xlabel) {
        if (o.xlabelAt === 'end') this.text([xr[1], org[1]], o.xlabel, { anchor: 'e', offset: 6 });
        else this.text([xr[1], org[1]], o.xlabel, { anchor: o.xlabelAt || 'nw', offset: 8 });
      }
      if (o.ylabel) {
        if (o.ylabelAt === 'end') this.text([org[0], yr[1]], o.ylabel, { anchor: 'n', offset: 6 });
        else this.text([org[0], yr[1]], o.ylabel, { anchor: o.ylabelAt || 'e', offset: 10 });
      }
      return org;
    }
    grid(step = 1, o = {}) {
      for (let x = Math.ceil(this.x0 / step) * step; x <= this.x1; x += step) this.line([x, this.y0], [x, this.y1], Object.assign({ color: 'grid', width: 1 }, o));
      for (let y = Math.ceil(this.y0 / step) * step; y <= this.y1; y += step) this.line([this.x0, y], [this.x1, y], Object.assign({ color: 'grid', width: 1 }, o));
    }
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
        this.text([xl, fn(xl)], o.label, { anchor: o.labelAt || 'ne', color: o.labelColor || o.color || 'blue' });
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

    // ------------------------------ geometria ------------------------------
    // szög jelölése a csúcsnál, a p1 felőli száraktól p2 felé (pozitív irányban)
    angle(vertex, p1, p2, o = {}) {
      const a0 = V.angle(V.sub(p1, vertex)); let a1 = V.angle(V.sub(p2, vertex));
      let A0 = a0, A1 = a1;
      if (o.reflex) { if (A1 > A0) A1 -= 360; } else {
        let d = A1 - A0; while (d > 180) d -= 360; while (d < -180) d += 360; A1 = A0 + d;
      }
      const r = o.r || this.u(28);
      this.arc(vertex, r, A0, A1, Object.assign({ width: 1.5 }, o, { label: null }));
      if (o.label) {
        const am = (A0 + A1) / 2;
        const lr = o.labelR || r + this.u(13);
        this.text(V.add(vertex, V.polar(lr, am)), o.label, { anchor: 'c', color: o.labelColor || o.color, size: o.labelSize });
      }
    }
    rightAngle(vertex, p1, p2, o = {}) {
      const s = o.size || this.u(11);
      const d1 = V.mul(V.norm(V.sub(p1, vertex)), s), d2 = V.mul(V.norm(V.sub(p2, vertex)), s);
      this.polyline([V.add(vertex, d1), V.add(V.add(vertex, d1), d2), V.add(vertex, d2)], Object.assign({ width: 1.4 }, o));
    }
    // méretvonal: dim(p, q, '\\ell', {offset: egység (merőleges eltolás), color, labelAt, bg, at:'end'|'start'})
    // at: 'end' / 'start' → a felirat a méretvonal vége / eleje után, a vonal irányában (nem takar semmit).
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
      this.text(V.mid(a, b), label, Object.assign(lo, { anchor: an }));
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
    // lejtő: incline(p, angleDeg, length, {height}) → visszaadja a csúcspontokat és az egységvektorokat
    incline(p, ang, length, o = {}) {
      const a = p, b = V.add(p, [length * Math.cos(ang * DEG), 0]), c = V.add(p, V.polar(length, ang));
      const top = [b[0], c[1]];
      const pts = o.flip ? [[2 * p[0] - b[0], p[1]], a, [2 * p[0] - b[0], c[1]]] : [a, b, top];
      this.polygon(pts, { color: 'fg', width: 1.8, fill: o.fill || 'gray', fillOpacity: 0.12 });
      if (o.angleLabel !== false) this.angle(a, b, top, { label: o.angleLabel || '\\alpha', r: this.u(34) });
      const dir = V.norm(V.sub(top, a));
      return { a, b, top, dir, normal: V.perp(dir), at: s => V.lerp(a, top, s) };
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
    pin(p, o = {}) {
      const s = this.u(10);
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
      if (o.label) this.text(V.mid(p, q), o.label, { anchor: o.labelAt || n, offset: o.labelOffset || 16, color: o.labelColor });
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

    // ------------------------------ elektrosztatika ------------------------------
    // töltés: charge(p, '+'|'-'|'0', {r, label, at, color, opaque}). opaque (alapért. true): átlátszatlan
    // háttérkorong a színezett kitöltés alatt, hogy a mögötte futó vonalak ne látsszanak át a jelen.
    charge(p, sign = '+', o = {}) {
      const r = o.r || this.u(11);
      const c = o.color || (sign === '+' ? 'red' : sign === '-' ? 'blue' : 'gray');
      if (o.opaque !== false) this.circle(p, r, { color: 'none', fill: 'fill' });
      this.circle(p, r, { color: c, width: 1.8, fill: c, fillOpacity: 0.18 });
      const k = r * 0.55;
      this.line(V.add(p, [-k, 0]), V.add(p, [k, 0]), { color: c, width: 2 });
      if (sign === '+') this.line(V.add(p, [0, -k]), V.add(p, [0, k]), { color: c, width: 2 });
      if (o.label) this.text(p, o.label, { anchor: o.at || 'ne', offset: r * this.s + 2 });
    }
    // mágneses tér jele: dot = felénk, cross = tőlünk
    fieldMark(p, kind = 'dot', o = {}) {
      const r = o.r || this.u(7);
      this.circle(p, r, { color: o.color || 'muted', width: 1.3 });
      if (kind === 'dot') this.point(p, { r: 2.2, color: o.color || 'muted' });
      else { const k = r * 0.7; this.line(V.add(p, [-k, -k]), V.add(p, [k, k]), { color: o.color || 'muted', width: 1.3 }); this.line(V.add(p, [-k, k]), V.add(p, [k, -k]), { color: o.color || 'muted', width: 1.3 }); }
    }
    fieldGrid(x0, x1, y0, y1, step, kind = 'dot', o = {}) {
      for (let x = x0; x <= x1 + 1e-9; x += step) for (let y = y0; y <= y1 + 1e-9; y += step) this.fieldMark([x, y], kind, o);
    }
    // erővonal-mező mintavételezett nyilakkal: vectorField((x,y)=>[Ex,Ey], {step, scale, color, normalize})
    vectorField(fn, o = {}) {
      const st = o.step || 1, sc = o.scale || 0.4;
      for (let x = this.x0 + st / 2; x < this.x1; x += st) for (let y = this.y0 + st / 2; y < this.y1; y += st) {
        let v = fn(x, y); if (!v || !isFinite(v[0]) || !isFinite(v[1])) continue;
        const l = V.len(v); if (l < 1e-12) continue;
        if (o.normalize !== false) v = V.mul(v, 1 / l);
        const half = V.mul(v, sc * st / 2);
        this.arrow(V.sub([x, y], half), V.add([x, y], half), { color: o.color || 'muted', width: 1.2, head: 6, opacity: o.opacity });
      }
    }
    // erővonal numerikus követése (RK2): fieldLine(fn, start, {steps, h, dir:+1|-1, stop:(p)=>bool})
    fieldLine(fn, start, o = {}) {
      const h = o.h || 0.02, N = o.steps || 2000, dir = o.dir || 1; let p = start; const pts = [p];
      for (let i = 0; i < N; i++) {
        const v1 = V.norm(fn(p[0], p[1])); const m = V.add(p, V.mul(v1, dir * h / 2));
        const v2 = V.norm(fn(m[0], m[1])); p = V.add(p, V.mul(v2, dir * h)); pts.push(p);
        if (p[0] < this.x0 - 1 || p[0] > this.x1 + 1 || p[1] < this.y0 - 1 || p[1] > this.y1 + 1) break;
        if (o.stop && o.stop(p)) break;
      }
      this.polyline(pts, Object.assign({ color: 'blue', width: 1.5 }, o));
      if (o.arrow !== false && pts.length > 10) { const k = Math.floor(pts.length * (o.arrowAt || 0.4)); this._head(pts[k - 1], pts[k], Object.assign({ color: 'blue', head: 8 }, o)); }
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
    wave(p, q, o = {}) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t);
      const lam = o.lambda || L / 3, A = o.amp || this.u(10), ph = o.phase || 0;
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
  }

  // =====================================================================
  const queue = [];
  let ready = document.readyState !== 'loading';
  function whenReady(fn) { if (ready) fn(); else queue.push(fn); }
  document.addEventListener('DOMContentLoaded', () => { ready = true; while (queue.length) queue.shift()(); });

  // közös paraméterek: Fig.make(sel, {params, share: 'kulcs'}, …) – az azonos kulcsú ábrák egy állapoton osztoznak;
  // csúszkák csak az elsőnél vannak, bármelyik mozgatása mindegyiket újrarajzolja.
  const groups = {};
  function build(host, opts, draw) {
    const canvas = document.createElement('div');
    canvas.className = 'fig-canvas';
    const cap = host.querySelector('figcaption');
    host.insertBefore(canvas, cap || null);
    let params = opts.params || null;
    let grp = opts.share ? groups[opts.share] : null;
    const first = !grp;
    if (!grp) grp = { state: {}, renders: [], syncs: [] };
    if (opts.share) groups[opts.share] = grp;
    const state = grp.state;
    if (params) for (const k in params) if (!(k in state)) state[k] = params[k].value != null ? params[k].value : params[k].min;
    if (!first) params = null;              // a csúszkák az első ábránál vannak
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
    render();
    const buttons = opts.buttons || [];
    if (params || buttons.length) {
      const ctr = document.createElement('div'); ctr.className = 'fig-controls';
      if (params) for (const k in params) {
        const p = params[k];
        const lab = document.createElement('label');
        const name = document.createElement('span'); name.className = 'name'; renderTex(name, p.label || k);
        const inp = document.createElement('input'); inp.type = 'range';
        inp.min = p.min; inp.max = p.max; inp.step = p.step || (p.max - p.min) / 100; inp.value = state[k];
        inp.setAttribute('aria-label', p.text || k);
        const val = document.createElement('span'); val.className = 'val';
        const showVal = () => { const v = state[k]; val.textContent = (p.format ? p.format(v, Object.assign({}, state)) : String(Math.round(v * 1000) / 1000).replace('.', ',')) + (p.unit ? ' ' + p.unit : ''); };
        grp.syncs.push(() => { if (+inp.value !== state[k]) inp.value = state[k]; showVal(); });
        inp.addEventListener('input', () => { state[k] = parseFloat(inp.value); syncAll(); renderAll(); });
        showVal();
        lab.append(name, inp, val); ctr.appendChild(lab);
        if (p.animate) {
          const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = '▶ Lejátszás';
          let raf = null, last = 0;
          const speed = p.speed || (p.max - p.min) / 6;   // egység / másodperc
          const tick = ts => {
            if (!last) last = ts;
            const dt = (ts - last) / 1000; last = ts;
            let v = state[k] + speed * dt;
            if (v > p.max) v = p.loop === false ? p.max : p.min + (v - p.max);
            state[k] = v; inp.value = v; syncAll(); renderAll();
            if (p.loop === false && v >= p.max) { stop(); return; }
            raf = requestAnimationFrame(tick);
          };
          const stop = () => { cancelAnimationFrame(raf); raf = null; last = 0; btn.textContent = '▶ Lejátszás'; };
          btn.addEventListener('click', () => { if (raf) stop(); else { if (state[k] >= p.max) state[k] = p.min; btn.textContent = '❚❚ Szünet'; raf = requestAnimationFrame(tick); } });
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
    make(sel, opts, draw) {
      if (typeof opts === 'function') { draw = opts; opts = {}; }
      whenReady(() => {
        const host = typeof sel === 'string' ? document.querySelector(sel) : sel;
        if (!host) { console.error('[fig] nincs ilyen elem: ' + sel); return; }
        build(host, opts || {}, draw);
      });
    },
    Figure,
    hu,          // Fig.hu(-2.5, 1) → '{-}2{,}5' (TeX-be)
    huText,      // Fig.huText(-2.5, 1) → '−2,5' (sima szövegbe, pl. csúszka-kijelző)
    tone,
  };
})();
