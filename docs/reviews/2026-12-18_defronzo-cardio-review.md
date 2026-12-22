# Insulin and cycling in the 1981 DeFronzo study

18 December 2026 · Research comparison of local development code based on `b2780bd`. **Recommendation only.** The experiment runs on separate engine instances. The game, its calibration and the public release are unchanged by this comparison.

**Finding.** The current simulator requires 9.94 mg of glucose per kg body weight per minute to maintain plasma glucose during cycling with high insulin. The corresponding study mean was 15.06. Matching the resting insulin arm first lowers the prediction to 8.97. A faster exercise effect partly closes the gap but overestimates glucose disappearance in three conditions tested in people with type 1 diabetes (T1D). The data do not establish an adenosine-specific deficit.

## 1. What can this study test?

[DeFronzo et al., JCI 1981, pp. 1469–1472](https://www.jci.org/articles/view/110399) studied six healthy men in all three principal protocols after an overnight fast. Four additional men provided supplementary leg measurements. The original methods, tables and figures were inspected in the published PDF. Table I gives the whole-body means. We keep its reported 30-minute values even when the average of rounded 15-minute means differs slightly.

1. **Insulin alone.** A primed intravenous infusion maintained high insulin for 120 minutes, with a plateau near 115 mU/L. Glucose was maintained near 82 mg/dL by adjusting a glucose infusion.
2. **Cycling alone.** The men cycled for 30 minutes at about 40% of estimated maximal oxygen uptake. Arterial glucose stayed near 77 mg/dL. The authors inferred the increase in glucose uptake from the increase in net glucose output from the splanchnic region, including the liver and gut. The 1.43 in Table I is an increment above basal output of 1.91.
3. **Insulin and cycling.** The insulin infusion rate was deliberately lower. Mean plateau insulin was about 76 mU/L before cycling and 77 mU/L during cycling and recovery. Cycling occupied minutes 60–90 of the 120-minute infusion. Insulin continued after exercise.

The study treated the glucose infusion rate as whole-body uptake in the insulin arms because net splanchnic production was largely suppressed. In the simulator we calculate the external glucose required to keep plasma glucose constant. By mass balance, this equals modelled consumption plus the change in the peripheral glucose compartment and urinary loss, less endogenous production and gut input. It can change even if cellular consumption stays constant.

## 2. Results under the study conditions

All entries in the next two tables are mg/kg body weight/min. In the insulin arms these are period means of glucose infusion or its simulated equivalent. There are no participant-level predictions.

| Minutes | Phase | Study, insulin alone | Model, insulin alone | Study, combined protocol | Model, combined protocol |
|---|---|---:|---:|---:|---:|
| 40–60 | Before cycling | 7.74 | 8.12 | 8.30 | 6.74 |
| 60–75 | First half | 8.58 | 9.42 | 13.32 | 8.84 |
| 75–90 | Second half | 8.87 | 10.37 | 16.81 | 11.03 |
| **60–90** | **All cycling** | **8.73** | **9.90** | **15.06** | **9.94** |
| 90–105 | Early recovery | 8.97 | 11.23 | 12.65 | 11.06 |
| 105–120 | Late recovery | 9.01 | 12.00 | 10.56 | 11.38 |

**The resting trajectory also matters.** Uptake in the resting study arm changed little after minute 60. The model still accumulated insulin action. In the combined protocol the authors observed a fall from the second half of cycling into recovery. The simulation instead continued rising over these windows. The fairly similar 30-minute recovery means of 11.60 and 11.22 consequently conceal a different time course.

| Cycling period, minutes 60–90 | Insulin alone | Cycling increment¹ | Combined | Combined minus the preceding two |
|---|---:|---:|---:|---:|
| Study, Table I | 8.73 | 1.43 | 15.06 | +4.90 |
| Model, different insulin levels as in study | 9.90 | 1.46 | 9.94 | −1.42 |
| Model, adjusted only to match resting arm | 8.73 | 1.46 | 8.97 | −1.22 |
| Model control, 77 mU/L in both high-insulin arms, same glucose throughout | 8.08 | 1.55 | 9.98 | +0.35 |

¹ In the model this is the extra glucose required during cycling at basal insulin relative to resting at the same insulin and glucose. The study inferred this increment from splanchnic output. The similar numbers arise through different processes. At medium intensity the model's extra endogenous production is zero. Its consumption increases by 1.41 and net peripheral accumulation accounts for the remaining 0.05. Substituting the human 1.43 in the model calculation gives −1.39. The large gap in the combined arm does not depend on the choice of proxy.

1. The excess of **4.90** is calculated from rounded group means. Insulin differed by about one third between the two high-insulin arms. This contrast cannot estimate a receptor-specific interaction at equal insulin. No confidence interval was inferred by treating repeated measurements as independent.
2. Subtracting the pre-existing gap between arms at minutes 40–60 gives an exploratory excess of +4.34 in the study and −0.04 in the model. This adjustment assumes the previous difference would have persisted. The actual resting trajectories make that assumption uncertain.
3. In the matched model control, cycling increases the required glucose by 1.90 at high insulin and 1.55 at basal insulin. The difference is +0.35. It averages +0.12 in the first half, +0.58 in the second and +1.27 during recovery. At 115 mU/L in both high arms the cycling difference is +0.24. At 77 mU/L it spans +0.18 to +0.58 across the three game intensities. The corresponding 77 mU/L contrast for model consumption alone is +0.41 at medium intensity. These are model diagnostics. The human study has no matched arm to judge their exact magnitude.

## 3. What moved the predictions?

The [exercise calculation](../../js/physiology-engine.js#L2701) already changes muscle insulin sensitivity. In [the core model](../../js/hovorka.js#L542) the exercise signal lowers the insulin concentration needed for a given response. The targets for transport and disposal then pass through separate delays at [lines 767–774](../../js/hovorka.js#L767). There is also a [direct contraction flux](../../js/hovorka.js#L675) proportional to work and plasma glucose. Adding a further effect can count the same physiology twice.

We used two additional checks. Both have different outcomes and units from the 1981 comparison.

1. **Small insulin difference.** In two separate pairs of simulations, hold glucose at 9 mmol/L for 120 minutes, with plasma insulin fixed at 8 or 10 mU/L. Release glucose for 30 minutes at rest or during medium cardio while keeping insulin fixed. Each exercise run has an identical resting twin up to the start of activity. The two insulin concentrations have different underlying histories. The table shows the extra fall from the higher insulin concentration during exercise minus the extra fall at rest. Positive means a larger effect during exercise. The [earlier report](2026-12-18_insulin-meal-cardio-review.md#cardio) used signed glucose change, which has the opposite sign. These are imposed concentrations in a software test, unrelated to choosing an injection.
2. **T1D transfer.** [Romeres et al., 2020, Methods and Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC7440891/?report=classic) measured glucose disappearance using a tracer in six participants with T1D cycling at 65% of maximal oxygen uptake for 60 minutes after a two-hour insulin run-in. The columns give late minus pre-exercise rates in µmol/kg fat-free mass/min for nominal insulin and glucose pairs of (20, 5.5), (60, 5.5), (20, 10) in mU/L and mmol/L. The model uses consumption as the proxy and excludes net compartment filling and kidney losses. The [prior analysis](2026-12-18_insulin-meal-cardio-review.md#which-flow-differs) covers sample timing, resting drift and approximate concentrations. These data have already informed the review, so this is a check for conflicts with a different protocol.

| Isolated scenario | Combined 1981 condition, mg/kg/min | Extra fall beyond rest, mmol/L | T1D change, 20 and 5.5 | T1D change, 60 and 5.5 | T1D change, 20 and 10 |
|---|---:|---:|---:|---:|---:|
| Observations in the respective studies | 15.06 | Unmeasured | 40.2 | 70.4* | 42.3 |
| Current | 9.94 | −0.090 | 37.3 | 66.9 | 67.8 |
| Exercise sensitivity shift removed | 9.47 | −0.129 | 22.4 | 38.1 | 40.8 |
| Twice the existing sensitivity increase | 10.21 | −0.056 | 49.7 | 79.2 | 90.4 |
| Near-maximal muscle targets during work, existing delays | 11.27 | −0.251 | 109.5 | 104.5 | 199.0 |
| Exercise increment follows its target with a 5-minute time constant | 13.11 | +0.094 | 66.7 | 117.4 | 121.3 |
| Exercise increment follows within one time step | 14.03 | +0.124 | 70.4 | 121.0 | 127.9 |
| Extra contraction term, coefficient 1 | 10.83 | −0.065 | 40.9 | 77.7 | 74.4 |
| Coefficient fitted to 15.06 | 15.06 | +0.044 | 58.2 | 128.8 | 105.8 |
| Coefficient fitted to excess of 4.90 | 16.88 | +0.084 | 65.6 | 150.8 | 119.3 |

\* The printed interval in the high-insulin arm excludes its own estimate. Treat this value as descriptive. The two other conditions also argue against both fitted alternatives. Neither study estimates a clinical target for the small insulin comparison.

**Timing.** The current extra fall with higher insulin is 0.316 mmol/L during cardio and 0.407 at rest. In the 5-minute experiment those values become 0.500 and 0.407. We kept the normal response to resting insulin and changed only the delay from the exercise-induced increment in each muscle target to its action. The 5-minute time constant is a sensitivity test. The one-step run is an extreme limit. With the 5-minute change, consumption rises from 8.82 to 10.30 mg/kg/min and net peripheral accumulation from 1.12 to 2.82. The latter accounts for 53% of the increase in glucose requirement. The simulated 30-minute recovery mean rises to 13.90 against the study's 11.60. A better combined mean alone is insufficient.

**Extra transport.** For a deliberately simple diagnostic we multiplied the direct contraction flux by `1 + c × I^1.5 / (55^1.5 + I^1.5)`, where I is plasma insulin in mU/L. The exponent and midpoint come from the existing muscle equation. This adds an insulin-dependent component while work is present and during its short decay. It models neither receptor binding nor adenosine concentration. Matching the combined arm alone requires c = 5.73, while matching the raw excess requires c = 7.76. The first fit gives an excess of only 3.25. The second overshoots the combined arm. Both predict excessive disappearance in every T1D condition.

## 4. Could adenosine account for an extra effect?

**It is a plausible contributor. The size of an additional insulin-dependent effect in T1D remains unknown.** Three kinds of evidence need to be kept separate.

1. **Delivery and extraction in humans.** In Table II of [DeFronzo et al.](https://www.jci.org/articles/view/110399), the four additional subjects had leg blood flow of 0.41 L/min during minutes 30–60 of the insulin infusion and 3.23 L/min with cycling during minutes 60–90. Leg glucose uptake rose from 106 to 604 mg/min while fractional extraction fell from 33% to 21%. A greater flow can deliver more glucose even when the fraction taken out of each litre falls. This associates delivery with uptake without identifying the causal contribution of perfusion, a particular receptor or GLUT4 trafficking. The exercise-only leg column used six different participants. Leg rates cannot be substituted for rates per kg of whole body weight.
2. **Intervention in rat muscle.** [Vergauwen et al., 1994](https://www.jci.org/articles/view/117104) found that antagonising adenosine receptors reduced glucose uptake during simultaneous insulin exposure and electrically induced contractions in perfused rat hindlimbs. Their results implicate A1 receptors under those conditions. [Han et al., 1998, indexed abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:9792534%20AND%20SRC:MED&resultType=core&format=xml) also reported reduced transport with insulin alone and contractions alone after removal or antagonism of adenosine. The selectivity of the effect varied between preparations. Neither establishes a separate pool of GLUT4 recruited only by both stimuli.
3. **Interventions during human exercise.** In [Raguso et al., 1996, indexed abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:8781304%20AND%20SRC:MED&resultType=core&format=xml), seven trained cyclists exercised for 30 minutes at approximately 75% of maximal oxygen uptake. Uptake was lower with theophylline than in the control trial, with higher plasma glucose and more estimated muscle glycogen breakdown. In [Heinonen et al., 2012, indexed abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:22129615%20AND%20SRC:MED&resultType=core&format=xml), receptor inhibition with aminophylline during low-intensity knee extension produced no detectable change in substrate use. Workload, exercise type, route and study measurements differed. Neither result shows how much extra glucose a small increase in insulin causes during cycling versus rest in T1D. A null result in the second study cannot exclude an effect under different conditions.

**Next test.** First compare resting kinetics, then fit the early and late exercise response separately against time-resolved blood flow, extraction and tracer data. Keep a direct contraction response at low insulin and avoid attributing temporary movement of glucose between compartments to consumption. Compare an early redistribution of the existing response with a new transport term, preserving the held-out late and recovery measurements as checks. An adenosine-specific term would require evidence that a receptor intervention changes the exercise response differently across insulin levels, with glucose, workload and time matched. Neither the 1981 study nor the present software probes identify that contrast.

## 5. Reproduction, records and decision

1. **Baseline.** Local [physiology engine](../../js/physiology-engine.js) and [Hovorka core](../../js/hovorka.js) on `codex/scientific-review-2026-12-18`. Their SHA-256 values are recorded in the [numerical extract](artifacts/2026-12-18_insulin-meal/defronzo.json). Run `tests/.bin/node.exe tests/research/2026-12-18-defronzo-exercise.cjs --compact` from the project root. Omit `--compact` to include all windows and controls. The [research script](../../tests/research/2026-12-18-defronzo-exercise.cjs) does not modify production files. It checks numerical identities and preserves discrepancies with studies. Agreement with human data is not a pass criterion.
2. **Assumptions.** A deterministic 70 kg virtual adult, model sensitivity setting 3, carbohydrate ratio 10, midday start, no intake, dawn or random variation. The glucose target was 82 mg/dL in the insulin arms, assumed also for the combined arm since an exact separate mean was unavailable, and 77 mg/dL in the cycling-only arm. The engine starts with its own fasting insulin (8.57 and 8.74 mU/L). After 60 minutes of preparation we imposed the reported plateau concentrations directly and reset plasma glucose before each 0.125-minute step. This bypasses absorption and does not recreate the priming infusion. The peripheral compartment evolves freely. Medium cardio is a proxy. The game has no validated conversion from percentage of maximal oxygen uptake to these categories.
3. **Sensitivity checks.** The combined mean ranged from 9.08 to 10.65 over low, medium and high activity. Imposing reported fasting insulin, a 10-minute rise into the plateau and an interpolated insulin profile for cycling alone gave 9.83. Varying the insulin-arm glucose target from 77 to 87 mg/dL gave 9.43 to 10.44. Raising the model sensitivity setting to 5 pushed the combined mean to 16.32 but resting demand to 17.61. Fitting only resting demand by interval halving gave a setting of 2.6683. None of these values is a calibration recommendation.
4. **Verification.** Each run checks matching states before exercise, the insulin clamp, timing and glucose balance including changes in the peripheral compartment. Halving the time step changed each of seven reference outputs by less than 0.002 mg/kg/min. Removing the sensitivity shift eliminated the interaction at equal insulin and glucose. The saved extract was reproduced in a second run with 30 main settings and nine variants checked against T1D data. The numerical comparisons are deterministic sensitivity analyses. Their range describes selected assumptions, not population uncertainty.
5. **Source access.** Private originals and reading copies are retained outside the public results. The hashes below identify the copies used under `docs/references/`. For the DeFronzo analysis and adenosine sources, details of the passages reviewed and limitations are in the sibling knowledge base under `private-literature/verified-claims/<SHA-256>/` and the dated intake manifests. The two JCI papers were inspected in the original PDFs. For Romeres we used the full HTML methods and tables. The last three items have indexed abstract records only in the archive. They cannot establish receptor kinetics or a coefficient for this model.

| Private source | SHA-256 |
|---|---|
| DeFronzo_1981_InsulinExerciseGlucoseUptake.pdf | `35de7a4680a900fe6f5818350672aee191e2bc95d059edfc4e231fa204b051c3` |
| Vergauwen_1994_InsulinContractionAdenosine.pdf | `d3eb89c32870f75ad0c6ad6fc35247dcab4cee57664add7af0bfbb8504625c48` |
| Romeres_2020_ExerciseGlucoseTurnoverT1D.html | `5db5bc5cb37f0242c4ef8c91031f46dea2aee05b9cd86196cb83e0224571b3ab` |
| Han_1998_AdenosineMuscleTransport_Abstract.xml | `f91b0ea2913ca76e7617e4160906ae7f7a27e82560f6c58860303fb8d5b5910a` |
| Raguso_1996_TheophyllineExerciseGlucose_Abstract.xml | `23e6be5593e8adf929dd272d6626fc84bab3ad051fbb26341e5aa5b2f8804166` |
| Heinonen_2012_AdenosineExerciseGlucose_Abstract.xml | `1d0402254f7ee08107fb9b07ac0bac4a7515869632fea797cdcca86cb8110892` |

### Decision log, 18 December 2026

1. **✅ FIKSET (2026-12-18), local research coverage.** The requested 1981 comparison and matched controls are reproducible. The [GLUT4 source review](2026-12-18_codex_science-corrections.md#does-concurrent-exercise-and-insulin-stimulation-mobilise-a-third-glut4-pool) remains the reference for membrane experiments. The earlier cardio report remains the reference for scenarios involving food and insulin depots.
2. **⚠️ DELVIST, physiology.** Treat the 1981 experiment as a challenge to the time course. The tested variants improve individual endpoints while worsening others. The evidence supports further work on delivery and timing. It does not justify adding a fixed receptor effect or raising general insulin sensitivity.
3. **❌ ÅBEN, implementation.** Revisit when matched human data can separate flow, extraction, endogenous glucose production and peripheral disappearance over time, or when the underlying timing model changes. Require acceptable resting, active and recovery trajectories across several insulin and glucose levels before reconsidering a parameter. This recommendation has no user approval for a model change. No commit, push or release was made for this comparison.
4. **⚠️ DELVIST, 18 December 2026.** The [joint exercise and GLUT4 review](2026-12-18_cardio-insulin-glut4.md) places this protocol alongside T1D studies and names the evidence needed for project items 51–53. Its synthesis preserves the original measurements and the open implementation decision.
