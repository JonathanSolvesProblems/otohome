"""The loader and the fusion against real phyphox exports.

The files in samples/ are real "simple experiment" CSV exports that other people
published on GitHub. They are untrusted data: run this file with -I,
  py -3 -I tools/headpath/test_real_exports.py        (from the project folder)
Tests skip when a sample folder is missing.

Where the samples come from (downloaded 2026-11-24, files unchanged):

  samples/kiseki-data3-walk-002, samples/kiseki-data001-a-1
    github.com/tenshin4869/kiseki-viewer at commit 0b208bede20de698a0c19fae46bd8e5d50ef2d56,
    data/Data3/Walk_002 and data/Data001/A-1. iPhone16,1, phyphox 1.2.0 (build 17272), file format 1.19.
    Sets: Accelerometer, Gravity, Gyroscope, Location, Magnetometer, Orientation, plus meta/.
    A person walking with the phone in the hand, 7 and 10 s.
  samples/android-g39-driving1, samples/android-g39-driving2
    github.com/mrushad/ml4qs-G39 at commit 334c5b9146a9104304025d5d775d9d485ea222d4,
    data/raw/DrivingData1 2025-06-19 19-26-19 and DrivingData2 2025-06-19 14-30-43.
    Samsung SM-G990E, Android 15, phyphox 1.1.16. Sets: Accelerometer, Gyroscope, Light,
    Linear Acceleration, Location, Magnetometer, Pressure, Proximity, plus meta/. No Orientation set.
    DrivingData2 was paused and started again (two START rows in meta/time.csv).
  samples/android-g47-empty
    github.com/tricodex/ml4qs_g47 at commit 16c98c84c1c520b9afa69e5ba79cafaec90381f7, datasets/group47/data3.
    Samsung SM-G998B, phyphox 1.1.11, semicolon export with headers only (no data rows), headers
    mangled by a spreadsheet.

I found no public Android export that contains the Orientation set, so the Android attitude
file is checked against the phyphox source only.

What the phyphox source says (read 2026-11-24):

  Android, github.com/phyphox/phyphox-android at 45fa55a0727653ccce439b86acb69c00cf435436
    app/src/main/java/de/rwth_aachen/phyphox/ExperimentList/handler/SimpleExperimentCreator.java
      lines 464-468, 472-476, 512-516: sets Accelerometer, Gyroscope, Magnetometer with the columns
        "Time (s)", "Acceleration x (m/s^2)" ..., "Gyroscope x (rad/s)" ..., "Magnetic field x (µT)" ...
      lines 538-547: set "Orientation" with "Time (s)", "w", "x", "y", "z", "Direct", "Yaw", "Pitch", "Roll"
      lines 564-600: w, x, y, z come out of an analysis step (the conjugate of the Zero reference times the
        sensor quaternion, sign chosen so that w >= 0), so the time column can be longer than the others
    app/src/main/java/de/rwth_aachen/phyphox/DataExport.java
      line 162: numbers as "0.000000000E0"; line 177: one zip entry <set name>.csv per set;
      line 203: a cell with no value is written NaN; lines 220 and 242: meta/device.csv and meta/time.csv
    app/src/main/java/de/rwth_aachen/phyphox/SensorInput.java
      line 81: attitude is the rotation vector sensor; line 372: w = sqrt(1 - x^2 - y^2 - z^2)
  iOS, github.com/phyphox/phyphox-ios at b7558d64b2bc7963bfe9e6c9f7ff67b6e3dfcecf
    phyphox-iOS/phyphox/UI/MainView/CreateExperiment/SimpleExperimentTemplete.swift
      lines 608-612, 670-674, 692-696: the same set names, but the columns are "X (m/s^2)", "X (rad/s)",
        "X (µT)" and so on; lines 619-628: the Orientation set is the same as on Android
    phyphox-iOS/phyphox/Experiments/Data-Input/ExperimentSensorInput.swift
      line 64 and 333-335: accelerometer in g times -9.81, which gives the Android sign and m/s^2;
      lines 349-354: gyroscope = Core Motion rotationRate in rad/s;
      lines 462-465: attitude turned so that y points north, "to match Android orientation"
    phyphox-iOS/phyphox/Experiments/Export/ExperimentExportSet.swift
      lines 61-87: ten significant digits, no line break after the last row. The current source pads a
        short column with NaN; version 1.2.0, which wrote the samples, pads with "".
"""

import sys
import unittest
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import analyze_session as an  # noqa: E402

SAMPLES = HERE / "samples"
IOS = [SAMPLES / "kiseki-data3-walk-002", SAMPLES / "kiseki-data001-a-1"]
ANDROID = [SAMPLES / "android-g39-driving1", SAMPLES / "android-g39-driving2"]
ANDROID_EMPTY = SAMPLES / "android-g47-empty"


