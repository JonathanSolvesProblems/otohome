// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/** Step 4's hold, counting: the ring down toward the floor beside the bed. */
@component
export class CaptureFloor extends Scenario {
  async run(): Promise<void> {
    // Step 4's count begins at 77.4 s, so 98.9 s is 21.5 s of hold: twenty-one
    // grains all settled, none caught mid-fade, and 9 seconds left. At 98.4 s
    // the twenty-first grain was on the very frame it appears, and whether it
    // showed came down to how the preview's frames fell.
    await freezeAt("floor", C1_HEAD_AWARE.keyframes, C1_HEAD_AWARE.side, 98.9);
  }
}
