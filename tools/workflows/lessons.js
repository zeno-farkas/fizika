export const meta = {
  name: 'fizika-lessons',
  description: 'Write physics lessons (HTML) from the curriculum, review each with 3 independent lenses, then fix',
  phases: [
    { title: 'Write', detail: 'one writer agent per lesson' },
    { title: 'Review', detail: 'physics / prerequisites / visual reviewers' },
    { title: 'Fix', detail: 'apply review findings, re-check' },
  ],
}
const ROOT = '/media/3TB/Zeno/Fizika'
// a level hiányában az id elejéből (L3-… → L3); a fájlút ebből készül
const withLevel = L => ({ ...L, level: L.level || String(L.id).slice(0, 2) })
const lessons = (args.lessons || []).map(withLevel)
const fixOnly = (args.fixOnly || []).map(withLevel)
const extra = args.extraGuidance || ''
// a lecke szintje számként (L3 → 3); a forrásszabály L3-tól él
const lvl = L => +(String(L.level || L.id).match(/^L(\d)/) || [0, 0])[1]
// Hullámok: a w. hullám írói csak akkor indulnak, ha a (w-1). hullám összes írója végzett
// (így a tételen belüli előfeltétel-leckék fájljai már léteznek, a jelölések összehangolhatók).
const waves = [...new Set(lessons.map(L => L.wave || 0))].sort((a, b) => a - b)
const waveDone = {}, waveLeft = {}
for (const w of waves) {
  let res; waveDone[w] = new Promise(r => { res = r }); waveDone[w].resolve = res
  waveLeft[w] = lessons.filter(L => (L.wave || 0) === w).length
}
const prevWave = w => { const i = waves.indexOf(w); return i > 0 ? waveDone[waves[i - 1]] : Promise.resolve() }
const writerFinished = w => { if (--waveLeft[w] === 0) waveDone[w].resolve() }
if (waves.length > 1) log(`Hullámok: ${waves.map(w => w + ': ' + lessons.filter(L => (L.wave || 0) === w).length + ' lecke').join(', ')}`)

