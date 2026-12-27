# Fysiologi- og UI-specifikation: 10 korte baner (+ kandidat 10b)

**Dato:** 2026-12-27  
**Status:** Numerisk verificeret mod `PhysiologyEngine` — ingen ændringer i modelkode (`js/hovorka.js`, `js/physiology-engine.js`, `js/simulator.js`), ingen commit eller push  
**Gren / reference:** `codex/scientific-review-2026-12-18` (`d70c7d9`, `v0.9.134-beta`)  
**Verifikationsscript:** [`tests/verify-10-short-levels.cjs`](../../tests/verify-10-short-levels.cjs) (`tests/.bin/node.exe tests/verify-10-short-levels.cjs`, exit code 0)  
**Designgrundlag:** [2026-12-22_erik-storyline-onboarding-gamification.md](2026-12-22_erik-storyline-onboarding-gamification.md) (afsnit 5.4, Ep. 1–10)  

---

## 1. Opsætning og metode

Alle kørsler er udført i den faktiske `Simulator` / `PhysiologyEngine` via [`tests/harness.js`](../../tests/harness.js) med følgende faste ramme:

- **Karakter:** **Erik** (`characterId: 'erik'`, `weight: 70 kg`, `isf: 3,0 mmol/L/E`, `icr: 10 g/E`, `basalDose = 16 E`, steady-state basalrate = `9,36 mU/min`).
- **Determinisme:** Fast seed `20261227`. For rene A/B-sammenligninger mellem timing-, dosis- og måltidsarme er `insulinVariability = 0`, `dawnVariability = 0` og `noiseEnabled = false` (undtagen i Ep. 7, hvor både `noiseEnabled = false` og `noiseEnabled = true` måles). Sessions-bioavailabilitet forbliver motorens standard (`0,78` hurtig / `0,82` basal).
- **Trinlængde:** `1` simuleringsminut pr. skridt (`simulationSpeed = 60`, `dt = 1,0 s`), suppleret af en eksplicit tidssprings-ækvivalenskontrol i Ep. 10 ved `24 t/min` (`simulationSpeed = 1440`, `60 fps`, `dt = 1/60 s`).
- **Ingen modelændringer:** Samtlige resultater anvender motorens nuværende parametre uændret.
- **Kort over `normoPoints`:** Den kontinuerte pointfunktion `calculateBGPointRate(bg)` (`js/simulator.js:63-81`) giver `2,0` point/time i `5,5–6,5 mmol/L`, glat smoothstep ned mod `0,0` ved `4,0 mmol/L`, smoothstep ned mod `1,0` ved `10,0 mmol/L` og kvadratisk fald mod `0,0` ved `14,0 mmol/L`.
- **Tidsudsnit i den rigtige simulator:** Korte baner genbruger `#bg-graph` via `graphViewOverride` (`js/ui.js:705`), fx `{ startMin, widthMin, isLive: true }` (uden nyt `<canvas>`). For korte live-vinduer (`widthMin < 1440`) bør X-akse-etiketter (`js/ui.js:1115-1124`) bruge dynamisk trin (fx `1 t` for `widthMin <= 360` og `2 t` for `widthMin > 360`).

---

## 2. Samlet numerisk overblik og centrale afvigelser

