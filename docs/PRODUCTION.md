# A leckegyártás folyamata

Ez a dokumentum a koordinátornak (embernek vagy a fő Claude-munkamenetnek) szól: hogyan készülnek a leckék nagy tételekben a Workflow eszközzel, mit kell tenni egy megszakadt futás után, és mikor számít egy tétel lezártnak. A leckék tartalmi és formai szabályait a [`AUTHORING.md`](AUTHORING.md), a tanterv elveit a [`CURRICULUM.md`](CURRICULUM.md) írja le.

Az út röviden: `data/curriculum.json` → **munkafolyamat** (`tools/workflows/lessons.js`: író → 3 lektor → javító) → `tools/check.mjs` → **`tools/mark-ready.mjs`** (→ `data/status.json` → `tools/build.mjs` → `assets/js/curriculum.js`) → commit.

## 1. Az eszközök

### 1.1 A munkafolyamat: `tools/workflows/lessons.js`

A Workflow eszköz szkriptje; `scriptPath`-ként adjuk meg (abszolút úttal). A szkript 10. sorában a `ROOT` a fő munkafa abszolút útja (`/media/3TB/Zeno/Fizika`); az ügynökök ebben a fában dolgoznak.

Leckénként egy csővezeték fut:
1. **író** (`write:<id>`) – megírja a `lessons/<szint>/<id>.html` fájlt, és a `check.mjs --figs --shot` futtatásáig javítja;
2. **három független lektor** párhuzamosan (`review-physics:<id>`, `review-prereq:<id>`, `review-visual:<id>`) – fizikai és matematikai helyesség; előfeltételek és didaktika; ábrák és megjelenés. Nem módosítják a fájlt, `{issues:[{severity, where, problem, fix}], verdict, note}` alakban válaszolnak; a `verdict` értéke `pass` (kiadható, legfeljebb low), `minor` (van medium, nincs high) vagy `major` (van high), a `note` rövid összegzés;
3. **javító** (`fix:<id>`) – ha van bármilyen észrevétel, vagy ha az író utolsó check-futása nem volt hibátlan (`checkPassed: false`; ilyenkor egy high súlyú „futtasd a check-et, amíg ✓” tétel kerül a lista elejére, észrevétel nélkül is). Minden észrevételt megkap (a low súlyúakat is); a high és a medium tételeket kötelezően javítja, amit kihagy, azt indokkal az `unresolved`-ba írja.

Az író és a javító (és a recheck) válasza: `{summary, checkPassed, exercises, figures, frameworkNotes, curriculumNotes, unresolved}`:
- `exercises` és `figures`: a végső fájlban a feladatok és az ábrák száma;
- `frameworkNotes`: csak új keretrendszer-hiba (assets/, tools/, docs/);
- `curriculumNotes`: tantervi észrevétel (hiányzó előfeltétel-él, máshol tanított fogalom, jelölési ütközés);
- `unresolved`: a kihagyott tételek, mindegyik `"SKIPPED: <hol> – <ok>"` alakban.

A futás eredménye: `{lessons: [{id, writer, writerCheckPassed, writerNotes, writerCurriculumNotes, writerUnresolved, exercises, figures, issues, high, medium, verdicts, fix, checkPassed, fixNotes, fixCurriculumNotes, fixUnresolved}], rechecks: [{id, recheck}]}`. Ha a javító lefutott, az `exercises`/`figures` az övé.

A közös utasítás (`COMMON`) két állandó blokkot tartalmaz. Az `ALREADY_FIXED` sorolja fel, mi javított és elérhető már a keretrendszerben („használd, ne kerüld meg, ne jelentsd újra”). Az „ISMERT, MÉG NYITOTT” rész a még nem javított hiányokat sorolja fel, a megkerülésükkel együtt. Ha egy nyitott hiányt javítunk, a sora átkerül az `ALREADY_FIXED`-be. A szkriptben ezen felül szerepel:
- a data-key-szabály (az író és a javító promptjában);
- L3-tól a forrásszabály: valódi versenyfeladat csak WebSearch/WebFetch-csel ellenőrzött `data-tag` forrással jöhet, különben `data-tag="klasszikus"`. A fizikai lektor L3-tól a forrásmegjelölések hitelességét is ellenőrzi. 2026-11-től ellenőrzöttnek számít az is, ha a feladat megvan a helyi `sources/` gyűjteményben (`sources/search.py`, lásd AUTHORING.md, 6. fejezet, „Helyi versenyforrások”). Ezt az AUTHORING.md-n keresztül a futó ügynökök is látják; a `lessons.js` `SOURCES` szövegébe a következő futás előtt kerül be;
- az előfeltétel-lektor súlyossági szabálya: amit semmilyen korábbi lecke nem tanít, az high; amit egy korábbi, de az előfeltétel-láncon kívüli lecke tanít, az medium, a javítása helyi magyarázat vagy egy `curriculumNotes` él.

