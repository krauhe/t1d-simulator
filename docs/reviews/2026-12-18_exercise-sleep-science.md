# Exercise, sleep, circadian variation and stress

18 December 2026. **Question.** Which changes in glucose and exercise recovery
can be traced to the equations, which have a comparable experimental endpoint,
and which require a separate modelling decision?

**Main result.** The most consequential reproducible implementation defects were
in continuing or interrupting an activity. The [repair record](2026-12-18_activity-restore-fix.md)
covers the restored exercise, sleep and hepatic states, earlier stops across
midnight in What If and interrupted exercise in Box Challenge. With those
repairs the matched runs agree. Switching activities exposed a second
problem. A lower ceiling removed part of the preceding hepatic signal.
The approved [transition rule](2026-12-18_exercise-transition-fix.md) now limits
only new buildup. The model still uses the original decay rate.

## 1. Scope and prior decisions

Review baseline `cecb07f`, followed by checks in the 18 December local repair
tree. Representative SHA-256 prefixes during the checks were
`465eef27b018` for `js/physiology-engine.js`, `fd475af0acbe` for
`js/hovorka.js` and `e95b8468292d` for `js/simulator.js`. Line numbers refer
to that stage. Section numbers are preferred in the two evolving manuals.

1. The [July continuity decision](2026-07-23_exercise-model-continuity-fix.md),
   [August onset revision](2026-08-05_strength-smooth-peis-onset-fix.md)
   and [October transport revision](2026-10-04_exercise-transport-revision.md)
   govern current dynamics. Reusing the old instantaneous strength response
   or constant contraction flux would test a superseded model.
2. The [July wake-state decision](2026-07-27_sleep-wake-state-fix.md) and
   [separation of dawn amplitudes](2026-07-22_dawn-amplitude-separation-fix.md)
   distinguish actual wake intervals, a hepatic morning signal and a separate
   time-of-day sensitivity curve. Those are different outputs.
3. The independent targets were the **change against matched rest**, integrated
   endogenous glucose production (EGP), total disposal (Rd), and the glucose
   infusion rate (GIR) required to hold glucose steady. For saved state,
   equality to an uninterrupted run was required. Numerical regression bands
   were examined separately from clinical endpoints.

### Reproduction

Run the following setup with the project Node executable from the repository
root. Each arm uses a fresh engine. Unless specified, the reference is 70 kg,
ISF 3 mmol/L per unit, ICR 10 g per unit, basal steady state at 14:00, no
food or bolus, no noise and no dawn contribution. Values are plasma-model
glucose in mmol/L. Each pair gives results for **1 / 0.5 min** steps. The
additional 0.125-minute probe checks sensitivity to discretisation.

```js
const { createEngine } = require('./js/physiology-engine.js');
const K = require('./js/hovorka.js').HOVORKA_STATE_IDX;
function fresh(t = 840, modules = {}, profile = {weight:70, isf:3, icr:10}) {
    const e = createEngine(profile, {seed:282, noiseEnabled:false,
        modules:{dawn:0, dawnVariability:0, insulinVariability:0, ...modules}});
    e.totalSimMinutes = t;
    e.timeInMinutes = t % 1440;
    e.day = 1 + Math.floor(t / 1440);
    e.initSteadyState();
    return e;
}
function advance(e, minutes, dt, observe = () => {}) {
    for (let t = 0; t < minutes; t += dt) {
        e.step(dt);
        observe(e, t + dt);
        e.consumeEvents();
    }
}
function begin(e, type, intensity, durationMin) {
    if (!e.startActivity({type, intensity, durationMin})) throw Error('rejected');
}
```

All diagnostic interventions below were transient, in memory. All exercise
durations use the public activity API. Hardware, automated insulin delivery
and patient-specific insulin adjustment strategies were outside this test.

## 2. Activity and energy use

### 2.1 Acute exercise mechanisms

