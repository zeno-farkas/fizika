# Tennivalók

Későbbre félretett ötletek. Ha egy tétel elkészül, töröljük innen; a részletek a commitüzenetben vannak.

## Gázszimulációs ábrák

A 2026. decemberi felmérésből maradtak. Az ottani 1–7. javaslat külön készül: könnyű és nehéz molekulák, hártyás energiacsere, levegőoszlop, hirtelen vagy lassú összenyomás, izochor és izobár melegítés, szabad úthossz, egyenlőtlen testek. A jelölés: [ráfordítás / érték 1–5]. S: csak ábramunka, M: kis motorbővítés is kell, L: nagy motormunka.

Általános korlát: az L1-hotan-01, az L1-hotan-03 és az L4-hotan-02 már 2–3 gázábrát visel. Ott új állás vagy választáskor (lustán) kiszámolt ábra jöhet, újabb futó ábra nem.

### Csak ábramunka (S)

- **Hangimpulzus: Newton vagy Laplace?** [S/4], L4-rezg-02, új ábra. Hosszú, keskeny csatorna. A dugattyú egyszer gyorsan benyom, az x–t sűrűségtérképen a sűrűsödés csíkja a Laplace-féle √(κkT/m) sebességgel fut, nem a Newton-félével. Hőmérséklet-választóval a meredekség √T szerint nő.
  - A sebesség csak akkor helyes, ha a szabad úthossz jóval kisebb az impulzus szélességénél.
  - Ehhez sűrű gáz kell (kb. 1200 gömb vagy több). Ott a nem ideális viselkedés 10–20 %-kal növeli c-t, ezért a `Gas.theory3.bmcsl` alapján kalibrálni kell.
- **Fűtött kemence kis lyukkal** [S/3], L4-hotan-02 g-effuzio, új állás. Egyféle gáz, a bal kamra fala 330 K, a jobbé 273 K. Állandósult állapotban p_bal/p_jobb ≈ √(330/273) ≈ 1,10. Ez a gyakorló feladat meglepő válasza.
  - A nyomászaj kb. 2 %, ezért legalább 20 s átlag kell.
  - Széles nyílással az arány 1 felé tart, de csak tendenciaként szabad állítani.
- **Légoszlop: átlagmagasság és helyzeti energia** [S/3], L4-hotan-02 g-baro, új kijelzők: fajtánként h̄/H és ⟨mgh⟩/kT. A nehéz molekulák lejjebb vannak, mégis mindkét fajtánál ⟨E_h⟩ ≈ kT.
  - A doboz 4H magas, ezért a csonkított elméleti érték kell (h̄ ≈ 0,93H).
- **Gáztörvények a modellben** [S/3], L2-hotan-02, új ábra. A Boyle- és a Gay-Lussac-törvény lépcsőzetes pontokból épül fel, és egy könnyű/nehéz kapcsolóval látszik az Avogadro-törvény is. A kezdőállapotot 100 kPa-ra és 300 K-re kalibráljuk, mint a g-ozmozis ábrán.
  - A 0 K-es metszéspont részben körkörös: csak úgy szabad bemutatni, hogy „a törvények ütközésekből jönnek ki”.
- **Ehrenfest-modell valódi gázzal** [S/3], L5-hotan-02, új ábra. Lyukas fal mellett n/N = ½ + ½e^{−2νt}, a ν az átjutásszámlálókból illesztés nélkül jön. Fal nélkül a bal oldali molekulaszám hisztogramja √N/2 szélességű.
  - Átfed az L2-hotan-05 f-keveredes ábrájával, ezért a mennyiségi egyezésre kell a hangsúlyt tenni.
  - Hosszú, előre kiszámolt futást kér.
- **Hőtágulás dugattyú alatt** [S/2], L1-hotan-02, új ábra. Vízszintes „fecskendő” állandó külső erővel, a falak a vízfürdő hőmérsékletén vannak.
  - Az f-lufi mellett kevés újat ad.
  - Könnyű/nehéz gáz kapcsoló ne legyen benne: L1-en ütközik a „melegebb = gyorsabb” képpel.

### Kis motorbővítéssel (M)

- **Degeneráció: a nagyobb tér legyőzi a Boltzmann-faktort** [M/4], L5-hotan-02. Potenciállépcső választja el a kis A részt (V/10, energia 0) és a nagy B részt (9V/10, energia ε). Az ln(N_B/N_A) az ε/kT függvényében egyenes, a tengelymetszete ln 9.
  - Kell hozzá a potenciállépcső-sík (lásd lent).
