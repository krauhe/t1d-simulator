# Samlet system-, fysiologi-, UI- og videnskabsaudit af T1D Simulator (`v0.9.131-beta`)

- **Dato:** 2026-12-22
- **Status:** Kun review-rapport — ingen kodeændringer
- **Gren/checkpoint:** `codex/scientific-review-2026-12-18` (`e30d696`)
- **Forfattere:** Swarm-review (`phys-auditor`, `game-ui-auditor`, `science-auditor`)
- **Uafhængig kritik og verifikation:** Claude Opus 5.5 (`opus-critic`) leverede Fase 1's 31-punkts plan- og blindspot-kritik (`#9`), og Claude Opus 5.5 (`opus-story-critic`, `#25`) gennemførte Fase 3-kritik af makker-rapporten. Under Fase 3-læsning af denne rapports medicinske og doseringsmæssige fagtermer blokerede Anthropics indholdsfilter Claude Opus 5.5's svar; den uafhængige linje-for-linje kode- og kildeverifikation af Rapport 1 i Fase 3 blev derfor fuldført af `final-verifier` (Gemini Helium High, `#26`).
- **Makker-rapport:** Se [`2026-12-22_erik-storyline-onboarding-gamification.md`](2026-12-22_erik-storyline-onboarding-gamification.md) for storyline-, onboarding- og gamification-designoplægget.

---

## Resumé og tværgående hovedkonklusioner

Denne rapport samler og deduplikerer tre uafhængige read-only-audits udført oven på checkpoint `e30d696` (hvor `tests/simulation.test.js` består `197/197` automatiserede tests):
1. **Fysiologisk kernemodel, numerisk integration og snapshot/state-fidelitet** (`js/hovorka.js`, `js/physiology-engine.js`, `js/simulator.js`, `js/editor.js`, `physiology-dashboard.html`, `tests/`).
2. **Spilmekanik, kampagnebaner, UI/UX, `Hvad Nu Hvis`, lyd/alarmer, i18n, regulatorisk afgrænsning (`INTENDED-PURPOSE.md`) og desktop/mobil-paritet** (`index.html`, `mobile/`, `js/game.js`, `js/campaign*.js`, `js/levels.js`, `js/ui.js`, `js/main.js`, `js/i18n.js`, `style.css`).
3. **Teknisk modeldokumentation og videnskabeligt evidensgrundlag** (`docs/MODEL-IMPLEMENTATION.md`, `docs/MODEL-API.md`, `docs/BG-SCIENCE.md` samt alle 273 filer og indeksfiler i `docs/references/`).

### Afgrænsning mod review-serien fra 2026-12-18

Rapporten bygger direkte videre på rettelserne og evidensgennemgangen fra **2026-12-18** (`docs/reviews/2026-12-18_*.md`) uden at genrapportere allerede løste fejl eller kendte åbne kalibreringsafgrænsninger som nye fund:
- **Verificeret fastholdt i `e30d696`:** `E1` (ingen dublerede basaldepoter ved gentagne `initSteadyState`-kald), `E2` (profilkontrol i `importState`), `E3` (eksakt 5-minutters CGM-kadence i `_sampleCgm` uden brudt-skridts-drift), `S04` (kontinuert eksponentiel afklingning af `exerciseHepaticDrive` ved intensitetsskift nedad) samt genkobling af `activeAktivitet.sensitivitySession` ved `importState` og lukning af natlige træningsintervaller ved Box Challenge-respawn.
- **Kendte åbne fysiologiske kalibreringsgrænser fra 2026-12-18 (fastholdt som baseline):** `S01` (hvile-euglykæmisk clamp GIR `~7,7–14,5` mod Shetty 2024 `~4,4 mg/kg/min`), `S02` (depot-tømning vs. klinisk pumpestop i ketonmodellen og manglende eksplicit pH-/bikarbonat-tilstand), `S03` (Smart 2013 tidlig 90-min postprandial stigning og sen kombineret HFLP-peak; Paterson 2016 tidlig 60–120 min proteinretning) samt `S05`/`S06` (designvalg om natlig trænings søvneffekt og samvariation af vægt/ISF på tværs af arketyper).

### Samlet optælling af deduplikerede fund

Alle overlap mellem de tre del-audits er forenet under ét kanonisk ID, så intet tælles dobbelt:
- **`P-03`** forener `phys-audit` (`F03`) og `game-ui-audit` (`2.3`) om alle brud på `Hvad Nu Hvis`-fidelitet (ikke-midnats `startTimeMinutes`, Box Challenge `loseLife`, Bane 10 natlig `cgmCompressionAlarm`, manglende `lockInInsights: true` på Bane 10 stress/sygdom samt sletbare `autoFood`/`autoMotion`).
- **`P-04`** forener `phys-audit` (`F04`) og `game-ui-audit` (`4.1.4`, `5.5.1`) om `physiology-dashboard.html` og `getPhysiologySnapshot()` — inkl. eksakt dimensionsverifikation af plasma-insulinfaktoren (`I * V_I / 1000` mod `I` giver en faktor **`1000 / V_I = 119,0×` for lavt** ved 70 kg, `208,3×` ved 40 kg og `83,3×` ved 100 kg — ikke `~8.400×`).
- **`P-06`** forener `phys-audit` (`F06`) og `game-ui-audit` (`2.8.3`) om `basalLow`-tippets `{hoursSinceBasal} = "?"`-fejl, tidlige udløsning og fravær på Bane 4.
- **`P-12`** og **`P-13`** forener `phys-audit` (`F14`, `F15`) og `game-ui-audit` (`4.1.3`, `4.1.5`, `4.2.1–4.2.4`) om tip-triggere vs. aktiv fysik og tværgående resistens-/IOB-koblinger.
- **`D-05`** og **`D-06`** adskiller rent det døde krydslink og manglende `#glucotoxicity`-afsnit (`SA-08`) fra de øvrige syv kode-mod-dokumentationsmodsigelser i `MODEL-IMPLEMENTATION.md` (`F12`).

| Del | Område | `KRITISK` | `ADVARSEL` | `NOTE` | I alt |
|---|---|---:|---:|---:|---:|
| **Del 1** | Fysiologisk simulation, ODE'er, numerik, massebalance & snapshots (`P-01`–`P-13`) | 4 | 8 | 1 | **13** |
| **Del 2** | Spilmekanik, baner, UI, lyd/alarmer, i18n, etik & desktop/mobil (`U-01`–`U-25`) | 7 | 15 | 3 | **25** |
| **Del 3** | Inkonsistenser mellem kode og teknisk dokumentation (`D-01`–`D-10`) | 5 | 3 | 2 | **10** |
| **Del 4** | Videnskabelig litteratur, evidens og kildeaudit (`S-01`–`S-17`) | 4 | 10 | 3 | **17** |
| **Total** | **Samlet deduplikeret fundliste** | **20** | **36** | **9** | **65** |

### Top-10 prioriteret rækkefølge (vigtigste fund på tværs af hele systemet)

1. **`U-01` & `U-02` (`KRITISK` — UI-crash og fastlåste slutskærme):** `Space`, `ArrowRight` eller lukning af Hjælp/Highscore inde i `Hvad Nu Hvis` kaster `TypeError: game.update is not a function`; global `Escape` fjerner obligatoriske slutskærme (Bane gennemført, Game Over, Mistet liv) råt fra DOM, så spilleren strander uden knapper.
2. **`P-01` (`KRITISK` — Døgn-ISF-skaleret 25–28 t basaldepot):** `initSteadyState`, konstruktør og Box Challenge `_resetToStableBG` dividerer hele det døgndækkende basaldepot med øjeblikkelig `circadianISF(t)`. Cold-start kl. `00:00` underdoserer basalen med `-16,7 %`, og Box respawn kl. `08:00` giver `+42,9 %` over-basal (`23,49 E` vs. `13,70 E` kl. `19:00`), som driver spilleren i spontan hypoglykæmi (`3,47 mmol/L`) uden bolus eller træning.
3. **`U-04` & `U-05` (`KRITISK` — Kampagnegating omgås fuldstændigt):** `updateBasalPresetUI()` overskriver på hver frame Bane 1's `maxBolusDose: 2` til `10–20 E` på hurtiginsulin-skyderen, og `.campaign-disabled` bruger kun `pointer-events: none`, så alle låste knapper kan aktiveres med `Tab` + `Enter`/`Space`.
4. **`P-03` (`KRITISK` — `Hvad Nu Hvis` mister starttilstand, livstab og Bane 10-hændelser):** Baner med `startTimeMinutes >= 30` mister `engineState` på Dag 1 og alle Dag 1-handlinger på Dag 2; Box Challenge-livstab afbryder replay-kurven ved første dødstidspunkt; Bane 10 mister stress/sygdom (`lockInInsights` mangler) og søvntab fra natlige CGM-kompressionsalarmer.
5. **`P-02` (`KRITISK` — Lækage over Box Challenge-respawn):** `_resetToStableBG` lader en igangværende `activeGlucagon`-injektion køre videre oven i nyopfyldt leverglykogen (`7,0 -> 19,71 mmol/L` på 39 min) og efterlader `cgmLowAlarmArmed = false` ved respawn under `4,5 mmol/L`, så næste hypo får nul CGM-alarmer.
6. **`U-03`, `U-06` & `U-07` (`KRITISK` — Mobil-paritetsbrud):** Mobil nulstiller aldrig `trainingModeUsedThisSession` mellem kampagnebaner (blokerer permanent stjerner/rekorder), viser frossent CGM-tal som aktiv måling under 3-timers sensorudfald uden fingerprik på grafen, og viser rå `game.iob` (~22 % lavere end injiceret dosis) i stedet for `displayIOB`.
7. **`D-01`–`D-05` & `S-01`–`S-04` (`KRITISK` — Kilde- og citatkorruption i videnskabs-/modeldokumenter):** Opdigtede førsteforfattere (`Kudva`, `Agianniotis`, `Ajmera`), bynavn citeret som forfatter (`Sohag 2022` -> Hegab 2022), ikke-eksisterende glukagonkilder (`Carstensen 1994`), forkerte PMID'er/DOI'er i `MODEL-IMPLEMENTATION.md` og `SOURCES.md`, anakronistisk Evans 2011-brug til glargin U300, biokemisk fejl i §23 og dødt `#glucotoxicity`-anker.
8. **`P-04` (`KRITISK` — Defekt telemetri på `physiology-dashboard.html`):** Plasma-insulin vises `119,0×` for lavt ved 70 kg (`mU / 1000` mærket `mU/L`), træningsfølsomhedskurven er låst til `1,0` selv ved aktiv PEIS på `2,5×`, passiv `E2` plottes som aktiv følsomhed, og stress-aksen `[0, 0.5]` klipper `counterRegFactor` og `chronicStressLevel`.
9. **`U-16`, `U-17` & `U-18` (`ADVARSEL` — Scoring-, TIR- og `trueBG`-lækage):** `calculateStars()` mangler TBR-loft (tillader op til 14 % hypoglykæmi ved 2★), desktop/mobil/stjerner bruger tre uforenelige TIR-vinduer (og springer CGM-udfald over i statistikken), og `updateNormoPoints` afslører `trueBG` live gennem `(x2.0)`/`(x0.0)` og zonelyde.
10. **`P-05`, `P-06` & `P-10` (`ADVARSEL` — Høj-hastigheds-sampling, `"?"` i `basalLow`-tip og faste-glykogen):** `1440x` ved lav FPS skaber `42/73` duplikerede CGM-tidsstempler og falske faldalarmer; `basalLow` skriver `"for ? timer siden"` efter depotudløb; og leverglykogen fyldes til `120 g` under ren faste (`BG > 5,0`), men kollapser over et diskontinuert trin ved `BG = 4,0` uden sultketose.

---

## Del 1: Fysiologisk simulation, ODE'er, numerisk stabilitet, massebalance og state/snapshots

### 1.0 Subsystem- og dimensionsmatrix

| Subsystem | Filer & linjer | Enheds-/dimensionsbalance | Massebevarelse & grænser | Euler `dt`-konvergens (`1,0` vs. `0,02 min`) | Vurdering |
|---|---|---|---|---|---|
| **Hovorka glukose (`Q1`, `Q2`)** | `js/hovorka.js:630-709` | `[mmol/min]` i alle fluxled (`U_G`, `EGP`, `F_01c`, `F_R`, transport, kontraktion) | Ingen skjulte dræn; glukagon overfører massebevarende fra `liverGlycogenGrams` til `Q1` (`0,18016 g/mmol`) | `max\|ΔBG\| = 0,135 mmol/L` over kompleks 24 t dag inkl. Høj cardio | `[OK]` |
| **Hovorka insulin & skyggekaskade (`S1,S2,I` / `S1b,S2b,Ib`)** | `js/hovorka.js:607-627, 742-756`, `js/physiology-engine.js:2073-2122` | `[mU]` i subkutane puljer, `[mU/min]` i `U_I`, `[mU/L]` i `I` og `Ib` (`k_e = 0,138 min⁻¹`) | Pr.-bolus `(s1, s2, tauI)` er eksakt additiv med `S1b/S2b`; rapid/basal-separation `Ib * V_I` er lineært eksakt | `max\|ΔIOB\| = 0,019 E` | `[OK]` (telemetri- og doc-fejl i **P-04**, **D-06**) |
| **Hill insulin-action (`x1, x2, x3`)** | `js/hovorka.js:569-605, 758-773` | Dimensionsløse aktiveringer; `EC50` i `[mU/L]`, `ka1..ka3` i `[min⁻¹]` | Mætter mod `_x1Max/_x2Max/_x3Max`; PEIS skifter kun muskel-`EC50` (`_peisMuscleFactor`) uden leverpåvirkning | Stabil (`τ = 18–83 min` >> `dt = 1 min`) | `[OK]` |
| **Separeret mave- & tarm-kulhydratmodel (`carbPools`)** | `js/physiology-engine.js:2135-2194`, `js/hovorka.js:633-658`, `js/foods.js:46-135` | `[g]` i mave, `[mmol]` i `carbPools[id]`, `[mmol/min]` i `U_G` (`A_G = 0,85` anvendes én gang) | Eksakt eksponentiel skridtløsning (`Math.exp` + `-Math.expm1`); nul massetab ved dynamiske skift i `tauG` | `max\|ΔCOB\| = 0,085 g` | `[OK]` |
| **Fedt/FFA-forsinkelse & protein-glukagon** | `js/physiology-engine.js:2178-2243` | `[g]` i mave/tarm; skaleret koncentrationsproxy i `ffaBlood` og `aminoAcidsBlood` | Eksakt eksponentiel mavetømning; fremadrettet Euler med `Math.max(0, ...)` i tarm (`TAU_FAT_ABS = 120 min`) | Stabil (`τ >= 45–180 min`) | `⚠️ DELVIST` (baseline `S03`; **P-11**) |
| **Ketogenese (`ketoneLevel`) & acidose (`acidosisLoad`)** | `js/physiology-engine.js:2245-2345` | `BHB` i `[mmol/L]`, rater i `[mmol/L/min]`, `acidosisLoad` i `[mmol·min/L]` | Michaelis-Menten clearance + renal udskillelse (`>0,5 mmol/L`); ingen sultketose under 72 t faste (**P-10**); startværdi `0,10` drifter til `0,150 mmol/L` ved steady state | `max\|ΔBHB\| = 0,0051 mmol/L` | `⚠️ DELVIST` (baseline `S02`; **P-10**) |
| **Hjernens energideficit & HAAF** | `js/physiology-engine.js:2317-2371` | `brainEnergyDeficit` og `hypoArea` i `[mmol·min/L]`, `counterRegFactor` i `[0,30; 1,00]` | Keton-neuroprotektion sænker effektiv tærskel ned mod gulv `1,5 mmol/L`; HAAF-restitution ved `BG >= 4,0` (`t½ = 72 t`) | Stabil | `[OK]` |
| **Stress, leverglykogen & nød-glukagon** | `js/physiology-engine.js:1446-1460, 2373-2551` | `liverGlycogenGrams` i `[g]`, `stressMultiplier` dimensionsløs | Glukagon lækker over Box respawn (**P-02**); leverglykogen fyldes under ren faste ved `BG > 5,0` og har diskontinuert trin ved `BG = 4,0` (**P-10**) | Stabil uden for `BG = 4,0`-trin | ❌ ÅBEN (**P-02**, **P-10**) |
| **Søvn, døgnrytme (`dawn`) & basal-steady-state** | `js/physiology-engine.js:805-885, 1250-1368, 2560-2639` | `lostSleepHoursTonight` i `[timer]`, `circadianISF` i `[0,70; 1,20]` | 25–28 t basaldepot divideres med øjeblikkelig `circadianISF(t)` (**P-01**); `modules.sleepDisruption` ignoreres ved nattræning (**P-08**) | Randfejl ved `07:00` og `22:00` (**P-08**) | ❌ ÅBEN (**P-01**, **P-08**) |
| **Motion & 3-komponent PEIS** | `js/physiology-engine.js:1867-1960, 2646-2754, 3415-3555`, `js/hovorka.js:680-720, 784` | `kcalPerMin` i `[kcal/min]`, `HR` i `[bpm]`, PEIS i `[1,0; 2,5]` | Kontinuert respons hen over `stopActivity()`; `E2` er passiv; dashboard viser død `exerciseFactor = 1,0` (**P-04**) | Stabil (`S04` verificeret) | `⚠️ DELVIST` (**P-04**, **D-09**) |
| **CGM-sensor, støj, kompression & sampling** | `js/physiology-engine.js:2807-2954`, `js/simulator.js:1364-1391` | `C` og `cgmBG` i `[mmol/L]`, `ka_int = 0,073 min⁻¹` (`τ ≈ 13,7 min`), clamp `[2,2; 30,0]` | Eksakt 5-min kadence i motor, men facaden overskriver tidsstempler ved `>5` sim-min/frame (**P-05**) og genaktiverer ikke lavalarm efter respawn `<4,5` (**P-02**) | Fejler i facade ved `1440x` + lav FPS (**P-05**) | ❌ ÅBEN (**P-02**, **P-05**) |
| **Snapshot / `importState` / `Hvad Nu Hvis`** | `js/physiology-engine.js:3780-3875`, `js/simulator.js:2121-2237`, `js/editor.js:200-343` | JSON-serialiserbart tilstandstræ | Udelader `steadyStateBasalRate` og `_last*` på `HovorkaModel` (**P-07**); fejler ved `startTimeMinutes >= 30`, Box `loseLife` og Bane 10-events (**P-03**) | Deterministisk kun når `engineState` bevares uden livstab | ❌ ÅBEN (**P-03**, **P-07**) |

---

### P-01 [KRITISK] — Døgn-ISF (`circadianISF`) skalerer hele det 25–28 timers basaldepot inverst ved oprettelsestidspunktet (cold-start-ubalance og `1,71×` Box Challenge respawn-lotteri)