| Bane | Simuleret vindue (+ forhistorie) | Nøgleobservation i `PhysiologyEngine` | Vigtigste afvigelse / designnote |
|---|---|---|---|
| **Ep. 1** Bananen | `15:00–18:00` (`13:00–15:00`) | `1× banan` (`5,9 g KH`): `4,68 → 6,67` (`+1,99`), stigning ≥ 0,3 efter `18 min`, `5,67` pts vs. `3,46` pts | 2 t passiv forhistorie fra `startBG = 4,4` glider mod basal-ligevægt `5,5` og lander på `4,68` kl. `15:00`. |
| **Ep. 2** Korrektion | `16:00–20:00` (`14:00–16:00`) | `0,5 E`: `7,90 → 5,68` (fald ≥ 0,3 efter `43 min`, `7,68` pts) vs. `0 E`: `7,01` (`7,28` pts) vs. `1,0 E`: `4,49` (`6,15` pts) | 2 t passiv forhistorie fra `startBG = 8,5` glider til `7,90` kl. `16:00`; `0,0 E` fortsætter ned til `7,01`. |
| **Ep. 3** Forspring | `15:00–19:00` (banan kl. `16:00`) | `1× banan + 0,5 E`: top `6,56` (`-30 m`) → `7,01` (`+15 m`), udsving `0,84 → 1,25`, pts `8,00 → 7,95` | `0,45 mmol/L` topforskel er lille visuelt; `2× banan` (`11,8 g KH`) giver tydeligere kontrast (`8,15` vs. `8,59`, pts `7,15 → 6,80`). |
| **Ep. 4** Kaffepause | `14:00–18:00` (`12:00–14:00`) | `banan`, `druesukker`, `slik`, `chokolade`, `juice` spænder fra top `7,14` (`druesukker`) til `12,21` (`juice samtidig`) | `1× juice + 1,5 E` med `-15 min` forspring sænker toppen med `0,52 mmol/L` (`12,21 → 11,69`). |
| **Ep. 5** Basal | `09:30–15:30` (`07:00–09:30`) | Uden basal: `6,87 → 15,90` (`EGP 0,927 → 1,126`). Med `16 E` kl. `09:30`: top `11,27`, slut `10,27` (`EGP → 0,781`). Basal når 50 % efter `62 min`, 90 % efter `111 min` | Tydeligt EGP-signal; 6 timers aktivt vindue fanger både basal-opstart og vending af kurven. |
| **Ep. 6** Dawn & IOB | `04:30–10:30` (`01:00–04:30`) | Dawn `0,148` (peak `08:44`). `0 E → 8,98`, `0,5 E → 7,93`, `1,0 E → 6,94` (`8,62` pts), `1+1 E` (`IOB = 0,85 E` kl. `07:45`) `→ 5,29` (`8,57` pts) | `1+1 E` rammer ikke `< 4,0` før kl. `12:00` (`5,41`), fordi dawn-stigningen delvist udligner den ekstra dosis. |
| **Ep. 7** Sandt vs. CGM | `15:00–18:00` (`13:30–15:00`) | Uden støj: maks. forskel `2,92 mmol/L` kl. `15:35` (`10,01` vs. `7,09`), **lag `14 min`**. Med støj: `3,49 mmol/L`, **lag `16 min`** | Designrapporten angav *5–10 min*; ved stejl `juice + 2,5 E`-stigning er den faktiske forsinkelse `14–16 min`. |
| **Ep. 8** Havregrød | `07:00–12:00` (`05:00–07:00`) | `3,0 E` samtidig: top `11,29` (TIR `17,6 %`). `4,0 E` `-15 m`: top `9,72` (TIR `100 %`). `4,0 E` `-20 m`: top `9,41` (TIR `100 %`, pts `5,61`) | Ren, entydig effekt af måltidsdosis + korrektion + forspring på kun-CGM-kurve. |
| **Ep. 9** Iso-KH | `11:30–16:30` (bolus `3,0 E`) | `30 g KH juice` (`1,25×`): top `13,12` (`47 min`), bund `3,79`, pts `5,15`. `30 g KH havregryn`: top `7,08` (`60 min`), bund `5,24`, pts `9,82` | `FOODS.rugbroed` findes ikke i `js/foods.js`; `FOODS.havregryn` (`30 g KH`) og `1,25× FOODS.juice` (`30 g KH`) er brugt. |
| **Ep. 10** Pizza | `18:00–02:00` (`20:30` + `5,5 t` spring) | `Pizza + 5,5 E`: CGM kl. `20:30 = 7,05`, BG kl. `02:00 = 7,79` (`+1,19`, `maxFfa = 1,275`) vs. fedtfattig ref `4,74` (`-3,05` lavere) | `24 t/min` (`60 fps`) tidsspring afviger kun **`0,005 mmol/L`** (`7,78` vs. `7,79`) fra `1-min`-stepping. |
| **Kand. 10b** Cardio | `12:00–16:30` (`IOB = 3,75 E` kl. `13:00`) | Hvile: bund `4,46` (`0 % <4`). `Lav 20 m`: `3,95` (`16,2 % <4`). `Med 30 m`: `3,22` (`41,3 % <4`). `+2× banan`: `4,24` (`0 % <4`). `+1× juice`: `4,95` (`8,15` pts) | Stærk kandidat til klinisk test: allerede 20 min rask gang giver mærkbar effekt med aktiv måltidsinsulin. |

---

## 3. Detaljerede banespecifikationer

*Fælles note til UI-felter:* Alle baner genbruger hovedspillets eksisterende `#bg-graph`, `#cgm-hero`, `#cgmCharacter` (Erik), `#capsule-bar`, `.dock-item`, `#dock-panel-*` og CSS-klasser fra `style.css`. Elementer angivet som *skjult* sættes til `display: none` i banen for at reducere støj; dæmpede valg inde i et allerede åbnet panel bruger `.campaign-disabled` + `inert` (`js/campaign.js:119-128`).

### Ep. 1 — Bananen på køkkenbordet

- **Fysiologisk mekanisme:** Kulhydrat fra frugt (`CARB_TYPES.frugt`: `simpleFraction 0,90`, `fiberPerGram 0,16`, `appearanceTauMin 27,5 min`) optages fra mave og tarm med målbar tidsforsinkelse efter indtag.
- **Numeriske resultater (`15:00–18:00`, efter 2 t forhistorie `13:00–15:00`):**

| Arm | Start `15:00` | Bund (tid) | Tid til `≥ +0,3 mmol/L` | Top (tid) | Slut `18:00` | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|
| Ingen handling (`0 g`) | `4,68` | `4,68` (`15:00`) | — | `4,95` (`18:00`) | `4,95` | `3,46` |
| **`1× banan` (`5,9 g KH`)** | `4,68` | `4,68` (`15:00`) | `18 min` | **`6,67`** (`17:24`) | `6,64` | **`5,67`** |
| `2× banan` (`11,8 g KH`, ref.) | `4,68` | `4,68` (`15:00`) | `13 min` | `8,49` (`17:23`) | `8,42` | `4,74` |
| `3× banan` (`17,7 g KH`, ref.) | `4,68` | `4,68` (`15:00`) | `11 min` | `10,17` (`17:18`) | `10,01` | `3,76` |

