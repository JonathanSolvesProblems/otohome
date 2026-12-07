# Otohome

Vertigo when you roll over in bed: Specs draw a ring where your face must point at each step of the home Epley, and count each hold only while your face is on it and still. A Lens for Snap Specs.

**[Demo video (2:37)](https://www.youtube.com/watch?v=TvWOAbuEKqM)** · [One-minute Short](https://www.youtube.com/shorts/JQC1cYeVkmM) · [Write-up on my blog](https://jonathansolvesproblems.com/blog/otohome-epley-vertigo-ring-specs-lens/)

[![Watch the demo on YouTube: Vertigo fix, follow the ring](https://i.ytimg.com/vi/TvWOAbuEKqM/maxresdefault.jpg)](https://www.youtube.com/watch?v=TvWOAbuEKqM)

Positional vertigo (BPPV) is treated with the Epley manoeuvre: four head positions (a short turn of the head while sitting, then three lying down, each held about 30 seconds), then sitting up. A clinician does it once and sends the person home to repeat it three times a day from a printed sheet. Done alone, the last position lands 34 degrees off on average, about 25 degrees short of the turn, against under 9 with spoken real-time guidance from a head-worn sensor ([Callejas Pastor et al. 2023](devpost/sources.md)). A voice corrects after the head has moved. Otohome draws a ring in the direction the face has to point at each position, so the target is there before the turn, and counts the hold only while the face is on the ring and the head is still. Look away and the count waits.

![Position 2, lying back: me on my couch, and the ring Otohome draws overhead in the Lens Studio preview, 14 seconds left](devpost/gallery/01-cover.png)

It is a guide for a manoeuvre a clinician has already prescribed. It does not diagnose BPPV and it never says whether the crystals moved. There is no clinician sign-in: the setup card, and "Set up again with my clinician" after a stop, can be pressed by the person alone, so a stop that sends them back to the clinician rests on their own word.

![The bed, the head and the five rings: four positions, then sit up](devpost/gallery/02-overview.png)

| Look away and the count waits | After the session | When the spinning has stopped |
|---|---|---|
| ![The face turned off the ring: dimmed, three grains pointing back, "You moved. The count has waited."](devpost/gallery/03-count-waits.png) | ![The record card](devpost/gallery/06-record.png) | ![You can stop the sessions](devpost/gallery/08-the-end.png) |

## Proven, and not yet

| Tested in the preview (tests and LEAF) | Still to test on glasses |
|---|---|
| The count runs only while the face is within the position's tolerance and the head is still, and waits otherwise: 20 of the 35 LEAF scenarios replay ten head paths in the Lens Studio preview, with the rule and as a plain timer ([results/leaf](results/leaf/README.md)), and a separate reference of the rule agrees frame by frame. | Wearing glasses while lying down. At position 4 the face turns about 45 degrees toward the floor, nearly facedown, with the side of the frame on the pillow. Whether the glasses stay on and keep tracking there is untested. |
| Every safety "yes" stops the session and stays stopped, each with its own test. | Head tracking in a dim bedroom facing a blank ceiling. Otohome needs only the head's direction, but that is untested, and the Lens does not yet read whether tracking is lost: a pose that froze on the ring would count as held. |
| A stalled frame is not counted as held time. | Reading a line of text while the room is spinning. Every line of the manoeuvre is also spoken, from where the ring is (the cards before and after it, such as the safety questions and the record, are text only), and the ticks carry the count, so the eyes can stay shut; whether that is enough while the room spins is untested. The voice is 14 clips made with ElevenLabs from the Lens's own words, since Lens Studio's text-to-speech is deprecated (`devpost/voice-lines.md`). |
| The record, the next session's guide, the programme's end (24 hours without spinning, a week without clearing, the follow-up date) and the memory between sessions (across a restart of the preview). | Memory across days, by the real clock, and the check that tells lying from sitting, which the preview cannot run. |

The timer test: ignoring the head (every rule but the clock switched off), the same Lens is a plain timer, which is what a printed sheet or a timer app is. It called 7 holds done with the face out of position, on 5 of ten head paths written before any Lens code. 2 of the 7 were clearly off (C2 and C4, 25 and 35 degrees against a 20 degree tolerance). 3 are one path (C3), where the timer moved on before the head had left the position before. The last 2 (C6b and C6c) had the face 21 and 22 degrees off a 20 degree tolerance, inside the 3 degree margin Otohome itself allows once a hold has begun. With its rule it called none. That is a test of the rule on paths I wrote, not evidence from patients.

The first test on the glasses, in this order: lying at position 4 with the frame on a pillow (does it stay on and keep tracking), tracking in low light facing a plain ceiling, and then the logged head angle at each position with the ring and without it, on me, against the 34 and 8.7 degrees above.

I also did one session of my own without the Lens, a phone strapped to my head recording it and a camera filming, with the steps read out from my PC and nothing telling me where my head was. The film shows I set the phone's zero facing the camera, not along the couch, so the Lens's measure of that recording is taken from the wrong direction and I do not report it ([results/session](results/session/epley-right-1-headpath/dslr-check.md)). A repeat calibrated at the head of the bed is the next test.

Everything runs in the Lens Studio preview, which turns the view by yaw and pitch only, so lying down and the head's roll need the glasses. In the preview on Windows a sound can also fail to open when the Lens starts (Lens Studio logs `Can not Set Media Type for Sink Writer`; 12 of 560 in the last sweep), and that line or the tick is then silent for the run: start the preview again.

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
| `devpost/design-brief.md` | The plan, written by the event's plan-lens skill from my prepared answers to its interview |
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
| `devpost/BUILD_LOG.md`, `PROMPTS.md`, `REPORTS.md` | Every CLAD session that built the Lens, counted from its transcript, the prompt each was given, and what each reported at its end (five were stopped by the usage limit before writing a report) |

## Gallery

Ten images for the project page, in [`devpost/gallery/`](devpost/gallery/), built from the results files and the preview captures by `tools/gallery/`. The full caption of each is in [`devpost/gallery/README.md`](devpost/gallery/README.md). In upload order:

| | |
|---|---|
| ![Position 2, lying back: me on my couch, and the ring Otohome draws overhead in the Lens Studio preview](devpost/gallery/01-cover.png) | ![Head-rotation error at each Epley position, alone against guided (Callejas Pastor et al. 2023)](devpost/gallery/10-the-miss.png) |
| 1. Position 2, lying back: me on my couch, and the ring Otohome draws overhead in the Lens Studio preview, 14 seconds left. | 2. Done alone, the last position lands 34 degrees off. With real-time spoken guidance from a head sensor, under 9 (Callejas Pastor 2023). |
| ![The bed, the head and the five rings](devpost/gallery/02-overview.png) | ![The face turned off the ring: the count waits](devpost/gallery/03-count-waits.png) |
| 3. The four positions and the sit-up, each ring where the face must point. | 4. Look away and the count waits. It never starts over. |
| ![Position 4, the roll toward the floor: my try without the Lens, and the same step in Otohome](devpost/gallery/04-position-4.png) | ![The safety questions before every session](devpost/gallery/05-safety.png) |
| 5. Position 4, the roll toward the floor, the step people miss most alone: my try without the Lens, and the same step in Otohome. | 6. The safety questions before every session: a yes stops it for the day. |
| ![The record after a session with one drift](devpost/gallery/06-record.png) | ![The next session begins with a trail toward position 4](devpost/gallery/07-next-session.png) |
| 7. The record for the follow-up visit: one quarter ring per position, the drift at position 4 in red. | 8. The next session guides the position that drifted. |
| ![You can stop the sessions](devpost/gallery/08-the-end.png) | ![The timer test: ignoring the head, 7 of 44 holds called done out of position, against 0 of 42](devpost/gallery/09-timer-test.png) |
| 9. After a day without spinning, the sessions end, with the follow-up date. | 10. Ignoring the head, the same Lens called 7 of 44 holds done out of position, on 5 of 10 scripted head paths. Following it, 0 of 42. |

## Sources

Each claim in the demo video, with its source. The full entries, with the wording read on each page, are in [`devpost/sources.md`](devpost/sources.md).

- BPPV, and the Epley (a canalith repositioning procedure) as its treatment: AAO-HNS, Clinical Practice Guideline: Benign Paroxysmal Positional Vertigo (Update), 2017. https://doi.org/10.1177/0194599816689667
- The Epley's four head positions, then sitting up, three times a day at home: Gan et al., Front Med 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC8116577/
- Shown the manoeuvre once by the doctor, then three times a day at home: Radtke et al., Neurology 2004, as described in the American Academy of Neurology's press release. https://www.aan.com/pressroom/home/pressrelease/217
- Alone, people get it wrong: in self-treated Epley, "a significantly large error and between-trial variation occurred in step 4", measured with a head-worn sensor on 25 people: Kwon et al., J Vestib Res 2021 (abstract). https://pubmed.ncbi.nlm.nih.gov/33646186/
- Older adults following instructions were 34 degrees off at the last position (33.98), on average about 25 degrees short of the turn (signed error -24.80), and under 9 with live guidance (8.67), where the guidance was spoken cues from a head-worn sensor: Callejas Pastor et al., Scientific Reports 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC9950366/
- An Epley app with a countdown: Vertigo BPPV Vestibular Coach, App Store. https://apps.apple.com/app/id6764793454
- An Epley app tracking a phone held against the cheek: Epley Coach, Devpost. https://devpost.com/software/epley-coach
- An Epley app following the head through earbuds, by voice: HeadPause, App Store. https://apps.apple.com/us/app/headpause/id6763393387
- CLAD (Closed Loop Agentic Development): Lens Studio 5.22.0 release notes. https://lensstudio.com/download/v5-22-0
- LEAF (Lens Evaluation & Automation Framework), Snap's automated tests for a SPECS Lens: https://docs.lensstudio.com/build-with-ai/clad/tools/test-your-lens-with-leaf?target=specs
- Almost 3,000 Lens Studio MCP calls (2,989): [`devpost/BUILD_LOG.md`](devpost/BUILD_LOG.md), counted from the session logs.
- 35 LEAF tests, and the plain timer's 7 of 44 holds out of position against 0 of 42: [`results/leaf`](results/leaf/README.md).

## Pre-existing work

Everything in this repository was made during the submission period, from 23 November 2026. It builds on, unchanged: the Lens Studio project template for Specs, and Snap's Spectacles Interaction Kit, UI Kit and LEAF packages (`Packages/`). No code from my Round 1 entry is in it.

## Credits

Reference photographs of ear stones: Romain Elleboode, Ifremer (CC BY 4.0), and California Fish and Game via Internet Archive Book Images, through Wikimedia Commons (`.design/refs/credits.json`). Lexend is under the SIL Open Font Licence. The ear-stone drawing on the brand sheet was made with AI. Built with AI coding agents through CLAD and the Lens Studio MCP.