- **Fil:** `js/physiology-engine.js:863`, `js/simulator.js:927`, `js/simulator.js:3788-3789` (sammenholdt med `js/hovorka.js:369-374` og `js/simulator.js:3647-3650`).
- **Problem:** `PhysiologyEngine.initSteadyState()`, `Simulator`-konstruktøren og `Simulator._resetToStableBG()` beregner dosis for et **25–28 timers langtidsvirkende basaldepot** ved at dividere `steadyStateBasalRate` med `this.circadianISF` på det **ene klokkeslæt**, hvor depotet oprettes (`dose = ssRate * effectiveArea / (1000 * ba * this.circadianISF)`). Et langtidsvirkende basaldepot virker over hele døgnet (døgngennemsnit af `circadianISF ≈ 0,98`), ikke kun i oprettelsesminuttet (`0,70` kl. `08:00` vs. `1,20` kl. `00:00`/`19:00`). Samtidig initialiseres Hovorkas skyggekaskade (`S1b, S2b, Ib, I`) til **uskaléret** `ssRate` med `_amplitudeMod = 1.0`, `startBG = 6.0` skalerer kun `Q1/Q2/C` uden at opdatere `I, x1, x2, x3`, og muskelleddene `x1, x2` er ikke-lineære i `I` (Hill-eksponent `n = 1,5`).
- **Evidens (kvantitativ Node-probe, 70 kg Erik, `ISF = 3,0`, `ICR = 10`, `ssRate = 9,363 mU/min`):**
  1. **Cold-start kl. `00:00` (`circadianISF = 1,20`) i Bane 3–10, Sandbox og Box Challenge (`#9` pkt. 1):** Det medbragte basaldepot nedskaleres med `-16,7 %` (`basalInsRate / ssRate = 0,833` på hele plateauet), mens `I` starter på `8,08 mU/L` og `_amplitudeMod` springer fra `1,00` til `1,20` på tick 1. Fra `startBG = 6,00 mmol/L` falder BG derfor først til `5,29 mmol/L` kl. `03:00–04:00` (i Sandbox `5,50 -> 4,97 mmol/L`) og stiger derefter kraftigt under dawn, så BG når `8,50 mmol/L` kl. `08:00` og `11,40 mmol/L` kl. `12:00` (mod `6,70` og `9,36 mmol/L` ved et uskaléret `1,0×` depot; i Sandbox `12,02 mmol/L` kl. `12:00`).
  2. **Klokkeslætsafhængighed i `initSteadyState(5.5, { preInjectAgeHours: 3 })` (12 timers kørsel uden indgreb):** Init kl. `00:00` (`cISF = 1,20`) giver `13,70 E` -> slut-BG **`11,30 mmol/L`**; init kl. `14:00` (`cISF = 1,00`) giver `16,44 E` -> slut-BG **`4,00 mmol/L`**; init kl. `08:00` (`cISF = 0,70`) giver **`23,49 E` (`+71,4 %`)** -> slut-BG **`3,62 mmol/L`** (`min = 3,54 mmol/L`, hypoglykæmi).
  3. **Box Challenge `_resetToStableBG(7.0)` respawn-lotteri (`#9` pkt. 2):** Respawn kl. `08:00` (`cISF = 0,70`) opretter **`23,49 E`** basal (`1,43 × ssRate` i de næste 16 timer ind i aftenen hvor `cISF = 1,20`, dvs. `1,71×` effektiv basalvirkning) og sender spilleren i **spontan hypoglykæmi på `3,47 mmol/L`** efter 8–10 timer uden én eneste bolus eller aktivitet. Respawn kl. `19:00` (`cISF = 1,20`) opretter derimod **`13,70 E`** (`0,83 × ssRate`, `minBG = 5,81`, slut-BG `10,85 mmol/L` efter 14 t).
- **Forslag:** Fjern divisionen med `this.circadianISF` ved dimensionering af langtidsvirkende basaldepoter i `js/physiology-engine.js:863`, `js/simulator.js:927` og `js/simulator.js:3788-3789` (i overensstemmelse med `calculateRecommendedBasal()`). Sæt desuden `hovorka.setInsulinModifiers(this.circadianISF, 1.0)` før initialisering af `x1..x3` i `initSteadyState`, og kontrollér kampagnebanernes morgenbalance efter fjernelse af den utilsigtede `-16,7 %` Dag 1-underdosering.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `circadianISF`-division fjernet på 25–28 t basaldepoter i `initSteadyState`, `Simulator`-konstruktør og `_resetToStableBG`; `00:00`/`08:00`/`19:00` giver ens depot. `simulation.test.js` 197/197 OK; 2 golden-master-traces (`basal-24h`, `cgm-noise`) afviger bevidst pga. korrigeret midnatsdepot og er ikke overskrevet.)

---

### P-02 [KRITISK] — `_resetToStableBG()` efterlader aktiv nød-glukagon (`activeGlucagon`) og afvæbnet CGM-lavalarm (`cgmLowAlarmArmed = false`) efter Box Challenge-respawn

- **Fil:** `js/simulator.js:3589-3806`, `js/physiology-engine.js:2517-2551, 2946-2951, 3204`.
- **Problem:** Ved livstab i Box Challenge rydder `_resetToStableBG(targetBG)` hurtig insulin, madpuljer, stress og ketoner og genopfylder `liverGlycogenGrams = 120 g`, men glemmer tre felter:
  1. `this.engine.activeGlucagon` nulstilles ikke. Trykkede spilleren på glukagon kort før `brainEnergyDeficit >= 8.0` udløste livstabet, fortsætter `_substepGlucagon()` med at tømme `35 g` glukose (`194,3 mmol`) ind i `Q1` oven i `7,0 mmol/L` uden aktiv bolus-IOB.
  2. `this.engine.cgmLowAlarmArmed` forbliver `false` efter hypo-livstab, fordi `_resetToStableBG` skriver direkte til `hovorka.state[4, 5, 15]` i stedet for at kalde `this.engine.setBG(targetBG)` (`js/physiology-engine.js:3204`). Når `_findSafeRespawnBG()` ved et lavt boksloft vælger `safeBG` i `[3,0; 4,4]` (`js/simulator.js:3451-3453`), passerer `cgmBG` aldrig genaktiveringsgrænsen `>= 4,5` (`js/physiology-engine.js:2946`), så næste hypo-episode får nul CGM-alarmer.
  3. `this.engine.lastMuscleContractionEndTime` nulstilles heller ikke.
- **Evidens (Node-prober 2b og 2c):**
  - `useGlucagon()` lige før `_resetToStableBG(7.0)` efterlader `activeGlucagon` aktiv og sender post-respawn `trueBG` fra `7,00` til **`19,71 mmol/L` efter 39 minutter**.
  - Efter hypo ved `3,6 mmol/L` (`cgmLowAlarmArmed = false`) + `_resetToStableBG(4.2)` + nyt fald til `3,4 mmol/L` udløses **0 nye `cgm-low-alarm`-events** (`1` alarm i alt mod `2` forventede).
- **Forslag:** Nulstil `this.engine.activeGlucagon = null` og `this.engine.lastMuscleContractionEndTime = null`, og brug `this.engine.setBG(targetBG)` (eller sæt `this.engine.cgmLowAlarmArmed = targetBG >= 4.0`) i `_resetToStableBG()`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `_resetToStableBG()` nulstiller `activeGlucagon` og `lastMuscleContractionEndTime` samt genbevæbner `cgmLowAlarmArmed = targetBG >= 4.0`.)

---

### P-03 [KRITISK] — `Hvad Nu Hvis` (`exportInsightsScenario` + `Editor.recompute`) mister starttilstand ved banestart `>= 00:30`, afbryder kurven ved Box Challenge-livstab og taber Bane 10's stress-, sygdoms- og kompressionshændelser

- **Fil:** `js/simulator.js:968, 2091-2104, 2121-2236, 2693-2706`, `js/editor.js:212-225, 308-321`, `js/campaign-core.js:1078-1122, 1738-1774`, `js/levels.js:1342-1662`, `js/guide-data.js:83, 89`.
- **Problem *(forener `phys-audit` F03 og `game-ui-audit` 2.3)*:**
  1. **Ikke-midnats `startTimeMinutes >= 30` (fx `420` = kl. `07:00`, dokumenteret som standard i `js/levels.js:42`):** Start-snapshottet gemmes med `timeOfDay = startTimeMinutes` (`420`), men `exportInsightsScenario()` filtrerer `snapshot.timeOfDay < 30` (`js/simulator.js:2125`). På Dag 1 bliver `startSnapshot = null`, `scenario.engineState` udelades, `windowStartMin` falder til `0`, og `Editor.resetEngineToStart()` starter fra generisk kl. `00:00` (`BG = 5,5`, `dawn: 1`, 16 t basal på 28 t profil) — hvilket sletter `startTimeMinutes`, `startBG`, `dawnEffectEnabled: false`, `basalPreInjected: false` og `startMuscleGlycogenFraction`. På Dag 2 (selv efter kun 19 timers spil `< 72 t`) vælges midnat ved `1440`, så **alle Dag 1-handlinger slettes**.
  2. **Box Challenge-livstab (`loseLife`) afbryder replayet:** `sourceIncidents` eksporteres kun som visuelle prikker uden respawn-tilstandsskift. I `Editor.recompute()` rammer motoren `deathCauseAt(fr)` ved første livstab og **afbryder hele kurven med `break`** (`js/editor.js:318`), så alt spil på liv 2 og 3 forsvinder.
  3. **Bane 10 stress, sygdom og kompressionsalarm tabes, mens uventet mad/motion bliver sletbar:**
     - I Bane 10 mangler `lockInInsights: true` på `presentation_stress` (`acuteStress`), `busy_conflict` (`acuteStress`) og `mild_illness` (`chronicStress`) (`js/levels.js:1342-1662`), modsat Bane 9 (`js/levels.js:1185, 1194`) og i strid med løftet i Spilguiden (`js/guide-data.js:83, 89`). `getInsightsLockedEvents()` returnerer derfor `[]`, så den blå kurve afviger kraftigt fra den grå reference (`sourceBg`) før nogen redigering.
     - Natlig `cgmCompressionAlarm` vækker i live-spil karakteren (`_sampleCgm` `forceWake` + `handleNightIntervention`), så `applySleepDebt()` kl. `07:00` øger `chronicStressLevel`, men `supportedTypes` i `getInsightsLockedEvents` tillader kun `['acuteStress', 'chronicStress']`, så søvntabet forsvinder i `Hvad Nu Hvis`.
     - Uventede `autoFood`- og `autoMotion`-events (`cake`, `pizza`, `bus_run`, `heavy_lifting`) kalder `sim.addFood` / `sim.startAktivitet` direkte (`js/campaign-core.js:1095, 1119`), hvilket både registrerer dem som spillerhandlinger i `campaignEngine.recordAction` og gør dem frit sletbare/flytbare i `Hvad Nu Hvis`.
- **Evidens (Node-prober 3b, 3c, 3d + kodeverifikation):**
  - Banestart `420 min` (`startBG = 9,0`, `dawn = false`, `noBasal`) efter 3 t spil: `hasEngineState = false`, `playedUntilMin = 600`; på Dag 2 (`t = 1560 min`): `exportedEventsCount = 0` (2 Dag 1-handlinger slettet).
  - Box Challenge med `8 E` hurtig insulin kl. `00:00`: live mister liv ved `t = 85 min`, respawner og spiller til `t = 480 min` (`BG = 9,10 mmol/L`); `Editor`-replay dør og stopper ved `t = 85 min` (`BG = 0,78 mmol/L`).
  - Bane 10 natlig kompressionsalarm kl. `02:00` (selv med `lockInInsights: true`): live kl. `10:00` har `chronicStress = 0,052` og `BG = 14,42 mmol/L` mod replay `chronicStress = 0,000` og `BG = 13,79 mmol/L` (**`ΔBG = +0,63 mmol/L`**).
- **Forslag:** (1) Mærk konstruktørens start-snapshot med `isInitial: true` og accepter `snapshot.isInitial || snapshot.timeOfDay < 30` i `exportInsightsScenario()`. (2) Håndtér Box Challenge-livstab ved enten at starte `Hvad Nu Hvis`-vinduet efter seneste respawn eller genafspille låste respawn-snapshots. (3) Sæt `lockInInsights: true` på Bane 10's stress-/sygdoms-templates, eksportér låste `autoFood`/`autoMotion` (uden `recordAction`) som ikke-sletbare hændelser, og medtag natlige opvågninger fra `cgmCompressionAlarm` i `lockedEvents`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `isInitial`-snapshot bevares ved `startTimeMinutes >= 30`, Bane 10 stress/sygdom samt `autoFood`/`autoMotion` (`cake`, `pizza`, `bus_run`, `heavy_lifting`) har `lockInInsights: true` og kalder ikke `recordAction`/`_recordScenarioEvent`, og Box Challenge eksporterer read-only `respawnState` så `Editor.recompute()`/`simulateBg()` genafspiller liv 2 og 3 uden at påvirke live-spillet. Natlig `cgmCompressionAlarm` er bevidst udskudt til `TODO #55` med kodekommentarer i `js/levels.js` og `js/campaign-core.js`.)

---

### P-04 [KRITISK] — `physiology-dashboard.html` og `getPhysiologySnapshot()` viser `119,0×` forkert plasma-insulinenhed, død `exerciseFactor = 1,0` trods `2,5×` PEIS, afklippede stresskurver, passiv `E2` og kun `mmol/L`

- **Fil:** `js/physiology-engine.js:3003, 3066`, `js/hovorka.js:715, 784`, `physiology-dashboard.html:6, 240, 314, 510-540, 591, 606, 617-622, 640`.
- **Problem *(forener `phys-audit` F04 og `game-ui-audit` 4.1.4 & 5.5.1)*:**
  1. **119,0× enhedsfejl på plasma-insulin:** `getPhysiologySnapshot().insulin.plasmaInsulin` (`js/physiology-engine.js:3003`) returnerer total plasma-insulin**masse** `I * V_I` i `[mU]` (ikke koncentration i `[mU/L]`). `physiology-dashboard.html:591` dividerer med `1000` (`= I * V_I / 1000`, dvs. masse i **Enheder `E`**) og mærker serien **`Plasma (mU/L)`** (`linje 240`). Fordi værdien allerede var ganget med `V_I` i motoren, vises kurven en faktor **`1000 / V_I` for lavt**: ved 70 kg (`V_I = 8,40 L`) er den **`119,0×` for lav** (`208,3×` ved 40 kg, `83,3×` ved 100 kg), og højre y-akses `Math.round` viser kun `0` og `1`.
  2. **Død `Exercise`-følsomhedskurve:** `snapshot.sensitivity.exerciseFactor` (`js/physiology-engine.js:3066`) læser `this.hovorka._lastExerciseFactor || 1`, som i `js/hovorka.js:715` er fastkodet til `1.0`, mens den reelle PEIS-faktor bor i `this._lastPeisFactor` (op til `2,50×`). Dashboardets grønne `Exercise`-kurve (`linje 606`) er derfor altid flad på `1,0`.
  3. **Passiv `E2` plottes som aktiv følsomhed:** `E2 (post-ex)` beskrives som `"Post-exercise insulin sensitivity"` (`physiology-dashboard.html:314, 640`), selvom `E2` er frakoblet fysiologien (`js/hovorka.js:784`).
  4. **Afklippet stresspanel og fastlåst `mmol/L`:** Stresspanelets faste y-akse `[0, 0.5]` (`linje 617-622`) klipper `counterRegFactor` (`0,30–1,00`, normal `1,00`) og `chronicStressLevel` (op til `1,00`) og udelader `exerciseHepaticDrive` (op til `1,25`). Desuden ignorerer hele dashboardet `appSettings.bgUnit === 'mg'` og blander dansk `<title>` med engelske tooltips.
- **Evidens (Node-probe 5c-iv — `4 E` bolus + `60 min` Høj cardio ved 70 kg):** Sand `hovorka.plasmaInsulin = 23,75 mU/L` (`V_I = 8,40 L`); `snapshot.insulin.plasmaInsulin = 199,54 mU`; dashboard plotter `0,1995` som `"Plasma (mU/L)"` (`23,75 / 0,19954 = 119,0×`). Samtidig er `engine._lastPeisFactor = 2,500`, mens `snapshot.sensitivity.exerciseFactor = 1,000`.
- **Forslag:** Eksponér `plasmaInsulinConcentration: s[I]` (`[mU/L]`) i `getPhysiologySnapshot().insulin` og plot den direkte uden `/ 1000`; returnér `(this.currentISF, this._lastPeisFactor || 1)` i `sensitivity.exerciseFactor`; erstat `E2` med PEIS-komponenterne (`fast/early/late`); udvid stress-aksen til `[0, 1.3]` inkl. `exerciseHepaticDrive`; og respekter `bgUnit`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `plasmaInsulinConcentration` `[mU/L]` uden `/ 1000`, reel `_lastPeisFactor` som `exerciseFactor`, passiv `E2` fjernet fra snapshot og dashboard og erstattet af `peisFast`/`peisEarly`/`peisLate` + `muscleGlycogenReserve`, stress-akse `[0, 1.3]` med HTML-legende for `exerciseHepaticDrive`, `mg/dL`-understøttelse via `bgUnit`, samt ensartet `<title>` og DA/EN-labels.)

---

### P-05 [ADVARSEL] — Høj spilhastighed (`720x`/`1440x`) ved lav FPS (`deltaTime` op til `0,5 s`) skaber duplikerede CGM-tidsstempler og falske `steepDropWarning`-alarmer

- **Fil:** `js/game.js:81`, `js/simulator.js:1364-1391, 1740-1745`, `js/physiology-engine.js:2892-2954`.
- **Problem:** Kernemotoren opdeler store skridt i substeps `<= 1,0 min` og konvergerer tæt ved 60 FPS (`#9` pkt. 3). Men når faneblads-throttling eller lav FPS rammer `game.js:81`-loftet `deltaTime = 0,25–0,50 s` ved `speed = 720` eller `1440` (`6–12` sim-min i ét `update()`-kald), fejler to facade-mekanismer:
  1. `_sampleCgm()` emitter 2–3 `'cgm-sample'`-events under `engine.step(12.0)` uden sample-tid/værdi i payloaden. `_applyCgmSample()` (`js/simulator.js:1364-1391`) gemmer `this.totalSimMinutes` (slutminuttet `12,0`) og slutværdien `this.cgmBG` for **alle** events i batchen, hvilket skaber identiske tidsstempeldubletter i `cgmDataPoints`, `trueBgPoints` og `bgHistoryForStats` og mister mellemliggende 5-min målinger.
  2. `steepDropWarning` (`js/simulator.js:1741`) beregner `bgDropPerMinute = this.lastTrueBGForDropCheck - this.trueBG` **uden** at dividere med forløbne minutter `(this.totalSimMinutes - this.timeOfLastBGDropCheck)` — ved `12` sim-min/frame bliver testen `12×` for følsom.
- **Evidens (Node-probe 4b):** Ved 60 FPS (`dt = 1/60 s`, 6 t kørsel, `seed = 42`) ender `speed = 60, 240, 720, 1440` på `6,6671..6,6619 mmol/L` (`0` dubletter). Ved `speed = 1440, dt = 0,50 s` starter `cgmDataPoints` med `[12.0:5.50, 12.0:5.50, 12.0:5.50, 24.0:5.48, 24.0:5.48]` (**`42` duplikerede tidsstempler ud af `73` punkter**). Ved et blidt fald på `0,021 mmol/L/min` under `BG < 4,0` (`7×` under grænsen `0,15`) udløses `0` advarsler ved `60x`, men **`2` falske `steepDropWarning`** ved `1440x @ dt = 0,50 s`.
- **Forslag:** Læg `{ time: this.totalSimMinutes, cgmBG: this.cgmBG, trueBG: this.trueBG }` ind i `'cgm-sample'`-eventet fra `_sampleCgm()`, og divider `bgDropPerMinute` med `elapsed` i `js/simulator.js:1741`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `'cgm-sample'` bærer eksakt `{ time, cgmBG, trueBG }`, og `steepDropWarning` dividerer med `elapsed` minutter.)

---

### P-06 [ADVARSEL] — `basalLow`-tippet indsætter `{hoursSinceBasal} = "?"` ved udløbet/manglende basaldepot, påvirkes af `P-01` og mangler på Bane 4

- **Fil:** `js/campaign-core.js:2106-2133, 2339-2347`, `js/physiology-engine.js:1637`, `js/levels.js:217, 415, 513, 658-696, 761`, `js/i18n.js`.
- **Problem *(forener `phys-audit` F06 og `game-ui-audit` 2.8.3)*:**
  1. `PhysiologyEngine._prepStepInputs()` filtrerer udløbne basaldepoter ud af `activeLongInsulin` (`.filter(...)` når `(totalSimMinutes - injectionTime) >= totalDuration`, `js/physiology-engine.js:1637`), og Bane 2 starter med `activeLongInsulin = []`. Når `basalLow` udløses efter depotudløb (`actual = 0 < 0,70 * required`), søger `_tipCommitShown()` (`js/campaign-core.js:2340-2346`) kun i `sim.activeLongInsulin`, får `-Infinity` og sætter `hoursSinceBasal = '?'`, så spilleren ser: *"Eriks blodsukker begynder at stige. Sidste basaldosis var for ? timer siden."*
  2. Pga. **P-01** (`0,833 × ssRate` start-basal) falder `actual / required` under `0,70` allerede tidligt i halen, mens morgenens dawn giver `riseRate > 0,02` (`t = 416 min` / kl. `07:00` i Probe 5a ved depot-alder `22,9 t`).
  3. Bane 1, 2, 3 og 5 har `basalLow`-tippet, men **Bane 4 (`level4_meals`)** — første måltidsbane med fuldt fokus på bolus og `basalPreInjected: true` — mangler `basalLow`-advarslen, når Dag 1-basalen udløber.
