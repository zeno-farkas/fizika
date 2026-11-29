export const meta = {
  name: 'fizika-curriculum',
  description: 'Design a leveled physics curriculum (beginner to IPhO) with prerequisite graph, via independent proposals, synthesis and critics',
  phases: [
    { title: 'Propose', detail: '3 independent curriculum proposals from different lenses' },
    { title: 'Synthesize', detail: 'merge into one curriculum' },
    { title: 'Critique', detail: 'IPhO coverage, prerequisite order, Hungarian alignment, math toolkit' },
    { title: 'Finalize', detail: 'apply critiques' },
  ],
}

const LESSON = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'stable slug, e.g. "L2-kin-03-hajitasok" (level-topic-seq-shortname, ascii lowercase, hyphens)' },
    level: { type: 'string', enum: ['L1','L2','L3','L4','L5'] },
    topic: { type: 'string', description: 'topic id from topics list' },
    title: { type: 'string', description: 'Hungarian title' },
    summary: { type: 'string', description: 'Hungarian, 1-2 sentences: what the student learns' },
    prereqs: { type: 'array', items: { type: 'string' }, description: 'ids of lessons that must come before (direct prerequisites only)' },
    concepts: { type: 'array', items: { type: 'string' }, description: 'Hungarian: key concepts/laws/formulas introduced here (new knowledge)' },
    uses: { type: 'array', items: { type: 'string' }, description: 'Hungarian: earlier knowledge (physics AND math) this lesson relies on' },
    outline: { type: 'array', items: { type: 'string' }, description: 'Hungarian: 4-8 section headings / bullet points of the lesson content incl. suggested figures and example problem types' },
  },
  required: ['id','level','topic','title','summary','prereqs','concepts','uses','outline'],
}
const CURRICULUM = {
  type: 'object',
  properties: {
    levels: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string', enum: ['L1','L2','L3','L4','L5'] }, name: { type: 'string' }, audience: { type: 'string' },
      mathAssumed: { type: 'string', description: 'math the student is assumed to know on entering the level (before math lessons of this level)' },
      description: { type: 'string' } }, required: ['id','name','audience','mathAssumed','description'] } },
    topics: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' }, name: { type: 'string' }, color: { type: 'string', description: 'hex color' } }, required: ['id','name','color'] } },
    lessons: { type: 'array', items: LESSON },
    notes: { type: 'string', description: 'design rationale, short' },
  },
  required: ['levels','topics','lessons','notes'],
}

const BRIEF = `
Projekt: egy magyar nyelvű, önálló tanulásra alkalmas fizika tananyag (HTML+JS weboldal), amely a fizikai ismereteket az alapoktól a középiskolai nemzetközi diákolimpia (IPhO) szintjéig építi fel.
Követelmények:
- 5 szint: L1 Kezdő (kb. 7-8. osztály, alig van előismeret, csak alapműveletek, törtek, egyszerű egyenlet), L2 Alapozó középiskolai (9-10. oszt., közép érettségi), L3 Haladó (11-12. oszt., emelt érettségi), L4 Verseny (OKTV, Eötvös-verseny, Mikola, KöMaL szint, differenciál- és integrálszámítással), L5 Diákolimpia (az IPhO teljes tematikája, beleértve kísérleti/hibaszámítási ismereteket).
- A szokásos témakörök (mechanika, hőtan, elektromosság és mágnesség, rezgések és hullámok, optika, modern fizika, csillagászat/gravitáció, mérés és hibaszámítás) szintekre bontva jelenjenek meg.
- KULCSKÖVETELMÉNY: egy adott szinten tartó tanuló képes legyen MINDEN lecke tartalmát megérteni CSAK az addig (korábbi leckékben és alacsonyabb szinteken) tanult ismeretekre építve. Ezért a szükséges MATEMATIKAI eszközöket is tanítani kell külön "Matematikai eszköztár" témakör leckéiben, éppen mielőtt szükség van rájuk (pl. arányosság, egyenletrendezés, normálalak, vektorok, trigonometria, függvények és grafikonok, exponenciális/logaritmus, derivált, integrál, differenciálegyenletek alapjai, komplex számok/fázisvektorok ha kell, közelítések, Taylor-sor, dimenzióanalízis, hibaszámítás).
- A leckék sorrendje a listában legyen topologikus: minden lecke prereqs-e csak a listában korábbi leckékre hivatkozhat.
- Egy lecke kb. egy 45-90 perces tanulási egység: magyarázat, ábrák (vektoros SVG), kidolgozott példák, gyakorló feladatok megoldással.
- Témakör id-k (használd ezeket, bővítheted ha indokolt): mat (Matematikai eszköztár), meres (Mérés, hibaszámítás), mech (Mechanika), hotan (Hőtan), elek (Elektromosság és mágnesség), rezg (Rezgések és hullámok), opt (Optika), modern (Modern fizika: relativitás, kvantum, atom- és magfizika), csill (Gravitáció és csillagászat).
- Méret: összesen kb. 130-180 lecke. L1 kb. 22-28, L2 kb. 30-38, L3 kb. 30-38, L4 kb. 28-36, L5 kb. 22-30.
- id formátum: "L2-mech-05-newton-2" (szint-témakör-sorszám-rövidnév; ascii kisbetű, kötőjel). A sorszám témakörön belüli, szintenként újrakezdődik.
- Minden szöveges mező magyarul.
`

