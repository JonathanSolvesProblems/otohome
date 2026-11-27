"""Tests for the reference hold rule and the control set.

  py -3 tools/holdrule/test_hold_rule.py

Three kinds of test:
  1. control-set.json on disk is what the builder produces, and every scenario's
     expectations hold at several frame rates.
  2. Planted breaks: each deliberately broken variant of the rule must fail at
     least one scenario. A control set that a broken rule passes proves nothing.
  3. Small direct tests of the rule's parts.
"""

from __future__ import annotations

import json
import random
import sys
import unittest
from dataclasses import replace
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import control_paths as cp  # noqa: E402
from hold_rule import (HoldRule, KeyframePath, Params, angle_deg, az_el, dir_from_az_el, load_targets,  # noqa: E402
                       next_session_guide, run, slerp, toward)

FRAME_RATES = (24.0, 30.0, 60.0, 90.0)


def load_control_set():
    return json.loads(cp.control_set_file().read_text(encoding="utf-8"))


def path_scenarios():
    return [s for s in load_control_set()["scenarios"] if s["kind"] == "path"]


# ---------------------------------------------------------------- broken variants of the rule

class NoStillness(HoldRule):
    """Counts while the head is moving."""
    def _still(self, t, f):
        return True


class NoTarget(HoldRule):
    """Counts wherever the face points."""
    def _on_target(self, step, e, was_on):
        return True


class WiderTolerance(HoldRule):
    def _on_target(self, step, e, was_on):
        return super()._on_target(replace(step, tolerance_deg=step.tolerance_deg + 2.0), e, was_on)


class NarrowerTolerance(HoldRule):
    def _on_target(self, step, e, was_on):
        return super()._on_target(replace(step, tolerance_deg=step.tolerance_deg - 2.0), e, was_on)


class NoHysteresis(HoldRule):
    def _on_target(self, step, e, was_on):
        return e <= step.tolerance_deg


class WideHysteresis(HoldRule):
    def _on_target(self, step, e, was_on):
        return e <= step.tolerance_deg + (12.0 if was_on else 0.0)


class LooseStillness(HoldRule):
    """Treats anything under 50 degrees per second as still."""
    def __init__(self, steps, params=None, **kw):
        super().__init__(steps, replace(params or Params(), still_deg_s=50.0), **kw)


class ResetOnLeaving(HoldRule):
    """Throws the count away when the face leaves the target."""
    def update(self, t, f):
        was_on = self._on
        out = super().update(t, f)
        if was_on and not self._on and out["completed_step"] is None and self.logs:
            self.logs[-1].timer_s = 0.0
        return out


class DirectionCheckOnSitUp(HoldRule):
    """Checks the full face direction at step 5, not only its elevation."""
    def __init__(self, steps, params=None, **kw):
        super().__init__([replace(s, check="direction") for s in steps], params, **kw)


class NoDriftRecord(HoldRule):
    """Never records a drift."""
    def update(self, t, f):
        out = super().update(t, f)
        for log in self.logs:
            log.drifts.clear()
        self._drift = None
        return out


BROKEN = (NoStillness, NoTarget, WiderTolerance, NarrowerTolerance, NoHysteresis, WideHysteresis,
          LooseStillness, ResetOnLeaving, DirectionCheckOnSitUp, NoDriftRecord)


class ControlSet(unittest.TestCase):

    def test_file_on_disk_matches_the_builder(self):
        self.assertEqual(load_control_set(), cp.build())

    def test_hold_rule_parameters_match_the_targets_file(self):
        _, params = load_targets("right")
        self.assertEqual(load_control_set()["hold_rule"],
                         {"hysteresis_deg": params.hysteresis_deg, "still_deg_s": params.still_deg_s,
                          "still_window_s": params.still_window_s})

    def test_every_scenario_holds_at_every_frame_rate(self):
        for sc in path_scenarios():
            for mode in ("head_aware", "timer_only"):
                for fps in FRAME_RATES:
                    problems, _, _ = cp.check_scenario(sc, mode, fps=fps)
                    self.assertEqual(problems, [], f"{sc['id']} {mode} at {fps} fps")

    def test_next_session_guide(self):
        data = load_control_set()
        by_id = {s["id"]: s for s in data["scenarios"]}
        for sc in data["scenarios"]:
            if sc["kind"] == "next_session":
                for mode in ("head_aware", "timer_only"):
                    problems, _ = cp.check_next_session(sc, by_id, mode)
                    self.assertEqual(problems, [], f"{sc['id']} {mode}")

    def test_the_timer_never_goes_down_within_a_step(self):
        for sc in path_scenarios():
            _, _, trace = cp.check_scenario(sc, "head_aware")
            last = {}
            for frame in trace:
                if frame["step"] is None:
                    continue
                self.assertGreaterEqual(frame["timer_s"], last.get(frame["step"], 0.0) - 1e-9, sc["id"])
                last[frame["step"]] = frame["timer_s"]

    def test_scenarios_cover_both_sides_and_every_step(self):
        sides = {s["side"] for s in path_scenarios()}
        self.assertEqual(sides, {"right", "left"})
        # mirrored targets: the left path's azimuths are the right path's, negated
        by_id = {s["id"]: s for s in path_scenarios()}
        for (t1, az1, el1), (t7, az7, el7) in zip(by_id["C1"]["keyframes"], by_id["C7"]["keyframes"]):
            self.assertAlmostEqual(t1, t7, places=3)
            self.assertAlmostEqual(az1, -az7, places=2)
            self.assertAlmostEqual(el1, el7, places=2)


