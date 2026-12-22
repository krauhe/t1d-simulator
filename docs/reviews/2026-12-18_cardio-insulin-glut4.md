# Exercise, insulin and GLUT4 in type 1 diabetes

**18 December 2026 · Evidence and model review · Decisions 51–53 remain open**

[Danish reading guide and figures](artifacts/2026-12-18_cardio-insulin-glut4/overblik.html) · [Explore the four simulated glucose trajectories](artifacts/2026-12-18_insulin-meal/cardio.html) · [Review index](INDEX.md)

## 1. Why the distinction matters

The observation motivating this review was a large fall in glucose with a small amount of additional active insulin during sustained cardio. The simulator can show a considerable fall even when little of it depends on additional insulin. The practical question is whether changing the model would improve its explanation of that observation across different conditions.

**What the evidence supports.** During aerobic exercise, working muscle can take up glucose through contraction-related mechanisms while insulin also acts on uptake and endogenous production. Greater insulin availability often accompanies a lower glucose nadir. In some protocols, insulin and exercise together increase whole-body glucose requirements more than the sum of their separate effects. The magnitude depends on the outcome, timing, glucose level, workload and insulin exposure. We cannot derive a universal multiplier for an individual with T1D.

**What the simulator does.** In one controlled 30-minute test, higher plasma insulin increased the fall by 0.316 mmol/L during cardio and by 0.407 mmol/L at rest. In a separate high-insulin cycling experiment the engine required 9.94 mg glucose/kg/min to keep glucose stable, compared with 15.06 measured in healthy men. Faster muscle action brought the second number closer to the study while worsening predictions of glucose disappearance in three T1D conditions. The two tests address different aspects of the problem.

**Recommendation.** Keep the current calibration pending a joint test of resting insulin kinetics, glucose delivery to active muscle, tissue use and endogenous glucose production. Give priority to time-resolved T1D data. Retain the 1981 experiment as a demanding comparison. Treat a separate adenosine effect and a combination-specific GLUT4 reserve as hypotheses with different evidential requirements.

| Open item | Question for the project owner | Recommended position for now |
|---|---|---|
| 51 | What would count as a realistic response to a little extra insulin? | Measure the extra effect beyond rest alongside starting glucose, fall, minimum and recovery. Keep the four arms visible. |
| 52 | Which existing process warrants the next experiment? | Check resting kinetics and the time course of uptake and production jointly. Distinguish glucose delivery from consumption. |
| 53 | Should a new molecular mechanism be represented explicitly? | Keep overlap in the scientific explanation. Require additional human evidence before adding a new term. |

The analysis concerns an educational simulator. None of the insulin contrasts below provides a dosing rule or a personal prediction.

## 2. Define the outcome before judging the model

### 2.1 Four trajectories answer three different questions

1. **Nadir.** How low did glucose get in the specified window? Much of the difference may already be present before exercise begins.
2. **Fall during the session.** How much did glucose change from the moment exercise began to the moment it ended? A late rebound can hide a substantial earlier fall.
3. **Additional fall attributable to the combination.** Is the effect of more insulin greater during exercise than it would have been at rest? This requires a resting comparison for each insulin condition.

For this review, define a fall as starting glucose minus final glucose. A positive value means glucose fell. For the same observation period calculate

```text
extra fall during exercise = fall(exercise, higher insulin) − fall(exercise, lower insulin)
extra fall at rest         = fall(rest, higher insulin)     − fall(rest, lower insulin)
interaction                = extra fall during exercise − extra fall at rest
```

