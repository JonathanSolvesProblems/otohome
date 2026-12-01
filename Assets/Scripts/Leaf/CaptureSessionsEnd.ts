// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureProgramme.ts and CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { Report, pinch } from "./UiRunner";
import { holdFrame } from "./CaptureCommon";
import { holding, toTheQuestion } from "./CaptureProgramme";

/** "You can stop the sessions", after "No, not once" on the second day. */
@component
export class CaptureSessionsEnd extends Scenario {
  async run(): Promise<void> {
    const flow = await toTheQuestion("sessions end", 3, 1);
    if (flow === null) {
      return;
    }
    const report = new Report("[otohome-leaf] capture sessions end");
    if (!(await pinch(flow, "No, not once", report))) {
      return;
    }
    await sleep(600);
    holding("sessions end", flow);
    await holdFrame();
  }
}