- **Anbefalede startparametre:** `startTimeMinutes: 780` (`13:00` forhistorie) eller varm-start-snapshot kl. `15:00` med eksplicit `setBG(4.4)` hvis `4,4 mmol/L` ønskes præcis ved spillerens start. `basalPreInjected: true`, `basalPreInjectedAgeHours: 5`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`, `weightTrackingEnabled: false`, `noiseEnabled: false`, `seed: 20261227`.
- **Grafens tidsudsnit (`graphViewOverride`):** `{ startMin: 780, widthMin: 300, isLive: true }` (`13:00–18:00`, hvor `13:00–15:00` markeres som nedtonet forhistorie før `"NU"`-linjen kl. `15:00`). Dynamisk X-akse med 1-times etiketter.
- **Spøgelseskurve:** *Ingen handling* (flad linje nær `4,7–5,0 mmol/L`) på 1. gennemspilning; spillerens forrige forsøg på 2.+ gennemspilning.
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (`trueBG` + grønt `carbAbsorption`-bånd), `#cgm-hero` (viser sandt BG), `#cgmCharacter` (Erik), `.dock-item[data-panel="dock-panel-food"]` med **kun** `FOODS.banan` i `adjustments`-rækken, `#speedStepper` (`Pause`, `1 t/min`, `4 t/min`).
  - *Skjules:* `IOB`/`COB` (`#info-pills`), `TIR`/`BS gns`/`kcal` (`#stats-fragment`), `#life-bars-panel`, `Insights`, øvrige dock-kategorier (`insulin`, `motion`, `kit`), øvrige madrækker (`meals`, `lowcarb`, `custom`), `12 t/min` og `24 t/min`.

---

### Ep. 2 — Den første korrektion

- **Fysiologisk mekanisme:** Subkutant injiceret hurtiginsulin (`τI = 55 min` ved `insulinVariability = 0`) absorberes gradvist til plasma og påvirker derefter insulinfølsomheden via Hovorka-effektkompartmenterne (`x1–x3`), før plasma-glukose falder mærkbart.
- **Numeriske resultater (`16:00–20:00`, efter 2 t forhistorie `14:00–16:00`):**

| Arm | Start `16:00` | Tid til `≥ 0,3 mmol/L` fald | Bund (tid) | Slut `20:00` | `normoPoints` |
|---|---:|---:|---:|---:|---:|
| `0,0 E` (ingen) | `7,90` | `72 min` *(renal/basal drift mod 5,5)* | `7,01` (`20:00`) | `7,01` | `7,28` |
| **`0,5 E` hurtiginsulin** | `7,90` | **`43 min`** | `5,68` (`20:00`) | **`5,68`** | **`7,68`** |
| `1,0 E` hurtiginsulin | `7,90` | `36 min` | `4,49` (`20:00`) | `4,49` | `6,15` |

- **Anbefalede startparametre:** `startTimeMinutes: 840` (`14:00` forhistorie). Hvis målet er nøjagtig `8,5 mmol/L` ved start kl. `16:00`, skal varm-start-snapshot'et bruge `startBG = 9,1` kl. `14:00` eller kalde `setBG(8.5)` lige før spillerstart kl. `16:00`. `basalPreInjectedAgeHours: 6`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 840, widthMin: 360, isLive: true }` (`14:00–20:00`, nedtonet forhistorie `14:00–16:00`).
- **Spøgelseskurve:** `0,0 E` (hvad der sker uden korrektion) på 1. gennemspilning; efterfølgende kan spilleren sammenligne `0,5 E` mod `1,0 E`.
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (`trueBG` + lilla insulinbånd), `#cgm-hero`, `#cgmCharacter`, `.dock-item[data-panel="dock-panel-insulin"]` med **kun** forberedt hurtiginsulin-preset (`0,5 E` og valgfrit `1,0 E` i replay), `#speedStepper` (`Pause`, `1 t/min`, `4 t/min`).
  - *Skjules:* `Basal`-rækken, mad-dock, `motion`, `kit`, `IOB`/`COB`, `TIR`/`kcal`, `Life bars`, `Insights`, `12/24 t/min`.

---

### Ep. 3 — Forspringet før snacken

- **Fysiologisk mekanisme:** Når hurtiginsulin gives før kulhydratindtag, når subkutan insulinabsorption længere ind mod sin top samtidig med, at glukoseoptagelsen fra mave og tarm stiger (`appearanceTauMin = 27,5 min` for frugt).
- **Numeriske resultater (`15:00–19:00`, banan kl. `16:00` + `0,5 E` hurtiginsulin, `startBG = 5,80`):**

*Med `1× banan` (`5,9 g KH`):*

| Bolustidspunkt | Start | Bund (tid) | Top (tid) | Slut `19:00` | Udsving | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|
| `30 min før` (`15:30`) | `5,80` | `5,71` (`16:03`) | **`6,56`** (`17:19`) | `6,10` | `0,84` | **`8,00`** |
| `15 min før` (`15:45`) | `5,80` | `5,75` (`16:02`) | `6,70` (`17:16`) | `6,12` | `0,95` | `7,99` |
| `Samtidig` (`16:00`) | `5,80` | `5,76` (`16:01`) | `6,86` (`17:16`) | `6,16` | `1,10` | `7,98` |
| `15 min efter` (`16:15`) | `5,80` | `5,76` (`16:01`) | `7,01` (`17:18`) | `6,22` | `1,25` | `7,95` |

*Reference med `2× banan` (`11,8 g KH`) + `0,5 E`:*

| Bolustidspunkt | Start | Bund (tid) | Top (tid) | Slut `19:00` | Udsving | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|
| `30 min før` (`15:30`) | `5,80` | `5,72` (`16:02`) | **`8,15`** (`17:44`) | `7,75` | `2,43` | **`7,15`** |
| `15 min før` (`15:45`) | `5,80` | `5,76` (`16:01`) | `8,27` (`17:39`) | `7,77` | `2,52` | `7,05` |
| `Samtidig` (`16:00`) | `5,80` | `5,76` (`16:01`) | `8,42` (`17:37`) | `7,81` | `2,66` | `6,93` |
| `15 min efter` (`16:15`) | `5,80` | `5,76` (`16:01`) | `8,59` (`17:36`) | `7,87` | `2,83` | `6,80` |