- **Evidens:** Verificeret i Probe 5a (`activeLongInsulin.length === 0` -> `hoursSinceBasal = "?"` i `campaign.tip.basalLow`) samt gennemgang af `CAMPAIGN_LEVELS[3].tips`.
- **Forslag:** Spor `lastBasalInjectionTime` direkte på `PhysiologyEngine` (bevares efter `.filter(...)`-oprydningen), brug egen tekst når ingen basal endnu er givet (Bane 2), og tilføj `basalLow`-tippet på Bane 4.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `lastBasalInjectionTime` bevares efter udløbet depot, `basalLow` udløses ikke før første basal, og `tip_level4m_basal_low` er tilføjet på Bane 4.)

---

### P-07 [ADVARSEL] — `exportState()` / `importState()` udelader `hovorka.steadyStateBasalRate` og afledte telemetri-felter

- **Fil:** `js/physiology-engine.js:3792-3805, 3858-3871`, `js/editor.js:200-220`, `js/simulator.js:3643`.
- **Problem:** `exportState()` gemmer ikke `hovorka.steadyStateBasalRate` (eller `steadyStateTargetBG`/`steadyStateResidualBG`), `_amplitudeMod`, `_peisMuscleFactor`, `basalInsRate`, `rapidU_I`, `exerciseInput` eller `_lastEGP`, `_lastF01c`, `_lastFR`, `_lastTransport`, `_lastReturn`, `_lastDisposal`, `_lastContraction`. Ved `importState()` i en frisk `createEngine(profile)` uden `steadyState: true` (`Editor.makeEngine()`, `js/editor.js:200`) forbliver `steadyStateBasalRate === undefined` og `getPhysiologySnapshot()` returnerer `0` for `liver.egp` og `brain.f01c` indtil første `step()`.
- **Evidens (Probe 3a):** `src.hovorka.steadyStateBasalRate = 9,363` -> `dst.hovorka.steadyStateBasalRate = undefined`; `dst.getPhysiologySnapshot().liver.egp = 0,000` (mod `0,705 mmol/min`), `brain.f01c = 0,000` (mod `0,674 mmol/min`), `_amplitudeMod = 1,000` (mod `1,200`).
- **Forslag:** Medtag ovenstående `HovorkaModel`-felter i `exportState()` og `importState()`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `steadyStateBasalRate`, `_amplitudeMod`, `_peisMuscleFactor`, `_lastEGP`/`_lastF01c` m.fl. eksporteres og gendannes i `exportState`/`importState`.)

---

### P-08 [ADVARSEL] — `modules.sleepDisruption` (`0..1`) ignoreres ved natlig fysisk træning, og `_processSleepCrossings()` har randfejl ved kl. `07:00` og `22:00`

- **Fil:** `js/physiology-engine.js:1260-1271, 1329-1366, 3451-3463`, `docs/MODEL-API.md:118`.
- **Problem:**
  1. Kun `registerNightIntervention()` skalerer med `this.moduleScale('sleepDisruption')`. `startActivity()` (`linje 3451-3463`), `_accrueAwakeSleepLoss()` (`1260-1271`) og `applySleepDebt()` (`1329-1339`) ignorerer modulet, så natlig cardio/styrke giver 100 % søvntab og morgenstress selv ved `modules: { sleepDisruption: 0 }`.
  2. Ved start kl. `07:00–07:59` (`420 <= timeInMinutes < 480`) starter `_morningAlarmTriggeredDay = -1` og `_goodSleepTriggeredDay = -1`, så tick 1 udsender falsk `'morning-alarm'` og `'good-sleep'` uden forudgående nat.
  3. Ved et brudt skridt hen over kl. `22:00` (fx `1319,5 -> 1320,5` under aktiv træning) kører `_accrueAwakeSleepLoss` før `_processSleepCrossings` sætter `this.lostSleepHoursTonight = 0` (`linje 1354`), så søvntabet i `[1320,0; 1320,5]` slettes.
- **Evidens (Prober 5b-i..iii):** `sleepDisruption: 0` + cardio kl. `01–02` giver `chronicStressLevel = 0,168` kl. `07:30`; start ved `420 min` udsender `["cgm-sample","morning-alarm","good-sleep"]`; træning over `1319,5 -> 1320,5` giver `0,000 min` i stedet for `0,500 min` søvntab.
- **Forslag:** Gang `_accrueAwakeSleepLoss` (og nattevækning i `startActivity`) med `this.moduleScale('sleepDisruption')`, synkronisér `_morningAlarmTriggeredDay`/`_goodSleepTriggeredDay` ved init/tidssætning, og split optjening omkring `1320`-grænsen.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `modules.sleepDisruption` skalerer natlig træning og `_accrueAwakeSleepLoss`, start kl. `07:00–07:59` undertrykker falsk morgenalarm via `_hasStepped`, og krydsning over kl. `22:00` splitter søvntabsoptjening.)

---

### P-09 [ADVARSEL] — Nul-dosis API-kald (`units: 0`, `0 g` mad) giver nattevækning og nulstiller `acidosisWarningGiven`, og `new Simulator(null)` kaster `TypeError`

- **Fil:** `js/physiology-engine.js:3218-3222, 3324, 3354`, `js/simulator.js:205, 212`.
- **Problem:** `addRapidInsulin({ units: 0 })`, `addBasalInsulin({ units: 0 })` og `addFood({ carbs: 0, protein: 0, fat: 0 })` tillader `0` (`min: 0`), forbruger RNG, indsætter tomme objekter i køerne, vækker karakteren om natten (`registerNightIntervention` -> ≥30 min søvntab) og nulstiller `acidosisWarningGiven = false`. Desuden kaster `new Simulator(null)` `TypeError: Cannot read properties of null (reading 'characterId')` på `js/simulator.js:212`.
- **Evidens (Probe 5b-iv):** `addRapidInsulin({ units: 0 })` kl. `02:00` giver `activeFastInsulin.length = 1`, `lostSleepHoursTonight = 35,0 min` og `acidosisWarningGiven = false`.
- **Forslag:** Kræv `units > 0` og `(carbs + protein + fat) > 0` før bivirkninger udføres, og normalisér `profile = profile || {}` i `Simulator`-konstruktøren.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `units <= 0` og tomt måltid returnerer `false` uden bivirkninger, og `new Simulator(null)` normaliseres til `{}`.)

---

### P-10 [ADVARSEL] — Leverglykogen-heuristikken fylder glykogen til `120 g` under ren faste (`BG > 5,0`), har et diskontinuert GNG-trin ved `BG = 4,0` og nul sultketose

- **Fil:** `js/physiology-engine.js:1446-1448, 2245-2315, 2380, 2481-2510`.
- **Problem:**
  1. `postprandialStorage` (`js/physiology-engine.js:2493-2496`) kræver kun `this.trueBG > 5.0` og insulin (`insulinSynthGate`), uden krav om eksogen kulhydratabsorption. Ved normalt faste-BG (`5,48 mmol/L`) og `0 g` mad fyldes leverglykogen op fra `90 g` til **`120 g` under 72 timers total faste**.
  2. `gngReplenishment` (`linje 2481-2482`) falder i et diskontinuert trin fra `100 %` til **`0`** ved `this.trueBG < 4.0`. Presser en `+2 %` afrundet basaldosis (`25 E/døgn`) faste-BG marginalt under `4,0 mmol/L`, tømmes leverglykogen til `0,0 g`, hvorefter basal EGP falder til `75 %` og udløser et selvforstærkende kollaps til `BG = 1,31 mmol/L`.
  3. Ketonmodellen drives kun af insulinmangel og kostfedt-`ffaBlood`, så 72 timers total faste med normal basal giver **`BHB = 0,15–0,22 mmol/L`** (nul sultketose og nul `brainKetoneSupply`-beskyttelse, mod klinisk `1,5–4,0 mmol/L`, Cahill 1970).
  4. Kommentaren på `js/physiology-engine.js:2380` angiver `50 %` basal-EGP ved tom pulje, men `gngCompensation = (1 - this.glycogenReserve) * 0.25` (`linje 1447`, `gngBaseline` på `linje 1448`) holder det reelle gulv på **`75 %`**.
- **Evidens (Prober 5c-i, 5c-iii og eksakt `I_ss`-fasteprobe):** 72 t faste ved eksakt `I_ss = 8,077 mU/L` -> `BG = 5,48 mmol/L`, `liverGlycogen = 120,0 g`, `BHB = 0,219 mmol/L`; ved `25 E/døgn` basal -> `liverGlycogen = 0,0 g`, `BG = 1,31 mmol/L`, `BHB = 0,037 mmol/L`. `addAcuteStress(0.40)` ved `90 g` vs. `0 g` giver `EGP = 1,194` vs. `0,651 mmol/min` (`75 %` basal-gulv).
- **Forslag:** Gør `postprandialStorage` betinget af aktiv kulhydratabsorption (eller højere BG-tærskel), erstat det hårde trin ved `BG = 4,0` i `gngReplenishment` med en glat rampe (`3,0..4,5 mmol/L`), ret kommentaren på linje 2380 til `75 %`, og dokumentér manglende sultketose som modelafgrænsning.
- **STATUS:** ❌ ÅBEN

---

### P-11 [ADVARSEL] — `_computeBGForces()` mangler modulskalering (`ffaResistance`, `glucotoxicity`, `stressResponse`) og tilskriver altid kronisk stress til `'sleep'`

- **Fil:** `js/physiology-engine.js:3108-3146`.
- **Problem:** `_computeBGForces()` læser rå `this.ffaResistanceFactor` (`linje 3136`), rå `this.glucotoxicResistanceFactor` (`linje 3142`) og uskalerede stressled i `causes` (`linje 3112-3118`) uden `this.moduleScale(...)` eller `glycogenReserve`, så pile/kræfter rapporteres aktive selv når det tilhørende modul er sat til `0`. Desuden mærker linje 3127 altid `causes.chronic` som `'sleep'`, selv under sygdom (`chronicStress` i Bane 9/10) med `0` tabte søvntimer.
- **Evidens:** Direkte sammenholdning af `js/physiology-engine.js:3112-3144` med `1446-1456` og `2774-2778`.
- **Forslag:** Anvend de samme modulskalerede faktorer i `_computeBGForces()` som i `currentISF` og `stressMultiplier`, og adskil `'sleep'` fra `'illness'`/`'chronicStress'`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `_computeBGForces()` anvender modulskalering og mærker kun kronisk stress som `'sleep'`, når `sleepDebtAppliedForDay === day`.)

---

### P-12 [ADVARSEL] — Tip-triggere ude af takt med aktiv fysik på Bane 1, 2, 7, 10 og i Sandbox (`#9` pkt. 5)

- **Fil:** `js/levels.js:194-231, 405-412, 1007-1015, 1686-1731, 1915-1924`, `js/campaign-core.js:2028-2035, 2180, 2280`.
- **Problem *(forener `phys-audit` F14 og `game-ui-audit` 4.2.1–4.2.4)*:**
  1. **Bane 2 & Sandbox dawn-fejlattribution:** I Bane 2 (`basalPreInjected: false`, `js/levels.js:346`) mangler `tip_dag2_dawn` (`js/levels.js:405-412`, `bgAbove: 8.0`, `05:00–09:00`, `priority: 2`) betingelsen `condition: 'hasGivenBasal'`. Har spilleren endnu ikke sat basal, tilskriver tippet morgenstigningen dawn-effekten (*"selv når basalinsulinen virker"*), selvom `0 E` basal virker. I Sandbox/Box Challenge (`skipInCampaign: true` på `global_dawn`, `js/levels.js:1915-1924`) påstår `tips.dawnEffect` ligeledes ubetinget dawn ved `cgmBG > 8,0` kl. `05–09`, også når basal er udløbet eller spilleren netop har spist.
  2. **Bane 10 scriptede sensortips midt om natten uden hændelse:** `tip_level10_event_mode` (`time: 10` = kl. `00:10`), `tip_level10_cgm_compression` (`time: 30` = kl. `00:30`) og `tip_level10_sensor_loss` (`time: 360` = kl. `06:00`) (`js/levels.js:1686-1731`) fyrer på faste klokkeslæt på Nat 1, før nogen kompressions- eller sensorudfaldshændelse er indtruffet.
  3. **Bane 1 basal-tips vs. 30,5 t depot:** `tip_dag1_basal_onset` (`time: 540` = kl. `09:00`, `js/levels.js:225`) forklarer, hvordan basal bygger sig op, uden at tjekke `hasGivenBasal` / `afterAction: 'basalInsulin'`; og `tip_dag1_no_basal` fyrer kl. `08:00`, mens det 30,5 t medbragte depot stadig er på `100 %` plateau (`BG = 5,67 mmol/L`).
  4. **Bane 7 natlig gåtur & `CampaignCore` global-læk:** `tip_level7_strategic` (`js/levels.js:1007-1015`) mangler `timeWindow` og kan kl. `02:00` foreslå en gåtur (som straffer spilleren med søvntab og næste-dags resistens); desuden læser `CampaignCore` den globale `showISFLine` direkte (`js/campaign-core.js:2180, 2280`) i stedet for via `this.host`.
- **Evidens:** Probe 1a/5a samt kodeverifikation af `js/levels.js` og `js/campaign-core.js` (`requiresPhysics: 'dawnEffect'` fungerer dog korrekt på Bane 1).
- **Forslag:** Tilføj `condition: 'hasGivenBasal'` (eller aktiv basalrate-kontrol + ingen nyligt måltid) på `tip_dag2_dawn` og `global_dawn`; kobl Bane 10's sensortips til de faktiske sensor-events og `tip_dag1_basal_onset` til `afterAction: 'basalInsulin'`; giv `tip_level7_strategic` `timeWindow: { startHour: 7, endHour: 21 }`; og flyt `showISFLine`-opslaget ind i `host`.
- **STATUS:** ❌ ÅBEN

---

### P-13 [NOTE] — Tværgående resistensloft (`combinedResistance <= 2,5`), manglende `sleepResistanceFactor` i snapshot og forældet kommentar om IOB-drevet ketonmodel

- **Fil:** `js/physiology-engine.js:1329-1339, 1682-1699, 2017, 2774-2786, 3056-3068`, `js/ui.js:1878-1934`.
- **Problem & Evidens *(forener `phys-audit` F15 og `game-ui-audit` 4.1.3 & 4.1.5)*:**
  1. `combinedResistance = Math.min(2.5, stressResist * ffaResist * glucotoxResist)` forhindrer fuld insulinblokade ved samtidige ekstremer, mens `circadianISF` (`0,70` kl. `08:00`) multipliceres uden for loftet, så effektiv `currentISF` kan nå ned til `28 %` af basis (`0,84 mmol/L/E` ved basis `3,0`, Probe 5c-ii). Søvnresistens foldes ind i `chronicStressLevel` uden separat felt i `getPhysiologySnapshot().sensitivity` (`sleepResistanceFactor === undefined`), og `regenerateDawn()` ved midnat medregner kun søvntab fra `22:00–24:00`, ikke `00:00–07:00`.
  2. Desktop-HUD viser `displayIOB` (kun hurtiginsulin skaleret til injiceret dosis med `1 / 0,78`), mens ketonmodellen drives af total plasmainsulinkoncentration `plasmaI` `[mU/L]` (inkl. basal `Ib` efter subkutan absorption — kommentaren `"IOB-based ketone model"` på `js/physiology-engine.js:2017` er forældet). Event-ikonets 60-min ring er derimod korrekt forklaret i `tips.ringAfterInsulin`.
- **Forslag:** Dokumentér `combinedResistance <= 2.5` vs. `circadianISF` i `MODEL-IMPLEMENTATION.md` (**D-06**), udskil evt. søvnbidraget fra øvrig `chronicStressLevel` i `getPhysiologySnapshot()`, og opdatér kommentaren på `js/physiology-engine.js:2017`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — ketonkommentar rettet til `"plasma-insulin-based"`, `combinedResistance <= 2,5` vs. `circadianISF` (`28 %` ekstrem morgen-ISF) dokumenteret som eksplicit modelheuristik i kode og `MODEL-IMPLEMENTATION.md`, separat read-only `sleepResistanceFactor`/`sleepChronic` eksponeret i `getPhysiologySnapshot()`, og `circadianKortisolNiveau` opdaterer nu dawn-amplituden kontinuert ud fra nattens aktuelle søvntab og fastholder den hen over kl. `07:00`.)

---

## Del 2: Spilmekanik, baner, UI, `Hvad Nu Hvis`, lyd/alarmer, i18n og desktop/mobil

*(Bemærk: Bane 10's og Box Challenges `Hvad Nu Hvis`-replaybrud er behandlet samlet i **P-03**, dashboardets skala-/enhedsfejl i **P-04**, `basalLow`-tippet i **P-06** og tip-vs-fysik i **P-12** for at undgå dubletter.)*

### 2.1 Livscyklus, modaler, kampagnegating og mobil-paritet (`KRITISK`)

#### U-01 [KRITISK] — `Uncaught TypeError: game.update is not a function` i `Hvad Nu Hvis` (`insights`) ved `Space`, `ArrowRight` eller lukning af Hjælp/Highscore
- **Fil:** `js/main.js:1649, 2474-2498`, `js/game.js:66-127, 404, 720-734`, `js/ui.js:3168-3171, 4271-4274`, `js/editor.js:905-955`.
- **Problem:** Når **Indsigt → Hvad Nu Hvis** er åben, peger `game` på `Editor.facade` (`isGameOver: false`, `isPaused = true`), som ikke har nogen `update()`-metode. Tryk på `Space` (`js/main.js:2476`), `ArrowRight` (`js/main.js:2496` -> `changeSpeed(1)` i `1649`) eller åbning og lukning af **Hjælp** (`js/ui.js:3170`) / **Highscore** (`js/ui.js:4273`) kalder alle `togglePause()`, som sætter `isPaused = false` og starter `mainGameLoop`, hvorefter `game.update(deltaTime)` (`js/game.js:96`) kaster en uhåndteret `TypeError`.
- **Evidens:** Direkte kodevej fra alle fire handlere gennem `if (game && !game.isGameOver) togglePause()` til `mainGameLoop` (`js/game.js:96`).
- **Forslag:** Blokér `togglePause()` og `changeSpeed()` når `Editor.isActive()` / `currentGameMode === 'insights'`, og gem `wasAlreadyPaused` ved åbning af Hjælp/Highscore så manuelt pausede spil aldrig unpauses ved lukning.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `togglePause()` og `changeSpeed()` blokerer `isStaticMode()`, og Hjælp/Highscore gemmer `pausedByPopup`.)

#### U-02 [KRITISK] — Global `Escape`-handler fjerner obligatoriske slutskærme råt fra DOM og sletter skjulte underliggende popups under Spilguiden
- **Fil:** `js/main.js:2484-2491`, `js/ui.js:3168-3174, 3194-3197, 3279-3286, 3682-3720`, `js/campaign.js:258-340, 381-597`, `js/game.js:538-553`.
- **Problem:** `js/main.js:2486` kører ubetinget `const popup = document.querySelector('.popup-overlay'); if (popup) popup.remove();` ved `Escape`:
  1. På **Bane gennemført**, **Ikke bestået**, **Game Over**, **Box Day Complete** og **Mistet liv** fjerner `Escape` hele slutskærmen (også når spilleren blot trykker `Escape` for at springe stjerneanimationen i `runSyncedTirAnimation`, `js/ui.js:3704`, over), så spilleren strander på en død/afsluttet simulation uden knapper.
  2. Når **Spilguide** åbnes oven på en eksisterende popup (`showGuidePopup`, `js/ui.js:3194-3196`), skjules den underliggende popup først i DOM (`display = 'none'`). `document.querySelector('.popup-overlay')` vælger det *første* overlay i DOM og sletter derfor den skjulte underliggende popup (fx Baneintro eller Game Over), mens Spilguiden bliver stående.
  3. På `Hvad Nu Hvis`-bekræftelsen (`js/game.js:538`), Baneintro, Hjælp, Highscore og Stop-bekræftelse efterlader rå `.remove()` hængende tilstand (`body.insights-confirm-open` så grafens `PAUSE`-overlay aldrig vises igen, samt fastlåst pause).
- **Evidens:** `js/main.js:2484-2491` sammenholdt med DOM-rækkefølgen i `showGuidePopup` og cleanup-callbacks i `js/game.js:538` og `js/ui.js:3170`.
- **Forslag:** Brug en eksplicit lukke-callback på det *øverste synlige* overlay for popups der må lukkes med `Escape`, og forbyd `Escape`-lukning af obligatoriske slut-/livstabsskærme.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — global `Escape` lukker kun øverste synlige overlay via `_escapeClose` og er blokeret med `dataset.escapeBlocked` på obligatoriske slut-/livstabsskærme.)

