# Subcutaneous rapid insulin without a meal

18 December 2026 · ⚠️ DELVIST · Exploratory replay of one crossover study. The research script changes fresh objects in memory. Five diagnostic alternatives examined. No production change or proposed treatment guidance.

**Finding.** At 0.2 U/kg the model reproduces the total mass of glucose infused within 0.2%, yet delivers 2.54 times the measured first-half-hour insulin exposure and requires 26% more glucose by two hours. At 0.4 U/kg the two-hour excess reaches 42%. Changing the measurement schedule, integration step or withdrawal of background insulin leaves the main discrepancies in place. None of the single changes preserves agreement across doses, windows and endpoints.

## 1. Reference and scope

Heise et al., *Clin Pharmacokinet* 2017, 56, 649–660 (PMID 27878566, PMC5425492), Methods on dosing, clamp, assays and endpoints, Results for Figs 4–7, [Online Resource 1](https://pmc-oa-opendata.s3.amazonaws.com/PMC5425492.1/40262_2016_473_MOESM1_ESM.pdf), Fig. S1 p. 2, imputation p. 4, absolute means in Tables S2–S3 pp. 5–8. Original HTML and figure images checked, including the supplementary PDF page images. The supplement returned HTTP 200 on the local PC with matching title and tables.

1. The double-blind, randomised crossover study treated 46 adults with T1D, 43 completing, mean weight 77.4 kg, mean age 44 years, 76% male, all White. Novo Nordisk funded it. Morning lower-abdominal pen injections of 100 U/mL followed overnight fasting with limited rescue carbohydrate allowed. Each formulation had three doses, the middle one repeated three times. The numbers below are adjusted least-squares means. The printed confidence intervals for treatment ratios do not give uncertainty limits for the individual columns.
2. Use the conventional **insulin aspart** column (NovoRapid). [Implementation](../../../MODEL-IMPLEMENTATION.md) lines 421, 592 and 3359–61 describe generic rapid insulin and cite NovoRapid as an example. The 55 min time constant locates the absorption-rate peak. Plasma and glucose-effect peaks follow later. Even the faster formulation at 0.2 U/kg has a 30 min exposure of 53.7 and total 727.4 pmol·h/L. Relabelling the simulation would leave both discrepancies.
3. [BG-SCIENCE](../../../BG-SCIENCE.md) lines 735, 742 and 769–770 and the [dashboard review](../2026-12-18_dashboard/core.md) already discuss Heise. Original calibration use is uncertain. This analysis chose hypotheses after reading the study and fitted one exposure scale to its middle dose. All three dose comparisons are exploratory. Multiple arms of one trial provide no independent replication.

## 2. Protocol and endpoint matching

1. **Pharmacokinetics (PK).** The study measured free serum aspart by specific ELISA after polyethylene glycol precipitation. First appearance was 10 pmol/L. The investigators modelled concentrations before quantification and extrapolated the terminal slope to 12 h. We use 6 × (total plasma insulin − basal shadow insulin) in pmol/L, assuming 6 pmol/mU and no antibody binding or assay error. We interpolate crossings, integrate dense samples by trapezoids and continue PK to 720 min. Resampling at the published blood-draw times alone changes the middle-dose peak from 63.3 to 65 min and 30 min exposure from 65.33 to 65.28 pmol·h/L. This omits censoring, imputation and estimation noise.
2. **Pharmacodynamics (PD).** In the study, intravenous (IV) regular insulin or glucose stabilised blood glucose at 5.5 mmol/L, with at least one stable hour without glucose infusion before injection. Staff reduced IV insulin after injection and stopped it when glucose fell 0.3 mmol/L. This defined action onset and triggered glucose infusion. The study recorded glucose infusion rate (GIR) every minute. Total effect extends through the last positive GIR. A local polynomial smoother with span 0.1 applies only to peak and half-peak summaries.
3. **Approximation.** A fasting 77.4 kg model (ISF 3 mmol/L/U, ICR 10 g/U) starts from its steady state at 5.5. No meal, activity, exercise history, clock, stress or random effects enter the isolated loop. Preserve circulating background insulin and actions, remove subcutaneous basal depots and taper IV input linearly from 0.13376 mU/kg/min to zero over 25 min or at onset, whichever comes first. After onset replace ongoing loss and restore the deficit over a 5 min time constant, adding glucose only. Use plasma glucose, accumulate raw infused mass each minute, and smooth minute GIR locally with quadratic tricube weights for peak summaries. Stop at 12 h or first minute above 11.1 mmol/L after 30 min without infusion. The study required a persistent elevation. Individual pre-dose histories, taper schedules and the exact ClampArt controller are unavailable.

## 3. Observed dose pattern

Pairs give **study / simulation** at 0.1 min steps. AUC denotes area under the curve from injection. Times are minutes.

| Endpoint | 0.1 U/kg | 0.2 U/kg | 0.4 U/kg |
|---|---:|---:|---:|
| Appearance | 10.0 / 4.50 | 8.8 / 3.07 | 7.3 / 2.13 |
| Rising half-peak insulin | 29.9 / 20.13 | 32.0 / 20.13 | 36.1 / 20.13 |
| Peak insulin time | 65.7 / 63.3 | 72.1 / 63.3 | 75.2 / 63.3 |
| Peak insulin (pmol/L) | 154.9 / 187.3 | 287.3 / 374.5 | 691.4 / 749.1 |
| Insulin AUC 30 min (pmol·h/L) | 17.4 / 32.7 | 25.7 / 65.3 | 49.4 / 130.7 |
| Insulin AUC 12 h (pmol·h/L) | 330.4 / 471.0 | 703.8 / 942.0 | 1737.1 / 1884.0 |
| Action onset | 24.8 / 26.87 | 22.8 / 20.34 | 21.7 / 16.17 |
| Peak GIR time | 116.6 / 99 | 131.9 / 118 | 162.7 / 140 |
| Peak GIR (mg/kg/min) | 4.2 / 4.37 | 7.3 / 8.23 | 10.0 / 13.61 |
| Glucose by 30 min (mg/kg) | 23.6 / 7.5 | 26.4 / 29.8 | 30.9 / 59.1 |
| Glucose by 120 min (mg/kg) | 315.7 / 342.3 | 503.2 / 632.2 | 675.6 / 962.1 |
| Total infused glucose (mg/kg) | 656.1 / 589.4 | 1391.1 / 1389.5 | 2410.2 / 2671.6 |

At rest the two equal depot time constants and fixed clearance give one concentration shape at every dose. The first 30 min account for 6.93% of simulated exposure versus 5.27%, 3.65% and 2.84% using ratios of study means. A constant unit conversion or exposure multiplier cancels here. The model's log-dose slope for total exposure is exactly 1. Heise reports 1.20 (95% CI 1.14–1.25) for conventional aspart and 1.08 (1.00–1.16) for its peak concentration. Evidence for curvature in total exposure is stronger than for the peak.

## 4. Single changes and consequences

At 0.2 U/kg. PK AUC in pmol·h/L, GIR integrals in mg/kg, time in minutes. The last column is a separate full-engine contrast in mmol/L after four hours, control minus 1 U at initial glucose 9 with ongoing basal, matched kinetics and no IV glucose.

| Arm | PK peak time | PK AUC 30 | PK AUC 720 | GIR peak time | Glucose 120 | Glucose total | 1 U plasma contrast |
|---|---:|---:|---:|---:|---:|---:|---:|
| Study | 72.1 | 25.7 | 703.8 | 131.9 | 503.2 | 1391.1 | — |
| Original | 63.3 | 65.3 | 942.0 | 118 | 632.2 | 1389.5 | 2.48 |
| tau65 | 73.1 | 49.0 | 941.8 | 128 | 541.7 | 1388.8 | 2.35 |
| lag5 | 68.3 | 44.1 | 942.0 | 123 | 584.1 | 1381.0 | 2.48 |
| area02 | 63.3 | 48.8 | 703.8 | 109 | 499.6 | 995.7 | 1.90 |
| slowQ | 63.3 | 65.3 | 942.0 | 123 | 471.7 | 1111.5 | 2.30 |
| slowL | 63.3 | 65.3 | 942.0 | 118 | 617.2 | 1427.3 | 2.37 |

1. **Depot timing.** Increasing both rapid-depot time constants from 55 to 65 min targets the roughly nine-minute middle-dose peak deficit. The middle-dose onset then equals 22.8 min, but the low dose gives zero glucose by 30 min and high-dose total rises to 2846.7. Postponing entry to the unchanged depot by 5 min targets the appearance gap. It gives 9.50, 8.07 and 7.13 min yet also loses early low-dose GIR. A real delay model would have to count the waiting dose in active insulin.
2. **Exposure scale.** With dose in mU, asymptotic PK AUC is 6 × dose × F / (60 × V_I × k_e). Representing the middle-dose area solely through F changes 0.78 to 0.5827464 at V_I = 0.12 L/kg and k_e = 0.138/min. This identifies only a composite scale. The comparative subcutaneous study cannot establish absolute bioavailability. High-dose PK AUC falls to 1407.6 and the middle-dose total glucose falls 28% below the reference.
3. **Action delays.** Double the response time of either glucose transport (k_a1 from 0.006 to 0.003/min) or hepatic suppression (k_a3 from 0.030 to 0.015/min). With identical rapid PK, high-dose two-hour glucose becomes 674.8 or 952.7 respectively, versus 962.1 originally. Slower transport undershoots total glucose at all doses. Neither delay alters steady targets at fixed plasma insulin, leaving the [sustained-insulin discrepancy](../../2026-12-18_model-evidence-review.md) S01 unresolved.

## 5. What can be distinguished

1. **Glucose balance.** Middle-dose glucose at 120 min consists of 188.0 mg/kg less endogenous production, 327.2 more combined disposal, 116.8 more glucose held in Q1 + Q2 and 0.16 initial imbalance, relative to starting fluxes. No renal loss occurred by then. Model production reaches its zero floor from 34.1 to 213.6 min. At 0.4 U/kg the corresponding production and disposal differences reach 201.1 and 603.8 mg/kg by 120 min. The clamp measures their combined consequence. These internal components need tracer data for separate verification.
2. **Background and control.** At 0.2 U/kg abrupt IV cessation, taper and continued subcutaneous basal give totals of 1366.6, 1389.5 and 1905.3 mg/kg. Starting the post-dose taper at 0.07 mU/kg/min (visual approximation from Fig. S1, unchanged prehistory) gives 623.1 mg/kg at 120 min and 1378.7 total. Tapers of 15–35 min give 625.4–635.4 at 120 min. Recovery constants of 2–10 min give 27.2–31.5 at 30 min. Varying profile ISF from 2 to 4 changes two-hour glucose from 435.6 to 837.6. A single fictional subject cannot establish the magnitude of population bias. At low dose, individual variation around the start threshold can strongly affect a group mean.
3. **Sensor.** In the separate original 1 U contrast at 60 min, plasma, interstitial compartment and displayed sensor differ by 0.547, 0.335 and 0.263 mmol/L between arms. At four hours the differences reach 2.480, 2.469 and 2.464. This small-dose example lies outside the trial range.
4. **Next experiment.** First test a distributed delay with an adjustable rising limb and preserved mass, checking dose-normalised early fractions, peak and tail together across doses. Estimate exposure scale separately using matched IV and subcutaneous data. Then drive the action equations with measured insulin trajectories and use tracer estimates to distinguish production from disposal before changing transport or Hill parameters. Reserve a separate cohort for evaluation and recheck matched small boluses, overlapping depots and meals. The present evidence points to structural and protocol limitations. The tested implementation conserved mass.

## 6. Reproduction and checks

Run `tests\.bin\node.exe tests/research/2026-12-18-insulin-bolus.cjs` from the project root (Node 24.15.0). Use `--json` for all windows, controls and balance terms or `--trace` to include five-minute samples. [Script](../../../../tests/research/2026-12-18-insulin-bolus.cjs) lines 34–71 define variants, 82–264 the clamp, 266–332 the full-engine comparison, 334 onward the matrix and checks. [Engine](../../../../js/physiology-engine.js) lines 1644–1678, 2073–2122 and 3323–3345 supply the actual per-dose depots. [Core](../../../../js/hovorka.js) lines 542–552, 673–708 and 746–820 supply actions, flows and clearance.

1. Across 54 primary trials, 30 sensitivity runs and three zero controls, maximum balance errors were below 10⁻¹⁰ mU rapid insulin and 2 × 10⁻¹⁰ mg/kg glucose. No-dose taper and continued basal required zero infusion. A separate signed fixed-glucose diagnostic accumulated 0.95 mg/kg background drift over 12 h. At 0.2 U/kg isolated and native engine PK integrals through 120 min differed by at most 1.14 × 10⁻¹³ pmol·h/L at 0.1 and 1 min steps.
2. Across all 18 dose–variant pairs, 0.25 and 1 min steps versus 0.1 min changed onset by at most 0.18 and 1.05 min, respectively. Maximum absolute differences at 30 min were 0.81 and 4.89 mg/kg glucose, at 120 min 1.11 and 6.70 and overall 2.38 and 14.46. Native one- and five-minute calls yielded identical matched glucose contrasts at 30, 60, 120 and 240 min because the engine subdivides long calls. Assertions cover implementation and mass balance only.

| SHA-256 | Input or output |
|---|---|
| `548347ab7fa6503514e23c3aa07ab8e6cb807328852a6f6bb3b609c7aaefed75` | Heise_2017_FasterAspartVsAspartT1D.html (private) |
| `7153d8708f86ab12ac48d49e5d7d3d0623500e93edfbdbc234850aaa543a044b` | 40262_2016_473_MOESM1_ESM.pdf |
| `68f3f59cd34103208825d9ab7c14e6c4730dd86da2b9a8892022107d65760ef7` | hovorka.js |
| `7cd27f92d030fdd9b7edd9ebc8b01a54e0c3d4eee285a6295bd3116ee725a3ab` | physiology-engine.js |
| `ad571c8881627de1bc2924e3ab076d967bd23b0846ca702c28b4a5da30b5c388` | Research script |
| `8d629078007d9c8d39d85bca4a82425e7b3b64877592da02a90845fda3c2c732` | UTF-8 `JSON.stringify(analysis())`, no final newline |

**Status.** Local research run completed. Formulation-specific PK, participant heterogeneity, controller matching and independent human PD validation remain open.
