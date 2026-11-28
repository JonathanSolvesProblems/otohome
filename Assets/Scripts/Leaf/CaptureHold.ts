// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts, and the flow every capture goes through, are in
// CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { C1_HEAD_AWARE } from "./OtohomeControlSet";
import { freezeAt } from "./CaptureCommon";

/** Step 2's hold, twelve seconds in: the ring up and to the right, twelve grains. */
const FREEZE_AT_S = 22;

@component
export class CaptureHold extends Scenario {
  async run(): Promise<void> {
    await freezeAt("hold", C1_HEAD_AWARE.keyframes, C1_HEAD_AWARE.side, FREEZE_AT_S);
  }
}
