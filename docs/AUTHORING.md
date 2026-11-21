# Leckeírási útmutató

Ez a dokumentum a leckék szerzőinek (embereknek és AI-ügynököknek) szól. Minden lecke egyetlen önálló HTML-fájl a `lessons/<szint>/<id>.html` helyen, ahol az `<id>` pontosan a `data/curriculum.json`-ban szereplő azonosító.

## 1. Alapelv: csak a korábbiakra építünk

A tanterv (`data/curriculum.json`) minden leckéhez megadja:
- `prereqs` – közvetlen előfeltétel-leckék,
- `concepts` – amit EZ a lecke vezet be,
- `uses` – korábbi ismeretek, amikre támaszkodhat,
- `outline` – a lecke vázlata.

**Szabály:** a lecke csak olyan fizikai fogalmat, képletet, jelölést és MATEMATIKAI eszközt használhat, amely
(a) ebben a leckében be van vezetve és el van magyarázva, vagy
(b) a tantervben a listában korábbi leckében szerepel (főleg a prereqs-láncon).
Ha egy fogalom még nem volt (pl. L1-ben a „munka”, vagy L2 elején a deriválás), akkor NEM használjuk – vagy elemi módon, helyben megmagyarázzuk. Ha egy korábbi ismeretre építünk, linkeljük be: `<a href="../L1/L1-mech-03-sebesseg.html">sebesség</a>`.
Előretekintés („később látni fogjuk…”) megengedett, de a megértés nem múlhat rajta.

A szinthez illő nyelvezet: L1 (12–14 évesek) rövid mondatok, hétköznapi példák, sok kép, minimális algebra; L5 tömör, egyetemi előkészítő stílus.

## 2. Fájlváz

```html
<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LECKE CÍME</title>
<link rel="stylesheet" href="../../assets/vendor/katex/katex.min.css">
<link rel="stylesheet" href="../../assets/css/style.css">
<script src="../../assets/js/fig.js"></script>
<script defer src="../../assets/vendor/katex/katex.min.js"></script>
<script defer src="../../assets/vendor/katex/contrib/auto-render.min.js"></script>
<script defer src="../../assets/js/curriculum.js"></script>
<script defer src="../../assets/js/core.js"></script>
</head>
<body data-lesson="L2-mech-05-newton-2">
<article class="lesson">
  <section> <h2>…</h2> … </section>
  …
  <section> <h2>Összefoglalás</h2> … </section>
  <section class="exercises"> <h2>Gyakorló feladatok</h2> … </section>
</article>
</body>
</html>
```

A `fig.js` **nem** defer-rel töltődik (hogy a leckében lévő `<script>Fig.make(…)</script>` hívások azonnal működjenek). A címet, szint/témakör címkéket, összefoglaló mondatot, előismeret-dobozt, tartalomjegyzéket, lapozót a `core.js` generálja a tantervből – ezeket NE írd bele kézzel. `<h1>`-et ne írj.

## 3. Szerkezet

1. **Bevezető** (első `<section>`, `<h2>` címmel, pl. „Miről szól ez a lecke?” vagy egy beszédes cím): motiváció, hétköznapi jelenség vagy kérdés.
2. **Tartalmi szakaszok** `<h2>`, alfejezetek `<h3>`. Fogalmak definíciója, törvények, levezetések – lépésenként.
3. **Kidolgozott példák** a szövegbe ágyazva (legalább 2, L4–L5-ben 3–5).
4. **Összefoglalás** – a legfontosabb képletek, gondolatok tömören (lista vagy táblázat).
5. **Gyakorló feladatok** – legalább 6 (L4–L5-ben 8–12), növekvő nehézséggel, mindegyikhez teljes, lépésenkénti megoldás.

Terjedelem (tiszta szöveg a feladatokkal együtt) kb.: L1 2000–3500 szó, L2–L3 3000–5000, L4–L5 4000–7000. A minőség és az érthetőség fontosabb a hossznál, de L1-ben ne legyen nyomasztóan hosszú: inkább több ábra, kevesebb szöveg.

## 4. Elemek

### Dobozok
```html
<div class="box def" data-title="Sebesség"> … </div>        <!-- Definíció -->
<div class="box law" data-title="Newton II. törvénye"> … </div>  <!-- Törvény / tétel -->
<div class="box example" data-title="Fékező autó"> … <details class="solution"> … </details></div>
<div class="box note"> … </div>        <!-- Megjegyzés -->
<div class="box warn"> … </div>        <!-- Gyakori hiba -->
<div class="box experiment" data-title="…"> … </div>  <!-- Kísérlet / Próbáld ki otthon -->
<div class="box history"> … </div>     <!-- Érdekesség, történet -->
<div class="box math" data-title="…"> … </div>  <!-- Matematikai kitérő -->
```
A `data-kind="…"` felülírja a doboz fajtájának feliratát (pl. `data-kind="Tétel"`).
A kidolgozott példák megoldása lehet nyitva is (sima szöveg), vagy `<details class="solution">`-ban – ha a tanuló előbb maga próbálkozhat.

