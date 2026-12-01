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
