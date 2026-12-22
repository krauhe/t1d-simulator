# Which model checks can detect a fault, and how well do the results match experiments?

18 December 2026 · Local review and decision record · All 51 sections of the [validation page](../../tests/model-validation.html) · [Before and after by section](artifacts/2026-12-18_dashboard/sections.json) · [Interactive breakfast comparison](artifacts/2026-12-18_dashboard/breakfast.html)

## Main finding

Several checks used to pass when the behavior under test was absent. The corrections make those checks sensitive to lost insulin, missing food, suppressed ketone production and other specific faults. **The simulation still reproduces all five selected directions of the mixed-breakfast response, but the measured and simulated changes differ substantially in size and timing.** A separate protein experiment even gives the opposite early direction. Sustained insulin action also warrants investigation. These discrepancies remain visible.

This review changed test inputs, measurement, reporting, the two ketone analysis tools and related documentation. No physiological parameter or game equation changed during this audit. The separately approved [exercise transition correction](2026-12-18_exercise-transition-fix.md) was already present for both dashboard observations. The initial October comparison, the safety commit and these local results are distinct records.

| Browser observation | Completed sections | Passed all internal checks | With warnings | Description only | Failed or interrupted |
|---|---:|---:|---:|---:|---:|
| Before the dashboard changes | 51 | 41 | 4 | 6 | 0 |
| After the dashboard changes | 51 | 43 | 7 | 1 | 0 |

The number of passing labels rose from 96 to 130. Ten warning labels occur in seven sections. A label can combine several conditions or state a limitation. Labels, virtual profiles and time steps are **not independent experiments**. Five former illustrations now test at least one property. C.7, I.2 and I.4 now show additional warnings. The green sections still include physiological discrepancies, notably A.4 and G.1.

## What was reviewed

The project owner requested stronger tests and a comparison with the evidence after correction. The three parallel reviewers examined and corrected the first three groups. The coordinating review covered the remaining sections, shared helpers, cross-checks, browser tests, the extended breakfast experiment and ketone analysis tools. Their detailed reports preserve the intermediate snapshots. Use the linked JSON for final section names, stable anchors, line numbers and results.

