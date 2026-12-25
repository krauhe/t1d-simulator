# Arbejdsliste: De 7 delvist løste fund fra 2026-12-22

- **Dato:** 2026-12-23
- **Gren:** `codex/scientific-review-2026-12-18` (lokale, ucommitterede rettelser oven på checkpoint `e30d696`)
- **Reference:** [`2026-12-22_full-system-and-science-audit.md`](2026-12-22_full-system-and-science-audit.md)
- **Formål:** Arbejdsliste til én-ad-gangen beslutning og færdiggørelse af de 7 delvist løste fund (`⚠️ DELVIST`). Intet er committet eller pushet til Git.

---

## Overblik

| Nr. | ID | Alvor | Hvad der allerede er rettet lokalt | Hvad der stadig er åbent |
|---:|---|---|---|---|
| 1 | `P-03` | `KRITISK` | ✅ **Færdig lokalt 2026-12-23:** `isInitial`-snapshot, Bane 10 stress/sygdom samt låste `autoFood`/`autoMotion` (uden `recordAction`), Box Challenge read-only `respawnState`-replay | Del (b) `cgmCompressionAlarm` bevidst udskudt til `TODO #55` med kodekommentar |
| 2 | `P-04` | `KRITISK` | ✅ **Færdig lokalt 2026-12-23:** `plasmaInsulinConcentration` `[mU/L]`, `_lastPeisFactor`, passiv `E2` fjernet og erstattet af `peisFast`/`peisEarly`/`peisLate`, `exerciseHepaticDrive`-legende, `mg/dL`-støtte og DA/EN-labels | Ingen (mangler kun visuel browsertest) |
| 3 | `P-13` | `NOTE` | ✅ **Færdig lokalt 2026-12-23:** Ketonkommentar rettet, `28 %` heuristik-gulv dokumenteret, `sleepResistanceFactor` eksponeret i snapshot, og dawn opdaterer søvntab løbende gennem hele natten | Ingen |
| 4 | `U-12` | `ADVARSEL` | ✅ **Færdig lokalt 2026-12-25:** `autoFood` tjekker `ate === true`; markørvarigheder rettet; Bane 10 `cake`/`pizza` koblet til `FOODS.lagkage`/`FOODS.pizza` (inkl. `eatTimeMin`) og nedskaleret med `CHILD_PORTION_SCALE` for børn `< 45 kg` i indtag, popup og `Hvad Nu Hvis` | Ingen (mangler kun visuel browsertest) |
| 5 | `U-17` | `ADVARSEL` | ✅ **Færdig lokalt 2026-12-25:** Fælles `Simulator.getHudStats()` giver hele banens forløbne vindue i kampagne (ens på desktop, mobil og stjerner) og rullende 24 t i Sandkasse/Box, samt `null`-sikring ved fuldt CGM-udfald | Ingen (mangler kun visuel browsertest) |
| 6 | `U-19` | `ADVARSEL` | ✅ **Færdig lokalt 2026-12-25:** Hele **Udvikler**-sektionen (**Debug**, **Fysiologivindue**, **Lås alle baner op**) er skjult bag `?dev=1`-sessionsflag uden at overskrive `localStorage`; `kit.ketone.title` (DA/EN + HTML-fallback) omskrevet til rolig 3. person uden `"Farligt"` | Ingen (mangler kun visuel browsertest) |
| 7 | `U-22` | `ADVARSEL` | ✅ **Færdig lokalt 2026-12-25:** `#iobUnit` på desktop og mobil (`data-i18n="insulin.unit"`), hastigheds-/cooldown-enheder (`'t'`/`'h'`), grafens `'Sandt'`/`'True'` og båndlabels, glukagon-log samt `mealWeightUnit`, `fmtMacro`, `activityTypeLabel` og `intensityLabel` i `js/editor.js` | Ingen (mangler kun visuel browsertest) |

---

## 1. `P-03` [KRITISK] — `Hvad Nu Hvis`-fidelitet (replay, Box Challenge-respawn og Bane 10)

- **Allerede rettet lokalt:**
  - Konstruktøren tager `_captureEngineSnapshot(true)` (`isInitial: true`).
  - `exportInsightsScenario()` accepterer `snapshot.isInitial || snapshot.timeOfDay < 30`, så banestarter `>= 00:30` ikke mister starttilstanden.
  - Bane 10's `presentation_stress`, `busy_conflict` og `mild_illness` har nu `lockInInsights: true`.
