# A tanterv felépítése

Ez a dokumentum a fizika-tananyag tervezési elveit írja le: kinek szól az egyes szint, hogyan halad végig egy-egy témakör az öt szinten, hogyan működnek az előfeltételek, és hogyan szabad a tantervet módosítani. A tanterv adatai a [`data/curriculum.json`](../data/curriculum.json) fájlban vannak, a leckék állapota (kész vagy tervezett) a [`data/status.json`](../data/status.json) fájlban. A leckék írásának szabályait a [`docs/AUTHORING.md`](AUTHORING.md), a gyártási folyamatot a [`docs/PRODUCTION.md`](PRODUCTION.md) írja le.

A lecke- és témakörlistát (2. és 3. fejezet) a `curriculum.json` alapján generáltuk; ha a tanterv változik, a listák a `curriculum.json`-ból újragenerálhatók, mérvadó mindig a JSON.

## 1. Tervezési elvek

1. **Csak arra építünk, ami már megvolt.** Egy adott szinten álló tanuló minden leckét megért pusztán a korábbi leckék alapján. A tanterv ezért *előfeltétel-gráf* (irányított, körmentes gráf): minden lecke felsorolja a közvetlen előfeltételeit (`prereqs`), és ezek tranzitív lezártja tartalmaz minden fizikai fogalmat, képletet, jelölést és matematikai eszközt, amelyet a lecke használ (a pontos szabályt lásd a 4. fejezetben).
2. **A matematikát akkor tanítjuk, amikor kell.** A „Matematikai eszköztár” (`mat`) témakör leckéi épp azelőtt vezetik be az eszközt, hogy a fizika használná: az L2 a normálalakot, a függvényeket, a trigonometriát (a sin 2α-t a hajításhoz), a vektorokat és a radiánt; az L3 a vektorszorzatokat, a sorozatokat, az exponenciális és logaritmusfüggvényt és a változási sebesség szemléletes fogalmát; az L4 a deriváltat, az integrált, a differenciálegyenleteket, a Taylor-sort és a komplex számokat; az L5 a vektoranalízist, a mátrixokat és a numerikus módszereket. Minden szint `mathAssumed` mezője megmondja, milyen matematikát feltételez a szint eleje.
3. **Spirális felépítés.** Ugyanaz a jelenség több szinten is előkerül, mindig mélyebben: az L1 jelenségközpontú és kvalitatív, egyszerű képletekkel; az L2 kvantitatívan, a newtoni mechanika rendszerében tárgyalja újra; az L3 az emelt szintű érettségi mélységéig jut, differenciál- és integrálszámítás nélkül; az L4 a differenciál- és integrálszámítással építi újra a fizikát; az L5 az IPhO-tematika teljes elméleti és kísérleti anyagát fedi le. Ha egy magasabb szintű lecke korábbi témát vesz elő, a `concepts` mezőjében csak az új elemek szerepelnek, és a lecke kimondja, mi az új.
4. **Minden fogalomnak egy „gazdája” van.** Egy fogalmat egy lecke vezet be (`concepts`). A későbbi leckék erre hivatkoznak (linkkel), legfeljebb ismétlik vagy általánosítják.
5. **Hazai követelmények és szaknyelv.** Az L1 a NAT 7–8. évfolyamos fizikaanyagát fedi le (az energiaforrásokkal és a környezeti hatásokkal együtt), az L2 a középszintű, az L3 az emelt szintű érettségi teljes anyagát, az L4 az OKTV, az Eötvös-verseny és a KöMaL haladó feladatainak eszköztárát, az L5 az IPhO-tematikát. A magyar iskolai szaknyelvet használjuk (pl. „változási sebesség”, nem „változási gyorsaság”).
6. **A verseny nem szakadék.** Az L2 és az L3 mechanikai, hőtani és elektromos leckéinek végén nem kötelező versenyrész áll, amely csak az addigi ismeretekre épít (Mikola, KöMaL). Így az L4 erre épít, és nem a semmiből indul.
7. **Egy lecke egy tanulási alkalom.** Egy lecke egy összefüggő téma; a túl nagy leckéket a tervezés során kettébontottuk (pl. a folyadékok nyomása és a légnyomás, az indukció és a váltakozó áram, a forgásdinamika és a perdület). A hosszhatárokat szintenként az AUTHORING.md adja meg.

**Hogyan készült.** A tantervet a `tools/workflows/curriculum.js` munkafolyamat tervezte: három független javaslat, ezek összefésülése, majd négy kritikus (`ipho`: az IPhO-tematika lefedettsége; `prereq`: az előfeltétel-lánc leckéről leckére; `hu`: a hazai követelmények és a szaknyelv; `graph`: a szerkezet – azonosítók, sorrend, leckeméret, a szintek egyensúlya) és egy javító kör. A kritikusok 67 észrevétele (ipho: 20, prereq: 21, hu: 14, graph: 12; súlyosság szerint medium: 28, low: 35, high: 4) a [`data/curriculum-critique.json`](../data/curriculum-critique.json) fájlban van; a javító kör összefoglalója a `curriculum.json` `notes` mezője. A `notes` végén szerepel az is, mely források (érettségi-követelmények, NAT, versenyarchívumok) pontosíthatnák a tantervet.

