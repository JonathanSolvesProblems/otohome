// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureProgramme.ts and CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";
import { holdFrame } from "./CaptureCommon";
import { holding, toTheQuestion } from "./CaptureProgramme";

/** "A day without spinning", on the second day, before the safety screens. */
@component
export class CaptureDayWithoutSpinning extends Scenario {
  async run(): Promise<void> {
    const flow = await toTheQuestion("day without spinning", 3, 1);
    if (flow === null) {
      return;
    }
    // Long enough for the card to be past the moment it ignores a press, so
    // the frame is the card as a person meets it.
    await sleep(600);
    holding("day without spinning", flow);
    await holdFrame();
  }
}
