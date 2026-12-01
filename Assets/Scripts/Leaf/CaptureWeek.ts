// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureProgramme.ts and CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, pinch } from "./UiRunner";
import { holdFrame } from "./CaptureCommon";
import { holding, toTheQuestion } from "./CaptureProgramme";

/**
 * "A week of sessions", after "Yes, it has" on the eighth day. A real week:
 * seven days of two sessions each, so this one takes a couple of minutes to
 * reach its frame.
 */
@component
export class CaptureWeek extends Scenario {
  async run(): Promise<void> {
    const flow = await toTheQuestion("week of sessions", 2, 7);
    if (flow === null) {
      return;
    }
    const report = new Report("[otohome-leaf] capture week of sessions");
    if (!(await pinch(flow, "Yes, it has", report))) {
      return;
    }
    await sleep(600);
    holding("week of sessions", flow);
    await holdFrame();
  }
}
