"""What a first real recording can throw at analyze_session.py.

Odd files, a phone worn another way round, a missed or sloppy nod, a recording
that starts or stops mid-movement, gaps in the data, a head that turns slowly
while it is supposed to be still.

The recordings come from the scripted head in test_first_principles.py, not
from make_synthetic.py. A test marked "before the fix" failed on the tool as I
received it; the comment says how.

Run:
  py -3 tools/headpath/test_robustness.py     (from the project folder)
"""

import contextlib
import io
import math
import sys
import unittest
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import analyze_session as an  # noqa: E402
import test_first_principles as fp  # noqa: E402  (the generator)


def notes_with(result, text):
    return [n for n in result["notes"] if text in n]


def angle_between(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    c = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
    return math.degrees(math.acos(max(-1.0, min(1.0, c))))


class FilesAndFolders(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.head = fp.simple_cases()
        cls.samples = fp.record(cls.head, fp.phone_in_head(cls.head))
        cls.files = fp.export_files(cls.samples)
        cls.base = an.analyze(fp.write_files(cls.files, fp.tmp_dir() / "rb-base.zip"), write=False)

    def same_as_base(self, r, tol=0.3):
        self.assertEqual(len(r["holds"]), len(self.base["holds"]))
        for a, b in zip(r["holds"], self.base["holds"]):
            self.assertLess(angle_between(a["face_dir"], b["face_dir"]), tol)

    def test_base_is_right(self):
        self.assertEqual(len(self.base["holds"]), len(self.head.holds))
        for name, err in fp.direction_errors(self.base, self.head).items():
            self.assertLess(err, 1.0, name)

    def test_folder_instead_of_zip(self):
        self.same_as_base(an.analyze(fp.write_files(self.files, fp.tmp_dir() / "rb-folder", as_folder=True), write=False))

    def test_folder_that_holds_the_unpacked_export_one_level_down(self):
        fp.write_files(self.files, fp.tmp_dir() / "rb-outer" / "rb-inner", as_folder=True)
        self.same_as_base(an.analyze(fp.tmp_dir() / "rb-outer", write=False))

    def test_byte_order_mark_and_windows_line_ends(self):
        files = fp.export_files(self.samples, newline="\r\n", bom=True)
        self.assertTrue(files["Gyroscope.csv"].startswith(chr(0xFEFF) + '"Time (s)"'))
        self.same_as_base(an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-bom.zip"), write=False))
        self.same_as_base(an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-bom", as_folder=True), write=False))

    def test_ios_file_with_unfilled_last_attitude_row(self):
        # before the fix: ValueError from numpy on the "" cells, on every iPhone export with Attitude ticked
        files = fp.export_files(self.samples, style="ios")
        self.assertTrue(files["Orientation.csv"].endswith(',""'))
        r = an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-ios.zip"), write=False)
        self.same_as_base(r)
        self.assertFalse(notes_with(r, "missing values"))

    def test_zip_repacked_on_a_mac(self):
        # A Mac adds a binary companion file ._<name>.csv for each file. before the fix: it was parsed like
        # data, and one with a line break among its bytes stopped the run with a numpy ValueError
        junk = bytes([0, 5, 22, 7, 0, 2, 0, 0]) + b"Mac OS X        \n" + bytes(20) + b"\n\x00\x01ATTR;\x9a\n" + bytes(8)
        files = {"session/" + name: text for name, text in self.files.items()}
        files["__MACOSX/session/._Accelerometer.csv"] = junk
        files["session/._Gyroscope.csv"] = junk
        self.same_as_base(an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-mac.zip"), write=False))

    def test_cut_off_last_line_and_empty_cells(self):
        # before the fix: numpy ValueError ("the number of columns changed", "could not convert string ''")
        files = dict(self.files)
        lines = files["Accelerometer.csv"].rstrip("\n").split("\n")
        lines[500] = lines[500].split(",")[0] + ",,1.0E0,"
        lines.append("9.999E1,1.2")
        files["Accelerometer.csv"] = "\n".join(lines)
        self.same_as_base(an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-cut.zip"), write=False))

    def test_many_incomplete_rows_are_reported(self):
        files = dict(self.files)
        lines = files["Magnetometer.csv"].rstrip("\n").split("\n")
        for i in range(100, 400):
            lines[i] = lines[i].split(",")[0] + ",NaN,NaN,NaN"
        files["Magnetometer.csv"] = "\n".join(lines) + "\n"
        r = an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-nan.zip"), write=False)
        self.assertTrue(notes_with(r, "Magnetometer.csv: 300 of"))

    def test_typographic_minus_sign(self):
        # The iOS writer formats numbers with the phone's region settings, and some regions use U+2212 for
        # the minus sign. I have no real file that shows it. before the fix: numpy ValueError
        files = dict(self.files)
        head, body = files["Gyroscope.csv"].split("\n", 1)
        files["Gyroscope.csv"] = head + "\n" + body.replace("-", chr(0x2212))
        self.same_as_base(an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-minus.zip"), write=False))

    def test_text_in_a_file_the_tool_uses_is_a_plain_error(self):
        # before the fix: a numpy traceback instead of a message
        files = dict(self.files)
        lines = files["Gyroscope.csv"].split("\n")
        lines[300] = "1.0E0,oops,2.0E0,3.0E0"
        files["Gyroscope.csv"] = "\n".join(lines)
        with self.assertRaises(an.SessionError) as ctx:
            an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-text.zip"), write=False)
        self.assertIn("Gyroscope.csv, line 301", str(ctx.exception))
        self.assertIn("oops", str(ctx.exception))

    def test_text_in_a_file_the_tool_does_not_use_is_ignored(self):
        # before the fix: every CSV was parsed before the tool decided whether it needed it
        files = dict(self.files)
        files["Location.csv"] = '"Time (s)","Latitude (°)","Longitude (°)"\nno fix yet\n1.0E0,"",""\n'
        r = an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-loc.zip"), write=False)
        self.same_as_base(r)
        self.assertTrue(notes_with(r, "Ignored Location.csv"))

    def test_file_that_is_not_a_zip(self):
        path = fp.tmp_dir() / "rb-notzip.zip"
        path.write_bytes(b"this is not a zip file")
        with self.assertRaises(an.SessionError):
            an.analyze(path, write=False)

    def test_accelerometer_and_gyroscope_only(self):
        files = fp.export_files({k: self.samples[k] for k in ("acc", "gyr")})
        r = an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-accgyr.zip"), write=False)
        self.same_as_base(r)
        self.assertIn("No magnetometer data", r["heading_source"])
        self.assertIsNone(r["attitude_up_vs_gravity_deg"])

    def test_attitude_only(self):
        path = fp.write_files(fp.export_files({"att": self.samples["att"]}), fp.tmp_dir() / "rb-att.zip")
        with self.assertRaises(an.SessionError) as ctx:
            an.analyze(path, write=False)
        self.assertIn("--source attitude", str(ctx.exception))
        r = an.analyze(path, settings=an.Settings(source="attitude"), write=False)
        self.same_as_base(r, tol=1.0)
        # before the fix: nothing said that the nod calibration had been skipped
        self.assertTrue(notes_with(r, "The nod calibration needs the gyroscope"))

    def test_linear_acceleration_in_place_of_the_accelerometer(self):
        # An accelerometer file without gravity cannot give the tilt. before the fix: the tilt was taken from
        # the noise and the run went on to a report
        t, v = self.samples["acc"]
        files = fp.export_files(dict(self.samples, acc=(t, np.random.default_rng(1).normal(0.0, 0.05, v.shape))))
        with self.assertRaises(an.SessionError) as ctx:
            an.analyze(fp.write_files(files, fp.tmp_dir() / "rb-lin.zip"), write=False)
        self.assertIn("does not contain gravity", str(ctx.exception))

    def test_command_line(self):
        path = fp.write_files(self.files, fp.tmp_dir() / "rb-cli.zip")
        out = fp.tmp_dir() / "rb-cli-out"
        with contextlib.redirect_stdout(io.StringIO()) as printed:
            code = an.main([str(path), "--out", str(out), "--bias-updates", "start"])
        self.assertEqual(code, 0)
        self.assertIn("7 holds", printed.getvalue())
        report = (out / "report.md").read_text(encoding="utf-8")
        self.assertIn("kept for the whole session (--bias-updates start)", report)
        self.assertIn("## All holds", report)
        bad = fp.tmp_dir() / "rb-cli-bad.zip"
        bad.write_bytes(b"not a zip")
        with contextlib.redirect_stderr(io.StringIO()) as errors:
            self.assertEqual(an.main([str(bad)]), 2)
        self.assertIn("error:", errors.getvalue())


class PhoneWornAnotherWay(unittest.TestCase):
    """Default --mount, phone not in the default position, nod done as the protocol says."""

    @classmethod
    def setUpClass(cls):
        cls.head = fp.with_nod_first()

    def run_mount(self, name, mount, settings=None, **offsets):
        return fp.analyze_head("rb-mount-" + name, self.head, fp.phone_in_head(self.head, mount, **offsets),
                               settings=settings)

    def assert_right(self, r, tol=1.5):
        for name, err in fp.direction_errors(r, self.head).items():
            self.assertLess(err, tol, name)

    def test_default_position_gives_no_mounting_warning(self):
        r = self.run_mount("default", "screen out, top up", slope_deg=15.0, turned_right_deg=8.0)
        self.assert_right(r)
        self.assertTrue(r["nod"]["used"])
        self.assertGreater(r["nod"]["face_down_deg"], 15.0)
        self.assertLess(r["nod"]["face_up_deg"], 2.0)
        for text in ("During the nod", "sideways on the forehead", "calls up", "Calibration pose:", "gap(s)", "paused"):
            self.assertFalse(notes_with(r, text), text)

    def test_phone_upside_down(self):
        # before the fix: the nod axis took its sign from --mount, the face direction came out reversed
        # and every elevation had the wrong sign (lying back 60 read -37.7 instead of +37.8)
        r = self.run_mount("down", "screen out, top down", slope_deg=10.0)
        self.assertTrue(r["nod"]["used"])
        self.assert_right(r)
        self.assertTrue(notes_with(r, "calls up"))

    def test_phone_sideways(self):
        # before the fix: the nod was refused ("rotation axis 90 deg from the left-right axis given by --mount")
        for mount in ("screen out, top to the left", "screen out, top to the right"):
            r = self.run_mount("side", mount, slope_deg=10.0, turned_right_deg=-7.0)
            self.assertTrue(r["nod"]["used"], mount)
            self.assert_right(r)

    def test_screen_against_the_forehead_is_flagged(self):
        # Gravity cannot show this one. Only the nod can: chin down reads as face up.
        # before the fix: every elevation had the wrong sign and nothing said so
        r = self.run_mount("in", "screen in, top up", slope_deg=-10.0)
        self.assertTrue(notes_with(r, "During the nod the face went up"))
        errs = fp.direction_errors(r, self.head)
        self.assertGreater(errs["back 60"], 60.0)

    def test_screen_against_the_forehead_with_the_matching_mount_option(self):
        r = self.run_mount("in-ok", "screen in, top up", settings=an.Settings(mount="-z,+y"), slope_deg=-10.0)
        self.assert_right(r)
        self.assertFalse(notes_with(r, "During the nod"))


class Nod(unittest.TestCase):
    MOUNT = dict(slope_deg=15.0, turned_right_deg=8.0)

    def session(self, head):
        head.hold(5.0, "after nod")
        head.turn_right(45.0, 1.5).hold(6.0, "right 45")
        head.lie_back(60.0, 3.0).hold(6.0, "back 60")
        return head

    def test_small_movement_before_the_nod(self):
        # before the fix: only the first movement after the start pose was looked at, so a twitch hid the nod
        # and lying back 60 came out 6.6 degrees off
        h = fp.Head(10.0)
        h.hold(4.0, "start")
        h.turn_right(6.0, 0.25).turn_right(-6.0, 0.25).hold(6.0)
        self.session(h.nod(18.0, 3, 2.0))
        r = fp.analyze_head("rb-twitch", h, fp.phone_in_head(h, **self.MOUNT))
        self.assertTrue(r["nod"]["used"])
        self.assertAlmostEqual(r["calibration"]["mount_yaw_deg"], 8.0, delta=1.0)
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 1.5, name)

    def test_nod_left_out(self):
        h = fp.Head(10.0)
        h.hold(10.0, "start")
        h.turn_right(45.0, 1.5).hold(6.0, "right 45")
        h.lie_back(60.0, 3.0).hold(6.0, "back 60")
        r = fp.analyze_head("rb-nonod", h, fp.phone_in_head(h, **self.MOUNT))
        self.assertFalse(r["nod"]["used"])
        self.assertTrue(notes_with(r, "No usable nod"))

    def test_nod_with_the_head_tipping_sideways_is_flagged(self):
        # The nod axis is taken as the ear-to-ear axis, so 14 degrees of sideways tip in the nod turn the
        # result by 14 degrees. before the fix: nothing said so (lying back 60 came out 10 degrees off)
        h = fp.Head(10.0)
        h.hold(10.0, "start")
        tipped = h.right() * math.cos(math.radians(14.0)) + h.face() * math.sin(math.radians(14.0))
        for _ in range(3):
            h.turn(tipped, -18.0, 1.0).turn(tipped, 18.0, 1.0)
        self.session(h)
        r = fp.analyze_head("rb-tipped", h, fp.phone_in_head(h, **self.MOUNT))
        self.assertTrue(r["nod"]["used"])
        self.assertAlmostEqual(r["calibration"]["mount_yaw_deg"], 22.0, delta=1.5)
        self.assertTrue(notes_with(r, "sideways on the forehead"))


class StartAndEnd(unittest.TestCase):
    MOUNT = dict(slope_deg=15.0, turned_right_deg=8.0)

    def body(self, h):
        h.hold(10.0, "start")
        h.nod(18.0, 3, 2.0).hold(5.0, "after nod")
        h.turn_right(45.0, 1.5).hold(6.0, "right 45")
        h.lie_back(60.0, 3.0).hold(6.0, "back 60")
        return h

    def test_starts_and_ends_in_the_middle_of_a_movement(self):
        h = fp.Head(10.0)
        h.turn(h.right(), -30.0, 1.0).turn(h.right(), 30.0, 0.8)
        self.body(h).lie_back(-30.0, 1.0)
        r = fp.analyze_head("rb-mid", h, fp.phone_in_head(h, **self.MOUNT))
        self.assertAlmostEqual(r["t0_phyphox_s"], 1.8, delta=0.3)
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 1.5, name)
        self.assertTrue(notes_with(r, "Calibration pose:"))

    def test_pause_in_another_pose_before_the_start_pose(self):
        # The first still period of 2 s is taken as the calibration pose. Here it is a pause with the head
        # down while the band is adjusted. before the fix: every direction was wrong and nothing said so
        h = fp.Head(10.0)
        h.turn(h.right(), -40.0, 1.5).turn(h.face(), 25.0, 1.5).hold(2.5)
        h.turn(h.face(), -25.0, 1.0).turn(h.right(), 40.0, 1.0)
        self.body(h)
        p = fp.phone_in_head(h, **self.MOUNT)
        r = fp.analyze_head("rb-pause-first", h, p)
        self.assertTrue(notes_with(r, "Calibration pose: the still period from phyphox time 2.8 to 5.5 s"))
        self.assertGreater(max(fp.direction_errors(r, h, ["right 45", "back 60"]).values()), 20.0)
        r = fp.analyze_head("rb-pause-first-t", h, p, settings=an.Settings(t_start=h.holds["start"][0] + 0.3))
        self.assertFalse(notes_with(r, "Calibration pose:"))
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 1.5, name)

    def test_sensor_that_stops_early(self):
        # before the fix: the session was cut to the shortest sensor and nothing said so
        h = self.body(fp.Head(10.0))
        samples = fp.record(h, fp.phone_in_head(h, **self.MOUNT))
        t, v = samples["gyr"]
        samples["gyr"] = (t[t < 27.0], v[t < 27.0])
        r = an.analyze(fp.write_export(samples, fp.tmp_dir() / "rb-short.zip"), write=False)
        self.assertTrue(notes_with(r, "The sensors do not cover the same time"))
        self.assertLess(r["duration_s"], 27.1)


class GapsAndPauses(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.head = fp.with_nod_first()                      # right turn at 19 to 20.5 s, lie-back at 26.5 to 29.5 s
        cls.samples = fp.record(cls.head, fp.phone_in_head(cls.head, slope_deg=15.0, turned_right_deg=8.0))

    def test_gyroscope_gap_during_a_turn(self):
        # before the fix: 0.8 s without gyroscope samples in the right turn left 7 degrees of heading error
        # in every later hold, with no note
        samples = dict(self.samples)
        t, v = samples["gyr"]
        keep = (t < 19.35) | (t > 20.15)
        samples["gyr"] = (t[keep], v[keep])
        r = an.analyze(fp.write_export(samples, fp.tmp_dir() / "rb-gap.zip"), write=False)
        self.assertTrue(notes_with(r, "Gyroscope: 1 gap(s) longer than 0.10 s"))
        self.assertGreater(fp.direction_errors(r, self.head)["right 45"], 4.0)

    def test_recording_paused_and_started_again(self):
        # phyphox leaves the pause out of the time column, so only meta/time.csv shows it.
        # before the fix: meta/time.csv was not read
        samples = {}
        for kind, (t, v) in self.samples.items():
            keep = (t < 27.0) | (t > 29.0)
            t2 = t[keep].copy()
            t2[t2 > 29.0] -= 2.0
            samples[kind] = (t2, v[keep])
        events = [("START", 0.0), ("PAUSE", 27.0), ("START", 27.0), ("PAUSE", self.head.t - 2.0)]
        for as_folder in (False, True):
            path = fp.write_export(samples, fp.tmp_dir() / ("rb-paused" if as_folder else "rb-paused.zip"),
                                   as_folder=as_folder, time_events=events)
            r = an.analyze(path, write=False)
            self.assertTrue(notes_with(r, "paused and started again 1 time(s), at phyphox time 27.0 s"))

    def test_whole_recording_has_neither_note(self):
        r = an.analyze(fp.write_export(self.samples, fp.tmp_dir() / "rb-whole.zip"), write=False)
        self.assertFalse(notes_with(r, "gap(s)"))
        self.assertFalse(notes_with(r, "paused"))
        self.assertFalse(notes_with(r, "do not cover the same time"))


def epley_with_slowly_turning_holds(turn_deg, hold_s=25.0):
    """Right-side positions, but in each hold the head keeps turning slowly about the vertical."""
    h = fp.Head(20.0)

    def slow_hold(name):
        t0 = h.t
        if turn_deg:
            h.turn(h.U0, turn_deg, hold_s)
        else:
            h.hold(hold_s)
        h.holds[name] = (t0, h.t, h.pose(0.5 * (t0 + h.t))[0])      # the pose halfway is the mean pose

    h.hold(10.0, "start")
    h.nod(18.0, 3, 2.0).hold(5.0, "after nod")
    h.turn_right(45.0, 1.5)
    slow_hold("step 1")
    h.lie_back(110.0, 3.5)
    slow_hold("step 2")
    h.turn(h.crown(), 90.0, 2.5)
    slow_hold("step 3")
    h.turn(h.F0, -90.0, 3.0)
    slow_hold("step 4")
    h.go_to(h.H0, 4.0).hold(15.0, "end")
    return h


class SlowlyTurningHead(unittest.TestCase):
    """The assumption behind the gyro bias updates: a head in a hold does not turn at all."""

    def test_turn_of_5_degrees_per_hold_is_flagged_and_can_be_recovered(self):
        # 0.2 deg/s for 25 s in each hold. With bias updates in every hold the tool reads that as gyro bias:
        # steps 1 to 4 come out 3, 5, 9 and 11 degrees off and the end pose 18 degrees off.
        # before the fix: nothing in the report pointed at the cause
        h = epley_with_slowly_turning_holds(5.0)
        p = fp.phone_in_head(h, slope_deg=10.0)
        r = fp.analyze_head("rb-slow", h, p)
        self.assertTrue(notes_with(r, "Gyro bias: with --bias-updates start"))
        other = r["gyro_bias"]["other_treatment"]
        self.assertEqual(other["treatment"], "start")
        self.assertGreater(other["max_change_deg"], 10.0)
        self.assertGreater(r["closure"]["angle_from_start_deg"], 10.0)
        r = fp.analyze_head("rb-slow-start", h, p, settings=an.Settings(bias_updates="start"))
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 1.0, name)
        self.assertLess(r["closure"]["angle_from_start_deg"], 1.0)
        self.assertEqual(r["gyro_bias"]["other_treatment"]["treatment"], "holds")

    def test_magnetometer_fusion_in_a_clean_field_follows_the_real_turn(self):
        # also a check of the sign of the magnetometer correction: with the wrong sign the heading runs away
        h = epley_with_slowly_turning_holds(5.0)
        r = fp.analyze_head("rb-slow-mag", h, fp.phone_in_head(h, slope_deg=10.0), settings=an.Settings(mag="fuse"))
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 2.0, name)
        self.assertLess(r["closure"]["angle_from_start_deg"], 1.5)

    def test_still_head_with_a_constant_gyro_bias_gives_no_warning(self):
        h = epley_with_slowly_turning_holds(0.0)
        p = fp.phone_in_head(h, slope_deg=10.0)
        for mode in ("holds", "start"):
            r = fp.analyze_head("rb-still-" + mode, h, p, settings=an.Settings(bias_updates=mode),
                                gyro_bias_deg_s=(0.3, -0.2, 0.25))
            self.assertFalse(notes_with(r, "Gyro bias:"), mode)
            self.assertLess(r["gyro_bias"]["other_treatment"]["max_change_deg"], 1.0)
            for name, err in fp.direction_errors(r, h).items():
                self.assertLess(err, 1.0, name)

    def test_unknown_setting_is_refused(self):
        h = fp.simple_cases()
        with self.assertRaises(an.SessionError):
            fp.analyze_head("rb-badmode", h, fp.phone_in_head(h), settings=an.Settings(bias_updates="never"))


class ZeroButton(unittest.TestCase):
    """The Zero button of the attitude view turns the exported quaternion into an offset from another pose."""

    @classmethod
    def setUpClass(cls):
        cls.head = fp.simple_cases()
        samples = fp.record(cls.head, fp.phone_in_head(cls.head))
        t, q = samples["att"]
        a = math.radians(40.0) / 2.0
        ref = np.array([math.cos(a), -math.sin(a) * 0.6, -math.sin(a) * 0.8, 0.0])     # conjugate of the zero pose
        w = ref[0] * q[:, 0] - ref[1] * q[:, 1] - ref[2] * q[:, 2] - ref[3] * q[:, 3]
        x = ref[0] * q[:, 1] + ref[1] * q[:, 0] + ref[2] * q[:, 3] - ref[3] * q[:, 2]
        y = ref[0] * q[:, 2] - ref[1] * q[:, 3] + ref[2] * q[:, 0] + ref[3] * q[:, 1]
        z = ref[0] * q[:, 3] + ref[1] * q[:, 2] - ref[2] * q[:, 1] + ref[3] * q[:, 0]
        samples["att"] = (t, np.column_stack([w, x, y, z]))
        cls.path = fp.write_export(samples, fp.tmp_dir() / "rb-zero.zip")

    def test_fusion_result_is_not_touched(self):
        r = an.analyze(self.path, write=False)
        for name, err in fp.direction_errors(r, self.head).items():
            self.assertLess(err, 1.0, name)
        self.assertGreater(r["attitude_up_vs_gravity_deg"], 20.0)
        self.assertTrue(notes_with(r, "The Zero button in phyphox may have been pressed"))

    def test_source_attitude_says_it_cannot_be_trusted(self):
        # before the fix: the up-axis check ran only for --source fusion
        try:
            r = an.analyze(self.path, settings=an.Settings(source="attitude"), write=False)
        except an.SessionError:
            return
        self.assertTrue(notes_with(r, "with --source attitude the directions in this report are not reliable"))


class StepMatchingNote(unittest.TestCase):

    def test_hold_far_from_its_target_is_flagged(self):
        # Steps are matched to holds in order and every step gets a hold when there are enough holds, so a
        # step can end up on a hold that belongs elsewhere. before the fix: the error was printed, nothing more
        h = fp.epley_right(hold_s=6.0)
        names = ["step 1", "step 2", "step 3", "step 4", "step 5"]
        good = fp.targets_file(h, names, name="rb-targets-good.json", hold_s=4.0)
        p = fp.phone_in_head(h, slope_deg=12.0)
        r = fp.analyze_head("rb-match-good", h, p, targets=good)
        self.assertFalse(notes_with(r, "more than twice the tolerance"))
        # the same session scored against the positions in another order: step 2 and step 3 exchanged
        swapped = fp.targets_file(h, ["step 1", "step 3", "step 2", "step 4", "step 5"], name="rb-targets-swapped.json",
                                  hold_s=4.0)
        r = fp.analyze_head("rb-match-swapped", h, p, targets=swapped)
        self.assertEqual(len(notes_with(r, "more than twice the tolerance")), 2)
        self.assertGreater(r["steps"][1]["error_deg"], 40.0)

    def test_extra_pause_plus_a_skipped_step_shifts_the_matching(self):
        # A glance to the side and a pause facing front, then steps 1, 2, 4 and 5 done exactly; step 3 is
        # left out. Five holds for five steps, so the matching (which I did not change) gives every step a
        # hold: step 1 gets the pause, step 2 the step 1 hold, step 3 the step 2 hold. The report then
        # shows errors of 45, 71 and 90 degrees for steps 1 to 3 although steps 1 and 2 were right.
        # before the fix: nothing warned about it
        names = ["step 1", "step 2", "step 3", "step 4", "step 5"]
        targets = fp.targets_file(fp.epley_right(), names, name="rb-targets-shift.json", hold_s=4.0)
        h = fp.Head(75.0)
        h.hold(8.0, "start")
        h.turn_right(-30.0, 1.5).hold(2.0).turn_right(30.0, 1.5).hold(5.0, "pause")
        h.turn_right(45.0, 1.5).hold(6.0, "step 1")
        h.lie_back(110.0, 3.5).hold(6.0, "step 2")
        h.go_to(fp.on_left_side_face_45_down(h), 3.5).hold(6.0, "step 4")
        h.go_to(h.H0, 4.0).hold(6.0, "step 5")
        r = fp.analyze_head("rb-match-shift", h, fp.phone_in_head(h, slope_deg=12.0), targets=targets)
        for name, err in fp.direction_errors(r, h).items():
            self.assertLess(err, 1.5, name)                  # the directions themselves are measured right
        self.assertEqual([st["hold_index"] for st in r["steps"]], [1, 2, 3, 4, 5])
        self.assertEqual([round(st["error_deg"]) for st in r["steps"][:3]], [45, 71, 90])
        self.assertEqual(len(notes_with(r, "more than twice the tolerance")), 3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
