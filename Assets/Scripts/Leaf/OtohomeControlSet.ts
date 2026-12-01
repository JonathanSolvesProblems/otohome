// Generated from devpost/control-set.json (control-set-v1) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: re-run the generator.
// The expected numbers are copied straight out of that file, which is the
// authority and is not changed by the Lens.

/** A low-to-high window on one step's measurement. A fixed value has lo = hi. */
export interface StepRange {
  step: number;
  lo: number;
  hi: number;
}

export interface StepFlag {
  step: number;
  value: boolean;
}

/** The hold timer's value at one session time (the control set's timer_at). */
export interface TimerAt {
  step: number;
  tS: number;
  lo: number;
  hi: number;
}

/**
 * C8: a scenario about what the Lens shows, with no planted path. Its two
 * expectations are prose in the control set, so what is checked is written in
 * Assets/Scripts/Leaf/UiRunner.ts and the prose is printed beside the result.
 */
export interface UiScenarioRun {
  id: string;
  leafId: string;
  title: string;
  side: string;
  mode: string;
  expects: string;
}

/**
 * C9: the next session's extra guide (hold rule 8). It replays the path of the
 * scenario it follows, so the drift it guides on is one the Lens measured, not
 * one typed in. guideStep 0 means no guide is expected.
 */
export interface GuideScenarioRun {
  id: string;
  leafId: string;
  title: string;
  side: string;
  mode: string;
  headAware: boolean;
  /** The scenario whose session is run first, such as "C5". */
  after: string;
  keyframes: number[][];
  endS: number;
  guideStep: number;
  guideDeg: number;
}

/** One scenario run: a planted path, a mode, and what is expected of it. */
export interface ScenarioRun {
  /** The control set's own name for the path, such as "C6a". */
  id: string;
  /** The id LEAF lists it under. */
  leafId: string;
  title: string;
  side: string;
  /** "head-aware" or "timer-only". */
  mode: string;
  headAware: boolean;
  /**
   * The file the path and its expectations were read from: the control set, or
   * for C10 the recorded session's folder.
   */
  source: string;
  /** True for a path that stands in for a recording and is not one. */
  standIn: boolean;
  /** The step the Lens starts at: 1, except for C10, which is replayed a step at a time. */
  startStep: number;
  /** [seconds, azimuth, elevation] in the bed frame. */
  keyframes: number[][];
  /** The last keyframe's time: how long the replay lasts. */
  endS: number;
  /** Steps the mode is expected to complete, and to leave incomplete. */
  completes: number[];
  doesNotComplete: number[];
  completeAtS: StepRange[];
  /** The step's timer must still be zero at this session time. */
  timerZeroUntilS: StepRange[];
  stillOffTargetS: StepRange[];
  /** The seconds the hold timer counted for the step by the end of the path. */
  timerS: StepRange[];
  drifts: StepRange[];
  largestDriftDeg: StepRange[];
  errorAtCompleteDeg: StepRange[];
  /** True where the head must still be moving when the step completes. */
  movingAtComplete: StepFlag[];
  timerAt: TimerAt[];
  /** Null where the control set says nothing about the whole session. */
  sessionComplete: boolean | null;
}

const C1_KEYFRAMES: number[][] = [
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
];

