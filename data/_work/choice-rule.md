# Csúszka → választó átalakítás (javítási kör)

CSÚSZKA → VÁLASZTÓ (a felhasználó kérése): ha egy interaktív ábra csúszkája nem egy paraméter (szám) értékét változtatja, hanem választási lehetőségek között vált (esetek, nézetek, anyagok, van/nincs, be/ki, igen/nem, irány, típus, egy szerkesztés lépései), akkor alakítsd át választóvá: params: { k: { choices: ['…', '…'], value: …, label: … } } – a fig.js ezt rádiógombokkal jeleníti meg (AUTHORING „Választó”). A choices tömb elemei a korábbi format által kiírt szövegek, az állás sorrendjében (pl. format: v => v ? 'van' : 'nincs' → choices: ['nincs', 'van']). Ha a csúszka min-je nem 0 (pl. min: 1 vagy −1), add meg a first: <min> opciót, így a p.k értékek és a rajzoló kód VÁLTOZATLANOK maradnak; a value is maradjon. Ha a format a kiírt szöveghez tömböt vagy objektumot indexel (names[v], M[v].n), a choices-t abból töltsd fel (pl. choices: names, vagy M.map(m => m.n)). TeX-es feliratnál tex: true. A format és a step/min/max kerül ki; a kulcs (k) ne változzon, mert data-states és share hivatkozhat rá; a data-states értékei így is érvényesek maradnak. NE alakítsd át, és hagyd csúszkának, ha az állások egy szám (paraméter) értékei, még ha nem egyenletes skálán is (pl. v/c = 0,9 / 0,95 / 0,99; n = 20 / 50 / 200; beosztás 0,5 / 1 / 2; λ₂/λ₁; R értékek), vagy ha több mint 6 állása van, vagy ha animate van rajta. Az ábra szövegében és a feliratban (figcaption, folyó szöveg) a „húzd a csúszkát”, „állítsd a csúszkát” jellegű utasítást az átalakított vezérlőkre írd át („válaszd ki…”, „kattints a … gombra” helyett: „jelöld be …” / „válts …”). Utána futtasd: node tools/check.mjs --figs --shot <fájl>, és NÉZD MEG az átalakított ábrák képét (desktop + mobile): a rádiógombok férjenek el, és az ábra minden állásban ugyanazt mutassa, mint korábban. 

## Jelöltek leckénként (a sorszám a javítás előtti fájlban)

### L1-csill-01-fold-hold-naprendszer
- sor 513, #f-kotott, paraméter «s» ('\\text{forog?}', 2 állás, min 0; format: v => v ? 'igen (valóság)' : 'nem (képzelt)')

### L1-elek-01-elektromos-toltes
- sor 287, #f-elektroszkop, paraméter «g» ('\\text{földelés}', 2 állás, min 0; format: v => (v ? 'van' : 'nincs'))
- sor 361, #f-vezeto, paraméter «m» ('\\text{anyag}', 2 állás, min 0; format: v => names[v])
- sor 483, #f-papir, paraméter «k» ('\\text{fésű}', 2 állás, min 0; format: v => (v ? 'közel' : 'messze'))
- sor 708, #f-lepesek, paraméter «s» ('\\text{lépés}', 5 állás, min 0; format: v => String(v))

### L1-elek-02-aramkor-aram-feszultseg
- sor 95, #f-elso, paraméter «k» ('\\text{kapcsoló}', 2 állás, min 0; format: v => v ? 'zárva' : 'nyitva')
- sor 139, #f-esetek, paraméter «e» ('\\text{eset}', 5 állás, min 1; format: v => v + '.')
- sor 140, #f-esetek, paraméter «v» ('\\text{válasz}', 2 állás, min 0; format: v => v ? 'mutasd' : 'rejtve')
- sor 281, #f-rendezett, paraméter «e» ('\\text{elem}', 2 állás, min 0; format: v => v ? 'bekötve' : 'nincs bekötve')
- sor 337, #f-irany, paraméter «n» ('\\text{nyilak}', 3 állás, min 0; format: v => ['áram', 'elektronok', 'mindkettő'][v])
- sor 521, #f-telep, paraméter «r» ('\\text{fordított elem}', 2 állás, min 0; format: v => v ? 'van' : 'nincs')
- sor 578, #f-voltmero, paraméter «h» ('\\text{mit mérünk?}', 3 állás, min 1; format: v => ['', 'izzó', 'elem', 'vezeték'][v])
- sor 633, #f-vizkor, paraméter «q» ('\\text{szivattyú}', 4 állás, min 0; format: v => ['ki', 'gyenge', 'közepes', 'erős'][v])
- sor 634, #f-vizkor, paraméter «c» ('\\text{csap}', 2 állás, min 0; format: v => v ? 'nyitva' : 'zárva')

