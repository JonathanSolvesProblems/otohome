# The hold rule in the Lens, against the plain timer

Every path scenario of [`devpost/control-set.json`](../../devpost/control-set.json) run in the
Lens Studio preview as a LEAF test, twice: once with the head-aware hold rule, and once as the
timer-only ablation of `control-set.md` "Ablation", where the on-target, margin and stillness
checks are off and each step's timer runs from the moment the step appears. Both modes replay the
same planted head paths through the same Lens.

Written by `node tests/tools/leaf-results.mjs` from the Lens Studio log of the runs (`LensStudioLog-2026-11-29-00-21-22-542-da82e.txt`) and from the control set. Nothing in this file is typed by hand. The verdict in each row is
the LEAF scenario manager's own line, which is the verdict even when the MCP call that started the
run times out at the transport.

The replay runs at 6 seconds of session time per second of real time, in fixed steps of 1/30 s, so the Lens asks the
rule the same questions at the same times as the Node reference at 30 frames per second. That is
what brings a 205 s scenario inside a 60 s call.

## Verdicts

| Scenario | Mode | Verdict | Manager's line | Real s | Session s |
|---|---|---|---|---|---|
| C1 | head-aware | PASSED | `[ 25.758s][otohome-c1-head-aware] PASSED` | 25.8 | 142.4 |
| C1 | timer-only | PASSED | `[ 23.109s][otohome-c1-timer-only] PASSED` | 23.1 | 127.1 |
| C1b | head-aware | PASSED | `[ 25.549s][otohome-c1b-head-aware] PASSED` | 25.5 | 141.3 |
| C1b | timer-only | PASSED | `[ 23.159s][otohome-c1b-timer-only] PASSED` | 23.2 | 127.0 |
| C2 | head-aware | PASSED | `[ 36.238s][otohome-c2-head-aware] PASSED` | 36.2 | 205.3 |
| C2 | timer-only | PASSED | `[ 23.082s][otohome-c2-timer-only] PASSED` | 23.1 | 126.9 |
| C3 | head-aware | PASSED | `[ 32.406s][otohome-c3-head-aware] PASSED` | 32.4 | 182.4 |
| C3 | timer-only | PASSED | `[ 23.114s][otohome-c3-timer-only] PASSED` | 23.1 | 127.0 |
| C4 | head-aware | PASSED | `[ 11.276s][otohome-c4-head-aware] PASSED` | 11.3 | 54.3 |
| C4 | timer-only | PASSED | `[ 11.349s][otohome-c4-timer-only] PASSED` | 11.3 | 54.3 |
| C5 | head-aware | PASSED | `[ 27.198s][otohome-c5-head-aware] PASSED` | 27.2 | 151.4 |
| C5 | timer-only | PASSED | `[ 23.120s][otohome-c5-timer-only] PASSED` | 23.1 | 126.9 |
| C6a | head-aware | PASSED | `[ 20.901s][otohome-c6a-head-aware] PASSED` | 20.9 | 111.6 |
| C6a | timer-only | PASSED | `[ 20.851s][otohome-c6a-timer-only] PASSED` | 20.9 | 111.6 |
| C6b | head-aware | PASSED | `[ 20.865s][otohome-c6b-head-aware] PASSED` | 20.9 | 111.5 |
| C6b | timer-only | PASSED | `[ 20.843s][otohome-c6b-timer-only] PASSED` | 20.8 | 111.5 |
| C6c | head-aware | PASSED | `[ 20.891s][otohome-c6c-head-aware] PASSED` | 20.9 | 111.7 |
| C6c | timer-only | PASSED | `[ 20.918s][otohome-c6c-timer-only] PASSED` | 20.9 | 111.7 |
| C7 | head-aware | PASSED | `[ 25.792s][otohome-c7-head-aware] PASSED` | 25.8 | 142.4 |
| C7 | timer-only | PASSED | `[ 23.138s][otohome-c7-timer-only] PASSED` | 23.1 | 126.9 |
| C8 | both-modes | PASSED | `[  3.320s][otohome-c8-ui] PASSED` | 3.3 | - |
| C9 | head-aware | PASSED | `[ 43.210s][otohome-c9-head-aware] PASSED` | 43.2 | - |
| C9 | timer-only | PASSED | `[ 40.196s][otohome-c9-timer-only] PASSED` | 40.2 | - |
| Stop | both-modes | PASSED | `[  9.513s][otohome-stop-control] PASSED` | 9.5 | - |
| safety-2-yes | both-modes | PASSED | `[  4.435s][otohome-safety-2-yes] PASSED` | 4.4 | - |
| flat-yes | both-modes | PASSED | `[  6.446s][otohome-flat-yes] PASSED` | 6.4 | - |
| double-pinch | both-modes | PASSED | `[  3.575s][otohome-double-pinch] PASSED` | 3.6 | - |
| clinician-setup | both-modes | PASSED | `[ 19.786s][otohome-clinician-setup] PASSED` | 19.8 | - |
| calibration | both-modes | PASSED | `[ 10.589s][otohome-calibration] PASSED` | 10.6 | - |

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