// A keretrendszerben már javított / elérhető dolgok (az L1–L2 futások jelentéseiből, a jelenlegi
// core.js, fig.js, check.mjs és AUTHORING.md alapján). Minden tétel lezárásakor bővítendő (PRODUCTION.md 4.2).
const ALREADY_FIXED = `A KERETRENDSZERBEN MÁR JAVÍTVA / ELÉRHETŐ – használd, ne kerüld meg saját segédfüggvénnyel, és ne jelentsd újra:
- check.mjs: a data-key-t ellenőrzi (dataKey ✗: hiányzó, ismétlődő, 1–64-en kívüli); a .check data-answer / data-tol formátumát (checkAnswer ✗), a feladaton kívüli .check / ul.mc-t (outsideExercise ✗), az ul.mc szerkezetét (mcSpec ✗) és a belső horgonyokat (brokenAnchor ✗; a #f<kulcs> és #s<n> futáskor jön létre, érvényes).
- Link még nem kész leckére: plannedLink figyelmeztetés; a core.js futáskor nem kattintható „készül” felirattá alakítja, és amint a cél ready, magától újra link. Ez a várt működés, nem hiba: linkeld nyugodtan, a mondat sima szövegként is legyen érthető.
- Csúszkás ábrák: a check minden állásban vizsgál (alap, min, max, paraméterenkénti végigjárás; ≤ 8 lépésnél minden érték), saját állás a data-states attribútummal kérhető – ideiglenes másolat átírt alapértékkel nem kell. Minden <details> kinyitva vizsgál; a tmp/shots/<id>/ mappát minden futás elején kiüríti; a --figs sötét témájú képet is készít.
- check: feliratkilógás, -átfedés és labelOnLine (vonal a feliraton; a csoport-átlátszóságot is számolja) minden állásban; a széles táblázatot sorszámmal és első sorával, a mobilon túlcsorduló elemet a képlet TeX-szövegével nevezi meg; szószám prózában (képletek, ábrák nélkül); lecke-id vagy egyedi id-előtag is jó argumentumnak (a prior.mjs-nek is); a tmp/ alatti tesztoldalra nem alkalmaz leckeszabályt, és a képei külön mappába kerülnek; az utolsó kimeneti sor a valódi kilépési kód.
- A képlet melletti rag, írásjel és nyitó zárójel / idézőjel ragasztása, és a rövid (≤ 180 px) szövegközi képlet egyben tartása automatikus (táblázaton kívül): ne írj nowrap/nobr spant. Ha mégis elszakad, az orphanGlyph jelzi (általában szóköz van a $ és a rag között).
- .check data-label / data-unit: KaTeX matek mód a közös makrókkal (\\unit, \\liter, \\dd …); az „a) ” / „a)\\ ” előtagot a core.js álló betűvel, szóközzel szedi; szöveg \\text{…}-be.
- Feleletválasztós (ul.mc) és szöveges (data-type="text") ellenőrzés, „✓ megoldva” állapot, box caution („Vigyázat!”), box method / proof, details.more, automatikus Összefoglalás-doboz, blurb-bevezető, lista a megoldásban (behúzás rendben) – lásd AUTHORING.
- fig.js (az AUTHORING ábra-API táblázatában): balance, cube3d, cylinder, magnet, compass, solenoid, galvanometer, meter({needle}), earth, fuse({blown}), litDisk, charge (átlátszatlan korong), zárt kapcsoló vastag karral, wave({arrow}) a hullám tényleges végén, lens({shape:true}) körívekből és lens({y0}), pulley({wrap, rope}), clip / group({clip}), fill:'hatch', 'ink' / 'paper' színek, circle({px}), ellipse({a0, a1}), arc({ry}), point({opacity}), ray({opacity}), text({rotate, bg}), dim({bg, at:'end'}) és rövid méret kifelé álló nyilakkal, axes({xscale, yscale, zeroTick, xtickLabels:'bottom', xlabelAt:'end', ylabelAt:'end'}) – a lépésközös beosztás 0-tól számol, Fig.hu / Fig.huText (valódi mínusz, tizedesvessző), buttons, Fig.tone, share (közös csúszkák), format(v, p).
- Rögzített jelölések (AUTHORING): hőmérséklet mindig T (mondd ki: °C vagy K), súly G, nehézségi erő F_g = m·g, lendület I = mv (L4-től p is), liter \\liter, fűtőérték szóval; belső energia mindig E_b, potenciális energia L3-ig E_p (L4-től U is, az áttérést kimondva), felezési idő T_{1/2} (nem t_{1/2}), áramlás q_V / q_m, tömegközéppont „tkp” index, ütközési szám k, vonatkoztatási rendszer S / S′, a retina „ideghártya” (nem „recehártya”) – a teljes lista az AUTHORING „Rögzített jelölési döntések” részében. A horgony (anchor / labelAt / at) azt adja meg, a pont melyik OLDALÁRA kerül a felirat. Celsius-fok: 20\\,{}^\\circ\\mathrm{C} (a {} nélküli \\,^\\circ KaTeX-hiba).
- Mobilon az ábrafeliratok legalább 12 px-esek; a teljes oldalas mobilkép 1×-es, az ábránkénti 2×-es, ezért látszanak kisebbnek – nem hiba.
- check.mjs --figs: az alapállású desktop-ábrakép már nem üres / félig rajzolt (a kép előtt megvárja a kirajzolást; ha mégsem sikerül, megjegyzést ír ki); a csúszka nélküli share-társábráról minden állásban kép készül; a csak nem alapállásban fellépő ábrafelirat-KaTeX-hiba hiba (✗); a labelOnLine a vágott (clip) vonalnak csak a látható részét nézi.
- fig.js: text({bg: true}) háttere az ábra mögötti felület színe (sötét módban sincs sötétebb folt); bg: true az arrow / vector / line / point / angle / charge / plot / áramköri elem feliratán is, axes({labelBg, tickBg}); text({opacity}); axes({xtickLabels: 'above', ytickLabels: 'right', xtickLabelSkip: [..], ytickLabelSkip: [..], xtickFormat: 'pi'}) és Fig.piTex; arrow({head: 'fit'}) (rövid nyílon kisebb fej – alapból a rövid nyíl csak „fej”, irányjelzőnek); incline({flip: true}) a visszaadott b / top / dir / normal / at(s)-sel együtt tükröz; angle({reflex: true}) a pontok sorrendjétől független; charge(p, '0') semleges korong jel nélkül; fieldLine({dir: -1}) nyílhegye a tér irányába mutat; f.view3({yaw, pitch}) térbeli rajz (P, axes, arc, circle, solid takart élekkel, line/arrow/text térbeli pontokkal) és Fig.V3 – saját 3D-segédfüggvény helyett ezt használd; Fig.make({alt: '…'}) az ábra akadálymentes leírása (minden új ábrához írj; a check defaultAria-t számol).
- core.js / style.css: a share-társábra is megkapja a csúszkás ábrák keretét; \\abs{x} = \\lvert x\\rvert (egyforma magas szárak; törthöz írd ki: \\left|…\\right|); a <details>-ben közvetlenül álló $$…$$ fölött és alatt nincs üres sor (a <p>-be tett kiemelt képlet ott kb. 290 px széles helyet kap).
- Számformátum (AUTHORING „Feliratok”): Fig.hu(x, d, {group: true}) / Fig.huText(…, {group: true}) ezres tagolás (ötjegyűtől); Fig.sci(x, n) normálalak n értékes jeggyel, Fig.sig(x, n) értékes jegyek (10⁻³ … 10⁵ között helyiértékes, különben normálalak), mindkettő {text: true}-val a csúszka-kijelzőbe – saját sci / sigFmt / regex helyett ezeket használd.
- Csúszkák (AUTHORING „Interaktív ábra”): választó paraméter params: {n: {choices: ['a', 'b'], value: 0}} – gombsor, az érték az index, a check minden állását bejárja (data-states is megadhatja); kétállású kapcsolóhoz, nézetváltáshoz ezt használd, NE buttons-t (a csak gombbal állított saját kulcsot a check nem tudja bejárni). tex: true → TeX-kijelző (a format TeX-et ad). A °, %, ′, ″ egység szóköz nélkül áll (60°) – nem kell format hozzá. A value-t a fig.js a csúszka rácsára (min + k·step) igazítja, a check paramOffStep figyelmeztetést ad – a share-ábrák nem csúsznak szét.
- fig.js új elemek (AUTHORING ábra-API táblázat): isource(p, q) ideális áramgenerátor; diode(p, q, {led, photo}) dióda / LED / fotodióda; fieldMark / fieldGrid({opacity, width}); wave({end: 'crest'}) – nyíllal (foton) hegyen végződik, nincs „kampó”; arrowOn(pts, at) nyílhegy pontsor mentén a helyi irányban (körfolyamat, pálya; saját midArrow helyett), a plot visszaadja a rajzolt pontsort; analízis és differenciálegyenletek: tangent, secant, area (terület görbe alatt / két görbe között, visszaadja az integrált), riemann, slopeField (iránymező), trajectory (fázistrajektória RK4-gyel, egyenlő időközű pontokkal), contour (szintvonalak, ekvipotenciális vonalak); numerikus: Fig.ode (RK4 / Euler, rendszerre is), Fig.roots (fordulópontok, metszéspontok), Fig.integrate, Fig.rng(seed) (ismételhető véletlen – Math.random helyett), Fig.wlColor(nm) (a hullámhossz színe). Példák: figtest.html 23–28. ábra.
- check.mjs: a jsBackslash az egyetlen backslash-sel írt TeX-közöket és -jeleket is jelzi (\\; \\, \\! \\: \\{ \\% …: a JS a backslash-t elhagyja); --out <mappa>: a képek a <mappa>/<id>/ alá – ha ugyanazt a leckét párhuzamosan más is ellenőrzi (lektorok), használd, hogy ne töröljétek egymás képeit; a --shot 160 000 px magasságig készít képet; ha egy data-states elem egy már vizsgált állással (alap/min/max) egyezik, megjegyzés jelzi (külön sN kép ezért nem készül, nem a 20-as korlát miatt).
- style.css: a vászon alatt 12 px hely van az aláírásig, és a csúszkás ábra kártyája fent és lent 12 px-lel nagyobb a vászonnál – a legfeljebb 14 px-es függőleges kilógás (pl. xtickLabels: 'bottom' tengelyszámai) így a kártyán belül marad és nem hiba; ennél több labelOut (függőlegesen) hiba.
- axes({xscale, yscale}): az adatérték az ábra-koordináta szorzata – az ábra 0 pontja az adat 0-ja, nem az origin (AUTHORING „Adategységek”); ha az origónál 0-t akarsz, tedd az origót a [0, 0] pontba.
- fig.js (az L4 1. tétele után, AUTHORING ábra-API + „Koordinátatengelyek”, példák: figtest 29–33. ábra; az AUTHORING „Melyik elem mire” listája megmondja, melyik ábratípushoz mi kell): axes({xlog, ylog}) logaritmikus tengely (dekádjelek 10^{k}, közöttük 2…9-es kis jelek / grid-segédvonalak, a tickFormat az adatértéket kapja, az origó az első egész dekád) – saját logAxes helyett; a tickFormat xscale mellett is az adatértéket kapja (ne szorozd újra); eltolt tengelyhez (pl. 5-től) az adatkoordináta + height + zeroTick kell, nem yscale; nem nulla origónál nincs hamis „0” (xtickLabels: 'bottom'-nál az origóbeli jel a valódi értékét kapja, originLabel: false nem kell); xlabelAt / ylabelAt: 'end' és xtickLabels: 'bottom' xrange / yrange nélkül sem lóg ki; zeroTick (és log) mellett a másik tengely origó előtti margó-csonkja nem húzza át az origóbeli számot; a rácsvonal világos témában is látszik (képpontra igazítva). Új elemek: chain (vektor- / fazorlánc eredővel), conic (kúpszelet a fókuszból: Kepler-, Hohmann-pálya), load (megoszló terhelés: víznyomás gáton), conductor (merőleges vezető ponttal / kereszttel – saját wire() helyett), fieldLine({loop, both}) zárt indukcióvonal, vectorField({x, y}) tartomány, riemann / area({negFill}) előjeles terület, pin({side: 'below' | 'left' | 'right'}), választó choices + tex: true → TeX-gombfeliratok.
- style.css: <pre><code>…</code></pre> kódblokk (közös háttér, mobilon görgethető – saját inline style nem kell). AUTHORING: a prím / index közvetlenül TeX-köz után KaTeX-hiba (\\vec r\\,'(t) → \\vec r'(t) vagy \\vec r\\,{}'(t)).
- check.mjs: labelTouch figyelmeztetés – két ábrafelirat kissé egymásba lóg vagy összeér (a nagy átfedés továbbra is labelOverlap hiba); a --figs ábraképek egész képpontra vágva készülnek (a vízszintes vékony vonalak nem kenődnek el a képen). A dim({bg: true}) felirata háttért kap, ezért a labelOnLine nem nézi (külön text() nem kell hozzá).

ISMERT, MÉG NYITOTT hiányok – a megkerülés megengedett, újra jelenteni nem kell:
- check.mjs: a bg:true feliratot a labelOnLine nem nézi (ha a háttér fontos vonalat takar, a képen kell észrevenni). Ezért nézd meg a képeket.
- ul.mc data-why: sima szöveg + TeX, HTML (link) nem lehet benne – a linket tedd a megoldásba.
- check.mjs: a vízszintes kilógás 3 px-ig nem hiba (a KaTeX-doboz széle gyakran ennyivel túlnyúlik a látható betűn). Ha a képen mégis levágódik az utolsó betű, adj több margót (x tartomány) vagy tedd odébb a feliratot.`