#### U-03 [KRITISK] — Mobil `startCampaign()` nulstiller aldrig `trainingModeUsedThisSession` — én aktivering af Fysiologi-visning blokerer permanent stjerner og rekorder i alle efterfølgende baner
- **Fil:** `mobile/mobile.js:50, 137, 1470, 1708, 1735-1772, 2704`.
- **Problem:** `restartGame()` (`mobile/mobile.js:1708`) nulstiller `trainingModeUsedThisSession = false`, men `startCampaign()` (`mobile/mobile.js:1735-1772`) gør det ikke. Hvis spilleren på mobil slår Fysiologi-visning til én gang i Bane 1, returnerer `mobileHost.isScoreBlocked()` (`mobile/mobile.js:137`) `true` i samtlige efterfølgende kampagnebaner via *Næste bane*, *Prøv igen* eller *Baner*, indtil siden genindlæses helt.
- **Evidens:** Manglende nulstilling i `startCampaign()` (`mobile/mobile.js:1735-1772`) mod `restartGame()` (`1708`) og desktop `resetGame()`.
- **Forslag:** Tilføj `trainingModeUsedThisSession = false;` i `startCampaign()` ved `_physStartChecked = false` (`mobile/mobile.js:1757`).
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `trainingModeUsedThisSession = false` nulstilles nu i mobil `startCampaign()`.)

#### U-04 [KRITISK] — Bane 1 `maxBolusDose: 2` omgås fuldstændigt på hurtiginsulin-skyderen og dosis-stepperen (tillader 10–20 E i Bane 1)
- **Fil:** `js/campaign.js:136-163`, `js/ui.js:154-158, 224, 2478`, `js/main.js:1700-1702`, `js/levels.js:135`.
- **Problem:** `desktopApplyDockGating` (`js/campaign.js:155`) sætter `fastInsulinSlider.max = 2` ved start af Bane 1, men på næste frame overskriver `updateUI() -> updateBasalPresetUI()` (`js/ui.js:154-158`) `fastSlider.max = arch.bolusMax` (`10`, `15` eller `20`). Samtidig mangler `#giveFastInsulinButton` (`js/main.js:1700-1702`) et `campaignEngine.getMaxBolusDose()`-tjek, og `buildDoseStepper` (`js/ui.js:2478`) fastfryser `const max = parseFloat(slider.max)` (`10`) ved app-opstart (så stepperen både ignorerer `maxBolusDose: 2` i Bane 1 og blokerer `15–20 E` for Erik/Frank i senere baner).
- **Evidens:** `js/ui.js:154-158` kører hvert frame i `updateUI()` (`js/ui.js:224`) uden hensyn til `campaignEngine.getMaxBolusDose()`.
- **Forslag:** Sæt `fastSlider.max = Math.min(arch.bolusMax, campaignEngine?.getMaxBolusDose() ?? Infinity)` i `updateBasalPresetUI()`, læs `parseFloat(slider.max)` dynamisk i `buildDoseStepper`, og håndhæv `dose <= campaignEngine.getMaxBolusDose()` i alle hurtiginsulin-handlere.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `updateBasalPresetUI()` respekterer `campaignEngine.getMaxBolusDose()`, `buildDoseStepper` læser `min`/`max` dynamisk, og klikhandlere validerer `maxBolusDose`.)

#### U-05 [KRITISK] — Tastaturfokus (`Tab` + `Enter`/`Space`) omgår `.campaign-disabled` på både desktop og mobil
- **Fil:** `style.css:6464-6486`, `mobile/mobile.css:555`, `js/campaign.js:116-188`, `js/main.js:1690-1702, 1804-1809, 1833-1854`, `mobile/mobile.js:2181-2271, 2456-2487, 2534-2561`.
- **Problem:** `.campaign-disabled` sætter kun CSS `pointer-events: none` uden `button.disabled = true` eller `inert`, og klikhandlerne på bl.a. `#fastPreset4`, `#fastPreset8`, `#giveFastInsulinButton`, `.duration-chip` og T1D Kit-knapperne (samt `giveFast`, `startActivity`, `kitAction` på mobil) validerer ikke mod `campaignEngine.isActionAllowed(...)` / `getMaxBolusDose()`. Enhver låst knap kan derfor aktiveres med `Tab` + `Enter`/`Space`.
- **Evidens:** Inspektion af `style.css:6482`, `js/campaign.js:116-188` og de nævnte event-listeners i `js/main.js` og `mobile/mobile.js`.
- **Forslag:** Sæt `el.disabled = true` / `inert` i `desktopApplyDockGating` og `mobileApplyGating`, og tilføj adfærdsmæssig kampagnevalidering i selve action-funktionerne.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `disabled`/`inert` sat på låste kampagneelementer + adfærdsmæssig gating i klikhandlere på både desktop og mobil.)

#### U-06 [KRITISK] — Bane 10 CGM-udfald og fingerprik fungerer ikke visuelt på mobil: HUD viser frossent CGM-tal i 3 timer, og fingerprik/`floatingLabels` tegnes ikke på grafen
- **Fil:** `mobile/mobile.js:182-218, 731-810, 2534-2554`, `js/physiology-engine.js:2908-2913`, `js/simulator.js:1160, 1164, 2768-2779`.
- **Problem:** Under CGM-sensorudfald (`offline` + `warmup`, op til 180 min) eller `checking` tjekker mobilens `updateHud()` (`mobile/mobile.js:182-218`) aldrig `game.getCgmSensorStatus()`, men viser det frosne `game.cgmBG`-tal og den frosne trendpil som en aktiv grøn/orange/rød måling (modsat desktop `js/ui.js:244-275`, der viser `'---'` + status). Samtidig filtrerer mobilens `renderGraph()` (`mobile/mobile.js:736, 758-810`) fingerprik fra (`p.type === 'fingerprick'`) og tegner aldrig `game.floatingLabels`, så et fingerprik kun vises som en 2,6-sekunders toast og forsvinder fra grafen.
- **Evidens:** Direkte sammenligning af `mobile/mobile.js:182-218, 736` med `js/ui.js:244-275` og desktop `graph-renderer.js`.
- **Forslag:** Vis `'---'` + lokaliseret sensorstatus i mobilens `updateHud()`, når `getCgmSensorStatus() !== 'active'`, og tegn både fingerprik-markører og `floatingLabels` i `mobile/mobile.js:renderGraph()`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — mobil `updateHud()` viser `'---'` ved inaktiv sensor, og `renderGraph()` tegner både fingerprik-markører og `floatingLabels`.)

#### U-07 [KRITISK] — Mobil viser rå fysiologisk `game.iob` (~78 % biotilgængelighed) i stedet for `game.displayIOB`
- **Fil:** `mobile/mobile.js:219` vs. `js/physiology-engine.js:1687-1698` og `js/ui.js:278`.
- **Problem:** Mobilens `updateHud()` læser `game.iob` i stedet for `game.displayIOB` (`this.iob * bioavScale`), så en frisk bolus på `4,0 E` straks vises som `3,1 E` (~22 % lavere end den injicerede dosis og inkonsistent med desktop).
- **Evidens:** `mobile/mobile.js:219` (`game.iob`) vs. `js/ui.js:278` (`game.displayIOB`).
- **Forslag:** Brug `game.displayIOB` i `mobile/mobile.js:219`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — mobil `updateHud()` viser `game.displayIOB`.)

---

### 2.2 Kampagneflow, scoring, etik/tone (`INTENDED-PURPOSE.md`), i18n og UI (`ADVARSEL` / `NOTE`)

#### U-08 [ADVARSEL] — `Intro-tour` åbnet fra Hjælp midt i et spil overskriver live CGM-HUD, ophæver manuel pause, fanger `Escape` på velkomstskærmen og spiller speak hen over musik
- **Fil:** `js/ui.js:3102, 3170, 3303-3315, 4103, 4273`, `js/welcome-tour.js:945-1006, 1181-1217, 1869-1935`, `js/main.js:2467`.
- **Problem:** (1) Klik på *"Start intro-tour"* i Hjælp fjerner blot Hjælp-overlayet, lader `showCgmDemo()` overskrive aktivt `#cgm-hero` i DOM og åbner ved `endTour()` velkomstskærmen hen over det igangværende spil (hvor *"Start bane 1"* kalder `startGame('campaign')` uden `resetGame()`). (2) Lukning af Hjælp/Highscore unpauser et manuelt pauset spil. (3) `Escape` virker ikke på velkomstpopuppen (`.welcome-tour-overlay`). (4) `startTour()` sætter `audioEnabled = true` på tværs af `appSettings.muted` og dæmper ikke baggrundsmusikken `_musicAudio`.
- **Evidens:** Kodegennemgang af ovennævnte linjer i `js/ui.js`, `js/welcome-tour.js` og `js/main.js`.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-27 — `endTour()`-sløjfen ved gennemført trin 21 er rettet i `js/welcome-tour.js`, så `completed` starter kampagneflowet via `onStartCampaign` i stedet for at genåbne velkomstpopuppen; midt-spil `#cgm-hero`/pause/lyd-konflikt resterer)

#### U-09 [ADVARSEL] — `CampaignCore.loadLevel()` rydder aldrig `this.pendingDelayedTips`
- **Fil:** `js/campaign-core.js:632, 687-732, 960-1007, 1167, 1182`.
- **Problem:** Forsinkede CGM-tips (`+30` sim-min efter `cgmSensorLoss` / `cgmSelfTest` i Bane 10) bliver liggende i `this.pendingDelayedTips` ved baneskift eller genstart og udløses inde i efterfølgende baner (fx Bane 1).
- **Evidens:** `this.pendingDelayedTips = []` mangler i `loadLevel()` (`js/campaign-core.js:687-732`).
- **Forslag:** Tilføj `this.pendingDelayedTips = [];` i `CampaignCore.loadLevel()`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `this.pendingDelayedTips = []` nulstilles i `CampaignCore.loadLevel()`.)

#### U-10 [ADVARSEL] — `"Lav selv"` (`data-row-id="custom"`) er spærret i samtlige 10 kampagnebaner trods direkte opfordring i Bane 6 (`Buffet`)
- **Fil:** `js/levels.js:136, 361, 496, 632, 732, 878, 950, 1075, 1177, 1320`, `js/i18n.js:538, 1522`, `index.html:759`, `js/campaign.js:168-176`.
- **Problem:** Bane 6's introtekst siger eksplicit *"eller lave din egen ret"*, men Bane 6–10 sætter `enabledFoodRows: ['meals', 'lowCarb', 'adjustments']` uden `'custom'`, så `desktopApplyDockGating` låser `#customFoodToggle` (`data-row-id="custom"`) i hele kampagnen.
- **Evidens:** `js/levels.js:878` vs. `index.html:759` og `js/i18n.js:538`.
- **Forslag:** Inkludér `'custom'` (eller `enabledFoodRows: null`) på Bane 6–10, og sørg for tilsvarende adgang på mobil.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `'custom'` tilføjet til `enabledFoodRows` i Bane 6–10.)

#### U-11 [ADVARSEL] — Copy-paste-fejl i `desktopApplyDockGating`: Basal-overskriften dæmpes ud fra `!fastAllowed` i stedet for `!basalAllowed`
- **Fil:** `js/campaign.js:124-132`.
- **Problem & Evidens:** Linje 131 kører `basalLabel.classList.toggle('campaign-disabled', !fastAllowed)` i stedet for `!basalAllowed`, og linje 132 dæmper skillelinjen ud fra `!fastAllowed` alene.
- **Forslag:** Ret linje 131 til `!basalAllowed` og linje 132 til `!fastAllowed || !basalAllowed` (eller `!fastAllowed && !basalAllowed` afhængigt af ønsket visuel opdeling).
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `basalLabel` bruger `!basalAllowed` og `divider` bruger `!fastAllowed && !basalAllowed`.)

#### U-12 [ADVARSEL] — Bane 10 `autoFood` viser popup ved fuld mave (`ate === false`), afviger fra `FOODS.lagkage`, ignorerer børneportioner og har skæve markørvarigheder
- **Fil:** `js/campaign-core.js:1094-1105`, `js/levels.js:1411-1430, 1481-1495, 1542-1599`, `js/foods.js:168-180`.
- **Problem & Evidens:**
  1. `executeScheduledEvent` viser `showEventPopup()` / `showEventTip()` selv når `ate === false` (fuld mave), hvilket narrer spilleren til at boluse for 45–55 g kulhydrat der aldrig blev spist.
  2. Bane 10's `cake` (`45 g K, 5 g P, 22 g F, 110 g, 'sukker_fast'`) bruger navnenøglen `'food.cake'` (*Lagkage*), men afviger fra `FOODS.lagkage` (`60 g K, 6 g P, 24 g F, 150 g, 'hvidt_mel'`) og skalerer hverken `cake` eller `pizza` med `CHILD_PORTION_SCALE` for 40 kg børnearketyper (`Oscar`/`Olivia`).
  3. Tidslinjemarkøren for `sensor_knockoff` varer `105 min` mod selve udfaldets `180 min` (`120 + 60`), og `poor_sleep`-markøren varer `80 min` mod kompressionens `50 min`.
- **Forslag:** Spring popup/markør over (eller udskyd hændelsen) hvis `ate === false`, hent måltidsdata fra `FOODS` skaleret efter arketypens portionsfaktor, og synkronisér markørvarighederne i `js/levels.js` med hændelsernes faktiske varighed.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-23 — `autoFood` viser kun popup/tip når `ate` er sand, og markørvarigheder er rettet til `180 min`/`50 min`. Åben: `FOODS.lagkage`-synk og børneportioner på `cake`/`pizza`.)

#### U-13 [ADVARSEL] — Mobil mangler aktivitetstypen `Afslapning` (`afslapning`) trods Bane 7-tips om yoga og vejrtrækning
- **Fil:** `mobile/index.html:280-284`, `mobile/mobile.js:2502`, `js/i18n.js:547, 551, 1531, 1535`.
- **Problem & Evidens:** `#activitySetup` på mobil har kun knapper til `Cardio`, `Styrke` og `Blandet`, selvom Bane 7's tips på mobil opfordrer spilleren til at bruge `Afslapning`.
- **Forslag:** Tilføj `afslapning`-knappen i `mobile/index.html` og `typeKey`-mappen i `mobile/mobile.js:2502`.
- **STATUS:** ❌ ÅBEN

#### U-14 [ADVARSEL] — Mobilens hurtiginsulin-skyder ignorerer `arch.bolusMax` (låst til `10 E`) og hænger fast på `2,0 E` efter Bane 1
- **Fil:** `mobile/mobile.js:1714, 1735-1772, 2215, 2281, 2439-2453`, `js/archetypes.js:58, 70, 82`.
- **Problem & Evidens:** `mobileApplyGating` og `clearCampaignGating` hardcoder `10` i stedet for karakterens `bolusMax` (`15` for Erik/Eva, `20` for Frank/Fiona), og `startCampaign()` nulstiller ikke `fastSlider.value` efter Bane 1's `maxBolusDose: 2`.
- **Forslag:** Brug `Math.min(arch.bolusMax, gating.maxBolusDose)` på mobil og nulstil startværdien ved banestart.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — mobilens hurtiginsulin-skyder skaleres efter `nearestArchetype().bolusMax` og clampes ved banestart.)

#### U-15 [ADVARSEL] — `steepDropWarningDiv`, `showPopup` og kampagne-eventpopups er tavse stubs på mobil
- **Fil:** `mobile/mobile.js:59-60, 116`.
- **Problem & Evidens:** Mobil viser aldrig faldadvarslen ved hurtigt faldende lavt BG, og `mobileHost.emitPopup` returnerer altid `false`, så uventede Bane 10-hændelser (kage, pizza, busløb, sensorudfald) ikke pauser spillet ved `12t/min`–`24t/min`, men kun viser en kort `#tipBar`-besked.
- **Forslag:** Implementér en mobil event-modal (med auto-pause for `shouldPause !== false`) og vis `steepDropWarning` i mobilens HUD.
- **STATUS:** ❌ ÅBEN

#### U-16 [ADVARSEL] — Live `trueBG`-læk via Point-badge `(x2.0)`/`(x0.0)` og zonelyde (`#9` pkt. 4)
- **Fil:** `js/simulator.js:1921-1978`.
- **Problem & Evidens:** `updateNormoPoints()` opdaterer den synlige pointmultiplikator `(x2.0)`/`(x1.0)`/`(x0.5)`/`(x0.0)`, badgefarven og zonelydene (`bonus`, `inRange`, `hyperWarn`) ud fra **`this.trueBG`** i stedet for `cgmBG`. Dermed afslører UI'et det sande blodsukker 5–15 sim-minutter før CGM-kurven, under natlig CGM-kompression (viser `(x2.0)` mens CGM alarmerer `< 4,0`) og midt under et 3-timers CGM-sensorudfald uden fingerprik.
- **Forslag:** Lad den interne pointopsamling følge `trueBG` (eller skjules under sensorudfald), men vis/afspil kun live HUD-multiplikator og zonelyde ud fra aktiv `cgmBG` (og skjul multiplikatoren når CGM er offline).
- **STATUS:** ❌ ÅBEN

#### U-17 [ADVARSEL] — Tre uforenelige TIR-beregninger på tværs af stjerner, desktop og mobil samt nul statistik-sampling under CGM-sensorudfald (`#9` pkt. 4)
- **Fil:** `js/simulator.js:1365-1376, 1453-1463, 4049-4056`, `js/campaign-core.js:1541-1549`, `mobile/mobile.js:240-258, 2005`.
- **Problem & Evidens:** (1) Kampagnestjerner bruger 72 t `trueBG` fra `bgHistoryForStats`; desktop HUD viser kun rullende 24 t; mobil HUD bruger `cgmBG` + fingerprik fra `cgmDataPoints` (trunkeret ved 48 t, så Dag 1 falder ud på Dag 3 — mobil HUD kan vise grøn `71 %` mens slutskærmen giver `0★` ved `68 %`). (2) `_applyCgmSample()` skubber kun til `bgHistoryForStats` når `data.active === true` (`js/simulator.js:1365-1376`), så et 3-timers CGM-udfald i Bane 10 slet ikke tæller med i banens `trueBG`-TIR eller stjerner.
- **Forslag:** Optag altid `trueBG` til `bgHistoryForStats` på fast 5-min kadence uafhængigt af CGM-sensorstatus, og vis i kampagnetilstand banens samlede TIR konsekvent i både desktop- og mobil-HUD.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-23 — `bgHistoryForStats` optager nu `trueBG` under CGM-sensorudfald med `cgmBG: null` uden at ødelægge gennemsnit. Åben: harmonisering af de tre TIR-vinduer på tværs af desktop/mobil/stjerner.)

#### U-18 [ADVARSEL] — `calculateStars()` (`70 / 85 / 95 %` TIR) mangler TBR-loft og belønner hypoglykæmi-nær "surfing" (`#9` pkt. 28)
- **Fil:** `js/campaign-core.js:1520-1549`, `js/simulator.js:1950-1964`, `js/levels.js`.
- **Problem & Evidens:** `calculateStars()` har intet loft for tid under `4,0` eller `3,0 mmol/L` (modsat Battelino et al. 2019-konsensussen `< 4 %` under `3,9` og `< 1 %` under `3,0 mmol/L`, som citeres i `js/simulator.js:1915`). Fordi `2x`-bonuszonen (`5,0–6,0 mmol/L`) ligger tæt på `4,0`-grænsen, kan en spiller tilbringe **14 % af en 3-døgns bane (~10 timer) i hypoglykæmi** og stadig få **2★ + høj pointbonus**, mens `84 % TIR` med `0 %` hypo kun giver `1★` (og selv `3★` tillader op til 3,6 timers hypo).
- **Forslag:** Indfør et TBR-sikkerhedsloft i `calculateStars()` (fx krav om `< 4 %` tid `< 4,0 mmol/L` og `< 1 %` tid `< 3,0 mmol/L` for 2–3★).
- **STATUS:** ❌ ÅBEN

