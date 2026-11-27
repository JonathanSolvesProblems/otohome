"""Reference implementation of the Otohome hold rule (control-set.md, rules 1 to 8).

The Lens runs the same rule in TypeScript. This Python version exists so the
planted head paths in control-set.json, and a recorded session, can be run
through the rule outside Lens Studio, and so the Lens port has something exact
to be compared with. It uses only the standard library.

Bed frame (left-handed): +x the person's right at the start, +y up, +z toward
the foot of the bed. A face direction is a unit vector in that frame.
azimuth = atan2(x, z), right positive; elevation = asin(y), up positive.

The rule, per frame, for the current step (target direction, tolerance T,
hold time H, from epley-targets.json):

  error     direction check: the angle between the face direction and the target.
            elevation check (step 5): |elevation - target elevation|.
  on target error <= T. Once on target, off only when error > T + hysteresis.
  still     the face direction is less than still_deg_s * still_window_s degrees
            from where it was still_window_s seconds earlier. Until that much
            history exists, the head counts as moving.
  timer     runs only while on target and still. It pauses, and never resets
            within a step.
  drift     after the timer has started, leaving the target opens a drift
            record (when, for how long, largest error). It closes on return.
  complete  when the timer reaches H. The next step starts at that moment.

Timer-only mode (the ablation) ignores the head: each step's timer runs from the
frame the step appears. The error and stillness are still computed for the
trace, so a test can say what the head was doing when a step "completed".
"""

from __future__ import annotations

import json
import math
from bisect import bisect_right
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

EPS = 1e-9


# ---------------------------------------------------------------- vectors

def unit(v):
    n = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if n < EPS:
        raise ValueError("zero-length direction")
    return (v[0] / n, v[1] / n, v[2] / n)


def angle_deg(a, b):
    """Angle between two unit vectors, degrees. The atan2 form stays accurate near 0 and 180."""
    cx = a[1] * b[2] - a[2] * b[1]
    cy = a[2] * b[0] - a[0] * b[2]
    cz = a[0] * b[1] - a[1] * b[0]
    dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    return math.degrees(math.atan2(math.sqrt(cx * cx + cy * cy + cz * cz), dot))


def az_el(v):
    """Azimuth (from +z toward +x) and elevation (above horizontal), degrees."""
    return (math.degrees(math.atan2(v[0], v[2])),
            math.degrees(math.asin(max(-1.0, min(1.0, v[1])))))


def dir_from_az_el(az_deg, el_deg):
    az, el = math.radians(az_deg), math.radians(el_deg)
    return (math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az))


def slerp(a, b, s):
    """Great-circle interpolation from a (s = 0) to b (s = 1). s may lie outside 0 to 1."""
    w = math.radians(angle_deg(a, b))
    if w < 1e-9:
        return a
    k = math.sin(w)
    if k < 1e-9:
        raise ValueError("slerp between opposite directions is undefined")
    ka, kb = math.sin((1.0 - s) * w) / k, math.sin(s * w) / k
    return unit((ka * a[0] + kb * b[0], ka * a[1] + kb * b[1], ka * a[2] + kb * b[2]))


def toward(a, b, deg):
    """The direction deg degrees from a along the great circle toward b."""
    total = angle_deg(a, b)
    if total < 1e-9:
        raise ValueError("toward() needs two different directions")
    return slerp(a, b, deg / total)


# ---------------------------------------------------------------- targets

@dataclass(frozen=True)
class Step:
    step: int
    name: str
    face_dir: tuple
    elevation_deg: float
    tolerance_deg: float
    hold_s: float
    check: str  # "direction" or "elevation"

    def error_deg(self, f):
        if self.check == "elevation":
            return abs(az_el(f)[1] - self.elevation_deg)
        return angle_deg(f, self.face_dir)


@dataclass(frozen=True)
class Params:
    hysteresis_deg: float = 3.0
    still_deg_s: float = 10.0
    still_window_s: float = 0.5


def find_targets_file():
    """epley-targets.json sits beside the tools in prep/, and in devpost/ once in the repo."""
    root = Path(__file__).resolve().parents[2]
    for candidate in (root / "epley-targets.json", root / "devpost" / "epley-targets.json"):
        if candidate.exists():
            return candidate
    raise FileNotFoundError("epley-targets.json not found beside the tools or in devpost/")