phase('Propose')
const LENSES = [
  { key: 'pedagogy', text: 'Nézőpontod: DIDAKTIKA és ELŐFELTÉTEL-LÁNC. A legfontosabb, hogy minden új fogalom pontosan akkor és úgy jelenjen meg, hogy a korábbiakra épüljön; spirális felépítés (ugyanaz a téma magasabb szinten mélyebben visszatér); konkrét tapasztalattól az absztrakció felé.' },
  { key: 'olympiad', text: 'Nézőpontod: DIÁKOLIMPIAI CÉL. Nézd meg az IPhO hivatalos tematikáját (ha tudod, olvasd el a webről: https://www.ipho-new.org/syllabus/ vagy a IPhO statútum mellékletét), és tervezz visszafelé: mi kell az L5 szinthez, mi az L4-hez, és így tovább lefelé. Biztosítsd hogy minden tematikapont le legyen fedve (kísérleti készségek, hibaszámítás, becslés, dimenzióanalízis is).' },
  { key: 'hungarian', text: 'Nézőpontod: MAGYAR OKTATÁSI HAGYOMÁNY. Igazodj a magyar NAT/kerettanterv 7-12. évfolyamos fizika anyagához, a közép- és emelt szintű érettségi követelményekhez, valamint az OKTV, Eötvös-verseny, Mikola-verseny és KöMaL fizika feladatok tipikus témáihoz. Használd a magyar szakkifejezéseket (pl. munkatétel, impulzustétel, perdület, Kirchhoff-törvények, Lenz-törvény).' },
]
const proposals = await parallel(LENSES.map(l => () => agent(
  `${BRIEF}\n${l.text}\n\nKészíts egy TELJES tantervet a sémának megfelelően (minden lecke, outline-nal). Légy alapos és konkrét.`,
  { label: `propose:${l.key}`, phase: 'Propose', schema: CURRICULUM })))
const props = proposals.filter(Boolean)
log(`${props.length} proposals; lesson counts: ${props.map(p => p.lessons.length).join(', ')}`)

phase('Synthesize')
const merged = await agent(
  `${BRIEF}\n\nItt van ${props.length} független tantervjavaslat különböző nézőpontokból (didaktika/előfeltétel-lánc, diákolimpiai cél, magyar oktatási hagyomány). Készítsd el ezekből a LEGJOBB egységes tantervet: vedd át mindegyik erősségeit, a didaktikai előfeltétel-lánc legyen a gerinc, az IPhO-lefedettség legyen teljes, a terminológia és a témaválasztás illeszkedjen a magyar hagyományhoz. Ellenőrizd, hogy a lista topologikus sorrendű, hogy a prereqs csak korábbi id-kre mutat, és minden id egyedi.\n\nJAVASLATOK (JSON):\n${JSON.stringify(props)}`,
  { label: 'synthesize', phase: 'Synthesize', schema: CURRICULUM })

