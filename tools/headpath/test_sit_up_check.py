"""The sit-up step is scored on elevation only when the targets file says so.

  py -3 tools/headpath/test_sit_up_check.py

A simulated person does the right-ear manoeuvre and then sits up over the side of the bed,
facing 90 degrees to the left with the head level. With "check": "elevation" on step 5 (as in
epley-targets.json) that is inside the tolerance. Scored on the full face direction it is 90
degrees off.
"""

from __future__ import annotations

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

BASE = HERE / "tests" / "test_targets.json"
_TMP = None


def setUpModule():
    global _TMP
    _TMP = Path(tempfile.mkdtemp(prefix="_situp_", dir=HERE / "tests"))


def tearDownModule():
    shutil.rmtree(_TMP, ignore_errors=True)


def targets_file(name, sit_up_dir=None, check=None):
    """A copy of the test targets with step 5's direction or check changed, for both sides."""
    data = json.loads(BASE.read_text(encoding="utf-8"))
    for side in ("right", "left"):
        for st in data.get(side, []):
            if st.get("step") == 5:
                if sit_up_dir is not None:
                    st["face_dir"] = list(sit_up_dir)
                    st.pop("azimuth_deg", None)
                    st.pop("elevation_deg", None)
                if check is not None:
                    st["check"] = check
    path = _TMP / name
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


class SitUpFacingTheSide(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        performed = targets_file("performed.json", sit_up_dir=(-1.0, 0.0, 0.0))   # what the person does
        sensors, _ = ms.simulate(performed, ms.SimConfig())
        cls.zip_path = ms.write_phyphox_zip(sensors, _TMP / "side.zip", "comma")

    def analyze(self, check):
        scored = targets_file(f"scored-{check}.json", check=check)
        s = an.Settings()
        s.side = "right"
        result = an.analyze(self.zip_path, targets=scored, out_dir=_TMP / f"out-{check}", settings=s)
        return next(st for st in result["steps"] if st["step"] == 5)

    def test_elevation_check_scores_the_real_sit_up_and_accepts_it(self):
        st = self.analyze("elevation")
        self.assertIsNotNone(st["hold_index"])
        self.assertEqual(st["check"], "elevation")
        self.assertAlmostEqual(st["measured_azimuth_deg"], -90.0, delta=5.0)   # the hold facing the side
        self.assertLess(st["error_deg"], 5.0)
        self.assertTrue(st["inside_tolerance"])

    def test_direction_check_passes_over_the_real_sit_up(self):
        # Scored on direction, the sit-up hold facing the side is 90 degrees off, so step 5 is paired
        # with the shorter closing hold facing the mark instead, and the real sit-up goes unscored.
        real = self.analyze("elevation")
        st = self.analyze("direction")
        self.assertIsNotNone(st["hold_index"])
        self.assertAlmostEqual(st["measured_azimuth_deg"], 0.0, delta=5.0)
        self.assertNotEqual(st["hold_index"], real["hold_index"])
        self.assertLess(st["held_s"], real["held_s"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
