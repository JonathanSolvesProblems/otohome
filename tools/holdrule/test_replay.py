"""Tests for replay_session.py, on a recording made up here (no phone data, no analyzer).

  py -3 tools/holdrule/test_replay.py

The made-up recording is self-paced, like a real one: each position is held for a time of my own
choosing, and step 4 is held 25 degrees short of its target. The replay has to report, per step,
what the rule counts.
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import control_paths as cp  # noqa: E402
import replay_session as rs  # noqa: E402
from hold_rule import az_el, load_targets, toward  # noqa: E402

FPS = 30.0


def made_up_recording():
    """A session at my own pace: (summary, headpath) in the analyzer's output shape."""
    steps, _ = load_targets("right")
    F = {s.step: s.face_dir for s in steps}
    b = cp.Builder()
    holds = [{"index": 0, "start_s": 0.0, "end_s": b.hold(10.0), "step": None}]     # the start pose
    plan = [(1, F[1], 6.0), (2, F[2], 33.0), (3, F[3], 12.0),                         # step 3 held too briefly
            (4, toward(F[4], F[3], 25.0), 32.0), (5, F[5], 31.0)]                    # step 4 held 25 degrees short
    step_rows = []
    for step_no, direction, seconds in plan:
        start = b.move_to(direction)
        end = b.hold(seconds)
        holds.append({"index": len(holds), "start_s": round(start, 2), "end_s": round(end, 2), "step": step_no})
        step_rows.append({"step": step_no, "hold_index": len(holds) - 1})
    path = cp.KeyframePath(b.keyframes())
    samples = []
    for k in range(int(path.end_s * FPS) + 1):
        t = k / FPS
        f = path.at(t)
        az, el = az_el(f)
        samples.append({"t": round(t, 4), "face_dir": [round(c, 4) for c in f],
                        "azimuth_deg": round(az, 2), "elevation_deg": round(el, 2)})
    return {"side": "right", "holds": holds, "steps": step_rows}, {"side": "right", "samples": samples}


class Replay(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.summary, cls.headpath = made_up_recording()
        cls.result = rs.replay(cls.summary, cls.headpath)
        cls.rows = {r["step"]: r for r in cls.result["steps"]}

    def test_a_full_correct_hold_completes(self):
        r = self.rows[2]
        self.assertTrue(r["head_aware"]["completed"])
        self.assertAlmostEqual(r["head_aware"]["counted_s"], 30.0, delta=0.2)
        self.assertLess(r["mean_error_in_my_hold_deg"], 1.0)

    def test_a_short_correct_hold_counts_what_was_held(self):
        r = self.rows[3]                       # 12 s on target, 30 needed
        self.assertFalse(r["head_aware"]["completed"])
        self.assertAlmostEqual(r["head_aware"]["counted_s"], 12.0, delta=0.7)
        self.assertFalse(r["timer_only"]["completed"])

    def test_a_hold_off_target_counts_nothing_but_a_plain_timer_accepts_it(self):
        r = self.rows[4]                       # 32 s held, 25 degrees short
        self.assertFalse(r["head_aware"]["completed"])
        self.assertEqual(r["head_aware"]["counted_s"], 0.0)
        self.assertAlmostEqual(r["head_aware"]["still_off_target_s"], 32.0, delta=0.8)
        self.assertAlmostEqual(r["mean_error_in_my_hold_deg"], 25.0, delta=0.5)
        self.assertTrue(r["timer_only"]["completed"])
        self.assertAlmostEqual(r["timer_only"]["error_at_complete_deg"], 25.0, delta=0.5)

    def test_every_step_becomes_a_scenario_the_rule_agrees_with(self):
        self.assertEqual([s["id"] for s in self.result["scenarios"]], ["C10.1", "C10.2", "C10.3", "C10.4", "C10.5"])
        for sc in self.result["scenarios"]:
            for mode in ("head_aware", "timer_only"):
                for fps in (30.0, 60.0):
                    problems, _, _ = cp.check_scenario(sc, mode, fps=fps)
                    self.assertEqual(problems, [], f"{sc['id']} {mode} at {fps} fps")

    def test_keyframes_start_at_zero_and_run_at_ten_a_second(self):
        for sc in self.result["scenarios"]:
            times = [k[0] for k in sc["keyframes"]]
            self.assertEqual(times[0], 0.0)
            gaps = [b - a for a, b in zip(times, times[1:])]
            self.assertGreaterEqual(min(gaps), 0.099)
            self.assertLessEqual(max(gaps), 0.14)

    def test_a_step_with_no_hold_is_reported_not_guessed(self):
        summary = {"side": "right", "holds": self.summary["holds"],
                   "steps": [dict(s, hold_index=None) if s["step"] == 3 else s for s in self.summary["steps"]]}
        rows = {r["step"]: r for r in rs.replay(summary, self.headpath)["steps"]}
        self.assertFalse(rows[3]["found"])
        self.assertTrue(rows[2]["found"])

    def test_the_table_names_every_step(self):
        text = rs.render(self.result)
        for step in (1, 2, 3, 4, 5):
            self.assertIn(f"| {step} ", text)
        self.assertNotIn(chr(8212), text)      # no long dash in anything that goes on the page


if __name__ == "__main__":
    unittest.main(verbosity=1)