### Feladatok
```html
<div class="exercise" data-difficulty="2" data-title="opcionális rövid cím">
  <p>Feladat szövege…</p>
  <div class="check" data-answer="80" data-tol="1%" data-unit="\mathrm{s}" data-label="t ="></div>
  <details class="hint"><p>Tipp…</p></details>
  <details class="solution"><p>Teljes megoldás…</p></details>
</div>
```
- `data-difficulty`: 1–5 csillag (a szinten belüli nehézség).
- `.check`: számeredmény-ellenőrző. `data-answer` ponttal írt szám (SI vagy a megadott egységben), `data-tol` relatív (`2%`) vagy abszolút (`0.1`) tűrés. Több részkérdésnél több `.check` is lehet. Csak akkor használd, ha egyértelmű számeredmény van.
- A `summary` (Tipp / Megoldás) automatikusan generálódik; adhatsz sajátot is.

### Képletek (KaTeX)
- Szövegközi: `$...$`, kiemelt: `$$...$$`. Igazításhoz: `$$\begin{aligned} … \end{aligned}$$`.
- **Tizedesvessző**: `2{,}5` (kapcsos zárójelben, különben a KaTeX szóközt tesz utána). Szövegben: 2,5.
- **Mértékegység**: `\unit{m/s^2}` → vékony szóköz + álló betű: `$9{,}81\unit{m/s^2}$`. Fok: `30^\circ`. Önmagában: `\mathrm{kg}`.
- Makrók: `\unit{}`, `\dd` (álló d differenciálhoz: `\frac{\dd x}{\dd t}`), `\e` (álló e), `\vv{F}` = `\vec F`, `\abs{x}`, `\avg{x}`.
- Vektor: `\vec F`, egységvektor: `\hat n`. Szorzás: `\cdot`, nagy szám: `3\cdot 10^8`.
- **Mobilon a hasáb kb. 320 px széles.** Hosszú kiemelt képletet tördelj `aligned` környezettel (több sor, `&=` igazítással), vagy bontsd több `$$…$$` blokkra; a számolások behelyettesítési lépéseit tedd külön sorokba. A check.mjs jelzi a túl széles képleteket.
- HTML-ben a `<` és `&` karaktert képletben is kerüld: `\lt`, `\gt`, `\le`, `\ge`, és mátrixnál `aligned` helyett `\\` sortörés oké, de `&` helyett írd `&amp;` – a böngésző úgyis visszaalakítja.
- Dollárjelet szövegként ne használj (pénz: „dollár”).
- Magyar jelölések: út $s$, elmozdulás $\Delta x$ vagy $\vec{s}$, idő $t$, sebesség $v$, gyorsulás $a$, tömeg $m$, erő $F$, nehézségi gyorsulás $g$ (L1–L2-ben kerekítve $g \approx 10\unit{m/s^2}$ is megengedett, de mondd ki), sűrűség $\rho$, nyomás $p$, lendület (impulzus) $I = mv$ (L4-től $\vec p$ is bevezethető, megjegyezve, hogy a nemzetközi irodalom így jelöli), munka $W$, energia $E$, teljesítmény $P$, hőmennyiség $Q$, hőmérséklet $T$ (K) ill. $t$ (°C), feszültség $U$, áramerősség $I$, ellenállás $R$, töltés $Q$ vagy $q$, kapacitás $C$, mágneses indukció $B$, frekvencia $f$, körfrekvencia $\omega$, hullámhossz $\lambda$, perdület $\vec N$ vagy $\vec L$ (mondd ki melyiket használod).

### Ábrák (fig.js) – vektoros SVG
Minden ábra egy `<figure class="fig" id="f-…">` és egy közvetlenül utána álló `<script>`. A `figcaption` kötelező, számozva: „1. ábra. …”.

```html
<figure class="fig" id="f-lejto"><figcaption>2. ábra. Erők a lejtőn.</figcaption></figure>
<script>
Fig.make('#f-lejto', { x: [-0.5, 9], y: [-0.8, 6], width: 520 }, f => {
  const V = Fig.V;
  const I = f.incline([0, 0], 30, 8.5);                 // lejtő: {a, b, top, dir, normal, at(s)}
  const c = V.add(I.at(0.55), V.mul(I.normal, 0.5));
  f.box(c, 1.4, 1, { angle: 30, label: 'm' });
  f.arrow(c, V.add(c, [0, -2.2]), { color: 'red', label: 'm\\vec g' });
  f.ground([-0.5, 0], [9, 0]);
});
</script>
```

