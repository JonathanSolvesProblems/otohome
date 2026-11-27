"""Tests for analyze_session.py against simulated phyphox recordings.

Run from this folder or anywhere:
  py -3 -m unittest -v test_headpath          (from tools/headpath)
  py -3 tools/headpath/test_headpath.py  (from the project folder)

Uses tests/test_targets.json (same schema as epley-targets.json, with the
guideline pose model's directions and shorter holds); it does not need
devpost/epley-targets.json.
"""

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import analyze_session as an  # noqa: E402
import make_synthetic as ms  # noqa: E402

TARGETS = HERE / "tests" / "test_targets.json"
TOL_DEG = 3.0
_TMP = None


def setUpModule():
    global _TMP
    _TMP = Path(tempfile.mkdtemp(prefix="_run_", dir=HERE / "tests"))


def tearDownModule():
    shutil.rmtree(_TMP, ignore_errors=True)


def run_session(name, csv_format="comma", settings=None, **cfg):
    """Simulate a session, write it as a phyphox zip, analyze it. Returns (result, truth, output folder)."""
    sim = ms.SimConfig(**cfg)
    sensors, truth = ms.simulate(TARGETS, sim)
    zip_path = ms.write_phyphox_zip(sensors, _TMP / f"{name}.zip", csv_format)
    out = _TMP / f"{name}-headpath"
    s = settings or an.Settings()
    s.side = sim.side
    result = an.analyze(zip_path, targets=TARGETS, out_dir=out, settings=s)
    return result, truth, out


def step(result, number):
    return next(st for st in result["steps"] if st["step"] == number)


def rotation(result, number):
    return next(p for p in result["published_measure"]["steps"] if p["step"] == number)


class RightSideWithPlantedError(unittest.TestCase):
    """Right side, every sensor, magnetic disturbance near the mattress, step 4 planted 30 deg off."""

    @classmethod
    def setUpClass(cls):
        cls.r, cls.truth, cls.out = run_session("right-error4", side="right", seed=7, errors={4: 30.0})

    def test_detects_the_right_number_of_holds(self):
        self.assertEqual(len(self.r["holds"]), self.truth["expected_holds"])
        self.assertTrue(all(st["hold_index"] is not None for st in self.r["steps"]))

    def test_recovers_planted_face_directions(self):
        for st, tr in zip(self.r["steps"], self.truth["steps"]):
            err = float(an.angle_deg(st["measured_face_dir"], tr["planted_face_dir"]))
            self.assertLess(err, TOL_DEG, f"step {st['step']}: {err:.2f} deg from the planted direction")

    def test_planted_error_is_outside_tolerance(self):
        st = step(self.r, 4)
        planted = self.truth["steps"][3]["planted_face_error_deg"]
        self.assertAlmostEqual(planted, 30.0, delta=1.0)
        self.assertEqual(st["tolerance_deg"], 20.0)
        self.assertAlmostEqual(st["error_deg"], planted, delta=TOL_DEG)
        self.assertFalse(st["inside_tolerance"])

    def test_plain_timer_accepts_what_head_aware_timer_refuses(self):
        st = step(self.r, 4)
        self.assertTrue(st["plain_timer_accepts"])
        self.assertFalse(st["head_timer_accepts"])
        self.assertGreater(st["refused_s"], 0.9 * st["held_s"])
        self.assertGreaterEqual(st["held_s"], st["hold_s"])

    def test_correct_steps_pass_both_timers(self):
        for st in self.r["steps"]:
            if st["step"] == 4:
                continue
            self.assertTrue(st["inside_tolerance"], f"step {st['step']}")
            self.assertTrue(st["plain_timer_accepts"], f"step {st['step']}")
            self.assertTrue(st["head_timer_accepts"], f"step {st['step']}")

    def test_nod_calibration_finds_the_phone_turned_on_the_forehead(self):
        self.assertTrue(self.r["nod"]["used"])
        # planted: 4 deg yaw and 15 deg pitch on the forehead, nod axis 1.5 deg off
        self.assertAlmostEqual(self.r["calibration"]["mount_yaw_deg"], 2.7, delta=1.5)

    def test_magnetometer_check_flags_the_bed_disturbance(self):
        by_role = {h["role"]: h for h in self.r["holds"]}
        for k in (2, 3, 4):
            h = by_role[f"step {k}"]
            self.assertGreater(abs(h["mag_heading_diff_deg"]), 10.0, f"step {k}")
            self.assertLess(h["mag_strength_change_pct"], -10.0, f"step {k}")
        self.assertLess(abs(by_role["step 5"]["mag_heading_diff_deg"]), 5.0)

    def test_report_and_replay_files(self):
        report = (self.out / "report.md").read_text(encoding="utf-8")
        self.assertIn("(a) Published measure (rotation between positions, as in Callejas Pastor 2023)", report)
        self.assertIn("(b) Lens measure (face direction against the target", report)
        self.assertIn("Timer comparison (Lens measure)", report)
        replay = json.loads((self.out / "headpath.json").read_text(encoding="utf-8"))
        samples = replay["samples"]
        self.assertEqual(replay["rate_hz"], 30.0)
        self.assertAlmostEqual(samples[1]["t"] - samples[0]["t"], 1 / 30, places=3)
        self.assertAlmostEqual(samples[-1]["t"], self.r["duration_s"], delta=0.1)
        for smp in samples[::50]:
            self.assertAlmostEqual(sum(c * c for c in smp["face_dir"]), 1.0, delta=1e-3)
            for key in ("t", "face_dir", "azimuth_deg", "elevation_deg", "still"):
                self.assertIn(key, smp)
        st = step(self.r, 4)
        inside = [smp for smp in samples if st["start_s"] + 0.5 < smp["t"] < st["end_s"] - 0.5]
        self.assertTrue(inside and all(smp["still"] for smp in inside))


