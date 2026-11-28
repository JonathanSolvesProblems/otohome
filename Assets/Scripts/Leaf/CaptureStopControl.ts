// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { Report, answerTheScreens, findFlow } from "./UiRunner";
import { findSession } from "./ScenarioRunner";
import { HOLD_MS, SCENARIO_DAY, say } from "./CaptureCommon";

/**
 * The Stop control beside the ring, during step 2's hold. It only exists while
 * the flow is running a session, so this goes through the whole flow: the
 * safety screens are answered by a pinch, the bed frame is set, and the planted
 * path is replayed and frozen 18 s into the hold.
 */
@component
export class CaptureStopControl extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report("[otohome-leaf] capture stop control");
    await sleep(1000);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);
    flow.useReplayForNextSession(C1_HEAD_AWARE.keyframes, 6, 28.9, true);
    await answerTheScreens(flow, report, "capture");
    const session = findSession();
    while (!session.isFrozen()) {
      await sleep(100);
    }
    say("stop control", 28.9);
    await sleep(HOLD_MS);
  }
}
