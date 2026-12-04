# Prompts

Every prompt a CLAD session was given, in order, word for word (local folder paths replaced with `<project>`). The planning interview that produced the brief is not here: its result is [design-brief.md](design-brief.md).

## 27 November: Plan: the design brief (the event's plan-lens skill)

```text
/plan-lens

Context for this run: Jonathan Andrei is the learner. He cannot do the interview live today, and on 27 November 2026 he asked in writing for the next steps on the app to go ahead automatically. His answers are below. They come from the decisions he made when he chose the idea (the person, the clinician setting the ear, the record card, the scope) and from recommendations he accepted. Treat them as his answers: skip every question they already answer, and do not wait for a live reply. Where an answer goes against the AR design rules or what the preview can show, push back the way the skill says, by recording the concern under Risks in the brief. Use his words. Mark any value he did not decide as (default).

The project already holds the documents his answers point to: devpost/epley-targets.json, devpost/clinical-spec.md, devpost/visual-spec.md, devpost/control-set.md and control-set.json, devpost/sources.md, tools/holdrule/. Read what you need to check his answers against them; do not change them.

Write devpost/design-brief.md from the template with status: draft, show it, and stop.

His answers:

**1. The idea.** Otohome. Someone already diagnosed with posterior-canal BPPV does the Epley at home. The glasses show where the face has to point at each position, and each hold only counts while the face is there and the head is still. The clinician sets which ear.

**2. The moment it's at its best.** Lying back with the head over the pillow, turned toward the bad ear. A ring sits on the ceiling where the nose has to point. A grain settles in the ring for each second held, 30 in all, only while the face is on it and still; drift off and the grains wait. At step 4 you're rolled onto your side and the ring is on the floor beside the bed, where you could never see a phone screen. If it asks why glasses: you can't see a screen at step 4, both hands are needed to roll over, and a phone held to the cheek can slip.

**3. Product or overlay.** Product. On the glasses it senses where the head points. In the preview, the preview camera stands in for the head (mouse-look, or turned to exact angles), in Lens Studio's dim "Evening Room" scene. Lying down itself can't be shown in the preview, only where the face points.

**4. Where things live.** Each ring 1.5 m from the head along that step's direction, 32 cm across: up and to the side on the ceiling for steps 2 and 3, on the floor beside the bed for step 4. The ring keeps its direction rather than a spot in the room, so lying back doesn't move it off where the face must point. One line of text low in the view, always in the same place ("12 seconds left."). Safety screens, setup and the record about 1 m in front while sitting on the bed, a little below eye level.

**5. Hands.** Pinch only, and only while sitting: the answer on each safety screen, the clinician setup (ear, sessions a day), Start, and in the preview "Skip ahead to 2:00 p.m.", which stands in for the clock. Nothing to press during the manoeuvre; steps advance on their own. A large Stop near each ring.

**6. When things show.** The two safety screens first, every session (the emergency signs, then the signs to call the clinician about; one answer each). During a step only the ring, its grains and one line. When the face is off the ring, a short trail of three grains points the way, and the step's instruction is spoken from the ring's direction. While counting, a soft tick per grain. At the end, "Sit up slowly", 30 seconds seated, then the record card.

**7. Done criteria** (each checkable in the preview):
1. "Yes, one of these" on the emergency screen stops the session with the urgent-care message, and on the second screen with the contact-your-clinician message; "None of these" on both goes on.
2. With the right ear set, the step 2 ring appears up and to the right; grains settle only while the view is on it and still, and wait when the view moves off.
3. Finishing all four holds shows "Sit up slowly", then the record card with positions held, the largest drift and the next session time.
4. "Skip ahead to 2:00 p.m." runs session 2 with an extra guide on the step that drifted most.
5. A replayed head path that is still but 25 degrees off at step 4 never starts that step's count (scenario C2 in the control set).

**Worth saying so it lands in the brief:** "Use the targets, tolerances, hold times and hold-rule settings in devpost/epley-targets.json, the safety questions in devpost/clinical-spec.md Part 2, and the look in devpost/visual-spec.md. Build every scenario in devpost/control-set.json as a LEAF test; the head pose has a replay mode that plays those keyframes, and the Lens can be started at any step. tools/holdrule/hold_rule.py is the reference for the hold rule, and tools/holdrule/golden.json its results to test against."

**Out of scope:** diagnosing BPPV or the ear; manoeuvres for other canals; Snap Cloud; testing on a device.

**Risks to name if it asks:** the preview can't show lying down; face direction alone can't tell lying from sitting (the glasses can, using where the top of the head points, and the preview can't); on the glasses, text has to stay upright to the head while the head is rolled 90 degrees or more, which the preview can't show either; near the edge of the tolerance the ring sits at the edge of the glasses' narrow view while the count runs; remembering across days only shows on a device.

**The look, if it asks what it should feel like:** calm and still. A thick open ring in yellow-green, grains that appear and stay, stone-white text in Lexend, nothing that spins, pulses or slides, because the person's room has just been spinning. The brand sheet is `.design/brand/index.html` and the frame mock-ups are `.design/lens/index.html`; open both before the interview and change what you don't like.
```

## 27 November: Plan: the brief approved

```text
Jonathan asked in writing on 27 November 2026 for the next steps on the app to go ahead automatically, which covers approving this brief. Keep both defaults as you set them: the once-a-day lying-flat question (clinical-spec.md 2.3) and the Stop control. Treat this as his "looks good": set status: approved, and add one line under the brief's opening note saying it was approved on that written instruction.
```

## 27 November: Build: the hold loop (stopped by a dialog)

```text
You are building Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. Otohome guides the Epley manoeuvre at home for posterior-canal BPPV: a ring marks where the face must point at each position, and the hold counts only while the face is on the ring and the head is still.

The approved design brief is devpost/design-brief.md. It is the authority. Where this prompt and the brief differ on a detail, follow the brief and list the difference in your report.

## Read first

- devpost/design-brief.md (approved)
- devpost/visual-spec.md: sizes, colours, states, every string
- devpost/control-set.md and devpost/control-set.json: the hold rule, the planted head paths and the decision expected from each
- devpost/epley-targets.json: the guideline targets, tolerances, hold times and the hold rule's settings
- tools/holdrule/hold_rule.py: the reference implementation of the hold rule (standard Python, short)
- tools/holdrule/golden.json: the reference rule's per-step results on every planted path, for testing your port
- .design/brand/lens/: ring-open.png, ring-closed.png, grain.png (white on transparent, tint them), grain-layout.json
- .design/brand/tokens.json and .design/brand/fonts/Lexend[wght].ttf

## This session's goal

The first complete run in the preview: all five positions for the right ear, each ring at its guideline direction, grains settling only while the face is on the ring and the head is still, the line of text, and each step advancing on its own when its hold completes. The head's direction comes from the camera, so turning the preview camera to each target must complete each hold.

Not in this session: the safety and setup screens, the record, audio, memory between sessions, the left ear's walk-through. If the goal is met with time left, report and stop.

## How to build it

1. Packages. Use the Spectacles Interaction Kit and UI Kit versions already in the project; check them with ListInstalledPackagesTool and do not upgrade them. Install LEAF with the specs-leaf-install-packages skill, matching the installed Interaction Kit.
2. Camera: perspective, with device tracking in world mode, per the specs-project-init skill. Preview: Interactive input, the "Evening Room" scene, device SPECS 27.
3. `Assets/Scripts/Logic/HoldRule.ts`: a port of tools/holdrule/hold_rule.py, the same numbers and the same decisions: the vector helpers (unit, angle by atan2, azimuth and elevation, direction from azimuth and elevation, great-circle interpolation), the step data, the rule's update per frame, the per-step log, and the keyframe path. Use only TypeScript that can be erased to JavaScript (no enums, no namespaces, no parameter properties, no decorators) and no Lens Studio globals, so Node can run the file directly.
4. `Assets/Scripts/Logic/Targets.ts`: the right and left steps from devpost/epley-targets.json as constants, exactly.
5. `tests/unit/holdrule.test.mjs`, run with `node tests/unit/holdrule.test.mjs` (Node 22.18 or later runs .ts imports directly). It must:
   - check that Targets.ts equals devpost/epley-targets.json;
   - check the vector helpers against the `vectors` in tools/holdrule/golden.json;
   - run every path scenario of devpost/control-set.json at 30 frames per second through HoldRule.ts, in both modes, and compare the per-step logs with golden.json: times and seconds within one frame (1/30 s), angles within 0.1 degree, drift counts exactly;
   - exit non-zero on any mismatch.
   Then plant one break (make the rule ignore stillness), confirm the test fails, and restore it. Report both runs.
6. `Assets/Scripts/HeadPose.ts`: the only source of the head's direction, with two modes.
   - Device mode: each frame, the camera's forward direction expressed in the bed frame. Calibrate when the session starts: up is world up, and the bed's forward is the camera's forward flattened to horizontal. The bed frame is +x the person's right, +y up, +z toward the foot of the bed, a left-handed set; the camera looks along its local -Z, so mind the sign of z.
   - Replay mode: plays keyframes `[seconds, azimuth, elevation]` in the bed frame with great-circle interpolation (the same as KeyframePath), and can start the session at any step. In replay mode, turn off the camera's device tracking and set the camera's rotation from the replayed direction each frame (yaw and pitch, no roll), so the preview shows what the head saw. If that is not possible, say why and keep the replay decisions working without it.
7. `Assets/Scripts/Session.ts`: the steps in order. For each step, per devpost/visual-spec.md sections 4 to 8:
   - the ring sits 1.5 m from the head along the step's target direction, every frame (fixed in direction, not to a point in the room), facing the head, 32 cm across, its gap turned 45 degrees toward the treated ear, tinted #93E866;
   - grain i appears when the count passes i seconds, at its place in grain-layout.json, and stays; the pile keeps level with the room's up;
   - the states Find, Hold still, Counting, Moved and Done, as the table in section 4 says, including the 50% dimming only in Moved;
   - one line of text fixed to the view, low in the centre, Lexend, light text only, with the strings of section 8;
   - three trail grains toward the ring only when the face is off target (Find and Moved), never while counting;
   - when a hold completes, the ring closes, stays 1.5 s, fades, and the next step's ring appears.
   Print one log line per state change and per completed step, starting with `[otohome]`, with the time, the step, the error in degrees and the count, so RunAndCollectLogsTool shows what happened.
8. Nothing dark: the display adds light. No black or dark fills, no dark text.

## Check it in the preview

1. Reset the preview camera (it faces the foot of the bed) and start a right-ear session.
2. For each step, turn the camera to the step's azimuth and elevation from devpost/epley-targets.json with MovePreviewCamera, hold it there for the hold time plus 2 s, and confirm from the logs that the step completed. Check the sign of yaw with getPose first: in the bed frame, positive azimuth is to the person's right.
3. Negative check at step 4: turn the camera 25 degrees short of the step 4 target, toward step 3's direction, and hold 35 s. The count must stay at 0. Then turn onto the target: it must complete about 30 s later.
4. Take preview screenshots (CapturePanelScreenshotTool, the Preview panel) during the step 2 count and the step 4 count, and when step 4 completes, into devpost/shots/ with plain names.
5. LEAF: write scenarios C1 and C2 from devpost/control-set.json, using replay mode with their keyframes and asserting the expectations the JSON gives for head tracking. Register them and run them in the preview. Report each as pass or fail with the reason.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool. Each installed an incompatible package in an earlier project and broke the TypeScript build.
- Save the scene through the Editor API after every milestone. An unsaved scene was lost once before.
- If a dialog appears in Lens Studio (a plugin trust prompt such as "Loading Icon Atlas"), it blocks the MCP. Do not trust the plugin. Report it and stop.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json or anything under tools/.
- Write no comments or text that name the coding tools' vendor.

## Report

1. What you built: every scene object and script, with paths.
2. The Node test: both runs (clean and with the planted break), with the numbers.
3. The preview walk-through: for each step, the log lines that show it completing, and the negative check.
4. The LEAF results for C1 and C2.
5. Screenshot paths.
6. Every difference from the brief or the spec, and why.
7. Anything you found that should change the plan, stated plainly, even if it means the plan was wrong.
```