## The safety stops, the setup, the calibration and the next session

These are not planted paths: they are about what the Lens shows, what a pinch does and what
it remembers afterwards. Their buttons are pressed through LEAF's own interactor, which goes
through the interaction kit, the Interactable on the button and the UI Kit's state machine,
the same path a far-field pinch takes on the glasses. C8 and C9 are the control set's own;
the rest are beyond it, from `clinical-spec.md` Part 2 and `design-brief.md`. Every check each
one ran:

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
- ok: step 3 showed "Last time you drifted here."
- ok: the trail of grains was on screen with the guide line
- ok: the guide ended once the face was on the ring: the line now reads "24 seconds left."

C9 in `control-set.md` also expects a spoken cue naming the drift. The Lens does not
speak: Lens Studio's text-to-speech is deprecated, so every line of `visual-spec.md`
section 8 is shown and none is spoken, and the extra guide reaches the person as the line
"Last time you drifted here." with the trail of grains, which is what this scenario checks. The control set is not
edited to match; this is the Lens falling short of it, written down.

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
- ok: the guide line never showed, because nothing was measured

C9 in `control-set.md` also expects a spoken cue naming the drift. The Lens does not
speak: Lens Studio's text-to-speech is deprecated, so every line of `visual-spec.md`
section 8 is shown and none is spoken, and the extra guide reaches the person as the line
"Last time you drifted here." with the trail of grains, which is what this scenario checks. The control set is not
edited to match; this is the Lens falling short of it, written down.

**Stop, both-modes**: Stop beside the ring ends the session and records nothing

Expected: design-brief.md, "Hands and input": a large Stop near each ring. The session clock stops where it stopped, no further grain settles, and the Stop control goes with the ring.

- ok: the session: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the session: the second safety screen is up = "safety-2", expected "safety-2"
- ok: the session: the lying-flat question is asked before the day's first session
- ok: the Stop control is up beside the ring = "stop-control", expected "stop-control"
- ok: it carries one button, Stop: ["Stop"]
- ok: the session is running before Stop is pressed
- ok: grains were settling before Stop: 1
- ok: the session stopped
- ok: the ring is gone
- ok: the one line is cleared = "", expected ""
- ok: no grain is left in a ring that is gone = "0", expected "0"
- ok: the Stop control went with the ring: ""
- ok: the session clock stopped where Stop was pressed = "4.43", expected "4.43"
- ok: and no grain was added after it = "0", expected "0"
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

Expected: clinical-spec.md 2.3: "If yes: stop the Epley program and contact the clinician." The stop does not end with the day; only doing the clinician setup again lifts it.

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
- ok: a new start the same day shows it again = "stop-flat", expected "stop-flat"
- ok: and a month later, it is still up = "stop-flat", expected "stop-flat"
- ok: no ring, a month of starts later
- ok: Close opens the clinician's screen = "setup", expected "setup"
- ok: the setup done again lifts the stop = "safety-1", expected "safety-1"
- ok: and the stop is forgotten with it

**double-pinch, both-modes**: A quick second pinch does not answer the screen it has not read

Expected: Both safety screens carry the same two answers in the same two places, so a press made in the first moments of a card is ignored: one pinch, one answer.

- ok: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the second pinch reached the new screen 0.05 s after it appeared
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

## The frozen frame

[`freeze-c1-step2-22s.png`](freeze-c1-step2-22s.png) is C1 stopped at 22 s of session time, in the
middle of step 2's hold. In replay mode `freezeAtS` stops the clock there and holds the frame, so a
capture does not have to be timed against a running count. The same setting is what stops each
scenario at the end of its planted path, so the Lens asks the rule exactly the questions the Node
reference asked and no more.

The full numbers, every check the scenarios ran and the scenario manager's lines are in
[`leaf-results.json`](leaf-results.json).