- **Designnote:** `1× banan` giver kun `0,45 mmol/L` forskel mellem `-30 min` og `+15 min` (og `0,05` pointforskel). `2× banan` (`11,8 g KH`) giver en mere aflæselig spøgelseskurve og `0,35` pointforskel uden risiko for lavt BG (bund `5,72`).
- **Anbefalede startparametre:** `startTimeMinutes: 900` (`15:00`), `startBG: 5,8`, `basalPreInjectedAgeHours: 7`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 900, widthMin: 240, isLive: true }` (`15:00–19:00`). Fast Y-akse på tværs af timing-sammenligning (fx `yAxisMax = 10`).
- **Spøgelseskurve:** `Samtidig (16:00)` mod spillerens valgte forspring (`15` eller `30 min før`).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (grønt madbånd + lilla insulinbånd samtidig), `#cgm-hero`, `#cgmCharacter`, `dock-panel-food` (`banan`), `dock-panel-insulin` (`0,5 E`), timing-markør ved kl. `16:00`, `#speedStepper` (`Pause`, `1 t/min`, `4 t/min`).
  - *Skjules:* `Basal`, `motion`, `kit`, `IOB`/`COB`, `TIR`/`kcal`, `Life bars`, `Insights`, `12/24 t/min`.

---

### Ep. 4 — Selv ved roret i kaffepausen

- **Fysiologisk mekanisme:** Selvstændig koordinering (transfer efter Ep. 1–3 uden timing-hjælp) af forskellige snack-profiler (`frugt`, `druesukker`, `vingummi`, `sukker_fast` med fedt, og flydende `sukker_flydende` med `appearanceTauMin = 16 min`).
- **Numeriske resultater (`14:00–18:00`, efter 2 t forhistorie `12:00–14:00`, `startBG = 6,0`):**

| Kombination | Start `14:00` | Bund | Top (tid) | Slut `18:00` | Udsving | TIR % | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|---:|
| `2× banan` (`11,8 g`) + `1,0 E` samtidig | `5,88` | `5,88` | `7,95` (`15:15`) | `6,05` | `2,07` | `100,0` | `7,52` |
| `2× druesukker` (`6,0 g`) + `0,5 E` samtidig | `5,88` | `5,88` | `7,14` (`15:08`) | `5,95` | `1,26` | `100,0` | **`7,91`** |
| `2× slik` (`9,2 g`) + `1,0 E` (`-15 min`) | `5,88` | `5,43` | `7,34` (`15:00`) | `5,43` | `1,91` | `100,0` | `7,87` |
| `3× chokolade` (`9,6 g`) + `1,0 E` (`-10 min`) | `5,88` | `5,72` | `7,43` (`15:02`) | `5,72` | `1,71` | `100,0` | `7,83` |
| `1× juice` (`24 g`) + `1,5 E` (`-15 min`) | `5,87` | `5,87` | `11,69` (`14:51`) | `6,80` | `5,82` | `68,5` | `5,55` |
| `1× juice` (`24 g`) + `1,5 E` samtidig | `5,88` | `5,88` | `12,21` (`14:53`) | `6,71` | `6,33` | `64,3` | `5,36` |

- **Anbefalede startparametre:** `startTimeMinutes: 720` (`12:00` forhistorie), `startBG: 6,0`, `basalPreInjectedAgeHours: 4`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 720, widthMin: 360, isLive: true }` (`12:00–18:00`).
- **Spøgelseskurve:** Spillerens eget 1. forsøg ved `Prøv igen` — evt. kontrast mellem valgt snack og `juice` ved samme bolusdosis.
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (fysiologibånd **slukket** under selve spillet, vises i slut-debrief), `#cgm-hero`, `#cgmCharacter`, `dock-panel-food` (`adjustments`: `banan`, `druesukker`, `slik`, `chokolade`, `juice`; `caffeLatte` kan holdes `.campaign-disabled`), `dock-panel-insulin` (`fastInsulin`, `maxBolusDose: 2`), `#speedStepper` (`Pause`, `1 t/min`, `4 t/min`).
  - *Skjules:* `Basal`, `meals`/`lowcarb`/`custom`, `motion`, `kit`, `IOB`/`COB`, `TIR`/`kcal`, `Life bars`, `Insights`, `12/24 t/min`.

---

### Ep. 5 — Mellem måltiderne (Basal)

- **Fysiologisk mekanisme:** Uden tilstrækkelig baggrundsinsulin falder insulinsuppressionen af leverens endogene glukoseproduktion (`EGP` via `x3`), så blodsukkeret stiger uden fødeindtag. En ny basalinjektion (`16 E` for Erik, steady-state rate `9,36 mU/min`) følger en trapetsprofil med **2 timers opstart (ramp-up)**, så blodsukkerstigningen fortsætter før den aftager.
- **Numeriske resultater (`09:30–15:30`, forhistorie `07:00–09:30`, uden mad):**

| Scenarie | `09:30` | `11:30` | `13:30` | Top | Slut `15:30` | `EGP 09:30 → 15:30` | Basal 50 % / 90 % | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Udløbet (`24 t / 26 t`) — ingen basal | `6,87` | `10,21` | `13,55` | `15,90` | `15,90` | `0,9271 → 1,1256` | — | `4,34` |
| **Udløbet (`24 t / 26 t`) — `16 E` kl. `09:30`** | `6,87` | `10,03` | `11,23` | `11,27` | **`10,27`** | `0,9271 → 0,7814` | **`62 min` / `111 min`** | **`6,70`** |
| Helt tom (`basalPreInjected: false`) — ingen | `7,20` | `10,81` | `14,02` | `16,21` | `16,21` | `0,9660 → 1,1262` | — | `3,73` |
| Helt tom — `16 E` kl. `09:30` | `7,20` | `10,62` | `11,69` | `11,76` | `10,55` | `0,9660 → 0,7819` | `62 min` / `111 min` | `6,16` |