#### U-19 [ADVARSEL] — Spænding mod `docs/INTENDED-PURPOSE.md` (offentlig Debug/klinisk ISF) og alarmerende/imperativ ordlyd i `tips.pointsHypoZero` og `kit.ketone.title` (`#9` pkt. 8 & 9)
- **Fil:** `docs/INTENDED-PURPOSE.md:19, 25`, `index.html:180-195, 430-590`, `js/ui.js:485-530`, `js/i18n.js:268, 693, 1255, 1673`.
- **Problem & Evidens:**
  1. `docs/INTENDED-PURPOSE.md:19, 25` erklærer, at underliggende fysiologiske parametre ikke vises som kliniske værdier, og at ubegrænsede udviklerkontroller ikke indgår i den offentlige brugerflade — men `index.html` udstiller frit **Settings → Udvikler → Debug** samt eksakte `(mmol/L)/E`-tal for `Effektiv ISF` i både Debug, Blodsukkerkræfter og `physiology-dashboard.html`.
  2. `tips.pointsHypoZero` (`js/i18n.js:693, 1673`) kalder blodsukker under `4,0 mmol/L` for *"farligt lavt"* / *"dangerously low"* (klinisk misvisende for `3,0–3,9 mmol/L` og i strid med `AGENTS.md`'s ikke-skræmmende tone).
  3. `kit.ketone.title` (`js/i18n.js:268, 1255`) bruger 2.-persons imperativ og `"Farligt: > 1.5"` frem for neutral 3.-persons beskrivelse for `{characterName}` (interne `'survive'`-nøgler er derimod pænt omskrevet og lækker ikke).
- **Forslag:** Afstem offentlig Debug/ISF-visning med `docs/INTENDED-PURPOSE.md` (enten skjul udviklerkontroller/kliniske enheder bag dev-flag eller opdatér formålsdokumentets afgrænsning i samråd med MDR-strategien), og omskriv `tips.pointsHypoZero` samt `kit.ketone.title` til rolig, præcis 3.-persons oplysning.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-23 — `"farligt lavt"`/`"dangerously low"` og `"Farligt: > 1.5"`/`"Dangerous: > 1.5"` omskrevet til roligt sprog. Åben: produktbeslutning om offentlig Debug/ISF-visning mod `INTENDED-PURPOSE.md`.)

#### U-20 [ADVARSEL] — To manglende engelske nøgler i `js/i18n.js` skjult af linjestarts-regex i `tests/check-text-sync.sh`
- **Fil:** `js/i18n.js:1014, 1994`, `mobile/index.html:479, 483`, `tests/check-text-sync.sh:104`, `js/editor.js`.
- **Problem & Evidens:** `I18N.da` har `927` nøgler mod `925` i `I18N.en`: `'m.settings.cgm.help'` og `'m.settings.music'` mangler på engelsk. `tests/check-text-sync.sh:104` matcher kun første nøgle pr. linje (`/^\s+'[^']+'/gm`) og overser derfor >50 pakkede mobilnøgler på linje 1014/1994 (rapporterer falsk `OK`). Desuden refererer udkommenteret/intern kode i `js/editor.js` til 15 slettede `editor.*`-nøgler.
- **Forslag:** Tilføj de to manglende engelske nøgler i `js/i18n.js`, og lad `tests/check-text-sync.sh` evaluere `Object.keys(I18N.da)` mod `Object.keys(I18N.en)` direkte i Node i stedet for linje-regex.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `m.settings.cgm.help` og `m.settings.music` tilføjet i `I18N.en` (`927 = 927`), og `tests/check-text-sync.sh` sammenligner nu `Object.keys(I18N.da/en)` direkte.)

#### U-21 [ADVARSEL] — `#kitDextroButton`-tooltip lover `3g ren glukose (12 kcal)`, men knappen giver `10 g (40 kcal)`
- **Fil:** `js/i18n.js:266, 1253` vs. `js/main.js:1836-1845`, `mobile/mobile.js:2556-2559`, `js/foods.js:206-214`.
- **Problem & Evidens:** Både desktop og mobil tildeler `FOODS.druesukker` (`10 g` kulhydrat, `40 kcal`), mens `kit.dextro.title` angiver `3g` / `12 kcal` (`3,3×` fejl).
- **Forslag:** Opdatér `kit.dextro.title` på dansk og engelsk til `10 g` / `40 kcal`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-23 — `kit.dextro.title` rettet til `10 g` / `40 kcal` på dansk og engelsk.)

#### U-22 [ADVARSEL] — Hardcodede sprogstrenge (`#iobUnit`, `'t'`, `'Lav'/'Høj'`, `'Rigtig'`, engelske båndlabels) og defekt `pt.x`/`pt.y`-opslag i `drawGraph()` `_eventLayout`
- **Fil:** `index.html:746, 760, 991, 1012-1043, 1074`, `mobile/index.html:94`, `js/main.js:896, 1317, 1579-1598, 2096, 2109`, `js/ui.js:1223, 1444, 1516, 1794-1802, 2002, 2479`, `js/editor.js:1661, 1804, 2218, 2364, 2370, 2415, 2427`, `js/simulator.js:1200, 1419`, `mobile/mobile.js:587-601, 805`.
- **Problem & Evidens:**
  1. `index.html:991` har `id="iobUnit"`, men `js/main.js:2096, 2109` slår det ikke-eksisterende `iobUnitLabel` op (og `mobile/index.html:94` hardcoder `E`), så IOB aldrig skifter til `'U'` på engelsk.
  2. Dansk `'t'` (`1t/min`, `${hours}t ${mins}m`), danske intensitets-/aktivitetsnavne i `Hvad Nu Hvis` (`'Lav'`, `'Høj'`, `'Styrketræning'`) og `'Rigtig'` vises i engelsk UI, mens `'Basal'`, `'Rapid'`, `'Carbs'` og glukagon-logbeskeden på `js/simulator.js:1200` vises på engelsk i dansk UI; `editor.js:2364, 2370` viser `ml` i stedet for `g` og afrunder snack-makroer med `Math.round`.
  3. `_eventLayout` i `js/ui.js:1794-1802` læser `pt.x` og `pt.y` på `cgmDataPoints`, hvis elementer er `{ time, value }`, så `iconZoneTopBG` altid låses til `5,0` og kan overlappe lave BG-kurver.
- **Forslag:** Ret `#iobUnit`-id'et, flyt resterende tids-/graf-/editor-strenge i `js/i18n.js` med live opdatering ved sprogskift, brug `food.portionUnit` + decimalformattering i `editor.js`, og omregn `pt.time`/`pt.value` til canvas-koordinater i `_eventLayout`.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-23 — `#iobUnit` rettet i `js/main.js` + init ved boot, og `pt.x`/`pt.y` rettet til `pt.time`/`pt.value` i `_eventLayout`. Åben: øvrige hardcodede DA/EN-strenge og `editor.js` `ml`/afrunding.)

#### U-23 [NOTE] — Forældede `"Phase 1: engine is NOT wired yet"`-kommentarer i `mobile/index.html` og `mobile/mobile.js`
- **Fil:** `mobile/index.html:26-34`, `mobile/mobile.js:15-17, 22-23`.
- **Problem & Evidens:** Topkommentarerne beskriver stadig mobilklienten som en statisk dansk-only mockup med placeholder-graf, selvom motor, kampagne, `FOODS` og DA/EN nu er fuldt tilkoblet.
- **STATUS:** ⚠️ DELVIST (lokalt 2026-12-27 — forældet topkommentar i `mobile/mobile.js` opdateret; `mobile/index.html:26-34` afventer koordinatorens samlede opdatering)

#### U-24 [NOTE] — Ubrugte rå `{icr}`- og `{isf}`-parametre i `bgVars()` og `buildIntroDescriptor()`
- **Fil:** `js/i18n.js:2108-2109`, `js/campaign-core.js:1601`.
- **Problem & Evidens:** Ingen aktive i18n-strenge interpolerer `{icr}` eller `{isf}`, men variablerne injiceres fortsat globalt i alle tekstkald.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — ubrugte `{icr}`/`{isf}` fjernet fra `bgVars()` og `buildIntroDescriptor()`)

#### U-25 [NOTE] — Død `updateGlucagonCooldownUI()`, ufuldstændig `"Ryd al lokal data"` og løse PNG-/`tmp`-filer i arbejdsmapperne
- **Fil:** `js/ui.js:541-568`, `js/main.js:1901-1914`, projektroden og `mobile/`.
- **Problem & Evidens:** `updateGlucagonCooldownUI()` refererer til fjernede DOM-id'er (`#sosCooldownOverlay` m.fl.); `debugClearAll` glemmer `'t1dSimHighscores_boxchallenge'`, `'ddPlayerSignature'`, `'vfxEnabled'`, `'t1d_platform'` og `'t1dMobile*'`; og i roden/`mobile/` ligger 5 løse PNG-filer samt `mobile/mobile.css.tmp.16424.97030f7abf61`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — død `updateGlucagonCooldownUI()` fjernet fra `js/ui.js` og `debugClearAll` udvidet i `js/main.js`; filoprydning håndteret i Pakke 2a)

---

## Del 3: Inkonsistenser mellem kode og teknisk dokumentation

### D-01 [KRITISK] — Tre opdigtede førsteforfattere (`Kudva`, `Agianniotis`, `Ajmera`), sammenblandet Donga 2010-citat og upræcise modelpåstande i `MODEL-IMPLEMENTATION.md` §17

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:3390-3419, 3445-3448`.
- **Problem:** Syv bibliografiske og faktuelle fejl i §17's hovedreferenceliste underminerer dokumentets kildeautoritet.
- **Evidens (verificeret mod lokale fuldtekster i `docs/references/` og PubMed/PMC):**
  1. `linje 3401-3406` (Ref #5): Citerer `"Kudva YC, et al. (2021)"` med opfundet årgang/sidetal `321(2):E230-E237` og link til `PMC8321821`. Den faktiske artikel bag `PMC8321821` (PMID `33998292`) er **Romeres D, Schiavon M, Basu A, Cobelli C, Basu R, Dalla Man C. (2021)**, *Am J Physiol Endocrinol Metab* **321(1):E122–E129** (Kudva er ikke medforfatter).
  2. `linje 3408-3410` (Ref #6): Citerer `"Agianniotis A, et al. (2021)"` for `PLOS ONE 16(3):e0248280`. Lokal fuldtekst (`docs/references/PLOS_Exercise_T1D_2021.html:49-58`) viser forfatterne **Alkhateeb H, El Fathi A, Ghanbari M, Haidar A. (2021)**.
  3. `linje 3412-3414` (Ref #7): Citerer `"Ajmera I, et al. (2021)"` for `PLOS ONE 16(9):e0257789`. Lokal XML (`docs/references/Pompa_2021_ThreeMaximalModels.xml`) viser **Pompa M, Panunzi S, Borri A, De Gaetano A. (2021)**.
  4. `linje 3416-3418` (Ref #8): Blander to Donga 2010-studier sammen ved at koble titlen fra forsøget på raske i *J Clin Endocrinol Metab* (`2010;95(6):2963–2968`, PMID `20371663`) til tidsskriftet *Diabetes Care* (hvor T1D-studiet PMID `20357381`, `2010;33(7):1573–1577`, hedder *"Partial sleep restriction decreases insulin sensitivity in type 1 diabetes"*).
  5. `linje 3390-3393` (Ref #3): Beskriver Dalla Man et al. (2007, *IEEE TBME* 54:1740 — raske + T2D) som FDA-godkendt erstatning for dyreforsøg i insulinpumpestudier (FDA-accepten gælder T1D-simulatoren S2008/S2013, Kovatchev 2009 / Dalla Man 2014, jf. `docs/BG-SCIENCE.md:2540, 2660-2670`).
  6. `linje 3395-3397` (Ref #4): `"Dalla Man C et al. (2025)... IFAC-PapersOnLine"` kan hverken genfindes i PubMed, Europe PMC, Crossref eller `docs/references/` og mangler bind, sidetal og DOI.
  7. `linje 3445-3447` (Ref #14): Annoterer Bisgaard Bengtsen & Møller (2021) med `"(loss of response after 1-5 years)"`, i direkte modstrid med `docs/MODEL-IMPLEMENTATION.md:2124-2125` og `docs/BG-SCIENCE.md:337, 989, 1171`, hvor en fast 5-års grænse blev fjernet som udokumenteret.
- **Forslag:** Ret samtlige syv referencer i `docs/MODEL-IMPLEMENTATION.md` §17 til de verificerede forfattere, tidsskrifter, årgange og afgrænsninger, og fjern ikke-verificerbare kilder.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — §17 opdateret med Dalla Man 2007/2014, Romeres 2021, Alkhateeb 2021, Pompa 2021, Donga 2010 og Bengtsen & Møller 2021)

---

### D-02 [KRITISK] — Forkerte PMID'er og tilbagekaldte procentpåstande i `MODEL-IMPLEMENTATION.md` §5 (`exerciseGEMod` og `splanchnicAbsorbMod`)

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:891, 898-902, 929-936`.
- **Problem & Evidens:**
  1. `linje 929-931` linker `[Qamar & Read, 1987]` til **PMID `3678950`** (*Cummings et al., 1987*, tyktarms-SCFA i *Gut*; korrekt Qamar & Read 1987 er **PMID `3596339`**) og `[Leiper et al., 2001]` til **PMID `11310927`** (*Cuisinier et al., 2001*, maraton-taurin i *Amino Acids*).
  2. `linje 891, 898-902` fastholder kalibreringspåstande (`+20–50% delay at >70% VO2max`, splanchnisk cardiac output `~25–30% -> ~10%` der direkte hæmmer glukoseabsorption) og henviser til `BG-SCIENCE §5`, selvom `docs/BG-SCIENCE.md:514, 526-528` eksplicit har trukket netop disse tal tilbage, fordi Qamar & Read (1987) kun målte Doppler-flow i *a. mesenterica superior* (`-43 %`), ikke intestinal glukoseabsorption.
- **Forslag:** Ret PMID'erne og omskriv §5-begrundelsen til en ærlig modelantagelse (`[model heuristic]`) i tråd med `docs/BG-SCIENCE.md` §5.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — PMID `3596339` og `[model heuristic]` for `exerciseGEMod`/`splanchnicAbsorbMod` indført)

---

### D-03 [KRITISK] — Syv korrupte referencer/PMID'er og reciprok `86 %`-regnefejl i `MODEL-IMPLEMENTATION.md` §13 (Variabilitet)

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:3041-3045, 3167-3180`.
- **Problem & Evidens:**
  1. `linje 3041, 3167`: `[Koivisto 1980]` linker til **PMID `7042427`** (*Süsstrunk et al., 1982*; korrekt Koivisto & Felig 1980 er **PMID `6444267`**). Samtidig skriver tabellen `"thigh 86% slower, arm 30% slower"` — i PMID `6444267` var abdominal ¹²⁵I-disappearance **86 % højere** end lår (`1,86×`) og **30 % højere** end arm (`1,30×`), hvilket relativt til abdomen er **`46 %` langsommere** fra lår (`1 - 1/1,86`) og **`23 %` langsommere** fra arm (`1 - 1/1,30`), ikke `86 %` langsommere (`0,14×`).
  2. `linje 3042, 3168`: Sauna-studiet (PMID `7000239`, *BMJ* 280:1411) dateres til `1981` i stedet for **1980**.
  3. `linje 3045, 3169`: `[Sindelka 1994]` linker til **PMID `7010077`** (*Koivisto et al., 1981*, *Metabolism*).
  4. `linje 3170`: `PMC7609903` citeres som `"McCarthy O, et al. (2020)"` — førsteforfatter er **Pitt JP** (*Pitt JP, McCarthy OM, et al., 2020*).
  5. `linje 3175`: `PMC9208857` (Dexcom G7, PMID `35157505`) citeres som `"Shah VN, et al. (2022)"` — forfatterne er **Garg SK, Kipnes M, Castorino K, et al. (2022)** (Shah er ikke medforfatter).
  6. `linje 3176`: `10.2337/db19-0229` (PMID `31399432`) citeres som `"Helton KL, et al. (2019)"` — forfatterne er **McClatchey PM, McClain ES, Williams IM, et al. (2019)**.
  7. `linje 3180`: `"Livesey G. (2005)"` linkes til **PMID `16115326`**, som er **Englyst KN & Englyst HN (2005)**.
- **Forslag:** Ret alle syv PMID-/forfatterkoblinger og ret reciprok-procenten til `46 %` (lår) og `23 %` (arm).
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — alle 7 koblinger og reciprok-procenterne `46 %`/`23 %` rettet i §13)

---

### D-04 [KRITISK] — Universitetsby citeret som forfatter (`"Sohag 2022"`), ikke-eksisterende glukagonkilder (`Carstensen 1994`, `Rasmussen 2014`, `Sherwin 2019`), forkert årstal (`Haymond 2005`) og fejlregnet hjerneglykogen i `MODEL-IMPLEMENTATION.md`

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:2170-2171, 2210, 2218, 2245-2247, 2253, 2427, 3273-3274`.
- **Problem & Evidens:**
  1. `linje 2427`: Citerer `"Sohag 2022 (n=93 T1D children)"` — *Sohag* er universitetsbyen i Egypten (*Sohag University*); forfatteren er **Hegab AM (2022)** (*Front Pediatr* 10:854972, PMID `35350271`, korrekt citeret i `docs/BG-SCIENCE.md:1435`).
  2. `linje 2170, 2210, 2245, 2247`: Citerer fire gange `"Carstensen 1994 (1 mg glucagon → 25–40 g hepatic mobilization)"` — studiet eksisterer ikke i PubMed, Europe PMC eller Crossref.
  3. `linje 2218`: Citerer `"(Rasmussen 2014, Sherwin 2019)"` for alkohol-/faste-hæmmet glukagonrespons — ingen af referencerne findes (primærkilde er *Arky, Abramson & Freinkel, 1968*, PMID `5724171`).
  4. `linje 2253`: `"Haymond 2005"` for pædiatrisk mini-dosis glukagon (`20–150 µg`) — korrekt årstal er **2001** (*Haymond MW & Schreiner B, 2001*, *Diabetes Care* 24:643, PMID `11315823`).
  5. `linje 3273-3274`: Forklarer `brainEnergyDeficit = 8.0 mmol` som `"(~1.4 g brain glycogen reserve, Oz 2007)"` (`8,0 × 0,18016 = 1,44 g`), hvilket forveksler hjernens **vægt (~1,4 kg)** med hjernens glykogenindhold (`~3,5 µmol/g ≈ 4,9 mmol ≈ 0,8 g`, hvoraf kun ~15 % mobiliseres under hypo) og direkte modsiger `docs/BG-SCIENCE.md:323-325`.
- **Forslag:** Udskift `"Sohag 2022"` med `Hegab 2022`, fjern de ikke-eksisterende `Carstensen 1994`/`Rasmussen 2014`/`Sherwin 2019`-citater til fordel for verificerede glukagonkilder (se **S-13** pkt. 5), ret `Haymond 2001`, og omskriv `8.0 mmol`-tærsklen på linje 3273 til en eksplicit spil-/modelheuristik uden falsk ækvivalens med hjerneglykogen.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — `Hegab AM 2022`, `Arky 1968`, `Haymond & Schreiner 2001`, vægtskaleret glukagon og eksplicit `8.0 mmol` spilheuristik)

---

### D-05 [KRITISK] — Brudt krydslink `BG-SCIENCE.md -> MODEL-IMPLEMENTATION.md#glucotoxicity` og manglende dokumentationsafsnit for glukotoksicitet

- **Fil:** `docs/BG-SCIENCE.md:2417` vs. `docs/MODEL-IMPLEMENTATION.md:75, 269-288, 572, 1330-1344` og `js/physiology-engine.js:2305-2348, 2776`.
- **Problem & Evidens *(forener `SA-08` og strukturelle dele af `F12.4`)*:** `docs/BG-SCIENCE.md:2417` linker til `MODEL-IMPLEMENTATION.md#glucotoxicity`, men `MODEL-IMPLEMENTATION.md` har hverken `<a name="glucotoxicity">`, et dedikeret afsnit om glukotoksicitet eller en række i §1-udvidelsestabellen (`linje 269-288`), selvom `glucotoxicLoad` og `glucotoxicResistanceFactor` er aktivt implementeret i `js/physiology-engine.js`.
- **Forslag:** Skriv et dedikeret glukotoksicitetsafsnit med `<a id="glucotoxicity"></a>` i `docs/MODEL-IMPLEMENTATION.md` (ligninger, akkumulering over `BG > 10 mmol/L`, `t½ = 24 t`, Hill `n = 1,5`, loft `1,40` og evidensgrænser) og tilføj modulet i §1-oversigtstabellen.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — `<a id="glucotoxicity"></a>`-afsnit og §1-oversigtsrække tilføjet)