def need(*folders):
    missing = [f.name for f in folders if not f.is_dir()]
    return unittest.skipIf(missing, "sample not downloaded: " + ", ".join(missing))


def first_line(path):
    with open(path, encoding="utf-8") as fh:
        return fh.readline().rstrip("\r\n")


def tool_against_phone_attitude(folder):
    """Run the tool's filter on a real recording, starting from the phone's own first attitude.

    Returns (largest tilt difference, heading difference at the end), in degrees.
    """
    sensors, _, _ = an.load_export(folder)
    fs = 100.0
    dt = 1.0 / fs
    t_lo = max(sensors[k][0][0] for k in ("acc", "gyr", "att"))
    t_hi = min(sensors[k][0][-1] for k in ("acc", "gyr", "att"))
    n = int((t_hi - t_lo) * fs) + 1
    tg = t_lo + dt * np.arange(n)
    centered = np.concatenate([tg - dt / 2, [tg[-1] + dt / 2]])
    gyr_i = np.vstack([an.interval_mean(*sensors["gyr"], tg), np.zeros((1, 3))])
    acc_c = an.interval_mean(*sensors["acc"], centered)
    att = an.resample_quat(*sensors["att"], tg)
    q, _ = an.fuse(dt, gyr_i, acc_c, None, np.zeros(n, bool), att[0], an.Settings(), 9.81, None)
    tilt = an.angle_deg(an.qrot(an.qconj(q), [0.0, 0.0, 1.0]), an.qrot(an.qconj(att), [0.0, 0.0, 1.0]))
    rel = an.qmul(att, an.qconj(q))
    heading = np.degrees(2.0 * np.arctan2(rel[:, 3], rel[:, 0]))
    return float(tilt.max()), float(heading[-1])


class RealIosExport(unittest.TestCase):

    @need(*IOS)
    def test_file_layout_is_what_the_loader_expects(self):
        for folder in IOS:
            self.assertEqual(first_line(folder / "Accelerometer.csv"), '"Time (s)","X (m/s^2)","Y (m/s^2)","Z (m/s^2)"')
            self.assertEqual(first_line(folder / "Gyroscope.csv"), '"Time (s)","X (rad/s)","Y (rad/s)","Z (rad/s)"')
            self.assertEqual(first_line(folder / "Magnetometer.csv"), '"Time (s)","X (µT)","Y (µT)","Z (µT)"')
            self.assertEqual(first_line(folder / "Orientation.csv"),
                             '"Time (s)","w","x","y","z","Direct (°)","Yaw (°)","Pitch (°)","Roll (°)"')
            last = (folder / "Orientation.csv").read_text(encoding="utf-8").splitlines()[-1]
            self.assertTrue(last.endswith(',"","","","","","","",""'), last)
            self.assertTrue((folder / "meta" / "time.csv").is_file())

    @need(*IOS)
    def test_loader_reads_every_set_it_uses(self):
        # before the fix this raised ValueError: could not convert string '""' to float64
        for folder in IOS:
            sensors, info, notes = an.load_export(folder)
            self.assertEqual(set(sensors), {"acc", "gyr", "mag", "att"})
            for kind in sensors:
                self.assertAlmostEqual(info[kind]["rate_hz"], 99.5, delta=0.5)
            self.assertEqual(info["att"]["samples"], info["gyr"]["samples"] - 1)   # the unfilled last row
            self.assertTrue(any("Location.csv" in n for n in notes))
            self.assertFalse(any("missing values" in n for n in notes))

    @need(*IOS)
    def test_accelerometer_is_positive_on_the_axis_that_points_up(self):
        # a phone held in the hand, screen up and tilted toward the face: +y and +z both point upward
        for folder in IOS:
            _, acc = an.load_export(folder)[0]["acc"]
            mean = acc.mean(axis=0)
            self.assertGreater(mean[1], 3.0)
            self.assertGreater(mean[2], 7.0)
            self.assertAlmostEqual(float(np.linalg.norm(mean)), 9.81, delta=0.3)

    @need(*IOS)
    def test_attitude_turns_phone_axes_into_a_world_with_z_up_and_y_north(self):
        for folder in IOS:
            sensors, _, _ = an.load_export(folder)
            t, q = sensors["att"]
            self.assertGreaterEqual(float(q[:, 0].min()), 0.0)                     # w is exported non-negative
            grav = an.load_export(folder / "Gravity.csv")[0]["acc"]              # the Gravity set on its own
            g = np.column_stack([np.interp(t, grav[0], grav[1][:, k]) for k in range(3)])
            up_world = an.qrot(q, an.unit(g))
            np.testing.assert_allclose(up_world.mean(axis=0), [0.0, 0.0, 1.0], atol=2e-3)
            mag = sensors["mag"]
            m = np.column_stack([np.interp(t, mag[0], mag[1][:, k]) for k in range(3)])
            field_world = an.qrot(q, m).mean(axis=0)
            self.assertGreater(field_world[1], 2.0 * abs(field_world[0]))         # mostly toward +y
            self.assertLess(field_world[2], 0.0)                                  # and down (northern hemisphere)

    @need(*IOS)
    def test_gyroscope_follows_the_right_hand_rule_in_phone_axes(self):
        # body rate from the attitude, 2 * conj(q) * dq/dt, against the gyroscope file
        for folder in IOS:
            sensors, _, _ = an.load_export(folder)
            t, q = sensors["att"]
            q = an.qalign(q)
            dq = (q[2:] - q[:-2]) / (t[2:] - t[:-2])[:, None]
            rate = 2.0 * an.qmul(an.qconj(q[1:-1]), dq)[:, 1:]
            gyr = np.column_stack([np.interp(t[1:-1], sensors["gyr"][0], sensors["gyr"][1][:, k]) for k in range(3)])
            for k in range(3):
                self.assertGreater(float(np.corrcoef(rate[:, k], gyr[:, k])[0, 1]), 0.9, f"{folder.name} axis {k}")

    @need(*IOS)
    def test_tool_filter_keeps_the_same_tilt_as_the_phone_attitude(self):
        for folder in IOS:
            tilt, _ = tool_against_phone_attitude(folder)
            self.assertLess(tilt, 2.0, folder.name)

    @need(IOS[0])
    def test_tool_heading_agrees_with_the_phone_where_the_field_is_steady(self):
        # Walk_002: field strength 40.6 to 41.3 µT. In A-1 the field grows from 50 to 58 µT and the phone's
        # own heading swings 29 degrees away from the gyro heading, which is the case the tool is built for.
        _, heading = tool_against_phone_attitude(IOS[0])
        self.assertLess(abs(heading), 2.0)