def load_targets(side, path=None):
    """Returns (steps, params) for side 'right' or 'left'."""
    data = json.loads(Path(path or find_targets_file()).read_text(encoding="utf-8"))
    steps = [
        Step(
            step=int(row["step"]),
            name=row["name"],
            face_dir=unit(row["face_dir"]) if "face_dir" in row
            else dir_from_az_el(row["azimuth_deg"], row["elevation_deg"]),
            elevation_deg=float(row["elevation_deg"]),
            tolerance_deg=float(row["tolerance_deg"]),
            hold_s=float(row["hold_s"]),
            check=row.get("check", "direction"),
        )
        for row in data[side]
    ]
    return steps, Params(**data.get("hold_rule", {}))


# ---------------------------------------------------------------- the rule

@dataclass
class StepLog:
    step: int
    started_s: float
    completed_s: float | None = None
    timer_s: float = 0.0
    hold_started_s: float | None = None     # first frame on which the timer ran
    still_off_target_s: float = 0.0         # still, but outside the tolerance
    moving_s: float = 0.0                   # moving, on target or not
    drifts: list = field(default_factory=list)   # {"start_s", "end_s", "largest_deg"}
    error_at_complete_deg: float | None = None
    still_at_complete: bool | None = None
    _error_time: float = 0.0                # sum of error * dt while the timer ran

    @property
    def time_to_complete_s(self):
        return None if self.completed_s is None else self.completed_s - self.started_s

    @property
    def mean_error_deg(self):
        return None if self.timer_s <= 0 else self._error_time / self.timer_s

    @property
    def largest_drift_deg(self):
        return max((d["largest_deg"] for d in self.drifts), default=None)

    def as_dict(self):
        def r(v, nd=2):
            return None if v is None else round(v, nd)
        return {
            "step": self.step,
            "started_s": r(self.started_s),
            "completed_s": r(self.completed_s),
            "time_to_complete_s": r(self.time_to_complete_s),
            "timer_s": r(self.timer_s),
            "hold_started_s": r(self.hold_started_s),
            "still_off_target_s": r(self.still_off_target_s),
            "moving_s": r(self.moving_s),
            "mean_error_deg": r(self.mean_error_deg, 1),
            "drifts": [{k: r(v, 1) for k, v in d.items()} for d in self.drifts],
            "largest_drift_deg": r(self.largest_drift_deg, 1),
            "error_at_complete_deg": r(self.error_at_complete_deg, 1),
            "still_at_complete": self.still_at_complete,
        }


