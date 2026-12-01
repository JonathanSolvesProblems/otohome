// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/**
 * Step 4's hold, just done: the ring whole, all thirty grains in it, the line
 * reading "Done."
 */
@component
export class CaptureDone extends Scenario {
  async run(): Promise<void> {
    // Step 4 completes at 107.30 s and its ring stays closed for 1.5 s, so
    // 107.6 s is inside that, with the thirtieth grain's fade over.
    await freezeAt("done", C1_HEAD_AWARE.keyframes, C1_HEAD_AWARE.side, 107.6);
  }
}
