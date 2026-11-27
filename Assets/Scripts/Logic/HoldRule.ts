// The Otohome hold rule, ported from tools/holdrule/hold_rule.py with the same
// numbers and the same decisions. tools/holdrule/golden.json holds the reference
// rule's per-step results, and tests/unit/holdrule.test.mjs compares this port
// against them.
//
// Bed frame (left-handed): +x the person's right at the start, +y up, +z toward
// the foot of the bed. A face direction is a unit vector in that frame.
// azimuth = atan2(x, z), right positive; elevation = asin(y), up positive.
//
// This file uses only TypeScript that erases to JavaScript and touches no Lens
// Studio global, so Node can run it directly and the Lens can import it.

export const EPS = 1e-9;

export type Vec3 = [number, number, number];

// ---------------------------------------------------------------- vectors

export function unit(v: readonly number[]): Vec3 {
  const n = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (n < EPS) {
    throw new Error("zero-length direction");
  }
  return [v[0] / n, v[1] / n, v[2] / n];
}

/** Angle between two unit vectors, degrees. The atan2 form stays accurate near 0 and 180. */
export function angleDeg(a: readonly number[], b: readonly number[]): number {
  const cx = a[1] * b[2] - a[2] * b[1];
  const cy = a[2] * b[0] - a[0] * b[2];
  const cz = a[0] * b[1] - a[1] * b[0];
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return toDegrees(Math.atan2(Math.sqrt(cx * cx + cy * cy + cz * cz), dot));
}

/** Azimuth (from +z toward +x) and elevation (above horizontal), degrees. */
export function azEl(v: readonly number[]): [number, number] {
  return [
    toDegrees(Math.atan2(v[0], v[2])),
    toDegrees(Math.asin(Math.max(-1, Math.min(1, v[1])))),
  ];
}

export function dirFromAzEl(azDeg: number, elDeg: number): Vec3 {
  const az = toRadians(azDeg);
  const el = toRadians(elDeg);
  return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
}

/** Great-circle interpolation from a (s = 0) to b (s = 1). s may lie outside 0 to 1. */
export function slerp(a: readonly number[], b: readonly number[], s: number): Vec3 {
  const w = toRadians(angleDeg(a, b));
  if (w < 1e-9) {
    return [a[0], a[1], a[2]];
  }
  const k = Math.sin(w);
  if (k < 1e-9) {
    throw new Error("slerp between opposite directions is undefined");
  }
  const ka = Math.sin((1 - s) * w) / k;
  const kb = Math.sin(s * w) / k;
  return unit([
    ka * a[0] + kb * b[0],
    ka * a[1] + kb * b[1],
    ka * a[2] + kb * b[2],
  ]);
}