**Koordináták** matematikaiak (y felfelé). `x`, `y`: a látható tartomány; `width`: px-ben a teljes szélesség (alapért. 560; a lépték `width/(x1-x0)`, az y-irányú lépték ugyanaz → a magasság ebből adódik). Hagyj margót a feliratoknak. Az ábra mobilon arányosan kicsinyedik.

**Feliratok** (minden `label`, `text`) LaTeX MATEK módban: `'v_0'`, `'\\vec F'`, sima szöveghez `'\\text{talaj}'`. JS-sztringben a `\` duplázandó!

**Színek**: `'fg'` (alap), `'muted'`, `'blue'`, `'red'`, `'green'`, `'orange'`, `'purple'`, `'teal'`, `'brown'`, `'gray'`, `'yellow'`, `'fill'` (háttérszín). Sötét módban automatikusan igazodnak – ne használj fix hex színt. Konvenció: erők piros/kék/zöld, sebesség kék, gyorsulás narancs/lila, fénysugár narancs, pozitív töltés piros, negatív kék.

**Közös opciók**: `color`, `width` (vonalvastagság px), `fill`, `fillOpacity`, `dash` (`true` vagy `'6 4'`), `opacity`, `label`, `at` ('end'|'mid'|'start'|0..1 – felirat helye a szakaszon), `side` ('left'|'right'), `labelAt` (horgony: 'n','s','e','w','ne','nw','se','sw','c' vagy [dx,dy] irány), `offset` (px).

**Elemek**
| Hívás | Leírás |
|---|---|
| `line(p, q, o)`, `polyline(pts, o)`, `polygon(pts, o)`, `rect(p, w, h, o)` | alapalakzatok (`rect`: p = bal alsó sarok) |
| `circle(c, r, o)`, `ellipse(c, rx, ry, {angle})`, `arc(c, r, a0, a1, o)` | kör, körív (fokban, pozitív = óramutatóval ellentétes; `arrow:true` nyílheggyel) |
| `curve(pts, o)` | sima görbe a pontokon át |
| `point(p, {label, at, color, r, hollow})` | pont |
| `arrow(p, q, o)`, `vector(p, d, o)` | nyíl p→q, ill. p-ből d vektorral (`double:true` kétvégű, `head` nyílhegy-méret px) |
| `text(p, tex, {anchor, offset, color, size, bg})` | felirat |
| `axes({xticks, yticks, grid, xlabel, ylabel, xlabelAt, ylabelAt, origin, xrange, yrange, tickFormat, xtickFormat, ytickFormat, tickSize, originLabel})` | koordinátatengelyek (tizedesvesszővel). Eltérő tengelyléptékhez add meg a `height` opciót a `Fig.make`-ben (px) – ekkor az y-lépték `height/(y1-y0)`. A `grid` lehet `true` (a jelekhez igazodik), egy lépés, vagy `[xlépés, ylépés]`. Alapból az x-felirat a nyílhegy fölött-balra, az y-felirat a nyílhegytől jobbra kerül. `f.u(px)`, `f.uy(px)`: px → egység átváltás a két irányban. |
| `grid(step)`, `plot(fn, {domain, color, dash, label, labelX, labelAt, samples})`, `param(t=>[x,y], {t:[a,b]})` | rács, grafikon, paraméteres görbe |
| `angle(csúcs, p1, p2, {label, r})`, `rightAngle(csúcs, p1, p2)` | szögív, derékszög-jel |
| `dim(p, q, label, {offset})`, `brace(p, q, label)` | méretvonal, kapcsos zárójel |
| `ground(p, q, {side:'below'|'above'|'left'})` | talaj/fal vonalkázással |
| `box(c, w, h, {angle, label, fill})`, `ball(c, r, o)` | test, golyó |
| `spring(p, q, {coils, amp})`, `pulley(c, r)`, `pin(p)` | rugó, csiga, csukló/felfüggesztés |
| `incline(p, szög, hossz, {angleLabel})` | lejtő, visszaad: `{a, b, top, dir, normal, at(s)}` |
| `trail(pts)` | pontsor (pl. stroboszkópfelvétel) |
| `wire(pts)`, `node(p)`, `resistor(p,q,o)`, `battery(p,q,{flip})`, `capacitor`, `inductor`, `lamp`, `meter(p,q,'A'|'V',o)`, `switch(p,q,{closed})`, `source(p,q)` | áramkör: az alkatrész a p→q szakasz közepére kerül, a többi vezeték |
| `charge(p, '+'|'-', {label})`, `fieldMark(p,'dot'|'cross')`, `fieldGrid(x0,x1,y0,y1,lépés,'dot'|'cross')` | töltés, mágneses tér jele (pont: felénk, kereszt: tőlünk) |
| `vectorField((x,y)=>[vx,vy], {step, scale})`, `fieldLine(fn, start, {h, steps, dir, stop})` | vektormező, erővonal |
| `lens(x, félmagasság, {type:'converging'|'diverging'})`, `mirror(p,q)`, `sphericalMirror(c,R,a0,a1)`, `axis(y)`, `ray(pts, {color})`, `objectArrow(x, h, o)` | optika |
| `wave(p, q, {lambda, amp, phase})` | szinuszhullám p→q mentén |
| `group(fn, {opacity})` | csoport |

`Fig.V` vektorműveletek: `add, sub, mul(v,k), len, norm, perp, dot, lerp(a,b,t), mid, polar(r, fok), rot(p, fok, c), angle(v)`.

**Interaktív ábra** – csúszkákkal (használd, ahol a paraméter hatásának megértése a lényeg):
```js
Fig.make('#f-hajitas', { x: [-1, 22], y: [-1, 9], width: 600,
  params: { v: { min: 5, max: 15, value: 10, step: 0.5, label: 'v_0', unit: 'm/s' },
            a: { min: 10, max: 80, value: 45, step: 1, label: '\\alpha', unit: '°' } } },
  (f, p) => { /* p.v, p.a */ });