export const C1_HEAD_AWARE: ScenarioRun = {
  id: "C1",
  leafId: "otohome-c1-head-aware",
  title: "Correct path: every step at its target, still.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C1_KEYFRAMES,
  endS: 142.401,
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
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C1_TIMER_ONLY: ScenarioRun = {
  id: "C1",
  leafId: "otohome-c1-timer-only",
  title: "Correct path: every step at its target, still.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C1_KEYFRAMES,
  endS: 142.401,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

const C1B_KEYFRAMES: number[][] = [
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
  [109.3177, -90.0, -20.0],
  [141.3177, -90.0, -20.0],
];

export const C1B_HEAD_AWARE: ScenarioRun = {
  id: "C1b",
  leafId: "otohome-c1b-head-aware",
  title: "Correct path, sitting up facing the side of the bed with the chin 20 degrees down.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C1B_KEYFRAMES,
  endS: 141.3177,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
    {step: 4, lo: 106.9, hi: 107.9},
    {step: 5, lo: 139.32, hi: 140.32},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C1B_TIMER_ONLY: ScenarioRun = {
  id: "C1b",
  leafId: "otohome-c1b-timer-only",
  title: "Correct path, sitting up facing the side of the bed with the chin 20 degrees down.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C1B_KEYFRAMES,
  endS: 141.3177,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

const C2_KEYFRAMES: number[][] = [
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
];

export const C2_HEAD_AWARE: ScenarioRun = {
  id: "C2",
  leafId: "otohome-c2-head-aware",
  title: "Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C2_KEYFRAMES,
  endS: 205.3378,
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
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C2_TIMER_ONLY: ScenarioRun = {
  id: "C2",
  leafId: "otohome-c2-timer-only",
  title: "Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C2_KEYFRAMES,
  endS: 205.3378,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [
    {step: 4, lo: 24.5, hi: 25.5},
  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

const C3_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.8299, 101.474, 39.543],
  [9.9299, 102.824, 37.854],
  [10.0299, 104.739, 36.574],
  [10.1299, 107.023, 35.82],
  [10.2299, 109.467, 35.661],
  [10.3299, 111.862, 36.11],
  [10.4299, 113.994, 37.127],
  [10.5299, 115.662, 38.621],
  [10.6299, 116.679, 40.45],
  [10.7299, 116.89, 42.435],
  [10.8299, 116.198, 44.361],
  [10.9299, 114.599, 46.003],
  [11.0299, 112.229, 47.147],
  [11.1299, 109.377, 47.633],
  [11.2299, 106.452, 47.389],
  [11.3299, 103.88, 46.452],
  [11.4299, 101.999, 44.956],
  [11.5299, 100.997, 43.1],
  [11.6299, 100.911, 41.11],
  [11.7299, 101.673, 39.207],
  [11.8299, 103.141, 37.582],
  [11.9299, 105.139, 36.392],
  [12.0299, 107.469, 35.745],
  [12.1299, 109.92, 35.699],
  [12.2299, 112.282, 36.257],
  [12.3299, 114.343, 37.371],
  [12.4299, 115.904, 38.938],
  [12.5299, 116.782, 40.812],
  [12.6299, 116.832, 42.802],
  [12.7299, 115.969, 44.693],
  [12.8299, 114.213, 46.257],
  [12.9299, 111.727, 47.29],
  [13.0299, 108.829, 47.643],
  [13.1299, 105.938, 47.266],
  [13.2299, 103.472, 46.212],
  [13.3299, 101.745, 44.633],
  [13.4299, 100.913, 42.736],
  [13.5299, 100.992, 40.746],
  [13.6299, 101.896, 38.88],
  [13.7299, 103.476, 37.325],
  [13.8299, 105.551, 36.229],
  [13.9299, 107.919, 35.69],
  [14.0299, 110.37, 35.757],
  [14.1299, 112.692, 36.424],
  [14.2299, 114.675, 37.63],
  [14.3299, 116.123, 39.267],
  [14.4299, 116.857, 41.177],
  [14.5299, 116.742, 43.166],
  [14.6299, 115.709, 45.013],
  [14.7299, 113.801, 46.494],
  [14.8299, 111.211, 47.409],
  [14.9299, 108.281, 47.628],
  [15.0299, 105.439, 47.118],
  [15.1299, 103.091, 45.955],
  [15.2299, 101.521, 44.3],
  [15.3299, 100.86, 42.368],
  [15.4299, 101.101, 40.385],
  [15.5299, 102.142, 38.564],
  [15.6299, 103.829, 37.085],
  [15.7299, 105.973, 36.085],
  [15.8299, 108.372, 35.657],
  [15.9299, 110.815, 35.836],
  [16.0299, 113.09, 36.609],
  [16.1299, 114.989, 37.905],
  [16.2299, 116.317, 39.605],
  [16.3299, 116.903, 41.545],
  [16.4299, 116.621, 43.525],
  [16.5299, 115.418, 45.321],
  [16.6299, 113.365, 46.711],
  [16.7299, 110.683, 47.505],
  [16.8299, 107.736, 47.588],
  [16.9299, 104.957, 46.949],
  [17.0299, 102.736, 45.68],
  [17.1299, 101.329, 43.957],
  [17.2299, 100.839, 41.999],
  [17.3299, 101.237, 40.031],
  [17.4299, 102.411, 38.26],
  [17.5299, 104.196, 36.86],
  [17.6299, 106.404, 35.961],
  [17.7299, 108.827, 35.644],
  [17.8299, 111.255, 35.936],
  [17.9299, 113.475, 36.812],
  [18.0299, 115.283, 38.193],
  [18.1299, 116.486, 39.951],
  [18.2299, 116.919, 41.915],
  [18.3299, 116.467, 43.878],
  [18.4299, 115.098, 45.615],
  [18.5299, 112.907, 46.907],
  [18.6299, 110.145, 47.576],
  [18.7299, 107.196, 47.523],
  [18.8299, 104.495, 46.757],
  [18.9299, 102.409, 45.389],
  [19.0299, 101.169, 43.606],
  [19.1299, 100.848, 41.629],
  [19.2299, 101.4, 39.683],
  [19.3299, 102.7, 37.969],
  [19.4299, 104.579, 36.653],
  [19.5299, 106.842, 35.857],
  [19.6299, 109.282, 35.652],
  [19.7299, 111.687, 36.055],
  [19.8299, 113.846, 37.032],
  [19.9299, 115.556, 38.494],
  [20.0299, 116.628, 40.304],
  [20.1299, 116.905, 42.284],
  [20.2299, 116.283, 44.223],
  [20.3299, 114.75, 45.893],
  [20.4299, 112.43, 47.082],
  [20.5299, 109.601, 47.622],
  [20.6299, 106.666, 47.433],
  [20.7299, 104.054, 46.545],
  [20.8299, 102.112, 45.085],
  [20.9299, 101.04, 43.248],
  [21.0299, 100.887, 41.261],
  [21.1299, 101.588, 39.343],
  [21.2299, 103.009, 37.691],
  [21.3299, 104.974, 36.464],
  [21.4299, 107.286, 35.773],
  [21.5299, 109.735, 35.681],
  [21.6299, 112.111, 36.195],
  [21.7299, 114.202, 37.269],
  [21.8299, 115.808, 38.807],
  [21.9299, 116.743, 40.663],
  [22.0299, 116.859, 42.652],
  [22.1299, 116.066, 44.559],
  [22.2299, 114.374, 46.155],
  [22.3299, 111.934, 47.234],
  [22.4299, 109.053, 47.642],
  [22.5299, 106.146, 47.319],
  [22.6299, 103.636, 46.313],
  [22.7299, 101.845, 44.767],
  [22.8299, 100.943, 42.885],
  [22.9299, 100.955, 40.894],
  [23.0299, 101.802, 39.012],
  [23.1299, 103.337, 37.429],
  [23.2299, 105.381, 36.293],
  [23.3299, 107.734, 35.71],
  [23.4299, 110.186, 35.731],
  [23.5299, 112.525, 36.353],
  [23.6299, 114.541, 37.522],
  [23.7299, 116.036, 39.131],
  [23.8299, 116.83, 41.027],
  [23.9299, 116.783, 43.018],
  [24.0299, 115.819, 44.884],
  [24.1299, 113.972, 46.399],
  [24.2299, 111.424, 47.363],
  [24.3299, 108.505, 47.638],
  [24.4299, 105.641, 47.181],
  [24.5299, 103.244, 46.062],
  [24.6299, 101.609, 44.438],
  [24.7299, 100.878, 42.519],
  [24.8299, 101.053, 40.532],
  [24.9299, 102.039, 38.692],
  [25.0299, 103.683, 37.181],
  [25.1299, 105.799, 36.142],
  [25.2299, 108.187, 35.668],
  [25.3299, 110.634, 35.801],
  [25.4299, 112.928, 36.531],
  [25.5299, 114.863, 37.791],
  [25.6299, 116.24, 39.465],
  [25.7299, 116.888, 41.394],
  [25.8299, 116.674, 43.379],
  [25.9299, 115.541, 45.197],
  [26.0299, 113.546, 46.624],
  [26.1299, 110.9, 47.469],
  [26.2299, 107.958, 47.608],
  [26.3299, 105.152, 47.021],
  [26.4299, 102.878, 45.794],
  [26.5299, 101.404, 44.098],
  [26.6299, 100.844, 42.15],
  [26.7299, 101.178, 40.175],
  [26.8299, 102.298, 38.383],
  [26.9299, 104.044, 36.95],
  [27.0299, 106.227, 36.01],
  [27.1299, 108.641, 35.646],
  [27.2299, 111.076, 35.893],
  [27.3299, 113.319, 36.726],
  [27.4299, 115.165, 38.073],
  [27.5299, 116.42, 39.808],
  [27.6299, 116.916, 41.763],
  [27.7299, 116.534, 43.734],
  [27.8299, 115.233, 45.497],
  [27.9299, 113.097, 46.829],
  [28.0299, 110.366, 47.55],
  [28.1299, 107.416, 47.553],
  [28.2299, 104.681, 46.838],
  [28.3299, 102.539, 45.51],
  [28.4299, 101.231, 43.75],
  [28.5299, 100.84, 41.78],
  [28.6299, 101.33, 39.824],
  [28.7299, 102.579, 38.086],
  [28.8299, 104.421, 36.736],
  [28.9299, 106.662, 35.897],
  [29.0299, 109.096, 35.646],
  [29.1299, 111.511, 36.004],
  [29.2299, 113.696, 36.94],
  [29.3299, 115.447, 38.369],
  [29.4299, 116.573, 40.159],
  [29.5299, 116.914, 42.133],
  [29.6299, 116.362, 44.083],
  [29.7299, 114.896, 45.782],
  [29.8299, 112.627, 47.013],
  [29.9299, 109.824, 47.606],
  [30.0299, 106.882, 47.473],
  [30.1299, 104.231, 46.634],
  [30.2299, 102.23, 45.211],
  [30.3299, 101.089, 43.395],
  [30.4299, 100.867, 41.411],
  [30.5299, 101.508, 39.481],
  [30.6299, 102.88, 37.803],
  [30.7299, 104.811, 36.539],
  [30.8299, 107.103, 35.805],
  [30.9299, 109.55, 35.666],
  [31.0299, 111.939, 36.135],
  [31.1299, 114.059, 37.17],
  [31.2299, 115.707, 38.678],
  [31.3299, 116.7, 40.516],
  [31.4299, 116.882, 42.502],
  [31.5299, 116.158, 44.422],
  [31.6299, 114.531, 46.05],
  [31.7299, 112.139, 47.175],
  [31.8299, 109.278, 47.637],
  [31.9299, 106.357, 47.369],
  [32.0299, 103.804, 46.41],
  [32.1299, 101.951, 44.898],
  [32.2299, 100.979, 43.034],
  [32.3299, 100.924, 41.044],
  [32.4299, 101.711, 39.146],
  [32.5299, 103.201, 37.534],
  [32.6299, 105.213, 36.361],
  [32.7299, 107.55, 35.734],
  [32.8299, 110.002, 35.708],
  [32.9299, 112.357, 36.286],
  [33.0299, 114.405, 37.417],
  [33.1299, 115.945, 38.997],
  [33.2299, 116.798, 40.878],
  [33.3299, 116.818, 42.869],
  [33.4299, 115.924, 44.752],
  [33.5299, 114.14, 46.302],
  [33.6299, 111.634, 47.313],
  [33.7299, 108.729, 47.643],
  [33.8299, 105.846, 47.241],
  [33.9299, 103.401, 46.167],
  [34.0299, 101.702, 44.574],
  [34.1299, 100.901, 42.669],
  [34.2299, 101.009, 40.68],
  [34.3299, 101.939, 38.822],
  [34.4299, 103.539, 37.28],
  [34.5299, 105.627, 36.201],
  [34.6299, 108.001, 35.683],
  [34.7299, 110.451, 35.77],
  [34.8299, 112.765, 36.456],
  [34.9299, 114.734, 37.679],
  [35.0299, 116.16, 39.328],
  [35.1299, 116.868, 41.244],
  [35.2299, 116.722, 43.232],
  [35.3299, 115.658, 45.07],
  [35.4299, 113.723, 46.535],
  [35.5299, 111.115, 47.429],
  [35.6299, 108.181, 47.623],
  [35.7299, 105.35, 47.089],
  [35.8299, 103.024, 45.906],
  [35.9299, 101.484, 44.238],
  [36.0299, 100.854, 42.301],
  [36.1299, 101.123, 40.32],
  [36.2299, 102.189, 38.508],
  [36.3299, 103.894, 37.043],
  [36.4299, 106.051, 36.061],
  [36.5299, 108.455, 35.653],
  [36.6299, 110.896, 35.853],
  [36.7299, 113.161, 36.644],
  [36.8299, 115.044, 37.956],
  [36.9299, 116.35, 39.667],
  [37.0299, 116.908, 41.612],
  [37.1299, 116.595, 43.59],
  [37.2299, 115.362, 45.376],
  [37.3299, 113.283, 46.748],
  [37.4299, 110.585, 47.52],
  [37.5299, 107.637, 47.578],
  [37.6299, 104.871, 46.915],
  [37.7299, 102.674, 45.628],
  [37.8299, 101.298, 43.894],
  [37.9299, 100.838, 41.931],
  [38.0299, 101.264, 39.967],
  [38.1299, 102.462, 38.206],
  [38.2299, 104.265, 36.821],
  [38.3299, 106.483, 35.941],
  [38.4299, 108.91, 35.644],
  [38.5299, 111.334, 35.956],
  [38.6299, 113.544, 36.85],
  [38.7299, 115.334, 38.247],
  [38.8299, 116.514, 40.015],
  [38.9299, 116.919, 41.982],
  [39.0299, 116.436, 43.941],
  [39.1299, 115.037, 45.667],
  [39.2299, 112.822, 46.94],
  [39.3299, 110.046, 47.586],
  [39.4299, 107.099, 47.509],
  [39.5299, 104.413, 46.72],
  [39.6299, 102.353, 45.335],
  [39.7299, 101.143, 43.541],
  [39.8299, 100.853, 41.562],
  [39.9299, 101.432, 39.62],
  [40.0299, 102.755, 37.917],
  [40.1299, 104.65, 36.617],
  [40.2299, 106.922, 35.84],
  [40.3299, 109.364, 35.655],
  [40.4299, 111.765, 36.079],
  [40.5299, 113.912, 37.074],
  [40.6299, 115.603, 38.55],
  [40.7299, 116.651, 40.369],
  [40.8299, 116.899, 42.351],
  [40.9299, 116.246, 44.285],
  [41.0299, 114.683, 45.942],
  [41.1299, 112.341, 47.111],
  [41.2299, 109.502, 47.627],
  [41.3299, 106.57, 47.414],
  [41.4299, 103.976, 46.504],
  [41.5299, 102.061, 45.028],
  [41.6299, 101.02, 43.182],
  [41.7299, 100.897, 41.194],
  [41.8299, 101.625, 39.282],
  [41.9299, 103.068, 37.642],
  [42.0299, 105.047, 36.432],
  [42.1299, 107.367, 35.76],
  [42.2299, 109.818, 35.688],
  [42.3299, 112.187, 36.222],
  [42.4299, 114.265, 37.314],
  [42.5299, 115.851, 38.865],
  [42.6299, 116.761, 40.729],
  [42.7299, 116.848, 42.719],
  [42.8299, 116.023, 44.619],
  [42.9299, 114.303, 46.201],
  [43.0299, 111.842, 47.259],
  [43.1299, 108.953, 47.643],
  [43.2299, 106.053, 47.296],
  [43.3299, 103.563, 46.269],
  [43.4299, 101.8, 44.708],
  [43.5299, 100.929, 42.819],
  [43.6299, 100.971, 40.828],
  [43.7299, 101.843, 38.953],
  [43.8299, 103.399, 37.382],
  [43.9299, 105.457, 36.264],
  [44.0299, 107.816, 35.701],
  [44.1299, 110.268, 35.742],
  [44.2299, 112.599, 36.384],
  [44.3299, 114.601, 37.57],
  [44.4299, 116.075, 39.191],
  [44.5299, 116.843, 41.094],
  [44.6299, 116.765, 43.084],
  [44.7299, 115.77, 44.942],
  [44.8299, 113.896, 46.442],
  [44.9299, 111.329, 47.384],
  [45.0299, 108.405, 47.634],
  [45.1299, 105.551, 47.154],
  [45.2299, 103.175, 46.015],
  [45.3299, 101.569, 44.377],
  [45.4299, 100.869, 42.452],
  [45.5299, 101.073, 40.467],
  [45.6299, 102.084, 38.635],
  [45.7299, 103.747, 37.138],
  [45.8299, 105.876, 36.116],
  [45.9299, 108.269, 35.662],
  [46.0299, 110.715, 35.817],
  [46.1299, 113.0, 36.565],
  [46.2299, 114.919, 37.841],
  [46.3299, 116.275, 39.527],
  [46.4299, 116.895, 41.461],
  [46.5299, 116.651, 43.444],
  [46.6299, 115.487, 45.252],
  [46.7299, 113.466, 46.663],
  [46.8299, 110.803, 47.485],
  [46.9299, 107.859, 47.6],
  [47.0299, 105.065, 46.989],
  [47.1299, 102.814, 45.744],
  [47.2299, 101.37, 44.036],
  [47.3299, 100.841, 42.083],
  [47.4299, 101.203, 40.111],
  [47.5299, 102.348, 38.328],
  [47.6299, 104.112, 36.91],
  [47.7299, 106.305, 35.988],
  [47.8299, 108.724, 35.645],
  [47.9299, 111.155, 35.911],
  [48.0299, 113.389, 36.764],
  [48.1299, 115.218, 38.126],
  [48.2299, 116.45, 39.872],
  [48.3299, 116.918, 41.831],
  [48.4299, 116.505, 43.798],
  [48.5299, 115.173, 45.55],
  [48.6299, 113.013, 46.864],
  [48.7299, 110.268, 47.562],
  [48.8299, 107.318, 47.54],
  [48.9299, 104.598, 46.803],
  [49.0299, 102.481, 45.457],
  [49.1299, 101.202, 43.686],
  [49.2299, 100.843, 41.713],
  [49.3299, 101.36, 39.761],
  [49.4299, 102.632, 38.034],
  [49.5299, 104.491, 36.699],
  [49.6299, 106.742, 35.879],
  [49.7299, 109.179, 35.648],
  [49.8299, 111.59, 36.026],
  [81.8299, 111.59, 36.026],
  [83.3958, -108.879, 41.644],
  [115.3958, -108.879, 41.644],
  [116.867, -90.0, -45.0],
  [148.867, -90.0, -45.0],
  [150.367, 0.0, 0.0],
  [182.367, 0.0, 0.0],
];

export const C3_HEAD_AWARE: ScenarioRun = {
  id: "C3",
  leafId: "otohome-c3-head-aware",
  title: "Step 2 inside the cone (6 degrees off) but circling at 20 degrees per second for 40 s; then still.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C3_KEYFRAMES,
  endS: 182.367,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 79.83, hi: 80.83},
    {step: 3, lo: 113.4, hi: 114.4},
    {step: 4, lo: 146.87, hi: 147.87},
    {step: 5, lo: 180.37, hi: 181.37},
  ],
  timerZeroUntilS: [
    {step: 2, lo: 49.83, hi: 49.83},
  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C3_TIMER_ONLY: ScenarioRun = {
  id: "C3",
  leafId: "otohome-c3-timer-only",
  title: "Step 2 inside the cone (6 degrees off) but circling at 20 degrees per second for 40 s; then still.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C3_KEYFRAMES,
  endS: 182.367,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [
    {step: 2, value: true},
  ],
  timerAt: [

  ],
  sessionComplete: true,
};

const C4_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.3465, 72.125, 24.301],
  [54.3465, 72.125, 24.301],
];

export const C4_HEAD_AWARE: ScenarioRun = {
  id: "C4",
  leafId: "otohome-c4-head-aware",
  title: "Step 2 held still 35 degrees off for 45 s.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C4_KEYFRAMES,
  endS: 54.3465,
  completes: [1],
  doesNotComplete: [2],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
  ],
  timerZeroUntilS: [
    {step: 2, lo: 54.35, hi: 54.35},
  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

export const C4_TIMER_ONLY: ScenarioRun = {
  id: "C4",
  leafId: "otohome-c4-timer-only",
  title: "Step 2 held still 35 degrees off for 45 s.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C4_KEYFRAMES,
  endS: 54.3465,
  completes: [1, 2],
  doesNotComplete: [3],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [
    {step: 2, lo: 34.5, hi: 35.5},
  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

const C5_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [41.9299, 108.879, 41.644],
  [43.4298, -108.879, 41.644],
  [58.4298, -108.879, 41.644],
  [58.9298, -141.92, 65.19],
  [63.9298, -141.92, 65.19],
  [64.4298, -108.879, 41.644],
  [84.4298, -108.879, 41.644],
  [85.901, -90.0, -45.0],
  [117.901, -90.0, -45.0],
  [119.401, 0.0, 0.0],
  [151.401, 0.0, 0.0],
];

export const C5_HEAD_AWARE: ScenarioRun = {
  id: "C5",
  leafId: "otohome-c5-head-aware",
  title: "Step 3 on target 15 s, 30 degrees off for 5 s, back on target.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C5_KEYFRAMES,
  endS: 151.401,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 79.43, hi: 80.93},
    {step: 4, lo: 115.9, hi: 116.9},
    {step: 5, lo: 149.4, hi: 150.4},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 1.0, hi: 1.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [
    {step: 3, lo: 29.5, hi: 30.5},
  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [
    {step: 3, tS: 61.43, lo: 14.0, hi: 15.5},
  ],
  sessionComplete: true,
};

export const C5_TIMER_ONLY: ScenarioRun = {
  id: "C5",
  leafId: "otohome-c5-timer-only",
  title: "Step 3 on target 15 s, 30 degrees off for 5 s, back on target.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C5_KEYFRAMES,
  endS: 151.401,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

const C6A_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [41.9299, 108.879, 41.644],
  [43.4298, -108.879, 41.644],
  [75.4298, -108.879, 41.644],
  [76.5844, -95.046, -26.437],
  [111.5844, -95.046, -26.437],
];

export const C6A_HEAD_AWARE: ScenarioRun = {
  id: "C6a",
  leafId: "otohome-c6a-head-aware",
  title: "Step 4 held still 19 degrees off for 35 s (tolerance 20).",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6A_KEYFRAMES,
  endS: 111.5844,
  completes: [1, 2, 3, 4],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
    {step: 4, lo: 106.58, hi: 107.58},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

export const C6A_TIMER_ONLY: ScenarioRun = {
  id: "C6a",
  leafId: "otohome-c6a-timer-only",
  title: "Step 4 held still 19 degrees off for 35 s (tolerance 20).",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6A_KEYFRAMES,
  endS: 111.5844,
  completes: [1, 2, 3, 4],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [
    {step: 4, lo: 18.5, hi: 19.5},
  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

const C6B_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [41.9299, 108.879, 41.644],
  [43.4298, -108.879, 41.644],
  [75.4298, -108.879, 41.644],
  [76.551, -95.466, -24.473],
  [111.551, -95.466, -24.473],
];

export const C6B_HEAD_AWARE: ScenarioRun = {
  id: "C6b",
  leafId: "otohome-c6b-head-aware",
  title: "Step 4 held still 21 degrees off for 35 s (tolerance 20).",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6B_KEYFRAMES,
  endS: 111.551,
  completes: [1, 2, 3],
  doesNotComplete: [4],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
  ],
  timerZeroUntilS: [
    {step: 4, lo: 111.55, hi: 111.55},
  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

export const C6B_TIMER_ONLY: ScenarioRun = {
  id: "C6b",
  leafId: "otohome-c6b-timer-only",
  title: "Step 4 held still 21 degrees off for 35 s (tolerance 20).",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6B_KEYFRAMES,
  endS: 111.551,
  completes: [1, 2, 3, 4],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [
    {step: 4, lo: 20.5, hi: 21.5},
  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

const C6C_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, 45.0, 0.0],
  [8.75, 45.0, 0.0],
  [9.9299, 108.879, 41.644],
  [41.9299, 108.879, 41.644],
  [43.4298, -108.879, 41.644],
  [75.4298, -108.879, 41.644],
  [76.5844, -95.046, -26.437],
  [86.5844, -95.046, -26.437],
  [86.6344, -95.671, -23.491],
  [96.6344, -95.671, -23.491],
  [96.6844, -95.046, -26.437],
  [111.6844, -95.046, -26.437],
];

export const C6C_HEAD_AWARE: ScenarioRun = {
  id: "C6c",
  leafId: "otohome-c6c-head-aware",
  title: "Step 4 on target at 19 degrees off, eases out to 22 for 10 s (inside the 3 degree margin), back to 19.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6C_KEYFRAMES,
  endS: 111.6844,
  completes: [1, 2, 3, 4],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 6.75, hi: 7.75},
    {step: 2, lo: 39.93, hi: 40.93},
    {step: 3, lo: 73.43, hi: 74.43},
    {step: 4, lo: 106.58, hi: 107.58},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [
    {step: 4, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

export const C6C_TIMER_ONLY: ScenarioRun = {
  id: "C6c",
  leafId: "otohome-c6c-timer-only",
  title: "Step 4 on target at 19 degrees off, eases out to 22 for 10 s (inside the 3 degree margin), back to 19.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C6C_KEYFRAMES,
  endS: 111.6844,
  completes: [1, 2, 3, 4],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: false,
};

const C7_KEYFRAMES: number[][] = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [1.75, -45.0, 0.0],
  [8.75, -45.0, 0.0],
  [9.9299, -108.879, 41.644],
  [41.9299, -108.879, 41.644],
  [43.4298, 108.879, 41.644],
  [75.4298, 108.879, 41.644],
  [76.901, 90.0, -45.0],
  [108.901, 90.0, -45.0],
  [110.401, 0.0, 0.0],
  [142.401, 0.0, 0.0],
];

export const C7_HEAD_AWARE: ScenarioRun = {
  id: "C7",
  leafId: "otohome-c7-head-aware",
  title: "Left ear: the correct path with the side set to left.",
  side: "left",
  mode: "head-aware",
  headAware: true,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C7_KEYFRAMES,
  endS: 142.401,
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
  timerS: [
  ],
  drifts: [
    {step: 1, lo: 0.0, hi: 0.0},
    {step: 2, lo: 0.0, hi: 0.0},
    {step: 3, lo: 0.0, hi: 0.0},
    {step: 4, lo: 0.0, hi: 0.0},
    {step: 5, lo: 0.0, hi: 0.0},
  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C7_TIMER_ONLY: ScenarioRun = {
  id: "C7",
  leafId: "otohome-c7-timer-only",
  title: "Left ear: the correct path with the side set to left.",
  side: "left",
  mode: "timer-only",
  headAware: false,
  source: "devpost/control-set.json",
  standIn: false,
  startStep: 1,
  keyframes: C7_KEYFRAMES,
  endS: 142.401,
  completes: [1, 2, 3, 4, 5],
  doesNotComplete: [],
  completeAtS: [
    {step: 1, lo: 5.0, hi: 5.25},
    {step: 2, lo: 35.0, hi: 35.25},
    {step: 3, lo: 65.0, hi: 65.25},
    {step: 4, lo: 95.0, hi: 95.25},
    {step: 5, lo: 125.0, hi: 125.25},
  ],
  timerZeroUntilS: [

  ],
  stillOffTargetS: [

  ],
  timerS: [
  ],
  drifts: [

  ],
  largestDriftDeg: [

  ],
  errorAtCompleteDeg: [

  ],
  movingAtComplete: [

  ],
  timerAt: [

  ],
  sessionComplete: true,
};

export const C8_UI: UiScenarioRun = {
  id: "C8",
  leafId: "otohome-c8-ui",
  title: "Safety check: yes to any emergency question.",
  side: "right",
  mode: "both-modes",
  expects: "The session stops before step 1, the urgent-care message shows, no target appears.",
};

export const C9_HEAD_AWARE: GuideScenarioRun = {
  id: "C9",
  leafId: "otohome-c9-head-aware",
  title: "Next session after C5: the step that drifted most carries the extra guide.",
  side: "right",
  mode: "head-aware",
  headAware: true,
  after: "C5",
  keyframes: C5_KEYFRAMES,
  endS: 151.401,
  guideStep: 3,
  guideDeg: 30,
};

export const C9_TIMER_ONLY: GuideScenarioRun = {
  id: "C9",
  leafId: "otohome-c9-timer-only",
  title: "Next session after C5: the step that drifted most carries the extra guide.",
  side: "right",
  mode: "timer-only",
  headAware: false,
  after: "C5",
  keyframes: C5_KEYFRAMES,
  endS: 151.401,
  guideStep: 0,
  guideDeg: 0,
};

