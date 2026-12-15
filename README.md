# Fizika – az alapoktól a diákolimpiáig

Magyar nyelvű, öt szintre bontott, egymásra épülő fizika tananyag statikus HTML + JavaScript oldalakként.

| Szint | Célcsoport |
|---|---|
| L1 Kezdő | kb. 7–8. osztály |
| L2 Alapozó | 9–10. osztály, középszintű érettségi |
| L3 Haladó | 11–12. osztály, emelt szintű érettségi |
| L4 Verseny | OKTV, Eötvös, KöMaL – differenciál- és integrálszámítással |
| L5 Diákolimpia | IPhO-tematika |

Minden lecke csak a korábbi leckékben (és alacsonyabb szinteken) tanultakra épít – a szükséges matematikát is a „Matematikai eszköztár” témakör leckéi tanítják, épp mielőtt szükség van rájuk. A tervezési elveket a [`docs/CURRICULUM.md`](docs/CURRICULUM.md) írja le.

## Használat

- **Megnyitás:** az `index.html` közvetlenül böngészőben (internet nem kell), vagy helyi szerverrel a projekt mappájában: `python3 -m http.server` → <http://localhost:8000>. A KaTeX (képletszedés) helyben van az `assets/vendor/katex` mappában.
- **Haladás:** a „Megtanultam” jelölés és a megoldott feladatok a böngésző helyi tárolójában (localStorage) maradnak: `fizika.done` (kész leckék), `fizika.solved` (leckénként a megoldott feladatok `data-key` kulcsai), valamint `fizika.theme` és `fizika.filter` (téma és szűrők). Szerver, fiók és adatgyűjtés nincs.
- **Csak kész leckék jelennek meg elérhetőként.** A még nem lektorált leckék („készül”) a nyitóoldalon szaggatott keretesek, és semmi nem linkel rájuk: a motor a saját linkjeit (előismeretek, lapozó, oldalsáv) és a lecke szövegében írt linkeket is futáskor „készül” feliratra cseréli (lásd `data/status.json`).

## Haladás átvitele másik eszközre

A fejléc telefon–laptop ikonja („Haladás átvitele”) nyitja meg az átviteli ablakot; a nyitóoldalon a haladássáv alatti „Haladás átvitele másik eszközre” link is ezt teszi.

- **Laptopról telefonra – QR-kód:** a telefon kamerájával beolvasod a kódot, megnyílik a tananyag, és megkérdezi, betöltse-e a haladást („Haladás érkezett”).
- **Telefonról laptopra – link:** a „Küldés…” gombbal (vagy a „Másolás” gombbal) elküldöd magadnak a haladás-linket e-mailben vagy üzenetben, és a másik eszközön megnyitod. Telefonon ez a rész kerül az ablak tetejére.
- **Beillesztés:** a link vagy a puszta kód a „Betöltés” mezőbe is beilleszthető, akkor is, ha szöveg közepén van vagy sorokra tördelődött.

Amit érdemes tudni:

