// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C5_HEAD_AWARE } from "./OtohomeControlSet";
import { Report, answerTheScreens, findFlow, pinch } from "./UiRunner";
import { findSession } from "./ScenarioRunner";
import { HOLD_MS, SCENARIO_DAY, say } from "./CaptureCommon";

/**
 * Session 2 at the step that drifted last time, with the trail of grains and
 * the line "Last time you drifted here." The first session is C5, whose drift
 * is 30 degrees at step 3, and "Skip ahead" is pressed the way a person
 * presses it.
 */
@component
export class CaptureNextSessionGuide extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report("[otohome-leaf] capture guide");
    await sleep(1000);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);

    flow.useReplayForNextSession(C5_HEAD_AWARE.keyframes, 12, C5_HEAD_AWARE.endS + 4, true);
    await answerTheScreens(flow, report, "capture session 1");
    while (flow.stageNow !== "record") {
      await sleep(200);
    }
    await pinch(flow, "Skip ahead to 2:00 p.m.", report);

    // Step 2 completes about 40.3 s and its ring closes over the next 1.75 s,
    // so step 3's ring is on screen from about 42.05 s; the head reaches it at
    // 43.4 s. Frozen at 42.6 s the extra guide is up and the face is still off.
    flow.useReplayForNextSession(C5_HEAD_AWARE.keyframes, 6, 42.6, true);
    await answerTheScreens(flow, report, "capture session 2");
    const session = findSession();
    while (!session.isFrozen()) {
      await sleep(100);
    }
    say("next session guide", 42.6);
    await sleep(HOLD_MS);
  }
}