**STATUS ⚠️ DELVIST.** For 60 minutes of medium cardio, compare a resting
control to three separate removals and a combined removal. For contraction
set `e.hovorka.beta = 0` after initialisation. To remove the heart-rate effect
on insulin absorption, temporarily substitute `hovorka.HR_base` for
`hovorka.heartRate` during both `e._substepRapidInsulin` and `hovorka.step`
and restore it after each call. Leave `exerciseInput` unchanged. To remove
post-exercise insulin sensitivity (PEIS), set the three fields
`fastSensitivityScaling`, `earlySensitivityScaling` and
`lateSensitivityScaling` on `activeMotion.at(-1)` to zero immediately after start.

| Medium cardio arm | BG at stop | BG 120 min later |
|---|---:|---:|
| Matched rest | 5.498 / 5.498 | 5.495 / 5.495 |
| Complete model | 2.670 / 2.676 | 5.049 / 5.042 |
| Contraction removed | 4.174 / 4.184 | 4.454 / 4.444 |
| Heart-rate acceleration of insulin removed | 3.009 / 3.015 | 4.629 / 4.617 |
| PEIS removed | 2.920 / 2.928 | 5.739 / 5.720 |
| All three removed | 5.498 / 5.498 | 5.495 / 5.495 |

The three removals together recover rest in this particular glucose
experiment. Combined removal still left 335.87 g of modelled muscle glycogen
at one-minute resolution versus 385 g at rest. The capacity estimate and
plasma flux are different quantities. Individual effects do not add linearly.
For example, suppressing contraction changes subsequent low-glucose feedback.
Mean plasma insulin was 11.24 mU/L with all pathways and 8.08 mU/L with
heart-rate acceleration removed at one-minute resolution. There was no
rapid bolus in this arm, so this comparison tests the basal route. The
[September short-exercise review](2026-09-06_codex_short-exercise-insulin.md)
addresses injected insulin separately.

Code anchors are `js/hovorka.js:185–193, 599, 671–702, 786` and
`js/physiology-engine.js:1477–1480, 1713–1781, 1958, 2073–2085, 2648–2788`.

### 2.2 Comparison with experimental endpoints

**STATUS ✅ FIKSET (2026-12-18, local text).** The older numerical examples in
[MODEL-IMPLEMENTATION §6](../MODEL-IMPLEMENTATION.md) preceded the current
transport and sensitivity equations. No parameter changed.

1. **Cardio.** Relative to rest after 60 min at low, medium and high
   intensities the differences were −1.995 / −1.985, −2.828 / −2.822 and
   −2.968 / −2.966 mmol/L. For 30 min at medium intensity, equal weighting
   of profiles (kg, ISF, ICR) (40, 4, 15), (70, 3, 10), (100, 2, 7) gives
   −1.600 / −1.583 for cardio, −0.781 / −0.775 for mixed, and −0.083 /
   −0.089 for strength. The T1DEXI comparison in
   `tests/activity-validation.js:672–711` checks order and a broad range.
   Its interval exercise differs from the continuous mixed activity.
2. **Shetty et al. 2021.** With nine participants and planned 40-minute
   exercise, extra GIR at 35%, 50%, 65% and 80% of peak oxygen uptake was
   1.8 ± 0.4, 3.0 ± 0.4, 4.2 ± 0.7 and 3.5 ± 0.7 mg/kg/min (mean ± SEM).
   Only two completed the full highest workload. In the model set
   `e.setPlasmaInsulinClamp(60)` (mU/L), populate x1–x3 with
   `h.steadyStateActions(60)` where `h = e.hovorka`, set Q1 = 5.5 × V_G,
   Q2 = x1 × Q1 / (k_12 + x2) and trueBG = 5.5. After every step replenish
   Q1 to target and reset trueBG. Sum the Q1 deficit in mmol, multiply by
   180.156 mg/mmol and divide by 70 kg and 40 min. Extra GIR above rest
   was 1.758 / 1.748, 3.260 / 3.241, 4.369 / 4.343 for the three intensities.
   The 35/50/80 mapping is provisional. Resting GIR **14.50 versus
   4.4 ± 0.4 mg/kg/min** precludes an absolute validation claim. This
   mismatch is still open. Revisit with matched insulin exposure and a
   representative phenotype before fitting exercise gains.
