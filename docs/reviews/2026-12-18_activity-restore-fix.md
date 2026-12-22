# Restoring exercise in What If and closing the awake interval in Box Challenge

18 December 2026. Review baseline `cecb07f`. Scope limited to continuation of
an active session and the sleep state on interruption. Local verification
precedes any separate decision about release. The [scientific review](2026-12-18_exercise-sleep-science.md)
addresses calibration and unresolved physiological questions separately.

## 1. Background

The December physiology review identified three ways an activity could keep
affecting the model after it ended. A saved state taken during exercise
retained an open sensitivity session and an open wake interval after stop.
Separately, a Box Challenge restart following hypoglycaemia or ketoacidosis
cleared the activity while leaving the person awake indefinitely. A manual
stop could also be lost when replay began partway through a session.

The user authorised correcting unambiguous defects. The earlier decisions
on [continuous exercise effects](2026-07-23_exercise-model-continuity-fix.md),
[sleep and wake intervals](2026-07-27_sleep-wake-state-fix.md) and
[Box Challenge resets](2026-07-23_box-respawn-state-fix.md) set the expected
behaviour. Their existing stop and recovery rules apply here.

## 2. Diagnosis

1. **Restoration. STATUS ✅ FIKSET (2026-12-18, local).** At activity start,
   the active session points to the same entry as the last element of
   `activeMotion`. Physical activity also keeps a pointer to the most recent
   wake interval. Deep copying the fields separately broke both relationships.
   Stop then closed copies while the calculations continued to read the open
   entries. The symptom occurred with an ordinary JavaScript object passed
   directly between the two API calls. JSON conversion was unnecessary.
2. **Liver state on continuation. STATUS ✅ FIKSET (2026-12-18, local).**
   During activity, the liver capacity calculation reads the preceding
   `stressMultiplier` before the next value is computed. A fresh engine used
   its own 1.0 at the first resumed step. After relinking the two records
   alone, high-intensity strength exercise still left the restored estimate
   0.05324 g higher at a one-minute step and 0.02645 g higher at half a minute.
3. **Interrupted activity. STATUS ✅ FIKSET (2026-12-18, local).**
   `_resetToStableBG` retained accrued sleep debt as intended. It also kept
   the open interval and the flag that forces wakefulness, without any active
   session left to close them. The earlier fix for lingering exercise-related
   hepatic activity remains in place.
4. **What If continuation. STATUS ✅ FIKSET (2026-12-18, local).** A start
   before the export window only survives inside the saved engine state.
   The stop from a later manual action was missing there. The action log
   also retained the scheduled duration when the player stopped early.

## 3. Decision and limits

1. After copying the snapshot, point the active objects back at the imported
   history entries. A new activity can only start after the previous one ends.
   Its sensitivity session is appended last. Opening or extending a wake
   interval also affects the last entry. Include the previous hepatic
   multiplier in the copied core state. The original snapshot stays unchanged.
2. Reuse the wake interval closure from normal stop immediately before a
   Box restart clears the activity. The final time is the later of a previous
   overlapping awakening and the stop time plus 30 minutes. Only minutes in
   the existing 22:00–07:00 sleep window accrue. A full activity stop here
   would additionally emit an activity-ended event and book exercise calories
   just before clearing them. The shared interval method avoids those effects.
3. Use the same activity-ended event as the graph to update the action
   matching the original start minute and type. For a session already
   running at the start of the replay window, copy its actual full duration
   into the exported activity, preserving the original start time. The
   minute resolution matches the event log. Replaying a second start
   would also restart heart rate and exercise sensitivity. Copying just
   the changed objects leaves the stored midnight state untouched.
4. The duration, 30-minute tail, stress conversion, sensitivity components
   and glucose equations are unchanged. These tests establish state
   consistency. They provide no clinical calibration for the wake period
   or the physiological effects of sleep loss. The direct object contract
   in [MODEL-API](../MODEL-API.md) preserves non-finite sentinels. A text
   round trip through JSON loses those values and falls outside that contract.

## 4. Verification

Use the embedded Node runtime from the project root.

```powershell
& '.\tests\.bin\node.exe' tests/physiology-engine-api.test.js
& '.\tests\.bin\node.exe' tests/activity-restore.test.cjs
& '.\tests\.bin\node.exe' tests/simulation.test.js
```

The new checks first failed on the earlier code. The API suite then passed
35/35, the separate Box and replay probe passed all 12 combinations, and the simulation
suite passed 197/197 at this repair stage.

### Midnight continuation

