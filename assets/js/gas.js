/* ==========================================================================
   gas.js – pontos, eseményvezérelt merevkorong-gáz síkban (2D), ill. merev
   gömbök vékony térbeli rétegben (dim: 3). Függőség és DOM nélküli klasszikus
   szkript, globális `Gas`; node-ban require()-rel vagy vm-mel is betölthető.
   Az ábrák (Gas.figure) a gasfig.js-ben vannak.

   A GasSimulation/src/cpu.rs átirata típusos tömbökkel: a helyek lustán
   frissülnek, részecskénként egy legkorábbi esemény, versenyfa, verziószámlálók,
   cellarács. Bővítések: eltérő sugarú és tömegű fajták, rögzített korongok,
   termikus (adott hőmérsékletű) falak, csak egyes fajtákat feltartó belső fal,
   dugattyú.

   Egységek: k_B = 1, a T valójában kT; így ⟨½mv²⟩ = T korongonként (2D), ill.
   3T/2 gömbönként (3D). Azonos beállítás + azonos mag + azonos hívások → azonos pálya.

   Térben (dim: 3, d: mélység): w × h × d doboz merev gömbökkel; z-falak z = 0-nál
   ('back', hátsó) és z = d-nél ('front', első), visszaverők vagy termikusak. A
   cellarács x, y-ban marad (a réteg vékony; a cella legalább egy érintkezési
   távolság). A rögzített fajták a teljes mélységen átérő oszlopok: a gömb akkor
   ér egyhez, ha x, y-beli távolságuk r + R, bármekkora a z. Az oszlopsor-hártya
   rései így minden mélységben egyformák, mint a 2D-s korongsoré.

     const sim = new Gas.Sim({
       w: 100, h: 60, seed: 1,
       species: [{ r: 0.5, m: 1 }, { r: 2, m: 8 }, { r: 0.5, fixed: true }],
       walls: { left: { T: 2 }, right: { T: 1 } },        // ami hiányzik: visszaverő
       partitions: [{ x: 50, blocks: [1] }],              // blocks: 'all' | fajták listája
       piston: { x: 100, min: 20, v: -0.02, to: 50 },     // vagy { x, min, M: 200, F: 5, damp: 0.02 }
       groups: [{ species: 0, n: 300, T: 1, region: [0, 0, 50, 60] }],
       collide: false,                                    // a mozgók nem ütköznek egymással (alapért.: true)
     });
     // nehézségi erő (−y irányú, g gyorsulás): new Gas.Sim({ …, g: 0.05 }); energy() = mozgási +
     //   helyzeti (m g y, a középpont magasságával), kinetic(i), vyAt(i): a mostani sebességgel
     // lyuk a belső falon: partitions: [{ x: 50, holes: [[y0, y1]] }] – lásd _part()

   Nehézségi erő: a két korong relatív mozgása egyenes vonalú marad, így az
   érintkezési idők nem változnak; csak az y irányú események (alsó, felső fal,
   y-cellahatár) idejét kell másodfokú egyenletből számolni, és a lusta hely-
   frissítésben megjelenik a −½gt² tag. Rögzített korong (oszlop) és lyukas fal
   mellett nem használható (ott a pálya és a pont távolsága negyedfokú lenne).
   g = 0 mellett a számolás bitre ugyanaz, mint nehézségi erő nélkül.
     sim.advance(0.5);            // az elért időt adja vissza
     sim.positions(buf);          // [x0, y0, x1, y1, …]; positions3(buf): [x0, y0, z0, …]
     const m = new Gas.Meter(sim, 200); m.sample(); m.read().pA …
     sim.hits[1]                  // a falakat ért becsapódások száma (WALLS sorrendje; a dugattyú: 1, jobb)
   ========================================================================== */