- **Anbefalede startparametre:** `startTimeMinutes: 420` (`07:00` forhistorie), `startBG: 5,8`, `basalPreInjected: true`, `basalPreInjectedAgeHours: 24`, `basalPreInjectedDurationHours: 26`, `dawnEffectEnabled: false`. (Ved `09:30` er depotet tømt efter 26 t, så stigningen er allerede tydelig i den nedtonede forhistorie.)
- **Grafens tidsudsnit:** `{ startMin: 420, widthMin: 510, isLive: true }` (`07:00–15:30`, 8,5 t).
- **Spøgelseskurve:** *Ingen basal* (`6,87 → 15,90`).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (`trueBG`, valgfri `insulin`-linse i debrief), `#cgm-hero`, `#cgmCharacter`, `dock-panel-insulin` (**`Basal`-rækken låses op**), `#speedStepper` (`Pause`, `1`, `4`, **`12 t/min`** låses op).
  - *Skjules:* `motion`, `kit`, `IOB`/`COB`, `TIR`/`kcal`, `Life bars`, `Insights`, `24 t/min`. Mad-dock kan holdes skjult (eller kun `adjustments` `.campaign-disabled`).

---

### Ep. 6 — Morgenstigningen (Dawn & IOB)

- **Fysiologisk mekanisme:** Med dækkende basalinsulin løfter cirkadisk morgenkortisol (`dawn`) `EGP` og reducerer morgendelens insulinfølsomhed. Ved korrektion kl. `07:00` er `0,85 E` stadig aktivt (`displayIOB`) efter `45 min` — en ny `1,0 E` dosis på det tidspunkt giver stacking.
- **Numeriske resultater (`04:30–10:30`, natforhistorie `01:00–04:30`, `dawnAmplitude = 0,148`, peak kl. `08:44`):**

| Arm | `04:30` | `07:00` | Top (tid) | Slut `10:30` | Slut `12:00` *(udv. tjek)* | `IOB` kl. `07:45` | `normoPoints` (`04:30–10:30`) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `0,0 E` (kun basal + dawn) | `4,44` | `5,21` | `8,98` (`10:30`) | `8,98` | `9,45` | — | `7,78` |
| `0,5 E` kl. `07:00` | `4,44` | `5,21` | `7,93` (`10:30`) | `7,93` | — | — | `8,34` |
| **`1,0 E` kl. `07:00`** | `4,44` | `5,21` | `6,94` (`10:30`) | **`6,94`** | `7,37` | `0,85 E` | **`8,62`** |
| `1,0 E` kl. `07:00` + `1,0 E` kl. `07:45` | `4,44` | `5,21` | `5,99` (`08:14`) | `5,29` | `5,41` | `0,85 E` *(før 2. dosis)* | `8,57` |

- **Ærlig fysiologisk note:** Med Eriks standard dawn-amplitude (`0,148`) falder `1,0 E + 1,0 E` **ikke** under `4,0 mmol/L` (bund efter kl. `07:00` er `5,23` kl. `07:01`; slut `5,29` kl. `10:30` og `5,41` kl. `12:00`). Alligevel er **enkelt `1,0 E` bedre på `normoPoints` (`8,62` mod `8,57`)** og ligger `1,65 mmol/L` højere kl. `10:30`. Episoden viser dermed konkret, at `IOB`-pillen er nødvendig for ikke at give en ekstra dosis oven på en stadig aktiv injektion.
- **Anbefalede startparametre:** `startTimeMinutes: 60` (`01:00` natforhistorie), `startBG: 5,5`, `basalPreInjectedAgeHours: 10`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: true`.
- **Grafens tidsudsnit:** `{ startMin: 60, widthMin: 570, isLive: true }` (`01:00–10:30`, nedtonet natforhistorie `01:00–04:30`).
- **Spøgelseskurve:** `1,0 E` alene mod spillerens eget forsøg (`0 E`, `0,5 E` eller dobbeltdosis).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (`trueBG`), `#cgm-hero`, `#cgmCharacter`, `dock-panel-insulin` (`fastInsulin` + `basalInsulin`), **`IOB`-pille** (`#info-pills` introduceres), `#speedStepper` (`Pause`, `1`, `4`, `12 t/min`).
  - *Skjules:* `COB`-pille, `motion`, `kit`, `TIR`/`kcal`, `Life bars`, `Insights`, `24 t/min`.

---

### Ep. 7 — Sensoren og bloddråben (Sandt BG vs. CGM)

- **Fysiologisk mekanisme:** CGM måler i interstitiel væske med fysiologisk transportforsinkelse i forhold til plasma-glukose (`trueBG`). Ved hurtige ændringer opstår en midlertidig forskel mellem kapillært fingerprik og sensoraflæsning.
- **Numeriske resultater (`15:00–18:00`, forhistorie `13:30–15:00`; `FOODS.juice` kl. `15:10` + `2,5 E` kl. `15:30`):**

