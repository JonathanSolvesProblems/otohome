# Otohome

The Epley at home, with the count tied to your head. A Lens for Snap Spectacles.

Someone diagnosed with posterior-canal BPPV is sent home to repeat the Epley manoeuvre three times a day from a printed sheet. Done alone, the last position lands 34 degrees off on average ([Callejas Pastor et al. 2023](devpost/sources.md)). Otohome draws a ring where the face has to point at each position, on the ceiling, the wall or the floor beside the bed, and counts each hold only while the face is on the ring and the head is still.

It is a guide for a manoeuvre a clinician has already prescribed. It does not diagnose BPPV and it never says whether the crystals moved.

![Position 2 in the Lens Studio preview: the ring on the ceiling, 18 grains held, 12 seconds left](devpost/gallery/01-cover.png)

| Before every session | The plain timer against the ring | After the session |
|---|---|---|
| ![The first safety screen](devpost/gallery/12-safety.png) | ![A plain timer passed 7 holds out of position, Otohome none](devpost/gallery/09-timer-passes-wrong-holds.png) | ![The record card](devpost/gallery/13-record.png) |

**The result so far.** On ten planted head paths, committed before any Lens code, a plain timer called 7 of its 44 holds done with the face out of position. Otohome called 0 of 42. Both run inside the Lens, in the Lens Studio preview, as LEAF tests ([results/leaf](results/leaf/README.md)), and the Python reference gives the same counts, case for case.

**What it is not, yet.** Everything runs in the Lens Studio preview, which turns the view by yaw and pitch only, so lying down and the head's roll need the glasses. The planted paths are written by me, not recorded from patients; my own recorded session, replayed through the Lens, is the next test.

## How to run it

### The Lens

1. Install Lens Studio 5.23 or later and open `Otohome.esproj`.
2. In the Preview panel choose the SPECS 27 device, Interactive input and the "Evening Room" scene.
3. With nothing stored yet the Lens opens on the clinician setup, "Set with your clinician", with Right and 3 already marked. The marked value in each row carries a brighter outline and a veil of light inside it.
4. To press a button, point at it in the preview and click. The outline brightens under the pointer and the Lens acts a few frames later. A press in the first 0.4 seconds of a card is ignored, so give each new screen a moment before clicking.
5. Press Start, then answer the two safety screens with "None of these" and the lying-flat question with "No".
6. The line "Look straight along the bed." stays up until the view has been still for a second and is within 15 degrees of level. Hold the preview camera still and roughly level and the five holds begin.
7. The ring sits 1.5 m along the step's own direction, so it usually starts outside the view. Turn the view in the Preview panel the way the three grains of the trail point: step 1's ring is beside you, steps 2 and 3 are up on the ceiling, step 4 is down toward the floor, and step 5 is straight ahead again. The trail disappears the moment the face is on the ring and the count begins.
8. To start at one step instead of running the whole flow, select **Otohome** in the Scene Hierarchy and, in the Inspector, turn **Flow**'s Auto Start off, turn **Session**'s Auto Start on, and set **Start Step** to 1 to 5. Side chooses the ear and Head Aware off runs the timer-only ablation. Restart the preview. Replay Speed and Freeze At S apply only to a planted path, which a LEAF scenario supplies; there is no replay without one. Turn Flow's Auto Start back on when you are done.
9. To run the tests, open the Leaf panel and press a scenario. `otohome-c1-head-aware` replays a whole clean session, `otohome-c8-ui` and `otohome-safety-2-yes` answer the safety screens, and the `otohome-capture-*` scenarios hold one frame still for a screenshot. The verdict is the scenario manager's own line in the Logger panel, `[otohome-c1-head-aware] PASSED`.
10. To clear what the Lens remembers and see the setup card again, run `otohome-capture-setup` from the Leaf panel: it forgets the stored memory before it draws. The clear survives a restart of the preview.

### The checks (no Lens Studio needed)

Node 24 runs the Lens's own logic, the same TypeScript files the Lens uses (Node strips the types itself):

```
node tests/unit/holdrule.test.mjs
node tests/unit/sessionclock.test.mjs
node tests/unit/words.test.mjs
node tests/tools/gen-controlset.mjs --check
```

The first compares the Lens's hold rule with the Python reference below on every planted path, frame by frame, in both modes. The last checks that the LEAF scenarios in `Assets/Scripts/Leaf/` are the ones `devpost/control-set.json` describes.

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

## What is in this repo

| Path | What it is |
|---|---|
| `devpost/design-brief.md` | The plan, written by the event's plan-lens skill from my interview |
| `devpost/clinical-spec.md` | The manoeuvre, the safety questions and the guideline targets, each with its source |
| `devpost/epley-targets.json` | Where the face points at each position, the tolerances and the hold times |
| `devpost/control-set.md`, `control-set.json` | Planted head paths and the decision expected from each, committed before any Lens code |
| `devpost/visual-spec.md` | How the Lens looks, sounds and speaks, with every string |
| `devpost/sources.md` | Every number, traced to its source |
| `Assets/Scripts/` | The Lens: `Flow.ts` (setup, safety, calibration, the five holds, the record), `Session.ts` (the ring, the grains, the line), `HeadPose.ts` (the head's direction from the glasses, or a replayed path), `Logic/` (the hold rule, the clock, memory, words; no Lens Studio calls, so Node runs them) |
| `Assets/Scripts/Leaf/` | The LEAF tests: every planted path in both modes, the safety stop, the next-session guide and the Stop control |
| `results/leaf/` | The last run of every LEAF test, each verdict copied from LEAF's own log line, and the head-tracking rule against the plain timer |
| `tests/` | The Node tests and the generators for the LEAF scenarios and their results |
| `tools/holdrule/` | A reference implementation of the hold rule, the control set's builder and its tests |
| `tools/headpath/` | Turns a phone recording of a head (phyphox) into the head's path, for replay through the Lens |
| `.design/` | The brand kit, its rules and the frame mock-ups |
| `tools/gallery/` | Builds the project page's gallery from the results files and the preview captures in `devpost/shots/` |
| `devpost/BUILD_LOG.md`, `PROMPTS.md` | Every CLAD session that built the Lens, counted from its transcript, and the prompt each was given |

## Limits

- The Lens Studio preview turns the view by yaw and pitch only. Lying down, and the head's roll, can only be shown on the glasses.
- Where the face points cannot tell lying from sitting. On the glasses a check on where the top of the head points separates them; the preview cannot run it.
- Memory between sessions uses persistent storage. It survives a restart of the preview; whether it carries across days, by the real clock, only shows on a device.
- Lens Studio's text-to-speech is deprecated, so the lines are shown, not spoken.

## Credits

Reference photographs of ear stones: Romain Elleboode, Ifremer (CC BY 4.0), and California Fish and Game via Internet Archive Book Images, through Wikimedia Commons (`.design/refs/credits.json`). Lexend is under the SIL Open Font Licence. The ear-stone drawing on the brand sheet was made with AI. Built with AI coding agents through CLAD and the Lens Studio MCP.
