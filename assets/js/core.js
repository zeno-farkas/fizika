/* ==========================================================================
   core.js – a leckeoldalak és a nyitóoldal közös kerete.
   - fejléc (vissza a térképhez, morzsamenü, téma-váltó, tartalomjegyzék gomb)
   - lecke fejléc a tantervből (cím, szint, témakör, összefoglaló, előismeretek)
   - dobozok címkéi, feladatok számozása, nehézségi csillagok
   - számeredmény-ellenőrző (.check)
   - KaTeX automatikus renderelés ($…$, $$…$$, \(…\), \[…\])
   - tartalomjegyzék, előző/következő lecke, "Megtanultam" (localStorage)
   ========================================================================== */
(function () {
  'use strict';
  const C = window.CURRICULUM || { levels: [], topics: [], lessons: [] };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privát mód */ } },
  };
  const DONE_KEY = 'fizika.done';
  const getDone = () => new Set(store.get(DONE_KEY, []));
  const setDone = s => store.set(DONE_KEY, [...s]);

  // ---------- téma ----------
  const savedTheme = store.get('fizika.theme', null);
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme')
      || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    store.set('fizika.theme', next);
  }

  const ICON = {
    logo: '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="3.2" fill="var(--accent)"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8" transform="rotate(-60 16 16)"/></svg>',
    theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    toc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  };

  const byId = Object.fromEntries((C.lessons || []).map(l => [l.id, l]));
  const levelOf = id => (C.levels || []).find(l => l.id === id) || { id, name: id };
  const topicOf = id => (C.topics || []).find(t => t.id === id) || { id, name: id, color: '#888' };
  const isLesson = document.body.hasAttribute('data-lesson');
  const ROOT = isLesson ? '../../' : '';
  const hrefOf = l => `${ROOT}lessons/${l.level}/${l.id}.html`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function header(crumbsHtml) {
    const h = document.createElement('header');
    h.className = 'site-header';
    h.innerHTML = `<div class="inner">
      <a class="brand" href="${ROOT}index.html">${ICON.logo}<span class="brand-text">Fizika</span></a>
      <nav class="crumbs">${crumbsHtml || ''}</nav>
      <button class="icon-btn theme-btn" type="button" title="Világos/sötét téma" aria-label="Téma váltása">${ICON.theme}</button>
      ${isLesson ? `<button class="icon-btn toc-btn" type="button" title="Tartalom" aria-label="Tartalomjegyzék">${ICON.toc}</button>` : ''}
    </div>`;
    document.body.prepend(h);
    h.querySelector('.theme-btn').addEventListener('click', toggleTheme);
    const tb = h.querySelector('.toc-btn');
    if (tb) tb.addEventListener('click', () => document.body.classList.toggle('toc-open'));
  }

  // ---------- dobozok ----------
  const BOX_KIND = {
    def: 'Definíció', law: 'Törvény', example: 'Kidolgozott példa', note: 'Megjegyzés', warn: 'Gyakori hiba',
    caution: 'Vigyázat!', experiment: 'Kísérlet', history: 'Érdekesség', math: 'Matematikai eszköz',
  };
  function decorateBoxes(root) {
    root.querySelectorAll('.box').forEach(b => {
      if (b.querySelector(':scope > .box-title')) return;
      const kindKey = Object.keys(BOX_KIND).find(k => b.classList.contains(k)) || 'note';
      const kind = b.getAttribute('data-kind') || BOX_KIND[kindKey];
      const name = b.getAttribute('data-title');
      const t = document.createElement('div'); t.className = 'box-title';
      t.innerHTML = `<span class="kind">${esc(kind)}</span>${name ? `<span class="name">${esc(name)}</span>` : ''}`;
      b.prepend(t);
    });
  }
  function decorateExercises(root) {
    let n = 0;
    root.querySelectorAll('.exercise').forEach(ex => {
      n++;
      if (ex.querySelector(':scope > .exercise-head')) return;
      const d = Math.max(0, Math.min(5, parseInt(ex.getAttribute('data-difficulty') || '0', 10)));
      const head = document.createElement('div'); head.className = 'exercise-head';
      const stars = d ? `<span class="stars" title="Nehézség: ${d}/5">${'★'.repeat(d)}<span class="off">${'★'.repeat(5 - d)}</span></span>` : '';
      const name = ex.getAttribute('data-title');
      head.innerHTML = `<span>${n}. feladat${name ? ' – ' + esc(name) : ''}</span>${stars}`;
      ex.prepend(head);
    });
    root.querySelectorAll('details.hint, details.solution').forEach(d => {
      if (!d.querySelector(':scope > summary')) {
        const s = document.createElement('summary');
        s.textContent = d.classList.contains('hint') ? 'Tipp' : 'Megoldás';
        d.prepend(s);
      }
    });
  }

  // ---------- számeredmény-ellenőrzés ----------
  // <div class="check" data-answer="12.5" data-tol="2%" data-unit="\mathrm{m/s}" data-label="v ="></div>
  function parseNum(s) {
    s = String(s).trim().replace(/\s/g, '').replace(',', '.').replace(/[×x]10\^?/i, 'e').replace('−', '-');
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return parseFloat(s);
    if (/^[-+]?\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); }
    return NaN;
  }
  function setupChecks(root) {
    root.querySelectorAll('.check').forEach(c => {
      if (c.querySelector('input')) return;
      const ans = parseFloat(c.getAttribute('data-answer'));
      const tolS = c.getAttribute('data-tol') || '1%';
      const unit = c.getAttribute('data-unit');
      const label = c.getAttribute('data-label');
      if (label) { const l = document.createElement('span'); l.className = 'tex'; l.textContent = label; c.appendChild(l); renderInline(l, checkLabel(label)); }
      const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.placeholder = 'eredmény'; inp.setAttribute('aria-label', 'Eredmény');
      c.appendChild(inp);
      if (unit) { const u = document.createElement('span'); renderInline(u, unit); c.appendChild(u); }
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Ellenőrzés';
      const out = document.createElement('span'); out.className = 'verdict'; out.setAttribute('aria-live', 'polite');
      c.append(btn, out);
      const go = () => {
        const v = parseNum(inp.value);
        if (isNaN(v)) { out.className = 'verdict bad'; out.textContent = 'Számot adj meg (pl. 12,5 vagy 3.2e-4).'; return; }
        const tol = tolS.endsWith('%') ? Math.abs(ans) * parseFloat(tolS) / 100 : parseFloat(tolS);
        const ok = Math.abs(v - ans) <= tol + 1e-12;
        out.className = 'verdict ' + (ok ? 'ok' : 'bad');
        out.textContent = ok ? '✓ Helyes!' : '✗ Nem egészen – próbáld újra, vagy nézd meg a tippet.';
      };
      btn.addEventListener('click', go);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }
  // „a) ”, „b)\ ” stb. részkérdés-előtag: álló betűvel, megtartott szóközzel
  function checkLabel(tex) {
    return String(tex).replace(/^\s*([a-z]\))\s*(?:(?:\\[ ,;:]|\\quad|~)\s*)*/, (m, a, i, str) => '\\text{' + a + '}' + (m.length === str.length ? '' : '\\; '));
  }
  function renderInline(node, tex) {
    if (window.katex) { try { window.katex.render(tex, node, { throwOnError: false, strict: 'ignore', macros: MACROS }); return; } catch (e) { } }
    node.textContent = tex;
  }

  function renderMath(root) {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
      ],
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
      ignoredClasses: ['fig-label', 'no-math'],
      throwOnError: false,
      strict: 'ignore',
      macros: MACROS,
    });
  }
  // rövid szövegközi képlet ne törjön ketté a sor végén (pl. „g =” | „9,81 N/kg”): az egész képlet a következő sorba kerül.
  // Csak a keskeny képletek (≤ 180 px, a mobilhasáb fele alatt) – ezek nem okozhatnak túlcsordulást; táblázatban nem
  // (ott a cella szélességét növelné).
  function keepShortMath(root) {
    const ks = [...root.querySelectorAll('.katex')].filter(k => !k.closest('.katex-display,table,.fig-label,.fig-controls,.check'));
    const w = ks.map(k => [...k.getClientRects()].reduce((s, r) => s + r.width, 0));
    ks.forEach((k, i) => { if (w[i] > 0 && w[i] <= 180) k.classList.add('nobr'); });
  }
  // közös makrók minden leckéhez
  const MACROS = {
    '\\unit': '\\,\\mathrm{#1}',
    '\\liter': '\\mkern6mu\\mathrm{l}',   // liter: szélesebb köz, hogy az „1000 l” ne olvasódjon 10001-nek
    '\\dd': '\\mathrm{d}',
    '\\e': '\\mathrm{e}',
    '\\vv': '\\vec{#1}',
    '\\abs': '\\left|#1\\right|',
    '\\avg': '\\langle #1\\rangle',
  };
  window.FIZ_MACROS = MACROS;

  // ---------- lecke oldal ----------
  function lessonPage() {
    const id = document.body.getAttribute('data-lesson');
    const L = byId[id];
    const lvl = L ? levelOf(L.level) : null, top = L ? topicOf(L.topic) : null;
    header(L ? `<a href="${ROOT}index.html#${L.level}">${esc(L.level)} · ${esc(lvl.name)}</a> › <span>${esc(top.name)}</span>` : '');

    const art = document.querySelector('article.lesson') || document.querySelector('main') || document.body;
    // elrendezés: <div class="layout"><article/><nav class="toc"/></div>
    const layout = document.createElement('div'); layout.className = 'layout';
    art.parentNode.insertBefore(layout, art); layout.appendChild(art);
    const toc = document.createElement('nav'); toc.className = 'toc'; toc.setAttribute('aria-label', 'Tartalom');
    layout.appendChild(toc);
    const scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim);
    scrim.addEventListener('click', () => document.body.classList.remove('toc-open'));

    // fejléc
    const head = document.createElement('header'); head.className = 'lesson-head';
    const title = L ? L.title : (document.title || '');
    if (L) document.title = `${L.title} – Fizika ${L.level}`;
    const tc = top ? top.color : 'var(--fg-muted)';
    head.innerHTML = `<div class="meta">
        ${L ? `<a class="chip" href="${ROOT}index.html#${L.level}">${esc(L.level)} · ${esc(lvl.name)}</a>` : ''}
        ${top ? `<span class="chip" style="color:${tc}"><span class="dot"></span>${esc(top.name)}</span>` : ''}
        ${L && L.minutes ? `<span class="chip">kb. ${L.minutes} perc</span>` : ''}
      </div>
      <h1>${esc(title)}</h1>
      ${L && L.summary ? `<p class="lead">${esc(L.summary)}</p>` : ''}`;
    const existingH1 = art.querySelector(':scope > h1');
    if (existingH1) existingH1.remove();
    art.prepend(head);

    // előismeretek
    if (L && L.prereqs && L.prereqs.length) {
      const done = getDone();
      const box = document.createElement('aside'); box.className = 'prereq';
      box.innerHTML = `<div class="prereq-title">Előismeretek – ezekre épít a lecke</div><ul>${L.prereqs.map(pid => {
        const p = byId[pid]; if (!p) return '';
        return `<li><a href="${hrefOf(p)}">${esc(p.title)}</a> <span class="chip" style="font-size:.72rem;padding:0 .45em">${esc(p.level)}</span>${done.has(p.id) ? ' <span class="done" title="megtanultad">✓</span>' : ''}</li>`;
      }).join('')}</ul>`;
      head.after(box);
    }

    decorateBoxes(art);
    decorateExercises(art);
    setupChecks(art);

    // tartalomjegyzék
    const hs = [...art.querySelectorAll('h2')];
    hs.forEach((h, i) => { if (!h.id) h.id = 's' + (i + 1); });
    toc.innerHTML = `<div class="toc-title">Tartalom</div><ol>${hs.map(h => `<li><a href="#${h.id}">${esc(h.textContent)}</a></li>`).join('')}</ol>`;
    toc.addEventListener('click', e => { if (e.target.closest('a')) document.body.classList.remove('toc-open'); });
    const links = [...toc.querySelectorAll('a')];
    if ('IntersectionObserver' in window && hs.length) {
      const vis = new Map();
      const io = new IntersectionObserver(es => {
        es.forEach(e => vis.set(e.target.id, e.isIntersecting));
        let cur = null;
        for (const h of hs) { if (h.getBoundingClientRect().top < window.innerHeight * 0.35) cur = h.id; }
        links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + cur));
      }, { rootMargin: '0px 0px -60% 0px' });
      hs.forEach(h => io.observe(h));
    }

    // lábléc: megtanultam + lapozó
    if (L) {
      const idx = C.lessons.findIndex(x => x.id === id);
      const prev = C.lessons[idx - 1], next = C.lessons[idx + 1];
      const foot = document.createElement('footer'); foot.className = 'lesson-foot';
      foot.innerHTML = `<div class="done-row"><button class="btn done-btn" type="button"></button><span class="done-note" style="color:var(--fg-muted);font-size:.9rem"></span></div>
        <nav class="pager">
          ${prev ? `<a class="prev" href="${hrefOf(prev)}"><span class="dir">← Előző</span><span class="t">${esc(prev.title)}</span></a>` : '<span></span>'}
          ${next ? `<a class="next" href="${hrefOf(next)}"><span class="dir">Következő →</span><span class="t">${esc(next.title)}</span></a>` : ''}
        </nav>`;
      art.appendChild(foot);
      const btn = foot.querySelector('.done-btn'), note = foot.querySelector('.done-note');
      const sync = () => {
        const d = getDone().has(id);
        btn.textContent = d ? '✓ Megtanultam' : 'Megjelölöm: megtanultam';
        btn.classList.toggle('primary', d);
        note.textContent = d ? 'A térképen zöld pipa jelzi.' : '';
      };
      btn.addEventListener('click', () => { const s = getDone(); s.has(id) ? s.delete(id) : s.add(id); setDone(s); sync(); });
      sync();
    }
    renderMath(art);
    keepShortMath(art);
  }

  // ---------- nyitóoldal ----------
  function homePage() {
    header('');
    const main = document.getElementById('home');
    const done = getDone();
    const lessons = C.lessons || [];
    const avail = lessons.filter(l => l.available);
    const doneCount = lessons.filter(l => done.has(l.id)).length;
    const topics = C.topics || [];
    const stateFilter = store.get('fizika.filter', { topics: [], q: '' });

    main.innerHTML = `
      <section class="hero">
        <h1>Fizika – az alapoktól a diákolimpiáig</h1>
        <p>Öt szinten felépülő tananyag. Minden lecke csak azokra az ismeretekre épít, amelyek a korábbi leckékben – vagy alacsonyabb szinten – már szerepeltek, a szükséges matematikát is beleértve. Haladj sorban, vagy ugorj be ott, ahol a tudásod tart.</p>
        <div class="stats">
          <div><b>${lessons.length}</b>lecke a tantervben</div>
          <div><b>${avail.length}</b>elkészült</div>
          <div><b class="done-count">${doneCount}</b>megtanultad</div>
        </div>
        <div class="progressbar" title="Haladás"><span style="width:${lessons.length ? (100 * doneCount / lessons.length).toFixed(1) : 0}%"></span></div>
      </section>
      <div class="toolbar">
        <input type="search" placeholder="Keresés a leckék között…" aria-label="Keresés" value="${esc(stateFilter.q || '')}">
        <nav class="level-jump" aria-label="Szintek">${(C.levels || []).map(lv => `<a class="chip" href="#${esc(lv.id)}" title="${esc(lv.name)}">${esc(lv.id)}</a>`).join('')}</nav>
        <div class="chips">${topics.map(t => `<button class="chip filter-chip" type="button" data-topic="${esc(t.id)}" aria-pressed="${stateFilter.topics.includes(t.id)}" style="color:${t.color}"><span class="dot"></span><span style="color:var(--fg)">${esc(t.name)}</span></button>`).join('')}</div>
      </div>
      ${(C.levels || []).map(lv => {
        const ls = lessons.filter(l => l.level === lv.id);
        return `<section class="level" id="${esc(lv.id)}">
          <div class="level-head"><span class="level-badge">${esc(lv.id)}</span><h2>${esc(lv.name)}</h2><span style="color:var(--fg-faint);font-size:.9rem">${esc(lv.audience || '')} · ${ls.length} lecke</span></div>
          <p class="level-desc">${esc(lv.description || '')}${lv.mathAssumed ? `<span class="math-assumed">Belépő matematika: ${esc(lv.mathAssumed)}</span>` : ''}</p>
          <div class="lesson-grid">${ls.map((l, i) => card(l, i, done)).join('')}</div>
        </section>`;
      }).join('')}`;
    function card(l, i, done) {
      const t = topicOf(l.topic);
      const inner = `<span class="top"><span class="topic">${esc(t.name)}</span><span>${l.available ? (done.has(l.id) ? '<span class="done-mark">✓ kész</span>' : '') : 'hamarosan'}</span></span>
        <span class="title">${esc(l.title)}</span><span class="sum">${esc(l.summary || '')}</span>`;
      const attrs = `class="lcard${l.available ? '' : ' soon'}" style="--tc:${t.color}" data-topic="${esc(l.topic)}" data-search="${esc((l.title + ' ' + (l.summary || '') + ' ' + (l.concepts || []).join(' ')).toLowerCase())}"`;
      return l.available ? `<a ${attrs} href="${hrefOf(l)}">${inner}</a>` : `<div ${attrs}>${inner}</div>`;
    }
    const q = main.querySelector('input[type=search]');
    const chips = [...main.querySelectorAll('.filter-chip')];
    const apply = () => {
      const sel = chips.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.topic);
      const s = q.value.trim().toLowerCase();
      main.querySelectorAll('.lcard').forEach(c => {
        const ok = (!sel.length || sel.includes(c.dataset.topic)) && (!s || c.dataset.search.includes(s));
        c.classList.toggle('hidden', !ok);
      });
      store.set('fizika.filter', { topics: sel, q: q.value });
    };
    chips.forEach(c => c.addEventListener('click', () => { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); apply(); }));
    q.addEventListener('input', apply);
    apply();
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (isLesson) lessonPage(); else if (document.getElementById('home')) homePage();
  });
})();