## 27 November: Build: the hold loop, resumed

```text
You are resuming the first build session of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The previous session stopped correctly when a plugin dialog, "Loading LEAF Plugin", blocked every write. That dialog has now been answered with Trust and Load: LEAF is Snap's own test framework, and the control set runs on it. No dialog is open now.

Read first: prep from the previous session is in place. devpost/design-brief.md (approved, the authority), devpost/visual-spec.md, devpost/control-set.md and control-set.json, devpost/epley-targets.json, and the files the previous session wrote: Assets/Scripts/Logic/HoldRule.ts, Targets.ts, GrainLayout.ts and tests/unit/holdrule.test.mjs. Run `node tests/unit/holdrule.test.mjs` first; it passed (1,297 comparisons, 0 failures) and must still pass.

## First: clean up what the blocked writes left behind

The imports the previous session queued behind the dialog all ran once it was answered, so the project now holds several copies of each art file. Using Lens Studio's own asset tools (asset-graphql or the Editor API), not by deleting files on disk:
- Keep exactly one registered copy each of the ring-open texture, the ring-closed texture, the grain texture and the Lexend font, named `ring-open`, `ring-closed`, `grain` and `Lexend`. Remove every other copy (" 2", " 3" and any unregistered file without a .meta). The source files are .design/brand/lens/ring-open.png, ring-closed.png, grain.png and .design/brand/fonts/Lexend[wght].ttf, if you need to compare.
- Remove Assets/Materials/unlit.graphShader if nothing uses it, or finish it into a working material if you need it.
- Delete the folder tmp/import/ at the project root (staging files, not assets).
- Lens Studio imports a file by itself when it is copied into Assets/. If you need another asset from outside the project, copy it in once, wait for its .meta, then find it by name. Do not import the same file twice.
Report what you kept and what you removed.

## Then: this session's goal, unchanged

The first complete run in the preview: all five positions for the right ear, each ring at its guideline direction, grains settling only while the face is on the ring and the head is still, the line of text, and each step advancing on its own when its hold completes. The head's direction comes from the camera, so turning the preview camera to each target must complete each hold.

Pick up at `Assets/Scripts/HeadPose.ts`, then `Session.ts`, as the previous prompt described:
- HeadPose.ts: one source, two modes. Device mode: each frame, the camera's forward in the bed frame, calibrated when the session starts (up is world up; the bed's forward is the camera's forward flattened to horizontal; the bed frame is +x right, +y up, +z toward the foot of the bed, left-handed, and the camera looks along its local -Z). Replay mode: plays keyframes [seconds, azimuth, elevation] with great-circle interpolation, can start at any step, and sets the camera's rotation from the replayed direction (yaw and pitch, no roll) with device tracking off, so the preview shows what the head saw. If that is not possible, keep the replay decisions working and say why.
- Session.ts: the steps in order, per devpost/visual-spec.md sections 4 to 8. The ring 1.5 m from the head along the target direction every frame (fixed in direction), facing the head, 32 cm across, gap turned 45 degrees toward the treated ear, tinted #93E866; grain i appears when the count passes i seconds, at its place in GrainLayout.ts, level with the room's up; the states Find, Hold still, Counting, Moved (50% dimming only here) and Done; one line of text fixed to the view, low in the centre, 24 dmm at 1.5 m, Lexend, light; three trail grains only when the face is off target; when a hold completes the ring closes, stays 1.5 s, fades, and the next ring appears. One log line per state change and completed step, starting with `[otohome]`, with time, step, error in degrees and count.

Settle these three in the preview before relying on them, and report what you found: which way quat.lookAt's forward points (the object's +Z, or its -Z look direction); which face of the plane mesh is visible; how Text size maps to height at 1.5 m (so 24 dmm comes out at about 3.6 cm).

## Check it in the preview

1. Reset the preview camera and start a right-ear session.
2. For each step, turn the camera to the step's azimuth and elevation with MovePreviewCamera, hold for the hold time plus 2 s, and confirm from the logs that the step completed. Check the sign of yaw with getPose first: in the bed frame, positive azimuth is to the person's right.
3. Negative check at step 4: 25 degrees short of the target, toward step 3's direction, for 35 s: the count stays at 0. Then onto the target: it completes about 30 s later.
4. Screenshots with CapturePanelScreenshotTool (the Preview panel) into devpost/shots/: during the step 2 count, during the step 4 count, and when step 4 completes.
5. LEAF: scenarios C1 and C2 from devpost/control-set.json, using replay mode with their keyframes and asserting the head-tracking expectations in the JSON. Register them, run them in the preview, and report each as pass or fail with the reason.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Use the Interaction Kit and UI Kit versions already in the project; do not upgrade packages.
- Save the scene through the Editor API after every milestone.
- If any other dialog appears in Lens Studio, it blocks the MCP. Do not answer it. Report it and stop.
- Nothing dark: the display adds light.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json or anything under tools/.
- Write no comments or text that name the coding tools' vendor.

## Report

1. The cleanup: what you kept and removed.
2. What you built: scene objects and scripts, with paths.
3. The Node test.
4. The preview walk-through: the log lines that show each step completing, and the negative check.
5. LEAF C1 and C2: pass or fail with the reason.
6. Screenshot paths.
7. The three things you settled in the preview.
8. Every difference from the brief or the spec, and why.
9. Anything you found that should change the plan, stated plainly.
```

## 27 November: Build: the test backbone and the ablation

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The previous session made the hold loop work in the preview: Assets/Scripts/HeadPose.ts (device and replay modes), Assets/Scripts/Session.ts (the five steps, ring, grains, line, trail, states, log), the hold rule in Assets/Scripts/Logic/HoldRule.ts with its Node test, and LEAF scenarios C1 and C2 under Assets/Scripts/Leaf/, generated from devpost/control-set.json by tests/tools/gen-controlset.mjs. Both LEAF scenarios passed, but each ran in real time (143 s and 206 s), so `run_leaf_scenario` timed out at the transport and the verdicts had to be read from the log.

Start by reading what is there, then run `node tests/unit/holdrule.test.mjs` and LEAF C1. Stop and report if either fails before you change anything.

The approved design brief, devpost/design-brief.md, is the authority. devpost/control-set.md and control-set.json give the rules and every expected number.

## This session's goal: the test backbone and the ablation, in the Lens

1. **A replay clock that can run faster than real time.** In replay mode only, drive the session from a supplied clock instead of `getTime()`: session time advances in fixed steps of exactly 1/30 s, and a setting `replaySpeed` (default 1) says how many seconds of session time pass per second of real time. Each rendered frame runs as many fixed steps as are due, calling HeadPose and the hold rule once per step, then updates the visuals once. At 1/30 s steps the Lens then makes the same decisions as the Node test's 30 fps reference, so the LEAF numbers can be held to the same tolerances. Device mode stays on real frame time, unchanged.
2. **A freeze for captures.** In replay mode, a setting `freezeAtS` (off by default) stops the clock at that session time and holds the frame, so a screenshot can be taken without racing the timer.
3. **Timer-only mode in the Lens**, switched by one setting, for the ablation (control-set.md, "Ablation"): the on-target, margin and stillness checks off, so each step's timer runs from the moment the step appears. The rule already has this mode (the Node test covers it); expose it in Session.ts and make sure everything else stays the same, including the replay source and the log line, which must say `rule=timer-only`.
4. **Every path scenario as a LEAF test, in both modes.** C1, C1b, C2, C3, C4, C5, C6a, C6b, C6c and C7 from devpost/control-set.json, each in head-tracking mode and in timer-only mode, asserting the expectations the JSON gives for that mode. Extend the generator rather than typing numbers. Run them at a `replaySpeed` that keeps each scenario inside the MCP call's time limit (measure the limit first), and confirm the verdict from the scenario manager's own log line every time. If a scenario fails because the Lens is wrong, fix the Lens. If you believe an expectation is wrong, do not change it; report it.
5. **The results file.** Write `results/leaf/leaf-results.json` and `results/leaf/README.md`: one row per scenario and mode, with the verdict, the scenario manager's line, and the measured numbers next to the JSON's expected ones (completion times, timer-zero times, drift counts). Write them from the logs of this session's runs, nothing typed by hand. This is the in-Lens half of the ablation: the head-tracking rule against the plain timer on the same recorded paths.
6. **A CI check that the generated file is current**: `node tests/tools/gen-controlset.mjs --check` exits non-zero when Assets/Scripts/Leaf/OtohomeControlSet.ts differs from what the JSON would generate. Add that line to the lens-logic job in .github/workflows/checks.yml.

## Fixes from an independent review of the last session's code

Fix these first, before the LEAF work, and keep each fix small:

7. **A long frame gap is counted as held time** (Session.ts around lines 341 and 349). `t = getTime() - startedAtS` reaches the rule with no limit on the time between frames, so a 3 s stall with the head arriving on target adds 3 s to the timer, and the stillness check interpolates across the gap and reads it as still. A stall of 5 s at step 1 completes the step with no hold. Fix: in device mode, when a frame's delta is above 0.2 s, move `startedAtS` forward by the excess so the session clock pauses through the stall; the replay clock of item 1 gets the same cap on how much session time one frame may run. Add a LEAF scenario or a Node check that shows a stall no longer adds to the count.
8. **The LEAF tests never touch the device-mode conversion or anything drawn.** Replay mode hands the path's direction straight to the rule, so a flipped `bedRight`, a wrong camera turn or a broken state mapping would all pass. Fix: in replay mode, after turning the camera to the replayed direction, read the face direction back from the camera through the same conversion device mode uses, and give the rule that. Also assert the state sequence in the scenarios: Hold still before Counting where the path arrives fast, no Moved in C1, the trail hidden while Counting.
9. **Replay turns device tracking off and nothing turns it back on** (HeadPose.ts around lines 53 to 56). Turn it back on when a replay ends or a device-mode session starts.
10. **The next step's rule runs while the previous ring is still closing** (Session.ts around lines 360 to 397). For 1.75 s the next step's Hold still or Counting is hidden behind Done, and its grains can pile up before its ring appears; after a stall `closedAtS` can be overwritten. The rule must keep running as it does (the control-set timings depend on it). Fix the visuals: if the next step leaves Find while the previous ring is still closing, cut the close short and show the next ring at once.
11. **Work every frame**: set `line.text` and the text colour only when they change (a text layout every frame is costly on the glasses), and avoid allocating a `vec4`, `vec3` or quaternion per grain per frame where a cached one will do.
12. Small ones: "1 seconds left." must read "1 second left."; in Moved only the ring and grains dim, not the trail; the generator must keep every expectation key the JSON gives (fail loudly on a key it does not know rather than drop it), must not write `sessionComplete: false` when the key is absent, and must resolve its paths from its own location so it runs from any directory; an out-of-range `startStep` is clamped with a log line rather than throwing.