## 2. A szintek

| Szint | Név | Célcsoport | Leckék |
|---|---|---|---|
| L1 | Kezdő | 7–8. osztályos tanulók, vagy bárki, akinek nincs fizikai előismerete | 33 |
| L2 | Alapozó középiskolai | 9–10. évfolyam, középszintű érettségire készülők; a leckék nem kötelező versenyrészei a Mikola-versenyre és a KöMaL könnyebb fizikafeladataira is felkészítenek | 43 |
| L3 | Haladó | 11–12. évfolyam, emelt szintű érettségire készülők; a nem kötelező versenyrészek Mikola- és KöMaL-felkészülésre valók | 37 |
| L4 | Verseny | Elkötelezett, főként 11–12. évfolyamos középiskolások: OKTV, Eötvös-verseny, a KöMaL fizika pontversenyének haladó feladatai | 37 |
| L5 | Diákolimpia | Az IPhO-, EuPhO- és APhO-válogatóra és -keretre készülők | 26 |
| | | **összesen** | **176** |

### L1 – Kezdő

*Célcsoport:* 7–8. osztályos tanulók, vagy bárki, akinek nincs fizikai előismerete.

Jelenségközpontú bevezetés konkrét tapasztalatokból és kísérletekből, kis lépésekben. Bevezeti a fizikai mennyiség, a mérés és a modell fogalmát, majd minden fő témakört kvalitatív és egyszerű képletes szinten tárgyal: sűrűség, sebesség, erő, nyomás, folyadékok nyomása, légnyomás, felhajtóerő, egyszerű gépek, munka és energia, hő és halmazállapot, áramkör és Ohm-törvény, mágnesség, indukció, energiaforrások és erőművek, hang, fény, Naprendszer. Csak egyirányú eseteket és skalár számolást használ, az erőt nyílként ábrázolja, vektorszámolás nélkül. Lefedi a NAT 7–8. évfolyamos fizikaanyagát, beleértve az energiaforrásokat, az energiatakarékosságot és a környezeti hatásokat.

*Belépő matematika (`mathAssumed`):* Négy alapművelet, törtek és tizedes törtek, százalékszámítás, egyszerű egyenlet (pl. x + 3 = 7, 2x = 10), a téglalap és a négyzet kerülete és területe, a téglatest térfogata. A mértékegység-váltást, az arányosságot, a grafikonokat, a képletek átrendezését, valamint a háromszög, a trapéz és a kör területét, a kör kerületét, a hasáb és a henger térfogatát és a gömb képleteit a szint matematikai leckéi tanítják.

### L2 – Alapozó középiskolai

*Célcsoport:* 9–10. évfolyam, középszintű érettségire készülők; a leckék nem kötelező versenyrészei a Mikola-versenyre és a KöMaL könnyebb fizikafeladataira is felkészítenek.

Spirálisan, kvantitatívan, a newtoni mechanika rendszerében tárgyalja újra az L1 jelenségeit: kinematika grafikonokkal, Newton-törvények, lendület- és energiamegmaradás, merev testek egyensúlya, hidrosztatika newtoni szemmel, gravitáció, gáztörvények és a főtételek, elektrosztatika, egyenáram, mágneses mező, indukció és önindukció, váltakozó áram és transzformátor, harmonikus rezgés, rezonancia és hullámok, elektromágneses rezgőkör és spektrum, geometriai optika, a fény hullámtermészete, valamint az atom- és magfizika alapjai a kötési energiával. A középszintű érettségi teljes anyagát lefedi. Bevezeti a mérési hiba fogalmát és a hibák egyszerű becslését. A mechanikai, hőtani és elektromos leckék végén nem kötelező, csak az addigi ismeretekre építő versenyfeladatok (Mikola, KöMaL) szerepelnek.

*Belépő matematika (`mathAssumed`):* Az L1 matematikai leckéi (mértékegység-váltás, arányosság, grafikon, képletátrendezés, síkidomok területe, a hasáb, a henger és a gömb képletei), továbbá általános iskolai algebra: zárójelbontás, elsőfokú egyenletek, Pitagorasz-tétel, pozitív egész kitevős hatvány. A normálalakot, a lineáris és a másodfokú függvényt, az egyenletrendszereket, a hasonlóságot és a térgeometriát (Thalész-tétel, súlypont, gúla, kúp, gömb, térszög), a szögfüggvényeket (a kétszeres szög szinuszát is), a vektorokat és a radiánt ezen a szinten tanítja.

### L3 – Haladó

