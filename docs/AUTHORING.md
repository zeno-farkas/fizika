# Leckeírási útmutató

Ez a dokumentum a leckék szerzőinek (embereknek és AI-ügynököknek) szól. Minden lecke egyetlen önálló HTML-fájl a `leckek/<szint>/<id>.html` helyen, ahol az `<id>` pontosan a `data/curriculum.json`-ban szereplő azonosító.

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
<link rel="icon" href="../../assets/icons/favicon.ico" sizes="32x32">
<link rel="icon" href="../../assets/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../../assets/icons/apple-touch-icon.png">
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

A `fig.js` **nem** defer-rel töltődik (hogy a leckében lévő `<script>Fig.make(…)</script>` hívások azonnal működjenek).

A `core.js` a tantervből generálja – ezeket NE írd bele kézzel:
- a keretet: fejléc (morzsamenü, haladás átvitele, téma), bal oldalt a teljes tananyag oldalsávja (szintenként, témakörönként, kereséssel; mobilon ☰ gombbal nyíló fiók), jobb oldalt a tartalomjegyzék a `<h2>`-kből;
- a lecke fejlécét: szint- és témakör-címke, a cím (`<h1>`-et ne írj), alatta egy bevezető mondat (a tanterv `blurb` mezője, ennek hiányában a `summary`);
- az előismeret-dobozt, a láblécet („Megtanultam” gomb, „Erre a leckére épül: …” a tanterv alapján, előző/következő lecke). Még nem kész (nem „ready”) leckére a motor nem tesz linket, csak tompított, dőlt „(készül)” feliratot; a lecke szövegében kézzel írt ilyen linket is futáskor felirattá alakítja (lásd az ellenőrző „Link még nem kész leckére” figyelmeztetését).

**Saját bevezető (nem kötelező):** ha a tanterv `blurb` mondata helyett mást szeretnél, írj egy `<p class="lead">…</p>`-t közvetlenül az `<article>`-be, az első `<section>` elé. A motor a cím alá helyezi, és ilyenkor a `blurb` nem jelenik meg. Egy-két mondat legyen, a tanuló szemszögéből („Megtanulod …”, „Kiderül …”).

**Az „Összefoglalás” szakasz** tartalmát (a `<h2>Összefoglalás</h2>` utáni részt a szakasz végéig) a motor automatikusan összefoglaló-dobozba (`box summary`) teszi; a `<h2>` megmarad (tartalomjegyzék). Ehhez semmit nem kell írni – csak a `<h2>` szövege legyen pontosan „Összefoglalás”. Ha a szakaszban már van doboz, ábra vagy feladat, a motor nem csomagol.

## 3. Szerkezet

1. **Bevezető** (első `<section>`, `<h2>` címmel, pl. „Miről szól ez a lecke?” vagy egy beszédes cím): motiváció, hétköznapi jelenség vagy kérdés.
2. **Tartalmi szakaszok** `<h2>`, alfejezetek `<h3>`. Fogalmak definíciója, törvények, levezetések – lépésenként.
3. **Kidolgozott példák** a szövegbe ágyazva (legalább 2, L4–L5-ben 3–5).
4. **Összefoglalás** – a legfontosabb képletek, gondolatok tömören (lista vagy táblázat).
5. **Gyakorló feladatok** – legalább 6 (L4–L5-ben 8–12), növekvő nehézséggel, mindegyikhez teljes, lépésenkénti megoldás.

Terjedelem (tiszta szöveg a feladatokkal és megoldásokkal együtt) kb.: L1 2000–3500 szó, L2–L3 3000–5000, L4–L5 4000–7000. **A szavakat prózaként számoljuk, képletek nélkül**: a `$…$` / `$$…$$` képletek, az ábrák (szkriptek, feliratok, ábraaláírások nélkül számolt szöveg) és a HTML-jelölés nem számít bele – ezt a számot írja ki a `check.mjs`, és a fenti határok erre vonatkoznak. A minőség és az érthetőség fontosabb a hossznál, de L1-ben ne legyen nyomasztóan hosszú: inkább több ábra, kevesebb szöveg.

## 4. Elemek

### Dobozok
```html
<div class="box def" data-title="Sebesség"> … </div>        <!-- Definíció -->
<div class="box law" data-title="Newton II. törvénye"> … </div>  <!-- Törvény / tétel -->
<div class="box example" data-title="Fékező autó"> … <details class="solution"> … </details></div>
<div class="box note"> … </div>        <!-- Megjegyzés -->
<div class="box warn"> … </div>        <!-- Gyakori hiba (tévképzet, tipikus tévedés) -->
<div class="box caution"> … </div>     <!-- Vigyázat! – biztonsági figyelmeztetés (áram, lézer, Napba nézés, forró víz…) -->
<div class="box experiment" data-title="…"> … </div>  <!-- Kísérlet / Próbáld ki otthon -->
<div class="box history"> … </div>     <!-- Érdekesség, történet -->
<div class="box math" data-title="…"> … </div>  <!-- Matematikai kitérő -->
<div class="box method" data-title="Erők felírása lépésenként"> … </div>  <!-- Módszer: általános megoldási recept -->
<div class="box proof"> … </div>       <!-- Levezetés (szaggatott szél, a végén ∎) -->
<div class="box summary"> … </div>     <!-- Összefoglalás (pl. egy szakasz végén; a lecke végi „Összefoglalás” szakasz automatikusan ilyen) -->
<details class="more"><summary>Kitekintés: …</summary> … </details>  <!-- nem kötelező, becsukott kiegészítés -->
```
A `data-kind="…"` felülírja a doboz fajtájának feliratát (pl. `data-kind="Tétel"`, `data-kind="Biztonsági szabályok"`).
A `box warn` a tévedésekre való („Gyakori hiba”); életvédelmi, balesetvédelmi figyelmeztetéshez a `box caution` dobozt használd (piros, felirata „Vigyázat!”).
A kidolgozott példák megoldása lehet nyitva is (sima szöveg), vagy `<details class="solution">`-ban – ha a tanuló előbb maga próbálkozhat.
- `box method`: általános eljárás, amit a tanuló más feladatokban is alkalmaz (pl. „Dinamikai feladat megoldása lépésenként”). `box proof`: hosszabb levezetés, amit a megértéshez nem kell elsőre végigolvasni; a rövid levezetés maradjon a folyó szövegben. A végén álló ∎ jelet a stíluslap teszi ki: **ne írd bele** (sem szövegként, sem `\blacksquare`-ként – különben kettő lesz, és a `\text{∎}` KaTeX-metrika-figyelmeztetést ad).
- `details.more` („Kitekintés”): a leckén túlmutató, nem kötelező kiegészítés (pl. érdekes általánosítás, előretekintés). Ha nem adsz `<summary>`-t, a felirata „Kitekintés”. A megértés nem múlhat rajta, és ne kerüljön bele olyan anyag, amelyre később építünk.
- A dobozok nincsenek számozva (a motor nem számoz); ha a szöveg hivatkozik rájuk, a `data-title` nevével hivatkozz.

### Feladatok
```html
<div class="exercise" data-key="3" data-difficulty="2" data-title="opcionális rövid cím">
  <p>Feladat szövege…</p>
  <div class="check" data-answer="80" data-tol="1%" data-unit="\mathrm{s}" data-label="t ="></div>
  <details class="hint"><p>Tipp…</p></details>
  <details class="solution"><p>Teljes megoldás…</p></details>
</div>
```
- `data-key` (KÖTELEZŐ): a feladat állandó azonosítója a leckén belül, egész szám 1–64 között, leckén belül egyedi. Ehhez kötődik a tanuló „megoldva” állapota (és a haladás átvitele eszközök között), ezért **soha nem számozzuk át**. Új leckében dokumentumsorrendben 1, 2, 3 …; ha később feladat kerül be (akár középre), az a lecke eddigi legnagyobb kulcsa + 1-et kapja; törölt feladat kulcsát nem használjuk újra; átrendezéskor a kulcs a feladattal együtt mozog. (A „N. feladat” látható sorszámot a motor továbbra is a sorrendből számolja – az változhat, a kulcs nem.)
- `data-difficulty`: 1–5 csillag (a szinten belüli nehézség).
- `data-title` (nem kötelező): rövid név, a fejlécben „3. feladat – Fékező autó”.
- `data-tag` (nem kötelező): kis címke a feladat fejlécében, pl. `data-tag="verseny"`, `data-tag="kitekintés"`. L1–L2-ben szabadon használható. Versenyfeladat forrását (pl. „OKTV 2015/16 II. kat. 2. ford. 3.”) csak ellenőrzött adatként írd ide – kitalált forrás tilos; ha nem biztos, `data-tag="klasszikus"`. A feladat szövegét és a megoldást mindig saját szavaiddal írd. Ellenőrzöttnek számít az a forrás is, amelyet a helyi `sources/` gyűjteményben megtalálsz (lásd a 6. fejezetben: „Helyi versenyforrások”). A core.js a címke elején álló ismert forrásnevet (KöMaL, GHV 333, IPhO, IdPhO, EuPhO, APhO, Eötvös, OKTV, Mikola, Ortvay, klasszikus) kattintható linkké alakítja; a buborékban a forrás teljes neve és az azonosító kibontása (év, feladat, forduló, kategória, „nyomán”) jelenik meg. Ezért a címke pontosan a mintákat kövesse (pl. `IPhO 2012 T1`, `OKTV 2015/16 II. kat. 2. ford. 3.`, `GHV 333/57.`). Új forrásfajtát az `assets/js/core.js` `SRC` táblázatába kell felvenni.
- **Hivatkozás feladatra:** minden feladat azonosítót kap a kulcsából: `id="f<data-key>"`, pl. `<a href="#f3">a 3. kulcsú feladat</a>`, más leckéből `../L1/L1-mech-02-egyenletes-mozgas.html#f5`. (Ha a feladatnak saját `id`-je van, az marad.) A fejezetcímek `#s1`, `#s2` … azonosítót kapnak (saját `id` híján).
- `.check`: számeredmény-ellenőrző. `data-answer` ponttal írt szám (SI vagy a megadott egységben), `data-tol` relatív (`2%`) vagy abszolút (`0.1`) tűrés. Több részkérdésnél több `.check` is lehet. Csak akkor használd, ha egyértelmű számeredmény van.
- `data-label` és `data-unit` KaTeX matek módban jelenik meg, a közös makrókkal (`\unit`, `\liter`, `\dd` …): pl. `data-label="F_\text{f} ="`, `data-unit="\mathrm{m/s^2}"` vagy `data-unit="\liter"`. Részkérdésnél az elején álló `a) `, `b)\ ` stb. előtagot a core.js álló betűvel és szóközzel szedi (`a) F =` és `a)\ F =` egyaránt jó). Szövegrészt `\text{…}`-be tegyél (`data-label="\text{hossz:}\ \ell ="`).
- A `summary` (Tipp / Megoldás) automatikusan generálódik; adhatsz sajátot is.

**Szöveges válasz** – rövid, egyértelmű szóbeli válaszhoz (egy szó, rövid kifejezés):
```html
<div class="check" data-type="text" data-answer="csökken|kisebb lesz" data-label="a)"></div>
```
A `data-answer` `|`-lal elválasztott elfogadható válaszokat tartalmaz. Összehasonlításkor a kis- és nagybetű, a szélső és az ismétlődő szóközök és a záró pont nem számít; **az ékezet számít** („nő” ≠ „no”). Adj meg minden természetes alakot (pl. `nő|növekszik|nagyobb lesz`); hosszú mondatra ne használd.

**Feleletválasztós kérdés** (`ul.mc`):
```html
<ul class="mc">
  <li data-why="A súly és a tömeg nem ugyanaz: a súly erő.">kilogramm</li>
  <li data-correct>newton</li>
  <li>joule</li>
</ul>
```
- Mindig `.exercise`-en belül; legalább 2 válasz és **pontosan egy** `data-correct`. A sorrendet a szerző adja meg (a motor nem keveri).
- `data-why` (nem kötelező) egy rossz válaszon: rövid magyarázat, ami a választás után megjelenik (TeX lehet benne: `$F = m\cdot a$`). Sima szöveg + TeX: HTML (pl. `<a>` link) nem lehet benne – a linket tedd a megoldásba. A helyes választásnál „Helyes! ✓” jelenik meg, a lista lezárul.
- Billentyűzettel is használható (Tab, Enter/Szóköz).

**Kvalitatív (számolás nélküli) feladat** is kapjon ellenőrzést, ahol természetes: feleletválasztós kérdést (`ul.mc`) vagy rövid szöveges választ (`data-type="text"`). Ellenőrzés nélküli feladat csak akkor legyen, ha a válasz valóban hosszabb indoklás (ilyenkor a megoldás a mérce).

**Visszajelzések** (a motor írja ki, ne írd bele): helyes válasz „Helyes! ✓” (a mező zöld); rossz válasz „Még nem jó – próbáld újra, vagy nézd meg a tippet.” (piros); nem értelmezhető szám „Ezt nem tudom számként értelmezni (pl. 12,5 · 3.2e-4 · 3/4).” (a mező nem lesz piros); üres szöveges válasz „Írd be a választ.”. A számmezőbe tizedesvessző és -pont, normálalak (`3.2e-4`, `3,2×10^-4`) és tört (`3/4`) is írható.

**„✓ megoldva”**: egy feladat akkor számít megoldottnak, ha **minden** részkérdése (az összes `.check` és `ul.mc` benne) helyes választ kapott – nem kell egy ültő helyében, a már egyszer helyes részek megmaradnak az oldalon. A motor ekkor a fejlécben „✓ megoldva” jelzést tesz ki, és a feladat `data-key`-ét eltárolja (`fizika.solved`); a jelzés újratöltés után is látszik, és a haladás átvitelével másik eszközre is átmegy. Ellenőrzés nélküli feladat nem lesz „megoldott” (a „Megoldottam” önjelölő gomb a motorban ki van kapcsolva). A nyitóoldal kártyáján „x/y feladat” jelzi a megoldott feladatok számát.

