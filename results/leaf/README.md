# The hold rule in the Lens, against the plain timer

Every path scenario of [`devpost/control-set.json`](../../devpost/control-set.json) run in the
Lens Studio preview as a LEAF test, twice: once with the head-aware hold rule, and once as the
timer-only ablation of `control-set.md` "Ablation", where the on-target, margin and stillness
checks are off and each step's timer runs from the moment the step appears. Both modes replay the
same planted head paths through the same Lens.

Written by `node tests/tools/leaf-results.mjs` from the Lens Studio log of the runs (`LensStudioLog-2026-12-01-07-59-42-744-92ddd.txt`) and from the control set. Nothing in this file is typed by hand. The verdict in each row is
the LEAF scenario manager's own line, which is the verdict even when the MCP call that started the
run times out at the transport.

The replay runs at 6 seconds of session time per second of real time, in fixed steps of 1/30 s, so the Lens asks the
rule the same questions at the same times as the Node reference at 30 frames per second. That is
what brings a 205 s scenario inside a 60 s call.

## Verdicts

| Scenario | Mode | Verdict | Manager's line | Real s | Session s |
|---|---|---|---|---|---|
| C1 | head-aware | PASSED | `[ 26.256s][otohome-c1-head-aware] PASSED` | 26.3 | 142.4 |
| C1 | timer-only | PASSED | `[ 23.123s][otohome-c1-timer-only] PASSED` | 23.1 | 126.9 |
| C1b | head-aware | PASSED | `[ 25.572s][otohome-c1b-head-aware] PASSED` | 25.6 | 141.3 |
| C1b | timer-only | PASSED | `[ 23.121s][otohome-c1b-timer-only] PASSED` | 23.1 | 126.9 |
| C2 | head-aware | PASSED | `[ 36.821s][otohome-c2-head-aware] PASSED` | 36.8 | 205.3 |
| C2 | timer-only | PASSED | `[ 23.110s][otohome-c2-timer-only] PASSED` | 23.1 | 127.0 |
| C3 | head-aware | PASSED | `[ 33.010s][otohome-c3-head-aware] PASSED` | 33.0 | 182.4 |
| C3 | timer-only | PASSED | `[ 23.097s][otohome-c3-timer-only] PASSED` | 23.1 | 126.9 |
| C4 | head-aware | PASSED | `[ 11.373s][otohome-c4-head-aware] PASSED` | 11.4 | 54.3 |
| C4 | timer-only | PASSED | `[ 11.320s][otohome-c4-timer-only] PASSED` | 11.3 | 54.3 |
| C5 | head-aware | PASSED | `[ 27.911s][otohome-c5-head-aware] PASSED` | 27.9 | 151.4 |
| C5 | timer-only | PASSED | `[ 23.116s][otohome-c5-timer-only] PASSED` | 23.1 | 126.9 |
| C6a | head-aware | PASSED | `[ 20.902s][otohome-c6a-head-aware] PASSED` | 20.9 | 111.6 |
| C6a | timer-only | PASSED | `[ 20.909s][otohome-c6a-timer-only] PASSED` | 20.9 | 111.6 |
| C6b | head-aware | PASSED | `[ 20.918s][otohome-c6b-head-aware] PASSED` | 20.9 | 111.5 |
| C6b | timer-only | PASSED | `[ 20.875s][otohome-c6b-timer-only] PASSED` | 20.9 | 111.5 |
| C6c | head-aware | PASSED | `[ 21.526s][otohome-c6c-head-aware] PASSED` | 21.5 | 111.7 |
| C6c | timer-only | PASSED | `[ 21.590s][otohome-c6c-timer-only] PASSED` | 21.6 | 111.7 |
| C7 | head-aware | PASSED | `[ 25.727s][otohome-c7-head-aware] PASSED` | 25.7 | 142.4 |
| C7 | timer-only | PASSED | `[ 23.045s][otohome-c7-timer-only] PASSED` | 23.0 | 127.0 |
| C8 | both-modes | PASSED | `[  3.784s][otohome-c8-ui] PASSED` | 3.8 | - |
| C9 | head-aware | PASSED | `[ 44.986s][otohome-c9-head-aware] PASSED` | 45.0 | - |
| C9 | timer-only | PASSED | `[ 41.947s][otohome-c9-timer-only] PASSED` | 41.9 | - |
| Stop | both-modes | PASSED | `[  9.329s][otohome-stop-control] PASSED` | 9.3 | - |
| safety-2-yes | both-modes | PASSED | `[  4.492s][otohome-safety-2-yes] PASSED` | 4.5 | - |
| flat-yes | both-modes | PASSED | `[ 14.344s][otohome-flat-yes] PASSED` | 14.3 | - |
| double-pinch | both-modes | PASSED | `[  3.530s][otohome-double-pinch] PASSED` | 3.5 | - |
| clinician-setup | both-modes | PASSED | `[ 20.731s][otohome-clinician-setup] PASSED` | 20.7 | - |
| calibration | both-modes | PASSED | `[ 10.689s][otohome-calibration] PASSED` | 10.7 | - |
| day-1 | both-modes | PASSED | `[ 10.658s][otohome-day-1] PASSED` | 10.7 | - |
| day-2-yes | both-modes | PASSED | `[ 25.043s][otohome-day-2-yes] PASSED` | 25.0 | - |
| day-2-no | both-modes | PASSED | `[ 29.773s][otohome-day-2-no] PASSED` | 29.8 | - |
| day-8 | both-modes | PASSED | `[108.669s][otohome-day-8] PASSED` | 108.7 | - |
| day-2-double-pinch | both-modes | PASSED | `[ 19.607s][otohome-day-2-double-pinch] PASSED` | 19.6 | - |
| day-3-flat-stop | both-modes | PASSED | `[ 21.712s][otohome-day-3-flat-stop] PASSED` | 21.7 | - |