*Célcsoport:* 11–12. évfolyam, emelt szintű érettségire készülők; a nem kötelező versenyrészek Mikola- és KöMaL-felkészülésre valók.

Az emelt szintű érettségi teljes anyaga, mélyítve: vonatkoztatási rendszerek és tehetetlenségi erők, ütközések a tömegközépponti rendszerben, merev test forgása, perdület és gördülés, áramlások, gravitációs energia és pályák, ideális gázok fajhői, adiabata, Carnot-ciklus (előre és fordítva) és entrópia, gőzök, hővezetés és hősugárzás, Gauss-törvény, RC-kör, áramvezetés folyadékokban és gázokban, Lorentz-erő, áramok mágneses mezője, önindukció, váltakozó áram fázisvektorokkal, rezgőkör és elektromágneses hullámok, hullámoptika, speciális relativitáselmélet, kvantum- és atomfizika a röntgensugárzással, félvezetők, magfizika, asztrofizika. A deriváltat és az integrált szemléletesen, formalizmus nélkül készíti elő; a differenciál- és integrálszámítást igénylő képleteket közölt vagy elemi úton levezetett formában használja. A mechanikai, hőtani és elektromos leckék végén nem kötelező versenyfeladatok (Mikola, KöMaL) szerepelnek.

*Belépő matematika (`mathAssumed`):* Az L2 eszköztára: normálalak, lineáris és másodfokú függvény (a kéttagú összeg négyzetével), egyenletrendszerek, hasonlóság, testek felszíne és térfogata, gömbfelület és térszög, derékszögű és egységköri trigonometria (sin 2α is), radián, kis szögekre sin φ ≈ tg φ ≈ φ (szemléletesen), vektorok összeadása és felbontása, hatványozás azonosságai, a ~ (arányos), a ≪ és a ≫ jel. A skaláris, a vektoriális és a vegyes szorzatot, a (pillanatnyi) változási sebesség és a görbe alatti terület szemléletes fogalmát, a számtani és mértani sorozatot és a mértani sort, az exponenciális és logaritmusfüggvényt, az addíciós tételeket, valamint a cos x ≈ 1 − x²/2 és az (1 + x)ⁿ ≈ 1 + n·x közelítést ezen a szinten tanítja.

### L4 – Verseny

*Célcsoport:* Elkötelezett, főként 11–12. évfolyamos középiskolások: OKTV, Eötvös-verseny, a KöMaL fizika pontversenyének haladó feladatai.

Dimenzióanalízissel és becslésekkel indul, majd a differenciál- és integrálszámítást teljes értékű eszközként vezeti be, és a fizikát ezzel építi újra: görbe vonalú mozgás, változó erők és potenciál, közegellenállás, rakéta, kényszerek, pontrendszerek, merev test dinamikája, versenystatika, versenyszintű hidrosztatika, rugalmasság és felületi feszültség, kis rezgések, labilis egyensúly és csatolás, centrális mozgás és árapály, termodinamika differenciális alakban, statisztikus fizika alapjai, hőtranszport, integrálos elektrosztatika, energiamódszerek, hálózat-trükkök és tranziensek, Biot–Savart- és gerjesztési (Ampère-) törvény, töltések mozgása mezőkben, komplex impedancia, hullámegyenlet, Fermat-elv, kvantitatív interferencia, Lorentz-transzformáció, négyesimpulzus és relativisztikus mozgásegyenlet, kvantum- és magfizikai becslések. Hibaterjedéssel és a legkisebb négyzetek módszerével egészül ki.

*Belépő matematika (`mathAssumed`):* Az L3 eszköztára: vektorszorzatok (vegyes és kétszeres vektoriális szorzat is), sorozatok és mértani sor, exponenciális és logaritmusfüggvény, addíciós tételek, kis szögek és (1 + x)ⁿ közelítése, a változási sebesség és a görbe alatti terület szemléletes fogalma. A deriváltat, az integrált, az első- és másodrendű differenciálegyenleteket, a Taylor-sort, a parciális deriváltat és a komplex számokat ezen a szinten tanítja.

### L5 – Diákolimpia

*Célcsoport:* Az IPhO-, EuPhO- és APhO-válogatóra és -keretre készülők.

Lefedi az IPhO teljes elméleti és kísérleti tematikáját: forgó rendszerek, merev test térben, hidrodinamika, Lagrange-ízelítő, égi mechanika, csatolt rezgések és normálmódusok, nemlineáris, parametrikus és önfenntartó rezgések, fázisátalakulások, statisztikus fizika, Planck-törvény, Maxwell-egyenletek, elektromágneses hullámok energiája és lendülete, anyag elektromágneses mezőben és diszperzió, vezetés, félvezetők és tranzisztor, haladó hullámoptika és fotometria, Schrödinger-egyenlet, atomok, molekulák és vonalszélesség, mag- és részecskefizika, ekvivalencia-elv, asztrofizika és kozmológia. Külön blokk szól a mérési bizonytalanságról (a számlálási statisztikát is beleértve), a mérőeszközökről és a kísérleti feladatok módszertanáról, valamint az elméleti feladatmegoldó stratégiákról.

