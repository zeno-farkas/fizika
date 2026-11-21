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
   'brown','gray','yellow' vagy tetszőleges CSS szín.

   Interaktív ábra:
     Fig.make('#f', { x:[0,10], y:[0,5],
                      params: { a: { min: 0, max: 90, value: 30, step: 1, label: '\\alpha', unit: '°' } } },
              (f, p) => { … p.a … });
   Animáció: params-ban egy paraméternél `animate: true` → lejátszás gomb.
   ========================================================================== */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['fg', 'muted', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'brown', 'gray', 'yellow', 'grid', 'fill'];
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

  function renderTex(node, tex, display) {
    if (window.katex) {
      try { window.katex.render(String(tex), node, { throwOnError: false, displayMode: !!display, macros: Object.assign({}, window.FIZ_MACROS || {}) }); return; }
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

    _style(o, defaults = {}) {
      const d = Object.assign({ color: 'fg', width: 2, fill: 'none' }, defaults, o);
      let st = `stroke:${d.color === 'none' ? 'none' : col(d.color)};stroke-width:${d.width};fill:${d.fill === 'none' ? 'none' : col(d.fill)};`;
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
    circle(c, r, o = {}) {
      const e = el('ellipse', { cx: fmt(this.X(c[0])), cy: fmt(this.Y(c[1])), rx: fmt(r * this.s), ry: fmt(r * this.sy), style: this._style(o) }, this.layer);
      if (o.label) this.text(c, o.label, { anchor: 'c', color: o.labelColor || o.color });
      return e;
    }
    // forgatott ellipszis: ellipse(c, rx, ry, {angle: fok, ...stílus})
    ellipse(c, rx, ry, o = {}) {
      const [X, Y] = this.P(c);
      const e = el('ellipse', { cx: fmt(X), cy: fmt(Y), rx: fmt(rx * this.s), ry: fmt(ry * this.sy), transform: o.angle ? `rotate(${fmt(-o.angle)} ${fmt(X)} ${fmt(Y)})` : null, style: this._style(o) }, this.layer);
      if (o.label) this.text(c, o.label, { anchor: 'c', color: o.labelColor || o.color });
      return e;
    }
    // ív: középpont, sugár, kezdő és végszög fokban (pozitív irány = óramutatóval ellentétes)
    arc(c, r, a0, a1, o = {}) {
      const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 3));
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(V.add(c, V.polar(r, a0 + (a1 - a0) * i / n)));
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
      const e = el('circle', { cx: fmt(this.X(p[0])), cy: fmt(this.Y(p[1])), r, style: this._style({ color: o.hollow ? (o.color || 'fg') : 'none', width: 1.8, fill: o.hollow ? 'fill' : (o.color || 'fg') }) }, this.layer);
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
    // text(p, tex, {anchor:'c'|'n'|...|[dx,dy], offset(px), color, size(px), display, bg})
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
        div.style.transform = `translate(${tx}%, ${ty}%)`;
        const size = o.size || this.fs;
        div.style.fontSize = `max(${Math.min(size, 12)}px, ${size / this.W * 100}cqw)`;
        if (o.color) div.style.color = col(o.color);
        if (o.bg) { div.style.background = 'var(--bg)'; div.style.padding = '0 .15em'; div.style.borderRadius = '3px'; }
        renderTex(div, tex, o.display);
        this.canvas.appendChild(div);
      }
      this.labels = [];
    }

    // ------------------------------ koordináta-rendszer ------------------------------
    // axes({xlabel, ylabel, xticks: lépés|tömb, yticks, grid: true|lépés, origin:[x,y], xtickLabels:false, ...})
    // xtickFormat / ytickFormat külön is megadható; tickFormat mindkettőre vonatkozik.
    // Ha a két tengely léptéke eltér (height opció), a margók és jelek px-ben helyesek maradnak.
    axes(o = {}) {
      const ux = px => px / this.s, uy = px => px / this.sy;
      const org = o.origin || [Math.max(this.x0, Math.min(0, this.x1)), Math.max(this.y0, Math.min(0, this.y1))];
      const xr = o.xrange || [this.x0 + ux(4), this.x1 - ux(8)];
      const yr = o.yrange || [this.y0 + uy(4), this.y1 - uy(8)];
      const ticks = (spec, lo, hi) => {
        if (!spec) return [];
        if (Array.isArray(spec)) return spec;
        const out = []; const st = spec;
        for (let v = Math.ceil((lo - 1e-9) / st) * st; v <= hi + 1e-9; v += st) out.push(Math.round(v / st) * st);
        return out;
      };
      const xt = ticks(o.xticks, xr[0], xr[1] - ux(14)), yt = ticks(o.yticks, yr[0], yr[1] - uy(14));
      if (o.grid) {
        const gx = o.grid === true ? xt : ticks(Array.isArray(o.grid) ? o.grid[0] : o.grid, xr[0], xr[1] - ux(10));
        const gy = o.grid === true ? yt : ticks(Array.isArray(o.grid) ? o.grid[1] : o.grid, yr[0], yr[1] - uy(10));
        const ytop = Math.max(...yt, ...gy, org[1]), xright = Math.max(...xt, ...gx, org[0]);
        for (const v of gx) this.line([v, yr[0]], [v, ytop], { color: 'grid', width: 1 });
        for (const v of gy) this.line([xr[0], v], [xright, v], { color: 'grid', width: 1 });
      }
      this.arrow([xr[0], org[1]], [xr[1], org[1]], { width: 1.5, head: 9 });
      this.arrow([org[0], yr[0]], [org[0], yr[1]], { width: 1.5, head: 9 });
      const dflt = v => String(Math.round(v * 1000) / 1000).replace('.', '{,}').replace('-', '-');
      const fx = o.xtickFormat || o.tickFormat || dflt, fy = o.ytickFormat || o.tickFormat || dflt;
      const fsT = o.tickSize || 13;
      for (const v of xt) {
        if (Math.abs(v - org[0]) < 1e-9 && !o.zeroTick) continue;
        this.line([v, org[1] - uy(4)], [v, org[1] + uy(4)], { width: 1.2 });
        if (o.xtickLabels !== false) this.text([v, org[1]], fx(v), { anchor: 's', size: fsT, offset: 9 });
      }
      for (const v of yt) {
        if (Math.abs(v - org[1]) < 1e-9 && !o.zeroTick) continue;
        this.line([org[0] - ux(4), v], [org[0] + ux(4), v], { width: 1.2 });
        if (o.ytickLabels !== false) this.text([org[0], v], fy(v), { anchor: 'w', size: fsT, offset: 9 });
      }
      if (o.originLabel !== false && (xt.length || yt.length)) this.text(org, o.originLabel || '0', { anchor: 'sw', size: fsT, offset: 6 });
      // alapértelmezés: x-felirat a nyílhegy fölött-balra, y-felirat a nyílhegytől jobbra (a vásznon belül maradnak)
      if (o.xlabel) this.text([xr[1], org[1]], o.xlabel, { anchor: o.xlabelAt || 'nw', offset: 8 });
      if (o.ylabel) this.text([org[0], yr[1]], o.ylabel, { anchor: o.ylabelAt || 'e', offset: 10 });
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
    // méretvonal: dim(p, q, '\\ell', {offset: egység (merőleges eltolás), color})
    dim(p, q, label, o = {}) {
      const d = V.norm(V.sub(q, p)), n = V.perp(d);
      const off = o.offset != null ? o.offset : this.u(14);
      const a = V.add(p, V.mul(n, off)), b = V.add(q, V.mul(n, off));
      const c = o.color || 'muted';
      if (off !== 0) {
        this.line(p, V.add(a, V.mul(n, Math.sign(off) * this.u(4))), { color: c, width: 1 });
        this.line(q, V.add(b, V.mul(n, Math.sign(off) * this.u(4))), { color: c, width: 1 });
      }
      this.arrow(a, b, { color: c, width: 1.3, head: 8, double: true });
      if (label) this.text(V.mid(a, b), label, { anchor: o.labelAt || (off >= 0 ? n : V.mul(n, -1)), color: o.labelColor || 'fg', offset: 6 });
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
    pulley(c, r, o = {}) {
      this.circle(c, r, { color: 'fg', width: 1.8, fill: 'fill' });
      this.point(c, { r: 3 });
      if (o.mount) this.line(c, o.mount, { width: 1.8 });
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
    _component(p, q, len, draw, o) {
      const d = V.sub(q, p), L = V.len(d), t = V.norm(d), n = V.perp(t);
      const l = Math.min(len, L);
      const a = V.add(p, V.mul(t, (L - l) / 2)), b = V.add(p, V.mul(t, (L + l) / 2));
      this.line(p, a, { width: 1.8 }); this.line(b, q, { width: 1.8 });
      const loc = (s, k) => V.add(V.add(a, V.mul(t, s * l)), V.mul(n, k));
      draw(loc, l, t, n);
      if (o.label) this.text(V.mid(p, q), o.label, { anchor: o.labelAt || n, offset: o.labelOffset || 16, color: o.labelColor });
    }
    wire(pts, o = {}) { this.polyline(pts, Object.assign({ width: 1.8 }, o)); }
    node(p) { this.point(p, { r: 3.5 }); }
    resistor(p, q, o = {}) {
      const w = o.w || this.u(9);
      this._component(p, q, o.len || this.u(52), loc => {
        this.polygon([loc(0, w), loc(1, w), loc(1, -w), loc(0, -w)], { width: 1.8, fill: 'fill' });
      }, o);
    }
    battery(p, q, o = {}) {           // hosszabb vonal = + pólus (p felőli oldal a +, ha o.flip nincs)
      this._component(p, q, this.u(14), (loc, l) => {
        const [s1, s2] = o.flip ? [1, 0] : [0, 1];
        this.line(loc(s1, this.u(16)), loc(s1, -this.u(16)), { width: 2 });
        this.line(loc(s2, this.u(8)), loc(s2, -this.u(8)), { width: 4.2, cap: 'butt' });
      }, o);
    }
    cell(p, q, o = {}) { return this.battery(p, q, o); }
    capacitor(p, q, o = {}) {
      this._component(p, q, this.u(12), loc => {
        this.line(loc(0, this.u(14)), loc(0, -this.u(14)), { width: 2.2 });
        this.line(loc(1, this.u(14)), loc(1, -this.u(14)), { width: 2.2 });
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
        this.path(d, { width: 1.8 });
      }, o);
    }
    lamp(p, q, o = {}) {
      const r = this.u(11);
      this._component(p, q, 2 * r, (loc) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: 'fill' });
        const k = r * 0.7071;
        this.line(V.add(c, [-k, -k]), V.add(c, [k, k]), { width: 1.5 });
        this.line(V.add(c, [-k, k]), V.add(c, [k, -k]), { width: 1.5 });
      }, o);
    }
    meter(p, q, sym = 'A', o = {}) {
      const r = this.u(12);
      this._component(p, q, 2 * r, (loc) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: 'fill' });
        this.text(c, '\\mathrm{' + sym + '}', { anchor: 'c', size: 15 });
      }, o);
    }
    switch(p, q, o = {}) {
      this._component(p, q, this.u(34), (loc, l) => {
        this.point(loc(0, 0), { r: 3 }); this.point(loc(1, 0), { r: 3, hollow: true });
        if (o.closed) this.line(loc(0, 0), loc(1, 0), { width: 1.8 });
        else this.line(loc(0, 0), loc(0.92, this.u(14)), { width: 1.8 });
      }, o);
    }
    source(p, q, o = {}) {            // váltakozó feszültségforrás
      const r = this.u(13);
      this._component(p, q, 2 * r, (loc, l, t, n) => {
        const c = loc(0.5, 0);
        this.circle(c, r, { width: 1.8, fill: 'fill' });
        const pts = [];
        for (let i = 0; i <= 24; i++) { const s = -0.6 + 1.2 * i / 24; pts.push(V.add(V.add(c, V.mul(t, s * r)), V.mul(n, 0.35 * r * Math.sin(Math.PI * s / 0.6)))); }
        this.polyline(pts, { width: 1.5 });
      }, o);
    }

    // ------------------------------ elektrosztatika ------------------------------
    charge(p, sign = '+', o = {}) {
      const r = o.r || this.u(11);
      const c = sign === '+' ? 'red' : sign === '-' ? 'blue' : (o.color || 'gray');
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
      if (o.shape) {               // valódi alakú lencse
        const b = o.bulge || this.u(10);
        if (o.type === 'diverging') this.curve([[x - b, y0 + h], [x - b * 0.2, y0], [x - b, y0 - h], [x + b, y0 - h], [x + b * 0.2, y0], [x + b, y0 + h]], { close: true, color: c, width: 1.5, fill: c, fillOpacity: 0.12 });
        else this.curve([[x, y0 + h], [x - b, y0], [x, y0 - h], [x + b, y0], ], { close: true, color: c, width: 1.5, fill: c, fillOpacity: 0.12 });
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
      this.polyline(pts, { color: c, width: o.width || 1.8, dash: o.dash });
      if (o.arrows !== false) for (let i = 0; i < pts.length - 1; i++) {
        const m = V.lerp(pts[i], pts[i + 1], 0.55), m0 = V.lerp(pts[i], pts[i + 1], 0.5);
        if (V.len(V.sub(pts[i + 1], pts[i])) > this.u(30)) this._head(m0, m, { color: c, head: 9 });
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
      if (o.arrow) this._head(V.sub(q, V.mul(t, 0.01)), V.add(q, V.mul(t, 0.0001)), o);
    }

    // rétegek / csoportok
    group(fn, o = {}) {
      const g = el('g', { style: o.opacity != null ? `opacity:${o.opacity}` : null, transform: o.rotate ? `rotate(${-o.rotate} ${fmt(this.X(o.about[0]))} ${fmt(this.Y(o.about[1]))})` : null }, this.layer);
      const prev = this.layer; this.layer = g; fn(this); this.layer = prev; return g;
    }
    // szabad SVG elem (haladóknak): raw('circle', {cx, cy, r} px-ben)
    raw(tag, attrs) { return el(tag, attrs, this.layer); }
  }

  // =====================================================================
  const queue = [];
  let ready = document.readyState !== 'loading';
  function whenReady(fn) { if (ready) fn(); else queue.push(fn); }
  document.addEventListener('DOMContentLoaded', () => { ready = true; while (queue.length) queue.shift()(); });

  function build(host, opts, draw) {
    const canvas = document.createElement('div');
    canvas.className = 'fig-canvas';
    const cap = host.querySelector('figcaption');
    host.insertBefore(canvas, cap || null);
    const params = opts.params || null;
    const state = {};
    if (params) for (const k in params) state[k] = params[k].value != null ? params[k].value : params[k].min;
    const render = () => {
      canvas.textContent = '';
      const f = new Figure(canvas, opts);
      try { draw(f, Object.assign({}, state)); }
      catch (e) {
        console.error('[fig] ' + (host.id || '') + ': ', e);
        const pre = document.createElement('div'); pre.className = 'fig-error'; pre.textContent = 'Ábrahiba: ' + e.message; canvas.appendChild(pre);
      }
      f._flushLabels();
    };
    render();
    if (params) {
      const ctr = document.createElement('div'); ctr.className = 'fig-controls';
      for (const k in params) {
        const p = params[k];
        const lab = document.createElement('label');
        const name = document.createElement('span'); renderTex(name, p.label || k);
        const inp = document.createElement('input'); inp.type = 'range';
        inp.min = p.min; inp.max = p.max; inp.step = p.step || (p.max - p.min) / 100; inp.value = state[k];
        inp.setAttribute('aria-label', p.text || k);
        const val = document.createElement('span'); val.className = 'val';
        const showVal = () => { const v = state[k]; val.textContent = (p.format ? p.format(v) : String(Math.round(v * 1000) / 1000).replace('.', ',')) + (p.unit ? ' ' + p.unit : ''); };
        inp.addEventListener('input', () => { state[k] = parseFloat(inp.value); showVal(); render(); });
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
            state[k] = v; inp.value = v; showVal(); render();
            if (p.loop === false && v >= p.max) { stop(); return; }
            raf = requestAnimationFrame(tick);
          };
          const stop = () => { cancelAnimationFrame(raf); raf = null; last = 0; btn.textContent = '▶ Lejátszás'; };
          btn.addEventListener('click', () => { if (raf) stop(); else { if (state[k] >= p.max) state[k] = p.min; btn.textContent = '❚❚ Szünet'; raf = requestAnimationFrame(tick); } });
          ctr.appendChild(btn);
        }
      }
      host.insertBefore(ctr, cap || null);
    }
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
  };
})();