## How to drive the preview (learned last session)

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`. Relative rotates do not compose once the camera is pitched (last session a large yaw at 41.6° pitch left the camera at 90° and stalled step 3 for 57 s).
- Positive MovePreviewCamera yaw is positive bed azimuth.
- `run_leaf_scenario` may still time out at the transport; the scenario manager's log line is the verdict, never the plugin's UI line.
- LEAF 2.1.0 is installed and matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md or anything under tools/.
- Write no comments or text that name the coding tools' vendor.
- Keep `node tests/unit/holdrule.test.mjs` passing.

## Report

1. What you changed and built, with paths.
2. The Node test result.
3. Every LEAF scenario in both modes: pass or fail, the scenario manager's line, and the reason for any failure. The replay speed used and the MCP time limit you measured.
4. The results file paths, and the head-tracking against timer-only comparison in one short table.
5. Every difference from the brief or the spec, and why.
6. Anything you found that should change the plan, stated plainly.
```

## 27 November: Build: the screens around the hold (stopped by a usage limit)

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The hold loop works and is tested: Assets/Scripts/HeadPose.ts (device and replay modes), Assets/Scripts/Session.ts (the five steps, ring, grains, line, trail, states, log, timer-only mode, a replay clock with `replaySpeed` and `freezeAtS`), the hold rule in Assets/Scripts/Logic/HoldRule.ts with its Node test, and LEAF scenarios for every path scenario in both modes under Assets/Scripts/Leaf/, with their results in results/leaf/. Start by reading what is there, then run `node tests/unit/holdrule.test.mjs` and LEAF C1 and C2 in head-tracking mode. Stop and report if any fails before you change anything.

The approved design brief, devpost/design-brief.md, is the authority. devpost/visual-spec.md gives every size, colour, state and string; devpost/clinical-spec.md Part 2 gives the safety wording and its sources.

## This session's goal

Everything else the brief asks for, built on the hold loop as it stands:

