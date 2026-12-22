# Separating meal glucose appearance, endogenous production and disappearance

18 December 2026 · Research experiment · Local only

**Main finding.** In this model profile the meal can give a plausible peak for the wrong reasons. With the simulator's own insulin, breakfast peaks at 16.25 mmol/L against a study estimate of 16.2. The model starts with 7.17 mU/L plasma insulin and peaks at 29.96. The corresponding study estimates are about 20.0 and 42.5 using the conversion below. When the measured group insulin curves drive the model, glucose falls too far. With both insulin and glucose imposed, the most consistent discrepancy is excessive late disappearance. Accelerating carbohydrate delivery alone increases early exposure and leaves this problem in place.

## 1. Source and comparability

Hinshaw et al., *Diabetes* 2013, 62, 2223–2229. PMID 23447123, PMCID PMC3712033, DOI 10.2337/db12-1759. Checked the local HTML, the original table and figure images, the printed Table 2 and the supplement. PubMed and PMC agree on article identity. The following triples are **breakfast / lunch / dinner**.

1. Methods, pp. 2223–2224, Table 1 and Fig. 1, p. 2225. Nineteen C-peptide-negative pump users with normal gastric emptying, mean weight 74.7 kg, mean fat-free mass (FFM) 53.6 kg. Individual basal delivery and premeal boluses continued. One meal was labelled per day. Subjects rested for at least 3 h before and 6 h after the labelled meal. Glucose was measured in plasma. The assay detected both aspart and lispro.
2. Study meals and Supplementary Table 1, p. 1. At 07:00 / 13:00 / 19:00 the meals included 50 g tracer-enriched glucose in gelatin, eggs and meat. **Total** carbohydrate was 53.2 / 52.5 / 53.0 g, including the glucose. Fibre was zero. Estimated protein 49.6 / 42.6 / 49.6 g and fat 30.3 / 28.1 / 31.0 g use mean energy times energy fractions divided by 4 and 9 kcal/g. These products of means approximate group intakes. One participant left part of one breakfast.
3. Table 2, p. 2226 and Fig. 2, p. 2227. Tracer-derived systemic meal appearance (MRa), endogenous glucose production (EGP) and whole-body disappearance (Rd) are distinct. EGP is not a direct liver-only measurement. Rd cannot identify individual tissue uptake. Meal differences were nonsignificant for MRa and Rd areas and absolute EGP area. EGP suppression depended on the summary used. The article reports a meal effect for EGP incremental area (P = 0.049) and P = 0.09 for percentage suppression. Insulin incremental area showed possible carryover (P = 0.04). These observations do not identify a universal daily sensitivity curve.

**Unit conflict.** Fig. 2 rates use µmol/kg FFM/min. Integrating over minutes gives µmol/kg FFM. Table 2 prints mmol/kg/6 h for MRa and Rd but reports values near 6,000–8,500. Its EGP area label retains a per-minute term. I treat the numerical areas as *provisionally* µmol/kg FFM and divide by 1,000 in the comparisons below. Even that interpretation of MRa, multiplied by mean FFM and 0.18016 g/mmol, implies 59.4 / 59.2 / 61.9 g. These exceed the mean ingested loads. Adjusted means, averaging ratios, tracer estimation and normalization complicate conversion. No coefficient should be fitted to these implied grams.

| Six-hour area, mmol/kg FFM | Table 2, provisional units | Approximate Fig. 2 trapezoids | Model on same figure grid, glucose and insulin imposed |
|---|---|---|---|
| MRa | 6.15 / 6.14 / 6.41 | 7.02 / 6.85 / 7.11 | 5.53 / 5.46 / 5.52 |
| EGP | 2.96 / 2.89 / 2.65 | 3.01 / 2.96 / 2.70 | 4.38 / 1.56 / 1.58 |
| Rd | 8.39 / 8.54 / 8.50 | 9.11 / 9.09 / 9.07 | 13.45 / 19.02 / 17.42 |

The figure-based Rd comparisons start at +10 min, the first visible point, and end at +360. MRa starts at zero by assumption. Graph readings approximate marker centres. Model flux at each nonzero graph time averages the preceding 0.5 min interval in the main comparison. Table 2 gives period-adjusted least-squares means with common standard errors, including 0.466 for MRa, 0.193 for EGP and 0.444 for Rd on the provisional scale. A peak of a group curve differs from the mean of individual peaks. The graph and table are retained separately. The direction of excess late Rd is also visible without converting Table 2.

