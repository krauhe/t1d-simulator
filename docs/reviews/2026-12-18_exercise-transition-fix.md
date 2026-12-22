# Preserving the exercise response when activity changes

18 December 2026. **STATUS ✅ FIKSET locally, with explicit author approval.** This resolves S04 of the [model evidence review](2026-12-18_model-evidence-review.md) and §2.3 of the [exercise review](2026-12-18_exercise-sleep-science.md). No change to release or clinical calibration. The pre-review checkpoint was `b2780bd`. The working engine already included the other December fixes. Its SHA-256 was `9243ec92de82ae2723c6e4d73620d67e7dc9a507ef4a136f3d7afa6c4f5a8c77` before this change and `7cd27f92d030fdd9b7edd9ebc8b01a54e0c3d4eee285a6295bd3116ee725a3ab` afterwards.

## 1. Background

The exercise reviewer found that starting a second activity at a positive hepatic stimulation rate could lower the residual drive below the value reached by decay alone. The author approved the tested proposal to avoid this discontinuity. The [July decision](2026-07-23_exercise-model-continuity-fix.md) specified a 30-minute half-life and limits by activity without settling the meaning of a lower ceiling at a switch.

## 2. Diagnosis and evidence

High strength for 30 minutes at one-minute steps produced a dimensionless drive of 0.68411. One minute of ordinary decay leaves 0.66848. Low mixed exercise has a buildup limit of 0.20. Previously, a positive rate reduced the full state to 0.20, whereas a zero rate left 0.66848. This difference arose from the branching rule. Drive, endogenous glucose production (EGP) and plasma glucose are distinct quantities.

[BG-SCIENCE §§8–9](../BG-SCIENCE.md) distinguish exercise glucose production, disposal and observed glucose. [Yardley et al. (2012)](https://pmc-oa-opendata.s3.amazonaws.com/PMC3308306.1/PMC3308306.1.pdf), Methods and Results, compared two orders of 45-minute aerobic and resistance exercise in 12 adults with type 1 diabetes. The original paper was checked in the [exercise review](2026-12-18_exercise-sleep-science.md) (private PDF SHA-256 prefix `3fa7255e5f40`). It does not specify the latent drive after 30 minutes of strength followed by 15 minutes of light mixed exercise. A targeted follow-up search on 18 December for exercise order, endogenous glucose production, resistance and mixed exercise in T1D did not identify a directly matched parameter estimate. The continuity condition is a model choice. No assertion about absence of studies is intended.

## 3. Solution

At every substep retain the existing exponential decay. Write the residual as R = H × 2^(−dt/30), with dt in minutes. The added drive is zero when stress response is disabled or the new rate is zero. Otherwise the addition is min(rate × dt, max(0, ceiling − R)). The updated state is the sum of residual and addition. The code applies the old upper bound only while R is below it, preserving the original arithmetic in that branch.

This rule allows a change in slope at a switch. It removes an instantaneous loss of the accumulated state. A separate reservoir per exercise type would require interaction and saturation assumptions. No new reservoir, rate, ceiling, sensitivity, half-life or adjustment to glucose targets was introduced. A sustained second activity can resume contributing below its own limit.

## 4. Verification

Use the [original experiment](2026-12-18_exercise-sleep-science.md), §§1 and 2.3. The second activity starts immediately after 30 minutes of high strength and lasts 15 minutes, followed by 45 minutes of rest. The simulated participant weighs 70 kg, with sensitivity index 3, ratio 10 and steady state at 14:00, seed 282. The reference and fixed engines differ only in the ceiling condition. The comparison repeated after implementation loaded the actual working file and reinstated the prior condition in a separate in-memory copy.

| Step (min) | First EGP before / after (mmol/min) | Glucose 60 min after change before / after (mmol/L) | Switches below decay-only value before / after |
|---:|---:|---:|---:|
| 1 | 0.873 / 1.401 | 4.971 / 5.923 | 10/36 → 0/36 |
| 0.5 | 0.875 / 1.407 | 4.967 / 5.918 | 10/36 → 0/36 |
| 0.125 | 0.876 / 1.412 | 4.964 / 5.914 | 10/36 → 0/36 |

At each resolution all three initial strength intensities were paired with four subsequent activity types at three intensities. Only the ten affected pairs changed. The twelve single-activity controls produced identical exported states before and after the edit. Rest and a disabled stress module also matched. With 60 minutes of subsequent light mixed exercise and one-minute steps the final drive was 0.19064 against 0.17103 for decay alone, demonstrating resumed buildup below 0.20. None of the glucose differences is a target for real participants.

The new automated check first failed on the old high-strength to high-mixed transition (0.65 versus 0.66848). After the change all 26 exercise checks, the aggregate regression including 197 simulation cases and 37 engine API cases, and five browser smoke tests including 51 dashboard sections completed successfully. External activity comparisons remain 11 passed, three partial and three untestable. These counts describe the run immediately following S04. Reproduce with `node tests/exercise-conservation.test.js` and `node tests/run-physiology-regression.js`.

## 5. Review input and disposition

The exercise reviewer suggested restricting new production and documented the alternative of multiple pools. The lead reproduced the defect, tested the single-state proposal in memory, obtained the author's explicit approval, applied the condition and repeated the comparisons. Reopen if controlled switch data distinguish decay from new stimulation, or if exercise-specific independent reservoirs are adopted. The sleep and stress choices in S05 are unaffected.

## 6. Files cited

1. [Physiology engine](../../js/physiology-engine.js), lines 1410–1428, 1452–1457 and 1734–1738. [Activity definitions](../../js/simulator.js), lines 60–65, 128–129 and 150–151.
2. [Exercise tests](../../tests/exercise-conservation.test.js), lines 108–155. [Combined runner](../../tests/run-physiology-regression.js), first check.
3. [Implementation §6](../MODEL-IMPLEMENTATION.md), lines 1458–1481. [Decision index](INDEX.md), item 20. The linked July and December reports retain the historical behaviour and the decision.