### L1-elek-03-ellenallas-ohm-torveny
- sor 266, #f-huzal, paraméter «m» ('\\text{anyag}', 3 állás, min 0; format: v => ['réz', 'vas', 'konstantán'][v])

### L1-elek-04-elektromos-munka-teljesitmeny
- sor 79, #f-izzok, paraméter «k» ('\\text{kapcsolás}', 3 állás, min 0; format: v => ['1 izzó', 'párhuzamos', 'soros'][v])
- sor 390, #f-biztositek, paraméter «a» ('\\text{vízforraló}', 2 állás, min 0; format: v => v ? 'be' : 'ki')
- sor 391, #f-biztositek, paraméter «b» ('\\text{mikró}', 2 állás, min 0; format: v => v ? 'be' : 'ki')
- sor 392, #f-biztositek, paraméter «c» ('\\text{hajszárító}', 2 állás, min 0; format: v => v ? 'be' : 'ki')
- sor 393, #f-biztositek, paraméter «d» ('\\text{lámpa}', 2 állás, min 0; format: v => v ? 'be' : 'ki')
- sor 502, #f-foldeles, paraméter «F» ('\\text{földelés}', 2 állás, min 0; format: v => v ? 'van' : 'nincs')
- sor 552, #f-fi, paraméter «t» ('\\text{ember megérinti}', 2 állás, min 0; format: v => v ? 'igen' : 'nem')

### L1-elek-05-magnesesseg-elektromagnes
- sor 205, #f-par, paraméter «r» ('\\text{szemben}', 2 állás, min 0; format: v => v ? 'É és É' : 'É és D')
- sor 340, #f-ketmagnes, paraméter «r» ('\\text{szemben}', 2 állás, min 0; format: v => v ? 'É és É' : 'É és D')
- sor 360, #f-patko, paraméter «k» ('\\text{kép}', 2 állás, min 0; format: v => v ? 'indukcióvonalak' : 'vasreszelék')
- sor 479, #f-egyenes, paraméter «r» ('\\text{áram}', 2 állás, min 0; format: v => v ? 'tőlünk el' : 'felénk')
- sor 580, #f-elektromagnes, paraméter «v» ('\\text{vasmag}', 2 állás, min 0; format: v => v ? 'van' : 'nincs')
- sor 633, #f-csengo, paraméter «s» ('\\text{állapot}', 3 állás, min 0; format: v => ['1. nyugalom', '2. gomb lenyomva', '3. lemez behúzva'][v])
- sor 685, #f-rele, paraméter «k» ('\\text{vezérlő kapcsoló}', 2 állás, min 0; format: v => v ? 'bekapcsolva' : 'kikapcsolva')
- sor 784, #f-hinta, paraméter «m» ('\\text{felső szár}', 2 állás, min 0; format: v => v ? 'D' : 'É')
- sor 885, #f-motor, paraméter «k» ('\\text{kommutátor}', 2 állás, min 0; format: v => v ? 'van' : 'nincs')

### L1-elek-06-indukcio-generator
- sor 395, #f-motorgen, paraméter «g» ('\\text{üzemmód}', 2 állás, min 0; format: v => v ? 'generátor' : 'motor')

### L1-elek-07-energiaforrasok-eromuvek
- sor 69, #f-lanc, paraméter «k» ('\\text{erőmű}', 5 állás, min 0; format: v => T[v].n)
- sor 272, #f-napgorbe, paraméter «w» ('\\text{időjárás}', 3 állás, min 0; format: v => W[v].n)
- sor 345, #f-sankey, paraméter «k» ('\\text{erőmű}', 4 állás, min 0; format: v => PL[v].n)
- sor 346, #f-sankey, paraméter «l» ('\\text{lámpa}', 2 állás, min 0; format: v => LA[v].n)
- sor 461, #f-uveghaz, paraméter «g» ('\\text{üvegházgáz}', 3 állás, min 0; format: v => S[v].n)
- sor 554, #f-merleg, paraméter «k» ('\\text{készenlét}', 2 állás, min 0; format: v => v ? 'kikapcsolva' : 'bekapcsolva')