| Kørsel | Start `15:00` | Top `trueBG` | Maks. `|trueBG − cgmBG|` | Tidspunkt (`true` / `cgm`) | Optimal lag (RMSE-min.) | RMSE (`lag = 0` → `lag = best`) |
|---|---:|---:|---:|---:|---:|---:|
| **Ren sensorforsinkelse (`noiseEnabled = false`)** | `5,50` | `12,31` | **`2,92 mmol/L`** | `15:35` (`10,01` / `7,09`) | **`14 min`** | `1,2608 → 0,3153` |
| **Med deterministisk støj (`noiseEnabled = true`, seed `20261227`)** | `5,50` | `12,31` | **`3,49 mmol/L`** | `15:35` (`10,01` / `6,52`) | **`16 min`** | `1,4866 → 0,5967` |

- **Ærlig afvigelse fra designrapporten:** Rapporten fra 2026-12-22 nævner *5–10 min* interstitiel forsinkelse. Den faktiske `PhysiologyEngine`-kurve i denne hurtige juice+bolus-test har **14 min** ren forsinkelse (**16 min** med støj). Episode-teksten og debrief bør derfor tale om ~10–15 min forsinkelse ved hurtige skift i modellen (ikke låse på 5 min).
- **Anbefalede startparametre:** `startTimeMinutes: 810` (`13:30`), `startBG: 5,5`, `basalPreInjectedAgeHours: 6`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`, `noiseEnabled: true` (fast `seed: 20261227` — evt. `false` hvis man ønsker en helt glat læringskurve uden drift).
- **Grafens tidsudsnit:** `{ startMin: 810, widthMin: 270, isLive: true }` (`13:30–18:00`).
- **Spøgelseskurve:** `trueBG`-linjen vises side om side med `cgmBG`-linjen (selve kontrasten *er* spøgelseskurven i Ep. 7).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (**både `trueBG` og `cgmBG` synlige**), `#cgm-hero`, `#cgmCharacter`, **`dock-panel-kit` låses op** (`Fingerprik` + `Druesukker`), `dock-panel-food` (`juice` i `adjustments`), `dock-panel-insulin`, `IOB`-pille, `#speedStepper` (`Pause`, `1`, `4`, `12 t/min`).
  - *Skjules:* `Keton-stik`, `Glukagon`, `motion`, `meals`/`lowcarb`/`custom`, `COB`-pille, `TIR`/`kcal`, `Life bars`, `Insights`, `24 t/min`.

---

### Ep. 8 — Havregrød før kontoret

- **Fysiologisk mekanisme:** Fuld anvendelse med **kun CGM** synlig: kombination af måltidsdosis (`30 g / ICR 10 = 3,0 E`), korrektion (`(8,8 − 5,8) / ISF 3,0 = 1,0 E`) og forspring før `FOODS.havregryn` (`30 g KH`, `8 g P`, `2 g F`, `fuldkorn`).
- **Numeriske resultater (`07:00–12:00`, forhistorie `05:00–07:00`, havregryn kl. `07:30`, `dawnEffectEnabled = true`):**

| Arm | Start `07:00` | Top (tid) | Bund | Slut `12:00` | TIR % | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|
| `3,0 E` måltid alene, samtidig | `8,88` | `11,29` (`08:54`) | `8,88` | `10,78` | `17,6` | `4,85` |
| `4,0 E` (`3 + 1` korr.), samtidig | `8,88` | `10,67` (`08:26`) | `8,88` | `8,89` | `72,8` | `5,51` |
| **`4,0 E` (`3 + 1` korr.), `15 min` før** | `8,88` | **`9,72`** (`08:18`) | `8,88` | `9,28` | **`100,0`** | `5,54` |
| **`4,0 E` (`3 + 1` korr.), `20 min` før** | `8,88` | **`9,41`** (`12:00`) | `8,88` | `9,41` | **`100,0`** | **`5,61`** |

- **Anbefalede startparametre:** `startTimeMinutes: 300` (`05:00`), `startBG: 8,8`, `basalPreInjectedAgeHours: 14`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: true`, `noiseEnabled: false` (eller `true` i den endelige udgave for realistisk sensorbillede).
- **Grafens tidsudsnit:** `{ startMin: 300, widthMin: 420, isLive: true }` (`05:00–12:00`).
- **Spøgelseskurve:** `3,0 E måltid, samtidig` (`11,29` top, `17,6 %` TIR).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (**kun `cgmBG` + trendpil**, `trueBG` skjult), `#cgm-hero`, `#cgmCharacter`, **`meals`-rækken låses op** (`FOODS.havregryn`), `adjustments`, `dock-panel-insulin` (`fast` + `basal`), `dock-panel-kit` (`Fingerprik`, `Druesukker`), **`IOB`- og `COB`-piller** (`#info-pills`), `#speedStepper` (`Pause`, `1`, `4`, `12 t/min`).
  - *Skjules:* `lowcarb`, `custom`, `motion`, `Keton-stik`, `Glukagon`, `TIR`/`kcal`, `Life bars`, `Insights`, `24 t/min`.

---

### Ep. 9 — Samme gram kulhydrat, to hastigheder

- **Fysiologisk mekanisme:** Fysisk form og fiberindhold påvirker mavetømning og systemisk tilførselstid (`sukker_flydende`: `retentionFactor 0,4`, `appearanceTauMin 16 min` vs. `fuldkorn`: `fiberPerGram 0,20`, `appearanceTauMin 48 min`). Ved identisk gram kulhydrat og identisk bolus samtidig med indtag er toppen væsentligt højere og tidligere for væske.
- **Note om `FOODS`:** Der findes **ingen `rugbroed`-nøgle** i `js/foods.js`. Nærmeste fuldkornsvalg er `FOODS.havregryn` (`30 g KH`). Til eksakt iso-kulhydrat (`30 g KH`) sammenlignes `1,25× FOODS.juice` (`30 g KH`) med `1× FOODS.havregryn` (`30 g KH`).
- **Numeriske resultater (`11:30–16:30`, måltid + bolus kl. `12:00`, `startBG = 6,00`):**

