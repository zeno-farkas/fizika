/* ==========================================================================
   sync.js – Fizika: haladás átvitele eszközök között (QR-kód / link / kód).
   A core.js tölti be igény szerint (fejléc ⇄ gombja, vagy #haladas=… a címben),
   majd meghívja: FizikaSync.setup({root, lessons, store:{doneKey, solvedKey}}).
   (A Matematika tananyag sync.js-ének átirata; a kódformátum azonos.)

   Tárolt adatok (localStorage, JSON értékek – a core.js írja őket):
     fizika.done   = ["L1-mech-02-egyenletes-mozgas", …]     (megtanult leckék)
     fizika.solved = {"L1-mech-02-egyenletes-mozgas": [1, 3, 4], …} (megoldott feladatok data-key-e)

   Kód formátuma (bájtok → tizedes számjegyek, hogy a QR-kód numerikus módban,
   a lehető legkisebb legyen):
     0. bájt: verzió (alsó 7 bit, most 1) | 0x80, ha a többi deflate-raw tömörített
     majd leckénként:
       u16 (big-endian): szint-1 (3 bit) | témakör (4 bit) | sorszám (6 bit) | kész (1 bit) | van-feladat (1 bit) | 0
       ha van-feladat: 1 bájt hossz (L), majd L bájt bitkép (a k. feladat a (k-1). bit, LSB-elöl)
     végül 1 bájt CRC-8 (a teljes előző tartalomra).
   A lecke azonosítójából csak az előtag (pl. L1-mech-08) kerül a kódba; a teljes
   azonosítót a tantervből keressük vissza, így a slug átnevezése nem rontja el a kódot.
   Számjegyekre: 7 bájtonként 17 jegy; a maradék k bájt DIG[k] jegy (egyértelműen visszafejthető).
   Importáláskor ÖSSZEFÉSÜLÜNK (unió): semmi nem vész el, bármilyen sorrendben szinkronizálható.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FizikaSync = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // FIGYELEM: a sorrend a kód része – új témakört csak a lista VÉGÉRE szabad felvenni (max. 16).
  const TOPICS = ["mat", "meres", "mech", "hotan", "elek", "rezg", "opt", "modern", "csill"];
  const VERSION = 1;
  const HASH_KEY = "haladas";
  const DIG = [0, 3, 5, 8, 10, 13, 15, 17]; // k bájt → ennyi tizedes jegy (ceil(8k·log10 2))
  const MAX_KEY = 64;          // feladat data-key felső korlátja
  const MAX_DIGITS = 16000;    // valódi teljes haladás tömörítés nélkül is < 4000 jegy
  const MAX_RAW = 32768;       // kibontott adat felső korlátja (valódi: ~1,5 KB) – „zip-bomba” ellen
  const DAMAGED = "a kód sérült vagy hiányos – lehet, hogy nem másolódott át teljesen";
  const QUOTA = "a böngésző nem engedte menteni (betelt vagy tiltott a tárhely)";

  // tárolási kulcsok (a setup felülírhatja a core.js-ből kapottakkal)
  const KEYS = { done: "fizika.done", solved: "fizika.solved" };

  // CRC-8 (poly 0x07): a csonka vagy elgépelt kód ne töltődhessen be „félig”
  function crc8(bytes) {
    let c = 0;
    for (const x of bytes) { c ^= x; for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 255 : (c << 1) & 255; }
    return c;
  }

  /* ---------- lecke-azonosító ↔ szám ---------- */
  let FULL = new Map();  // "L1-mech-08" → "L1-mech-08-legnyomas" (a tantervből)
  let KNOWN = null;      // a tanterv összes teljes azonosítója (Set), vagy null, ha nincs tanterv
  const prefixOf = (id) => String(id).split("-").slice(0, 3).join("-");
  function setCurriculum(lessons) {
    const ids = (lessons || []).map((l) => (typeof l === "string" ? l : l.id)).filter(Boolean);
    FULL = new Map(ids.map((id) => [prefixOf(id), id]));
    KNOWN = new Set(ids);
  }
  const isKnownLesson = (id) => !!KNOWN && KNOWN.has(id);
  function lessonCode(id) {
    const m = /^L([1-8])-([a-z]+)-(\d{2})(?:-|$)/.exec(id);
    if (!m) return -1;
    const s = TOPICS.indexOf(m[2]), n = +m[3];
    if (s < 0 || n > 63) return -1;
    return ((+m[1] - 1) << 10) | (s << 6) | n; // 13 bit
  }
  function lessonId(code) {
    const lv = (code >> 10) + 1, s = TOPICS[(code >> 6) & 15], n = code & 63;
    if (!s) return null;
    const pre = "L" + lv + "-" + s + "-" + String(n).padStart(2, "0");
    return FULL.get(pre) || pre; // ismeretlen előtag: a sanitize kiszűri
  }

  /* ---------- haladás ↔ bájtok ---------- */
  // progress: Map<leckeId, {done: bool, ex: Set<number>}>
  function toBytes(progress) {
    const out = [];
    const ids = [...progress.keys()].filter((id) => lessonCode(id) >= 0).sort((a, b) => lessonCode(a) - lessonCode(b));
    for (const id of ids) {
      const p = progress.get(id);
      const keys = [...p.ex].filter((k) => Number.isInteger(k) && k >= 1 && k <= MAX_KEY);
      if (!p.done && !keys.length) continue;
      const w = (lessonCode(id) << 3) | (p.done ? 4 : 0) | (keys.length ? 2 : 0);
      out.push(w >> 8, w & 255);
      if (keys.length) {
        const L = Math.ceil(Math.max(...keys) / 8), bits = new Array(L).fill(0);
        for (const k of keys) bits[(k - 1) >> 3] |= 1 << ((k - 1) & 7);
        out.push(L, ...bits);
      }
    }
    return out;
  }
  function fromBytes(b) {
    const progress = new Map();
    let i = 0;
    while (i < b.length) {
      if (i + 2 > b.length) throw new Error(DAMAGED);
      const w = (b[i] << 8) | b[i + 1]; i += 2;
      const id = lessonId(w >> 3);
      if (!id || !(w & 6) || (w & 1)) throw new Error(DAMAGED); // a kódoló ilyen rekordot nem ír
      const p = progress.get(id) || { done: false, ex: new Set() };
      if (w & 4) p.done = true;
      if (w & 2) {
        const L = b[i++];
        if (!L || L > MAX_KEY / 8 || i + L > b.length) throw new Error(DAMAGED);
        for (let j = 0; j < L; j++) for (let t = 0; t < 8; t++) if (b[i + j] & (1 << t)) p.ex.add(j * 8 + t + 1);
        i += L;
      }
      progress.set(id, p);
    }
    return progress;
  }

  /* ---------- tömörítés (ha a böngésző tudja) ---------- */
  async function pipe(bytes, Stream, kind, limit) {
    const reader = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new Stream(kind)).getReader();
    const out = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const x of value) out.push(x);
      if (limit && out.length > limit) { reader.cancel().catch(() => {}); throw new Error(DAMAGED); }
    }
    return out;
  }
  const canZip = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

  /* ---------- bájtok ↔ számjegyek ---------- */
  function bytesToDigits(b) {
    let s = "";
    for (let i = 0; i < b.length; i += 7) {
      const chunk = b.slice(i, i + 7);
      let v = 0n;
      for (const x of chunk) v = (v << 8n) | BigInt(x);
      s += v.toString().padStart(DIG[chunk.length], "0");
    }
    return s;
  }
  function digitsToBytes(s) {
    if (!/^\d*$/.test(s)) throw new Error("a kód csak számjegyekből állhat");
    if (s.length > MAX_DIGITS) throw new Error("a kód túl hosszú");
    const full = Math.floor(s.length / 17), rest = s.length - full * 17, k = DIG.indexOf(rest);
    if (k < 0) throw new Error(DAMAGED);
    const out = [];
    const take = (str, n) => {
      let v = BigInt(str);
      if (v >> BigInt(8 * n)) throw new Error(DAMAGED);
      const part = [];
      for (let j = 0; j < n; j++) { part.unshift(Number(v & 255n)); v >>= 8n; }
      out.push(...part);
    };
    for (let i = 0; i < full; i++) take(s.slice(i * 17, i * 17 + 17), 7);
    if (k) take(s.slice(full * 17), k);
    return out;
  }

  /* ---------- nyilvános kódoló / dekódoló ---------- */
  async function encode(progress) {
    const raw = toBytes(progress);
    let body = raw, flag = 0;
    if (raw.length > 24 && canZip()) {
      try { const z = await pipe(raw, CompressionStream, "deflate-raw"); if (z.length < raw.length) { body = z; flag = 0x80; } } catch (e) { /* tömörítetlen marad */ }
    }
    const all = [VERSION | flag, ...body];
    return bytesToDigits([...all, crc8(all)]);
  }
  async function decode(code) {
    const b = digitsToBytes(code);
    if (b.length < 2 || crc8(b.slice(0, -1)) !== b[b.length - 1]) throw new Error(DAMAGED);
    const ver = b[0] & 0x7f;
    if (ver > VERSION) throw new Error("újabb változatú kód – frissítsd az oldalt (Ctrl+F5), és próbáld újra");
    if (ver !== VERSION) throw new Error(DAMAGED);
    let body = b.slice(1, -1);
    if (b[0] & 0x80) {
      if (!canZip()) throw new Error("ez a böngésző túl régi a kód kibontásához – frissítsd a böngészőt");
      try { body = await pipe(body, DecompressionStream, "deflate-raw", MAX_RAW); }
      catch (e) { throw new Error(e && e.message === DAMAGED ? DAMAGED : (/format|support/i.test(String(e && e.message)) ? "ez a böngésző túl régi a kód kibontásához – frissítsd a böngészőt" : DAMAGED)); }
    }
    return fromBytes(body);
  }
  // linkből, „haladas=…” részletből vagy puszta kódból kiveszi a számjegyeket
  function extractCode(text) {
    const t = String(text || "").replace(/\s+/g, ""); // tördelt link/kód: a szóközök, sortörések kiesnek
    const m = new RegExp("[#&?]" + HASH_KEY + "=(\\d+)").exec(t) || /^(\d+)$/.exec(t);
    return m ? m[1] : null;
  }

  /* ---------- localStorage (JSON értékek) ---------- */
  function parseJson(s, fallback, ok) {
    if (s == null) return fallback;
    try { const v = JSON.parse(s); return ok(v) ? v : fallback; } catch (e) { return fallback; }
  }
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const toKey = (k) => (typeof k === "number" ? k : typeof k === "string" && /^\d+$/.test(k) ? +k : NaN);
  function readRaw(storage) {
    const doneStr = storage.getItem(KEYS.done), solvedStr = storage.getItem(KEYS.solved);
    return {
      doneStr, solvedStr,
      done: parseJson(doneStr, [], Array.isArray),
      solved: parseJson(solvedStr, {}, isObj),
    };
  }
  function readLocal(storage) {
    const progress = new Map();
    const get = (id) => { let p = progress.get(id); if (!p) progress.set(id, (p = { done: false, ex: new Set() })); return p; };
    const { done, solved } = readRaw(storage);
    for (const id of done) if (typeof id === "string" && id) get(id).done = true;
    for (const [id, keys] of Object.entries(solved)) {
      if (!Array.isArray(keys)) continue;
      for (const k of keys) { const n = toKey(k); if (Number.isInteger(n)) get(id).ex.add(n); }
    }
    return progress;
  }
  function count(progress) {
    let lessons = 0, exercises = 0;
    for (const p of progress.values()) { if (p.done) lessons++; exercises += p.ex.size; }
    return { lessons, exercises };
  }
  // csak létező leckék és ésszerű feladatkulcsok maradnak (isLesson: alapból a setup-ban kapott tanterv)
  function sanitize(progress, isLesson) {
    const test = isLesson || (ctx && typeof ctx.isLesson === "function" ? ctx.isLesson : null) || (KNOWN ? isKnownLesson : null);
    const out = new Map();
    for (const [id, p] of progress) {
      if (test && !test(id)) continue;
      const ex = new Set([...p.ex].filter((k) => Number.isInteger(k) && k >= 1 && k <= MAX_KEY));
      if (p.done || ex.size) out.set(id, { done: !!p.done, ex });
    }
    return out;
  }
  // összefésülés (unió, minden vagy semmi); visszaadja, mennyi ÚJ jelölés került be.
  // A meglévő bejegyzéseket (a tantervben már nem szereplőket is) érintetlenül hagyja.
  function mergeInto(storage, progress) {
    const cur = readRaw(storage);
    const done = cur.done.slice(), solved = Object.assign({}, cur.solved);
    const doneSet = new Set(done);
    let lessons = 0, exercises = 0;
    for (const [id, p] of progress) {
      if (p.done && !doneSet.has(id)) { done.push(id); doneSet.add(id); lessons++; }
      const fresh = [...p.ex].filter((k) => Number.isInteger(k) && k >= 1);
      if (!fresh.length) continue;
      const arr = Array.isArray(solved[id]) ? solved[id].slice() : [];
      const have = new Set(arr.map(toKey));
      let added = 0;
      for (const k of fresh) if (!have.has(k)) { arr.push(k); have.add(k); added++; }
      if (added) { arr.sort((a, b) => toKey(a) - toKey(b)); solved[id] = arr; exercises += added; }
    }
    if (!lessons && !exercises) return { lessons, exercises }; // nincs új: nem írunk semmit
    const restore = () => {
      for (const [key, old] of [[KEYS.done, cur.doneStr], [KEYS.solved, cur.solvedStr]]) {
        try {
          if (old == null) storage.removeItem(key);
          else if (storage.getItem(key) !== old) {
            try { storage.setItem(key, old); } catch (e) { storage.removeItem(key); storage.setItem(key, old); } // előbb helyet csinál
          }
        } catch (e) { /* amit lehet */ }
      }
    };
    try {
      if (lessons) storage.setItem(KEYS.done, JSON.stringify(done));
      if (exercises) storage.setItem(KEYS.solved, JSON.stringify(solved));
    } catch (e) {
      restore();
      throw new Error(QUOTA);
    }
    return { lessons, exercises };
  }

  /* ======================= felület (csak böngészőben) ======================= */
  let ctx = null; // {root, lessons, store:{doneKey, solvedKey}, isLesson?}
  let cssReady = Promise.resolve();
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "html") n.innerHTML = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(k));
    return n;
  }
  function setup(c) {
    ctx = Object.assign({ root: "", lessons: [] }, c);
    if (ctx.store) { if (ctx.store.doneKey) KEYS.done = ctx.store.doneKey; if (ctx.store.solvedKey) KEYS.solved = ctx.store.solvedKey; }
    setCurriculum(ctx.lessons);
    if (typeof document !== "undefined" && !document.getElementById("sync-css")) {
      const link = el("link", { id: "sync-css", rel: "stylesheet", href: ctx.root + "assets/css/sync.css" });
      // a párbeszéd csak a stílus betöltése után nyílik (legfeljebb 1,5 s várakozás)
      cssReady = Promise.race([
        new Promise((res) => { link.onload = res; link.onerror = res; }),
        new Promise((res) => setTimeout(res, 1500)),
      ]);
      document.head.append(link);
    }
    return api;
  }
  function need() { if (!ctx) throw new Error("FizikaSync.setup() nem futott le"); }
  // letiltott tárhelynél (pl. „minden süti tiltva”) már a window.localStorage olvasása is kivételt dob: null
  const ls = () => { try { const st = window.localStorage; st.getItem(KEYS.done); return st; } catch (e) { return null; } };
  const BLOCKED = "A böngésző nem engedi a helyi tárolást (pl. letiltott sütik vagy webhelyadatok) – a haladás itt nem menthető és nem tölthető be. Engedélyezd a webhely adatainak tárolását, majd próbáld újra.";

  function homeUrl(code) {
    const u = new URL(ctx.root + "index.html", location.href);
    u.hash = HASH_KEY + "=" + code;
    return u.href;
  }
  const isWeb = () => /^https?:$/.test(location.protocol);

  function qrSvg(prefix, digits) {
    const QR = window.qrcode;
    if (!QR) return null;
    const make = (lvl) => {
      try { const q = QR(0, lvl); q.addData(prefix, "Byte"); q.addData(digits, "Numeric"); q.make(); return q; }
      catch (e) { return null; }
    };
    // kis kódnál M (hibatűrőbb); nagynál L (kevesebb, nagyobb modul → képernyőről könnyebben olvasható)
    let qr = make("M");
    if (!qr || qr.getModuleCount() > 85) qr = make("L") || qr;
    if (!qr) return null;
    const n = qr.getModuleCount(), m = 4; // csendes zóna: 4 modul
    let d = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!qr.isDark(r, c)) continue;
        let w = 1;
        while (c + w < n && qr.isDark(r, c + w)) w++;
        d += "M" + (c + m) + " " + (r + m) + "h" + w + "v1h-" + w + "z";
        c += w - 1;
      }
    }
    const size = n + 2 * m;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size + '" shape-rendering="crispEdges" role="img" aria-label="QR-kód a haladás átviteléhez">' +
      '<rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="' + d + '"/></svg>';
  }

  function dialogShell(title, backdropCloses = true) {
    const old = document.getElementById("sync-dialog");
    if (old) old.remove();
    const dlg = el("dialog", { id: "sync-dialog", class: "sync-dialog", "aria-labelledby": "sync-title" });
    const close = el("button", { type: "button", class: "icon-btn sync-close", "aria-label": "Bezárás", title: "Bezárás",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
      onclick: () => dlg.close() });
    const body = el("div", { class: "sync-body" });
    dlg.append(el("div", { class: "sync-head" }, el("h2", { id: "sync-title" }, title), close), body);
    dlg.addEventListener("close", () => dlg.remove());
    // kattintás a háttérre zár – de csak ha a lenyomás is ott kezdődött (kijelölés-húzás ne zárja be)
    let downOnBackdrop = false;
    dlg.addEventListener("pointerdown", (e) => { downOnBackdrop = e.target === dlg; });
    if (backdropCloses) dlg.addEventListener("click", (e) => { if (downOnBackdrop && e.target === dlg) dlg.close(); downOnBackdrop = false; });
    document.body.append(dlg);
    return { dlg, body };
  }
  const plural = (c) => c.lessons + " megtanult lecke, " + c.exercises + " megoldott feladat";
  function dropHash() { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* régi böngésző */ } }
  function reloadClean() { dropHash(); location.reload(); }

  async function open() {
    need();
    await cssReady;
    const { dlg, body } = dialogShell("Haladás átvitele");
    const st = ls();
    if (!st) {
      body.append(el("p", { class: "sync-note sync-blocked" }, BLOCKED),
        el("div", { class: "sync-row" }, el("button", { type: "button", class: "btn primary", onclick: () => dlg.close() }, "Rendben")));
      dlg.showModal();
      return;
    }
    dlg.showModal();
    const local = sanitize(readLocal(st));
    const c = count(local);
    body.append(el("p", { class: "sync-lead" },
      "Ezen az eszközön: ", el("strong", null, plural(c)), ". A haladás csak ebben a böngészőben van tárolva; így viheted át a telefonod és a laptopod között."));

    const code = await encode(local);
    if (!dlg.isConnected) return; // közben újabb párbeszéd nyílt (vagy bezárták)
    const link = homeUrl(code);
    const empty = !c.lessons && !c.exercises;

    // 1. QR-kód
    const qrBox = el("section", { class: "sync-sec sync-qr-sec" }, el("h3", null, "Átvitel telefonra: QR-kód"));
    if (empty) qrBox.append(el("p", { class: "sync-note" }, "Még nincs mit átvinni: oldj meg feladatokat, vagy jelölj meg leckéket a „Megtanultam” gombbal."));
    else if (!isWeb()) qrBox.append(el("p", { class: "sync-note sync-file-note" }, "A QR-kód csak a webcímen elérhető (közzétett) oldalon működik; most helyi fájlból fut az oldal. A lenti linket/kódot így is használhatod."));
    else {
      const svg = qrSvg(link.slice(0, link.length - code.length), code);
      const mods = svg ? +/viewBox="0 0 (\d+)/.exec(svg)[1] : 0; // sűrű kódnál nagyobb kép: modulonként ≥ 4 px
      if (svg) qrBox.append(el("div", { class: "sync-qr", html: svg, style: "width: min(100%, " + Math.max(300, mods * 4) + "px)" }),
        el("p", null, "Olvasd be a telefon kamerájával: megnyílik a tananyag, és felajánlja ennek a haladásnak a betöltését."));
      else qrBox.append(el("p", { class: "sync-note" }, "A QR-kód most nem készíthető el – használd a lenti linket."));
    }
    body.append(qrBox);

    // 2. link / kód
    const out = el("input", { type: "text", readonly: true, value: empty ? "" : link, class: "sync-input", "aria-label": "Haladás-link", spellcheck: "false" });
    const fb = el("span", { class: "sync-fb", "aria-live": "polite" });
    const copy = el("button", { type: "button", class: "btn primary", disabled: empty, onclick: async () => {
      try { await navigator.clipboard.writeText(link); fb.textContent = "Kimásolva ✓"; }
      catch (e) {
        out.select();
        let ok = false; try { ok = document.execCommand("copy"); } catch (e2) { /* nincs vágólap */ }
        fb.textContent = ok ? "Kimásolva ✓" : "Jelöld ki és másold ki kézzel.";
      }
    } }, "Másolás");
    const share = navigator.share ? el("button", { type: "button", class: "btn", disabled: empty, onclick: () => {
      navigator.share({ title: "Fizika – haladás", text: "Haladásom a Fizika tananyagban (" + plural(c) + "):", url: link }).catch(() => {});
    } }, "Küldés…") : null;
    out.addEventListener("focus", () => out.select());
    body.append(el("section", { class: "sync-sec sync-link" },
      el("h3", null, "Átvitel laptopra: haladás-link"),
      el("p", null, isWeb()
        ? "Küldd el magadnak (e-mailben, üzenetben), és nyisd meg a másik eszközön – vagy illeszd be ott a lenti „Betöltés” mezőbe."
        : "Küldd el magadnak (e-mailben, üzenetben), és a másik eszközön illeszd be a „Betöltés” mezőbe. (Helyi fájlból futó oldalról a link maga nem nyitható meg másik eszközön.)"),
      out, el("div", { class: "sync-row" }, copy, share, fb)));

    // 3. betöltés
    const inp = el("input", { type: "text", class: "sync-input", placeholder: "Illeszd be a kapott linket vagy kódot", "aria-label": "Kapott link vagy kód", spellcheck: "false", autocomplete: "off" });
    const fb2 = el("span", { class: "sync-fb", "aria-live": "polite" });
    const load = el("button", { type: "button", class: "btn primary", onclick: async () => {
      const cd = extractCode(inp.value);
      if (!cd) { fb2.className = "sync-fb bad"; fb2.textContent = "Ez nem haladás-link vagy -kód."; return; }
      try {
        const got = sanitize(await decode(cd));
        const added = mergeInto(st, got);
        fb2.className = "sync-fb ok";
        fb2.textContent = "Betöltve: " + added.lessons + " új megtanult lecke, " + added.exercises + " új megoldott feladat. Az oldal frissül…";
        setTimeout(reloadClean, 900);
      } catch (e) { fb2.className = "sync-fb bad"; fb2.textContent = "Nem sikerült betölteni: " + e.message + "."; }
    } }, "Betöltés");
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") load.click(); });
    body.append(el("section", { class: "sync-sec sync-load" },
      el("h3", null, "Betöltés másik eszközről"),
      el("p", null, "A betöltés összefésül: ami bármelyik eszközön megtanult vagy megoldott, az itt is az lesz, és semmi nem vész el."),
      inp, el("div", { class: "sync-row" }, load, fb2)));
  }

  // a cím #haladas=… részéből érkező haladás: megerősítés után összefésül
  async function importFromHash() {
    need();
    const cd = extractCode(location.hash);
    if (!cd) return false;
    await cssReady;
    const { dlg, body } = dialogShell("Haladás érkezett", false); // véletlen kattintás ne dobja el a betöltést
    dlg.addEventListener("close", dropHash); // bármi történik, a #haladas=… ne maradjon a címben
    const st = ls();
    if (!st) {
      dropHash(); // a hiba nem múlik el újratöltésre: a link ne ismételje
      body.append(el("p", { class: "sync-note sync-blocked" }, BLOCKED),
        el("div", { class: "sync-row" }, el("button", { type: "button", class: "btn primary", onclick: () => dlg.close() }, "Rendben")));
      dlg.showModal();
      return true;
    }
    let got;
    try { got = sanitize(await decode(cd)); }
    catch (e) {
      if (!dlg.isConnected) return true; // közben újabb párbeszéd nyílt (pl. kétszer érkezett a hash)
      body.append(el("p", { class: "sync-fb bad" }, "A linkben lévő haladás nem olvasható: " + e.message + "."),
        el("div", { class: "sync-row" }, el("button", { type: "button", class: "btn primary", onclick: () => dlg.close() }, "Rendben")));
      dlg.showModal();
      return true;
    }
    if (!dlg.isConnected) return true; // közben újabb párbeszéd nyílt (pl. kétszer érkezett a hash)
    const inc = count(got), here = count(sanitize(readLocal(st)));
    body.append(
      el("p", null, "A link egy másik eszköz haladását hozta: ", el("strong", null, plural(inc)), "."),
      el("p", null, "Ezen az eszközön eddig: ", plural(here), ". Betöltéskor a kettőt összefésülöm – semmi nem vész el."));
    const fb = el("p", { class: "sync-fb bad", "aria-live": "polite" });
    const ok = el("button", { type: "button", class: "btn primary", onclick: () => {
      try { mergeInto(st, got); reloadClean(); }
      catch (e) { fb.textContent = "Nem sikerült betölteni: " + e.message + "."; }
    } }, "Betöltés");
    const no = el("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Mégse");
    body.append(el("div", { class: "sync-row" }, ok, no), fb);
    dlg.showModal();
    ok.focus();
    return true;
  }

  const api = { setup, open, importFromHash, encode, decode, extractCode, readLocal, sanitize, mergeInto, count,
    setCurriculum, lessonCode, lessonId, crc8, toBytes, fromBytes, bytesToDigits, digitsToBytes,
    TOPICS, HASH_KEY, MAX_KEY, KEYS };
  return api;
});