**Argumentumok** (`args`):

```json
{
  "lessons": [
    { "id": "L3-mech-01-relativ-mozgas", "level": "L3", "wave": 1 },
    { "id": "L3-mech-03-gyorsulo-rendszerek", "level": "L3", "wave": 2 }
  ],
  "fixOnly": [
    { "id": "L1-mech-02-egyenletes-mozgas", "level": "L1",
      "issues": ["ERROR labelOverlap f-ketjarmu: «t (s)» tengelyfelirat ütközik «B»-vel …"] },
    { "id": "L2-mech-04-hajitasok", "level": "L2" }
  ],
  "extraGuidance": "SZINT-ÚTMUTATÓ (L3, …): …"
}
```

- **`lessons`** – az új leckék, mindegyik a teljes csővezetéken megy át. A **`wave`** (hullám) a tételen belüli előfeltétel-mélység: a *w.* hullám írói csak akkor indulnak, ha a *(w−1).* hullám összes írója végzett. Így a tételen belüli előfeltétel-leckék fájljai már léteznek, és az író átveheti a jelöléseiket. Szabály: egy lecke hulláma legyen nagyobb, mint a tételen belüli összes (közvetlen vagy tranzitív) előfeltételéé; a tételen kívüli előfeltételek nem számítanak. Ha nincs `wave`, minden lecke a 0. hullámba kerül, és egyszerre indul. Kevés hullám (2–3) elég: a hullámon belül minden párhuzamos.
- **`fixOnly`** – már megírt leckék önálló javító köre (`recheck:<id>`), lektorálás nélkül, párhuzamosan a fő csővezetékkel. Az `issues` elemei lehetnek szövegek (a szkript medium súlyú, „check.mjs / keretrendszer-frissítés” helyű tétellé alakítja őket, egy szabványos javítási tippel), vagy kész `{severity, where, problem, fix}` objektumok. Ha az `issues` hiányzik, egy alapértelmezett tétel kerül bele: „a keretrendszer frissült, futtasd a check.mjs --figs --shot-ot, és javíts minden jelzett hibát”. Ide kerülnek a keretrendszer-változás után újraellenőrzendő leckék, és azok, amelyek új előfeltétel-élt kaptak.
- **`extraGuidance`** – minden ügynök közös utasításának (`COMMON`) végére fűzött szöveg: a szintre szabott útmutató (célcsoport, mire építhet, hossz, stílus).

**A gyorsítótár.** Egy lépés kulcsa a promptjából és a sémájából számolt hash. A szkript szövege (a `COMMON`, a lencsék, a `fixPrompt`, a `DONE`/`ISSUES` séma) és az argumentumok (`extraGuidance` is, mert a `COMMON` része) tehát mind a kulcs részei: ha bármelyik megváltozik, folytatáskor az érintett lépések újra lefutnak. Az ügynökök a `docs/AUTHORING.md`-t, a `tools/check.mjs`-t, a `tools/prior.mjs`-t, az `assets/js/fig.js`-t és a `data/curriculum.json`-t futás közben olvassák, ezek a kulcsnak nem részei – módosításuk biztonságos (csak a később induló ügynököket érinti).

### 1.2 A státuszkapu: `data/status.json` és `tools/mark-ready.mjs`

A `data/status.json` alakja `{"<lecke-id>": "ready"}`; ami nincs benne, az tervezett (planned). A `tools/build.mjs` ebből számolja a lecke `available` mezőjét: csak a ready **és** létező lecke jelenik meg elérhetőként, csak arra mutat link (a lecke szövegében kézzel írt, készülő leckére mutató linket a core.js futáskor „készül” feliratra cseréli; a check.mjs ezekre figyelmeztet). Így a lektorálatlan vázlatok nyugodtan commitolhatók.

A `status.json`-t kézzel nem szerkesztjük; csak a `mark-ready.mjs` írja:

```bash
node tools/mark-ready.mjs [--unmark] [--journal <journal.jsonl>] <id|id-előtag>...
node tools/mark-ready.mjs --journal ~/.claude/projects/…/wf_e00ec9c8-91d/journal.jsonl L2-
```