(function (root) {
'use strict';

// ---- véletlenszámok: sfc32, a nyílt (0, 1) intervallumon --------------------
function makeRng(seed) {
  let a = 0x9e3779b9, b = 0x243f6a88, c = seed | 0, d = 1;
  function u() {
    const t = (a + b | 0) + d | 0;
    d = d + 1 | 0;
    a = b ^ b >>> 9;
    b = c + (c << 3) | 0;
    c = (c << 21 | c >>> 11) + t | 0;
    return ((t >>> 0) + 0.5) / 4294967296;
  }
  for (let i = 0; i < 16; i++) u();
  return u;
}

// Eseménykódok, a partner indexe helyén tárolva.
const NONE = -1, WL = -2, WR = -3, WB = -4, WT = -5, CROSS_X = -6, CROSS_Y = -7, PISTON = -8;
const P_MIN = -9, P_MAX = -10, P_TARGET = -11, P_TICK = -12, WZ0 = -13, WZ1 = -14, PART = -16; // a k. belső fal: PART - k
// nehézségi erőben a lefelé lépett y-cellahatár (a CROSS_Y ott mindig felfelé); lyukas fal: a
// középpont áthalad a k. fal síkján (PASS - k), ill. a lyuk e. pereméhez ütközik (RIM - 64k - e)
const CROSS_DN = -15, PASS = -1000, RIM = -2000;

// Halmozott számlálók, sim.acc[…]. J = a falnak átadott lendület, Q = a gáznak adott
// hő. A = bal oldal (x < sim.splitX), B = jobb oldal. JZ, QZ: z-falak (3D).
const ACC = { JL: 0, JR: 1, JBA: 2, JBB: 3, JTA: 4, JTB: 5, JMA: 6, JMB: 7,
  QL: 8, QR: 9, QB: 10, QT: 11, QP: 12, W: 13, VA: 14, VB: 15, DISS: 16,
  JZA: 17, JZB: 18, QZ0: 19, QZ1: 20, size: 21 };
const WALLS = ['left', 'right', 'bottom', 'top', 'back', 'front'];

class Sim {
  constructor(o) {
    this.w = o.w; this.h = o.h;
    this.dim = o.dim === 3 ? 3 : 2;
    this.d = this.dim === 3 ? o.d : 0;
    this.half = this.dim / 2;                        // ⟨½mv²⟩ = half · T
    if (this.dim === 3 && !(this.d > 0)) throw new Error('Gas: a térbeli (dim: 3) gázhoz d > 0 mélység kell');
    this.rng = makeRng(o.seed === undefined ? 1 : o.seed);
    this._spare = NaN;
    this.now = 0;
    this.species = o.species.map(s => ({ ...s }));
    const S = this.species.length;
    this.sr = Float64Array.from(this.species, s => s.r);
    this.sm = Float64Array.from(this.species, s => (s.fixed ? 0 : s.m === undefined ? 1 : s.m));
    this.sim_ = Float64Array.from(this.species, s => (s.fixed ? 0 : 1 / (s.m === undefined ? 1 : s.m)));
    // 1, ha az ütközésnél a z-távolság is számít: gömbök térben; 0 síkban és az oszlopoknál
    this.zf = Float64Array.from(this.species, s => (this.dim === 3 && !s.fixed ? 1 : 0));
    if (this.dim === 3) for (const s of this.species) if (!s.fixed && !(2 * s.r < this.d)) throw new Error('Gas: az r = ' + s.r + ' sugarú gömb nem fér el a d = ' + this.d + ' mélységű dobozban');
    // a legnagyobb előforduló érintkezési távolság: a cella legkisebb megengedett mérete
    let sig = 0;
    for (let a = 0; a < S; a++) for (let b = a; b < S; b++) {
      if (this.sim_[a] + this.sim_[b] > 0) sig = Math.max(sig, this.sr[a] + this.sr[b]);
    }
    const groups = (o.groups || []).slice();
    for (const p of o.posts || []) groups.push({ species: p.species, at: p.at });
    let n = 0;
    for (const g of groups) n += g.at ? g.at.length : g.n;
    const cell = Math.max(Math.sqrt(o.w * o.h / Math.max(n, 1)), sig * (1 + 1e-9));
    this.nx = Math.max(1, Math.floor(o.w / cell));
    this.ny = Math.max(1, Math.floor(o.h / cell));
    this.cw = o.w / this.nx; this.ch = o.h / this.ny;
    this.head = new Int32Array(this.nx * this.ny).fill(-1);

    this.wallT = new Float64Array(6).fill(NaN);     // NaN = visszaverő
    this.wallC = new Float64Array(6).fill(Infinity); // a fal hőkapacitása
    for (const name of WALLS) {
      if (o.walls && o.walls[name]) this.setWall(name, o.walls[name]);
    }
    this.g = o.g || 0;
    if (this.g && this.species.some(s => s.fixed)) throw new Error('Gas: nehézségi erő mellett nem lehet rögzített korong');
    this.parts = [];
    for (const p of o.partitions || []) this.parts.push(this._part(p));
    this.splitX = o.splitX !== undefined ? o.splitX
      : this.parts.length ? this.parts[0].x
      : o.posts && o.posts.length ? o.posts[0].at[0][0] : o.w / 2;

    this.pist = null;
    this.acc = new Float64Array(ACC.size);
    // false: a mozgó gömbök (korongok) átrepülnek egymáson, csak a falakkal és a rögzítettekkel ütköznek
    this.collide = o.collide !== false;
    this.hits = new Float64Array(6);
    this.collisions = 0; this.wallHits = 0; this.events = 0; this.stale = 0; this.repredictAlls = 0;
    this.n = 0; this.cap = 0;
    this._grow(Math.max(n, 1));
    if (o.piston) this.setPiston(o.piston);
    // előbb a rögzítettek, aztán a nagyoktól a kicsik felé: így a véletlen
    // elhelyezés a legnagyobb sűrűségnél is sikerül
    const rank = g => (this.sm[g.species] === 0 ? 1e9 : this.sr[g.species]);
    groups.map((g, i) => [g, i]).sort((a, b) => rank(b[0]) - rank(a[0]) || a[1] - b[1]).forEach(([g]) => this.add(g));
  }

  /* Belső fal: { x, blocks, T, C, holes }. holes: [[y0, y1], …] – rések a falon (térben a
     teljes mélységen át). A fal vastagság nélküli sík; a feltartott korong a sima részéről
     visszapattan, ha az érintkezési pont (= a középpont y-ja az érintkezéskor) nem esik
     lyukba; a lyuk két pereme egy-egy pont (térben z irányú egyenes), amelyről a korong
     mint egy rögzített, nulla sugarú korongról pattan vissza. Így nincs szinguláris eset: a
     középpontok számára a lyuk legszűkebb helye a fal síkjában (y0 + r, y1 − r).
     Az egymásba érő vagy egymáshoz érő lyukak egy lyukká olvadnak (a közös perem nem marad
     tűként a nyílásban); legfeljebb 32 lyuk lehet egy falon (az eseménykód 6 bitje).
     Lyukas falnál a `blocks` fajtáinak oldalát (sim.parts[k].side[i]: 0 bal, 1 jobb) a
     motor tartja nyilván, és ezekre számolja az áthaladásokat: parts[k].nR[q] (balról
     jobbra), parts[k].nL[q] (jobbról balra). A többi fajta a falat nem érzékeli: náluk a
     side[i] a hozzáadáskori oldal marad, nR, nL 0; az oldalukat a sides() vagy az xAt(i)
     adja. Nehézségi erővel együtt nem használható. */
  _part(p) {
    const S = this.species.length, mask = new Uint8Array(S);
    if (p.blocks === undefined || p.blocks === 'all') mask.fill(1);
    else for (const s of p.blocks) mask[s] = 1;
    const q = { x: p.x, mask, T: p.T === undefined ? NaN : p.T, C: p.C === undefined ? Infinity : p.C, holes: null };
    if (p.holes && p.holes.length) {
      if (this.g) throw new Error('Gas: nehézségi erő mellett nem lehet lyukas fal');
      const hs = p.holes.map(h => [Math.min(h[0], h[1]), Math.max(h[0], h[1])]).filter(h => h[1] > h[0]).sort((a, b) => a[0] - b[0]);
      q.holes = [];
      for (const h of hs) {
        const last = q.holes[q.holes.length - 1];
        if (last && h[0] <= last[1]) last[1] = Math.max(last[1], h[1]); else q.holes.push(h);
      }
      if (q.holes.length > 32) throw new Error('Gas: egy belső falon legfeljebb 32 lyuk lehet');
      q.rims = q.holes.flat();
      q.side = new Uint8Array(this.cap + 2);
      for (let i = 0; i < (this.n || 0); i++) q.side[i] = this.xAt(i) < q.x ? 0 : 1;
      q.nR = new Float64Array(S); q.nL = new Float64Array(S);
    }
    return q;
  }
  _inHole(p, y) { const h = p.holes; for (let k = 0; k < h.length; k++) if (y > h[k][0] && y < h[k][1]) return true; return false; }

  _grow(cap) {
    const old = this;
    const f = (name, T) => { const a = new T(cap + 2); if (old[name]) a.set(old[name].subarray(0, old.n)); this[name] = a; };
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't']) f(k, Float64Array);
    for (const k of ['sp', 'tag', 'ver', 'cx', 'cy', 'next', 'prev']) f(k, Int32Array);
    this.evT = new Float64Array(cap + 2).fill(Infinity);
    this.evO = new Int32Array(cap + 2).fill(NONE);
    this.evV = new Int32Array(cap + 2);
    for (const p of this.parts || []) if (p.side) { const a = new Uint8Array(cap + 2); a.set(p.side.subarray(0, this.n)); p.side = a; }
    this.cap = cap;
    this.dirty = true;
  }

  // ---- feltöltés ---------------------------------------------------------------
  _gauss() {
    if (this._spare === this._spare) { const s = this._spare; this._spare = NaN; return s; }
    const r = Math.sqrt(-2 * Math.log(this.rng())), a = 2 * Math.PI * this.rng();
    this._spare = r * Math.sin(a);
    return r * Math.cos(a);
  }

  _link(i) {
    const cx = Math.min(this.nx - 1, Math.max(0, Math.floor(this.x[i] / this.cw)));
    const cy = Math.min(this.ny - 1, Math.max(0, Math.floor(this.y[i] / this.ch)));
    this.cx[i] = cx; this.cy[i] = cy;
    this._push(i, cy * this.nx + cx);
  }
  _push(i, c) {
    const h = this.head[c];
    this.next[i] = h; this.prev[i] = -1;
    if (h >= 0) this.prev[h] = i;
    this.head[c] = i;
  }
  _unlink(i, c) {
    const a = this.prev[i], b = this.next[i];
    if (a >= 0) this.next[a] = b; else this.head[c] = b;
    if (b >= 0) this.prev[b] = a;
  }

  _free(x, y, z, r, zm) {
    const cx = Math.min(this.nx - 1, Math.floor(x / this.cw)), cy = Math.min(this.ny - 1, Math.floor(y / this.ch));
    for (let b = Math.max(0, cy - 1); b <= Math.min(this.ny - 1, cy + 1); b++) {
      for (let a = Math.max(0, cx - 1); a <= Math.min(this.nx - 1, cx + 1); a++) {
        for (let j = this.head[b * this.nx + a]; j >= 0; j = this.next[j]) {
          const dx = this.xAt(j) - x, dy = this.yAt(j) - y, dz = (this.zAt(j) - z) * zm * this.zf[this.sp[j]], s = r + this.sr[this.sp[j]];
          if (dx * dx + dy * dy + dz * dz < s * s) return false;
        }
      }
    }
    return true;
  }

  /* Korongok hozzáadása: { species, n, T, region: [x0, y0, x1, y1], tag, speeds: 'maxwell' | 'equal',
     at: [[x, y], …] (3D: [x, y, z], z alapért. d/2) }. A csoport hőmérséklete pontosan T,
     teljes lendülete 0. Térben a gömbök a teljes mélységet kitöltik. Hibát dob, ha a
     tartomány a véletlen elhelyezéshez túl zsúfolt. */
  add(g) {
    const s = g.species || 0, r = this.sr[s], m = this.sm[s], zm = this.zf[s], D3 = this.dim === 3;
    const n = g.at ? g.at.length : g.n;
    if (this.n + n > this.cap) this._grow(this.n + n);
    const reg = g.region || [0, 0, this.pist ? this.pist.x : this.w, this.h];
    const first = this.n;
    // a cellákat a mostani állapotban nézi: mindenki legyen a mostani helyén
    for (let i = 0; i < first; i++) this._moveTo(i, this.now);
    for (let k = 0; k < n; k++) {
      let x, y, z = D3 ? this.d / 2 : 0;
      if (g.at) { [x, y] = g.at[k]; if (D3 && g.at[k].length > 2) z = g.at[k][2]; }
      else {
        let tries = 0, ok = false;
        while (!ok) {
          if (++tries > 200000) throw new Error('Gas: a tartomány túl zsúfolt, ' + n + ' korongból csak ' + k + ' fért el');
          x = reg[0] + r + this.rng() * (reg[2] - reg[0] - 2 * r);
          y = reg[1] + r + this.rng() * (reg[3] - reg[1] - 2 * r);
          if (zm) z = r + this.rng() * (this.d - 2 * r);
          ok = this._free(x, y, z, r, zm);
          for (const p of this.parts) if (p.mask[s] && Math.abs(x - p.x) < r) ok = false;
        }
      }
      const i = this.n++;
      this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = this.vy[i] = this.vz[i] = 0; this.t[i] = this.now; this.ver[i] = 0;
      this.sp[i] = s; this.tag[i] = g.tag === undefined ? s : g.tag;
      for (const p of this.parts) if (p.side) p.side[i] = x < p.x ? 0 : 1;
      this._link(i);
    }
    if (m > 0 && n > 0 && !D3) {
      const T = g.T === undefined ? 1 : g.T, v0 = Math.sqrt(2 * T / m);
      let sx = 0, sy = 0, e = 0;
      for (let i = first; i < this.n; i++) {
        if (g.speeds === 'equal') {
          const a = 2 * Math.PI * this.rng();
          this.vx[i] = v0 * Math.cos(a); this.vy[i] = v0 * Math.sin(a);
        } else {
          this.vx[i] = this._gauss(); this.vy[i] = this._gauss();
          sx += this.vx[i] / n; sy += this.vy[i] / n;
        }
      }
      if (g.speeds !== 'equal') {
        if (n < 2) sx = sy = 0;
        for (let i = first; i < this.n; i++) {
          this.vx[i] -= sx; this.vy[i] -= sy;
          e += 0.5 * m * (this.vx[i] ** 2 + this.vy[i] ** 2);
        }
        const f = e > 0 ? Math.sqrt(T * n / e) : 0;
        for (let i = first; i < this.n; i++) { this.vx[i] *= f; this.vy[i] *= f; }
      }
    } else if (m > 0 && n > 0) {
      // térben ½m v0² = 3T/2; egyforma sebességnél az irány egyenletes a gömbfelületen
      const T = g.T === undefined ? 1 : g.T, v0 = Math.sqrt(3 * T / m), vx = this.vx, vy = this.vy, vz = this.vz;
      let sx = 0, sy = 0, sz = 0, e = 0;
      for (let i = first; i < this.n; i++) {
        if (g.speeds === 'equal') {
          const c = 2 * this.rng() - 1, a = 2 * Math.PI * this.rng(), q = v0 * Math.sqrt(1 - c * c);
          vx[i] = q * Math.cos(a); vy[i] = q * Math.sin(a); vz[i] = v0 * c;
        } else {
          vx[i] = this._gauss(); vy[i] = this._gauss(); vz[i] = this._gauss();
          sx += vx[i] / n; sy += vy[i] / n; sz += vz[i] / n;
        }
      }
      if (g.speeds !== 'equal') {
        if (n < 2) sx = sy = sz = 0;
        for (let i = first; i < this.n; i++) {
          vx[i] -= sx; vy[i] -= sy; vz[i] -= sz;
          e += 0.5 * m * (vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2);
        }
        const f = e > 0 ? Math.sqrt(1.5 * T * n / e) : 0;
        for (let i = first; i < this.n; i++) { vx[i] *= f; vy[i] *= f; vz[i] *= f; }
      }
    }
    this.dirty = true;
    return this;
  }

  // ---- változtatás futás közben ------------------------------------------------
  /* name: 'left' | 'right' | 'bottom' | 'top' | 'back' (z = 0) | 'front' (z = d);
     spec: null = visszaverő, vagy { T, C }: termikus, C hőkapacitással (alapért.:
     végtelen hőtartály; véges C-nél legfeljebb a benne levő C·T hőt adja át, lásd _heatCap). */
  setWall(name, spec) {
    const k = WALLS.indexOf(name);
    if (k < 0) throw new Error('Gas: nincs ilyen fal: ' + name);
    this.wallT[k] = spec && spec.T !== undefined ? spec.T : NaN;
    this.wallC[k] = spec && spec.C !== undefined ? spec.C : Infinity;
  }
  addPartition(p) { this.parts.push(this._part(p)); this.dirty = true; return this.parts.length - 1; }
  /* A nehézségi gyorsulás futás közben (0: nincs). */
  setGravity(g) {
    if (g && this.species.some(s => s.fixed)) throw new Error('Gas: nehézségi erő mellett nem lehet rögzített korong');
    if (g && this.parts.some(p => p.holes)) throw new Error('Gas: nehézségi erő mellett nem lehet lyukas fal');
    for (let i = 0; i < this.n; i++) this._moveTo(i, this.now);
    this.g = g || 0; this.dirty = true;
  }
  removePartition(k = 0) { this.parts.splice(k, 1); this.dirty = true; }

  /* { x, min, max }, és vagy { v, to } (előírt mozgás, a `to` helyen megáll),
     vagy { M, F, damp } (M tömeg, befelé nyomó állandó külső F erő, damp:
     súrlódási ráta). A meg nem adott mezők megmaradnak. */
  setPiston(p) {
    if (p === null) { this.pist = null; this.dirty = true; return; }
    const q = this.pist ? this._pistNow() : { x: this.w, v: 0, a: 0, t: this.now, min: 0, max: this.w, to: NaN, M: Infinity, F: 0, damp: 0, tick: 1, nextTick: Infinity, ver: 0 };
    for (const k of ['x', 'min', 'max', 'M', 'F', 'damp', 'tick']) if (p[k] !== undefined) q[k] = p[k];
    if (p.v !== undefined) { q.v = p.v; q.M = Infinity; q.to = p.to === undefined ? NaN : p.to; }
    if (p.M !== undefined && p.v === undefined) q.to = NaN;
    q.a = q.M < Infinity ? -q.F / q.M : 0;
    q.nextTick = q.damp > 0 && q.M < Infinity ? this.now + q.tick : Infinity;
    q.t = this.now; q.ver++;
    this.pist = q;
    this.dirty = true;
  }
  _pistNow() {
    const q = this.pist, d = this.now - q.t;
    q.x += d * (q.v + 0.5 * q.a * d); q.v += q.a * d; q.t = this.now;
    return q;
  }
  pistonX() { const q = this.pist; if (!q) return this.w; const d = this.now - q.t; return q.x + d * (q.v + 0.5 * q.a * d); }
  pistonV() { const q = this.pist; return q ? q.v + q.a * (this.now - q.t) : 0; }

  /* Minden mozgási energiát `factor`-szorosára változtat (melegítés, hűtés). */
  scaleEnergy(factor) {
    const f = Math.sqrt(factor);
    for (let i = 0; i < this.n; i++) { this._moveTo(i, this.now); this.vx[i] *= f; this.vy[i] *= f; this.vz[i] *= f; this.ver[i]++; }
    this.dirty = true;
  }

  // ---- eseménymotor --------------------------------------------------------------
  xAt(i) { return this.x[i] + this.vx[i] * (this.now - this.t[i]); }
  yAt(i) {
    if (!this.g) return this.y[i] + this.vy[i] * (this.now - this.t[i]);
    const d = this.now - this.t[i];
    return this.y[i] + d * (this.vy[i] - 0.5 * this.g * d);
  }
  zAt(i) { return this.z[i] + this.vz[i] * (this.now - this.t[i]); }
  /* A mostani y-sebesség (a tárolt vy a t[i] időponthoz tartozik; nehézségi erőben eltér). */
  vyAt(i) { return this.g ? this.vy[i] - this.g * (this.now - this.t[i]) : this.vy[i]; }
  _moveTo(i, t) {
    const d = t - this.t[i];
    this.x[i] += this.vx[i] * d;
    if (this.g) { this.y[i] += d * (this.vy[i] - 0.5 * this.g * d); this.vy[i] -= this.g * d; }
    else this.y[i] += this.vy[i] * d;
    this.z[i] += this.vz[i] * d; this.t[i] = t;
  }

  _buildTree() {
    // az n. levél a dugattyú, az n + 1. az őrszem, amely sosem nyer
    const m = this.n + 1;
    let L = 1;
    while (L < m) L *= 2;
    if (!this.node || this.node.length !== 2 * L) this.node = new Int32Array(2 * L);
    this.L = L;
    const node = this.node, k = this.evT;
    node.fill(this.n + 1);
    for (let i = 0; i < m; i++) node[L + i] = i;
    for (let p = L - 1; p >= 1; p--) { const a = node[2 * p], b = node[2 * p + 1]; node[p] = k[b] < k[a] ? b : a; }
  }
  _treeUpdate(i) {
    const node = this.node, k = this.evT;
    for (let p = (this.L + i) >> 1; p >= 1; p >>= 1) { const a = node[2 * p], b = node[2 * p + 1]; node[p] = k[b] < k[a] ? b : a; }
  }

  _predictAll() {
    this.evT.fill(Infinity); this.evO.fill(NONE);
    for (let i = 0; i < this.n; i++) this._earliest(i);
    this._pistonEvent();
    this._buildTree();
    this.dirty = false;
    this.repredictAlls++;
  }
  _repredict(i) { this._earliest(i); this._treeUpdate(i); }

  /* Az i. korong legkorábbi eseménye: fal, belső fal, dugattyú, cellahatár, vagy
     érintkezés egy korongjal a körülötte levő 3×3 cellában. Síkban minden z és zf
     0, így a z-tagok pontos nullák, és a 2D számolás bitre ugyanaz marad. */
  _earliest(i) {
    const s = this.sp[i], sr = this.sr, x = this.x, y = this.y, z = this.z, vxs = this.vx, vys = this.vy, vzs = this.vz, ts = this.t, sp = this.sp, next = this.next, zf = this.zf;
    if (this.sm[s] === 0) { this.evT[i] = Infinity; this.evO[i] = NONE; return; }
    const now = this.now, r = sr[s], dt0 = now - ts[i], G = this.g;
    const vx = vxs[i], vz = vzs[i], px = x[i] + vx * dt0, pz = z[i] + vz * dt0;
    let vy = vys[i], py;
    if (G) { py = y[i] + dt0 * (vy - 0.5 * G * dt0); vy -= G * dt0; } else py = y[i] + vy * dt0;
    const cx = this.cx[i], cy = this.cy[i], nx = this.nx, ny = this.ny, pass = !this.collide, smob = this.sim_;
    let best = Infinity, o = NONE, ov = 0, d;
    const pist = this.pist;
    // falak; a (kerekítésből eredő) negatív idő: most
    if (vx < 0) { d = (r - px) / vx; best = d; o = WL; }
    else if (vx > 0 && !pist) { d = (this.w - r - px) / vx; best = d; o = WR; }
    if (G) {
      // y(τ) = py + vy τ − Gτ²/2: az alsó falat mindig eléri, a felsőt csak ha vy² ≥ 2G·rés
      d = this._fall(Math.max(0, py - r), vy);
      if (d < best) { best = d; o = WB; }
      if (vy > 0) { const gt = Math.max(0, this.h - r - py), q = vy * vy - 2 * G * gt; if (q >= 0) { d = 2 * gt / (vy + Math.sqrt(q)); if (d < best) { best = d; o = WT; } } }
    }
    else if (vy < 0) { d = (r - py) / vy; if (d < best) { best = d; o = WB; } }
    else if (vy > 0) { d = (this.h - r - py) / vy; if (d < best) { best = d; o = WT; } }
    if (vz < 0) { d = (r - pz) / vz; if (d < best) { best = d; o = WZ0; } }
    else if (vz > 0) { d = (this.d - r - pz) / vz; if (d < best) { best = d; o = WZ1; } }
    if (pist) {
      // a rés(τ) = g + wτ + aτ²/2 első gyöke (a ≤ 0, g ≥ 0): konkáv, így pontosan
      // egy záródó gyök van; kiejtés nélküli alakban
      const q = now - pist.t, pv = pist.v + pist.a * q;
      const g = Math.max(0, pist.x + q * (pist.v + 0.5 * pist.a * q) - r - px), w = pv - vx, A = -pist.a;
      if (A > 0) { const sq = Math.sqrt(w * w + 2 * A * g); d = w <= 0 ? (g === 0 ? 0 : 2 * g / (sq - w)) : (w + sq) / A; }
      else d = w < 0 ? -g / w : Infinity;
      if (d < best) { best = d; o = PISTON; ov = pist.ver; }
    }
    for (let k = 0; k < this.parts.length; k++) {
      const p = this.parts[k];
      if (!p.mask[s]) continue;
      if (p.holes) {
        // a tárolt oldal dönt (nem a kerekített hely); a sík felé haladó korong vagy a sima
        // részhez ér (ha az érintkezési pont nincs lyukban), vagy a lyukon át a síkhoz
        const right = p.side[i];
        if (right ? vx < 0 : vx > 0) {
          d = ((right ? p.x + r : p.x - r) - px) / vx;
          if (!this._inHole(p, d > 0 ? py + vy * d : py)) { if (d < best) { best = d; o = PART - k; } }
          else { d = (p.x - px) / vx; if (d < best) { best = d; o = PASS - k; } }
        }
        // a lyuk peremei: rögzített pontok (térben z irányú egyenesek), x, y-ban
        const rim = p.rims;
        for (let e = 0; e < rim.length; e++) {
          const ex = p.x - px, ey = rim[e] - py, bb = -(ex * vx + ey * vy);
          if (bb >= 0) continue;
          const g = ex * ex + ey * ey - r * r;
          if (g <= 0) { if (best > 0) { best = 0; o = RIM - 64 * k - e; } continue; }
          const disc = bb * bb - (vx * vx + vy * vy) * g;
          if (disc < 0) continue;
          d = g / (Math.sqrt(disc) - bb);
          if (d < best) { best = d; o = RIM - 64 * k - e; }
        }
        continue;
      }
      if (px < p.x) { if (vx > 0) { d = (p.x - r - px) / vx; if (d < best) { best = d; o = PART - k; } } }
      else if (vx < 0) { d = (p.x + r - px) / vx; if (d < best) { best = d; o = PART - k; } }
    }
    // cellahatár; a szélső cellákból kifelé fal jön helyette
    if (vx > 0) { if (cx + 1 < nx) { d = ((cx + 1) * this.cw - px) / vx; if (d < best) { best = d; o = CROSS_X; } } }
    else if (vx < 0 && cx > 0) { d = (cx * this.cw - px) / vx; if (d < best) { best = d; o = CROSS_X; } }
    if (G) {
      // felfelé csak akkor, ha eléri a felső határt; különben visszaesik az alsón át
      let up = false;
      if (vy > 0 && cy + 1 < ny) { const gu = Math.max(0, (cy + 1) * this.ch - py), q = vy * vy - 2 * G * gu; if (q >= 0) { up = true; d = 2 * gu / (vy + Math.sqrt(q)); if (d < best) { best = d; o = CROSS_Y; } } }
      if (!up && cy > 0) { d = this._fall(Math.max(0, py - cy * this.ch), vy); if (d < best) { best = d; o = CROSS_DN; } }
    }
    else if (vy > 0) { if (cy + 1 < ny) { d = ((cy + 1) * this.ch - py) / vy; if (d < best) { best = d; o = CROSS_Y; } } }
    else if (vy < 0 && cy > 0) { d = (cy * this.ch - py) / vy; if (d < best) { best = d; o = CROSS_Y; } }
    if (best < 0) best = 0;

    const x0 = cx > 0 ? cx - 1 : 0, x1 = cx + 1 < nx ? cx + 1 : cx;
    const y0 = cy > 0 ? cy - 1 : 0, y1 = cy + 1 < ny ? cy + 1 : cy;
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) {
      for (let j = this.head[b * nx + a]; j >= 0; j = next[j]) {
        if (j === i || (pass && smob[sp[j]] > 0)) continue;
        const dt = now - ts[j], ux = vxs[j], uz = vzs[j], zm = zf[sp[j]];
        let uy = vys[j], yj;
        // nehézségi erőben a mostani hely és sebesség; a relatív mozgás innen egyenes vonalú
        if (G) { yj = y[j] + dt * (uy - 0.5 * G * dt); uy -= G * dt; } else yj = y[j] + uy * dt;
        const dx = x[j] + ux * dt - px, dy = yj - py, wx = ux - vx, wy = uy - vy;
        const dz = (z[j] + uz * dt - pz) * zm, wz = (uz - vz) * zm;
        const bb = dx * wx + dy * wy + dz * wz;
        if (bb >= 0) continue;
        const sg = r + sr[sp[j]], g = dx * dx + dy * dy + dz * dz - sg * sg;
        if (g <= 0) { if (best > 0) { best = 0; o = j; ov = this.ver[j]; } continue; }
        const disc = bb * bb - (wx * wx + wy * wy + wz * wz) * g;
        if (disc < 0) continue;
        d = g / (Math.sqrt(disc) - bb);
        if (d < best) { best = d; o = j; ov = this.ver[j]; }
      }
    }
    this.evT[i] = now + best; this.evO[i] = o; this.evV[i] = ov;
  }

  /* Nehézségi erőben: mennyi idő múlva süllyed a korong `gap`-nyit (≥ 0), ha most vy a
     sebessége: gap + vy τ − gτ²/2 = 0 pozitív gyöke, kiejtés nélküli alakban. */
  _fall(gap, vy) {
    const sq = Math.sqrt(vy * vy + 2 * this.g * gap);
    return vy <= 0 ? (gap === 0 ? 0 : 2 * gap / (sq - vy)) : (vy + sq) / this.g;
  }

  /* A dugattyú saját következő eseménye: ütköző, célhely, súrlódási lépés. */
  _pistonEvent() {
    const n = this.n, q = this.pist;
    if (!q) { this.evT[n] = Infinity; return; }
    const e = this.now - q.t, X = q.x + e * (q.v + 0.5 * q.a * e), V = q.v + q.a * e, A = -q.a;
    let best = Infinity, o = NONE;
    const lo = Math.max(0, X - q.min), hi = Math.max(0, q.max - X);
    if (A > 0) {
      const sq = Math.sqrt(V * V + 2 * A * lo);
      best = V <= 0 ? (lo === 0 ? 0 : 2 * lo / (sq - V)) : (V + sq) / A; o = P_MIN;
      const disc = V * V - 2 * A * hi;
      if (V > 0 && disc >= 0) { const d = 2 * hi / (V + Math.sqrt(disc)); if (d < best) { best = d; o = P_MAX; } }
    } else if (V !== 0) { best = V > 0 ? hi / V : -lo / V; o = V > 0 ? P_MAX : P_MIN; }
    if (q.to === q.to && V !== 0) { const d = (q.to - X) / V; if (d >= 0 && d < best) { best = d; o = P_TARGET; } }
    if (q.nextTick - this.now < best) { best = Math.max(0, q.nextTick - this.now); o = P_TICK; }
    this.evT[n] = this.now + best; this.evO[n] = o;
  }

  _processPiston(o) {
    const q = this._pistNow();
    const e0 = q.M < Infinity ? 0.5 * q.M * q.v * q.v : 0;
    if (o === P_TARGET) { q.x = q.to; q.v = 0; q.to = NaN; }
    // az ütközők rugalmatlanok; a belsőn a dugattyú ezután áll (a = 0), amíg egy
    // korong meg nem löki
    else if (o === P_MIN) { q.x = q.min; q.v = 0; q.a = 0; }
    else if (o === P_MAX) { q.x = q.max; q.v = 0; }
    else if (o === P_TICK) { q.v *= Math.exp(-q.damp * q.tick); q.nextTick = this.now + q.tick; }
    if (q.M < Infinity) this.acc[ACC.DISS] += e0 - 0.5 * q.M * q.v * q.v;
    q.ver++;
    // a dugattyú ezután korábban jöhet, mint előre jeleztük: mindent újra kell számolni
    this._predictAll();
  }

  /* A T hőmérsékletű falról távozó, im inverz tömegű korong új normális
     sebessége (visszatérési érték, > 0) és érintőleges sebessége (this._vt; térben
     this._vt2 is): a síkon átáramló fluxus a fél-Maxwell-eloszlást a normális
     sebességgel súlyozza. */
  _emit(T, im) {
    this._vt = Math.sqrt(T * im) * this._gauss();
    const v = Math.sqrt(-2 * T * im * Math.log(this.rng()));
    if (this.dim === 3) this._vt2 = Math.sqrt(T * im) * this._gauss();
    return v;
  }

  /* Véges C hőkapacitású termikus fal: legfeljebb a benne levő C·T hőt adhatja át. Ha a kisorsolt
     sebességgel ennél többet adna (dq > C·T), ezzel a tényezővel kell a kilépő sebességet szorozni
     (a fal pontosan 0-ra hűl, az energia megmarad); különben 1. e0, e1: a sebességnégyzetek összege
     előtte és a sorsolás után. (Korábban a fal T-je 0-nál levágódott, és a hiányzó hő a semmiből
     lett: C ≲ 1 mellett az energia korlátlanul nőtt.) */
  _heatCap(dq, T, C, e0, e1, m) { return dq > C * T ? Math.sqrt((e0 + 2 * C * T / m) / e1) : 1; }

  _process(i) {
    const o = this.evO[i], acc = this.acc;
    this.now = this.evT[i];
    this.events++;
    if (i === this.n) { this._processPiston(o); return; }
    const vx = this.vx, vy = this.vy, vz = this.vz, s = this.sp[i], m = this.sm[s], im = this.sim_[s];
    if (o >= 0) {
      if (this.ver[o] !== this.evV[i]) { this.stale++; this._repredict(i); return; }
      this._moveTo(i, this.now); this._moveTo(o, this.now);
      const so = this.sp[o], io = this.sim_[so];
      // a középpontokat összekötő egyenes; oszlopnál csak az x, y része (zf = 0)
      const dx = this.x[o] - this.x[i], dy = this.y[o] - this.y[i], dz = (this.z[o] - this.z[i]) * this.zf[so];
      const dot = dx * (vx[o] - vx[i]) + dy * (vy[o] - vy[i]) + dz * (vz[o] - vz[i]), d2 = dx * dx + dy * dy + dz * dz;
      const k = 2 * dot / (d2 * (im + io)); // az i-re ható lökés k·d, k < 0
      vx[i] += k * im * dx; vy[i] += k * im * dy; vz[i] += k * im * dz;
      vx[o] -= k * io * dx; vy[o] -= k * io * dy; vz[o] -= k * io * dz;
      this.collisions++;
      if (io === 0) acc[dx > 0 ? ACC.JMA : ACC.JMB] += Math.sign(dx) * -k * dx;
      else acc[this.x[i] + this.x[o] < 2 * this.splitX ? ACC.VA : ACC.VB] -= k * d2;
      this.ver[i]++;
      if (io === 0) this._repredict(i);
      else { this.ver[o]++; this._repredict(i); this._repredict(o); }
      return;
    }
    if (o === PISTON && this.pist.ver !== this.evV[i]) { this.stale++; this._repredict(i); return; }
    this._moveTo(i, this.now);
    if (o === CROSS_X || o === CROSS_Y || o === CROSS_DN) {
      this._unlink(i, this.cy[i] * this.nx + this.cx[i]);
      // a cellát a mozgás iránya dönti el, nem a kerekített hely (nehézségi erőben az esemény fajtája)
      if (o === CROSS_X) this.cx[i] += vx[i] > 0 ? 1 : -1;
      else if (o === CROSS_DN) this.cy[i]--;
      else this.cy[i] += this.g || vy[i] > 0 ? 1 : -1;
      this._push(i, this.cy[i] * this.nx + this.cx[i]);
      // a pálya ugyanaz, így a verzió marad: a többiek előrejelzése érvényes
      this._repredict(i);
      return;
    }
    if (o <= PASS && o > RIM) {
      // a lyukon át a fal síkjához ért: másik oldalra kerül, a pálya ugyanaz
      const p = this.parts[PASS - o];
      p.side[i] ^= 1;
      (p.side[i] ? p.nR : p.nL)[s]++;
      this._repredict(i);
      return;
    }
    this.wallHits++;
    if (o === PISTON) {
      this.hits[1]++;
      const q = this._pistNow(), u = vx[i] - q.v, e0 = vx[i] * vx[i];
      if (q.M === Infinity) { vx[i] -= 2 * u; acc[ACC.JR] += 2 * m * u; }
      else {
        const J = 2 * u / (im + 1 / q.M);
        vx[i] -= J * im; q.v += J / q.M; acc[ACC.JR] += J;
        q.a = -q.F / q.M;
        // a kifelé lökött dugattyú a többi korong érintkezését csak késlelteti, így
        // azok előrejelzése időben elavultnak bizonyul; most nem kell újraszámolni
        q.ver++; this._pistonEvent(); this._treeUpdate(this.n);
      }
      acc[ACC.W] += 0.5 * m * (vx[i] * vx[i] - e0);
    } else if (o === WZ0 || o === WZ1) {
      const k = o === WZ0 ? 4 : 5, T = this.wallT[k], v0 = Math.abs(vz[i]);
      let v1 = v0;
      if (T === T) {
        const e0 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
        v1 = this._emit(T, im); vx[i] = this._vt; vy[i] = this._vt2;
        let dq = 0.5 * m * (v1 * v1 + vx[i] * vx[i] + vy[i] * vy[i] - e0);
        const f = this._heatCap(dq, T, this.wallC[k], e0, v1 * v1 + vx[i] * vx[i] + vy[i] * vy[i], m);
        if (f !== 1) { v1 *= f; vx[i] *= f; vy[i] *= f; dq = 0.5 * m * (v1 * v1 + vx[i] * vx[i] + vy[i] * vy[i] - e0); }
        acc[k === 4 ? ACC.QZ0 : ACC.QZ1] += dq;
        if (this.wallC[k] < Infinity) this.wallT[k] = Math.max(0, T - dq / this.wallC[k]);
      }
      vz[i] = k === 4 ? v1 : -v1;
      this.hits[k]++;
      acc[this.x[i] < this.splitX ? ACC.JZA : ACC.JZB] += m * (v0 + v1);
    } else if (o <= RIM) {
      // a lyuk pereme: rugalmas visszapattanás egy rögzített pontról (x, y-ban)
      const c = RIM - o, p = this.parts[c >> 6], ex = p.x - this.x[i], ey = p.rims[c & 63] - this.y[i];
      const k = 2 * (vx[i] * ex + vy[i] * ey) / (ex * ex + ey * ey);
      vx[i] -= k * ex; vy[i] -= k * ey;
      acc[p.side[i] ? ACC.JMB : ACC.JMA] += Math.abs(m * k * ex);
    } else if (o <= PART) {
      const p = this.parts[PART - o], left = vx[i] > 0, v0 = Math.abs(vx[i]);
      let v1 = v0;
      if (p.T === p.T) {
        const e0 = v0 * v0 + vy[i] * vy[i] + vz[i] * vz[i];
        v1 = this._emit(p.T, im); vy[i] = this._vt;
        if (this.dim === 3) vz[i] = this._vt2;
        let dq = 0.5 * m * (v1 * v1 + vy[i] * vy[i] + vz[i] * vz[i] - e0);
        const f = this._heatCap(dq, p.T, p.C, e0, v1 * v1 + vy[i] * vy[i] + vz[i] * vz[i], m);
        if (f !== 1) { v1 *= f; vy[i] *= f; vz[i] *= f; dq = 0.5 * m * (v1 * v1 + vy[i] * vy[i] + vz[i] * vz[i] - e0); }
        acc[ACC.QP] += dq; p.T = Math.max(0, p.T - dq / p.C);
      }
      vx[i] = left ? -v1 : v1;
      acc[left ? ACC.JMA : ACC.JMB] += m * (v0 + v1);
    } else {
      const k = WL - o, T = this.wallT[k], horiz = k < 2; // 0 bal, 1 jobb, 2 alsó, 3 felső
      const v0 = Math.abs(horiz ? vx[i] : vy[i]);
      // nehézségi erőben a padlóról legalább akkora sebességgel indul, hogy 10⁻⁶·h-t emelkedjen:
      // (közel) nulla sebességnél a következő padlóesemény ugyanabba a pillanatba esne, és az
      // advance() nem érne véget (pl. T = 0-s padló, nyugvó korong). Az így hozzáadott energia
      // legfeljebb m·g·10⁻⁶·h, és termikus mozgásnál csak ritkán (~ g·10⁻⁶·h·m/T eséllyel) kell.
      const vmin = k === 2 && this.g ? Math.sqrt(2e-6 * this.g * this.h) : 0;
      let v1 = vmin && v0 < vmin ? vmin : v0;
      if (T === T) {
        const e0 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
        v1 = this._emit(T, im);
        if (vmin && v1 < vmin) v1 = vmin;
        let t2 = this.dim === 3 ? this._vt2 : 0;
        let dq = 0.5 * m * (v1 * v1 + this._vt * this._vt + t2 * t2 - e0);
        const f = this._heatCap(dq, T, this.wallC[k], e0, v1 * v1 + this._vt * this._vt + t2 * t2, m);
        if (f !== 1) {
          v1 *= f; this._vt *= f; t2 *= f;
          if (vmin && v1 < vmin) v1 = vmin;
          dq = 0.5 * m * (v1 * v1 + this._vt * this._vt + t2 * t2 - e0);
        }
        acc[ACC.QL + k] += dq;
        if (this.wallC[k] < Infinity) this.wallT[k] = Math.max(0, T - dq / this.wallC[k]);
        if (horiz) vy[i] = this._vt; else vx[i] = this._vt;
        if (this.dim === 3) vz[i] = t2;
      }
      if (horiz) vx[i] = k === 0 ? v1 : -v1; else vy[i] = k === 2 ? v1 : -v1;
      const J = m * (v0 + v1);
      this.hits[k]++;
      if (k < 2) acc[k] += J;
      else acc[ACC.JBA + 2 * (k - 2) + (this.x[i] < this.splitX ? 0 : 1)] += J;
    }
    this.ver[i]++;
    this._repredict(i);
  }

  /* dt-vel előbbre lép, vagy maxEvents esemény után megáll; az elért időt adja vissza. */
  advance(dt, maxEvents = Infinity) {
    if (this.dirty) this._predictAll();
    const target = this.now + dt, evT = this.evT;
    let k = 0;
    for (;;) {
      const i = this.node[1];
      if (evT[i] > target) break;
      if (++k > maxEvents) return this.now;
      this._process(i);
    }
    this.now = target;
    return target;
  }

  // ---- mérések -------------------------------------------------------------------
  positions(out) {
    const now = this.now;
    if (this.g) { for (let i = 0; i < this.n; i++) { out[2 * i] = this.xAt(i); out[2 * i + 1] = this.yAt(i); } return out; }
    for (let i = 0; i < this.n; i++) { const d = now - this.t[i]; out[2 * i] = this.x[i] + this.vx[i] * d; out[2 * i + 1] = this.y[i] + this.vy[i] * d; }
    return out;
  }
  positions3(out) {
    const now = this.now;
    if (this.g) { for (let i = 0; i < this.n; i++) { out[3 * i] = this.xAt(i); out[3 * i + 1] = this.yAt(i); out[3 * i + 2] = this.zAt(i); } return out; }
    for (let i = 0; i < this.n; i++) { const d = now - this.t[i]; out[3 * i] = this.x[i] + this.vx[i] * d; out[3 * i + 1] = this.y[i] + this.vy[i] * d; out[3 * i + 2] = this.z[i] + this.vz[i] * d; }
    return out;
  }
  speed(i) { const vy = this.vyAt(i); return this.dim === 3 ? Math.hypot(this.vx[i], vy, this.vz[i]) : Math.hypot(this.vx[i], vy); }
  kinetic(i) { return 0.5 * this.sm[this.sp[i]] * (this.vx[i] ** 2 + this.vyAt(i) ** 2 + this.vz[i] ** 2); }
  /* Helyzeti energia a nehézségi erőtérben: Σ m g y (a középpont magasságával). */
  potential() { let e = 0; if (this.g) for (let i = 0; i < this.n; i++) e += this.sm[this.sp[i]] * this.g * this.yAt(i); return e; }
  kineticEnergy() { let e = 0; for (let i = 0; i < this.n; i++) e += this.kinetic(i); return e; }
  /* Teljes energia: mozgási + (nehézségi erőben) helyzeti. */
  energy() { const e = this.kineticEnergy(); return this.g ? e + this.potential() : e; }
  /* A mozgó részecskék teljes lendülete: [px, py, pz]. */
  momentum() { const p = [0, 0, 0]; for (let i = 0; i < this.n; i++) { const m = this.sm[this.sp[i]]; p[0] += m * this.vx[i]; p[1] += m * this.vyAt(i); p[2] += m * this.vz[i]; } return p; }
  /* A filter(i)-n átengedett mozgó korongok hőmérséklete: ⟨½mv²⟩ / (dim/2). */
  temperature(filter) {
    let e = 0, n = 0;
    for (let i = 0; i < this.n; i++) if (this.sm[this.sp[i]] > 0 && (!filter || filter(i))) { e += this.kinetic(i); n++; }
    return n ? e / n / this.half : NaN;
  }
  /* Az s fajta középpontjai számára elérhető térfogat (síkban terület), a dugattyúig. */
  freeVolume(s = 0) { const r = this.sr[s], a = (this.pistonX() - 2 * r) * (this.h - 2 * r); return this.dim === 3 ? a * (this.d - 2 * r) : a; }
  /* Darabszám és mozgási energia oldalanként és fajtánként:
     { nA: [fajtánként], nB: […], eA, eB }, A = a splitX-től balra. */
  sides() {
    const S = this.species.length, o = { nA: new Array(S).fill(0), nB: new Array(S).fill(0), eA: 0, eB: 0 };
    for (let i = 0; i < this.n; i++) {
      if (this.sm[this.sp[i]] === 0) continue;
      if (this.xAt(i) < this.splitX) { o.nA[this.sp[i]]++; o.eA += this.kinetic(i); } else { o.nB[this.sp[i]]++; o.eB += this.kinetic(i); }
    }
    return o;
  }
  /* Egy fajta (vagy mind: -1) sebességei a `hist` osztályaiba számolva. */
  speedHist(hist, vmax, species = -1) {
    const b = hist.length;
    for (let i = 0; i < this.n; i++) {
      if (this.sm[this.sp[i]] === 0 || (species >= 0 && this.sp[i] !== species)) continue;
      const k = Math.floor(this.speed(i) / vmax * b);
      if (k < b) hist[k]++;
    }
    return hist;
  }
  /* A legkisebb rés két korong és korong–fal között; negatív = átfedés. O(N²). */
  minGap() {
    let g = Infinity;
    const R = this.pistonX();
    for (let i = 0; i < this.n; i++) {
      const si = this.sp[i], r = this.sr[si], x = this.xAt(i), y = this.yAt(i), z = this.zAt(i);
      if (this.sm[si] === 0) continue;
      g = Math.min(g, x - r, R - r - x, y - r, this.h - r - y);
      if (this.dim === 3) g = Math.min(g, z - r, this.d - r - z);
      for (const p of this.parts) {
        if (!p.mask[si]) continue;
        if (!p.holes || !this._inHole(p, y)) g = Math.min(g, Math.abs(x - p.x) - r);
        if (p.holes) for (const ye of p.rims) g = Math.min(g, Math.hypot(x - p.x, y - ye) - r);
      }
      for (let j = 0; j < this.n; j++) {
        if (j === i || (j < i && this.sm[this.sp[j]] > 0)) continue;
        g = Math.min(g, Math.hypot(this.xAt(j) - x, this.yAt(j) - y, (this.zAt(j) - z) * this.zf[this.sp[j]]) - r - this.sr[this.sp[j]]);
      }
    }
    return g;
  }
}