At 23:45 initialise a 70 kg, ISF 3, ICR 10 engine with the default steady-state
target, seed 282, noise off, dawn and dawn variability off. Start 30 minutes
of medium cardio. At midnight export and immediately import one arm, with
the other uninterrupted. The stop at 00:15 has the same BG in both arms.
The differences emerge during recovery. Values below are plasma glucose
in mmol/L at 02:15, two hours after stop.

| Step (min) | Uninterrupted | Imported before repair | Imported after repair |
|---:|---:|---:|---:|
| 1 | 4.566748 | 3.825772 | 4.566748 |
| 0.5 | 4.550724 | 3.815842 | 4.550724 |
| 0.125 | 4.542290 | 3.808378 | 4.542290 |

At one minute the post-exercise muscle sensitivity factor changed from 2.500
to the control value 1.213. Recorded wake time fell from 2.5 to 1 h. The 07:00
pending stress increment fell from 0.30 to 0.06 and glucose changed from
3.588 to 5.017 mmol/L, matching the control. Relinking just the sensitivity
record recovered glucose up to 07:00 and left wake time wrong. Relinking
just the sleep record recovered sleep debt and left glucose wrong. The
separate multiplier check used high strength over the same time interval,
with a fresh receiving engine. After repair both liver capacity differences
were zero.

The permanent test uses both automatic and manual stop, all four activity
types, and steps of 1 and 0.5 minutes.

### What If across midnight

The separate simulator test starts a Box game with the clock placed on day
4 at 23:45, the initial snapshot outside the 72-hour export window and the
basal depot re-established. At 00:15 the export starts from minute 5760
and contains no new start. The check compares a replay to the running game
and compares the original midnight state to a deep copy taken before stop.
Before adding the duration correction, replaying the original state with
the other engine fixes in place isolated the remaining error. Readings are
at 02:15. Paired numbers are for 1 and 0.5 minute steps respectively.

| Actual duration 30 min | Previous replay BG (mmol/L) | Corrected and uninterrupted BG (mmol/L) | Awake before → after |
|---|---:|---:|---:|
| Open duration, stopped manually | 2.690225 / 2.689436 | 4.566748 / 4.550724 | 150 → 60 min |
| Planned 60 min, stopped early | 4.586638 / 4.581413 | 4.566748 / 4.550724 | 90 → 60 min |
| Planned 30 min, automatic stop | 4.566748 / 4.550724 | 4.566748 / 4.550724 | 60 → 60 min |

These are headless tests of simulator export and engine replay. They do
not exercise browser rendering, sub-minute manual stops or a future stop
that is still unknown at export.

### Box interruption

Start 30 minutes of low cardio at 23:00. Invoke `loseLife` after five
minutes in a Box simulator with two lives remaining after the loss. For
both hypoglycaemia and ketoacidosis, the 23:35 sleep boundary is now observed
and no separate activity-ended event fires. After an ordinary box collision
the scheduled session still finishes at 23:30, emits one event and allows
sleep from midnight. The extra probe below isolates the reset at 7 mmol/L
with dawn disabled and checks the accumulated overnight effect.

| Five minutes elapsed at reset | Awake time by 01:00 | Pending stress at 07:00 |
|---|---:|---:|
| No activity | 0 min | 0 |
| Interrupted before repair | 120 min | 0.300 |
| Stopped normally before reset | 35 min | 0.035 |
| Interrupted after repair | 35 min | 0.035 |

All three step sizes gave the same duration and stress results.

## 5. Review input

The exercise reviewer reproduced the defects in isolation, then tested the
running simulator's Box loss and What If export paths. The lead accepted
reuse of normal wake closure and the correction of missing stops. No new
parameter or external clinical estimate was proposed.

## 6. Files cited

Line anchors refer to the local repair stage.

1. `js/physiology-engine.js:1250–1268, 2410–2428, 2665–2686, 3438–3461, 3470–3495, 3505–3528, 3538–3571, 3788–3800, 3833–3851, 3858–3864`.
2. `js/simulator.js:1318–1336, 1722–1731, 2120–2137, 2214–2247, 2692–2706, 2737–2742, 3588–3598, 3930–3936`.
3. `js/game.js:424–451, 523–563` and `js/editor.js:213–221, 2713–2719` for direct object transfer.
4. `tests/physiology-engine-api.test.js:131–172` and `tests/activity-restore.test.cjs:1–98`.

## Status

All four technical findings are fixed and tested locally on 18 December
2026. A release decision remains separate.