### L1-hotan-01-anyag-reszecskei
- sor 335, #f-halmaz, paraméter «h» ('\\text{halmazállapot}', 3 állás, min 0; format: v => names[v])
- sor 450, #f-homerseklet, paraméter «T» ('\\text{hőmérséklet}', 3 állás, min 0; format: v => names[v])
- sor 482, #f-diff, paraméter «T» ('\\text{hőmérséklet}', 3 állás, min 0; format: v => names[v])
- sor 573, #f-brown, paraméter «m» ('\\text{szemcse}', 3 állás, min 0; format: v => names[v])

### L1-hotan-02-homerseklet-hotagulas
- sor 64, #f-talak, paraméter «s» ('\\text{lépés}', 2 állás, min 1; format: v => v + '. lépés')
- sor 222, #f-skala, paraméter «s» ('\\text{lépés}', 3 állás, min 1; format: v => v + '. lépés')
- sor 712, #f-to, paraméter «s» ('\\text{szakasz}', 4 állás, min 1; format: v => v + '.')

### L1-hotan-03-ho-fajho
- sor 345, #f-cellak, paraméter «k» ('\\text{anyag}', 3 állás, min 0; format: v => M[v].n)
- sor 525, #f-vezetes, paraméter «k» ('\\text{anyag}', 3 állás, min 0; format: v => M[v].n)
- sor 678, #f-haz, paraméter «s» ('\\text{szigetelés}', 2 állás, min 0; format: v => (v ? 'van' : 'nincs'))

### L1-mat-01-mertekegysegek-atvaltas
- sor 79, #f-vesszo, paraméter «k» ('\\text{művelet}', 7 állás, min -3; format: v => (v >= 0 ? '· ' : ': ') + Math.pow(10, Math.abs(v)))
- sor 229, #f-ceruza, paraméter «u» ('\\text{egység}', 3 állás, min 0; format: v => ['dm', 'cm', 'mm'][Math.round(v)])

### L1-mat-03-kepletek-atrendezese
- sor 208, #f-osztas, paraméter «k» ('\\text{lépés}', 3 állás, min 1; format: v => v + '.')
- sor 316, #f-haromszog, paraméter «form» ('\\text{képlet}', 3 állás, min 1; format: v => ['a = b·c', 'T = a·b', 'q = V/t'][v - 1])
- sor 317, #f-haromszog, paraméter «k» ('\\text{keresett}', 3 állás, min 1; format: v => ['csúcs', 'bal alsó', 'jobb alsó'][v - 1])

### L1-mech-01-suruseg
- sor 164, #f-meredek, paraméter «k» ('\\text{anyag}', 6 állás, min 0; format: v => M[v].n)

### L1-mech-02-egyenletes-mozgas
- sor 644, #f-seta, paraméter «h» ('\\text{séta}', 2 állás, min 0; format: v => v ? 'hátrafelé' : 'előre')

### L1-mech-04-kolcsonhatas-ero
- sor 299, #f-leptek, paraméter «k» ('\\text{lépték}', 3 állás, min 0; format: v => '1 kocka ↔ ' + scales[v] + ' N')
- sor 548, #f-hold, paraméter «h» ('\\text{hely}', 2 állás, min 0; format: v => v ? 'Hold' : 'Föld')

### L1-mech-05-eredo-ero-surlodas
- sor 63, #f-eredo, paraméter «d» ('\\text{Bence}', 2 állás, min 0; format: v => v ? 'balra húz' : 'jobbra húz')
- sor 267, #f-hasab, paraméter «m» ('\\text{a hasáb}', 2 állás, min 0; format: v => v ? 'már csúszik' : 'kezdetben áll')
- sor 433, #f-felulet, paraméter «s» ('\\text{felület}', 3 állás, min 0; format: v => S[v].n)
- sor 522, #f-ernyo, paraméter «o» ('\\text{ernyő}', 2 állás, min 0; format: v => v ? 'nyitva' : 'csukva')

### L1-mech-06-nyomas
- sor 81, #f-tegla, paraméter «k» ('\\text{állás}', 3 állás, min 0; format: v => ['lapjára', 'élére', 'végére'][v])

