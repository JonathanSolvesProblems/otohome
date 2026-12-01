// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { MOVED_AT_2, freezeAt } from "./CaptureCommon";

/**
 * The count waits. Position 2, fourteen seconds into its hold, and the face
 * has turned off the ring: the ring and its fourteen grains are dimmed, the
 * line reads "You moved. The count has waited.", and the three grains of the
 * trail point the way back.
 *
 * The face is 23.3 degrees off the ring, which is just past where the rule
 * lets go of a hold (the 20 degree tolerance and its 3 degree margin), toward
 * the lower left, so the ring sits in the upper right corner of the display.
 * The Moved state always has the ring that far from the centre, so part of it
 * is always past the display's edge: this is the most of it there is to see.
 */
@component
export class CaptureCountWaits extends Scenario {
  async run(): Promise<void> {
    // Step 2's count begins at 10.43 s and the head turns away at 24.93 s, so
    // the timer stands at 14.5 s. It is off the ring from 25.32 s. Frozen at
    // 27 s the Moved state has been up for well over a second.
    await freezeAt("count waits", MOVED_AT_2, "right", 27.0);
  }
}