- **Stadig åbent (3 dele):**
  - (a) **Box Challenge flerlivs-respawn:** `js/editor.js:319` (`deathCauseAt(fr)`) afbryder replay ved første livstab (`break`), så spil på liv 2 og 3 forsvinder.
  - (b) **Natlig `cgmCompressionAlarm`-eksport:** `js/campaign-core.js:1743` (`supportedTypes = new Set(['acuteStress', 'chronicStress'])`) eksporterer ikke natlige kompressionsalarmer, så opvågning og søvntab mangler i `Hvad Nu Hvis` (`ΔBG = +0,63 mmol/L` ved kl. 10:00).
  - (c) **Bane 10 `autoFood`/`autoMotion`:** `js/campaign-core.js:1096, 1120` kalder `sim.addFood` og `sim.startAktivitet` direkte, så uventet kage, pizza, busløb og tunge løft tælles som spillerhandlinger (`recordAction`) og kan slettes eller flyttes i `Hvad Nu Hvis`.
- **Beslutningsmuligheder:**
  1. Fuld replay-fidelitet: eksportér Box-respawn-snapshots (eller genafspil respawn-tilstandsskift) + eksportér `cgmCompressionAlarm` som låst søvnhændelse + mærk `autoFood`/`autoMotion` som låste systemhændelser (`locked: true`, uden `recordAction`).
  2. Start kun `Hvad Nu Hvis`-vinduet efter seneste Box-respawn (enklere end midt-replay respawn), men fuldfør låste Bane 10-events (`cgmCompressionAlarm` + låst `autoFood`/`autoMotion`).
  3. Løs kun Bane 10-events nu og udskyd Box Challenge flerlivs-replay.
- **Beslutning:** `[x] Færdig 2026-12-23 — Del (a) flerlivs read-only respawn-replay implementeret i js/simulator.js + js/editor.js; del (b) natlig kompressionsalarm udskudt til TODO #55 med tydelige kodekommentarer; del (c) Bane 10 autoFood/autoMotion låst i Hvad Nu Hvis (uden recordAction).`

---

## 2. `P-04` [KRITISK] — `physiology-dashboard.html` og `getPhysiologySnapshot()`

- **Status:** ✅ **FIKSET (lokalt 2026-12-23)**
- **Udført:**
  - `plasmaInsulinConcentration: s[I]` (`[mU/L]`) tilføjet i `js/physiology-engine.js` og plottet direkte uden `/ 1000` (løser `119,0×` skalafejl ved 70 kg).
  - `sensitivity.exerciseFactor` bruger `_lastPeisFactor || 1`.
  - Passiv `E2` fjernet fra `getPhysiologySnapshot().exercise` og `physiology-dashboard.html`; erstattet af de aktive PEIS-komponenter (`peisFast`, `peisEarly`, `peisLate`, samt `peisTotal` og `muscleGlycogenReserve` i snapshot).
  - Stress-y-aksen i `physiology-dashboard.html` er udvidet til `[0, 1.3]` og har nu HTML-legende for `exerciseHepaticDrive` (`data-series="4"`).
  - `bgUnit` (`mmol`/`mg`) sendes fra `js/ui.js` til dashboardet, som nu skalerer BG-kurver, y-akse (`0–360`) og grøn målzone (`72–180 mg/dL`).
  - `<title>`, `Sandt BG`, `Cirkadisk`, `Bolus IOB (E/U)` og `Basal (E/t vs U/h)` synkroniseres mellem dansk og engelsk.
- **Beslutning:** `[x] Færdig — godkendt 2026-12-23 (alle dele rettet lokalt).`

---

## 3. `P-13` [NOTE] — Resistensloft (`combinedResistance <= 2,5`), søvn-telemetri og forældet ketonkommentar