### L1-mech-07-folyadekok-nyomasa
- sor 290, #f-hartya, paraméter «d» ('\\text{a hártya}', 4 állás, min 0; format: v => DIRS[v].n + ' néz')

### L1-mech-08-legnyomas
- sor 629, #f-reszecske, paraméter «T» ('\\text{a gáz}', 3 állás, min 0; format: v => names[v])

### L1-mech-11-munka-energia-teljesitmeny
- sor 399, #f-hullamvasut, paraméter «s» ('\\text{súrlódás}', 2 állás, min 0; format: v => v ? 'van' : 'nincs')
- sor 566, #f-hatasfok, paraméter «k» ('\\text{gép}', 5 állás, min 0; format: v => C[v].n)

### L1-meres-01-mi-a-fizika
- sor 157, #f-gyertya, paraméter «g» ('\\text{pohár}', 3 állás, min 1; format: v => ['2 dl', '4 dl', '8 dl'][v - 1])
- sor 428, #f-terkep, paraméter «r» ('\\text{nézet}', 3 állás, min 0; format: v => ['madártávlat', 'térkép', 'útvonalvázlat'][v])
- sor 489, #f-auto, paraméter «k» ('\\text{a kép szélessége}', 4 állás, min 0; format: v => ['12 m', '120 m', '1200 m', '24 km'][v])

### L1-meres-02-alapmennyisegek-merese
- sor 438, #f-digitalis, paraméter «k» ('\\text{lépés}', 4 állás, min 1; format: v => v + '.')

### L1-opt-01-fenyterjedes-tukrok
- sor 677, #f-szerk, paraméter «k» ('\\text{lépés}', 4 állás, min 1; format: v => v + '.')

### L1-opt-02-fenytores-szinek
- sor 123, #f-meres, paraméter «d» ('\\text{irány}', 2 állás, min 0; format: v => v ? 'vízből levegőbe' : 'levegőből vízbe')

### L1-opt-03-lencsek-szem
- sor 312, #f-nevezetes, paraméter «s» ('\\text{szabály}', 4 állás, min 1; format: v => ['1. párhuzamos', '2. fókuszon át', '3. középponton át', 'mindhárom'][v - 1])
- sor 339, #f-nevezetes-szoro, paraméter «s» ('\\text{szabály}', 4 állás, min 1; format: v => ['1. párhuzamos', '2. F′ felé', '3. középponton át', 'mindhárom'][v - 1])
- sor 640, #f-hibak, paraméter «e» ('\\text{szem}', 4 állás, min 0; format: v => ['ép', 'rövidlátó', 'távollátó', 'idős'][v])
- sor 641, #f-hibak, paraméter «o» ('\\text{tárgy}', 2 állás, min 0; format: v => ['távoli', 'közeli'][v])
- sor 642, #f-hibak, paraméter «g» ('\\text{szemüveg}', 2 állás, min 0; format: v => ['nincs', 'van'][v])

### L2-csill-01-gravitacio-kepler
- sor 146, #f-cavendish, paraméter «s» ('M\\ \\text{helyzete}', 3 állás, min -1; format: v => v < 0 ? 'B' : v > 0 ? 'A' : 'távol')
- sor 336, #f-kepler3, paraméter «k» ('\\text{bolygók}', 3 állás, min 0; format: v => ['belső', 'Jupiter, Szaturnusz', 'külső'][v])

### L2-csill-02-csillagok-univerzum
- sor 274, #f-hoszin, paraméter «sk» ('\\text{skála}', 2 állás, min 0; format: v => v ? 'közös' : 'saját csúcs')
- sor 493, #f-kalacs, paraméter «n» ('\\text{nézőpont}', 2 állás, min 0; format: v => v ? 'A' : 'Mi')

### L2-elek-02-elektromos-mezo-potencial
- sor 226, #f-erovonal, paraméter «n» ('\\text{eset}', 5 állás, min 1; format: v => ['egy pozitív', 'egy negatív', 'dipólus', 'két pozitív', '+2Q és −Q'][v - 1])

### L2-elek-03-kondenzator
- sor 539, #f-szuper, paraméter «m» ('\\text{lemez}', 3 állás, min 0; format: v => ['csak +', 'csak −', 'együtt'][v])

