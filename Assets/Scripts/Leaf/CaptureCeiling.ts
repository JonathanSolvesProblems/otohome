// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/**
 * Step 2's hold, eighteen seconds in: the ring up and to the right on the
 * ceiling, eighteen grains settled, the line reading "12 seconds left."
 */
@component
export class CaptureCeiling extends Scenario {
  async run(): Promise<void> {
    // Step 2's count begins at 10.43 s, so 28.9 s is 18.47 s of hold: eighteen
    // grains all settled, none caught mid-fade, and 12 seconds left.
    await freezeAt("ceiling", C1_HEAD_AWARE.keyframes, C1_HEAD_AWARE.side, 28.9);
  }
}