// ---- időablakos átlagok ----------------------------------------------------------
/* A sample()-t képkockánként kell hívni; a read() az utolsó `window` szimulációs
   idő átlagait adja. `inset`: a korongközéppontok távolsága a falaktól (egy
   sugár); a falak helyett ekkor a középpontok által elért vonalak számítanak,
   mint a merev korongok elméletében. 0 = a geometriai hosszak.
   Térben a nyomás erő / terület, terület = hossz × mélység; a p, pA, pB csak az
   x- és y-falakból jön. Ezekre ideális gázban az erő N kT / (a falra merőleges
   elérhető hossz), így inset 0 mellett a gömbök által el nem érhető mélység
   kiesik; a z-falakon nem (pZ, külön). Hőmérséklet: ⟨½mv²⟩ / (dim/2). */
class Meter {
  constructor(sim, window, inset = 0) { this.sim = sim; this.window = window; this.inset = inset; this.reset(); }
  reset() { this.buf = []; this.sample(); }
  sample() {
    const s = this.sim, b = this.buf, t = s.now;
    if (b.length && b[b.length - 1].t >= t) return;
    const side = s.sides();
    b.push({ t, acc: s.acc.slice(), eA: side.eA, eB: side.eB, nA: side.nA, nB: side.nB, X: s.pistonX() });
    let k = 0;
    while (k + 2 < b.length && b[k + 1].t <= t - this.window) k++;
    if (k) b.splice(0, k);
  }
  read() {
    const s = this.sim, b = this.buf, a = b[0], z = b[b.length - 1], dt = z.t - a.t;
    if (!(dt > 0)) return null;
    const d = k => z.acc[k] - a.acc[k], A = ACC, c = this.inset;
    const S = z.nA.length, nA = new Array(S).fill(0), nB = new Array(S).fill(0);
    let eA = 0, eB = 0, X = 0;
    for (let k = 1; k < b.length; k++) {
      eA += b[k].eA; eB += b[k].eB; X += b[k].X;
      for (let q = 0; q < S; q++) { nA[q] += b[k].nA[q]; nB[q] += b[k].nB[q]; }
    }
    const K = b.length - 1;
    eA /= K; eB /= K; X /= K;
    for (let q = 0; q < S; q++) { nA[q] /= K; nB[q] /= K; }
    const H = s.h - 2 * c, xa = s.splitX - c, xb = X - s.splitX - c, W = X - 2 * c;
    const D3 = s.dim === 3, D = D3 ? s.d - 2 * c : 1, hf = s.half, dm = s.dim;
    const JA = d(A.JBA) + d(A.JTA), JB = d(A.JBB) + d(A.JTB);
    const sum = v => v.reduce((p, q) => p + q, 0);
    return {
      time: dt, X, nA, nB,
      TA: eA / sum(nA) / hf, TB: eB / sum(nB) / hf, T: (eA + eB) / (sum(nA) + sum(nB)) / hf,
      // nyomás: lendület / idő / hossz (térben terület); falanként, oldalanként, az összes x-, y-falon
      pLeft: d(A.JL) / dt / (H * D), pRight: d(A.JR) / dt / (H * D),
      pBottom: (d(A.JBA) + d(A.JBB)) / dt / (W * D), pTop: (d(A.JTA) + d(A.JTB)) / dt / (W * D),
      pA: (d(A.JL) + JA) / dt / ((H + 2 * xa) * D), pB: (d(A.JR) + JB) / dt / ((H + 2 * xb) * D),
      p: (d(A.JL) + d(A.JR) + JA + JB) / dt / ((2 * H + 2 * W) * D),
      // térben a két z-fal együtt (első + hátsó), és oldalanként
      pZ: D3 ? (d(A.JZA) + d(A.JZB)) / dt / (2 * W * H) : NaN,
      pZA: D3 ? d(A.JZA) / dt / (2 * xa * H) : NaN, pZB: D3 ? d(A.JZB) / dt / (2 * xb * H) : NaN,
      // a hártyát A (bal) felé toló eredő erő hosszegységre (területre) = p_B - p_A
      pMembrane: (d(A.JMB) - d(A.JMA)) / dt / (H * D),
      // viriálnyomás, falzaj nélkül: (2/dim · mozgási energia + 1/dim · Σ d·J / Δt) / térfogat
      pVirial: (2 / dm * (eA + eB) + (d(A.VA) + d(A.VB)) / dt / dm) / (W * H * D),
      pVirialA: (2 / dm * eA + d(A.VA) / dt / dm) / (xa * H * D), pVirialB: (2 / dm * eB + d(A.VB) / dt / dm) / (xb * H * D),
      // a falak által a gáznak adott hő időegységenként, és a dugattyú teljesítménye
      qLeft: d(A.QL) / dt, qRight: d(A.QR) / dt, qBottom: d(A.QB) / dt, qTop: d(A.QT) / dt, qPartition: d(A.QP) / dt,
      qBack: d(A.QZ0) / dt, qFront: d(A.QZ1) / dt,
      power: d(A.W) / dt,
    };
  }
}

