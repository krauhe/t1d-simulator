# T1D Simulator — model behaviour, evidence and teaching claims

Reviewed 18 December 2026. **Local review and corrections. No release.** This report covers the development version with the beginner experiments and AI playtest. [Source appraisal by physiology chapter](2026-12-18_codex_science-corrections.md), [exercise, sleep and stress](2026-12-18_exercise-sleep-science.md), [activity replay fixes](2026-12-18_activity-restore-fix.md) and [engine, sensor and meal checks](2026-12-18_engine-sampling-fix.md) give the supporting detail.

## 1. Scope and principal result

The user authorised parallel review and direct correction of clear defects and factual errors. The pre-edit checkpoint is `b2780bd`, based on the open work at `cecb07f`. The public game remained on `d2e3316` (0.9.130-beta). No deployment, integration into main, model fitting or change in intended purpose was requested. The physiology sources in the checkpoint were identical to the public branch before the review. The later changes are local.

The strongest result is a reproducible separation between software defects and parameter uncertainty. Initialisation, profile mismatch, activity replay, a keyboard restriction and sensor timing could be checked against internal invariants. The large disagreement in sustained insulin action needs a matched physiological experiment. Replacing a coefficient to fit a single published group mean would alter unrelated meal and exercise scenarios.

This is a critical, targeted review. It draws on the [October model review](2026-10-04_codex_model-science-test-review.md), its [repair report](2026-10-04_model-review-fixes.md), the [gastric and intestinal implementation](2026-10-25_gastric-intestinal-fix.md), the [alarm decision](2026-10-25_cgm-low-alarm-fix.md) and the [AI beginner playtest](2026-12-14_codex_ai-beginner-playtest.md). Source identity, direct reading of a passage, agreement with code and numerical reproduction are separate levels of support. No new patient data or human learning outcomes were collected.

## 2. Three comparisons that change interpretation

### S01. Sustained insulin action — ⚠️ DELVIST

The [clamp diagnostic](../../tests/insulin-clamp-validation.js) calculates glucose infusion rate (GIR) required to hold model glucose fixed at a selected insulin concentration. Shetty et al. studied nine adults with T1D. Mean resting GIR before exercise was 4.4 ± 0.4 mg/kg/min (standard error), with different insulin levels between sessions. A standard error describes uncertainty in a group mean. It is not a range of acceptable individual responses.

| Plasma insulin held constant (mU/L) | Steady model GIR (mg/kg/min) |
|---:|---:|
| 50 | 11.90 |
| 60 | 14.50 |
| 92 | 20.85 |

In a second calculation, hold glucose at 5.5 mmol/L in the 76 kg core with sensitivity index 3, set plasma insulin each step to the published session mean divided by 6, replace the lost Q1 glucose after each step and average minutes 90–120. Session concentrations 343, 299, 278 and 269 pmol/L gave 8.70, 7.72, 7.22 and 7.00 mg/kg/min with a 1 min step. The corresponding study means were 5.4, 4.4, 4.3 and 3.5. Reducing the step to 0.1 min changed estimates by less than 0.004. This sensitivity check does not recreate the priming infusion, participants' individual sensitivity or all clamp adjustments. The direction of disagreement persists. The programme's reference subject is fictional.