## 2. Model protocol and balance checks

`tests/research/2026-12-18-meal-tracer.cjs` lines 30–119 contain the readings and integration. Lines 123–295 use fresh production engines, the standard ISF 3 and ICR 10 as illustrative inputs, seed 42, fixed insulin kinetics and dawn amplitude, active clock effects, and sensor noise off. Meals are independent experiments. Each starts from model equilibrium for its premeal glucose and follows the observed premeal glucose for 30 min. Earlier food, insulin delivery and delayed action are unknown. The dextrose profile, 350 g meal weight and ten-minute eating time are proxies. Screening half-emptying times in the paper refer to separate tests.

1. **Native insulin.** A calibrated basal depot and one technical bolus at the first bite using the profile ratio. This differs from individualized pump delivery. The purpose is to detect compensating errors.
2. **Observed insulin.** Linearly interpolate Fig. 1B and impose plasma insulin at each interval midpoint with `setPlasmaInsulinClamp`. The conversion assumes 6 pmol/L per mU/L. No additional bolus. This bypasses model insulin kinetics while preserving delayed action and the other model pathways. Glucose evolves freely after time zero.
3. **Both observed curves.** Also impose Fig. 1A glucose in Q1 only, leaving Q2 dynamic. Record the signed external glucose required to follow the data. This is a diagnostic residual. Its value has no treatment interpretation.

Every Hovorka substep contributes its realized flux, including the ≤0.1 min steps during eating. `_lastUG` is systemic appearance, equal here to intestinal outflow times the default availability of 1.0. The estimated share from the 50 g component assumes identical kinetics for all carbohydrate. EGP uses `_lastEGP`. Model tissue use sums insulin-independent consumption, x2 × Q2 and contraction. Rd also includes renal loss. The separate Q1 loss includes net transport to Q2. Transport between pools cancels in their joint balance. Code references are `js/hovorka.js` lines 436–496 and 673–756 and `js/physiology-engine.js` lines 1383–1399, 1460–1520, 2134–2186 and 3640–3668.

The checks compare each gut pool's delivery with stomach plus intestinal contents plus outflow, and Δ(Q1 + Q2) with the integrated MRa + EGP − Rd plus recorded external and numerical corrections. Across 195 runs the largest gut residual was below 3 × 10⁻¹³ g and the largest per-step glucose residual below 8 × 10⁻¹⁴ mmol. The reference with both inputs imposed delivered 53.13 / 52.45 / 52.96 g systemically by 360 min. Estimated glucose-component shares were 49.93 / 49.95 / 49.96 g. Remaining gut contents were 0.074 / 0.050 / 0.043 g.

## 3. What the separate measurements show

| Outcome | Study | Native insulin | Observed insulin, free glucose |
|---|---|---|---|
| Starting glucose, mmol/L | 8.4 / 8.5 / 7.1 | Matched | Matched |
| Peak glucose, mmol/L | 16.2 / 15.4 / 14.1 | 16.25 / 14.04 / 12.21 | 12.21 / 9.02 / 8.38 |
| End glucose, mmol/L, Fig. 1A | ≈12.4 / 10.2 / 9.4 | 12.99 / 7.79 / 6.73 | 4.93 / 2.92 / 2.98 |
| Signed incremental glucose area, mmol·min/L | 1,658 / 1,092 / 1,223 | 1,902 / 315 / 145 | 108 / −1,435 / −1,029 |

The free glucose minimum with imposed insulin was 4.93 / 2.63 / 2.48 mmol/L. The investigators reported no hypoglycaemia in the labelled windows. The observed-insulin runs use the graph trajectory, whose peaks are about 224 / 261 / 225 pmol/L. Table 2 peak insulin estimates were 255 / 282 / 237 pmol/L. The corresponding premeal insulin concentrations were 120 / 164 / 125 pmol/L, compared with 43 / 43 / 44 for the native model. Graph-based incremental insulin areas were about 11,994 / −667 / 7,670 pmol·min/L against 11,808 / −1,147 / 7,684 in Table 2. Comparing group curves through a nonlinear model can give different results from separately simulating each participant.