## Measured against expected

`complete_at_s` is the session time the step completed; the window beside it is the control set's.
A step the control set says must not complete is shown as `never`.

| Scenario | Mode | Step | complete_at_s | expected | timer first ran | must be ≥ | drifts | expected | largest drift | expected |
|---|---|---|---|---|---|---|---|---|---|---|
| C1 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C1 | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | 0 | - | - |
| C1 | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | 0 | - | - |
| C1 | head-aware | 4 | 107.30 | 106.90 to 107.90 | 77.33 | - | 0 | 0 | - | - |
| C1 | head-aware | 5 | 140.80 | 140.40 to 141.40 | 110.83 | - | 0 | 0 | - | - |
| C1 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C1 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C1 | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C1 | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C1 | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |
| C1b | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C1b | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | 0 | - | - |
| C1b | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | 0 | - | - |
| C1b | head-aware | 4 | 107.30 | 106.90 to 107.90 | 77.33 | - | 0 | 0 | - | - |
| C1b | head-aware | 5 | 139.73 | 139.32 to 140.32 | 109.77 | - | 0 | 0 | - | - |
| C1b | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C1b | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C1b | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C1b | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C1b | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |
| C2 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C2 | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | 0 | - | - |
| C2 | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | 0 | - | - |
| C2 | head-aware | 4 | 167.23 | 166.82 to 167.82 | 137.27 | 136.82 | 0 | 0 | - | - |
| C2 | head-aware | 5 | 203.73 | 203.34 to 204.34 | 173.77 | - | 0 | 0 | - | - |
| C2 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C2 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C2 | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C2 | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C2 | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |
| C3 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C3 | head-aware | 2 | 80.07 | 79.83 to 80.83 | 50.10 | 49.83 | 0 | 0 | - | - |
| C3 | head-aware | 3 | 113.80 | 113.40 to 114.40 | 83.83 | - | 0 | 0 | - | - |
| C3 | head-aware | 4 | 147.27 | 146.87 to 147.87 | 117.30 | - | 0 | 0 | - | - |
| C3 | head-aware | 5 | 180.77 | 180.37 to 181.37 | 150.80 | - | 0 | 0 | - | - |
| C3 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C3 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C3 | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C3 | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C3 | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |
| C4 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | - | - | - |
| C4 | head-aware | 2 | never | never | never | 54.35 | 0 | - | - | - |
| C4 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C4 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C4 | timer-only | 3 | never | never | 35.03 | - | 0 | - | - | - |
| C5 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C5 | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | 0 | - | - |
| C5 | head-aware | 3 | 80.17 | 79.43 to 80.93 | 43.87 | - | 1 | 1 | 30.0 | 29.50 to 30.50 |
| C5 | head-aware | 4 | 116.30 | 115.90 to 116.90 | 86.33 | - | 0 | 0 | - | - |
| C5 | head-aware | 5 | 149.80 | 149.40 to 150.40 | 119.83 | - | 0 | 0 | - | - |
| C5 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C5 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C5 | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C5 | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C5 | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |
| C6a | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | - | - | - |
| C6a | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | - | - | - |
| C6a | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | - | - | - |
| C6a | head-aware | 4 | 107.00 | 106.58 to 107.58 | 77.03 | - | 0 | - | - | - |
| C6a | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C6a | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C6a | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C6a | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C6b | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | - | - | - |
| C6b | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | - | - | - |
| C6b | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | - | - | - |
| C6b | head-aware | 4 | never | never | never | 111.55 | 0 | - | - | - |
| C6b | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C6b | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C6b | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C6b | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C6c | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | - | - | - |
| C6c | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | - | - | - |
| C6c | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | - | - | - |
| C6c | head-aware | 4 | 107.00 | 106.58 to 107.58 | 77.03 | - | 0 | 0 | - | - |
| C6c | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C6c | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C6c | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C6c | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C7 | head-aware | 1 | 7.17 | 6.75 to 7.75 | 2.20 | - | 0 | 0 | - | - |
| C7 | head-aware | 2 | 40.33 | 39.93 to 40.93 | 10.37 | - | 0 | 0 | - | - |
| C7 | head-aware | 3 | 73.83 | 73.43 to 74.43 | 43.87 | - | 0 | 0 | - | - |
| C7 | head-aware | 4 | 107.30 | 106.90 to 107.90 | 77.33 | - | 0 | 0 | - | - |
| C7 | head-aware | 5 | 140.80 | 140.40 to 141.40 | 110.83 | - | 0 | 0 | - | - |
| C7 | timer-only | 1 | 5.00 | 5.00 to 5.25 | 0.00 | - | 0 | - | - | - |
| C7 | timer-only | 2 | 35.00 | 35.00 to 35.25 | 5.03 | - | 0 | - | - | - |
| C7 | timer-only | 3 | 65.00 | 65.00 to 65.25 | 35.03 | - | 0 | - | - | - |
| C7 | timer-only | 4 | 95.00 | 95.00 to 95.25 | 65.03 | - | 0 | - | - | - |
| C7 | timer-only | 5 | 125.00 | 125.00 to 125.25 | 95.03 | - | 0 | - | - | - |

## The ablation

On the same recorded paths, the plain timer called **7 of its 44 completed holds** complete with the face outside the step's own tolerance. The head-aware rule
called 0 of its 42. The holds the timer credited to a head that was not in the position:

