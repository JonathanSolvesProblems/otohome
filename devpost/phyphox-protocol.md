# phyphox recording protocol: head path while following spoken instructions, with no ring

This is the "before" measurement. I wear a phone on my forehead, record it with phyphox, and do the Epley manoeuvre on my own couch, following spoken instructions that give each position and time each hold but never say where my head is. The analyzer in `tools/headpath/` turns the recording into where my face pointed during each hold, how far that was from the guideline target, the published rotation error measure (Callejas Pastor 2023), and a head path file the Lens hold logic can replay.

Time needed: about 10 minutes for setup and a check run, then about 5 minutes for the session.

## 1. What I follow, and why not a video

The instructions are the Lens's own spoken lines (`devpost/voice-lines.md`, right ear) with "find the ring" replaced by the angle in words, as a printed leaflet gives it, in the same voice. A session with the Lens and this one differ in one thing: the ring. Nothing in the instructions tells me whether my head is in the right place, which is the "alone" condition of Callejas Pastor 2023. A script on the PC plays them, timed from phyphox's start beep, so nobody else is in the room and I never look at a screen. The words and the timing are in section 9.

Why not follow a video, as most people at home would: the most viewed one does not hold the positions, so following it would measure the video's pace, not my head. That video:

**"Epley Maneuver to Treat BPPV Vertigo"**, channel **Fauquier ENT**, https://www.youtube.com/watch?v=9SLm76jQg3g

- 18,380,612 views as seen on 24 November 2026. Length 2:26. Uploaded 27 September 2014.
- How it was found: YouTube search sorted by view count for "epley maneuver", "epley manoeuvre", "epley maneuver at home" and "bppv epley". It was first in all four lists. The next video with Epley in its title was the same channel's "Epley Maneuver to Treat BPPV Dizziness" (6.1 million views).
- Its description says it demonstrates the Epley manoeuvre for posterior canal BPPV of the **right ear**, starting at **0:32**, and that the second half (from about 1:23) is an animation of the inner ear. My session is the right ear too: use `--side right` in the analyzer.
- What its captions say (read 24 November 2026): the head is turned 45 degrees and the body laid back "such the head is extended about 20 to 30 degrees"; "After 30 to 60 seconds the head is turned 90 degrees to the opposite side and held for another 30 to 60 seconds"; the patient then turns onto their side, "held for another 30 to 60 seconds. At this point the head should be turned 45 degrees from the horizontal"; then the patient sits up.
- **The video does not hold the positions.** The whole demonstration runs from about 0:39 to 1:24, a few seconds per position, while the narration asks for 30 to 60 seconds in each. It is also shown on a patient being moved by someone else. A person at home has to supply the holds and the angles themselves. The spoken instructions supply the holds, so what this recording measures is the angles alone.

## 2. Which phyphox experiment, and why

Use a **simple experiment** that you create in the app, with **Accelerometer, Attitude, Gyroscope and Magnetometer** ticked and the sensor rate set to **100 Hz**.

Why this one:

- Each built-in experiment in the "Raw Sensors" group (Acceleration with g, Gyroscope, Magnetic field, and so on) records one sensor, and phyphox runs one experiment at a time. None of them gives the accelerometer, gyroscope and magnetometer together, which an orientation estimate with heading needs.
- The built-in "Inclination" experiment reads only the accelerometer, averaged at 2 Hz. It gives tilt but no heading, and it is too slow for head turns.
- A simple experiment records several sensors in one run, on one clock, and exports them in one file. It is what the app offers under the "+" button as "Add simple experiment" ("Simple custom experiments" in the list).
- Attitude is the phone's own orientation estimate (Android rotation vector sensor; iOS Core Motion), exported as a quaternion with y toward magnetic north and z up. The analyzer uses it only as a cross-check, because it takes its heading from the magnetometer.
- Rate: 0 means "as fast as possible", which differs between sensors and phones. On Android phyphox asks for the fastest rate; iOS delivers about 100 Hz at most. 100 Hz is ample for head movement, keeps the files small and is the same on both systems. The analyzer prints the rate it measured for each file.

What the export contains (CSV format): a zip with one CSV per sensor, `Accelerometer.csv` (m/s², with gravity), `Gyroscope.csv` (rad/s), `Magnetometer.csv` (µT) and `Orientation.csv` (quaternion w, x, y, z, plus angles in degrees), and a `meta` folder with `device.csv` and `time.csv`. Each file starts with a quoted header row. The first column is "Time (s)", seconds since the start of the measurement, and each sensor keeps its own timestamps. Numbers are written like `9.806650000E0`. Phone axes: x to the right of the screen, y toward the top, z out of the screen.

