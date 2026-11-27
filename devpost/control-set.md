# Control set: planted head paths and the decisions expected from them

Written on 24 November 2026, before any Lens code exists. The expected outcomes are fixed here and in `control-set.json`, and both are committed with the first commit. The Lens's LEAF results are compared against them, and any miss is published and fixed, not re-labelled.

Targets, tolerances, hold times and the rule's defaults come from `epley-targets.json` (derivation in `clinical-spec.md`). Values marked (default) are design choices, not published figures.

## The hold rule under test

Every frame, for the current step k with target direction t, tolerance T and hold time H:

1. Face direction f is the camera's forward vector in the bed frame (set at calibration: +y up, +z along the bed toward its foot).
2. Error e = angle between f and t, in degrees. Step 5 (sit up) uses only the elevation of f against the target's elevation, within 30.
3. On target: e <= T. Once on target, the face counts as off only when e > T + 3 (the margin, default).
4. Still: f is less than 5 degrees from where it was 0.5 s earlier, which is an average under 10 degrees per second over the last half second (default). Until 0.5 s of readings exist, the head counts as moving.
5. The hold timer runs only while on target and still. Moving while on target pauses it. Leaving the target after the timer has started pauses it and opens a drift record (how long, largest e), which closes when the face is back on target. The timer never resets within a step (default).
6. When the timer reaches H, the step is complete and the next target appears.
7. The session log keeps, per step: mean e while the timer ran, time to complete, seconds spent still but off target, number of drifts, largest drift.
8. Next session: the step with the largest drift gets an extra guide. The trail of grains is shown from the moment that step begins, leading from where the previous ring was to this one, the line reads "Last time you drifted here.", and a spoken cue names last session's drift in degrees. Tolerances never change between sessions.

Head pose comes from a single source with two modes: device tracking (the camera) in normal use, and a replay of a planted or recorded path in tests. The rule reads only that source, so the same code is tested and demonstrated.

## Ablation

Timer-only mode: the same Lens with rules 3 to 5 switched off, so each step's timer runs from the moment the step appears, whatever the head does. This is what the printed sheet and the instruction apps do. Every scenario is run in both modes. The ablation keeps everything else, including the replay source and the log.

## The paths as data

`control-set.json` holds each planted path as keyframes `[seconds, azimuth, elevation]` in the bed frame, with the face direction following the great circle between keyframes at a constant rate. Time 0 is the moment step 1 appears. Every planted move between positions runs at 60 degrees per second, and each path starts with one second sitting still, looking along the bed. The same file holds the expected outcome of each scenario in both modes, as numbers. The Lens replays these keyframes in its LEAF scenarios.

How on-time is judged: after the head arrives and stops, the rule needs up to 0.5 s to see that it is still, so a hold that starts on arrival completes between H and H + 1 s after the arrival. A plain timer completes step k at the sum of the hold times up to k (5, 35, 65, 95 and 125 s), within 0.25 s.

## Scenarios (right ear unless stated)