| Scenario | Step | Face was off by | Tolerance |
|---|---|---|---|
| C2 | 4 | 25.0° | 20° |
| C3 | 3 | 94.0° | 20° |
| C3 | 4 | 88.3° | 20° |
| C3 | 5 | 45.0° | 30° |
| C4 | 2 | 35.0° | 20° |
| C6b | 4 | 21.0° | 20° |
| C6c | 4 | 22.0° | 20° |

### Side by side

What the head-aware rule did on each path, and what the plain timer did on the same path. The
error is how far the face was from that step's target at the moment the step was called complete,
as the rule measures it: an angle for steps 1 to 4, an elevation gap for step 5.

| Scenario | Path | Head-aware | Timer-only |
|---|---|---|---|
| C1 | Correct path: every step at its target, still. | 5 of 5 steps held, worst error at completion 0.0°, session complete | 5 of 5 steps held, worst error at completion 0.0°, session complete |
| C1b | Correct path, sitting up facing the side of the bed with the chin 20 degrees down. | 5 of 5 steps held, worst error at completion 20.0°, session complete | 5 of 5 steps held, worst error at completion 20.0°, session complete |
| C2 | Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected. | 5 of 5 steps held, worst error at completion 5.0°, session complete | 5 of 5 steps held, worst error at completion 25.0°, session complete |
| C3 | Step 2 inside the cone (6 degrees off) but circling at 20 degrees per second for 40 s; then still. | 5 of 5 steps held, worst error at completion 6.0°, session complete | 5 of 5 steps held, worst error at completion 94.0°, session complete |
| C4 | Step 2 held still 35 degrees off for 45 s. | 1 of 5 steps held, worst error at completion 0.0°, session not complete | 2 of 5 steps held, worst error at completion 35.0°, session not complete |
| C5 | Step 3 on target 15 s, 30 degrees off for 5 s, back on target. | 5 of 5 steps held, worst error at completion 0.0°, session complete | 5 of 5 steps held, worst error at completion 0.0°, session complete |
| C6a | Step 4 held still 19 degrees off for 35 s (tolerance 20). | 4 of 5 steps held, worst error at completion 19.0°, session not complete | 4 of 5 steps held, worst error at completion 19.0°, session not complete |
| C6b | Step 4 held still 21 degrees off for 35 s (tolerance 20). | 3 of 5 steps held, worst error at completion 0.0°, session not complete | 4 of 5 steps held, worst error at completion 21.0°, session not complete |
| C6c | Step 4 on target at 19 degrees off, eases out to 22 for 10 s (inside the 3 degree margin), back to 19. | 4 of 5 steps held, worst error at completion 19.0°, session not complete | 4 of 5 steps held, worst error at completion 22.0°, session not complete |
| C7 | Left ear: the correct path with the side set to left. | 5 of 5 steps held, worst error at completion 0.0°, session complete | 5 of 5 steps held, worst error at completion 0.0°, session complete |

## What the Lens said

Everything shown is also spoken (`visual-spec.md` 8, the Spoken column), because the eyes may be
shut while the room spins. The lines are clips recorded by a person and they are not recorded yet,
so nothing is heard today. The Lens writes each line to the log as it says it, clip or no clip, and
every replayed path checks what it said against what it showed: each shown step's own line once and
in order, for the ear being treated; "Ten seconds left." once in each 30 second hold and never in
the 5 second one; the Moved line when a step showed Moved, at most once every 6 seconds; "Hold
still." on entering Hold still, once the step's own line has had 2 seconds, and not again within 4
seconds (where the count has begun by then it is not said at all); and nothing else. 20 of 20 replayed runs passed all five.

| Run | What it is | The lines it said, in order |
|---|---|---|
| C1, head-aware | a clean right-ear session | `step-1-right step-2-right ten-seconds step-3-right ten-seconds step-4-right ten-seconds step-5 ten-seconds` |
| C5, head-aware | a drift in the middle of position 3's hold | `step-1-right step-2-right ten-seconds step-3-right hold-still moved hold-still ten-seconds step-4-right hold-still ten-seconds step-5 ten-seconds` |
| C7, head-aware | the left ear | `step-1-left hold-still step-2-left ten-seconds step-3-left ten-seconds step-4-left ten-seconds step-5 ten-seconds` |
| C1, timer-only | the plain timer, which never asks for stillness | `step-1-right step-2-right ten-seconds step-3-right ten-seconds step-4-right ten-seconds step-5 ten-seconds` |

The ids are the clips' names: the list to record is [`devpost/voice-lines.md`](../../devpost/voice-lines.md).
C9 below checks the next session's guide line, and the Stop scenario that nothing is said after Stop.

## The safety stops, the setup, the calibration, the next session and the programme's end

These are not planted paths: they are about what the Lens shows, what a pinch does and what
it remembers afterwards. Their buttons are pressed through LEAF's own interactor, which goes
through the interaction kit, the Interactable on the button and the UI Kit's state machine,
the same path a far-field pinch takes on the glasses. C8 and C9 are the control set's own;
the rest are beyond it, from `clinical-spec.md` Part 2 and `design-brief.md`. The six named
`day-` are the programme's end (`clinical-spec.md` 2.5, `visual-spec.md` 9): in them the day
is moved on only by doing every session of the day and pressing "Skip ahead to 9:00 a.m.
tomorrow", so the one that reaches day 8 has done a week of sessions. Every check each one ran:

**C8, both-modes**: Safety check: yes to any emergency question.

Expected: The session stops before step 1, the urgent-care message shows, no target appears.