3. **Young et al. 2023.** In 25 people with T1D, integrated EGP increased
   by 1.04 mmol/L (95% CI 0.65–1.43) and **total** Rd by 1.26 (0.41–2.10).
   The tracer study estimated the insulin-mediated partition across three
   insulin infusion rates. In a separate basal simulation compare 45 min
   of medium strength with the immediately preceding 45 min of rest.
   Sum `_lastEGP × dt / V_G` and
   `(_lastF01c + _lastDisposal + _lastContraction) × dt / V_G` in each
   window. EGP increased 1.346 / 1.324 and Rd 1.266 / 1.257. Contraction
   alone integrated to 1.187 / 1.179. Average insulin rose from 8.08 to
   10.54 mU/L with one-minute steps. This design does not reproduce the
   tracer clamp. The 0.80–1.70 contraction range in
   `tests/simulation.test.js:1602–1626` is an internal regression check.
   Its title and comments now distinguish that range from the paper.
4. **Breen et al. 2011.** At 24 h, whole-body disposal during a 120-minute
   oral glucose challenge averaged 0.31 and 0.35 g/min in control and exercise
   groups of healthy adults. The basal muscle Hill response in T1D is a
   different endpoint. The 0.45 scaling and the 150-minute onset half-time
   remain modelling assumptions. The text and duplicate comments in
   `js/simulator.js:108–115` and `js/physiology-engine.js:280–294` were
   corrected. The onset half-time replaces the old table entry of a
   120-minute delay.

### 2.3 Switching exercise and low glucose

**STATUS ✅ FIKSET (2026-12-18, local).** The following comparison records
the pre-fix model. A positive hepatic rate could *reduce* the residual
exercise signal. Advance high strength for 30 min and immediately start
low mixed sport for 15 min. In the comparison arm copy the active
`typeDef` and its `hepaticDriveRate` map and replace only `Lav` by zero
for this second bout. Avoid changing the shared type definition. Rest 45 min.

| Step (min) | First EGP, full / second rate zero (mmol/min) | BG after 15 min + 45 min rest, same order |
|---:|---:|---:|
| 1 | 0.873 / 1.401 | 4.971 / 5.923 |
| 0.5 | 0.875 / 1.407 | 4.967 / 5.918 |
| 0.125 | 0.876 / 1.412 | 4.964 / 5.914 |

At a positive rate the new 0.20 ceiling applied to all of the decayed drive
plus the increment. A zero rate bypassed the ceiling. In 10 of 36 switches
from each strength intensity to each type and intensity, drive fell below
the decay-only value on the first step. See
`js/physiology-engine.js:1409–1424, 1448–1452, 1731–1734`.
The July continuity decision specifies type-specific ceilings but does not
settle carry-over from a different bout. Retaining residual drive and
limiting only new production was the initial recommendation. A separate
state per type would introduce new summation and saturation choices.
The user approved the first approach on 18 December. In the repeated tests
the number of abrupt losses fell from 10/36 to 0/36 at each of three step
sizes. See the [decision and results](2026-12-18_exercise-transition-fix.md).

Yardley et al. 2012 (PMID 22374639) examined two orders of 45 min aerobic
and 45 min resistance exercise in 12 active adults with T1D. Plasma glucose
differed at the transition (aerobic first 5.5 vs resistance first 9.2 mmol/L),
with no significant final difference (7.5 vs 6.9 mmol/L, P = 0.436). Insulin
adjustments and supplementary carbohydrate matter. The game also enforces a
cooldown after a 45-minute bout. This trial identifies a relevant comparison,
without isolating the right hepatic ceiling.

