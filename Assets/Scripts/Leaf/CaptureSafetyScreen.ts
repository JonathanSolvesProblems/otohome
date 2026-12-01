// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { findFlow } from "./UiRunner";
import { SCENARIO_DAY, holdFrame } from "./CaptureCommon";

/** The first safety screen, before every session. */
@component
export class CaptureSafetyScreen extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    await sleep(1000);
    flow.restartForScenario("right", 3, SCENARIO_DAY);
    await sleep(500);
    print("[otohome-leaf] capture safety screen holding: card=" + flow.cardsNow.shownId);
    await holdFrame();
  }
}