- Az azonosítók feloldása: pontos id, különben id-előtag (az `L2-` az összes L2 leckét jelenti).
- Egy lecke csak akkor lesz ready, ha a fájlja létezik, és a `check.mjs --json` szerint hibátlan (`ok:true`).
- **`--journal`**: ezen felül a munkafolyamatnak végig kellett mennie rajta: van `fix:<id>` eredmény, vagy mindhárom `review-*:<id>` eredmény megvan, és egyikben sincs high vagy medium észrevétel. Tétel lezárásakor mindig ezzel futtatjuk.
- **`--unmark`**: visszavonás (a lecke újra planned).
- A végén rendezett kulcsokkal kiírja a `status.json`-t, lefuttatja a `build.mjs`-t, és táblázatot ír (`ready` / `kihagyva` + ok).

A `node tools/build.mjs` kimenete: `curriculum.js: 176 lecke, ebből N kész (ready), M vázlat (planned, de a fájl létezik).` Ha egy ready leckének nincs fájlja, vagy a `status.json` ismeretlen azonosítót tartalmaz, 1-es kóddal lép ki.

### 1.3 Munkafájlok: `data/_work/`

A `tmp/` mappa a gitben figyelmen kívül marad, ezért ami egy futás folytatásához vagy utólagos feldolgozásához kell, az a **verziókezelt** `data/_work/` mappába kerül:

| Fájl | Tartalom |
|---|---|
| `<futás>-args.json` | a futás pontos argumentumai (az L2-é történeti okból `l2args.json`) |
| `reviews-<tétel>.json` | a naplóból kimentett író-összefoglalók, lektori észrevételek és javítások leckénként |
| `<tétel>-partial/` | megszakadt írók félkész vázlatainak biztonsági másolata (a folytatott író elölről kezdi és felülírja a fájlt) |

### 1.4 A futás naplója

A Workflow eszköz minden futás lépéseit naplózza:
`~/.claude/projects/<projekt-mappa>/<munkamenet-id>/subagents/workflows/<futás-id>/journal.jsonl`
(a fő munkafánál a projekt-mappa `-media-3TB-Zeno-Fizika`). Folytatáskor a napló ugyanebbe a fájlba íródik tovább. Soronként egy JSON-rekord; a minket érdeklő két típus:

```json
{"type":"started","key":"v2:5d4f…","agentId":"afac…","label":"write:L2-mat-01-normalalak-becsles","phase":"Write"}
{"type":"result","key":"v2:5d4f…","agentId":"afac…","result":{"summary":"…","checkPassed":true,"frameworkNotes":"…"}}
```

A `result` a `key` alapján kapcsolódik a `started` rekordhoz, és annak a `label`-je mondja meg, melyik lépés és melyik lecke (`write:` / `review-physics:` / `review-prereq:` / `review-visual:` / `fix:` / `recheck:` + id). Egy `started` rekord eredmény nélkül: a lépés elindult, de nem fejeződött be.

Kimentés és állapottáblázat (a szkriptet ideiglenes fájlként, a `tmp/` alá tedd):

```js
// node tmp/journal-dump.mjs <journal.jsonl> data/_work/reviews-<tétel>.json
import fs from 'node:fs';
const [journal, out] = process.argv.slice(2);
const label = {}, res = {};
for (const line of fs.readFileSync(journal, 'utf8').split('\n')) {
  let d; try { d = JSON.parse(line); } catch { continue; }
  if (d.type === 'started') label[d.key] = d.label;
  else if (d.type === 'result' && label[d.key]) res[label[d.key]] = d.result;
}
const by = {};
for (const lab of new Set(Object.values(label))) {
  const [stage, id] = lab.split(':');
  const e = by[id] ||= { reviews: {} };
  const r = res[lab];
  if (stage.startsWith('review-')) e.reviews[stage.slice(7)] = r ?? null;
  else e[stage] = r ? (r.summary ?? r) : null;   // null = elindult, de nincs eredmény
}
fs.writeFileSync(out, JSON.stringify(by, null, 1));
const n = f => Object.values(by).filter(f).length;
console.log(`megírva: ${n(e => e.write)}, mindhárom lektor kész: ${n(e => Object.values(e.reviews).filter(Boolean).length === 3)}, javítva: ${n(e => e.fix)}, író megszakadt: ${n(e => 'write' in e && !e.write)}, recheck: ${n(e => e.recheck)}`);
for (const [id, e] of Object.entries(by))
  console.log(id.padEnd(48), e.write ? 'W' : '-', ['physics', 'prereq', 'visual'].map(k => e.reviews[k] ? k[0] : '-').join(''), e.fix ? 'F' : '-', e.recheck ? 'R' : '');
```

## 2. Futás előtt

