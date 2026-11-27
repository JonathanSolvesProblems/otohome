# Otohome

The Epley at home, with the count tied to your head. A Lens for Snap Spectacles.

Someone diagnosed with posterior-canal BPPV is sent home to repeat the Epley manoeuvre three times a day from a printed sheet. Done alone, the last position lands 34 degrees off on average ([Callejas Pastor et al. 2023](devpost/sources.md)). Otohome draws a ring where the face has to point at each position, on the ceiling, the wall or the floor beside the bed, and counts each hold only while the face is on the ring and the head is still.

It is a guide for a manoeuvre a clinician has already prescribed. It does not diagnose BPPV and it never says whether the crystals moved.

## How to run it

### The Lens

1. Install Lens Studio 5.23 or later and open `Otohome.esproj`.
2. In the Preview panel choose the SPECS 27 device, Interactive input and the "Evening Room" scene.
3. LENS_STEPS_AFTER_THE_BUILD

### The checks (no Lens Studio needed)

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
| `tools/holdrule/` | A reference implementation of the hold rule, the control set's builder and its tests |
| `tools/headpath/` | Turns a phone recording of a head (phyphox) into the head's path, for replay through the Lens |
| `.design/` | The brand kit, its rules and the frame mock-ups |

## Limits

- The Lens Studio preview turns the view by yaw and pitch only. Lying down, and the head's roll, can only be shown on the glasses.
- Where the face points cannot tell lying from sitting. On the glasses a check on where the top of the head points separates them; the preview cannot run it.
- Memory between sessions is built with persistent storage and only shows on a device.

## Credits

Reference photographs of ear stones: Romain Elleboode, Ifremer (CC BY 4.0), and California Fish and Game via Internet Archive Book Images, through Wikimedia Commons (`.design/refs/credits.json`). Lexend is under the SIL Open Font Licence. The ear-stone drawing on the brand sheet was made with AI. Built with AI coding agents through CLAD and the Lens Studio MCP.