const COMMON = `Projekt: ${ROOT} – magyar nyelvű fizika tananyag (statikus HTML+JS, KaTeX, saját SVG ábrakönyvtár), 5 szint (L1 kezdő … L5 diákolimpia).
Kötelező olvasmány: ${ROOT}/docs/AUTHORING.md (formátum, elemek, feladatok és data-key, ábra-API, jelölések, minőségi elvárások, ellenőrzés). Ábra-példák: ${ROOT}/lessons/_dev/figtest.html. Az ábrakönyvtár forrása: ${ROOT}/assets/js/fig.js. Már kész leckék mintának: ${ROOT}/lessons/L*/ (pl. L1-mech-02-egyenletes-mozgas.html, L2-mech-04-hajitasok.html).
A tanterv: ${ROOT}/data/curriculum.json. A "mit tud a tanuló e lecke előtt" kimutatás: \`node ${ROOT}/tools/prior.mjs <lecke-id> [--full]\` (az előfeltétel-lánc tranzitív lezártja, a --full kapcsolóval minden korábbi lecke fogalmaival, és a később jövő, előre nem vehető leckék).
Ellenőrzés: \`node ${ROOT}/tools/check.mjs --figs --shot <fájl>\` → hibalista + képek a ${ROOT}/tmp/shots/<lecke-id>/ mappába (ábránként desktop/mobil, csúszkás ábráknál minden vizsgált csúszkaállásban, plusz sötét téma; teljes oldal szeletekben). A képeket a Read eszközzel nézd meg. Kilépési kód: 0 = nincs hiba, 1 = hiba van, 2 = az ellenőrző nem futott le (csővezetékben a $? nem a check kódja – az utolsó kimeneti sort nézd). A check a feliratütközést, a kilógást és a feliratokon áthaladó vonalakat (labelOnLine) minden csúszkaállásban vizsgálja, és kiírja a szószámot is. Statikusan is ellenőriz: hibaként (✗) dataKey, checkAnswer, outsideExercise, mcSpec, brokenAnchor; figyelmeztetésként (~) plannedLink (link még nem kész leckére – várt, lásd lent), fewExercises, texBackslash, jsBackslash, orphanGlyph (képlet melletti rag/írásjel másik sorba tört), labelOnLine, wideTable, brokenInline. A hibákat (✗) mindig javítsd; a figyelmeztetéseket (~) is javítsd, ha valódi problémát jeleznek (pl. vonal megy át egy feliraton → mozgasd a feliratot vagy adj neki bg:true-t). Az fig.js-ben sok kész elem van – nézd meg az AUTHORING.md ábra-API táblázatát, mielőtt saját segédfüggvényt írsz.
NE futtasd a tools/build.mjs-t, és ne módosíts más fájlt, mint ami a feladatod (párhuzamosan más ügynökök más leckéken dolgoznak). Saját ideiglenes fájlok csak a ${ROOT}/tmp/<lecke-id>/ mappába. A keretrendszer (assets/, tools/, docs/) és a data/ fájljait NE módosítsd; ha hibát vagy hiányt találsz bennük, írd meg a válaszodban (író és javító: frameworkNotes = keretrendszer, curriculumNotes = tanterv; lektor: a lecke észrevételei között, a javasolt teendővel).
KULCSELV: a lecke csak olyan fizikai és matematikai ismeretre építhet, amely a tantervben korábbi leckében szerepel vagy ebben a leckében be van vezetve és el van magyarázva.

${ALREADY_FIXED}
${extra}`