- **Szerver nélkül működik.** A haladás a link `#haladas=…` részében utazik; ezt a részt a böngésző nem küldi el a tárhelyszolgáltatónak. A kód ellenőrzőösszeget tartalmaz: csonka vagy elgépelt kódnál hibaüzenet jön, részleges betöltés soha.
- **Összefésülés, nem felülírás.** Ami bármelyik eszközön kész vagy megoldott, az betöltés után a másikon is az lesz, így bármilyen irányban és sorrendben szinkronizálhatsz. Csak létező leckék és feladatok töltődnek be; a mentés vagy teljesen sikerül, vagy semmi nem változik.
- **A „Megtanultam” visszavonása nem terjed át.** Ha egy leckéről az egyik eszközön leveszed a jelölést, a következő betöltés a másik eszközről visszahozza.
- **A helyi fájlból (file://) és a webcímről (https) megnyitott oldal külön tárolót használ.** A kettő között is ugyanígy kell átvinni a haladást. A QR-kód csak webcímről (http/https) megnyitott oldalon jelenik meg; helyi fájlból futtatva helyette magyarázó szöveg látszik, a link és a beillesztés ott is működik.
- **A böngészőadatok törlése a haladást is törli.** A „Cookie-k és egyéb webhelyadatok” törlése a localStorage-ot is üríti (a gyorsítótár törlése nem). Inkognitóablakban a haladás az ablak bezárásakor elvész. Érdemes időnként átvinni a haladást egy másik eszközre, ez biztonsági mentésnek is jó.
- **Teljes haladásnál sűrű a QR-kód** (ha minden lecke és feladat kész, kb. 1000 számjegy). Ha a telefon nehezen olvassa be, használd a linket.
- **Fájlból megnyitva a viselkedés böngészőfüggő.** Chrome-ban és Edge-ben az összes lecke közösen látja a tárolót; ha egy másik böngészőben a nyitóoldal nem látja a leckékben jelölt haladást, használd a helyi szervert (`python3 -m http.server`).

A kód: `assets/js/sync.js` (igény szerint töltődik be), `assets/css/sync.css`, QR: `assets/vendor/qrcode-generator`.

## Közzététel GitHub Pages-en

Az oldal build lépés nélkül, ahogy van, közzétehető bármilyen statikus tárhelyen. Minden hivatkozás relatív, így alútvonalon (`/fizika/`) is működik. A gyökérben lévő üres `.nojekyll` fájl kikapcsolja a Jekyll-feldolgozást – enélkül a GitHub Pages kihagyná az aláhúzással kezdődő mappákat (pl. `leckek/_dev/`, `data/_work/`).

**Feltöltés előtt: e-mail-cím.** A GitHub nyilvánosan megmutatja a commitokban szereplő e-mail-címet. Ebben a tárolóban a helyi git-beállítás már a GitHub által adott `…@users.noreply.github.com` címet használja. Ellenőrzés: a `git log --format='%ae %ce' | sort -u` csak ezt a címet mutathatja.

1. **Tároló létrehozása.** A github.com-on: **New repository**, név: `fizika`, láthatóság: **Public** (ingyenes fióknál a Pages csak nyilvános tárolóval működik). README-t, .gitignore-t és licencet **ne** kérj, a tároló maradjon üres.
2. **Feltöltés** a projekt mappájában, SSH-kulccsal (ezen a gépen a Matematika projekthez már be van állítva):
   ```bash
   git remote add origin git@github.com:zeno-farkas/fizika.git
   git push -u origin main
   ```
   SSH-kulcs nélkül a `https://github.com/zeno-farkas/fizika.git` cím és egy *fine-grained* token is használható (csak ehhez a tárolóhoz, **Contents: Read and write** jogosultsággal; a jelszó helyére a tokent kell beírni).
3. **A Pages bekapcsolása.** A tároló oldalán **Settings → Pages**: Source: **Deploy from a branch**, Branch: **main**, mappa: **/ (root)**, majd **Save**. Egy-két perc múlva elérhető: <https://zeno-farkas.github.io/fizika/>
4. **Frissítés később.** Minden `git push` után a Pages magától újraépíti az oldalt (1–2 perc).

**Ellenőrzés közzététel után:** nyisd meg a címet a laptopon, jelölj meg egy leckét, a fejléc telefon–laptop ikonjával mutasd meg a QR-kódot, és olvasd be a telefon kamerájával. Ha megjelenik a „Haladás érkezett” ablak, a teljes út működik. (Valódi telefonos QR-beolvasást a fejlesztés során nem tudtunk kipróbálni.)

**Mi kerül nyilvánosságra:** a tároló teljes tartalma, így a még nem kész (tervezett) leckék fájljai is – ezekre nem mutat link, de a címük ismeretében megnyithatók –, valamint a `data/_work/` gyártási munkafájljai (lektori észrevételek) és a `tools/workflows/` szkriptjei. A `tmp/` mappa nincs a tárolóban.

## Felépítés

```
index.html                     nyitóoldal: szintek, témakörök, keresés, haladás
impresszum.html                impresszum: készítők, licenc
leckek/L1..L5/<id>.html       leckék
leckek/_dev/figtest.html      ábrakatalógus / tesztoldal
assets/css/style.css           közös stílus (világos/sötét, mobil/desktop)
assets/icons/                  a logó (atom) mint favicon: favicon.svg, favicon.ico, apple-touch-icon.png
assets/css/sync.css            a haladás-átvitel ablakának stílusa
assets/js/core.js              leckekeret: fejléc, oldalsáv, előismeretek, tartalomjegyzék, lapozó, feladatellenőrző
assets/js/fig.js               vektoros SVG ábrakönyvtár (mechanika, áramkör, optika, terek, grafikonok, csúszkák, animáció)
assets/js/gas.js               gázszimulációs motor: merev gömbök vékony rétegben (vagy korongok síkban), pontos ütközésekkel
assets/js/gasfig.js            futó gázábrák (Gas.figure) a fig.js-re építve: gömbök, kijelzők, grafikonok, lejátszás
assets/js/sync.js              haladás átvitele (QR-kód / link / kód), igény szerint töltődik be
assets/js/curriculum.js        GENERÁLT a data/curriculum.json + data/status.json alapján
assets/vendor/                 KaTeX, qrcode-generator (helyi másolatok, licenccel)
data/curriculum.json           a tanterv: szintek, témakörök, leckék, előfeltételek
data/status.json               a kész (ready) leckék listája – csak a tools/mark-ready.mjs írja
data/curriculum-critique.json  a tantervkritikusok észrevételei (a tanterv tervezéséből)
data/_work/                    gyártási munkafájlok (futtatási argumentumok, lektori észrevételek, vázlatmentések)
docs/AUTHORING.md              leckeírási útmutató (formátum, ábra-API, jelölések, ellenőrzés)
docs/CURRICULUM.md             a tanterv elvei, szintek, témakörök, az előfeltétel-szabály
docs/PRODUCTION.md             a leckegyártás folyamata (munkafolyamat, megszakítás, lezárás)
tools/build.mjs                tanterv + státusz → curriculum.js
tools/mark-ready.mjs           leckék kész állapotba tétele (csak ellenőrzött leckék)
tools/prior.mjs                mit tud a tanuló egy lecke előtt
tools/check.mjs                leckék ellenőrzése headless Chrome-mal (+ képernyőképek)
tools/add-datakeys.mjs         data-key azonosítók pótlása a feladatokon (idempotens)
tools/test-sync.mjs            a haladás-átvitel kódolójának tesztje (Node)
tools/test-gas.mjs             a gázszimulációs motor (gas.js) tesztje (Node)
tools/workflows/               a tanterv- és leckegyártó munkafolyamatok szkriptjei
```

## Fejlesztés

```
node tools/build.mjs                       # tanterv + státusz → assets/js/curriculum.js
node tools/mark-ready.mjs L2-mech-04       # lecke kész állapotba (csak ha a check.mjs hibátlannak találja)
node tools/prior.mjs L1-mech-08            # mit tud a tanuló a lecke előtt (egyedi id-előtag is elég)
node tools/check.mjs                       # összes lecke (párhuzamosan, kb. 1,5 perc)
node tools/check.mjs L1-mech-08 …          # megadott leckék (fájlnév, mappa, lecke-id vagy egyedi id-előtag)
node tools/check.mjs --figs <fájl>         # + ábránkénti képek minden vizsgált csúszkaállásban és sötét témában
node tools/check.mjs --shot <fájl>         # + teljes oldalas képek (szeletekben)
node tools/check.mjs --dark <fájl>         # + csak a sötét témájú ábraképek
node tools/check.mjs --json …              # gépi feldolgozásra
node tools/add-datakeys.mjs [--dry]        # hiányzó data-key-ek pótlása
node tools/test-sync.mjs                   # a haladás-átvitel tesztje
node tools/test-gas.mjs                    # a gázszimuláció tesztje (gyors, kb. 10 s; --all: minden szakasz, kb. 1 perc)
```

A képek a `tmp/shots/<id>/` mappába kerülnek; a mappát minden futás elején kiüríti.
Kilépési kód: `0` = nincs hiba (figyelmeztetés lehet), `1` = van hibás fájl, `2` = az ellenőrző nem tudott lefutni
(ismeretlen kapcsoló, hiányzó fájl, Chrome-hiba). Csővezetékben (`… | tail`) a `$?` az utolsó parancs kódja –
a sor végén kiírt „Kilépési kód: …” a mérvadó. A részleteket lásd: `docs/AUTHORING.md`, „Ellenőrzés”.

A leckék gyártásának leírása (író → 3 lektor → javító munkafolyamat, megszakítás és folytatás, lezárás): [`docs/PRODUCTION.md`](docs/PRODUCTION.md).

## Licencek

A tananyag és a saját kód közkincs (Public Domain, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.hu)); részletek: `impresszum.html`. Kivételek a beépített külső könyvtárak, valamint a versenyfeladatok és a feladatgyűjtemény eredeti feladatai.

- [KaTeX](https://katex.org) (Khan Academy és közreműködők): MIT – `assets/vendor/katex/LICENSE`; betűtípusai: SIL OFL 1.1.
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase): MIT – `assets/vendor/qrcode-generator/LICENSE`.