*Belépő matematika (`mathAssumed`):* Az L4 eszköztára: derivált, integrál, első- és másodrendű lineáris differenciálegyenletek, Taylor-sor, parciális derivált, komplex számok és fázisvektorok. A vektoranalízis alapjait, a mátrixokat és sajátértékeket, valamint a numerikus és perturbációs módszereket ezen a szinten tanítja.

## 3. A témakörök

A kilenc témakör nem minden szinten van jelen egyformán; a `mat` témakör minden szinten az adott szint fizikájához szükséges matematikát adja.

| Témakör | L1 | L2 | L3 | L4 | L5 | Össz. |
|---|---|---|---|---|---|---|
| Matematikai eszköztár (`mat`) | 4 | 7 | 4 | 6 | 3 | 24 |
| Mérés, hibaszámítás (`meres`) | 2 | 1 | 1 | 2 | 3 | 9 |
| Mechanika (`mech`) | 11 | 14 | 8 | 9 | 4 | 46 |
| Hőtan (`hotan`) | 4 | 5 | 4 | 3 | 3 | 19 |
| Elektromosság és mágnesség (`elek`) | 7 | 8 | 10 | 7 | 4 | 36 |
| Rezgések és hullámok (`rezg`) | 1 | 2 | 2 | 2 | 2 | 9 |
| Optika (`opt`) | 3 | 2 | 2 | 2 | 1 | 10 |
| Modern fizika (`modern`) | – | 2 | 4 | 4 | 4 | 14 |
| Gravitáció és csillagászat (`csill`) | 1 | 2 | 2 | 2 | 2 | 9 |

A témakörök íve szintenként (a zárójelben a lecke sorszáma az azonosítóban; a sorrend a `lessons` tömb sorrendje, amely érvényes tanulási sorrend):

**Matematikai eszköztár** (`mat`)

- **L1:** Mértékegységek és prefixumok, átváltás (01) · Egyenes és fordított arányosság, grafikonok (02) · Képletek használata és átrendezése (03) · Síkidomok és testek: kerület, terület, térfogat (04)
- **L2:** Normálalak, hatványok, értékes jegyek, becslés (01) · Lineáris függvény, meredekség, egyenletrendszerek (02) · Másodfokú függvény és egyenlet (03) · Hasonlóság, kör és testek: geometriai eszköztár (04) · Szögfüggvények derékszögű háromszögben (05) · Vektorok: összeadás, felbontás, komponensek (06) · Radián és szögfüggvények az egységkörön (07)
- **L3:** Skaláris, vektoriális és vegyes szorzat (01) · Változási sebesség és görbe alatti terület szemléletesen (02) · Sorozatok, exponenciális és logaritmusfüggvény (03) · Addíciós tételek, rezgések összegzése, közelítések (04)
- **L4:** A derivált és a deriválási szabályok (01) · Az integrál (02) · Elsőrendű differenciálegyenletek (03) · Taylor-sor és többváltozós függvények (04) · Komplex számok és fázisvektorok (05) · Másodrendű lineáris differenciálegyenletek (06)
- **L5:** A vektoranalízis alapjai (01) · Mátrixok, sajátértékek, numerikus és perturbációs módszerek (02) · Elméleti feladatmegoldó stratégiák (03)

**Mérés, hibaszámítás** (`meres`)

- **L1:** Mi a fizika? Megfigyelés, kísérlet, mérés (01) · Hosszúság, terület, térfogat, idő és tömeg mérése (02)
- **L2:** Mérési hibák és az eredmény megadása (01)
- **L3:** Mérési adatok kiértékelése, linearizálás (01)
- **L4:** Dimenzióanalízis, skálázás, becslések (01) · Hibaterjedés és legkisebb négyzetek módszere (02)
- **L5:** Mérési bizonytalanság IPhO-szabályok szerint (01) · Mérőeszközök és kísérleti technikák (02) · Kísérleti olimpiai feladatok megoldása (03)

**Mechanika** (`mech`)

