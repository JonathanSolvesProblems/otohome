# Otohome

Vertigo exercises, alone in bed: a ring overhead shows where your face must point, and the 30 seconds count only while you are on it. A Lens for Snap Spectacles.

![Position 2 in the Lens Studio preview: the ring overhead, 18 grains held, 12 seconds left](devpost/gallery/01-cover.png)

Positional vertigo (BPPV) is treated with the Epley manoeuvre: four head positions, each held for 30 seconds, then sitting up. A clinician does it once and sends the person home to repeat it three times a day from a printed sheet. Done alone, the last position lands 34 degrees off on average ([Callejas Pastor et al. 2023](devpost/sources.md)). Otohome draws a ring in the direction the face has to point at each position, and counts the hold only while the face is on the ring and the head is still. Look away and the count waits.

It is a guide for a manoeuvre a clinician has already prescribed. It does not diagnose BPPV and it never says whether the crystals moved. There is no clinician sign-in: the setup card, and "Set up again with my clinician" after a stop, can be pressed by the person alone, so a stop that sends them back to the clinician rests on their own word.

![The bed, the head and the five rings: four positions, then sit up](devpost/gallery/02-overview.png)

| Look away and the count waits | After the session | When the spinning has stopped |
|---|---|---|
| ![The face turned off the ring: dimmed, three grains pointing back, "You moved. The count has waited."](devpost/gallery/03-count-waits.png) | ![The record card](devpost/gallery/06-record.png) | ![You can stop the sessions](devpost/gallery/08-the-end.png) |

## Proven, and not yet