| Sections and final source locations in `tests/model-validation.html` | What the tests now establish | Principal limit or missing comparison |
|---|---|---|
| [Core report](artifacts/2026-12-18_dashboard/core.md) · A.1–6, B.1–3, D.1–4, K.1–5 · lines 1577, 2078, 3216 and 6250 onwards · 18 sections | Paired morning and evening effects, delivery, depot behavior, response to dose, body size and tissue functions | A fall at a different nadir time in each arm cannot identify the effect at a fixed time. K.3 needs a matched infusion protocol. |
| [Activity report](artifacts/2026-12-18_dashboard/activity.md) · E.1–5, F.1–2, G.2–6, H.1–3 · lines 3531, 4405, 4749 and 5136 onwards · 15 sections | Exercise fluxes, insulin timing, recovery, counterregulation, kidney loss, glucagon, stress, sleep and prolonged glucose exposure | G.5 reports a first recovery. Sustained refill and a conserved glycogen balance require further work. |
| [Meals and ketones report](artifacts/2026-12-18_dashboard/meals-ketones.md) · C.1–8, G.1, I.1–6 · lines 2369, 4567 and 5552 onwards · 15 sections | Actual intake and absorption, matched nutrient contrasts, protein response, dietary and fasting ketones, withdrawal versus deletion | The model uses proxy foods and a simplified liver pool. A modeled slope cannot stand in for a human interval mean. |
| [Variation and sensors](#variation-and-sensors) · J.1–3 · lines 5978, 6057 and 6136 · 3 sections | Delivered input, background variation, glucose effect, genuine sensor samples and timing | Seven seeded runs cannot estimate a population distribution or real device accuracy. |

### How the audit distinguishes different kinds of evidence

1. **Implementation.** Turn a mechanism off or replace one result in an isolated copy. The affected check should fail and the next section should still run. A passing control establishes sensitivity to the particular fault tried.
2. **Calibration.** A study cited when choosing a parameter or a historical target remains useful for finding contradictions. Matching it again offers limited evidence about performance on other data.
3. **External comparison.** Check population, intervention, background insulin, meal, compartment, sampling, interval and exclusions. Mark different protocols as context and uncertain development history as unknown. A comparison is independent only if the endpoint was kept outside development and the protocol is sufficiently matched. This audit establishes no independent validation of the full simulation.
4. **Uncertainty.** Model ranges below are minima and maxima over specified settings. Published means, confidence intervals for groups and spread among people have different interpretations. No statistical test treats virtual settings as study participants.

### Faults and controls

| Fault or confounder | Before | Corrected measurement and status |
|---|---|---|
| Time and scheduled inputs | Setting glucose could advance the clock 15 min. An event between observations could move to a later sample. | ✅ FIKSET (2026-12-18). Set the state at the requested time. Step to the next event or sample, keep events at the same time ordered, and reject invalid samples. A seven-minute event exercises the gap. |
| Rapid insulin omitted or logged without effect | A.6 and B.2 could pass with no effective bolus. A late mean could obscure a missing response. | ✅ FIKSET (2026-12-18). Check delivered inputs, active insulin and matched effects. C.7 also requires an early effect even where later curves cross. |
| Food omitted, old basal tail | Under one former setup even the no-food arm reached 17.11 mmol/L at 22:15. | ✅ FIKSET (2026-12-18). Pair food with a no-food control at the same clock time and basal exposure. The corrected control **ends** at 4.17 at 22:00. The mean is a different statistic. |
| Renal loss zero, counterregulation absent, glucagon absent | A glucose decline could have other causes. Five minutes of renal change were scaled as one minute. | ✅ FIKSET (2026-12-18). Check renal flux on both sides of the threshold, divide by actual elapsed time and compare interventions with their controls. Verify glucose reaches plasma when the modeled liver pool falls. |
| Energy flux comparison omitted | A description compared strength with cardio while the assertion used rest. | ✅ FIKSET (2026-12-18). Compare both activities, distinguish incremental production, total disposal and uptake due to contraction. |
| Failure disguised by background variation or an invalid first value | A positive spread or a previous success label could survive a missing input. | ✅ FIKSET (2026-12-18). Verify the intended signal, pair controls and invalidate stale results. A separate browser run with a missing food preset produced one localized error. |
| Dietary and insulin parameters ignored | In isolated ketone tools, several candidate settings could all run with the default parameter. | ✅ FIKSET (2026-12-18). Write the selected values to the individual engine, verify readback and repeat from a fixed starting state. Details [below](#ketones). |

The original helpers and assertions were challenged by deliberately removing signals only in isolated runtimes. Some findings have permanent browser tests. The larger one-off intervention lists in the specialist reports are evidence from this review, not a promise that every intervention now runs on every build.

## Variation and sensors

1. **J.1, insulin absorption.** In an intermediate run with the clock fixed, setting all absorption multipliers to one left a 1.5 mmol/L nadir spread and the old criterion passed. The new simulation restores the same starting state at 14:00, fixes the random draws and verifies dose, time, absorption factor and effect against a paired zero-dose run. All seven effects lower glucose. Time constants span 40.7–79.2 min and nadirs span 0.64 mmol/L. Freezing absorption now fails.
2. **J.2, meal response.** With the meal removed, background differences once gave a 1.98 mmol/L spread. With 40 g actually queued, peak glucose varies by 2.40 mmol/L across seven backgrounds. No-food peaks themselves range from 14.46 to 16.44 mmol/L. The maximum separation from each paired control is 11.46–11.99 mmol/L (unrounded spread 0.52). The maxima can fall at different times. This shows how the same meal behaves in different backgrounds. The model draws no new absorption coefficient for each meal here.
3. **J.3, simulated sensor.** The 14:00 meal is checked explicitly. From 14:01 to 19:56 the dashboard counts 72 genuine readings at five-minute intervals, excluding the forced initial sample. It checks lag during a rise and a difference between the displayed value and the interstitial signal. The mean relative difference of 5.6% describes this synthetic trace. Separate component tests address lag, drift, proportional noise, faults and restart. Missing measurements must fail even if the remaining values look plausible.

## Breakfast

**⚠️ DELVIST.** The clinical reference is [Smart et al. 2013, Methods, Results and Table 3](https://pmc-oa-opendata.s3.amazonaws.com/PMC3836096.1/PMC3836096.1.pdf), a development reference. The study involved 33 participants aged 8–17, with 123 evaluable meal days. Observations after treated hypoglycaemia were excluded. The [interactive graph](artifacts/2026-12-18_dashboard/breakfast.html) shows selected published estimates alongside two illustrative traces. The [numerical record](artifacts/2026-12-18_dashboard/meal-comparison.json) covers all settings and source hashes.

The matched reference meal was low in both fat and protein. The full portions contained 30 g carbohydrate, 5 or 40 g protein and 4 or 35 g fat. The model uses a fixed meal insulin input within each comparison, ten minutes before a 20-minute breakfast. Two profiles (70 kg with full portions and 40 kg with 75% portions), two carbohydrate proxies, two initial glucose values (5.5 and 7 mmol/L) and two integration steps (0.5 and 1 min) give 16 combinations. Four meals per combination give 64 runs per version. The starting basal state, assumed meal weight, food composition, insulin sensitivity, insulin-to-carbohydrate ratio and sensor dynamics only approximate the trial. No simulated run crossed the screen for censoring in the first five hours.

The calculations at safety commit `b2780bd` and with the local engine returned identical five-hour results for all 64 arms. All 16 combinations retained each expected direction (late protein, late fat, larger late combined response, smaller early area with fat, later maximum with the combined meal). The checks test directions. The table compares glucose excursion above the pre-meal value or differences between excursions at matched times, in mmol/L.

| Endpoint | Trial estimate | Model range | Interpretation |
|---|---:|---:|---|
| Reference excursion at 90 min | +4.0 | +0.38 to +1.40 | A shortfall is already present without extra fat or protein. |
| Extra protein at 180 min | +1.9 | +0.63 to +0.85 | Difference of trial group estimates, 2.4 minus 0.5. |
| Extra fat at 210 min | +2.3 | +0.87 to +1.07 | Difference of trial group estimates, 1.8 minus −0.5. |
| Combined minus reference at 300 min | +5.4 | +3.14 to +3.80 | End of trial window. |
| Time of combined-meal maximum | Mean of individual peak times 143 min (112–174) | Highest observation at 300 min in 16/16 runs | Every simulated curve is higher at 300 than at 270 min. Its final maximum remains unidentified within the study window. |

Differences of published time-point means are descriptive. No confidence interval for a paired difference can be reconstructed by subtracting separate confidence limits. The mean of individual peak times is also distinct from the peak of a group mean curve. In a separate diagnostic at 90 min, modeled plasma glucose excursion after the reference meal was +0.30 to +1.43. Switching from sensor to plasma therefore leaves most of the early discrepancy. Omitting the rapid insulin input in an isolated calculation raised the sensor response to +3.90 to +5.67. This deliberately violates the trial protocol and only identifies sensitivity to early insulin action.

### What happens beyond the observed five hours?

The extension keeps all first 300 min identical and introduces no further meal or meal bolus. This part is entirely simulated. Across the 16 settings the highest sampled combined-meal excursion was **+4.04 to +5.03 mmol/L at 520–555 min**. At the same times, the basal-only arm varied by −0.014 to +0.024 and the difference from the matched low-fat, low-protein meal was +4.25 to +5.02. Background drift alone cannot explain this late maximum. The reference meal, which has the same pre-meal insulin input, is the main comparator. The basal-only arm omits both food and bolus.

| Components present in both matched arms at 540 min | Combined minus reference (mmol/L) |
|---|---:|
| All modeled components | +4.25 to +5.02 |
| Protein signal suppressed | +3.15 to +3.37 |
| Fat-related insulin resistance suppressed | +1.45 to +2.05 |
| Both suppressed, gastric effect retained | +0.17 to +0.21 |

These interventions change the simulated difference by different amounts. Their effects can interact. They cannot identify physiological shares in humans. With the protein signal suppressed, the maximum still falls at the end of the ten-hour window. Extending the simulation is a way to locate a software response. It adds no human follow-up.

**Decision.** First investigate the reference meal, including carbohydrate appearance and rapid insulin exposure in the first 90 min. Then test the late duration of the protein and fat responses. Increasing the late response to match a single five-hour contrast could worsen the already prolonged rise. No change to a coefficient follows from this analysis. The separate C.6 chart uses a 14:00 plasma comparison with 40 g carbohydrate and no bolus, so it has separate numerical results.

**⚠️ DELVIST (2026-12-18).** The [joint breakfast experiments](2026-12-18_insulin-meal-cardio-review.md#breakfast) tested composition from Table 1, an insulin transit stage, gut delivery and late mechanisms. Recipe assumptions explain part of the early error. The lowest error on Smart worsens or leaves discrepancies in other protocols. The previous comparison remains the record of the original rounded recipe.

## Other comparisons with original evidence

1. **Protein alone (G.1, development reference).** [Paterson et al. 2016, Table 2](https://pmc-oa-opendata.s3.amazonaws.com/PMC5064639.1/PMC5064639.1.pdf) studied 27 people after an earlier evening meal with continued basal treatment. A separate 75 g whey versus water comparison was needed because the dashboard slope for a 60 g input has no matching trial arm. In the 60–120 min interval the study mean difference was −1.10 mmol/L (95% CI −1.63 to −0.57). Three simulated starting conditions gave +0.54 to +0.64. At 240–300 min the study found +1.65 (0.93–2.36), versus +2.45 to +2.67. The model misses the early direction and gives a stronger late rise. The [four-interval analysis](artifacts/2026-12-18_dashboard/meals-ketones.md) specifies the preparation and assumptions.
2. **Morning rise (A.4, contextual review).** Matching the basal input reduces the effect of switching the dawn module on at 08:00 from 2.81 to 1.07 mmol/L. Within the enabled run, the rise from 4.238 at 04:40 to 6.555 at 08:00 is **2.317 mmol/L**. [Porcellati et al. 2013, T1D discussion and Fig. 1](https://pmc-oa-opendata.s3.amazonaws.com/PMC3836156.1/PMC3836156.1.pdf) describe about 15–25 mg/dL (0.83–1.39 mmol/L) under maintained insulin exposure. The latter comparison uses the closer endpoint and is higher in the simulation. The clock proxy, insulin profile and population limit interpretation. Repeat with continuous basal coverage and isolate each dawn pathway before changing its amplitude.
3. **Sustained insulin exposure (K.3, external warning).** A clamp experiment supplies glucose to keep its concentration steady. K.3 needs 14.5 mg/kg/min at fixed insulin of 60 mU/L. Shetty et al. (2021, nine adults) reported resting glucose infusion of 4.4 ± 0.4 mg/kg/min (mean ± standard error) under a different infusion schedule. In [a closer, finite-duration comparison](2026-12-18_model-evidence-review.md), the four reported plasma insulin concentrations gave 8.70, 7.72, 7.22 and 7.00 versus 5.4, 4.4, 4.3 and 3.5 mg/kg/min. A tenfold smaller time step changed each answer by less than 0.004. Reproduce the priming dose and actual time course before interpreting the remaining excess. An exercise holdout has now been inspected repeatedly. This resting comparison is exploratory.
4. **Exercise and sleep (E, H).** Young et al. (2023, 25 participants) informed development. For 45 min of resistance exercise relative to the preceding rest period, modeled incremental total disposal was 1.266 and 1.257 versus 1.26 mmol/L. Incremental production was 1.346 and 1.324 versus 1.04 (95% CI 0.65–1.43), 27–29% higher than the reported mean. Both simulated values lie within that group interval. Total disposal includes several processes. Agreement cannot identify the contraction component. For sleep, a modeled 7.5% change in sensitivity and glucose disposal measured after sleep restriction have different units and protocols. See [measurements and provenance](artifacts/2026-12-18_dashboard/activity.md) and [original passages](2026-12-18_exercise-sleep-science.md).
5. **Counterregulation, kidney, glucagon, sustained stress and recovery (F, G, H).** The checks test implementation, conservation within selected transfers and relative responses. No sufficiently matched independent numerical comparator was verified in this review for these remaining effects. A positive forced stress response and a spontaneous clinical response during fasting are different experiments.

## Ketones

### Why the tools needed repair

**✅ FIKSET (2026-12-18).** The two calibration scripts could add a second basal depot, advance the start from 08:00 to 08:15 and start different random trajectories on repetition. After correcting that setup, a more serious issue became visible. Assigning candidate values to read-only properties of the simulator could have no effect. In a controlled rerun the 72 h I.3 value was 0.37936 mmol/L for dietary weights 0, 0.35 and 1 alike. The older code predates the use of these getters. The present failure does not establish that the original 2026-06-06 fit ignored its inputs.

The [common setup](../../tests/ketone-test-setup.cjs), lines 14–68, now verifies keys, finite values, assignment to a single engine and readback. The initial state has one intended depot and an exact clock. The tools use five-minute integration, with diet output every 15 min and withdrawal output every five minutes. The [automated checks](../../tests/scientific-audit.test.cjs), lines 127–169, cover the clock, isolation, invalid inputs, repeatability, a disabled production term, the direction of insulin suppression and agreement between the two tools.

| Test input changed in the isolated model | Before parameter repair | After repair |
|---|---|---|
| I.3 dietary weight 0 / 0.35 / 1 | Same final BHB for all three | 0.087 / 0.379 / 1.329 mmol/L |
| Lipolysis half-suppression 5 → 8 mU/L at fixed insulin 9 mU/L | A candidate could leave the default in force | 48 h BHB rises from 0.139 to 0.449 mmol/L |
| Two tools, one complete insulin deletion protocol | Starting conditions could differ | 1.82 / 3.22 / 4.38 / 6.75 mmol/L at +4 / +8 / +12 / +24 h in both |

The [figure](../MODEL-KETONES-CALIBRATION.svg) now labels historical target boxes and a different pump-suspension protocol. The corrected generator reproduces the stored curves. The geometric comparison found no changed data paths. The current isolated calculation gives 0.392, 0.139, 0.040 and 0.004 mmol/L at fixed insulin 7, 9, 12 and 20 mU/L after 48 h. The 9 and 12 results fall below the corresponding historical boxes. The figure itself samples at 36 h. The [implementation chapter](../MODEL-IMPLEMENTATION.md) records the parameter pairs and exact endpoints. The 120 min value is the clearance half-life of a modeled fatty acid pool. Production has no mandatory two-hour delay.

### Which numbers can be compared?

**⚠️ DELVIST.** The previous Ozoran archive entry was a note. We retrieved [Ozoran et al. 2023, pp. 1–3](https://pmc-oa-opendata.s3.amazonaws.com/PMC10663138.1/PMC10663138.1.pdf) and verified the original pages (PDF SHA-256 `6e2079ee9550d87a4e2ce8e207c0f573cfd479dd9196b1b12a8ac720800daae2`). The small observational study used habitual diets, three-day records and timed capillary measurements. The published group BHB means were about 1.2, 0.3 and 0.1 mmol/L for nominal carbohydrate groups <50, 50–130 and >130 g/day (6, 6 and 3 people). The reported intake range of 37–93 g/day in the middle group crosses its stated boundary. The first group's mean is rounded to one decimal while its stated range ends at 1.15. Avoid deriving a sharp threshold from these summaries.

| Dashboard | Carbohydrate per day | Time-weighted mean BHB (mmol/L) | Final morning sample | Interpretation |
|---|---:|---:|---:|---|
| I.1, 48 h | 180 g | 0.116 | 0.174 | Close to the highest-carbohydrate group mean in this scenario. |
| I.2, 72 h | 30 g | 0.311 | 0.237 | Falls in the nominal <50 g group, despite the old “low carb” label. |
| I.3, 72 h | 15 g | 0.548 | 0.379 | Same group as I.2. Both modeled means are below that group mean. |

The groups self-selected their diets. Insulin, fat, protein, glucose exposure, adaptation and sampling differ. The exact numerical match of one mean to a different group's mean would be misleading. The dietary model already used this paper for tuning. Pinnaro et al. (2021, PMID 31608650) describe a pediatric simulation with urine ketone output. We found no justification there for the old plasma-insulin versus blood-BHB boxes. The references for lipolysis concern glycerol and fatty acid fluxes in people without T1D (Nurjhan, PMID 3533681, Campbell, PMID 1476178). These three source checks used indexed abstracts. Full texts were unavailable for those checks.

I.4 measures 23:00–09:00 after a 22:00 meal. The analysis tool's historical overnight schedule measures 22:00–08:00 after a 20:00 meal. Similar maxima of 0.41 and 0.40 do not make those protocols interchangeable. I.5 remains informative because a 72 h fast ends with the modeled liver capacity still at 120 g. The present state can refill and clip at its ceiling. It does not account for all glycogen inflows and outflows.

In I.6, stopping new input after a long-acting injection leaves BHB at 0.49 mmol/L after four hours. Immediate removal of insulin and action states gives 1.82. The [separate, shorter-history test](2026-12-18_model-evidence-review.md) gives 0.75 versus 1.28. Both demonstrate sensitivity to starting conditions. Neither reproduces pump suspension or measures acidosis. See [the Klonoff comparison](artifacts/2026-12-18_dashboard/meals-ketones.md) for the corresponding first-hour changes.

## Navigation and remaining coverage

**✅ FIKSET (2026-12-18).** The contents and direct links to warnings appear before technical methods. A running section has its own status. Tables scroll within their card at narrow widths. All 51 prior section links and all 11 chapter links resolve. At browser widths of 1366 and 390 px the previous 2 and 33 overflowing cards fell to zero. The chart was also checked at 320, 390 and 1180 px across 84 control and viewport combinations.

**Recommendation for reading order.** Keep the letter codes stable so existing links continue to work. A second route by question would make the page easier to explore. For a first visit, read in this order.

1. **Which person and starting conditions?** A and D together. Show basal coverage, clock, initial state and whether the comparison uses a fixed body or a fixed sensitivity.
2. **How does insulin act?** B with K.1. Place K.3–5 under detailed mechanisms and link the observed infusion discrepancy from B.
3. **What does a meal change?** C with G.1. Keep the four-arm breakfast, protein-only drink and general food presets distinct.
4. **What changes during and after exercise?** E with K.2. Follow with G.6 for glucagon after exercise.
5. **How does glucose recover?** F.1 and G.2–5. Give renal loss (F.2) its own high-glucose link next to H.3. Separate modeled liver capacity from a glucose response.
6. **What accumulates over hours or days?** H and I. Highlight differences between withdrawal and deletion of a state.
7. **How are the values measured?** J. Link the sensor methods from every study comparison that uses sensor glucose.

This is a navigation proposal. The implemented page preserves the original chapter order. A future study view should label every comparison by evidence type and show the actual measured quantity beside the programmed expectation.

### Seven sections to inspect and one illustration

| Priority | Section | What needs attention | Evidence that would resolve it |
|---|---|---|---|
| 1 | K.3 | Required resting glucose delivery remains high with sustained insulin. | Use the measured insulin time course, clamp window, body mass and glucose target. Report production and disposal separately at rest before adding exercise. |
| 2 | I.5 | After 72 h without food, BHB is 0.40, mean glucose 9.67 and the liver proxy remains at 120 g. | Record integrated replenishment, withdrawals and clipping. Test mass balance and distinguish capacity from available glycogen. |
| 3 | I.6 | Complete state removal and residual insulin produce different trajectories. | Reconstruct the prior short-acting infusion and stop only new input. Compare first-hour change, subsequent slopes and uncertainty, without inferring acidosis. |
| 4 | I.2 | Both morning ketone values are about 0.24, below the old lower bound of 0.5. | Match observed diets and sampling times with insulin exposure. Keep a morning sample separate from a time-weighted mean. |
| 5 | I.4 | Overnight glucose spans 3.80–11.25 against the old 4–8 check. | Separate meal carryover, basal coverage and dawn in paired runs. Repeat under the same meal and night windows. |
| 6 | C.7 | At 75 g protein the last two late means differ by +0.0061 mmol/L and curves cross. Some model nadirs fall below 4. | At a 0.03125 min step the difference changes sign to about −0.00029. Retain the early response check and report late crossings and nadirs. Avoid fitting to the ordering of nearly equal means. |
| 7 | C.5 | A five-minute sampling grid cannot resolve a three-minute tolerance. | The separate one-minute readout gives 45.5 versus 44.5 min for white flour and mixed food, compared with 47.5 versus 42.5 from five-minute samples. Retain the original tolerance and report the resolution. Independent food-specific measurements would be needed to impose a universal order. |
| Descriptive | G.5 | The modeled pool first returns to 65 g after 0.9 h with meals and 1.3 h without. It can fall again. | Define a sustained recovery endpoint in advance, follow the full trace and show the effect of the chosen duration. The game's separate cooldown cannot establish physiology. |

**Next experiments across sections.** Prioritize the early reference breakfast and sustained insulin exposure, then the protein-only sign and late combined meal. Run the same inputs at finer steps before considering a material discrepancy. Reserve an unused matched dataset before making changes and evaluate it only after locking the model and analysis plan. Report dose delivery, glucose compartment, start and stop times, treated lows and missing samples for every comparison. The steering decision is still open. No new parameter values are proposed here.

## Implementation and verification record

1. **Decision and scope, 18 December.** The owner authorized correction of clear test, documentation and factual errors, requested the evidence check and separately approved the exercise transition. No approval was assumed for changing physiological parameters, redefining clinical thresholds, reordering the entire page or deploying. The reviewers' recommendations to keep mismatches visible were adopted. The minute-based C.5 comparison preserves its three-minute tolerance. The unresolved C.7 ordering remains a warning in addition to the new early response check.
2. **Shared implementation.** [Page](../../tests/model-validation.html), lines 575–607 (timing), 1106 (section identity), 1219 (schedule), 1464–1496 (initial glucose and controls), 5538 (ketone means) and 6711 (queue). [Browser checks](../../tests/e2e/validation.spec.js), including lines 76, 125 and 144, and [smoke suite](../../tests/e2e/smoke.spec.js), around line 528. [Meal experiment](../../tests/meal-literature-release-check.cjs), lines 58 and 138–254. [Ketone pathway](../../tests/calibrate-ketone-pathway.js), lines 23, 58, 267 and 445, [diet scenarios](../../tests/calibrate-ketone-diet-fat.js), lines 17–131. The full section map and two file hashes are in [sections.json](artifacts/2026-12-18_dashboard/sections.json).
3. **Provenance.** Local `codex/scientific-review-2026-12-18` based on safety commit `b2780bd`, including working changes. Dashboard SHA-256 begins `a216f2fb2610`, engine `7cd27f92d030`. The specialist files record earlier line numbers and hash prefixes. Original papers and derived files remain in the private archives. The studies are identified above and by the passage records in the linked reports. Original pages were consulted for the main comparisons. The three ketone abstracts, other abstract-only evidence and indirect comparisons are explicitly identified. No full-text rights are implied.
4. **Validation.** Nine browser tests passed (five smoke and four dashboard tests). The full physiology command completed its 13 suites, including 197 simulation cases, 37 engine API cases, 26 exercise conservation checks, 18 review regressions, 12 interrupted-activity cases, 14 gastrointestinal checks and nine sensor alarm checks. Suites overlap. The activity literature suite reports 11 passes, three partial and three untestable conditions. The [earlier report](2026-12-18_model-evidence-review.md) explains the missing intensity, intermittent exercise and uptake decomposition.
5. **How to repeat.** Run the following in PowerShell at the repository root with the project's browser prerequisites installed. The summary option prevents the breakfast analysis from overwriting the historical October results. The ketone pathway default is a historical setup, so select the current check explicitly.

```powershell
tests\.bin\node.exe tests\run-physiology-regression.js
npm run test:browser
tests\.bin\node.exe tests\meal-literature-release-check.cjs b2780bd --summary-only
$env:KETONE_MODE = 'check'
tests\.bin\node.exe tests\calibrate-ketone-pathway.js
tests\.bin\node.exe tests\calibrate-ketone-diet-fat.js
```

## Status

1. **✅ FIKSET (2026-12-18), local.** Timing and controls, targeted false passes, status and navigation, ketone analysis tools and related documentation.
2. **⚠️ DELVIST.** All 51 sections reviewed. Seven sections still warn and G.5 is descriptive. Cross-study comparisons reveal additional limitations in sections that pass their software checks.
3. **❌ ÅBEN.** Independent matched validation, model choices and any recalibration. The safety branch on GitHub predates these edits. This review has not been committed, pushed or published.
4. **⚠️ DELVIST (2026-12-18).** The [follow-up](2026-12-18_insulin-meal-cardio-review.md) now includes bolus concentrations, glucose infusion, meal tracers and matched exercise controls. These research experiments are separate from the 51 dashboard sections.