### L2-elek-04-egyenaramu-halozatok
- sor 113, #f-huzal, paraméter «m» ('\\text{anyag}', 3 állás, min 0; format: v => ['réz', 'alumínium', 'konstantán'][v])
- sor 349, #f-lepesek, paraméter «s» ('\\text{lépés}', 5 állás, min 0; format: v => ['eredeti', '1.', '2.', '3.', 'vissza'][v])
- sor 415, #f-oszto, paraméter «k» ('R_t', 8 állás, min 0; format: v => v === 7 ? '∞ (nincs)' : Fig.huText(RtList[v]) + ' kΩ')

### L2-elek-05-magneses-mezo
- sor 544, #f-korpalya, paraméter «k» ('\\text{részecske}', 3 állás, min 0; format: v => ['proton', 'deuteron', 'alfa'][v])

### L2-elek-06-elektromagneses-indukcio
- sor 365, #f-walt, paraméter «lem» ('\\text{lemez}', 2 állás, min 0; format: v => v ? 'fésűs' : 'tömör')
- sor 366, #f-walt, paraméter «mag» ('\\text{mágnes}', 2 állás, min 0; format: v => v ? 'be' : 'ki')
- sor 425, #f-gyuru, paraméter «k» ('\\text{kapcsoló}', 2 állás, min 0; format: v => v ? 'bekapcsolás' : 'nyitva')
- sor 426, #f-gyuru, paraméter «g» ('\\text{gyűrű}', 2 állás, min 0; format: v => v ? 'hasított' : 'zárt')
- sor 518, #f-kikapcs, paraméter «s» ('\\text{állapot}', 4 állás, min 0; format: v => ['zárt', 'nyitás pillanata', 'később', 'nyitás glimmlámpa nélkül'][v])

### L2-elek-07-valtakozo-aram-transzformator
- sor 514, #f-izzo, paraméter «src» ('\\text{forrás}', 2 állás, min 0; format: v => v ? 'váltakozó' : 'egyen')
- sor 515, #f-izzo, paraméter «el» ('\\text{elem}', 3 állás, min 0; format: v => ['tekercs', 'tekercs + vasmag', 'kondenzátor'][v])

### L2-elek-08-rezgokor-em-hullamok
- sor 332, #f-nyitas, paraméter «s» ('\\text{lépés}', 4 állás, min 0; format: v => (v + 1) + '.')
- sor 601, #f-mod, paraméter «m» ('\\text{moduláció}', 2 állás, min 0; format: v => v ? 'FM' : 'AM')

### L2-hotan-01-homerseklet-hotagulas-kalorimetria
- sor 238, #f-kocka, paraméter «e» ('\\text{nézet}', 2 állás, min 0; format: v => v ? 'szétszedve' : 'összerakva')

### L2-hotan-02-gaztorvenyek
- sor 210, #f-gaylussac, paraméter «K» ('\\text{skála}', 2 állás, min 0; format: v => v ? 'K' : '°C')
- sor 520, #f-dpV, paraméter «f» ('\\text{folyamat}', 3 állás, min 0; format: v => names[v])

### L2-hotan-03-kinetikus-gazelmelet
- sor 395, #f-szabfok, paraméter «m» ('\\text{molekula}', 3 állás, min 0; format: v => names[v])

### L2-hotan-04-elso-fotetel
- sor 313, #f-utak, paraméter «u» ('\\text{út}', 3 állás, min 0; format: v => names[v])
- sor 381, #f-folyamat, paraméter «f» ('\\text{folyamat}', 4 állás, min 0; format: v => names[v])

### L2-hotan-05-hoerogepek-masodik-fotetel
- sor 208, #f-terulet, paraméter «s» ('\\text{lépés}', 3 állás, min 0; format: v => names[v])
- sor 351, #f-tiltott, paraméter «c» ('\\text{eset}', 6 állás, min 0; format: v => names[v])
- sor 510, #f-hutofolyam, paraméter «m» ('\\text{gép}', 2 állás, min 0; format: v => names[v])

### L2-mat-01-normalalak-becsles
- sor 251, #f-normal, paraméter «k» ('\\text{példa}', 6 állás, min 0; format: v => String(Math.round(v) + 1) + '.')

### L2-mat-02-linearis-fuggveny-egyenletrendszer
- sor 250, #f-skala, paraméter «k» ('\\text{1 négyzet}', 3 állás, min 0; format: v => ['500', '1000', '2500'][v] + ' Ft')