class HoldRule:
    """Feed it (time, face direction) once per frame with update()."""

    def __init__(self, steps, params=None, head_aware=True, start_step=None):
        self.steps = list(steps)
        self.params = params or Params()
        self.head_aware = head_aware
        self._i = 0 if start_step is None else [s.step for s in self.steps].index(start_step)
        self._history = deque()     # (t, face direction), enough to look back one window
        self._t = None
        self._on = False
        self._drift = None
        self.logs = []

    @property
    def complete(self):
        return self._i >= len(self.steps)

    @property
    def current(self):
        return None if self.complete else self.steps[self._i]

    def _on_target(self, step, e, was_on):
        return e <= step.tolerance_deg + (self.params.hysteresis_deg if was_on else 0.0)

    def _still(self, t, f):
        """True when f is close to the face direction one window ago."""
        w = self.params.still_window_s
        self._history.append((t, f))
        t_back = t - w
        if self._history[0][0] > t_back + EPS:
            return False                                 # not enough history yet
        while len(self._history) >= 2 and self._history[1][0] <= t_back + EPS:
            self._history.popleft()
        (t0, f0) = self._history[0]
        if len(self._history) >= 2 and self._history[1][0] > t0 + EPS:
            (t1, f1) = self._history[1]
            s = min(1.0, max(0.0, (t_back - t0) / (t1 - t0)))
            past = slerp(f0, f1, s) if angle_deg(f0, f1) < 179.0 else f0
        else:
            past = f0
        return angle_deg(past, f) < self.params.still_deg_s * w

    def update(self, t, f):
        f = unit(f)
        dt = 0.0 if self._t is None else t - self._t
        if dt < -EPS:
            raise ValueError("time went backwards")
        self._t = t
        still = self._still(t, f)

        if self.complete:
            return {"t": t, "step": None, "error_deg": None, "on_target": False, "still": still,
                    "running": False, "timer_s": None, "completed_step": None}

        step = self.steps[self._i]
        if not self.logs:
            self.logs.append(StepLog(step=step.step, started_s=t))
            dt = 0.0                                     # nothing before the first frame counts
        log = self.logs[-1]

        e = step.error_deg(f)
        was_on = self._on
        self._on = self._on_target(step, e, was_on)

        if self.head_aware:
            running = self._on and still
            if self._drift is None and was_on and not self._on and log.timer_s > 0:
                self._drift = {"start_s": t, "end_s": None, "largest_deg": e}
                log.drifts.append(self._drift)
            if self._drift is not None:
                if self._on:
                    self._drift["end_s"] = t
                    self._drift = None
                else:
                    self._drift["largest_deg"] = max(self._drift["largest_deg"], e)
        else:
            running = True

        if running:
            if log.hold_started_s is None:
                log.hold_started_s = t
            log.timer_s += dt
            log._error_time += e * dt
        elif still:
            log.still_off_target_s += dt
        else:
            log.moving_s += dt

        completed = None
        if log.timer_s >= step.hold_s - EPS:
            log.completed_s = t
            log.error_at_complete_deg = e
            log.still_at_complete = still
            completed = step.step
            self._i += 1
            self._on = False
            self._drift = None
            if not self.complete:
                self.logs.append(StepLog(step=self.steps[self._i].step, started_s=t))

        return {"t": t, "step": step.step, "error_deg": e, "on_target": self._on or completed is not None,
                "still": still, "running": running, "timer_s": log.timer_s, "completed_step": completed}


# ---------------------------------------------------------------- paths

class KeyframePath:
    """A head path as keyframes (t, azimuth, elevation), great-circle interpolated."""

    def __init__(self, keyframes):
        self.times = [float(k[0]) for k in keyframes]
        self.dirs = [dir_from_az_el(float(k[1]), float(k[2])) for k in keyframes]
        if any(b < a - EPS for a, b in zip(self.times, self.times[1:])):
            raise ValueError("keyframe times must not decrease")

    @property
    def end_s(self):
        return self.times[-1]

    def at(self, t):
        if t <= self.times[0]:
            return self.dirs[0]
        if t >= self.times[-1]:
            return self.dirs[-1]
        i = bisect_right(self.times, t) - 1
        t0, t1 = self.times[i], self.times[i + 1]
        if t1 - t0 < EPS:
            return self.dirs[i + 1]
        a, b = self.dirs[i], self.dirs[i + 1]
        if angle_deg(a, b) < 1e-7:
            return a
        return slerp(a, b, (t - t0) / (t1 - t0))


def run(path, steps, params=None, head_aware=True, fps=30.0, start_step=None, t_start=None, t_end=None,
        rule_cls=None):
    """Run a path through the rule at a fixed frame rate. Returns (logs, trace).

    path is anything with at(t) and end_s. Rule time starts at 0 on the first frame,
    whatever t_start is, so logs from a cut-out segment read from zero. rule_cls lets
    a test run a deliberately broken variant of the rule.
    """
    rule = (rule_cls or HoldRule)(steps, params, head_aware=head_aware, start_step=start_step)
    t0 = 0.0 if t_start is None else t_start
    t1 = path.end_s if t_end is None else t_end
    trace = []
    n = int(math.floor((t1 - t0) * fps + 1e-6))
    for k in range(n + 1):
        t = k / fps
        trace.append(rule.update(t, path.at(t0 + t)))
    return rule.logs, trace


def next_session_guide(logs):
    """Rule 8: the step with the largest drift gets the extra guide next session."""
    best = None
    for log in logs:
        d = log.largest_drift_deg
        if d is not None and (best is None or d > best[1]):
            best = (log.step, d)
    if best is None:
        return None
    return {"step": best[0], "drift_deg": int(round(best[1]))}