A positive interaction means additional lowering during exercise. The [first cardio review](2026-12-18_insulin-meal-cardio-review.md#cardio) stored signed changes in the opposite direction. Negate its interaction columns to obtain this convention. The glucose requirement and tracer comparisons below keep their own native units and signs.

| Model example, plasma glucose from 9 mmol/L | Fall at 8 mU/L | Fall at 10 mU/L | Extra fall |
|---|---:|---:|---:|
| Medium cardio, 30 min | 2.482 | 2.798 | +0.316 |
| Equal period at rest | 0.200 | 0.607 | +0.407 |
| **Exercise minus rest for the extra fall** | | | **−0.090** |

The difference was calculated before rounding. Plasma glucose was held at 9 mmol/L for 120 minutes, then released. Insulin concentration remained fixed in each run. Each active arm shared the complete starting state of its corresponding resting arm. The two insulin concentrations produced different underlying insulin action states. A modelled glucose fall can therefore be larger at higher insulin during exercise even when its extra component is smaller than at rest.

### 2.2 What each measurement can establish

| Quantity | What it measures | Main limitation for this question |
|---|---|---|
| Estimated insulin on board, U or U/kg | Remaining insulin according to an algorithm | Depends on the action curve and dose history. Equal estimates can coexist with different plasma concentrations and trends. |
| Plasma insulin, mU/L | Circulating exposure at a stated time | Prior exposure, delivery to muscle and delayed action also matter. An imposed concentration bypasses absorption. |
| Plasma glucose and sensor glucose, mmol/L | Blood concentration and a delayed estimate from interstitial fluid | Sampling and filtering can shift the apparent onset, minimum and recovery. |
| Glucose infusion rate, GIR, mg/kg/min | Exogenous glucose needed to maintain a chosen concentration | Endogenous production and net movement into other compartments affect the requirement. |
| Glucose disappearance, Rd | Loss of labelled or modelled glucose from a defined pool | Depends on tracer assumptions, time window and the denominator. Whole-body disappearance includes more than working muscle. |
| Endogenous glucose production, EGP | Glucose released by the body, largely from the liver | A tracer estimate of total production differs from net splanchnic balance. |
| Leg glucose uptake, mg/min | Blood flow multiplied by the arterial–venous concentration difference | A regional measurement. Flow and extraction can change in different directions. |
| Surface GLUT4 labelling | A marker of transporter location at a membrane | Surface label density alone cannot quantify net tissue uptake or the blood glucose change. |

Body weight, fat-free mass and leg mass are distinct denominators. A change in the glucose infusion rate, a concentration change and the integral of a compartment flux cannot share one acceptance range.

## 3. What controlled and everyday exercise studies tell us

### 3.1 Aerobic work, resistance exercise and intervals

1. **Everyday variation.** In [Riddell et al., 2023, T1DEXI](https://pmc.ncbi.nlm.nih.gov/articles/PMC10090894/?report=classic), 497 adults with T1D completed 2,756 structured exercise sessions. Mean sensor changes were −18, −14 and −9 mg/dL for aerobic, interval and resistance exercise, with standard deviations of 39, 32 and 36 mg/dL. The spread within each group exceeded the difference between group means. Exercise type helps predict the average direction. It does not fix a player's individual response.
2. **Different responses over time.** In [Yardley et al., 2013](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:23172972%20AND%20SRC:MED&resultType=core&format=xml), 12 active people with T1D performed 45 minutes each of resistance exercise, aerobic running and rest on different days. Plasma glucose changed from 8.4 to 6.8 mmol/L in resistance exercise and from 9.2 to 5.8 in running. The non-exercise control showed no significant change. Interstitial glucose was lower after resistance exercise than after aerobic work at 4.5–6 hours. An immediate ranking cannot be extrapolated to recovery.
3. **Withdrawal and supply can offset one another.** [Young et al., 2023](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:37436961%20AND%20SRC:MED&resultType=core&format=xml) studied resistance work in 25 people with T1D under three insulin infusion conditions. Both glucose disappearance and production rose despite little mean change in glucose. Regression attributed the acute increase mainly to the insulin-independent component. The component split was estimated. This argues against applying a cycling-based gain unchanged to strength exercise.
4. **Intensity is not a single scaling factor.** In [Shetty et al., 2021](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:33097945%20AND%20SRC:MED&resultType=core&format=xml), nine young adults with T1D exercised for 40 minutes at four intensities under high insulin. Additional glucose requirements relative to rest were 1.8, 3.0, 4.2 and 3.5 mg/kg/min at 35%, 50%, 65% and 80% of peak oxygen uptake. The last mean was below the preceding mean. These data cannot define a straight line or a universal threshold. The simulator's three labels have no validated one-to-one mapping to those percentages.

A sustained ride, a short walk after eating, a sequence of sprints and a resistance session differ in duration, substrate use and counter-regulatory response. Compare each separately. Brief movement immediately after meals remains the subject of existing item 38. The present analysis does not extrapolate 30–60 minute results to a one-minute walk.

### 3.2 Does a little additional insulin make a difference in T1D?

| Human evidence | Comparison | What it supports and what remains uncertain |
|---|---|---|
| T1DEXI, Table 1 | Adjusted sensor changes of −2, −10, −16 and −26 mg/dL at zero, above zero to below 1, 1 to below 2 and at least 2 U estimated active insulin | The first two groups differ by about 0.44 mmol/L. Active insulin was observational and exercise types were pooled. There was no corresponding matched rest series in this table. |
| [Pemberton et al., 2025, Fig. 2e](https://pmc-oa-opendata.s3.amazonaws.com/PMC12628732.1/PMC12628732.1.pdf) | 1,546 activity/rest pairs from 482 people in T1DEXI and T1DEXIP, initial sensor glucose above 10 mmol/L. Mean estimated activity effect −1.9 mmol/L at duration plus 20 min. | An additional 0.1 U/kg of estimated active insulin was associated with a further 0.56 mmol/L of lowering, 95% CI 0.04–1.09. This partially overlaps T1DEXI. Matching reduces measured differences but cannot remove every influence of prior meals, delivery and activity. |
| [Lahouel et al., 2026, Methods and Table 2](https://pmc-oa-opendata.s3.amazonaws.com/PMC13121059.1/PMC13121059.1.pdf) | 16 adults using injections, 30 min continuous cycling at 60% maximal aerobic power 90 min after lunch. The full usual versus half study bolus produced starts of 8.94 versus 11.69 mmol/L and minima of 5.69 versus 8.59. | The difference in the minima was supported (p = 0.026). The falls during the session were 3.01 and 2.82 mmol/L (p = 0.176). The starting gap already accounted for much of the separation. Rescue carbohydrate and absence of matched rest constrain interpretation. |

A linear rescaling of the Pemberton estimate gives 0.056 mmol/L of additional lowering per 0.01 U/kg in that specific analysis. The matched model example in section 6 gives 0.219 mmol/L. Different estimates of remaining insulin, historical food intake, exercise intensity and observation conditions preclude ranking one virtual individual's sensitivity from this comparison. The simulator can already exceed a human observational slope in one setting.

### 3.3 Separating muscle uptake from the body's glucose production

[Romeres et al., 2020, Methods and Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC7440891/?report=classic) measured tracer turnover in six participants with T1D and six controls. The T1D participants cycled for 60 minutes at 65% of maximal oxygen uptake following two hours of controlled insulin. The table shows **late exercise minus pre-exercise** in µmol/kg fat-free mass/min. Human values use the sign opposite to the reported pre-minus-late contrast. The software averages the final three sampled rates against two pre-exercise samples. The model's consumption proxy excludes urinary losses and temporary accumulation in its peripheral glucose compartment.

| Nominal plasma insulin and glucose | Study ΔEGP | Model ΔEGP | Study ΔRd | Model ΔRd | Model ΔRd after subtracting its resting drift |
|---|---:|---:|---:|---:|---:|
| 20 mU/L, 5.5 mmol/L | +19.2 | −0.41 | +40.2 | +37.26 | +35.14 |
| 60 mU/L, 5.5 mmol/L | +2.5 | 0.00 | +70.4* | +66.87 | +49.08 |
| 20 mU/L, 10 mmol/L | +9.0 | −0.41 | +42.3 | +67.75 | +63.90 |

\* The printed interval excludes the point estimate in this cell. Keep the point descriptive. The interval for the small high-insulin production change includes zero. A difference between two within-condition significance tests does not establish a significant difference between conditions.

1. **Production.** The small simulated production change at low insulin also occurs at rest. In this moderate workload there is essentially no extra production attributable to cycling. The human low-insulin response was larger. In [Petersen et al., 2004](https://pmc.ncbi.nlm.nih.gov/articles/PMC2995531/?report=classic), five fasted participants with T1D also increased production and net liver glycogen breakdown during treadmill exercise at roughly stable insulin. They started hyperglycaemic. This supports an exercise response without identifying an insulin suppression curve.
2. **Withdrawal.** The close uncorrected high-insulin means conceal rising insulin action in the simulated resting condition. The high-glucose condition already has excessive model disappearance. A general increase in uptake would worsen that mismatch.
3. **Independent comparison.** [Nguyen et al., 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7988786/?report=classic) examined 45 minutes of aerobic work at several insulin infusion rates. Integrated disappearance increased with insulin. Production rose with exercise and differed by intensity, with no detectable effect of insulin infusion rate on integrated production in that analysis (p = 0.700). This weakens the case for specifying a steep insulin threshold for production from the smaller study alone. Their disappearance calculation includes transfer from the accessible compartment. Its integral cannot be read as a tissue rate.
4. **What the fitted components mean.** [Romeres et al., 2021](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:33998292%20AND%20SRC:MED&resultType=core&format=xml) reanalysed the same experimental series. Their selected model used an immediate insulin-independent effect and delayed insulin-dependent effect. The estimated T1D increases of 66–82% and 81–155% refer to changes in the respective components, each with its own denominator. These are fitted component changes. No GLUT4 counts were measured. This is one experimental cohort with two analyses.

The distinction between fasting treadmill work, a glucose clamp and exercise after lunch is essential. A stable concentration during a clamp can coexist with substantial changes in both supply and demand.

## 4. GLUT4, delivery and the proposed additional effect

### 4.1 Three steps between glucose in blood and glucose use

1. **Delivery.** Blood must reach active fibres. A regional estimate of uptake is blood flow multiplied by the arterial–venous glucose concentration difference, using compatible measurements. More blood passing through muscle can increase uptake even if the fraction extracted from each litre falls.
2. **Membrane transport.** GLUT4 is a transporter protein. Muscle cells redistribute it between intracellular vesicles, the cell surface and transverse tubules. Insulin activates signalling through its receptor and downstream proteins including Akt and TBC1D4. Contraction can recruit transporters through additional signals related to energy demand, calcium and mechanical work, including AMPK and Rac1. These pathways can converge on trafficking. Their relative contributions vary by preparation and time. See [Sylow et al., 2017, review](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:27739515%20AND%20SRC:MED&resultType=core&format=xml) and [the physiology reference, section 8](../BG-SCIENCE.md#L829).
3. **Intracellular demand.** Glucose arriving in the cell can be phosphorylated, oxidised or stored. Working muscle can also use its own glycogen. The energy cost of a workout therefore does not determine how much glucose must come from the circulation. A short-lived increase in a model compartment cannot automatically be interpreted as oxidation or glycogen synthesis.

These steps explain why a shared transporter, partly distinct triggers and a greater-than-additive whole-body response can coexist. Each observation refers to a different level of organisation.

### 4.2 Are the transporter pools independent?

| Experiment | Observation | Inference boundary |
|---|---|---|
| [Ploug et al., 1998, rat soleus, Table I](https://pmc-oa-opendata.s3.amazonaws.com/PMC2141761.1/PMC2141761.1.pdf) | Mean surface immunogold labels per 10 µm of plasma membrane were 1.7 at baseline, 12.6 with insulin, 14.7 with contractions and 23.1 with both. | The baseline-corrected additive expectation is 12.6 + 14.7 − 1.7 = 25.6. The authors described approximate additivity. The means do not demonstrate equivalence or identify every vesicle. |
| [Lemieux et al., 2000, indexed abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:10868933%20AND%20SRC:MED&resultType=core&format=xml) | Contraction recruited transporter-containing material associated with both recycling endosomes and an insulin-responsive storage compartment in rat muscle. | Partial overlap is plausible. Responses differed between surface and transverse-tubule membranes. Abstract evidence cannot locate a combination-only reserve in people. |
| [Knudsen et al., 2020, human muscle biopsies](https://pmc-oa-opendata.s3.amazonaws.com/PMC7240215.1/PMC7240215.1.pdf) | Four hours after one-legged exercise, GLUT4 distribution differed from the rested leg. Subsequent insulin stimulation elicited greater surface recruitment in the previously exercised leg. | Evidence for recovery and later sensitisation. Insulin was administered hours after exercise, so this cannot quantify the effect during the ride. |

**The proposed third reserve.** Demonstrating a compartment mobilised only by the combination would require tracking a distinct population under basal, insulin-only, contraction-only and combined conditions, with comparable stimulation and measurement times. More glucose leaving the blood supplies no such localisation. A functional interaction can occur without a third reserve. The studies above leave the existence of such a reserve unresolved.

### 4.3 Adenosine as a possible contributor

Adenosine can influence vascular delivery and local responses to insulin and contraction. A receptor intervention can therefore change measured uptake through more than one pathway. Two animal preparations and two human exercise protocols give different answers to related questions.

| Source and preparation | Observation | Relevance to an additional model term |
|---|---|---|
| [Vergauwen et al., 1994, perfused rat hindlimb](https://www.jci.org/articles/view/117104) | Receptor antagonism reduced uptake when insulin and electrically induced contractions occurred together. The results implicate A1 receptors in this preparation. | Supports a possible interaction. The tissue preparation, flow conditions and insulin concentration differ from cycling in T1D. |
| [Han et al., 1998, isolated rat muscles](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:9792534%20AND%20SRC:MED&resultType=core&format=xml) | Removing adenosine or blocking its action reduced responses to insulin alone, contraction alone and both. | The response need not be selective for combined stimulation. An extra term only during simultaneous exposure could misrepresent the result. |
| [Raguso et al., 1996, trained cyclists](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:8781304%20AND%20SRC:MED&resultType=core&format=xml) | In seven cyclists exercising for 30 minutes at about 75% of maximal oxygen uptake, glucose uptake was lower with theophylline. Plasma glucose and estimated muscle glycogen breakdown were higher. | Human support for a possible contribution to fuel selection. Insulin was not varied factorially, so the insulin-dependent part cannot be isolated. |
| [Heinonen et al., 2012, knee extension](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:22129615%20AND%20SRC:MED&resultType=core&format=xml) | The indexed report describes increased uptake during adenosine infusion at rest and no detectable effect of local aminophylline on substrate use during low-intensity exercise. | Exercise mode, workload and intervention differed. An undetected effect here does not establish zero effect in cycling. |

**What would change the recommendation?** An insulin-by-activity contrast under comparable glucose, work and insulin exposure, with evidence of a change in that contrast under receptor modulation. Measurements of flow and extraction would help distinguish delivery from cellular transport. No retrieved study identifies the magnitude of an extra receptor-dependent effect for small insulin differences in T1D. Applying a percentage inhibition from a rat experiment to total simulated glucose uptake would mix species, denominators and mechanisms. The drug comparisons are research evidence only.

## 5. The 1981 experiment as a demanding comparison

[DeFronzo et al., 1981, Tables I and II](https://www.jci.org/articles/view/110399) used six healthy men in the three principal protocols. Four other men contributed the additional leg measurements. The first six completed a resting insulin infusion, cycling alone and a lower insulin infusion with cycling at minutes 60–90. The workload was approximately 40% of estimated maximal oxygen uptake. The insulin plateau was about 115 mU/L at rest and 77 mU/L during combined exposure.

| Whole-body measure, mg/kg/min | Study | Current model | Model adjusted to the resting arm only |
|---|---:|---:|---:|
| Insulin alone, minutes 60–90 | 8.73 | 9.90 | 8.73 |
| Increment during cycling alone | 1.43 | 1.46 | 1.46 |
| Insulin with cycling | 15.06 | 9.94 | 8.97 |
| Combined minus the preceding two rows | +4.90 | −1.42 | −1.22 |

The human exercise-only increment came from net splanchnic glucose output above baseline during stable blood glucose. The model uses the increase in glucose needed to maintain a fixed concentration against a resting twin. Its similar value has a different origin, with about 1.41 mg/kg/min more consumption and 0.05 more peripheral accumulation and no extra endogenous output. Substituting 1.43 directly still gives a model excess of −1.39. The insulin arms compare glucose infusion requirements.

1. **Time course.** In the combined arm the study rose from 13.32 to 16.81 mg/kg/min across the two 15-minute cycling periods, then fell to 12.65 and 10.56 during recovery. The model gave 8.84, 11.03, 11.06 and 11.38. The recovery mean looks similar because the trajectories cross.
2. **Unequal exposure.** The 4.90 is a descriptive calculation from the published means. When both high-insulin arms in the simulator instead use 77 mU/L and all arms use the same glucose target, the interaction is +0.35 mg/kg/min. It rises from +0.12 in the first half to +0.58 in the second and +1.27 during recovery. The study lacks the matched arm needed to infer an exact target for this comparison.
3. **Regional evidence.** In the four additional men, leg blood flow rose from 0.41 to 3.23 L/min, leg uptake from 106 to 604 mg/min and extraction fell from 33% to 21% between the insulin-only period and cycling. This makes delivery a serious candidate. A correlation with flow cannot establish a unique cause. The exercise-only leg column used different participants.

[Detailed reconstruction, assumptions and checks](2026-12-18_defronzo-cardio-review.md) · [Time windows and model variants](artifacts/2026-12-18_insulin-meal/defronzo.json)

## 6. What the current simulator actually computes

### 6.1 Mechanism map

| Process | Implementation | Consequence for interpretation |
|---|---|---|
| Insulin entering the circulation | [Rapid depot and heart-rate factor](../../js/hovorka.js#L595), [basal depot](../../js/hovorka.js#L796) | Exercise can change exposure after a prior injection. A fixed plasma insulin test removes that route. This factor does not represent capillary exchange in working muscle. |
| Insulin action in peripheral tissue | [Muscle targets](../../js/hovorka.js#L542), [action delays](../../js/hovorka.js#L767) and [exercise sensitivity](../../js/physiology-engine.js#L2701) | Exercise lowers the effective half-response concentration. The muscle response saturates. Transport and disposal approach their targets with different delays. |
| Contraction | [Plasma-to-tissue fluxes](../../js/hovorka.js#L675) | A separate direct glucose removal term scales with the filtered work signal and current glucose concentration. Its formula contains no explicit insulin concentration. |
| Endogenous production | [Model source term](../../js/hovorka.js#L673) | The engine combines stress-related drive and delayed hepatic insulin action with a floor at zero. At the tested medium workload this produces almost no exercise-specific rise. |
| Peripheral glucose compartment | [Transport, return and disposal](../../js/hovorka.js#L680) | Transfer out of plasma can precede consumption. The second compartment is a mathematical pool. Its increase does not demonstrate glycogen synthesis or GLUT4 recruitment. |
| Sensor | [Delayed sensor state](../../js/hovorka.js#L777) | The model's continuous sensor state, displayed sample and plasma value can differ at the same clock time. |

The muscle target is proportional to `I^n / (I^n + (EC50 / sensitivity)^n)`, with default n = 1.5 and EC50 = 55 mU/L. The transport and disposal action rates are 0.006 and 0.06 per minute. For a sustained step these correspond to time constants of roughly 167 and 17 minutes, **not** to measured GLUT4 trafficking times or a delay before anything happens. The separate work signal has a faster response. There is already an exercise–insulin interaction in the mathematical model.

### 6.2 Four tests that at first appear to disagree

1. **Common history before the injection.** Starting glucose at injection was 7, 9 or 11.7 mmol/L. Three game intensities and six intervals to exercise gave 54 comparisons of a simulated 0.5 U pulse versus no pulse, with no meal. Plasma glucose fell more during exercise in 39 of 54. The additional fall exceeded that at rest in 18, all at the two earliest intervals. Time of injection changes the subsequent starting state. This grid gives no clinical switching time.
2. **Similar sensor level and trend at exercise onset.** We could match 33 of 36 pairs under the predefined constraints. The higher-insulin arm showed greater lowering beyond rest in all 33 at exercise stop and 29 of 33 twenty minutes later. At the middle sensor target, one comparison used 15.41 g more prior carbohydrate to achieve the match. The resulting 0.219 mmol/L interaction at minute 43 reflects both histories. All three 180-minute, 13.1 mmol/L target pairs were unmatched and remain excluded.
3. **Fixed plasma insulin and initially fixed glucose.** The four-arm calculation in section 2 gave −0.090 mmol/L. With both glucose and insulin held throughout exercise, direct contraction accounted for 33.064 of 35.408 mmol of additional glucose required over 30 minutes at 8 mU/L, or 93.4%. At 10 mU/L the direct term was unchanged, while total replacement increased by 0.854 mmol. Of that difference 0.609 mmol was increased consumption and 0.245 mmol was net peripheral accumulation. These are integrated quantities in the simulator, not percentages of uptake in a human muscle.
4. **Lunch followed by cycling.** The paired model runs used 55 or 70 g carbohydrate, two carbohydrate profiles, three starting glucose levels, three carbohydrate ratios and three intensities. The comparison was full versus half of the simulated meal bolus 90 minutes before exercise. Meal composition beyond reported carbohydrate and the virtual profiles were assumptions. No rescue food was simulated. This large exposure contrast addresses a different question from the small pulse experiment.

#### New breakdown by intensity after lunch

The counts below were recalculated from [all 108 paired meal comparisons](artifacts/2026-12-18_insulin-meal/comparison.json). Each count gives the number of settings meeting the condition when more insulin was given.

| Game intensity | Lower at exercise onset | Lower minimum | Greater fall during exercise | Extra fall exceeded effect at rest |
|---|---:|---:|---:|---:|
| Low | 36/36 | 36/36 | 34/36 | 0/36 |
| Medium | 36/36 | 36/36 | 12/36 | 0/36 |
| High | 36/36 | 36/36 | 0/36 | 0/36 |
| **All settings** | **108/108** | **108/108** | **46/108** | **0/108** |

The higher-insulin arm started 2.35–3.64 mmol/L lower. The direct contraction term scales with glucose, so a lower starting concentration can mechanically reduce the absolute amount removed during exercise. The interaction ranged from −1.94 to −0.43 mmol/L. At higher intensity a lower minimum coexisted with a smaller fall in all 36 settings. The grid crosses model assumptions, not independent people. Its frequencies cannot be interpreted as event probabilities. Testing whether the glucose scaling explains the pattern requires its own controlled comparison.

#### Timing in one common-history example

At 9 mmol/L **at injection**, medium cardio for 30 minutes. Units are mmol/L. Positive values mean greater lowering with more insulin.

| Interval between pulse and cardio | Start with extra insulin | Extra fall in cardio | Extra fall at rest | Interaction |
|---|---:|---:|---:|---:|
| 15 min | 9.00 | +0.216 | +0.146 | +0.070 |
| 30 min | 8.96 | +0.291 | +0.250 | +0.041 |
| 60 min | 8.72 | +0.281 | +0.352 | −0.071 |
| 90 min | 8.38 | +0.130 | +0.327 | −0.197 |
| 120 min | 8.06 | −0.051 | +0.248 | −0.299 |
| 180 min | 7.66 | −0.322 | +0.091 | −0.413 |

See the [interactive four-arm trajectories](artifacts/2026-12-18_insulin-meal/cardio.html) for the corresponding time courses. A smaller fall after a late start does not imply a higher glucose minimum or lower personal risk.

### 6.3 What was tried in isolated model copies

Each T1D column uses the conditions, order and units in section 3.3. The second column uses mg/kg body weight/min. The third uses the positive-fall convention of section 2. These columns are intentionally kept separate. The studies do not provide a common error scale.

| Variant | 1981 combined | Extra fall beyond rest, mmol/L | T1D ΔRd, 20 and 5.5 | T1D ΔRd, 60 and 5.5 | T1D ΔRd, 20 and 10 |
|---|---:|---:|---:|---:|---:|
| Human comparators | 15.06 | Unmeasured | 40.2 | 70.4* | 42.3 |
| Current | 9.94 | −0.090 | 37.3 | 66.9 | 67.8 |
| Remove exercise sensitivity shift | 9.47 | −0.129 | 22.4 | 38.1 | 40.8 |
| Double increase in sensitivity | 10.21 | −0.056 | 49.7 | 79.2 | 90.4 |
| Faster exercise increment, 5-minute time constant | 13.11 | +0.094 | 66.7 | 117.4 | 121.3 |
| Increment applied within one time step | 14.03 | +0.124 | 70.4 | 121.0 | 127.9 |
| Additional insulin-dependent term fitted to 15.06 | 15.06 | +0.044 | 58.2 | 128.8 | 105.8 |
| Additional term fitted to the 4.90 excess | 16.88 | +0.084 | 65.6 | 150.8 | 119.3 |

\* See the interval discrepancy in section 3.3. The two other T1D conditions also argue against either fitted term.

1. **Faster kinetics.** Only the increment caused by the exercise sensitivity shift was accelerated. About 53% of the apparent improvement in the combined glucose requirement came from greater accumulation in the peripheral compartment. Recovery demand rose to 13.90 against 11.60 measured. A faster response changes the sign of the small-insulin test but also raises the overall exercise effect.
2. **Extra transport.** The trial multiplier on the direct term was `1 + c × I^1.5 / (55^1.5 + I^1.5)`. The fitted coefficients 5.73 and 7.76 were chosen to reproduce different 1981 targets. Neither coefficient represents adenosine concentration, receptor occupancy or a measured transporter pool. The conflicting fits illustrate why fitting one mean is insufficient.
3. **Supply and high-glucose scaling.** In [the earlier production experiment](2026-12-18_insulin-meal-cardio-review.md#experiments-on-isolated-copies), a prescribed exercise source changed ΔEGP to +18.8, +2.8 and +8.5. It used the human means in its design and bypassed substrate accounting. Reducing the high-glucose contraction response separately lowered the third ΔRd from 67.8 to 58.4. Combining both changes still left the small-insulin interaction at −0.033 mmol/L. Neither test establishes a new production law.
4. **Resting kinetics and exposure.** The [sustained-insulin comparison](artifacts/2026-12-18_insulin-meal/sustained.md) estimated 7.66 mg/kg/min before exercise versus about 4.4 in Shetty under the chosen assumptions. Matching this endpoint by lowering global sensitivity worsened other endpoints. In [the depot controls](2026-12-18_insulin-meal-cardio-review.md#experiments-on-isolated-copies), removing heart-rate effects on rapid or basal absorption altered free trajectories and had no effect when plasma insulin was imposed. Separate exposure from response before changing either.

## 7. Competing hypotheses and how to distinguish them

A mechanism can be well supported in biology while the need for an additional simulator term remains unclear. Each proposed test should have a result that could count against it.

| Hypothesis | Discriminating observation | Implication for the next model experiment |
|---|---|---|
| 1. Insulin from a depot reaches plasma at the wrong time | The discrepancy shrinks when an observed plasma insulin curve replaces the absorption model. | Compare concentration, onset and exposure before adjusting muscle action. A discrepancy under imposed insulin requires another explanation. |
| 2. A lower starting concentration limits the glucose-scaled contraction term | The difference between insulin arms shrinks when glucose is fixed across all four arms, especially at higher exercise intensity. | Cross glucose and insulin at the same workload. Inspect the direct flux separately. Preserve the observed effect of glucose on availability. |
| 3. Resting insulin action drifts into the exercise window | Glucose requirement rises in an equally long resting run. | Fit the resting time course first. A better exercise endpoint driven by excess resting action counts against the change. |
| 4. Blood flow or access to active muscle changes early | Early uptake increases alongside flow, possibly with lower fractional extraction. | Compare flow, extraction, plasma removal and storage. Extra uptake when delivery is matched would require an additional process. |
| 5. Contraction removal and delayed insulin action are distributed poorly over time | Early underprediction coexists with excessive late or recovery demand. | Compare redistributing the existing response in time with adding new uptake. Track total consumption and compartment changes separately. |
| 6. Endogenous production does not respond sufficiently at low insulin | Calibrated low-insulin turnover shows increased production despite similar glucose. | Test workload-dependent supply against more than one study. Account for glycogen and gluconeogenesis, prior exercise and existing stress terms. |
| 7. Adenosine modifies the joint response | A receptor-dependent change remains in the insulin-by-work contrast after accounting for flow and fuel selection. | Estimate only the residual effect beyond processes already represented. Present evidence does not determine a coefficient. |
| 8. A distinct GLUT4 reserve is recruited only by both signals | Direct cellular localisation identifies that reserve in the combined condition after both single conditions have been measured. | Retain as an open mechanistic question. Whole-body glucose curves cannot identify the reserve. |

### Proposed order of work

1. **Agree on the target, item 51.** Predefine the primary T1D comparison, concentrations, workload and time windows. Report blood and sensor outcomes separately. Record start, slope, nadir, fall, recovery and the resting contrast for each insulin level. Treat the absence of a human counterpart to the 8 versus 10 mU/L test as a gap. Do not prescribe its sign by design.
2. **Separate exposure and resting action, item 52.** Use time-resolved insulin concentrations, a no-exercise twin and a sufficiently long baseline. Check the first 15 minutes, second 15 minutes and recovery separately. Use the same insulin exposure between active and resting runs within each paired level.
3. **Constrain uptake and production jointly, item 52.** Compare a redistribution of the existing exercise response with explicit delivery and an exercise-dependent production term in separate copies. Check glucose conservation, non-negative pools, high-glucose behaviour, transitions between exercise types and recovery. Reject solutions that depend on increasing an unaccounted source or on unbounded temporary storage.
4. **Evaluate molecular detail, item 53.** Introduce an additional biological parameter only if it resolves a reproducible residual across protocols and can be constrained independently. Prefer the simpler description when observed outputs cannot distinguish mechanisms.
5. **Validate on separate observations.** Reserve a new cohort or a genuinely unseen protocol before fitting. Check both low and high insulin exposure and glucose, fasting and fed states, steady cardio, resistance and intervals. Preserve results for small activity, interrupted exercise and post-exercise sensitivity. Choose tolerances from study uncertainty and protocol comparability before evaluation. No fixed clinical acceptance band can be inferred from these exploratory grids.

## 8. Evidence trail, reproducibility and decisions

### Reading coverage

1. **Original studies inspected.** This is a focused synthesis of the project reviews and selected source passages, with a new breakdown of the simulated meal and timing comparisons. Original PDF pages were used for DeFronzo, Vergauwen, Ploug, Knudsen, Pemberton and Lahouel. HTML articles or their relevant methods, tables and results were consulted for T1DEXI, Yardley, Young, Shetty, Nguyen, Petersen and the two Romeres publications. This is not a systematic review of every paper in the field.
2. **Abstract boundaries.** The relevant claims from Lemieux, Han, Raguso and Heinonen rely on indexed abstracts. The Sylow review supplies mechanistic context. Some primary links use Europe PMC's indexed XML record when that was the reliably accessible local route. Availability of a full article in the archive and verification of any particular assertion are separate.
3. **Overlap and reuse.** Pemberton reused T1DEXI data. The two Romeres reports analyse the same experimental series. Several outcomes have already informed development or hypothesis selection. A fitted comparison, exploratory verification and independent validation answer different questions.
4. **Prior records.** See the [earlier cardio review and source record](2026-12-18_insulin-meal-cardio-review.md#reproduction-and-evidence-record), [GLUT4 source review](2026-12-18_codex_science-corrections.md#does-concurrent-exercise-and-insulin-stimulation-mobilise-a-third-glut4-pool) and [1981 reproduction and private source hashes](2026-12-18_defronzo-cardio-review.md#5-reproduction-records-and-decision). Private articles remain under `docs/references/` with corresponding records in the sibling knowledge base. The underlying data tables for this report are [comparison.json](artifacts/2026-12-18_insulin-meal/comparison.json) and [defronzo.json](artifacts/2026-12-18_insulin-meal/defronzo.json).

### Reproduction on the development branch

The local tree based on `b2780bd` contained uncommitted changes. The engine SHA-256 was `7cd27f92d030fdd9b7edd9ebc8b01a54e0c3d4eee285a6295bd3116ee725a3ab` and the Hovorka core SHA-256 was `68f3f59cd34103208825d9ab7c14e6c4730dd86da2b9a8892022107d65760ef7`. The [paired arm calculations](../../tests/research/2026-12-18-cardio-insulin.cjs#L91) establish the endpoints. Run these commands from the simulator root.

```text
tests/.bin/node.exe tests/research/2026-12-18-cardio-grid.cjs
tests/.bin/node.exe tests/research/2026-12-18-cardio-controls.cjs
tests/.bin/node.exe tests/research/2026-12-18-defronzo-exercise.cjs --compact
```

1. The [exercise grid](../../tests/research/2026-12-18-cardio-grid.cjs) has two time steps for the same-history and matched-sensor comparisons. Use 0.125 minutes for the displayed counts. The largest differences on halving the time step were 0.00195 mmol/L or less for the plasma interaction and 0.00094 or less for the matched sensor interaction. This convergence check does not apply to the single-step-size lunch grid.
2. To reproduce the new lunch counts from the grid output, group the 108 entries in `meal` by intensity. For each row compare `full[0] < half[0]` for start, `full[2] < half[2]` for minimum, `full[1] < half[1]` for a larger fall and `net < 0` for extra lowering beyond rest. The stored JSON uses signed changes. The breakdown uses the game's intensity labels. Neither the 108 scenarios nor repeated time steps are independent participants.
3. The [controls](../../tests/research/2026-12-18-cardio-controls.cjs) check fixed insulin, depot effects and peripheral storage. The [1981 replay](../../tests/research/2026-12-18-defronzo-exercise.cjs) reconciles glucose flows, checks time windows and includes 30 main configurations and nine comparisons against T1D turnover data. All three calculations were rerun for this synthesis. A reproducible discrepancy remains a discrepancy.

### Decision log, 18 December 2026

1. **✅ FIKSET, report and traceability.** The requested synthesis, Danish reading guide and open project items 51–53 are recorded locally. Existing item 17 covers sustained insulin action and item 38 covers very short post-meal activity. They remain open in their own right.
2. **⚠️ DELVIST, explanation.** More insulin can lower the nadir while other processes determine the incremental response. Partial overlap of GLUT4 sources and a functional interaction are plausible at different levels. The available studies cannot separate every mechanism in T1D.
3. **❌ ÅBEN, model decisions.** No new physiological law, receptor term, change in game parameters or user-approved calibration follows from this report. Reopen when a decision is made on the endpoints, new matched measurements become available or the engine changes. No commit, push or release was made for this synthesis.