---

### D-06 [ADVARSEL] — Syv formel-, enheds- og algoritmemodsigelser mellem implementeret kode og `docs/MODEL-IMPLEMENTATION.md` (samt regnefejl i `js/simulator.js`-kommentar)

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:258, 271, 284, 514, 637, 1338-1344, 2036, 3048, 3069, 3212-3216`, `js/simulator.js:693-702`, `js/hovorka.js:244, 784`, `js/physiology-engine.js:615-616, 1452-1456, 1646-1655, 2073-2122, 2774-2786`.
- **Problem & Evidens:**
  1. **Rapid-insulin superposition (`linje 637, 3048`):** Dokumentationen påstår stadig, at overlappende hurtige boluser kombineres via et **vægtet gennemsnit af `tau_I`** i ét delt `S1/S2`-par (`U_I = S2 / tau_I * pulseFactor`). I koden integrerer hver bolus sit eget `(s1, s2, tauI)`-par og summerer eksakt i `rapidU_I`.
  2. **Forkert enhed på `S_IE` (`linje 514`):** Tabellen skriver `1/mU` i stedet for **`L/mU`** (dimensionskrav: `[S_IE] · [I] = (L/mU) · (mU/L) = 1`).
  3. **Forældet CGM-støj i §1 (`linje 284`):** Oversigtstabellen angiver fast `"Gaussian σ = 0.3 mmol/L, drift ±0.5"` mod kodens proportionale støj `(2,5–4,0 %) × interstitialBG` og drift `±0,3–0,7 mmol/L`.
  4. **Ufuldstændig `currentISF`-formel i §5 (`linje 1338-1344`) og forkert kommentar i `js/simulator.js:693-702`:** §5-formlen mangler `glucotoxicResistanceFactor` og `Math.min(2.5, ...)`-loftet og henviser til de slettede `kb1/kb2/kb3`-konstanter i stedet for Hill-modifikation via `setInsulinModifiers()`. Samtidig glemmer kommentaren i `js/simulator.js:693-695` (`load = 57,6`, `EC50 = 50`, `GLUCOTOX_MAX_RESIST = 0,40`) Hill-eksponenten `n = 1,5` (`js/physiology-engine.js:615-616`): kommentaren regner med `n = 1` (`57,6 / (57,6 + 50) = 0,5353 -> faktor 1,214`, og omtaler divisoren `1,21` som `"~21%"` i stedet for `1 - 1/1,214 = 17,6 %` ISF-reduktion), mens koden med `n = 1,5` giver `57,6^1.5 / (57,6^1.5 + 50^1.5) = 0,5529 -> faktor 1,221` (`18,1 %` ISF-reduktion).
  5. **`E2` i §1-kernestatetabellen (`linje 258`):** Beskrives som aktiv `"Long-lasting enhancement of insulin sensitivity"` trods passiv/frakoblet status i `js/hovorka.js:784` og §6 (`linje 1503`).
  6. **Manglende `exerciseHepaticDrive` i §7 (`linje 2036`):** `stressMultiplier`-ligningen medtager kun `acuteStressLevel` og udelader `+ exerciseHepaticDrive`.
  7. **Mindre tabel-/linkfejl (`linje 271, 3069, 3212-3216`):** §1 viser gammel lineær `τ_G = 40 + ...`; linje 3069 linker til ikke-eksisterende `derivatives()` i `hovorka.js`; §14 nævner kun Cardio (`4/7/10 kcal/min`).
- **Forslag:** Opdatér de syv formel-/tabelsteder i `docs/MODEL-IMPLEMENTATION.md` og ret regneeksemplet i `js/simulator.js:693-702`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — alle 7 steder i `MODEL-IMPLEMENTATION.md` og Hill `n=1,5`-regneeksemplet i `js/simulator.js:694-706` rettet)

---

### D-07 [ADVARSEL] — Kvantitative `"calibrated against"`-overpåstande og endepunktsforvekslinger i `docs/MODEL-IMPLEMENTATION.md` (`#9` pkt. 7)

- **Fil:** `docs/MODEL-IMPLEMENTATION.md:807-808, 864-871, 1176-1178, 1254, 1261, 1269, 1376, 1870-1900, 3345`.
- **Problem & Evidens:**
  1. **`hyperMod` er `0 %` ved sit påståede kalibreringspunkt (`linje 807 vs. 865-868`):** Teksten hævder kalibrering mod Schvarcz et al. (1997) (`t½ +42 %` i T1D ved clamp `8` vs. `4 mmol/L`), men `hyperExcess = max(0, BG - 8)` giver `hyperMod = 1,00` ved både `4` og `8 mmol/L` (**`0 %` forskel**).
  2. **Interne modsigelser mod 18. dec.-teksten:** Paterson 2016 (`linje 1176, 1254, 1261` hævder match modsat afvigelsesanalysen på `linje 1237-1244`); Wolpert 2013 (`linje 1376` kalder stadig `60 g fat -> 42% more insulin` primær FFA-kalibrering modsat `linje 1306-1330`); ketoner (`linje 3345` i §16 påstår litteraturkalibrerede BHB-scenarier modsat afgrænsningen i §11 `linje 2735-2742, 2770-2772`).
  3. **Romijn 1993 endepunktsforveksling (`linje 1870-1900`):** Citerer total kulhydratoxidation hos `n = 5` udholdenhedstrænede raske mænd (`30 % / 50 % / 75 %`) som direkte muskelglykogenforbrug i T1D (ved 25 % V̇O₂max stammer størstedelen fra plasma-glukose `Rd`), og udelader `Romijn 1993`, `Jensen 2011`, `Ivy 1988` og `Jentjens 2003` fra referencelisterne.
  4. **Tvetydig nævner for Fromentin 2013 (`linje 1269`):** `"~17%"` mangler præcisering (`3,9 g / 23 g` indtaget proteinmasse over 8 t, men kun `~7,7 %` af samlet EGP, uden stigning i total EGP).
- **Forslag:** Omskriv ovenstående steder fra `"calibrated against"` til ærlig beskrivelse af heuristik og protokolafstand.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — `hyperMod`, `Paterson`/`Fromentin`/`Wolpert`, `Romijn 1993` og §16-ketoner omskrevet til ærlig heuristik-/evidensafgrænsning)

---

### D-08 [ADVARSEL] — Hjælp-popuppens modeludvidelsesliste angiver `0–100 g` leverglykogen mod motorens `0–120 g`

- **Fil:** `index.html:1258, 1412` vs. `js/physiology-engine.js:619`, `index.html:525`, `physiology-dashboard.html:625`.
- **Problem & Evidens:** Punkt 7 i Hjælp-popuppens liste over modeludvidelser (både dansk linje 1258 og engelsk linje 1412) angiver `0–100 g` leverglykogen, mens `LIVER_GLYCOGEN_MAX` i motoren, debugpanelet og dashboardet er `120 g` (`0–120 g`).
- **Forslag:** Ret `0–100 g` til `0–120 g` i både den engelske og danske Hjælp-template i `index.html` (og hold engelske/danske versionsmarkører synkroniserede).
- **STATUS:** ✅ FIKSET (commit `d70c7d9`, `index.html:1260, 1414` viser nu `0–120 g ved 70 kg` / `0–120 g at 70 kg`)

---

### D-09 [NOTE] — `docs/MODEL-API.md` mangler offentlige metoder, beskriver forældet `D1/D2`-pipeline og udelader danske aktivitets-enums

- **Fil:** `docs/MODEL-API.md:147-166, 203-210, 239-255`, `js/physiology-engine.js:3380-3438`.
- **Problem & Evidens:** (1) `startActivity()` accepterer kun danske intensitetsstrenge (`'Lav' | 'Medium' | 'Høj'`) og indbyggede typer (`'cardio' | 'styrke' | 'blandet' | 'afslapning'`) og returnerer tavst `false` ved engelske navne som `'Low'`/`'High'`. (2) Pipelinediagrammet (`linje 147-166`) omtaler stadig slettet `hovorka.carbRate` / `D1/D2`-overlap og placering af `stopActivity()` før substep-løkken og udelader `_accrueAwakeSleepLoss`, `_updateWeightChange`, `_processSleepCrossings` og `_assertFiniteCoreState`. (3) Metodetabellen (`linje 203-210`) mangler `addAcuteStress`, `addChronicStress`, `startCgmSelfTest` og `startCgmSensorLoss`.
- **Forslag:** Opdatér `docs/MODEL-API.md` så metodeoversigt, enum-værdier og `step()`-rækkefølge matcher `js/physiology-engine.js`.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — `step()`-pipeline, danske `'Lav'|'Medium'|'Høj'` + `'cardio'|'styrke'|'blandet'` samt de 4 manglende metoder dokumenteret)

---

### D-10 [NOTE] — Samtlige 29 debug-links i `index.html` og `data-section`-ankre i `physiology-dashboard.html` peger på ikke-eksisterende `#ankre` i `docs/MODEL-IMPLEMENTATION.md`

- **Fil:** `index.html:440-585`, `physiology-dashboard.html:214-316`, `docs/MODEL-IMPLEMENTATION.md`.
- **Problem & Evidens:** Programmatisk kontrol viser, at alle 29 korte ankre i `index.html` (`#glucose`, `#cgm`, `#food`, `#ketones`, `#insulin`, `#core-model`, `#activity`, `#stress-hormones`, `#dawn`, `#haaf`, `#sleep`, `#scoring`) samt gamle overskrifts-slugs i `physiology-dashboard.html` (bl.a. de ordret citerede HTML-ankre `"#3-glucose--the-bodys-fuel"`, `"#the-egp-formula--tug-of-war-between-insulin-and-stress-hormones"` og `"#the-exercise-model-e1-and-e2"`) ikke findes som gyldige målankre i `docs/MODEL-IMPLEMENTATION.md`.
- **Forslag:** Indsæt eksplicitte, stabile `<a id="..."></a>`-ankre ved hvert hovedafsnit i `docs/MODEL-IMPLEMENTATION.md` og opdatér `physiology-dashboard.html` til de samme korte id'er.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — 35 `<a id="..."></a>`-ankre i `MODEL-IMPLEMENTATION.md`; Node-kontrol bekræfter 0 manglende på tværs af `index.html`, `physiology-dashboard.html` og `docs/BG-SCIENCE.md`)

---

## Del 4: Videnskabelig litteratur, evidens og kildeaudit

*(Bemærk: Kilde- og kalibreringsfejl i `docs/MODEL-IMPLEMENTATION.md` er samlet i **D-01**–**D-05** og **D-07** i Del 3 ovenfor.)*

### S-01 [KRITISK] — Anakronistisk og forkert tilskrivning af glargin U300, M1-metabolit og pædiatrisk T1D-farmakokinetik til `Evans et al., 2011`

- **Fil:** `docs/BG-SCIENCE.md:738, 771, 773` vs. `docs/references/Evans_2011_RW_InsulinAnaloguePKPDProfiles.html:1431-1459`.
- **Problem & Evidens:**
  1. **Anakronisme (glargin U300 og M1):** `linje 738, 773` tilskriver glargin U300 steady state (~4 døgn) og M1-metabolitten til `Evans et al., 2011` (PMID `21410860`). Glargin U300 blev først godkendt i 2015, hverken U300 eller M1 nævnes i artiklen, og Evans 2011 skriver eksplicit (`linje 1458`), at der ikke fandtes publicerede steady-state-studier i populationen.
  2. **Forkert population og opdigtet lispro-vs-aspart-sammenligning:** `linje 771` angiver pædiatriske T1D-data med `"onset ~2× faster than aspart"` fra Evans 2011, men artiklen omhandler udelukkende **voksne med T2D** og skriver direkte (`linje 1452`), at analog-mod-analog- og T2D-mod-T1D-sammenligninger ikke indgår.
- **Forslag:** Udskift Evans 2011 på `linje 738, 773` med primære T1D-studier (fx Becker et al., 2015, *Diabetes Care* 38:637, PMID `25150159` for U300; Lucidi et al., 2011 / Bolli et al., 2012 for M1) og på `linje 771` med verificerede T1D-farmakokinetiske data (fx `Heise_2017_FasterAspartVsAspartT1D.pdf`).
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27)

---

### S-02 [KRITISK] — Biokemisk mekanismefejl i §23 ketogenese-regulering (`"AMPK-mediated phosphoinositide signalling"`)

- **Fil:** `docs/BG-SCIENCE.md:2027`.
- **Problem & Evidens:** Sætningen `"During insulin deficiency, AMPK-mediated phosphoinositide signalling suppresses acetyl-CoA carboxylase activity..."` sammenblander to modsat rettede signalveje: fosfoinositid-signalering (PI3K -> PIP3 -> PDK1/Akt) aktiveres af **insulin**, ikke af insulinmangel, mens AMPK hæmmer ACC direkte ved Ser/Thr-fosforylering uden fosfoinositider — sammen med glukagon–cAMP–PKA-fosforylering og tab af insulin-medieret defosforylering/citrat-aktivering (og McGarry & Foster 1980 ligger før identifikationen af AMPK's ACC-fosforyleringssted).
- **Forslag:** Omskriv mekanismen til direkte cAMP–PKA- og AMPK-medieret serin-fosforylering af ACC samt bortfald af insulin-stimuleret defosforylering og allosterisk citrat-aktivering.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27)

---

### S-03 [KRITISK] — Opdigtet pladsholder-reference med råt PubMed-søgelink i `docs/BG-SCIENCE.md` §17

- **Fil:** `docs/BG-SCIENCE.md:1669`.
- **Problem & Evidens:** Referencen `"Apperley LJ, Ng SM. (2019). Pediatric T1D and infection-related morbidity literature. [PubMed search](https://pubmed.ncbi.nlm.nih.gov/?term=Apperley+Ng+type+1+diabetes)"` er en ikke-eksisterende pladsholdertitel med en søge-URL, citeres ikke i brødteksten, og forfatternes eneste 2019-artikel (PMID `30641751`) omhandler overvægt, ikke infektioner.
- **Forslag:** Slet linje 1669 fra §17's litteraturliste.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27)

---

### S-04 [KRITISK] — `docs/references/SOURCES.md` dækker kun 29 af 273 filer og indeholder 11 forkerte PMID'er, DOI'er og filkoblinger

- **Fil:** `docs/references/SOURCES.md:1-171`.
- **Problem & Evidens:** Verifikation af samtlige poster i `SOURCES.md` afslører 11 direkte fejlidentifikationer:
  1. `linje 27-29` (*Wolever 2008*): PMID `18175767` er *Riccardi, Rivellese & Giacco (2008)*.
  2. `linje 39-41` (*Horowitz 1993*, PMID `8405758`): Koblet til `Horowitz_1991_GastricEmptyingDiabetes.html` (som er *Horowitz 1991, Eur J Nucl Med*, PMID `2070801`).
  3. `linje 59-61` (*Liljeberg & Björck 1996*): PMID `8942411` er *Katoku et al. (1996)* om modermælkserstatning (korrekt PMID: `8942413`).
  4. `linje 100-102` (*Mégarbane 2007*): DOI `10.1186/cc5986` er *Andrejaitiene et al. (2007)* om hjertekirurgi (korrekt DOI: `10.1186/cc6168`, PMID `17963523`).
  5. `linje 104-106` (*Stephenson 2022*): Forkert initial `EJ` (korrekt `L`) og PMID `35451489` (*Day et al. 2022*, colitis ulcerosa; korrekt PMID: `35943711`).
  6. `linje 108-110` (*Rzepczyk 2022*): DOI `10.3390/toxics10050261` er *Barbeş & Bărbulescu (2022)* om jord-/vandforurening.
  7. `linje 114-116` (*Bengtsen & Møller 2021*): DOI `10.1371/journal.pone.0249313` er *Qiu et al. (2021)* om ild-akupunktur (korrekt DOI: `10.14814/phy2.15009`, mini-review, ikke systematisk review).
  8. `linje 128-130` (*Gannon & Nuttall 2013*): Blander *Gannon 2003 (AJCN)* sammen med lokalfilen *Nuttall & Gannon 2013 (Diabetes, PMC3636610)*.
  9. `linje 142-144` (*Bell 2020*): DOI `10.1111/dme.14144` er *Sharma et al. (2020)* om hydroxychloroquin.
  10. `linje 156-158` (*Rossetti 1987*): PMID `3539023` er *Roux & Lloyd (1986)* om melanom-GP75 (korrekt PMID: `3553221`).
  11. `linje 169-171` (*Pascoe 2023*): PMID `36972283` er *Mirza (2023)* om COVID-19 i Pakistan, og lokalfilen indeholder **Hamasaki H. (2023)** (PMID `37755243`). Desuden står 5 fuldtekst-PMC-filer fejlagtigt som `[abstract-note]`.
- **Forslag:** Ret alle 11 PMID/DOI/fil-koblinger i `SOURCES.md` og genopbyg/synkronisér indekset mod det faktiske indhold af `docs/references/`.
- **STATUS:** ❌ ÅBEN

---

### S-05 [ADVARSEL] — Uciterede mekanistiske og kvantitative påstande i `docs/BG-SCIENCE.md`

- **Fil:** `docs/BG-SCIENCE.md:107-110, 174, 400, 840-841, 1486, 2029, 2061`.
- **Problem & Evidens:** Syv faglige/kvantitative passager står helt uden kildehenvisning: (§1 `107-110`) hexokinase II vs. glukokinase og fravær af G6Pase i muskel/fedtvæv; (§2 `174`) glukoneogenese-enzymer (`PC`, `PEPCK`, `FBP1`); (§5 `400`) luminal stivelsesfordøjelse (`pH ~3,5`, `MGAM`, `SI`, `LCT`); (§8 `840-841`) `Ca²⁺/CaMKII` og `Rac1`-knockout i mus (`~30–40 %` reduktion); (§15 `1486`) hormonintervaller for østradiol og progesteron over menstruationscyklus; (§23 `2029, 2061`) oxaloacetat-depletion samt `pKa`- og anion-gap-intervaller (`8–12`, `>16`, `25–40 mmol/L`).
- **Forslag:** Tilføj verificerede primær- eller standardreferencekilder på alle syv steder.
- **STATUS:** ❌ ÅBEN

---

### S-06 [ADVARSEL] — Manglende inline-forbehold ved raske/T2D/celle-ekstrapolationer og abstract-baserede tal i `docs/BG-SCIENCE.md` (`#9` pkt. 7)

- **Fil:** `docs/BG-SCIENCE.md:497, 1690, 1956-1958, 2321`.
- **Problem & Evidens:** (1) `§5 linje 497` udelader intensitetsafhængigheden for træning og mavetømning (let gang vs. forsinkelse over `~60–70 % V̇O₂max`). (2) `§18 linje 1690` citerer `Tasali 2008` (`n = 9` raske, IVGTT `S_I`) og `Nedeltcheva 2009` (`n = 11` raske) uden links, population/metode eller T1D-forbehold. (3) `§22 linje 1956-1958` citerer `Koivisto & Felig 1980` (`86 %`/`30 %` ¹²⁵I-regular insulin) og `Ter Braak 1996` uden at markere abstract-niveau og forskel til moderne analoger. (4) `§26 linje 2321` overfører uciteret `aldose reductase Km ~70 mmol/L` og endotelial/neural polyol-stress til T1D skeletmuskel-insulinresistens uden direkte humane T1D-muskeldata.
- **Forslag:** Indsæt eksplicitte populations-, metode- og evidensniveau-forbehold på alle fire steder.
- **STATUS:** ❌ ÅBEN

---

### S-07 [ADVARSEL] — 10 inline-kildehenvisninger i `docs/BG-SCIENCE.md` mangler i kapitlernes egne litteraturlister

- **Fil:** `docs/BG-SCIENCE.md` §§1 (`94, 134`), 5 (`445, 447`), 7 (`765-766, 782, 786`), 8 (`861`), 23 (`2057`), 25 (`2206, 2208, 2236`).
- **Problem & Evidens:** Følgende 10 inline-citater mangler i det pågældende kapitels `Sources`-liste: `Kacerovsky et al., 2011` (§1), `Gray and Ingelfinger, 1966` og `Slama et al., 1990` (§5), `Rizza et al., 1981` og `Richter & Hargreaves, 2013` (§7), `Bally et al., 2016` (§8), `Klonoff et al., 2024` (§23), samt `De Meyts 2004`, `Manning & Cantley 2007` og `Najjar and Perdomo, 2019` (§25).
- **Forslag:** Tilføj fulde bibliografiske poster med verificerede links i de seks kapitelbibliografier.
- **STATUS:** ❌ ÅBEN

