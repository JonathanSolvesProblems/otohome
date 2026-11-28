// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.
//
// The clinician setup, as a Lens with no memory opens on it, with the left ear
// and two a day chosen: the chosen value in each row carries the heavier
// outline and the veil of Stone inside it that says which one is set
// (visual-spec.md 9).

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, findFlow, pinch } from "./UiRunner";
import { HOLD_MS, SCENARIO_DAY } from "./CaptureCommon";

@component
export class CaptureSetup extends Scenario {
  async run(): Promise<void> {
    const flow = findFlow();
    const report = new Report("[otohome-leaf] capture setup");
    await sleep(1000);
    flow.forgetForScenario(SCENARIO_DAY);
    flow.begin();
    await sleep(500);
    await pinch(flow, "Left", report);
    await pinch(flow, "2", report);
    print(
      "[otohome-leaf] capture setup: card=" +
        flow.cardsNow.shownId +
        " ear=" +
        flow.storeNow.current.ear +
        " sessions_a_day=" +
        flow.storeNow.current.sessionsADay,
    );
    await sleep(HOLD_MS);
  }
}
