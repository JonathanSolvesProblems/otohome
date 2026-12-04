# Build log

Every CLAD session that built, designed or tested Otohome, counted from the sessions' own transcripts. The prompt each session was given is in [PROMPTS.md](PROMPTS.md), word for word.

| When | Session | What it did | Minutes | Tool calls | Lens Studio MCP calls |
|---|---|---|---|---|---|
| 27 Nov, 15:13 | Plan: the design brief (the event's plan-lens skill) | Ran the event's plan-lens interview on the prepared answers, checked the idea against its AR design rules and what the preview can show, and wrote devpost/design-brief.md as a draft with two open questions. | 3 | 12 | 0 |
| 27 Nov, 15:16 | Plan: the brief approved | Recorded the two answers (keep the once-a-day lying-flat question; keep the Stop control's default size and place) and set the brief to approved, which the build sessions require before they start. | 1 | 2 | 0 |
| 27 Nov, 15:17 | Build: the hold loop (stopped by a dialog) | Ported the hold rule to TypeScript and passed the Node test against the reference results (1,297 comparisons, 0 failures; a planted break gave 269). Installing LEAF raised its plugin trust dialog, which blocked every write; the session stopped as its rules said and reported it. | 15 | 88 | 27 |
| 27 Nov, 15:34 | Build: the hold loop, resumed | After the LEAF dialog was answered: cleaned the duplicate imports, found that LEAF 4 imports a package name the project's Interaction Kit 2 does not have (nothing compiled) and paired LEAF 2.1 instead, built the head pose source and the session, walked all five holds in the preview by turning the camera to each target, ran LEAF C1 and C2. | 54 | 244 | 123 |
| 27 Nov, 16:37 | Build: the test backbone and the ablation | A replay clock that runs faster than real time in fixed 1/30 s steps, a freeze for captures, the timer-only mode in the Lens, every path scenario of the control set as a LEAF test in both modes with a results file, and the fixes from an independent code review. | 76 | 199 | 92 |
| 27 Nov, 17:55 | Build: the screens around the hold (stopped by a usage limit) | Read the project and the scene, then stopped after 4 minutes when the account reached its usage limit. It changed nothing; the same prompt ran again once the limit reset. | 4 | 40 | 8 |
| 27 Nov, 20:34 | Build: the screens around the hold | The safety screens and the once-a-day question, calibration looking along the bed, the clinician setup, the record card, the next-session guide for the step that drifted most, memory between sessions, the Stop control, sound, LEAF C8 and C9, and the captures for the project page. | 92 | 401 | 157 |
| 27 Nov, 22:17 | Build: safety fixes from a second code review | A safety Yes and the lying-flat Yes now hold for the day or until the clinician's setup, the local day, double pinches, calibration that needs a level head, the next-session guide using the hold rule's own choice, button styling, a store that cannot stop the Lens, the record over several days, new LEAF tests for every stop card, and the README's preview steps. It reached the account's weekly usage limit while retaking the record card's capture with a drift, after the full suite had passed. | 104 | 512 | 208 |
| 29 Nov, 00:22 | Build: the record card, finished | The record key spaced on one line, the interaction cursor hidden in captures, and the record capture retaken after a session with one drift at position 4; the whole LEAF suite run again. | 49 | 223 | 119 |
| 01 Dec, 08:01 | Build: depth for the ring and the grains | The ring as a tube and the grains as six-sided ear crystals, shaded by the room's up with baked brightness and no added movement, behind a switch; each capture taken both ways for comparison; all 29 LEAF scenarios passed with the new forms. It reached the account's usage limit before its closing report. | 70 | 474 | 237 |
| 01 Dec, 09:24 | Build: the programme's end, my session's path, the spoken lines | Four fixes to the solid forms from a blind comparison; the programme's end (a day without spinning, a week of sessions, the follow-up date) with tests; the Lens side of replaying my recorded session, tried on a synthetic stand-in that was then removed; the spoken lines' playback, silent until the recordings exist; and twelve captures in a lit preview room. It reached the account's usage limit after the captures, before its closing report; every scenario's last run had passed. | 157 | 897 | 462 |
| 01 Dec, 13:12 | Build: fixes from a third code review | The day read again at every answer, so a stop pressed after midnight holds; stops lifted only by an explicit new setup, not by Close then Start; a safety stop shown even when the store cannot be written, and the store trimmed; the tested opening order used by the Lens; past follow-up dates, speech timing, the record's follow-up row; then the whole LEAF suite in one sweep. | 83 | 386 | 172 |
| 03 Dec, 12:52 | Film: the takes for the demo video | Seven real-time takes of the Lens in the preview, picture and sound, recorded from outside Lens Studio while three filming scenarios pressed through the real flow: the count waiting, the setup and safety screens, the four positions and the sit-up, 25 degrees short, the next session's guide, the programme's end, and a hold closing. It found the ticks drifting behind the grains in the preview. | 84 | 880 | 598 |
| 04 Dec, 10:07 | Build: stopped at the first gate | Ran the unit tests and the control-set check before touching the Lens; the check failed because my recorded session had arrived and its C10 scenarios were not generated yet, so it stopped and reported, as its brief says. | 2 | 22 | 0 |
| 04 Dec, 10:12 | Build: the Lens's voice and the tick on time | The fourteen spoken lines (made with ElevenLabs from the words in Words.ts) imported and handed to the Lens, the tick's lag behind the grains measured from the recorded sound, fixed and measured again, and the full LEAF sweep, 45 of 45 (10 of them replayed my own session, withdrawn later with its numbers, which leaves 35). It stopped on the usage limit before filming. | 99 | 668 | 376 |
| 04 Dec, 12:11 | Film: the takes again, with the voice and the on-time tick | Resumed build 8: the five takes with sound filmed again over their old names and measured (sound offset, ticks, every spoken line), a restart of Lens Studio after the preview left 895 audio threads open, and the closing tests (unit tests, the control-set check, LEAF C1, C5 and Stop). | 79 | 552 | 315 |
| 04 Dec, 13:57 | Build: the sound made more dependable | An independent code review's four risks fixed in Sound.ts: one player per spoken line with its clip set once, a line counted as playing until its clip's length has passed, the tick's length read again if it was not ready, and the tick in low-latency mode for the glasses. Then the full LEAF sweep on the changed code, 35 of 35. It found the preview's sound-output error had moved from mid-session to the Lens's start, and said so. | 42 | 239 | 95 |
| | **Counted total** | 17 sessions | 1014 | **5839** | **2989** |

## What the Lens Studio MCP was used for

| MCP tool | Calls |
|---|---|
| `MovePreviewCamera` | 1419 |
| `run_leaf_scenario` | 523 |
| `list_leaf_scenarios` | 391 |
| `PreviewPanelTool` | 264 |
| `RecompileTypeScriptTool` | 91 |
| `RunAndCollectLogsTool` | 62 |
| `ExecuteEditorCode` | 57 |
| `scene-graphql` | 55 |
| `asset-graphql` | 41 |
| `CapturePanelScreenshotTool` | 25 |
| `InjectPreviewGesture` | 21 |
| `VirtualScene` | 13 |
| `open_leaf_panel` | 8 |
| `ListAllPanels` | 4 |
| `ListInstalledPackagesTool` | 3 |
| `QueryLensStudioKnowledgeBase` | 3 |
| `SearchLensStudioAssetLibrary` | 2 |
| `InstallLensStudioPackage` | 2 |
| `SetLensStudioSelection` | 2 |
| `set_leaf_execution_target` | 2 |
| `push_leaf_lens` | 1 |

## CLAD skills and agents the sessions used

| Skill or agent | Uses |
|---|---|
| `general-purpose` | 30 |
| `ls-clad:editor-api` | 6 |
| `general` | 5 |
| `ls-clad:specs-leaf-run-in-preview` | 4 |
| `ls-clad:lens-studio-router` | 2 |
| `ls-clad:specs-leaf-install-packages` | 1 |
| `ls-clad:specs-project-init` | 1 |
| `ls-clad:lens-api` | 1 |
| `ls-clad:specs-leaf-write-scenarios` | 1 |
| `ls-clad:build-sfx` | 1 |
| `ls-clad:mesh-builder-scripting` | 1 |
| `ls-clad:materials` | 1 |
| `ls-clad:specs-audio` | 1 |
| `ls-clad:live-lens-tester` | 1 |