| Both curves imposed | Breakfast | Lunch | Dinner |
|---|---:|---:|---:|
| EGP, mmol/kg FFM over 6 h | 4.38 | 1.58 | 1.60 |
| Rd including renal loss, same units | 13.68 | 19.33 | 17.70 |
| Tissue use excluding renal loss, same units | 12.72 | 18.72 | 17.37 |
| Net Q2 gain, g | 13.65 | 14.56 | 13.88 |
| Signed external correction to Q1, g | +58.94 | +137.11 | +121.36 |

At +60 min, EGP is 8.1 / 0 / 0 against ≈4.1 / 4.1 / 3.4 µmol/kg FFM/min. The model reaches zero EGP for 126.5 min at lunch and dinner. At +300 min, Rd is 33 / 39 / 36 against ≈16 / 15 / 14. Counting Q1 disappearance instead gives 32 / 36 / 33 at that time. The large late difference survives either convention. Reducing the step from 0.5 to 0.125 min changes integrated Rd by less than 0.006 mmol/kg FFM. With no history or 180 min history, or with insulin scaled by ±10%, all three Rd estimates still exceed the study areas. A stress test using 6.945 instead of 6 pmol/L per mU/L still gives Rd of 11.86 / 16.18 / 14.73 mmol/kg FFM. The 180 min probe holds the first graph value constant before −30 min. Switching off dawn changes EGP to 2.20 / 1.91 / 2.45, illustrating the importance of separating clock effects from the hepatic response. Removing only the protein-driven glucagon signal gives EGP of 3.23 / 0.98 / 0.95 and leaves Rd almost unchanged.

## 4. Alternatives tested on isolated copies

The following timing comparisons use the same Fig. 2A grid and normalize each MRa curve to its own 360 min area. Shape error is the mean absolute deviation of cumulative fractions at 30, 60, 120 and 180 min in percentage points. It gives each checkpoint equal weight. It is an exploratory summary.

| Transport experiment | Sampled peak time, min | Fraction by 60 min, % | Shape error, points |
|---|---|---|---|
| Fig. 2A | ≈20 | 47.0 / 46.5 / 48.1 | — |
| Current dextrose | 30 | 48.3 / 49.1 / 49.8 | 4.1 / 4.5 / 3.1 |
| Gastric retention factor 1 → 0.4 | 30 | 55.4 / 56.3 / 56.8 | 9.1 / 9.5 / 8.0 |
| Downstream time 25 → 16 min | 20 | 56.5 / 57.4 / 58.2 | 9.1 / 9.5 / 8.2 |
| Both changes | 20 | 64.3 / 65.3 / 65.8 | 14.4 / 14.8 / 13.3 |
| Single downstream time 45 min | 30 | 35.6 / 36.2 / 36.8 | 6.2 / 5.5 / 6.1 |
| Equal shares at 10 and 80 min, mean 45 | 20 | 44.0 / 44.7 / 45.3 | 1.8 / 1.7 / 2.3 |

Allowing every nonzero-time MRa reading to move by ±2 µmol/kg FFM/min gives 60 min share bounds of 42.8–51.8%, 42.3–51.4% and 43.9–52.9%. These are reading sensitivities. Changing meal duration from 5 to 20 min shifts the reference fractions by about eight percentage points. The two-pool example improves timing and the late tail but its sampled maxima of 54 / 55 / 57 remain below ≈81 / 70 / 85. Two other splits preserving 25 min mean increased the shape error. The data support investigating the shape of appearance, with little support here for uniformly faster delivery. These illustrative splits were examined on the same curves used for assessment.

### Insulin action and transfer between experiments

The optional companion `2026-12-18-insulin-sustained.cjs` supplies peripheral and hepatic alternatives preserving the equilibrium actions at 5.5 mmol/L. The peripheral changes lower EC50 and adjust both ceilings. The hepatic variant replaces the linear target by a saturating curve with exponent 1.5. The final two rows match a separate four-visit mean resting glucose infusion rate of 4.4 mg/kg/min, using only the companion Shetty comparison. They were then evaluated here. Details and source coverage are in the companion sustained-insulin report.

