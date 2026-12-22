# A mass-conserving test of subcutaneous insulin timing

18 December 2026 · ⚠️ DELVIST · Local research only. No production change or clinical recommendation.

**Conclusion.** One extra transit compartment improves the shape of the modelled plasma insulin curve. At the middle dose, glucose infusion over the first 30 minutes falls to 3.69 mg/kg against 26.4 observed. Reducing total exposure separately makes that early effect even smaller. Neither intervention is ready for adoption.

## 1. Choice made on the outer doses

1. **Data.** The [bolus study replay](bolus.md) gives the checked sources, reference and software hashes, dosing protocol, control procedure and limitations. We reused only the conventional aspart means in Heise et al. 2017 (PMID 27878566), supplement Tables S2–S3, pp. 5–8. Free serum aspart is approximated by six times the plasma rapid-insulin component in mU/L. The modelled glucose infusion rate (GIR) follows a 0.3 mmol/L plasma glucose fall from 5.5 with IV background withdrawn. Its controller and the pre-injection insulin history are approximations.
2. **Form.** For each bolus put the available dose into D and feed S1 at D/T, so dD/dt = −D/T. The existing S1 → S2 → plasma pathway retains both 55 min time constants and elimination of 0.138/min. This positive linear system delays input continuously while preserving the total available mass and asymptotic exposure. T = 0 bypasses D. Cached S1 includes the waiting mass between integration steps, keeping it in active insulin.
3. **Selection.** Use only 0.1 and 0.4 U/kg to choose T over 0–20 min by 2 min steps. Minimise the root mean square of log simulated/reference ratios with equal weight on four scale-free or scale-invariant quantities per dose. They are 30 min exposure divided by 12 h exposure, rising half-peak time, peak time, and peak concentration divided by 12 h exposure. The first and last are ratios of study means. No GIR information enters the choice. This score measures discrepancy without modelling correlated endpoints or measurement uncertainty.
4. **Scale.** Independently, the geometric mean of the two ratios of reported 12 h exposure to original asymptotic exposure (0.70146 and 0.92200) gives a common multiplier of 0.80421. For testing, apply it only to the 0.78 available fraction. This does not identify absolute bioavailability. No parameter used the 0.2 U/kg results in this calculation. Those results were already visible in the previous review and the same participants contributed to all arms. The middle dose tests interpolation only.

T = 10 min minimises the score at all three integration steps. At 0.1 min, scores at T = 0, 8, 10 and 12 min are 0.422, 0.196, 0.191 and 0.206. Omitting each feature in the order above gives minima at 12, 8, 10 and 10 min. The precise choice is weakly determined.

## 2. Interpolation at 0.2 U/kg

The simulation uses 0.1 min steps and dense insulin samples. AUC denotes area under the curve from injection. Percentages use unrounded inputs.

| Endpoint | Study | Original | Timing only | Scale only | Both |
|---|---:|---:|---:|---:|---:|
| Insulin AUC by 30 min / 12 h | 3.65% | 6.93% | 3.62% | 6.93% | 3.62% |
| First 10 pmol/L (min) | 8.8 | 3.07 | 7.29 | 3.46 | 7.94 |
| Rising half-peak (min) | 32.0 | 20.13 | 29.61 | 20.13 | 29.61 |
| Peak time (min) | 72.1 | 63.3 | 75.1 | 63.3 | 75.1 |
| Peak insulin (pmol/L) | 287.3 | 374.5 | 367.1 | 301.2 | 295.2 |
| Insulin AUC 30 min (pmol·h/L) | 25.7 | 65.33 | 34.10 | 52.54 | 27.42 |
| Insulin AUC 12 h (pmol·h/L) | 703.8 | 942.00 | 941.99 | 757.56 | 757.56 |
| Action onset (min) | 22.8 | 20.34 | 28.67 | 22.03 | 31.18 |
| Peak GIR time (min) | 131.9 | 118 | 129 | 111 | 123 |
| Glucose by 30 min (mg/kg) | 26.4 | 29.77 | 3.69 | 21.98 | 0 |
| Glucose by 120 min (mg/kg) | 503.2 | 632.16 | 543.12 | 531.77 | 453.54 |
| Total glucose (mg/kg) | 1391.1 | 1389.49 | 1381.64 | 1086.54 | 1074.06 |