**STATUS ⚠️ DELVIST.** At each step of 30 min medium cardio force both
`trueBG` and `Q1 / V_G` to 1.5 or 5.5 mmol/L before advancing. Heart rate at
stop was 63.5 vs 130 beats/min and realised contraction uptake was 0.0124 vs
0.9065 mmol/min at one-minute steps. Both arms still reported 210 kcal,
359.60 g muscle glycogen and PEIS 1.7945. At half-minute steps both reported
210 kcal, 359.61 g and 1.7945. This artificial probe separates a reduced
heart-rate target from nominal workload. In an unforced high-cardio
boundary case, 240 min ended at 1.943 / 1.942 mmol/L, near 83 beats/min,
with 2,400 kcal charged and PEIS capped at 2.5. Inferences about achievable
work during severe hypoglycaemia are unsupported. Reopen when the game
defines whether selected intensity means intended effort or achieved work.

## 3. Sleep, circadian variation and stress

### 3.1 Different effects of waking before and after midnight

**STATUS ✅ FIKSET (2026-12-18, local text).** Starting at 21:55 with
`dawn:1` and fixed dawn parameters, advance to the stated time and call
`registerNightIntervention()` once. Advance to 08:00. With noise off, one
ordinary awakening lasts 60 min unless truncated at 07:00.

| Action | Hepatic amplitude | BG at 08:00 | Stress level at 08:00 |
|---|---:|---:|---:|
| None | 0.150 / 0.150 | 8.451 / 8.444 | 0 |
| 22:00 | 0.168 / 0.168 | 8.836 / 8.827 | 0.0500 |
| 23:00 | 0.16770 / 0.16785 | 8.833 / 8.826 | 0.0500 |
| 02:00 | 0.150 / 0.150 | 8.634 / 8.626 | 0.0500 |
| 06:59 | 0.150 / 0.150 | 8.455 / 8.448 | 0.00096 |
| 07:00 | 0.150 / 0.150 | 8.451 / 8.444 | 0 |

The 23:00 difference follows from drawing the new dawn parameters before
the last fraction of wake time has accrued. The 22:00–midnight window
permits at most two hours of sleep loss in that calculation, so the former
four-hour example was unattainable on this path. All arms retain the 0.70
circadian ISF multiplier at 08:00. A multiplier on sensitivity cannot by
itself establish an exact glucose or dose ratio.

At 07:00 the sleep term is `min(0.30, 0.06 × lost hours)`. Isolate this
route by starting at minute 1860 with the dawn module off, setting
`lostSleepHoursTonight` to 0, 1, 3, 5 or 8, calling `applySleepDebt()` and
sampling `insulinResistanceFactor` over 300 min. The peaks were 1, 1.027,
1.081, 1.135 and 1.135 at both step sizes, around 110 / 109.5 min after
transfer began for nonzero debt. The earlier 3%, 9% and 15% estimates
omitted concurrent decay. See `js/physiology-engine.js:1280–1336, 2278–2291,
2345, 2563–2585`.

Three checks bound the physiological interpretation.

1. Donga et al. 2010 (PMID 20357381), Table 1, reports seven paired T1D
   clamps. Normal to restricted sleep reduced Rd from 25.5 to 22.0 and
   GIR from 19.0 to 14.9 µmol/kg lean body mass/min. The roughly 14% and
   21% changes answer different questions. EGP did not differ significantly.
   The experiment cannot supply a linear penalty per waking hour.
2. Leproult et al. 1997 (PMID 9415946, abstract) concerned evening cortisol
   in healthy men. The directly relevant 2017 paper located was Huang et al.
   (PMID 28352282), comparing 37 and 44 people with T2D classified by sleep
   quality. Its association with a larger rise from nocturnal nadir to
   prebreakfast glucose provides no T1D morning coefficient. The earlier
   attribution to Zheng was removed.