| Måltid + bolus | Start | Top (tid / min efter indtag) | Bund | Slut `16:30` | Udsving | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|
| **`Juice 30 g KH` (`1,25×`) + `3,0 E`** | `6,00` | **`13,12`** (`12:47` / `47 min`) | **`3,79`** | `3,79` | `9,34` | `5,15` |
| **`Havregryn 30 g KH` (`1×`) + `3,0 E`** | `6,00` | **`7,08`** (`13:00` / `60 min`) | `5,24` | `5,24` | `1,84` | **`9,82`** |
| `Juice 24 g KH` (`1×` knapportion) + `2,4 E` | `6,00` | `11,85` (`12:48` / `48 min`) | `4,25` | `4,25` | `7,60` | `6,47` |

- **Anbefalede startparametre:** `startTimeMinutes: 690` (`11:30`), `startBG: 6,0`, `basalPreInjectedAgeHours: 4`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 690, widthMin: 300, isLive: true }` (`11:30–16:30`). Fast `yAxisMax = 15`.
- **Spøgelseskurve:** Den modsatte kulhydratprofil (`juice` vs. `havregryn` ved nøjagtig `30 g KH` og `3,0 E`).
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (kun CGM + valgfri `Optagelses-linse`), `#cgm-hero`, `#cgmCharacter`, `dock-panel-food` (`adjustments` + `meals`), `dock-panel-insulin`, `dock-panel-kit` (`Fingerprik`, `Druesukker`), `IOB` + `COB`, **`Insights → Hvad Nu Hvis`** låses op (`#insightsExploreButton`), `#speedStepper` (`Pause`, `1`, `4`, `12 t/min`).
  - *Skjules:* `lowcarb`, `custom`, `motion`, `Keton-stik`, `Glukagon`, `TIR`/`kcal`, `Life bars`, `24 t/min`.

---

### Ep. 10 — Fredagspizza med vennerne

- **Fysiologisk mekanisme:** Fedt (`25 g` i `FOODS.pizza`) forsinker mavetømningen og frigives som frie fedtsyrer (`FFA`), som hæver insulinfølsomheds-divisoren (`ffaResistanceFactor` op til **`1,275`** = +27,5 % resistens). Protein (`20 g`) giver sen hepatisk glukosefrigivelse. Kl. `20:30` ser CGM fortsat rolig ud, mens den forsinkede effekt først viser sig tydeligt mellem `20:30` og `02:00`.
- **Numeriske resultater (`18:00–02:00`, aktivt `18:00–20:30` + `5,5 t` tidsspring ved `24 t/min`, pizza kl. `18:30`, `startBG = 6,00`):**

| Arm | `cgmBG 20:30` | `BG 00:00` | `BG 02:00` | Sen ændring (`20:30 → 02:00`) | Top | Bund | Maks. `ffaResist` | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`Pizza + 5,5 E` engangs** | **`7,05`** | `6,82` | **`7,79`** | **`+1,19`** | `8,01` | `5,81` | **`1,275`** | **`15,33`** |
| **`Pizza + 4,0 E / 1,5 E` (`20:30`)** | `8,71` | `6,32` | **`6,91`** | `-1,64` | `8,93` | `5,96` | `1,274` | `14,41` |
| `Pizza + 5,5 E / 1,5 E` (`20:30`) | `7,05` | `4,22` | `5,05` | `-1,55` | `8,01` | `4,12` | `1,275` | `9,16` |
| **Fedtfattig ref. (`55 g / 20 P / 0 F`, `5,5 E`)** | `7,35` | `4,44` | **`4,74`** | `-2,04` | `8,33` | `4,39` | `1,000` | `9,26` |
| `FOODS.pasta` (`50 g / 10 P / 5 F`, `5,0 E`) | `7,09` | `4,52` | `4,86` | `-1,70` | `8,06` | `4,45` | `1,031` | `9,92` |

- **Tidssprings-verifikation (`20:30 → 02:00`):** `simulationSpeed = 1440` (`24 t/min`, `60 fps`, `13,75 s` realtid) giver `BG 02:00 = 7,78 mmol/L` mod `1-min`-referencekørslens `7,79 mmol/L` (**afvigelse `0,005 mmol/L`**).
- **Anbefalede startparametre:** `startTimeMinutes: 1080` (`18:00`), `startBG: 6,0`, `basalPreInjectedAgeHours: 10`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 1080, widthMin: 480, isLive: true }` (`18:00–02:00`, `8 t`) med checkpoint-pause kl. `20:30` og **`24 t/min`-tidsspring** til kl. `02:00`.
- **Spøgelseskurve:** *Fedtfattig reference (`55 g KH / 20 g P / 0 g F`)* (eller `FOODS.pasta`) med samme start-BG og `5,5 E`.
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (kun CGM + checkpoint-markør kl. `20:30`), `#cgm-hero`, `#cgmCharacter`, `dock-panel-food` (`adjustments`, `meals`, **`lowcarb`-rækken låses op** som fedt/protein-kontrast), `dock-panel-insulin`, `dock-panel-kit` (`Fingerprik`, `Druesukker`), `IOB` + `COB`, `Insights → Hvad Nu Hvis`, `#speedStepper` (inkl. **`24 t/min`** til tidsspring).
  - *Skjules:* `custom`, `motion`, `Keton-stik`, `Glukagon`, `Life bars`.