1. **Tételméret: 15–20 lecke.** Egy témakör vagy 1–2 hullám egy szinten belül. Egész szintet egy futásban nem indítunk: egy futásnak bele kell férnie egy használati keretbe, és a kisebb tétel megszakadás esetén kevesebb munkát érint.
2. **Előfeltételek.** A tétel leckéinek tételen kívüli előfeltételei legyenek ready állapotban (`node tools/prior.mjs <id>` mutatja, melyik előfeltételnek van már fájlja).
3. **Hullámok.** Számold ki a `wave` értékeket a tételen belüli előfeltétel-mélységből (1.1).
4. **`fixOnly`.** Vedd fel a keretrendszer-változás után újraellenőrzendő és az új előfeltétel-élt kapott leckéket.
5. **`extraGuidance`.** Írd meg a szintre szabott útmutatót (az előző szint futásának szövegéből kiindulva).
6. **Az argumentumok mentése.** Írd ki őket a `data/_work/<futás>-args.json` fájlba, és commitold.
7. **Próbafutás**, ha a `lessons.js` változott: egy tervezett leckén, mielőtt a tétel indul. Előtte két szintaxis-ellenőrzés fusson le. Az egyik a `node --check tools/workflows/lessons.js`. A másik a szkript törzsét úgy elemzi, ahogy a Workflow futtatja (felső szintű `await` és `return`):
   ```bash
   node -e 'const s=require("fs").readFileSync("tools/workflows/lessons.js","utf8").replace(/^export\s+const meta/m,"const meta");new (Object.getPrototypeOf(async function(){}).constructor)("args","agent","pipeline","parallel","log",s);console.log("ok")'
   ```
8. **Indítás:** `Workflow({scriptPath: '/media/3TB/Zeno/Fizika/tools/workflows/lessons.js', args: <az args fájl tartalma>})`.
9. **Memória, azonnal.** Az indítás után rögtön írd be a projektmemóriába: a futás azonosítóját (`wf_…`), a `scriptPath`-t, az args fájl helyét, és hogy „a futás végéig a `lessons.js`-t és az argumentumokat TILOS módosítani; az AUTHORING.md, a check.mjs és a prior.mjs módosítása biztonságos”. Így egy új munkamenet is pontosan folytatni tudja a futást.

Futás közben a fő munkafa maradjon stabil az ügynököknek: keretrendszer-munka külön git-munkafán (`git worktree add ../Fizika-sibling sibling`) folyik, és csak a futás után olvasztjuk be.

## 3. Ha a futás megszakad

Megszakadhat a használati keret kimerülése, a munkamenet összeomlása vagy kézi leállítás miatt. A cél: a kész lépéseket ne kelljen megismételni.

1. **A `lessons.js`-hez és az argumentumokhoz ne nyúlj.** Bármelyik változása új hash-t ad, és a kész lépések is újra lefutnának.
2. **Állapotfelmérés a naplóból.** Futtasd a fenti kimentő szkriptet. Az állapottáblázat megmondja, hány lecke készült el, hánynál van meg mindhárom lektor, hány javítás futott le, hány író szakadt meg és hány lépés nem is indult.
3. **Az észrevételek mentése:** a szkript a `data/_work/reviews-<tétel>.json` fájlba írja őket.
4. **A félkész vázlatok mentése.** A megszakadt írók fájljait (van fájl, de nincs `write:` eredmény) másold a `data/_work/<tétel>-partial/` mappába.
5. **Commit.** A kész írók vázlatai commitolhatók: a `status.json` miatt planned állapotban maradnak, és sehol nem jelennek meg késznek. Commitold a `data/_work/` fájljait is. A megszakadt írók fájljait a `lessons/` alatt ne commitold: a folytatás úgyis újraírja őket.
6. **Közös fájlok javítása külön commitban.** Amit a `frameworkNotes`-ok eddig jeleztek (AUTHORING.md, check.mjs, prior.mjs, core.js, fig.js-hiba), azt most lehet javítani, külön commitban – a `lessons.js`-t soha.
7. **Memória frissítése:** a futás azonosítója, a `scriptPath`, az args fájl, az állapot (pl. „29 megírva, 16 lektorálva, 5 író megszakadt”), és hogy a folytatásig mit tilos módosítani.
8. **Folytatás** ugyanazzal a szkripttel és **változatlan** argumentumokkal: `Workflow({scriptPath, resumeFromRunId: 'wf_…', args: <ugyanaz>})`. A kész lépések a gyorsítótárból jönnek, csak az elmaradtak futnak le. A folytatás eredménye mutatja a találatokat; ha egy kész író mégis újra lefut, a szkript vagy az argumentumok megváltoztak – állítsd le, és keresd meg az eltérést (`cmp` a futáskor rögzített szkripttel).

