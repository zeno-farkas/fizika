/* ==========================================================================
   gasfig.js – futó gázszimulációs ábrák. A fig.js (rajz) és a gas.js (motor)
   után töltendő; Gas.figure(hova, beállítások). Leírás: docs/AUTHORING.md.

   A doboz kerete, feliratai, grafikonjai a fig.js SVG-jével készülnek, a
   korongok egy <canvas>-ra, az SVG mögé. A csúszkák, választók és gombok a
   Fig.make params / buttons elemei, így a check.mjs ugyanúgy bejárja őket.

     Gas.figure('#g-diff', {
       x: [-3, 103], y: [-3, 63], width: 560, alt: '…',      // mint a Fig.make-nél
       params: {…},                                           // bármelyik változása elölről indítja (t = 0)
       rate: 40, end: 60,                                     // szimulációs idő / valódi s; megáll (s)
                                                              // (mindkettő lehet a paraméterek függvénye is: p => …)
       setup: p => new Gas.Sim({…}),                          // indulóállapot; minden álláshoz ugyanaz a mag
       begin: run => …,                                       // az első Lejátszáskor (pl. válaszfal ki)
       disks: [{ color: 'blue', r: 0.6 }, …],                 // fajtánként: szín, rajzolt sugár (dobozegység)
                                                              // flat: true – hátul sem kisebb, sem halványabb (követett molekula)
                                                              // fade: false – hátul ugyanúgy kisebb, de nem halványabb
       depth: true,                                           // térbeli (dim: 3) gáznál mélységjelzés (alapért.)
       heat: run => [v0, v1],                                 // a disks színe helyett: szín a sebesség szerint
                                                              // (rajzolt sugár: disks[0].r, ha nincs disks: 0,6)
       shown: 1500,                                           // csak az első ennyi molekula látszik (sok molekulánál)
       draw: (f, p, run) => …,                                // álló részek (Figure)
       overlay: (f, p, run) => …, overlayKey: run => …,       // mozgó SVG-részek; csak a kulcs változásakor rajzol
       start: run => …, sample: run => …,                     // mérés: induláskor, ill. 0,1 s-onként
       tick: { dt: 1, fn: run => … },                         // mérés pontosan dt szimulációs időnként (run.tick: a
                                                              // sorszáma, 1-től); a képkockáktól és a rate-től független
       readout: [{ name, tex, value: run => '…', wait: 2 }],  // számkijelzők; wait: ennyi s mérés előtt '–'
                                                              // („név: érték egység”: a kettőspontot a név és a tex után
                                                              // a rajzoló teszi ki, az egység az érték része)
                                                              // több értékhez parts: [{ color, value }]
       graphs: [{ x, y, width, height, alt, draw, update }],  // grafikonok (saját vászon, álló + változó rész)
     });

   run: { sim, p, t (lejátszott idő, s), begun, … } – a mérések is ide kerülhetnek.
   Az átlagot mutató kijelző csak run.t ≥ ablak után mutasson értéket (a wait ezt
   teszi), különben a túl rövid ablak zajos értéket ad.
   Paraméterváltáskor (választó, csúszka) a kísérlet elölről indul: ha ment, t = 0-tól
   megy tovább, ha állt (vagy a végére ért), t = 0-n áll. Az end elérésekor megáll, a
   gomb ekkor ↻ Újra lejátszás (a fig.js clock: true időparaméteréhez hasonlóan).
   Álló helyzetben indul; csak lejátszás közben, látható ábránál számol. Egy
   képkockában legfeljebb BUDGET ms-t számol: lassú gépen lassabban telik az idő.
   Gas.figures[id]: { play, pause, reset, step(s), run, perf, wait } – ellenőrzéshez
   (wait: a kijelzők legnagyobb wait-je, s).

   Térbeli (vékony réteg, dim: 3) gáznál a gömbök szemből, árnyalt korongként
   látszanak; a hátsók (kis z) kisebbek és a háttér felé halványabbak, és
   hátulról előre haladva rajzolódnak (LEVELS mélységi sáv, számláló rendezés).
   A sávot a gömbközéppont elérhető mélységéből számolja: (z − r)/(d − 2r).
   ========================================================================== */