- ok: the card up before anything is pressed = "safety-1", expected "safety-1"
- ok: the two equal-weight answers are up: ["None of these","Yes, one of these"]
- ok: no ring before the safety screens are answered
- ok: the card after Yes = "stop-emergency", expected "stop-emergency"
- ok: the stage after Yes = "stopped-safety", expected "stopped-safety"
- ok: the session is not running
- ok: no ring appears
- ok: step 1 never began
- ok: the stop card carries one button, Close
- ok: the card has words to read
- ok: its title = "Stop here", expected "Stop here"
- ok: its one thing to do, from clinical-spec.md 2.1 = "Call 911 or your local emergency number now.", expected "Call 911 or your local emergency number now."
- ok: its body = "These signs do not fit positional vertigo. Do not do the exercise today.", expected "These signs do not fit positional vertigo. Do not do the exercise today."
- ok: it is framed, and it is the only card that is
- ok: Close leaves nothing up = "", expected ""
- ok: a new start the same day shows the stop card again, not the safety screens = "stop-emergency", expected "stop-emergency"
- ok: and still no ring

**C9, head-aware**: Next session after C5: the step that drifted most carries the extra guide.

Expected: {"guide":{"step":3,"drift_deg":30}}

- ok: session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 1: the lying-flat question is asked before the day's first session
- ok: the stage once session 1 is over = "record", expected "record"
- ok: session 1 was recorded
- ok: the recorded guide step = 3, expected 3
- ok: the recorded guide = 30 deg, expected 30 within 1
- ok: the record card carries "Skip ahead to 2:00 p.m.": ["Done for now","Skip ahead to 2:00 p.m."]
- ok: session 2 opens on the safety check = "safety-1", expected "safety-1"
- ok: session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 2: the lying-flat question is not asked again today
- ok: session 2 carries the guide {"step":3,"drift_deg":30}, expected step 3 at 30 deg
- ok: the calibration line was said once, before anything else: 1 times
- ok: the guide's line was said once, at step 3: 1 times, at step 3
- ok: in place of step 3's own line, which was not said
- ok: step 3 showed "Last time you drifted here."
- ok: the trail of grains was on screen with the guide line
- ok: the guide ended once the face was on the ring: the line now reads "24 seconds left."

C9 in `control-set.md` also expects a spoken cue naming the 30 degrees. The Lens says the
guide's line at that step, and this scenario checks that it was said once, there, in place of
the step's own line. Two things fall short of the control set, and it is not edited to match.
The lines are clips recorded by a person, because Lens Studio's text-to-speech is deprecated,
and one recording cannot name every angle, so the recorded line is "Last time you drifted
here. Take it slowly." with no number in it. And the clips are not recorded yet, so today the
line is written to the log and shown, and nothing is heard.

**C9, timer-only**: Next session after C5: the step that drifted most carries the extra guide.

Expected: {"guide":null}

- ok: session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 1: the lying-flat question is asked before the day's first session
- ok: the stage once session 1 is over = "record", expected "record"
- ok: session 1 was recorded
- ok: the recorded guide step = 0, expected 0
- ok: the recorded guide = 0 deg, expected 0 within 1
- ok: the record card carries "Skip ahead to 2:00 p.m.": ["Done for now","Skip ahead to 2:00 p.m."]
- ok: session 2 opens on the safety check = "safety-1", expected "safety-1"
- ok: session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 2: the lying-flat question is not asked again today
- ok: session 2 carries no guide, because nothing was measured: got null
- ok: the calibration line was said once, before anything else: 1 times
- ok: the guide's line was never said, because nothing was measured
- ok: the guide line never showed, because nothing was measured

C9 in `control-set.md` also expects a spoken cue naming the 30 degrees. The Lens says the
guide's line at that step, and this scenario checks that it was said once, there, in place of
the step's own line. Two things fall short of the control set, and it is not edited to match.
The lines are clips recorded by a person, because Lens Studio's text-to-speech is deprecated,
and one recording cannot name every angle, so the recorded line is "Last time you drifted
here. Take it slowly." with no number in it. And the clips are not recorded yet, so today the
line is written to the log and shown, and nothing is heard.

**Stop, both-modes**: Stop beside the ring ends the session and records nothing

Expected: design-brief.md, "Hands and input": a large Stop near each ring. The session clock stops where it stopped, no further grain settles, and the Stop control goes with the ring.

- ok: the session: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the session: the second safety screen is up = "safety-2", expected "safety-2"
- ok: the session: the lying-flat question is asked before the day's first session
- ok: the Stop control is up beside the ring = "stop-control", expected "stop-control"
- ok: it carries one button, Stop: ["Stop"]
- ok: the session is running before Stop is pressed
- ok: grains were settling before Stop: 1
- ok: the session had been speaking before Stop: 3 lines
- ok: the session stopped
- ok: the ring is gone
- ok: the one line is cleared = "", expected ""
- ok: no grain is left in a ring that is gone = "0", expected "0"
- ok: the Stop control went with the ring: ""
- ok: the session clock stopped where Stop was pressed = "4.13", expected "4.13"
- ok: and no grain was added after it = "0", expected "0"
- ok: nothing was said after Stop: 0 lines
- ok: the stage after Stop = "stopped", expected "stopped"
- ok: the card after Stop = "stopped", expected "stopped"
- ok: it carries one button back to the start: ["Back to the start"]
- ok: nothing was recorded: a session that was stopped is not a session that was held
- ok: the start is the safety check = "safety-1", expected "safety-1"

**safety-2-yes, both-modes**: "Yes" on the second safety screen stops the session, and keeps it stopped

Expected: clinical-spec.md 2.1: "Do not start. Contact your clinician today." The card carries that message, no ring appears, and for the rest of that day a new start shows the card again. The next day the safety screens come back.