const DATAKEY = `DATA-KEY: minden .exercise-nek kötelező data-key (egész 1–64, leckén belül egyedi; AUTHORING 4. „Feladatok”). Új leckében dokumentumsorrendben 1, 2, 3, … Meglévő leckében SOHA ne számozd át: új feladat = a lecke eddigi legnagyobb kulcsa + 1 (akkor is, ha középre kerül), törölt feladat kulcsát nem használjuk újra, átrendezéskor a kulcs a feladattal együtt mozog (a tanulók mentett haladása ehhez kötődik).`
const SOURCES = `FORRÁSOK (L3-tól): valódi versenyfeladatot (OKTV, Eötvös, Mikola, KöMaL, Ortvay, IPhO, EuPhO, APhO …) csak ellenőrzött forrással használj: a data-tag-be a pontos forrás kerül (pl. data-tag="OKTV 2015/16 II. kat. 3.", "Eötvös 1998/2", "IPhO 2012 T1", "KöMaL P. 5123"), és WebSearch/WebFetch-csel ellenőrizd (ha ezeket csak név szerint látod, előbb töltsd be őket a ToolSearch-csel: "select:WebSearch,WebFetch"), hogy a feladat valóban ott szerepel, és a fizikai tartalma (adatok, kérdés) egyezik. Ha nem tudod ellenőrizni (vagy nincs webes eszközöd), data-tag="klasszikus" – kitalált vagy emlékezetből vett, nem ellenőrzött forrás TILOS. Saját feladatnál ne adj forrást sugalló címkét. A feladat szövegét és a megoldást mindig saját szavaiddal írd (ne másold be szó szerint). HELYI FORRÁSOK: a /media/3TB/Zeno/Fizika/sources/ mappában letöltött versenyanyag van feladatonkénti indexszel (KöMaL P/M/G 1994–2026, Eötvös 1949–2026, OKTV 2004/05–2025/26, IPhO, APhO, EuPhO, 333 furfangos feladat; leírás: sources/README.md). Valódi versenyfeladatot elsősorban innen válassz. Keresés: python3 -I /media/3TB/Zeno/Fizika/sources/search.py kulcsszó [kulcsszó …] [--src komal,eotvos,oktv,ipho,apho,eupho,333] [--topic mech|hotan|elek|rezg|opt|modern|csill|meres] [--year 2010-2020] [--solution] [-c]. Egy azonosító keresése: search.py --id "Eötvös 2015/2". Ékezet nélkül is talál. Ha a feladat itt megvan, és a kiírt PDF-oldalon ugyanazokkal az adatokkal és kérdéssel szerepel, a forrás ellenőrzött, WebSearch nem kell hozzá. A data-tag-be az index pontos azonosítója kerül (pl. "KöMaL P. 5123", "KöMaL G. 700", "GHV 333/57.", "Eötvös 2015/2", "OKTV 2015/16 II. kat. 2. ford. 3.", "IPhO 2012 T1", "EuPhO 2022 T1"); ismeretlen sorszámú Eötvös-feladatnál csak az év kerül bele ("Eötvös 1976"). Számot és adatot mindig a PDF-ből vegyél, ne az OCR- vagy szövegkivonatból. A sources/ csak helyi, gitignore-olt, jogvédett anyag: a leckében ne linkelj helyi fájlra (sources/…, file://), és ne vegyél át onnan képet. Linket legfeljebb a nyilvános oldalra tegyél (a search.py URL sora, pl. a komal.hu feladatoldala). Ha a forráshoz képest érdemben módosítod a feladatot, a címke "… nyomán" legyen (pl. "KöMaL P. 5123 nyomán"). Ami nincs a sources/-ben (pl. Mikola, Ortvay), arra a fenti webes ellenőrzés kell, különben data-tag="klasszikus".`
const REPORT = `A VÁLASZBAN: exercises = a végső fájl .exercise elemeinek száma, figures = a figure.fig elemek száma (számold meg a fájlban, pl. grep -c); frameworkNotes = csak ÚJ keretrendszer-hiba vagy -hiány (ami a fenti „már javítva” és „ismert” listában nincs; üres, ha nincs); curriculumNotes = tantervi észrevétel: hiányzó előfeltétel-él („<lecke> → <előfeltétel>: miért”), máshol vagy túl későn tanított fogalom, jelölési ütközés más leckével vagy a curriculum.json-nal (üres, ha nincs); unresolved = amit nem végeztél el, tételenként „SKIPPED: <hol> – <ok>” alakban (üres tömb, ha minden kész).`

