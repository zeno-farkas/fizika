/* ==========================================================================
   core.js – a leckeoldalak és a nyitóoldal közös kerete.
   - fejléc (tananyag-oldalsáv gomb, vissza a térképhez, morzsamenü, haladás átvitele, téma-váltó, tartalomjegyzék gomb)
   - bal oldalsáv: a teljes tanterv szintenként és témakörönként, kereséssel; jobb oldalon tartalomjegyzék
   - lecke fejléc a tantervből (cím, szint, témakör, perc, bevezető mondat, előismeretek)
   - dobozok címkéi (az „Összefoglalás” szakasz automatikusan dobozba kerül), feladatok számozása,
     nehézségi csillagok, „✓ megoldva” jelzés
   - lábléc: „Megtanultam”, erre a leckére épülő leckék, előző/következő lecke
   - válaszellenőrzés: számeredmény (.check), szöveges válasz (.check[data-type=text]),
     feleletválasztós kérdés (ul.mc)
   - KaTeX automatikus renderelés ($…$, $$…$$, \(…\), \[…\]), a képlet melletti rag/írásjel hozzáragasztása
   - nyitóoldal: szintkártyák, keresés, témakörszűrő, sorrend / témakör szerinti csoportosítás
   - haladás átvitele másik eszközre: assets/js/sync.js (igény szerint betöltve)
   Tárolás (localStorage, JSON értékek):
     fizika.done   – a megtanult leckék teljes azonosítói (tömb)
     fizika.solved – {teljes leckeazonosító: [a megoldott feladatok data-key értékei, növekvő sorrendben]}
     fizika.theme, fizika.filter – megjelenítési beállítások
   ========================================================================== */
