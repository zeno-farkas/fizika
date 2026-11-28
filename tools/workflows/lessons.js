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
const lessons = args.lessons || []
const fixOnly = args.fixOnly || []
const extra = args.extraGuidance || ''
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

const COMMON = `Projekt: ${ROOT} – magyar nyelvű fizika tananyag (statikus HTML+JS, KaTeX, saját SVG ábrakönyvtár), 5 szint (L1 kezdő … L5 diákolimpia).
Kötelező olvasmány: ${ROOT}/docs/AUTHORING.md (formátum, elemek, ábra-API, jelölések, minőségi elvárások, ellenőrzés). Ábra-példák: ${ROOT}/lessons/_dev/figtest.html. Az ábrakönyvtár forrása: ${ROOT}/assets/js/fig.js. Már kész leckék mintának: ${ROOT}/lessons/L*/ (pl. L1-mech-02-egyenletes-mozgas.html, L2-mech-04-hajitasok.html).
A tanterv: ${ROOT}/data/curriculum.json. A "mit tud a tanuló e lecke előtt" kimutatás: \`node ${ROOT}/tools/prior.mjs <lecke-id>\` (a --full kapcsolóval minden korábbi lecke fogalmaival).
Ellenőrzés: \`node ${ROOT}/tools/check.mjs --figs --shot <fájl>\` → hibalista + képek a ${ROOT}/tmp/shots/<lecke-id>/ mappába (ábránként desktop/mobil, csúszkás ábráknál minden vizsgált csúszkaállásban, plusz sötét téma; teljes oldal szeletekben). A képeket a Read eszközzel nézd meg. A check a feliratütközést, a kilógást és a feliratokon áthaladó vonalakat (labelOnLine) minden csúszkaállásban vizsgálja, és kiírja a szószámot is. A hibákat (✗) mindig javítsd; a figyelmeztetéseket (~) is javítsd, ha valódi problémát jeleznek (pl. vonal megy át egy feliraton → mozgasd a feliratot vagy adj neki bg:true-t). Az fig.js-ben sok kész elem van (mágnes, iránytű, tekercs, galvanométer, mérleg, földelés, biztosíték, kocka, mérőhenger, holdfázis, clip, hatch, share, buttons, Fig.hu stb.) – nézd meg az AUTHORING.md ábra-API táblázatát, mielőtt saját segédfüggvényt írsz.
NE futtasd a tools/build.mjs-t, és ne módosíts más fájlt, mint ami a feladatod (párhuzamosan más ügynökök más leckéken dolgoznak). Saját ideiglenes fájlok csak a ${ROOT}/tmp/<lecke-id>/ mappába. A keretrendszer (assets/, tools/, docs/) fájljait NE módosítsd; ha hibát vagy hiányt találsz bennük, írd meg a válaszodban.
KULCSELV: a lecke csak olyan fizikai és matematikai ismeretre építhet, amely a tantervben korábbi leckében szerepel vagy ebben a leckében be van vezetve és el van magyarázva.
${extra}`

const ISSUES = { type: 'object', properties: {
  issues: { type: 'array', items: { type: 'object', properties: {
    severity: { type: 'string', enum: ['high', 'medium', 'low'] },
    where: { type: 'string', description: 'section / example / exercise number / figure id' },
    problem: { type: 'string' }, fix: { type: 'string', description: 'concrete correction' } },
    required: ['severity', 'where', 'problem', 'fix'] } },
  verdict: { type: 'string', description: 'short overall assessment (max 3 sentences)' } },
  required: ['issues', 'verdict'] }
const DONE = { type: 'object', properties: {
  summary: { type: 'string', description: 'max 6 sentences: structure, number of figures/examples/exercises, what was fixed' },
  checkPassed: { type: 'boolean', description: 'did the final check.mjs run report ✓ for this file' },
  frameworkNotes: { type: 'string', description: 'bugs/missing features in assets/, tools/, docs/ or curriculum problems (empty if none)' } },
  required: ['summary', 'checkPassed', 'frameworkNotes'] }