| # | Planted path | Expected, head-aware | Expected, timer-only |
|---|---|---|---|
| C1 | Correct: each step at its target (e = 0), still, held H + 2 s. | All five steps complete, each between H and H + 1 s after the head arrives. 0 drifts. The final card shows 4 of 4 positions held. | Completes, each step H after it appeared, whether or not the head has arrived. |
| C1b | C1, but sitting up over the side of the bed (facing 90 degrees left) with the chin 20 degrees down. | Step 5 completes: it checks elevation only, and 20 is inside 30. | Completes. |
| C2 | The typical self-done step 4: steps 1 to 3 at target; step 4 rolled 25 degrees short of its target (the published mean signed error at step 4 without feedback was -24.8, `sources.md` entry 6), still, held 60 s; then corrected to 5 degrees short. | The step 4 timer stays at 0 until the correction, with the target and the gap drawn; 60 to 62.5 s are logged as still but off target; it completes 30 to 31 s after the corrected pose is reached. | Step 4 "completes" at 95 s with the face 25 degrees off the target. |
| C3 | Right place, still moving: step 2 inside the cone (6 degrees off) but circling the target at 20 degrees per second for 40 s; then still. | Timer stays at 0 while circling; completes 30 to 31 s after the head stops. | Step 2 completes at 35 s, while the head is moving. |
| C4 | Still, wrong place: step 2 held still 35 degrees off for 45 s. | Timer stays at 0; the step does not complete. | Step 2 completes at 35 s with the face 35 degrees off. |
| C5 | Drift mid-hold: step 3 on target for 15 s, then 30 degrees off for 5 s, then back on target. | The timer stops between 14 and 15.5 s (15 s less the time to see the head was still), holds there during the drift, then completes 15 to 16.5 s after the return. Log for step 3: 1 drift, largest 30 (within 0.5). | Completes at 65 s, 30 s after the step appeared; no drift in the log. |
| C6a | Tolerance edge at step 4 (T = 20): still at e = 19 for 35 s. | Completes. | Completes. |
| C6b | The same at e = 21. | Timer stays at 0. | Completes, with the face 21 degrees off. |
| C6c | The margin: step 4 on target at e = 19 for 10 s, eases out to e = 22 for 10 s (inside the 3 degree margin), back to 19. | The hold keeps counting through the 22: it completes 30 to 31 s after arrival, with 0 drifts. | Completes. |
| C7 | Left ear: C1 with the side set to left. | Targets mirrored: step 2 at azimuth -108.9, elevation 41.6; step 4 at azimuth +90, elevation -45. All complete. | Completes. |
| C8 | Safety check: "yes" to any emergency question (`clinical-spec.md` 2.1). | The session stops before step 1, the urgent-care message shows, and no target appears. | Same (the safety check is not part of the ablation). |
| C9 | Next session: after C5, the next session is started (in the preview, with "Skip ahead to 2:00 p.m."). | Session 2 opens on the safety check, then step 3 carries the extra guide: the trail from the start of the step, the line "Last time you drifted here.", and the spoken cue naming 30 degrees. | No guide (nothing was measured). |
| C10 | My recorded session (phyphox, `results/youtube-session.md`), replayed one step at a time: for each step, the Lens starts at that step and replays my recorded head path from the end of my previous hold to the end of my hold for this step. | Per step, the seconds the timer counted, the seconds still but off target, and whether the hold would have completed, written into `results/youtube-session.md` by `tools/holdrule/replay_session.py` before the replay runs in the Lens, then compared. | The same file's plain-timer column, written at the same time. |

C10 is replayed one step at a time because I paced the recording myself. Replayed as one piece, the Lens would still be waiting at a step I had already left, and every later step would read as a miss for the wrong reason.

Pass rule for the build: C1 to C9 match `control-set.json` exactly, inside the time windows it gives. C10 must match the decisions written before its run, with counted seconds inside 1 s; a mismatch is reported as found.

## Checked before the build

A Python reference of the rule (`tools/holdrule/hold_rule.py`, standard library only) runs every planted path in both modes. This is a check that the expectations follow from the rule as written. It is not a run of the Lens.

- `py -3 tools/holdrule/control_paths.py` prints each scenario's outcome against its expectation. On 24 November all 22 hold, at 24, 30, 60 and 90 frames per second.
- `py -3 tools/holdrule/test_hold_rule.py` (16 tests) runs 40 random head paths and checks what must hold on any path (the count never passes the hold time or goes down, every second of a step is accounted for, head tracking never finishes more steps than a plain timer). It also plants ten broken versions of the rule and requires each to fail the scenario written for it: no stillness check and a loose one (C3), no target check (C2, C4), a tolerance 2 degrees wider (C6b) and narrower (C6a), no margin (C6c), a margin of 12 (C5), a timer that resets on leaving (C5), a full-direction check at step 5 (C1b), no drift record (C5, C9).

The whole chain was also run once on a simulated phone recording, with the commands of `phyphox-protocol.md`: a session done correctly except that step 4 is rolled 65 degrees where 90 are needed. The analyzer reads it as 24.9 degrees short on the published measure (the paper's mean is 24.8) and 24.7 degrees of face error; replayed through the rule, step 4 counts 0 of the 34 seconds held, where a plain timer counts 30 and completes. So C2's 25 degrees is the published average case, not an exaggeration of it.

What that check changed in this document, all on 24 November and before any Lens code:

- Rule 4 now says exactly how stillness is measured. The first draft said "averaged over the last 0.5 s" without saying of what.
- Rule 5 now says a drift is recorded only after the timer has started. Being off target before the hold begins is not a drift.
- C1's timer-only column said "same times". A plain timer does not wait for the head to arrive, so it finishes earlier.
- C5 said the timer reaches 15. It stops a little under 15, because the first half second on target goes to confirming the head is still.
- C1b and C6c were added: nothing in the first draft tested the elevation-only check at step 5 or the 3 degree margin.
- C10 is replayed per step, for the reason above.
- Rule 8 and C9 were reworded once the look was set (`visual-spec.md`, the same day): the extra guide is the trail of grains, and the shown line stays within six words, with the degrees spoken. What is measured did not change: the step with the largest drift, and its size.