(function () {
'use strict';
const Gas = window.Gas, Fig = window.Fig;
const val = (v, p) => (typeof v === 'function' ? v(p) : v);   // rate, end: szám vagy p => szám
const BUDGET = 7, MAXDPR = 2, SAMPLE = 0.1, SHOW = 0.3, BINS = 16;
const LEVELS = 5, BACK_SIZE = 0.78, BACK_FADE = 0.55;   // mélységjelzés: a leghátsó sáv mérete és halványítása
const { PLAY, PAUSE, REPLAY } = Fig, NONE = '–';      // a lejátszás gomb feliratai: ugyanazok, mint a fig.js-ben
const figures = Gas.figures = {};
const ink = new Set();                 // újrarajzolók témaváltáskor

// ---- színek a CSS-változókból ------------------------------------------------
function rgb(name) {
  const s = getComputedStyle(document.documentElement).getPropertyValue('--fig-' + name).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(s);
  return m ? [0, 2, 4].map(k => parseInt(m[1].slice(k, k + 2), 16)) : [128, 128, 128];
}
const css = c => `rgb(${c.map(Math.round).join(',')})`;
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
// hideg → meleg: kék, szürke, piros
function rampRGB(u) {
  const a = rgb('blue'), b = rgb('muted'), c = rgb('red'), [p, q, t] = u < 0.5 ? [a, b, 2 * u] : [b, c, 2 * u - 1];
  return mix(p, q, t);
}
const recolor = () => ink.forEach(f => f());
new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
for (const q of ['(prefers-color-scheme: dark)', 'print']) matchMedia(q).addEventListener('change', recolor);

function elem(tag, cls, parent, text) {
  const e = document.createElement(tag); e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

Gas.figure = function (sel, o) {
  const view = elem('canvas', 'gas-canvas'), ctx = view.getContext('2d');
  view.setAttribute('aria-hidden', 'true');
  const graphs = (o.graphs || []).map(g => ({ o: g }));
  let host = null, fig = null, run = null, over = null, readout = [], playBtn = null;
  let playing = false, visible = true, raf = 0, last = 0, sprites = null, pos = new Float64Array(0);
  let lvl = new Uint8Array(0), order = new Int32Array(0);
  const perf = { frames: 0, sim: 0, draw: 0, graph: 0, dropped: 0 };

  // ---- a kísérlet ------------------------------------------------------------
  function reset(p) {
    const sim = o.setup(p);
    run = { sim, p, t: 0, t0: sim.now, begun: false, nextSample: 0, nextShow: 0, tick: 0 };
    if (pos.length < 3 * sim.n) pos = new Float64Array(3 * sim.n);
    if (o.start) o.start(run);
  }
  function advance(dt, budget) {
    const sim = run.sim;
    if (!run.begun) { run.begun = true; if (o.begin) o.begin(run); }
    const rate = val(o.rate, run.p), goal = sim.now + dt * rate, t0 = performance.now(), tk = o.tick;
    if (!tk) {
      do sim.advance(goal - sim.now, 400);
      while (sim.now < goal && performance.now() - t0 < budget);
    } else {
      // a tick-pontokon megáll (a pálya ettől nem változik), és ott mér
      do {
        const at = run.t0 + (run.tick + 1) * tk.dt;
        sim.advance(Math.min(goal, at) - sim.now, 400);
        if (sim.now >= at - 1e-9) { run.tick++; tk.fn(run); }
      } while (sim.now < goal && performance.now() - t0 < budget);
    }
    if (sim.now < goal) perf.dropped++;
    run.t = (sim.now - run.t0) / rate;
    if (run.t >= run.nextSample) { run.nextSample = run.t + SAMPLE; if (o.sample) o.sample(run); return true; }
    return false;
  }
  function step(sec) {
    for (let k = Math.round(sec * 30); k > 0; k--) advance(1 / 30, Infinity);
    run.nextShow = 0; paint(); measure(); label();
  }

  // ---- rajz --------------------------------------------------------------------
  // a korongok képe színenként (térben mélységi sávonként is) egyszer készül el
  // (atlasz: oszlop = szín, sor = mélységi sáv), utána csak másolni kell
  function makeSprites(scale, deep) {
    const list = o.heat ? Array.from({ length: BINS }, (_, k) => ({ c: rampRGB(k / (BINS - 1)), r: o.disks && o.disks[0] ? o.disks[0].r : 0.6 })) : o.disks.map(d => ({ c: rgb(d.color), r: d.r, flat: d.flat, keep: d.flat || d.fade === false }));
    const rows = deep ? LEVELS : 1, bg = rgb('fill'), white = [255, 255, 255], black = [0, 0, 0];
    const px = list.map(d => d.r * scale), cell = Math.ceil(2 * Math.max(...px)) + 2;
    const cv = document.createElement('canvas'); cv.width = cell * list.length; cv.height = cell * rows;
    const c = cv.getContext('2d');
    for (let l = 0; l < rows; l++) {
      const u = rows > 1 ? l / (rows - 1) : 1, size = BACK_SIZE + (1 - BACK_SIZE) * u, fade = BACK_FADE * (1 - u);
      list.forEach((d, k) => {
        const x = (k + 0.5) * cell, y = (l + 0.5) * cell, r = px[k] * (deep && !d.flat ? size : 1), base = d.keep ? d.c : mix(d.c, bg, fade);
        if (deep && r > 2.5) {
          // árnyalt gömb: fény balra fent, a széle kissé sötétebb
          const g = c.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.1 * r, x, y, r);
          g.addColorStop(0, css(mix(base, white, 0.45))); g.addColorStop(0.55, css(base)); g.addColorStop(1, css(mix(base, black, 0.18)));
          c.fillStyle = g;
        } else c.fillStyle = css(base);
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      });
    }
    return { cv, cell, scale, deep };
  }
  function paint() {
    if (!fig || !view.isConnected) return;
    const dpr = Math.min(MAXDPR, window.devicePixelRatio || 1), w = Math.round(view.clientWidth * dpr), h = Math.round(view.clientHeight * dpr);
    if (!w || !h) return;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; sprites = null; }
    const k = w / fig.W, s = fig.s * k, sim = run.sim, X0 = -fig.x0 * s, Y0 = fig.y1 * s, n = o.shown ? Math.min(o.shown, sim.n) : sim.n;
    const deep = sim.dim === 3 && o.depth !== false;
    if (!sprites || sprites.scale !== s || sprites.deep !== deep) sprites = makeSprites(s, deep);
    const { cv, cell } = sprites, half = cell / 2;
    ctx.clearRect(0, 0, w, h);
    if (pos.length < 3 * n) pos = new Float64Array(3 * n);
    sim.positions3(pos);
    const rg = o.heat ? o.heat(run) : null;
    const col = i => (rg ? Math.max(0, Math.min(BINS - 1, Math.floor((sim.speed(i) - rg[0]) / (rg[1] - rg[0]) * BINS))) : sim.tag[i]);
    if (!deep) {
      for (let i = 0; i < n; i++) ctx.drawImage(cv, col(i) * cell, 0, cell, cell, X0 + pos[3 * i] * s - half, Y0 - pos[3 * i + 1] * s - half, cell, cell);
    } else {
      // mélységi sávok hátulról előre, számláló rendezéssel; a sáv a középpont
      // elérhető mélységéből: (z − r)/(d − 2r). Az oszlopok (rögzített fajta, z = d/2) középen.
      if (lvl.length < n) { lvl = new Uint8Array(n); order = new Int32Array(n); }
      const cnt = new Int32Array(LEVELS + 1), S = sim.species.length, z0 = new Float64Array(S), dz = new Float64Array(S);
      for (let q = 0; q < S; q++) {
        const r = sim.sr[q], span = sim.d - 2 * r;
        if (sim.zf[q] && span > 0) { z0[q] = r; dz[q] = LEVELS / span; } else { z0[q] = 0; dz[q] = LEVELS / sim.d; }
      }
      for (let i = 0; i < n; i++) {
        const q = sim.sp[i], l = Math.min(LEVELS - 1, Math.max(0, Math.floor((pos[3 * i + 2] - z0[q]) * dz[q])));
        lvl[i] = l; cnt[l + 1]++;
      }
      for (let l = 1; l <= LEVELS; l++) cnt[l] += cnt[l - 1];
      for (let i = 0; i < n; i++) order[cnt[lvl[i]]++] = i;
      for (let q = 0; q < n; q++) {
        const i = order[q];
        ctx.drawImage(cv, col(i) * cell, lvl[i] * cell, cell, cell, X0 + pos[3 * i] * s - half, Y0 - pos[3 * i + 1] * s - half, cell, cell);
      }
    }
    const key = o.overlay && String(o.overlayKey(run));
    if (o.overlay && over.dataset.key !== key) { over.dataset.key = key; into(fig, over, () => o.overlay(fig, run.p, run)); }
  }
  // a fig.js rajzolóelemei egy kiürített csoportba (feliratot itt ne írj: az nem frissül)
  function into(f, g, fn) { g.textContent = ''; const l = f.layer; f.layer = g; fn(); f.layer = l; }
  function measure() {
    for (const g of graphs) if (g.o.update) into(g.f, g.dyn, () => g.o.update(g.f, run.p, run));
    if (run.t >= run.nextShow) {
      run.nextShow = run.t + SHOW;
      // wait: az (újra)indulás után ennyi s-ig nincs elég adat
      for (const r of readout) r.node.textContent = r.wait && run.t < r.wait - 1e-9 ? NONE : r.value(run);
    }
  }
  function drawGraph(g) {
    g.box.textContent = '';
    const f = g.f = new Fig.Figure(elem('div', 'fig-canvas', g.box), g.o);
    g.o.draw(f, run.p, run);
    g.dyn = f.group(() => {});
    if (g.o.update) g.dyn.setAttribute('class', 'gas-dyn');      // a check.mjs ebben keresi a változó részt
    f._flushLabels();
  }

  // ---- lejátszás -----------------------------------------------------------------
  function frame(ts) {
    raf = 0;
    if (!playing || !visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60; last = ts;
    const a = performance.now(), m = advance(dt, BUDGET), b = performance.now();
    paint();
    const c = performance.now();
    if (m) measure();
    perf.frames++; perf.sim += b - a; perf.draw += c - b; perf.graph += performance.now() - c;
    if (ended()) { pause(); return; }
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (playing && visible && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } }
  const ended = () => { const e = val(o.end, run.p); return !!e && run.t >= e; };
  // a gomb felirata: lejátszás közben Szünet, a végén Újra lejátszás, egyébként Lejátszás
  function label() { if (playBtn) playBtn.textContent = playing ? PAUSE : ended() ? REPLAY : PLAY; }
  function play() {
    if (ended()) restart();
    playing = true; label();
    wake();
  }
  function pause() { playing = false; label(); run.nextShow = 0; measure(); }
  function restart() { reset(run.p); redraw(); label(); }
  function redraw() { paint(); for (const g of graphs) drawGraph(g); run.nextShow = 0; measure(); }

  // ---- összeépítés ---------------------------------------------------------------
  function attach() {                  // a Fig.make elkészült: a kijelzők és grafikonok a helyükre
    host = fig.canvas.parentElement;
    const ctr = host.querySelector(':scope > .fig-controls');
    playBtn = [...ctr.querySelectorAll('button')].find(b => b.textContent === PLAY);
    // a két gomb együtt marad, a csúszkák fölött
    elem('div', 'gas-buttons').append(...ctr.querySelectorAll('button'));
    ctr.prepend(playBtn.parentElement);
    const row = elem('div', 'gas-readout');
    host.insertBefore(row, ctr);
    readout = [];
    for (const r of o.readout || []) {
      const it = elem('span', 'item', row), name = elem('span', 'name', it, r.name);
      if (r.tex && window.katex) window.katex.render(r.tex, elem('span', '', name), { throwOnError: false });
      if (!/:\s*$/.test(r.name || '')) name.append(':');
      for (const q of r.parts || [r]) {
        if (q.color) elem('i', 'dot', it).style.background = `var(--fig-${q.color})`;
        readout.push({ node: elem('span', 'num', it), value: q.value, wait: r.wait || 0 });
      }
    }
    for (const g of graphs) { g.box = elem('div', 'gas-graph'); host.insertBefore(g.box, host.querySelector('figcaption')); }
    new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }).observe(host);
    new ResizeObserver(() => { if (!raf) paint(); }).observe(view);
    document.addEventListener('visibilitychange', wake);
    ink.add(() => { sprites = null; paint(); });
    figures[host.id] = { play, pause, reset: restart, step, perf, wait: Math.max(0, ...readout.map(r => r.wait)), get run() { return run; }, get playing() { return playing; } };
    redraw();
  }
  Fig.make(sel, {
    x: o.x, y: o.y, width: o.width, alt: o.alt, params: o.params,
    buttons: [
      { label: PLAY, onClick: () => { playing ? pause() : play(); return false; } },
      // elejére: t = 0 (ha ment, onnan megy tovább; a végén állva marad – a ↻ Újra lejátszás le is játssza)
      { label: '⏮ Elejére', onClick: () => { restart(); return false; } },
    ],
  }, (f, p) => {
    // bármely paraméter változása elölről indítja a kísérletet; a lejátszás állapota (megy / áll) marad
    const old = run && run.p;
    if (!old || Object.keys(p).some(k => p[k] !== old[k])) reset(p);
    else run.p = p;
    const first = !fig;
    fig = f;
    o.draw(f, p, run);
    over = f.group(() => {});
    f.canvas.appendChild(view);
    if (first) queueMicrotask(attach); else if (host) { redraw(); label(); }
  });
};
})();