### Képletek (KaTeX)
- Szövegközi: `$...$`, kiemelt: `$$...$$`. Igazításhoz: `$$\begin{aligned} … \end{aligned}$$`.
- **Tizedesvessző**: `2{,}5` (kapcsos zárójelben, különben a KaTeX szóközt tesz utána). Szövegben: 2,5.
- **Mértékegység**: `\unit{m/s^2}` → vékony szóköz + álló betű: `$9{,}81\unit{m/s^2}$`. Fok: `30^\circ`. Önmagában: `\mathrm{kg}`.
- **Liter**: `\liter` (NEM `\unit{l}`): szélesebb közzel szedi az álló l-t, hogy az „1000 l” ne olvasódjon 10001-nek: `$1000\liter = 1\unit{m^3}$`. Összetett egységben marad a `\unit{dl}`, `\unit{ml}`, `\unit{l/s}` (ha kell, `\unit{\;l/s}`).
- Makrók: `\unit{}`, `\liter`, `\dd` (álló d differenciálhoz: `\frac{\dd x}{\dd t}`), `\e` (álló e), `\vv{F}` = `\vec F`, `\abs{x}` (abszolút érték egyforma magas szárakkal: `\lvert x\rvert`; törthöz, ahol a szárnak nőnie kell, írd ki: `\left|\frac{a}{b}\right|`), `\avg{x}`.
- Vektor: `\vec F`, egységvektor: `\hat n`. Szorzás: `\cdot`, nagy szám: `3\cdot 10^8`.
- **Mobilon a hasáb kb. 320 px széles.** Hosszú kiemelt képletet tördelj `aligned` környezettel (több sor, `&=` igazítással), vagy bontsd több `$$…$$` blokkra; a számolások behelyettesítési lépéseit tedd külön sorokba. A check.mjs jelzi a túl széles képleteket. Megoldásban és tippben (`<details>`) a `<p>`-be tett kiemelt képlet kb. 30 px-lel keskenyebb helyet kap (kb. 290 px, a belső margó miatt); a `<details>`-ben közvetlenül álló `$$…$$` a teljes szélességet.
- HTML-ben a `<` és `&` karaktert képletben is kerüld: `\lt`, `\gt`, `\le`, `\ge`, és mátrixnál `aligned` helyett `\\` sortörés oké, de `&` helyett írd `&amp;` – a böngésző úgyis visszaalakítja.
- Dollárjelet szövegként ne használj (pénz: „dollár”).
- **Vessző (prím) vagy index TeX-köz után:** a `\vec r\,'(t)`, `x\,^2` KaTeX-hibát ad („Got group of unknown type: 'internal'”) – a prím / index ne álljon közvetlenül `\,` `\;` `\!` után: írd `\vec r'(t)` vagy `\vec r\,{}'(t)` alakban.
- **Programkód** (pl. Euler-módszer JS-ben): `<pre><code>…</code></pre>` – egy közös háttér, mobilon vízszintesen görgethető, saját `style` nem kell; a kódban a `<` és `&` jelet `&lt;`, `&amp;` alakban írd. Szövegközi kód: `<code>…</code>`.
- **Sortörés képlet mellett:** a képlet után álló ragot és írásjelet (`$x$-et`, `$5\unit{m}$,`, `$v$.`, `$F$)`), valamint az előtte álló nyitó zárójelet / idézőjelet (`($x$`, `„$3$`) a motor automatikusan a képlethez ragasztja, hogy ne törjön külön sorba; a hosszú képlet ettől még törhet a belsejében (`=`, `+` után). Ehhez semmit nem kell tenned: **ne írj kézzel `nowrap`/`nobr` spant**, és ne tegyél nem törő szóközt a képlet és a rag közé. A rag kötőjellel közvetlenül a `$` után következzen (`$x$-et`, nem `$x$ -et`).
- Magyar jelölések: út $s$, elmozdulás $\Delta x$ vagy $\vec{s}$, idő $t$, sebesség $v$, gyorsulás $a$, tömeg $m$, erő $F$, nehézségi gyorsulás $g$ (L1–L2-ben kerekítve $g \approx 10\unit{m/s^2}$ is megengedett, de mondd ki), sűrűség $\rho$, nyomás $p$, lendület (impulzus) $I = mv$ (L4-től $\vec p$ is bevezethető, megjegyezve, hogy a nemzetközi irodalom így jelöli), munka $W$, energia $E$, teljesítmény $P$, hőmennyiség $Q$, feszültség $U$, áramerősség $I$, ellenállás $R$, töltés $Q$ vagy $q$, kapacitás $C$, mágneses indukció $B$, frekvencia $f$, körfrekvencia $\omega$, hullámhossz $\lambda$, perdület $\vec N$ vagy $\vec L$ (mondd ki melyiket használod).
- Rögzített jelölési döntések (minden szinten egységesen):
  - **Hőmérséklet: mindig $T$**, Celsius-fokban vagy kelvinben – mindig mondd ki, melyikben (pl. $T = 20\,{}^\circ\mathrm{C}$, $T = 293\unit{K}$); változása $\Delta T$ (ez °C-ban és K-ben ugyanaz a szám). A kis $t$ **csak az időé**, hőmérsékletre ne használd.
  - **Súly: $G$** (a test által az alátámasztásra/felfüggesztésre kifejtett erő); a **nehézségi erő** $F_g = m\cdot g$ (szövegben „nehézségi erő”, ábrán $m\vec g$ is lehet). A kettőt ne keverd: egyensúlyban nagyságuk egyenlő, de más testre hatnak.
  - **Liter: `\liter`** (lásd fent).
  - **Töltés mértékegysége:** az L1-elek-01 a töltést elektronok számában (elemi töltésekben) számolja; a coulombot ($\mathrm{C}$) és az $I = Q/t$ összefüggést az L1-elek-02 vezeti be; a Coulomb-törvény az L2-elek-01-ben jön.
  - **Δx kettős jelentése:** a mozgástanban $\Delta x$ elmozdulás; az L2-meres-01 a mérési abszolút hibát is $\Delta x$-szel jelöli (a lecke ezt külön dobozban tisztázza). Ahol mindkettő előfordulhat, az abszolút hibát $\Delta_x$ helyett szóval is nevezd meg.
  - **Arányosság jele:** $\sim$ (az L2-mech-05 vezeti be); a $\propto$ jelet ne használd.
  - **Fűtőérték:** L1-ben kiírva, szóval („fűtőérték”, pl. $30\unit{MJ/kg}$), külön betűjel nélkül.
  - **Belső energia: $E_\text{b}$** minden szinten (L4–L5-ben is): $\Delta E_\text{b} = Q + W$, ahol $W$ a gázon végzett munka, $W'$ a gáz munkája; differenciálisan $\dd E_\text{b} = \delta Q - p\,\dd V$. Index nélküli $E$-t és $U$-t belső energiára ne használj (az $U$ a feszültségé); a nemzetközi $U$ jelölés L4-től egy megjegyzésben említhető.
  - **Potenciális energia:** L1–L3-ban általános jele $E_\text{p}$ (az L3-mech-04 vezeti be); különesetei a helyzeti $E_\text{h}$ és a rugalmas $E_\text{r}$, a mozgási energia $E_\text{m}$. L4-től a mechanikában a nemzetközi $U$ (pl. $U(x)$, $F = -\dd U/\dd x$) is használható, de az első ilyen helyen mondd ki az áttérést („az L3-ban $E_\text{p}$”). Ahol a leckében feszültség ($U$) is szerepel, a potenciális energia jele maradjon $E_\text{p}$.
  - **Potenciál:** az elektromos potenciál $\varphi$ (L2-elek-02, L3-elek-01; $E_\text{p} = q\varphi$, L4-ben is $E = -\dd\varphi/\dd x$), a gravitációs potenciál $V = -\gamma M/r$ (L3-csill-01); az $U$ a feszültségé. Elektromos fluxus $\Psi$, mágneses fluxus $\Phi$ (L3-elek-01). Töltéssűrűség: felületi $\sigma = Q/A$, vonalmenti $\lambda = Q/\ell$ (L3-elek-01), térfogati $\rho$ (L4-elek-01). Mágneses dipólusmomentum $\vec m$ (L4-elek-04; mellette az elektron tömege $m_\text{e}$); ahol a részecske tömege is $m$ (töltés mozgása, atomok, paramágnes), a momentum $\mu$ (L4-elek-05; Bohr-magneton $\mu_\text{B}$: L5-hotan-02, L5-modern-02), a jelölésdoboz kimondja; ha az $m$ tömeg és rend is, a momentum más betűt kap (L5-meres-03: $j_1$, $m_\text{r}$). Elektromos dipólusmomentum $\vec p$ (L4-elek-01; ahol lendület is szerepel, mondd ki). Áramsűrűség $J = I/A$, felületi áramsűrűség $K$ (A/m). L5-től (L5-elek-03): polarizáció $\vec P$, eltolás $\vec D$, mágnesezettség $\vec M$, mágneses térerősség $\vec H$; mellettük a forgatónyomaték indexet kap.
  - **Lendület L4-től:** a nemzetközi $\vec p$; az áttérést az L4-mech-03 mondja ki először ($F = \dd p/\dd t$), a későbbi L4–L5-leckék $\vec p$-t használnak (első előfordulásnál egy félmondat: „az L3-ig $I$”). Ahol nyomás is szerepel, a nyomás $p_\text{ny}$ (sugárzási nyomás is; L4-modern-03). A $p$ más jelentései, a jelölésdobozban kimondva: a kúpszelet félparamétere (L4-csill-01), a parallaxis (L3-csill-02, L4-csill-02) – ott a lendület $mv$.
  - **Felezési idő: $T_{1/2}$** (az L2-modern-02 és az L3-mat-03 így vezette be; az $1/2$ index különbözteti meg a hőmérséklettől); $t_{1/2}$-et ne használj. Időállandó $\tau$, $T_{1/2} = \tau\ln 2$; bomlási állandó $\lambda = 1/\tau$, aktivitás $\Lambda = \lambda N$.
  - **A $\lambda$ több jelentése:** hullámhossz; a hőtanban hővezetési tényező (Fourier-törvény, L3-hotan-04); a magfizikában bomlási állandó; vonalmenti töltéssűrűség (L3-elek-01); szabad úthossz (L3-elek-04; ahol mellette hővezetés is szerepel, a hővezetési tényező $\lambda_\text{h}$, L4-hotan-02); vonalmenti tömegsűrűség ($\dd m = \lambda\,\dd x$; L4-mat-02, L4-mech-03 – a hullámtanban viszont a húr hosszegységre jutó tömege $\mu$, $c = \sqrt{F/\mu}$, L2-rezg-02, L4-rezg-02). Ha egy leckében kettő is előfordul, egy megjegyzés mondja ki, és a hullámhossz indexet kap (pl. $\lambda_\text{max}$ a Wien-törvényben).
  - **Áramlás:** térfogatáram $q_V$, tömegáram $q_m$ (L3-mech-08; a $Q$ a hőmennyiségé, az $I$ az áramerősségé és a lendületé). A hullám intenzitása is $I$: ahol ütközhet, mondd ki.
  - **Tömegközéppont:** „tkp” index ($\vec r_\text{tkp}$, $v_\text{tkp}$, $a_\text{tkp}$); az L2-mech-13 súlypont-jelölése ($x_S$) ugyanazt a pontot jelöli. A forgatónyomaték $M$; ha a leckében a teljes tömeg is $M$ volna, a jelölésdoboz mondja ki, melyik melyik (vagy a nyomaték vektorként, indexszel áll: $\vec M_\text{külső}$, $M_O$; L4-mech-05). Ahol az $M$ más mennyiségé, a nyomaték indexet kap: kölcsönös induktivitás mellett $M_\text{f}$ (L4-elek-06), metacentrum mellett $M_\text{v}$ (L4-mech-08: súlypont $S$, a kiszorított folyadék súlypontja $B$, metacentrum $M$, metacentrikus magasság $h_M$). A tkp-n átmenő tengelyre vett tehetetlenségi nyomaték $\Theta_S$ (L3-mech-06, L3-rezg-01; Steiner: $\Theta = \Theta_S + md^2$); ahol a lecke csak ilyen tengellyel dolgozik (gördülés, L3-mech-07), index nélküli $\Theta$ is lehet, a jelölésdoboz kimondja. Ha az $L$ a perdületé, a hossz $\ell$.
  - **Ütközési szám: $k$** (L3-mech-05: $k = 1$ rugalmas, $k = 0$ tökéletesen rugalmatlan).
  - **A $k$ további jelentései** (a jelölésdoboz mindig kimondja, melyik): Coulomb-állandó (L2-elek-01); sebességgel arányos közegellenállás $F = kv$ (L3-mech-02, L3-rezg-01); elektrokémiai egyenérték (L3-elek-04); sokszorozási tényező (L2-modern-02, L3-modern-04); Boltzmann-állandó (L2-hotan-03; ahol a Coulomb-állandó vagy a hullámszám is szerepel, $k_\text{B}$ – L5-hotan-03, L5-modern-02, L5-csill-02); hullámszám (L3-rezg-02, L4); politrop kitevő ($pV^k$, L4-hotan-01; az L3-hotan-01 kitekintésének $n$-je – az $n$ az anyagmennyiségé); skálázási tényező (L4-meres-01). Az interferencia rendje $k$ (L2-rezg-02, L2-opt-02, L3-opt-02); ahol a $k$ a hullámszám, a rend $m$ (az L3-rezg-02-ben $n$).
  - **$\gamma$ és a gravitáció:** a gravitációs állandó $\gamma$ (a $G$ a súlyé); a relativitáselméletben a $\gamma$ a Lorentz-tényező (L3-modern-01) – ha a leckében mindkettő kell, mondd ki. Közel- és távolpont: $r_\text{k}, v_\text{k}$ és $r_\text{t}, v_\text{t}$ (L3-csill-01). Csillagászat: luminozitás $L$, fluxus $I$, látszó magnitúdó $m$, abszolút magnitúdó $M_\text{abs}$ (L3-csill-02).
  - **Elektromos és mágneses energia:** a kondenzátor energiája $E_C$ (a tekercsé $E_L$; L2-elek-08, L3-elek-07, L3-elek-09) – az L2-elek-03 és az L3-elek-02 $E_\text{el}$-je ugyanez, új szövegben $E_C$; energiasűrűség $w_\text{e}$, $w_\text{m}$ (az elektromágneses mezőé és a hőmérsékleti sugárzásé $w$, L5); a mező teljes energiája $W$ (L4-elek-01, L4-elek-02; kondenzátornál $W = E_C$); önindukciós feszültség $U_\text{ön}$. Relatív permittivitás és permeabilitás álló indexszel: $\varepsilon_\text{r}$, $\mu_\text{r}$ (a régebbi leckék dőlt $\varepsilon_r$-je nem hiba). Ahol az $\varepsilon$ az $\varepsilon_0$ mellett félreérthető, a telep feszültsége $U_0$ (L3-elek-02).
  - **Váltakozó áram:** hatásos teljesítmény $P$ (W), meddő $P_\text{m}$ (var), látszólagos $S$ (VA) (L3-elek-08; a $Q$ a töltésé és a hőé). A $\varphi$ fázisszög: ennyivel siet a feszültség az áramhoz képest. A fázisvektor az óramutatóval ellentétesen forog, a pillanatnyi érték a függőleges vetület (L3-mat-04). L4-től a komplex fázisvektor $A\e^{i(\omega t + \varphi)}$, a képzetes egység $i$ (az áram $I$); a lecke kimondja, hogy a fizikai mennyiség a képzetes rész (az L3 függőleges vetülete, $\sin$) vagy a valós rész ($\cos$). A komplex mennyiségeket aláhúzás jelöli ($\underline{A} = A\e^{i\varphi}$, $\underline U$, $\underline I$; L4-mat-05), az aláhúzás nélküli betű a valós mennyiség vagy az abszolút érték; az L4-mat-05 RC-példájában a kondenzátor-feszültség késése $\vartheta$, és $\varphi = \vartheta - 90^\circ$. Jósági tényező $Q$ (L4-rezg-01, L4-elek-07); ahol töltés is szerepel, a töltés $q$. (A hűtőgép és a hőszivattyú jósági tényezője más mennyiség: $\varepsilon$, L2-hotan-05; a csatolt ingák csatolási aránya is $\varepsilon$, L4-rezg-01.)
  - **Rugalmasság, felületi feszültség (L4-mech-09):** mechanikai feszültség $\sigma$, relatív megnyúlás $\varepsilon$, Young-modulus $E$; a felületi feszültség $\alpha$ (a nemzetközi $\sigma$ itt a mechanikai feszültségé; ahol más $\alpha$ is kell, a felületi feszültség $\alpha_\text{f}$), határfelületi energiák $\alpha_\text{szf}$, $\alpha_\text{szg}$, Laplace-nyomás $\Delta p = 2\alpha/R$, általánosan $\alpha(1/R_1 + 1/R_2)$. Nyírási modulus $G$ (itt nem a súly: a nehézségi erő $mg$), kompressziós modulus $K$, Poisson-szám $\nu$, rugalmas energiasűrűség $w_\text{r}$.
  - **Hullámok és optika L4-től:** a hullám térbeli csillapodási együtthatója $\beta$ (L4-rezg-02, az időbeli $\beta$ mintájára), behatolási mélység $\delta = 1/\beta$; nyugalmi nyomás $p_0$, nyomásváltozás $p'$, nyomásamplitúdó $\hat p$ (L4-rezg-02). Optikai úthossz $L$ (L4-opt-01), optikai úthossz-különbség $\Delta$ (L4-opt-02, mert ott az $L$ az ernyő távolsága).
  - **Kinetikus gázelmélet (L4-hotan-02):** részecskeszám-sűrűség $n_V = N/V$ (az $n$ az anyagmennyiségé; a töltéshordozó-sűrűség $n$, L2-elek-04), sebességek $v_\text{lv}$ (legvalószínűbb), $\overline v$, $v_\text{nk}$; hatáskeresztmetszet $\sigma$, viszkozitás $\eta$, diffúziós együttható $D$.
  - **L5 előre rögzítve:** Lagrange-függvény $\mathcal L = E_\text{m} - U$ (L5-mech-04; a $T$ a hőmérsékleté, az $L$ a perdületé); általánosított koordináta $q_j$, impulzus $p_j$, erő $Q_j$, hatás $S$ (itt nem vonatkoztatási rendszer), energiafüggvény $h$ (L5-mech-04); gravitációs vöröseltolódás $\Delta f/f \approx \Delta V/c^2$ ($V$ a gravitációs potenciál, L5-modern-04).
  - **L5, a megírt leckék szerint** (a jelölésdoboz mindig kimondja):
    - *Mátrixok (L5-mat-02):* mátrix félkövér nagybetű ($\mathbf A$; merevségi mátrix $\mathbf K$, tömegmátrix $\mathbf M$, egységmátrix $\mathbf I$ – nem kötélerő, nem tömeg, nem áram), oszlopvektor félkövér kisbetű ($\mathbf x$), sajátérték $\lambda$; normálmódusok: $\det(\mathbf K - \omega^2\mathbf M) = 0$. Tehetetlenségi tenzor $\mathbf\Theta$, főtehetetlenségi nyomatékok $\Theta_1, \Theta_2, \Theta_3$, a tkp-re vett $\Theta^{(\text{tkp})}$ (az L4 $\Theta_S$-e; L5-mech-02).
    - *Vektoranalízis (L5-mat-01):* $\dd\vec A = \hat n\,\dd A$; gömbkoordinátákban $\theta$ a $z$ tengelytől mért szög, az azimut henger- és gömbkoordinátákban $\varphi$ (az elektromos potenciállal azonos betű: egy képletben ne álljon a kettő); ahol a tengelytől és az origótól mért távolság is kell, a tengelytől mért $s$. Általános vektormező fluxusa $\Phi$ (az elektromos $\Psi$ marad).
    - *Hidrodinamika (L5-mech-03):* sebességpotenciál $\phi$ (nem az elektromos $\varphi$), cirkuláció $\Gamma$ (a görbe jele is $\Gamma$ – mondd ki), nyírófeszültség $\tau$, kinematikai viszkozitás $\nu = \eta/\rho$, vízfelszín kitérése $\zeta$ (az $\eta$ a viszkozitásé), hidraulikai ellenállás $R_\text{hidr}$ (az $R_\text{h}$ a hőellenállásé), közegellenállási tényező $C$, $F = \tfrac12 C\rho Av^2$.
    - *Bizonytalanság (L5-meres-01, L5-meres-02):* standard ($1\sigma$) bizonytalanság $\Delta x$, összetevői $\Delta_\text{A}x$, $\Delta_\text{B}x$, összetett $\Delta_\text{c}x$, kiterjesztett $k\Delta_\text{c}x$ ($k = 2$), biztos hibakorlát $\Delta_{\max}x$ – a nemzetközi $U$ (kiterjesztett bizonytalanság) jelet ne használd, az a feszültségé. Eloszlás szélessége $\sigma$ (szórásnégyzet $\sigma^2$), minta szórása $s$, várható érték $\mu$; beütésszám-ráta $r = N/t$ (forrás + háttér $r_1$, háttér $r_\text{h}$, nettó $r_\text{f}$), súly $w_i = 1/\Delta x_i^2$, szabadsági fok $\nu = n - p$, maradék $y_i - \hat y_i$ (az L4-meres-02 $r_i$-je); holtidő $\tau$; a termoelem Seebeck-együtthatója $S$ (nem látszólagos teljesítmény).
    - *Égi mechanika (L5-csill-01):* a pericentrum argumentuma $\omega_\text{p}$, excentrikus anomália $\psi$, középanomália $\mathcal M$ (az $E$ az energiáé, az $M$ a tömegé), radiálissebesség-félamplitúdó $K$ (mellette a közegellenállási tényező $C$).
    - *Kvantummechanika (L5-modern-01):* potenciális energia $U(x)$ (az áttérést kimondva: az L4-modern-03-ban $E_\text{p}$, gát $E_\text{gát}$ → $U_0$), komplex konjugált $\psi^*$ (az L4-mat-05 $\bar z$-je), várható érték $\langle x\rangle$, szórás $\Delta x$; visszaverődési és áteresztési hányad $R$, $T$ (a $T$ itt nem hőmérséklet – mondd ki).
    - *Elektrodinamika:* eltolási áram $I_\text{elt}$, sűrűsége $\varepsilon_0\,\partial\vec E/\partial t$ (L5-elek-01); fajlagos vezetőképesség $\sigma$, $\vec J = \sigma\vec E$ (L5-elek-01, L5-elek-04) – ahol felületi töltéssűrűség is szerepel, annak jele $\sigma_\text{f}$; Poynting-vektor $\vec S$ (L5-elek-02; nem látszólagos teljesítmény, nem vonatkoztatási rendszer), intenzitás $I = \overline S$ (ahol áramerősség is van, mondd ki), lendületsűrűség $\vec g$; polarizációnál a két összetevő $A_x$, $A_y\e^{i\delta}$, $\delta$ a fáziskülönbség (L5-elek-02, L5-opt-01). Anyagban (L5-elek-03): a szabad töltés és áram indexe „sz”, a kötötté „k” ($\sigma_\text{sz}$, $\rho_\text{sz}$, $K_\text{sz}$; $\sigma_\text{k}$, $\vec J_\text{k}$), szuszceptibilitás $\chi_\text{e}$, $\chi_\text{m}$, komplex törésmutató $\underline n = n - i\kappa$, plazmafrekvencia $\omega_\text{p}$; ahol az $n$ a törésmutató, a részecskeszám-sűrűség $n_V$.
    - *Rezgések (L5-rezg-02):* pumpálás körfrekvenciája $\Omega$, modulációs mélység $h$, elhangolás $\delta = \Omega - 2\omega_0$, parametrikus növekedési ütem $\kappa$, negatív csillapításé $\gamma$, van der Pol-paraméter $\varepsilon$; az erősítő meredeksége $g_\text{m}$ (index nélkül a $g$ a nehézségi gyorsulásé); feszültség mellett a potenciális energia $E_\text{p}$.
    - *Statisztikus fizika, hősugárzás (L5-hotan-02, L5-hotan-03):* mikroállapotok száma $\Omega$, $S = k\ln\Omega$ (a $W$ a munkáé; L3-hotan-02), állapotösszeg $Z$, $\beta = 1/(kT)$, degeneráció $g$, mágnesezettség $M$ (H nélkül); spektrális energiasűrűség $w_\omega$, $w_f$, $w_\lambda$, felületegységről kisugárzott teljesítmény $j$, $j_\lambda$ (L5-hotan-03; a $j$ betű az L4-hotan-03 hőáramsűrűsége, $j = P/A$), elnyelési hányad $\alpha_\lambda$ (nem felületi feszültség), módus átlagos fotonszáma $\overline n$, a Nap hőmérséklete $T_\text{N}$.
    - *Félvezetők (L5-elek-04):* index nélküli $E$ a térerősség, az energiák indexet kapnak ($E_\text{c}$, $E_\text{v}$, $E_g$, $E_\text{F}$, $E_\text{d}$); elektron- és lyukkoncentráció $n$, $p$ (a $p$ itt nem lendület), $n_\text{i}$, $N_\text{D}$, $N_\text{A}$; mozgékonyság $\mu$ (nem mágneses momentum; a kémiai potenciál helyett $E_\text{F}$); termikus feszültség $U_T = kT/e$, idealitási tényező $\eta$, áramerősítési tényező $\alpha$, $\beta$ (a $\beta$ itt nem $1/(kT)$).
    - *Optika (L5-opt-01):* $n_\text{o}$, $n_\text{e}$, késés $\Gamma$, lemezvastagság $h$; Bragg-rend $m$ (az $n$ a törésmutatóé), rácssík- és tükörtávolság $d$, finesz $\mathcal F$, módusszám $q$; fotometria „v” indexszel: $\Phi_\text{v}$, $I_\text{v}$, $E_\text{v}$, $L_\text{v}$.
    - *Atom-, mag- és részecskefizika (L5-modern-02, L5-modern-03):* $\ell$, $m_\ell$, $m_s$, $j$ (az L3-ban $l$, $m$, $s = \pm\tfrac12$), eredők $L$, $S$, $M_L$, $M_S$, molekula forgási kvantumszáma $J$, forgási állandó $B_\text{rot} = \hbar^2/(2\Theta)$ (energia), rezgési kvantumszám $n$; a mágneses momentum $\vec\mu$, a molekulás részben a $\mu$ a redukált tömeg (mondd ki). Kötési energia $E_\text{köt}$, Weizsäcker-együtthatók $a_\text{V}$, $a_\text{S}$, $a_\text{C}$, $a_\text{A}$, $a_\text{P}$, Gamow-kitevő $2\mathcal G$, bomlási szélesség $\Gamma = \hbar/\tau$; barionszám $B$, leptonszám $L$, ritkaság $S$ (ahol mágneses mező is van, a $B$ az indukcióé – mondd ki).
    - *Ekvivalencia-elv, asztrofizika (L5-modern-04, L5-csill-02):* tehetetlen és súlyos tömeg $m_\text{t}$, $m_\text{s}$; magasság $H$ (a $h$ a Planck-állandóé), földrajzi szélesség $\varphi$; ha a $\gamma$ gravitációs állandó és Lorentz-tényező is, szakaszonként mondd ki. Csillagban a nyomás $p$, ezért a lendület $\hbar k$ vagy $mv$; átlagos részecsketömeg $\mu m_\text{u}$; kettőscsillag keringési ideje $P$ (a $T$ a hőmérsékleté); skálafaktor $a(t)$, Hubble-paraméter $H$, sűrűségparaméter $\Omega$, görbületi állandó $K$.
  - **Vonatkoztatási rendszerek:** $S$ és $S'$, a rendszer sebessége $u$, $v_{A,B}$ „$A$ sebessége $B$-hez képest”; a második index nélküli sebesség a talajhoz képest értendő (L3-mech-01). A rakétából kiáramló gáz rakétához mért sebessége is $u$ (L4-mech-03; a jelölésdoboz kimondja).
  - **Kinematika és kényszerek L4-től:** érintő irányú és normális gyorsulás $a_\text{t}$, $a_\text{n}$ (az $a_\text{n}$ az L2 $a_\text{cp}$-je), egységvektorok $\vec e_r$, $\vec e_\varphi$, $\vec e_\text{t}$, $\vec e_\text{n}$, görbületi sugár $\rho$ (L4-mech-01; ahol sűrűség is szerepel, mondd ki). Normálerő L4-től $N$ (az L3-ban $F_\text{ny}$; az áttérést először az L4-mech-02 mondja ki; a perdület ezért $\vec L$, ahogy a megírt leckékben), kötélerő $K$ (L2-mech-09). Redukált tömeg $\mu$ (L4-mech-05; ha súrlódási együttható is szerepel, a jelölésdoboz kimondja). Átlag felülvonással: $\overline f$, $\overline P$ (L2-elek-07, L4-mat-02).
  - **Dimenzió (L4-meres-01):** $[x]$ az $x$ dimenziója; a dimenziójelek álló, talpatlan betűk ($\mathsf L$, $\mathsf M$, $\mathsf T$, a hőmérsékleté $\Theta$ – itt nem a tehetetlenségi nyomaték).
  - **Gőzök:** telített gőznyomás $p_\text{tel}$, telített gőz sűrűsége $\rho_\text{tel}$, abszolút páratartalom $\rho_\text{g}$, a gőz parciális nyomása $p_\text{g}$, relatív páratartalom $\varphi$, harmatpont $T_\text{harmat}$, kritikus adatok $T_\text{K}$, $p_\text{K}$ (L3-hotan-03; az ottani dőlt $p_K$, $T_K$, $p_g$ ugyanez, nem hiba). A hőtartályok: meleg $T_\text{m}$, hideg $T_\text{h}$ (L3-hotan-02; a megírt leckék dőlt $T_m$, $T_h$-ja ugyanez, nem hiba). Hőtranszport (L4-hotan-03): emissziós tényező $\varepsilon$, albedó $a$, hőellenállás $R_\text{h}$.
  - **A szem:** a retina neve **ideghártya** (L1-opt-03, L3-opt-01; első előfordulásnál „ideghártya (retina)”); a „recehártya” szót ne használd.
  - **Egybeírt szakszavak:** zárófeszültség (L2-modern-01, L3-modern-02), egyenértékdózis (L3-modern-04).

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