Sources: phyphox documentation, sensor input (https://phyphox.org/docs/file-format/input/) and export sets ("a CSV export results in a ZIP file containing a separate CSV file for each set", https://phyphox.org/docs/file-format/); phyphox source code for the simple experiment and the CSV writer (github.com/phyphox/phyphox-android, files `SimpleExperimentCreator.java` and `DataExport.java`; github.com/phyphox/phyphox-ios, `SimpleExperimentTemplete.swift`); the built-in experiment files (github.com/phyphox/phyphox-experiments, `inclination.phyphox`, `gyroscope.phyphox`). Latest app version at the time of writing: 1.2.1 (September 2026).

## 3. Safety

- Doing the manoeuvre without BPPV is low risk. Stop if you feel dizzy or sick, or if your neck hurts, and sit still until it passes before you stand up.
- Do not do it if you have neck or back problems (a neck injury or surgery, arthritis or disc disease in the neck, pain or stiffness when you turn your head or tip it back).
- Get up slowly afterwards. This recording measures head positions. It is not a treatment.

## 4. What you need

- A phone with a gyroscope and a magnetometer (almost every recent phone), with phyphox installed: Google Play or the App Store, search "phyphox" (free, RWTH Aachen University).
- A headband that holds the phone firmly: an elastic sports headband or a head torch strap. Take off any magnetic accessory (magnetic wallet, magnetic mount plate or ring). A slim case is fine.
- A PC with speakers loud enough to hear from where you lie, to play the instructions.
- A small piece of tape for a mark on the wall.
- The PC with this repo, to run the analyzer.

## 5. Set up phyphox (once)

1. Open phyphox, tap the **+** button (bottom right) and choose **Add simple experiment**.
2. Title: `Epley head path`. Sensor rate: `100`.
3. Tick **Accelerometer**, **Attitude**, **Gyroscope** and **Magnetometer**. Leave the others unticked. Confirm. The experiment opens.
4. Open the menu (three dots, top right) and choose **Timed run**. Tick **Do a timed run**. Start delay: `20`. Experiment duration: `300`. Tick **Acoustic signals**. Confirm. The start button now starts a countdown, and a beep marks the start and the end.
5. If the menu offers **Use calibrated magnetometer**, leave it on.
6. Do not press the **Zero** button on the attitude view. It changes the reference of the exported quaternion.
7. On the phone: turn on Do Not Disturb, and set the screen timeout to the longest value.

## 6. Check run (do this first)

This confirms the mounting and the axes before the real session.

1. Mount the phone as in section 8 and start a timed run.
2. After the start beep: sit still looking at the mark for 10 s, nod slowly 3 times, sit still 5 s, turn your head 45° to the right and hold 10 s, look back at the mark for 10 s, lie back face up for 10 s, sit up and look at the mark until the end beep.
3. Export it (section 10) as `results\session\check-1.zip` and run, from the repo root:

```
py -3 tools\headpath\analyze_session.py results\session\check-1.zip
```

4. Open `results\session\check-1-headpath\report.md`. Expected: a line "Nod found", a hold at an azimuth of about **+45** (right is positive) and a hold with an elevation of about **+60 to +90** (face up). Also check that the sensor list shows all four files and that the session length matches the run.
5. If the right turn comes out near -45, or the report warns that the phone's forward axis sat far from the face direction, the phone is mounted differently from the default: fix the mounting, or tell the analyzer with `--mount` (section 8).

## 7. Set up the bed (or couch)

1. Sit on the bed or couch with your legs along it, facing its far end. This is the start position.
2. Put the tape mark on the wall (or on an object) straight ahead of you at **eye height**, so that looking at it means looking straight and level.
3. Place a pillow so that when you lie back it will be under your shoulders and your head can tip back a little. This is the home version of the head-hanging position.
4. Do not practise the moves beforehand, and do not read ahead in section 9 beyond what a leaflet would tell you.

## 8. Mount the phone

- Default mounting: **portrait, back of the phone flat against the forehead, screen facing away from you, top of the phone pointing up**. Bottom edge just above the eyebrows, centred on the line of your nose.
- The band goes around the lower half of the phone. Tighten it until a firm nod does not move the phone on your head. It must not slip when you lie with your head turned.
- Start the timed run (section 9) before you put the phone in the band, because you cannot see the screen once it is on.
- Other mountings work if you tell the analyzer, with the phone axis that points out of your face first and the axis toward the top of your head second: screen against the forehead, top up: `--mount -z,+y`. Screen out, phone sideways with its top to your left: `--mount +z,-x`. Top to your right: `--mount +z,+x`.

## 9. Record the session

1. Tap the start button in phyphox (20 s countdown). Put the phone in the band, sit in the start position and look at the mark.
2. At the start beep: **stay still, looking at the mark, for 10 s** (count slowly). This defines "straight ahead, toward the foot of the bed" and the level horizon.
3. **Nod "yes" slowly 3 times** (chin down about 15 to 20° and back up, about 2 s per nod), then **look at the mark and stay still for 5 s**. The nod tells the analyzer which way your face points relative to the phone.
4. Then do what the voice says. Put your head where you think it means, without checking a mirror or the phone. Each instruction is followed by a few seconds to move, then "Hold still." starts a 30-second hold (the low end of the 30 to 60 seconds guidelines ask for), with "Ten seconds left." 20 seconds in. The words, in order, timed from the start beep:

| At | Said |
|---|---|
| 0 s | Look straight ahead. |
| 10 s | Nod slowly, three times. |
| 18 s | Now stay still. |
| 23 s | Sit tall. Turn your head to the right, about forty-five degrees. |
| | Hold still. ... Ten seconds left. |
| next | Lie back quickly, shoulders on the pillow, head still turned to the right and tipped back a little. |
| | Hold still. ... Ten seconds left. |
| next | Keep your head tipped back. Turn it to the left, about ninety degrees. |
| | Hold still. ... Ten seconds left. |
| next | Roll onto your left side, and turn your nose down toward the floor. |
| | Hold still. ... Ten seconds left. |
| next | Sit up slowly. Stay sitting, and look straight ahead. |
| | Hold still. ... Ten seconds left. |
| end | That's the end. You can relax now. |

   Each "next" comes 30 seconds after the "Hold still." before it, and each "Hold still." comes 3 to 6 seconds after its instruction ends (6 for the roll onto the side). With the recorded voice the whole script ends about four minutes after the start beep, inside the 300 s run.
5. Between positions, move without stopping halfway. In each position, keep your head as still as you can.
6. The script stops phyphox 3 seconds after its last line.

## 10. Finish, export and save

1. After the last position (sitting up), **sit upright facing the mark and stay still until the end beep**. This gives the closure check.
2. Take the phone off. Open the menu (three dots) and choose **Export Data**, then **CSV (Comma, decimal point)**. If it asks which data sets, keep all of them. Do not use the Excel format.
3. Send the zip to the PC (email to yourself, cloud drive or USB) and save it unchanged as `results\session\epley-right-1.zip` (next session: `-2`, and so on). Do not open and re-save the CSV files in Excel. If you unzip it, the analyzer also reads the folder.

## 11. Run the analyzer

From the repo root:

```
py -3 tools\headpath\analyze_session.py results\session\epley-right-1.zip --targets devpost\epley-targets.json --side right
```

It writes `results\session\epley-right-1-headpath\`:

- `report.md`: (a) the published measure (rotation between positions, as in Callejas Pastor 2023), next to the paper's mean errors; (b) the Lens measure (face direction against the target, with the tolerances from `epley-targets.json`); the timer comparison (what a plain timer accepts that a head-aware timer refuses, and for how many seconds); all holds; the checks.
- `headpath.json`: face direction samples at 30 Hz for replay (`t`, `face_dir`, `up_dir`, `azimuth_deg`, `elevation_deg`, `still`, `hold`).
- `summary.json`: the numbers of the report, machine readable.

Then run the hold rule over the recording, one step at a time (this is control-set scenario C10; it writes `replay.md` and `replay.json` into the same folder, before anything is replayed in the Lens):

```
py -3 tools\holdrule\replay_session.py results\session\epley-right-1-headpath
```

And the second drift treatment, to compare (section 14):

```
py -3 tools\headpath\analyze_session.py results\session\epley-right-1.zip --targets devpost\epley-targets.json --side right --bias-updates start --out results\session\epley-right-1-headpath-start
```

To test the tools: `py -3 -I -m unittest discover -s tools\headpath -p "test_*.py"` (100 tests), `py -3 tools\holdrule\test_hold_rule.py` (16) and `py -3 tools\holdrule\test_replay.py` (7).

## 12. Read the report, and when to record again

- **Nod found**: if the report says no nod was used, the face direction assumes the phone faced straight ahead on the forehead. Being a few degrees off sideways then becomes a heading error of about the same size or more on the lying steps. Record again, or accept that error and note it.
- **Closure check**: the last hold against the start direction. Under about 5° is good. More means gyro drift, a slipped band, or you did not end facing the mark.
- **Magnetometer vs gyro heading** (per hold): large values in the lying holds together with a field strength change mean the bed is bending the magnetic field. That is expected and does not affect the result, because the heading comes from the gyro. If every hold stays within about 3°, the field is clean and you can add `--mag fuse` to let the magnetometer correct gyro drift.
- **A step with no matching hold**: look at the "All holds" table. Holds shorter than 3 s are not detected (`--min-hold-s 2` lowers that). `--t-start` and `--t-end` (phyphox time, in seconds) cut off unrelated movement at the start or end.
- Step 5 ("Sit up") is scored on elevation only, as the targets file says (`"check": "elevation"`): it does not matter which way you face when you sit up, only that your head is level.
- **Gyro bias check**: the largest change in any hold's direction between the two drift treatments (section 14). Over 3 degrees, run the second treatment and report both.
- **Notes about gaps, pauses or the start**: the analyzer says when sensor data is missing for a stretch, when the recording was paused, or when it did not begin with a still start pose. Any of these is a reason to record again.

## 13. Filming rule for the project video

The final project video must not show the phyphox screen or any frame of any YouTube video, and must not use their audio (third-party trademark and copyright rule). If you screen-record either, keep it for your own reference only. The spoken instructions are mine and may be heard. In the project video, show your own plot made from `headpath.json` or `summary.json` instead.

## 14. Known limits

- **Magnetometer near the bed.** A metal bed frame or mattress springs bend the magnetic field by tens of degrees near the head, and the effect changes as the head goes down. The analyzer therefore takes the heading from the gyroscope by default and only compares the magnetometer. The phone's own attitude (Orientation file) uses the magnetometer, so it can be off by the same amount while lying; it is shown only as a cross-check.
- **Gyro drift, and the choice it forces.** A gyroscope has a small constant error (its bias) that turns into heading drift. The analyzer can treat it two ways, and each rests on an assumption:
  - `--bias-updates holds` (the default) re-measures the bias in every still period of 6 s or more. It assumes the head does not turn at all during a hold, so a slow real turn during a hold is removed as if it were drift. In a simulation, a head turning 5 degrees over each 25 s hold put steps 1 to 4 off by 3 to 11 degrees.
  - `--bias-updates start` uses only the bias measured in the 10 s start pose. It assumes the phone's bias stays the same for the four minutes of the session.
  - The report gives the largest difference between the two for this recording, and notes it when it passes 3 degrees. Rule for my session: run both. If they agree within 3 degrees, report the default. If they do not, report both sets of numbers, say so, and lead with the one whose closure check is smaller.
- **A band that slips** during the session cannot be corrected by either treatment.
- **Calibration pose.** Everything is measured from the 10 s start pose: if you looked 5° below the mark, every elevation is 5° off.
- **Bed frame handedness.** The bed frame (+x your right, +y up, +z toward the foot of the bed) is a left-handed axis set. A Lens Studio camera looks along its local -Z, so code that drives a camera from `headpath.json` has to flip z.
- **What the tests cover.** 100 tests. Twelve of them read real phone recordings that are other people's and are not published with this project, so they are skipped where those files are absent. The file reading and the sensor signs are checked on five real phyphox exports found in public repositories (two iPhone, three Android; the Android ones have no attitude file, so that file's Android layout is checked against phyphox's source only). The geometry is checked by a second, independently written simulator that works out the sensor readings by hand for simple poses. The rest uses simulated sessions, including a 4° sideways turn of the phone on the forehead, gyro bias drift, gaps, pauses and a bed-like magnetic disturbance. On those, planted directions come back within 3° when the head is still during holds. None of this proves the accuracy on a real head and a real bed; the check run in section 6 and the closure check are what speak for a given recording.
- **Do not pause the recording.** phyphox leaves a pause out of its time column. The analyzer reads the pause times and notes them, but a pause mid-session breaks the head path.
