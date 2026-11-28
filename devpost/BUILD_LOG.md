# Build log

Every CLAD session that built, designed or tested Otohome, counted from the sessions' own transcripts. The prompt each session was given is in [PROMPTS.md](PROMPTS.md), word for word.

| When | Session | What it did | Minutes | Tool calls | Lens Studio MCP calls |
|---|---|---|---|---|---|
| 27 Nov, 15:13 | Plan: the design brief (the event's plan-lens skill) | Ran the event's plan-lens interview on the prepared answers, checked the idea against its AR design rules and what the preview can show, and wrote devpost/design-brief.md as a draft with two open questions. | 3 | 12 | 0 |
| 27 Nov, 15:16 | Plan: the brief approved | Recorded the two answers (keep the once-a-day lying-flat question; keep the Stop control's default size and place) and set the brief to approved, which the build sessions require before they start. | 1 | 2 | 0 |
| 27 Nov, 15:17 | Build: the hold loop (stopped by a dialog) | Ported the hold rule to TypeScript and passed the Node test against the reference results (1,297 comparisons, 0 failures; a planted break gave 269). Installing LEAF raised its plugin trust dialog, which blocked every write; the session stopped as its rules said and reported it. | 15 | 88 | 27 |
| 27 Nov, 15:34 | Build: the hold loop, resumed | After the LEAF dialog was answered: cleaned the duplicate imports, built the head pose source and the session, walked all five holds in the preview by turning the camera to each target, ran LEAF C1 and C2. | 54 | 244 | 123 |
| 27 Nov, 16:37 | Build: the test backbone and the ablation | A replay clock that runs faster than real time in fixed 1/30 s steps, a freeze for captures, the timer-only mode in the Lens, every path scenario of the control set as a LEAF test in both modes with a results file, and the fixes from an independent code review. | 76 | 199 | 92 |
| 27 Nov, 17:54 | Build: the screens around the hold (stopped by a usage limit) | Read the project and the scene, then stopped after 4 minutes when the account reached its usage limit. It changed nothing; the same prompt ran again once the limit reset. | 4 | 40 | 8 |
| 27 Nov, 20:34 | Build: the screens around the hold | The safety screens and the once-a-day question, calibration looking along the bed, the clinician setup, the record card, the next-session guide for the step that drifted most, memory between sessions, the Stop control, sound, LEAF C8 and C9, and the captures for the project page. | 92 | 401 | 157 |
| | **Counted total** | 7 sessions | 245 | **986** | **407** |

## What the Lens Studio MCP was used for

| MCP tool | Calls |
|---|---|
| `run_leaf_scenario` | 121 |
| `MovePreviewCamera` | 48 |
| `RecompileTypeScriptTool` | 38 |
| `asset-graphql` | 34 |
| `PreviewPanelTool` | 31 |
| `RunAndCollectLogsTool` | 29 |
| `list_leaf_scenarios` | 28 |
| `ExecuteEditorCode` | 26 |
| `CapturePanelScreenshotTool` | 15 |
| `scene-graphql` | 14 |
| `VirtualScene` | 13 |
| `ListInstalledPackagesTool` | 3 |
| `open_leaf_panel` | 3 |
| `SearchLensStudioAssetLibrary` | 2 |
| `InstallLensStudioPackage` | 2 |

## CLAD skills and agents the sessions used

| Skill or agent | Uses |
|---|---|
| `ls-clad:lens-studio-router` | 1 |
| `ls-clad:specs-leaf-install-packages` | 1 |
| `ls-clad:specs-project-init` | 1 |
| `ls-clad:lens-api` | 1 |
| `ls-clad:editor-api` | 1 |
| `ls-clad:specs-leaf-write-scenarios` | 1 |
| `ls-clad:specs-leaf-run-in-preview` | 1 |
| `ls-clad:build-sfx` | 1 |
