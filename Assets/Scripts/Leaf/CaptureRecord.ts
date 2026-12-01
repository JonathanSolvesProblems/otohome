// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, answerTheScreens, findFlow } from "./UiRunner";
import { CAPTURE_SPEED, DRIFT_AT_4, SCENARIO_DAY, holdFrame } from "./CaptureCommon";

/** The record card after a session whose one drift was at step 4. */
@component
export class CaptureRecord extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report("[otohome-leaf] capture record");
    await sleep(1000);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(400);
    flow.useReplayForNextSession(DRIFT_AT_4, CAPTURE_SPEED, 156, true);
    await answerTheScreens(flow, report, "capture");
    while (flow.stageNow !== "record") {
      await sleep(200);
    }
    print("[otohome-leaf] capture record holding: card=" + flow.cardsNow.shownId);
    await holdFrame();
  }
}