**Akadálymentes leírás:** a `Fig.make` opcióiban adj `alt`-ot – egy rövid mondat arról, mit mutat az ábra (ez lesz az SVG `aria-label`-je; képernyőolvasó ezt olvassa fel): `Fig.make('#f-lejto', { alt: 'Erők a lejtőn fekvő testen', x: …, y: … }, …)`. Nélküle a felirat csak „ábra”; a check.mjs ezt tájékoztatásként számolja (`defaultAria`). Új ábrához mindig írj `alt`-ot.

**Koordináták** matematikaiak (y felfelé). `x`, `y`: a látható tartomány; `width`: px-ben a teljes szélesség (alapért. 560; a lépték `width/(x1-x0)`, az y-irányú lépték ugyanaz → a magasság ebből adódik). Hagyj margót a feliratoknak. Az ábra mobilon arányosan kicsinyedik.

**Feliratok** (minden `label`, `text`) LaTeX MATEK módban: `'v_0'`, `'\\vec F'`, sima szöveghez `'\\text{talaj}'`. JS-sztringben a `\` duplázandó! Számot `Fig.hu(x, tizedesjegy)` alakítson TeX-be: tizedesvesszővel és valódi előjellel (`Fig.hu(-2.5, 1)` → `'{-}2{,}5'`; a `{-}` miatt `\text{…}` után sem lesz belőle kivonásjel). Csúszka-kijelzőbe, sima szövegbe: `Fig.huText(x, d)` → `'−2,5'`. (A leckék saját `hu()` segédfüggvényei ugyanígy maradhatnak.)
- **Ezres tagolás:** `Fig.hu(12000, 0, { group: true })` → `'12\,000'` (ötjegyűtől, a magyar szokás szerint; `group: 4` a négyjegyűeket is tagolja), `Fig.huText(…, d, { group: true })` → `'12 000'` (keskeny nem törő szóköz). Tengelyszámokhoz: `tickFormat: v => Fig.hu(v, null, { group: true })`.
- **Normálalak, értékes jegyek:** `Fig.sci(12345, 3)` → `'1{,}23\cdot 10^{4}'` (n értékes jegy; `{ text: true }` → `'1,23·10⁴'` a csúszka-kijelzőbe). `Fig.sig(x, 3)`: 3 értékes jegy, $10^{-3}$ és $10^5$ között helyiértékes alakban (ötjegyűtől tagolva), azon kívül normálalakban (`{ lo, hi, text }`). Saját `sci()` / `sigFmt()` segédfüggvény helyett ezeket használd.

**Horgony (`anchor`, `labelAt`, `at` a `point`-nál): azt adja meg, hogy a felirat a pont MELYIK OLDALÁRA kerüljön** – nem azt, hogy a felirat melyik pontja van a ponton. `'e'` (kelet) = a felirat a ponttól **jobbra**, `'n'` = a pont **fölé**, `'sw'` = balra lent, `'c'` = rá a pontra. Példa: `f.point([2, 1], { label: 'A', at: 'e' })` → az „A” a ponttól jobbra áll; egy függőleges nyíl hegyéhez `labelAt: 'n'` teszi a feliratot a hegy fölé. A `rotate` (fokban, az óramutatóval ellentétesen, mint a matematikában) elforgatja a feliratot, pl. lejtő mentén: `f.text(p, '\\text{lejtő}', { rotate: 30, anchor: 'n' })`.

**Színek**: `'fg'` (alap), `'muted'`, `'blue'`, `'red'`, `'green'`, `'orange'`, `'purple'`, `'teal'`, `'brown'`, `'gray'`, `'yellow'`, `'grid'` (halvány rácsvonal), `'fill'` (a vászon színe), `'bg'` (az ábra mögötti felület színe: oldal, doboz, feladat, csúszkás kártya – ugyanaz, mint a `text({bg: true})` háttere; **takaráshoz ezt használd**, pl. rácsvonalat vagy erővonalat eltakaró korong: `f.circle(c, r, {fill: 'bg', color: 'none'})` – a `'fill'` dobozban és kártyán elüt a környezetétől, a `'paper'` sötét módban is fehér). Ezek sötét módban automatikusan igazodnak – ne használj fix hex színt. Kivétel: **`'ink'`** (majdnem fekete) és **`'paper'`** (majdnem fehér) témafüggetlen, sötét módban sem fordul meg – fizikailag fekete/fehér tárgyakhoz (fekete test, fehér lap, sakktábla, fekete-fehér csíkos rúd). Kitöltésnek `fill: 'hatch'` vonalkázást ad (`hatchColor`, `hatchStep` px, `hatchAngle` fok). Konvenció: erők piros/kék/zöld, sebesség kék, gyorsulás narancs/lila, fénysugár narancs, pozitív töltés piros, negatív kék, mágnes északi pólusa piros, déli kék.

**Közös opciók**: `color`, `width` (vonalvastagság px), `fill`, `fillOpacity`, `dash` (`true` vagy `'6 4'`), `opacity`, `label`, `at` ('end'|'mid'|'start'|0..1 – felirat helye a szakaszon), `side` ('left'|'right'), `labelAt` (horgony: 'n','s','e','w','ne','nw','se','sw','c' vagy [dx,dy] irány – lásd fent), `offset` (px), `labelColor`.

**Elemek**
| Hívás | Leírás |
|---|---|
| `line(p, q, o)`, `polyline(pts, o)`, `polygon(pts, o)`, `rect(p, w, h, o)` | alapalakzatok (`rect`: p = bal alsó sarok) |
| `circle(c, r, {px})`, `ellipse(c, rx, ry, {angle, a0, a1})`, `arc(c, r, a0, a1, {ry, angle, arrow})` | kör, ellipszis, körív (fokban, pozitív = óramutatóval ellentétes; `arrow:true` nyílheggyel). Eltérő x/y léptéknél (`height`) a kör ellipszis lesz – `px:true`-val az `r` px-ben értendő, és mindig kör. `ellipse` `a0`/`a1`-gyel és `arc` `ry`-vel: ellipszisív (pl. henger takart alsó éle szaggatva). |
| `curve(pts, o)` | sima görbe a pontokon át |
| `point(p, {label, at, color, r, hollow, opacity, bg})` | pont |
| `arrow(p, q, o)`, `vector(p, d, o)` | nyíl p→q, ill. p-ből d vektorral (`double:true` kétvégű, `head` nyílhegy-méret px). A fej mérete alapból állandó, így a nagyon rövid nyíl csak „fej” (irányjelzőnek jó, pl. erővonalon); `head: 'fit'`: rövid nyílon a fej is kisebb (legfeljebb a hossz ~60 %-a) – csúszkával rövidülő vektorhoz. |
| `text(p, tex, {anchor, offset, color, size, bg, rotate, opacity})` | felirat; `bg: true` háttérrel takarja, ami mögötte van (a háttér az ábra mögötti felület színe: oldal, doboz, feladat vagy a csúszkás ábra kártyája – sötét módban is); `opacity`: halvány felirat |
| `axes({…})` | koordinátatengelyek – lásd lent |
| `grid(step)`, `plot(fn, {domain, color, dash, label, labelX, labelAt, samples})`, `param(t=>[x,y], {t:[a,b]})` | rács, grafikon (visszaadja a rajzolt pontsort, pl. `arrowOn`-hoz), paraméteres görbe |
| `tangent(fn, x0, {len, point, label, labelAt, color, dash})`, `secant(fn, xa, xb, {extend, points, label})` | érintő az x0 pontban (len hosszú, x0 körül; a meredekség numerikus – visszaad `{p, slope, a, b}`), húr két ponton át (`extend`: túlnyúlás; visszaad `{a, b, slope}`) |
| `area(fn, {domain, base, fill, fillOpacity, color, negFill})`, `riemann(fn, [a, b], n, {rule, fill, color, negFill, negColor})` | terület a görbe alatt / két görbe között (`base`: szám vagy függvény; alapból körvonal nélküli kitöltés) – visszaadja a (numerikus) integrált; Riemann-téglalapok (`rule: 'left'|'mid'|'right'|'trap'`) – visszaadja az összeget. `negFill` (és `negColor`): a negatív (base, ill. tengely alatti) rész más színnel – előjeles terület (figtest 33. ábra). Az `area` `fill`-je függvény is lehet (`x => szín`): helyfüggő kitöltés függőleges sávokban (`strips`: a sávok száma), pl. a Planck-görbe alatt a látható tartomány a hullámhossz színével: `fill: l => Fig.wlColor(l)` (figtest 39. ábra). Munka a p–V görbe alatt, impulzus az F–t alatt, út a v–t alatt. |
| `angle(csúcs, p1, p2, {label, r, labelR, reflex, bg})`, `rightAngle(csúcs, p1, p2)` | szögív (a rövidebb úton; `reflex: true`: a 180°-nál nagyobb szög, a pontok sorrendjétől függetlenül), derékszög-jel |
| `dim(p, q, label, {offset, labelAt, bg, at})`, `brace(p, q, label)` | méretvonal, kapcsos zárójel. `offset` (egység) a merőleges eltolás: **pozitív = a p→q iránytól balra** (a p→q vektort 90°-kal az óramutatóval ellentétesen forgatva; lefelé mutató p→q-nál jobbra, keletre), negatív = jobbra; `offset: 0`-nál a vonal a tárgyon fut. `at: 'end'`/`'start'`: a felirat a méretvonal vége/eleje után, a vonal irányában (semmit nem takar); `at: 0..1` (szám): a felirat a méretvonal mentén ennyiedrésznél (0 = p felőli vég) – ha középen egy másik vonalra esne. Ha a felirat a vonalra esne (`labelAt: 'c'`, vagy függőleges vonalnál `'s'`/`'n'`), automatikusan háttért kap. Nagyon rövid, felirattal ellátott méretnél (kb. 20 px alatt) a nyilak kívülről mutatnak befelé, és a felirat ezeken túlra kerül; `arrows: 'out'` / `'in'` kényszeríti. Felirat nélküli (`''`) rövid méretnél ez nem automatikus (a mellé írt saját felirat helyét nem ismeri): ott `arrows: 'out'` kell. |
| `ground(p, q, {side:'below'|'above'|'left'})` | talaj/fal vonalkázással |
| `box(c, w, h, {angle, label, fill})`, `ball(c, r, o)` | test, golyó |
| `spring(p, q, {coils, amp})`, `pulley(c, r, {mount, wrap, rope})`, `pin(p, {side})` | rugó, csiga (`wrap: 'top'|'bottom'|'left'|'right'` vagy `[a0, a1]` fok: a kötél a kerékre fekszik, a kerék fölé rajzolva; `rope: {color, width}`), csukló/felfüggesztés (`side`: a rögzítés oldala – `'above'` alapból, mennyezetről lóg; `'below'`: alulról megtámasztott csukló; `'left'` / `'right'`: falon) |
| `load(p, q, t => érték, {n, scale, side, away, color, envelope, label})` | megoszló terhelés: n nyíl a p→q szakasz mentén (t = 0..1), hosszuk érték·scale; a `side` (`'left'` alapból / `'right'`, a p→q iránytól nézve) felől a szakaszra mutatnak (`away: true`: kifelé), a végüket burkológörbe köti össze. Víznyomás gáton, zsilipen, megoszló súly (figtest 32. ábra). |
| `incline(p, szög, hossz, {angleLabel, flip})` | lejtő, visszaad: `{a, b, top, dir, normal, at(s)}` (`normal`: kifelé mutató egységvektor). `flip: true`: tükrözött lejtő (p-től balra emelkedik) – a visszaadott pontok és vektorok is a tükrözött lejtőé. |
| `trail(pts)` | pontsor (pl. stroboszkópfelvétel) |
| `wire(pts)`, `node(p)`, `resistor(p,q,o)`, `battery(p,q,{flip})`, `capacitor`, `inductor`, `lamp`, `meter(p,q,'A'|'V'|'G',{needle, r})`, `switch(p,q,{closed})`, `source(p,q)`, `isource(p,q)`, `diode(p,q,{led, photo, side})`, `fuse(p,q,{blown})`, `earth(p, {dir, size})` | áramkör: az alkatrész a p→q szakasz közepére kerül, a többi vezeték. `isource`: ideális áramgenerátor (kör, benne nyíl p → q irányban). `diode`: a háromszög csúcsa és a katódvonal q felé (nyitóirány p → q); `led: true` kifelé, `photo: true` befelé mutató nyílpár (a p→q irány bal oldalán, `side: 'right'`: jobb oldalán; a felirat alapból a másik oldalra kerül). `color`: az alkatrész rajzjelének színe (`wireColor`: a kivezetéseké). A felirat (`label`, `labelAt`) távolsága a vezetéktől `offset` (vagy `labelOffset`) px, alapból 16 (`isource`: 20). `meter` `needle: fok` (−50…50, 0 = középen): középállású műszer mutatóval (galvanométer); ekkor a betű a körön kívülre, a `label`-lel szemközti oldalra kerül. Zárt kapcsoló: vastagabb kar fekszik a nyitott érintkezőre (nem téveszthető össze a vezetékkel). `fuse`: biztosíték, `blown: true` kiolvadt (piros, megszakadt). `earth`: földelés jele a p pontból lefelé. |
| `transistor(c, {type, r, flipX, flipY, pins, label, labelAt, circle})` | bipoláris tranzisztor rajzjele: c a kör közepe, `r` a sugara ábra-egységben (alapból `f.u(22)`); `type: 'npn'` (alapért.; az emitter nyila kifelé) vagy `'pnp'` (befelé). Alapállásban a bázis balra, a kollektor fölfelé, az emitter lefelé vezet ki; `flipX: true`: a bázis jobbra, `flipY: true`: az emitter fölül. `pins: true`: kis B, C, E betűk; `circle: false`: kör nélkül. Visszaad `{B, C, E, c}`: a kivezetések végpontjai a körön – ide köss vezetéket (`f.wire([[x, y], T.B])`, `f.resistor([x, 7], T.C)`) (figtest 40. ábra). Saját `npn()` segédfüggvény helyett. |
| `charge(p, '+'|'-'|'0', {label, at, r, opaque, bg})` , `fieldMark(p,'dot'|'cross', {r, px, color, width, opacity})`, `fieldGrid(x0,x1,y0,y1,lépés,'dot'|'cross', o)` | töltés (alapból átlátszatlan háttérkoronggal: a mögötte futó erővonal nem látszik át; `opaque:false` kikapcsolja; `'0'`: semleges test, szürke korong jel nélkül), mágneses tér jele (pont: felénk, kereszt: tőlünk; `opacity`: halvány jel). A `fieldMark` / `fieldGrid` (és a `charge`, `conductor`) `r`-je **ábra-egységben** értendő (alapból `f.u(7)`, ill. `f.u(11)`), nem px-ben: px-hez `r: f.u(5)`, vagy a `fieldMark`-nál `{r: 5, px: true}` – egy `r: 4` négyegységnyi, az egész ábrán átnyúló jelet ad. A jel eltérő x/y léptéknél (`height`) is kör. |
| `conductor(p, 'out'|'in'|null, {r, color, label, at, bg})` | a rajz síkjára merőleges vezető keresztmetszete (átlátszatlan korong): `'out'` az áram felénk (pont), `'in'` tőlünk el (kereszt), `null` áram nélkül. A `fieldMark` a mező jele, ez a vezetőé – saját `wire()` segédfüggvény helyett. |
| `vectorField((x,y)=>[vx,vy], {step, scale, x, y, normalize})`, `fieldLine(fn, start, {h, steps, dir, stop, arrow, arrowAt, loop, both})` | vektormező (`x`, `y`: a tartomány, pl. a tengelyek közé; `normalize: false`: a nyíl hossza a nagysággal arányos), erővonal (visszaadja a pontsort). `dir: -1`: a térrel szemben követ – a nyílhegy ekkor is a tér irányába mutat. `loop: true`: zárt vonal (mágneses indukcióvonal) – megáll, ha visszaér a kezdőponthoz; `both: true`: a kezdőponttól mindkét irányba követ (pl. egy szimmetriatengely pontjából indítva); ekkor a nyílhegy az `arrowAt` ívhossz-hányadnál ül. Fázisportréhoz is: a fázistrajektóriák az $(\dot x, \dot v)$ mező erővonalai (valódi időbeosztással: `trajectory`). |
| `trajectory((x,y)=>[ẋ,ẏ], start, {t:[0,T], n, marks, arrow, arrowAt})` | pálya / fázistrajektória RK4-gyel, valódi időben: `marks: k` → minden k-adik lépésnél pont (egyenlő időközök), nyílhegy a pálya mentén (`arrow: false` nélküle). Visszaadja a pontsort. |
| `slopeField((x,y)=>meredekség, {step, len, x, y, color})` | iránymező ($y' = F(x, y)$): rácspontonként rövid, irány nélküli szakasz (`len` px; `x`, `y`: a tartomány). A megoldásgörbéket `Fig.ode` adja. |
| `contour((x,y)=>érték, szintek, {n, x, y, color, colors, dash, width})` | szintvonalak (ekvipotenciális vonalak, potenciálfelület): `szintek` szám vagy tömb; `colors: lv => …` szintenkénti szín; `n`: rácsfelbontás (alapért. 60). |
| `errorBars(pts, {dy, dx, cap, color, point, r})`, `histogram(értékek, {x0, w, n, scale, base, fill, counts})` | mérési pontok hibasávval (`pts`: `[[x, y], …]` vagy `[[x, y, dy], …]` / `[[x, y, dy, dx], …]`; `dy`, `dx`: közös hiba vagy `(x, y) => hiba`; `cap`: a keresztvonal fél hossza px-ben); hisztogram az $[x_0 + i\,w, x_0 + (i+1)\,w)$ osztályokkal (oszlopmagasság: darab · `scale`; `counts: true`: a tömb már darabszám) – visszaadja a darabszámokat. Illesztés: `Fig.fit` (figtest 34. ábra). |
| `gridMap((x,y)=>[x′,y′], {x, y, step, colors, n})` | a koordinátarács képe egy leképezésnél: lineáris leképezés (mátrix: a transzformált rács), forgó / ferde koordináták, polárrács (`step`: szám vagy `[xlépés, ylépés]`; `colors: [az x = áll., az y = áll. vonalaké]`) |
| `heatmap((x,y)=>érték, {x, y, n, color, negColor, max, opacity})` | sűrűségtérkép: cellánként kitöltött négyzet, átlátszatlansága $\lvert\text{érték}\rvert/\text{max}$-szal arányos (pozitív `color` kék, negatív `negColor` piros) – $\lvert\psi\rvert^2$, orbitál, potenciál, hőmérséklet-eloszlás; a szintvonalakat `contour` rajzolja rá. Visszaadja a skála tetejét (`max`). |
| `chain(start, [d1, d2, …], {color, colors, labels, side, sum, head})` | vektorlánc: a vektorok egymás végéhez fűzve (fázisvektorlánc, N rés fázisvektorösszege, erők összegzése); `sum: true` vagy `{color, label, dash}`: az eredő is. Visszaadja a csúcspontokat `[start, p1, …, vég]` (figtest 31. ábra). |
| `levels(szintek, {x: [x0, x1], format, labelAt, color, width, dash, size, gap, lead})` | energiaszint-diagram: szintenként vízszintes vonal; `szintek`: számok (az energia ábra-egységben) vagy `{E, label, x, color, dash, labelAt}`; `format: E => TeX` a címke nélküli szintek felirata. A felirat a vonal végén (`labelAt: 'e'`) vagy elején (`'w'`); a túl közel kerülő feliratok (sűrűsödő szintek, Zeeman-felhasadás, sávok széle) maguktól szétnyílnak, vezetővonallal. Visszaad `[{E, a, b, label}]`; az átmenet `arrow([x, E2], [x, E1])`, a foton `wave(…, {arrow: true, color: Fig.wlColor(λ)})` (figtest 37. ábra). Saját szintrajzoló ciklus helyett. |
| `flowBox(c, tex, {w, h, shape, fill, fillOpacity, color, size})`, `flowArrow(A, B, {x, y, fromX, toX, fromY, toY, elbow, via, label, at, side, gap})` | folyamatábra, döntési fa, egy mérés vagy megoldás lépései: `shape`: `'round'` (alapért.), `'rect'`, `'diamond'` (döntés), `'oval'` (kezdet, vég); `w`, `h` ábra-egységben (alapból a felirat becsült szélessége, a rombusznál a kétszerese – a feliratnak a rombusz közepén kell elférnie –, az ellipszisnél 1,2-szerese; hosszabb, többsoros – `\\begin{gathered}…\\\\…\\end{gathered}` – feliratnál add meg). Visszaad `{c, w, h, edge(p), edgeX(x, s), edgeY(y, s)}` (`edgeX`: a felső – `s < 0`: az alsó – él pontja az adott x-nél; `edgeY`: a jobb / bal oldalé az adott y-nál). A `flowArrow` a két doboz (vagy pont) határától a határáig húz nyilat; alapból a két doboz középpontját összekötő egyenes mentén – eltérő közepű dobozok között ezért ferde. `x: érték`: egyenes függőleges nyíl ennél az x-nél (az A alsó / felső élétől a B felé eső éléig), `fromX` / `toX`: csak a kiindulás, ill. az érkezés x-e; vízszintesen ugyanez `y`, `fromY`, `toY` (figtest 41. ábra). `elbow: 'hv'` előbb vízszintesen, aztán függőlegesen (döntési fa ágai), `'vh'` fordítva (a `fromX` / `toX` ott is számít), `via`: töréspontok; a `label` (pl. `'\\text{igen}'`) háttérrel a középső szakaszon (`at: 'start'` a szakasz elején) (figtest 38. ábra). Ha a felirat kilóg a dobozból, a check `flowOverflow` figyelmeztetést ad – add meg a `w`-t. |
| `conic(F, e, p, {angle, t: [θ0, θ1], color, dash, fill})` | kúpszelet a fókuszból: $r = p/(1 + e\cos(\theta - \text{angle}))$ ($p$: a fél paraméter, `angle`: a pericentrum iránya, fok); e < 1 ellipszis, e = 1 parabola, e > 1 hiperbola (a fókusz felőli ág, a látható részen). Visszaad `{pts, at(θ), peri, apo, a, b, center, F2}` – Kepler-pálya, Hohmann-pálya (figtest 31. ábra). |
| `arrowOn(pts, at, {color, head, reverse})` | nyílhegy egy pontsor (plot, polyline, fieldLine, trajectory eredménye) mentén, a görbe helyi irányában; `at`: az ívhossz hányada (0..1) vagy tömb (pl. `[0.25, 0.75]`). Körfolyamat (p–V) és pálya irányjelzéséhez – saját `midArrow` helyett. |
| `magnet(p, q, {w, labels, letters, size})` | rúdmágnes: p a déli (D, kék), q az északi (É, piros) vége; `w` vastagság; `letters: ['S','N']` más betűkhöz |
| `compass(c, szög, {r})` | iránytű: a tű északi (piros) vége a `szög` (fok) irányába mutat |
| `solenoid(a, b, {r, turns, part, e, color})` | térhatású tekercs (csavarvonal) az a→b tengelyen. Vasmaghoz: `part:'back'`, majd a mag, majd `part:'front'`. Visszaad `{start, end}`: a huzal két vége (a bekötéshez). |
| `galvanometer(c, r, kitérés, {sym})` | nagy, középállású árammérő mutatóval (kitérés fokban, + jobbra) |
| `balance(c, {L, tilt, hang, panW, base, stand})` | kétkarú mérleg; c a forgáspont, `tilt` fok (+: bal oldal lent), `base`: az asztal y-ja. Visszaad `{left, right}`: a serpenyők közepe – ide tedd a tárgyakat. |
| `cylinder(p, {w, h, max, step, major, level, unit})` | mérőhenger (p a talp alja); `level`: folyadékszint skálaértékben, meniszkusszal. Visszaad `{y(v), left, right, …}`. |
| `cube3d(p, méret \| [w,h,d], {k, angle, fill, hidden, label})` | ferde (kavalier) vetületű téglatest, p az elülső lap bal alsó sarka; takart élek szaggatva. Visszaad `{P(x,y,z), front, top, side}`. |
| `litDisk(c, r, {phase} \| {sunDir})` | megvilágított égitest: `phase` 0..1 holdfázis a Földről nézve (0 újhold, 0,25 első negyed – jobb fele világos, 0,5 telihold, 0,75 utolsó negyed), vagy `sunDir: [dx,dy]` felülnézet (a Nap felőli fél világos) |
| `lens(x, félmagasság, {type, shape, bulge, left, right, edge})`, `mirror(p,q)`, `sphericalMirror(c,R,a0,a1)`, `axis(y)`, `ray(pts, {color, opacity})`, `objectArrow(x, h, o)` | optika. `shape: true`: valódi lencsealak körívekből (`bulge`: domborulat; `left`/`right`: a két felület külön, 0 = sík, pl. síkdomború: `{left: 0, right: 0.4}`). |
| `wave(p, q, {lambda, amp, phase, end, arrow})` | szinuszhullám p→q mentén (a nyílhegy a hullám tényleges végén ül). `end: 'crest'` / `'trough'` / `'node'`: a fázist úgy választja, hogy a hullám q-nál hegyen / völgyön / csomóban végződjön – nyíllal (foton) `end: 'crest'`, így a hegy nem „kampó” |
| `group(fn, {opacity, rotate, about, clip})`, `clip(alakzat, fn)` | csoport; vágás: csak az alakzaton belül rajzol – alakzat: pontsor (sokszög), `{circle: [c, r]}`, `{rect: [p, w, h]}`. A feliratok (HTML) nem vágódnak. |
| `view3({yaw, pitch, origin, scale})` | térbeli (3D) rajz – lásd lent |

**Felirat háttérrel:** a `label`-t író elemeknél (`arrow`, `vector`, `line`, `point`, `angle`, `charge`, `plot`, az áramköri alkatrészek) a `bg: true` a feliratnak ad hátteret (mint a `text`-nél); a tengelyfeliratoknak az `axes({labelBg: true})`, a beosztás számainak a `tickBg: true`. Külön `f.text(…, {bg: true})` ehhez már nem kell.

**Térbeli (3D) rajz:** `const v = f.view3({ yaw: 35, pitch: 22 })` – forgatható merőleges vetítés. `yaw`: a néző vízszintes iránya az x tengelytől (fok), `pitch`: a néző magassági szöge (fok); a z tengely a rajzon függőleges, a vetítés nem tükröz (a jobbsodrású rendszer jobbsodrásúnak látszik). `origin`: a térbeli origó helye a rajzon, `scale`: 1 térbeli egység hány ábra-egység. A visszaadott `v`:
- `v.P([x, y, z])` → rajzpont (bármely 2D elemhez), `v.eye` (a néző felé mutató egységvektor), `v.depth(p)`, `v.visible(n)` (a kifelé mutató `n` normálisú lap a néző felé néz-e);
- térbeli pontokkal rajzoló párok, a 2D opciókkal: `v.line(a, b, o)`, `v.arrow(a, b, o)`, `v.vector(a, d, o)`, `v.point(a, o)`, `v.text(a, tex, o)`, `v.polyline(pts, o)`, `v.polygon(pts, o)`;
- `v.axes(L | [Lx, Ly, Lz], {names, neg, ticks, color, size, bg})`: a három tengely nyíllal, felirat a nyílhegyen túl; `neg`: a negatív fél szaggatva (ennyi egység), `ticks: true | lépés`: beosztás;
- `v.arc(c, u, w, r, a0, a1, {arrow, color, width, dash})`: körív a térben (`u`, `w` egymásra merőleges egységvektorok, `u`-tól `w` felé, fokban); visszaadja a vetített pontsort (pl. felirathoz a közepe);
- `v.circle(c, n, r, o)`: `n` normálisú kör (ellipszisnek látszik);
- `v.solid(csúcsok, lapok, {fill, fillOpacity, color, width, hidden})`: konvex test (lapok: csúcsindexek körbe); a néző felé néző lapok kitöltve, a takart élek szaggatva (`hidden: false`: elhagyva).
Térbeli vektorműveletek: `Fig.V3` (`add, sub, mul, dot, cross, len, norm`). Példa: `leckek/_dev/figtest.html` 22. ábra.

`Fig.V` vektorműveletek: `add, sub, mul(v,k), len, norm, perp, dot, lerp(a,b,t), mid, polar(r, fok), rot(p, fok, c), angle(v)`. Egység ↔ px: `f.u(px)`, `f.uy(px)` (x-, ill. y-irányú lépték; eltérő léptéknél mindkettő kell), `f.px(egység)`.

**Numerikus segédfüggvények** (ábrán kívül is, a lecke szkriptjében):
- `Fig.ode((t, y) => y′, y0, [t0, t1], { n, method })` – differenciálegyenlet(-rendszer) megoldása; `y` szám vagy tömb (pl. `[x, v]` → `[v, -w*w*x]`), `method: 'rk4'` (alapért.) vagy `'euler'` (az Euler-módszer szemléltetéséhez). Visszaad: `[[t, y], …]` (n + 1 pont). Pl. RC/RL-tranziens, csillapított és gerjesztett rezgés, ejtőernyős, rakéta, töltés keresztezett mezőben: `f.polyline(Fig.ode(…).map(([t, y]) => [t, y[0]]))`.
- `Fig.roots(fn, [a, b], { n })` – a gyökök listája (előjelváltás + felezés; érintő gyököt nem talál): fordulópontok ($U(x) = E$), metszéspontok, munkapont.
- `Fig.integrate(fn, a, b, n)` – határozott integrál (Simpson); `Fig.rng(mag)` – rögzített magú álvéletlen-generátor (`r()`, `r.gauss()`): Monte Carlo-ábra, véletlen pontfelhő úgy, hogy minden betöltéskor és csúszkaállásban ugyanaz legyen (a `Math.random` ábrát a check nem tudja megismételni).
- `Fig.wlColor(nm, k)` – a hullámhossz színe (rgb; témafüggetlen, mint az `'ink'`): színkép, rács, festékmolekula.
- `Fig.C` – komplex számok `[re, im]` tömbként (minden művelet valós számot is elfogad): `add, sub, mul, div, scale(z, k), conj, abs, abs2, arg` (radián), `inv, exp(z), expi(θ)` ($\e^{i\theta}$), `polar(r, θ), sqrt, pow(z, n), sum([…])`, `tex(z, d)` → TeX (`'1{,}5 - 0{,}3\\,i'`). Fázisvektor, impedancia, Fabry–Pérot- és rácsösszeg (mértani sor), Jones-vektor, alagúthatás, lépcsőpotenciál: `Fig.C.abs2(Fig.C.div(1 - R, Fig.C.sub(1, Fig.C.scale(Fig.C.expi(d), R))))` (figtest 39. ábra). Saját `mul` / `div` / `cexp` helyett.
- `Fig.cumint(fn, [a, b], { n, c0 })` – az integrálfüggvény pontsora `[[x, c0 + ∫ₐˣ fn], …]` (trapézszabály): munka az út függvényében, potenciál az erőből, töltés az áramból, sebesség a gyorsulásból → `f.polyline(…)`.
- `Fig.stats(értékek)` → `{n, mean, sd, sem}` (szórás $n-1$-es osztóval, az átlag hibája $\mathrm{sd}/\sqrt n$); `Fig.fit(xs, ys, { dy, origin })` vagy `Fig.fit([[x, y], …])` – egyenesillesztés legkisebb négyzetekkel → `{m, b, dm, db, s, chi2, r, at(x)}` (`dy`: a pontok hibáinak tömbje → súlyozott illesztés, `chi2`; `origin: true`: origón átmenő egyenes; `at`: az egyenes függvénye a `plot`-hoz). Saját `fit` / `stats` helyett.
- `Fig.eig(A)` – szimmetrikus mátrix sajátértékei és sajátvektorai (`{values, vectors}`, növekvő sorrendben; főtengelyek, csatolt rezgések); `Fig.modes(K, m)` – normálmódusok a $K$ merevségi mátrixból és az `m` tömegekből (tömb vagy szám) → `[{omega2, omega, vec}, …]` (a `vec` a tömegek kitérése, a legnagyobb 1); `Fig.linsolve(A, b)` – lineáris egyenletrendszer (Kirchhoff-egyenletek, csomóponti potenciálok), szinguláris mátrixnál `null`.
- Sugárkövetés (`Fig.V`): `V.refract(d, n, n1/n2)` – a megtört irány a törési törvényből (teljes visszaverődésnél `null`; az `n` normális bármelyik oldalra mutathat), `V.reflect(d, n)` – a visszavert irány, `V.hitCircle(p, d, c, R, far)` és `V.hitLine(p, d, a, b)` – a $p + s\,d$ ($s > 0$) félegyenes metszéspontja körrel (gömbfelület, csepp, lencse), ill. szakasszal (prizma, lemez), nincs metszés: `null`; `f.toEdge(p, d)` – a sugár vége az ábra szélén. Pl. `f.ray([p0, A, B, f.toEdge(B, d2)])` – lásd figtest 35. ábra. Saját `refract` / `hitCircle` helyett.

**Melyik elem mire (versenyszintű ábrák, L4–L5)** – mielőtt saját segédfüggvényt írnál:
- rezonancia-, amplitúdó- és fázisgörbe, RC/RLC-szűrő, Bode-diagram, log-log illesztés → `axes({xlog, ylog})`; RC/RL-tranziens, csillapított, gerjesztett, csatolt rezgés, bomlási lánc → `Fig.ode` + `polyline`;
- fázisportré → `trajectory` + `vectorField({x, y})`; potenciálgödör, effektív potenciál, fordulópontok → `plot` + `Fig.roots`; munka, impulzus, előjeles terület → `area` / `riemann` (`negFill`);
- fázisvektorábra, fázisvektorlánc (N rés, egyrés fázisvektorívként sok rövid taggal), erők összegzése → `chain`; Kepler-, Hohmann-pálya, kúpszeletek → `conic`;
- erővonal, ekvipotenciális vonal → `fieldLine` / `contour`; mágneses indukcióvonal vezetők körül → `fieldLine({loop: true, both: true})` + `conductor`; csavarvonal, térbeli pálya → `view3` (`v.polyline`);
- víznyomás gáton, megoszló terhelés → `load`; csuklós szerkezet → `pin({side})`; Feynman-ábra → `line` + `arrowOn` (fermion), `wave` (foton);
- mérési pontok hibasávval, illesztett egyenes, hisztogram, Gauss-görbe → `errorBars` + `Fig.fit` (`plot(F.at)`) + `histogram` (+ `plot`); szórás, átlag hibája → `Fig.stats`;
- integrálfüggvény (munka, potenciál, töltés görbéje) → `Fig.cumint` + `polyline`; terület / előjeles terület → `area`;
- mátrix mint leképezés (transzformált rács), forgó / ferde koordináták → `gridMap`; sajátvektorok, normálmódusok (csatolt ingák, láncok, kettős inga) → `Fig.eig` / `Fig.modes`; hálózatszámítás → `Fig.linsolve`;
- valószínűségsűrűség, orbitál, potenciáltérkép (Lagrange-pontok) → `heatmap` + `contour`; fázissík, határciklus → `trajectory` + `vectorField` (a nullavonalak: `contour(…, 0)`);
- sugármenet gömbfelületen, prizmán (pontos törési törvény) → `V.refract`, `V.reflect`, `V.hitCircle`, `V.hitLine`, `f.toEdge` + `ray`;
- energiaszint-diagram, Zeeman-felhasadás, sávszerkezet, Boltzmann-betöltöttség → `levels` (+ `arrow`, `wave`); színkép, Planck-görbe a látható tartománnyal → `area({fill: l => Fig.wlColor(l)})`;
- folyamatábra (kísérlet felépítése, megoldás lépései), döntési fa (eszközválasztás) → `flowBox` + `flowArrow` (függőleges nyíl eltérő közepű dobozok között: `{x}`);
- tranzisztoros kapcsolás (erősítő, kapcsoló) → `transistor` + a többi áramköri elem;
- komplex amplitúdó, fázisvektorösszeg, Fabry–Pérot, Jones-mátrix, átviteli tényező → `Fig.C`; RC/RL-tranziens → `Fig.ode` (vagy a zárt alak `plot`-tal), töltés görbéje az áramból → `Fig.cumint`; határciklus (van der Pol, hegedűhúr), parametrikus rezonancia → `trajectory` / `Fig.ode`, a stabilitás egy periódusnyi `Fig.ode`-futásból (Floquet: a két alapmegoldás); hiszterézishurok és területe → `polygon` / `area({base})`;
- programkód (Euler-módszer) → `<pre><code>`.

**Koordinátatengelyek**: `axes({xticks, yticks, grid, xlabel, ylabel, xlabelAt, ylabelAt, labelBg, origin, xrange, yrange, tickFormat, xtickFormat, ytickFormat, tickSize, tickBg, originLabel, zeroTick, xtickLabels, ytickLabels, xtickLabelSkip, ytickLabelSkip, xscale, yscale, xlog, ylog, minor})`
- `xticks`/`yticks`: lépés (szám) vagy értékek tömbje. Lépésnél a jelek a lépés többszörösei 0-tól (ha a 0 a tengelyen van), különben az origótól. Az origó előtti rövid szakaszra (a feliratok margója, ha rövidebb a tengely túloldali részének negyedénél) nem kerül jel – negatív tartományt rendes hosszúságú tengellyel vagy tömbbel kérj.
- `grid`: `true` (a jelekhez igazodik), egy lépés, vagy `[xlépés, ylépés]` – ugyanazzal a horgonyzással.
- `zeroTick`: `true` | `'x'` | `'y'` – az origóbeli jel és szám is megjelenik (pl. ha az y-tengely 20 °C-nál kezdődik: `origin: [0, 20], zeroTick: 'y'`). Ilyenkor a másik tengely origó előtti rövid margó-szakasza elmarad (nem húzza át a számot).
- Az origó „0” felirata (`originLabel`, alapból `'0'`) csak akkor jelenik meg, ha legalább az egyik beosztott tengely értéke az origóban valóban 0 (és ezt nem írja ki már a `zeroTick`); pl. `origin: [1.4, 8.5]`-nél elmarad. Ha mindkét tengely 0-ja az origóban van, a „0” átlósan, az origó alatt balra áll. Ha csak az egyiké (a másik tengely az origóban számot kap a `zeroTick`-kel, vagy ott nem 0 az értéke, pl. `origin: [-2, 0]` – az y-tengely a rajzterület bal szélén), a „0” annak a tengelynek a rendes számhelyére kerül (x: a jel alá, y: balra), és a másik tengely origó előtti rövid margó-szakasza elmarad; pl. `origin: [0, 1], zeroTick: 'y'` → „1” az y-, „0” az x-tengelyen. Logaritmikus tengely mellett a másik (lineáris) tengely „0”-ja is a saját számhelyére kerül, de csak ha a log tengely nem folytatódik az origón túl (különben a vonalára esne, és elmarad). `originLabel: false`: soha; saját szöveg: mindig (átlósan). Az eltolt origó saját értékét (pl. az x-tengely −2-jét az origónál) a `zeroTick: 'x'` írja ki.
- `xtickLabels: 'bottom'`: az x-számok a rajzterület alján (`yrange` alja; `yrange` nélkül a vászon aljától kb. 18 px-re, hogy ne lógjanak ki) – rezgés-, hullámgrafikonhoz, ahol a görbe átmegy a tengelyen és takarná a számokat. Az origóbeli jel itt is a valódi értékét kapja (nem „0”, ha az origó nem az adat 0-ja). Ha csak az y-tengely 0-ja van az origóban (pl. `origin: [1, 0], zeroTick: 'x'`), az y-tengely „0”-ja ilyenkor is kiíródik a tengely bal oldalára – kézi `f.text(…, '0')` nem kell (ha mégis ott van, a tengely saját „0”-ja elmarad, nem lesz kettő). `false`: nincsenek számok.
- `xtickLabels: 'above'`: az x-számok a tengely fölött; `ytickLabels: 'right'`: az y-számok a tengelytől jobbra (ha a görbe a bal oldali számokon menne át).
- `xtickLabelSkip` / `ytickLabelSkip`: értékek tömbje (adategységben), amelyeknél a jel megmarad, de a szám elmarad – pl. `ytickLabelSkip: [1]`, ha az $a^x$ görbék a (0; 1) ponton átmennek a „1” számon.
- Számformátum: alapból `Fig.hu` (tizedesvessző, valódi mínuszjel); `tickFormat` / `xtickFormat` / `ytickFormat`: függvény (az **adatértéket** kapja: `xscale` mellett már a szorzatot, log tengelyen a $10^u$ értéket – ne szorozd újra), vagy `'pi'` – a π többszörösei (`\tfrac{\pi}{2}`, `\pi`, `\tfrac{3\pi}{2}` …; az értékek radiánban, pl. `xticks: [Math.PI / 2, Math.PI]`). Ugyanez kézzel: `Fig.piTex(v)`. Az alapformátum legfeljebb 3 tizedesjegyet ír (záró nullák nélkül); rögzített számú tizedesjegyhez (pl. csúszkával változó léptéknél, hogy a számok szélessége ne ugráljon): `ytickFormat: v => Fig.hu(v, 2)`, értékes jegyekhez `v => Fig.sig(v, 2)`.
- `labelBg: true`: a tengelyfeliratok (`xlabel`, `ylabel`) háttérrel; `tickBg: true`: a számok háttérrel.
- `xlabelAt: 'end'`: az x-tengely felirata a nyílhegy UTÁN (jobbra); `ylabelAt: 'end'`: az y-felirat a nyílhegy fölött. Alapból az x-felirat a nyílhegy fölött-balra, az y-felirat a nyílhegytől jobbra kerül. `xrange` / `yrange` nélkül a tengely magától rövidebb lesz a felirat (becsült) helyével; ha `xrange`-et adsz, hagyj benne margót a feliratnak.
- Eltérő tengelyléptékhez add meg a `height` opciót a `Fig.make`-ben (px) – ekkor az y-lépték `height/(y1-y0)`.
- **Logaritmikus tengely** (rezonancia-, szűrőgörbe, Bode-diagram, log-log illesztés, széles tartomány): `axes({ xlog: true, ylog: true, grid: true })`. Az ábra-koordináta a tízes alapú logaritmus: a görbe `f.plot(u => Math.log10(A(Math.pow(10, u))), …)` (csak x log: `f.plot(u => A(Math.pow(10, u)))`), a látható tartomány dekádban: `x: [-2.6, 3.3]` = $10^{-2,6}$…$10^{3,3}$. A jelek az egész dekádoknál `10^{k}` számmal (`xticks`: dekádlépés, vagy adatértékek tömbje, pl. `[0.2, 0.5, 1, 2, 5]`), közöttük kis jelek és (`grid`-nél) halvány vonalak a 2…9-szeres értékeknél (`minor: false` → nincsenek). Saját számformátum az adatértéket kapja: `xtickFormat: v => Fig.sig(v, 1) + '\\,\\mathrm{Hz}'` → 1 Hz, 10 Hz, 100 Hz. A log tengely origója alapból az első egész dekád – a tartomány elején hagyj margót a számoknak; az origóbeli jel is számot kap. Csak az egyik tengely is lehet log (fél-log ábra); eltérő léptékhez `height`. Példa: figtest 29–30. ábra. Saját `logAxes` segédfüggvény helyett ezt használd.
- **Adategységek**: ha az ábra-egység nem egyezik a mért mennyiség egységével, add meg `xscale`/`yscale`-t (1 ábra-egység hány adategység). Az adatérték az ábra-koordináta szorzata: az ábra 0 pontja az adat 0-ja – **nem** az `origin`. Ha a tengelyek nem a [0, 0] pontban metszik egymást, a jelek így is a lépés többszörösei 0-tól (az ábra 0-jától), és a szám `x·xscale`; ha az origónál 0-t akarsz, tedd az origót a [0, 0] pontba (a látható tartományt `x`/`y`-nal told el), vagy írd a számokat kézzel (`xtickFormat`). Ekkor `xticks`, `yticks`, `grid` adategységben értendő, és a jelekhez a valódi érték kerül: `f.axes({ xscale: 10, xticks: 20, yscale: 0.5, yticks: 1 })` → az x-tengely 0, 20, 40 … (ábra-egységben 2, 4 …). Ugyanez kézzel: `xticks: 2, xtickFormat: v => Fig.hu(v * 10)`. (Ezt csinálják a leckék saját `axesU`/`oscAxes` segédfüggvényei – új ábrához már nem kell.)
- **Eltolt tengely** (pl. az y-tengely 5-től indul, mert csak az 5–8 tartomány érdekes): az `xscale`/`yscale` csak szoroz, eltolni nem tud. Ilyenkor ne skálázz: az ábra-koordináta legyen maga az adat (`y: [4.6, 8.4]`), az eltérő léptéket a `height` adja, az origó `origin: [0, 5]`, és `zeroTick: 'y'` írja ki az 5-öt.

**Interaktív ábra** – csúszkákkal (használd, ahol a paraméter hatásának megértése a lényeg):
```js
Fig.make('#f-hajitas', { x: [-1, 22], y: [-1, 9], width: 600,
  params: { v: { min: 5, max: 15, value: 10, step: 0.5, label: 'v_0', unit: 'm/s' },
            a: { min: 10, max: 80, value: 45, step: 1, label: '\\alpha', unit: '°' } } },
  (f, p) => { /* p.v, p.a */ });
