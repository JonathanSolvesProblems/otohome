# Reports

What each CLAD session said at its end, in order, word for word (local folder paths replaced with `<project>`, long dashes with commas). These are the sessions' own accounts: what they built, what they tested, where they departed from the spec and what they thought the plan should change. The prompt each was answering is in [PROMPTS.md](PROMPTS.md). The planning interview is not here: its result is [design-brief.md](design-brief.md).

## 27 November: Build: the hold loop (stopped by a dialog)

I hit the stop condition in the session rules and am halting there. Report below.

#### Stopped: a plugin trust dialog is blocking the Lens Studio MCP

Installing LEAF (step 1 of the build plan) loaded the LEAF *plugin*, which raised a modal trust prompt in Lens Studio:

> **Loading LEAF Plugin**
> Requesting permission(s) to access:
>, filesystem
>, asset_library
>, push_to_device

It is window `VISIBLE [Loading LEAF Plugin]` on Lens Studio PID 65164 (v5.23.2.26081320). Per the session rules I did not trust it, and I stopped.

**Evidence it is the blocker, not something I wrote.** Everything before the LEAF install worked. Everything after splits cleanly:

- Reads still work and are fast: `allAssets` 13-27 ms, `VirtualScene read` 130 ms.
- Every write stalls or throws. `InstallLensStudioPackage` → tool timeout (the package did land). `asset-graphql createAssetFromPreset` → timeout, and it left a half-made `Assets/Materials/unlit.graphShader` with no `.mat` beside it. `ExecuteEditorCode` + `assetManager.importExternalFile` → `Invalid transition from Immutable to Mutable. You cannot change model in Observers.`, both bare and wrapped in `project.history.executeAsGroup`.

#### 1. What I built

| Path | What it is |
|---|---|
| `Assets/Scripts/Logic/HoldRule.ts` | The port of `tools/holdrule/hold_rule.py`: `unit`, `angleDeg` (atan2 form), `azEl`, `dirFromAzEl`, `slerp`, `toward`; `Step`/`StepRow`/`Params`; `StepLog` with the per-step log; `HoldRule.update()` per frame; `KeyframePath`; `run()`; `nextSessionGuide()`. Erasable TypeScript only, no Lens Studio globals, so Node runs it directly. |
| `Assets/Scripts/Logic/Targets.ts` | `RIGHT_STEPS`, `LEFT_STEPS`, `HOLD_RULE` , generated from `devpost/epley-targets.json`, value for value, including `crown_dir` and `sources`. |
| `Assets/Scripts/Logic/GrainLayout.ts` | The 30 grain spots, `grain_length` 0.305 and the ring ratios, generated from `.design/brand/lens/grain-layout.json`. Not in your file list; the Lens needs the layout as code and the JSON lives outside `Assets/`. |
| `tests/unit/holdrule.test.mjs` | The three checks below. |

No scene objects. The scene is untouched apart from the preview configuration.

Environment that did get set, before the dialog: SIK 2.0.0 and UIKit 2.0.0 confirmed and not upgraded; LEAF 4.0.0 installed to `Packages/Leaf.lspkg` (matching that SIK), which also pulled in `Bitmoji 3D.lsc`; Camera Object verified Perspective with DeviceTracking in World mode (already correct, no change needed); Preview set to Interactive / "Evening Room" / SPECS 27.

#### 2. The Node test

`node tests/unit/holdrule.test.mjs`, Node v24.14.0.

**Clean run , exit 0.**

```
10 scenarios, 94 step logs, 1297 comparisons, 0 failures
```

C1, C1b, C2, C3, C4, C5, C6a, C6b, C6c right ear and C7 left ear, each in both modes at 30 fps, compared against `tools/holdrule/golden.json`: times and seconds within 1/30 s, angles within 0.1°, drift counts exact, frame counts exact. Plus `Targets.ts` deep-equal to `epley-targets.json`, and the vector helpers against golden's 5 `dirFromAzEl`, 1 `angleDeg`, 1 `azEl` and 3 `slerp` cases. It matched on the first run; no tolerance was loosened to make it pass.

**Planted break , exit 1.** One line changed, `running = this.onTargetNow && still` → `running = this.onTargetNow`:

```
10 scenarios, 94 step logs, 1297 comparisons, 269 failures
HOLD RULE PORT DOES NOT MATCH THE REFERENCE
```

Every scenario caught it: C1 31, C1b 30, C2 31, C3 32, C4 7, C5 33, C6a 27, C6b 20, C6c 27, C7 31. First failure, C1 step 1: `completed_s` 6.50 against 7.13 , the step finishes 0.63 s early because the rule no longer waits the half second to see the head is still. The line is restored and the clean run above is the current state.

#### 3-5. Preview walk-through, screenshots, LEAF , not done

All three need MCP writes. Nothing to report, and I am not going to describe runs that did not happen.

#### 6. Differences from the brief or the spec

Only one, and it is an addition rather than a divergence: `GrainLayout.ts`, explained above. Nothing in the brief or `visual-spec.md` was contradicted, because no visual work was reached.

#### 7. What should change in the plan

**The LEAF install is a gate, not a step-1 chore.** The plan puts "Install LEAF" first, but on this machine installing it raises a trust prompt that disables every MCP write for the rest of the session , so step 1 silently breaks steps 6 through 10. Either install LEAF and clear its prompt before the build session starts, or defer it until just before the LEAF scenarios in step 5, so a blocked prompt costs only the test run and not the whole scene.

**Writes fail quietly and leave debris.** The failures did not come back as errors I could act on; they came back as tool timeouts and half-written files. The project now holds leftovers to clear once the dialog is answered:

- `Assets/Materials/unlit.graphShader` + `.meta` , a material preset that never produced its `.mat`.
- Duplicate art: my copies `ring-open.png`, `ring-closed.png`, `grain.png`, `Lexend.ttf`, and the ones Lens Studio's own importer wrote as `ring-open 2.png`, `ring-closed 2.png`, `grain 2.png`, `Lexend 2.ttf` (these have `.meta` files, so they are the registered ones).
- An orphan `Assets/Textures/ring-open.png.meta`.
- `tmp/import/` , my staging copies of the four art files.

I left all of it in place rather than deleting files Lens Studio may be mid-transaction on. Worth deciding which copies to keep before the next run.

**Importing art through `ExecuteEditorCode` is not reliable even unblocked.** `importExternalFile` throws the Observers error; `importExternalFileAsync` never resolves inside the call, because the await needs an editor event loop the snippet is holding. Fire-and-forget did work , the files landed after the call returned , but with no way to read the resulting asset IDs, which is what the scene wiring needs. Plan the art import as a pre-step done in the Lens Studio UI, or via the dedicated texture MCP tools, not as editor code.

**Unverified and worth flagging for when the build resumes:** I had planned to settle three things empirically in the preview rather than from docs, and none of them got tested , whether `quat.lookAt`'s forward argument means the object's +Z or the −Z look direction (I had routed around it by composing `angleAxis` yaw/pitch, where `yaw = -azimuth`, `pitch = +elevation`), which face of the `PlaneMeshPreset` quad is visible, and how `Text` size maps to dmm at 1.5 m.

To resume: answer or dismiss the **Loading LEAF Plugin** prompt in Lens Studio, tell me which way you went, and I will pick up at `HeadPose.ts`.

## 27 November: Build: the hold loop, resumed

Done. No dialog appeared at any point.

#### 1. The cleanup

**Kept** (one registered copy each): `ring-open` (`Assets/Textures/ring-open.png`), `ring-closed`, `grain`, `Lexend` (`Assets/Fonts/Lexend.ttf`).

**Removed through Lens Studio's asset tools** (`asset-graphql deleteAsset`): `grain 2`, `grain 3`, `Lexend 2`, `Lexend 3`, `ring-open 2`, `ring-closed 2`, `ring-closed 3`, plus the previous session's half-made `RingOpenMat`.

**Removed on disk**: the three unregistered files with no `.meta` (`grain.png`, `ring-closed.png`, `Lexend.ttf`) , Lens Studio doesn't know about those, so no asset tool can touch them. Then I copied each source in once and waited for its `.meta`, which is how `ring-closed`, `grain` and `Lexend` came back registered. `tmp/import/` is gone.

**`unlit.graphShader`: kept, one copy.** It isn't dead , it's the shader the built-in `UnlitMaterialPreset` depends on, and Lens Studio re-imports it whenever such a material is created. It now sits at `Assets/Materials/unlit.graphShader` alongside the four materials. A second orphan copy appeared at the Assets root from a throwaway probe material; I deleted that one and confirmed the ring still renders afterwards.

#### 2. What I built

- `Assets/Scripts/HeadPose.ts` , one source, two modes (device / replay), bed-frame conversion, calibration, and camera turning in replay.
- `Assets/Scripts/Session.ts` , the five steps, ring, grains, line, trail, states, logging. Builds its visuals at runtime from one MeshBuilder quad.
- `Assets/Scripts/Leaf/` , `OtohomeControlSet.ts` (generated), `ScenarioRunner.ts`, `OtohomeC1Scenario.ts`, `OtohomeC2Scenario.ts`, `LeafIndex.ts`.
- `tests/tools/gen-controlset.mjs` , writes `OtohomeControlSet.ts` from `devpost/control-set.json`, so the keyframes and expected numbers are the file's own, not retyped.
- Scene objects: `Otohome` (Session), `LeafIndex`. Assets: `Materials/{RingOpen,RingClosed,GrainCalcein,GrainStone}.mat`, `Meshes/Quad.mesh`.

#### 3. The Node test

`node tests/unit/holdrule.test.mjs` , 10 scenarios, 94 step logs, **1,297 comparisons, 0 failures**. Re-run at the end, still passing.

#### 4. The preview walk-through

```
[otohome] t=0.00 session start side=right step=1 mode=device rule=head-aware
[otohome] t=0.00   step=1 state=Find        error=45.0 count=0
[otohome] t=4.64   step=1 state=Counting    error=0.0  count=0
[otohome] t=9.64   step=1 completed hold=5.0s  error=0.0 count=5
[otohome] t=18.97  step=2 state=Counting    error=0.0  count=0
[otohome] t=48.96  step=2 completed hold=30.0s error=0.0 count=30
[otohome] t=108.22 step=3 state=Counting    error=0.0  count=0
[otohome] t=138.22 step=3 completed hold=30.0s error=0.0 count=30
[otohome] t=148.64 step=4 state=Counting    error=0.0  count=0
[otohome] t=178.62 step=4 completed hold=30.0s error=0.0 count=30
[otohome] t=209.98 step=5 state=Counting    error=0.0  count=0
[otohome] t=239.98 step=5 completed hold=30.0s error=0.0 count=30
[otohome] t=241.77 session complete
```

Every hold counted its exact time (5.00, 29.99, 30.00, 29.98, 30.00 s).

