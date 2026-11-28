# The hold rule in the Lens, against the plain timer

Every path scenario of [`devpost/control-set.json`](../../devpost/control-set.json) run in the
Lens Studio preview as a LEAF test, twice: once with the head-aware hold rule, and once as the
timer-only ablation of `control-set.md` "Ablation", where the on-target, margin and stillness
checks are off and each step's timer runs from the moment the step appears. Both modes replay the
same planted head paths through the same Lens.

Written by `node tests/tools/leaf-results.mjs` from the Lens Studio log of the runs (`LensStudioLog-2026-11-27-20-30-54-988-44407.txt`) and from the control set. Nothing in this file is typed by hand. The verdict in each row is
the LEAF scenario manager's own line, which is the verdict even when the MCP call that started the
run times out at the transport.

The replay runs at 6 seconds of session time per second of real time, in fixed steps of 1/30 s, so the Lens asks the
rule the same questions at the same times as the Node reference at 30 frames per second. That is
what brings a 205 s scenario inside a 60 s call.

## Verdicts

| Scenario | Mode | Verdict | Manager's line | Real s | Session s |
|---|---|---|---|---|---|
| C1 | head-aware | PASSED | `[ 25.765s][otohome-c1-head-aware] PASSED` | 25.8 | 142.4 |
| C1 | timer-only | PASSED | `[ 23.161s][otohome-c1-timer-only] PASSED` | 23.2 | 127.0 |
| C1b | head-aware | PASSED | `[ 25.596s][otohome-c1b-head-aware] PASSED` | 25.6 | 141.3 |
| C1b | timer-only | PASSED | `[ 23.105s][otohome-c1b-timer-only] PASSED` | 23.1 | 126.9 |
| C2 | head-aware | PASSED | `[ 36.177s][otohome-c2-head-aware] PASSED` | 36.2 | 205.3 |
| C2 | timer-only | PASSED | `[ 23.154s][otohome-c2-timer-only] PASSED` | 23.2 | 127.0 |
| C3 | head-aware | PASSED | `[ 32.393s][otohome-c3-head-aware] PASSED` | 32.4 | 182.4 |
| C3 | timer-only | PASSED | `[ 23.067s][otohome-c3-timer-only] PASSED` | 23.1 | 127.0 |
| C4 | head-aware | PASSED | `[ 11.325s][otohome-c4-head-aware] PASSED` | 11.3 | 54.3 |
| C4 | timer-only | PASSED | `[ 11.286s][otohome-c4-timer-only] PASSED` | 11.3 | 54.3 |
| C5 | head-aware | PASSED | `[ 27.234s][otohome-c5-head-aware] PASSED` | 27.2 | 151.4 |
| C5 | timer-only | PASSED | `[ 23.149s][otohome-c5-timer-only] PASSED` | 23.1 | 126.9 |
| C6a | head-aware | PASSED | `[ 20.841s][otohome-c6a-head-aware] PASSED` | 20.8 | 111.6 |
| C6a | timer-only | PASSED | `[ 20.830s][otohome-c6a-timer-only] PASSED` | 20.8 | 111.6 |
| C6b | head-aware | PASSED | `[ 20.921s][otohome-c6b-head-aware] PASSED` | 20.9 | 111.5 |
| C6b | timer-only | PASSED | `[ 20.830s][otohome-c6b-timer-only] PASSED` | 20.8 | 111.5 |
| C6c | head-aware | PASSED | `[ 20.895s][otohome-c6c-head-aware] PASSED` | 20.9 | 111.7 |
| C6c | timer-only | PASSED | `[ 20.932s][otohome-c6c-timer-only] PASSED` | 20.9 | 111.7 |
| C7 | head-aware | PASSED | `[ 25.781s][otohome-c7-head-aware] PASSED` | 25.8 | 142.4 |
| C7 | timer-only | PASSED | `[ 23.107s][otohome-c7-timer-only] PASSED` | 23.1 | 126.9 |
| C8 | both-modes | PASSED | `[  2.185s][otohome-c8-ui] PASSED` | 2.2 | - |
| C9 | head-aware | PASSED | `[ 38.728s][otohome-c9-head-aware] PASSED` | 38.7 | - |
| C9 | timer-only | PASSED | `[ 36.212s][otohome-c9-timer-only] PASSED` | 36.2 | - |
| Stop | both-modes | PASSED | `[  5.279s][otohome-stop-control] PASSED` | 5.3 | - |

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