- **L1:** A sűrűség (01) · A mozgás leírása, egyenletes mozgás (02) · Változó mozgás: átlagsebesség és gyorsulás (03) · Tehetetlenség, kölcsönhatás és erő (04) · Több erő együttes hatása, súrlódás (05) · A nyomás (06) · Folyadékok nyomása, Pascal törvénye (07) · A légnyomás (08) · A felhajtóerő és az úszás (09) · Emelő, forgatónyomaték és egyszerű gépek (10) · Munka, energia, teljesítmény, hatásfok (11)
- **L2:** Egyenes vonalú mozgás koordinátákkal (01) · Egyenletesen változó mozgás (02) · Szabadesés és függőleges hajítás (03) · Vízszintes és ferde hajítás (04) · Newton I. és II. törvénye (05) · Erőtörvények és Newton III. törvénye (06) · Dinamikai feladatok: lejtő, csiga, összekötött testek (07) · Egyenletes körmozgás kinematikája (08) · A körmozgás dinamikája (09) · Lendület és lendületmegmaradás (10) · Munka, energia, munkatétel (11) · A mechanikai energia megmaradása, rugalmas ütközés (12) · Merev testek egyensúlya, tömegközéppont (13) · Folyadékok és gázok mechanikája newtoni szemmel (14)
- **L3:** Vonatkoztatási rendszerek, relatív mozgás (01) · Haladó dinamika: súrlódás, közegellenállás, testrendszerek (02) · Gyorsuló vonatkoztatási rendszerek, tehetetlenségi erők (03) · Munka változó erővel, konzervatív erők, teljesítmény (04) · Ütközések és a tömegközépponti rendszer (05) · Merev test forgása rögzített tengely körül (06) · Perdület, perdületmegmaradás, gördülés (07) · Folyadékok és gázok áramlása (08)
- **L4:** Kinematika deriválttal, görbe vonalú mozgás (01) · Munka integrállal, potenciál és erő kapcsolata (02) · Közegellenállás és változó tömegű rendszerek (03) · Kényszerfeltételek és összetett mozgásegyenletek (04) · Pontrendszerek: lendület, perdület, energia (05) · Merev test dinamikája (06) · Statika versenyszinten (07) · Hidrosztatika versenyszinten (08) · Rugalmasság és felületi feszültség (09)
- **L5:** Forgó vonatkoztatási rendszerek (01) · Merev test térbeli mozgása, pörgettyű (02) · Hidrodinamika (03) · Ízelítő az elméleti mechanikából: Lagrange-módszer (04)

**Hőtan** (`hotan`)

- **L1:** Az anyag részecskékből áll (01) · Hőmérséklet és hőtágulás (02) · Belső energia, hő és fajhő (03) · Halmazállapot-változások (04)
- **L2:** Hőmérséklet, hőtágulás és kalorimetria kvantitatívan (01) · Gáztörvények és az ideális gáz állapotegyenlete (02) · A kinetikus gázelmélet alapjai (03) · A hőtan I. főtétele (04) · Körfolyamatok, hőerőgépek, II. főtétel (05)
- **L3:** Ideális gázok: fajhők, ekvipartíció, adiabatikus folyamat (01) · Carnot-körfolyamat és entrópia (02) · Gőzök, fázisátalakulások, páratartalom (03) · Hővezetés és hősugárzás (04)
- **L4:** Termodinamika differenciális alakban (01) · A statisztikus fizika alapjai (02) · Hővezetés és sugárzás differenciálegyenletekkel (03)
- **L5:** Fázisátalakulások és a Clausius–Clapeyron-egyenlet (01) · Statisztikus fizika: Boltzmann-eloszlás és entrópia (02) · Hőmérsékleti sugárzás és a Planck-törvény (03)

**Elektromosság és mágnesség** (`elek`)

- **L1:** Elektromos töltés és kölcsönhatás (01) · Áramkör, áramerősség, feszültség (02) · Ellenállás, Ohm törvénye, soros és párhuzamos kapcsolás (03) · Elektromos munka és teljesítmény, az áram hatásai (04) · Mágnesség és az áram mágneses hatása (05) · Elektromágneses indukció, generátor, transzformátor (06) · Energiaforrások, erőművek, energiatakarékosság (07)
- **L2:** Elektromos töltés és Coulomb törvénye (01) · Elektromos mező, feszültség, potenciál (02) · Vezetők az elektromos mezőben, a kondenzátor (03) · Egyenáramú hálózatok (04) · A mágneses mező és a Lorentz-erő (05) · Elektromágneses indukció és önindukció (06) · Váltakozó áram és transzformátor (07) · Elektromágneses rezgőkör és elektromágneses hullámok (08)
- **L3:** Elektromos fluxus, Gauss-törvény, ponttöltés potenciálja (01) · Kondenzátorok, dielektrikum, RC-kör (02) · Összetett hálózatok és mérőműszerek (03) · Áramvezetés folyadékokban és gázokban (04) · Mozgó töltések elektromos és mágneses mezőben (05) · Áramok mágneses mezője (06) · Indukció haladó szinten, önindukció (07) · Váltakozó áramú körök (08) · Elektromágneses rezgőkör és elektromágneses hullámok (09) · Félvezetők, dióda, napelem (10)
- **L4:** Elektrosztatika integrálokkal (01) · Vezetők, dielektrikumok és energiamódszerek (02) · Hálózatok versenyszinten és átmeneti jelenségek (03) · Biot–Savart-törvény és gerjesztési törvény (04) · Töltött részecskék mozgása elektromos és mágneses mezőkben (05) · Elektromágneses indukció versenyszinten (06) · Váltakozó áramú hálózatok komplex impedanciával (07)
- **L5:** A Maxwell-egyenletek (01) · Az elektromágneses hullámok energiája és lendülete (02) · Anyag elektromos és mágneses mezőben, diszperzió (03) · Elektromos vezetés mikroszkopikusan, félvezetők, tranzisztor (04)