- ok: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the second safety screen is up = "safety-2", expected "safety-2"
- ok: the two equal-weight answers are up: ["None of these","Yes, one of these"]
- ok: the card after Yes = "stop-clinician", expected "stop-clinician"
- ok: the stage after Yes = "stopped-safety", expected "stopped-safety"
- ok: the card has words to read
- ok: its title = "Not today", expected "Not today"
- ok: its body, from clinical-spec.md 2.1 = "Contact your clinician today before you do this again. What you describe needs checking first.", expected "Contact your clinician today before you do this again. What you describe needs checking first."
- ok: it is framed, as the stop cards are
- ok: it carries one button, Close: ["Close"]
- ok: the session is not running
- ok: no ring appears
- ok: nothing was recorded
- ok: Close leaves nothing up = "", expected ""
- ok: and the flow idle = "idle", expected "idle"
- ok: a new start the same day shows it again = "stop-clinician", expected "stop-clinician"
- ok: and not the safety screens = "stopped-safety", expected "stopped-safety"
- ok: still no ring
- ok: the next day the check comes back = "safety-1", expected "safety-1"

**flat-yes, both-modes**: "Yes" to the lying-flat question stops the program until setup is done again

Expected: clinical-spec.md 2.3: "If yes: stop the Epley program and contact the clinician." The stop does not end with the day; only doing the clinician setup again lifts it. Close is not the way there: it closes the card. The card's second button, "Set up again with my clinician", opens the setup with nothing chosen and no Start until both rows are, and that Start is what lifts the stop. The lying-flat question is then asked again, even the same day.

- ok: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: the card after Yes = "stop-flat", expected "stop-flat"
- ok: the stage after Yes = "stopped-safety", expected "stopped-safety"
- ok: the card has words to read
- ok: its title = "Not today", expected "Not today"
- ok: its body, from clinical-spec.md 2.3 = "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre.", expected "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre."
- ok: it is framed, as the stop cards are
- ok: the session is not running
- ok: no ring appears
- ok: nothing was recorded
- ok: the answer was written down, not forgotten with the card
- ok: it carries Close and the way to the clinician's setup = "[\"Close\",\"Set up again with my clinician\"]", expected "[\"Close\",\"Set up again with my clinician\"]"
- ok: Close leaves nothing up = "", expected ""
- ok: and the flow at rest = "idle", expected "idle"
- ok: the stop stands after Close
- ok: a new start the same day shows it again = "stop-flat", expected "stop-flat"
- ok: and a month later, it is still up = "stop-flat", expected "stop-flat"
- ok: no ring, a month of starts later
- ok: "Set up again with my clinician" opens the clinician's screen = "setup", expected "setup"
- ok: with no ear marked and no count marked = "{\"ear\":\"\",\"sessionsADay\":0}", expected "{\"ear\":\"\",\"sessionsADay\":0}"
- ok: and no Start to press: ["Left","Right","2","3","4"]
- ok: opening it lifts nothing
- ok: with only the ear chosen there is still no Start, and the stop stands
- ok: with both chosen, Start is offered
- ok: and the stop still stands until it is pressed
- ok: Start on the setup done again goes on to the safety screens = "safety-1", expected "safety-1"
- ok: and that is what lifts the stop
- ok: the ear chosen again is the ear kept = "left", expected "left"
- ok: a second time, on one day: the card after Yes = "stop-flat", expected "stop-flat"
- ok: the question is on record as asked that day
- ok: "Set up again with my clinician" opens the clinician's screen = "setup", expected "setup"
- ok: with no ear marked and no count marked = "{\"ear\":\"\",\"sessionsADay\":0}", expected "{\"ear\":\"\",\"sessionsADay\":0}"
- ok: and no Start to press: ["Left","Right","2","3","4"]
- ok: opening it lifts nothing
- ok: with only the ear chosen there is still no Start, and the stop stands
- ok: with both chosen, Start is offered
- ok: and the stop still stands until it is pressed
- ok: Start on the setup done again goes on to the safety screens = "safety-1", expected "safety-1"
- ok: and that is what lifts the stop
- ok: after the setup is done again the lying-flat question is asked again the same day = "flat-question", expected "flat-question"
- ok: and no ring before it is answered

**double-pinch, both-modes**: A quick second pinch does not answer the screen it has not read

Expected: Both safety screens carry the same two answers in the same two places, so a press made in the first moments of a card is ignored: one pinch, one answer.

- ok: the second pinch landed 0.18 s after safety-2 appeared, inside the 0.4 s it ignores (attempt 1)
- ok: the card ignored that press
- ok: the second screen is still up, unanswered = "safety-2", expected "safety-2"
- ok: and the flow has not moved past it = "safety-2", expected "safety-2"
- ok: and no ring
- ok: read and then answered, the same button moves the flow on = "flat-question", expected "flat-question"

**clinician-setup, both-modes**: The ear and the sessions a day the clinician set are the ones the Lens uses

Expected: clinical-spec.md Part 2: the ear and the number of sessions come from the clinician. Left and two a day reach the session as the left ear's targets and "Session 1 of 2 today".