const ISSUES = { type: 'object', properties: {
  issues: { type: 'array', items: { type: 'object', properties: {
    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
    where: { type: 'string', description: 'section / example / exercise number / figure id' },
    problem: { type: 'string' }, fix: { type: 'string', description: 'concrete correction' } },
    required: ['severity', 'where', 'problem', 'fix'] } },
  verdict: { type: 'string', enum: ['pass', 'minor', 'major'], description: 'pass = publishable as is (at most low issues); minor = medium issues but no high; major = at least one high issue' },
  note: { type: 'string', description: 'short overall assessment (max 3 sentences)' } },
  required: ['issues', 'verdict', 'note'] }
const DONE = { type: 'object', properties: {
  summary: { type: 'string', description: 'max 6 sentences: structure, what was written / fixed' },
  checkPassed: { type: 'boolean', description: 'did the final check.mjs run report ✓ (exit code 0) for this file' },
  exercises: { type: 'integer', description: 'number of .exercise elements in the final file' },
  figures: { type: 'integer', description: 'number of figure.fig elements in the final file' },
  frameworkNotes: { type: 'string', description: 'NEW bugs/missing features in assets/, tools/, docs/ not already listed as fixed or known (empty if none)' },
  curriculumNotes: { type: 'string', description: 'missing prereq edges, concepts taught elsewhere or too late, notation clashes with other lessons or curriculum.json (empty if none)' },
  unresolved: { type: 'array', items: { type: 'string' }, description: 'items not done, each starting with "SKIPPED: <where> – <reason>" (empty array if none)' } },
  required: ['summary', 'checkPassed', 'exercises', 'figures', 'frameworkNotes', 'curriculumNotes', 'unresolved'] }