### L2-mat-07-radian-egysegkor
- sor 373, #f-inverz, paraméter «m» ('\\text{függv.}', 2 állás, min 0; format: v => v ? 'koszinusz' : 'szinusz')

### L2-mech-07-dinamikai-feladatok
- sor 140, #f-surlirany, paraméter «v» ('\\vec v', 2 állás, min 0; format: v => v ? 'lejtőn le' : 'lejtőn fel')

### L2-mech-12-energiamegmaradas-utkozesek
- sor 428, #f-utk, paraméter «k» ('\\text{ütközés}', 2 állás, min 0; format: v => v ? 'rugalmas' : 'rugalmatlan')

### L2-mech-13-merev-test-egyensuly
- sor 446, #f-fajtak, paraméter «c» ('\\text{szög}', 3 állás, min -1; format: v => v > 0 ? 'S fölött' : v < 0 ? 'S alatt' : 'S-ben')

### L2-meres-01-meresi-hibak
- sor 438, #f-surusegsav, paraméter «k» ('\\text{beosztás}', 3 állás, min 0; format: v => ['0,5', '1', '2'][v])

### L2-modern-01-foton-atommodellek
- sor 178, #f-rutherford, paraméter «m» ('\\text{modell}', 2 állás, min 0; format: v => v ? 'Rutherford' : 'Thomson')
- sor 279, #f-foto, paraméter «m» ('\\text{fém}', 3 állás, min 0; format: v => FEMEK[v].n)
- sor 504, #f-szinkep, paraméter «el» ('\\text{elem}', 4 állás, min 0; format: v => VONALAK[v].n)

### L2-modern-02-atommag-radioaktivitas
- sor 305, #f-konnyu, paraméter «r» ('\\text{reakció}', 3 állás, min 0; format: v => ['D + T', 'D + D', '3 He-4 → C-12'][v])
- sor 853, #f-negyzet, paraméter «n» ('\\text{távolság}', 3 állás, min 1; format: v => (v === 1 ? '' : v) + 'r')

### L2-opt-01-geometriai-optika
- sor 167, #f-felhenger, paraméter «d» ('\\text{irány}', 2 állás, min 0; format: v => v ? 'üvegből levegőbe' : 'levegőből üvegbe')
- sor 593, #f-lencse, paraméter «L» ('\\text{lencse}', 2 állás, min 0; format: v => v ? 'szóró (f = −3 cm)' : 'gyűjtő (f = 3 cm)')
- sor 602, #f-tukor, paraméter «M» ('\\text{tükör}', 2 állás, min 0; format: v => v ? 'domború (f = −3 cm)' : 'homorú (f = 3 cm)')

### L2-rezg-01-harmonikus-rezges
- sor 457, #f-csill, paraméter «k» ('\\text{fajta}', 2 állás, min 0; format: v => v ? 'súrlódás' : 'közegellenállás')
- sor 514, #f-rez, paraméter «c» ('\\text{csillapítás}', 3 állás, min 1; format: v => ['gyenge', 'közepes', 'erős'][v - 1])

### L2-rezg-02-mechanikai-hullamok-hang
- sor 258, #f-reflex, paraméter «e» ('\\text{vég}', 2 állás, min 0; format: v => (v ? 'szabad' : 'rögzített'))
- sor 389, #f-allo, paraméter «n» ('n', 5 állás, min 1; format: v => v + (v === 1 ? '  (λ = 2L)' : '  (λ = 2L/' + v + ')'))
- sor 391, #f-allo, paraméter «k» ('\\text{összetevők}', 2 állás, min 0; format: v => (v ? 'látszanak' : 'rejtve'))

### L3-csill-02-asztrofizika
- sor 249, #f-hr, paraméter «ut» ('\\text{a Nap útja}', 5 állás, min 0; format: v => ['rejtve', '1. vörös óriás', '2. héliumfúzió', '3. újra óriás', '4. fehér törpe'][v])

### L3-elek-02-kondenzatorok-rc-kor
- sor 206, #f-kor, paraméter «m» ('\\text{kapcsoló}', 2 állás, min 1; format: v => v === 1 ? '1 (töltés)' : '2 (kisülés)')
- sor 247, #f-lepes, paraméter «h» ('\\Delta t', 4 állás, min 0; format: v => ['τ', 'τ/2', 'τ/4', 'τ/10'][v])
- sor 318, #f-rc, paraméter «m» ('\\text{folyamat}', 2 állás, min 0; format: v => v ? 'kisülés' : 'töltés')