3. Martyn-Nemeth et al. 2026 (PMID 42149583) randomised 144 adults with T1D.
   At 12 weeks neither HbA1c nor sensor metrics differed significantly between
   Sleep-Opt and an attention control. Sleep duration did not separate
   significantly between groups. Subgroup findings by baseline HbA1c were
   exploratory. This trial and the acute restriction experiment can both be
   correct. The former does not test the effect of losing an hour tonight.

### 3.2 Boundaries of the stress and sleep controls

**STATUS ❌ ÅBEN.** At 02:00 start 30 min low cardio in the preceding night
scenario with `sleepDisruption` at 0, 0.5 or 1. All three produced one
hour awake and +0.06 pending stress at 07:00 for both step sizes. An
ordinary 22:05 awakening instead produced 0, 0.5 and 1 h respectively.
Physical activity opens the interval separately from the short-action
function (`js/physiology-engine.js:1280–1308, 3450–3461, 3551–3570`).
Decide whether the scale governs brief awakenings only or all downstream
physiology before changing it. A useful control would preserve the visual
awake state while independently disabling sleep-mediated stress.

An apparent double charge after a 22:05 cardio start had another explanation.
The first interval ended at 23:05. A separate low-sensor alarm at 23:21 /
23:20:30 opened a second hour. Inspect events and intervals before treating
a difference in total wake time as duplicate accounting.

**STATUS ❌ ÅBEN.** Direct chronic-stress additions cap the pending pool at
1.5. Sleep debt adds to that pool without the same cap. Start at 06:00,
register one awakening, advance to one step before 07:00 and call
`addChronicStress(1.5)`. After one step the pool is 1.511 / 1.535
(1.554 at 0.125 min). A subsequent `addChronicStress(0)` reduces it to
1.5. The cap could apply to the total pool or only to manual contributions.
The current paths disagree at this edge. See
`js/physiology-engine.js:1330–1332, 2283–2291, 3385–3389`.
Similarly, with `stressResponse:0`, `dawn:1` and a preloaded chronic level
of 0.5 at 21:55, the level freezes and still raises midnight amplitude
from 0.150 to 0.1725. Disabling stress after it accumulated differs from
a stress-free initialisation.

### 3.3 Acute stress, chronic stress and relaxation

At 14:00 add a dimensionless 0.2 with `addAcuteStress`, `addChronicStress`
or both. Compare at 60 min. These are imposed model inputs, without a
conversion to questionnaire or hormone measurements.

| Input | BG at 60 min | Current ISF (mmol/L per unit) |
|---|---:|---:|
| None | 5.498 / 5.498 | 3.000 |
| Acute | 6.137 / 6.139 | 3.000 |
| Chronic | 6.093 / 6.089 | 2.769 |
| Both | 6.737 / 6.735 | 2.769 |

The acute term raises EGP directly. It leaves ISF unchanged here. Chronic
stress affects both outputs. Adding 30 min high relaxation at baseline
gave 5.430 / 5.431 vs 5.499 / 5.499 at rest. With acute stress 0.2 the
same comparison was 5.512 / 5.516 vs 5.909 / 5.909. The 0.015/min removal,
0.3 chronic fraction and transient 5% ISF uplift are assumed. The engine
still charges liver exercise capacity during relaxation despite zero
**muscle** glycogen-use scaling (`js/physiology-engine.js:315–327,
1425–1430, 1958, 2411–2426, 2743–2754`). This distinction matters when
interpreting the liver estimate as a proxy for capacity.