At fixed Q1 and neutral exercise, steady disposal equals x2 × Q2. Since Q2 itself depends on both x1 and x2, the selected 55 mU/L half-response for the two action coefficients does not imply 50% disposal. The implemented k12 and x2 ceiling yield approximately 33.5% of the limiting x2 × Q2 flux at that concentration. The [implementation text](../MODEL-IMPLEMENTATION.md#insulin) now separates these quantities. A fit would need paired infusion and glucose trajectories, insulin concentrations and uncertainty, then independent checks of hepatic production, peripheral disposal, small boluses and mixed meals. **No retuning was made.**

**⚠️ DELVIST (2026-12-18).** A [replay with observed insulin concentrations](2026-12-18_insulin-meal-cardio-review.md#insulin) reduced the apparent gap from the nominal clamp test. Across four conditions the model still required 7.66 versus 4.4 mg/kg/min. Two ways to match this mean had different effects on meals and exercise. No new calibration was adopted.

### S02. Withdrawal of delivery and initial state — ⚠️ DELVIST

The [paired experiment](../../tests/scientific-audit.test.cjs) starts each arm at 5.5 mmol/L with identical insulin equilibrium, seed 42, weight 70 kg, no dawn variation, variable absorption, sensor noise, stress response, fatty-acid resistance or glucotoxicity. The interrupted arm stops future depot input. The ablation arm additionally removes the insulin compartments, shadow states and delayed actions. Initial BHB (β-hydroxybutyrate) is 0.1 mmol/L. No plasma glucose clamp is imposed.

| Time | Control BG / BHB | Interrupted BG / BHB | Ablated BG / BHB |
|---|---:|---:|---:|
| 1 h | 5.498 / 0.076 | 5.587 / 0.081 | 9.496 / 0.217 |
| 4 h | 5.494 / 0.114 | 9.635 / 0.755 | 14.144 / 1.283 |
| 8 h | 5.490 / 0.177 | 15.624 / 2.261 | 17.237 / 2.747 |
| 12 h | 5.487 / 0.205 | 18.195 / 3.575 | 18.662 / 3.973 |

All values in mmol/L. Halving the time step moves four-hour interrupted BHB from 0.755 to 0.750. These figures are internal sensitivity results. The game's basal formulation differs from continuous infusion of rapid-acting insulin. [Klonoff et al. (2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11531023/), Results and Table 3, describe relatively flat first-hour group profiles after suspension. Their later threshold times are extrapolations. We retained the reported study-level hourly range in the physiology chapter because the displayed mean minute and hourly BHB rates do not convert exactly.

The programmed score uses both insulin suppression and a smooth transition. At 4 mmol/L BHB and 5 mU/L plasma insulin it increases by 0.175 arbitrary units/min. A closed gate permits recovery even if BHB remains elevated. The old description inferred pH from the score. The 2024 adult consensus (Umpierrez et al., original XML, diagnostic criteria) requires acid–base evidence. The engine has no pH or bicarbonate state. Clinical DKA timing remains outside the evidence.

### S03. Meal composition and learning — ✅ FIKSET (2026-12-18, text and check)

In the glucose curves for two presets, the maximum slope for pasta was 9.41 and for pizza 9.57 mmol/L/h. The old check expected pasta to be steeper and attributed any difference to fat. The recipes differ simultaneously in carbohydrate, protein, fat, portion weight and eating duration. The updated check retains both curves, compares each peak with actual control and tests cumulative carbohydrate appearance at 60 minutes in two versions of the same pasta recipe. See the [decision record](2026-12-18_engine-sampling-fix.md).

**⚠️ DELVIST (2026-12-18).** The [51-section audit](2026-12-18_dashboard-review.md) now reports paired food controls, separate early and late protein intervals, and the 16 breakfast comparisons. The controlled directions hold while response size and timing still disagree. The associated [chart](artifacts/2026-12-18_dashboard/breakfast.html) separates the trial window from the longer model-only follow-up.

The new [Johnson et al. (2026) study](https://pmc-oa-opendata.s3.amazonaws.com/PMC13467609.1/PMC13467609.1.pdf), pp. 6–7, illustrates why follow-up matters. A protein-containing addition with variable fat lowered mean three-hour sensor glucose in the studied breakfast comparison. The protocol stops before much of the late interval examined by Smart et al. This evidence does not justify a universal protein conversion or an additional dose rule. A separate [Luo et al. study](https://pmc-oa-opendata.s3.amazonaws.com/PMC13243954.1/PMC13243954.1.pdf), pp. 6422–6424, relates breath-test gastric emptying to oral glucose responses. A gastric half-emptying time, carbohydrate appearance in plasma, peak sensor glucose and insulin requirement are distinct endpoints.

## 3. Adequacy of the implementation chapters

The numbering follows [MODEL-IMPLEMENTATION](../MODEL-IMPLEMENTATION.md). Coverage here means comparison with the relevant code or study design. It does not imply review of every reference or diagram. The companion physiology review assesses all 30 science chapters separately.

| Section | Current support and local changes | Gap or next discriminating test |
|---|---|---|
| 1. Overview | Separates intended educational use from clinical prediction. The engine owns physiology and the simulator owns the game. | Maintain an explicit path from each teaching claim to a reproducible intervention. |
| 2. Core | Hovorka 2004 pp. 907–909 compared with the state equations. The original controller paper cannot validate later extensions. | Report core and extension performance separately under the same protocol. |
| 3. Glucose | Distribution and renal loss are explicit. Low-glucose rescue and lower bounds constrain extreme trajectories. | Test endogenous production, disposal and urinary loss separately, including floor activation. |
| 4. Insulin | Corrected the half-response interpretation. Depot input, plasma and action have different peak times. | S01 and inter-profile bolus effects remain open. |
| 5. Food | Distinct stomach and intestinal pools. Updated the actual pizza portion, mixed-meal design and short versus late response. | Match gastric output, tracer appearance and glucose trajectories before interpreting causal fractions. |
| 6. Activity | Corrected total disposal versus contraction and distinguished a healthy oral challenge from basal sensitivity. | S04 now preserves residual drive. Direct human evidence for the exact transition remains limited. |
| 7. Stress and rescue | Multipliers and exogenous rescue are distinct. Glycogen is partly accounted. | The current proxy does not establish a finite mass balance in prolonged fasting or repeated rescue. |
| 8. Dawn | Corrected the inverse-index interpretation and the sleep sampling boundary. | Separate time-of-day sensitivity and hepatic drive from absent basal coverage. |
| 9. Sleep | Corrected evidence timing and repeated counting on replay. | The sleep module does not scale every exercise-related interval. Scope needs a decision. |
| 10. HAAF | Corrected exponential attenuation, recovery at exactly 4.0, residual burden and magnitude after two periods. | Subjective awareness and counterregulatory hormones are different outcomes. |
| 11. Ketones | Corrected the closed-gate recovery rule, score and acid–base distinction. S02 adds a residual-insulin comparison. | A matched pump formulation, starting states and blood acid–base endpoints would be needed. |
| 12. CGM | Distinguished filtered state from displayed readings. Tested alarm episodes and fractional sampling. | Compare timestamped paired samples under stable, rising and falling glucose. |
| 13. Variability | Removed unsupported product rankings and a universal mechanism for sensor lag. | Separate biological variation, measurement error, compression and missingness. |
| 14. Weight and energy | A bookkeeping approximation tracks intake and estimated expenditure. | No independent longitudinal mass or energy validation. Do not equate calorie accounting with glucose flux. |
| 15. Scoring | Game thresholds and time-in-range metrics serve different purposes. | Audit rewards against counterexamples such as delayed correction and repeated rescue. |
| 16. Limitations | Fixed characters and nonclinical scope are explicit. | Keep S01, S02 and the glycogen limitation visible when reporting successful tests. |
| 17. References | Chapter-specific source and endpoint corrections are recorded separately. | Article identity is much broader than full-text appraisal. Verify remaining quantitative claims before reuse. |
| 18. Software | A dependency inventory supports reproducibility. | The developmental browser tests stub sound. Playback, external library availability and licences were not comprehensively re-audited here. |

## 4. Author decisions and open questions

1. **S04 — ✅ FIKSET (2026-12-18, local).** At a switch from vigorous resistance exercise to light mixed activity, the previous rule applied the new ceiling to the full residual drive. The user approved preserving the decaying response and limiting new buildup only. See the [decision record](2026-12-18_exercise-transition-fix.md) for the comparison at three step sizes and the limits of the evidence.
2. **S05 — ❌ ÅBEN.** With full wakefulness and exercise, should zero sleep-disruption strength also suppress exercise-related sleep loss? The answer affects the editor's deterministic replay. The pending stress cap and low-glucose activity cost also require explicit semantics. See [the options and measurements](2026-12-18_exercise-sleep-science.md).
3. **S06 — ⚠️ DELVIST.** At 300 min a simulated unit changed BG relative to zero dose by 4.511, 2.408 and 1.227 mmol/L across profiles (40 kg, index 4), (70 kg, index 3) and (100 kg, index 2). The values at half the step were 4.509, 2.406 and 1.226. Weight and sensitivity vary together here. An isolated change in the carbohydrate ratio at fixed weight, sensitivity, food and dose did not change the core trajectory. An index is not a guaranteed effect. Keep the existing profiles pending matched response data.
4. **S07 — ⚠️ DELVIST.** The beginner experiments and AI playthroughs demonstrate reproducible software paths. They cannot establish learning by children or adults. The next educational comparison would test a new meal, an unfamiliar morning rise and delayed recall without hints. The related evidence map records a pilot with no significant numeracy gain despite repeated play.

## 5. Status and evidence boundary

Local results on 18 December include the complete physiology regression command, 197 simulation cases, 37 engine API cases, 18 earlier review checks, 14 gastrointestinal checks, 12 replay/reset cases, nine sensor checks, five browser smoke tests plus four tests of the validation page and bilingual key parity. Suites overlap. The model dashboard includes descriptive sections and scientific warnings. A successful command is evidence about its assertions only.

The [activity validation](../../tests/activity-validation.js) returned 11 passes, three partial comparisons and three conditions that could not be tested. The partial results concern the limited population behind the T1DEXI comparison, mapping exercise intensities to published conditions, and the high resting glucose requirement in S01. There is no separate 65% peak oxygen uptake setting, the continuous mixed activity cannot reconstruct six work and recovery intervals, and the reported uptake components have no directly matched experimental denominator. The command completed because no software assertion failed. These unresolved scientific comparisons remain open.

S03 and S04 are corrected locally. S01, S02, S06 and S07 remain partial. S05 requires a decision. The new implementation tests are [documented separately](2026-12-18_engine-sampling-fix.md). The source record identifies Hovorka (2004), Shetty (2021), Smart (2013), Paterson (2016), Umpierrez (2024), Klonoff (2024), Luo (2026) and Johnson (2026) by author, study design or persistent identifier in the linked chapters and reports. The article archive is private. No publication or clinical validation follows from this report.

**S01 follow-up, 2026-12-18.** The [new experiments](2026-12-18_insulin-meal-cardio-review.md) address delivery, peripheral uptake and production jointly. Further data are needed to select and validate a correction.

**Follow-up status.** The dashboard and ketone test tools were corrected locally. [The later review](2026-12-18_dashboard-review.md#ketones) distinguishes expected behavior in the software from comparisons with human measurements. It does not change the S01–S07 decisions.