class RightSideGuidelineModel(unittest.TestCase):
    """Planted head orientations equal to the guideline pose model: rotation measure recovers 45, 110, 90, 91.7."""

    @classmethod
    def setUpClass(cls):
        cls.r, cls.truth, _ = run_session("right-model", side="right", seed=3)

    def test_planted_rotations_are_the_guideline_model(self):
        planted = [tr["planted_rotation_from_previous_deg"] for tr in self.truth["steps"][:4]]
        for got, want in zip(planted, (45.0, 110.0, 90.0, 91.7)):
            self.assertAlmostEqual(got, want, delta=0.1)

    def test_rotation_angles_match_the_guideline_model(self):
        for k, want in zip((1, 2, 3, 4), (45.0, 110.0, 90.0, 91.7)):
            p = rotation(self.r, k)
            self.assertAlmostEqual(p["guideline_target_deg"], want, delta=0.05)
            self.assertAlmostEqual(p["rotation_deg"], want, delta=TOL_DEG, msg=f"step {k}")
            self.assertLess(p["guideline_abs_error_deg"], TOL_DEG)

    def test_paper_targets_and_ranges(self):
        p2 = rotation(self.r, 2)
        self.assertEqual(p2["paper_target_deg"], 120.0)
        self.assertEqual(p2["range_deg"], 26.1)
        # the guideline's 110 deg lie-back reads as about -10 deg against the paper's 120 deg, inside 26.1
        self.assertAlmostEqual(p2["paper_signed_error_deg"], -10.0, delta=TOL_DEG)
        self.assertTrue(p2["paper_within_range"])
        self.assertIsNone(rotation(self.r, 1)["range_deg"])


class RightSideUnderRoll(unittest.TestCase):
    """Step 4 rolled only 60 deg from step 3: about -30 deg signed error, outside the 18.9 deg range."""

    @classmethod
    def setUpClass(cls):
        cls.r, cls.truth, _ = run_session("right-underroll", side="right", seed=5, partial={4: 60.0})

    def test_under_roll_is_reported(self):
        p = rotation(self.r, 4)
        self.assertAlmostEqual(self.truth["steps"][3]["planted_rotation_from_previous_deg"], 60.0, delta=0.1)
        self.assertAlmostEqual(p["rotation_deg"], 60.0, delta=TOL_DEG)
        self.assertAlmostEqual(p["paper_signed_error_deg"], -30.0, delta=TOL_DEG)
        self.assertEqual(p["range_deg"], 18.9)
        self.assertFalse(p["paper_within_range"])
        self.assertFalse(p["guideline_within_range"])

    def test_earlier_steps_unaffected(self):
        for k, want in zip((1, 2, 3), (45.0, 110.0, 90.0)):
            self.assertAlmostEqual(rotation(self.r, k)["rotation_deg"], want, delta=TOL_DEG)


class LeftSideNoMagnetometerNoNod(unittest.TestCase):
    """Left side, no magnetometer or attitude, no nod, CSV with semicolons and decimal commas."""

    @classmethod
    def setUpClass(cls):
        cls.r, cls.truth, _ = run_session("left-nomag", csv_format="semicolon-comma", side="left", seed=11,
                                          magnetometer=False, attitude=False, nod=False,
                                          mount_yaw_deg=0.0, mount_roll_deg=0.0)

    def test_reads_decimal_comma_export(self):
        self.assertEqual(set(self.r["sensors"]), {"Accelerometer", "Gyroscope"})

    def test_heading_from_gyro_is_stated(self):
        self.assertIn("No magnetometer data", self.r["heading_source"])
        self.assertIn("gyroscope alone", self.r["heading_source"])
        self.assertTrue(any("No usable nod" in n for n in self.r["notes"]))

    def test_recovers_planted_face_directions(self):
        self.assertEqual(len(self.r["holds"]), self.truth["expected_holds"])
        for st, tr in zip(self.r["steps"], self.truth["steps"]):
            err = float(an.angle_deg(st["measured_face_dir"], tr["planted_face_dir"]))
            self.assertLess(err, TOL_DEG, f"step {st['step']}: {err:.2f} deg")
            self.assertTrue(st["inside_tolerance"])


class StepMatching(unittest.TestCase):
    def test_short_pause_between_positions_is_skipped(self):
        steps, _ = an.load_targets(TARGETS, "right")

        def hold(face, dur):
            return {"face_dir": list(face), "duration_s": dur}

        holds = [hold(steps[0]["face_dir"], 9), hold(steps[0]["face_dir"] * 0.5 + steps[1]["face_dir"] * 0.5, 4),
                 hold(steps[1]["face_dir"], 24), hold(steps[2]["face_dir"], 24), hold(steps[3]["face_dir"], 24),
                 hold(steps[4]["face_dir"], 20)]
        self.assertEqual(an.match_steps(steps, holds, 3.0), [0, 2, 3, 4, 5])

    def test_missing_step_is_left_without_a_hold(self):
        steps, _ = an.load_targets(TARGETS, "right")
        holds = [{"face_dir": list(steps[k]["face_dir"]), "duration_s": 24} for k in (0, 1, 3, 4)]
        self.assertEqual(an.match_steps(steps, holds, 3.0), [0, 1, None, 2, 3])


if __name__ == "__main__":
    unittest.main(verbosity=2)