class RealAndroidExport(unittest.TestCase):

    @need(*ANDROID)
    def test_file_layout_is_what_the_loader_expects(self):
        for folder in ANDROID:
            self.assertEqual(first_line(folder / "Accelerometer.csv"),
                             '"Time (s)","Acceleration x (m/s^2)","Acceleration y (m/s^2)","Acceleration z (m/s^2)"')
            self.assertEqual(first_line(folder / "Gyroscope.csv"),
                             '"Time (s)","Gyroscope x (rad/s)","Gyroscope y (rad/s)","Gyroscope z (rad/s)"')
            self.assertEqual(first_line(folder / "Magnetometer.csv"),
                             '"Time (s)","Magnetic field x (µT)","Magnetic field y (µT)","Magnetic field z (µT)"')

    @need(*ANDROID)
    def test_loader_reads_every_set_it_uses(self):
        for folder in ANDROID:
            sensors, info, notes = an.load_export(folder)
            self.assertEqual(set(sensors), {"acc", "gyr", "mag"})
            for kind in sensors:
                self.assertAlmostEqual(info[kind]["rate_hz"], 100.0, delta=0.5)
            self.assertTrue(any("Linear Acceleration.csv" in n for n in notes))
            self.assertGreater(sensors["acc"][0][0], sensors["gyr"][0][0] + 0.1)   # each sensor starts on its own

    @need(ANDROID[0])
    def test_gyroscope_follows_the_right_hand_rule_in_phone_axes(self):
        # A world-fixed vector seen from the phone changes as dv/dt = -omega x v. Checked on the magnetic
        # field, which a car's acceleration does not disturb.
        sensors, _, _ = an.load_export(ANDROID[0])

        def smooth(v):
            k = np.ones(15) / 15.0
            return np.column_stack([np.convolve(v[:, i], k, mode="same") for i in range(3)])

        t = sensors["mag"][0][30:-30]
        m = smooth(sensors["mag"][1])[30:-30]
        w = np.column_stack([np.interp(t, sensors["gyr"][0], smooth(sensors["gyr"][1])[:, k]) for k in range(3)])
        measured = np.gradient(m, t, axis=0)
        predicted = -np.cross(w, m)
        self.assertGreater(float(np.corrcoef(measured.ravel(), predicted.ravel())[0, 1]), 0.7)

    @need(ANDROID[1])
    def test_pause_and_gap_are_reported(self):
        r = an.analyze(ANDROID[1], write=False)
        self.assertTrue(any("paused and started again 1 time(s)" in n for n in r["notes"]))
        self.assertTrue(any(n.startswith("Accelerometer: 1 gap(s)") for n in r["notes"]))

    @need(ANDROID_EMPTY)
    def test_export_with_headers_only_gives_a_plain_error(self):
        _, _, notes = an.load_export(ANDROID_EMPTY)
        self.assertTrue(any("Accelerometer.csv has no data rows" in n for n in notes))
        with self.assertRaises(an.SessionError):
            an.analyze(ANDROID_EMPTY, write=False)


if __name__ == "__main__":
    unittest.main(verbosity=2)