phase('Critique')
const CRIT = { type: 'object', properties: { issues: { type: 'array', items: { type: 'object', properties: {
  severity: { type: 'string', enum: ['high','medium','low'] }, lessonIds: { type: 'array', items: { type: 'string' } },
  problem: { type: 'string' }, fix: { type: 'string', description: 'concrete change: add/move/split/merge lesson, add prereq, etc.' } },
  required: ['severity','lessonIds','problem','fix'] } } }, required: ['issues'] }
const CRITICS = [
  { key: 'ipho', text: 'Ellenőrizd a tantervet az IPhO-tematika (olvasd el a webről ha tudod: https://www.ipho-new.org/syllabus/) minden pontja ellen. Minden hiányzó vagy túl sekélyen lefedett tematikapont egy issue.' },
  { key: 'prereq', text: 'Ellenőrizd az ELŐFELTÉTEL-LÁNCOT leckéről leckére: minden lecke "uses" és "outline" mezőjében szereplő fizikai VAGY matematikai ismeret tényleg megtanítva van-e egy korábbi leckében (a prereqs láncon keresztül elérhető)? Pl. ha egy lecke vektorfelbontást, szögfüggvényt, deriváltat, integrált, logaritmust, exponenciálist, differenciálegyenletet, komplex számot használ, van-e előtte ezt tanító lecke? Ha egy fogalom (pl. munka, energia, nyomás, térerősség) használva van mielőtt bevezetnénk, az issue. Legyél kíméletlenül alapos, nézd végig MINDEN leckét.' },
  { key: 'hu', text: 'Ellenőrizd a magyar NAT/kerettanterv, közép és emelt érettségi követelmények, valamint OKTV/Eötvös/Mikola/KöMaL tipikus témák lefedettségét, és a magyar szakterminológia helyességét. Ellenőrizd, hogy L1 tényleg kezdőknek (12-14 évesek) érthető-e, és a szintek nehézségi lépcsői egyenletesek-e.' },
  { key: 'graph', text: 'Strukturális ellenőrzés: duplikált id, nem létező prereq id, prereq ami a listában későbbi leckére mutat, túl nagy (két leckére bontandó) vagy túl kicsi (összevonandó) leckék, szintek közti egyensúly, hiányzó gyakori témák (pl. folyadékok/hidrosztatika, áramlások, felületi feszültség, hőterjedés, halmazállapot-változás, váltakozó áram, elektromágneses hullámok, polarizáció, interferencia/diffrakció, fotoeffektus, Bohr-modell, radioaktivitás, magreakciók, speciális relativitás, merev test, tehetetlenségi nyomaték, nem-inerciarendszerek, Kepler-törvények, statisztikus fizika/Boltzmann-eloszlás, fekete test sugárzás, kvantummechanika alapjai).' },
]
const critiques = await parallel(CRITICS.map(c => () => agent(
  `${BRIEF}\n\nFeladatod egy kész tantervtervezet kritikai ellenőrzése. ${c.text}\nCsak valódi problémákat jelezz, konkrét javítási javaslattal.\n\nTANTERV (JSON):\n${JSON.stringify(merged)}`,
  { label: `critic:${c.key}`, phase: 'Critique', schema: CRIT })))
const issues = critiques.filter(Boolean).flatMap((c, i) => c.issues.map(x => ({ ...x, critic: CRITICS[i].key })))
log(`${issues.length} issues (${issues.filter(i => i.severity==='high').length} high)`)

phase('Finalize')
const final = await agent(
  `${BRIEF}\n\nAlább a tantervtervezet és a kritikusok által talált problémák. Alkalmazd az összes indokolt javítást (high és medium mindenképp, low ha értelmes), és add vissza a TELJES javított tantervet. Ügyelj: topologikus sorrend, minden prereq létező és korábbi id, egyedi id-k, az id-k sorszámai témakörön belül szintenként folytonosak legyenek a javítás után is (számozd újra ha kell, és frissítsd a prereq hivatkozásokat). A notes mezőben röviden foglald össze a főbb változtatásokat.\n\nTERVEZET:\n${JSON.stringify(merged)}\n\nPROBLÉMÁK:\n${JSON.stringify(issues)}`,
  { label: 'finalize', phase: 'Finalize', schema: CURRICULUM })
return { final, issues, proposalCounts: props.map(p => p.lessons.length) }
