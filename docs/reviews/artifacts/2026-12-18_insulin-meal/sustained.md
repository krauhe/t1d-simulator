# Sustained insulin at rest and the effect on shorter experiments

18 December 2026 · Follow-up to [S01](../../2026-12-18_model-evidence-review.md) · **STATUS ⚠️ DELVIST.** Local research only. No change to production code or approved calibration.

**Main finding.** At the four measured pre-exercise insulin concentrations the model needs an average of 7.66 mg glucose/kg/min versus 4.4 in Shetty. Even preserving fasting endogenous glucose production throughout the 299 pmol/L experiment leaves 5.79 versus 4.4. The response of peripheral transport and disposal therefore needs attention alongside the very early loss of hepatic production. The result applies to this reference profile. The study cannot identify the responsible parameters in an individual.

## 1. Reproduction and measurement

Run from the repository root. Standard output is JSON. The script writes no files.

```powershell
tests/.bin/node.exe tests/research/2026-12-18-insulin-sustained.cjs
```

[Research script](../../../../tests/research/2026-12-18-insulin-sustained.cjs) lines 16–203 define the inputs, isolated candidates, steady-state check and time-dependent experiment. Lines 204–312 cover protocol controls and external comparisons. Lines 313–447 cover short exposures, exercise, checks and output. SHA-256 prefixes at verification were `79a86f7ac6d1` for the script, `68f3f59cd341` for [hovorka.js](../../../../js/hovorka.js) and `7cd27f92d030` for [physiology-engine.js](../../../../js/physiology-engine.js). Full hashes appear in the output.

1. Use the existing Hovorka state initialization and `step` with the [audit](../../../../tests/scientific-audit.test.cjs) reference of 76 kg, insulin sensitivity factor (ISF) 3 mmol/L/U, sensitivity scale 3/3.75, fasting glucose 5.5 mmol/L. No exercise, food, stress or time-of-day modulation enters the core clamp. Hold insulin at each reported session mean divided by 6 (approximate pmol/L to mU/L). Replace the signed glucose deficit of Q1 each step. Average minutes 90–120. This is a declared proxy for the pre-exercise baseline. The publication does not provide the full infusion series.
2. Glucose infusion rate (GIR) is the amount supplied to maintain the glucose target. Sum replaced mmol, multiply by 180.16 mg/mmol and divide by kg and window duration in minutes. In the absence of food, **GIR = total disposal + renal loss + change in Q1 and Q2 per minute − endogenous glucose production (EGP)**. Total disposal here includes insulin-independent use, x2 × Q2 and any contraction uptake. The checks verify that balance to 1e−8 mg/kg/min. With exact glucose replacement, the Q1 term vanishes. Q2 is a reversible tissue pool.
3. At 299 pmol/L, **7.719 = 6.760 + 0.959 − 0.000** mg/kg/min. GIR rises from 7.34 to 8.08 within that window. Stable plasma glucose coexists with rising tissue glucose. True equilibrium gives 11.855 at the same insulin concentration, verified by 11.853 over the last 30 min of a 24 h calculation. The published baseline is a finite-time comparison.

## 2. Published protocol and sensitivity

Shetty et al. 2021, PMID 33097945. Publisher HTML SHA-256 `e3d412afbb383da1a6a3574bce99d6663d0c4cc1d7fa8749d62e7be0e8c2a2fa`. Checked Table 1, clamp methods, pre-exercise results, Figures 1 and 4A and limitations. Nine participants with T1D, mean weight 76.0 kg, height 1.77 m, repeated sessions. Overnight fast. Eight disconnected pumps on arrival and one used reduced background insulin. Intravenous lispro with a declining initial 10-min prime, then 30 mU/m²/min. Glucose monitored at 5–10 min intervals. Exercise began after at least two hours and at least 30 min of glucose between 5 and 6 mmol/L. Free serum insulin measurements are preferable here to the nominal 300–550 pmol/L target. The study had no tracer separation of EGP and disposal.

| Planned intensity (% peak oxygen uptake) | Resting insulin (pmol/L) | Observed resting GIR | Model GIR | Difference |
|---:|---:|---:|---:|---:|
| 35 | 343 ± 26 | 5.4 ± 1.4 | 8.70 | +3.30 |
| 50 | 299 ± 27 | 4.4 ± 0.8 | 7.72 | +3.32 |
| 65 | 278 ± 31 | 4.3 ± 1.2 | 7.22 | +2.92 |
| 80 | 269 ± 46 | 3.5 ± 0.8 | 7.00 | +3.50 |

GIR throughout is in mg/kg/min. Observations are means ± SEM. The visits are paired, with no significant baseline difference reported between them. The slope across these four means cannot identify an insulin dose–response curve. A nonlinear model at group means need not equal mean individual response. Participant-specific correction factors are unavailable.

**Controls around the 299 pmol/L visit**