const LENSES = [
  { key: 'physics', text: `Nézőpontod: FIZIKAI ÉS MATEMATIKAI HELYESSÉG. Olvasd végig a leckét mondatról mondatra. Minden definíció, törvény, levezetés, előjel, mértékegység, közelítés helyes-e? Minden kidolgozott példát és minden feladatmegoldást SZÁMOLJ ÚJRA (python3), és ellenőrizd, hogy a .check elemek data-answer értéke egyezik-e a megoldásban kapott eredménnyel (és a data-unit egységében értendő-e). Az ábrák kódjában is ellenőrizd a fizikai értékeket. Keress fogalmi pontatlanságot, tévképzetet erősítő megfogalmazást, hiányzó feltételt. Csak valódi hibát jelezz.` },
  { key: 'prereq', text: `Nézőpontod: ELŐFELTÉTELEK ÉS DIDAKTIKA. Futtasd: node ${ROOT}/tools/prior.mjs <id> --full. Ellenőrizd: (1) használ-e a lecke olyan fizikai fogalmat, képletet, jelölést vagy MATEMATIKAI eszközt, amit sem korábbi lecke, sem ez a lecke nem tanított meg – ez high súlyú hiba; (2) a tantervi concepts mind be vannak-e vezetve, és az outline pontjai le vannak-e fedve; (3) a nyelvezet, a lépésköz és a példák illenek-e a szint célcsoportjához; (4) van-e elég kidolgozott példa, összefoglalás és gyakorló feladat jó nehézségi eloszlással, mindegyik teljes megoldással; (5) magyar helyesírás és szaknyelv; (6) korábbi ismeretnél van-e link a megfelelő leckére.` },
  { key: 'visual', text: `Nézőpontod: ÁBRÁK ÉS MEGJELENÉS. Futtasd: node ${ROOT}/tools/check.mjs --figs --shot <fájl>, és nézd meg az ÖSSZES ábránkénti képet (desktop és mobil, csúszkás ábráknál a különböző csúszkaállásokban is, és a sötét témás képeket) és a teljes oldalas mobil szeleteket. Ellenőrizd minden ábrán: fizikailag helyes-e (erők iránya és arányos hossza, sugármenetek, grafikonok alakja és értékei a szöveggel összhangban), olvashatók-e a feliratok, nem takarják-e egymást vagy a vonalakat, nem lógnak-e ki elemek, minden csúszkaállásban rendben van-e, mobilon is értelmezhető-e. Nézd meg az ábrák forráskódját is. Van-e olyan pont, ahol egy (további vagy interaktív) ábra sokat segítene? Jelezd a check.mjs által talált hibákat is.` },
]

const fixPrompt = (L, todo) => `${COMMON}

FELADAT: Javítsd a ${ROOT}/lessons/${L.level}/${L.id}.html leckét az alábbi észrevételek alapján. Minden high és medium tételt javíts (a low tételeket is, ha egyszerű). Ha egy észrevétellel szakmailag nem értesz egyet, ellenőrizd újra (számolj utána), és csak akkor hagyd el, ha a lektor téved – ezt indokold. Ha egy előismeret hiányzik, magyarázd el helyben, vagy kerüld el az eszköz használatát. Az ábraszámozást és a szövegbeli hivatkozásokat tartsd összhangban.
Utána futtasd a check.mjs --figs --shot-ot, nézd meg a módosított részek képeit, és ismételd, amíg a check ✓.

ÉSZREVÉTELEK (JSON):
${JSON.stringify(todo, null, 1)}`