Ha a munkamenetben a Workflow eszköz nem érhető el, a fenti 1–7. lépés akkor is elvégezhető; a folytatás egy új munkamenetből indul a memóriában rögzített adatokkal.

## 4. A tétel lezárása

Ha a futás végzett:

1. **Jelentések osztályozása.** Gyűjtsd ki az írók, a javítók és a recheckek `frameworkNotes`, `curriculumNotes` és `unresolved` mezőit, és osztályozd őket:
   - valódi keretrendszer-hiba → javítás a közös fájlokban (külön commit);
   - hiányzó előfeltétel-él vagy fogalom-áthelyezés → `data/curriculum.json`, és a következő futás `fixOnly` listájába az érintett leckék;
   - téves vagy már javított jelentés → kihagyás.
2. **„Már javítva” lista.** A tétel lezárása után (amikor már nem fut olyan munkafolyamat, amely a gyorsítótárra épít) a `lessons.js` közös utasításának `ALREADY_FIXED` blokkjába kerüljenek be az újonnan javított keretrendszer-hibák (az „ISMERT, MÉG NYITOTT” részből a javítottak sorát töröld, az újonnan talált, megkerülhető hiányokat vedd fel oda) („a keretrendszerben már javítva – ne kerüld meg, ne jelentsd újra”), hogy a következő tétel ügynökei ne kerülgessék és ne jelentsék újra őket.
3. **Az előfeltétel-élek alkalmazása** a `curriculum.json`-ban, utána `node tools/build.mjs` (problémák nélkül).
4. **Kész állapotba tétel:** `node tools/mark-ready.mjs --journal <a futás journal.jsonl-je> <szint- vagy témaelőtag>`. Ami kimarad (`kihagyva`), annak oka a táblázatban van: javítsd kézzel vagy egy `fixOnly` körrel, és futtasd újra.
5. **Build:** `node tools/build.mjs` – a kimenetben a ready leckék száma egyezzen a várttal.
6. **Teljes ellenőrzés:** `node tools/check.mjs` az **összes** leckén; a kilépési kód 0 legyen. Egy keretrendszer-javítás régi leckéket is elronthat, ezért nem elég az új leckéket nézni.
7. **Szemrevételezés.** Nézd meg a nyitóoldalt és néhány új leckét asztali és mobil szélességen, világos és sötét témában (`node tools/check.mjs --shot <fájl>`, a nyitóoldalt böngészőben).
8. **Commit** ezzel az üzenettel: `LN: X új lecke (összesen Y kész)`.
9. **Memória frissítése:** a folytatási utasítások törlése, az új állapot (hány lecke kész szintenként), és mi a következő tétel.

## 5. Javító körök már kész leckéken

A `fixOnly` csatorna önmagában is használható (`lessons: []`): keretrendszer-változás után, új `check.mjs`-figyelmeztetések javítására vagy új előfeltétel-élek beépítésére. Egy futásban kb. 20 leckét vegyünk. A leckék közben ready állapotban maradnak, de a kör után a `check.mjs`-nek az összes leckén 0-s kóddal kell lefutnia, mielőtt commitolunk.

## 6. Állandó szabályok

- A ready lecke azonosítója nem változik (lásd CURRICULUM.md, 5. fejezet).
- A feladatok `data-key` kulcsa állandó: új feladat a legnagyobb kulcs + 1-et kapja, a kulcsokat nem számozzuk át, törölt kulcsot nem használunk újra, átrendezéskor a kulcs a feladattal együtt mozog (lásd AUTHORING.md, „Feladatok”). Ezekre épül a tanulók elmentett haladása.
- Az ügynökök a `tools/build.mjs`-t nem futtatják, és csak a saját leckéjükhöz nyúlnak; ideiglenes fájljaik a `tmp/<lecke-id>/` mappába kerülnek.
- A `sources/` mappa (letöltött versenyanyag: KöMaL, Eötvös, OKTV, IPhO, APhO, EuPhO, 333 furfangos feladat) gitignore-olt, és csak helyi: nem commitoljuk, nem publikáljuk, lecke nem linkel rá. A tartalmát és a keresőt (`search.py`) a `sources/README.md` írja le.
- Futás közben a `lessons.js`-t és az argumentumokat nem módosítjuk, és a `build.mjs` csak a státuszkapuval (`status.json`) együtt fut, nehogy lektorálatlan vázlat jelenjen meg késznek.