### L3-elek-03-halozatok-meromuszerek
- sor 156, #f-kocka, paraméter «k» ('\\text{eset}', 3 állás, min 0; format: v => ['él', 'lapátló', 'testátló'][v])
- sor 851, #f-hid5j, paraméter «j» ('\\text{hurok}', 3 állás, min 1; format: v => 'J' + ['₁', '₂', '₃'][v - 1])

### L3-elek-06-magneses-mezo-forrasai
- sor 520, #f-hiszterezis, paraméter «m» ('\\text{anyag}', 2 állás, min 0; format: v => v ? 'kemény' : 'lágy')

### L3-elek-07-indukcio-onindukcio
- sor 392, #f-rlki, paraméter «k» ('\\text{állapot}', 2 állás, min 0; format: v => ['zárva', 'nyitás után'][Math.round(v)])
- sor 431, #f-faraday, paraméter «k» ('\\text{állapot}', 4 állás, min 0; format: v => ['nyitva', 'bekapcsolás', 'állandó áram', 'kikapcsolás'][Math.round(v)])

### L3-elek-08-valtakozo-aram
- sor 181, #f-elem, paraméter «e» ('\\text{elem}', 3 állás, min 0; format: v => EL.name[Math.round(v)])

### L3-elek-10-felvezetok
- sor 150, #f-anyagok, paraméter «k» ('\\text{anyag}', 4 állás, min 0; format: v => ['réz', 'germánium', 'szilícium', 'gyémánt'][v])
- sor 278, #f-adalek, paraméter «k» ('\\text{adalék}', 2 állás, min 0; format: v => ['foszfor (n)', 'bór (p)'][v])
- sor 279, #f-adalek, paraméter «st» ('\\text{állapot}', 2 állás, min 0; format: v => ['kötött', 'ionizált'][v])
- sor 340, #f-lyuk, paraméter «s» ('\\text{lépés}', 6 állás, min 0; format: )
- sor 486, #f-munkapont, paraméter «k» ('\\text{elem}', 3 állás, min 0; format: v => ['Si-dióda', 'piros LED', 'kék LED'][v])
- sor 535, #f-egyen-kor, paraméter «k» ('\\text{kapcsolás}', 2 állás, min 0; format: v => ['egyutas', 'Graetz-híd'][v])
- sor 536, #f-egyen-kor, paraméter «c» ('C', 2 állás, min 0; format: v => ['nincs', 'van'][v])

### L3-hotan-01-idealis-gaz-folyamatok
- sor 52, #f-molekula, paraméter «m» ('\\text{molekula}', 4 állás, min 0; format: v => M[v].name)
- sor 303, #f-adiabata, paraméter «g» ('\\text{gáz}', 3 állás, min 0; format: v => G[v].n + ', κ = ' + Fig.huText(G[v].k, 2))
- sor 619, #f-ketkamra, paraméter «s» ('\\text{állapot}', 2 állás, min 0; format: v => v ? 'vég' : 'kezdet')

### L3-hotan-03-gozok-fazisok
- sor 71, #f-parolgas, paraméter «T» ('\\text{hőmérséklet}', 3 állás, min 1; format: v => ['alacsony', 'közepes', 'magas'][v - 1])
- sor 371, #f-fazis, paraméter «u» ('\\text{folyamat}', 5 állás, min 0; format: v => v === 0 ? '–' : v + '.')

### L3-mat-01-vektorszorzatok
- sor 341, #f-kereszt, paraméter «ord» ('\\text{sorrend}', 2 állás, min 0; format: v => v ? 'b × a' : 'a × b')

### L3-mat-02-valtozasi-sebesseg-terulet
- sor 210, #f-csik, paraméter «m» ('\\text{magasság}', 3 állás, min 0; format: v => ['bal szél', 'közép', 'jobb szél'][Math.round(v)])

### L3-mat-03-exponencialis-logaritmus
- sor 456, #f-semilog, paraméter «s» ('\\text{skála}', 2 állás, min 0; format: v => v ? 'logaritmikus' : 'lineáris')