| Variant | EGP, mmol/kg FFM over 6 h | Rd, same units | Peak BG with imposed insulin only, mmol/L |
|---|---|---|---|
| Reference | 4.38 / 1.58 / 1.60 | 13.68 / 19.33 / 17.70 | 12.2 / 9.0 / 8.4 |
| Peripheral EC50 35 mU/L | 4.38 / 1.58 / 1.60 | 11.76 / 15.36 / 14.56 | 13.3 / 9.9 / 9.1 |
| Peripheral EC50 20 mU/L | 4.38 / 1.58 / 1.60 | 9.57 / 11.23 / 10.96 | 15.1 / 11.6 / 10.5 |
| Peripheral EC50 12 mU/L | 4.39 / 1.58 / 1.60 | 8.24 / 8.92 / 8.75 | 16.9 / 13.1 / 11.9 |
| Hepatic only | 6.14 / 3.87 / 3.54 | 13.69 / 19.33 / 17.70 | 13.2 / 9.7 / 8.9 |
| Both, resting fit EC50 29.712 | 6.14 / 3.87 / 3.54 | 11.06 / 14.01 / 13.42 | 15.1 / 11.3 / 10.1 |
| Original equations, resting fit ISF 1.710 | 6.74 / 4.39 / 4.47 | 9.22 / 11.17 / 10.36 | 16.9 / 12.1 / 11.4 |

**⚠️ DELVIST.** The 12 mU/L variant nearly matches total disappearance. It also gives Rd at +60 min of only 25 / 29 / 30 against ≈49 / 54 / 61, then 22 / 23 / 21 at +300 against ≈16 / 15 / 14. Tripling the original transport activation rate alone increased the areas to 15.71 / 24.08 / 21.95. The hepatic variant prevents the long zero-production interval but increases breakfast production substantially above the study estimate.

**❌ ÅBEN.** Test early recruitment and late persistence of insulin-mediated disposal separately, alongside endogenous production and Q2 storage. Require agreement in both time windows and in resting insulin experiments before selecting parameters. A useful next dataset would include individual insulin histories, measured ingestion durations, FFM and paired tracer curves. This group comparison cannot isolate an individual's sensitivity, resolve the tracer scale, establish a dose or validate a unique mechanism. No production change is proposed from these numbers alone.

## 5. Reproduction and file identity

From the repository root, Node 24.15.0. Standard output includes the run hashes. Append `--json` for full precision and the common time grids. JSON flux areas are in **µmol/kg FFM**, rates in **µmol/kg FFM/min**, plasma insulin in **mU/L**, insulin incremental area in **pmol·min/L** and glucose incremental area in **mmol·min/L**. Numerical time is in minutes.

```powershell
tests\.bin\node.exe tests\research\2026-12-18-meal-tracer.cjs
tests\.bin\node.exe tests\research\2026-12-18-meal-tracer.cjs --candidates --json
```

**✅ FIKSET (2026-12-18), experiment only.** The standalone and extended runs completed with 141 and 195 rows. All 141 common rows matched exactly. Repeating the reference after interventions gave an identical result. Only the research script and this report belong to this contribution.

| Input | SHA-256 at analysis |
|---|---|
| Hinshaw HTML | `fa6bca49871a477e058f41a8f19eb200a8aa72713f5d6d6af4533a208f75923d` |
| Hinshaw PDF | `0a530984adc0aefa04dad587050a68e21113feef9e11fe91028c0516b52bb103` |
| Supplementary Data PDF | `af2bd1d59a2aa34f78284dff2da1d6afa3a7a39efa5cb801513ac55e020a4bb6` |
| `2026-12-18-meal-tracer.cjs` | `0242a50f69326bc01e8c9ad1dcc2ca225daecfb0522c5394476ea90186f0dd71` |
| `physiology-engine.js` | `7cd27f92d030fdd9b7edd9ebc8b01a54e0c3d4eee285a6295bd3116ee725a3ab` |
| `hovorka.js` | `68f3f59cd34103208825d9ab7c14e6c4730dd86da2b9a8892022107d65760ef7` |
| `foods.js` | `08c94c73f2d97c984284341c964cce5ab9041ac0bb5c39bd2f73a1facf5c46ac` |
| `2026-12-18-insulin-sustained.cjs` | `79a86f7ac6d1cd3b8c39cd6ca3d9050190f00914cfc78090b0e35fd62ab9bbee` |