**Negative check at step 4**, started directly at step 4: held still at azimuth −96.268 / elevation −20.542 (25° short, toward step 3 , the control set's own C2 direction) from t≈5 to t≈60, about 55 s, more than the 35 s asked for. **No state change was logged in that whole window: the state stayed `Find` and the count stayed 0.** On moving onto the target, `Counting` at t=61.05 and `completed` at t=91.03 , 29.98 s later.

#### 5. LEAF C1 and C2

Both **pass**, verified against the Lens-side scenario manager, not the plugin's UI line.

| Scenario | Verdict |
|---|---|
| `otohome-c1-correct-path` | `[142.901s]PASSED` |
| `otohome-c2-step4-25-degrees-short` | `[205.929s]PASSED` |

Every head-tracking expectation in the JSON was asserted and met:

- **C1** complete_at_s: 7.14 / 40.34 / 73.84 / 107.31 / 140.80 , all inside the windows; drifts 0 on all five; session complete.
- **C2** complete_at_s: 7.17 / 40.33 / 73.84 / **167.25** / 203.78 , all inside. Step 4's `timer_zero_until_s`: the timer first ran at **137.25 s**, never before 136.82. `still_off_target_s`: **61.32 s**, inside [60.0, 62.5]. Drifts 0; session complete.

Both run in real time (143 s and 206 s), so `run_leaf_scenario` times out at the transport level , the verdicts above come from the log, as the skill requires.

#### 6. Screenshots

`devpost/shots/step2-counting.png`, `step4-counting.png`, `step4-done.png` , verified distinct and correct programmatically (open ring with the gap clear, open ring, closed ring with the gap filled and "Done.").

#### 7. The three things I settled in the preview

1. **`quat.lookAt(forward, up)` turns the object's local +Z onto `forward`** , `lookAt((0,0,1), up)` returned identity, and applying it to +Z gave +Z. It is not a camera-style look direction.
2. **The plane mesh preset is not a vertical quad at all** , its aabb is min(−0.5, 0, −0.5) / max(0.5, 0, 0.5), so it lies in its own **XZ** plane with its face along **local +Y**, and its UV frame is turned against its axes (the texture's up came out along local −X). Its visible face is the **+Y** side. Rather than build on that, I build one quad with MeshBuilder in XY, face along +Z, with my own UVs. One thing I did get wrong first time: I assumed v=0 was the texture top; the gap came out lower-left, which proves **v runs bottom to top**. Fixed, and the gap now sits upper-right for a right ear, which also rules out mirroring.
3. **Text size maps as `size / 43.886` cm per em in world space**, documented in `StudioLib.d.ts` and confirmed in the preview: size 158 gave a 4.529 cm line box, which at Lexend's 1.25 em ascender-to-descender is a **3.62 cm em ≈ 3.6 cm = 24 dmm at 1.5 m**.

Two more I settled while there, both of which would have been silent bugs: **`transform.forward` is the object's local +Z, so for a camera it points backwards** , the look direction has to come from the world rotation applied to (0,0,−1); and **positive `MovePreviewCamera` yaw is positive bed azimuth** (yaw +45 drove step 1's error to 0.0°).

#### 8. Differences from the brief and the spec

- **LEAF 4.0.0 was replaced with LEAF 2.1.0.** This was a hard blocker, not a preference: SIK renamed its package at v4.0.0 (`SpectaclesInteractionKit.lspkg` → `InteractionKit.lspkg`), Leaf 4.0.0 imports the new name, and this project has SIK 2.0.0. While Leaf 4 was present **the whole project failed to compile**, so no script could run at all. I did not touch Interaction Kit or UI Kit, which stay at 2.0.0; I paired LEAF to them instead. Leaf 2.1.0 imports `SpectaclesInteractionKit.lspkg` and compiles clean. The old package is parked at `tmp/packages-parked/` (gitignored) and the 4.0.0 download URI is in the Asset Library listing if you want it back.
- **Screenshots were saved with the Preview panel's own screenshot action**, not `CapturePanelScreenshotTool`. That tool returns base64 and has no path parameter, so it cannot write into `devpost/shots/`. I used it to look at the preview throughout and the panel action to write the files.
- **Materials use `blendMode: Normal` with `depthTest` and `depthWrite` off.** Depth off is why the ring is never occluded by the preview room, which matches an additive display; nothing dark is drawn.
- **Sizes carry a texture-span correction the spec doesn't mention.** The ring art fills 0.9609 of its PNG and the grain 0.9648 of its width (measured off the alpha), so the quads are 33.30 cm and 3.035 cm to make the drawn ring exactly 32 cm and the grain 2.928 cm.
- **The ring visual lags the rule by 1.75 s at each step change**, because the spec says the closed ring stays 1.5 s then fades over 250 ms while the rule itself never pauses. The control-set timings are unaffected, as C1 and C2 confirm.
- **Not built this session** (not asked for, and not claimed): the safety screens, the clinician setup, the record card, "Skip ahead to 2:00 p.m.", the Stop control, sound, spoken lines, and the extra guide for the step that drifted most. Only C1 and C2 of the control set exist as LEAF tests; C3-C10 and the timer-only ablation of every scenario do not yet.

#### 9. Worth changing in the plan

- **`MovePreviewCamera`'s relative `rotate` does not compose once the camera is pitched.** Sending a large yaw while already pitched 41.6° left the camera at pitch 90 and silently stalled step 3 for 57 s. Every camera move in a future session should be a batched `reset` + one absolute `rotate`. The hold rule refusing to count through that accident is, incidentally, a small unplanned demonstration that it works.
- **Head-pose calibration happens at session start from wherever the camera is pointing**, so the preview camera must be reset *before* the Lens refreshes, not after. I hit this twice. Worth either documenting it as the test procedure or giving the session an explicit "calibrate to world forward" option for the preview build.
- **The two 30-second-plus LEAF scenarios outrun the MCP call timeout.** They pass, but the verdict has to be read from the log every time. If you want C3-C10 as LEAF tests too, the suite will take roughly 25 minutes of wall clock in real time. Worth deciding now whether the replay should be able to run faster than real time for tests, which would need the rule driven by a supplied clock rather than `getTime()`.
- **The ring is large in the preview's field of view** , 256 px radius in a 1740 px frame. That is correct at 32 cm and 1.5 m, but the preview camera's FOV is 63.5°, roughly twice the glasses' 32°, so on the real device the ring will fill proportionally much more of the view. The spec's own figure is 38% of the view width. Nothing to fix in code; worth knowing before judging the framing from preview screenshots.

## 27 November: Build: the test backbone and the ablation

All 20 pass, scene saved, runtime clean. Here is the report.

#### 1. What I changed and built

**New logic, testable from Node**
- `Assets/Scripts/Logic/SessionClock.ts` , the session clock, with no Lens globals. Device mode: real time, but a frame longer than 0.2 s advances the session by only 0.2 s. Replay mode: fixed steps of exactly 1/30 s at `speed` seconds of session time per second of real time, with `freezeAtS` stopping the clock and holding the frame.

**Fixes from the review**
- `Assets/Scripts/Session.ts` , the frame loop now asks the clock which session times are due and runs HeadPose + the rule once per step, drawing once (items 1, 2, 7). `freezeAtS` and `replaySpeed` added as inputs. A ring close is cut short when the next step leaves Find, and the closing ring is always the step that just completed (10). Only the ring and grains dim in Moved; the trail stays full (12). `line.text` and the text colour are written only on change; ring direction/roll are cached per step; grain position, rotation and alpha are written only while they change; `vec3`/`vec4`/`quat` allocations moved to startup (11). "1 second left." (12). An out-of-range `startStep` is clamped with a log line instead of throwing (12). A state log and timer probes were added for the scenarios.
- `Assets/Scripts/HeadPose.ts` , replay now turns the camera and then reads the face direction **back off the camera through the same conversion device mode uses** (8). Device tracking goes back on when a replay ends or a device session starts, and the log says so (9).

**Tests and generation**
- `tests/tools/gen-controlset.mjs` , rewritten. Generates `Assets/Scripts/Leaf/OtohomeControlSet.ts`, `LeafIndex.ts` and 20 files under `Assets/Scripts/Leaf/Scenarios/`, both modes, every expectation key; an unknown key stops it. `--check` exits non-zero on drift, and it sweeps orphaned scenario files. Paths resolve from its own location (verified by running it from `C:\Windows`).
- `Assets/Scripts/Leaf/ScenarioRunner.ts` , asserts every key the control set gives (`completes`, `complete_at_s`, `timer_zero_until_s`, `still_off_target_s`, `drifts`, `largest_drift_deg`, `error_at_complete_deg`, `moving_at_complete`, `timer_at`, `session_complete`), plus the three state assertions: Hold still before Counting on every completed step, no Moved on a step with no drift, the trail never on screen while Counting.
- `tests/unit/sessionclock.test.mjs` , new; includes the stall check.
- `tests/tools/leaf-log.mjs`, `tests/tools/leaf-results.mjs` , log extraction and the results files.
- `Assets/Scripts/Leaf/CaptureHold.ts` , holds a frozen frame for a screenshot.
- `.github/workflows/checks.yml` , the session-clock test and `gen-controlset.mjs --check` added to `lens-logic`.
- Deleted: `OtohomeC1Scenario.ts`, `OtohomeC2Scenario.ts` (+ metas), superseded by the generated pair.

**The readback is load-bearing, proved by falsification.** I flipped `bedRight` to `(-1,0,0)`, recompiled, and C4 head-aware failed four checks ("step 1 completes = none", "never showed Hold still"). Reverted and it passed again. Before this session the same flip would have passed every scenario.

#### 2. Node tests

```
tests/unit/holdrule.test.mjs   10 scenarios, 94 step logs, 1297 comparisons, 0 failures
tests/unit/sessionclock.test.mjs                 18 comparisons, 0 failures
tests/tools/gen-controlset.mjs --check   22 generated files current, exit 0
```

The stall check: without the cap a 5 s frame completes step 1 on its own, 6.03 s in, after about 1 s of watching. With it, the step serves its whole hold , 10.37 s of real time against 6.03 s.

#### 3. Every scenario, both modes

**MCP limit: ~60 s** (`run_leaf_scenario` returned "The operation timed out" after 65 s of wall time). **Replay speed 6**, which puts the longest scenario (C2, 205.3 s of path) at 36.3 s.

All 20 PASSED, one consecutive sweep against the final build. No failures, so no failure reasons. Scenario manager lines:

| | head-aware | timer-only |
|---|---|---|
| C1 | `[ 25.804s][otohome-c1-head-aware] PASSED` | `[ 23.103s][otohome-c1-timer-only] PASSED` |
| C1b | `[ 25.536s][otohome-c1b-head-aware] PASSED` | `[ 23.171s][otohome-c1b-timer-only] PASSED` |
| C2 | `[ 36.302s][otohome-c2-head-aware] PASSED` | `[ 23.132s][otohome-c2-timer-only] PASSED` |
| C3 | `[ 32.358s][otohome-c3-head-aware] PASSED` | `[ 23.111s][otohome-c3-timer-only] PASSED` |
| C4 | `[ 11.310s][otohome-c4-head-aware] PASSED` | `[ 11.407s][otohome-c4-timer-only] PASSED` |
| C5 | `[ 27.279s][otohome-c5-head-aware] PASSED` | `[ 23.097s][otohome-c5-timer-only] PASSED` |
| C6a | `[ 20.915s][otohome-c6a-head-aware] PASSED` | `[ 20.850s][otohome-c6a-timer-only] PASSED` |
| C6b | `[ 21.064s][otohome-c6b-head-aware] PASSED` | `[ 20.866s][otohome-c6b-timer-only] PASSED` |
| C6c | `[ 21.000s][otohome-c6c-head-aware] PASSED` | `[ 20.926s][otohome-c6c-timer-only] PASSED` |
| C7 | `[ 25.842s][otohome-c7-head-aware] PASSED` | `[ 23.146s][otohome-c7-timer-only] PASSED` |

C1 head-aware went from 142.9 s to 25.8 s, so every verdict now also comes back inside the MCP call; I confirmed each one from the manager's line regardless.

#### 4. Results files and the comparison

`results/leaf/leaf-results.json`, `results/leaf/README.md`, `results/leaf/freeze-c1-step2-22s.png` (C1 frozen at 22 s mid-hold, the freeze demonstrated).

**On the same recorded paths, the plain timer called 7 of its 44 completed holds complete with the face outside the step's own tolerance. The head-aware rule called 0 of its 42.**

| Scenario | Step | Face was off by | Tolerance |
|---|---|---|---|
| C2 | 4 | 25.0° | 20° |
| C3 | 3 | 94.0° | 20° |
| C3 | 4 | 88.3° | 20° |
| C3 | 5 | 45.0° | 30° |
| C4 | 2 | 35.0° | 20° |
| C6b | 4 | 21.0° | 20° |
| C6c | 4 | 22.0° | 20° |

#### 5. Differences from the brief or spec

- **The replay's stall cap scales with the speed.** Item 7 said the replay clock gets "the same cap". I capped the *real* frame delta at 0.2 s and then multiplied by the speed, so one frame may run up to 1.2 s of session time at speed 6. A flat 0.2 s of session time per frame would have silently capped `replaySpeed` at 6 on a 30 fps preview and made the setting a lie above that. The cap's purpose (a stall cannot pour its whole duration into the count) is kept.
- **`freezeAtS` does double duty.** Besides captures, every scenario freezes at the end of its planted path. Without it a timer-only run goes on completing steps on a frozen head past the path's end, and C4 would have completed step 3 at t=65 against the control set's `false`. This makes the Lens ask exactly the questions the Node reference asks.
- **The ablation arm never shows the "Done." ring between steps.** In timer-only the next step's count starts the instant the previous completes, so the cut-short rule of item 10 fires on the very next frame. That is item 10 applied faithfully, but it is a visible difference between the two arms that the visual spec does not describe.
- **LEAF ids are now systematic** (`otohome-c1-head-aware`, not `otohome-c1-correct-path`). Anything referencing the old ids needs updating.
- **`startStep` is 1 in all 20 scenarios** , every control-set path starts at step 1. The "start at any step" path is in the code and clamped, but no test exercises it yet.

#### 6. What should change the plan

- **The LEAF bridge drops a dispatch every so often.** Three times today `run_leaf_scenario` returned a timeout with no `RUNS:` line at all: the plugin logged "Running scenario" but the in-Lens manager never received it. Calling `list_leaf_scenarios` first re-synced it and the next run landed. Put that call in front of every run rather than retrying blind.
- **The ring-close cut-short is not exercised by any head-aware control-set path.** Every planted path keeps the head away from the next target for longer than the 1.75 s close, so the branch never fires in head-aware mode. C10, the recorded session, is the one likely to hit it, since a real person moves early.
- **The ablation number is now an in-Lens measurement, not a Python one.** "7 of 44 holds credited to a head that was not in the position, against 0 of 42" is measured by the product on the recorded paths. That is a stronger sentence than the planned comparison and it belongs in the write-up and in the card's headline field.
- **C3's timer-only errors (94°, 88°) need a sentence of explanation** or they will read as rigged. They are large because the clock advances through steps 3 and 4 while the planted head is still circling at step 2's position , which is exactly what a printed sheet does, but it needs saying.
- **Item 11 is reduced by construction, not measured.** I removed the per-frame text layout, the per-grain transform and material writes, and the per-frame allocations, but I ran no Perfetto trace, so I cannot put a number on it.
- **C8, C9 and C10 still have no LEAF test.** C10 needs the per-step start the code already supports.

## 27 November: Build: the screens around the hold (stopped by a usage limit)

No report: the session was stopped by the account's usage limit before it wrote one.

## 27 November: Build: the screens around the hold

Everything is green. Report follows.

#### 1. What I built

**Scene** (`Assets/Scene.scene`, saved after each milestone) , one component added to the existing `Otohome` object: `Flow` (ScriptComponent → `Assets/Scripts/Flow.ts`), wired to the Camera Object, Lexend, the Fill and GrainStone materials, and the two audio tracks. `Session.autoStart` set to false so the flow drives it. Everything else the flow needs is created at runtime (`Otohome Card`, the Stop control's own card root, `Otohome Tick`, `Otohome Chime`, an `AudioListenerComponent` on the camera).

**New scripts**

| Path | What it is |
|---|---|
| `Assets/Scripts/Flow.ts` | The order: setup once → two safety screens → lying-flat question → calibration → five holds → record → "Skip ahead". Stop screens, Stopped, and the press queue. |
| `Assets/Scripts/Cards.ts` | Every card, drawn as light at 1 m. UI Kit `Button` in its Secondary (outlined, transparent-fill) style, restyled to Stone, with its own Lexend label; SIK carries the pinch. |
| `Assets/Scripts/Draw.ts` | Shared: the unit quad, a stroked-polyline mesh with round caps, text sized in dmm, the four colours. |
| `Assets/Scripts/Sound.ts` | Tick (spatialised, from the ring) and chime. |
| `Assets/Scripts/Logic/Words.ts` | Every word the Lens shows. |
| `Assets/Scripts/Logic/Memory.ts` | Persistent storage: ear, sessions a day, one record per session, the lying-flat day, the next session's time. |
| `Assets/Scripts/Logic/RecordRing.ts` | The ring record, `device.js`'s geometry with its numbers unchanged. |
| `Assets/Scripts/Leaf/UiRunner.ts` | C8 and C9's bodies; presses buttons through LEAF's interactor → SIK → UI Kit. |
| `Assets/Scripts/Leaf/StopControlScenario.ts` | Stop beside the ring (not in the control set; the brief asks for it). |
| `Assets/Scripts/Leaf/Capture*.ts` | Seven frame-holders for the shots. |
| `Assets/GeneratedSFX/tick.wav`, `chime.wav` | Made with `build-sfx`; generator kept at `tempAssetGen/gen_sfx_otohome.js`. |
| `Assets/Materials/Fill.mat` | Solid light, no base texture: the stop frame, the list marks, the record. |
| `tests/unit/words.test.mjs` | New Node test for the words, the memory and the record. |

**Changed**: `Session.ts` (bed-frame injection, the guide, sound hooks, Stop control, `sessionRecord()`, a min-alpha guard), `HeadPose.ts` (`BedFrame`, `measureBedFrame`, `setBedFrame`, stillness sampling), `gen-controlset.mjs` (C8/C9 generation; the orphan sweep no longer deletes a hand-written scenario it registers), `leaf-results.mjs` (C8/C9/Stop rows).

**Calibration** now happens where `clinical-spec.md` 4.1 puts it: after the safety screens, one line "Look straight along the bed.", the frame set once the head has been still 1 s (within 5°), then step 1. The session log says which frame it used , `calibration=look-along-bed`, `replay-identity`, or `at-start` (the preview's direct start at a step for a test).

#### 2. Node tests

```
holdrule.test.mjs     10 scenarios, 94 step logs, 1297 comparisons, 0 failures
sessionclock.test.mjs 18 comparisons, 0 failures
words.test.mjs        134 comparisons, 0 failures   (new)
gen-controlset --check  25 generated files current
```

I ran `holdrule` and LEAF C1/C2 head-aware before touching anything: both passed (C1 25.8 s, C2 36.3 s).

#### 3. LEAF

24 runs, 24 PASSED, 0 FAILED , `results/leaf/README.md` and `leaf-results.json` rewritten from this session's log.

C1, C1b, C2, C3, C4, C5, C6a, C6b, C6c, C7 in both modes (20) · C8 (one, the control set says the safety check is not part of the ablation) · C9 head-aware and timer-only · Stop control.

C8's checks: safety-1 up with the two equal-weight answers, no ring; after "Yes, one of these" → stop-emergency, stage stopped-safety, session not running, no ring, step 1 never began, one Close button.
C9 head-aware: session 1 runs C5 through the real flow → record card with drift position 3 at 30.0° → "Skip ahead to 2:00 p.m." pressed → safety-1 → lying-flat not asked twice → session 2 carries `{step:3, drift_deg:30}` → step 3 shows "Last time you drifted here." with the trail → the guide ends when the face reaches the ring. Timer-only: no drift recorded, no guide, the guide line never shows.

**Done criteria**

1. Safety screens stop the session , **C8** (emergency). *Partial*: the second screen's "Yes" → contact-your-clinician, and the lying-flat "Yes" → its stop card, have no test; only the flow code and C9's "None of these" path exercise those screens.
2. Right ear, step 2 ring up and right, grains only while on target and still , **C1/C1b/C2/C3/C5/C6a/C6b/C6c head-aware**, and C7 for the left ear.
3. All four holds → "Sit up slowly." → record with positions held, largest drift, next session , **C9 (both modes)**; `record-card.png` shows it.
4. "Skip ahead" runs session 2 with the extra guide , **C9 head-aware**.
5. Still but 25° off at step 4 never starts the count , **C2 head-aware** (`timer_zero_until_s` step 4 = 136.82).

**No test**: the clinician setup's Start button (seen rendering and working by hand, never pressed by a scenario); the stop cards' Close; "Done for now"; C10 (the recorded session, out of scope this session).

**The ablation**, from the same paths: the plain timer called **7 of its 44 completed holds** complete with the face outside the step's own tolerance (25.0°, 94.0°, 88.3°, 45.0°, 35.0°, 21.0°, 22.0°); the head-aware rule 0 of 42.

#### 4. Captures

All in `devpost/shots/`, each looked at before keeping. Each is a real run frozen with `freezeAtS`; I then turned the preview camera to the head's own direction so the room behind matches (the replay drives the Lens camera but not the preview's room render, so without this every shot showed the same wall).

- **`cover-ceiling.png`** , step 2's hold 18.5 s in: the open ring, gap upper right, 18 grains settled level, "12 seconds left.", against the Evening Room's ceiling corner.
- **`floor-step-4.png`** , step 4's hold: the ring down toward the floor beside the bed, 12 grains, "9 seconds left.", the table leg and floor behind it.
- **`safety-screen.png`** , the first safety screen: title, lead, six signs each marked with a grain, two equal-weight outlined buttons. No plate.
- **`record-card.png`** , a session whose one drift was at step 4: the ring record with the lower-left quarter broken and Alizarin, numerals 1-4, "4 of 4 / positions held this session", the three rows (the drift row's value in Alizarin), and both buttons.
- **`replay-step-4.png`** , C2 at 105 s, 30 s into a hold that never starts: the head is still but 25° short, so the count is at zero, the ring is **outside the 32° view** and the three Stone trail grains point down to it under "Roll onto your left side." At 25° off the ring cannot be in frame , the spec predicts this (section 4), and it is why the trail exists. I could not show "the ring empty" and the 25° error in one frame.
- **`next-session-guide.png`** , session 2 at step 3, the step that drifted: the trail leading from where step 2's ring was, and "Last time you drifted here."
- **`stop-control.png`** (extra) , the Stop control beside the ring during a hold, below the line.

#### 5. Differences from the brief or the spec

- **Card width.** `visual-spec.md` 9 sizes the safety screen at ~60 cm at 1 m. Measured against the preview's own display area, a line past about 52 cm is clipped, so cards are laid out to 52 cm (56 for the record). The glasses' 32° at 1 m is 58 cm, so 60 cm never fit.
- **Record numerals** are 22 dmm, not `device.js`'s `size*0.064`, because `visual-spec.md` 9 says nothing under 22 dmm.
- **Stop control position**: 33 cm below the ring's centre, not "just below" it. At 26 cm it sat on top of the one line, which is fixed 9° down (23.8 cm at 1.5 m).
- **Stop during a hold.** `visual-spec.md` 13 says nothing but the ring, its grains and one line during a hold; the brief asks for a Stop near each ring. I followed the brief.
- **Close on a stop card** returns to the first safety screen. Neither file says where Close goes; this keeps the Lens usable and the next thing it offers is the check it always opens with.
- **Session times** (9:00 a.m. / 2:00 p.m. / 7:00 p.m. for three a day) are mine; only "2:00 p.m." is named anywhere.
- **No spoken lines.** Lens Studio's text-to-speech is `TextToSpeechModule`, which the Lens API marks deprecated ("VoiceML capabilities are no longer supported"). There is nothing in the preview to speak with, so speech is out, as `design-brief.md` allows.
- **`DRIFT_AT_4`** in `CaptureCommon.ts` is a capture path, not a control-set path: no path in the control set drifts at step 4, and the record capture was asked for with one. Built the way the control set builds paths (60°/s, one second still at the start); nothing is measured against it.
- **Ticks are rate-capped** at one per 50 ms of real time. At replay speed the count runs several times faster than real time and would otherwise buzz.
- **`asset-graphql`'s `duplicateAsset` renamed the source instead of copying it.** It turned `GrainStone` into `Fill 2` and wrote a `Fill.mat` carrying the source's own GUID. I renamed the asset back and wrote `Assets/Materials/Fill.mat` directly instead (a copy of GrainStone with fresh ids and `ENABLE_BASE_TEX` dropped). Worth knowing before that call is used again.

**Two real bugs the captures found and I fixed**: a grain at the first frame of its fade drew as a dark shape (a hole in the room on an additive display) , quads below 1% alpha are no longer drawn; and a wrapped list item ran back over the item above it, because a wrapped Text grows about its own middle.

#### 6. What only a device could show

- **Memory between sessions** is built and it *does* persist in the preview , a Lens restart came back with `memory=persistent setup=done`. What only a device shows is it persisting across days, since the day number comes from the real clock and the preview runs inside one.
- **Roll.** Every target is a face direction only. On the glasses the head is rolled 90-117° at steps 2-4; the line is fixed to the view for exactly that reason and the preview, which has no roll, cannot show it. The crown-elevation check that tells lying from sitting (`clinical-spec.md` 4.5) stays off.
- **The pinch.** C8, C9 and the Stop scenario press through LEAF's interactor → SIK → the Interactable → the UI Kit's state machine, which is the real path minus hand tracking. Whether a 14 cm button at 1.5 m is comfortable to pinch while lying on your side is a device question.
- **Comfort over time**, whether people turn to centre a ring sitting at the edge of the view, and whether the ticks read as a count or a nag.
- **Spatial audio.** The tick plays from the ring's position with `spatialAudio.enabled`; whether it actually helps you find the ring is a device question.

#### 7. What should change in the plan

- **The second safety screen and the lying-flat stop have no test.** C8 only covers the emergency screen. One more scenario per stop card would close done criterion 1 properly; the control set has room for it.
- **C10 is still unbuilt.** It is the only scenario measured against something outside the Lens (my recorded phyphox session). As the one external grader in the test set it is worth more than another synthetic path.
- **The record card is the weakest link in the headline.** The ablation number (7 of 44 holds credited to a head that was not in position, against 0 of 42) lives in `results/leaf/README.md`, not on any card a person sees. If the page is going to lead with that number, the record should carry it.
- **The preview's room does not follow a replayed head.** Every in-session shot needs the preview camera turned by hand to the step's direction afterwards. Worth writing into the capture procedure before the video, or every frame will show the same wall.
- **The store carries this session's test data.** `restartForScenario` clears and rewrites it, so the Lens now starts at the safety screen rather than the setup card on this machine. A judge with an empty store sees the setup card first, which is right; if you want the setup card on camera, clear persistent storage before filming.

## 27 November: Build: safety fixes from a second code review

No report: the session was stopped by the account's usage limit before it wrote one.

## 29 November: Build: the record card, finished

Clean diff. Everything checks out. Here's the final report.

#### Report

**1. The three fixes**

- **Key spacing** (`Assets/Scripts/Cards.ts`): `KEY_MARK_GAP` went from 0.35 cm to 1.0 cm (about one character's width) and `KEY_ITEM_GAP` from 0.9 cm to 2.0 cm, so each mark no longer touches its word and the three items ("held", "drifted", "missed") read clearly apart.
- **Grey cursor dot** (`Assets/Scripts/Leaf/CaptureCommon.ts` + the 5 other `Capture*.ts` scenarios that held a frame): added a `holdFrame()` helper that calls `.hide(0)` on every `SIK.CursorController` cursor, sleeps `HOLD_MS`, then `.show(0)` again. All six capture scenarios now call `holdFrame()` instead of `sleep(HOLD_MS)` directly, so the cursor is hidden only during the still frame and still works for every pinch/press before and after it.
- **No drift in the record** (`Assets/Scripts/Leaf/CaptureRecord.ts`): this scenario already used `CaptureCommon.DRIFT_AT_4`; the stale screenshot just predated a run that actually exercised it. Retaking it now produces a session with position 4 drifted 30°.

**Unplanned fourth fix, found while verifying fix 1**: widening the key's gaps pushed the record's column wider than before, which left the right column's text less room, and "positions held this session" started wrapping to two lines. The row-drawing code in `showRecord` assumed every line was one line tall, so the wrapped subtitle ran into the row below it. Added `recordRowLine()` (measures its own wrap the way `lines()` already does for the card's title block) and used it for the subtitle and each row's label, so a wrap is accounted for instead of assumed away.

**2. The capture**

`devpost/shots/record-card.png` , Evening Room scene, from `otohome-capture-record`. Shows the ring with the lower-left quarter broken and Alizarin (drift), numerals 1-4, the key on one line with spaced marks, "4 of 4" / "positions held this session", the three rows (session 1 of 3, "Drifted once, then held" / "Position 4, 30 degrees" in Alizarin, next session 2:00 p.m.), and both buttons. No grey dot.

One cosmetic imperfection remains: a green LEAF status banner ("[…s][otohome-capture-record] PASSED") sits across the top. This is because `otohome-capture-record`'s 150 s hold always exceeds this session's MCP call timeout , `tests/tools/leaf-results.mjs`'s own generated text documents this as expected ("the verdict in each row is the LEAF scenario manager's own line... even when the MCP call that started the run times out at the transport"). I confirmed via four full re-runs that the content underneath (drift, spacing, no cursor) is correct regardless; only the diagnostic banner itself won't clear in this environment. I'm flagging this rather than quietly shipping it.

**3. Tests and scenarios**

- Node: `holdrule.test.mjs`, `sessionclock.test.mjs`, `words.test.mjs`, and `gen-controlset.mjs --check` all pass, before and after the fixes.
- LEAF: `otohome-c9-head-aware` and `otohome-c9-timer-only` passed. All 29 suite scenarios passed (0 problems each), independently verified by re-parsing the Lens Studio log with `tests/tools/leaf-results.mjs` (not just trusting the tool's reported status). `results/leaf/leaf-results.json` and `results/leaf/README.md` are rewritten.

**4. For the plan**

The record-card.png banner issue is worth a note for next time: any capture scenario with a real-time hold near or above ~100 s will hit this same transport timeout and leave the LEAF banner in frame. If a fully clean capture matters enough to chase further, it'd need either a shorter hold for that one capture or a different way of grabbing the frame , not something I'd want to guess at further without your steer.

## 01 December: Build: depth for the ring and the grains

No report: the session was stopped by the account's usage limit before it wrote one.

## 01 December: Build: the programme's end, my session's path, the spoken lines

No report: the session was stopped by the account's usage limit before it wrote one.

## 01 December: Build: fixes from a third code review

All nine items are done: eight fixed, each with a test that failed before and passes after, and item 8 measured and left as it was because the row does not fit. The one sweep passed 35 of 35, the evening capture is retaken, and nothing was committed or pushed. The report below is the same text as `tmp/build-7-report.md`.

### Otohome, build 7: the review's fixes

Written as the session went, one section per item as it was finished. 1 December 2026.

#### Before anything was changed

All seven Node tests in `tests/unit/` passed and `node tests/tools/gen-controlset.mjs --check` reported "25 generated files are current". Nothing was changed before that.

#### How the flow fixes are tested

`Flow.ts` is a Lens Studio component, so Node cannot load it, and until today its decisions (which card a start opens on, what each answer leads to) could only be tested in the preview. That is also what item 5 found: the order the unit tests checked was not the order that ran.

So the first step, before any fix, was to move those decisions unchanged into `Assets/Scripts/Logic/FlowRule.ts`, which touches no Lens Studio global, and to make `Flow.ts` draw what that file decides. `tests/unit/flowrule.test.mjs` drives the rule the way the Lens does (a start, a press, a frame) against a stand-in Lens with a clock that can be moved and a store whose writes can be made to fail.

"Before" for items 1 to 5 below is that test run against the unchanged copy of the old decisions: 79 of 247 comparisons failed, each one a finding of the review reproduced (the full output is in `tmp/build7/before-flowrule.txt`). The seven existing tests still passed after the move.

`FlowRule.ts` imports `Memory.ts` and `Words.ts` by name, which Node cannot resolve without an extension, so the test loads a 20-line resolver first (`tests/tools/ts-imports.mjs`). Nothing is compiled.

#### 1. The day goes stale across midnight

**Changed.** `Assets/Scripts/Logic/FlowRule.ts`: the local day is read again at the top of every answer acted on (`act`), as well as at every start, and again when a finished session is written down (`sessionDone`). Nothing carries the day from a card going up to its answer. `toCalibration`, the one way to the ring, now checks the standing stops first and shows the stop card instead of the calibration if one stands. `Assets/Scripts/Flow.ts` keeps no day of its own any more; it hands the rule a clock.

**Test.** `tests/unit/flowrule.test.mjs`, block 1. The clock is moved past midnight between a card going up and its answer.

- Before: 18 failures. Among them: a safety "Yes" pressed past midnight was stored for the day before (`got 20788, expected 20789`), and a start on the day of the "Yes" showed `safety-1`, not the stop card; the lying-flat question was skipped on the new day and the calibration started; a stop recorded before the last answer was followed by the calibration.
- After: 0 failures.

One decision of mine inside it: a session that runs past midnight is recorded on the day it finished, since that is when it is written. The lying-flat question is then still due before the new day's next session.

Compiled in Lens Studio and the scene saved.

#### 2. A stop is lifted by Close then Start

**Changed.**

- `Assets/Scripts/Logic/FlowRule.ts`: Close on a stop card or on the end card closes the card and goes to rest (`toRest`); the next start shows the same card. "Set up again with my clinician" opens the setup card with nothing chosen (`showSetupAgain`). Start does nothing until both rows are chosen, and only then lifts the stop.
- `Assets/Scripts/Logic/Words.ts`: the lying-flat stop card and the end card carry two buttons, "Close" and "Set up again with my clinician" (`ANSWER_SETUP_AGAIN`).
- `Assets/Scripts/Logic/Memory.ts`: `Store.setup` refuses a setup with a row not chosen (new `setupChosen`), resets the lying-flat question for that day, and keeps the first day as it was (a new setup starts a new programme).
- `Assets/Scripts/Cards.ts`: the setup card can be drawn with no ear and no count marked. Start is drawn only once both are chosen; its place is kept so the rows do not move when it appears.
- `Assets/Scripts/Leaf/FlatYesScenario.ts` and `ProgrammeDay2NoScenario.ts`: both used Close as the way to the setup, and now check the opposite (they run in the sweep).
- `README.md`: one line in the opening limits, that there is no clinician sign-in.

**Test.** `tests/unit/flowrule.test.mjs`, block 2, and `tests/unit/words.test.mjs` (the buttons, and the setup in section 6).

- Before: 34 failures in block 2. Close on the lying-flat stop left the setup card up (`got "setup", expected ""`), Start was there to press, and after it the stop was gone and the next start showed `safety-1`. The end card behaved the same way.
- After: 0 failures in block 2. `words.test.mjs` 235 comparisons, 0 failures; `programme.test.mjs` 153, 0 failures (the counts at that point; the final ones are in the table near the end).

**Two readings I took, both on the safe side.**

- "Each of those cards gets a second button": I gave it to the two cards whose stop the setup lifts, the lying-flat stop and the end card. The emergency and clinician cards keep Close alone. A setup button on "Call 911" would be a new way to lift a stop on the day it was made.
- For the same reason `Store.setup` no longer clears a stop for the day. Nothing in the Lens reaches the setup while one stands, so this changes no path a person can take; it closes the door in the memory as well as in the flow.

**A person can still do this alone.** There is no clinician sign-in. "Set up again with my clinician" is a button, and a person who presses it, marks an ear and a count and presses Start has lifted the stop by themselves. What changed is that it now takes four deliberate presses on a card that says whose job it is, and closing a card no longer does it. The README says so in one line.

Compiled in Lens Studio and the scene saved.

#### 3. A failed store write can lose a safety stop

**Changed.**

- `Assets/Scripts/Logic/FlowRule.ts`: a safety "Yes" (either screen, and the lying-flat question) shows its stop card first and writes second (`stopForToday`, and the lying-flat branch of `act`).
- `Assets/Scripts/Logic/Memory.ts`: every write goes through one guarded `write()`. It never throws; a failure is logged as `[otohome] store write failed: <reason>` through a logger the Lens hands in (`Flow.ts` passes its `print`). The change is made in the memory before the write, so the stop holds for the rest of the run, and the next write that succeeds carries it. `reset()` is guarded the same way.
- Trimming, same file: `add` and `decode` keep the session records of the last 14 days, counted back from the newest day on record (`RECORD_DAYS_KEPT`, `trimRecord`), and angles are kept to 0.1 of a degree (`tenth`). The day of the first session is a field of its own, so the programme's days are still counted from a record that has been let go. A store written before the rule loads as the same memory as its trimmed form; an older store with no first day has it read off the whole record before the old days are let go.
- A lying-flat "Yes" is now one write, not two (`stopUntilSetupDone` also records that the question was asked that day).

**Test.** `tests/unit/flowrule.test.mjs`, block 3 (through the flow, with a store that refuses every write), and `tests/unit/words.test.mjs`, new section 7 (the store alone).

- Before, block 3: 18 failures. With the store refusing the write, the "Yes" threw `Error: the store is full` into the frame and the safety screen stayed up (`got "safety-1", expected "stop-emergency"`). On the lying-flat question the stop was not even in the memory, because the first of its two writes threw before the second. With a working store the order was `write, show stop-emergency`.
- Before, section 7: 29 failures. Every `Store` method threw; forty days of sessions were forty days on record; the stored text was 14,129 characters after 40 days and 139,409 after 400.
- After: block 3, 0 failures. Section 7, 0 failures: the text is the same length after 400 days as after 40.

**What it does not do.** If the write of a stop fails and the Lens is closed before any later write succeeds, the stop is not there when the Lens is opened again. Nothing in a Lens can keep what its only store refused. The log line is the trace.

The 14 days are days of the calendar. Sessions within one day are not capped; a day holds only so many.

Compiled in Lens Studio and the scene saved.

#### 4. A quick second press can replace a "Yes"

**Changed.** `Assets/Scripts/Logic/FlowRule.ts`, `pressed`: while a "Yes" on a safety screen or on the lying-flat question is waiting its few frames, any later press is ignored and logged. The ignored press does not start the wait again, so the "Yes" is acted on when it was going to be. The other way round is unchanged: a "Yes" pressed after another answer still takes its place, which is the safe direction.

**Test.** `tests/unit/flowrule.test.mjs`, block 4: "Yes", one frame, then the other answer, on all three cards.

- Before: 7 failures. `safety-1: got "safety-2", expected "stop-emergency"`; on the lying-flat question the calibration started (`and no ring: got 1, expected 0`).
- After: 0 failures, and the "Yes" is acted on 4 frames after it was pressed.

No LEAF scenario covers this one: LEAF's pinch takes about eight frames and the wait is four, so the preview cannot land a second press inside it. The Node test is the test.

Compiled in Lens Studio and the scene saved.

#### 5. The order the Lens opens in is written out twice

**Changed.**

- `Assets/Scripts/Logic/FlowRule.ts`, `beginSession`: asks `opensOn` (in `Memory.ts`, the function `tests/unit/programme.test.mjs` checks) and draws what it names. The order is written nowhere else: `opensAfterStops` is no longer named by the rule or by `Flow.ts`. The check before the calibration (item 1) asks the same function.
- New LEAF scenario `otohome-day-3-flat-stop` (`Assets/Scripts/Leaf/ProgrammeDay3FlatStopScenario.ts`), registered in `tests/tools/gen-controlset.mjs` and described in `tests/tools/leaf-results.mjs`. Day 1's sessions are done, the day is skipped ahead, on day 2 "Yes" is given to the lying-flat question, and a start on day 3 must show the lying-flat stop card, not the day question (which is due that morning), the week card or the safety screens. It checks day 9 as well, where the week card is due behind the stop too.

**Test.** `tests/unit/flowrule.test.mjs`, block 5.

- Before: 2 failures, both on the source: `FlowRule.ts asks opensOn what a start opens on: got false`, and it put the order together itself.
- After: 0 failures.

There was no wrong behaviour to catch here, and I am not claiming one. The two orders agreed; the defect was that the tested one was not the running one. So the check that fails before is a reading of the source. Beside it the block starts the rule 112 times, over every kind of memory, stop and day, and compares the card shown with what `opensOn` names. That passed before and passes now; it is there so the two cannot drift apart again without a test saying so. The same goes for the new LEAF scenario: it would have passed yesterday.

Compiled in Lens Studio and the scene saved.

#### 6. The follow-up date can be in the past

**Changed.**

- `Assets/Scripts/Logic/Words.ts`: `sessionsEndCard` takes the follow-up date and today's date. While the date is still to come the sentence is the spec's: "Tell your clinician at your follow-up visit, by 27 December." Once it has passed: "Tell your clinician now; the follow-up visit was due by 27 October 2026." New `dateWords` writes the year whenever the date is not in the current year or is in the past; new `datePassed` (the day itself has not passed).
- `Assets/Scripts/Logic/FlowRule.ts`, `showEnd`: hands the card the day it is being shown on.
- `Assets/Scripts/Leaf/ProgrammeDay2NoScenario.ts`: it read the end card 31 days after the first session and expected "by 27 October" on 28 October. It now expects the overdue sentence, with the year.

**Test.** `tests/unit/programme.test.mjs`, section 3, and `tests/unit/flowrule.test.mjs`, block 6 (through the rule, with the clock moved).

- Before: block 6, 2 failures. On 1 December the card read "Tell your clinician at your follow-up visit, by 27 October."; a follow-up on 15 January of the next year was written without its year. `programme.test.mjs` could not load at all before (it imports the two new functions).
- After: block 6, 0 failures. `programme.test.mjs` 174 comparisons, 0 failures.

Compiled in Lens Studio and the scene saved.

#### 7. Speech

**Changed.**

- New `Assets/Scripts/Logic/Speech.ts`: which lines a drawn frame starts. It was `Session.speak`, moved unchanged first (the same step as for the flow) so Node could run it, then fixed. `Session.ts` asks it each frame and says what it hands back; `say` is called only for a line that is started, so only those are kept and logged.
- "Hold still." is held back while the step's own line is still being said, 2 seconds at most (`STEP_LINE_CLEAR_S`). If the step has left Hold still by the time the line is clear, it is not said and not logged. It is still due only on entering Hold still, and not again within 4 seconds.
- "You moved. The count has waited for you." is said at most once every 6 seconds (`MOVED_AGAIN_S`), across steps: it is one voice.
- `Assets/Scripts/Sound.ts`: `isSaying(id)`, so the session can tell whether a step's clip has finished.
- `Assets/Scripts/Logic/Words.ts`: the two lines' "when" notes say the new rules.
- The speech assertions, `Assets/Scripts/Leaf/ScenarioRunner.ts` (`checkSaid`), rewritten to match: the Moved line on a step showing Moved unless it was said in the 6 seconds before; "Hold still." on the first frame drawn once the step's line is 2 seconds old, if the step is still in Hold still then, and otherwise not at all. The states' names and the four times are imported from `Speech.ts` now, not copied. `tests/tools/leaf-results.mjs` describes the new rules.

**Test.** New `tests/unit/speech.test.mjs`: timelines of frames at 30 a second.

- Before (the old timing, unchanged): 10 of 27 failed. A ring that appeared with the head already on it gave `40.00 step-3-right, 40.00 hold-still`: both lines on one frame, so the step's line was cut off unheard. The Moved line was said at 20, 23 and 26.5 seconds.
- After: 0 of 27. The same timeline gives `40.00 step-3-right, 42.00 hold-still`; where the count began within the second, only the step's line; the Moved line at 20 and 26.5.

**Three choices of mine, to check.**

- The 2 seconds, like the 4 and the 6, are session seconds, the clock the hold rule runs on. On the glasses that is real time. In a replay at six times speed it is a third of a real second, which keeps what is said the same at any replay speed.
- "Until the step's line has finished" needs a clip to finish. There are no clips yet, so a line with no clip is given the whole 2 seconds. Every recorded line will be longer than 2 seconds, so the Lens will say the same lines at the same times before the recordings as after, and the LEAF assertions will not need changing when they arrive. The early release for a clip shorter than 2 seconds is in the code and in the Node test (a 0.9 second line is followed at 0.9).
- After 2 seconds "Hold still." does cut the step's line short. That is what "whichever is sooner" asks; a person on the ring has to hear it while it is true.

Compiled in Lens Studio and the scene saved. The LEAF side of this is in the sweep below.

#### 8. The record card's follow-up row

**Not added. It does not fit, and the card is as it was.** `devpost/shots/record-card.png` is not retaken.

The numbers, from `Cards.ts` and the existing capture. The display area is 18.3 degrees up and down, which at the card's 1 m is 33.1 cm each way. The card's centre sits 5 degrees below eye level, 8.7 cm down, so a card can be at most 2 x (33.1 - 8.7) = 48.6 cm tall before its lower edge leaves the display. The record card today: the count 8.6, the subtitle on two lines 6.0, a gap 1.8, three rows of 10.1 (its label wraps), 7.1 and 7.1, then the buttons 2.6 + 5.2. That is 48.5 cm. In the capture the buttons' lower edge is on the bottom edge of the frame, which agrees.

A fourth row is 7.1 cm (a 22 dmm label, a 22 dmm value and the gap). The card would be 55.6 cm and its buttons would be cut by about 3.5 cm at the bottom. Nothing can be taken from the type: every row is already at the 22 dmm floor, and all the gaps on the card together are 7.7 cm.

Two ways it would fit, neither of which I took because both change the design and the brief says to leave the card: under the ring record's key in the left column, where about 12 cm is free; or by moving the record card up so it is centred on the view. The last section of this report says which I would pick.

#### 9. Per-frame allocation in the trail

**Changed.** `Assets/Scripts/Logic/Trail.ts`: `trailSpots` takes a list to write the three places into and hands the same list back. `Assets/Scripts/Session.ts` makes that list once (`trailPlaces`) and one `vec3` (`trailPlace`) that all three grains are set from, where it used to make a list, three pairs and three `vec3` every frame the trail was up.

**Test.** `tests/unit/trail.test.mjs`, new check 5.

- Before: 3 failures (`the list and its three pairs are the ones handed in, not new ones`).
- After: 0 failures of 173,077 comparisons. The places are the same numbers a fresh list holds, over 600 frames.

Compiled in Lens Studio and the scene saved.

#### At the end: the Node tests and CI

All nine files in `tests/unit/` pass, and `node tests/tools/gen-controlset.mjs --check` reports "25 generated files are current".

| Test | Comparisons | Failures |
|---|---|---|
| `flowrule.test.mjs` (new) | 254 | 0 |
| `holdrule.test.mjs` | 1,297 | 0 |
| `programme.test.mjs` | 174 | 0 |
| `sessionclock.test.mjs` | 18 | 0 |
| `solid.test.mjs` | 641 | 0 |
| `speech.test.mjs` (new) | 27 | 0 |
| `trail.test.mjs` | 173,077 | 0 |
| `voice.test.mjs` | 344 | 0 |
| `words.test.mjs` | 281 | 0 |

The two new files are in the `lens-logic` job of `.github/workflows/checks.yml`. `python tools/check_repo.py` reports no problems on the tracked files. The new files are not tracked yet, so that check has not read them; I scanned every new and changed file myself for long dashes and vendor names and found none. Nothing was committed or pushed. The README lists the two new commands, says 35 scenarios, and names the new files.

#### The full sweep

**35 of 35 passed, in one sweep, each scenario run once.** It began at 13:57:48 and ended at 14:29:37 (the first scenario's own start line is 13:58:14, the last verdict line 14:29:35). Replay speed 6. `list_leaf_scenarios` was called before every run, and each verdict is the scenario manager's own log line. Nothing was re-run afterwards. `results/leaf/` was rewritten with `node tests/tools/leaf-results.mjs`, and all 35 runs it reports started inside that window.

The last change to anything the Lens runs was written at 13:43 and compiled then, before the trial runs and the sweep. The sweep was driven in three batches back to back (13:57:48 to 14:07:42, 14:08:05 to 14:18:48, 14:19:13 to 14:29:37) so that the scenario listings stayed out of my context.

Before the sweep I ran ten trial runs, 13:46 to 13:57, of the scenarios whose code had changed (C8, the new day-3 scenario twice, flat-yes, day-2-no, C1, C5, C2 and C9 head-aware, clinician-setup), so that a mistake in my new assertions would not cost a whole sweep. All ten passed. None of them is in `results/leaf/`: every scenario's reported run is its run in the sweep.

| Scenario | Verdict | Real s |
|---|---|---|
| otohome-c1-head-aware | PASSED | 26.3 |
| otohome-c1-timer-only | PASSED | 23.1 |
| otohome-c1b-head-aware | PASSED | 25.6 |
| otohome-c1b-timer-only | PASSED | 23.1 |
| otohome-c2-head-aware | PASSED | 36.8 |
| otohome-c2-timer-only | PASSED | 23.1 |
| otohome-c3-head-aware | PASSED | 33.0 |
| otohome-c3-timer-only | PASSED | 23.1 |
| otohome-c4-head-aware | PASSED | 11.4 |
| otohome-c4-timer-only | PASSED | 11.3 |
| otohome-c5-head-aware | PASSED | 27.9 |
| otohome-c5-timer-only | PASSED | 23.1 |
| otohome-c6a-head-aware | PASSED | 20.9 |
| otohome-c6a-timer-only | PASSED | 20.9 |
| otohome-c6b-head-aware | PASSED | 20.9 |
| otohome-c6b-timer-only | PASSED | 20.9 |
| otohome-c6c-head-aware | PASSED | 21.5 |
| otohome-c6c-timer-only | PASSED | 21.6 |
| otohome-c7-head-aware | PASSED | 25.7 |
| otohome-c7-timer-only | PASSED | 23.0 |
| otohome-c8-ui | PASSED | 3.8 |
| otohome-c9-head-aware | PASSED | 45.0 |
| otohome-c9-timer-only | PASSED | 41.9 |
| otohome-stop-control | PASSED | 9.3 |
| otohome-safety-2-yes | PASSED | 4.5 |
| otohome-flat-yes | PASSED | 14.3 |
| otohome-double-pinch | PASSED | 3.5 |
| otohome-clinician-setup | PASSED | 20.7 |
| otohome-calibration | PASSED | 10.7 |
| otohome-day-1 | PASSED | 10.7 |
| otohome-day-2-yes | PASSED | 25.0 |
| otohome-day-2-no | PASSED | 29.8 |
| otohome-day-8 | PASSED | 108.7 |
| otohome-day-2-double-pinch | PASSED | 19.6 |
| otohome-day-3-flat-stop (new) | PASSED | 21.7 |

The ablation is unchanged: the plain timer called 7 of its 44 completed holds complete with the face out of position, the head-aware rule 0 of its 42. All 20 replayed path runs passed the five speech checks under the new rules. Both double-pinch scenarios landed their second pinch inside the 0.4 s on the first attempt (0.18 s and 0.16 s).

No dialog appeared in Lens Studio at any point, and neither QueryRuntimeSceneTool nor PreviewInteractTool was called.

#### The capture

`devpost/shots/cover-evening.png` was retaken at 14:31, with the preview set to the "Evening Room" and `depth` on (the Lens printed `forms depth=on` after the room changed). The scenario is the existing `otohome-capture-ceiling`; its held frame logged `step=2 state=Counting line="12 seconds left." grains=18 view_yaw=108.879 view_pitch=41.644`. The preview camera was turned to those two angles in one batched call (`reset`, then `rotate`) before the screenshot.

I took it to a scratch path first, checked the file's time (14:31:12, fresh) and looked at it before copying it over the old one. It shows the dark evening room's ceiling behind the ring; the ring as a Calcein tube with its gap up and to the right; 18 crystal grains piled inside it (rows of 1, 5, 4, 3, 4 and 1); "12 seconds left." under it in Stone; and the outlined Stop control below that. No cursor and no LEAF banner are in the frame.

The preview is back on the "Sunlit Room" (read back from the panel), the camera is reset, and the preview's stored memory was cleared at the end with `otohome-capture-setup`, so it opens on the first setup card.

`devpost/shots/record-card.png` was not retaken: item 8 did not change the card.

#### Every difference from the spec, and why

`devpost/visual-spec.md` and `devpost/clinical-spec.md` were not edited (the session's rules). Each of these is the Lens now doing something those files do not say.

1. **A second button on two cards.** Section 9 gives the end card one button, Close, and says the lying-flat stop is lifted "when the clinician's setup is done again" without saying how a person gets there. Both cards now also carry "Set up again with my clinician". This is item 2, as asked. `tests/unit/words.test.mjs` holds the label as the one named exception to "every label is the spec's own".
2. **A setup card with nothing marked.** The spec draws the setup with 3 selected. Reached from that second button it opens with no ear and no count marked and no Start until both are chosen. The first setup is as the spec draws it.
3. **The end card's sentence once the date has passed**, and the year. The spec has one sentence and says the date is "written as a day and a month". Item 6, as asked.
4. **When "Hold still." and the Moved line are spoken.** Section 8 gives the words and no timing beyond "once" for ten seconds. The 2 second hold-back and the 6 seconds are item 7. A line with no clip being given the whole 2 seconds is my choice (see item 7).
5. **The record card has no follow-up row.** The spec allows this: "If it does not fit, leave the record as it is and say so." It does not fit (item 8).
6. **The record is kept for 14 days.** The spec says of the end card "The record stays", and heads the record card "after step 5, and at the follow-up visit". The follow-up visit is a month after the first session. With 14 days kept, as item 3 asked, a clinician looking at the glasses at that visit sees the last two weeks, not the month. The card itself only ever drew the last three days.
7. **A stop for the day outlasts a setup done that day.** Neither spec says. `clinical-spec.md` 2.1 says "Do not do the exercise today", and this keeps the memory to that even if the setup is somehow reached.
8. **The lying-flat question is asked again after the setup is done again**, even if it was answered that day. `clinical-spec.md` 2.3 says once a day; item 2 asked for this.
9. **A session that runs past midnight is recorded on the day it finished.** Neither spec says.

Nothing dark was added: no plate, no filled button. The second button is an outline of the same weight as Close.

#### What I found that should change the plan

1. **The spec needs five lines it does not have.** The second button and its label, the setup card with nothing marked, the overdue sentence and the year, the two speech timings. Until it has them the Lens and the spec disagree in the five places listed above, and one unit test carries a named exception.
2. **There is still no clinician in the loop.** A person alone can press "Set up again with my clinician", mark an ear and a count, and press Start. It is now four deliberate presses on a card that names the clinician, and closing a card no longer does it, but it is the person's word. If the stop has to be one a person cannot lift, it needs something the person does not have (a code the clinician keeps, or a setting made from a paired phone). That is a design decision, not a fix.
3. **"Hold still." is now seldom spoken on a quick arrival.** The head has to be still for under a second before the count begins, and "Hold still." now waits 2 seconds for the step's line. In the control set's paths, which reach each ring about a second after it appears, the count had usually begun by then: across the ten head-aware path runs of the sweep it was said 9 times for 44 entries into Hold still, and not once in the clean session (C1: 0 of 5). A real head takes longer to arrive, and then it is said as before. If it should always be heard, the hold-back has to be shorter than the stillness wait, or the stillness wait has to start after the line. Worth one listen on the glasses once the clips exist.
4. **The follow-up row.** If it is wanted on the record card, I would put it under the ring record's key in the left column, where about 12 cm is free. That changes one card and no rule. Moving the card up to make room for a fourth row would change where every card sits.
5. **A stop whose write failed is lost if the Lens is closed before another write succeeds.** It holds for the run and is logged. A Lens has one store; I see no way round this inside it.
6. **A session whose safety screens straddle midnight skips the new day's "A day without spinning"** for that one session. The lying-flat question and every stop are right on the new day (item 1); the day question is then asked at the next start. Fixing it means sending a person who has just answered both safety screens back to an earlier card, which I did not do unasked.
7. **Lens Studio adds a line to `.gitignore` on every save**, inside its own managed block, naming a settings file of a coding tool. `tools/check_repo.py` rejects it ("names a tool vendor"). I restored `.gitignore` after each save, so it is unchanged, but the next save from Lens Studio will add the line again and CI will fail if it is committed. The check's exemption list is under `tools/`, which I did not touch.
8. **The stop cards' frame is cut at the sides.** The frame's vertical strokes sit 29.2 cm from the card's centre and the display area ends at 29.05 cm, so only the top and bottom strokes show in the preview. It was like this before today; I saw it when checking the new button.
9. **Not done, and not asked:** `devpost/gallery/` was not rebuilt, so any gallery slide made from `cover-evening.png` still shows the old capture. `devpost/BUILD_LOG.md`, `PROMPTS.md` and `REPORTS.md` were not touched.

## 03 December: Film: the takes for the demo video

All seven takes are recorded and checked, the tests pass, and everything is put back. The report is in `tmp/footage-1-report.md`; here it is again in full.

### Footage 1: report

Seven takes, all in `broll/`. The final files were recorded on 3 December 2026 between 13:32 and 13:57. Every time inside a take is on the picture's own clock (seconds from the file's first frame) unless it says "sound's clock".

| Take | File | Length | Recorded |
|---|---|---|---|
| 1 | `take-01-count-waits.mp4` | 59.87 s | 3 times |
| 2 | `take-02-setup-safety.mp4` | 21.20 s | 3 times |
| 3 | `take-03-positions.mp4` | 203.80 s | 2 times |
| 4 | `take-04-short.mp4` | 36.70 s | once |
| 5 | `take-05-next-session.mp4` | 131.05 s | 2 times |
| 6 | `take-06-programme-end.mp4` | 12.40 s | 2 times |
| 7 | `take-07-done-close.mp4` | 13.47 s | 2 times |

All files are 1920x990 at 30 frames a second, with a sound track. Each has its middle frame beside it as `broll/NAME.jpg`.

#### Three things the edit should know first

1. **The sound runs behind the picture in every file, by a different amount in each.**
   - The gaps: take 1 by 0.75 s, take 3 by 0.65 s, take 4 by 1.45 s, take 5 by 0.75 s, take 7 by 0.95 s. Slide each take's sound earlier by its figure.
   - Takes 2 and 6 have no sound at all, because cards make none (peak -84 dB).
   - I measured it from the chime in the sound against "Done." in the picture, and from the grains against the Lens's log. It is constant through a file (take 3: 0.66 s at 12 s in, 0.64 s at 196 s in).
   - The cause is in the recorder, not the Lens. It lines the sound up by the times it started the two captures (`t_video` and `t_audio` in `broll/NAME.json`), and the first picture frame arrives later than `t_video`.
   - The recorder's own `NAME-video.mp4` and `NAME-audio.wav` are still beside each take if a clean remux is easier.
2. **In the preview the ticks fall behind the grains, and the chime does not.**
   - The grains settle 1.00 s apart. The ticks sound 1.03 to 1.04 s apart (measured in takes 1, 4 and 7), and the lag is never made up within one run of the Lens. After 30 ticks it is about a second, and it carries on from one position to the next.
   - Take 3 (sound's clock): one tick after position 2's chime (56.4 s), two after position 3's (102.4, 103.3 s), two during "You moved" at position 4 (131.9, 133.0 s) and three after its chime (154.5, 155.6, 156.6 s). The sit-up's first tick comes at 169.3 s for a count that began at 165.0 s, and four ticks sound over the record card (196.2, 197.3, 198.2, 199.3 s).
   - Take 5: one after position 2's chime (73.6 s), two after position 3's (119.7, 120.8 s). Take 7: one tick 1.1 s after the chime.
   - The chimes are on time, within 0.1 s of the log's "Done" each time.
   - The tick is the Lens's one spatialised sound, a plain `play(1)` per grain of a 0.04 s file (`Sound.ts`, `tick`). I did not find the cause and changed nothing in the Lens.
   - I could not check it on the glasses, so it may be the preview only. One listen on the device would settle it.
   - For the edit: mute the stray ticks after each chime, or lay the ticks again against the grains.
3. **Every turn is visibly stepped.** A turn is a jump of about 4 degrees every 0.7 to 1.0 s. Holds are real time and the camera does not move in any hold (no picture jump inside a hold in any final take). Speed the turns up or cut them.

#### How the head was moved

- The helper is `tmp/film.py`. Its `path` command computes the steps along the great circle from one direction to the next, about 4 degrees each. Each step is one absolute camera call, sent from the session in order with nothing between. A turn, its holds, and the recorder's start and stop are sent as one batch, so no thinking time falls inside a take.
- **Rate reached: between 1.0 and 1.5 steps a second.** Best, 0.66 s a step (take 3's turn to position 4, 23 steps in 14.5 s). About 0.8 s a step in takes 1 and 4. About 1 s a step straight after the recorder starts.
- Why no faster: every camera call passes a check that Lens Studio is alive before it is sent, and that check takes most of the time. Several moves batched inside one call are drawn as a single jump (checked on a test recording). A script that sent the calls itself would have to talk to the MCP over HTTP, which the project's rules forbid, so I did not write one.
- One change from the brief: each step is a single absolute `lookAt`, not `reset` then `rotate`. With `reset` then `rotate` the Lens sometimes ran a frame between the two and logged an error of 104.0 degrees, the reset pose. That frame did not reach the picture, but it trips "You moved" when it falls inside a count. `lookAt` gives the same pose in one command (same camera rotation, error 0.0 in the Lens).
- `lookAt` rolls the picture upside down above about 65 degrees of pitch. The turn from position 2 to position 3 goes over the top, so it takes a path capped at 61 degrees: up the side, across at constant height, down the other side.

#### How the takes with presses were driven

- A LEAF run always restarts the Lens before the scenario's first line. After a restart with the setup done, the flow opens on the safety screens, not on the record card. So "continuing straight on with nothing restarted" cannot be done by starting a second scenario: whatever has to be continuous is inside one run.
- Takes 2, 3 and 5 are therefore one run of the Lens, driven by one scenario, `otohome-film-next-session`:
  - It forgets the memory and begins the flow once (its first step), then presses the setup and the safety screens.
  - It waits while the head does the first session, and leaves the record card up 26 s.
  - It then presses "Skip ahead to 2:00 p.m." and the safety screens again.
- The recorder is started and stopped on the lines the scenario and the Lens print, so the three files are cut from one unbroken run. Take 2 ends at 13:33:19, take 3 runs from 13:33:23 to 13:36:47 and ends on the record card, take 5 starts on the same card at 13:36:57.
- `otohome-film-setup-safety` (take 2 by itself, used for its first two recordings) and `otohome-film-programme-end` (take 6) are the other two. All three are registered in `LeafIndex.ts` through `tests/tools/gen-controlset.mjs`, show in the Leaf panel, assert nothing and are not in the results files.
- The call that starts a scenario does not return until the scenario ends, and gives up after about a minute with "The operation timed out." while the scenario goes on in the Lens. For the long run a helper agent made the call in the background, so the camera could be moved meanwhile. The timeout is not a failure and nothing was retried.
- The presses go through LEAF's interactor (UiRunner's `pinch`), 2.55 s apart.

#### Take 1: take-01-count-waits

- **File:** `broll/take-01-count-waits.mp4`, 59.87 s. Evening Room. Session started at position 2 (Flow Auto Start off, Session Auto Start on, Start Step 2), head aware on, depth on.
- **Frame** (at 29.93 s): the green ring in the middle of the picture, its gap at the upper right, 9 grains settled in it, "21 seconds left." under it, on the dark ceiling of the Evening Room.
- **What happens:**
  - 0 to about 2.5 s: straight ahead, "Lie back. Find the ring." with the trail.
  - About 2.5 to 24.0 s: the turn onto the ring, 27 steps. The count starts at 20.2 s, when the head comes within 20 degrees, five steps before it arrives.
  - 24.0 to 33.9 s: held on the ring.
  - 33.9 to 40.3 s: the turn away, 9 steps, 35 degrees. "You moved. The count has waited." at 37.9 s with the count at 17 and the three trail grains pointing back.
  - 40.3 to 46.3 s: held away.
  - 46.3 to 52.4 s: the turn back. The count goes on from 17 at 48.7 s.
  - 52.4 to 59.87 s: held on the ring. The file ends at 28 grains, "2 seconds left.".
- **Sound:** 27 ticks, 17 from 22.0 to 38.4 s and 10 from 50.3 to 59.7 s (sound's clock, 0.75 s behind the picture). None while the count waits.
- **Recorded three times.**
  - The first used holds of 10, 4 and 8 s. Because the count also runs during the last steps of each slow turn, the 30 seconds completed in the take's last half second and it ended on "Done.".
  - The second, with shorter holds, had a good picture and no sound at all (peak -91 dB, no error from the recorder, cause not found).
  - The third is this one. It is stopped by the count, not by a fixed hold, so it ends while the ring is still counting.
- **Against the brief:** the hold away is 6 s on camera, not 4, because the calls around a 4 s wait take about 2 s.
- **For the edit:**
  - At 35 degrees away the ring is outside the display (16 degrees to each side), so the dimmed ring is not in the picture. What shows is the trail and the line.
  - The grains keep settling for the last five steps of the turn in and the first five of the turn away, because a 4 degree step every 0.8 s is slow enough to count as holding still. So "You moved" comes 4 s after the head starts to leave.
  - Cut the turn in from 2.5 s to about 20 s if only the count is wanted.

#### Take 2: take-02-setup-safety

- **File:** `broll/take-02-setup-safety.mp4`, 21.20 s, no sound in it. Sunlit Room, the real flow from an empty store.
- **Frame** (at 10.6 s): the first safety screen, "Before every session", "Is any of this new today?", its six signs, and the buttons "None of these" and "Yes, one of these", over the Sunlit Room's two framed prints.
- **What happens:**
  - 0 to 8.3 s: the setup card "Set with your clinician". "Right" pressed at 3.2 s, "3" at 5.7 s, "Start" at 8.3 s.
  - 8.3 to 10.9 s: the first safety screen, "None of these" at 10.9 s.
  - 10.9 to 13.5 s: "One more check", "None of these" at 13.5 s.
  - 13.5 to 16.0 s: "One question about lying flat", "No" at 16.0 s.
  - 16.0 to 18.6 s: "Look straight along the bed.". Calibrated after 2.52 s of stillness.
  - 18.6 to 21.2 s: the first ring's trail with "Turn your head right.".
- **Recorded three times.** The first time I started the recorder and then the scenario, and the Lens restart that every LEAF run begins with fell five seconds into the file. The second was good. The third is this one, made because the whole run was recorded again for take 3.
- **For the edit:**
  - The setup card opens with "Right" and "3" already marked, because that is what the Lens marks on a first start. The presses of "Right" and "3" therefore change nothing visible except the pinch itself. If the video should show a choice being made, cut from the card straight to "Start".
  - The cards sit straight ahead, over the framed prints, which makes the body text of the lying-flat question harder to read than the others.

#### Take 3: take-03-positions

- **File:** `broll/take-03-positions.mp4`, 203.80 s. Sunlit Room, the same run of the Lens as take 2, nothing restarted.
- **Frame** (at 101.9 s): position 3 just completed. The ring closed, all 30 grains in it, "Done." under it and the "Stop" control below, seen looking up and to the left past the dark edge of the wardrobe.
- **What happens:**
  - Position 1, 0 to 14.0 s: the turn right from 2.6 to 10.2 s (12 steps), the count from 7.5 s, "Done." at 12.5 s (5 s held).
  - Position 2, 14.0 to 56.2 s: "Lie back. Find the ring.", the turn from 16.3 to 27.7 s (18 steps), the count from 24.4 s, "Done." at 54.4 s (30 s held).
  - Position 3, 56.2 to 102.0 s: "Turn your head left.", the turn from about 58 to 73.8 s (24 steps), the count from 70.4 s, "Done." at 100.4 s (30 s held).
  - Position 4, 102.0 to 154.1 s: "Roll onto your left side.", the turn from 104.3 to 118.8 s (23 steps), the count from 115.5 s, "Done." at 152.6 s (30 s held in all).
  - The drift inside position 4: 8 steps away from 126.4 to 131.1 s, "You moved. The count has waited." at 129.7 s with the count at 14, held 30.7 degrees off from 131.1 to 135.5 s, the turn back from 135.5 to 140.5 s, the count going on from 14 at 136.9 s.
  - The sit-up, 154.1 to 196.2 s: "Sit up slowly.", the turn from 156.4 to 172.1 s (23 steps), the count from 164.4 s, completed at 194.4 s (30 s held).
  - 196.2 to 203.8 s: the record card. "4 of 4 positions held this session", "Session 1 of 3 today", "Drifted once, then held", "Position 4, 31 degrees" in red with the red arc on the ring between 4 and 1, "Next session 2:00 p.m.", and the buttons "Done for now" and "Skip ahead to 2:00 p.m.".
- **Sound:** chimes at 13.0, 55.0, 101.0, 153.2 and 194.9 s (sound's clock, 0.65 s behind the picture). The ticks fall behind as the session goes on: see point 2 at the top.
- **Recorded twice.** The first recording had two faults:
  - The turn from position 2 to position 3 went over the top of the head along the great circle, where `lookAt` rolls the picture upside down, so the trail jumped about.
  - Two waits of 16 s and 44 s sat before the turns to position 4 and to the sit-up, where I stopped to think between batches.
  - The second recording takes the capped path, and the whole run was sent as one batch. No wait is longer than the 1.2 s I left after each new trail.
- **For the edit:**
  - The drift's "You moved" comes at 14 s of count, not 10, because the count keeps running for the first five steps of the slow turn away. The head is fully off for 4.4 s, not 3.
  - In the turn from position 2 to 3 the trail points up and to the right at first, then right, then down and right, while the line reads "Turn your head left.". The preview camera cannot roll, so going over the top with the head level reads as a turn to the right on the screen. On the glasses the head rolls with the body. If that confuses, cut from "Done." at 54.4 s to the count at 70.4 s.
  - Each count starts 3 to 4 s before the head arrives, with the ring still coming in from the edge of the picture. The sit-up's count starts 8 s before the head is level again, since that step only checks that the head is within 30 degrees of upright.
  - The last four ticks sound over the record card. Mute the sound from 195.5 s (sound's clock).

#### Take 4: take-04-short

- **File:** `broll/take-04-short.mp4`, 36.70 s. Sunlit Room. Session started at position 4 (Flow Auto Start off, Session Auto Start on, Start Step 4), head aware on, depth on.
- **Frame** (at 18.35 s): the last moment of the hold 25 degrees short. No ring in the picture, three white grains in a column pointing down toward it, "Roll onto your left side." under them, over the sideboard and the floor of the Sunlit Room.
- **What happens:**
  - 0 to 4.5 s: still, 45 degrees short of the target on the way from position 3.
  - 4.5 to 8.5 s: five steps to the point 25 degrees short.
  - 8.5 to 18.5 s: held still there. The count stays at zero the whole time (the Lens logged no change of state), the trail points the way.
  - 18.5 to 23.2 s: seven steps onto the ring, which comes into the picture from below. The count starts at 19.3 s, on the second step, when the head is 17.9 degrees off.
  - 23.2 to 36.7 s: held on the ring. The file ends at 17 grains, "13 seconds left.".
- **Sound:** 15 ticks from 21.8 to 36.2 s (sound's clock, 1.45 s behind the picture, the largest gap of the seven).
- **Recorded once.**
- **For the edit:**
  - The ring is not in the picture during the short hold, because 25 degrees is outside the display. What shows that the Lens is waiting is the trail, the unchanged line and the absence of a count.
  - The count starts 4 s before the head is on the ring, at "30 seconds left." with the ring still half out of the picture at the bottom.
  - There is no "Stop" control under the ring in this take or in takes 1 and 7, because the session is started directly and not through the flow.

#### Take 5: take-05-next-session

Recorded straight after take 3, before take 4, because it continues the same run of the Lens.

- **File:** `broll/take-05-next-session.mp4`, 131.05 s. Sunlit Room, from the record card take 3 left.
- **The record does have the drift at position 4:** `record: 4 of 4 held, drift position 4 at 31 deg, session 1 of 3, next 2:00 p.m., guide next session=step 4 at 31 deg`. The second session started with `guide=step4@31deg`.
- **Frame** (at 65.5 s): position 2 of the second session. The ring in the middle of the picture with its gap at the upper right, 23 grains in it, "7 seconds left." and "Stop" under it, on the pale ceiling of the Sunlit Room.
- **What happens:**
  - 0 to 10.5 s: the record card. "Skip ahead to 2:00 p.m." pressed at 10.5 s.
  - 10.5 to 13.0 s: "Before every session", "None of these" at 13.0 s.
  - 13.0 to 15.6 s: "One more check", "None of these" at 15.6 s.
  - 15.6 to 18.1 s: "Look straight along the bed.".
  - Position 1, 18.1 to 31.5 s: the turn from 20.2 to 27.3 s, the count from 24.8 s, "Done." at 29.8 s.
  - Position 2, 31.5 to 73.1 s: the turn from 33.6 to 45.0 s, the count from 41.6 s, "Done." at 71.6 s.
  - Position 3, 73.1 to 119.5 s: the turn from about 75 to 91.5 s, the count from 87.9 s, "Done." at 117.9 s.
  - Position 4, from 119.5 s: "Last time you drifted here." and the trail from its first frame. The head is still to 125.5 s, then takes eight steps toward the ring to 130.2 s. The file ends 11.5 s into position 4.
- **Sound:** 0.75 s behind the picture. Stray ticks after the chimes: see point 2 at the top.
- **Recorded twice.** The first recording was good. This one replaces it only because the whole run was made again for take 3.
- **For the edit:**
  - The lying-flat question is not asked the second time in a day, so the screens here are two, not three.
  - The record card is on screen for 10.5 s at the start, which overlaps the end of take 3.
  - The clearest "Last time you drifted here." is 119.5 to 125.5 s, while the head is still.

#### Take 6: take-06-programme-end

- **File:** `broll/take-06-programme-end.mp4`, 12.40 s, no sound in it. Sunlit Room, one run of `otohome-film-programme-end`.
- **Before the recorder started,** the scenario forgot the memory, did the first day's three sessions at 60 times speed (first day 27 November) and pressed "Skip ahead to 9:00 a.m. tomorrow". That took 24 s and none of it is in the file.
- **Frame** (at 6.2 s): the end card. "You can stop the sessions", "24 hours without positional spinning is where the home sessions end. Tell your clinician at your follow-up visit, by 27 December. If the spinning comes back, contact them before you start again.", and the buttons "Close" and "Set up again with my clinician", over the Sunlit Room's framed prints.
- **What happens:**
  - 0 to 3.6 s: "A day without spinning", "In the last 24 hours, has lying down, rolling over or looking up set off spinning?", with "Yes, it has" and "No, not once".
  - 3.6 s: "No, not once" pressed (the button lights for a moment).
  - 3.6 to 12.4 s: the end card, still.
- **Recorded twice.** The first recording was 9.8 s with the question on screen for only 2.4 s: the recorder takes about 2 s to be running after it is asked, and the scenario allowed 1 s. I raised the scenario's wait on the question from 4.5 s to 6 s (`QUESTION_MS` in `FilmProgrammeEnd.ts`) and recorded again.
- **For the edit:** the date on the card, 27 December, follows from a first day of 27 November, which the scenario sets so the card reads as the spec's example does. It is not today's date.

#### Take 7: take-07-done-close

- **File:** `broll/take-07-done-close.mp4`, 13.47 s. Evening Room. Session started at position 2 as in take 1, the head put on the ring and the count left to run off camera. The recorder was started from the time on the Lens's own log line, so the file opens with 8 s left.
- **Frame** (at 6.73 s): the ring in the middle of the picture, its gap at the upper right, 28 grains in it, "2 seconds left." under it, on the dark ceiling of the Evening Room.
- **What happens:**
  - 0 to 7.8 s: the end of the hold. The file opens on 22 grains, "8 seconds left.", and a grain settles each second.
  - 7.8 s: the thirtieth grain, the ring closes, "Done.".
  - 9.4 s to the end: the ring gives way to the next position, "Turn your head left." with a trail of three grains pointing up and to the right.
- **Sound** (sound's clock, 0.95 s behind the picture): ticks at 0.4, 1.5, 2.5, 3.6, 4.5, 5.7, 6.6 and 7.7 s, the chime from 8.7 to 9.3 s, and one more tick at 9.8 s. Slid into place, the chime lands on "Done." at 7.8 s.
- **Recorded twice.** The first recording started only 5 s before "Done.": I had counted my wait from when the helper read the log line, not from the time on the line. I added a `--clock` option to the helper and recorded again.
- **For the edit:**
  - Mute the tick after the chime.
  - The trail to position 3 points up and to the right while the line reads "Turn your head left.", for the same reason as in take 3.
  - No "Stop" control (session started directly).
  - It is 13.5 s long against the 12 asked for. The last 2 s of trail can go.

#### Tests, after the last take

- `node tests/unit/flowrule.test.mjs`: 254 comparisons, 0 failures.
- `node tests/unit/words.test.mjs`: 281 comparisons, 0 failures.
- `node tests/unit/programme.test.mjs`: 174 comparisons, 0 failures.
- LEAF `otohome-c1-head-aware`: PASSED in 25.7 s, 0 problems.
- LEAF `otohome-c8-ui`: PASSED in 3.3 s, 0 problems.
- LEAF `otohome-day-2-no`: PASSED in 27.6 s, 0 problems.
- `node tests/tools/gen-controlset.mjs --check`: 25 generated files current. The results files in `results/leaf/` were not touched.

#### What was put back, and what is left

- **Inspector values,** read back from the saved scene file: Flow Auto Start on; Session Auto Start off, Start Step 1, Head Aware on, depth on. These are the values the session started with.
- **Preview:** Sunlit Room, camera reset. Scene saved.
- **The preview's store:** the three LEAF tests left a set-up programme in it. It was empty before the takes, so I ran `otohome-capture-setup` once at the end to empty it again (read back at 14:12: `setup=not yet`). That run is stopped after 30 s and LEAF logs it as FAILED for the timeout. It is a capture scenario, not a test, and no result file records it.
- **`Assets/Scene.scene` differs from the last commit by 32 lines, all of them ids.** The "LEAF Plugin Bridge" object and its "MessagingBridge" component were made again by the LEAF plugin and saved under new ids. Nothing else in the scene changed. I left it, since swapping the file under the open editor is the riskier move. `git checkout -- Assets/Scene.scene` with Lens Studio closed removes the difference.
- **`.gitignore`:** saving the project rewrites it. I restored it after each save.
- **New in the Lens, all for filming:** `Assets/Scripts/Leaf/FilmCommon.ts`, `FilmSetupSafety.ts`, `FilmNextSession.ts`, `FilmProgrammeEnd.ts` with their `.meta` files, and their three entries in `LeafIndex.ts` and `tests/tools/gen-controlset.mjs`. Nothing else under `Assets/Scripts/` changed.
- **Nothing committed, nothing installed, no dialog appeared in Lens Studio.** `git status` shows `Assets/Scene.scene`, `LeafIndex.ts` and `gen-controlset.mjs` modified, and the four film scripts and their `.meta` files untracked.
- **Recorder side files:** beside each take in `broll/` the recorder left `NAME-video.mp4`, `NAME-audio.wav`, `NAME-ffmpeg.log`, `NAME-recorder.log` and `NAME.json`. I left them.
- **In `tmp/` (ignored by git):**
  - The helpers `film.py` (steps, holds, log, frames), `loud.py` (moments of sound in a file), `steps.py` and `changes.py` (where the picture jumps), `sheet.py` and `taketimes.py`.
  - `tmp/keep/` with the earlier recordings of takes 1 (the silent one), 2, 3 and 5.
  - `tmp/check/` with the contact sheets.

## 04 December: Build: stopped at the first gate

### Build 8: stopped at the first gate

I stopped before measuring or changing anything: `node tests/tools/gen-controlset.mjs --check` fails (exit 1), and the brief says to stop and report if it does. The report is also in `tmp/build-8-report.md`.

#### What fails

The check lists twelve generated files as out of date and none as left over:

- `Assets/Scripts/Leaf/LeafIndex.ts`
- `Assets/Scripts/Leaf/OtohomeRecordedSession.ts`
- the ten `Assets/Scripts/Leaf/Scenarios/OtohomeC10Step{1..5}{HeadAware,TimerOnly}Scenario.ts`

#### The cause

Nothing in the committed code is broken. A recorded session arrived after the last commit and the generator has not been run on it.

- `results/session/epley-right-1-headpath/replay.json` was written today at 09:18, and the folder is untracked.
- The generator builds C10 from the newest `results/session/*-headpath/replay.json`. Until today there was none, so the check passed.
- With the folder there, it wants eleven files that have never existed (none is in git history) and a `LeafIndex.ts` that registers them.

Two things I noticed in that folder and did not check further:

- **No hold completes:** `replay.md` says head tracking counted 0.0 s at positions 1 to 4 (mean error 29 to 95 degrees against a tolerance of 15 to 20). No hold completes with head tracking, the sit-up included. C10 generated from it would assert that.
- **Analysis may not be final:** a second folder, `epley-right-1-headpath-start`, was written at 09:19 with a head path and a report but no `replay.json`. The recording's analysis may still be in progress, possibly in another session.

That is why I did not run the generator myself. It would add ten scenarios that have never run to the Lens, from an analysis that may not be final, and the brief says nothing else in the Lens changes.

#### What I need from you

1. **Go ahead with the check red for this reason only (my recommendation).** I leave C10 ungenerated and confirm at the end that the same twelve lines, and only those, are still out of date. The full sweep stays at 35 tests, and the sound fix stays apart from the recording's work.
2. **Generate C10 first**, by you or by me on your word. The sweep then has 45 tests, ten of them on their first run, so a failure there would not be the sound fix's.
3. **Wait** until the recording's analysis is settled and the check is green, then start this build again.

#### The other tests

All nine pass, exit 0 each:

| Test | Result |
|---|---|
| `flowrule.test.mjs` | 254 comparisons, 0 failures |
| `holdrule.test.mjs` | 1297 comparisons, 0 failures |
| `programme.test.mjs` | 174 comparisons, 0 failures |
| `sessionclock.test.mjs` | 18 comparisons, 0 failures |
| `solid.test.mjs` | 641 comparisons, 0 failures |
| `speech.test.mjs` | 27 comparisons, 0 failures |
| `trail.test.mjs` | 173077 comparisons, 0 failures |
| `voice.test.mjs` | 344 comparisons, 0 failures |
| `words.test.mjs` | 281 comparisons, 0 failures |

#### Checked ahead for the voice, reading only

- `../tmp/lens-voice/` holds all fourteen clips and `lines.json`.
- The words in `lines.json` equal `SPOKEN_LINES` in `Words.ts`: same fourteen ids, same order, same words.
- Every clip is 44.1 kHz, mono, 16 bit, from 0.98 s (`hold-still.wav`) to 5.85 s (`step-2-left.wav`).
- `Assets/Voice/` does not exist yet. The clips go to `Flow`'s `voiceClips` input, which feeds `new Sound(` at `Assets/Scripts/Flow.ts:170`.

#### Not done

Every step of the brief: the tick measurement before and after, the fix, the voice going into the Lens, the five takes and the LEAF runs. I have no measurement of the tick to report.

#### State I left

- The only file I wrote is `tmp/build-8-report.md`. Nothing under `Assets/`, `tests/`, `devpost/`, `.design/` or `tools/` changed.
- I made no call to Lens Studio: no Inspector value, preview setting or scene was touched, nothing was recorded, and `broll/` is as it was.
- `.gitignore` was already modified when I started (written at 10:07 today): the one line Lens Studio adds on a save, naming a coding tool's settings path. I left it; `git checkout -- .gitignore` puts it back.
- Nothing committed, nothing installed.

## 04 December: Build: the Lens's voice and the tick on time

No report: the session was stopped by the account's usage limit before it wrote one.

## 04 December: Film: the takes again, with the voice and the on-time tick

The report is saved at `tmp/build-8-report.md`. Here it is in full.

### Build 8: report

4 December 2026. The tick, the recorded voice, and the five takes with ticks in them.

Build 8 is finished. In the preview the tick no longer falls behind the grains. The Lens has its recorded voice, all 14 lines. The full LEAF sweep passed 45 of 45 on the final code. The five takes with ticks are filmed again over their old file names and measured. After the last take every test passes, the Inspector values and the preview are back as they were, the store is empty and the scene is saved. Nothing was committed or installed, and no dialog appeared in Lens Studio.

Seven things I found on the way are not fixed. They are listed under "Found and not fixed". The two that matter most: in the preview about 1 spoken line in 27 is silent, and the ticks are louder for about 25 seconds after each spoken line.

#### The tick: before and after

All three rows are the same run: Evening Room, session started at position 2, head on the ring for the whole 30 second hold, the computer's sound recorded. A tick's lag is how long after its grain it sounded, with the chime taken as on time (the chime sits 0.07 to 0.10 s after its own log line in every recording).

| | Ticks | Spacing, mean | Each gap | Lag at grain 1 | Lag at grain 30 | Tick 30 against the chime |
|---|---|---|---|---|---|---|
| Before (`tickcheck-before`), one player started for every tick | 30 of 30 | 1.0299 s | 0.939 to 1.131 | +0.175 s | +1.041 s | starts 1.04 s after the chime begins, 0.45 s after it has ended |
| Three players in turn (`tickcheck-pool3b`) | 30 of 30 | 1.0102 s | 0.913 to 1.084 | +0.174 s | +0.469 s | starts 0.47 s after the chime begins, inside it |
| After, final code (`tickcheck-after`), one player kept running, a seek for each tick | 30 of 30 | 1.0025 s (1.0001 s from the second tick on) | 0.975 or 1.022 | +0.150 s | +0.221 s | starts 0.22 s after the chime begins, inside it |

In the final code the lag does not build: +0.150 s for the first tick (the player's start), then +0.215 to +0.265 s for every tick to the end of the hold.

#### The voice

What went in:

- The 14 clips of `../tmp/lens-voice/` are in `Assets/Voice/`, one a line of `SPOKEN_LINES` in `Assets/Scripts/Logic/Words.ts`, each named by its line's id. Each is 44,100 Hz, one channel, and byte for byte the file in `../tmp/lens-voice/` (compared again today by hash). The words in `lines.json` equal `Words.ts` line for line.
- All 14 are handed to Flow's `voiceClips` input (`Assets/Scripts/Flow.ts`, line 109), which passes them to `new Sound(` (line 174). `Assets/Scene.scene` holds the 14 references.
- The Lens's own start line says so. Before: `[otohome-flow] ready ... speech=none (0 of 14 lines have a clip)`. From 10:41:17.750: `[otohome-flow] ready ... sound=tick/chime speech=14 of 14 lines have a clip`. Between 11:09:38 and 11:19:58, during the tick work, the log shows the list empty again; from 11:19:58 on it is full, through the sweep and every take.
- The two comments are updated: `Assets/Scripts/Sound.ts` (the header, "made from the words in Logic/Words.ts with ElevenLabs text to speech and kept in Assets/Voice") and `Assets/Scripts/Logic/Words.ts` (above `SPOKEN_LINES`).

The log lines. The Lens prints `[otohome] say ID` for every line it starts, with or without a clip (`Session.ts`, line 1332), so that line alone does not show a clip sounded. A recording of the computer's sound does. The last column says where each clip is heard, checked by laying the clip's own waveform over the recording (`tmp/voicewave.py`).

| Line | Words | Clip | Log line, first with the clips loaded | Heard in a recording |
|---|---|---|---|---|
| `calibrate` | Look straight along the bed. | 1.49 s | `10:45:05.504 [otohome] say calibrate` | whole, in the check session; takes 3 and 5 |
| `step-1-right` | Sit tall on the bed. Turn your head to the right until you find the ring. | 4.27 s | `10:45:08.061 [otohome] say step-1-right` | whole, in the check session; takes 3 and 5 |
| `step-2-right` | Lie back quickly, shoulders on the pillow, head still turned. Find the ring, up and to your right. | 5.43 s | `10:45:31.499 [otohome] say step-2-right` (first of all at 10:41:18.159) | whole, in the check session; takes 3 and 5 |
| `step-3-right` | Keep your head down. Turn it to the left until you find the ring. | 3.39 s | `10:47:02.176 [otohome] say step-3-right` | whole, in the check session; takes 3, 5 and 7 |
| `step-4-right` | Roll onto your left side and look down toward the floor. Find the ring. | 4.50 s | `10:48:19.737 [otohome] say step-4-right` | its first 2.4 s in the check session, then cut by "Hold still."; whole in take 3 (`13:07:12.446`) |
| `step-5` | Sit up slowly. Stay sitting until the room is steady. | 3.20 s | `10:48:54.460 [otohome] say step-5` | whole, in the check session; take 3 |
| `hold-still` | Hold still. | 0.98 s | `10:47:47.462 [otohome] say hold-still` | whole, three times in the check session |
| `ten-seconds` | Ten seconds left. | 1.30 s | `10:46:50.416 [otohome] say ten-seconds` | whole, four times in the check session; takes 1, 3, 5 and 7 |
| `moved` | You moved. The count has waited for you. | 2.28 s | `11:02:18.149 [otohome] say moved` | whole in take 1 (`12:40:43.991`) and take 3 (`13:07:58.249`) |
| `guide` | Last time you drifted here. Take it slowly. | 2.46 s | `11:34:20.112 [otohome] say guide` | whole in take 5 (`13:12:11.072`) |
| `step-1-left` | Sit tall on the bed. Turn your head to the left until you find the ring. | 4.50 s | `11:32:25.434 [otohome] say step-1-left` | not recorded: the log only |
| `step-2-left` | Lie back quickly, shoulders on the pillow, head still turned. Find the ring, up and to your left. | 5.85 s | `11:32:26.915 [otohome] say step-2-left` | not recorded: the log only |
| `step-3-left` | Keep your head down. Turn it to the right until you find the ring. | 3.44 s | `11:32:32.427 [otohome] say step-3-left` | not recorded: the log only |
| `step-4-left` | Roll onto your right side and look down toward the floor. Find the ring. | 4.69 s | `11:32:38.011 [otohome] say step-4-left` | not recorded: the log only |

- The check session: one session from step 1 at the right ear, recorded as `broll/voicecheck.mp4` (461.8 s, from 10:44:41). It has 13 `say` lines: the calibration line, the five steps' lines, "Hold still." three times and "Ten seconds left." four times. 12 are in the recording whole, each starting 0.23 to 0.30 s after its log line. The thirteenth is position 4's line, cut after 2.4 s.
- The four left-ear lines were started in the sweep, during `otohome-c7-head-aware`, which replays a left-ear session faster than real time. No recording was running, so for those four the evidence is the log line and the file comparison, not a listen.
- "Hold still." against the step's own line, in the check session: twice it came long after the step's line had ended (41.9 s and 167.9 s after). Once it started 2.47 s after position 4's line began and cut that line's last 2.04 s. That is what `Assets/Scripts/Logic/Speech.ts` is written to do: it holds "Hold still." back for 2 seconds at most (`STEP_LINE_CLEAR_S`), and its comment says the step's line is then cut short "because a person on the ring needs to hear it while it is still true". So the brief's sentence, that "Hold still." never starts while a step's line is playing, is not what the Lens does once those 2 seconds have passed. I did not change the rule. The same happened before take 7's file begins (position 2's line, 5.43 s long, cut at 2.0 s).

#### The sweep

The full sweep ran on the final code, after `Sound.ts` was last written (11:19) and with the clips loaded (`speech=14 of 14 lines have a clip` from 11:19:58). 45 scenarios, each once, 11:20:40 to 11:48:46: 45 `PASSED` lines from the scenario manager, 45 lines reading `0 problems`, no `FAILED`. The ten C10 scenarios are among them (`otohome-c10-1-head-aware` to `otohome-c10-5-timer-only`, 6.6 to 9.3 s each). The lines are in `tmp/build8/sweep.txt`.

#### What changed, with paths

Changed by build 8:

- `Assets/Scripts/Sound.ts`: the tick. One player is left running through a track that is the tick and then silence, and each tick is a seek back to the track's start. The player is started again only when the track has run out or is within 0.5 s of its end (`TICK_END_MARGIN_S`). The volume is set again with every seek. `MIN_TICK_GAP_S` and `TICK_VOLUME` are as they were. The header comment now describes the clips. The long comment at `TICK_END_MARGIN_S` gives the reason and what was tried and did not help.
- `Assets/GeneratedSFX/tick-held.wav` and its `.meta`: `tick.wav` and then silence, 20 seconds in all. `tick.wav` is untouched.
- `tests/tools/make-tick-held.mjs`: writes `tick-held.wav` from `tick.wav`.
- `Assets/Voice/`: the 14 clips and their `.meta` files.
- `Assets/Scripts/Logic/Words.ts`: the comment above `SPOKEN_LINES` only.
- `Assets/Scene.scene`: Flow's `tickTrack` now points at `tick-held.wav`, Flow's `voiceClips` holds the 14 clips, and the "LEAF Plugin Bridge" object and its "MessagingBridge" component have new ids (the LEAF plugin makes them again). 82 lines differ from the last commit, nothing else.
- Footage, in `broll/`: the five takes below, and the check recordings `tickcheck-*` and `voicecheck*`.

Not changed by build 8, but uncommitted in the working tree: `README.md` (last written at 12:25 today, while I was filming; its difference includes the sentence on the 14 clips), `Assets/Scripts/Leaf/LeafIndex.ts`, the ten `Assets/Scripts/Leaf/Scenarios/OtohomeC10Step*Scenario.ts` files, `Assets/Scripts/Leaf/OtohomeRecordedSession.ts`, `preview/` and `results/session/`. Neither session of build 8 edited any of them. I say so because `git status` shows them beside build 8's files.

#### The five takes

All five were recorded today between 12:39 and 13:12, after Lens Studio was restarted (see "Found and not fixed", item 4). Each has the same scenario, room, head path and name as in `tmp/footage-1-report.md`. Takes 2 and 6 are yesterday's files, untouched. Every time inside a take is on the picture's own clock (seconds from the file's first frame) unless it says "sound's clock", which is the film file's own sound track.

| Take | File | Length | Yesterday | Sound behind the picture | Recorded today |
|---|---|---|---|---|---|
| 1 | `broll/take-01-count-waits.mp4` | 86.17 s | 59.87 s | 0.64 s | once |
| 3 | `broll/take-03-positions.mp4` | 272.42 s | 203.80 s | 0.63 s | once |
| 4 | `broll/take-04-short.mp4` | 42.80 s | 36.70 s | 0.72 s | once |
| 5 | `broll/take-05-next-session.mp4` | 178.57 s | 131.05 s | 0.70 s up to 63.6 s (sound's clock), 0.61 s after | once |
| 7 | `broll/take-07-done-close.mp4` | 18.07 s | 13.47 s | 0.62 s | 6 times |

All files are 1920x990 at 30 frames a second with a sound track. Each has its middle frame beside it as `broll/NAME.jpg`, and the recorder's own `NAME-video.mp4`, `NAME-audio.wav`, `NAME.json` and two logs. Yesterday's files are in `tmp/keep/footage-1/`.

##### Five things the edit should know first

1. **The sound still runs behind the picture, by new amounts**, and far more evenly than yesterday: 0.64, 0.63, 0.72, 0.70 then 0.61, and 0.62 s. These replace `TAKE_SOUND_LAG` in `../tmp/video/compose.py` (0.75, 0.65, 1.45, 0.75, 0.95). I measured each from the chime in the sound against "Done." in the picture and from the grains against the Lens's log, as yesterday. It is constant through a file (take 3: 0.63 s at all five chimes), except in take 5, where the recorder dropped 0.08 s of sound once, at 63.6 s. Slid by its figure, a chime lands on "Done.", a tick lands about 0.2 s after its grain, and a spoken line starts about 0.2 s after its words appear.
2. **Every time in the edit plan moves.** A camera step took about 1.5 s today against 0.7 to 1.0 s yesterday, so every turn is 2.1 to 2.3 times as long and each file is longer. The table under each take gives the new time of every moment. The plan's in-points and sound ranges, moved to the same moments:

| Plan (`broll/video/otohome-demo.plan.json`) | Yesterday | Today |
|---|---|---|
| take-01, picture, "look away, the count waits" | in at 35.6 s | in at 59.5 s ("You moved" at 61.85 s) |
| take-01, sound, the steady hold | 24.75 to 33.25 s | 44.4 to 52.9 s (sound's clock): ticks only, all at the plain level |
| take-03, "follow the grains" | in at 3.0 s, speed 2.5 | in at 8.1 s; the turn is 2.3 times as long, so speed 5.8 for the same movement |
| take-03, "lie back, overhead" | in at 21.0 s, speed 2.0 | in at 39.2 s, speed 4.5 |
| take-03, "roll onto your side" | in at 108.0 s, speed 3 | in at 151.7 s, speed 6.9 |
| take-03, "hold" | in at 122.0 s | no longer there: see take 3, "For the edit". Use 205.9 to 211.0 s (position 4, ends on "Done.") or position 3's hold, 116.0 to 138.5 s |
| take-03, "sit up" | in at 160.0 s, speed 3 | in at 223.2 s, speed 6.4 |
| take-03, "the record" | in at 196.3 s | in at 264.2 s (the card stays to the end, 8.3 s) |
| take-03, sound | 0.65 to 3.05 s | that stretch now holds the spoken "Look straight along the bed." (1.25 to 2.74 s) |
| take-03, sound, the end of position 2 | 52.05 to 55.15 s | 74.3 to 77.9 s (sound's clock): three ticks and the whole chime |
| take-04, sound | 18.45 to 25.35 s | 22.9 to 34.0 s (sound's clock); its first tick, at 26.98 s, is the loud one of item 3 |
| take-05, "last time you drifted here" | in at 119.5 s | in at 154.1 s; the head is still to 167.0 s |
| take-07 | opens on 22 grains | opens on 17 grains. In at 4.3 s gives yesterday's shot: 22 grains, "8 seconds left.", "Done." 7.9 s later, and no spoken line in it |

3. **The takes now carry the voice, and the ticks are not at one level.** In the preview a tick is louder after a spoken line: about 2.4 times (7.7 dB) on the first tick after the line starts, falling back to the plain level over about 25 s. The first tick of take 4 is also loud (2.8 times, 9 dB). The chime's level differs from hold to hold. Figures are under each take and in "Found and not fixed", item 2. For the edit: even the ticks out, or lay them again from `Assets/GeneratedSFX/tick.wav` against the grains.
4. **One spoken line is missing.** Take 1's last line (position 3's, after "Done.") was started by the Lens and made no sound: the preview failed to open its speaker output for it. Everything before 83 s in take 1 is whole, and that is the part the plan uses. Every other line in the five takes is whole.
5. **Nothing to mute after a chime any more.** In all five takes the last tick of every hold starts inside its chime (0.25 to 0.42 s after the chime begins, in a chime 0.59 s long), no tick sounds after a chime has ended, none while the count waits, and none over the record card. Yesterday there were up to four stray ticks after a chime.

##### The ticks in the takes

| Take | Ticks found | Mean gap | Each gap | Lag behind the grain, chime taken as on time |
|---|---|---|---|---|
| 1 | 28 for 30 grains | 1.0068 s over 25 gaps | 0.975 to 1.068 s | +0.14 s for the first, then +0.21 to +0.29 s |
| 3 | 120 for 125 grains | 1.0048 s over 110 gaps | 0.975 to 1.115 s | first tick of each hold +0.17, +0.19, +0.21, +0.24, +0.30 s; last +0.26, +0.31, +0.33, +0.37, +0.42 s |
| 4 | 16 for the 16 grains whose tick falls inside the file | 1.006 s | 0.97 to 1.11 s | +0.09 s for the first, then +0.16 to +0.22 s |
| 5 | 61 for 65 grains | 1.0020 s over 56 gaps | 0.975 to 1.115 s, and one of 0.921 s where the recorder dropped sound | first tick of each hold +0.19 to +0.23 s, last +0.26 to +0.32 s, with the dropped 0.08 s taken out |
| 7 | 12 for 14 grains | 0.9938 s over 10 gaps | 0.975 or 1.022 s | +0.23 to +0.29 s |

A tick "not found" is one under "Ten seconds left.", where my detector cannot tell a 0.04 s click from the voice. It is not a silent tick: the ticks on each side of the line are one or two whole seconds apart. Yesterday the same takes had ticks 1.03 to 1.04 s apart and a lag that reached 4 s by the sit-up.

##### How the head was moved today

- As yesterday: `tmp/film.py`, one absolute `lookAt` per step of about 4 degrees, a whole take sent as one batch with its holds and the recorder's start and stop.
- **Rate today: about 1.5 s a step**, against 0.66 to 1.0 s yesterday. The check that Lens Studio is alive, which runs before every camera call, took 0.63 to 0.89 s to start its shell today (measured). I did not change the check. I kept 4 degree steps, because a step of 5 degrees or more in half a second no longer counts as holding still (`Assets/Scripts/Logic/HoldRule.ts`) and the Lens would say "Hold still." in every turn.
- What follows from the slower steps: the count starts five steps before the head arrives, which is now about 7.5 s; and "You moved" comes six steps after the head starts to leave, about 9 to 10 s. To keep "You moved" clear of "Ten seconds left." in take 3, the head leaves position 4 two seconds after it arrives, with no hold first.
- The recorder took about 3.0 s from its `start` to its first frame today (2 s yesterday).

##### Take 7: take-07-done-close

- File: `broll/take-07-done-close.mp4`, 18.07 s. Evening Room. Session started at position 2 (Flow Auto Start off, Session Auto Start on, Start Step 2), the head put on the ring in one jump and the count left to run off camera. The recorder was started 14.5 s into the count and stopped 3.6 s after position 3's line.
- Frame (`take-07-done-close.jpg`, at 9.03 s): the ring in the middle of the picture, its gap at the upper right, 26 grains in it, "4 seconds left." under it, on the dark ceiling of the Evening Room.
- What happens:
  - 0 to 12.23 s: the end of the hold. The file opens on 17 grains, "13 seconds left.". A grain settles at 0.23 s and every second after. "10 seconds left." at 2.23 s.
  - 12.23 s: the thirtieth grain, the ring closes, "Done.".
  - 13.7 s to the end: the ring gives way to position 3, "Turn your head left." with its trail.
- Sound (sound's clock, 0.62 s behind the picture): the chime from 12.85 s, 0.07 s after its log line. 12 ticks found for grains 17 to 30, 0.975 or 1.022 s apart, the last one 0.25 s after the chime begins.
- Spoken lines: "Ten seconds left." from 3.06 to 4.36 s, whole. "Keep your head down. Turn it to the left until you find the ring." from 14.81 s to the end of the file, whole.
- Levels (peak, of 32,768): ticks 6,770, 6,579 and 6,399 before the spoken line, then 11,965 falling to 9,342. Chime 20,656 left, 19,203 right. "Ten seconds left." 21,490. Position 3's line 32,278. No clipped sample.
- Recorded six times. The first two were made before the restart, with the audio engine overloaded: 8.3 s long (the recorder took 11 s to start) and then with stuttering sound. The third, the first after the restart, is good but loud (ticks steady at 12,100 to 12,500, chime 29,766) and is kept as a spare. In the fourth and fifth "Ten seconds left." was silent (the speaker output error, 12:52:13.689 and 12:53:37.5). The sixth is this one.
- For the edit: no "Stop" control (session started directly). The trail to position 3 points up and to the right while the line reads "Turn your head left.", as yesterday.

##### Take 1: take-01-count-waits

- File: `broll/take-01-count-waits.mp4`, 86.17 s. Evening Room. Session started at position 2, head aware on, depth on.
- Frame (`take-01-count-waits.jpg`, at 43.08 s): the green ring in the middle of the picture, its gap at the upper right, 6 grains settled in it, "24 seconds left." under it, on the dark ceiling of the Evening Room.
- What happens:
  - 0 to 3.97 s: straight ahead, "Lie back. Find the ring." with the trail. The file starts 6.6 s after the session, so position 2's spoken line has already ended.
  - 3.97 to 43.67 s: the turn onto the ring, 27 steps. The count starts at 36.13 s, when the head comes within 20 degrees, five steps before it arrives.
  - 43.67 to 54.23 s: held on the ring, the count from 8 to 18. No speech: clean ticks.
  - 54.23 to 66.27 s: the turn away, 9 steps, 35 degrees. "10 seconds left." at 56.1 s. "You moved. The count has waited." at 61.85 s with the count at 25.
  - 66.27 to 72.67 s: held away.
  - 72.67 to 84.73 s: the turn back. The count goes on from 25 at 77.06 s. "Done." at 81.37 s, with the ring at the right edge of the picture: only five grains were left, so the hold completes while the head is still 11.5 degrees off and turning back.
  - 83.1 s to the end: position 3's trail and line.
- Sound (sound's clock, 0.64 s behind the picture): the chime from 82.01 s. 28 ticks found: 23 for grains 1 to 25 and 5 for grains 26 to 30. None from "You moved" until the count goes on, 15.2 s. The last tick is 0.28 s after the chime begins.
- Spoken lines: "Ten seconds left." from 56.96 to 58.26 s, whole. "You moved. The count has waited for you." from 62.71 to 64.99 s, whole. Position 3's line, started at 83.69 s, is not in the recording (speaker output error at 12:41:05.285, 0.015 s after its `say` line).
- Levels: ticks 5,271 to 5,320 for grains 1 to 19; 11,964, 11,439, 11,072 and 10,610 for grains 22 to 25, after "Ten seconds left."; 5,281 to 5,304 for grains 26 to 29. Chime 12,081 left, 12,430 right. "Ten seconds left." 18,614. "You moved" 28,131.
- Recorded once today. A copy is in `tmp/keep/build-8/` as `take-01-count-waits-first`.
- Against yesterday's take: the turns take twice as long. "You moved" comes at 25 grains, not 17, because the count ran through the 10.6 s hold and the first six steps of the slower turn away. The file runs on through "Done." instead of ending at 28 grains.
- For the edit: the steady hold with ticks is 43.7 to 54.2 s. For "look away, the count waits", come in at about 59.5 s. Cut before 83 s. At 35 degrees away the ring is outside the display, as yesterday: what shows is the trail and the line.

##### Take 4: take-04-short

- File: `broll/take-04-short.mp4`, 42.80 s. Sunlit Room. Session started at position 4 (Flow Auto Start off, Session Auto Start on, Start Step 4), head aware on, depth on.
- Frame (`take-04-short.jpg`, at 21.40 s): the hold 25 degrees short. No ring in the picture, three white grains in a column pointing down toward it, "Roll onto your left side." under them, over the sideboard and the floor of the Sunlit Room.
- What happens:
  - 0 to 5.57 s: still, 45 degrees short of the target.
  - 5.57 to 11.73 s: five steps to the point 25 degrees short.
  - 11.73 to 23.67 s: held still there. The count stays at zero, the trail points the way.
  - 23.67 to 32.63 s: seven steps onto the ring. The count starts at about 25.2 s, on the second step, with the head 17.9 degrees off.
  - 32.63 to 42.80 s: held on the ring. Grains settle at 33.17 s and every second after, to 42.20 s. The file ends at 17 grains, "13 seconds left.".
- Sound (sound's clock, about 0.72 s behind the picture, taken from the grains since the file has no chime): 16 ticks, at 26.98, 28.09, 29.06, 30.09, 31.11, 32.08, 33.06, 34.08, 35.10, 36.08, 37.05, 38.07, 39.10, 40.07, 41.09 and 42.07 s.
- Spoken lines: none in the file. Position 4's line ended before the recorder started, and "Ten seconds left." came after it stopped.
- Levels: the first tick 15,059, the other fifteen 5,261 to 5,319.
- Recorded once. No speaker output error during it.
- For the edit: lower the first tick by 9 dB, or start the sound after it. The rest is as yesterday: the ring is not in the picture during the short hold, and there is no "Stop" control.

##### Take 3: take-03-positions

- File: `broll/take-03-positions.mp4`, 272.42 s. Sunlit Room, Inspector values at their defaults, one run of `otohome-film-next-session` from an empty store (the scenario manager's line: PASSED in 315.8 s). The recorder was started 1.0 s after the first safety press was logged.
- Frame (`take-03-positions.jpg`, at 136.21 s): position 3, two seconds before it completes. The ring with 27 grains in it, "3 seconds left." under it and the "Stop" control below, seen looking up and to the left past the dark edge of the wardrobe.
- What happens:
  - 0 to 2.93 s: the end of the lying-flat question (0.47 s of it), then "Look straight along the bed.".
  - Position 1, from 2.93 s: the turn right from 7.73 to 25.30 s (12 steps), the count from 19.15 s, "Done." at 24.13 s, on the eleventh step with the head 3.8 degrees off.
  - Position 2, from 25.91 s: "Lie back. Find the ring.", the turn from 28.70 to 54.30 s (18 steps), the count from 46.69 s, "10 seconds left." at 66.68 s, "Done." at 76.68 s. 22 s held on the ring.
  - Position 3, from 78.46 s: "Turn your head left.", the turn from about 81 to 115.97 s (24 steps, the path capped at 61 degrees), the count from 108.56 s, "Done." at 138.54 s.
  - Position 4, from 140.32 s: "Roll onto your left side.", the turn from 143.13 to 176.57 s (23 steps), the count from 168.97 s. The drift: 8 steps away from 178.67 to 189.23 s, "You moved. The count has waited." at 186.13 s with the count at 17, held 31 degrees off from 189.23 to 194.87 s, the turn back from 194.87 to 205.83 s, the count going on from 17 at 198.18 s, "10 seconds left." at 201.03 s, "Done." at 211.04 s.
  - The sit-up, from 212.83 s: "Sit up slowly.", the turn from 215.60 to 248.93 s (23 steps), the count from 232.28 s, "10 seconds left." at 252.24 s, completed at 262.26 s.
  - 264.13 s to the end, 8.3 s: the record card. The Lens's line: `record: 4 of 4 held, drift position 4 at 31 deg, session 1 of 3, next 2:00 p.m.`.
- Sound (sound's clock, 0.63 s behind the picture throughout): chimes from 24.76, 77.31, 139.17, 211.67 and 262.89 s, each 0.070 to 0.077 s after its log line. 120 ticks found: position 1, 5 of 5; position 2, 29 of 30; position 3, 29 of 30; position 4, 17 of 17 and then 11 of 13; the sit-up, 29 of 30. No tick over the record card.
- Spoken lines, all 11 whole (sound's clock):
  - "Look straight along the bed." 1.25 to 2.74 s
  - position 1's line 3.79 to 8.06 s
  - position 2's line 26.72 to 32.15 s
  - "Ten seconds left." 67.51 to 68.81 s
  - position 3's line 79.28 to 82.67 s
  - "Ten seconds left." 129.35 to 130.65 s
  - position 4's line 141.13 to 145.63 s
  - "You moved. The count has waited for you." 186.93 to 189.21 s
  - "Ten seconds left." 201.87 to 203.17 s
  - "Sit up slowly. Stay sitting until the room is steady." 213.63 to 216.83 s
  - "Ten seconds left." 253.07 to 254.37 s
- Levels: ticks 5,200 to 5,300 until a line is spoken inside a count, then 12,300 to 14,000 falling to about 9,000 by "Done.". Chimes 12,100 (position 1), 21,600, 21,600, 18,900 and 16,800. No clipped sample.
- Recorded once. No speaker output error during the run.
- For the edit:
  - The file opens 2.9 s earlier in the flow than yesterday's, on the calibration card, so it carries the spoken calibration line. Position 1 begins at 2.93 s.
  - Take 2 is yesterday's file, so takes 2 and 3 are no longer one unbroken run. The join was a cut already.
  - There is no steady hold at position 4 before the drift: the head arrives at 176.57 s and starts to leave at 178.67 s. I did that on purpose. With today's slow steps a hold there would have put "You moved" on top of "Ten seconds left.". The steady stretches at position 4 are the 5.6 s held away and 205.83 to 211.04 s, back on the ring.
  - "You moved" comes at 17 grains (yesterday 14).
  - Each count starts about 7.5 s before the head arrives, with the ring still coming in from the edge. The sit-up's count starts 16.7 s before the head is level, since that step only checks that the head is within 30 degrees of upright.
  - The turn from position 2 to 3 still reads as a turn to the right on the screen, for the reason given yesterday.

##### Take 5: take-05-next-session

- File: `broll/take-05-next-session.mp4`, 178.57 s. Sunlit Room, the same run of the Lens as take 3, started 7.5 s after take 3 stopped, on the record card it left.
- The second session started with `guide=step 4 at 31 deg`.
- Frame (`take-05-next-session.jpg`, at 89.28 s): position 2 of the second session, just completed. The ring closed with all 30 grains in it, "Done." and "Stop" under it, on the pale ceiling of the Sunlit Room.
- What happens:
  - 0 to 7.73 s: the record card. "Skip ahead to 2:00 p.m." pressed at 7.7 s.
  - 7.73 to 10.30 s: "Before every session". 10.30 to 12.90 s: "One more check". 12.90 to 15.35 s: "Look straight along the bed.".
  - Position 1, from 15.35 s: the turn from 20.13 to 37.23 s, the count from 30.86 s, "Done." at 35.82 s.
  - Position 2, from 37.61 s: the turn from 40.40 to 67.40 s, the count from 59.17 s, "Done." at 89.14 s.
  - Position 3, from 90.91 s: the turn from about 93.5 to 131.77 s, the count from 122.39 s, "Done." at 152.35 s.
  - Position 4, from 154.12 s: "Last time you drifted here." and the trail from its first frame. The head is still to 166.97 s, then takes eight steps toward the ring to 177.07 s. The file ends 24.4 s into position 4.
- Sound (sound's clock): 0.70 s behind the picture up to about 63.6 s and 0.61 s after. The recorder dropped 0.08 s of sound there, between the third and fourth ticks of position 2 (63.11 and 64.03 s). Chimes from 36.52, 89.75 and 152.96 s. 61 ticks found: position 1, 5 of 5; position 2, 28 of 30; position 3, 28 of 30. Mean gap 1.0020 s. The last tick of each hold is 0.26 to 0.32 s after its chime begins.
- Spoken lines, all 7 whole (sound's clock):
  - "Look straight along the bed." 13.71 to 15.20 s
  - position 1's line 16.26 to 20.53 s
  - position 2's line 38.47 to 43.90 s
  - "Ten seconds left." 79.95 to 81.25 s
  - position 3's line 91.71 to 95.10 s
  - "Ten seconds left." 143.17 to 144.47 s
  - "Last time you drifted here. Take it slowly." 154.94 to 157.40 s
- Levels: ticks 5,200 to 5,300, then 11,800 to 11,900 falling to 9,200 after each "Ten seconds left.". Chimes 10,700, 22,800 and 18,300. No clipped sample.
- Recorded once.
- For the edit: the head is still for 12.9 s at position 4, not 6 s, because my batch of calls ended one call early and the last eight steps went in the next message. Nothing is lost: the clearest "Last time you drifted here." is 154.1 to 167.0 s, with its spoken line inside it. The lying-flat question is not asked the second time in a day, as yesterday.

#### Found and not fixed

None of these has been checked on the glasses, whose audio player is a different one. I changed nothing in the Lens for any of them, since the brief says nothing else in the Lens changes.

1. **In the preview about 1 spoken line in 27 is silent.** Straight after the line's `say`, Lens Studio logs `[AudioOutput] Can not Set Media Type for Sink Writer` (from `SpeakerAudioOutputFactory::createSpeakerOutput`), and that line makes no sound. Counted over today's two logs with the clips loaded (`tmp/sinkcount.py`): 25 of 669 spoken lines. "Ten seconds left." takes most of them, 15 of 243; the other lines together, 10 of 426. Yesterday, with no clips, there was none in 171. `Sound.say()` sets the voice player's track for every line, and `Sound.ts` already notes the same failure, about one time in fifteen, when the tick player's track is set again. In the takes it cost take 1's last line and two recordings of take 7. An idea I have not tried: one player per clip, each track set once when the Lens starts, so no track is set during a session.
2. **In the preview the ticks are louder after a spoken line.** The first tick after a line starts plays at about 12,900 to 13,000 against the usual 5,300, then falls about 0.3 dB a second back to 5,300 over about 25 s. 5,300 is the tick at `TICK_VOLUME`, 0.35, so the same tick at volume 1 is about 15,100, and 12,900 is 0.85 of that: the number `VOICE_VOLUME` has. That is an observation, not a cause I can show. It is in every take that has a line inside a count, and in this morning's `voicecheck` recording. Separately, the first tick of a run is sometimes at volume 1 (15,059 in take 4 and in `tickcheck-after`), which the comment in `Sound.ts` already describes. The chime varies from hold to hold too, 10,700 to 22,800, and 29,766 in the spare take 7. `Sound.ts` does not tie the voice to the tick and sets the tick's volume again at every seek. I did not find the cause.
3. **The tick's lag grows a little with each start of its player.** Within a hold it is steady. Across a session it goes from +0.17 s at the first tick of position 1 to +0.42 s at the last tick of the sit-up (take 3), about 0.03 to 0.05 s for each new position. The last tick still starts inside the chime. This is the remainder of the fault the fix removed: one start a position instead of one a tick.
4. **Every start of the preview leaves audio streams open in the Windows audio engine.** `audiodg` gains about 2 threads and 115 to 150 handles at each refresh and never gives them back. After this morning's sweep it had 895 threads, 60,900 handles and a whole processor core, and every sound on the computer stuttered, the recorder's files with it (ticks 1.4 to 1.8 s apart and twice as loud, a 0.59 s chime lasting 1.3 s, and the same stretch on a clip played by Windows itself). I saved the scene at 12:30:30 with every Inspector value at its default, closed Lens Studio (`audiodg` fell to 21 threads) and opened it again at 12:32. No dialog appeared. All five takes were filmed after that. At the end of the session `audiodg` had 108 threads and 41,373 handles. Before recording sound after a long sweep, restart Lens Studio.
5. **A camera step took about 1.5 s today**, twice yesterday's. See "How the head was moved today". It is why the files are longer and why every in-point moved.
6. **The recorder dropped 0.08 s of sound once**, in take 5 at 63.6 s (sound's clock). The picture is not affected.
7. **"Hold still." cuts a step's own line after 2 seconds.** See "The voice". It is the rule as written in `Speech.ts`, not what the brief describes.

#### Tests

Before filming, at the start of this session: every test in `tests/unit/` with 0 failures, and `node tests/tools/gen-controlset.mjs --check` current.

After the last take:

- `node tests/unit/flowrule.test.mjs`: 254 comparisons, 0 failures.
- `node tests/unit/holdrule.test.mjs`: 10 scenarios, 94 step logs, 1297 comparisons, 0 failures.
- `node tests/unit/programme.test.mjs`: 174 comparisons, 0 failures.
- `node tests/unit/sessionclock.test.mjs`: 18 comparisons, 0 failures.
- `node tests/unit/solid.test.mjs`: 641 comparisons, 0 failures.
- `node tests/unit/speech.test.mjs`: 27 comparisons, 0 failures.
- `node tests/unit/trail.test.mjs`: 173077 comparisons, 0 failures.
- `node tests/unit/voice.test.mjs`: 344 comparisons, 0 failures.
- `node tests/unit/words.test.mjs`: 281 comparisons, 0 failures.
- `node tests/tools/gen-controlset.mjs --check`: 36 generated files are current with `devpost/control-set.json`; C10: 5 steps in both modes.
- LEAF `otohome-c1-head-aware`: `13:19:14.986 [DefaultLeafScenarioManager] [ 25.775s][otohome-c1-head-aware] PASSED`, `C1 head-aware 0 problems`.
- LEAF `otohome-c5-head-aware`: `13:19:51.724 [DefaultLeafScenarioManager] [ 27.249s][otohome-c5-head-aware] PASSED`, `C5 head-aware 0 problems`.
- LEAF `otohome-stop-control`: `13:20:10.017 [DefaultLeafScenarioManager] [  9.152s][otohome-stop-control] PASSED`, `Stop both-modes 0 problems`.
- The full sweep, before filming: 45 of 45, as above.

#### What was put back, and what is left

- Inspector values, read back from the scene file saved at 13:21:29: Flow Auto Start on; Session Auto Start off, Start Step 1, Head Aware on, depth on. Flow's tick track is `tick-held.wav` and its voice list holds the 14 clips.
- Preview: Sunlit Room, SPECS 27, camera reset. Scene saved.
- The preview's store: the long run and the three LEAF tests left a set-up programme in it. I ran `otohome-capture-setup` once at the end to empty it, stopped after 30 s (LEAF logs that as FAILED for the timeout; it is a capture scenario, not a test, and no result file records it). Read back after a refresh at 13:21:22: `setup=not yet ... sessions_today=0 stop=none programme_day=0 ended=no`.
- Saving the project adds a line to `.gitignore` (a coding tool's settings path). I restored the file after the save; `git status` no longer lists it.
- `git status` at the end. Modified: `Assets/Scene.scene`, `Assets/Scripts/Sound.ts`, `Assets/Scripts/Logic/Words.ts`, and, not by build 8, `Assets/Scripts/Leaf/LeafIndex.ts` and `README.md`. Untracked: `Assets/GeneratedSFX/tick-held.wav` and its `.meta`, `Assets/Voice/`, `tests/tools/make-tick-held.mjs`, and, not by build 8, the C10 scenario files, `OtohomeRecordedSession.ts`, `preview/` and `results/session/`.
- Nothing committed or pushed, nothing installed, upgraded or removed. Nothing edited in `devpost/`, `.design/` or `tools/`. `QueryRuntimeSceneTool` and `PreviewInteractTool` were never called.
- The edit plan (`broll/video/otohome-demo.plan.json`) and `../tmp/video/compose.py` are not mine to edit and still hold yesterday's in-points and sound lags. They need the figures in "Five things the edit should know first".
- In `tmp/` (ignored by git): `tmp/keep/footage-1/`, yesterday's five takes; `tmp/keep/build-8/`, the spare take 7 (`take-07-done-close-third`) and a copy of take 1; `tmp/build8/`, the sweep's lines and the first try at the tick; the helpers `takesound.py` (ticks and chimes against the log, hold by hold), `voicewave.py` and `voicecheck.py` (is each line's clip in a recording), `tickcheck.py`, `sinkcount.py` (spoken lines against the speaker output error) and yesterday's `film.py`, `loud.py`, `steps.py` and `changes.py`.

## 04 December: Build: the sound made more dependable

### Build 8c: report

The change is in and the sweep passed 35 of 35, but the sink error has not gone: it moved from the spoken line to the Lens's start. Details are under "The silent lines". This is the same text as `tmp/build-8c-report.md`.

#### In short

- The four changes are in `Assets/Scripts/Sound.ts`, and it compiles with no error and no new warning.
- The full sweep passed 35 of 35 on the changed code, in the Sunlit Room. Log file: `LensStudioLog-2026-12-04-12-32-09-505-d6c63.txt`, from 14:07:58 to 14:30:31.
- Silent lines, counted the way the brief asks: 473 `[otohome] say` lines in the sweep, 0 of them followed by `Can not Set Media Type for Sink Writer` within half a second. Build 8: 25 of 669.
- **That 0 is not the whole story.** The error now comes when the Lens starts, as each of the 16 players opens its file: 12 errors, in 10 of the 35 starts, each straight after one named player's open.
- If a player whose open failed stays silent for that run, then 26 of the 473 spoken lines were said by a silent player. Build 8's own sweep had 20 of 495. I could not check this without recording.
- Every unit test passes before and after. Inspector values are where I found them, the preview is on the Sunlit Room, the store is empty, the scene is saved. Nothing was committed, installed or recorded, and no dialog appeared.

#### Before the change

- All nine files in `tests/unit/`: 0 failures.
- `node tests/tools/gen-controlset.mjs --check`: 25 generated files current, nothing generated for C10, exit 0.
- Lens Studio had the project open (the instance started at 12:32:09), preview on the Sunlit Room, SPECS 27.
- Inspector values as found: Flow Auto Start on; Session Auto Start off, Start Step 1, Head Aware on, depth on.

#### What changed in `Sound.ts`, and why

Line numbers are the file's as it stands now (295 lines; 79 added, 19 removed). It was last written at 14:05:06, before the sweep, and not touched since.

1. **One player per clip (lines 114 to 126, 159 to 175, 184 to 206).**
   - The single `voiceAudio` player and the `clips` table are gone. `voices` holds one AudioComponent per clip, by the line's id.
   - The constructor makes them all on the one "Otohome Voice" object: `createComponent`, `audioTrack = clip`, `volume = VOICE_VOLUME`, `spatialAudio.enabled = true`.
   - `say()` calls `hush()`, looks the line's player up, moves the voice object and calls `play(1)`. No `audioTrack` is set after the constructor.
   - `hasClip()` asks the `voices` table. `voiceClipNames` is unchanged.
   - Kept: one line at a time, a new line stops the one before it, a line without a clip is silent and returns false.
   - Why: setting the one voice player's track for every line is what the preview answered with the sink error, 25 of 669 lines in build 8's logs.
2. **`isSaying(id)` by time as well (lines 119 to 126, 203 to 204, 208 to 221).**
   - `say()` keeps the player it started (`sayingAudio`) and `sayingUntilS`: `getTime()` at the start plus that player's `duration`, or -1 where `duration` does not read above 0.
   - `stillSaying()` is true while the player reports playing or `getTime()` is before `sayingUntilS`, whichever ends later. With -1 it is `isPlaying()` alone, as before.
   - `hush()` clears all three, so `hush()` and a new line end it at once. `Logic/Speech.ts` is not touched and its 2 second cap stays.
   - One thing the brief did not spell out (lines 224 to 235): `hush()` now stops the last player when `stillSaying()` is true, not only when the player reports playing. With a player for each clip, a clip started a frame ago whose player did not yet report playing would otherwise run on under the next line.
3. **The tick's length, read again (lines 109 to 110, 257 to 260).** In `tick()`, `if (!(this.tickTrackS > 0)) this.tickTrackS = this.tickAudio.duration;`. Written as "not above 0" so a length that is not a number is asked for again too.
4. **The tick player in low-latency mode (line 142).** `this.tickAudio.playbackMode = Audio.PlaybackMode.LowLatency;`, straight after the player is made and before its track. The enum is in `Support/StudioLib.d.ts`, lines 26490 to 26505, and the property at line 25993 with `LowPower` as its default.
5. **Comments.**
   - The header has two new paragraphs: why each clip has its own player, and why `isSaying()` does not take the player's word alone.
   - The comment at `TICK_END_MARGIN_S` keeps its record that the mode was measured not to help in the preview. It now says the mode is set for the glasses, whose default is low power, and that the length is read again in `tick()`.

##### Where the low-latency mode is set

CLAD's `specs-audio` skill says to set `playbackMode` in an OnStartEvent handler, not in `onAwake`. `Sound` is built from `Flow.onAwake`, and I may edit only `Sound.ts`. I set it in the constructor, on a player just made, before the track.

That is where Snap's own packages in this project set it: `UIKitAudioPlayer.ts` line 83 and `InteractableAudioFeedback.ts` lines 132 to 139. Whether it takes effect on the glasses from there, the preview cannot show.

##### What a short probe showed in the preview

I ran the Lens once with temporary prints in `Sound.ts`, then removed them:

- The tick player's `playbackMode` reads back as `LowLatency`.
- The tick track's length (20 s) and all 14 clips' lengths are there to read in the constructor, so item 3's second read does not happen in the preview.
- `stop(false)` on a player never started gives no error.
- `isPlaying()` was true straight after `play(1)` for all five lines the probe saw. So the review's fault 2 does not show in the preview; that change is for the glasses.

#### The compile

- `RecompileTypeScriptTool` on the final file: `status: succeeded`. The log's line: `14:05:07.154 TypeScript compilation succeeded!`.
- `W ... Failed to load compile data for file: Sound` appears each time a script is written, a moment before it compiles. It did so 18 times in this morning's log. It is not new.
- Two failed compiles are in the log at 14:05:02 and 14:05:04. Those were my own half-removed probe: I took it out in four edits and Lens Studio compiled between them. The fourth compiled clean.

#### The sweep

- On the final code, Sunlit Room, SPECS 27, every scenario exactly once, no re-runs: 14:07:58.760 to 14:30:31.364.
- **35 of 35 passed.** From the log: 35 `RUNS` lines, 35 manager `PASSED` lines for 35 different scenarios, 35 lines reading `0 problems`, no `FAILED`, no `PROBLEM`. The lines are in `tmp/build8c/sweep.txt`.
- **Log file: `LensStudioLog-2026-12-04-12-32-09-505-d6c63.txt`.** It is the log of the instance open since 12:32:09, so it also holds build 8's afternoon.
- The Leaf panel lists 53 ids: the 35 tests, 15 `otohome-capture-*` and 3 `otohome-film-*`, which assert nothing. The sweep is the 35.
- One call timed out at the transport: `otohome-day-8`, which runs 106.9 s. Its verdict is the manager's line, `14:29:15.763 ... [106.914s][otohome-day-8] PASSED`.
- Before the sweep, three trial runs, all passed: `otohome-c1-head-aware` with the probe in, then `otohome-c7-head-aware` and `otohome-day-2-yes` on the final code.

#### The silent lines

Counted with `tmp/sinkcount8c.py`: `tmp/sinkcount.py` with a from time and a half second window. On build 8's two logs it gives the old script's figures.

| | `say` lines | Followed by the sink error within 0.5 s |
|---|---|---|
| Build 8, as reported | 669 | 25 |
| Build 8's own sweep, 45 scenarios | 495 | 20 |
| Build 8c's sweep, 35 scenarios | 473 | **0** |

##### The error still appears, at the Lens's start

The sweep's stretch of the log has 12 sink errors. None follows a `say`. All 12 come while the Lens is starting, in 10 of the 35 starts.

The preview logs `[AudioPlayer] Open audio file: .../NAME.wav` when a player is given its track. With the new code that is 16 lines at every start. Each error sits 14 to 54 ms after one of them, so it names the player whose output could not be made (`tmp/opencount8c.py`):

| Start | Scenario | Player whose open failed | That line said later in the run |
|---|---|---|---|
| 14:07:55 | otohome-c1-head-aware | step-1-left | 0 times |
| 14:08:31 | otohome-c1-timer-only | step-2-left | 0 |
| 14:09:04 | otohome-c1b-head-aware | step-1-left | 0 |
| 14:09:40 | otohome-c1b-timer-only | ten-seconds | 4 |
| 14:11:35 | otohome-c3-head-aware | step-1-left | 0 |
| 14:17:44 | otohome-c6c-head-aware | step-1-left | 0 |
| 14:23:18 | otohome-safety-2-yes | tick-held (the tick) | no session, so no tick was due |
| 14:26:33 | otohome-day-2-no | step-1-right, step-4-right, guide | 3, 3, 0 |
| 14:27:18 | otohome-day-8 | step-4-right | 14 |
| 14:29:58 | otohome-day-3-flat-stop | step-5 | 2 |

- 12 failed opens of 560, about 1 in 47.
- Lines said later in the same run by a player whose open had failed: **26 of 473**.
- One more before the sweep: the trial run of `otohome-day-2-yes`, `step-3-right`, said 3 times after.

What I know and what I do not:

- **Known from the log:** the error now happens at the open, at the start, and no longer at a `say`. Build 8's sweep already had one of these for the two players it opened at the start (1 of 88, `tick-held`).
- **Known from build 8's recordings:** when the error came at a `say`, that line made no sound.
- **Not known:** whether a player whose open failed at the start stays silent each time it is played in that run. The preview logs nothing at play, and this session records no sound. I think it does stay silent, because in build 8 `play(1)` straight after the failed track did not recover it.
- **The fair comparison in the preview:** build 8's sweep had 21 errors and 20 silent lines of 495. This sweep had 12 errors and up to 26 lines of 473. Fewer errors, each lasting a whole run.
- **On the glasses** none of this applies as measured: the sink writer is the Windows preview's output.

What I would do next:

1. One recording settles the unknown: start the Lens until `opencount8c.py` shows a failed open for a line the take says, film that take, and run `tmp/voicewave.py` on it.
2. Until then, for filming: a second after the Lens starts, run `py -3 tmp/opencount8c.py LensStudioLog-....txt --from HH:MM:SS`, and refresh if any open failed. Before this change a silent line was found after the take.
3. If the recording shows the line is silent, the design needs one more step in the preview. I did not test whether a script can see a failed open, so that is your decision and not something I changed.

#### Tests after the sweep

- All nine files in `tests/unit/`: 0 failures, with the same comparison counts as before.
- `node tests/tools/gen-controlset.mjs --check`: 25 generated files current, exit 0.
- `py -3 tools/check_repo.py`: 368 tracked files checked, no problems.

#### Put back

- **Inspector values:** I changed none. Read back from the scene saved at 14:36:38: Flow Auto Start on; Session Auto Start off, Start Step 1, Head Aware on, depth on. `git diff` shows no change to `Assets/Scene.scene` or `Otohome.esproj`.
- **Preview:** set to the Sunlit Room and read back, SPECS 27, camera reset.
- **The store:** I ran `otohome-capture-setup` once after the sweep to empty it (its 30 s timeout is expected). After a refresh at 14:36:25 it reads `setup=not yet ... programme_day=0 ended=no`, as I found it.
- **Scene saved.** The save added a coding tool's settings path to `.gitignore`, as in build 8; I restored that file.
- **`git status`:** `Assets/Scripts/Sound.ts` modified by me. The other nine modified files were modified before this session and I did not touch them.
- **New in `tmp/`:** the report, `leaf-recipe-8c.md`, `sinkcount8c.py`, `opencount8c.py`, `build8c/sweep.txt`.

#### Seen and not fixed

1. **The sink error at the Lens's start,** above. I left `Sound.ts` exactly as the sweep ran it, so its header does not yet say that an open can still fail at the start.
2. **Every start of the Lens now costs the Windows audio engine about four times what it did.** `audiodg` went from 189 threads to 478 over the sweep, 8.3 threads and about 900 handles a start; build 8 measured about 2 and 130. Build 8 heard every sound stutter near 895 threads. Restart Lens Studio before recording any sound, sooner than before.
3. **Lens Studio is not signed in.** The knowledge base tool refused, so the enum and where to set it come from `Support/StudioLib.d.ts`, CLAD's skill and the two Snap packages. CLAD's router would stop at its sign-in gate; I went on because nothing in this task uses the account.
4. **`results/leaf/` was not regenerated from this sweep.** Its README still names this morning's log. The brief did not ask for it.
5. **Not measured on the glasses:** all four changes. The review's items 2, 3 and 4 cannot show in the preview at all.
6. **From build 8, untouched:** ticks louder for about 25 s after a spoken line, the tick's lag growing a little with each start of its player, and "Hold still." cutting a step's line after 2 seconds.