1. One-minute versus 0.1-min steps give 7.719 versus 7.721. A simple replacement controller adjusting a continuous infusion every 5 or 10 min gives 7.705 or 7.656. The latter is a sensitivity test. The actual adjustment algorithm and glucose history were unavailable. At targets 5.0 and 6.0 the range is 7.17–8.26. At measured mean ± one SEM of insulin it is 7.08–8.33. Raising the conversion divisor by 15% as a numerical perturbation gives 6.78.
2. Sampling the last 60 versus 10 min of the two hours gives 7.29 versus 7.97. Moving the final 30-min window to end at 150, 180 or 240 min gives 8.41, 8.98 or 9.85. Slower glucose transport activation (`k_a1` halved) yields 5.74 at two hours, twice the rate gives 10.04. Those rate changes preserve the same analytic equilibrium.
3. The IV experiment uses the core's direct appearance term `rapidU_I` in mU/min and plasma clearance `k_e × V_I`. Estimate surface area as √(kg × cm / 3600). A ten-minute exponential decline from four times maintenance gives 46.08 mU/L and GIR 7.30. Using Du Bois area gives 7.28. Varying the initial multiplier from 1 to 8 yields 7.03–7.47. The actual prime magnitude is unknown. Adjusting clearance to reproduce the 49.83 mU/L plateau gives 7.82. Retaining residual model depots after stopping basal delivery at default clearance yields 49.90 mU/L and 8.02. The individual pump and glargine histories remain unknown.
4. Routing the same input through two 55-min subcutaneous compartments instead gives 27.30 mU/L and 2.71, or 31.12 and 3.82 with residual depots. This apparent improvement violates the IV route and misses the measured exposure. At fixed concentration the per-kg result is 7.72 for 64.5, 70, 76 and 87.5 kg. Changing the ISF to 2 or 4 yields 5.10 or 10.71.

## 3. Mechanisms and competing interventions

At 299 pmol/L hold each action state at its original fasting value while the rest responds. Holding x1 (transport) gives GIR 2.90, x2 (disposal) 3.92, both 1.93, or x3 (hepatic inhibition) 5.79. These effects overlap. Transport supplies the Q2 substrate for disposal. Replacing only the muscle targets after initialization with the former linear functions gives 8.03. The current Hill shape alone cannot explain the high result. With all three states fixed, the small 0.00132 residual equals the matched frozen-basal result. This finite initialization drift is retained in the output.

`applyCandidate(h, options)` operates on a fresh instance before initialization. Calculate the original equilibrium plasma insulin B at 5.5 mmol/L for the profile. For ISF 3 it is about 8.08 mU/L. Preserve all three targets there, retaining action time constants and the existing exercise modifiers.

1. **Peripheral.** Change the common muscle Hill half-response K from 55 to 35 mU/L. Rescale each maximum by the old Hill fraction at B divided by the new fraction at B. This compresses the high-concentration response while retaining basal action. The 35 value is an existing implementation reference concentration, used here to probe the shape.
2. **Hepatic.** At neutral modifiers the current x3 reaches unity near 24 mU/L. Replace its linear target with a saturating Hill curve of exponent 1.5 and half-response `B × ((1−a)/a)^(1/1.5)`, where a is original x3 at B. Multiply by the existing amplitude modifier. The exponent is exploratory. For the reference profile this retains nearly the original slope near B. Varying the exponent from 1 to 2 changes the predicted Donga residual EGP ratio from 0.584 to 0.269.
3. **Joint and single-profile alternatives.** Combine both changes. For illustration fit K alone to pooled resting GIR 4.4. Separately fit the unchanged model's ISF to that one observation. The latter represents a different fictional profile. Neither is an independent validation of the fit.

| Experiment | Mean Shetty GIR | GIR at 299 pmol/L in equilibrium | Donga EGP fraction | Snaith low EGP | Snaith high GIR |
|---|---:|---:|---:|---:|---:|
| Study comparison | 4.40 | unavailable | 0.352 | ≈0.741 | ≈7.77 |
| Current | 7.66 | 11.85 | 0.009 | 0 | 13.49 |
| Hepatic | 7.25 | 11.52 | 0.407 | 0.705 | 13.32 |
| Peripheral | 5.46 | 7.59 | 0.009 | 0 | 7.91 |
| Joint K 35 | 5.06 | 7.25 | 0.407 | 0.705 | 7.74 |
| Joint fitted K 29.71 | 4.40 | 6.03 | 0.407 | 0.705 | 6.34 |
| Current fitted ISF 1.71 | 4.40 | 5.56 | 0.609 | 0.932 | 6.78 |

**Independent endpoint checks.** Neither comparator entered either numerical fit. The choice of hypotheses was informed by these studies. There was no blinded validation.