---

### Kandidat 10b — Gåtur/løb efter frokost med aktiv måltidsinsulin

- **Fysiologisk mekanisme:** Aerob aktivitet (`cardio`) øger både kontraktionsmedieret, insulinuafhængig glukoseoptagelse og akut/post-exercise insulinfølsomhed (`PEIS`). Når `IOB` er høj fra frokostbolus (`3,75 E` kl. `13:00`), sænker selv 20–30 min gang eller løb blodsukkeret væsentligt mere end i hvile.
- **Numeriske resultater (`12:00–16:30`, `FOODS.pasta 50 g KH + 5,0 E` kl. `12:00`, `startBG = 6,00`, aktivitet fra kl. `13:00`, snack kl. `12:55`):**

| Arm | `BG 13:00` | `IOB 13:00` | Bund (tid) | Top | Slut `16:30` | `TBR < 4,0` % | `normoPoints` |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Hvile (kontrol)** | `8,08` | `3,75 E` | `4,46` (`16:30`) | `8,08` | `4,46` | **`0,0`** | `6,72` |
| `Cardio · Lav 20 min` | `8,08` | `3,75 E` | **`3,95`** (`15:37`) | `8,08` | `4,10` | `16,2` | `4,39` |
| `Cardio · Lav 30 min` | `8,08` | `3,75 E` | `3,75` (`15:10`) | `8,08` | `4,15` | `35,4` | `3,78` |
| `Cardio · Medium 20 min` | `8,08` | `3,75 E` | `3,64` (`14:51`) | `8,08` | `4,24` | `38,0` | `3,34` |
| **`Cardio · Medium 30 min`** | `8,08` | `3,75 E` | **`3,22`** (`14:28`) | `8,08` | `4,49` | **`41,3`** | `3,02` |
| `Medium 30 m + 2× banan` (`11,8 g KH`) | `8,09` | `3,75 E` | **`4,24`** (`14:42`) | `8,10` | `4,51` | **`0,0`** | `4,18` |
| **`Medium 30 m + 1× juice` (`24 g KH`)** | `8,26` | `3,75 E` | **`4,95`** (`16:30`) | `8,57` | `4,95` | **`0,0`** | **`8,15`** |

- **Anbefalede startparametre:** `startTimeMinutes: 720` (`12:00`), `startBG: 6,0`, `basalPreInjectedAgeHours: 4`, `basalPreInjectedDurationHours: 28`, `dawnEffectEnabled: false`.
- **Grafens tidsudsnit:** `{ startMin: 720, widthMin: 270, isLive: true }` (`12:00–16:30`).
- **Spøgelseskurve:** *Hvile* (`bund 4,46`) mod valgt aktivitet og derefter *Med vs. uden forebyggende snack*.
- **UI i den rigtige simulator:**
  - *Vises:* `#bg-graph` (CGM), `#cgm-hero`, `#cgmCharacter` (`active`/`breathless`-humør), **`dock-panel-motion` låses op** (`cardio`, `Lav` og `Medium`), `dock-panel-food` (`adjustments` til forebyggende snack + `meals` til frokost), `dock-panel-insulin`, `dock-panel-kit` (`Fingerprik`, `Druesukker`), `IOB` + `COB`, `#speedStepper` (`Pause`, `1`, `4`, `12 t/min`).
  - *Skjules:* `styrke`/`blandet`/`Høj`, `lowcarb`, `custom`, `Keton-stik`, `Glukagon`, `Life bars`.

---

## 4. Vurdering: Skal kandidat 10b (motion) med blandt de første 10 baner til klinisk test?

- **Styrke ved at tage 10b med:** Tallene i `PhysiologyEngine` er usædvanligt klare og genkendelige: med `3,75 E` aktiv `IOB` trækker allerede `20 min Cardio Lav` Erik under `4,0 mmol/L` (`3,95`), `30 min Medium` trækker ham ned til `3,22`, og både `2× banan` (`4,24`) og `1× juice` (`4,95`) eliminerer tiden under `4,0 mmol/L`. Motion er en af de første hverdagsfaktorers påvirkninger, nydiagnosticerede voksne, børn og pårørende møder.
- **Mulig byttehandel (hvis loftet er præcis 10 baner):**
  1. **Ep. 4** (*Selv ved roret i kaffepausen*) overlapper delvist med Ep. 3 (begge handler om hurtig snack + hurtiginsulin); læringsmålet kan dækkes af en fri ekstra-runde i Ep. 3 eller senere i kampagnen.
  2. **Ep. 9** (*Juice vs. havregryn*) giver et meget skarpt visuelt signal (`13,12` vs. `7,08`), men minder tematisk om Ep. 10 (forskellige kulhydrat-/måltidshastigheder).
- **Åben beslutning til Kristian:** Behold enten **Ep. 1–10** uden motion for at holde første testpakke stramt fokuseret på mad, insulin, CGM og fedthale, **eller** udskift Ep. 4 med **Kandidat 10b**, så fysisk aktivitet er repræsenteret i den første kliniske afprøvning.

---

## 5. Verifikation og reproducerbarhed

Kør:

```powershell
tests\.bin\node.exe tests\verify-10-short-levels.cjs
```

Alle 11 scenarier (Ep. 1–10 og Kandidat 10b) udskriver de fulde sammenligningstabeller og afslutter med **exit code 0** samt:

`ALLE ASSERTIONS FOR DE 10 KORTE BANER + KANDIDAT 10b BESTOD.`