---

### S-08 [ADVARSEL] — Forkerte, vildledende eller manglende `*Implementation:*`-footere i `docs/BG-SCIENCE.md`

- **Fil:** `docs/BG-SCIENCE.md:228, 380, 822, 1027, 1133, 1231, 1359, 1671, 1739, 1941, 2012, 2195, 2588`.
- **Problem & Evidens:** `§17 linje 1671` (akut infektion) linker misvisende til `#ffa-resistance` (kostfedt), og `§21 linje 1941` (temperatur/klima) linker til `#activity`, selvom begge fænomener er umodellerede. `§10b linje 1133` (afslapning) peger på `#stress-hormones` i stedet for `#activity`; `§18 linje 1739` mangler `#sleep`; ingen kapitler (`§§4, 11, 24`) linker til `#haaf`; `§§13, 28` mangler footers; og `linje 228, 822, 1027, 1231` bruger slettede metaforiske måloverskrifter (plus manglende `---`/tom linje før footer i §§11–27).
- **Forslag:** Ret eller fjern de misvisende footers jf. `science-reviewer` TRIN 4 og synkronisér ankre og separatorer med `docs/MODEL-IMPLEMENTATION.md`.
- **STATUS:** ❌ ÅBEN

---

### S-09 [ADVARSEL] — 13 rå `==...==`-fremhævningsmarkeringer i `docs/BG-SCIENCE.md` §§28–29

- **Fil:** `docs/BG-SCIENCE.md:2510, 2530, 2536, 2540, 2542, 2562, 2593, 2613, 2635, 2646, 2670, 2674`.
- **Problem & Evidens:** Obsidian/Pandoc `==highlight==`-syntaks understøttes ikke i GitHub Flavored Markdown og vises som rå `==`-tegn 13 steder i §§28–29.
- **Forslag:** Fjern `==`-markeringerne (brug almindelig tekst eller kursiv).
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27 — 13/13 `==...==`-markeringer fjernet i §§28–29)

---

### S-10 [ADVARSEL] — Uregistreret fejlbenævnt duplikatfil (`Pascoe_2023` = Hamasaki 2023), korrupt 1,8 KB PDF og 21 filnavnsafvigelser i `docs/references/`

- **Fil:** `docs/references/Pascoe_2023_RW_MindfulnessAndGlycemicControl.html`, `docs/references/Mergenthaler_2013_RW_SugarForBrainEnergyMetabolism.pdf`, `docs/references/_identity-warnings.md`.
- **Problem & Evidens:** (1) `Pascoe_2023_RW_MindfulnessAndGlycemicControl.html` (228.918 bytes) indeholder **Hamasaki H. (2023)** (PMID `37755243`, identisk med `Hamasaki_2023_RW_MindfulnessGlycemicControl.html`), men mangler i `_identity-warnings.md`. (2) To andre eksakte dubletpar findes (`deSousa_2021_*` og `Gradel_2018_*`), og `Mergenthaler_2013...pdf` på `1.816 bytes` er en HTML-download-stub. (3) 21 filer afviger fra `Efternavn_Årstal[_RW]_KortTitel.ext`-konventionen.
- **Forslag:** Registrér straks `Pascoe_2023...html` i `_identity-warnings.md`, slet den defekte 1,8 KB `Mergenthaler`-PDF-stub ved koordineret arkivoprydning, og planlæg evt. navneoprydning som særskilt commit.
- **STATUS:** ❌ ÅBEN

---

### S-11 [ADVARSEL] — `docs/references/_paywalled-wishlist.txt` har 92 ikke-ASCII-linjer (inkl. mojibake) og 59 forældede `PAYWALL`-statuslinjer

- **Fil:** `docs/references/_paywalled-wishlist.txt:1-1873`.
- **Problem & Evidens:** Filen har UTF-8 BOM, men overtræder `.txt`-ASCII-kravet i `AGENTS.md` på 92 linjer, inkl. mojibake (`Ã…BEN` på `linje 1070, 1080, 1092, 1132, 1154`; `â€”` på `linje 463, 508, 537, 551, 567`). Samtidig har 59 poster både `ACQUIRED 2026-10-03` og `Status: PAYWALL / Full text still outstanding`, punkt 5 (`linje 192-196`) melder en allerede løst kildekonflikt fra 18. dec. som åben, og `Tofade`/`Du`-posterne afviger bibliografisk fra `BG-SCIENCE.md`.
- **Forslag:** Rens `_paywalled-wishlist.txt` til ren ASCII med UTF-8 BOM og opdatér de 59 allerede hjemtagne kilders status.
- **STATUS:** ❌ ÅBEN

---

### S-12 [ADVARSEL] — Ni allerede arkiverede T1D-primærstudier i `docs/references/` er endnu ikke indarbejdet i `docs/BG-SCIENCE.md`

- **Fil:** `docs/references/` vs. `docs/BG-SCIENCE.md` §§2, 8, 9, 20, 25.
- **Problem & Evidens:** Verificerede fuldtekster i `docs/references/` mangler fortsat i selve `BG-SCIENCE.md`: (§8 aerob træning × insulin) `T1DEXI_2023_ExerciseTypesT1D.html` (Riddell 2023, `n = 497` T1D), `Romeres_2020_ExerciseGlucoseTurnoverT1D.html`, `Nguyen_2021_InsulinMediatedAerobicExerciseT1D.html`, `Pemberton_2025_GlucoseLoweringMatchedPairs.pdf`, `Lahouel_2026_InsulinAndPostmealCyclingT1D.pdf`; (§9 styrke/rækkefølge) `AlOzairi_2026_ResistanceExerciseTimingT1D.pdf`, `Yardley_2012_ExerciseOrderGlycemiaT1D.pdf`; (§§2/25 leverfedt/insulinresistens) `Mertens_2026_LiverFatInsulinResistanceT1D.pdf`, `Snaith_2025_MetforminInsulinResistanceT1D.pdf`; (§20 eksamensstress) `Elbarbary_2026_ExamStressAutomatedInsulinT1D.pdf`.
- **Forslag:** Indarbejd disse allerede arkiverede T1D-studier i de respektive kapitler i `docs/BG-SCIENCE.md`.
- **STATUS:** ❌ ÅBEN

---

### S-13 [ADVARSEL] — Seks prioriterede åbne T1D-litteraturhuller for næste model- og spilfase