1. Donga et al. 2010, PMID 20357381, XML SHA-256 `c947b3c5543141382d23d821aa735fb615d7a5a688270aaae72b98246931f651`, methods and Table 1, seven T1D participants after normal sleep. Fasting glucose 7.2, clamp glucose 5.1 mmol/L, insulin 24.0 mU/L. Tracer EGP fell from 17.6 to 6.2 µmol/kg lean mass/min during the final 30 min of a 180-min clamp. Disposal was 25.5 and GIR 19.0 in the same units. The table compares ratios of group means to avoid assuming lean mass. EGP divided by disposal was 0.243 versus 0.005 in the current model and 0.261 with joint K 35. A lower-ISF profile fitting Shetty gives 0.516. The model resets glucose at the start and holds measured insulin. A separate IV replay of 80, 40 and 20 mU/m²/min for 5, 5 and 170 min on the reference body predicts 30.72 mU/L. This exposure error matters.
2. Snaith et al. 2025, DOI 10.1038/s41467-025-65951-1, PDF SHA-256 `35f3c25fe26f48a1a079d4fb4031807a6e4af03ac7b236e8fb22b4a694385734`, pp. 2–5 and 10–11, baseline comparison before randomization. In 40 adults with T1D the low-dose EGP and high-dose GIR were 5.9 and 61.9 µmol/kg fat-free mass/min. Approximate body-weight rates multiply by 0.18016 and by 55.4/(55.4+24.1) from Table 2. Use BMI 26.3 for approximate height and Du Bois area. Following basal equilibration run 120 min of IV 20 mU/m²/min, then 2 min each at 240 and 120 followed by 116 min at 60. Target 5.5 mmol/L. Average the last 30 min of each stage. The first stage starts from model basal without reproducing washout. The article's high-phase duration can shift the endpoint by four priming minutes.
3. The near match for joint K 35 is conditional. Predicted plateaus are 29.5 and 88.5 mU/L. Figure 1B suggests higher exposure. Figure 1F's plotted scale and labels are difficult to reconcile with the text, so the numerical comparison uses the Results paragraph. No graph points were digitized. Varying clearance to yield high plateaus of 100, 130 and 160 mU/L gives high GIR 8.17, 8.99 and 9.53 with joint K 35 versus 14.64, 17.01 and 18.72 currently. Measured concentrations paired with tracer output are needed before selecting a curve.

## 4. Consequences and decision

For the three shorter tests run the full engine for 300 min from 14:00, 70 kg, seed 42, carbohydrate ratio 10 g/U. Disable dawn, variability, noise, sleep disruption, glucotoxicity and fatty-acid resistance. Retain the stress response. Compare each input with a separate run omitting only the rapid bolus. Report the maximum paired glucose difference for 1 U from 8 mmol/L, absolute glucose at minute 180 after a 45 g carbohydrate, 15 g protein, 10 g fat meal with a fixed 4.5 U model input from 5.5, and minute 60 after 1 U at the start of medium cardio from 10. These are sensitivity probes. For the separate subcutaneous clamp comparison see [bolus analysis](bolus.md).

| Experiment | 1 U difference | Meal at 180 min | Cardio at 60 min | Extra GIR versus prior rest | Extra GIR versus concurrent rest |
|---|---:|---:|---:|---:|---:|
| Current | 2.72 | 5.04 | 3.57 | 3.75 | 2.96 |
| Hepatic | 2.65 | 6.38 | 3.65 | 3.80 | 2.96 |
| Peripheral | 2.66 | 5.91 | 3.79 | 2.75 | 2.35 |
| Joint K 35 | 2.59 | 7.39 | 3.87 | 2.79 | 2.35 |
| Joint fitted K 29.71 | 2.55 | 7.84 | 3.97 | 2.55 | 2.22 |
| Current fitted ISF 1.71 | 1.69 | 8.71 | 4.07 | 2.65 | 2.44 |

The first three columns use mmol/L. For the last two use a separate 76 kg clamp with fixed insulin 299 pmol/L and 40 min of medium cardio starting at minute 120. Glucose remains 5.5 mmol/L. Shetty's 50% trial reports **3.0 ± 0.4 mg/kg/min above preceding rest**. Subtracting simultaneous rest instead removes continued insulin activation. In the current model resting GIR rises from 7.72 to 8.51 across those windows without exercise. The apparent agreement of 2.96 with 3.0 involves different denominators. Figure 4A also shows a rise in insulin during exercise despite fixed infusion. The model's medium workload has no exact mapping to this participant group.

**Recommendation.** Continue testing separate hepatic suppression and peripheral saturation with comparable insulin exposure. Constrain transport timing with repeated samples during the first hours, then check a longer plateau, short boluses, meal curves and exercise against separate data. Keep the current calibration pending those comparisons. The joint experiments expose trade-offs. Fitting the reference ISF alone changes the intended profile and worsens the relative hepatic result. The revised constants have no clinical approval or treatment interpretation.

**Verification.** All numerical checks passed, including finite states, mass balance, equal basal targets, time-step convergence in the reference experiment and rechecking the original after instance-local changes. Across the six rows, 0.1-min steps shift the 299 pmol/L GIR by less than 0.003 mg/kg/min. Half-minute steps shift meal BG at 180 min by less than 0.02 mmol/L and extra exercise GIR by less than 0.02 mg/kg/min. The published comparisons remain open.