**Rezgések és hullámok** (`rezg`)

- **L1:** Rezgés és hang (01)
- **L2:** Harmonikus rezgőmozgás, rezonancia (01) · Mechanikai hullámok és a hang (02)
- **L3:** A rezgések dinamikája, csillapítás, rezonancia (01) · Hullámok leírása, interferencia, Doppler-jelenség (02)
- **L4:** Rezgések versenyszinten: kis rezgések, labilis egyensúly, csillapítás, csatolás (01) · A hullámegyenlet és a hullámok terjedése (02)
- **L5:** Csatolt rezgések, normálmódusok, rácsrezgések (01) · Nemlineáris, parametrikus és önfenntartó rezgések (02)

**Optika** (`opt`)

- **L1:** A fény terjedése, árnyék, tükrök (01) · Fénytörés, teljes visszaverődés, színek (02) · Lencsék, képszerkesztés, a szem (03)
- **L2:** Geometriai optika: törés, tükrök, lencsék (01) · A fény hullámtermészete: interferencia, elhajlás, polarizáció (02)
- **L3:** Leképezés lencserendszerekkel, optikai eszközök (01) · Hullámoptika: interferencia, elhajlás, polarizáció (02)
- **L4:** Fermat-elv és geometriai optika versenyszinten (01) · Interferencia és elhajlás kvantitatívan (02)
- **L5:** Haladó hullámoptika és fotometria (01)

**Modern fizika** (`modern`)

- **L2:** A foton és az atommodellek (01) · Az atommag, a kötési energia és a radioaktivitás (02)
- **L3:** A speciális relativitáselmélet alapjai (01) · A kvantumfizika alapjai (02) · Atomfizika: Bohr-modell, kvantumszámok, röntgensugárzás, lézer (03) · Magfizika: kötési energia, bomlástörvény, magreakciók (04)
- **L4:** Lorentz-transzformáció és relativisztikus kinematika (01) · Relativisztikus dinamika és ütközések (02) · Kvantumfizika versenyszinten (03) · Mag- és részecskefizika versenyszinten (04)
- **L5:** A Schrödinger-egyenlet egy dimenzióban (01) · Atomok és molekulák kvantumfizikája, vonalszélesség (02) · Atommag- és részecskefizika haladó szinten (03) · Ekvivalencia-elv és relativisztikus elektrodinamika (04)

**Gravitáció és csillagászat** (`csill`)

- **L1:** A Föld, a Hold és a Naprendszer (01)
- **L2:** Az általános tömegvonzás és a bolygómozgás (01) · Csillagok, galaxisok, Univerzum (02)
- **L3:** Gravitációs mező, gravitációs energia, pályák (01) · Asztrofizika: csillagok fizikája és kozmológia (02)
- **L4:** Centrális mozgás és a Kepler-probléma (01) · Árapály, kettős rendszerek, gravitáció kiterjedt testekre (02)
- **L5:** Égi mechanika olimpiai szinten (01) · Asztrofizika és kozmológia olimpiai szinten (02)

## 4. Hogyan működnek az előfeltételek?

Minden lecke rekordja (`data/curriculum.json`, `lessons` tömb) a következő mezőket tartalmazza:

| Mező | Jelentés |
|---|---|
| `id` | `L<szint>-<témakör>-<NN>-<rövid-név>`, pl. `L2-mech-04-hajitasok`. A fájl helye `leckek/<szint>/<id>.html`. |
| `level`, `topic` | A szint (`L1`…`L5`) és a témakör azonosítója. |
| `title` | A lecke címe. |
| `summary` | A tanulási eredmény leírása („A tanuló …”). Ez az írók és a lektorok specifikációja; a tanulónak szóló szöveg a `blurb`. |
| `prereqs` | A **közvetlen** előfeltétel-leckék azonosítói. |
| `concepts` | Amit **ez** a lecke vezet be: fogalmak, törvények, képletek, jelölések, módszerek. Ezekre építhetnek a későbbi leckék. |
| `uses` | Korábbi ismeretek (fizika és matematika), amelyekre a lecke támaszkodik. Tájékoztató lista; mindegyiknek a lezártban vagy a szint `mathAssumed` mezőjében kell lennie. |
| `outline` | A lecke vázlata: szakaszok, javasolt ábrák (az interaktívak jelölve), példatípusok, hatókör-határok. |
| `blurb` | Megjelenítési mező: egymondatos, tanulónak szóló leírás („Megtanulod …”). A nyitóoldal és a lecke fejléce használja. (Becsült időt szándékosan nem adunk meg: jó becslés nem adható.) |