Wiesli et al. 2005 (PMID 16043731, indexed abstract) found a delayed
post-meal fall in a controlled stress protocol, without a significant
fasting response in a separate group. A prescribed acute input is not a
prediction of an individual's response to an exam. In Elbarbary et al.
2026 (PMID 41851907), 53 adolescents using automated insulin delivery had
higher automatic basal and correction delivery during exams (26.9 to 32.5
and 13.4 to 17.3 U/day, Table 1). The difference in time in range was
not significant (78.2% vs 75.1%, P = 0.086). Table, narrative and abstract
differ on exact sensor means and total-dose dispersion. Adaptive delivery
and the absence of an untreated comparator prevent estimating a fixed
stress coefficient from these outcomes.

## 4. Section-by-section appraisal and bounded literature update

The search on 18 December 2026 targeted PubMed-indexed 2025–26 human T1D
research using exercise order, timing, resistance, competition, heart rate,
sleep restriction or optimisation, perceived stress, distress and CGM.
Older targeted searches checked sequence experiments and the proposed
sleep–dawn citation. Original articles were preferred. This was a targeted
update, without a systematic search or pooled estimate. PMID identifiers
below identify records even where direct access to publisher pages was
restricted.

| [BG-SCIENCE](../BG-SCIENCE.md) section | Assessment and remaining question |
|---|---|
| §8 aerobic exercise | Keep the distinction between contraction, altered insulin exposure and later sensitisation. The three game intensities do not identify an individual's oxygen uptake or lactate threshold. Shetty provides a useful differential comparison, with the absolute mismatch above. |
| §9 resistance and sprinting | Keep tracer flux, plasma concentration and sensor outcomes separate. The source correctly calls Young's 1.26 total disposal. Yardley 2012 adds an order experiment. TREX adds a post-exercise timing comparison. A 45-minute strength bout cannot represent every interval protocol. |
| §10 exercise-induced inflammation | The prior appraisal distinguishes damaging eccentric work from ordinary exercise. None of the new endpoints identifies damage-specific resistance or its duration. Adding a universal delayed penalty would be unjustified. |
| §10b relaxation | Physiological plausibility and multicomponent interventions cannot isolate an acute ISF gain from breathing, stretching or meditation in T1D. A controlled T1D experiment with acute glucose flux or insulin action would reopen the question. |
| §§11–13 counterregulation and dawn | A glucose rise after a low, a dawn signal and waning insulin have distinct candidate explanations. The low-glucose activity probe and alarm trace above establish game behaviour only. Counterregulation thresholds and the frequency of spontaneous overnight rebound were outside this subreview. |
| §14 circadian sensitivity | The documented between-person variation limits transfer of one fixed clock curve. A study jointly controlling feeding state, insulin exposure, sleep timing and exercise would better distinguish circadian effects. |
| §18 sleep | Separate acute restriction, disrupted sleep and a behavioural programme. The 2026 trial is now covered in the local chapter. Neither it nor Donga establishes the wake-duration distribution, the 30-minute post-exercise interval or the daily stress coefficient. |
| §20 psychological stress | Distinguish an imposed laboratory stressor, perceived distress and adaptive insulin delivery. Recent evidence supports recording direction of association and treatment response explicitly. The evidence cannot convert a distress score into the engine's chronic stress pool. |

Three additional comparisons are particularly useful.

1. Al Ozairi et al. 2026, TREX (PMID 42265980), Table 2, compared six-hour
   mean sensor glucose after resistance exercise. The morning fasted,
   morning fed and afternoon fed arms averaged 9.46, 9.20 and 8.65 mmol/L
   respectively among 66 participants, with endpoint-specific exclusions.
   The table fixes the order of the values despite ambiguous wording in the
   abstract. The principal comparison changes both time and feeding. There
   was no afternoon fasted arm. This cannot calibrate a clock multiplier
   independently of meal and treatment context.
2. Johansen et al. 2026 (PMID 43155935, abstract only) reported higher
   competition-day glucose and adrenaline than on a matched test-run day.
   The initial post-run rise in T1D did not differ significantly between
   conditions. An intensity label alone misses anticipatory or competitive
   context. Increasing every high-intensity hepatic rate to match a race
   would generalise beyond this comparison.