class PlantedBreaks(unittest.TestCase):

    def failures(self, rule_cls):
        failed = []
        data = load_control_set()
        by_id = {s["id"]: s for s in data["scenarios"]}
        for sc in data["scenarios"]:
            if sc["kind"] == "path":
                problems, _, _ = cp.check_scenario(sc, "head_aware", rule_cls=rule_cls)
            elif sc["kind"] == "next_session":
                source = by_id[sc["after"]]
                steps, params = load_targets(source["side"])
                logs, _ = run(KeyframePath(source["keyframes"]), steps, params, rule_cls=rule_cls)
                problems = [] if next_session_guide(logs) == sc["expect"]["head_aware"]["guide"] else ["guide"]
            else:
                continue
            if problems:
                failed.append(sc["id"])
        return failed

    def test_the_unbroken_rule_passes_everything(self):
        self.assertEqual(self.failures(HoldRule), [])

    def test_every_broken_rule_is_caught(self):
        caught = {}
        for rule_cls in BROKEN:
            caught[rule_cls.__name__] = self.failures(rule_cls)
            self.assertTrue(caught[rule_cls.__name__], f"{rule_cls.__name__} passes the whole control set")
        # each break is caught by the scenario written for it
        self.assertIn("C3", caught["NoStillness"])
        self.assertIn("C3", caught["LooseStillness"])
        self.assertIn("C2", caught["NoTarget"])
        self.assertIn("C4", caught["NoTarget"])
        self.assertIn("C6b", caught["WiderTolerance"])
        self.assertIn("C6a", caught["NarrowerTolerance"])
        self.assertIn("C6c", caught["NoHysteresis"])
        self.assertIn("C5", caught["WideHysteresis"])
        self.assertIn("C5", caught["ResetOnLeaving"])
        self.assertIn("C1b", caught["DirectionCheckOnSitUp"])
        self.assertIn("C5", caught["NoDriftRecord"])
        self.assertIn("C9", caught["NoDriftRecord"])


