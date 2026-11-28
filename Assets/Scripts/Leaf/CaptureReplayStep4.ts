// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C2_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/**
 * C2 at step 4, thirty seconds into a hold that never starts: the head is still
 * but 25 degrees short of the target, so the ring is empty.
 */
@component
export class CaptureReplayStep4 extends Scenario {
  async run(): Promise<void> {
    await freezeAt("replay step 4", C2_HEAD_AWARE.keyframes, C2_HEAD_AWARE.side, 105);
  }
}