(function () {
  'use strict';
  const C = window.CURRICULUM || { levels: [], topics: [], lessons: [] };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    // true, ha sikerült menteni (betelt vagy tiltott tárhelynél false)
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };
  const SAVE_FAIL = 'a böngésző nem engedte menteni (betelt vagy tiltott a tárhely)';
  const DONE_KEY = 'fizika.done';
  const SOLVED_KEY = 'fizika.solved';
  // Mikor számít egy feladat megoldottnak: 'all' = minden részkérdése (.check, ul.mc) helyes; 'any' = legalább egy.
  const SOLVE_RULE = 'all';
  // Ellenőrzés nélküli feladatnál „Megoldottam” gomb a megoldás első kinyitása után (alapból kikapcsolva).
  const SELF_MARK = false;
  const getDone = () => { const v = store.get(DONE_KEY, []); return new Set(Array.isArray(v) ? v : []); };
  const setDone = s => store.set(DONE_KEY, [...s]);
  const solvedObj = () => { const v = store.get(SOLVED_KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  // {leckeazonosító: Set(data-key)}
  function getSolved() {
    const out = {};
    for (const [id, ks] of Object.entries(solvedObj())) if (Array.isArray(ks)) out[id] = new Set(ks.filter(k => Number.isInteger(k)));
    return out;
  }
  // a tárolt értéket újraolvassa (másik fül / szinkron is írhatta), hozzáadja a kulcsot, rendezve visszaírja.
  // Visszaad: true = a kulcs el van mentve (most vagy korábban), false = nem sikerült menteni.
  function addSolved(id, key) {
    const o = solvedObj();
    const s = new Set((Array.isArray(o[id]) ? o[id] : []).filter(k => Number.isInteger(k)));
    if (s.has(key)) return true;
    s.add(key);
    o[id] = [...s].sort((a, b) => a - b);
    return store.set(SOLVED_KEY, o);
  }
  const progressChanged = () => document.dispatchEvent(new CustomEvent('fizika:progress'));

  // ---------- téma ----------
  const savedTheme = store.get('fizika.theme', null);
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
  const currentTheme = () => document.documentElement.getAttribute('data-theme')
    || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function toggleTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    store.set('fizika.theme', next);
  }

  const ICON = {
    logo: '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="3.2" fill="var(--accent)"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="var(--accent)" stroke-width="1.8" transform="rotate(-60 16 16)"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="12" height="9" rx="1.5"/><path d="M1 16h14"/><rect x="16" y="8" width="6" height="12" rx="1.5"/><path d="M18.5 17h1"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    // tartalomjegyzék: pontozott lista (a ☰ tananyag-gombtól megkülönböztethető)
    toc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/></svg>',
  };

  const byId = Object.fromEntries((C.lessons || []).map(l => [l.id, l]));
  const levelOf = id => (C.levels || []).find(l => l.id === id) || { id, name: id };
  // a témakör színe CSS-változó (--t-<id>, style.css), így világos és sötét témában is olvasható
  const topicOf = id => {
    const t = (C.topics || []).find(x => x.id === id) || { id, name: id };
    return Object.assign({}, t, { color: `var(--t-${t.id}, var(--fg-muted))` });
  };
  const isLesson = document.body.hasAttribute('data-lesson');
  const ROOT = isLesson ? '../../' : '';
  const hrefOf = l => `${ROOT}leckek/${l.level}/${l.id}.html`;
  // licencsor: minden lecke alján (a főoldalon az index.html láblécében áll)
  const SITE_CREDIT = `<p class="site-credit">A tananyag közkincs (Public Domain, CC0 1.0): szabadon másolható, átdolgozható és felhasználható. <a href="${ROOT}impresszum.html">Impresszum és licenc</a></p>`;
  // keresés: kisbetű, ékezet nélkül („hajitas” = „hajítás”)
  const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // link egy leckére – ha még nem kész (nem „ready”), nem link, hanem halvány „(készül)” felirat.
  // inner: HTML, vagy függvény (planned → HTML), ha a „készül” jelzést maga akarja elhelyezni.
  function pageLink(l, cls, inner) {
    const planned = !l.available;
    const body = typeof inner === 'function' ? inner(planned) : inner + (planned ? ' <span class="planned-note">(készül)</span>' : '');
    return planned
      ? `<span class="${cls ? cls + ' ' : ''}planned" title="készül">${body}</span>`
      : `<a${cls ? ` class="${cls}"` : ''} href="${hrefOf(l)}">${body}</a>`;
  }

  // A lecke szövegében kézzel írt link még nem kész leckére (vagy hiányzó fájlra, ha a tantervben szerepel):
  // a pageLink-hez hasonlóan nem link, hanem „készül” jelzésű felirat. Ha a cél elkészül, újra link lesz.
  function neutralizePlannedLinks(root) {
    root.querySelectorAll('a[href]').forEach(a => {
      const m = /(?:^|\/)(L\d-[^/#?]+)\.html(?:[#?]|$)/.exec(a.getAttribute('href') || '');
      const l = m && byId[m[1]];
      if (!l || l.available) return;
      const sp = document.createElement('span');
      sp.className = 'planned planned-link'; sp.title = 'készül – a lecke még nem érhető el';
      while (a.firstChild) sp.appendChild(a.firstChild);
      a.replaceWith(sp);
    });
  }

  // ---------- haladás átvitele (assets/js/sync.js, igény szerint betöltve) ----------
  const Sync = {
    loaded: null,
    loadScript(src) {
      return new Promise((res, rej) => {
        const s = document.createElement('script'); s.src = src;
        s.onload = res; s.onerror = () => rej(new Error('nem tölthető be: ' + src));
        document.head.append(s);
      });
    },
    load() {
      // a QR-könyvtár nem kötelező: ha nem töltődik be, a párbeszéd QR nélkül (linkkel) működik
      if (!this.loaded) this.loaded = Promise.all([
        window.FizikaSync ? null : this.loadScript(ROOT + 'assets/js/sync.js'),
        window.qrcode ? null : this.loadScript(ROOT + 'assets/vendor/qrcode-generator/qrcode.js').catch(() => null),
      ]).then(() => {
        const S = window.FizikaSync;
        if (!S || typeof S.setup !== 'function') throw new Error('a FizikaSync nem érhető el');
        S.setup({ root: ROOT, lessons: C.lessons || [], store: { doneKey: DONE_KEY, solvedKey: SOLVED_KEY }, isLesson: id => !!byId[id] });
        return S;
      });
      return this.loaded;
    },
    run(what) {
      this.load().then(S => {
        const fn = S[what === 'open' ? 'open' : 'importFromHash'];
        if (typeof fn !== 'function') throw new Error('hiányzó függvény: ' + what);
        return fn.call(S);
      }).catch(e => {
        const loadFail = !window.FizikaSync;   // a szkript maga nem töltődött be (hálózat) – frissítés segíthet
        this.loaded = null;
        if (window.console) console.error('[fizika] sync: ' + (e && e.message));
        // félbemaradt párbeszéd és a #haladas=… cím ne maradjon ott (újratöltéskor ne jöjjön újra a hiba)
        const dlg = document.getElementById('sync-dialog'); if (dlg) dlg.remove();
        if (/^#haladas=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e2) { /* régi böngésző */ } }
        alert(loadFail
          ? 'A haladás átvitele most nem tölthető be. Frissítsd az oldalt, és próbáld újra.'
          : 'A haladás átvitele nem sikerült: ' + ((e && e.message) || 'ismeretlen hiba') + '.');
      });
    },
  };
  const syncHash = () => { if (/^#haladas=\d/.test(location.hash)) Sync.run('hash'); };

  // ---------- fiókok: bal = tananyag (.sidebar), jobb = tartalomjegyzék (.toc) ----------
  // Egyszerre legfeljebb egy fiók van nyitva; a sötétítő (.scrim) közös, az Esc bezárja.
  // Billentyűzet: nyitáskor a fókusz a fiók első elemére kerül, a mögötte lévő oldal addig „inert”
  // (Tab nem jut a sötétítő mögé); záráskor a fókusz visszatér a nyitó gombra.
  const DRAWER_EL = { nav: 'sidebar', toc: 'toc' };
  const DRAWER_BTN = { nav: '.nav-btn', toc: '.toc-btn' };
  let inerted = [];
  // kbd: billentyűzetről nyitották → az első elem (kereső / első fejezet) kap fókuszt; érintésnél / egérnél
  // maga a fiók (a telefon billentyűzete így nem ugrik fel)
  function setDrawer(which, restoreFocus = true, kbd = false) {           // null | 'nav' | 'toc'
    const prev = openDrawer();
    const b = document.body;
    b.classList.toggle('nav-open', which === 'nav');
    b.classList.toggle('toc-open', which === 'toc');
    const nb = document.querySelector('.nav-btn'); if (nb) nb.setAttribute('aria-expanded', String(which === 'nav'));
    const tb = document.querySelector('.toc-btn'); if (tb) tb.setAttribute('aria-expanded', String(which === 'toc'));
    inerted.forEach(e => { e.inert = false; });
    inerted = [];
    const drawer = which ? document.getElementById(DRAWER_EL[which]) : null;
    if (drawer) {
      // a fiókon kívül minden inert: a body többi gyereke és a .layout többi oszlopa
      const layout = drawer.parentElement;
      inerted = [...b.children, ...(layout ? layout.children : [])]
        .filter(e => e !== drawer && e !== layout && !e.contains(drawer) && !e.matches('script, .scrim, dialog') && !e.inert);
      inerted.forEach(e => { e.inert = true; });
      const first = kbd ? drawer.querySelector('input, a[href]') : drawer;
      if (first === drawer) drawer.tabIndex = -1;
      if (first) requestAnimationFrame(() => first.focus({ preventScroll: true }));
    }
    if (prev && prev !== which && restoreFocus) {
      const old = document.getElementById(DRAWER_EL[prev]), ae = document.activeElement;
      const btn = document.querySelector(DRAWER_BTN[prev]);
      if (btn && (!ae || ae === b || (old && old.contains(ae)))) btn.focus({ preventScroll: true });
    }
  }
  const openDrawer = () => document.body.classList.contains('nav-open') ? 'nav' : document.body.classList.contains('toc-open') ? 'toc' : null;
  const toggleDrawer = (which, kbd) => setDrawer(openDrawer() === which ? null : which, true, kbd);
  // ha a képernyő kiszélesedik, a fiók rácsoszloppá válik: a nyitott állapot (és az inert) megszűnik
  if (window.matchMedia) ['(max-width: 1359px)', '(max-width: 1060px)'].forEach(q => {
    const mq = matchMedia(q);
    const h = () => { if (openDrawer()) setDrawer(null, false); };
    if (mq.addEventListener) mq.addEventListener('change', h); else if (mq.addListener) mq.addListener(h);
  });

  function header(crumbsHtml) {
    const h = document.createElement('header');
    h.className = 'site-header';
    h.innerHTML = `<div class="inner">
      ${isLesson ? `<button class="icon-btn nav-btn" type="button" title="Tananyag" aria-label="Tananyag: az összes lecke" aria-expanded="false" aria-controls="sidebar">${ICON.menu}</button>` : ''}
      <a class="brand" href="${ROOT}index.html">${ICON.logo}<span class="brand-text">Fizika</span></a>
      <nav class="crumbs">${crumbsHtml || ''}</nav>
      <button class="icon-btn sync-btn" type="button" title="Haladás átvitele (telefon ↔ laptop)" aria-label="Haladás átvitele másik eszközre">${ICON.sync}</button>
      <button class="icon-btn theme-btn" type="button" title="Világos/sötét téma" aria-label="Téma váltása"></button>
      ${isLesson ? `<button class="icon-btn toc-btn" type="button" title="Tartalom" aria-label="Tartalomjegyzék" aria-expanded="false" aria-controls="toc">${ICON.toc}</button>` : ''}
    </div>`;
    document.body.prepend(h);
    const themeBtn = h.querySelector('.theme-btn');
    const setThemeIcon = () => { themeBtn.innerHTML = currentTheme() === 'dark' ? ICON.sun : ICON.moon; };
    setThemeIcon();
    themeBtn.addEventListener('click', () => { toggleTheme(); setThemeIcon(); });
    if (window.matchMedia) {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', setThemeIcon);
    }
    h.querySelector('.sync-btn').addEventListener('click', () => Sync.run('open'));
    const tb = h.querySelector('.toc-btn');
    if (tb) tb.addEventListener('click', e => toggleDrawer('toc', e.detail === 0));
    const nb = h.querySelector('.nav-btn');
    if (nb) nb.addEventListener('click', e => toggleDrawer('nav', e.detail === 0));
  }

  // ---------- dobozok ----------
  const BOX_KIND = {
    def: 'Definíció', law: 'Törvény', example: 'Kidolgozott példa', note: 'Megjegyzés', warn: 'Gyakori hiba',
    caution: 'Vigyázat!', experiment: 'Kísérlet', history: 'Érdekesség', math: 'Matematikai eszköz',
    summary: 'Összefoglalás', proof: 'Levezetés', method: 'Módszer',
  };
  function decorateBoxes(root) {
    root.querySelectorAll('.box').forEach(b => {
      // az automatikus összefoglaló-doboz fölött ott a „Összefoglalás” h2 – nem kell még egy felirat
      if (b.querySelector(':scope > .box-title') || b.classList.contains('auto-summary')) return;
      const kindKey = Object.keys(BOX_KIND).find(k => b.classList.contains(k)) || 'note';
      const kind = b.getAttribute('data-kind') || BOX_KIND[kindKey];
      const name = b.getAttribute('data-title');
      const t = document.createElement('div'); t.className = 'box-title';
      t.innerHTML = `<span class="kind">${esc(kind)}</span>${name ? `<span class="name">${esc(name)}</span>` : ''}`;
      b.prepend(t);
    });
  }
  // Az „Összefoglalás” című h2 utáni tartalom (a következő h2-ig, ill. a szakasz végéig) dobozba kerül.
  // A h2 marad (tartalomjegyzék). Nem csomagol, ha a tartalomban már van doboz, ábra vagy feladat.
  function autoSummaryBox(art) {
    const h = [...art.querySelectorAll('h2')].find(x => x.textContent.replace(/\s+/g, ' ').trim() === 'Összefoglalás');
    if (!h || h.closest('.box')) return;
    const nodes = [];
    for (let n = h.nextSibling; n && !(n.nodeType === 1 && n.tagName === 'H2'); n = n.nextSibling) nodes.push(n);
    const els = nodes.filter(n => n.nodeType === 1);
    if (!els.length || els.some(e => e.matches('.box, figure, .exercise, script') || e.querySelector('.box, figure, .exercise, script'))) return;
    const box = document.createElement('div'); box.className = 'box summary auto-summary';
    h.after(box);
    nodes.forEach(n => box.appendChild(n));
  }

  // ---------- feladatok ----------
  // feladatonkénti állapot: {key, nParts, got: Set(rész-elem), done, mark, self}
  const EX = new WeakMap();
  let lessonKey = null;       // a „fizika.solved”-ban használt leckeazonosító
  let printing = false;
  function markSolved(st) {
    if (st.done) return;
    st.done = true;
    if (lessonKey && !addSolved(lessonKey, st.key)) {
      st.mark.textContent = '✓ megoldva – ' + SAVE_FAIL;
      st.mark.classList.add('unsaved');
    }
    st.mark.hidden = false;
    if (st.self) st.self.hidden = true;
    progressChanged();
  }
  // egy részkérdés (.check vagy ul.mc) helyes válasza
  function partOk(part) {
    const ex = part.closest('.exercise'); const st = ex && EX.get(ex);
    if (!st) return;
    st.got.add(part);
    if (st.got.size >= (SOLVE_RULE === 'all' ? st.nParts : 1)) markSolved(st);
  }
  // ---------- forráscímke: a forrás neve kattintható, buborékban a teljes név ----------
  // [minta a címke elején, link szövege, teljes név, részletek a maradékból (opcionális)]
  const OLY = m => m ? `${m[1]}, ${m[3]}. ${m[2] === 'E' ? 'kísérleti' : 'elméleti'} feladat` : '';
  const SRC = [
    [/^KöMaL\b/, 'KöMaL', 'Középiskolai Matematikai és Fizikai Lapok',
      r => { const m = /^\s*([PMG])\.\s*(\d+)/.exec(r); return m ? `${{ P: 'P-jelű fizikafeladat', M: 'M-jelű mérési feladat', G: 'G-jelű gyakorlat' }[m[1]]}, sorszáma ${m[2]}` : ''; }],
    [/^GHV\s*333\b/, 'GHV 333', 'Gnädig Péter – Honyek Gyula – Vigh Máté: 333 furfangos feladat fizikából',
      r => { const m = /^\s*\/\s*(\d+)/.exec(r); return m ? `${m[1]}. feladat` : ''; }],
    [/^IdPhO\b/, 'IdPhO', 'International distributed Physics Olympiad – online verseny 2020-ban, az akkor elmaradt Nemzetközi Fizikai Diákolimpia helyett',
      r => OLY(/^\s*(\d{4})\s+([TE])(\d+)/.exec(r))],
    [/^IPhO\b/, 'IPhO', 'Nemzetközi Fizikai Diákolimpia (International Physics Olympiad)', r => OLY(/^\s*(\d{4})\s+([TE])(\d+)/.exec(r))],
    [/^EuPhO\b/, 'EuPhO', 'Európai Fizikai Diákolimpia (European Physics Olympiad)', r => OLY(/^\s*(\d{4})\s+([TE])(\d+)/.exec(r))],
    [/^APhO\b/, 'APhO', 'Ázsiai Fizikai Diákolimpia (Asian Physics Olympiad)', r => OLY(/^\s*(\d{4})\s+([TE])(\d+)/.exec(r))],
    [/^Eötvös\b/, 'Eötvös', 'Eötvös Loránd Fizikaverseny (Eötvös-verseny), az Eötvös Loránd Fizikai Társulat versenye',
      r => { const m = /^\s*(\d{4})(?:\s*\/\s*(\d+))?/.exec(r); return m ? `${m[1]}${m[2] ? `, ${m[2]}. feladat` : ''}` : ''; }],
    [/^OKTV\b/, 'OKTV', 'Országos Középiskolai Tanulmányi Verseny (fizika)',
      r => {
        const m = /^\s*(\d{4}\/\d{2})\s+(I{1,3})\.\s*kat\.\s*(?:(\d)\.\s*ford\.|(döntő))\s*(.*?)\s*(?:nyomán)?\s*$/.exec(r);
        if (!m) return '';
        const t = m[5].replace(/\.$/, ''), meres = /^M\d*$/.test(t);
        const y = +m[1].slice(0, 4), tanev = `${y}/${Math.floor((y + 1) / 100) * 100 + +m[1].slice(5)}`;
        return `${tanev}. tanév, ${m[2]}. kategória, ${m[3] ? m[3] + '. forduló' : 'döntő'}`
          + (t ? `, ${meres ? (t.length > 1 ? t.slice(1) + '. ' : '') + 'mérési feladat' : t + '. feladat'}` : '');
      }],
    [/^Mikola\b/, 'Mikola', 'Mikola Sándor Országos Tehetségkutató Fizikaverseny'],
    [/^Ortvay\b/, 'Ortvay', 'Ortvay Rudolf Nemzetközi Fizikai Problémamegoldó Verseny'],
    [/^klasszikus\b/, 'klasszikus', 'Klasszikus, sokszor feldolgozott feladattípus; konkrét versenyforrását nem jelöljük meg.'],
  ];
  function tagHtml(tag) {
    for (const [re, label, full, detail] of SRC) {
      const m = re.exec(tag); if (!m) continue;
      const rest = tag.slice(m[0].length);
      const lines = [full];
      const d = detail ? detail(rest) : '';
      if (d) lines.push(d);
      if (/\bnyomán\s*$/.test(tag)) lines.push('„nyomán”: az eredeti feladathoz képest módosítva vagy rövidítve.');
      return `<button type="button" class="src-link" aria-expanded="false" data-pop="${esc(lines.join('\n'))}">${esc(label)}</button>${esc(rest)}`;
    }
    return esc(tag);
  }
  let srcPop = null, srcBtn = null;
  function closeSrcPop() {
    if (!srcPop || srcPop.hidden) return;
    srcPop.hidden = true;
    if (srcBtn) { srcBtn.setAttribute('aria-expanded', 'false'); srcBtn.removeAttribute('aria-describedby'); }
    srcBtn = null;
  }
  function openSrcPop(btn) {
    if (!srcPop) {
      srcPop = document.createElement('div'); srcPop.className = 'src-pop'; srcPop.id = 'src-pop';
      srcPop.setAttribute('role', 'tooltip'); srcPop.hidden = true; document.body.appendChild(srcPop);
    }
    closeSrcPop();
    const [first, ...more] = btn.dataset.pop.split('\n');
    srcPop.innerHTML = `<strong>${esc(first)}</strong>` + more.map(l => `<span>${esc(l)}</span>`).join('');
    srcPop.hidden = false; srcBtn = btn;
    btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-describedby', 'src-pop');
    const r = btn.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const w = srcPop.offsetWidth, h = srcPop.offsetHeight;
    const left = Math.max(8, Math.min(r.left, vw - w - 8));
    const below = r.bottom + 8 + h <= window.innerHeight || r.top - 8 - h < 0;
    srcPop.style.left = (left + window.scrollX) + 'px';
    srcPop.style.top = ((below ? r.bottom + 8 : r.top - 8 - h) + window.scrollY) + 'px';
    srcPop.style.setProperty('--arrow-x', Math.max(10, Math.min(w - 10, r.left + r.width / 2 - left)) + 'px');
    srcPop.classList.toggle('above', !below);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.src-link');
    if (b) { e.preventDefault(); if (srcBtn === b) closeSrcPop(); else openSrcPop(b); return; }
    if (srcPop && !srcPop.contains(e.target)) closeSrcPop();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && srcBtn) { const b = srcBtn; closeSrcPop(); b.focus(); } });
  window.addEventListener('resize', closeSrcPop);

  function decorateExercises(root, lessonId) {
    lessonKey = lessonId || null;
    const solved = (lessonId && getSolved()[lessonId]) || new Set();
    let n = 0;
    root.querySelectorAll('.exercise').forEach(ex => {
      n++;
      if (ex.querySelector(':scope > .exercise-head')) return;
      // data-key: állandó azonosító (beszúráskor sem csúszik el); amíg nincs, a sorszám
      const key = parseInt(ex.dataset.key, 10) || n;
      if (!ex.id && !document.getElementById('f' + key)) ex.id = 'f' + key;
      const d = Math.max(0, Math.min(5, parseInt(ex.getAttribute('data-difficulty') || '0', 10)));
      const head = document.createElement('div'); head.className = 'exercise-head';
      const stars = d ? `<span class="stars" title="Nehézség: ${d}/5">${'★'.repeat(d)}<span class="off">${'★'.repeat(5 - d)}</span></span>` : '';
      const name = ex.getAttribute('data-title');
      const tag = ex.getAttribute('data-tag');
      head.innerHTML = `<span class="ex-num"><span class="n">${n}. feladat</span>${name ? ' – ' + esc(name) : ''}</span>${stars}`
        + `${tag ? `<span class="ex-tag">${tagHtml(tag)}</span>` : ''}<span class="solved" hidden>✓ megoldva</span>`;
      ex.prepend(head);
      const st = { key, nParts: ex.querySelectorAll('.check, ul.mc').length, got: new Set(), done: solved.has(key), mark: head.querySelector('.solved'), self: null };
      st.mark.hidden = !st.done;
      EX.set(ex, st);
      const sol = ex.querySelector('details.solution');
      if (SELF_MARK && st.nParts === 0 && sol) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn self-mark'; b.textContent = 'Megoldottam'; b.hidden = true;
        sol.after(b); st.self = b;
        sol.addEventListener('toggle', () => { if (sol.open && !st.done && !printing) b.hidden = false; });
        b.addEventListener('click', () => markSolved(st));
      }
    });
    root.querySelectorAll('details.hint, details.solution, details.more').forEach(d => {
      if (!d.querySelector(':scope > summary')) {
        const s = document.createElement('summary');
        s.textContent = d.classList.contains('hint') ? 'Tipp' : d.classList.contains('more') ? 'Kitekintés' : 'Megoldás';
        d.prepend(s);
      }
    });
  }

  // ---------- válaszellenőrzés ----------
  // <div class="check" data-answer="12.5" data-tol="2%" data-unit="\mathrm{m/s}" data-label="v ="></div>
  // <div class="check" data-type="text" data-answer="egyenes|egyenes vonal" data-label="a)"></div>
  function parseNum(s) {
    s = String(s).trim().replace(/\s/g, '').replace(',', '.').replace(/[×x]10\^?/i, 'e').replace('−', '-');
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return parseFloat(s);
    if (/^[-+]?\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); }
    return NaN;
  }
  // szöveges válasz: kisbetű, szélső szóközök le, belső szóközök egyre, záró pont le; az ékezet számít
  const normText = s => String(s).normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ').replace(/\.$/, '').trim();
  const MSG = {
    ok: 'Helyes! ✓',
    bad: 'Még nem jó – próbáld újra, vagy nézd meg a tippet.',
    nan: 'Ezt nem tudom számként értelmezni (pl. 12,5 · 3.2e-4 · 3/4).',
    empty: 'Írd be a választ.',
    mcBad: 'Nem ez a jó válasz – próbáld újra.',
  };
  function setupChecks(root) {
    root.querySelectorAll('.check').forEach(c => {
      if (c.querySelector('input')) return;
      const isText = c.getAttribute('data-type') === 'text';
      const raw = c.getAttribute('data-answer') || '';
      const alts = raw.split('|').map(normText);
      const ans = parseFloat(raw);
      const tolS = c.getAttribute('data-tol') || '1%';
      const unit = c.getAttribute('data-unit');
      const label = c.getAttribute('data-label');
      if (label) { const l = document.createElement('span'); l.className = 'tex'; l.textContent = label; c.appendChild(l); renderInline(l, checkLabel(label)); }
      const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = isText ? 'text' : 'decimal';
      inp.autocomplete = 'off'; inp.spellcheck = false;
      inp.placeholder = isText ? 'válasz' : 'eredmény'; inp.setAttribute('aria-label', isText ? 'Válasz' : 'Eredmény');
      c.appendChild(inp);
      if (unit) { const u = document.createElement('span'); renderInline(u, unit); c.appendChild(u); }
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary'; btn.textContent = 'Ellenőrzés';
      const out = document.createElement('span'); out.className = 'verdict'; out.setAttribute('aria-live', 'polite');
      c.append(btn, out);
      const go = () => {
        inp.classList.remove('ok', 'bad');
        let ok;
        if (isText) {
          const v = normText(inp.value);
          if (!v) { out.className = 'verdict info'; out.textContent = MSG.empty; return; }
          ok = alts.includes(v);
        } else {
          const v = parseNum(inp.value);
          if (isNaN(v)) { out.className = 'verdict info'; out.textContent = MSG.nan; return; }
          const tol = tolS.endsWith('%') ? Math.abs(ans) * parseFloat(tolS) / 100 : parseFloat(tolS);
          ok = Math.abs(v - ans) <= tol + 1e-12;
        }
        inp.classList.add(ok ? 'ok' : 'bad');
        out.className = 'verdict ' + (ok ? 'ok' : 'bad');
        out.textContent = ok ? MSG.ok : MSG.bad;
        if (ok) partOk(c);
      };
      btn.addEventListener('click', go);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }
  // feleletválasztós: <ul class="mc"><li data-correct>…</li><li data-why="…">…</li></ul>
  function setupMC(root) {
    root.querySelectorAll('ul.mc').forEach(ul => {
      if (ul.dataset.mcReady) return;
      ul.dataset.mcReady = '1';
      const fb = document.createElement('span'); fb.className = 'mc-fb'; fb.setAttribute('aria-live', 'polite');
      ul.after(fb);
      const lis = [...ul.children].filter(li => li.tagName === 'LI');
      lis.forEach(li => {
        li.setAttribute('role', 'button'); li.tabIndex = 0;
        const pick = () => {
          if (ul.classList.contains('answered')) return;
          const ok = li.hasAttribute('data-correct');
          li.classList.add(ok ? 'ok' : 'bad');
          if (ok) {
            ul.classList.add('answered'); ul.setAttribute('aria-disabled', 'true');
            lis.forEach(x => { x.tabIndex = -1; x.setAttribute('aria-disabled', 'true'); });
            fb.className = 'mc-fb ok'; fb.textContent = MSG.ok;
            partOk(ul);
          } else {
            const why = li.getAttribute('data-why');
            fb.className = 'mc-fb bad'; fb.textContent = MSG.mcBad + (why ? ' ' + why : '');
            if (why) renderMath(fb);
          }
        };
        li.addEventListener('click', pick);
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); pick(); } });
      });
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
    glueMath(root);
  }
  // A képlet utáni rag és írásjel (pl. „$x$-et.”, „$5\unit{m}$,”), ill. az előtte álló nyitójel („($x$”, „„$3$”) ne
  // törjön külön sorba: a képletet és a szomszédos jeleket egy span.nowrap-be tesszük. A képlet utolsó „atomja”
  // (.base) kivételével a többi atom egy törhető csoportba (span.kgrp) kerül, így a hosszú képlet belül (=, + után)
  // továbbra is törhet. (Chrome-ban az inline-block utáni törést a szülő white-space-e dönti el.)
  // Matematika app.js renderMath alapján. Ábrafeliratban, csúszkán, ellenőrzőben és kiemelt képletben nem fut.
  const GLUE_PRE = /[(\[„“"‘'«]+$/u;
  const GLUE_POST = /^(?:[-‑–][\p{L}]+)?(?:\u00a0[^\s\u00a0]+)?[.,;:!?)\]…”"'’»]*/u;
  function glueMath(root) {
    root.querySelectorAll('.katex').forEach(k => {
      if (k.closest('.katex-display,.fig-canvas,.fig-controls,.fig-label,.check,.exercise-head,.toc,.nowrap')) return;
      let host = k;   // az auto-render a képletet egy osztály nélküli <span>-be teszi
      while (host.parentNode && host.parentNode.tagName === 'SPAN' && !host.parentNode.className && host.parentNode.childNodes.length === 1) host = host.parentNode;
      const pv = host.previousSibling, nx = host.nextSibling;
      const mp = pv && pv.nodeType === 3 ? GLUE_PRE.exec(pv.data) : null;
      const mn = nx && nx.nodeType === 3 ? GLUE_POST.exec(nx.data) : null;
      if (!(mp && mp[0]) && !(mn && mn[0])) return;
      const wrap = document.createElement('span'); wrap.className = 'nowrap';
      host.before(wrap);
      if (mp && mp[0]) { wrap.append(document.createTextNode(mp[0])); pv.data = pv.data.slice(0, pv.data.length - mp[0].length); }
      wrap.append(host);
      if (mn && mn[0]) { wrap.append(document.createTextNode(mn[0])); nx.data = nx.data.slice(mn[0].length); }
      const html = k.querySelector(':scope > .katex-html');
      const bases = html ? [...html.children].filter(e => e.classList.contains('base')) : [];
      if (bases.length > 1) {
        const grp = document.createElement('span'); grp.className = 'kgrp';
        bases[0].before(grp);
        bases.slice(0, -1).forEach(b => grp.append(b));
      }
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
    '\\abs': '\\lvert #1\\rvert',    // egyforma magas szárak (a \\left|…\\right| a tartalomhoz igazodna: |a|·|\\vec b| eltérő)
    '\\avg': '\\langle #1\\rangle',
  };
  window.FIZ_MACROS = MACROS;

  // ---------- nyomtatás: minden tipp és megoldás látszódjon ----------
  const openedForPrint = new Set();
  window.addEventListener('beforeprint', () => {
    printing = true;
    document.querySelectorAll('details:not([open])').forEach(d => { d.open = true; openedForPrint.add(d); });
  });
  window.addEventListener('afterprint', () => {
    openedForPrint.forEach(d => { d.open = false; });
    openedForPrint.clear();
    printing = false;
  });

  // ---------- bal oldalsáv: a teljes tananyag ----------
  // <nav class="sidebar"> keresővel; szintenként <details class="nav-level"> (az aktuális nyitva),
  // benne témakörönként a leckék. Kész lecke: link (✓ ha megtanultad), készülő: halvány felirat.
  function buildSidebar(currentId) {
    const done = getDone();
    const cur = byId[currentId];
    const side = document.createElement('nav');
    side.className = 'sidebar'; side.id = 'sidebar'; side.setAttribute('aria-label', 'Tananyag');
    let html = '<div class="nav-search-wrap"><input class="nav-search" type="search" placeholder="Keresés a leckék között…" aria-label="Keresés a leckék között"></div>'
      + '<p class="nav-empty" hidden>Nincs találat.</p>';
    for (const lv of C.levels || []) {
      const ls = (C.lessons || []).filter(l => l.level === lv.id);
      if (!ls.length) continue;
      html += `<details class="nav-level" data-level="${esc(lv.id)}"${cur && cur.level === lv.id ? ' open' : ''}>`
        + `<summary><span class="lvl-num">${esc(lv.id)}</span><span class="lvl-name">${esc(lv.name)}</span><span class="lvl-prog" title="megtanult / elkészült leckék"></span></summary>`;
      for (const t of C.topics || []) {
        const tl = ls.filter(l => l.topic === t.id);
        if (!tl.length) continue;
        html += `<div class="nav-topic" style="--tc:${topicOf(t.id).color}"><div class="nav-topic-title"><span class="dot"></span>${esc(t.name)}</div>`
          + tl.map(l => {
            const dt = ` data-title="${esc(fold(l.title))}"`;
            if (!l.available) return `<span class="nav-lesson planned" title="készül"${dt}>${esc(l.title)}</span>`;
            const me = l.id === currentId;
            return `<a class="nav-lesson${me ? ' current' : ''}" href="${hrefOf(l)}"${me ? ' aria-current="page"' : ''} data-id="${esc(l.id)}"${dt}>`
              + `<span class="t">${esc(l.title)}</span><span class="done-mark" title="megtanultad"${done.has(l.id) ? '' : ' hidden'}>✓</span></a>`;
          }).join('') + '</div>';
      }
      html += '</details>';
    }
    side.innerHTML = html;
    paintSidebar(side);
    // keresés: a találatok szintjei kinyílnak; üres keresésnél a korábbi nyitottság visszaáll
    const q = side.querySelector('.nav-search');
    let saved = null;
    q.addEventListener('input', () => {
      const s = fold(q.value.trim());
      const levels = [...side.querySelectorAll('.nav-level')];
      let total = 0;
      if (s && !saved) saved = levels.map(d => d.open);
      levels.forEach((d, i) => {
        let any = false;
        d.querySelectorAll('.nav-topic').forEach(tp => {
          let tAny = false;
          tp.querySelectorAll('.nav-lesson').forEach(a => { const hit = !s || a.dataset.title.includes(s); a.classList.toggle('nav-hidden', !hit); tAny = tAny || hit; });
          tp.classList.toggle('nav-hidden', !tAny); any = any || tAny;
        });
        d.classList.toggle('nav-hidden', !any);
        if (any) total++;
        if (s) d.open = any; else if (saved) d.open = saved[i];
      });
      side.querySelector('.nav-empty').hidden = total > 0;
      if (!s) saved = null;
    });
    return side;
  }
  // ✓ jelek és szintenkénti „megtanult / kész” számlálók (betöltéskor és minden haladás-változáskor)
  function paintSidebar(side) {
    const done = getDone();
    side.querySelectorAll('a.nav-lesson').forEach(a => { const m = a.querySelector('.done-mark'); if (m) m.hidden = !done.has(a.dataset.id); });
    side.querySelectorAll('.nav-level').forEach(d => {
      const ready = (C.lessons || []).filter(l => l.level === d.dataset.level && l.available);
      const p = d.querySelector('.lvl-prog');
      if (p) p.textContent = ready.length ? ready.filter(l => done.has(l.id)).length + '/' + ready.length : '';
    });
  }
  // ha az aktuális lecke nem látszik az oldalsáv alsó részéig, az oldalsáv közepére görgetjük – csak az oldalsávon
  // belül, az oldal nem mozdul
  // A ragadós kereső és szintfejléc (--ns-h) alatti részben középre.
  function centerCurrent(side) {
    const wrap = side.querySelector('.nav-search-wrap');
    if (wrap) side.style.setProperty('--ns-h', wrap.offsetHeight + 'px');
    const c = side.querySelector('.nav-lesson.current');
    if (!c || side.scrollHeight <= side.clientHeight) return;
    let y = 0; for (let e = c; e && e !== side; e = e.offsetParent) y += e.offsetTop;
    if (y + c.offsetHeight < side.clientHeight * 0.75) return;
    const sum = c.closest('.nav-level') && c.closest('.nav-level').querySelector(':scope > summary');
    const top = (wrap ? wrap.offsetHeight : 0) + (sum ? sum.offsetHeight : 0);
    side.scrollTop = Math.max(0, y - top - (side.clientHeight - top) / 2 + c.offsetHeight / 2);
  }

  // ---------- lecke oldal ----------
  function lessonPage() {
    const id = document.body.getAttribute('data-lesson');
    const L = byId[id];
    const lvl = L ? levelOf(L.level) : null, top = L ? topicOf(L.topic) : null;
    header(L ? `<a href="${ROOT}index.html#${L.level}">${esc(L.level)} · ${esc(lvl.name)}</a> › <span>${esc(top.name)}</span>` : '');

    const art = document.querySelector('article.lesson') || document.querySelector('main') || document.body;
    neutralizePlannedLinks(art);
    // elrendezés: <div class="layout"><nav class="sidebar"/><article/><nav class="toc"/></div>
    const layout = document.createElement('div'); layout.className = 'layout';
    art.parentNode.insertBefore(layout, art);
    const side = buildSidebar(id);
    layout.append(side, art);
    const toc = document.createElement('nav'); toc.className = 'toc'; toc.id = 'toc'; toc.setAttribute('aria-label', 'Tartalom');
    layout.appendChild(toc);
    const scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim);
    scrim.addEventListener('click', () => setDrawer(null));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && openDrawer()) setDrawer(null); });
    side.addEventListener('click', e => { if (e.target.closest('a') && openDrawer()) setDrawer(null, false); });
    document.addEventListener('fizika:progress', () => paintSidebar(side));

    // fejléc: szint- és témakör-címke, perc, cím, bevezető mondat
    const head = document.createElement('header'); head.className = 'lesson-head';
    const title = L ? L.title : (document.title || '');
    if (L) document.title = `${L.title} – Fizika ${L.level}`;
    const blurb = L ? (L.blurb || L.summary) : '';
    head.innerHTML = `<div class="meta">
        ${L ? `<a class="chip level" href="${ROOT}index.html#${L.level}">${esc(L.level)} · ${esc(lvl.name)}</a>` : ''}
        ${top ? `<span class="chip topic-chip" style="--tc:${top.color}"><span class="dot"></span>${esc(top.name)}</span>` : ''}
        ${L && L.minutes ? `<span class="chip" title="becsült idő">≈ ${esc(L.minutes)} perc</span>` : ''}
      </div>
      <h1>${esc(title)}</h1>`;
    const existingH1 = art.querySelector(':scope > h1');
    if (existingH1) existingH1.remove();
    // saját bevezető (<p class="lead"> közvetlenül az article-ben) elsőbbséget kap a tanterv blurb-jével szemben
    const ownLead = art.querySelector(':scope > p.lead');
    if (ownLead) head.appendChild(ownLead);
    else if (blurb) { const p = document.createElement('p'); p.className = 'lead'; p.textContent = blurb; head.appendChild(p); }
    art.prepend(head);

    // előismeretek
    if (L && L.prereqs && L.prereqs.length) {
      const done = getDone();
      const box = document.createElement('aside'); box.className = 'prereq';
      box.innerHTML = `<div class="prereq-title">Előismeretek – ezekre épít a lecke</div><ul>${L.prereqs.map(pid => {
        const p = byId[pid]; if (!p) return '';
        return `<li>${pageLink(p, '', esc(p.title))} <span class="chip lvl-mini">${esc(p.level)}</span>${done.has(p.id) ? ' <span class="done" title="megtanultad">✓</span>' : ''}</li>`;
      }).join('')}</ul>`;
      head.after(box);
    }

    autoSummaryBox(art);
    decorateBoxes(art);
    decorateExercises(art, id);
    setupChecks(art);
    setupMC(art);
    // interaktív (csúszkás / gombos) ábra: keretet kap (style.css: figure.fig.has-params); a közös állapotú
    // (Fig.make share: …) csúszka nélküli társábra is, hogy a párok egyformán nézzenek ki
    {
      const figs = [...art.querySelectorAll('figure.fig')];
      const shareOf = f => [...f.querySelectorAll('.fig-canvas[data-share]')].map(c => c.dataset.share);
      const live = new Set();
      figs.forEach(f => { if (f.querySelector('.fig-controls')) shareOf(f).forEach(k => live.add(k)); });
      figs.forEach(f => { if (f.querySelector('.fig-controls') || shareOf(f).some(k => live.has(k))) f.classList.add('has-params'); });
    }

    // tartalomjegyzék
    const hs = [...art.querySelectorAll('h2')];
    hs.forEach((h, i) => { if (!h.id) h.id = 's' + (i + 1); });
    toc.innerHTML = `<div class="toc-title">Tartalom</div><ol>${hs.map(h => `<li><a href="#${h.id}">${esc(h.textContent)}</a></li>`).join('')}</ol>`;
    // fejezetre ugrás a fiókból: billentyűzetről a fókusz a fejezetcímre kerül (onnan folytatódik a Tab)
    toc.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || !openDrawer()) return;
      setDrawer(null, false);
      const h = document.getElementById(a.getAttribute('href').slice(1));
      if (h && e.detail === 0) { h.tabIndex = -1; requestAnimationFrame(() => h.focus({ preventScroll: true })); }
    });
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

    // lábléc: megtanultam, erre épülő leckék, lapozó
    if (L) {
      const idx = C.lessons.findIndex(x => x.id === id);
      const prev = C.lessons[idx - 1], next = C.lessons[idx + 1];
      const pagerInner = (isNext, l) => planned => {
        const word = (isNext ? 'Következő' : 'Előző') + (planned ? ' (készül)' : '');
        return `<span class="dir">${isNext ? word + ' →' : '← ' + word}</span><span class="t">${esc(l.title)}</span>`;
      };
      const succ = C.lessons.filter(x => (x.prereqs || []).includes(id));
      // a címekben gyakori a vessző: a leckék „ · ” jellel elválasztva, a készülők egyenként jelölve
      const succHtml = succ.length ? `<p class="successors"><span class="lbl">Erre a leckére épül:</span> ${succ.map(s => pageLink(s, '', esc(s.title))).join(' <span class="sep" aria-hidden="true">·</span> ')}</p>` : '';
      const foot = document.createElement('footer'); foot.className = 'lesson-foot';
      foot.innerHTML = `<div class="done-row"><button class="done-toggle" type="button" aria-pressed="false"></button><span class="done-note"></span></div>
        ${succHtml}
        <nav class="pager" aria-label="Lapozás a tantervben">
          ${prev ? pageLink(prev, 'prev', pagerInner(false, prev)) : '<span></span>'}
          ${next ? pageLink(next, 'next', pagerInner(true, next)) : ''}
        </nav>
        ${SITE_CREDIT}`;
      art.appendChild(foot);
      const btn = foot.querySelector('.done-toggle'), note = foot.querySelector('.done-note');
      const paint = () => {
        const d = getDone().has(id);
        btn.textContent = d ? '✓ Megtanultam' : 'Megjelölöm: megtanultam';
        btn.classList.toggle('is-done', d);
        btn.setAttribute('aria-pressed', String(d));
        note.textContent = d ? 'A térképen zöld pipa jelzi.' : '';
      };
      btn.addEventListener('click', () => {
        const s = getDone(); s.has(id) ? s.delete(id) : s.add(id);
        if (!setDone(s)) { note.textContent = 'Nem sikerült: ' + SAVE_FAIL + '.'; return; }
        paint(); progressChanged();
      });
      paint();
    }
    renderMath(art);
    keepShortMath(art);
    centerCurrent(side);
    // a feladat-azonosítók (#f3) és a fejezetcímek (#s2) csak most jöttek létre: a böngésző még nem tudott odagörgetni
    scrollToHash();
  }
  function scrollToHash() {
    if (!location.hash || /^#haladas=/.test(location.hash)) return;
    let t = null;
    try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* hibás %-kódolás */ }
    if (t) t.scrollIntoView();   // a scroll-margin-top / scroll-padding-top érvényesül
  }

  // ---------- nyitóoldal ----------
  // a szint rövid leírása: a tanterv „short” mezője, ennek hiányában a hosszú leírás első mondata
  const firstSentence = t => { const m = /^[\s\S]*?[.!?](?=\s+\p{Lu}|\s*$)/u.exec(String(t || '').trim()); return m ? m[0] : String(t || ''); };
  function homePage() {
    header('');
    document.documentElement.classList.add('home-page');
    const main = document.getElementById('home');
    const done = getDone();
    const solved = getSolved();
    const lessons = C.lessons || [];
    const avail = lessons.filter(l => l.available);
    const doneCount = lessons.filter(l => done.has(l.id)).length;
    const topics = (C.topics || []).map(t => topicOf(t.id));
    const stateFilter = Object.assign({ topics: [], q: '', group: 'order' }, store.get('fizika.filter', {}) || {});
    let group = stateFilter.group === 'topic' ? 'topic' : 'order';
    const pct = (a, b) => b ? (100 * a / b).toFixed(1) : 0;

    const levelCard = lv => {
      const ls = lessons.filter(l => l.level === lv.id);
      const ready = ls.filter(l => l.available);
      const nd = ready.filter(l => done.has(l.id)).length;
      const tps = topics.filter(t => ls.some(l => l.topic === t.id));
      return `<a class="level-card" href="#${esc(lv.id)}">
          <span class="lc-head"><span class="level-badge">${esc(lv.id)}</span><span class="lc-name">${esc(lv.name)}</span></span>
          <span class="lc-short">${esc(lv.short || firstSentence(lv.description))}</span>
          <span class="lc-foot">
            <span class="progressbar" title="${ls.length} leckéből ${ready.length} kész, ebből ${nd} megtanulva"><span style="width:${pct(nd, ready.length)}%"></span></span>
            <span class="lc-prog">${nd} / ${ready.length} megtanulva${ready.length < ls.length ? ` <span class="lc-of">· ${ls.length - ready.length} készül</span>` : ''}</span>
            <span class="lc-topics">${tps.map(t => `<span class="dot" style="--tc:${t.color}" title="${esc(t.name)}"></span>`).join('')}</span>
          </span>
        </a>`;
    };
    main.innerHTML = `
      <section class="hero">
        <h1>Fizika – az alapoktól a diákolimpiáig</h1>
        <p>Öt szinten felépülő tananyag. Minden lecke csak azokra az ismeretekre épít, amelyek a korábbi leckékben – vagy alacsonyabb szinten – már szerepeltek, a szükséges matematikát is beleértve. Haladj sorban, vagy ugorj be ott, ahol a tudásod tart.</p>
        <div class="stats">
          <div><b>${lessons.length}</b>lecke a tantervben</div>
          <div><b>${avail.length}</b>elkészült</div>
          <div><b class="done-count">${doneCount}</b>megtanultad</div>
        </div>
        <div class="progressbar" title="Haladás"><span style="width:${pct(doneCount, lessons.length)}%"></span></div>
        <a href="#" class="sync-link">Haladás átvitele másik eszközre</a>
      </section>
      <nav class="level-grid" aria-label="Szintek áttekintése">${(C.levels || []).map(levelCard).join('')}</nav>
      <div class="toolbar">
        <input type="search" placeholder="Keresés a leckék között…" aria-label="Keresés" value="${esc(stateFilter.q || '')}">
        <nav class="level-jump" aria-label="Ugrás szintre">${(C.levels || []).map(lv => `<a class="chip" href="#${esc(lv.id)}" title="${esc(lv.name)}">${esc(lv.id)}</a>`).join('')}</nav>
        <div class="seg" role="group" aria-label="Csoportosítás">
          <button type="button" class="seg-btn" data-group="order" aria-pressed="${group === 'order'}">Sorrend</button>
          <button type="button" class="seg-btn" data-group="topic" aria-pressed="${group === 'topic'}">Témakör</button>
        </div>
        <div class="chips">${topics.map(t => `<button class="chip filter-chip" type="button" data-topic="${esc(t.id)}" aria-pressed="${(stateFilter.topics || []).includes(t.id)}" style="--tc:${t.color}"><span class="dot"></span><span>${esc(t.name)}</span></button>`).join('')}</div>
      </div>
      <p class="empty-note" hidden>Nincs a keresésnek megfelelő lecke. <button type="button" class="btn clear-filter">Szűrők törlése</button></p>
      <div class="levels"></div>`;
    const levelsHost = main.querySelector('.levels');
    function card(l) {
      const t = topicOf(l.topic);
      const text = l.blurb || l.summary || '';
      const nEx = l.available && l.exercises ? l.exercises : 0;
      const nSol = nEx && solved[l.id] ? Math.min(nEx, solved[l.id].size) : 0;
      const inner = `<span class="top"><span class="topic">${esc(t.name)}</span><span>${l.available ? (done.has(l.id) ? '<span class="done-mark">✓ kész</span>' : '') : 'hamarosan'}</span></span>
        <span class="title">${esc(l.title)}</span><span class="sum">${esc(text)}</span>
        ${nSol ? `<span class="ex-count" title="megoldott gyakorló feladatok">${nSol}/${nEx} feladat</span>` : ''}`;
      const attrs = `class="lcard${l.available ? '' : ' soon'}" style="--tc:${t.color}" data-topic="${esc(l.topic)}" data-search="${esc(fold(l.title + ' ' + text + ' ' + (l.summary || '') + ' ' + (l.concepts || []).join(' ')))}"`;
      return l.available ? `<a ${attrs} href="${hrefOf(l)}">${inner}</a>` : `<div ${attrs}>${inner}</div>`;
    }
    function renderLevels() {
      levelsHost.innerHTML = (C.levels || []).map(lv => {
        const ls = lessons.filter(l => l.level === lv.id);
        const more = [];
        if (lv.short && lv.description && lv.description !== lv.short) more.push(`<details class="more"><summary>A szint részletes leírása</summary><p>${esc(lv.description)}</p></details>`);
        if (lv.mathAssumed) more.push(`<details class="more"><summary>Belépő matematika</summary><p>${esc(lv.mathAssumed)}</p></details>`);
        const body = group === 'topic'
          ? topics.filter(t => ls.some(l => l.topic === t.id)).map(t => `<div class="topic-block" style="--tc:${t.color}"><h3><span class="dot"></span>${esc(t.name)}</h3><div class="lesson-grid">${ls.filter(l => l.topic === t.id).map(card).join('')}</div></div>`).join('')
          : `<div class="lesson-grid">${ls.map(card).join('')}</div>`;
        return `<section class="level" id="${esc(lv.id)}">
          <div class="level-head"><span class="level-badge">${esc(lv.id)}</span><h2>${esc(lv.name)}</h2><span class="level-aud">${esc(lv.audience || '')} · ${ls.length} lecke</span></div>
          <p class="level-desc">${esc(lv.short || lv.description || '')}</p>
          ${more.length ? `<div class="level-more">${more.join('')}</div>` : ''}
          ${body}
        </section>`;
      }).join('');
    }
    renderLevels();
    main.querySelector('.sync-link').addEventListener('click', e => { e.preventDefault(); Sync.run('open'); });
    const q = main.querySelector('.toolbar input[type=search]');
    const chips = [...main.querySelectorAll('.filter-chip')];
    const apply = () => {
      const sel = chips.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.topic);
      const s = fold(q.value.trim());
      let vis = 0;
      main.querySelectorAll('.lcard').forEach(c => {
        const ok = (!sel.length || sel.includes(c.dataset.topic)) && (!s || c.dataset.search.includes(s));
        c.classList.toggle('hidden', !ok);
        if (ok) vis++;
      });
      main.querySelectorAll('.topic-block').forEach(b => b.classList.toggle('hidden', !b.querySelector('.lcard:not(.hidden)')));
      // szűréskor a találat nélküli szint eltűnik; ha sehol nincs találat, üzenet + „Szűrők törlése”
      const filtering = !!(s || sel.length);
      main.querySelectorAll('section.level').forEach(sec => sec.classList.toggle('hidden', filtering && !sec.querySelector('.lcard:not(.hidden)')));
      main.querySelector('.empty-note').hidden = vis > 0;
      store.set('fizika.filter', { topics: sel, q: q.value, group });
    };
    chips.forEach(c => c.addEventListener('click', () => { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); apply(); }));
    main.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.group === group) return;
      group = b.dataset.group;
      main.querySelectorAll('.seg-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderLevels(); apply();
    }));
    q.addEventListener('input', apply);
    main.querySelector('.clear-filter').addEventListener('click', () => {
      q.value = ''; chips.forEach(c => c.setAttribute('aria-pressed', 'false')); apply(); q.focus();
    });
    apply();
    // a szintek címe ne bújjon a ragadós fejléc + eszköztár alá (.level { scroll-margin-top: var(--sticky-h) })
    const setStickyH = () => {
      const h = document.querySelector('.site-header'), tb = main.querySelector('.toolbar');
      document.documentElement.style.setProperty('--sticky-h', ((h ? h.offsetHeight : 0) + (tb ? tb.offsetHeight : 0) + 8) + 'px');
    };
    setStickyH();
    window.addEventListener('resize', setStickyH);
    scrollToHash();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (isLesson) lessonPage(); else if (document.getElementById('home')) homePage();
    syncHash();
    window.addEventListener('hashchange', syncHash); // ugyanabban a fülben megnyitott link: nincs újratöltés
  });

  // közös felület más modulok (pl. assets/js/sync.js) számára
  window.Fizika = {
    C, byId, store, ROOT, hrefOf, esc, topicOf, pageLink, getDone, getSolved, addSolved,
    DONE_KEY, SOLVED_KEY, SOLVE_RULE,
  };
})();