3. Gonzalez et al. 2025 (PMID 40554543, abstract only for appraisal)
   linked recent glucose dysregulation to subsequent diabetes distress.
   Distress did not predict most subsequent sensor metrics. One association
   with less subsequent time low prevents interpreting the reverse direction
   as completely absent. A fixed upward glucose effect per unit of distress
   would ignore direction, treatment and behaviour.

**Source trace.** The nine claim-specific checks below used original PDF
page images or visually rendered original HTML/XML passages. The checks
are retrievable in the private knowledge-base directory
`private-literature/verified-claims/<full SHA-256>/exercise-sleep-science-2026-12-18.json`.
Most reading copies are in the simulator's private `docs/references`.
The Donga XML is in the knowledge-base article directory. The private
`intake-2026-12-18-exercise-sleep.json` records the new Yardley and Huang PDFs.
Reading copies, abstracts and archive conversions are distinct evidence levels.

| Original and SHA-256 prefix | Inspected region |
|---|---|
| Shetty 2021 `e3d412afbb38` | HTML abstract, clamp and exercise completion results |
| Young 2023 `267eca1ab4de` | HTML abstract, methods and integrated EGP and Rd results |
| Breen 2011 `5360ba55b44e` | HTML methods and Table 3 |
| Yardley 2012 `3fa7255e5f40` | PDF pp. 669–670, abstract, sequence and glucose management |
| Al Ozairi 2026 `d0eb9e9eb7c2` | PDF pp. 1 and 6, abstract and Table 2 |
| Donga 2010 `c947b3c55431` | XML methods and Table 1 |
| Huang 2017 `b3c17977dac3` | PDF pp. 1 and 4, abstract and Table 1 |
| Martyn-Nemeth 2026 `95eb914cf891` | HTML enrolment and primary, secondary and exploratory results |
| Elbarbary 2026 `067657a4ce78` | PDF pp. 1 and 5, abstract, Table 1 and adjacent text |

Some publisher pages returned HTTP 403 and some article requests presented
an access challenge. Gonzalez and Johansen are therefore limited to indexed
abstracts in this appraisal. No public access claim is made for those links.

## 5. Decision and verification status

1. **STATUS ✅ FIKSET (2026-12-18, local).** The authorised technical
   corrections are recorded in the [repair report](2026-12-18_activity-restore-fix.md).
   The separate implementation text in §§6, 8 and 9 now describes the
   exercise kinetics, endpoint limitations and sleep timing. Section 8
   distinguishes a sensitivity index from a dose prediction. At 08:00,
   14:00 and 19:00 the fixed curve supplies 0.70, 1.00 and 1.20, with
   interpolation beginning at 14:00. Hepatic suppression depends on x3
   and muscle action uses a nonlinear insulin response
   (`js/hovorka.js:522–552, 671, 768–775`). The earlier percentage claims
   for required insulin were withdrawn. No physiological parameter or
   regression threshold was changed in this scientific update.
2. **STATUS ✅ FIKSET (2026-12-18, local).** Activity transitions preserve the
   decaying response. **STATUS ❌ ÅBEN.** The scope of sleep and stress
   switches, pending-pool cap and clinical interpretation of absolute GIR
   remain unresolved. **STATUS ⚠️ DELVIST.** Reduced heart-rate response
   at low glucose leaves nominal energy and session bookkeeping active.
   Reopen these questions when intended switch semantics are specified or
   comparable protocols become available. They are recommendations for
   review, without approval for recalibration.
3. **Verification.** With the local changes, `tests/activity-restore.test.cjs`
   passed all 12 conditions and `tests/simulation.test.js` passed 197/197
   on 18 December. The experiments above are additional checks outside
   those suites. This report records local findings only. Commit, deployment
   and public release are separate decisions.