```
Animációhoz egy paraméternél `animate: true` (és `speed`: egység/s) → Lejátszás gomb.
A paraméter `format: (v, p) => …` függvénnyel formázható kijelzés (`p`: az összes paraméter aktuális értéke), pl. `format: v => Fig.huText(v, 1)`.
- A `unit` a szám után szóközzel áll, kivéve a `°`, `%`, `′`, `″` jelet (60°, 45%); ehhez nem kell saját `format`.
- **TeX-kijelző:** `tex: true` → a kijelző KaTeX (a `format` TeX-et ad, pl. `format: v => 'U_\\text{á} = ' + Fig.hu(v, 1)`; `format` nélkül `Fig.hu`), a `unit` ekkor TeX (`'\\mu F'`), álló betűvel.
- A `value` a csúszka rácsára esik (min + k·step); ha nem, a fig.js a legközelebbi rácspontra igazítja (a böngésző a csúszkát úgyis odaigazítaná), és a check `paramOffStep` figyelmeztetést ad – igazítsd a `value`-t vagy a `step`-et a szöveghez.
- **Választó (két vagy több nézet, eset, anyag, be/ki):** `params: { n: { choices: ['peron', 'vonat'], value: 0, label: '\\text{rendszer}' } }` – rádiógombok; az érték a választás **indexe** (0, 1, …), `first: 1` (vagy `−1` …) esetén `first` + index (1-től számozott eseteknél így a rajzoló kód változatlan marad). **Szabály:** csúszka csak egy paraméter (szám) értékét változtathatja; ha az állások választási lehetőségek (esetek, nézetek, anyagok, van/nincs, be/ki, lépések egy szerkesztésben), akkor választót használj, ne `step: 1`-es csúszkát szöveges `format`-tal. A check a csúszkákhoz hasonlóan minden állását végigjárja (a `data-states` is megadhatja: `[{"n": 1}]`). Kétállású kapcsolót, nézetváltást így írj, ne `buttons`-szal: a csak gombbal állított állapotot (a `buttons` onClick-je által beírt saját kulcsot) a check nem tudja bejárni. A gombfeliratok alapból sima szövegek (Unicode: `'eˣ'`, `'1/(1−x)'`); `tex: true`-val KaTeX-szel szedett képletek: `choices: ['e^x', '\\frac{1}{1-x}'], tex: true`.
- **Gombok**: `buttons: [{ label: 'Alaphelyzet', onClick: (p, f) => { p.v = 10; } }]` – a csúszkák mellé kerülnek; `p` az élő paraméter-objektum (módosítható, utána az ábra és a csúszkák frissülnek; `return false` → nincs újrarajzolás).
- **Hang**: `Fig.tone(frekvencia, { amp: 0..1, dur: s, type: 'sine' })` – rövid hang (WebAudio), pl. egy „♪ Hang” gombba: `onClick: p => { Fig.tone(p.f, { dur: 0.8 }); return false; }`. Csak felhasználói kattintásra szólal meg.
- **Közös csúszkák több ábrához**: azonos `share: 'kulcs'` → az ábrák egy paraméterkészleten osztoznak; a csúszkák annál az ábránál jelennek meg, amelyik a `params`-ot megadja (ha több is megadja, az elsőnél; a többi `params`-a csak a még ismeretlen kulcsok kezdőértékét adja), bármelyik mozgatása mindegyiket újrarajzolja. A csúszkás ábra a csoportban bárhol állhat: az előtte álló, `params` nélküli társábra az első rajzolással megvárja (így a csúszka az alá az ábra alá tehető, amelyre leginkább hat). Pl. kitérés–idő grafikon és a mozgó test két külön, kisebb ábrán. A csúszka nélküli társábra is megkapja a csúszkás ábrák keretét (kártyáját), így a pár egyformán néz ki.

Ábra-irányelvek:
- Minden leckében legalább 3 ábra, L1-ben több. Ahol egy paraméter hatása a lényeg, legyen csúszkás (interaktív) ábra.
- Ne készíts széles, többpaneles ábrát (mobilon apróvá zsugorodik) – inkább két külön ábra. Szélesség ≤ 600 px.
- Hagyj elég margót a vászon szélén a feliratoknak: mobilon a feliratok legalább 12 px-esek, ezért arányaiban nagyobbak, mint desktopon. A vízszintesen kilógó felirat levágódik. (A check.mjs teljes oldalas mobilképei 1×-es, az ábránkénti mobilképek 2×-es nagyítással készülnek – ezért látszanak a feliratok az előbbin kisebbnek; a valódi méret ugyanaz.)
- A feliratok ne takarják egymást és a vonalakat; a check.mjs minden csúszkaállásban jelzi a kilógó, az átfedő és a vonallal áthúzott feliratokat (lásd 5. Ellenőrzés).
- Grafikonok összehasonlításánál (pl. „meredekebb = gyorsabb”) figyelj: csak azonos tengelybeosztás mellett igaz – mondd ki, vagy rajzold közös tengelyre.
- Mobilon a csúszka neve, ha nem fér ki, külön sorba törik – mégis rövid neveket adj (`'\\text{tömeg}'`, nem egész mondatot).
- Megoldásban (`<details>`) is lehet ábra: a check.mjs az ellenőrzés és a képek előtt minden `<details>`-t kinyit.
- A vászon szélén az SVG vág: ami a látható tartományon (`x`, `y`) kívülre esik (pl. a Föld metszete egy nagy körrel, egy hosszú egyenes), az a vászon szélén egyenesen levágódik, a kártyán és az aláíráson túl nem rajzolódik. Ha a vágásnak más alakja kell (pl. a kör csak egy sávon belül látsszon), `f.clip(alakzat, …)`; a feliratok (HTML) nem vágódnak, azokat a check `labelOut` jelzi.
- Az elemkatalógus (minden elemmel, opcióval, világos/sötét módban kipróbálható): `leckek/_dev/figtest.html`.

### Futó gázszimuláció (gas.js, gasfig.js)
Valódi részecskeszimuláció: merev gömbök (síkban korongok), minden ütközés pontosan kiszámolva. A nyomás, a Maxwell-eloszlás, a hővezetés, a diffúzió és az ozmózis nincs beleírva, a sok ütközésből jön létre; a mért értékek a szimulációból származnak.

**Mikor?** Ha a lényeg maga a sok ütközés, és a mért érték a modellből jön: nyomás a falon, a sebességeloszlás kialakulása, keveredés, hővezetés, ozmózis, adiabatikus összenyomás. **Előre kiszámolt `Fig.make`-animáció** (`animate: true`, rögzített képsor) a jobb, ha a mozgás előírt vagy sematikus (független pontok, véletlen bolyongás, egy kiválasztott pálya), ha az időt csúszkán kell léptetni (visszatekerhető), vagy ha egy-két pillanatkép elég: kisebb, gyorsabb, és a check minden állását látja. Leckénként legfeljebb 1–2 futó gázábra (processzoridő).

**Betöltés** a `<head>`-ben, `defer` nélkül, ebben a sorrendben (a gasfig.js a fig.js és a gas.js után):
```html
<script src="../../assets/js/fig.js"></script>
<script src="../../assets/js/gas.js"></script>
<script src="../../assets/js/gasfig.js"></script>
```

**Példa** (egy bővített, sebességhisztogramos változata a `leckek/_dev/figtest.html` 42. ábrája, más méretekkel; minden beállítás leírása a gasfig.js és a gas.js fejlécében):
```html
<figure class="fig" id="g-gaz"><figcaption>3. ábra. Gáz vékony dobozban. …</figcaption></figure>
<script>
(() => {
  const R = 0.25, W = 100, H = 60, D = 2, N = 300, T0 = 300;          // D = 4 gömbátmérő
  const meter = run => { run.m = new Gas.Meter(run.sim, 250, R); };   // 250 egység = 10 s átlaga
  Gas.figure('#g-gaz', {
    x: [-3, 103], y: [-3, 63], width: 560, alt: 'Gázmolekulák mozgása vékony dobozban',
    params: { T: { min: 150, max: 600, step: 50, value: T0, label: 'T', unit: 'K', text: 'hőmérséklet' } },
    live: { T: (run, p, old) => { run.sim.scaleEnergy(p.T / old.T); meter(run); } },   // újraindítás nélkül
    rate: 25,                                                           // szimulációs időegység / valódi s
    setup: p => new Gas.Sim({ dim: 3, w: W, h: H, d: D, seed: 3, species: [{ r: R }], groups: [{ n: N, T: p.T / T0 }] }),
    disks: [{ color: 'blue', r: 0.75 }],                                // rajzolt (nagyított) sugár
    draw: f => f.rect([-0.5, -0.5], W + 1, H + 1, { width: 3 }),
    start: meter,
    sample: run => run.m.sample(),                                      // 0,1 s-onként
    readout: [
      { name: 'idő (s)', value: run => Fig.huText(run.t, 0) },
      { name: 'mért ', tex: 'pV/(NkT)', wait: 2, value: run => { const q = run.m.read(); return q ? Fig.huText(q.p * run.sim.freeVolume() / N / q.T, 2) : '–'; } },
    ],
  });
})();
</script>
```
- `setup(p)` → `new Gas.Sim({…})`: `dim: 3, w, h, d` (a doboz), `seed` (rögzített mag: minden betöltéskor ugyanaz a futás), `species: [{ r, m, fixed }]`, `groups: [{ species, n, T, region, speeds: 'equal' }]`, `walls: { left: { T: … } }` (termikus fal), `partitions`, `piston`, `posts` (oszlophártya: `Gas.column`). Egységek: k = 1, a `T` valójában kT (a példában 1 = 300 K).
- Nehézségi erő: `g` (a `Gas.Sim`-ben; gyorsulás −y irányban, a pályák parabolák, az energia `sim.energy()` = mozgási + helyzeti, külön `kineticEnergy()`, `potential()`; függőleges sebesség: `vyAt(i)`). Futás közben: `sim.setGravity(g)`. `fixed` fajtával és lyukas válaszfallal együtt nem használható. A padlóról a gömb legalább 10⁻⁶·h magasra pattan vissza (T = 0-s vagy kihűlő padló, nyugalomban lerakott gömb mellett is véget ér az `advance()`). `g: 0` ugyanaz, mint a `g` nélküli futás (bitre). Példa: L4-hotan-02, `g-baro` (barometrikus eloszlás, `new Gas.Profile(sim, sávok, tau, inset, 'y')`).
- Lyukas válaszfal: `partitions: [{ x, holes: [[y0, y1], …], blocks }]` – a falon a megadott y-szakaszokon nyílás (térben a teljes mélységben); a nyílás pereme a falban álló pont (térben z irányú él), arról a gömb rugalmasan pattan vissza. A `blocks` fajtáit a fal a sima részén feltartja, ezek csak a lyukon jutnak át; a többi fajtát a fal (a peremeivel együtt) sehol sem tartja fel. Az egymásba vagy egymáshoz érő lyukak egy lyukká olvadnak; egy falon legfeljebb 32 lyuk lehet. Átjutásszámlálók a `blocks` fajtáira: `sim.parts[k].nR[q]` (balról jobbra), `nL[q]` (jobbról balra), az oldal `sim.parts[k].side[i]`; a többi fajtánál ezek nem változnak (a `side` a hozzáadáskori oldal), ott a `sim.sides()` vagy az `xAt(i)` adja az oldalt. A `sim.sides()` a lyukon átjutottakat is a valódi oldaluk szerint számolja. Effúzióhoz az első és a hátsó lap maradjon rugalmas (ne adj `back`/`front` termikus falat): a termikus lap minden érintésnél újrasorsolja a síkbeli sebességet, és a vékony rétegben a gáz diffúzióval (nem effúzióval) jut át. Példa: L4-hotan-02, `g-effuzio`.
- `collide: false` (a `Gas.Sim`-ben): a mozgó gömbök átrepülnek egymáson, de a falakról és az oszlopokról ugyanúgy visszapattannak (független molekulák, pl. a nyomás levezetéséhez). `sim.hits[k]`: a falakat ért becsapódások száma, sorrend: bal, jobb, alsó, felső, hátsó, első (a dugattyú a jobb falnak számít). Követett molekula: `sim.tag[i] = 1` a `start`-ban, és `disks: [{ … }, { color: 'red', r: …, flat: true }]` (`flat`: hátul sem kisebb, sem halványabb). Példa: L2-hotan-03, `g-szim` (kapcsolható ütközések, becsapódások a piros falon).
- `rate` (szimulációs idő / valódi s), `end` (ennyi s után megáll); `disks` (fajtánként szín és rajzolt sugár) vagy `heat: run => [v0, v1]` (a `disks` színe helyett szín a sebesség szerint, kéktől pirosig – az aláírás mondja ki; a rajzolt sugár ekkor is a `disks[0].r`, ha nincs `disks`, 0,6); `draw` (álló rész), `overlay` + `overlayKey` (mozgó SVG-rész, pl. dugattyú; csak a kulcs változásakor rajzol újra).
- `start(run)` induláskor, `sample(run)` 0,1 s-onként, `begin(run)` az első lejátszáskor (pl. `run.sim.removePartition()`); `run`: `{ sim, p, t, since, begun, … }`, a saját mérések is ide kerülnek.
- `readout: [{ name, tex, value, wait, parts }]` – számkijelzők; `graphs: [{ x, y, width, height, alt, draw, update }]` – grafikonok, az `update` mintavételenként a változó részt rajzolja.
- `live: { k: (run, p, old) => … }`: ezek a paraméterek újraindítás nélkül hatnak, a többi változása újraindítja a kísérletet. Az időátlagot mutató kijelzőnek adj `wait`-et (s): az indulás és minden élő változtatás (`run.since`) után ennyi ideig „–” látszik, nem egy túl rövid ablak zajos értéke.
- Mérés: `new Gas.Meter(sim, ablak, inset)` → `read()`: `p`, `pA`, `pB`, `T`, `pMembrane`, `qLeft` …; `new Gas.Profile(sim, sávok, tau, inset, tengely)` (sűrűség és hőmérséklet x mentén, `'y'`-nal y mentén); `sim.speedHist`, `sim.sides()`, `sim.freeVolume()`. Elmélet: `Gas.theory3` (térben: `speedPdf`, `cs`, `diffusion`, `conductivity`, `adiabaticT` …), `Gas.theory` (síkban).

**Térben vagy síkban?** L2-től **mindig vékony térbeli réteg**: `dim: 3`, mélység kb. 4 gömbátmérő (`d = 8r`). Csak így jönnek ki a tanított képletek: $\overline{E}_\text{m} = \frac32 kT$, $p = \frac13\cdot\frac{N}{V}\cdot m\overline{v^2}$, a 3D-s Maxwell-görbe, $TV^{2/3} = \text{áll.}$ Síkbeli korongokra mindegyik más ($kT$, másik sebességeloszlás, $TV = \text{áll.}$). Sík gázt (`dim` nélkül) csak L1 minőségi képeihez használj (melegebb = gyorsabb, keveredés, Brown-mozgás), ahol nincs képlet.

**Bevált beállítások** (mérésekkel ellenőrizve):
- Mélység: 4 gömbátmérő; 1,5 átmérő alatt soha (a z irányú mozgás nagyon lassan kapja meg az energiarészét, és a számolás nagy része fallökés). A vékony rétegben a hővezetés és a diffúzió kb. 10–20 %-kal gyorsabb, mint a nagy tartályra számolt érték: ezt mondd ki, vagy kalibráld a görbét.
- Ideális gáz: r 0,25, 100 × 60 × 2-es doboz, N 100–600, `rate` 25 (N = 300-nál gömbönként kb. 1,2 ütközés/s; ez N-nel arányos): pV/NkT = 1,00 (600 gömbnél fél térfogaton kb. +3 % – a gömbök saját térfogata; mondd ki). Hővezetés és diffúzió: r 0,35, d 2,8, N 800; diffúziónál `rate` 15 és színenként legalább 200 gömb (100-nál a gáz szinte nem ütközik, a diffúzió törvénye nem érvényes). Ozmózis: d 4, oldószer r 0,1, oldott anyag r 0,45 (m 4), oszlophártya r 0,4, rés 0,65, `rate` 60.
  Barometrikus eloszlás: 20 × 48 × 0,4-es doboz, r 0,05, 300 (keverék: 200 + 200) gömb, `g` = kT/(m·12) (a léptékmagasság 12, a doboz 4-szerese), a padló és az oldalfalak termikusak, `rate` 20; kb. 5–10 s alatt áll be, a sávok sűrűsége a 15. s után néhány %-on belül az $\e^{-mgh/(kT)}$ szerinti (ahol elég gömb van). A rétegek hőmérséklet-kijelzője (lent h < H₀, fent h > 1,5H₀) legalább 5 gömböt kér; 2H₀ fölött a 150 K-es keverékben ennyi nincs. A keverékben a fenti réteg az első 15–20 s-ban 10 %-kal melegebb (beállás), utána a zaj egyféle gázzal 300 K-en kb. 5 %, a keverékben és 150 K-en 10–15 %. A gáz igen ritka (a sűrűségprofilban a nem ideális eltérés < 3 %), a hőmérsékletet a falak tartják. Effúzió: 100 × 40 × 1-es doboz, r 0,1, a válaszfalon 4 egységnyi lyuk, kamránként 240 + 240 gömb (λ kb. 4-szerese a lyuknak; ha λ csak kétszerese, a kiáramlás 5–10 %-kal nagyobb, a Graham-arány pedig kb. 10 %-kal kisebb), `rate` 40. Az egy futásban mért Graham-arány 10 s után ±15–30 %-ot ingadozik (magtól függően). Hővezetés két termikus fal között: L4-hotan-02 `g-hovez` (r 0,25, d 2, N 600/1200; a mért λ_h kb. 4,5-szerese, ill. 5-szöröse a $\frac13 n\overline v\lambda c$ becslésnek: merev gömbökre a pontos elmélet 3,8-szoros, a vékony réteg mindkét sűrűségnél kb. +15 %, a sűrűbb gázban a gömbök véges mérete (Enskog-korrekció, kitöltés 3 %) további kb. +5 %; d = 8-cal 3,9 és 4,2 jön ki. A két állapot tehát kb. 10–13 %-kal tér el, a szöveg ezt mondja, nem azt, hogy egyenlők).
- Zaj és átlagolás: a falnyomás néhány száz gömbnél 10 s-os ablakkal kb. 1–2 %-ot ingadozik (a `Meter` ablaka szimulációs időben: `rate` · s). A sebességeloszlás pillanatképe zajos: átlagolj felejtéssel (kb. 1–2 s). A hővezetés állandósult állapota kb. 20 s alatt alakul ki; ozmózisnál egy-egy futás 10–20 %-kal (50 oldott gömbnél akár 30 %-kal) eltérhet a számítottól. A szöveg ne ígérjen a zajnál pontosabb egyezést.
- Mag: olyan `seed`-et válassz, amelyen az alapállás a tipikus viselkedést mutatja, és a szöveg arra hivatkozzon, ami ott látszik. A gömbök rajzolt sugara nagyobb a valódinál (`disks.r`), hogy látsszanak.
- Futásidő: egy képkockában legfeljebb 7 ms számolás (lassú gépen lassabban telik az idő), a takarásban levő vagy szüneteltetett ábra nem számol; a fenti beállításokkal 4× lassított processzoron is 60 kép/s.

**Amit a tanulónak el kell mondani** (az első gázábra előtt egy `box note`-ban, a szint nyelvén; a jegyzet, a kijelzők és az aláírás is csak a leckéig tanított fogalmakat használja, `node tools/prior.mjs <id>`): kevés molekula (néhány száz, nem $10^{22}$), ezért a mért értékek ingadoznak, hosszabb idő átlaga pontosabb; a mozgás lassított, a doboz apró (valódi gázban a keveredés percekig, órákig tart); a gömbök nagyítva látszanak; térben: a doboz nagyon vékony, csak néhány molekulányi mély, szemből látjuk, a hátsó molekulák kisebbek és halványabbak, és egymás mögé kerülhetnek; ami az egyensúlyba jutott (állandósult) gázra igaz, az ugyanaz, mint nagy tartályban (pl. L2-hotan-03-tól: $\frac32 kT$, $pV = NkT$; L4-hotan-02-től: Maxwell-eloszlás); a modell korlátai, ha vannak (pl. ozmózisnál az oldószer is gáz). Az aláírás magyarázza a színeket és a grafikon oszlopszélességét. Előfeltételek: L1-ben csak minőségi kép, $kT$ és gázképlet nélkül (a nyomás csak a tanult szinten: a légnyomás részecskés magyarázata, L1-mech-08); $k$, $kT$ és $pV = NkT$ csak az L2-hotan-03-tól (előtte $pV = nRT$, ill. csak erő, lökés a falon); a Maxwell-eloszlás neve és képlete csak az L4-hotan-02-től (előtte: „a sebességek eloszlása”).

**Ellenőrzés:** a check.mjs a csúszkákat és választókat ugyanúgy bejárja, mint bármely csúszkás ábránál (a kezdőállapotban, lejátszás nélkül), utána desktopon minden gázábrát újraindít és 3 s lejátszott időt léptet (`Gas.figures[id].step(3)`; rögzített mag mellett determinisztikus); ha egy kijelző `wait`-je ennél hosszabb, a leghosszabb `wait` + 0,5 s-ot, hogy minden kijelző értéket mutasson. Hibát jelez (`gasFig`), ha a korongvászon üres, egy kijelző üres vagy NaN/undefined/Infinity, egy grafikon nem készült el vagy üres, a rajzban NaN van, vagy a lépés közben hiba keletkezik; figyelmeztet (`gasGraph`), ha egy grafikon `update`-je nem rajzolt semmit. Statikusan: a `Gas.figure('#id')` létező id-re mutasson, és a három szkript a fenti sorrendben töltődjön. `--figs` mellett a lejátszott állapotról is készül kép (`….desktop.gas.png`). A gas.js vagy a gasfig.js módosítása után: `node tools/test-gas.mjs` (gyors, kb. 25 s; `--all`: kb. 75 s). A nehézségi erőt (nyers számolás, energiamegmaradás, nulla sebesség a padlón, véges hőkapacitású falak energiája, barometrikus profil 2D/3D/keverék) a `gravitacio`, a lyukas válaszfalat (kiáramlás ¼ n v̄ A-hoz, síkban (1/π) n v̄ L-hez mérve, Graham-arány, fajtaszűrő lyuk, egymásba érő lyukak) az `effuzio` szakasz ellenőrzi. A véges `C` hőkapacitású termikus fal legfeljebb a benne levő C·T hőt adja át (a kilépő sebességet ehhez skálázza), így kis C mellett is megmarad az energia.

### Táblázatok
- Mobilon a hasáb kb. 320 px széles: egy táblázatban **legfeljebb kb. 4 rövid oszlop** férjen el.
- Több oszlopnál használd a tömör stílust: `<table class="compact">` (kisebb betű, szűkebb cellák); ha így sem fér el, **transzponáld** (a sok oszlopból legyen sok sor), vagy írd listába.
- A túl széles táblázat vízszintesen görgethető, de ezt a tanuló könnyen nem veszi észre – a check.mjs figyelmeztet rá.

## 5. Ellenőrzés

```
node tools/build.mjs                         # tanterv → assets/js/curriculum.js
node tools/prior.mjs L1-mech-08              # mit tud a tanuló a lecke előtt (egyedi id-előtag is elég)
node tools/check.mjs leckek/L1/<id>.html    # hibák + figyelmeztetések + szószám
node tools/check.mjs L1-mech-08              # ugyanez lecke-id-vel vagy egyedi id-előtaggal
node tools/check.mjs --figs <fájl>           # + ábránkénti képek minden vizsgált csúszkaállásban és sötét témában
node tools/check.mjs --shot <fájl>           # + teljes oldal szeletekben: tmp/shots/<id>/page.{desktop,mobile}.N.png
node tools/check.mjs --dark <fájl>           # + csak a sötét témájú ábraképek (desktop, alapállás)
node tools/check.mjs --figs --out tmp/shots-lektor <fájl>   # a képek a tmp/shots-lektor/<id>/ alá (lásd lent)
node tools/check.mjs                         # mind a 37+ lecke (párhuzamosan, kb. 1,5 perc)
node tools/test-gas.mjs                      # a gázszimulációs motor tesztje (--all: minden szakasz)
```

**Kilépési kód:** `0` = nincs hiba (figyelmeztetés lehet), `1` = legalább egy fájlban hiba van (✗), `2` = maga az ellenőrző nem tudott lefutni (ismeretlen kapcsoló, nem létező vagy nem egyértelmű fájl, Chrome-hiba). A kimenet utolsó sora („Kilépési kód: …”) mindig a valódi kódot mutatja. Ha csővezetékbe teszed (`… | tail`) vagy utána más parancsot is futtatsz (`; ls …`), a `$?` már annak a parancsnak a kódja!

**Mit jelez hibaként (✗)** – ezeket javítani kell: KaTeX-hiba (ábrafeliratban bármelyik vizsgált csúszkaállásban is: `KaTeX-hiba ábrafeliratban csúszkaállásban: f-x [k=2]: …`) – ide tartozik az ismeretlen vagy rossz helyen álló parancs is, amelyet a KaTeX nem hibadobozzal, hanem **nyers piros szövegként** szed: pl. `$L_\text{e,\mu,\tau}$` (a `\text{…}`-ben csak szöveg állhat: `L_{\text{e},\mu,\tau}`) vagy egy elírt `\alfa` («ismeretlen vagy itt nem használható parancs: «\mu» …»), JS-/konzolhiba (bármelyik vizsgált csúszkaállásban), ábrahiba (`Ábrahiba csúszkaállásban: f-x [k=3]: …` – a rajzoló függvény kivételt dob egy állásban), renderelatlan `$`, hiányzó szerkezeti elem, hibás belső link, futó gázábra hibája (`gasFig`, lásd „Futó gázszimuláció”), vízszintes túlcsordulás mobilon (a kilógó elemet a képlet TeX-szövegével és a bekezdés/táblázat/ábra elejével nevezi meg), túl széles kiemelt képlet, **kilógó ábrafelirat** (a látható vászonhoz képest, mindkét oldalon), **egymást takaró ábrafeliratok**, hibás `data-states`.
- A **kilógás** vízszintesen 3 px fölött hiba (levágódik). Függőlegesen a vászon alatt és fölött 14 px-nyi hely van fenntartva (a csúszkás ábra kártyája 12 px-lel nagyobb a vászonnál, a sima ábra alatt 12 px a margó az aláírásig): ennyi kilógás megengedett (pl. a vászon szélén álló tengelyszámok, `xtickLabels: 'bottom'`), ennél több hiba (a felirat a kártya szélén túl, az aláírásban vagy a csúszkák között ülne).

**Mit jelez figyelmeztetésként (~)** – nézd meg, általában érdemes javítani:
- *Ábrafeliratot vonal húzza át* (labelOnLine): egy rajzolt vonal (nyíl, tengely, segédvonal, test körvonala) átmegy a felirat szövegén. A rácsvonalakat, a háttérrel (`bg: true`) írt feliratokat és a halvány (opacity < 0,25) vonalakat nem nézi; a vágott (`clip`) vonalnak csak a látható részét veszi figyelembe, és a vonal fölé (később) rajzolt átlátszatlan kitöltés (pl. `circle({fill: 'bg'})`, golyó, test) eltakarja a vonalat. Javítás: tedd odébb a feliratot (`anchor`, `offset`), vagy adj neki hátteret (`bg: true`).
- *Ábrafeliratok részleges átfedése* (labelTouch): két felirat kissé egymásba lóg vagy összeér (pl. egy rövid nyílfelirat sarka egy mellette álló szövegbe) – a nagy átfedés hiba (✗), ez a kisebb figyelmeztetés. Ha a két KaTeX-doboz csak a „levegőjével” fedi egymást, a betűk tényleges rajzát (tintáját) nézi: egy felső index, amely a szomszéd felirat zárójelébe lóg, így is figyelmeztetést ad. Elforgatott (`rotate`) feliratnál a két elforgatott keret tényleges közös területét nézi (nem a befoglaló téglalapot); a betűk tintáját ott nem. Javítás: `anchor` / `offset`, vagy told odébb az egyiket.
- *Folyamatábra-felirat a dobozon kívül* (flowOverflow): a `flowBox` felirata (a betűk rajza) kilóg a dobozból – a doboz alapszélessége csak a felirat becsült szélessége, és mobilon a felirat arányaiban nagyobb. Javítás: add meg a `w`-t (többsoros feliratnál a `h`-t), vagy rövidítsd a feliratot.
- *Ábrafelirat a vászon szélén* (labelClip): a felirat KaTeX-doboza legfeljebb 3 px-lel lóg ki (ez még nem hiba), de a betű rajza is: a jel széle levágódik (pl. egy `%` a tengely végén). Javítás: több margó (`x` tartomány), vagy told beljebb a feliratot.
- *N táblázat mobilon csak vízszintes görgetéssel fér el*: sorszámmal és az első sor szövegével (lásd „Táblázatok”).
- *Csúszkafelirat csonkolódik*: a csúszka neve nem fér el (rövidítsd).
- *Rövid szövegközi képletet mobilon kettévág a sortörés*, pl. «F=G:» | «2» (táblázatban): a folyó szövegben a core.js a rövid (≤ 180 px) képleteket egyben tartja, így ez főleg szűk táblázatcellában fordul elő – rövidítsd a táblázatot (kevesebb oszlop, `table.compact`), vagy tedd a képletet kiemelt ($$…$$) sorba.
- *KaTeX: nincs betűmetrika* (pl. a `„` jelhez `\text{…}`-ben): a jel kirajzolódik, de rosszul igazodhat; ábrafeliratban inkább írd a feliratot idézőjel nélkül, vagy használj egyszerű szöveget.
- *Képlet melletti rag/írásjel másik sorba tört* (orphanGlyph): a motor ragasztása ellenére a rag vagy írásjel a képlettől elszakadt – általában szóköz áll a képlet és a rag vagy írásjel között (pl. `$x$ -et`, `( $x$`; ezt a motor nem ragasztja, az ellenőrző viszont jelzi, ha ott tör a sor). A ragot és az írásjelet írd közvetlenül a `$` mellé.
- *Link még nem kész (planned) leckére*: a hivatkozott lecke még nem „ready” (lehet, hogy a fájlja sincs még meg). A core.js az ilyen linket futáskor nem kattintható, pontozottan aláhúzott „készül” felirattá alakítja (a szöveg megmarad), és amint a cél ready lesz, magától újra link. A mondat tehát linkként és sima szövegként is olvasható legyen; ha lehet, jelezd („a későbbi … leckében”).
- *Kevés gyakorló feladat*: a feladatszám a 3. szakasz minimuma alatt van.
- *Backslash nélküli TeX-parancs gyanúja* (pl. `frac` `\frac` helyett), ill. *JS-stringben egyetlen backslash*: `Fig.` hívásban a `\` duplázandó – a TeX-közöknél és -jeleknél is (`'\\;'`, `'\\,'`, `'\\!'`, `'\\ '`, `'\\{'`, `'\\%'`): a `'\;'`-ből a JS egy sima `;`-t csinál (a felirat «ε; (MeV)» lesz).
- *A csúszka value-ja nincs a rácson* (paramOffStep): a kezdőérték nem min + k·step; a fig.js a legközelebbi rácspontra igazította – igazítsd a `value`-t, a `step`-et vagy a `min`-t (és a szöveget, ha a kezdőállásra hivatkozik).

A feladatok jelölését statikusan is ellenőrzi (hiba ✗): `data-key` megléte, egyedisége és értéktartománya; `.check` `data-answer` nélkül, számmezőnél nem ponttal írt számmal (szöveges válaszhoz `data-type="text"` kell) vagy hibás `data-tol`-lal; `.check` vagy `ul.mc` feladaton kívül; `ul.mc` nem pontosan egy helyes és legalább két válasszal; hibás horgony (`#f3`, `#valami`) – a `#f<kulcs>` és `#s<n>` azonosítókat a motor futáskor hozza létre, ezeket érvényesnek veszi, ha van ilyen kulcsú feladat, ill. elég `<h2>`.

**Tájékoztat:** minden sorban ott a szószám: `(3547 szó, a gyakorló feladatok nélkül 2451)` – a képletek, ábrafeliratok és a core.js által generált szövegek nélkül.

Az ellenőrzés előtt a check.mjs minden `<details>`-t kinyit, így a megoldásokban lévő ábrákat és képleteket is vizsgálja.

### Csúszkás ábrák állásai
A feliratvizsgálatok (kilógás, átfedés, áthúzó vonal) **minden vizsgált csúszkaállásban** lefutnak, `--figs` nélkül is. Az állások: alapállás, minden csúszka minimumon (`min`), maximumon (`max`), majd paraméterenként végigjárva (a többi alapállásban): ha a paraméternek legfeljebb 8 lépése van (`step`, `min`, `max` alapján), minden értéke, különben a 25/50/75 %-os pont. Ábránként legfeljebb 20 állás (ha több lenne, kiírja). Az animált paraméterekre is vonatkozik; ezeknél még egy, a tartománnyal nem összemérhető pontot (38,2 %) is vizsgál, mert egész periódusú animációnál a 25/50/75 % gyakran ugyanabba a fázisba esik. Ami csak ebben a köztes állásban hibás (pl. kilógó felirat), az figyelmeztetésként jelenik meg („csak az animáció köztes állásában”) – de javítsd. Az üzenet megnevezi az állást: `f-lejto [alpha=30]: …`, `f-x [min; max]: …`, `[minden állásban]`; egyparaméteres ábránál a min/max állás neve is `k=érték`.

A választó (`choices`) paraméter is paraméter: minden állását bejárja. A csak `buttons`-szal állított állapotot nem (lásd „Interaktív ábra”).

Saját állásokat is kérhetsz: a `Fig.make` célelemére (vagy az őt tartalmazó `figure.fig`-re) tegyél `data-states` attribútumot JSON-tömbbel; a meg nem adott paraméterek alapállásban maradnak. Ha egy elem egy már vizsgált állással (alap, min, max) egyezik, külön `sN` kép nem készül (a `--figs` megjegyzésben jelzi):
```html
<figure class="fig" id="f-lejto" data-states='[{"alpha":5},{"alpha":60,"m":3}]'>…</figure>
```
Közös állapotú ábráknál (`share`) a csúszka nélküli társábrát a csúszkás ábra állásaiban is vizsgálja: `f-b (f-a csúszkáival) [q=10]: …`, és a `--figs` ezekben az állásokban képet is készít róla (`fig-NN-f-b.desktop.q=10.png`).

### Képek
A képek a `tmp/shots/<id>/` mappába kerülnek; **a mappát minden futás elején kiüríti**, így nem maradnak régi, átszámozott képek. Ha ugyanazt a leckét egyszerre többen vizsgálják (pl. a lektorok párhuzamosan), adj saját mappát: `--out tmp/shots-<szerep>` → a képek a `tmp/shots-<szerep>/<id>/` alá kerülnek, és a másik futás nem törli őket. A teljes oldalas képek (`--shot`) legfeljebb 160 000 px magasságig készülnek (ha az oldal hosszabb, megjegyzés jelzi). `--figs` fájlnevei: `fig-NN-<ábra-id>.{desktop,mobile}.png` (alapállás), `….min.png`, `….max.png`, `….<param>=<érték>.png` (végigjárás), `….sN.png` (a `data-states` N-edik eleme), `….desktop.dark.png` (sötét téma). Az ábraképek az ábra fölött és alatt 16 px-t is mutatnak, így a megengedett (legfeljebb 14 px-es) függőleges feliratkilógás is látszik rajtuk. Minden kép előtt megvárja, hogy a nézetbe görgetett ábra kirajzolódjon (vászon és az aláírás KaTeX-e); ha ez nem sikerül, a kimenetben „a kép készítésekor az ábra még nem volt kész” megjegyzés áll – ilyenkor futtasd újra. A képeket nézd meg (Read eszközzel): olvashatók-e a feliratok, nem lógnak-e ki elemek, fizikailag helyes-e (erők iránya, hossza, grafikon értékei egyeznek-e a szöveggel) – a szélső csúszkaállásokban és sötét témában is. A teljes oldalas képekkel (`--shot`) a tördelést, a dobozokat és a mobilnézetet ellenőrizd.

### Ideiglenes fájlok
Saját ideiglenes fájlokat (segédszkriptek, tesztoldalak) csak a `tmp/<lecke-id>/` mappába tegyél, és a végén töröld őket; a leckefájlon kívül mást ne módosíts. A `leckek/L*/` mappán kívüli fájlokra (pl. `tmp/<lecke-id>/proba.html`) az ellenőrző nem alkalmazza a leckeszabályokat (data-lesson = fájlnév, feladat/megoldás, lesson-head, tantervi id), a képeik a `tmp/shots/<fájlnév>/` mappába kerülnek (ha a fájlnév egy létező lecke id-je, akkor `tmp/shots/<fájlnév>.copy/`). A `../../assets/…` útvonalak csak két mappamélységben működnek (`tmp/<mappa>/x.html`). A csúszkaállások vizsgálata miatt másolatra ritkán van szükség.

## Függelék: a motor (core.js) más modulok számára

Leckeíráshoz nem kell; a keret fejlesztőinek és a `sync.js`-nek szól.
- **Tárolás** (`localStorage`, JSON értékek): `fizika.done` – a megtanult leckék teljes azonosítóinak tömbje; `fizika.solved` – `{teljes leckeazonosító: [megoldott feladatok data-key értékei, növekvő sorrendben]}`; `fizika.theme` – `"light"`/`"dark"` (ha nincs, a rendszer beállítása); `fizika.filter` – a nyitóoldal keresése, témakörszűrője és csoportosítása (`{topics, q, group: "order"|"topic"}`).
- **Esemény:** a `document`-en `fizika:progress` (CustomEvent) jön, ha egy feladat megoldottá válik, vagy a „Megtanultam” gombot átkapcsolják.
- **`window.Fizika`:** `{C, byId, store, ROOT, hrefOf, esc, topicOf, pageLink, getDone, getSolved, addSolved, DONE_KEY, SOLVED_KEY, SOLVE_RULE}`. `getSolved()` → `{id: Set<int>}`; `addSolved(id, key)` újraolvassa a tárolt értéket, hozzáadja a kulcsot, rendezve visszaírja; `false`-t ad, ha a böngésző nem engedte menteni (betelt vagy tiltott tárhely – ekkor a „✓ megoldva” mellett figyelmeztetés jelenik meg). `store.set` is `true`/`false`-t ad. `pageLink(lecke, osztály, belső HTML)` kész leckére `<a>`-t, készülőre `<span class="planned">`-t ad.
- **Haladás átvitele:** a fejléc telefon–laptop gombja és a nyitóoldal linkje igény szerint tölti be az `assets/js/sync.js`-t (`FizikaSync.setup({root, lessons, store:{doneKey, solvedKey}, isLesson})`); a `#haladas=…` hashre az importálás indul.
- **Nyomtatás:** nyomtatáskor minden tipp és megoldás kinyílik (utána visszacsukódik); a kezelőelemek (oldalsáv, tartalomjegyzék, gombok, csúszkák) nem nyomtatódnak.

## 6. Tartalmi minőség

- Fizikailag pontos legyen. Minden számpéldát számold végig; az ellenőrző (`.check`) válasza egyezzen a megoldásban levezetett értékkel.
- Kerüld a fogalmi pongyolaságot (pl. tömeg ≠ súly; hő ≠ hőmérséklet; sebesség ≠ gyorsulás), és a gyakori tévképzeteket külön `box warn`-ban kezeld.
- Magyar szaknyelv, helyesírás (pl. „Newton II. törvénye”, „munkatétel”, „Kirchhoff-törvények”, „egyenes vonalú egyenletes mozgás”).
- Versenyszinten (L4–L5) a feladatok legyenek OKTV/Eötvös/IPhO stílusúak, de saját megfogalmazásúak (ne másolj be szó szerint ismert feladatokat).

### Helyi versenyforrások (`sources/`)

A `/media/3TB/Zeno/Fizika/sources/` mappában letöltött versenyanyag van, feladatonkénti indexszel: KöMaL P/M/G (1994–2026), Eötvös-verseny (1949–2026), OKTV (2004/05–2025/26), IPhO, APhO, EuPhO, és a 333 furfangos feladat. Leírás: `sources/README.md`. Valódi versenyfeladatot innen érdemes választani. Keresés:

```
python3 -I /media/3TB/Zeno/Fizika/sources/search.py lejtő henger --topic mech --src komal --solution -c
python3 -I /media/3TB/Zeno/Fizika/sources/search.py --id "Eötvös 2015/2"
```

(Szűrők: `--src komal,eotvos,oktv,ipho,apho,eupho,333`, `--topic mech|hotan|elek|rezg|opt|modern|csill|meres`, `--year 2010-2020`, `--solution`, KöMaL-nál `--type P|M|G` és `--difficulty nehéz`. Ékezet nélkül is talál.)

- **Ellenőrzött forrás:** ha a feladat megvan a `sources/`-ben, és a kiírt PDF-oldalon tényleg ott van ugyanazokkal az adatokkal és kérdéssel, a `data-tag` ellenőrzöttnek számít, webes keresés nem kell hozzá. A `data-tag`-be az index pontos azonosítója kerül, pl. `KöMaL P. 5123`, `KöMaL G. 700`, `Eötvös 2015/2`, `OKTV 2015/16 II. kat. 2. ford. 3.`, `OKTV 2015/16 II. kat. döntő M.` (döntős mérés), `IPhO 2012 T1`, `IPhO 2012 E1` (kísérleti), `EuPhO 2022 T1`, `APhO 2013 T1`. Az ismeretlen sorszámú Eötvös-feladatnál (`Eötvös 1976/?`) csak az évet írd: `Eötvös 1976`. Ami nincs a `sources/`-ben (pl. Mikola, Ortvay), arra a webes ellenőrzés kell, különben `klasszikus`.
- **2020-ban nem volt IPhO:** az index `IPhO 2020 T…` feladatai valójában az IdPhO 2020 (International distributed Physics Olympiad) feladatai (a metaadat-sor ki is írja: „IdPhO theory”). Ezeknél a `data-tag` `IdPhO 2020 T1` legyen, ne `IPhO 2020 T1`.
- **Számot, adatot a PDF-ből vegyél**, ne a szövegkivonatból: a régi szkennek OCR-szövege és a kéthasábos cikkek kivonata hibás lehet.
- **Saját szavainkkal:** a feladat szövegét és a megoldást mindig magunk fogalmazzuk meg (a `sources/` anyaga jogvédett). A fizikai helyzet, az adatok és a kérdés egyezzen a forrással; ha érdemben módosítod őket, a címke „… nyomán” legyen (pl. `data-tag="KöMaL P. 5123 nyomán"`).
- **Csak helyi:** a `sources/` gitignore-olt. Lecke nem linkelhet helyi fájlra (`sources/…`, `file://`), és képet sem vehet át onnan. Linket csak a nyilvános oldalra tehetsz, ha akarsz (a `search.py` „URL” sora, pl. a komal.hu feladatoldala).