The middle-dose shape score improves from 0.401 to 0.050. With timing alone, the two-hour glucose excess shrinks from 129 to 40 mg/kg. Of the 89 mg/kg reduction, about 18.5 comes from less suppression of endogenous output, 57.9 from less disposal and 12.7 from reduced filling of the glucose pools. Only the aggregate was observed in the study.

1. **Outer doses.** At 0.1 and 0.4 U/kg the study's early insulin fractions are 5.27% and 2.84%. The new fixed delay distribution gives 3.62% at both. Two-hour glucose reaches 283 and 844 mg/kg versus 316 and 676 observed. Total reaches 571 and 2694 versus 656 and 2410. As a sensitivity test, multiply T by the cube root of dose divided by 0.2 U/kg, as if transit distance scaled with the radius of a spherical depot. This illustrative law gives T = 7.94 and 12.60 min and early fractions of 4.07% and 3.17%. Low-dose 30 min glucose still rounds to zero. The middle-dose prediction is unchanged by construction. The law has no independent support here.
2. **Protocol dependence.** For the middle dose with timing alone, varying glucose recovery from 2 to 10 min gives 5.96–2.73 mg/kg by 30 min. Varying IV taper from 15 to 35 min gives 0–5.96. Even continuing basal gives only 11.19 and inflates total glucose to 1919 mg/kg. The 30 min endpoint is especially sensitive to individuals crossing the onset threshold at different times. A single fictional profile cannot recover that distribution.
3. **Small doses.** Separate full-engine runs compare a matched zero-dose control with 0.5, 1 or 2 U at glucose 9 mmol/L, continued basal and no IV glucose. With timing alone, the one-hour plasma glucose contrasts fall from 0.272, 0.547 and 1.094 to 0.188, 0.378 and 0.760 mmol/L. Four-hour values change by less than 0.016 mmol/L. These extrapolations have no human target in this study.

## 3. Verification and reuse

Run `tests\.bin\node.exe tests/research/2026-12-18-insulin-shape.cjs` from the root (Node 24.15.0). Add `--json` for the grid, references, individual results and mass accounting. The [script](../../../../tests/research/2026-12-18-insulin-shape.cjs) lines 22–90 wrap only a fresh engine instance. Lines 97–145 load the unmodified prior protocol with a local engine factory and choose parameters. Lines 147 onward define the variants and checks.

1. For 45 main trials, switching from 0.1 to 1 min changes early fraction by at most 0.069 percentage points, onset by 1.38 min and total glucose by 16.82 mg/kg. **An apparent zero may reflect the time step.** At the middle dose, infusion begins on the first step following onset. Glucose by 30 min is 0, 2.91, 3.69, 3.94, 4.01 and 4.10 mg/kg at steps of 1, 0.25, 0.1, 0.05, 0.025 and 0.01 min. The split between “none” and “little” is numerical. The deficit against 26.4 persists.
2. With the extra stage bypassed all original clamp outputs agree exactly. Maximum absolute rapid-insulin balance error across the reported trials, controls and sensitivity runs was below 3 × 10⁻¹⁰ mU. Adding remaining depot and plasma mass with trapezoidal endpoint correction to the measured AUC reproduced the analytic total within 8 × 10⁻¹² pmol·h/L in the main trials. Two overlapping doses at minutes 0 and 30 matched the sum of separate insulin curves within 10⁻¹² pmol/L. The full engine gave identical matched glucose contrasts for calls of 1 and 5 minutes.
3. For a meal experiment, call `const audit = installShape(e, {extraMin:10, exposureScale:1})` before any rapid dose. After complete engine steps inspect `audit().worstBalanceMU`. This helper tracks rapid insulin, including availability loss, separately from any glucose balance. Use fresh engines for every arm. Restart or serialisation of the extra state was outside scope.

SHA-256 of the script is `50ef785ebb6cbf3b90fd00d9d79b71c06e1ce390318422a8d02128c8c0f6f1d1`. UTF-8 compact JSON without the final newline gives `ccaf48499aea2afbe036643703090bc0529551751d583553454acca49d71895b`.

**Status.** The isolated intervention and repeatability checks are complete. Before selecting a transit law, test the downstream response against measured insulin trajectories with individual background infusion histories. An independent cohort and separate estimates of endogenous production and tissue disposal are still needed.