A szintrekordok mezői: `id`, `name`, `audience`, `description`, `mathAssumed` (és a nyitóoldalnak egy rövid `short` leírás). A témakörrekordok: `id`, `name`, `color`.

A lecke állapota nem a tantervben, hanem a `data/status.json`-ban van (`{"<id>": "ready"}`; ami hiányzik, az tervezett). A `tools/build.mjs` ebből és a fájlok létezéséből számolja a generált `assets/js/curriculum.js` `available` mezőjét: csak a kész (ready) és létező lecke jelenik meg elérhetőként.

**A szigorú szabály (lezárt elve).** Egy lecke pontosan ezeket használhatja:
- a saját `concepts` mezőjében szereplő, a leckében bevezetett és elmagyarázott ismereteket;
- az előfeltételek *tranzitív lezártjának* `concepts` elemeit (a `prereqs`, azok `prereqs`-e, és így tovább);
- a szint `mathAssumed` mezőjében felsorolt belépő matematikát.

Minden más tantervi hiba, akkor is, ha a használt anyag a listában korábbi, de a láncon kívüli leckében szerepel. Ilyenkor két jó megoldás van: a lecke helyben elmagyarázza az eszközt, vagy a hiányzó előfeltétel-élt jelenteni kell (az író és a javító a munkafolyamat `curriculumNotes` mezőjében), és a koordinátor felveszi a `prereqs`-be. Ami soha egyetlen leckében sem szerepel, azt nem szabad használni.

A `node tools/prior.mjs <id>` parancs kiírja a lecke rekordját, a szint belépő matematikáját, az előfeltétel-lánc összes leckéjét a fogalmaikkal, a láncon kívüli korábbi leckéket (`--full` kapcsolóval a fogalmaikkal együtt, csak tájékoztatásul), a rá közvetlenül épülő leckéket és az azonos témakörben később jövő leckéket (ezek anyagát nem szabad előre venni). Az író és a lektor ebből dolgozik.

**Minimális, de elégséges.** A `prereqs` csak a közvetlen előfeltételeket sorolja fel. Ha egy előfeltétel egy másikon keresztül már a lezártban van, nem írjuk ki újra. A témakörök között szabadon lehet hivatkozni: egy mechanikai lecke előfeltétele lehet matematikai vagy hőtani lecke.

**Hatókör-jelzések.** Az `outline` pontjai jelezhetik, mi marad ki szándékosan („… még NEM”, „bizonyítás nélkül”, „(kitekintés)”, „kvalitatív”). Ami kitekintés, az a leckében `details.more` blokkba kerül, és a megértés nem múlhat rajta. Ha egy magasabb szintű lecke olyat vesz elő, amit egy korábbi lecke már tanított, a `concepts` vagy az `outline` pontja ezt zárójelben megnevezi („(ismétlés: L2-elek-08)”, „(az L2-opt-02 már levezette; új: …)”): az író ezt csak röviden, linkkel ismétli, és az új elemre fordítja a terjedelmet. Az ismétlés-jelzés a lecke előfeltétel-láncában lévő leckére mutat; ha a forrás láncon kívüli (pl. egy fogalmat egy másik témakör leckéje csak helyben, mellékesen mondott ki), a jelzés ezt kimondja („az nincs a láncban, ezért itt a teljes tárgyalás”), és az író teljesen elmagyarázza. A „… még NEM – L4-mat-01” alak azt is megmondja, melyik lecke hozza majd az anyagot. Ugyanez érvényes a szinten belül is: ha egy fizikai lecke olyan matematikai eszközt igényelne, amelyet a szint `mat`-leckéje csak utána tanít (pl. az ẍ = ω²·x megoldása az L4-mat-06-ban, a forgó rúdon csúszó gyöngy viszont az L4-mech-04-ben van), a vázlatpont hatókör-jelzéssel mondja ki, meddig megy a lecke; és ha egy megírt lecke egy későbbi lecke anyagát egy példában előre vette (pl. az L4-mat-01 a törési törvényt a vízimentő-feladatból), a későbbi lecke ezt ismétlésként jelöli. Ha egy lecke egy csak később levezetett eredményt használ, azt közölt eredményként teszi, és a vázlat ezt kimondja („közölt eredményként; a levezetés: L5-modern-02”, mint az L5-hotan-02 forgási szintjeinél); a későbbi lecke pedig megnevezi, hogy az eredmény korábban már előkerült. Az előreutaló mondatokat („az L5-ben következik”, „a … leckében jön”) a célleckének be kell váltania; ha nem teszi, az előreutalást kell a valódi helyre irányítani (pl. az Earnshaw-tételt az L4-elek-01 bizonyítja, nem az L5-mat-01).

**Ellenőrzés.** A `node tools/build.mjs` ellenőrzi, hogy minden azonosító egyedi, minden előfeltétel létező és a listában korábbi lecke, és hogy a `status.json` csak létező leckéket jelöl késznek (hiba esetén a kilépési kód 1).

