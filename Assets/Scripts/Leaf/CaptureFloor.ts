// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/** Step 4's hold, counting: the ring down toward the floor beside the bed. */
@component
export class CaptureFloor extends Scenario {
  async run(): Promise<void> {
    await freezeAt("floor", C1_HEAD_AWARE.keyframes, C1_HEAD_AWARE.side, 98.4);
  }
}