```
Animációhoz egy paraméternél `animate: true` (és `speed`: egység/s) → Lejátszás gomb.
A paraméter `format: v => …` függvénnyel formázható kijelzés.

Ábra-irányelvek:
- Minden leckében legalább 3 ábra, L1-ben több. Ahol egy paraméter hatása a lényeg, legyen csúszkás (interaktív) ábra.
- Ne készíts széles, többpaneles ábrát (mobilon apróvá zsugorodik) – inkább két külön ábra. Szélesség ≤ 600 px.
- Hagyj elég margót a vászon szélén a feliratoknak: mobilon a feliratok legalább 12 px-esek, ezért arányaiban nagyobbak, mint desktopon. A vízszintesen kilógó felirat levágódik.
- A feliratok ne takarják egymást és a vonalakat; a check.mjs jelzi a kilógó és átfedő feliratokat.
- Grafikonok összehasonlításánál (pl. „meredekebb = gyorsabb”) figyelj: csak azonos tengelybeosztás mellett igaz – mondd ki, vagy rajzold közös tengelyre.
- Megoldásban (`<details>`) is lehet ábra: a képernyőképek készítésekor a check.mjs minden `<details>`-t kinyit.

## 5. Ellenőrzés

```
node tools/build.mjs                       # tanterv → assets/js/curriculum.js
node tools/check.mjs lessons/L1/<id>.html  # hibák (KaTeX, ábra, JS, linkek, mobil túlcsordulás)
node tools/check.mjs --figs lessons/L1/<id>.html   # + ábránkénti képek: tmp/shots/<id>/fig-NN-<ábra-id>.{desktop,mobile}[.min|.max].png
node tools/check.mjs --shot lessons/L1/<id>.html   # + teljes oldal szeletekben: tmp/shots/<id>/page.{desktop,mobile}.N.png
```
A képeket nézd meg (Read eszközzel). Az ábránkénti képek (`--figs`) a legjobbak az ábrák ellenőrzésére: csúszkás ábráknál a csúszkák alap-, minimum- és maximumállásában is elkészülnek. Nézd: olvashatók-e a feliratok, nem lógnak-e ki elemek, fizikailag helyes-e (erők iránya, hossza arányos-e, grafikon értékei egyeznek-e a szöveggel) – a szélső csúszkaállásokban is. A teljes oldalas képekkel (`--shot`) a tördelést, a dobozokat és a mobilnézetet ellenőrizd.
Saját ideiglenes fájlokat (segédszkriptek, tesztoldalak) csak a `tmp/<lecke-id>/` mappába tegyél, és a végén töröld őket; a leckefájlon kívül mást ne módosíts.

## 6. Tartalmi minőség

- Fizikailag pontos legyen. Minden számpéldát számold végig; az ellenőrző (`.check`) válasza egyezzen a megoldásban levezetett értékkel.
- Kerüld a fogalmi pongyolaságot (pl. tömeg ≠ súly; hő ≠ hőmérséklet; sebesség ≠ gyorsulás), és a gyakori tévképzeteket külön `box warn`-ban kezeld.
- Magyar szaknyelv, helyesírás (pl. „Newton II. törvénye”, „munkatétel”, „Kirchhoff-törvények”, „egyenes vonalú egyenletes mozgás”).
- Versenyszinten (L4–L5) a feladatok legyenek OKTV/Eötvös/IPhO stílusúak, de saját megfogalmazásúak (ne másolj be szó szerint ismert feladatokat).