- **Allerede rettet lokalt:**
  - Eksisterende loft `combinedResistance <= 2.5` i `js/physiology-engine.js:2803` beskytter mod total insulinblokade.
  - `(c)` Forældet kommentar `"IOB-based ketone model"` rettet til `"plasma-insulin-based ketone model"` på `js/physiology-engine.js:2043` (`2026-12-23`).
  - `(a)` Resistensloftets kommentar i `js/physiology-engine.js:2788-2792` og ligningen/forklaringen i `docs/MODEL-IMPLEMENTATION.md:1334-1356` opdateret med den faktiske `combinedResistance <= 2,5`-formel, `28 %` ekstrem morgen-ISF og eksplicit markering som modelheuristik (`2026-12-23`, uændret fysik).
  - `(b-telemetri)` Separat read-only `stress.sleepChronic` og `sensitivity.sleepResistanceFactor` eksponeret i `getPhysiologySnapshot()` (`2026-12-23`, samme `τ = 30 min`, `t½ = 12 t` og `1 + x * 0.5`-formel, ingen fysikændring).
  - `(b-dawn / P-13.4)` `regenerateDawn()`, `applySleepDebt()` og `circadianKortisolNiveau` opdaterer nu søvntabs-forstærkningen (`+12 %` pr. tabt time) løbende gennem hele natten og fastholder den efter kl. `07:00` (`_dawnSleepHoursForDay`), så opvågninger kl. `00:00–05:00` virker fra dawn-kurvens start uden spring kl. `07:00`. Dokumentationen i `docs/MODEL-IMPLEMENTATION.md` §8 og alders-/livsløbsreview i `docs/BG-SCIENCE.md` §12 er opdateret (`2026-12-23`). Fremtidige aldersafhængige døgn- og dawn-profiler er udskudt til `TODO #56`, mens nuværende karakterer forbliver rene vægtarketyper (`2026-12-25`).
- **Beslutning:** `[x] Færdig — alle 4 dele af P-13 afklaret og løst lokalt 2026-12-23.`

---

## 4. `U-12` [ADVARSEL] — Bane 10 `autoFood` (`cake`/`pizza`) makrosynk og børneportioner

- **Allerede rettet lokalt:**
  - `js/campaign-core.js:1096-1105` viser nu kun popup, tip og flyvende ikon når `ate === true` (forhindrer misvisende besked ved fuld mave).
  - Markørvarigheder i `js/levels.js` er synkroniseret til `180 min` (`sensor_knockoff`) og `50 min` (`poor_sleep`).
- **Stadig åbent (2 dele):**
  - (a) Bane 10 `cake` (`45 g K, 4 g P, 18 g F, 110 g, 'sukker_fast'`, `js/levels.js:1566`) bruger nøglen `'food.cake'` (*Lagkage*), men afviger fra `FOODS.lagkage` (`60 g K, 5 g P, 25 g F, 150 g, 'hvidt_mel', eatTimeMin: 4`).
  - (b) Hverken `cake` eller `pizza` (`js/levels.js:1599`) skalerer med `CHILD_PORTION_SCALE` for 40 kg børnearketyper (`Oscar`/`Olivia`).
- **Beslutningsmuligheder:**
  1. Synkronisér `cake` og `pizza` direkte med `FOODS.lagkage` / `FOODS.pizza` og skalér automatisk med `CHILD_PORTION_SCALE` for børnearketyper.
  2. Behold mindre kageportion (`110 g`) som et stykke kage, men skift profilen til `FOODS.lagkage`-sammensætning (skaleret) og påfør `CHILD_PORTION_SCALE`.
- **Beslutning:** `[x] Færdig 2026-12-25 — Valgmulighed 1: Bane 10 cake og pizza koblet til FOODS.lagkage / FOODS.pizza via foodKey (inkl. opdaterede fallback-værdier og eatTimeMin), og CampaignCore.resolveAutoFoodPortion() nedskalerer autoFood med CHILD_PORTION_SCALE (0,55) for karakterer < 45 kg ens i live-indtag, event-popup foodCard og Hvad Nu Hvis-eksport.`

---

## 5. `U-17` [ADVARSEL] — Tre uforenelige TIR-vinduer på desktop, mobil og stjerner

- **Allerede rettet lokalt:**
  - `_applyCgmSample()` (`js/simulator.js`) gemmer nu `{ time, cgmBG: null, trueBG }` i `bgHistoryForStats` under CGM-sensorudfald.
  - Gennemsnitsberegninger filtrerer `Number.isFinite(pt.cgmBG)`, så `null` ikke trækker CGM-snit mod `0`.