- ok: a Lens with no memory opens on the setup card = "setup", expected "setup"
- ok: the ear row offers both ears: ["Left","Right","2","3","4","Start"]
- ok: and the sessions row two, three and four
- ok: the ear the clinician set was kept = "left", expected "left"
- ok: and the sessions a day = "2", expected "2"
- ok: Start opens the session on the safety check = "safety-1", expected "safety-1"
- ok: the session: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the session: the second safety screen is up = "safety-2", expected "safety-2"
- ok: the session: the lying-flat question is asked before the day's first session
- ok: the session is running the left ear = "left", expected "left"
- ok: and the targets it is guiding to are the left ear's own, from epley-targets.json = "[[-0.7071067811865476,0,0.7071067811865476],[-0.7070936715399595,0.6644940528048411,-0.24179783591905277],[0.7070936715399595,0.6644940528048411,-0.24179783591905277],[0.7071067811865476,-0.7071067811865476,0],[0,0,1]]", expected "[[-0.7071067811865476,0,0.7071067811865476],[-0.7070936715399595,0.6644940528048411,-0.24179783591905277],[0.7070936715399595,0.6644940528048411,-0.24179783591905277],[0.7071067811865476,-0.7071067811865476,0],[0,0,1]]"
- ok: which are not the right ear's, so the check means something
- ok: the session ran to the record card = "record", expected "record"
- ok: the record carries its three rows
- ok: the first of the two sessions the clinician set = "Session 1 of 2 today", expected "Session 1 of 2 today"
- ok: and the next one is the second of two, not of three = "5:00 p.m.", expected "5:00 p.m."

**calibration, both-modes**: The bed frame is set from a head that is still and level, and no other

Expected: clinical-spec.md 4.1: +z is the face direction flattened to horizontal. A head held still but thirty degrees down is not accepted however long it is held; level and still is.

- ok: the one line is up = "Look straight along the bed.", expected "Look straight along the bed."
- ok: the camera has device tracking to turn off
- ok: a head held still but 30 degrees down is not the bed frame = "calibrate", expected "calibrate"
- ok: and the same line is still up = "Look straight along the bed.", expected "Look straight along the bed."
- ok: no session has begun
- ok: and no ring
- ok: level and still, the frame is set: stage = run
- ok: and it is the measured frame = "look-along-bed", expected "look-along-bed"
- ok: the session begins on it

**day-1, both-modes**: On the first day "A day without spinning" is not asked

Expected: visual-spec.md 9, "The programme's end": the question is asked once a day from the second day. On the day of the first session every start opens on the safety screens.

- ok: the first start opens on the safety screens = "safety-1", expected "safety-1"
- ok: before any session is done there is no day 1 yet
- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: the first session done sets the first day: 1000
- ok: and today is day 1 of the programme
- ok: the second session of day 1 opens on the safety screens, not the question = "safety-1", expected "safety-1"
- ok: a new start on day 1 does too = "safety-1", expected "safety-1"
- ok: the question has never been asked: -1
- ok: and the programme has not ended

**day-2-yes, both-modes**: On the second day "Yes, it has" goes on to the safety screens and a session

Expected: clinical-spec.md 2.5: the sessions go on until 24 hours pass without positional vertigo. The question is asked before the day's first session and before the safety screens, once a day; "Yes, it has" leads to the safety screens and the session runs.

- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: day 1, session 1: 1 sessions are on record for the day
- ok: day 1, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 2: the session began, with no further question
- ok: day 1, session 2: the session ran to its record card = "record", expected "record"
- ok: day 1, session 2: 2 sessions are on record for the day
- ok: day 1: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1000 to 1001
- ok: day 2 opens on the question = "spin-question", expected "spin-question"
- ok: the stage on day 2 = "spin-question", expected "spin-question"
- ok: it is day 2 of the programme
- ok: no ring while it is asked
- ok: the card has words to read
- ok: its title = "A day without spinning", expected "A day without spinning"
- ok: its body, from visual-spec.md 9 = "In the last 24 hours, has lying down, rolling over or looking up set off spinning?", expected "In the last 24 hours, has lying down, rolling over or looking up set off spinning?"
- ok: it is not framed: it is a question, not a stop
- ok: its two answers are up: ["Yes, it has","No, not once"]
- ok: "Yes, it has" goes on to the safety screens = "safety-1", expected "safety-1"
- ok: the answer was written down for today
- ok: and the programme has not ended
- ok: day 2, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 2, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 2, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 2, session 1: the session began, with no further question
- ok: day 2, session 1: the session ran to its record card = "record", expected "record"
- ok: day 2's session is on record beside day 1's
- ok: the second session of day 2 is not asked the question again = "safety-1", expected "safety-1"
- ok: and neither is a new start the same day = "safety-1", expected "safety-1"

**day-2-no, both-modes**: On the second day "No, not once" ends the programme until setup is done again

Expected: clinical-spec.md 2.5: "stop sessions after 24 h with no positional vertigo". The end card shows the follow-up date, one month after the first session; every later start shows it again and no ring, and once that date has passed the card says so, with the year. Close closes the card; the second button opens the setup with nothing chosen; the setup done again lifts the end, keeps the record and starts the count of days again.

- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: day 1, session 1: 1 sessions are on record for the day
- ok: day 1, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 2: the session began, with no further question
- ok: day 1, session 2: the session ran to its record card = "record", expected "record"
- ok: day 1, session 2: 2 sessions are on record for the day
- ok: day 1: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1000 to 1001
- ok: day 2 opens on the question = "spin-question", expected "spin-question"
- ok: the card after "No, not once" = "sessions-end", expected "sessions-end"
- ok: the stage after it = "ended", expected "ended"
- ok: the card has words to read
- ok: its title = "You can stop the sessions", expected "You can stop the sessions"
- ok: its body, with the follow-up date 27 October = "24 hours without positional spinning is where the home sessions end. Tell your clinician at your follow-up visit, by 27 October. If the spinning comes back, contact them before you start again.", expected "24 hours without positional spinning is where the home sessions end. Tell your clinician at your follow-up visit, by 27 October. If the spinning comes back, contact them before you start again."
- ok: it has no frame: it is not a stop for danger
- ok: it carries Close and the way to the clinician's setup = "[\"Close\",\"Set up again with my clinician\"]", expected "[\"Close\",\"Set up again with my clinician\"]"
- ok: the programme is marked ended
- ok: no ring appears
- ok: no session was done on the day it ended
- ok: Close leaves nothing up = "", expected ""
- ok: and the flow at rest = "idle", expected "idle"
- ok: the programme is still ended after Close
- ok: a new start the same day shows the end card again = "sessions-end", expected "sessions-end"
- ok: and no ring
- ok: and a month later it is still up = "sessions-end", expected "sessions-end"
- ok: the card has words to read
- ok: its body, now that the follow-up date has passed = "24 hours without positional spinning is where the home sessions end. Tell your clinician now; the follow-up visit was due by 27 October 1972. If the spinning comes back, contact them before you start again.", expected "24 hours without positional spinning is where the home sessions end. Tell your clinician now; the follow-up visit was due by 27 October 1972. If the spinning comes back, contact them before you start again."
- ok: no ring, a month of starts later
- ok: "Set up again with my clinician" opens the clinician's screen = "setup", expected "setup"
- ok: with no ear marked and no count marked = "{\"ear\":\"\",\"sessionsADay\":0}", expected "{\"ear\":\"\",\"sessionsADay\":0}"
- ok: and no Start to press: ["Left","Right","2","3","4"]
- ok: opening it lifts nothing
- ok: with both chosen, Start is offered
- ok: the setup done again opens on the safety screens = "safety-1", expected "safety-1"
- ok: the end is lifted
- ok: the record stays: 1 day of sessions
- ok: and the count of days is waiting for a first session
- ok: after the setup, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: after the setup, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: after the setup, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: after the setup, session 1: the session began, with no further question
- ok: after the setup, session 1: the session ran to its record card = "record", expected "record"
- ok: the count of days starts again from this session: 1031
- ok: today is day 1 of the programme
- ok: and on day 1 the question is not asked = "safety-1", expected "safety-1"

**day-8, both-modes**: On the eighth day the week card is shown once, then the safety screens

Expected: clinical-spec.md 2.5: prompt a return to the clinician "at the latest after 1 week of home sessions". Seven real days of sessions, then "Yes, it has" on day 8 shows "A week of sessions" once; it is a prompt, not a stop, and a safety "Yes" after it still stops the day.

- ok: day 1 opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: day 1, session 1: 1 sessions are on record for the day
- ok: day 1, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 2: the session began, with no further question
- ok: day 1, session 2: the session ran to its record card = "record", expected "record"
- ok: day 1, session 2: 2 sessions are on record for the day
- ok: day 1: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1000 to 1001
- ok: day 2 opens on the question = "spin-question", expected "spin-question"
- ok: day 2: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 2, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 2, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 2, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 2, session 1: the session began, with no further question
- ok: day 2, session 1: the session ran to its record card = "record", expected "record"
- ok: day 2, session 1: 1 sessions are on record for the day
- ok: day 2, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 2, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 2, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 2, session 2: the session began, with no further question
- ok: day 2, session 2: the session ran to its record card = "record", expected "record"
- ok: day 2, session 2: 2 sessions are on record for the day
- ok: day 2: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1001 to 1002
- ok: day 3 opens on the question = "spin-question", expected "spin-question"
- ok: day 3: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 3, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 3, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 3, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 3, session 1: the session began, with no further question
- ok: day 3, session 1: the session ran to its record card = "record", expected "record"
- ok: day 3, session 1: 1 sessions are on record for the day
- ok: day 3, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 3, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 3, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 3, session 2: the session began, with no further question
- ok: day 3, session 2: the session ran to its record card = "record", expected "record"
- ok: day 3, session 2: 2 sessions are on record for the day
- ok: day 3: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1002 to 1003
- ok: day 4 opens on the question = "spin-question", expected "spin-question"
- ok: day 4: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 4, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 4, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 4, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 4, session 1: the session began, with no further question
- ok: day 4, session 1: the session ran to its record card = "record", expected "record"
- ok: day 4, session 1: 1 sessions are on record for the day
- ok: day 4, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 4, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 4, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 4, session 2: the session began, with no further question
- ok: day 4, session 2: the session ran to its record card = "record", expected "record"
- ok: day 4, session 2: 2 sessions are on record for the day
- ok: day 4: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1003 to 1004
- ok: day 5 opens on the question = "spin-question", expected "spin-question"
- ok: day 5: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 5, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 5, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 5, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 5, session 1: the session began, with no further question
- ok: day 5, session 1: the session ran to its record card = "record", expected "record"
- ok: day 5, session 1: 1 sessions are on record for the day
- ok: day 5, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 5, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 5, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 5, session 2: the session began, with no further question
- ok: day 5, session 2: the session ran to its record card = "record", expected "record"
- ok: day 5, session 2: 2 sessions are on record for the day
- ok: day 5: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1004 to 1005
- ok: day 6 opens on the question = "spin-question", expected "spin-question"
- ok: day 6: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 6, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 6, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 6, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 6, session 1: the session began, with no further question
- ok: day 6, session 1: the session ran to its record card = "record", expected "record"
- ok: day 6, session 1: 1 sessions are on record for the day
- ok: day 6, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 6, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 6, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 6, session 2: the session began, with no further question
- ok: day 6, session 2: the session ran to its record card = "record", expected "record"
- ok: day 6, session 2: 2 sessions are on record for the day
- ok: day 6: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1005 to 1006
- ok: day 7 opens on the question = "spin-question", expected "spin-question"
- ok: day 7: the safety screens follow, with no week card yet = "safety-1", expected "safety-1"
- ok: day 7, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 7, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 7, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 7, session 1: the session began, with no further question
- ok: day 7, session 1: the session ran to its record card = "record", expected "record"
- ok: day 7, session 1: 1 sessions are on record for the day
- ok: day 7, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 7, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 7, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 7, session 2: the session began, with no further question
- ok: day 7, session 2: the session ran to its record card = "record", expected "record"
- ok: day 7, session 2: 2 sessions are on record for the day
- ok: day 7: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1006 to 1007
- ok: seven days of sessions are on record: 7
- ok: it is day 8 of the programme: 8
- ok: day 8 opens on the question = "spin-question", expected "spin-question"
- ok: the card after "Yes, it has" on day 8 = "week-of-sessions", expected "week-of-sessions"
- ok: the stage = "week", expected "week"
- ok: the card has words to read
- ok: its title = "A week of sessions", expected "A week of sessions"
- ok: its body, from visual-spec.md 9 = "In one trial 95% of people were clear of spinning within a week. Contact your clinician now: another canal or another cause may need checking.", expected "In one trial 95% of people were clear of spinning within a week. Contact your clinician now: another canal or another cause may need checking."
- ok: it has no frame: it is a prompt, not a stop
- ok: it carries one button, OK: ["OK"]
- ok: no ring while it is up
- ok: the programme has not ended: it is not a stop
- ok: OK goes on to the safety screens = "safety-1", expected "safety-1"
- ok: a second start the same day shows neither the question nor the week card = "safety-1", expected "safety-1"
- ok: a safety Yes on day 8 still stops the session = "stop-emergency", expected "stop-emergency"
- ok: and no ring appears
- ok: Close leaves nothing up = "", expected ""
- ok: and a new start the same day shows the stop card, before any other card = "stop-emergency", expected "stop-emergency"