const LENSES = [
  { key: 'physics', text: L => `Nézőpontod: FIZIKAI ÉS MATEMATIKAI HELYESSÉG. Olvasd végig a leckét mondatról mondatra. Minden definíció, törvény, levezetés, előjel, mértékegység, közelítés helyes-e? Minden kidolgozott példát és minden feladatmegoldást SZÁMOLJ ÚJRA (python3), és ellenőrizd, hogy a .check elemek data-answer értéke egyezik-e a megoldásban kapott eredménnyel (és a data-unit egységében értendő-e; data-type="text" esetén minden természetes helyes alak szerepel-e a |-lal elválasztott listában), illetve hogy az ul.mc data-correct válasza valóban az egyetlen helyes. Az ábrák kódjában is ellenőrizd a fizikai értékeket. Keress fogalmi pontatlanságot, tévképzetet erősítő megfogalmazást, hiányzó feltételt. Csak valódi hibát jelezz. Ha a check.mjs-t futtatod, a képeknek adj saját mappát: --out tmp/shots-physics (a párhuzamos lektorok ne töröljék egymás képeit).` + (lvl(L) >= 3 ? `
FORRÁSOK: minden forrásmegjelölés (data-tag, pl. „OKTV 2015/16 II. kat. 3.”) hiteles-e, és a feladatszöveg hű-e a forráshoz (adatok, kérdés; a megfogalmazás saját legyen)? Ellenőrizd WebSearch/WebFetch-csel (ha csak név szerint látod őket, előbb ToolSearch: "select:WebSearch,WebFetch"). A helyi gyűjteményben is ellenőrizhetsz: python3 -I /media/3TB/Zeno/Fizika/sources/search.py --id "<azonosító>" (a kiírt PDF-oldalon nézd meg az adatokat és a kérdést). Ami ott megvan és egyezik, az ellenőrzött forrás. Ha a lecke helyi fájlra (sources/…, file://) linkel, vagy onnan átvett képet tartalmaz, az high. Nem létező, nem ellenőrizhető vagy rossz forrás → high (javítás: a pontos forrás, vagy data-tag="klasszikus"); szó szerint átvett feladatszöveg vagy megoldás → medium.` : '') },
  { key: 'prereq', text: L => `Nézőpontod: ELŐFELTÉTELEK ÉS DIDAKTIKA. Futtasd: node ${ROOT}/tools/prior.mjs ${L.id} --full. Ellenőrizd: (1) használ-e a lecke olyan fizikai fogalmat, képletet, jelölést vagy MATEMATIKAI eszközt, amit nem ez a lecke tanít meg, és nincs az előfeltétel-lánc (tranzitív lezárt) leckéiben – súlyosság: ha a tanterv SEMMILYEN korábbi leckéje sem tanítja (vagy csak későbbi lecke) → high; ha egy korábbi, de az előfeltétel-láncon kívüli lecke tanítja (prior.mjs: „Minden további korábbi lecke”) → medium, javítás: rövid helyi magyarázat + link, vagy javasolt új előfeltétel-él (a fix mezőben: „curriculumNotes: ${L.id} → <előfeltétel-id>”); (2) a tantervi concepts mind be vannak-e vezetve, és az outline pontjai le vannak-e fedve; (3) a nyelvezet, a lépésköz és a példák illenek-e a szint célcsoportjához; (4) van-e elég kidolgozott példa, összefoglalás és gyakorló feladat jó nehézségi eloszlással, mindegyik teljes megoldással; a kvalitatív feladatok kapnak-e ellenőrzést (ul.mc vagy data-type="text"), ahol természetes; (5) magyar helyesírás és szaknyelv; (6) korábbi ismeretnél van-e link a megfelelő leckére (a még nem kész leckére mutató link is helyes, a plannedLink figyelmeztetés várt).` },
  { key: 'visual', text: L => `Nézőpontod: ÁBRÁK ÉS MEGJELENÉS. Futtasd: node ${ROOT}/tools/check.mjs --figs --shot --out tmp/shots-visual <fájl> (a képek a ${ROOT}/tmp/shots-visual/<lecke-id>/ mappába; a saját mappa miatt a párhuzamos lektorok nem törlik egymás képeit), és nézd meg az ÖSSZES ábránkénti képet (desktop és mobil, csúszkás ábráknál a különböző csúszkaállásokban is, és a sötét témás képeket) és a teljes oldalas mobil szeleteket. Ellenőrizd minden ábrán: fizikailag helyes-e (erők iránya és arányos hossza, sugármenetek, grafikonok alakja és értékei a szöveggel összhangban), olvashatók-e a feliratok, nem takarják-e egymást vagy a vonalakat (a bg:true feliratot a check nem nézi – azt te nézd meg), nem lógnak-e ki elemek, minden csúszkaállásban rendben van-e, mobilon is értelmezhető-e. Nézd meg az ábrák forráskódját is. Van-e olyan pont, ahol egy (további vagy interaktív) ábra sokat segítene? Jelezd a check.mjs által talált hibákat (✗) és a valódi problémát jelző figyelmeztetéseket is; az „ismert, még nyitott” keretrendszer-hiányból fakadó hamis figyelmeztetés legfeljebb low.` },
]