- **Stadig åbent (1 hovedbeslutning):**
  - Desktop-HUD viser rullende 24 t `trueBG`, mobil-HUD bruger 48 t `cgmBG` + fingerprik i `cgmDataPoints` (så Dag 1 falder ud på Dag 3), mens `calculateStars()` (`js/campaign-core.js:1521`) bruger hele 72 t `trueBG`.
- **Beslutningsmuligheder:**
  1. I kampagne: lad både desktop- og mobil-HUD vise banens samlede TIR fra banestart (`bgHistoryForStats` / `trueBG`, samme tal som stjernerne), mens Sandbox/Box beholder rullende 24 t.
  2. Brug samme vindue (samlet kampagne-TIR), men beregn live HUD-TIR ud fra synlige CGM-data (plus fingerprik) for ikke at lække `trueBG` under sensorudfald, og forklar eventuel lille forskel ved baneslut.
- **Beslutning:** `[x] Færdig 2026-12-25 — Valgmulighed 1: Fælles Simulator.getHudStats() bruges nu af både desktop-HUD, mobil-HUD og updateStats(). I kampagne dækker vinduet hele banen fra levelStartSimTime (samme grundlag som calculateStars()), i Sandkasse/Box bruges rullende 24 timer, og fuldt CGM-udfald giver '—' i stedet for displayBG(null). Reserveplan for grenvalg tilføjet som TODO #57.`

---

## 6. `U-19` [ADVARSEL] — Offentlig Debug / klinisk ISF mod `docs/INTENDED-PURPOSE.md` og 3.-persons ordlyd

- **Allerede rettet lokalt:**
  - `"farligt lavt"`/`"dangerously low"` i `tips.pointsHypoZero` og `"Farligt: > 1.5"`/`"Dangerous: > 1.5"` i `kit.ketone.title` er rettet til roligt, nøgternt sprog.
- **Stadig åbent (2 dele):**
  - (a) Produkt-/MDR-beslutning: `docs/INTENDED-PURPOSE.md:19, 25` angiver, at udviklerkontroller og kliniske fysiologiparametre ikke vises i offentlig UI — men `index.html` viser **Settings → Udvikler → Debug** og eksakte `(mmol/L)/E`-værdier for `Effektiv ISF`.
  - (b) `kit.ketone.title` bruger stadig 2.-persons imperativ (*"Mål blod-ketoner... brug kun..."*) i stedet for 3.-persons `{characterName}`-formulering.
- **Beslutningsmuligheder:**
  1. Skjul **Settings → Udvikler → Debug** bag et dev-flag (fx `?dev=1` eller `localStorage`) og vis ISF relativt (`%` eller bar) i offentlig UI, samt ret `kit.ketone.title` til 3. person.
  2. Behold Debug-panelet tilgængeligt for nysgerrige og undervisere, opdatér `docs/INTENDED-PURPOSE.md` så det beskriver den faktiske afgrænsning ærligt, og ret `kit.ketone.title` til 3. person.
- **Beslutning:** `[x] Færdig 2026-12-25 — Valgmulighed 1: Hele Udvikler-sektionen (Debug, Fysiologivindue, Lås alle baner op) er skjult som standard i offentlig visning og aktiveres i sessionen med ?dev=1 (deaktiveres med ?dev=0). kit.ketone.title (DA/EN) samt fallback-titlen i index.html:939 bruger nu rolig 3.-persons beskrivelse uden "Farligt".`

---

## 7. `U-22` [ADVARSEL] — Resterende hardcodede DA/EN-strenge og `editor.js`-enheder/afrunding

- **Allerede rettet lokalt:**
  - `#iobUnit`-id rettet i `js/main.js` (inkl. boot-init så engelsk viser `'U'`).
  - `pt.x`/`pt.y` rettet til `pt.time`/`pt.value` i `_eventLayout` (`js/ui.js`).