**day-2-double-pinch, both-modes**: A double pinch on the card before it cannot answer "No, not once"

Expected: "No, not once" ends the programme on the person's own word, so a press made in the first 0.4 s of the question is ignored and nothing is written; read and then answered, the same button ends it.

- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: day 1, session 1: 1 sessions are on record for the day
- ok: day 1, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 2: the session began, with no further question
- ok: day 1, session 2: the session ran to its record card = "record", expected "record"
- ok: day 1, session 2: 2 sessions are on record for the day
- ok: day 1: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: the second pinch landed 0.16 s after spin-question appeared, inside the 0.4 s it ignores (attempt 1)
- ok: the card ignored that press
- ok: the question is still up, unanswered = "spin-question", expected "spin-question"
- ok: and the flow has not moved past it = "spin-question", expected "spin-question"
- ok: the programme has not ended
- ok: nothing was written down as an answer
- ok: and no ring
- ok: read and then answered, the same button ends it = "sessions-end", expected "sessions-end"
- ok: and the programme is marked ended

**day-3-flat-stop, both-modes**: A lying-flat stop still standing on day 3 is what a start opens on

Expected: clinical-spec.md 2.3 and visual-spec.md 9: the lying-flat stop holds until the clinician setup is done again, and a stop comes before everything the programme's end added. On day 3 a start shows the lying-flat stop card, not the day question that is due that morning, the week card or the safety screens, and the same on day 9 with the week card due as well. The order is Memory.ts's opensOn, which the unit tests check and the flow now asks.

- ok: day 1, session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 1: the lying-flat question is asked before the day's first session = "flat-question", expected "flat-question"
- ok: day 1, session 1: the session began, with no further question
- ok: day 1, session 1: the session ran to its record card = "record", expected "record"
- ok: day 1, session 1: 1 sessions are on record for the day
- ok: day 1, session 1: the next session the same day opens on the safety screens = "safety-1", expected "safety-1"
- ok: day 1, session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: day 1, session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: day 1, session 2: the session began, with no further question
- ok: day 1, session 2: the session ran to its record card = "record", expected "record"
- ok: day 1, session 2: 2 sessions are on record for the day
- ok: day 1: the last record card of the day offers "Skip ahead to 9:00 a.m. tomorrow"
- ok: Skip ahead moved the day on by one: 1000 to 1001
- ok: day 2 opens on the question = "spin-question", expected "spin-question"
- ok: day 2: the lying-flat question before the day's first session = "flat-question", expected "flat-question"
- ok: day 2: the card after Yes = "stop-flat", expected "stop-flat"
- ok: the stop is written down, until the setup is done again
- ok: Close leaves nothing up = "", expected ""
- ok: it is day 3 of the programme: 3
- ok: the day question is due that morning, so the check means something
- ok: a start on day 3 shows the lying-flat stop card = "stop-flat", expected "stop-flat"
- ok: as a stop = "stopped-safety", expected "stopped-safety"
- ok: not the day question, the week card or the safety screens
- ok: which is what opensOn, the order the unit tests check, says a start opens on = "stop", expected "stop"
- ok: the card has words to read
- ok: its title = "Not today", expected "Not today"
- ok: its body, from clinical-spec.md 2.3 = "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre.", expected "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre."
- ok: it is framed, as the stop cards are
- ok: and no ring
- ok: closed and started again on day 3, it is the stop card again = "stop-flat", expected "stop-flat"
- ok: on day 9 the day question and the week card are both due behind it
- ok: and a start on day 9 still shows the lying-flat stop card = "stop-flat", expected "stop-flat"
- ok: with no ring

## The frozen frame

[`freeze-c1-step2-22s.png`](freeze-c1-step2-22s.png) is C1 stopped at 22 s of session time, in the
middle of step 2's hold. In replay mode `freezeAtS` stops the clock there and holds the frame, so a
capture does not have to be timed against a running count. The same setting is what stops each
scenario at the end of its planted path, so the Lens asks the rule exactly the questions the Node
reference asked and no more.

The full numbers, every check the scenarios ran and the scenario manager's lines are in
[`leaf-results.json`](leaf-results.json).