const DEFAULT_RECHECK = { severity: 'medium', where: 'check.mjs', problem: 'A keretrendszer frissült; a check.mjs új hibákat/figyelmeztetéseket jelezhet.', fix: 'Futtasd a check.mjs --figs --shot-ot, és javíts minden jelzett hibát és valódi figyelmeztetést. Nézd meg az érintett ábrák képeit.' }
const WRITER_CHECK = { severity: 'high', where: 'check.mjs (az író utolsó futása)', problem: 'Az író utolsó check.mjs futása nem volt hibátlan (checkPassed = false).', fix: 'Futtasd a check.mjs --figs --shot-ot, javíts minden ✗ hibát és a valódi figyelmeztetéseket, és nézd meg az érintett ábrák képeit; ismételd, amíg a check ✓.' }
const FIX_HINT = 'Javítsd: a ✗ hibák (pl. labelOverlap, dataKey, checkAnswer) kötelezők; a labelOnLine/brokenInline/wideTable/orphanGlyph/plannedLink figyelmeztetéseknél a valódi problémákat javítsd (felirat áthelyezése, bg:true, táblázat transzponálása / table.compact / lista, szóköz törlése a képlet és a rag között), a szándékos vagy csak súroló eseteket hagyhatod (indokold az unresolved-ban). Futtasd a node tools/check.mjs --figs <fájl>-t, és nézd meg az érintett képeket.'

const fixPrompt = (L, todo, ctx = '') => `${COMMON}

FELADAT: Javítsd a ${ROOT}/lessons/${L.level}/${L.id}.html leckét az alábbi észrevételek alapján. Minden high és medium tételt javíts; a low tételeket is javítsd, ha egyszerűek és valódi javulást hoznak. Ha egy észrevétellel szakmailag nem értesz egyet, ellenőrizd újra (számolj utána), és csak akkor hagyd el, ha a lektor téved. Minden kihagyott tételt (bármilyen súlyosságút) írj az unresolved listába: „SKIPPED: <hol> – <ok>” (pl. a lektor téved – miért; low, nem éri meg; keretrendszer-hiány). Ha egy előismeret hiányzik, magyarázd el helyben (linkkel a tanító leckére, ha van), vagy kerüld el az eszköz használatát; ha szerinted tantervi előfeltétel-él kellene, írd a curriculumNotes-ba. Az ábraszámozást és a szövegbeli hivatkozásokat tartsd összhangban. Ha egy kvalitatív feladatot átalakítasz, ellenőrzést ul.mc-vel vagy data-type="text"-tel adj (AUTHORING 4. „Feladatok”).
${DATAKEY}${lvl(L) >= 3 ? '\n' + SOURCES : ''}
Utána futtasd a check.mjs --figs --shot-ot, nézd meg a módosított részek képeit, és ismételd, amíg a check ✓.
${REPORT}
${ctx}
ÉSZREVÉTELEK (JSON):
${JSON.stringify(todo, null, 1)}`