const main = pipeline(lessons,
  (L) => prevWave(L.wave || 0).then(() => agent(`${COMMON}

FELADAT: Írd meg a(z) "${L.id}" leckét a ${ROOT}/lessons/${L.level}/${L.id}.html fájlba.
Lépések:
1. Olvasd el a docs/AUTHORING.md-t, a figtest.html példáit és legalább egy kész mintaleckét; futtasd a prior.mjs-t erre a leckére (--full kapcsolóval is). Ha a közvetlen előfeltétel-leckék fájljai már léteznek, fusd át őket a jelölések és a stílus összehangolása végett.
2. Tervezd meg a leckét a tantervi vázlat alapján: minden "concepts" elem bevezetése, minden outline-pont lefedése, a szintnek megfelelő mélységben. Gondold át, mely ábrák segítik leginkább a megértést (legalább 3; ahol egy paraméter hatása a lényeg, ott interaktív csúszkás ábra).
3. Írd meg a teljes HTML-t. Legyen igazán jó tananyag: világos magyarázat lépésről lépésre, szemléletes ábrák, kidolgozott példák, tipikus hibák, összefoglalás, gyakorló feladatok növekvő nehézséggel (tipp + teljes megoldás, ahol lehet .check számellenőrzővel). Minden számot számolj ki pontosan (python3).
4. Futtasd a check.mjs --figs --shot-ot, nézd meg a képeket (főleg az ábránkéntieket, desktop és mobil), javíts, és ismételd, amíg a check ✓ és az ábrák szépek, olvashatók.`,
    { label: `write:${L.id}`, phase: 'Write', schema: DONE }))
    .finally(() => writerFinished(L.wave || 0)),
  (w, L) => parallel(LENSES.map(lens => () => agent(`${COMMON}

FELADAT: Szakmai lektorálás. A lecke: ${ROOT}/lessons/${L.level}/${L.id}.html (id: ${L.id}). Olvasd el a teljes fájlt.
${lens.text}
Minden problémánál add meg a helyét és a konkrét javítást. Súlyosság: high = tárgyi hiba / érthetetlenség / nem tanított előismeret / hibás ábra; medium = érdemi didaktikai vagy megjelenési hiányosság; low = apróság. Ne módosítsd a fájlt.`,
      { label: `review-${lens.key}:${L.id}`, phase: 'Review', schema: ISSUES })))
    .then(rs => ({ w, reviews: rs.map((r, i) => r && ({ lens: LENSES[i].key, ...r })).filter(Boolean) })),
  (rv, L) => {
    const all = rv.reviews.flatMap(r => r.issues.map(x => ({ lens: r.lens, ...x })))
    const todo = all.filter(x => x.severity !== 'low' || all.length < 25)
    const base = { id: L.id, writer: rv.w && rv.w.summary, writerNotes: rv.w && rv.w.frameworkNotes, issues: all.length, high: all.filter(x => x.severity === 'high').length }
    if (!todo.length) return { ...base, fix: 'nem kellett javítani' }
    return agent(fixPrompt(L, todo), { label: `fix:${L.id}`, phase: 'Fix', schema: DONE })
      .then(fix => ({ ...base, fix: fix && fix.summary, checkPassed: fix && fix.checkPassed, fixNotes: fix && fix.frameworkNotes }))
  })

const DEFAULT_RECHECK = { severity: 'medium', where: 'check.mjs', problem: 'A keretrendszer frissült; a check.mjs új hibákat/figyelmeztetéseket jelezhet.', fix: 'Futtasd a check.mjs --figs --shot-ot, és javíts minden jelzett hibát és valódi figyelmeztetést. Nézd meg az érintett ábrák képeit.' }
const FIX_HINT = 'Javítsd: a ✗ hibák (pl. labelOverlap) kötelezők; a labelOnLine/brokenInline/wideTable figyelmeztetéseknél a valódi problémákat javítsd (felirat áthelyezése, bg:true, táblázat transzponálása / table.compact / lista), a szándékos vagy csak súroló eseteket hagyhatod (indokold). Futtasd a node tools/check.mjs --figs <fájl>-t, és nézd meg az érintett képeket.'
const asIssues = L => (L.issues || [DEFAULT_RECHECK]).map(x => typeof x === 'string' ? { severity: 'medium', where: 'check.mjs / keretrendszer-frissítés', problem: x, fix: FIX_HINT } : x)
const side = parallel(fixOnly.map(L => () => agent(fixPrompt(L, asIssues(L)),
  { label: `recheck:${L.id}`, phase: 'Fix', schema: DONE }).then(r => ({ id: L.id, recheck: r }))))

const [res, fixes] = await Promise.all([main, side])
return { lessons: res, rechecks: fixes }