- **Stadig åbent:**
  - `mobile/index.html:94`: hardcodet `'E'` efter `<strong id="iob">0.0</strong>`.
  - Danske strenge i engelsk UI: `'t'` i hastighed/varighed (`1t/min`, `${hours}t ${mins}m`), `'Lav'`/`'Høj'`/`'Styrketræning'` i `js/editor.js`, `'Rigtig'`.
  - Engelske strenge i dansk UI: grafens `'Basal'`/`'Rapid'`/`'Carbs'`-båndlabels og glukagon-logbesked i `js/simulator.js`.
  - `js/editor.js:2362-2370`: viser fast enhed (`ml` / `g`) i stedet for `food.portionUnit` og bruger `Math.round` på små snack-makroer.
- **Beslutningsmuligheder:**
  1. Ryd alle resterende hardcodede strenge ind i `js/i18n.js` (DA + EN synkroniseret), ret `mobile/index.html:94` til dynamisk enhed, og brug `food.portionUnit` + 1 decimal under 10 g i `js/editor.js`.
  2. Tag først de synligste brugerstrenge (`mobile/index.html:94`, `editor.js` labels/enheder, båndlabels) og gem interne logbeskeder til senere.
- **Beslutning:** `[x] Færdig 2026-12-25 — Valgmulighed 1: Alle resterende hardcodede DA/EN-strenge flyttet til js/i18n.js (9 nye nøgler, fuld paritet), mobilens IOB-enhed bundet til data-i18n="insulin.unit", speed stepper og drawGraph opdateres ved sprogskift, og js/editor.js bruger nu mealWeightUnit(), fmtMacro(), activityTypeLabel() og intensityLabel().`

---

## Appendiks: Øvrig aktuel status efter 2026-12-23-rettelserne

### De 21 allerede lokalt rettede fund
`P-01`, `P-02`, `P-05`, `P-06`, `P-07`, `P-08`, `P-09`, `P-11`, `U-01`, `U-02`, `U-03`, `U-04`, `U-05`, `U-06`, `U-07`, `U-09`, `U-10`, `U-11`, `U-14`, `U-20`, `U-21`.

### Senest verificerede tests (2026-12-25)
- `tests/simulation.test.js`: `197/197` OK
- `tests/physiology-engine-api.test.js`: `37/37` OK
- `tests/exercise-conservation.test.js`: `26/26` OK *(senest kørt 2026-12-23)*
- `tests/scientific-audit.test.cjs`: `18/18` OK *(senest kørt 2026-12-23)*
- `tests/audit-bugfixes-2026-12-23.test.cjs`: `21/21` OK *(alle 7 delvist løste fund lukket: `P-03`, `P-04`, `P-13`, `U-12`, `U-17`, `U-19`, `U-22`)*
- `tests/food-catalog.test.js`: OK
- `tests/activity-restore.test.cjs`: `12/12` OK *(senest kørt 2026-12-23)*
- `tests/cgm-low-alarm.test.cjs`: `9/9` OK *(senest kørt 2026-12-23)*
- `I18N`: `da = 927`, `en = 927` (`0` manglende)
- `tests/run-physiology-regression.js`: `5/7` golden-master-traces bit-identiske; `basal-24h` og `cgm-noise` afviger bevidst efter `P-01`-rettelsen af midnatsdepotet og er ikke overskrevet.
- Browser-/Playwright-verifikation (modaler/`Escape`, mobilgraf, `physiology-dashboard.html`) er endnu ikke kørt.

### De 37 stadig åbne fund (`❌ ÅBEN`)
- **Spilmekanik, kalibrering og mindre oprydning (`10`):** `P-10` (faste-glykogen/sultketose), `P-12` (tip-triggere vs. fysik), `U-08` (intro-tour midt i spil), `U-13` (yoga/`Afslapning` mod Bane 7-tips), `U-15` (mobil event-popups og `steepDropWarning`), `U-16` (`trueBG`-læk i live pointbadge/lyde), `U-18` (TBR-loft i `calculateStars()`), `U-23`, `U-24`, `U-25`.
- **Dokumentation og videnskabelige kilder (`27`):** `D-01`–`D-10` (`MODEL-IMPLEMENTATION.md`, `MODEL-API.md`, `index.html` `0–100 g` mod `0–120 g`, 29 døde `#ankre`) og `S-01`–`S-17` (`BG-SCIENCE.md`, `docs/references/SOURCES.md`, `_identity-warnings.md`, `_paywalled-wishlist.txt`).
