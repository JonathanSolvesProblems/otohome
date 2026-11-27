// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: the keyframes and the
// expected outcomes below are copied straight out of that file, which is the
// authority and is not changed by the Lens. Re-run the generator after any
// change to the control set.

export interface StepRange {
  step: number;
  lo: number;
  hi: number;
}

export interface ScenarioExpectation {
  id: string;
  title: string;
  side: string;
  /** [seconds, azimuth, elevation] in the bed frame. */
  keyframes: number[][];
  /** Steps the head-aware rule is expected to complete. */
  completes: number[];
  /** Steps it is expected not to complete. */
  doesNotComplete: number[];
  completeAtS: StepRange[];
  /** The step timer must still be zero at this time. */
  timerZeroUntilS: StepRange[];
  /** Seconds held still but outside the tolerance. */
  stillOffTargetS: StepRange[];
  /** Expected number of drifts mid-hold, by step. */
  drifts: StepRange[];
  sessionComplete: boolean;
}


export const C1: ScenarioExpectation = {
  id: "C1",
  title: "Correct path: every step at its target, still.",
  side: "right",
  keyframes: [
    [0.0, 0.0, 0.0],
    [1.0, 0.0, 0.0],
    [1.75, 45.0, 0.0],
    [8.75, 45.0, 0.0],
    [9.9299, 108.879, 41.644],
    [41.9299, 108.879, 41.644],
    [43.4298, -108.879, 41.644],
    [75.4298, -108.879, 41.644],
    [76.901, -90.0, -45.0],
    [108.901, -90.0, -45.0],
    [110.401, 0.0, 0.0],
    [142.401, 0.0, 0.0],
  ],
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
    {step: 4, lo: 106.9, hi: 107.9},
    {step: 5, lo: 140.4, hi: 141.4},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  sessionComplete: true,
};


export const C2: ScenarioExpectation = {
  id: "C2",
  title: "Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected.",
  side: "right",
  keyframes: [
    [0.0, 0.0, 0.0],
    [1.0, 0.0, 0.0],
    [1.75, 45.0, 0.0],
    [8.75, 45.0, 0.0],
    [9.9299, 108.879, 41.644],
    [41.9299, 108.879, 41.644],
    [43.4298, -108.879, 41.644],
    [75.4298, -108.879, 41.644],
    [76.4844, -96.268, -20.542],
    [136.4844, -96.268, -20.542],
    [136.8177, -91.58, -40.137],
    [171.8177, -91.58, -40.137],
    [173.3378, 0.0, 0.0],
    [205.3378, 0.0, 0.0],
  ],
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
    {step: 4, lo: 166.82, hi: 167.82},
    {step: 5, lo: 203.34, hi: 204.34},
  ],
  timerZeroUntilS: [
    {step: 4, lo: 136.82, hi: 136.82},
  ],
  stillOffTargetS: [
    {step: 4, lo: 60.0, hi: 62.5},
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  sessionComplete: true,
};
