# How much does insulin amplify the glucose fall during cardio?

18 December 2026 · Research follow-up to [the model review](2026-12-18_model-evidence-review.md) and [the dashboard audit](2026-12-18_dashboard-review.md). Local development version. No change to game physiology, treatment guidance or release.

[Explore the four trajectories in Danish](artifacts/2026-12-18_insulin-meal/cardio.html) · [Results and scenario definitions](artifacts/2026-12-18_insulin-meal/comparison.json) · [Insulin](#insulin) · [Breakfast](#breakfast) · [Recommendations](#recommendations)

**Source access, 18 December 2026.** The seven linked PDF files, including both supplements, matched the inspected local copies byte for byte. PubMed Central showed a browser verification page on the repeat check for the four HTML links to Riddell, Petersen, Nguyen and Romeres. The original article identities and quoted results were checked in the local full texts. Availability of these four public links may vary.

## Main findings

1. **Cardio.** The simulated fall can be large while its dependence on a small increase in insulin is weak. Across 54 scenarios starting alike at injection, the higher-insulin arm fell further during exercise in 39. In only 18 was that extra fall larger than the corresponding change at rest. Matching sensor glucose and trend by changing prior food gave a different answer. In a separate experiment the direct contraction term accounted for about 93% of the additional glucose required to keep plasma glucose constant during moderate cardio at the lower of two insulin concentrations. This percentage describes the model under specific conditions.
2. **Mechanism.** The current medium setting provides no direct exercise stimulus to endogenous glucose production (EGP). Several human experiments show increased EGP. Evidence about its dependence on insulin is mixed. A simple increase in the muscle sensitivity response made several other comparisons worse. The relative contributions of contraction, insulin and compensatory production deserve joint testing.
3. **Insulin.** A nearly correct 12-hour aggregate at one dose conceals excess early insulin exposure. A delay in absorption improves the insulin curve but moves the earliest glucose response too far in the opposite direction. A change fitted to sustained insulin at rest can weaken exercise responses.
4. **Meals.** Incorporating measured composition, delaying insulin and accelerating gut delivery reduced mean absolute error in one breakfast comparison from 1.92 to 0.86 mmol/L. The early response to insulin, separate glucose tracer results and the prolonged rise after a high-fat, high-protein meal argue against adopting that combination.

The motivating observation was a larger fall with a little extra insulin during cardio. These are comparisons of published group data with deterministic virtual profiles. No personal insulin records were used. None of the numerical experiments estimates a safe dose or predicts an individual's response.

## Cardio

### Three different questions

A lower nadir, a greater fall during exercise and an extra effect beyond rest can differ even within one session. At each insulin condition we copied the complete pre-exercise state, including depots and tissue glucose, into an exercise arm and an equally long resting arm. Each change is end minus start in its own arm.

**Interaction = (change with more insulin during exercise − change with less during exercise) − (change with more insulin at rest − change with less at rest).** A negative result means additional lowering during exercise beyond that seen at rest over the same period. It says nothing about risk at a particular final glucose. A positive value can coexist with a lower final glucose and a larger fall during exercise.

1. **Same history before injection.** No meal. Reference model, 70 kg, sensitivity factor 3, basal delivery active. The only difference introduced before activity is a small simulated pulse (0 versus 0.5 U). Three starting concentrations at injection (7, 9 and 11.7 mmol/L), six intervals to start, three game intensities, 30 minutes of exercise plus 20 minutes of observation. Noise, dawn variation, insulin variation and sensor faults were disabled. Start concentrations can diverge after injection. Each insulin condition has its own resting copy.
2. **Similar sensor level and trend at start.** Use the [September protocol](2026-09-06_codex_pemberton-exercise-test.md), 23 minutes of activity plus 20 minutes. Compare no bolus with an estimated 0.01 U/kg remaining under the study's four-hour linear convention. Vary prior carbohydrate and initial conditions to bring the two sensor traces within 0.006 mmol/L of the same target with a slope below 0.0004 mmol/L/min in absolute value over 15 minutes. A different food history can affect the outcome.
3. **Controlled concentrations.** No meal or rapid pulse. Fix plasma glucose for 120 minutes and keep insulin at a specified concentration throughout. Either release glucose at the start of 30 minutes of exercise or hold it fixed throughout. This removes accelerated absorption as an explanation. Tissue glucose and insulin action can still depend on the preparation.

### Same history before injection

A representative case uses 9 mmol/L **at injection**, medium cardio and plasma glucose. The three right columns are changes with the extra pulse minus changes without it, in mmol/L. The interactive display uses the same minute-by-minute runs.

| Minutes between pulse and cardio | Glucose at cardio start with pulse | During cardio | At rest | Interaction at 30 min |
|---:|---:|---:|---:|---:|
| 15 | 9.00 | −0.216 | −0.146 | −0.070 |
| 30 | 8.96 | −0.291 | −0.250 | −0.041 |
| 60 | 8.72 | −0.281 | −0.352 | +0.071 |
| 90 | 8.38 | −0.130 | −0.327 | +0.197 |
| 120 | 8.06 | +0.051 | −0.248 | +0.299 |
| 180 | 7.66 | +0.322 | −0.091 | +0.413 |

All 18 combinations at 15 or 30 minutes gave negative interactions. All 36 later combinations gave positive interactions. These signs describe the tested grid. The crossing time is unknown. The underlying plasma trajectories start from different states. Subtracting the starting value removes a vertical offset and still allows glucose itself to affect uptake.

### Matching at the start of activity

At the three sensor targets (10.7, 11.7 and 13.1 mmol/L), three intensities and four ages of the earlier bolus, 33 of 36 pairs met the matching requirement. The combination of 180 minutes and 13.1 mmol/L failed at each intensity within the predefined search bounds. The additional drop beyond rest was larger with insulin in all 33 at stop and in 29 at minute 43. The added earlier food is a real confounder. At the middle target with an earlier bolus 120 minutes before activity, about 15.41 g of carbohydrate was needed in that arm. Its study-defined remaining insulin was 0.70 U and the game's own estimate was 0.43 U.

| Intensity | Sensor difference from rest at 43 min without pulse | With pulse | Interaction at stop | Interaction at 43 min |
|---|---:|---:|---:|---:|
| Low | −1.428 | −1.501 | −0.019 | −0.073 |
| Medium | −2.429 | −2.647 | −0.088 | −0.219 |
| High | −3.186 | −3.605 | −0.218 | −0.419 |

All values in mmol/L. For medium cardio with the pulse the activity effect on sensor glucose was −1.100 at stop, reaching −2.647 at minute 43. The latter is the difference between −2.060 with activity and +0.587 at rest. At the same endpoint plasma gave −3.247, and the most recent five-minute display sample gave −2.503. These estimates answer different questions.

**Historical correction.** Since the [October revision of muscle uptake](2026-10-04_exercise-transport-revision.md), the September results no longer describe the current model. Repeating the same short medium scenario at 0.125-minute resolution changed the estimated extra sensor drop from 1.189 to 2.352 mmol/L for the meal-free, declining start and from 1.420 to 2.647 for the near-flat start. No conclusion that all cardio is too weak follows from the historical test.

### Holding glucose and insulin separately

With glucose initially 9 mmol/L and plasma insulin fixed at 8 versus 10 mU/L, medium cardio gave changes of −2.482 and −2.798 mmol/L. The resting changes were −0.200 and −0.607. The additional falls were 0.316 and 0.407 respectively, giving an interaction of **+0.090 mmol/L**. At 7 and 11.7 mmol/L the corresponding interactions were +0.078 and +0.095. Increasing to 12 mU/L from 8 gave +0.184 at the middle glucose. These low insulin levels were chosen for sensitivity analysis.

Now keep plasma glucose at its starting level for the full 30 minutes. Calculate the glucose needed to maintain it in each exercise arm **over its own resting control**. A positive difference between insulin levels here means greater glucose requirement. This has the opposite sign convention to the free glucose result. The quantities below are integrated masses in mmol, without division by a distribution volume.

| Contribution at 9 mmol/L | 8 mU/L | 10 mU/L | Difference |
|---|---:|---:|---:|
| Direct contraction uptake | 33.064 | 33.064 | 0.000 |
| Insulin-mediated disposal | 1.056 | 1.665 | +0.609 |
| Net accumulation in the peripheral glucose compartment | 1.288 | 1.533 | +0.245 |
| Endogenous production and other net contributions | 0.000 | 0.000 | 0.000 |
| Required replacement | 35.408 | 36.262 | **+0.854** |

At 8 mU/L direct contraction therefore accounts for 33.064 / 35.408 = **93.4%** of the added glucose requirement. Raising insulin by 25% increases that requirement by only 2.4% here. Across the three glucose levels, the corresponding ranges are 93.3–93.5% and 2.37–2.43%. The denominator includes transient storage. These are neither human tissue fractions nor proportions of a free blood glucose fall.

The direct flux is proportional to the current glucose concentration. During a free fall, more insulin can reduce that flux simply by lowering glucose. At fixed glucose the extra requirement of 0.854 mmol survives removal of direct contraction but vanishes when the exercise-induced muscle sensitivity shift is suppressed. When glucose is released, suppressing contraction changes the interaction to −0.051 and removes most of the exercise effect. This distinguishes a real insulin-dependent path from the feedback through glucose. Removing the direct path would discard an effect supported by the physiology.

### What the human studies resolve

1. **Small amounts of active insulin.** [Riddell et al., T1DEXI, 2023, Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC10090894/) report adjusted sensor changes of −2, −10, −16 and −26 mg/dL in the categories zero, above zero to below one, one to below two and at least two units of estimated insulin on board. The first contrast corresponds to about −0.44 mmol/L. These are averages across exercise types. Insulin category was observational. The table covers 2,756 exercise sessions from 497 adults and does not give a parallel resting contrast for each insulin category. Even a small category change may matter, but this design cannot isolate a dose response to a specific extra pulse.
2. **Activity compared with matched rest.** [Pemberton et al., 2025, Results and Fig. 2e](https://pmc-oa-opendata.s3.amazonaws.com/PMC12628732.1/PMC12628732.1.pdf) analysed 1,546 activity/rest pairs in 482 people drawn from T1DEXI and T1DEXIP. Count this as overlapping evidence with item 1. Starting sensor glucose was above 10 mmol/L. The mean adjusted effect at activity duration plus 20 minutes was −1.9 mmol/L (95% CI −2.1 to −1.8). The estimated modifier was −0.56 mmol/L (95% CI −1.09 to −0.04) per **0.1 U/kg** of active insulin. The linear coefficient corresponds to −0.056 per 0.01 U/kg. The model's matched-start medium result of −0.219 is already larger in magnitude in one constructed scenario. Workloads, insulin histories, prior variability and meals differ. An observational slope and its uncertainty cannot define a pass range for a single virtual person.
3. **Continuous cycling after lunch.** [Lahouel et al., 2026, Methods and Table 2, pp. 3–6](https://pmc-oa-opendata.s3.amazonaws.com/PMC13121059.1/PMC13121059.1.pdf) studied 16 adults on injections in a crossover. The methods define the 100% condition as the full usual bolus. Continuous work lasted 30 minutes at 60% maximal aerobic power, starting 90 minutes after lunch. With the larger versus smaller study bolus, starting plasma glucose was 8.94 versus 11.69 mmol/L, the reported changes were −3.01 versus −2.82 (p = 0.176), and nadirs were 5.69 versus 8.59 (p = 0.026). This supports a lower nadir. The difference in the fall remains uncertain. Rescue carbohydrate, unequal starting glucose, the size of the insulin contrast and lack of matched rest limit inference about small increments. We did not calibrate to the insulin concentration row.
4. **Post-meal simulation.** Crossed the reported 55 or 70 g carbohydrate with three starting glucose levels, three carbohydrate ratios, three intensities and two carbohydrate profiles. Fat (15 g), protein (20 g), serving mass (350 g), meal duration (20 min) and the model profiles are assumptions. At 55 g, 7 mmol/L before lunch, reference profile and medium exercise, the larger versus smaller study-like bolus gave starts of 7.93 and 10.97, changes of −3.13 and −3.25, and nadirs of 4.79 and 7.72 mmol/L. The nadir was lower in **108 of 108** settings while the fall during the activity was larger in **46 of 108**. In 19 larger-bolus settings the simulated nadir was below 3.6. No trial rescue was simulated, so those curves diverge from clinical management. These counts measure sensitivity to chosen settings, never human event rates.
5. **Independent turnover measurements.** [Nguyen et al., 2021, Fig. 1, Eq. 6 and Figs. 3–5](https://pmc.ncbi.nlm.nih.gov/articles/PMC7988786/) included 26 people with three visits and one with a single visit. During 45 minutes of exercise the integrated disappearance estimate increased with insulin. Production increased with exercise and differed by intensity. The analysis found no significant effect of infusion rate on integrated EGP (p = 0.700). This limits support for a steep universal insulin gate. Their disappearance calculation includes transport out of the accessible compartment. Our tissue consumption calculation excludes temporary storage. The published cumulative values in mmol/L cannot be equated to an instantaneous tissue flux.
6. **Independent evidence at lower insulin.** [Petersen et al., 2004, Results and Figs. 1–5](https://pmc.ncbi.nlm.nih.gov/articles/PMC2995531/) studied five participants with T1D after an overnight fast, alongside six controls. Plasma insulin remained around 11 mU/L in T1D. Glucose production increased with treadmill intensity. Net hepatic glycogenolysis also rose. The T1D group began hyperglycaemic. The protocol included only one insulin condition in this group. It supports representing production and substrate use separately and cannot fix the response to an insulin increment.

### Which flow differs?

[Romeres et al., 2020, Methods and Tables 1–2](https://pmc.ncbi.nlm.nih.gov/articles/PMC7440891/) studied six participants with T1D and six controls. The related 2021 modelling analysis reuses the T1D participants. Treat them as one series. The T1D comparison is 60 minutes of cycling at 65% of maximum oxygen uptake after two hours of IV insulin. We use late minus pre-exercise, reversing the paper's sign. Each pre value averages minutes 100 and 120. Late values average 170, 175 and 180.

The model used 87.8 kg and a 56.2 kg fat-free mass denominator. Glucose and insulin were imposed during the experiment. Insulin infusion in humans need not keep circulating concentration constant. The game medium setting targets 130 beats/min and has no validated conversion to relative oxygen consumption. EGP is whole-body endogenous glucose appearance. A tracer measurement alone cannot identify the liver's share. The disappearance proxy Rd adds basal non-insulin use, insulin-mediated consumption and contraction flux. It omits redistribution and urinary loss. Changes below are in µmol/kg fat-free mass/min.

| Nominal insulin (mU/L), glucose (mmol/L) | Study ΔEGP | Model ΔEGP | Study ΔRd | Model ΔRd | Model ΔRd after subtracting resting drift |
|---|---:|---:|---:|---:|---:|
| 20, 5.5 | +19.2 | −0.41 | +40.2 | +37.26 | +35.14 |
| 60, 5.5 | +2.5 | 0.00 | +70.4* | +66.87 | +49.08 |
| 20, 10 | +9.0 | −0.41 | +42.3 | +67.75 | +63.90 |

*The high-insulin Rd interval printed in Table 2 excludes its own point estimate. We retain the estimate as a descriptive comparison only. The interval for the small high-insulin EGP change includes zero. A difference in significance between arms does not establish a significant interaction.*

1. At medium intensity the small negative production change also occurs at rest. The model has essentially no exercise-specific increase. The large Rd change at high insulin partly reflects delayed insulin action during the resting control. Extending the preparation to six hours changed that unadjusted response from 66.87 to about 60.0.
2. The paper's Methods specify about 10 mmol/L and the Discussion mentions about 9.3. Repeating the third case at 9.3 gave ΔRd 63.01 with 20 mU/L or 70.18 with 140 pmol/L divided by six. The apparent excess survives that choice. With the alternative concentration conversion at 5.5, the simulated Rd changes were about 41.5 and 68.5. Exact participant exposure and workload remain unknown.
3. A resting-insulin adjustment fitted below lowered ΔRd to 28.85, 33.54 and 52.45. Using just the first two study means as evidence of correct calibration would miss both resting drift and the high-glucose discrepancy.

### Experiments on isolated copies

| Change | Interaction after glucose release, 8 to 10 mU/L | Extra sensor change vs rest at 43 min with prior bolus | ΔEGP in the three turnover conditions | ΔRd in the same order |
|---|---:|---:|---|---|
| Current model | +0.090 | −2.647 | −0.4 / 0.0 / −0.4 | 37.3 / 66.9 / 67.8 |
| Double the increase in muscle sensitivity | +0.056 | −2.936 | −0.4 / 0.0 / −0.4 | 49.7 / 79.2 / 90.4 |
| Add graded endogenous production | +0.081 | −2.213 | 18.8 / 2.8 / 8.5 | 37.3 / 66.9 / 67.8 |
| Limit direct contraction at higher glucose | +0.055 | −2.105 | −0.4 / 0.0 / −0.4 | 37.3 / 66.9 / 58.4 |
| Graded production and limited contraction | +0.033 | −1.650 | 18.8 / 2.8 / 8.5 | 37.3 / 66.9 / 58.4 |

First two columns are in mmol/L with different protocols. The final columns use the turnover units above. Doubling the exercise-related increase in muscle sensitivity alone increases the overall fall without resolving the sign of the low-insulin interaction. Suppressing exercise-related acceleration of basal or rapid depot absorption separately reduced the matched sensor effect to −2.462 or −2.510. Neither changed the imposed-insulin experiment. These effects interact and cannot be summed to infer human proportions.

1. The graded source uses the existing exercise signal E1, normalised at the medium heart-rate target. The scale of 19.2 comes directly from the first turnover condition. Modifiers are (1 + (20/30)³) / (1 + (I/30)³) and 2 / (1 + (G/5.5)²), with I in mU/L and G in mmol/L. The power, scale and glucose dependence were chosen to explore the known observations. The source is applied above the floor on endogenous production. It bypasses substrate accounting and may overlap with existing stress responses. Its close fit to three known means is **calibration by construction**. The alternative in the larger grid uses a different, capped insulin gate.
2. The contraction experiment substitutes 5.5 + 2 tanh((G − 5.5)/2) above 5.5 for the linear concentration term. The value and slope join continuously. The scale of 2 is exploratory. The simulated Rd at high glucose remains excessive in the medium comparison, and the intervention can weaken the overall exercise drop. At fixed glucose this change alone leaves the low-insulin contrast unchanged.
3. A realistic revision would have to resolve how EGP and contraction respond across workloads, insulin levels and glucose concentrations. Repeating a measured insulin curve and estimating production independently is more discriminating than fitting the final glucose alone.

## Insulin

### A single injection

[Heise et al., 2017](https://pmc-oa-opendata.s3.amazonaws.com/PMC5425492.1/PMC5425492.1.pdf) and [supplement, Tables S2–S3](https://pmc-oa-opendata.s3.amazonaws.com/PMC5425492.1/40262_2016_473_MOESM1_ESM.pdf) report both insulin concentrations and glucose required to maintain the experimental glucose target. We used the conventional insulin aspart comparator. Forty-six adults received treatment and 43 completed the study. The rapid component of simulated plasma insulin is a proxy for free serum aspart. The glucose controller, withdrawal of background IV insulin and population profile are approximations. The [dose replay](artifacts/2026-12-18_insulin-meal/bolus.md) gives all three dose levels and controls. The [timing experiment](artifacts/2026-12-18_insulin-meal/shape.md) passes the bolus through one extra transit compartment, conserving available insulin.

| Middle experimental dose, 0.2 U/kg | Study | Current | Additional 10 min transit |
|---|---:|---:|---:|
| Half-maximum on the rise, min | 32.0 | 20.13 | 29.61 |
| Peak time, min | 72.1 | 63.3 | 75.1 |
| Insulin area by 30 min, pmol·h/L | 25.7 | 65.33 | 34.10 |
| Insulin area by 12 h, pmol·h/L | 703.8 | 942.00 | 941.99 |
| Glucose infused by 30 min, mg/kg | 26.4 | 29.77 | 3.69 |
| Glucose infused by 120 min, mg/kg | 503.2 | 632.16 | 543.12 |
| Total glucose infused, mg/kg | 1,391.1 | 1,389.49 | 1,381.64 |

1. The original model delivers 2.54 times the early insulin exposure. The integrated glucose requirement is close at the middle dose under the assumed 25-minute taper. Continued background delivery increases it to about 1,905 mg/kg. Large exposure mismatches can coexist with a small difference in total glucose.
2. The added transit time was selected using exposure shape at the two outer doses. The middle dose was already known. This is interpolation within a study. Finer integration gave about 4.1 instead of 3.69 mg/kg by 30 minutes with the extra stage, still far below 26.4. Simultaneously lowering total availability further weakens the early action.
3. The first 30 minutes account for 5.27%, 3.65% and 2.84% of exposure using ratios of study means at ascending doses. The current linear depot predicts 6.93% at all three. One delay cannot explain this pattern. The next comparison needs time courses of concentration and action with comparable basal delivery, including small subcutaneous boluses. The experimental middle dose does not establish how the tiny virtual pulse behaves.

### Sustained insulin

See the [full methods, controls, sources and alternatives](artifacts/2026-12-18_insulin-meal/sustained.md). For Shetty et al. (2021, PMID 33097945), imposing the four **measured** pre-exercise concentrations gave a mean glucose infusion rate of 7.66 versus 4.4 mg/kg/min, smaller than the discrepancy from a generic 60 mU/L test. At 299 pmol/L the model still required 5.79 mg/kg/min when the usual suppression of fasting production was prevented, versus 4.4 observed. Thus a hepatic change alone cannot account for this case.

Donga et al. (2010, PMID 20357381), normal-sleep condition, provide a separate production contrast. The ratio of clamp to fasting EGP using group means was 6.2 / 17.6 = 0.352. The equivalent model ratio was 0.009. A joint saturating response in the liver and an adjusted peripheral response fitted to Shetty's mean gave 0.407. Changing only the profile sensitivity to fit the same mean gave 0.609. The joint fit also substantially reduced the higher-insulin exercise response, and the profile change worsened breakfast error. Neither mean identifies a unique correction.

## Breakfast

### Replaying the four meals

[Smart et al., 2013, Tables 1 and 3](https://pmc-oa-opendata.s3.amazonaws.com/PMC3836096.1/PMC3836096.1.pdf) provided a development target. The study involved 33 young people aged 8–17 and 123 evaluable meal days. Outcomes after treated hypoglycaemia were excluded. We retained the [earlier five-hour comparison](2026-12-18_dashboard-review.md#breakfast) and repeated it with 21 alternatives. Each of 22 configurations used four meals, two illustrative profiles, two pre-injection glucose levels and two carbohydrate proxies. That is 704 simulated meals per step size. The smaller profile received 75% of each portion. A pulse was given ten minutes before the first bite, and meals lasted 20 minutes in the model.

1. The reference meals use rounded macronutrients. The recipe experiment uses Table 1 amounts for each meal, fibre of 1.1 g per full portion and a rough proxy for simple carbohydrate based on non-wheat sources. The assignment of absorption behaviour and assumed serving mass are uncertain. We kept each profile's pulse unchanged between meals. These virtual people do not reconstruct the participants.
2. Error is the mean absolute deviation of sensor glucose excursions from the four clinical means at 60, 90, 180, 210 and 300 minutes, equally weighted across times, meals and the eight protocol variants. The early column uses 60 and 90 minutes. The late column uses 180, 210 and 300. Published estimates and successive points share participants. The scores are descriptive. No value below the 3.6 mmol/L plasma screening threshold occurred during five hours in this grid.
3. The added timing stage comes from the insulin experiment. Accelerated appearance halves the selected carbohydrate profile's downstream time constant. These alternatives were compared after seeing the target. A low score on Smart is insufficient evidence of physiological accuracy.

| Model experiment | Early error | Late error | Overall error | Simple meal at 90 min | Rich meal at 300 min | Rich minus simple at 300 min |
|---|---:|---:|---:|---:|---:|---:|
| Published excursions (mmol/L) | — | — | — | 4.00 | 2.50 | 5.40 |
| Current | 2.75 | 1.37 | 1.92 | 0.86 | 3.02 | 3.47 |
| Recipe | 2.41 | 1.25 | 1.71 | 1.32 | 3.05 | 3.56 |
| Extra insulin transit | 2.18 | 1.24 | 1.62 | 1.50 | 2.91 | 3.53 |
| Recipe and transit | 1.84 | 1.13 | 1.41 | 1.96 | 2.95 | 3.62 |
| Recipe and accelerated gut delivery | 1.15 | 1.05 | 1.09 | 2.73 | 2.67 | 3.62 |
| Recipe, transit and accelerated gut delivery | 0.71 | 0.96 | **0.86** | 3.37 | 2.57 | 3.67 |
| Hepatic and peripheral fit at rest | 2.13 | 1.57 | 1.79 | 1.75 | 4.57 | 3.36 |
| Profile sensitivity fitted at rest | 1.77 | 2.41 | 2.16 | 2.22 | 5.64 | 3.12 |

All numerical columns are in mmol/L. The lowest overall error leaves important discrepancies.

1. At 300 minutes the simple meal was −2.9 in the study, −0.46 originally and −1.11 with the three changes. The high-fat, high-protein meal approaches the published value, yet the gap remains too small. The isolated protein contrast at 180 minutes changes from 0.73 to 0.68 versus 1.9 observed. The fat contrast at 210 minutes changes from 0.97 to 1.30 versus 2.3.
2. The mean reported time of the high-fat, high-protein maximum was 143 minutes. Within five hours the original maximum was at the last observation in all eight scenarios. With all three changes, four maxima were near 90–95 minutes and four remained at the boundary. An average of boundary values and early peaks would hide that split.
3. Extending the model alone to ten hours placed the largest rich-meal values at 525–555 minutes originally and at 550–600 minutes with the three changes. Two extended maxima were at 600. Their true peak times remain unknown. Human follow-up ended at 300 minutes. The [previous analysis with fasting controls](2026-12-18_dashboard-review.md#what-happens-beyond-the-observed-five-hours) remains relevant.

### Separating meal appearance from glucose removal

[Hinshaw et al., 2013, Figs. 1–2 and Table 2](https://pmc-oa-opendata.s3.amazonaws.com/PMC3712033.1/PMC3712033.1.pdf) and the [supplementary meal descriptions](https://pmc-oa-opendata.s3.amazonaws.com/PMC3712033.1/supp_db12-1759_DB121759SupplementaryData.pdf) allow separate tests of systemic meal glucose appearance, EGP and glucose disappearance in 19 adults with T1D. See [the tracer reconstruction](artifacts/2026-12-18_insulin-meal/tracer.md) for graph readings, units, alternative definitions, reported limitations and an inconsistency in the source table.

1. The observed proportions of meal appearance by one hour were approximately 47.0%, 46.5% and 48.1% for breakfast, lunch and dinner. The dextrose model gave 48.3%, 49.1% and 49.8%. Shortening downstream transit from 25 to 16 minutes advanced the sampled peak from 30 to 20 minutes but raised the fractions to 56.5%, 57.4% and 58.2%. This tests the same direction of change as the Smart experiment in a different food matrix. It cannot determine the correct value for flour.
2. With both observed insulin and glucose trajectories imposed, model disappearance at 300 minutes was about 33, 39 and 36 versus graph readings near 16, 15 and 14 µmol/kg fat-free mass/min. Even counting the loss from the plasma compartment separately leaves a large late excess. With observed insulin alone and free glucose, the model fell below the reported glucose course, particularly at lunch and dinner.
3. These tracer comparisons make a single uniform acceleration of gut delivery hard to defend. Re-examine how insulin drives transport, storage and eventual consumption. Match the input form of the carbohydrate before changing shared absorption constants. The tracer meals, age group, observation schedule and individual pump delivery differ from the Smart protocol.

## Recommendations

1. **First isolate the exercise response.** Estimate the change in production and the change in disappearance above matched rest separately. Represent moderate aerobic production with a gradual onset and recovery. Test a workload-only response against a workload response moderated by insulin and glucose. Constrain total production by tracking net glycogen use and glucose formed from other substrates separately. Avoid counting an existing stress response twice. Preserve the [continuity rule for activity switches](2026-12-18_exercise-transition-fix.md). The present exercise experiment adds glucose without drawing on a substrate, so it is unsuitable as a production change.
2. **Check the insulin pathway in parallel.** Use the same insulin parameters to explain concentrations, early action, steady production and peripheral uptake across multiple exposures. First constrain delivery and clearance. Then constrain the delay and saturation of tissue action with measured insulin imposed. Estimate background delivery uncertainty separately. Reject a fit that matches aggregate glucose but loses early action, reverses a dose pattern or weakens the response to exercise at higher insulin without supporting data.
3. **Improve meal inputs before changing shared constants.** Preserve the published recipe as a separate test protocol. Check carbohydrate appearance against tracer measurements in a comparable food matrix. Test duration of protein and fat effects separately with matched carbohydrate and insulin. Include a fasting control, a simple meal and the high-fat, high-protein meal at both early and late times. Increasing the amplitude of a long response can make the late discrepancy worse.
4. **Test generalisation.** Preselect at least one separate protocol for evaluation before fitting further parameters. None of the already inspected targets here is an untouched test set. Reopen calibration when comparable exposure, substrate turnover, individual trajectories or independently reported subgroup contrasts become available. Evaluate start glucose, preceding trend, absolute minimum, fall during activity, difference from rest, recovery, rapid transitions and low-glucose behaviour separately. Use the same observation times, rescue rules, units and compartment definitions as the source. Report uncertainty at participant level if records permit. Keep low-glucose response checks separate from normal-range fitting. A fit that improves one mean while failing another mechanism remains exploratory.

## Reproduction and evidence record

1. **Baseline.** Local checkpoint `b2780bd` plus the earlier review changes, including the approved activity-transition rule. SHA-256 for [Hovorka](../../js/hovorka.js) is `68f3f59cd34103208825d9ab7c14e6c4730dd86da2b9a8892022107d65760ef7`. For [the physiology engine](../../js/physiology-engine.js) it is `7cd27f92d030fdd9b7edd9ebc8b01a54e0c3d4eee285a6295bd3116ee725a3ab`. See Hovorka lines 524–544 and 673–710 and engine lines 268–275, 1717–1785 and 2068–2084. The exercise signal, plasma concentration and three insulin-action variables have distinct time courses.
2. **Sources.** Targeted review of original methods, tables, figures and supplements cited in each section. The search focused on the mechanisms above. Coverage of the broader literature is incomplete. The evidence notes record which observations came from a graph, which from a table and which from a model assumption. Full text and source hashes are in the private collections. Local name and integrity records for the new copies are in the knowledge base's two intake records for insulin/meal and aerobic work on this date. The local Shetty article and Donga source are identified by their hashes in the sustained-insulin note. Live journal or index requests for those two encountered access checks, so no working public link is assumed for them. The 2021 Romeres analysis and the T1DEXI reanalysis are not independent replications of the respective source studies.
3. **Contributions.** The core reviewer supplied the single-bolus replay and mass-conserving shape experiment. The exercise reviewer compared sustained insulin, control protocols and separate production and peripheral alternatives. The nutrition reviewer reconstructed the meal tracer series. The joint analysis tested transfer to other meals and workloads, the interaction contrast, matched-start controls and isolated production and contraction alternatives. The design recommendation remains conditional because the studies constrain different components.
4. **Software.** The [meal runner](../../tests/meal-literature-release-check.cjs) lines 30–105 and [short-activity runner](../../tests/exercise-pemberton-review.cjs) lines 52–155 expose reusable functions while retaining their command-line behaviour. Their previous numerical summaries were reproduced. The [breakfast experiment](../../tests/research/2026-12-18-insulin-breakfast.cjs) lines 12–146 and [four-arm experiment](../../tests/research/2026-12-18-cardio-insulin.cjs) lines 31–269 implement the protocols. See the [grid](../../tests/research/2026-12-18-cardio-grid.cjs) and [concentration controls](../../tests/research/2026-12-18-cardio-controls.cjs) lines 15–122. The 9.3 mmol/L check repeats the exported turnover function with glucose 9.3 and insulin 20 or 140/6. The four accompanying method notes link to the remaining scripts.

Run these from the project root. They operate on fresh simulation instances and write their results to standard output. The static graph and results file preserve this run and will not automatically refresh when the engine changes.

```powershell
tests/.bin/node.exe tests/research/2026-12-18-insulin-bolus.cjs
tests/.bin/node.exe tests/research/2026-12-18-insulin-shape.cjs
tests/.bin/node.exe tests/research/2026-12-18-insulin-sustained.cjs
tests/.bin/node.exe tests/research/2026-12-18-meal-tracer.cjs
tests/.bin/node.exe tests/research/2026-12-18-insulin-breakfast.cjs --shape --full
tests/.bin/node.exe tests/research/2026-12-18-insulin-breakfast.cjs --shape --fine
tests/.bin/node.exe tests/research/2026-12-18-cardio-insulin.cjs
tests/.bin/node.exe tests/research/2026-12-18-cardio-grid.cjs
tests/.bin/node.exe tests/research/2026-12-18-cardio-controls.cjs
```

### Checks and status

1. **✅ FIKSET (2026-12-18), local research coverage.** At 0.125 versus 0.25 minutes the largest changes in the 30-minute plasma interaction and 43-minute matched sensor interaction were 0.00195 and 0.00094 mmol/L or less. Required glucose was reconciled with production, removal and peripheral storage to within 10⁻⁶ mmol in the held runs. The 30-minute middle-glucose contrast was 0.854 versus 0.855 mmol. Pulse absorption controls were identical with imposed insulin. At 0.5 versus 0.25 minutes the largest change in the overall mean breakfast error across 22 configurations was below 0.0027 mmol/L. Each meal and rapid pulse was checked on entry. The 36 combinations of the standalone four-curve graph passed layout and arithmetic checks at each of 320, 390 and 1280 pixels in Chrome.
2. **⚠️ DELVIST.** Several protocols now distinguish overall glucose change from underlying mechanisms. Human comparisons remain sensitive to age, delivery, insulin assay, workload, pre-exercise state, prior meals, rescue and the experimental definition of disappearance. Counts across settings are not population probabilities.
3. **❌ ÅBEN.** A jointly constrained production, uptake and insulin model, independent prospective checks and resolution of the separate fasting glycogen accounting issue. The requested analysis is complete. These candidates have no user approval for a physiological change. No game recalibration, commit, push or public release was performed for this follow-up.
4. **⚠️ DELVIST, 18 December 2026.** The [follow-up to the 1981 cycling study](2026-12-18_defronzo-cardio-review.md) tests response timing and an additional insulin-dependent transport term in isolated copies. Both can improve the high-insulin comparison while worsening T1D turnover results. Its small-insulin table expresses falls as positive, reversing the sign of the glucose-change contrast used here. The calibration recommendation is unchanged.
5. **⚠️ DELVIST, 18 December 2026.** The [combined review](2026-12-18_cardio-insulin-glut4.md) adds an intensity breakdown of the 108 lunch pairs and uses positive values for falls. The additional fall with more insulin never exceeded its resting counterpart in this grid. This does not generalise to the sensor-matched or early-pulse comparisons.