/* Profil x (vagy axis = 'y': y) mentén, exponenciális felejtéssel (tau időállandó;
   Infinity = sima átlag): sávonként a fajták számsűrűsége és a hőmérséklet. */
class Profile {
  constructor(sim, bins, tau = Infinity, inset = 0, axis = 'x') {
    this.sim = sim; this.bins = bins; this.tau = tau; this.inset = inset; this.axis = axis;
    this.cnt = sim.species.map(() => new Float64Array(bins));
    this.e = new Float64Array(bins); this.n = new Float64Array(bins);
    this.reset();
  }
  reset() { this.weight = 0; this.last = this.sim.now; for (const c of this.cnt) c.fill(0); this.e.fill(0); this.n.fill(0); }
  sample() {
    const s = this.sim, B = this.bins, f = this.tau < Infinity ? Math.exp((this.last - s.now) / this.tau) : 1;
    this.last = s.now;
    this.weight = this.weight * f + 1;
    if (f !== 1) { for (const c of this.cnt) for (let k = 0; k < B; k++) c[k] *= f; for (let k = 0; k < B; k++) { this.e[k] *= f; this.n[k] *= f; } }
    const Y = this.axis === 'y', L = Y ? s.h : s.w;
    for (let i = 0; i < s.n; i++) {
      const q = s.sp[i];
      if (s.sm[q] === 0) continue;
      const k = Math.min(B - 1, Math.max(0, Math.floor((Y ? s.yAt(i) : s.xAt(i)) / L * B)));
      this.cnt[q][k]++; this.n[k]++; this.e[k] += s.kinetic(i);
    }
  }
  /* a k. sáv közepe (x vagy y) */
  x(k) { return (k + 0.5) * (this.axis === 'y' ? this.sim.h : this.sim.w) / this.bins; }
  T(k) { return this.n[k] ? this.e[k] / this.n[k] / this.sim.half : NaN; }
  /* területre (2D) vagy térfogatra (3D; a mélység mínusz 2·inset); a sáv keresztmetszete a
     másik irányban szintén mínusz 2·inset */
  density(sp, k) {
    const s = this.sim, Y = this.axis === 'y', D = s.dim === 3 ? s.d - 2 * this.inset : 1;
    return this.cnt[sp][k] / this.weight / (Y ? s.h / this.bins * (s.w - 2 * this.inset) * D : s.w / this.bins * (s.h - 2 * this.inset) * D);
  }
}

