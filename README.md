# Fizika – az alapoktól a diákolimpiáig

Magyar nyelvű, öt szintre bontott, egymásra épülő fizika tananyag statikus HTML + JavaScript oldalakként.

| Szint | Célcsoport |
|---|---|
| L1 Kezdő | kb. 7–8. osztály |
| L2 Alapozó | 9–10. osztály, középszintű érettségi |
| L3 Haladó | 11–12. osztály, emelt szintű érettségi |
| L4 Verseny | OKTV, Eötvös, Mikola, KöMaL – differenciál- és integrálszámítással |
| L5 Diákolimpia | IPhO syllabus |

Minden lecke csak a korábbi leckékben (és alacsonyabb szinteken) tanultakra épít – a szükséges matematikát is a „Matematikai eszköztár” témakör leckéi tanítják, épp mielőtt szükség van rájuk.

## Használat

Nyisd meg az `index.html`-t egy böngészőben. Internet nem kell: a KaTeX (képletszedés) helyben van az `assets/vendor/katex` mappában. A haladás („Megtanultam”) a böngésző helyi tárolójában marad.

## Felépítés

```
index.html                  nyitóoldal: szintek, témakörök, keresés, haladás
lessons/L1..L5/<id>.html    leckék
assets/css/style.css        közös stílus (világos/sötét, mobil/desktop)
assets/js/core.js           leckekeret: fejléc, előismeretek, tartalomjegyzék, lapozó, feladatellenőrző
assets/js/fig.js            vektoros SVG ábrakönyvtár (mechanika, áramkör, optika, terek, grafikonok, csúszkák, animáció)
assets/js/curriculum.js     GENERÁLT a data/curriculum.json-ból
data/curriculum.json        a tanterv: szintek, témakörök, leckék, előfeltételek
docs/AUTHORING.md           leckeírási útmutató (formátum, ábra-API, jelölések)
tools/build.mjs             tanterv → curriculum.js
tools/check.mjs             leckék ellenőrzése headless Chrome-mal (+ képernyőképek)
lessons/_dev/figtest.html   ábrakatalógus / tesztoldal
```

## Fejlesztés

```
node tools/build.mjs
node tools/check.mjs                 # összes lecke
node tools/check.mjs --shot <fájl>   # képernyőképek a tmp/shots mappába
```