## The safety stop and the next session

C8 and C9 are not planted paths: they are about what the Lens shows and what a pinch does.
Their buttons are pressed through LEAF's own interactor, which goes through the interaction
kit, the Interactable on the button and the UI Kit's state machine, the same path a far-field
pinch takes on the glasses. Every check each one ran:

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

**C9, head-aware**: Next session after C5: the step that drifted most carries the extra guide.

Expected: {"guide":{"step":3,"drift_deg":30}}

- ok: session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 1: the lying-flat question is asked before the day's first session
- ok: the stage once session 1 is over = "record", expected "record"
- ok: session 1 was recorded
- ok: the recorded drift position = 3, expected 3
- ok: the recorded drift = 30.0 deg, expected 30 within 1
- ok: the record card carries "Skip ahead to 2:00 p.m.": ["Done for now","Skip ahead to 2:00 p.m."]
- ok: session 2 opens on the safety check = "safety-1", expected "safety-1"
- ok: session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 2: the lying-flat question is not asked again today
- ok: session 2 carries the guide {"step":3,"drift_deg":30}, expected step 3 at 30 deg
- ok: step 3 showed "Last time you drifted here."
- ok: the trail of grains was on screen with the guide line
- ok: the guide ended once the face was on the ring: the line now reads "24 seconds left."

**C9, timer-only**: Next session after C5: the step that drifted most carries the extra guide.

Expected: {"guide":null}

- ok: session 1: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 1: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 1: the lying-flat question is asked before the day's first session
- ok: the stage once session 1 is over = "record", expected "record"
- ok: session 1 was recorded
- ok: the recorded drift position = 0, expected 0
- ok: the recorded drift = 0.0 deg, expected 0 within 1
- ok: the record card carries "Skip ahead to 2:00 p.m.": ["Done for now","Skip ahead to 2:00 p.m."]
- ok: session 2 opens on the safety check = "safety-1", expected "safety-1"
- ok: session 2: the first safety screen is up = "safety-1", expected "safety-1"
- ok: session 2: the second safety screen is up = "safety-2", expected "safety-2"
- ok: session 2: the lying-flat question is not asked again today
- ok: session 2 carries no guide, because nothing was measured: got null
- ok: the guide line never showed, because nothing was measured

**Stop, both-modes** - Stop beside the ring ends the session and records nothing

Expected: design-brief.md, "Hands and input": a large Stop near each ring

- ok: the session: the first safety screen is up = "safety-1", expected "safety-1"
- ok: the session: the second safety screen is up = "safety-2", expected "safety-2"
- ok: the session: the lying-flat question is asked before the day's first session
- ok: the Stop control is up beside the ring = "stop-control", expected "stop-control"
- ok: it carries one button, Stop: ["Stop"]
- ok: the session is running before Stop is pressed
- ok: the session stopped
- ok: the ring is gone
- ok: the one line is cleared = "", expected ""
- ok: the stage after Stop = "stopped", expected "stopped"
- ok: the card after Stop = "stopped", expected "stopped"
- ok: it carries one button back to the start: ["Back to the start"]
- ok: nothing was recorded: a session that was stopped is not a session that was held
- ok: the start is the safety check = "safety-1", expected "safety-1"

## The frozen frame

[`freeze-c1-step2-22s.png`](freeze-c1-step2-22s.png) is C1 stopped at 22 s of session time, in the
middle of step 2's hold. In replay mode `freezeAtS` stops the clock there and holds the frame, so a
capture does not have to be timed against a running count. The same setting is what stops each
scenario at the end of its planted path, so the Lens asks the rule exactly the questions the Node
reference asked and no more.

The full numbers, every check the scenarios ran and the scenario manager's lines are in
[`leaf-results.json`](leaf-results.json).