const writePrompt = L => `${COMMON}

FELADAT: Írd meg a(z) "${L.id}" leckét a ${ROOT}/lessons/${L.level}/${L.id}.html fájlba.
Lépések:
1. Olvasd el a docs/AUTHORING.md-t, a figtest.html példáit és legalább egy kész mintaleckét; futtasd a prior.mjs-t erre a leckére (--full kapcsolóval is). Ha a közvetlen előfeltétel-leckék fájljai már léteznek, fusd át őket a jelölések és a stílus összehangolása végett.
2. Tervezd meg a leckét a tantervi vázlat alapján: minden "concepts" elem bevezetése, minden outline-pont lefedése, a szintnek megfelelő mélységben. Gondold át, mely ábrák segítik leginkább a megértést (legalább 3; ahol egy paraméter hatása a lényeg, ott interaktív csúszkás ábra).
3. Írd meg a teljes HTML-t. Legyen igazán jó tananyag: világos magyarázat lépésről lépésre, szemléletes ábrák, kidolgozott példák, tipikus hibák, összefoglalás, gyakorló feladatok növekvő nehézséggel (tipp + teljes megoldás). Ellenőrzés: számeredménynél .check; kvalitatív (számolás nélküli) feladatnál ul.mc (feleletválasztós) vagy rövid szöveges válasz (.check data-type="text"), ahol természetes – ellenőrzés nélküli feladat csak hosszabb indoklást kérő kérdés legyen (AUTHORING 4. „Feladatok”). Minden számot számolj ki pontosan (python3).
${DATAKEY}${lvl(L) >= 3 ? '\n' + SOURCES : ''}
4. Futtasd a check.mjs --figs --shot-ot, nézd meg a képeket (főleg az ábránkéntieket, desktop és mobil), javíts, és ismételd, amíg a check ✓ és az ábrák szépek, olvashatók.
5. ${REPORT} (Az írónál az unresolved pl. a kimaradt outline-pont, vagy szándékosan meghagyott ~ figyelmeztetés indokkal.)`

const main = pipeline(lessons,
  (L) => prevWave(L.wave || 0).then(() => agent(writePrompt(L),
    { label: `write:${L.id}`, phase: 'Write', schema: DONE }))
    .finally(() => writerFinished(L.wave || 0)),
  (w, L) => parallel(LENSES.map(lens => () => agent(`${COMMON}

FELADAT: Szakmai lektorálás. A lecke: ${ROOT}/lessons/${L.level}/${L.id}.html (id: ${L.id}). Olvasd el a teljes fájlt.
${lens.text(L)}
Minden problémánál add meg a helyét és a konkrét javítást. Súlyosság: high = tárgyi hiba / érthetetlenség / sehol nem tanított előismeret / hibás ábra / kitalált forrás; medium = érdemi didaktikai vagy megjelenési hiányosság; low = apróság. A verdict: pass = így kiadható (legfeljebb low), minor = van medium, de nincs high, major = van high; a note-ba rövid összegzés. Ne módosítsd a fájlt.`,
      { label: `review-${lens.key}:${L.id}`, phase: 'Review', schema: ISSUES })))
    .then(rs => ({ w, reviews: rs.map((r, i) => r && ({ lens: LENSES[i].key, ...r })).filter(Boolean) })),
  (rv, L) => {
    const w = rv.w
    // minden észrevétel átmegy (a low is); a javító indoklással kihagyhat (unresolved: „SKIPPED: …”)
    const all = rv.reviews.flatMap(r => (r.issues || []).map(x => ({ lens: r.lens, ...x })))
    const writerFailed = !!w && w.checkPassed === false
    const todo = writerFailed ? [WRITER_CHECK, ...all] : all
    const n = s => all.filter(x => x.severity === s).length
    const base = { id: L.id, writer: w && w.summary, writerCheckPassed: w && w.checkPassed,
      writerNotes: w && w.frameworkNotes, writerCurriculumNotes: w && w.curriculumNotes, writerUnresolved: w && w.unresolved,
      exercises: w && w.exercises, figures: w && w.figures,
      issues: all.length, high: n('high'), medium: n('medium'),
      verdicts: Object.fromEntries(rv.reviews.map(r => [r.lens, r.verdict])) }
    if (!todo.length) return { ...base, fix: 'nem kellett javítani', checkPassed: w && w.checkPassed }
    const ctx = w && w.unresolved && w.unresolved.length ? `AZ ÍRÓ NYITVA HAGYOTT TÉTELEI (tájékoztató; ha egyszerű és a lektorok nem mondanak ellent, pótold):\n${w.unresolved.join('\n')}\n` : ''
    return agent(fixPrompt(L, todo, ctx), { label: `fix:${L.id}`, phase: 'Fix', schema: DONE })
      .then(fix => ({ ...base, fix: fix && fix.summary, checkPassed: fix && fix.checkPassed,
        fixNotes: fix && fix.frameworkNotes, fixCurriculumNotes: fix && fix.curriculumNotes, fixUnresolved: fix && fix.unresolved,
        exercises: fix && fix.exercises != null ? fix.exercises : base.exercises, figures: fix && fix.figures != null ? fix.figures : base.figures }))
  })

const asIssues = L => (L.issues || [DEFAULT_RECHECK]).map(x => typeof x === 'string' ? { severity: 'medium', where: 'check.mjs / keretrendszer-frissítés', problem: x, fix: FIX_HINT } : x)
const side = parallel(fixOnly.map(L => () => agent(fixPrompt(L, asIssues(L)),
  { label: `recheck:${L.id}`, phase: 'Fix', schema: DONE }).then(r => ({ id: L.id, recheck: r }))))

const [res, fixes] = await Promise.all([main, side])
return { lessons: res, rechecks: fixes }
