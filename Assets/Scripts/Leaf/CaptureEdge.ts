// A capture, not a test: it holds one frame still so it can be photographed.
// The shared parts are in CaptureCommon.ts.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { freezeAt } from "./CaptureCommon";

/**
 * A session whose step 2 is held 18 degrees off its target, built the way the
 * control set builds its paths: one second sitting still, every move at 60
 * degrees per second. Step 2's target is azimuth 108.879, elevation 41.644. The
 * face here is at the same azimuth and 18 degrees lower, elevation 23.644,
 * which puts the ring 18 degrees above the centre of the view, cut by the
 * view's top edge, with its lower half and the pile of grains still in view.
 * That is inside the 20 degree tolerance, so the count runs. It is a capture
 * path, not a control-set path: nothing is measured against it.
 */
const EDGE_AT_2: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.8536, 108.879, 23.644],
  [41.8536, 108.879, 23.644],
];

/**
 * Step 2's hold, eighteen seconds in, with the ring at the edge of the view:
 * the count runs, eighteen grains are settled, no trail shows, and the line
 * reads "12 seconds left."
 */
@component
export class CaptureEdge extends Scenario {
  async run(): Promise<void> {
    // The count begins half a second after the head arrives at 9.85 s, so
    // 28.9 s is about 18.5 s of hold: eighteen grains settled, none mid-fade.
    await freezeAt("edge", EDGE_AT_2, "right", 28.9);
  }
}