// ---- elmélet (2D) ------------------------------------------------------------------
const PI = Math.PI;
const theory = {
  /* Henderson-féle kompresszibilitási tényező p/(n kT) η kitöltési hányadnál. */
  henderson: eta => (1 + eta * eta / 8) / ((1 - eta) * (1 - eta)),
  contactG: eta => (1 - 7 * eta / 16) / ((1 - eta) * (1 - eta)),
  /* 2D Maxwell–Boltzmann sebességsűrűség és eloszlásfüggvénye. */
  speedPdf: (v, T, m = 1) => m * v / T * Math.exp(-m * v * v / (2 * T)),
  speedCdf: (v, T, m = 1) => 1 - Math.exp(-m * v * v / (2 * T)),
  /* Ütközések korongonként és időegységenként; átlagos szabad úthossz. */
  collisionRate: (n, r, T, m = 1) => 4 * n * r * Math.sqrt(PI * T / m) * theory.contactG(n * PI * r * r),
  meanFreePath: (n, r) => 1 / (Math.SQRT2 * 2 * n * 2 * r * theory.contactG(n * PI * r * r)) ,
  /* Enskog (első Sonine-rend): öndiffúzió, hővezetési tényező (Gass 1971). */
  diffusion: (n, r, T, m = 1) => Math.sqrt(T / (PI * m)) / (4 * n * r * theory.contactG(n * PI * r * r)),
  conductivity(n, r, T, m = 1) {
    const eta = n * PI * r * r, g = theory.contactG(eta), b = 2 * eta;
    return Math.sqrt(T / (PI * m)) / r * 1.029 * (1 / g + 1.5 * b + 0.8718 * b * b * g);
  },
  /* Lépcső (x < x0-nál 1) szétterülése a 0…W visszaverő végek között: sűrűség. */
  stepDiffusion(x, t, D, W, x0) {
    let c = x0 / W;
    for (let k = 1; k < 400; k++) {
      const q = k * PI / W, e = Math.exp(-D * q * q * t);
      if (e < 1e-12) break;
      c += 2 / (k * PI) * Math.sin(q * x0) * Math.cos(q * x) * e;
    }
    return c;
  },
  /* Hány korongot (n-ből) tegyünk az a1 területre T1-en, a többit a2-re T2-n, hogy
     az n·T·Z(η) nyomások egyenlők legyenek: hanghullám nélküli indulás. */
  isobaricSplit({ n, r, T1, T2, a1, a2 }) {
    const p = (k, a, T) => k / a * T * theory.henderson(k * PI * r * r / a);
    let lo = 0, hi = n;
    for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if (p(k, a1, T1) < p(n - k, a2, T2)) lo = k; else hi = k; }
    return Math.round(lo);
  },
  /* Merevkorong-keverék skálázott részecskés elmélete: comps = [{ n, r }].
     Eredmény: { p: p/kT, mu: [μ_i/kT a tömegtag nélkül] }. */
  spt(comps) {
    let rho = 0, s = 0, eta = 0;
    for (const c of comps) { rho += c.n; s += c.n * c.r; eta += c.n * PI * c.r * c.r; }
    const f = 1 - eta, p = rho / f + PI * s * s / (f * f);
    return { p, eta, mu: comps.map(c => Math.log(c.n) - Math.log(f) + 2 * PI * c.r * s / f + PI * c.r * c.r * p) };
  },
  /* Ozmotikus egyensúly: Ns oldószerkorong az A (aA terület) és a B oldal (aB,
     Nu oldott koronggal) között. A két fajtára a terület eltérhet (ami a
     középpontoknak elérhető). Eredmény: az oldószer darabszámai és a nyomások. */
  osmosis({ Ns, rs, Nu, ru, aA, aB, aBu = aB, T = 1 }) {
    let lo = 1e-9, hi = Ns - 1e-9;
    const nu = Nu / aBu;
    const side = NA => [theory.spt([{ n: NA / aA, r: rs }]), theory.spt([{ n: (Ns - NA) / aB, r: rs }, { n: nu, r: ru }])];
    for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2, [a, b] = side(mid); if (a.mu[0] < b.mu[0]) lo = mid; else hi = mid; }
    const [a, b] = side(lo);
    return { NA: lo, NB: Ns - lo, pA: a.p * T, pB: b.p * T, dp: (b.p - a.p) * T, vantHoff: nu * T, etaB: b.eta };
  },
};