/** The direction deg degrees from a along the great circle toward b. */
export function toward(a: readonly number[], b: readonly number[], deg: number): Vec3 {
  const total = angleDeg(a, b);
  if (total < 1e-9) {
    throw new Error("toward() needs two different directions");
  }
  return slerp(a, b, deg / total);
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

// ---------------------------------------------------------------- the steps

/** One row of devpost/epley-targets.json, as Targets.ts holds it. */
export interface StepRow {
  step: number;
  name: string;
  face_dir?: number[];
  crown_dir?: number[];
  azimuth_deg: number;
  elevation_deg: number;
  tolerance_deg: number;
  check?: string;
  hold_s: number;
  sources?: string[];
}

export interface Params {
  hysteresis_deg: number;
  still_deg_s: number;
  still_window_s: number;
}

export const DEFAULT_PARAMS: Params = {
  hysteresis_deg: 3.0,
  still_deg_s: 10.0,
  still_window_s: 0.5,
};

export class Step {
  step: number;
  name: string;
  faceDir: Vec3;
  crownDir: Vec3 | null;
  azimuthDeg: number;
  elevationDeg: number;
  toleranceDeg: number;
  holdS: number;
  check: string;

  constructor(row: StepRow) {
    this.step = Math.round(row.step);
    this.name = row.name;
    this.faceDir = row.face_dir
      ? unit(row.face_dir)
      : dirFromAzEl(row.azimuth_deg, row.elevation_deg);
    this.crownDir = row.crown_dir ? unit(row.crown_dir) : null;
    this.azimuthDeg = row.azimuth_deg;
    this.elevationDeg = row.elevation_deg;
    this.toleranceDeg = row.tolerance_deg;
    this.holdS = row.hold_s;
    this.check = row.check === undefined ? "direction" : row.check;
  }

  /** direction check: the angle to the target. elevation check (step 5): the elevation gap. */
  errorDeg(f: readonly number[]): number {
    if (this.check === "elevation") {
      return Math.abs(azEl(f)[1] - this.elevationDeg);
    }
    return angleDeg(f, this.faceDir);
  }
}

export function stepsFromRows(rows: readonly StepRow[]): Step[] {
  return rows.map((row) => new Step(row));
}

// ---------------------------------------------------------------- the log

export interface Drift {
  start_s: number;
  end_s: number | null;
  largest_deg: number;
}

export class StepLog {
  step: number;
  startedS: number;
  completedS: number | null = null;
  timerS = 0;
  /** The first frame on which the timer ran. */
  holdStartedS: number | null = null;
  /** Still, but outside the tolerance. */
  stillOffTargetS = 0;
  /** Moving, on target or not. */
  movingS = 0;
  drifts: Drift[] = [];
  errorAtCompleteDeg: number | null = null;
  stillAtComplete: boolean | null = null;
  /** The sum of error * dt while the timer ran. */
  errorTime = 0;

  constructor(step: number, startedS: number) {
    this.step = step;
    this.startedS = startedS;
  }

  get timeToCompleteS(): number | null {
    return this.completedS === null ? null : this.completedS - this.startedS;
  }

  get meanErrorDeg(): number | null {
    return this.timerS <= 0 ? null : this.errorTime / this.timerS;
  }

  get largestDriftDeg(): number | null {
    let best: number | null = null;
    for (const d of this.drifts) {
      if (best === null || d.largest_deg > best) {
        best = d.largest_deg;
      }
    }
    return best;
  }

  /** The same keys as the reference rule's as_dict(), unrounded. */
  toPlain(): Record<string, unknown> {
    return {
      step: this.step,
      started_s: this.startedS,
      completed_s: this.completedS,
      time_to_complete_s: this.timeToCompleteS,
      timer_s: this.timerS,
      hold_started_s: this.holdStartedS,
      still_off_target_s: this.stillOffTargetS,
      moving_s: this.movingS,
      mean_error_deg: this.meanErrorDeg,
      drifts: this.drifts.map((d) => ({
        start_s: d.start_s,
        end_s: d.end_s,
        largest_deg: d.largest_deg,
      })),
      largest_drift_deg: this.largestDriftDeg,
      error_at_complete_deg: this.errorAtCompleteDeg,
      still_at_complete: this.stillAtComplete,
    };
  }
}

// ---------------------------------------------------------------- the rule

export interface Frame {
  t: number;
  step: number | null;
  error_deg: number | null;
  on_target: boolean;
  still: boolean;
  running: boolean;
  timer_s: number | null;
  completed_step: number | null;
}

interface Sample {
  t: number;
  f: Vec3;
}

export class HoldRule {
  steps: Step[];
  params: Params;
  headAware: boolean;
  logs: StepLog[] = [];

  private index: number;
  private history: Sample[] = [];
  private historyHead = 0;
  private lastT: number | null = null;
  private onTargetNow = false;
  private openDrift: Drift | null = null;

  constructor(
    steps: readonly Step[],
    params?: Params | null,
    headAware = true,
    startStep?: number | null,
  ) {
    this.steps = steps.slice();
    this.params = params ? params : DEFAULT_PARAMS;
    this.headAware = headAware;
    if (startStep === undefined || startStep === null) {
      this.index = 0;
    } else {
      const found = this.steps.findIndex((s) => s.step === startStep);
      if (found < 0) {
        throw new Error("start step " + String(startStep) + " is not in the step list");
      }
      this.index = found;
    }
  }

  get complete(): boolean {
    return this.index >= this.steps.length;
  }

  get current(): Step | null {
    return this.complete ? null : this.steps[this.index];
  }

  private isOnTarget(step: Step, e: number, wasOn: boolean): boolean {
    return e <= step.toleranceDeg + (wasOn ? this.params.hysteresis_deg : 0);
  }

  /** True when f is close to the face direction one window ago. */
  private isStill(t: number, f: Vec3): boolean {
    const w = this.params.still_window_s;
    this.history.push({ t: t, f: f });
    const tBack = t - w;
    if (this.history[this.historyHead].t > tBack + EPS) {
      return false; // not enough history yet
    }
    while (
      this.history.length - this.historyHead >= 2 &&
      this.history[this.historyHead + 1].t <= tBack + EPS
    ) {
      this.historyHead += 1;
    }
    if (this.historyHead > 4096) {
      this.history = this.history.slice(this.historyHead);
      this.historyHead = 0;
    }
    const first = this.history[this.historyHead];
    const second =
      this.history.length - this.historyHead >= 2 ? this.history[this.historyHead + 1] : null;
    let past: Vec3;
    if (second !== null && second.t > first.t + EPS) {
      const s = Math.min(1, Math.max(0, (tBack - first.t) / (second.t - first.t)));
      past = angleDeg(first.f, second.f) < 179 ? slerp(first.f, second.f, s) : first.f;
    } else {
      past = first.f;
    }
    return angleDeg(past, f) < this.params.still_deg_s * w;
  }

  /** Feed it (time, face direction in the bed frame) once per frame. */
  update(t: number, face: readonly number[]): Frame {
    const f = unit(face);
    let dt = this.lastT === null ? 0 : t - this.lastT;
    if (dt < -EPS) {
      throw new Error("time went backwards");
    }
    this.lastT = t;
    const still = this.isStill(t, f);

    if (this.complete) {
      return {
        t: t,
        step: null,
        error_deg: null,
        on_target: false,
        still: still,
        running: false,
        timer_s: null,
        completed_step: null,
      };
    }

    const step = this.steps[this.index];
    if (this.logs.length === 0) {
      this.logs.push(new StepLog(step.step, t));
      dt = 0; // nothing before the first frame counts
    }
    const log = this.logs[this.logs.length - 1];

    const e = step.errorDeg(f);
    const wasOn = this.onTargetNow;
    this.onTargetNow = this.isOnTarget(step, e, wasOn);

    let running: boolean;
    if (this.headAware) {
      running = this.onTargetNow && still;
      if (this.openDrift === null && wasOn && !this.onTargetNow && log.timerS > 0) {
        this.openDrift = { start_s: t, end_s: null, largest_deg: e };
        log.drifts.push(this.openDrift);
      }
      if (this.openDrift !== null) {
        if (this.onTargetNow) {
          this.openDrift.end_s = t;
          this.openDrift = null;
        } else {
          this.openDrift.largest_deg = Math.max(this.openDrift.largest_deg, e);
        }
      }
    } else {
      running = true;
    }

    if (running) {
      if (log.holdStartedS === null) {
        log.holdStartedS = t;
      }
      log.timerS += dt;
      log.errorTime += e * dt;
    } else if (still) {
      log.stillOffTargetS += dt;
    } else {
      log.movingS += dt;
    }

    let completed: number | null = null;
    if (log.timerS >= step.holdS - EPS) {
      log.completedS = t;
      log.errorAtCompleteDeg = e;
      log.stillAtComplete = still;
      completed = step.step;
      this.index += 1;
      this.onTargetNow = false;
      this.openDrift = null;
      if (!this.complete) {
        this.logs.push(new StepLog(this.steps[this.index].step, t));
      }
    }

    return {
      t: t,
      step: step.step,
      error_deg: e,
      on_target: this.onTargetNow || completed !== null,
      still: still,
      running: running,
      timer_s: log.timerS,
      completed_step: completed,
    };
  }
}

// ---------------------------------------------------------------- paths

export interface HeadPath {
  at(t: number): Vec3;
  readonly endS: number;
}

/** A head path as keyframes [seconds, azimuth, elevation], great-circle interpolated. */
export class KeyframePath implements HeadPath {
  times: number[];
  dirs: Vec3[];

  constructor(keyframes: readonly (readonly number[])[]) {
    this.times = keyframes.map((k) => Number(k[0]));
    this.dirs = keyframes.map((k) => dirFromAzEl(Number(k[1]), Number(k[2])));
    for (let i = 1; i < this.times.length; i += 1) {
      if (this.times[i] < this.times[i - 1] - EPS) {
        throw new Error("keyframe times must not decrease");
      }
    }
  }

  get endS(): number {
    return this.times[this.times.length - 1];
  }

  at(t: number): Vec3 {
    if (t <= this.times[0]) {
      return this.dirs[0];
    }
    const last = this.times.length - 1;
    if (t >= this.times[last]) {
      return this.dirs[last];
    }
    const i = bisectRight(this.times, t) - 1;
    const t0 = this.times[i];
    const t1 = this.times[i + 1];
    if (t1 - t0 < EPS) {
      return this.dirs[i + 1];
    }
    const a = this.dirs[i];
    const b = this.dirs[i + 1];
    if (angleDeg(a, b) < 1e-7) {
      return a;
    }
    return slerp(a, b, (t - t0) / (t1 - t0));
  }
}

/** The insertion point to the right of every entry equal to t, as Python's bisect_right. */
export function bisectRight(sorted: readonly number[], t: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t < sorted[mid]) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

export interface RunOptions {
  params?: Params | null;
  headAware?: boolean;
  fps?: number;
  startStep?: number | null;
  tStart?: number | null;
  tEnd?: number | null;
  makeRule?: (
    steps: readonly Step[],
    params: Params | null | undefined,
    headAware: boolean,
    startStep: number | null | undefined,
  ) => HoldRule;
}

/** Run a path through the rule at a fixed frame rate. Rule time starts at 0 on the first frame. */
export function run(
  path: HeadPath,
  steps: readonly Step[],
  options?: RunOptions,
): { logs: StepLog[]; trace: Frame[] } {
  const opts = options === undefined ? {} : options;
  const fps = opts.fps === undefined ? 30 : opts.fps;
  const headAware = opts.headAware === undefined ? true : opts.headAware;
  const make = opts.makeRule;
  const rule = make
    ? make(steps, opts.params, headAware, opts.startStep)
    : new HoldRule(steps, opts.params, headAware, opts.startStep);
  const t0 = opts.tStart === undefined || opts.tStart === null ? 0 : opts.tStart;
  const t1 = opts.tEnd === undefined || opts.tEnd === null ? path.endS : opts.tEnd;
  const trace: Frame[] = [];
  const n = Math.floor((t1 - t0) * fps + 1e-6);
  for (let k = 0; k <= n; k += 1) {
    const t = k / fps;
    trace.push(rule.update(t, path.at(t0 + t)));
  }
  return { logs: rule.logs, trace: trace };
}

/** Rule 8: the step with the largest drift gets the extra guide next session. */
export function nextSessionGuide(
  logs: readonly StepLog[],
): { step: number; drift_deg: number } | null {
  let bestStep: number | null = null;
  let bestDrift = 0;
  for (const log of logs) {
    const d = log.largestDriftDeg;
    if (d !== null && (bestStep === null || d > bestDrift)) {
      bestStep = log.step;
      bestDrift = d;
    }
  }
  if (bestStep === null) {
    return null;
  }
  return { step: bestStep, drift_deg: Math.round(bestDrift) };
}