- **Párolgási hűlés valódi vonzással** [M/3], L1-hotan-04. Az L1-hotan-01 Lennard-Jones-cseppje termosztát nélkül. Szél állásban a tetőt elérő molekulák eltűnnek, és a folyadék hűl.
  - Kell hozzá a közös LJ-modul (lásd lent).
  - 40–80 részecskénél a hőmérő zajos, a hőmérsékletet hangolni kell.
- **Dinamikus egyensúly zárt edényben** [M/3], L3-hotan-03 f-parolgas. A mostani előírt mozgású ábra helyett valódi LJ-folyadék és gőze.
  - Kell hozzá a közös LJ-modul, cellaráccsal kb. 150 részecskéhez.
  - Síkban keskeny a folyadék–gőz hőmérséklet-ablak, kevés a gőzmolekula, nagy a zaj.
- **Molekuláris Carnot-gép** [M/3], L3-hotan-02, az f-carnot mellé. A falak lépésenként termikusra vagy visszaverőre váltanak. A mért η összevethető az 1 − T_h/T_m-mel, gyors dugattyúval a Carnot-érték alá esik.
  - Motorbővítés nem kell, de a vezérlés hosszú ábrakód.
  - 600–1000 gömb kell, egy lassú ciklus kb. egy perc, hosszú előszámolással.
- **A kiszökő molekulák 2kT energiát visznek** [M/3], L4-hotan-02 g-effuzio. Új kijelző a lyukon átjutók átlagenergiájára (2,0 kT a bent levők 1,5-ével szemben). Egy új állásban a hőszigetelt kamra kiürül, és a hőmérséklete (N/N₀)^{1/3} szerint csökken.
  - Kell hozzá az áthaladási energiaszámláló és az elnyelő fal.
- **Gőznyomás energiagát-modellből** [M/3], L5-hotan-01. Egy −ε mélységű gödör tartja a „folyadékot”. Az ln p – 1/T egyenes meredekségéből ε kiolvasható.
  - Kell hozzá a potenciállépcső-sík.
  - Az energiagát modelljeként kell bemutatni, nem folyadékként.
- **Viszkozitás, Couette-áramlás** [M/3], L4-hotan-02. Egy álló és egy csúszó termikus fal között lineáris sebességprofil alakul ki. Kétszeres sűrűségnél ugyanaz az η jön ki: ez Maxwell meglepő nyomásfüggetlensége.
  - Kell hozzá a csúszó termikus fal.
  - Előre kell számolni, mert a lecke futó ábráinak kerete kimerült.

### Nagy motormunka (L)

- **Valódi kondenzáció, van der Waals-gáz molekulákból** [L/5], L5-hotan-01, az f-vdw mellé. Négyzetes potenciálgödörrel izoterm összenyomásnál cseppek képződnek, és a p(V) közel vízszintes p_tel-nél. Ugyanez kellene az L3-hotan-03 f-henger pontos változatához is.
  - Kb. 1–2 hét munka és validálás.

### Motorbővítések, amelyekre a fentiek épülnének

- **Potenciállépcső-sík** (M, 2–4 nap tesztekkel): visszaver, ha ½mv_x² < ε, különben a v_x-et átskálázza; az ε bekerül az energiába. A lyukas fal áthaladási eseményére épülhet.
- **Energiaszámláló a lyukon való áthaladáskor** (S): néhány sor és egy teszt.
- **Elnyelő fal** (S–M): a molekulák „parkoltatása”.
- **Csúszó termikus fal** (M): érintőleges lendületszámláló és sebességprofil kell hozzá. Teszt a merevgömb-értékre: η = (5/16d²)√(mkT/π).
- **Közös Lennard-Jones-modul az L1-hotan-01 partSim kódjából** (M): kikapcsolható termosztát, elnyelő tető, cellarács, lusta előszámolás.
- **Négyzetes potenciálgödör** a gas.js-ben (L).
- Nem ajánlott:
  - kétoldali tömeges válaszfal (M–L, egyetlen ábráért nem éri meg);
  - nehézségi erő oszlopokkal vagy lyukas fallal együtt (L: Drude-modell, felhajtóerő);
  - fajtánkénti falnyomás (S, de kevés haszna van).

### Elvetett ötletek, hogy ne vegyük elő újra

Ezek mind félrevezetők vagy előfeltétel nélküliek:
- Drude-modell (L5-elek-04);
- párolgás gravitációs analógiával (L1-hotan-04);
- gázmodelles Fourier-ábra az L3-hotan-04-ben (az előfeltétel-láncában nincs kinetikus gázelmélet);
- Couette-áramlás az L3-mech-08-ban;
- fűtött nyitott szoba (termikus transzspiráció);
- termosz-vákuumrés az L1-hotan-03-ban;
- hang L1-en;
- Perrin-mérés;
- Maxwell-démon;
- b = 4 × saját térfogat mérése.