| Logic proven (tests and the preview) | Feel unproven (only the glasses can say) |
|---|---|
| The count runs only while the face is within the position's tolerance and the head is still, and waits otherwise: 35 LEAF scenarios in the Lens Studio preview ([results/leaf](results/leaf/README.md)), and a separate reference of the rule that agrees frame by frame. | Wearing glasses while lying down. At position 4 the face points down into the bed and the frame rests on the pillow. |
| Every safety "yes" stops the session and stays stopped, each with its own test. | Head tracking in a dim bedroom facing a blank ceiling. Otohome needs only the head's direction, but that is untested. |
| A stalled frame is not counted as held time. | Reading a line of text while the room is spinning. The ticks carry the count with eyes shut; the spoken instructions are built and silent until a voice is recorded for them (Lens Studio's text-to-speech is deprecated; the lines are in `devpost/voice-lines.md`). |
| The record, the next session's guide, the programme's end (24 hours without spinning, a week without clearing, the follow-up date) and the memory between sessions (across a restart of the preview). | Memory across days, by the real clock, and the check that tells lying from sitting, which the preview cannot run. |

One test in a line: run as a plain timer, which is what a printed sheet or a timer app is, the same Lens called 7 holds done with the face out of position on ten head paths written before any Lens code (3 of them because it had moved on while the head was still in the position before). With its rule it called none. That is a test of the rule on paths I wrote, not evidence from patients. My own recorded session, replayed through the Lens, is the next test.

Everything runs in the Lens Studio preview, which turns the view by yaw and pitch only, so lying down and the head's roll need the glasses.

## How to run it

### The Lens

1. Install Lens Studio 5.23 or later and open `Otohome.esproj`.
2. In the Preview panel choose the SPECS 27 device, Interactive input and the "Sunlit Room" scene. It is a lit room with a ceiling line and a floor to see, which is what shows that a ring is overhead or down by the bed.
3. With nothing stored yet the Lens opens on the clinician setup, "Set with your clinician", with Right and 3 already marked. The marked value in each row carries a brighter outline and a veil of light inside it. After a lying-flat stop or the end of the programme the same card is reached by "Set up again with my clinician", and then opens with nothing marked and no Start until both rows are chosen.
4. To press a button, point at it in the preview and click. The outline brightens under the pointer and the Lens acts a few frames later. A press in the first 0.4 seconds of a card is ignored, so give each new screen a moment before clicking.
5. Press Start, then answer the two safety screens with "None of these" and the lying-flat question with "No".
6. The line "Look straight along the bed." stays up until the view has been still for a second and is within 15 degrees of level. Hold the preview camera still and roughly level and the four positions begin, then the sit-up.
7. The ring sits 1.5 m along the step's own direction, so it usually starts outside the view. Turn the view in the Preview panel the way the three grains of the trail point: position 1's ring is beside you, positions 2 and 3 are overhead, position 4 is down toward the floor, and the sit-up is straight ahead again. The trail disappears the moment the face is on the ring and the count begins.
8. To start at one step instead of running the whole flow, select **Otohome** in the Scene Hierarchy and, in the Inspector, turn **Flow**'s Auto Start off, turn **Session**'s Auto Start on, and set **Start Step** to 1 to 5. Side chooses the ear and Head Aware off runs the timer-only ablation. Restart the preview. Replay Speed and Freeze At S apply only to a planted path, which a LEAF scenario supplies; there is no replay without one. Turn Flow's Auto Start back on when you are done.
9. To run the tests, open the Leaf panel and press a scenario. `otohome-c1-head-aware` replays a whole clean session, `otohome-c8-ui` and `otohome-safety-2-yes` answer the safety screens, and the `otohome-capture-*` scenarios hold one frame still for a screenshot. A replayed head turns the Lens's own camera but not the room the preview draws, so each held frame ends its log line with `view_yaw` and `view_pitch`: turn the Preview panel's view to those two angles before the screenshot and the room behind the ring is the room in that direction. The verdict is the scenario manager's own line in the Logger panel, `[otohome-c1-head-aware] PASSED`.
10. To clear what the Lens remembers and see the setup card again, run `otohome-capture-setup` from the Leaf panel: it forgets the stored memory before it draws. The clear survives a restart of the preview.
11. To see the cards that end the programme, run these from the Leaf panel. `otohome-capture-day-without-spinning` does every session of the first day, presses "Skip ahead to 9:00 a.m. tomorrow" and holds the question "A day without spinning", which is asked once a day from the second day, before the safety screens. `otohome-capture-sessions-end` goes on to answer "No, not once" and holds "You can stop the sessions", with the date of the follow-up visit.
12. `otohome-capture-week` holds "A week of sessions", the prompt to contact the clinician on the eighth day. It gets there by doing a week of sessions, two a day, so it takes about two and a half minutes to reach its frame.
13. The same cards as tests are `otohome-day-1`, `otohome-day-2-yes`, `otohome-day-2-no`, `otohome-day-8`, `otohome-day-2-double-pinch` and `otohome-day-3-flat-stop` (a lying-flat stop still standing on day 3 is what a start opens on). The tests leave their own memory behind, an ended programme among them, so run `otohome-capture-setup` afterwards to start clean.

### The checks, without Lens Studio

Node 24 runs the Lens's own logic, the same TypeScript files the Lens uses (Node strips the types itself):

```
node tests/unit/holdrule.test.mjs
node tests/unit/sessionclock.test.mjs
node tests/unit/words.test.mjs
node tests/unit/solid.test.mjs
node tests/unit/trail.test.mjs
node tests/unit/programme.test.mjs
node tests/unit/voice.test.mjs
node tests/unit/flowrule.test.mjs
node tests/unit/speech.test.mjs
node tests/tools/gen-controlset.mjs --check
```

The first compares the Lens's hold rule with the Python reference below on every planted path, frame by frame, in both modes. `programme.test.mjs` is the end of the programme: the count of days across a month end and a year end, the follow-up date, and the order of the once-a-day cards. `flowrule.test.mjs` drives what the flow decides, the same file the Lens runs, with a clock that can be moved and a store that can refuse a write: a "Yes" pressed after midnight stops the new day, Close does not lift a stop, and a stop card is shown whether or not it could be written down. `speech.test.mjs` is when each line is spoken. The last checks that the LEAF scenarios in `Assets/Scripts/Leaf/` are the ones `devpost/control-set.json` describes.

Python 3.10 or later:

```
pip install -r tools/requirements.txt
python tools/epley_geometry.py
python tools/holdrule/control_paths.py
python tools/holdrule/test_hold_rule.py
python tools/holdrule/test_replay.py
python tools/holdrule/export_golden.py --check
python -m unittest discover -s tools/headpath -p "test_*.py"
python tools/check_repo.py
```

The same commands run in CI on every push (`.github/workflows/checks.yml`). Twelve of the phone analyzer's tests read other people's public phone recordings, which are not republished here, so they are skipped in a fresh clone.

## Files

| Where | What |
|---|---|
| `devpost/design-brief.md` | The plan, written by the event's plan-lens skill from my interview |
| `devpost/clinical-spec.md` | The manoeuvre, the safety questions and the guideline targets, each with its source |
| `devpost/epley-targets.json` | Where the face points at each position, the tolerances and the hold times |
| `devpost/control-set.md`, `control-set.json` | Planted head paths and the decision expected from each, committed before any Lens code |
| `devpost/visual-spec.md` | How the Lens looks, sounds and speaks, with every string |
| `devpost/sources.md` | Every number, traced to its source |
| `Assets/Scripts/` | The Lens: `Flow.ts` (setup, safety, calibration, the four positions and the sit-up, the record), `Session.ts` (the ring, the grains, the line), `Logic/Solid.ts` (the tube and the crystal, as numbers), `HeadPose.ts` (the head's direction from the glasses, or a replayed path), `Logic/` (the hold rule, the clock, memory, words, what the flow decides in `FlowRule.ts` and when it speaks in `Speech.ts`; no Lens Studio calls, so Node runs them) |
| `Assets/Scripts/Leaf/` | The LEAF tests: every planted path in both modes, the safety stop, the next-session guide and the Stop control |
| `results/leaf/` | The last run of every LEAF test, each verdict copied from LEAF's own log line, and the head-tracking rule against the plain timer |
| `tests/` | The Node tests and the generators for the LEAF scenarios and their results |
| `tools/holdrule/` | A reference implementation of the hold rule, the control set's builder and its tests |
| `tools/headpath/` | Turns a phone recording of a head (phyphox) into the head's path, for replay through the Lens |
| `.design/` | The brand kit, its rules and the frame mock-ups |
| `tools/gallery/` | Builds the project page's gallery from the results files and the preview captures in `devpost/shots/` |
| `devpost/BUILD_LOG.md`, `PROMPTS.md`, `REPORTS.md` | Every CLAD session that built the Lens, counted from its transcript, the prompt each was given, and what each reported at its end |

## Credits

Reference photographs of ear stones: Romain Elleboode, Ifremer (CC BY 4.0), and California Fish and Game via Internet Archive Book Images, through Wikimedia Commons (`.design/refs/credits.json`). Lexend is under the SIL Open Font Licence. The ear-stone drawing on the brand sheet was made with AI. Built with AI coding agents through CLAD and the Lens Studio MCP.