// ---- elmélet merev gömbökre (tömbi; a vékony rétegben a transzport eltér) --------
/* erf, |hiba| < 1,2e-7 (Numerical Recipes, erfc). */
function erf(x) {
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - r : r - 1;
}
const theory3 = {
  dim: 3,
  /* Carnahan–Starling-féle p/(n kT) és az érintkezési érték, g(σ), η = n·(4/3)πr³
     kitöltési hányadnál. */
  cs: eta => (1 + eta + eta * eta - eta * eta * eta) / ((1 - eta) ** 3),
  contactG: eta => (1 - eta / 2) / ((1 - eta) ** 3),
  eta: (n, r) => n * 4 / 3 * PI * r * r * r,
  /* 3D Maxwell–Boltzmann sebességsűrűség és eloszlásfüggvénye. */
  speedPdf: (v, T, m = 1) => 4 * PI * v * v * (m / (2 * PI * T)) ** 1.5 * Math.exp(-m * v * v / (2 * T)),
  speedCdf: (v, T, m = 1) => { const x = v * Math.sqrt(m / (2 * T)); return erf(x) - 2 / Math.sqrt(PI) * x * Math.exp(-x * x); },
  /* Ütközések gömbönként és időegységenként, átlagos szabad úthossz (Enskog: g(σ)-szoros). */
  collisionRate: (n, r, T, m = 1) => 4 * n * (2 * r) ** 2 * Math.sqrt(PI * T / m) * theory3.contactG(theory3.eta(n, r)),
  meanFreePath: (n, r) => 1 / (Math.SQRT2 * PI * n * (2 * r) ** 2 * theory3.contactG(theory3.eta(n, r))),
  /* Chapman–Enskog, első rend, g(σ)-val osztva: öndiffúzió (egyforma gömböknél a
     két megjelölt fél kölcsönös diffúziója is) és hővezetési tényező az Enskog-féle
     sűrűgáz-tényezővel (második Sonine-rend: × 1,025). */
  diffusion: (n, r, T, m = 1) => 3 / (8 * n * (2 * r) ** 2) * Math.sqrt(T / (PI * m)) / theory3.contactG(theory3.eta(n, r)),
  conductivity(n, r, T, m = 1) {
    const s = 2 * r, eta = theory3.eta(n, r), g = theory3.contactG(eta), y = 4 * eta;
    return 75 / (64 * s * s) * Math.sqrt(T / (PI * m)) * 1.025 * (1 / g + 1.2 * y + 0.755 * y * y * g);
  },
  stepDiffusion: theory.stepDiffusion,
  /* Egyatomos ideális gáz megfordítható adiabatikus változása: T V^(2/3) = állandó. */
  adiabaticT: (T1, V1, V2) => T1 * (V1 / V2) ** (2 / 3),
  /* Hány gömböt (n-ből) tegyünk az a1 térfogatba T1-en, a többit a2-be T2-n, hogy
     az n·T·Z(η) a két oldalon egyenlő legyen. */
  isobaricSplit({ n, r, T1, T2, a1, a2 }) {
    const p = (k, a, T) => k / a * T * theory3.cs(theory3.eta(k / a, r));
    let lo = 0, hi = n;
    for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if (p(k, a1, T1) < p(n - k, a2, T2)) lo = k; else hi = k; }
    return Math.round(lo);
  },
  /* Merevgömb-keverék nyomása, p/kT (Boublík–Mansoori–Carnahan–Starling),
     comps = [{ n, r }]. */
  bmcsl(comps) {
    const xi = [0, 1, 2, 3].map(k => PI / 6 * comps.reduce((a, c) => a + c.n * (2 * c.r) ** k, 0)), f = 1 - xi[3];
    return 6 / PI * (xi[0] / f + 3 * xi[1] * xi[2] / (f * f) + (3 - xi[3]) * xi[2] ** 3 / (f * f * f));
  },
};
theory.dim = 2;
theory.adiabaticT = (T1, V1, V2) => T1 * V1 / V2;
theory.erf = theory3.erf = erf;

/* Rögzített korongok oszlopa x-nél, kb. `gap` szabad résekkel; az első és az
   utolsó középpont a falon van, így minden rés egyforma. */
function column(x, h, r, gap) {
  const k = Math.max(1, Math.round(h / (2 * r + gap)));
  return Array.from({ length: k + 1 }, (_, i) => [x, i * h / k]);
}

root.Gas = { Sim, Meter, Profile, theory, theory3, theoryFor: sim => (sim.dim === 3 ? theory3 : theory), column, makeRng, ACC };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Gas;
})(typeof globalThis !== 'undefined' ? globalThis : this);