### L3-mat-04-trigonometria-kozelitesek
- sor 578, #f-binom, paraméter «k» ('n', 6 állás, min 0; format: k => ['−2', '−1', '−1/2', '1/2', '2', '3'][k])

### L3-meres-01-adatelemzes-linearizalas
- sor 77, #f-hiszt, paraméter «k» ('n', 4 állás, min 0; format: v => ['20', '50', '200', '1000'][v])
- sor 142, #f-atlagok, paraméter «k» ('n', 4 állás, min 0; format: v => ['1', '4', '16', '64'][v])
- sor 271, #f-tl, paraméter «s» ('\\text{ábrázolás}', 3 állás, min 0; format: v => ['T – l', 'T² – l', 'nagyítás'][v])
- sor 388, #f-kepler, paraméter «s» ('\\text{tengelyek}', 2 állás, min 0; format: v => v ? 'log-log' : 'lineáris')
- sor 468, #f-csill, paraméter «s» ('\\text{skála}', 2 állás, min 0; format: v => v ? 'fél-log' : 'lineáris')
- sor 528, #f-kiugro, paraméter «s» ('\\text{gyanús pont}', 3 állás, min 0; format: v => ['benne hagyva', 'elhagyva', 'újramérve'][v])

### L3-modern-01-specialis-relativitas
- sor 336, #f-muon, paraméter «k» ('v/c', 5 állás, min 0; format: k => ['0,9', '0,95', '0,99', '0,995', '0,998'][k])

### L3-modern-02-kvantumfizika-alapjai
- sor 355, #f-ketres, paraméter «w» ('\\text{melyik rés?}', 2 állás, min 0; format: v => v ? 'mérjük' : 'nem mérjük')

### L3-modern-03-atomfizika
- sor 367, #f-felho, paraméter «o» ('\\text{állapot}', 4 állás, min 0; format: v => ORB[v].name)

### L3-modern-04-magfizika
- sor 211, #f-ezust, paraméter «s» ('\\text{lépés}', 3 állás, min 0; format: v => ['mért pontok', '1) hosszú', '2) rövid'][v])

### L3-opt-01-lekepezes-optikai-eszkozok
- sor 135, #f-ketlencse, paraméter «b» ('\\text{2. lencse}', 2 állás, min 0; format: v => v ? 'szóró (f₂ = −3 cm)' : 'gyűjtő (f₂ = 3 cm)')
- sor 357, #f-tavcso, paraméter «g» ('\\text{típus}', 2 állás, min 0; format: v => v ? 'Galilei' : 'Kepler')
- sor 666, #f-lencsehiba, paraméter «m» ('\\text{hiba}', 2 állás, min 0; format: v => v ? 'kromatikus' : 'szférikus')

### L3-opt-02-hullamoptika
- sor 121, #f-szinkep, paraméter «s» ('\\text{forrás}', 4 állás, min 0; format: v => ['fehér', 'hidrogén', 'nátrium', 'higany'][v])
- sor 191, #f-reteg, paraméter «e» ('\\text{eset}', 3 állás, min 0; format: v => FILM[v].name)

### L3-rezg-01-rezgesek-dinamikaja
- sor 431, #f-csill, paraméter «s» ('\\text{csillapítás}', 6 állás, min 0; format: v => ['nagyon gyenge', 'gyenge', 'közepes', 'erős', 'nagyon erős', 'túl erős'][v])
- sor 432, #f-csill, paraméter «k» ('\\text{fajta}', 2 állás, min 0; format: v => v ? 'súrlódás' : 'közegellenállás')
- sor 501, #f-rezgorbe, paraméter «c» ('\\omega_0\\tau', 5 állás, min 0; format: v => ['2', '4', '8', '16', '∞'][v])

### L3-rezg-02-hullamok-doppler
- sor 178, #f-kad, paraméter «m» ('\\text{vonalak}', 2 állás, min 0; format: v => (v ? 'be' : 'ki'))
- sor 375, #f-allo, paraméter «o» ('\\text{összetevők}', 2 állás, min 0; format: v => (v ? 'be' : 'ki'))

### L4-mat-03-elsorendu-differencialegyenletek
- sor 352, #f-lanc, paraméter «r» ('\\lambda_2/\\lambda_1', 6 állás, min 0; format: v => ['0,5', '1', '2', '3', '5', '10'][v])