class RuleParts(unittest.TestCase):

    def setUp(self):
        self.steps, self.params = load_targets("right")
        self.by_step = {s.step: s for s in self.steps}

    def still_path(self, direction, seconds):
        az, el = az_el(direction)
        return KeyframePath([[0.0, az, el], [seconds, az, el]])

    def test_vectors(self):
        a, b = dir_from_az_el(45.0, 0.0), dir_from_az_el(-90.0, -45.0)
        self.assertAlmostEqual(angle_deg(a, toward(a, b, 10.0)), 10.0, places=6)
        self.assertAlmostEqual(angle_deg(slerp(a, b, 0.5), a), angle_deg(a, b) / 2.0, places=6)
        az, el = az_el(dir_from_az_el(-108.9, 41.6))
        self.assertAlmostEqual(az, -108.9, places=6)
        self.assertAlmostEqual(el, 41.6, places=6)

    def test_nothing_counts_until_half_a_second_of_readings_exist(self):
        target = self.by_step[1].face_dir
        _, trace = run(self.still_path(target, 3.0), self.steps, self.params)
        early = [f for f in trace if f["t"] < self.params.still_window_s - 1e-6]
        self.assertTrue(early)
        self.assertTrue(all(not f["still"] and f["timer_s"] == 0.0 for f in early))
        self.assertGreater(trace[-1]["timer_s"], 2.0)

    def test_a_single_step_can_be_run_alone(self):
        step4 = self.by_step[4]
        logs, _ = run(self.still_path(step4.face_dir, 40.0), self.steps, self.params, start_step=4)
        self.assertEqual(logs[0].step, 4)
        self.assertAlmostEqual(logs[0].completed_s, step4.hold_s + self.params.still_window_s, delta=0.1)

    def test_sit_up_ignores_azimuth_but_not_elevation(self):
        step5 = self.by_step[5]
        self.assertAlmostEqual(step5.error_deg(dir_from_az_el(120.0, 10.0)), 10.0, places=6)
        self.assertLessEqual(step5.error_deg(dir_from_az_el(-90.0, -29.0)), step5.tolerance_deg)
        self.assertGreater(step5.error_deg(dir_from_az_el(0.0, 35.0)), step5.tolerance_deg)

    def test_the_margin_applies_only_after_the_face_has_been_on_target(self):
        step4 = self.by_step[4]
        just_outside = toward(step4.face_dir, self.by_step[3].face_dir, step4.tolerance_deg + 2.0)
        logs, _ = run(self.still_path(just_outside, 40.0), self.steps, self.params, start_step=4)
        self.assertEqual(logs[0].timer_s, 0.0)
        self.assertIsNone(logs[0].completed_s)

    def test_no_drift_means_no_guide(self):
        c1 = next(s for s in path_scenarios() if s["id"] == "C1")
        logs, _ = run(KeyframePath(c1["keyframes"]), self.steps, self.params)
        self.assertIsNone(next_session_guide(logs))

    def test_log_adds_up(self):
        c2 = next(s for s in path_scenarios() if s["id"] == "C2")
        logs, _ = run(KeyframePath(c2["keyframes"]), self.steps, self.params)
        for log in logs:
            total = log.timer_s + log.still_off_target_s + log.moving_s
            self.assertAlmostEqual(total, log.time_to_complete_s, places=6)
            self.assertLessEqual(log.mean_error_deg, self.by_step[log.step].tolerance_deg + self.params.hysteresis_deg)
        self.assertAlmostEqual(logs[3].mean_error_deg, 5.0, delta=0.2)


class Invariants(unittest.TestCase):
    """Things that must hold on any head path at all, checked on random ones."""

    def test_random_paths_keep_the_rule_s_invariants(self):
        rnd = random.Random(7)
        steps, params = load_targets("right")
        hold = {s.step: s.hold_s for s in steps}
        for trial in range(40):
            b = cp.Builder()
            b.hold(rnd.uniform(0.2, 2.0))
            for _ in range(rnd.randint(4, 14)):
                base = rnd.choice(steps).face_dir
                other = dir_from_az_el(rnd.uniform(-180.0, 180.0), rnd.uniform(-80.0, 80.0))
                if angle_deg(base, other) < 1.0 or angle_deg(base, other) > 175.0:
                    continue
                d = toward(base, other, rnd.uniform(0.0, 60.0))
                if angle_deg(b.dir, d) > 170.0:
                    continue
                b.move_to(d, speed=rnd.uniform(15.0, 200.0))
                b.hold(rnd.uniform(0.0, 40.0))
            path = KeyframePath(b.keyframes())
            for fps in (30.0, 47.0):
                head_logs, head_trace = run(path, steps, params, head_aware=True, fps=fps)
                plain_logs, _ = run(path, steps, params, head_aware=False, fps=fps)
                end = head_trace[-1]["t"]
                for log in head_logs:
                    where = f"trial {trial}, {fps} fps, step {log.step}"
                    self.assertLessEqual(log.timer_s, hold[log.step] + 1.0 / fps + 1e-6, where)
                    elapsed = (log.completed_s if log.completed_s is not None else end) - log.started_s
                    self.assertAlmostEqual(log.timer_s + log.still_off_target_s + log.moving_s, elapsed, places=6, msg=where)
                    for drift in log.drifts:
                        self.assertGreater(drift["largest_deg"], next(s for s in steps if s.step == log.step).tolerance_deg, where)
                    if log.completed_s is None:
                        self.assertIs(log, head_logs[-1], where)          # only the last step may be unfinished
                done_head = sum(1 for log in head_logs if log.completed_s is not None)
                done_plain = sum(1 for log in plain_logs if log.completed_s is not None)
                self.assertLessEqual(done_head, done_plain, f"trial {trial}: head tracking finished more steps than a plain timer")
                last = {}
                for frame in head_trace:
                    if frame["step"] is not None:
                        self.assertGreaterEqual(frame["timer_s"], last.get(frame["step"], 0.0) - 1e-9)
                        last[frame["step"]] = frame["timer_s"]


if __name__ == "__main__":
    unittest.main(verbosity=1)