- **Fil:** `docs/BG-SCIENCE.md` §§5–9, 11, 18, 19, 24–26 og `docs/references/`.
- **Problem & Evidens:** Følgende seks områder mangler primære T1D-fuldtekster i arkivet:
  1. **Korte postprandiale hverdagsbevægelser (1–15 min gang i T1D; TODO #38):** Fx *Manohar et al., 2012* (*Diabetes Care* 35:2493) og fuldtekst af *Campbell et al., 2023* (SIT-LESS RCT).
  2. **Flertrins hvile-euglykæmiske clamps i T1D (baseline `S01`):** Fuldtekst af *Rizza et al., 1981* (PMID `7018254`), *Bergman et al., 2012* / *Schauer et al., 2011*.
  3. **Måltids-tracerkinetik (`Ra_meal`) og hypo-kulhydrater i T1D:** Fuldtekst af *Bell et al., 2020* (PMID `31455688`), *Wolever et al., 2020*, *Slama et al., 1990*, *Husband et al., 2010*, *McTavish & Wiltshire, 2011*.
  4. **Kortvarige natlige opvågninger / CGM-alarmer i T1D (baseline `S05`):** Til afgrænsning af lineær søvnstraf pr. opvågning ud over 4-timers restriktion (*Donga 2010*).
  5. **Eksogen akut-glukagon PK/PD (IM, SC, 3 mg intranasal) og glykogenafhængighed i T1D:** Fx *Rickels et al., 2016* (*Diabetes Care* 39:264), *El-Khatib / Blauw* mini-dosis glukagon og *Arky et al., 1968* — nødvendigt for at erstatte de ikke-eksisterende kilder i **D-04**.
  6. **24-timers T1D skeletmuskel-glukotoksicitet:** Fuldtekst af *Vuorinen-Markkola, Koivisto & Yki-Järvinen, 1992* (PMID `1568526`) og *Yki-Järvinen et al., 1987* (PMID `3297883`).
- **Forslag:** Prioritér litteraturindhentning i ovennævnte rækkefølge før nye modelkalibreringer.
- **STATUS:** ❌ ÅBEN

---

### S-14 [ADVARSEL] — Eksterne links i `docs/BG-SCIENCE.md` med Markdown-parserfejl (`(20)`) og uforklaret DNB-redirect

- **Fil:** `docs/BG-SCIENCE.md:1260, 1284, 1321, 1346`.
- **Problem & Evidens:** `linje 1260, 1284` bruger uescapede parenteser `(20)` inde i URL'en til *Carroll and Schade, 2005* (`.../S1530-891X(20)39957-2/fulltext`), hvilket bryder standard Markdown-linkparsning; `linje 1321, 1346` bruger et tysk nationalbiblioteks-redirect (`d-nb.info/1373067012/34`) for *González-Vidal et al., 2025* uden DOI-ledsagetekst (`10.1007/s42000-025-00680-0`).
- **Forslag:** URL-enkod parenteserne som `%2820%29` og angiv primær DOI ved González-Vidal 2025.
- **STATUS:** ✅ FIKSET (lokalt 2026-12-27)

---

### S-15 [NOTE] — 89 efterladte ("orphan") referencer i `docs/BG-SCIENCE.md`'s kapitelbibliografier

- **Fil:** 16 af 30 kapitler i `docs/BG-SCIENCE.md` (især §5 `587-611`, §23 `2113-2134`, §24 `2181-2193`, §25 `2288-2304`, §11 `1221-1228`, §17 `1658-1669`, §26 `2404-2414`).
- **Problem & Evidens:** 89 bibliografiposter citeres ikke længere i brødteksten, herunder uvedkommende artikler om octreotid ved sulfonylurinstof-forgiftning i §24 (`Fasano 2008`, `Carr & Zed 2002`) og tre samtidige generationer af ISPAD Sick Day-guidelines (inkl. dublet af `Phelan 2022`) i §17.
- **Forslag:** Fjern ubrugte/uvedkommende bibliografiposter eller integrér dem eksplicit dér, hvor de understøtter teksten.
- **STATUS:** ❌ ÅBEN

---

### S-16 [NOTE] — Tilbageværende metaforiske formuleringer i `docs/BG-SCIENCE.md`

- **Fil:** `docs/BG-SCIENCE.md:228, 303, 327, 883, 1161, 1301, 1496, 2021, 2315, 2321, 2329`.
- **Problem & Evidens:** Enkelte ældre metaforer står tilbage i den engelske videnskabstekst: `"master switch"` (`linje 2315, 2329`), `"counterregulation as a glucose-raising engine"` (`linje 1301`), `"acts as a tonic brake"` (`linje 1161`), samt `"fuel"` (`228, 303, 327, 883, 2021`) og `"buffer"` (`1496, 2321`).
- **Forslag:** Udskift med præcise biokemiske/fysiologiske termer (`upstream mediator`, `hepatic glucose counterregulation`, `paracrine inhibition`, `energy substrate`, `scavenge`/`attenuate`).
- **STATUS:** ❌ ÅBEN

---

### S-17 [NOTE] — Uensartet kapitelstruktur, overskriftstegn og enkelte manglende førstegangs-glosser i `docs/BG-SCIENCE.md`

- **Fil:** På tværs af `docs/BG-SCIENCE.md` §§1–30.
- **Problem & Evidens:** Kun 9 af 30 kapitler (`§§1, 2, 5, 6, 7, 8, 9, 14, 19`) følger den fulde `Mechanism / Quantitative characterization / T1D-specific aspects`-skabelon med syntesetabel (mangler bl.a. i `§§20–24, 26`); overskrifter blander `--` og `—` samt `### Sources` / `### References` / `> Sources:`; og enkelte termer (`CEACAM1` `L748`, `anaplerotic` `L174`, `macula densa` `L259`, `Amadori products` `L2325`) mangler kort funktionel glosse ved første forekomst.
- **Forslag:** Standardisér kapitelstruktur, tankestreger, referencetitler og inline-glosser løbende ved næste kapitelredigeringer.
- **STATUS:** ❌ ÅBEN

---

## Del 5: Sporbarheds- og prioriteret handlingsoversigt + samlet status-opsummering

### 5.1 Komplet sporbarhedstabel (alle 65 deduplikerede fund)

| ID | Kilde-audit | Alvorlighed | Primær `fil:linje` | Kort beskrivelse | Status |
|---|---|---|---|---|---|
| **P-01** | `F01` | `KRITISK` | `js/physiology-engine.js:863`, `js/simulator.js:927, 3788` | 25–28 t basaldepot divideres med øjeblikkelig `circadianISF(t)` (`-16,7 %` cold-start; `1,71×` Box respawn-lotteri -> hypo `3,47 mmol/L`) | ✅ FIKSET (lokalt 2026-12-23) |
| **P-02** | `F02` | `KRITISK` | `js/simulator.js:3589-3806`, `js/physiology-engine.js:2517, 2946` | `_resetToStableBG` efterlader aktiv `activeGlucagon` (`19,71 mmol/L`) og `cgmLowAlarmArmed = false` ved `safeBG < 4,5` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-03** | `F03` + `UI-2.3` | `KRITISK` | `js/simulator.js:2124-2214`, `js/editor.js:212-321`, `js/levels.js:1342-1662` | `Hvad Nu Hvis` fejler ved `startTimeMinutes >= 30`, afbryder ved Box `loseLife` og taber Bane 10 stress/sygdom/kompressions-søvntab | ✅ FIKSET (lokalt 2026-12-23; del b -> `TODO #55`) |
| **P-04** | `F04` + `UI-4.1.4/5.5.1` | `KRITISK` | `js/physiology-engine.js:3003, 3066`, `physiology-dashboard.html:591-640` | Dashboard viser `Plasma (mU/L)` `119,0×` for lavt (70 kg), død `exerciseFactor = 1,0` trods `2,5×` PEIS, passiv `E2`, afklippet stress og kun `mmol/L` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-05** | `F05` | `ADVARSEL` | `js/simulator.js:1364-1391, 1740-1745`, `js/game.js:81` | `1440x` + lav FPS (`dt = 0,5 s`) giver `42/73` duplikerede CGM-tidsstempler og ikke-normaliserede falske `steepDropWarning` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-06** | `F06` + `UI-2.8.3` | `ADVARSEL` | `js/campaign-core.js:2340-2346`, `js/physiology-engine.js:1637`, `js/levels.js:658` | `basalLow`-tippet viser `{hoursSinceBasal} = "?"` ved tomt `activeLongInsulin` og mangler på Bane 4 | ✅ FIKSET (lokalt 2026-12-23) |
| **P-07** | `F07` | `ADVARSEL` | `js/physiology-engine.js:3792-3805, 3858-3871` | `exportState`/`importState` udelader `steadyStateBasalRate`, `_amplitudeMod`, `_peisMuscleFactor` og `_lastEGP`/`_lastF01c` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-08** | `F08` | `ADVARSEL` | `js/physiology-engine.js:1260-1366, 3451-3463` | `modules.sleepDisruption` ignoreres ved natlig træning; randfejl i `_processSleepCrossings` ved kl. `07:00` og `22:00` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-09** | `F09` | `ADVARSEL` | `js/physiology-engine.js:3218, 3324, 3354`, `js/simulator.js:212` | `0 E` insulin / `0 g` mad giver nattevækning og nulstiller `acidosisWarningGiven`; `new Simulator(null)` kaster `TypeError` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-10** | `F10` | `ADVARSEL` | `js/physiology-engine.js:1447, 2245-2315, 2380, 2481-2510` | Leverglykogen fyldes til `120 g` under 72 t faste (`BG > 5,0`), kollapser over diskontinuert trin ved `BG = 4,0` og mangler sultketose | ❌ ÅBEN |
| **P-11** | `F11` | `ADVARSEL` | `js/physiology-engine.js:3108-3146` | `_computeBGForces()` mangler modulskalering for FFA/glukotoksicitet/stress og mærker sygdomsstress som `'sleep'` | ✅ FIKSET (lokalt 2026-12-23) |
| **P-12** | `F14` + `UI-4.2` | `ADVARSEL` | `js/levels.js:225, 405, 1007, 1686, 1915`, `js/campaign-core.js:2180` | Tip-vs-fysik: Bane 2/Sandbox dawn uden basal, Bane 10 nattips uden sensorhændelse, Bane 1 `basal_onset` uden handling, Bane 7 natgåtur | ❌ ÅBEN |
| **P-13** | `F15` + `UI-4.1.3/5` | `NOTE` | `js/physiology-engine.js:2017, 2774-2786, 3056-3068` | `combinedResistance <= 2,5` vs. `circadianISF`, manglende `sleepResistanceFactor` i snapshot og forældet IOB-ketonkommentar | ✅ FIKSET (lokalt 2026-12-23) |
| **U-01** | `UI-1.1` | `KRITISK` | `js/main.js:1649, 2476, 2496`, `js/ui.js:3170, 4273`, `js/game.js:96` | `TypeError: game.update is not a function` i `Hvad Nu Hvis` ved `Space`, `ArrowRight` eller lukning af Hjælp/Highscore | ✅ FIKSET (lokalt 2026-12-23) |
| **U-02** | `UI-1.2` | `KRITISK` | `js/main.js:2484-2491`, `js/ui.js:3194, 3704`, `js/game.js:538` | Global `Escape` fjerner obligatoriske slutskærme, sletter skjult popup under Spilguiden og efterlader `insights-confirm-open` | ✅ FIKSET (lokalt 2026-12-23) |
| **U-03** | `UI-1.3` | `KRITISK` | `mobile/mobile.js:50, 137, 1735-1772` | Mobil `startCampaign()` nulstiller aldrig `trainingModeUsedThisSession` -> permanent blokering af stjerner/rekorder | ✅ FIKSET (lokalt 2026-12-23) |
| **U-04** | `UI-2.1` | `KRITISK` | `js/ui.js:154-158, 224, 2478`, `js/main.js:1700-1702` | Bane 1 `maxBolusDose: 2` overskrives på hver frame af `updateBasalPresetUI()` (`10–20 E`) og mangler knap-tjek | ✅ FIKSET (lokalt 2026-12-23) |
| **U-05** | `UI-2.2` | `KRITISK` | `style.css:6482`, `mobile/mobile.css:555`, `js/campaign.js:116-188` | `.campaign-disabled` sætter kun `pointer-events: none` -> `Tab`+`Enter`/`Space` aktiverer låste knapper på desktop og mobil | ✅ FIKSET (lokalt 2026-12-23) |
| **U-06** | `UI-3.1` | `KRITISK` | `mobile/mobile.js:182-218, 731-810` | Mobil viser frossent CGM-tal i 3 t under sensorudfald og tegner hverken fingerprik eller `floatingLabels` på grafen | ✅ FIKSET (lokalt 2026-12-23) |
| **U-07** | `UI-3.2` | `KRITISK` | `mobile/mobile.js:219` vs. `js/ui.js:278` | Mobil viser rå `game.iob` (~78 %) i stedet for `game.displayIOB` (`4,0 E` bolus viser straks `3,1 E`) | ✅ FIKSET (lokalt 2026-12-23) |
| **U-08** | `UI-1.4` | `ADVARSEL` | `js/ui.js:3170, 3305, 4273`, `js/welcome-tour.js:945, 1881, 1924` | `Intro-tour` midt i spil overskriver `#cgm-hero`, unpauser manuel pause ved Hjælp-luk, ignorerer `muted` og kolliderer med musik | ⚠️ DELVIST (lokalt 2026-12-27 — `endTour()`-sløjfe rettet) |
| **U-09** | `UI-2.4` | `ADVARSEL` | `js/campaign-core.js:632, 687-732` | `CampaignCore.loadLevel()` rydder aldrig `this.pendingDelayedTips` (Bane 10 CGM-tips lækker til andre baner) | ✅ FIKSET (lokalt 2026-12-23) |
| **U-10** | `UI-2.5` | `ADVARSEL` | `js/levels.js:878`, `index.html:759`, `js/i18n.js:538` | `"Lav selv"` (`custom`) er spærret i alle 10 kampagnebaner trods opfordring i Bane 6 (`Buffet`) | ✅ FIKSET (lokalt 2026-12-23) |
| **U-11** | `UI-2.6` | `ADVARSEL` | `js/campaign.js:124-132` | `desktopApplyDockGating` dæmper Basal-overskrift og skillelinje ud fra `!fastAllowed` i stedet for `!basalAllowed` | ✅ FIKSET (lokalt 2026-12-23) |
| **U-12** | `UI-2.7` + `2.8.1..2` | `ADVARSEL` | `js/campaign-core.js:1094-1105`, `js/levels.js:1411-1599` | Bane 10 `autoFood` viser popup ved `ate === false`, afviger fra `FOODS.lagkage`/børneportioner og har skæve markørvarigheder | ✅ FIKSET (lokalt 2026-12-25) |
| **U-13** | `UI-3.3` | `ADVARSEL` | `mobile/index.html:280-284`, `mobile/mobile.js:2502` | Mobil mangler aktivitetstypen `Afslapning` trods Bane 7-tips om yoga/vejrtrækning *(bemærk: `afslapning` siden fjernet fra modellen)* | ❌ ÅBEN |
| **U-14** | `UI-3.4` | `ADVARSEL` | `mobile/mobile.js:1735-1772, 2215, 2281` | Mobil hurtiginsulin-skyder låser loft til `10 E` (ignorerer `15/20 E`) og hænger på `2,0 E` efter Bane 1 | ✅ FIKSET (lokalt 2026-12-23) |
| **U-15** | `UI-3.5` | `ADVARSEL` | `mobile/mobile.js:59-60, 116` | `steepDropWarningDiv` og eventpopups er tavse stubs på mobil (ingen auto-pause ved Bane 10-events) | ❌ ÅBEN |
| **U-16** | `UI-4.1.1` | `ADVARSEL` | `js/simulator.js:1921-1978` | `updateNormoPoints()` afslører live `trueBG` gennem `(x2.0)`/`(x0.0)` og zonelyde under CGM-lag, kompression og udfald | ❌ ÅBEN |
| **U-17** | `UI-4.1.2` | `ADVARSEL` | `js/simulator.js:1365-1376, 4049`, `js/campaign-core.js:1541`, `mobile/mobile.js:240` | Tre uforenelige TIR-vinduer (72 t `trueBG` vs. 24 t desktop vs. 48 t mobil `cgmBG`) + nul statistiksampling under CGM-udfald | ✅ FIKSET (lokalt 2026-12-25) |
| **U-18** | `UI-4.5` | `ADVARSEL` | `js/campaign-core.js:1520-1549` | `calculateStars()` mangler TBR-loft (`< 4,0` / `< 3,0 mmol/L`) og belønner op til 14 % hypo med 2★ | ❌ ÅBEN |
| **U-19** | `UI-4.3.1..2` + `4.4` | `ADVARSEL` | `docs/INTENDED-PURPOSE.md:19, 25`, `index.html:430-590`, `js/i18n.js:268, 693` | Offentlig Debug/klinisk ISF står i spænding med `INTENDED-PURPOSE.md`; `"farligt lavt"` ved `< 4,0` og imperativ `kit.ketone.title` | ✅ FIKSET (lokalt 2026-12-25) |
| **U-20** | `UI-5.1` | `ADVARSEL` | `js/i18n.js:1014, 1994`, `tests/check-text-sync.sh:104` | 2 manglende engelske nøgler (`m.settings.cgm.help`, `m.settings.music`) skjult af linjestarts-regex i `check-text-sync.sh` | ✅ FIKSET (lokalt 2026-12-23) |
| **U-21** | `UI-5.2` | `ADVARSEL` | `js/i18n.js:266, 1253`, `js/main.js:1836-1845`, `js/foods.js:206` | `#kitDextroButton`-tooltip lover `3g (12 kcal)`, men knappen giver `10 g (40 kcal)` | ✅ FIKSET (lokalt 2026-12-23) |
| **U-22** | `UI-5.3` + `5.4` | `ADVARSEL` | `index.html:991`, `mobile/index.html:94`, `js/main.js`, `js/ui.js`, `js/editor.js`, `js/simulator.js`, `mobile/mobile.js` | `#iobUnit` skifter aldrig til `'U'`, hardcodede DA/EN-strenge i tids-/graf-/editor-UI og `pt.x`/`pt.y`-fejl i `_eventLayout` | ✅ FIKSET (lokalt 2026-12-25) |
| **U-23** | `UI-3.6` | `NOTE` | `mobile/index.html:26-34`, `mobile/mobile.js:15-23` | Forældede `"engine is NOT wired yet"`-topkommentarer i mobilfilerne | ⚠️ DELVIST (lokalt 2026-12-27 — `mobile.js` rettet; `mobile/index.html` udestår) |
| **U-24** | `UI-4.3.3` | `NOTE` | `js/i18n.js:2108-2109`, `js/campaign-core.js:1601` | Ubrugte rå `{icr}` og `{isf}`-felter i `bgVars()` og `buildIntroDescriptor()` | ✅ FIKSET (lokalt 2026-12-27) |
| **U-25** | `UI-5.7` | `NOTE` | `js/ui.js:541-568`, `js/main.js:1901-1914`, projektroden | Død `updateGlucagonCooldownUI()`, ufuldstændig `debugClearAll` og løse PNG-/`.tmp`-filer | ✅ FIKSET (lokalt 2026-12-27) |
| **D-01** | `SA-04` | `KRITISK` | `docs/MODEL-IMPLEMENTATION.md:3390-3419, 3445-3448` | 3 opdigtede førsteforfattere (`Kudva`, `Agianniotis`, `Ajmera`), sammenblandet Donga 2010, Dalla Man 2007/2025 og Bengtsen-note | ✅ FIKSET (lokalt 2026-12-27) |
| **D-02** | `SA-05` | `KRITISK` | `docs/MODEL-IMPLEMENTATION.md:891, 898-902, 929-936` | Forkerte PMID'er (`3678950`, `11310927`) og tilbagekaldte splanchniske procenttal i §5 | ✅ FIKSET (lokalt 2026-12-27) |
| **D-03** | `SA-06` | `KRITISK` | `docs/MODEL-IMPLEMENTATION.md:3041-3045, 3167-3180` | 7 korrupte §13-referencer/PMID'er og reciprok procentfejl (`86 %` hurtigere -> `46 %` langsommere, ikke `86 %`) | ✅ FIKSET (lokalt 2026-12-27) |
| **D-04** | `SA-07` | `KRITISK` | `docs/MODEL-IMPLEMENTATION.md:2170-2253, 2427, 3273-3274` | `"Sohag 2022"` (= bynavn for Hegab 2022), ikke-eksisterende `Carstensen 1994`/`Rasmussen 2014`/`Sherwin 2019` og hjerneglykogenfejl | ✅ FIKSET (lokalt 2026-12-27) |
| **D-05** | `SA-08` | `KRITISK` | `docs/BG-SCIENCE.md:2417`, `docs/MODEL-IMPLEMENTATION.md:269-288` | Dødt krydslink `MODEL-IMPLEMENTATION.md#glucotoxicity` og manglende afsnit + §1-række for glukotoksicitet | ✅ FIKSET (lokalt 2026-12-27) |
| **D-06** | `F12` | `ADVARSEL` | `docs/MODEL-IMPLEMENTATION.md:258, 284, 514, 1338, 2036, 3048`, `js/simulator.js:693` | 7 kode-mod-doc-fejl (pr.-bolus `tau_I`, `S_IE` i `L/mU`, CGM-støj, `currentISF`/`2,5×` loft, `E2`, `exerciseHepaticDrive`, `derivatives()`) | ✅ FIKSET (lokalt 2026-12-27) |
| **D-07** | `SA-10` | `ADVARSEL` | `docs/MODEL-IMPLEMENTATION.md:807, 865, 1176, 1254, 1376, 1870, 3345` | `"Calibrated against"`-overpåstande (`hyperMod` `0 %` ved 8 vs. 4 mmol/L, Paterson/Wolpert/ketoner, Romijn 1993 CHO vs. glykogen) | ✅ FIKSET (lokalt 2026-12-27) |
| **D-08** | `UI-5.5.2` | `ADVARSEL` | `index.html:1258, 1412` vs. `js/physiology-engine.js:619` | Hjælp-popup angiver `0–100 g` leverglykogen mod motorens `0–120 g` | ✅ FIKSET (commit `d70c7d9`) |
| **D-09** | `F13` | `NOTE` | `docs/MODEL-API.md:147-166, 203-210, 239-255` | `MODEL-API.md` mangler 4 offentlige metoder, har forældet `D1/D2`-pipeline og udelader danske `'Lav'/'Medium'/'Høj'`-krav | ✅ FIKSET (lokalt 2026-12-27) |
| **D-10** | `UI-5.6` | `NOTE` | `index.html:440-585`, `physiology-dashboard.html:214-316` | Alle 29 debug-links og dashboardets `data-section`-ankre peger på ikke-eksisterende `#ankre` i `MODEL-IMPLEMENTATION.md` | ✅ FIKSET (lokalt 2026-12-27) |
| **S-01** | `SA-01` | `KRITISK` | `docs/BG-SCIENCE.md:738, 771, 773` | Glargin U300 (2015), M1 og pædiatrisk T1D lispro `~2×` tilskrives fejlagtigt T2D-single-dose-reviewet `Evans 2011` | ✅ FIKSET (lokalt 2026-12-27) |
| **S-02** | `SA-02` | `KRITISK` | `docs/BG-SCIENCE.md:2027` | Biokemisk fejl i §23: `"AMPK-mediated phosphoinositide signalling suppresses acetyl-CoA carboxylase"` | ✅ FIKSET (lokalt 2026-12-27) |
| **S-03** | `SA-03` | `KRITISK` | `docs/BG-SCIENCE.md:1669` | Opdigtet pladsholder-reference (`Apperley & Ng 2019`) med generisk PubMed-søge-URL | ✅ FIKSET (lokalt 2026-12-27) |
| **S-04** | `SA-09` | `KRITISK` | `docs/references/SOURCES.md:1-171` | `SOURCES.md` dækker kun 29 af 273 filer og har 11 forkerte PMID/DOI/fil-koblinger | ❌ ÅBEN |
| **S-05** | `SA-11` | `ADVARSEL` | `docs/BG-SCIENCE.md:107, 174, 400, 840, 1486, 2029, 2061` | 7 uciterede mekanistiske og kvantitative passager i §§1, 2, 5, 8, 15 og 23 | ❌ ÅBEN |
| **S-06** | `SA-12` | `ADVARSEL` | `docs/BG-SCIENCE.md:497, 1690, 1956-1958, 2321` | Manglende inline-forbehold ved raske/celle-ekstrapolationer og abstract-tal i §§5, 18, 22 og 26 | ❌ ÅBEN |
| **S-07** | `SA-13` | `ADVARSEL` | `docs/BG-SCIENCE.md` §§1, 5, 7, 8, 23, 25 | 10 inline-citater mangler i kapitlernes egne litteraturlister | ❌ ÅBEN |
| **S-08** | `SA-14` | `ADVARSEL` | `docs/BG-SCIENCE.md:228, 1027, 1133, 1231, 1671, 1739, 1941` | Misvisende eller manglende `*Implementation:*`-footere (bl.a. infektion -> `#ffa-resistance`, klima -> `#activity`, manglende `#haaf`/`#sleep`) | ❌ ÅBEN |
| **S-09** | `SA-15` | `ADVARSEL` | `docs/BG-SCIENCE.md:2510-2674` | 13 rå `==...==`-markeringer i §§28–29 | ✅ FIKSET (lokalt 2026-12-27) |
| **S-10** | `SA-16` | `ADVARSEL` | `docs/references/Pascoe_2023...html`, `_identity-warnings.md` | `Pascoe_2023...html` (= Hamasaki 2023) mangler i `_identity-warnings.md`; defekt 1,8 KB `Mergenthaler.pdf` og 21 filnavnsafvigelser | ❌ ÅBEN |
| **S-11** | `SA-17` | `ADVARSEL` | `docs/references/_paywalled-wishlist.txt:1-1873` | 92 ikke-ASCII-linjer (inkl. mojibake `Ã…BEN`, `â€”`) og 59 utidssvarende `PAYWALL`-statuslinjer | ❌ ÅBEN |
| **S-12** | `SA-18` | `ADVARSEL` | `docs/references/` vs. `docs/BG-SCIENCE.md` §§2, 8, 9, 20, 25 | 9 allerede hjemtagne T1D-primærstudier (bl.a. T1DEXI 2023, Romeres 2020, Pemberton 2025, Lahouel 2026) mangler i `BG-SCIENCE.md` | ❌ ÅBEN |
| **S-13** | `SA-19` | `ADVARSEL` | `docs/BG-SCIENCE.md` & `docs/references/` | 6 prioriterede T1D-litteraturhuller (1–15 min gang, hvile-clamps, måltidstracere, natopvågninger, akut-glukagon PK/PD, muskel-glukotoksicitet) | ❌ ÅBEN |
| **S-14** | `SA-20` | `ADVARSEL` | `docs/BG-SCIENCE.md:1260, 1284, 1321, 1346` | Uescapede `(20)`-parenteser i Markdown-URL og uforklaret DNB-redirect | ✅ FIKSET (lokalt 2026-12-27) |
| **S-15** | `SA-21` | `NOTE` | `docs/BG-SCIENCE.md` (16 kapitler) | 89 ubrugte ("orphan") referencer i kapitelbibliografier inkl. sulfonylurinstof-forgiftning i §24 | ❌ ÅBEN |
| **S-16** | `SA-22` | `NOTE` | `docs/BG-SCIENCE.md:228, 1161, 1301, 2315, 2329` | Enkelte tilbageværende metaforer (`master switch`, `glucose-raising engine`, `tonic brake`, `fuel`, `buffer`) | ❌ ÅBEN |
| **S-17** | `SA-23` | `NOTE` | `docs/BG-SCIENCE.md` §§1–30 | Uensartet kapitelstruktur (9/30 har fuld syntesetabel), blandede tankestreger og enkelte manglende førstegangs-glosser | ❌ ÅBEN |

---

### 5.2 Foreslået faseopdelt handlingsplan (til brugerbeslutning før implementering)

1. **Spor A — Akutte spil-, tilstands- og sikkerhedsblokkere i kode (`KRITISK` i `js/` og `mobile/`):**
   - Ret UI-crashes og fastlåste skærme: `Hvad Nu Hvis` pause/hastigheds-lås (**U-01**) og sikker `Escape`-håndtering på modaler/slutskærme (**U-02**).
   - Ret kampagnegating og mobilparitet: `maxBolusDose`-respekt i `updateBasalPresetUI`/`buildDoseStepper`/knaphandlere (**U-04**), `disabled`/`inert` + adfærdstjek for `.campaign-disabled` (**U-05**), nulstilling af `trainingModeUsedThisSession` i mobil `startCampaign()` (**U-03**), mobil CGM-sensorudfald + fingerprik/`floatingLabels` på grafen (**U-06**) og `game.displayIOB` på mobil (**U-07**).
   - Ret basal-, respawn- og replay-fysik: fjern øjeblikkelig `circadianISF`-division på 25–28 t basaldepoter (**P-01**), ryd `activeGlucagon`/`lastMuscleContractionEndTime` og genaktivér `cgmLowAlarmArmed` via `engine.setBG()` i `_resetToStableBG` (**P-02**), bevar ikke-midnats start-snapshots + Box respawn + Bane 10 `lockInInsights`/kompressions-søvntab i `Hvad Nu Hvis` (**P-03**), og fuldfør `HovorkaModel`-felterne i `exportState`/`importState` (**P-07**).
2. **Spor B — Telemetri, høj-hastigheds-sampling, tips, scoring og sprogsynk (`P-04`–`P-12`, `U-08`–`U-22`):**
   - Ret `physiology-dashboard.html` og `getPhysiologySnapshot()` (`[mU/L]` uden `/ 1000`, reel `_lastPeisFactor`, stress-akse `[0, 1.3]` inkl. `exerciseHepaticDrive`, **P-04**).
   - Læg tidsstempel og glukoseværdi i `'cgm-sample'`-eventet og tidsnormalisér `steepDropWarning` (**P-05**); bevar `lastBasalInjectionTime` til `basalLow` og føj tippet til Bane 4 (**P-06**); ret `sleepDisruption`-modulskalering, nul-dosis-validering, faste-glykogen-rampe og `_computeBGForces()` (**P-08**–**P-11**).
   - Indfør TBR-loft i `calculateStars()` (**U-18**), ensret TIR-vinduet og optag `bgHistoryForStats` under CGM-udfald (**U-17**), stop `trueBG`-læk i live pointbadge/lyde (**U-16**), ret de 2 manglende engelske nøgler + Node-baseret `check-text-sync.sh` (**U-20**), `10 g` druesukker-tooltip (**U-21**), `#iobUnit` + DA/EN-strenge + `_eventLayout` (**U-22**), `"Lav selv"` på Bane 6–10 (**U-10**) samt ordlyd/Debug-afgrænsning mod `INTENDED-PURPOSE.md` (**U-19**).
3. **Spor C — Kilde-, formel- og krydshenvisningsoprydning i `docs/` (`D-01`–`D-10`, `S-01`–`S-17`):**
   - Ret straks alle korrupte PMID'er, DOI'er og forfatternavne i `docs/MODEL-IMPLEMENTATION.md` (**D-01**–**D-04**), `docs/BG-SCIENCE.md` (**S-01**–**S-03**) og `docs/references/SOURCES.md` (**S-04**), samt registrér `Pascoe_2023...html` i `_identity-warnings.md` (**S-10**).
   - Opret glukotoksicitetsafsnittet med `<a id="glucotoxicity"></a>` (**D-05**), synkronisér de 7 formel-/enhedssteder og `0–120 g` i Hjælp (**D-06**, **D-08**), opblød `"calibrated against"`-overpåstandene (**D-07**), opdatér `MODEL-API.md` og `#ankre` (**D-09**, **D-10**), og færdiggør `BG-SCIENCE.md` / `_paywalled-wishlist.txt` / litteraturindhentning (**S-05**–**S-17**).

### 5.3 Samlet status-opsummering

- **✅ FIKSET (lokalt 2026-12-23 til 2026-12-27, delvist i `d70c7d9`/`58e0848`):** `45` fund
  - Tidligere lukket (`28`): `P-01`, `P-02`, `P-03` *(del b -> `TODO #55`)*, `P-04`, `P-05`, `P-06`, `P-07`, `P-08`, `P-09`, `P-11`, `P-13`, `U-01`, `U-02`, `U-03`, `U-04`, `U-05`, `U-06`, `U-07`, `U-09`, `U-10`, `U-11`, `U-12`, `U-14`, `U-17`, `U-19`, `U-20`, `U-21`, `U-22`
  - Lukket 2026-12-27 (`17`): `U-24`, `U-25` (Pakke 2a), `D-08` (commit `d70c7d9`), `D-01`–`D-07`, `D-09`, `D-10`, `S-01`–`S-03`, `S-09`, `S-14` (Pakke 2b)
- **⚠️ DELVIST:** `2` fund (`U-08`: `endTour()`-sløjfen rettet, midt-spil `#cgm-hero`/pause/lyd-konflikt resterer; `U-23`: `mobile/mobile.js` rettet, `mobile/index.html:26-34` afventer koordinator)
- **❌ ÅBEN:** `18` fund
  - Spil/fysiologi (`6`): `P-10`, `P-12`, `U-13` *(afslapning fjernet fra modellen)*, `U-15`, `U-16`, `U-18`
  - Videnskabelige kilder/arkiv (`12`): `S-04`, `S-05`, `S-06`, `S-07`, `S-08`, `S-10`, `S-11`, `S-12`, `S-13`, `S-15`, `S-16`, `S-17`
- **⚠️ BY DESIGN:** `0` nye fund (kendte bevidste forenklinger fra 2026-12-18 er holdt som baseline i resuméet)
- **Kontrol (2026-12-27):** `check-anchors.cjs` bekræfter `0` manglende `#ankre` på tværs af `index.html` (`12`), `physiology-dashboard.html` (`21`) og `docs/BG-SCIENCE.md` (`12`) mod `docs/MODEL-IMPLEMENTATION.md` (`35` `<a id="..."></a>`-ankre). Ingen nye uprøvede eksterne `https://`-links er indsat.