## 5. A tanterv szerkesztése

- **A kész lecke azonosítója nem változik.** Ha egy lecke ready, az `id`-jét nem számozzuk át és nem nevezzük át: rá épül a fájlnév, a többi lecke linkje, a `status.json`, a tanulók böngészőjében tárolt haladás (`fizika.done`, `fizika.solved`) és a haladás-átviteli kód is (ez a szintet, a témakört és a sorszámot kódolja, pl. `L1-mech-08`). Tervezett leckét még át lehet számozni, de akkor minden hivatkozását frissíteni kell.
- **Új lecke beszúrása.** A `lessons` tömbben a tanulási sorrendnek megfelelő helyre kerül (minden előfeltétele előtte legyen), az azonosítója pedig a szint és a témakör következő szabad sorszámát kapja, akkor is, ha a tömbben korábbi helyre kerül. A sorszám kétjegyű (`01`…`99`).
- **Témakört csak a lista végére szabad felvenni.** A `topics` sorrendje a haladás-átviteli kód része (legfeljebb 16 témakör). Meglévő témakört nem törlünk és nem sorolunk át.
- **Új előfeltétel-él.** Ha egy már megírt lecke új előfeltételt kap, a következő gyártási futásban `fixOnly` tételt kell felvenni rá, hogy linkelje vagy kihasználja az új előismeretet (lásd PRODUCTION.md).
- **Fogalom áthelyezése.** Ha egy fogalom egy másik leckébe kerül, mindkét lecke `concepts` mezőjét frissíteni kell, és mindkét megírt leckét felül kell vizsgálni.
- **A `summary` specifikáció.** Csak akkor módosítjuk, ha a lecke tartalma tényleg változik; a tanulónak szóló szöveget a `blurb` adja.
- **Visszacsatolás a megírt leckékből.** Minden gyártási tétel után a koordinátor átnézi az írók, a javítók és az előfeltétel-lektor tantervi jelzéseit (`curriculumNotes`, `frameworkNotes`): hiányzó előfeltétel-él, máshol tanított fogalom, jelölésütközés, le nem fedhető vagy túlteljesített vázlatpont. Ha egy megírt lecke a tervezettnél többet tanított (pl. az L2-elek-08 az induktivitást, az L2-opt-02 a Young-kísérlet feltételét), a fogalom a megírt lecke `concepts` mezőjébe kerül, a későbbi szint vázlatában pedig ismétlésként jelöljük (lásd a hatókör-jelzéseket). A tanterv szövege is az AUTHORING.md rögzített jelöléseit (L4 alatt a lendület I, L4-től p, az áttérés az L4-mech-03-ban; a hőmérséklet mindig T, a belső energia minden szinten E_b, a potenciális energia L3-ig E_p, L4-től U is, de ahol a leckében feszültség is szerepel (az elektromosságtanban), E_p marad; az elektromos potenciál φ, a gravitációs V, az U a feszültségé) és a megírt leckék jelöléseit követi (mozgási energia E_m, felezési idő T_{1/2}, aktivitás Λ, ahogy az L1–L2 leckék bevezették; a mikroállapotok száma Ω, S = k·ln Ω, mert a W a munkáé, ahogy az L3-hotan-02).
- **Mikor kell új él, és mikor elég a helyi magyarázat?** Élt akkor veszünk fel, ha a lecke egy vázlatpontja, kidolgozott példája vagy fő fogalma épít a láncon kívüli korábbi leckére. Ha csak egy gyakorló feladat vagy egy kitekintés használja, és a lecke helyben kimondja a szükséges tényt, nem kell él. A tranzitív lezártban már benne lévő leckét nem írjuk ki újra, és ha egy ismeret a lánc több leckéjének kell, az élt a lánc legkorábbi ilyen leckéjére tesszük (pl. az L3-mech-04 → L3-mech-02 él az L3-mech-06-nak is megadja a tömegközéppont tételét). A szint későbbi leckéi felé (a `lessons` tömbben előrefelé) él nem lehet: ilyenkor a lecke helyben magyaráz, vagy a fogalom korábbi leckébe kerül, vagy – ha a forráslecke minden előfeltétele így is előtte marad – a forráslecke kerül előrébb a tömbben. Az azonosítója ettől nem változik, csak a lapozó (előző/következő lecke) sorrendje; így került az L5-meres-01 (egyetlen előfeltétele az L4-meres-02) az L5-hotan-02 elé, hogy a binomiális és a normális eloszlást és a √N-es ingadozást átadhassa neki. A matematikai és módszertani (`mat`, `meres`) leckék ezért mindig azelőtt állnak, hogy egy fizikai lecke használná őket.
- **Utána:** `node tools/build.mjs` (problémák nélkül kell lefutnia), majd a megírt leckékre `node tools/check.mjs`.
- **A `status.json`-t kézzel nem szerkesztjük;** csak a `tools/mark-ready.mjs` írja.