1. The two safety screens before every session, and the once-a-day lying-flat question before the day's first session, with their stop screens (visual-spec.md section 9). Equal-weight buttons. A "Yes" stops the session with the right message and no ring appears.
2. The clinician setup, once: ear (left or right) and sessions a day (2, 3 or 4, default 3), then Start. The ear sets which targets are used (devpost/epley-targets.json "right" or "left").
3. The record card after step 5's "Sit up slowly." and its 30 seconds: the ring record (visual-spec.md section 10, the same drawing as .design/brand/device.js `record()`), "4 of 4 positions held this session" (the real count), the drift row from the session log, the next session time, and the buttons "Done for now" and "Skip ahead to 2:00 p.m." (the preview's stand-in for the clock).
4. The next session (hold rule 8, devpost/control-set.md): after "Skip ahead", session 2 starts with the safety screens; the step with the largest drift last time shows the trail of grains from the moment it begins and the line "Last time you drifted here." until the face is on the ring.
5. Memory between sessions with persistent storage (the session logs, the ear, the sessions a day). It only shows on a device; build it, and say so in the report.
6. The Stop control near each ring (the brief's default: an outlined button about 14 cm wide, Stone label, just below the ring, far-field pinch). Stop ends the session and shows "Stopped." with a button back to the start.
7. Sound: one soft, dry tick per grain from the ring's position, silence when the count waits, one low chime when a hold completes (visual-spec.md section 11). Make the sounds with CLAD's build-sfx skill. Spoken lines: if Lens Studio's text-to-speech works in the preview, speak each line of visual-spec.md section 8 from the ring's direction; if it does not, leave speech out and say so.
8. Calibration where clinical-spec.md puts it: after the safety screens, the person sits looking straight along the bed, and that moment sets the bed frame (+y from device tracking's gravity-aligned up, +z from the face direction flattened to horizontal). One line, "Look straight along the bed.", then the frame is set once the head has been still for a second, and step 1 begins. Today calibration happens at whatever moment the session starts, whatever the start step; on the glasses that would turn every target by the head's yaw at that moment. Keep the preview's direct start at a given step for tests, and say in the log which calibration was used.
9. Cards at 1 m, drawn as light: title 28 dmm and body 22 dmm, Lexend, Stone text, no dark plate behind them, outlined buttons of equal weight (visual-spec.md and .design/brand/CHARTER.md law 28). Use the Interaction Kit and UI Kit already in the project for the buttons and the pinch.

## Tests

- Keep the Node test and every existing LEAF scenario passing; re-run the whole LEAF suite at the end and update results/leaf/ from those runs.
- Add C8 (the safety stop) and C9 (the next-session guide) from devpost/control-set.json as LEAF UI scenarios, run them, and add their rows to results/leaf/.
- The five done criteria of the brief: say which scenario covers each, and name any criterion with no test.

## Captures for the project page

With the preview on the "Evening Room" scene, take these into devpost/shots/ with the Preview panel's screenshot action, named as given. Use replay mode with `freezeAtS` so each frame is held while it is captured:
- `cover-ceiling.png`: step 2, the ring on the ceiling, counting, about 18 grains, the line "12 seconds left."
- `floor-step-4.png`: step 4, the ring toward the floor, counting.
- `safety-screen.png`: the first safety screen.
- `record-card.png`: the record card after a session with one drift at step 4.
- `replay-step-4.png`: the C2 path replayed at step 4, about 30 s in, the ring empty and the face 25 degrees off.
- `next-session-guide.png`: session 2 at the step that drifted, with the trail and the line.
Look at each one before you keep it, and say in the report what each shows.

## How to drive the preview (learned in earlier sessions)

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`. Relative rotates do not compose once the camera is pitched.
- `run_leaf_scenario` may time out at the transport; the scenario manager's log line is the verdict, never the plugin's UI line.
- The LEAF bridge sometimes drops a dispatch (no `RUNS:` line): call `list_leaf_scenarios` before every `run_leaf_scenario`, which re-syncs it.
- Run LEAF at `replaySpeed` 6: the MCP call's limit is about 60 s, and the longest path (C2, 205 s) then takes 36 s.
- The scenario files are generated: extend tests/tools/gen-controlset.mjs for C8 and C9 rather than writing them by hand, keep `--check` passing, and rewrite results/leaf/ with tests/tools/leaf-results.mjs.
- LEAF 2.1.0 is installed and matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light. No dark plates behind cards, no filled buttons with dark text.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md or anything under tools/.
- Write no comments or text that name the coding tools' vendor.

## Report

1. What you built: scene objects and scripts, with paths.
2. The Node test result.
3. Every LEAF scenario with pass or fail and the reason; which scenario covers each done criterion; any criterion with no test.
4. The capture paths, and what each shows.
5. Every difference from the brief or the spec, and why.
6. What only a device could show (memory between sessions, roll, comfort, the pinch).
7. Anything you found that should change the plan, stated plainly.
```

## 27 November: Build: the screens around the hold

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The hold loop works and is tested: Assets/Scripts/HeadPose.ts (device and replay modes), Assets/Scripts/Session.ts (the five steps, ring, grains, line, trail, states, log, timer-only mode, a replay clock with `replaySpeed` and `freezeAtS`), the hold rule in Assets/Scripts/Logic/HoldRule.ts with its Node test, and LEAF scenarios for every path scenario in both modes under Assets/Scripts/Leaf/, with their results in results/leaf/. Start by reading what is there, then run `node tests/unit/holdrule.test.mjs` and LEAF C1 and C2 in head-tracking mode. Stop and report if any fails before you change anything.

The approved design brief, devpost/design-brief.md, is the authority. devpost/visual-spec.md gives every size, colour, state and string; devpost/clinical-spec.md Part 2 gives the safety wording and its sources.

## This session's goal

Everything else the brief asks for, built on the hold loop as it stands:

1. The two safety screens before every session, and the once-a-day lying-flat question before the day's first session, with their stop screens (visual-spec.md section 9). Equal-weight buttons. A "Yes" stops the session with the right message and no ring appears.
2. The clinician setup, once: ear (left or right) and sessions a day (2, 3 or 4, default 3), then Start. The ear sets which targets are used (devpost/epley-targets.json "right" or "left").
3. The record card after step 5's "Sit up slowly." and its 30 seconds: the ring record (visual-spec.md section 10, the same drawing as .design/brand/device.js `record()`), "4 of 4 positions held this session" (the real count), the drift row from the session log, the next session time, and the buttons "Done for now" and "Skip ahead to 2:00 p.m." (the preview's stand-in for the clock).
4. The next session (hold rule 8, devpost/control-set.md): after "Skip ahead", session 2 starts with the safety screens; the step with the largest drift last time shows the trail of grains from the moment it begins and the line "Last time you drifted here." until the face is on the ring.
5. Memory between sessions with persistent storage (the session logs, the ear, the sessions a day). It only shows on a device; build it, and say so in the report.
6. The Stop control near each ring (the brief's default: an outlined button about 14 cm wide, Stone label, just below the ring, far-field pinch). Stop ends the session and shows "Stopped." with a button back to the start.
7. Sound: one soft, dry tick per grain from the ring's position, silence when the count waits, one low chime when a hold completes (visual-spec.md section 11). Make the sounds with CLAD's build-sfx skill. Spoken lines: if Lens Studio's text-to-speech works in the preview, speak each line of visual-spec.md section 8 from the ring's direction; if it does not, leave speech out and say so.
8. Calibration where clinical-spec.md puts it: after the safety screens, the person sits looking straight along the bed, and that moment sets the bed frame (+y from device tracking's gravity-aligned up, +z from the face direction flattened to horizontal). One line, "Look straight along the bed.", then the frame is set once the head has been still for a second, and step 1 begins. Today calibration happens at whatever moment the session starts, whatever the start step; on the glasses that would turn every target by the head's yaw at that moment. Keep the preview's direct start at a given step for tests, and say in the log which calibration was used.
9. Cards at 1 m, drawn as light: title 28 dmm and body 22 dmm, Lexend, Stone text, no dark plate behind them, outlined buttons of equal weight (visual-spec.md and .design/brand/CHARTER.md law 28). Use the Interaction Kit and UI Kit already in the project for the buttons and the pinch.

## Tests

- Keep the Node test and every existing LEAF scenario passing; re-run the whole LEAF suite at the end and update results/leaf/ from those runs.
- Add C8 (the safety stop) and C9 (the next-session guide) from devpost/control-set.json as LEAF UI scenarios, run them, and add their rows to results/leaf/.
- The five done criteria of the brief: say which scenario covers each, and name any criterion with no test.

## Captures for the project page

With the preview on the "Evening Room" scene, take these into devpost/shots/ with the Preview panel's screenshot action, named as given. Use replay mode with `freezeAtS` so each frame is held while it is captured:
- `cover-ceiling.png`: step 2, the ring on the ceiling, counting, about 18 grains, the line "12 seconds left."
- `floor-step-4.png`: step 4, the ring toward the floor, counting.
- `safety-screen.png`: the first safety screen.
- `record-card.png`: the record card after a session with one drift at step 4.
- `replay-step-4.png`: the C2 path replayed at step 4, about 30 s in, the ring empty and the face 25 degrees off.
- `next-session-guide.png`: session 2 at the step that drifted, with the trail and the line.
Look at each one before you keep it, and say in the report what each shows.

## How to drive the preview (learned in earlier sessions)

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`. Relative rotates do not compose once the camera is pitched.
- `run_leaf_scenario` may time out at the transport; the scenario manager's log line is the verdict, never the plugin's UI line.
- The LEAF bridge sometimes drops a dispatch (no `RUNS:` line): call `list_leaf_scenarios` before every `run_leaf_scenario`, which re-syncs it.
- Run LEAF at `replaySpeed` 6: the MCP call's limit is about 60 s, and the longest path (C2, 205 s) then takes 36 s.
- The scenario files are generated: extend tests/tools/gen-controlset.mjs for C8 and C9 rather than writing them by hand, keep `--check` passing, and rewrite results/leaf/ with tests/tools/leaf-results.mjs.
- LEAF 2.1.0 is installed and matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light. No dark plates behind cards, no filled buttons with dark text.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md or anything under tools/.
- Write no comments or text that name the coding tools' vendor.

## Report

1. What you built: scene objects and scripts, with paths.
2. The Node test result.
3. Every LEAF scenario with pass or fail and the reason; which scenario covers each done criterion; any criterion with no test.
4. The capture paths, and what each shows.
5. Every difference from the brief or the spec, and why.
6. What only a device could show (memory between sessions, roll, comfort, the pinch).
7. Anything you found that should change the plan, stated plainly.
```

## 27 November: Build: safety fixes from a second code review

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The Lens is built and tested: Assets/Scripts/Flow.ts (setup, safety screens, the lying-flat question, calibration, the five holds, the record, "Skip ahead"), Cards.ts, Draw.ts, Sound.ts, Session.ts, HeadPose.ts, Logic/ (HoldRule, SessionClock, Memory, RecordRing, Words, Targets, GrainLayout), the LEAF scenarios under Assets/Scripts/Leaf/ with their results in results/leaf/, and three Node tests under tests/unit/. Start by reading what is there, then run the three Node tests, `node tests/tools/gen-controlset.mjs --check`, and LEAF C1 head-aware and C8. Stop and report if any fails before you change anything.

The approved design brief, devpost/design-brief.md, is the authority. devpost/clinical-spec.md Part 2 gives the safety rules and their sources; devpost/visual-spec.md gives every size, colour and string.

An independent review of the finished code found the problems below. This session fixes them, adds the tests that would have caught them, and finishes the README's Lens steps. Fix the safety items first.

## Safety (fix first, each with a LEAF test that fails before the fix and passes after)

1. **A "Yes" to the lying-flat question is forgotten** (Flow.ts around lines 267 to 280, Memory.ts around 223). `markFlatAsked` runs before the answer is checked and the "Yes" is never stored, so Yes, then Close, then "None of these" twice reaches a ring the same day. clinical-spec.md 2.3: "If yes: stop the Epley program and contact the clinician." Store the answer. After a lying-flat "Yes", no session starts again until the clinician setup is done again; every later start shows the stop card instead of the safety screens.
2. **An emergency or clinician "Yes" is forgotten after Close** (Flow.ts around 276 to 281). Close goes straight back to the safety screens, so two "None of these" start a ring minutes later, while the cards say "Do not do the exercise today" and "Contact your clinician today before you do this again". Store the stop with its date. For the rest of that local day, starting a session shows the stop card again, not the safety screens. The next day the safety screens come back as usual.
3. **"Today" is the UTC day, read once** (Flow.ts around 173 and 520 to 522). Use the local calendar day, and read it at the start of every session, not once at awake. The lying-flat question is asked before the first session of each local day.
4. **A quick double pinch can answer the next screen** (Flow.ts around 227 to 235). A press acts 4 frames later and `act()` never checks which card it came from, while the next card's buttons sit where the last ones were. Give every shown card an id, carry it on the press, and ignore a press from a card that is no longer up; also ignore presses in the first 0.4 s after a card appears.
5. **Calibration only checks stillness** (Flow.ts around 320 to 345, HeadPose.ts around 182). Start the one-second window only after the line has been up for 1.5 s, and accept it only when the face is within 15 degrees of level (pitch) as well as still; otherwise keep waiting with the same line.
6. **The next-session guide leaves out step 5** (Session.ts around 638 to 655). Use HoldRule's `nextSessionGuide` (hold rule 8) directly, so the step chosen and the log line always agree with the reference.

## Correctness

7. **None of the button styling is applied** (Cards.ts around 744 to 755). `button.visual` is read right after `createComponent`, but the UI Kit creates its visual in `initialize()` on OnStartEvent, so the whole block is skipped silently: no Stone outlines, no clear fill, and no "chosen" mark on the setup rows, so the clinician cannot see which ear or session count is selected. Apply the styling once the button is initialised, and check in a capture that the outlines are Stone and the chosen setup row is marked.
8. **A damaged store stops the Lens** (Memory.ts around 96 to 104): a `null` in `days` or `sessions` throws inside `new Store()` in `Flow.onAwake`, before anything is shown. Make loading tolerant: drop bad entries, keep the good ones, and never throw. An unknown older version keeps the setup if it can be read.
9. **The record card overflows after a few days** (RecordRing.ts around 136 to 166 against Cards.ts around 58): about 49 cm of rings after three days. Show at most the last three days of rings and keep the ring drawing within its column.
10. **Sessions beyond the day's count**: after the last session of the day, the record says the day is done and offers "Skip ahead to 9:00 a.m. tomorrow", which moves to the next day (so the lying-flat question comes back); no "Session 4 of 3". The "Skip ahead" buttons exist only in the Lens Studio editor: detect the editor at runtime instead of the scene's `previewBuild` flag, so a build for the glasses never shows them.

## Look (visual-spec.md)

11. Stop-card titles in Alizarin, as the spec gives. Labels and row text in Stone (Light weight where the spec says light), Stone dim only for rings and dots. The record card's key on one line under the ring with its marks drawn (a short Stone line for held, a broken Alizarin mark for drifted, dim dots for missed), and only the position's name in Alizarin in the drift row. "Drifted once, then held" only when there was one drift; otherwise say how many.
12. Retake `devpost/shots/record-card.png` and `devpost/shots/safety-screen.png` after these changes, the same way as before, and look at both before keeping them.

## Tests

13. New LEAF scenarios, hand-written like StopControlScenario.ts and registered the same way:
- the second safety screen's "Yes": the contact-your-clinician card with its wording from clinical-spec.md, no ring; then Close, then a new start the same day shows the stop card again, never a ring;
- the lying-flat "Yes": its stop card, no ring; a new start shows the stop card until setup is done again;
- C8 extended: check the emergency card's wording, and that after Close a new start the same day shows the stop card;
- a double pinch on "None of these" answers only one screen;
- the clinician setup: choose left ear and 2 a day, press Start, and check the targets used are the left ones and "Session 1 of 2 today";
- Stop: after the pinch, the session clock stops, no grain is added, and the Stop control is gone;
- calibration: a head pitched 30 degrees down and still is not accepted; level and still is.
Keep every existing scenario passing. Re-run the whole suite at the end (call `list_leaf_scenarios` before each `run_leaf_scenario`, replay speed 6) and rewrite results/leaf/ with tests/tools/leaf-results.mjs. Add Node tests in tests/unit/words.test.mjs (or a new file) for the store's tolerance, the local day and the stop-until rules.
14. control-set.md's C9 expects a spoken cue naming the drift. The Lens has no speech (text-to-speech is deprecated). Do not edit the control set; say in results/leaf/README.md, next to C9, that the spoken cue is not built and why.
15. The comment at the top of Assets/Scripts/Leaf/CaptureCommon.ts says every capture goes through the safety screens; some call `startReplaySession` directly. Make the comment true.

## README

16. Replace the line `LENS_STEPS_AFTER_THE_BUILD` in README.md with the exact steps to try the Lens in the preview, each one done by you in this session before you write it down: what appears first with an empty store, how to press a button in the Interactive preview, how to turn the view to find each ring, how to start a session at a given step or in replay mode from the Inspector, how to run the LEAF tests from the LEAF panel, and how to clear persistent storage to see the setup card again. Keep it short, numbered, plain.

## How to drive the preview

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`.
- The LEAF bridge sometimes drops a dispatch: call `list_leaf_scenarios` before every `run_leaf_scenario`. The scenario manager's log line is the verdict.
- LEAF 2.1.0 matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package.
- `asset-graphql`'s `duplicateAsset` renamed the source instead of copying it last session. Do not use it.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light. No dark plates behind cards, no filled buttons with dark text.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md or anything under tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

1. Each numbered item: what you changed, with paths, and the test that shows it.
2. The Node tests and every LEAF scenario with pass or fail.
3. The two retaken captures and what each shows.
4. Every difference from the brief or the spec, and why.
5. Anything you found that should change the plan, stated plainly.
```

## 29 November: Build: the record card, finished

```text
You are finishing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The Lens is complete and tested: 29 LEAF scenarios pass (results/leaf/), three Node tests pass, and the README's preview steps are written. This is a short polish session with three fixes and one capture. Start by reading Assets/Scripts/Cards.ts, Assets/Scripts/Logic/RecordRing.ts, Assets/Scripts/Leaf/CaptureCommon.ts and the capture scenarios beside it, then run the three Node tests (`node tests/unit/holdrule.test.mjs`, `sessionclock.test.mjs`, `words.test.mjs`) and `node tests/tools/gen-controlset.mjs --check`. Stop and report if any fails before you change anything.

devpost/visual-spec.md section 10 (the ring record) and section 9 (the record card) are the authority for how the record looks.

## The three fixes

1. **The record card's key is cramped.** Under the ring it reads "held drifted missed" with each mark touching its word. Keep it on one line, with a clear gap between each mark and its word (about the width of one character) and a wider gap between the three items. The marks stay as they are: a short Stone line for held, a broken Alizarin mark for drifted, dim dots for missed.
2. **A grey dot shows in the captures.** It is the Interaction Kit's cursor for the preview's pointer (it sits at the left of the record card in devpost/shots/record-card.png). Hide the interaction cursor while a capture scenario holds its frame, and only then; it must still work for pressing buttons in the preview and on the glasses.
3. **The record capture has no drift.** devpost/shots/record-card.png shows a session in which every position was held, so the drift row reads "No drift". Retake it after a session with one drift at position 4 (CaptureCommon's `DRIFT_AT_4` path exists for this), so the ring's lower-left quarter is the broken Alizarin mark and the drift row names position 4 and its degrees, with only the position's name in Alizarin.

## The capture

- With the preview on the "Evening Room" scene, take `devpost/shots/record-card.png` with the Preview panel's screenshot action. Last session that action once ignored its output path and left the old file in place: after saving, check that the file's modification time changed, then look at the image before keeping it.
- The LEAF overlay only clears when a run ends; let the capture scenario finish its hold before you capture, as last session found.
- The frame must show: the ring record with the drift quarter, the numerals 1 to 4, the key on one line with its marks spaced, "4 of 4" and "positions held this session", the three rows, and both buttons. No grey dot.

## Tests

- After the fixes, run the record-related scenarios first (`otohome-c9-head-aware`, `otohome-c9-timer-only`, the capture scenario you use), then the whole suite. Call `list_leaf_scenarios` before every `run_leaf_scenario` (the bridge sometimes drops a dispatch), use replay speed 6, and take each verdict from the scenario manager's own log line. Rewrite results/leaf/ with `node tests/tools/leaf-results.mjs`.
- Keep the three Node tests and `gen-controlset.mjs --check` passing.

## How to drive the preview

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`.
- LEAF 2.1.0 matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package.
- Do not use `asset-graphql`'s `duplicateAsset`; it renamed the source instead of copying it.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md or anything under tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

1. Each fix: what you changed, with paths.
2. The capture: its path and what it shows.
3. The Node tests and every LEAF scenario with pass or fail.
4. Anything you found that should change the plan, stated plainly.
```

## 01 December: Build: depth for the ring and the grains

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The Lens is complete and tested: 29 LEAF scenarios pass (results/leaf/), three Node tests pass, and the flow runs from the clinician setup to the record card. Start by reading Assets/Scripts/Session.ts (the ring, the grains, the trail and their draw path), Assets/Scripts/Draw.ts, Assets/Scripts/Logic/GrainLayout.ts, .design/brand/CHARTER.md and devpost/visual-spec.md sections 4 to 6. Then run the three Node tests (`node tests/unit/holdrule.test.mjs`, `sessionclock.test.mjs`, `words.test.mjs`), `node tests/tools/gen-controlset.mjs --check`, and LEAF `otohome-c1-head-aware`. Stop and report if any fails before you change anything.

## This session's goal: give the ring and the grains real depth

Today the ring and every grain are flat textures on quads. On a pair of glasses with two eyes, and in the video the judges watch, they read as stickers. This session makes them solid objects, in a way the charter's own reasons support: a semicircular canal is a tube with one way out, and an ear crystal is a six-sided barrel with pointed ends. Nothing about what the Lens decides changes. Only the form of three things changes: the ring, the green grains, and the three stone grains of the trail.

### The ring becomes the canal: a tube

- A torus section with exactly the flat ring's footprint: 32 cm across, the tube 6.4 cm thick (the old stroke), the inner opening 19.2 cm across, the gap 6.4 cm wide with flat cut ends, 45 degrees from the room's up toward the ear being treated. Seen straight on, its outline must match `ring-open.png` to within a pixel or two. When the hold is done the tube is whole (the outline of `ring-closed.png`).
- It is 6.4 cm deep, centred on the plane the flat ring sat in. Still 1.5 m from the head along the step's direction, still facing the head, still placed every frame the way it is now.

### The grains become ear crystals

- One mesh: a six-sided barrel lying on its side with a six-sided point at each end. Seen from the front its outline is the same long hexagon as `grain.png`, 2:1, 2.93 cm long, with a flat facet facing the viewer, so three body facets show.
- Each lies level in the room, at its place in GrainLayout.ts, in the ring's plane. The clear gap between neighbours stays, so they can still be counted at a glance. The three trail grains use the same mesh in Stone.
- They appear as they do now: a 200 ms fade while settling 4 mm. No other movement.

### How they are lit: by the room's up, baked, never moving

- No scene lights and nothing dark: the display adds light. Shade each surface with a brightness baked into the mesh (vertex colours or a tiny ramp), from where the surface faces: surfaces facing the room's up and the wearer are brightest, the underside is dimmest, and the dimmest is never below 60% of the full colour. The shading is fixed to the object, not to the view, so nothing shimmers or slides when the head turns.
- Colour stays the charter's: Calcein for the ring and its grains, Stone for the trail. The brightest facets may lift toward white by at most 15%. No highlights that read as gloss, no transparency tricks, no outlines.
- The Moved state still dims the ring and its grains to 50%, and only then. The closing, the fades and every timing stay as they are.

### What must not happen (the charter's laws 3, 9, 13 and 26)

- No spin, tumble, pulse, bob, sparkle or glint. The person's room has just been spinning; the ring is the one fixed thing they look at. A grain settles 4 mm as it appears, and that is the only movement.
- Nothing dark, no shadows, no outline meant to read as black.
- No sorting faults: at every step's direction, with the ring in the centre of the view and at its edge, no back face may show through a front face and no grain may flicker in front of or behind the tube. The room in the preview must still never hide the ring.
- No mesh is rebuilt after startup. Say how many triangles the Lens now draws at most.

### A switch, so the two can be compared

- One input on Session, `depth`, on by default. Off draws exactly what the Lens draws today, from the same textures. Both must work for a whole session.

Use CLAD's skills for runtime meshes and for materials (the mesh-builder and materials skills) rather than guessing the API.

## Compare them in the preview

With the preview on the "Evening Room" scene, take each of these twice, once with `depth` off into `tmp/ab/flat/` and once with it on into `tmp/ab/depth/`, with the same file names and the same framing as the existing capture scenarios use (so a pair lines up pixel for pixel apart from the form):

- `cover-ceiling.png` (step 2, about 18 grains, "12 seconds left."),
- `floor-step-4.png` (step 4 counting),
- `step4-done.png` (the whole tube with all 30 grains, "Done."),
- `replay-step-4.png` (the three stone grains of the trail),
- `stop-control.png`,
- and one more pair, `edge.png`: step 2 counting with the face 18 degrees off the target, so the ring sits at the edge of the view.

Do not write into devpost/shots/ this session; the choice between the two looks is made after you report. Look at every image before you keep it. If an image shows a fault from the list above, fix it and take the pair again. A capture must not carry the LEAF status banner or the interaction cursor; if the banner cannot be kept out, keep it to a strip at the very top and say so.

## Tests

- With `depth` on: the whole LEAF suite (29 scenarios). Call `list_leaf_scenarios` before every `run_leaf_scenario` (the bridge sometimes drops a dispatch), use replay speed 6, and take each verdict from the scenario manager's own log line. Rewrite results/leaf/ with `node tests/tools/leaf-results.mjs`.
- With `depth` off: `otohome-c1-head-aware`, `otohome-c2-head-aware` and `otohome-c9-head-aware`.
- Keep the three Node tests and `gen-controlset.mjs --check` passing. Leave `depth` on at the end and save the scene.

## How to drive the preview

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`.
- A replay turns the Lens's camera but not the preview's room; after freezing a frame, turn the preview camera to the same direction so the room behind matches, as the existing captures did.
- The Preview panel's screenshot action once ignored its output path: after saving, check the file's modification time, then look at the image.
- LEAF 2.1.0 matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/visual-spec.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md, .design/ or anything under tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

1. What you built: the meshes, the shading, the switch, with paths, and the most triangles drawn at once.
2. The six pairs: for each, the two paths and what differs, in one line. Then your own plain judgement: which look is better for a person lying in bed with vertigo, and which reads better in a small video, and why. If the flat one is better anywhere, say so.
3. The Node tests and every LEAF scenario with pass or fail, in both settings as asked.
4. Every difference from the charter or the spec, and why.
5. Anything you found that should change the plan, stated plainly.
```

## 01 December: Build: the programme's end, my session's path, the spoken lines

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The Lens is complete and tested (results/leaf/, four Node tests). Start by reading Assets/Scripts/Logic/Solid.ts, Assets/Scripts/Session.ts, Assets/Scripts/Flow.ts, Assets/Scripts/Cards.ts, Assets/Scripts/Logic/Memory.ts and Words.ts, Assets/Scripts/Leaf/UiRunner.ts, tests/tools/gen-controlset.mjs and leaf-results.mjs, devpost/visual-spec.md section 9 (it has a new part, "The programme's end"), devpost/clinical-spec.md section 2.5, and devpost/control-set.md's lines on C10. Then run the four Node tests (`node tests/unit/holdrule.test.mjs`, `sessionclock.test.mjs`, `words.test.mjs`, `solid.test.mjs`), `node tests/tools/gen-controlset.mjs --check`, and LEAF `otohome-c1-head-aware`, `otohome-c8-ui` and `otohome-flat-yes`. Stop and report if any fails before you change anything.

This session has five parts, in this order: 0, A, B, C, D. Finish each one, tests included, and save the scene before starting the next, so that a session cut short still leaves whole parts behind.

## Part 0: four small fixes to the solid forms

The last session gave the ring and the grains depth (Assets/Scripts/Logic/Solid.ts, Draw.ts, Session.ts; the `depth` switch). A blind comparison of the two looks chose the solid one and asked for these:

1. **Raise the darkest shade.** On a display that only adds light, darker means more see-through, so the tube's shadowed inner rim dissolves against a bright background and each grain's lower facet falls away in a small video. Keep the brightest value as it is and lift the floor so the darkest rendered green is about (130, 200, 92) where it is now about (105, 159, 74). The three facets of a grain must still read as three steps.
2. **The thirtieth grain is dimmer than the other 29 in the "Done" frame** (tmp/ab/depth/step4-done.png: about (108, 169, 74) against (132, 207, 91)). Find out whether the capture caught its fade part-way or the shading is wrong, and fix whichever it is. A hold that is done shows 30 grains of one brightness.
3. **The cut ends of the tube** show as a thin dark stair-stepped sliver. Give the two cut faces the full colour, like a surface facing the wearer, so the gap has clean edges.
4. **The trail and the line.** In the Find state the lowest of the three trail grains can almost touch the line of text (tmp/ab/depth/replay-step-4.png). Keep the trail clear of the line's band by at least one grain's height, without moving the line.

If the preview offers a cheap way to soften the stair-steps on diagonal edges (multisampling on the render target, for example), use it; if not, leave it and say so. Keep tests/unit/solid.test.mjs passing and update the numbers it holds.

## Part A: the programme has an end

devpost/clinical-spec.md 2.5 gives the rule the Lens was meant to follow and does not yet: stop the sessions after 24 hours without positional vertigo, prompt a return to the clinician after a week without clearing, and remind of the reassessment within a month. devpost/visual-spec.md section 9, "The programme's end", gives every card, string and rule. Build exactly that:

1. Memory keeps the local day of the first session and whether the programme has ended. Loading stays tolerant: a store written before today has neither field and must still load, keeping its setup and records, with the first session's day taken from the oldest record it holds.
2. From the second day, before the day's first session and before the safety screens: the card "A day without spinning". It is asked once a day, like the lying-flat question, and never on the first day.
3. "No, not once" shows "You can stop the sessions" with the follow-up date (one month after the first session's day, as a day and a month), marks the programme ended, and from then on a start shows that card again and never a ring, until the clinician's setup is done again. Lift it the same way the lying-flat stop is lifted; if that way cannot be reached by a person from inside the Lens, say so plainly in the report and do not invent a new control.
4. From the eighth day, after "Yes, it has": the card "A week of sessions", once a day, with one button that goes on to the safety screens.
5. The record card's "Follow-up visit" row, only if it fits as the spec says.
6. A safety "Yes" still wins over everything: the stop-for-the-day and stop-until-setup rules from the last session must behave exactly as they do now, whatever the new cards did before them. A press from a card no longer up is still ignored, and the first 0.4 s of each new card too.

Tests for part A:
- Node tests (extend tests/unit/words.test.mjs or add a file): the day count across a month end and a year end, the follow-up date, the ended flag surviving a reload, an old store loading, and the order of the once-a-day cards for day 1, day 2, day 8 and an ended programme.
- LEAF scenarios, hand-written and registered like the existing UI scenarios, moving the day forward with the editor-only "Skip ahead ... tomorrow" path:
  - day 1: the question is not asked;
  - day 2, "Yes, it has": the safety screens follow and the session can run;
  - day 2, "No, not once": the end card with its date; a new start shows the end card and no ring; after the setup is done again, a session can start and the day count starts again;
  - day 8, "Yes, it has": the week card once, then the safety screens; a second start the same day does not show it again;
  - day 2, "No, not once" cannot be reached by a double pinch from the card before it.
- Captures into devpost/shots/, each looked at before keeping, no cursor and no LEAF banner (or the banner kept to a strip at the very top, and say so): `day-without-spinning.png`, `sessions-end.png`, `week-of-sessions.png`, and `record-card.png` again if the record gained its row (same session as now: one drift at position 4).

## Part B: my recorded session through the Lens (C10), ready for the recording

C10 in devpost/control-set.md is my own Epley, recorded with a phone on my forehead, replayed through the Lens one step at a time. The recording does not exist yet. The Python side is ready: `tools/headpath/analyze_session.py` turns a phyphox export into a folder with `headpath.json`, and `tools/holdrule/replay_session.py FOLDER` writes `replay.json` there, one scenario per step in the control set's own format (keyframes, the step to start at, and the decisions expected with the head-aware rule and with the plain timer). This part makes the Lens side ready, so that the day the recording arrives it is one command.

1. `tests/tools/gen-controlset.mjs` takes the newest `results/session/*-headpath/replay.json` when one exists (and `--session FOLDER` to point at another), and generates one LEAF scenario per step it holds, in both modes, each starting the Lens at that step with the recorded keyframes and asserting the decisions `replay.json` gives: the seconds counted within 1 s, the seconds still but off target within 1 s, and whether the hold completed. With no `replay.json` it generates nothing for C10 and `--check` passes as today.
2. `tests/tools/leaf-results.mjs` adds a C10 section to results/leaf/README.md and leaf-results.json when C10 runs exist: per step, what I did (my hold, my error), what the head-aware rule counted, and what the plain timer would have passed.
3. Try the whole path with a stand-in: make a synthetic recording with `tools/headpath/make_synthetic.py` into the project's `tmp/` folder (it is ignored by git), run the analyzer and `replay_session.py` on it there, generate with `--session` pointing at it, run those scenarios in the preview, and check the verdicts and the results section. Then generate again without `--session`, so that no synthetic scenario and no synthetic result is left in Assets/, results/ or devpost/. A stand-in must never be presented as my session.
4. If `replay.json`'s format lacks something the Lens needs, do not edit anything under tools/: report exactly what is missing.

## Part C: the spoken lines, ready for the recordings

The charter's law 17 says everything shown is also spoken, because eyes may be shut while the room spins. Lens Studio's text-to-speech is deprecated, so the Lens is silent apart from its ticks and chime. The lines will be recorded by a person and added as audio files later. This part builds everything except the recordings, so that adding them is a matter of dropping files in.

1. The lines and when each is spoken are in devpost/visual-spec.md section 8, the "Spoken" column: each step's instruction once when the step begins (right-ear and left-ear versions of steps 1 to 4), "Hold still." on entering Hold still, "Ten seconds left." once when a 30 second hold has 10 seconds left, "You moved. The count has waited for you." on entering Moved, the calibration line "Look straight along the bed." when it appears, and for the next-session guide the fixed line "Last time you drifted here. Take it slowly." (no number, since it cannot be recorded for every angle). Give each line a short stable id in Assets/Scripts/Logic/Words.ts, with its spoken text beside it.
2. A clip is an audio asset whose name is the line's id, held in one list input on the component that plays sound. When a line is due and its clip exists, play it once from the ring's place (from straight ahead for the calibration line), like the tick. When the clip is missing, stay silent. Either way write one log line, `[otohome] say <id>`, so the tests can check the order without any audio.
3. Never talk over itself: a new line stops the one before it. "Hold still." is not repeated within 4 seconds. Ticks and the chime go on as now. Stop ends any line at once.
4. Tests: a Node test for the ids (every spoken line in section 8 has one, both ears) and LEAF assertions, added to the existing head-aware scenarios through the runner rather than new scenarios where possible: C1 says each step's instruction once and in order, with "Ten seconds left." once in each 30 second hold and never in the 5 second one; C5 says the Moved line when the head drifts; C9's second session says the guide line at the step that drifted; the Stop scenario says nothing after Stop.
5. Write `devpost/voice-lines.md`: a numbered list of every line to record, its id and its text, in the order a person would read them aloud, with one sentence at the top on how to record (one file, a clear pause between lines). No audio is added this session, and nothing in the README claims speech yet.

## Part D: the captures, in a room where the ceiling and the floor can be seen

A cold reader of the project page could not tell from the captures that the ring is overhead or down by the floor: the "Evening Room" is so dark that it shows neither. The captures are the project page's gallery and the video's stills, so they have to show a room.

1. List the preview's built-in rooms. Choose the one in which the ceiling and the floor read most clearly while the ring, the grains and the line of text stay fully legible, and say which and why. If no room shows a ceiling, say so and choose the best of what there is.
2. In that room, with `depth` on, retake into devpost/shots/, each looked at before keeping, with no cursor and no LEAF banner (or the banner kept to a strip at the very top): `cover-ceiling.png`, `floor-step-4.png`, `step4-done.png`, `stop-control.png`, `replay-step-4.png`, `safety-screen.png`, `record-card.png`, `next-session-guide.png`, and the three new cards of part A.
3. One story across the record and the guide: `record-card.png` shows a drift at position 4, so take `next-session-guide.png` from the session after that same one, with the guide at position 4. The control set's C9 (the guide after C5, at position 3) stays as the test; only the capture changes.
4. One new capture, `count-waits.png`: position 2, part-way through its hold, with the face turned off the ring: the Moved state, the ring and its grains dimmed, the line "You moved. The count has waited.", the three trail grains pointing back.

## At the end

- Run the whole LEAF suite (call `list_leaf_scenarios` before every `run_leaf_scenario`, replay speed 6, each verdict from the scenario manager's own log line) and rewrite results/leaf/ with `node tests/tools/leaf-results.mjs`.
- Keep every Node test and `gen-controlset.mjs --check` passing, and add any new Node test file to the `lens-logic` job in .github/workflows/checks.yml.
- Add to README.md's "How to run it", in two or three short numbered lines in the style already there, how to see the new cards in the preview (which scenario to run from the Leaf panel).

## How to drive the preview

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`.
- The Preview panel's screenshot action once ignored its output path: after saving, check the file's modification time, then look at the image.
- LEAF 2.1.0 matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- Save the scene through the Editor API after every milestone.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light. No dark plates behind cards, no filled buttons with dark text. The end card has no frame; only a stop for danger has one.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/visual-spec.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md, .design/ or anything under tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

0. Part 0: each fix, and what the thirtieth grain's dimness was.
1. Part A: what you built, with paths; each test and what it shows; the captures and what each shows; how a person lifts an ended programme.
2. Part B: what you built; the stand-in run's verdicts; proof that nothing synthetic is left in the repo's tracked folders; the one command to run when the real recording arrives.
3. Part C: what you built, the ids, the tests, and exactly what to do with the recordings when they exist (where the files go, what they are named, what to press).
4. Part D: the room you chose and why; each capture's path and what it shows.
4b. The Node tests and every LEAF scenario with pass or fail.
5. Every difference from the spec, and why.
6. Anything you found that should change the plan, stated plainly.
```

## 01 December: Build: fixes from a third code review

```text
You are continuing the build of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The Lens is complete: 34 LEAF scenarios pass on their last runs (results/leaf/), and seven Node tests pass. Start by reading Assets/Scripts/Flow.ts, Assets/Scripts/Logic/Memory.ts, Assets/Scripts/Logic/Words.ts, Assets/Scripts/Sound.ts, the speech part of Assets/Scripts/Session.ts, Assets/Scripts/Leaf/ProgrammeRunner.ts, tests/unit/programme.test.mjs, devpost/visual-spec.md section 9 and devpost/clinical-spec.md Part 2. Then run every test in tests/unit/ and `node tests/tools/gen-controlset.mjs --check`. Stop and report if any fails before you change anything.

An independent review of yesterday's code found the problems below. This session fixes them, each with a test that fails before the fix and passes after, then runs the whole LEAF suite once, in one sweep, and retakes one capture. Work in the order given and save the scene after each numbered item.

## Safety first

1. **The day goes stale across midnight** (Flow.ts around 347, with the writes at about 449 to 460, 495, 497, 525 and 535). The local day is read only in `beginSession`, and every answer stores that day. A safety "Yes" pressed at 00:01 on a screen raised at 23:58 is stored for the day before, so a session can run on the day of the "Yes"; the lying-flat question can also be skipped on a new day. Read the local day again whenever an answer is acted on, and check the standing stops again just before calibration starts, so a stop recorded at any moment before the ring wins.
2. **A stop is lifted by Close then Start** (Flow.ts around 465 to 471 and 550 to 553; Memory.ts around 329 to 342). Close on the lying-flat stop or on "You can stop the sessions" opens the setup card already filled in, and Start lifts the stop. The spec says the stop lifts when the clinician's setup is done again; it must not be the path a person falls into by closing a card.
   - Close on any stop card or on the end card closes the card and goes back to rest. The next start shows the same card again, as it does for a safety stop.
   - Each of those cards gets a second outlined button of the same weight, "Set up again with my clinician", which opens the setup card with nothing chosen (no ear marked, no count marked), so the setup has to be done again on purpose. Only pressing Start on that card lifts the stop.
   - Doing the setup again also resets the once-a-day lying-flat question for that day, so it is asked before the next session.
   - Keep the programme's first day as it is now (a new setup starts a new programme), and say in the report that a person can still do this alone: there is no clinician sign-in, and the README's limits should say so in one line.
3. **A failed store write can lose a safety stop** (Memory.ts around 313 to 318). A safety "Yes" must show its stop card whether or not the write succeeds: show the card first, then write, and keep the stop in memory for the rest of the run if the write throws. Guard every write with try/catch and log `[otohome] store write failed` when one fails. Trim what the store keeps so it cannot grow without end: the session records of the last 14 days, angles rounded to 0.1 degree. Load the trimmed and untrimmed forms alike.
4. **A quick second press can replace a "Yes"** (Flow.ts around 411 to 414). If a "Yes" on a safety screen or on the lying-flat question is waiting to be acted on, a later press on the same card is ignored.
5. **The order the Lens opens in is written out twice** (Flow.ts around 349 to 359 against `opensOn`, which the unit tests check and Flow never calls). Make `beginSession` use `opensOn`, so the tested order is the order that runs. Add a LEAF scenario in which a lying-flat stop is still standing on day 3: a start shows the lying-flat stop card, not the day question, the week card or the safety screens.

## Then the smaller ones

6. **The follow-up date can be in the past** (Flow.ts around 397 to 402, Words.ts around 206). When the date one month after the first session has passed, the card says "Tell your clinician now; the follow-up visit was due by 27 October 2026." Write the year whenever the date is not in the current year or is in the past.
7. **Speech:** a step's spoken line must not be cut off by "Hold still." in the same moment (Session.ts around 955 to 957 and 1354 to 1366): hold back "Hold still." until the step's line has finished or for 2 seconds, whichever is sooner, and log only what was actually started. "You moved. The count has waited for you." is said at most once every 6 seconds. Update the speech assertions to match.
8. **The record card's follow-up row** (visual-spec.md section 9): add "Follow-up visit" over the date if it fits the display area with nothing under 22 dmm and nothing clipped. If it does not fit, say so in the report and leave the card as it is.
9. **Per-frame allocation** in the trail (Session.ts around 1237, `trailSpots`): reuse its arrays.

## At the end

- Every Node test in tests/unit/ and `gen-controlset.mjs --check` pass; add any new test file to the `lens-logic` job in .github/workflows/checks.yml.
- **The whole LEAF suite in one sweep** after the last change, nothing re-run selectively afterwards: call `list_leaf_scenarios` before every `run_leaf_scenario`, replay speed 6, each verdict from the scenario manager's own log line. Rewrite results/leaf/ with `node tests/tools/leaf-results.mjs`, and say in the report the time the sweep began and ended.
- **One capture:** with the preview set to the "Evening Room" scene and `depth` on, retake the step 2 frame (the existing ceiling capture scenario, about 18 grains, "12 seconds left.") into `devpost/shots/cover-evening.png`, with no cursor and no LEAF banner (or the banner kept to a strip at the very top). Look at it before keeping it. Then set the preview back to the "Sunlit Room".
- Retake `devpost/shots/record-card.png` in the "Sunlit Room" only if item 8 changed the card.

## How to drive the preview

- Before the Lens refreshes, reset the preview camera: calibration happens at session start from wherever the camera points.
- Every camera move is one batched call: `reset`, then one absolute `rotate`.
- The Preview panel's screenshot action once ignored its output path: after saving, check the file's modification time, then look at the image.
- LEAF 2.1.0 matches Interaction Kit 2.0.0. Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Nothing dark: the display adds light. No dark plates behind cards, no filled buttons with dark text.
- Do not initialise git, commit or push. Do not edit devpost/design-brief.md, devpost/visual-spec.md, devpost/control-set.md, devpost/control-set.json, devpost/epley-targets.json, devpost/clinical-spec.md, .design/ or anything under tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Write the report as you go, one section per numbered item as it is finished, so that a session cut short still leaves its report behind; save it as `tmp/build-7-report.md` in the project (the folder is ignored by git), and give the whole report again as your final answer.

1. Each numbered item: what you changed, with paths, and the test that shows it, with its result before and after the fix.
2. The full sweep: start and end times, and every scenario with pass or fail.
3. The capture and what it shows.
4. Every difference from the spec, and why.
5. Anything you found that should change the plan, stated plainly.
```

## 03 December: Film: the takes for the demo video

```text
You are recording footage of Otohome for its demo video, in this Lens Studio project, with CLAD and the Lens Studio MCP. Nothing in the Lens changes this session except what a take needs to be driven; the product is finished and tested (results/leaf/, 35 of 35). Start by reading Assets/Scripts/Flow.ts, Assets/Scripts/Logic/FlowRule.ts, Session.ts, Assets/Scripts/Leaf/UiRunner.ts and the Capture*.ts scenarios, so you know how scenarios press buttons and how the session and the preview camera are driven.

## How a take is recorded

A recorder outside Lens Studio captures the Lens Studio window and the computer's sound together. You start and stop it with Bash, from the project root:

- `py -3 ../tmp/record_screen.py start NAME` before the take; it returns at once.
- `py -3 ../tmp/record_screen.py stop NAME` after it; it writes `broll/NAME.mp4` (picture and sound) and prints the path.

Keep a take short of the moment it is for: start the recorder just before the action, stop it a second or two after. Never leave it running between takes. Before each take: the preview on the right room, the preview camera reset, the Lens restarted if the take needs a clean start, the LEAF overlay cleared (let any capture scenario finish), and no other dialog or panel over the Preview panel.

The picture is the whole Lens Studio window; it will be cropped to the Preview panel in the edit, so nothing outside the Preview panel matters, but the Preview panel itself must not be covered or resized during a take.

## Moving the head

The head is the preview camera. A real person turns their head smoothly, so a turn on camera is many small absolute moves, not one jump: send `reset` then one absolute `rotate` per step, in steps of about 4 degrees, as fast as the tool allows. Write a short helper for this (a Bash loop or a small script that sends the calls in order) and say in the report how many steps a second it reached. Holds are real time: a 30 second hold is 30 seconds on camera. The targets are in devpost/epley-targets.json ("right"); positive yaw is positive azimuth.

## The takes

Record them in this order, each into its own file. If a take goes wrong (a stall, a dialog, a wrong card, the camera stepping visibly in a hold), record it again under the same name.

1. `take-01-count-waits` in the **Evening Room**: a session at position 2 (Flow's Auto Start off, Session's Auto Start on, Start Step 2, Head Aware on, `depth` on). From straight ahead, turn smoothly onto position 2's ring; hold about 10 seconds so the grains settle with their ticks; turn about 35 degrees away and hold 4 seconds (Moved: the ring dims, the ticks stop, "You moved. The count has waited."); turn back onto the ring and hold about 8 seconds more. About 35 seconds.
2. `take-02-setup-safety` in the **Sunlit Room**, the real flow from an empty store (Flow's Auto Start on, Session's off): the setup card with nothing chosen, then Right, 3 and Start pressed; the first safety screen, "None of these"; the second, "None of these"; the lying-flat question, "No"; "Look straight along the bed." until calibration. Press at a person's pace, about 2.5 seconds apart, through a LEAF scenario written for this take that presses through LEAF's interactor the way UiRunner does, does not restart or clear anything after its first step, and leaves the Lens running in device mode when it is done. Stop the recorder when the first ring's trail appears.
3. `take-03-positions` in the **Sunlit Room**, continuing straight on from take 2 with nothing restarted: follow the trail to each ring with smooth turns and hold each position for its full time: position 1 (5 s), position 2 (30 s), position 3 (30 s), position 4 (30 s, with one drift: about 10 seconds in, turn 30 degrees off for 3 seconds, then back, so the record will show it), and the sit-up (30 s). Then the record card for a few seconds. This take is long; that is fine.
4. `take-04-short` in the **Sunlit Room**: a session at position 4 (Session's Auto Start, Start Step 4). Turn to 25 degrees short of position 4's target toward position 3's direction and hold still there 8 seconds (the count stays at zero, the three grains point the way); then turn onto the ring and hold 12 seconds while it counts. About 30 seconds.
5. `take-05-next-session` in the **Sunlit Room**: from the record card left by take 3, press "Skip ahead to 2:00 p.m.", answer the safety screens, look along the bed, and do positions 1 to 3 at full length; stop the recorder 10 seconds into position 4, where "Last time you drifted here." and the trail show from the start. If take 3's record has no drift at position 4, say so instead of recording this take.
6. `take-06-programme-end` in the **Sunlit Room**: the end of the programme at a person's pace: a scenario that, before the recorder starts, does the first day's sessions and skips to the next morning, then (with the recorder on) shows "A day without spinning", presses "No, not once" after 3 seconds, holds "You can stop the sessions" 6 seconds, and stops. About 12 seconds on camera.
7. `take-07-done-close` in the **Evening Room**: a session at position 2 already counting (Start Step 2), turned onto the ring for the last 8 seconds of the hold: the thirtieth grain settles, the ring closes, the chime, "Done.", then the next ring's trail. About 12 seconds.

The scenarios you add for takes 2, 5 and 6 are tools for filming, not tests: name them `otohome-film-*`, register them so they can be run from the Leaf panel, and do not add them to the results files.

## After the takes

- For each file in broll/ that you wrote: its length (from ffprobe), and one frame from its middle saved as `broll/NAME.jpg`. Look at each frame; say what it shows.
- Run the three Node tests that touch the flow (`node tests/unit/flowrule.test.mjs`, `words.test.mjs`, `programme.test.mjs`) and LEAF `otohome-c1-head-aware`, `otohome-c8-ui` and `otohome-day-2-no`, to show filming changed nothing. Put every Inspector value you changed back as it was, set the preview back to the "Sunlit Room", and save the scene.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.
- Do not initialise git, commit or push. Do not edit devpost/, .design/, tools/ or anything the takes do not need.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Write it as you go into `tmp/footage-1-report.md` in the project, one section per take as it is finished, and give it all again as your final answer: for each take, the file, its length, what the frame shows, and anything that went wrong and how often it was retaken; the steps per second the camera helper reached; the tests; and anything the video edit should know (where a take is best cut, a stall to cut around).
```

## 04 December: Build: stopped at the first gate

```text
You are fixing one sound problem in Otohome and giving the Lens its recorded voice, in this Lens Studio project, with CLAD and the Lens Studio MCP, then re-filming the takes it spoils. Start by reading Assets/Scripts/Sound.ts, the part of Assets/Scripts/Session.ts that calls `sound.tick`, tmp/footage-1-report.md in the project, and tests/unit/. Run every test in tests/unit/ and `node tests/tools/gen-controlset.mjs --check`; stop and report if any fails.

## The problem

Filmed in the preview, the tick that marks each grain falls behind the grains: the grains settle exactly 1.00 s apart, the ticks sound 1.03 to 1.04 s apart, and the lag is never made up within a run, so after 30 grains the ticks are about a second late and two or three are still sounding after the hold's chime and into "You moved" (tmp/footage-1-report.md, "Three things the edit should know", item 2). The chime, a separate player, is on time. The charter says the tick stopping is how a person with their eyes shut knows they moved, so a late tick is a fault in the product, not only in the video.

`Sound.tick` stops its one AudioComponent and plays it again for every grain, and Lens Studio's log shows "[AudioPlayer] Open audio file" on each play, so each tick may be waiting for the one before.

## What to do

1. **Measure first.** With the "Evening Room" preview and a session at position 2 (Flow's Auto Start off, Session's Auto Start on, Start Step 2), hold the camera on the ring for the full hold while recording the computer's sound: `py -3 ../tmp/record_screen.py start tickcheck-before` and `... stop tickcheck-before` (it mutes every other app while it records and restores them after). Find each tick's onset in `broll/tickcheck-before-audio.wav` (a short Python script with the standard `wave` module is enough) and compare the spacing with the grains' times in the Lens's log. Report the spacing and the total lag at grain 30.
2. **Fix it.** Try, in this order, keeping the first that works: a small pool of tick players (three AudioComponents on three objects at the ring's place, used in turn, each played without stopping another); the same with the track preloaded or kept playing silently between ticks if the API allows; a tick started a fixed small time before the grain if the delay is constant. Keep `MIN_TICK_GAP_S` and the volume. Nothing else in the Lens changes.
3. **Measure again** the same way into `tickcheck-after`. The fix is good when the ticks are 1.00 s apart within 0.01 s and no tick sounds after the chime or after the head leaves the ring. If no approach gets there in the preview, say so plainly, keep the simplest version, and report the numbers: it may be the preview's audio player only.
4. **Give the Lens its voice, if the clips exist.** `../tmp/lens-voice/` (one level above the project) should hold fourteen WAV clips, one per line of `SPOKEN_LINES` in Assets/Scripts/Logic/Words.ts, each file named by its line's id (`calibrate.wav`, `step-1-right.wav`, ... `guide.wav`); `../tmp/lens-voice/lines.json` gives the words each was made from, with ElevenLabs text to speech. If the folder is missing or holds fewer than fourteen, skip this step and say so in the report. Otherwise: check the words in lines.json equal Words.ts line for line (stop and report any difference), copy the clips into `Assets/Voice/`, and make sure each imported audio asset's name is exactly its id, since Sound.ts finds a clip by `clip.name`. Hand all fourteen to the input that feeds Sound's `voice` list (find where `new Sound(` is called). In the preview, run a session from step 1 at the right ear and confirm in the log that the calibration line, each step's line, "Hold still." and "Ten seconds left." are played, and that "Hold still." never starts while a step's line is still playing (Logic/Speech.ts holds it back). Then update the two comments that say no clips exist yet (Sound.ts, "Until the clips are recorded the list is empty and nothing is spoken", and Words.ts, "The lines are recorded by a person") to say the clips were made from these words with ElevenLabs text to speech, and run the full LEAF sweep, not only the three scenarios in step 5.
5. **Re-film the takes that have ticks in them**, with the same scenarios, rooms, head paths and names as tmp/footage-1-report.md describes (it gives each take's setup; tmp/film.py moves the head): `take-01-count-waits`, `take-03-positions`, `take-04-short`, `take-05-next-session` and `take-07-done-close`. Takes 2 and 6 have no sound and are kept. Record each over its old file name. For each, measure the sound's offset against the picture the way the last report did (the chime against "Done.", the ticks against the grains) and write it in the report.
6. Keep every test in tests/unit/ passing, and run LEAF `otohome-c1-head-aware`, `otohome-c5-head-aware` and `otohome-stop-control` after the fix. Put every Inspector value back, set the preview back to the "Sunlit Room", and save the scene.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.
- Do not initialise git, commit or push. Do not edit devpost/, .design/ or tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Write it as you go into `tmp/build-8-report.md` in the project, and give it all again as your final answer: the measurement before and after (spacing, lag at grain 30, any tick after a chime); whether the voice went in, and the log lines that show each line played; what you changed, with paths; each re-filmed take's file, length and sound offset; the tests.
```

## 04 December: Build: the Lens's voice and the tick on time

```text
You are fixing one sound problem in Otohome and giving the Lens its recorded voice, in this Lens Studio project, with CLAD and the Lens Studio MCP, then re-filming the takes it spoils. Start by reading Assets/Scripts/Sound.ts, the part of Assets/Scripts/Session.ts that calls `sound.tick`, tmp/footage-1-report.md in the project, and tests/unit/. Run every test in tests/unit/ and `node tests/tools/gen-controlset.mjs --check`; stop and report if any fails.

A first run of this session stopped correctly at that check: my recorded session (`results/session/epley-right-1-headpath/`, the final analysis; the `-headpath-start` folder is the second drift treatment, for comparison only) had arrived and the C10 scenarios were not generated yet. They are now: the ten `OtohomeC10Step{1..5}{HeadAware,TimerOnly}` scenarios and `OtohomeRecordedSession.ts` are new and expected, and the check passes. From the recording, no hold completes with head tracking; C10 asserts what the rule decides on my real head path, so include those ten in every full sweep and report their results.

## The problem

Filmed in the preview, the tick that marks each grain falls behind the grains: the grains settle exactly 1.00 s apart, the ticks sound 1.03 to 1.04 s apart, and the lag is never made up within a run, so after 30 grains the ticks are about a second late and two or three are still sounding after the hold's chime and into "You moved" (tmp/footage-1-report.md, "Three things the edit should know", item 2). The chime, a separate player, is on time. The charter says the tick stopping is how a person with their eyes shut knows they moved, so a late tick is a fault in the product, not only in the video.

`Sound.tick` stops its one AudioComponent and plays it again for every grain, and Lens Studio's log shows "[AudioPlayer] Open audio file" on each play, so each tick may be waiting for the one before.

## What to do

1. **Measure first.** With the "Evening Room" preview and a session at position 2 (Flow's Auto Start off, Session's Auto Start on, Start Step 2), hold the camera on the ring for the full hold while recording the computer's sound: `py -3 ../tmp/record_screen.py start tickcheck-before` and `... stop tickcheck-before` (it mutes every other app while it records and restores them after). Find each tick's onset in `broll/tickcheck-before-audio.wav` (a short Python script with the standard `wave` module is enough) and compare the spacing with the grains' times in the Lens's log. Report the spacing and the total lag at grain 30.
2. **Fix it.** Try, in this order, keeping the first that works: a small pool of tick players (three AudioComponents on three objects at the ring's place, used in turn, each played without stopping another); the same with the track preloaded or kept playing silently between ticks if the API allows; a tick started a fixed small time before the grain if the delay is constant. Keep `MIN_TICK_GAP_S` and the volume. Nothing else in the Lens changes.
3. **Measure again** the same way into `tickcheck-after`. The fix is good when the ticks are 1.00 s apart within 0.01 s and no tick sounds after the chime or after the head leaves the ring. If no approach gets there in the preview, say so plainly, keep the simplest version, and report the numbers: it may be the preview's audio player only.
4. **Give the Lens its voice, if the clips exist.** `../tmp/lens-voice/` (one level above the project) should hold fourteen WAV clips, one per line of `SPOKEN_LINES` in Assets/Scripts/Logic/Words.ts, each file named by its line's id (`calibrate.wav`, `step-1-right.wav`, ... `guide.wav`); `../tmp/lens-voice/lines.json` gives the words each was made from, with ElevenLabs text to speech. If the folder is missing or holds fewer than fourteen, skip this step and say so in the report. Otherwise: check the words in lines.json equal Words.ts line for line (stop and report any difference), copy the clips into `Assets/Voice/`, and make sure each imported audio asset's name is exactly its id, since Sound.ts finds a clip by `clip.name`. Hand all fourteen to the input that feeds Sound's `voice` list (find where `new Sound(` is called). In the preview, run a session from step 1 at the right ear and confirm in the log that the calibration line, each step's line, "Hold still." and "Ten seconds left." are played, and that "Hold still." never starts while a step's line is still playing (Logic/Speech.ts holds it back). Then update the two comments that say no clips exist yet (Sound.ts, "Until the clips are recorded the list is empty and nothing is spoken", and Words.ts, "The lines are recorded by a person") to say the clips were made from these words with ElevenLabs text to speech, and run the full LEAF sweep, not only the three scenarios in step 5.
5. **Re-film the takes that have ticks in them**, with the same scenarios, rooms, head paths and names as tmp/footage-1-report.md describes (it gives each take's setup; tmp/film.py moves the head): `take-01-count-waits`, `take-03-positions`, `take-04-short`, `take-05-next-session` and `take-07-done-close`. Takes 2 and 6 have no sound and are kept. Record each over its old file name. For each, measure the sound's offset against the picture the way the last report did (the chime against "Done.", the ticks against the grains) and write it in the report.
6. Keep every test in tests/unit/ passing, and run LEAF `otohome-c1-head-aware`, `otohome-c5-head-aware` and `otohome-stop-control` after the fix. Put every Inspector value back, set the preview back to the "Sunlit Room", and save the scene.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.
- Do not initialise git, commit or push. Do not edit devpost/, .design/ or tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Write it as you go into `tmp/build-8-report.md` in the project, and give it all again as your final answer: the measurement before and after (spacing, lag at grain 30, any tick after a chime); whether the voice went in, and the log lines that show each line played; what you changed, with paths; each re-filmed take's file, length and sound offset; the tests.
```

## 04 December: Film: the takes again, with the voice and the on-time tick

```text
You are finishing build 8 of Otohome in this Lens Studio project, with CLAD and the Lens Studio MCP. The first part of build 8 stopped on a usage limit just before filming. Read `prep/clad/build-8-prompt.md` one level above the project (`../prep/clad/build-8-prompt.md`) for the whole brief, then `tmp/build-8-report.md` and `tmp/footage-1-report.md` in the project.

## Already done (do not redo)

- The tick: measured before, fixed (one player kept running, a seek for each tick), measured after. The numbers are in `tmp/build-8-report.md`.
- The voice: the fourteen clips are in `Assets/Voice/`, wired into Sound's `voice` list, every line confirmed in the log, the two comments updated.
- The full LEAF sweep on the final code: 45 of 45 passed with 0 problems, the ten C10 scenarios included.

## What is left

1. **Check the state the last session left.** It stopped while setting up take 7, so Inspector values on Flow and Session (Auto Start, Start Step and the like) and the preview room may not be at their defaults. Read them first and note what you find. Run every test in tests/unit/ and `node tests/tools/gen-controlset.mjs --check`; stop and report if any fails.
2. **Re-film the five takes that have ticks in them** (brief step 5): `take-07-done-close`, `take-01-count-waits`, `take-04-short`, then `take-03-positions` and `take-05-next-session` from one run of the next-session scenario, each with the same scenario, room, head path and name as `tmp/footage-1-report.md` describes, recorded over its old file name with `py -3 ../tmp/record_screen.py start NAME` and `... stop NAME`. Takes 2 and 6 are kept. The takes now carry the recorded voice; that is expected.
3. **Measure each take** the way the last footage report did: length, the sound's offset against the picture (the chime against "Done.", the ticks against the grains), and which spoken lines are heard and when. Write them in the report.
4. **Final checks** (brief step 6): every test in tests/unit/ passes, run LEAF `otohome-c1-head-aware`, `otohome-c5-head-aware` and `otohome-stop-control` once more after filming, put every Inspector value back, set the preview back to the "Sunlit Room", empty the store if a take filled it, and save the scene.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.
- Do not initialise git, commit or push. Do not edit devpost/, .design/ or tools/.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Rewrite `tmp/build-8-report.md` as the whole of build 8: keep its tick section as it is, add the voice (what went in and the log lines that show each line played), the sweep (45 of 45), what changed with paths, each re-filmed take's file, length, sound offset and spoken lines, and the tests. Give it all again as your final answer.
```

## 04 December: Build: the sound made more dependable

```text
You are making Otohome's sound more dependable, in this Lens Studio project, with CLAD and the Lens Studio MCP. It is a small change to one file, `Assets/Scripts/Sound.ts`, then the full LEAF sweep on the changed code. Nothing is filmed or recorded in this session.

Start by reading `Assets/Scripts/Sound.ts`, the parts of `Assets/Scripts/Session.ts` that call `sound.say`, `sound.isSaying` and `sound.tick`, `Assets/Scripts/Logic/Speech.ts`, and in `tmp/build-8-report.md` the section "Found and not fixed" (items 1 and 7) and "The voice". Run every test in `tests/unit/` and `node tests/tools/gen-controlset.mjs --check`; stop and report if any fails.

## Why

An independent code review of build 8 found no bug in the tick, but four places where a sound can go missing:

1. **A spoken line can be silent.** `say()` sets the one voice player's track for every line. Straight after, the preview sometimes logs `[AudioOutput] Can not Set Media Type for Sink Writer` and the line makes no sound: 25 of 669 spoken lines in build 8's logs. `Sound.ts` already notes the same failure when the tick player's track is set again.
2. **"Hold still." could cut a step's line too early.** `isSaying()` is only `isPlaying()`. If a player reports it is playing a frame or more after `play(1)` (the preview starts a player about 30 ms late, and the glasses' player is a different one), `Speech.ts` sees the step's line as already over and lets "Hold still." stop it unheard.
3. **The tick's track length is read once,** in the constructor. If `duration` is still 0 there, every tick takes the slow path that build 8 removed, with no error.
4. **On the glasses the tick player is in its default mode,** `LowPower`, which applies only on the device and was never exercised by the preview. The seek that keeps the ticks on time depends on a running player answering a change of `position` at once.

## What to do

1. **One player per clip.** In the constructor make one AudioComponent per voice clip, all on the one voice object, each given its clip once, with the voice's volume and spatial audio. `say()` stops whichever is playing and plays the new line's own player; no `audioTrack` is set after the constructor. Keep everything `say()`, `hush()` and `silence()` promise today: one line at a time, a new line stops the one before, a line without a clip is silent and returns false.
2. **`isSaying(id)` by time as well.** A line counts as playing while its player says so, or until its start (`getTime()` when `say()` played it) plus the clip's own `duration` has passed, whichever is later. Where `duration` reads 0, `isPlaying()` alone, as now. `hush()` and a new line end it at once. Do not change `Logic/Speech.ts`; its 2 second cap (`STEP_LINE_CLEAR_S`) stays as it is.
3. **The tick's length, read again.** If `tickTrackS` is 0 after the constructor, read `this.tickAudio.duration` again in `tick()` until it is not.
4. **The tick player in low-latency mode on the glasses.** Set its `playbackMode` to the low-latency value (find the exact enum in `Support/` or the Lens API types; do not guess it). Keep the comment's record that this was measured not to help in the preview, and say it is there for the glasses, whose default is low power.
5. Update the comments in `Sound.ts` to match, in the file's own plain style. Compile with the TypeScript recompile tool: no errors, no new warnings.
6. **The full LEAF sweep,** every scenario in the Leaf panel (35), on the changed code, in the "Sunlit Room". Report how many passed, and name the Lens Studio log file the sweep wrote (in `%LOCALAPPDATA%/Snap/Lens Studio/logs/`).
7. **Count the silent lines in that sweep's log:** the `[otohome] say` lines, and the `Can not Set Media Type for Sink Writer` lines that follow a `say` within half a second (`tmp/sinkcount.py`, if it still fits). Give both numbers against build 8's 25 of 669. If a sink error still appears, say after which lines.
8. Run every test in `tests/unit/` again. Put every Inspector value back to where you found it, set the preview to the "Sunlit Room", and save the scene.

## Rules for this session

- Never call QueryRuntimeSceneTool or PreviewInteractTool.
- If a dialog appears in Lens Studio, it blocks the MCP. Do not answer it and do not trust a plugin. Report it and stop.
- Do not install, upgrade or remove any package. Do not use `asset-graphql`'s `duplicateAsset`.
- Do not initialise git, commit or push. Do not edit devpost/, .design/, tools/ or anything in Assets/ other than `Assets/Scripts/Sound.ts` (and the scene, only to put values back).
- Do not record sound or film anything.
- Write no comments or text that name the coding tools' vendor, and no long dashes in any document.

## Report

Write it as you go into `tmp/build-8c-report.md` in the project, and give it all again as your final answer: what changed in `Sound.ts` and why, line by line in brief; the compile; the sweep (passed of 35, the log file's name); the silent-line count against 25 of 669; the tests; anything you saw and did not fix.
```
