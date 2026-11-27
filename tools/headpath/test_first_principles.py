"""First-principles check of analyze_session.py.

The recordings used here are generated in this file from the physical sign
conventions alone. Nothing is imported or copied from make_synthetic.py, and
the only thing taken from analyze_session.py is the code under test (analyze).
The point is to catch an assumption that the analyzer and its simulator share.

Conventions used to build the recordings:

  World axes: x east, y north, z up (right-handed).
  Phone axes: x to the right of the screen, y to the top, z out of the screen
    (right-handed, x = y cross z).
  Accelerometer (with g): at rest it reads +9.81 m/s^2 on the axis that points up.
  Gyroscope: rad/s about each phone axis, right-hand rule.
  Magnetometer: the Earth field in phone axes. The field points north and down
    (northern hemisphere).
  Attitude: quaternion (w, x, y, z) that turns phone coordinates into world
    coordinates with y toward magnetic north and z up. This is what phyphox
    exports on Android (rotation vector sensor) and, after its own conversion,
    on iOS. I checked it on real iOS exports: see test_real_exports.py.
  Default mounting: portrait, back of the phone on the forehead, screen away
    from the face, top up. So phone z = out of the face, phone y = toward the
    crown, phone x = y cross z = the person's LEFT.

  Bed frame of the results: +x the person's right at the start, +y up, +z toward
    the foot of the bed. Azimuth is positive to the right, elevation positive up.

Hand calculations the generator itself is checked against (GeneratorSelfCheck):

  sitting, facing the foot of the bed   accelerometer ( 0, +g, 0)
  turning the head to the right         a turn to the right is clockwise seen from
                                        above, so it is a negative rotation about
                                        the up axis, which is phone y: gyro y < 0
  nodding, chin going down              right cross face = up, so a positive
                                        rotation about the person's right axis lifts
                                        the face. Chin down is negative about the
                                        right axis, positive about the left axis,
                                        which is phone x: gyro x > 0
  lying back, face up                   phone z points up: accelerometer (0, 0, +g);
                                        on the way down gyro x < 0
  lying on the left side                phone x (the person's left) points down:
                                        accelerometer (-g, 0, 0)

Run:
  py -3 tools/headpath/test_first_principles.py     (from the project folder)
"""

import atexit
import json
import math
import shutil
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import analyze_session as an  # noqa: E402  (the code under test)

G = 9.81
_TMP = None


def tmp_dir():
    """Scratch folder for generated recordings (also used by test_robustness.py). Removed when Python exits."""
    global _TMP
    if _TMP is None:
        (HERE / "tests").mkdir(exist_ok=True)
        _TMP = Path(tempfile.mkdtemp(prefix="_fp_", dir=HERE / "tests"))
        atexit.register(shutil.rmtree, _TMP, ignore_errors=True)
    return _TMP


# ---------------------------------------------------------------------------
# Rotations (right-hand rule), written out here so nothing is shared with the analyzer
# ---------------------------------------------------------------------------

def rot(axis, angle_deg):
    """Matrices that turn vectors about `axis` by angle_deg (right-hand rule). angle_deg may be an array."""
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    k = np.array([[0.0, -a[2], a[1]], [a[2], 0.0, -a[0]], [-a[1], a[0], 0.0]])
    th = np.radians(np.atleast_1d(np.asarray(angle_deg, float)))
    out = np.eye(3)[None, :, :] + np.sin(th)[:, None, None] * k[None, :, :] \
        + (1.0 - np.cos(th))[:, None, None] * (k @ k)[None, :, :]
    return out if np.ndim(angle_deg) else out[0]


def axis_angle(w):
    """Axis and angle (degrees) of a proper rotation matrix, for angles away from 0 and 180."""
    ang = math.degrees(math.acos(max(-1.0, min(1.0, (np.trace(w) - 1.0) / 2.0))))
    v = np.array([w[2, 1] - w[1, 2], w[0, 2] - w[2, 0], w[1, 0] - w[0, 1]])
    return v / np.linalg.norm(v), ang


def quat_from_matrix(m):
    """(w, x, y, z) of a rotation matrix: a turn by theta about unit axis n is (cos(theta/2), n sin(theta/2))."""
    n = m.shape[0]
    q = np.zeros((n, 4))
    for i in range(n):
        r = m[i]
        tr = r[0, 0] + r[1, 1] + r[2, 2]
        if tr > 0:
            s = 2.0 * math.sqrt(1.0 + tr)
            q[i] = (0.25 * s, (r[2, 1] - r[1, 2]) / s, (r[0, 2] - r[2, 0]) / s, (r[1, 0] - r[0, 1]) / s)
        else:
            k = int(np.argmax(np.diag(r)))
            a, b = (k + 1) % 3, (k + 2) % 3
            s = 2.0 * math.sqrt(1.0 + r[k, k] - r[a, a] - r[b, b])
            v = [0.0, 0.0, 0.0]
            v[k] = 0.25 * s
            v[a] = (r[a, k] + r[k, a]) / s
            v[b] = (r[b, k] + r[k, b]) / s
            q[i] = ((r[b, a] - r[a, b]) / s, v[0], v[1], v[2])
    return q


# ---------------------------------------------------------------------------
# A scripted head
# ---------------------------------------------------------------------------

class Head:
    """Head pose over time, built from moves described in words.

    The pose is a 3x3 matrix whose columns are the world directions of the head's
    right ear axis, its crown (top of the head) and its face (nose). This column
    order (right, up, forward) is the left-handed bed frame of the results.
    """

    def __init__(self, heading_deg=30.0):
        h = math.radians(heading_deg)                       # compass direction the person faces at the start
        self.F0 = np.array([math.sin(h), math.cos(h), 0.0])  # toward the foot of the bed
        self.U0 = np.array([0.0, 0.0, 1.0])
        self.R0 = np.cross(self.F0, self.U0)                 # the person's right: forward cross up
        self.H0 = np.column_stack([self.R0, self.U0, self.F0])
        self.H = self.H0.copy()
        self.t = 0.0
        self.segments = []                                   # (t0, t1, pose at t0, world axis, angle)
        self.holds = {}                                      # name -> (t0, t1, pose)

    # current head axes in world coordinates
    def right(self):
        return self.H[:, 0].copy()

    def crown(self):
        return self.H[:, 1].copy()

    def face(self):
        return self.H[:, 2].copy()

    def hold(self, seconds, name=None):
        self.segments.append((self.t, self.t + seconds, self.H.copy(), np.array([0.0, 0.0, 1.0]), 0.0))
        if name:
            self.holds[name] = (self.t, self.t + seconds, self.H.copy())
        self.t += seconds
        return self

    def turn(self, axis_world, angle_deg, seconds):
        """Turn the head about a fixed world axis, right-hand rule, starting and ending at rest."""
        axis = np.asarray(axis_world, float)
        self.segments.append((self.t, self.t + seconds, self.H.copy(), axis, float(angle_deg)))
        self.H = rot(axis, angle_deg) @ self.H
        self.t += seconds
        return self

    def go_to(self, pose, seconds):
        """Move to another pose along the single rotation that joins the two."""
        axis, ang = axis_angle(pose @ self.H.T)
        return self.turn(axis, ang, seconds)

    # moves in words
    def turn_right(self, deg, seconds):
        return self.turn(self.U0, -deg, seconds)             # clockwise seen from above

    def chin_down(self, deg, seconds):
        return self.turn(self.right(), -deg, seconds)        # positive about the right axis lifts the face

    def lie_back(self, deg, seconds):
        return self.turn(self.R0, deg, seconds)              # the face goes up and over, the crown toward the head end

    def roll_to_left_side(self, deg, seconds):
        return self.turn(self.F0, -deg, seconds)             # about the bed's long axis: face up becomes face left

    def nod(self, deg, cycles, seconds_per_nod):
        for _ in range(cycles):
            self.chin_down(deg, seconds_per_nod / 2.0)
            self.chin_down(-deg, seconds_per_nod / 2.0)
        return self

    def pose(self, t):
        """Pose matrices (n, 3, 3) at times t."""
        t = np.atleast_1d(np.asarray(t, float))
        out = np.empty((len(t), 3, 3))
        done = np.zeros(len(t), bool)
        for t0, t1, h_start, axis, angle in self.segments:
            sel = (~done) & (t < t1)
            if not sel.any():
                continue
            s = np.clip((t[sel] - t0) / (t1 - t0), 0.0, 1.0)
            s = s * s * (3.0 - 2.0 * s)                      # zero speed at both ends
            out[sel] = rot(axis, angle * s) @ h_start if angle else h_start
            done |= sel
        out[~done] = self.H
        return out

    def bed_dir(self, v_world):
        """A world direction as (x, y, z) in the bed frame."""
        return np.array([np.dot(v_world, self.R0), np.dot(v_world, self.U0), np.dot(v_world, self.F0)])


def az_el(bed_dir):
    x, y, z = bed_dir
    return math.degrees(math.atan2(x, z)), math.degrees(math.asin(max(-1.0, min(1.0, y))))


# ---------------------------------------------------------------------------
# The phone on the head, and what its sensors read
# ---------------------------------------------------------------------------

MOUNTS = {
    # name: (phone z, phone y) as combinations of the head's (right, crown, face) axes
    "screen out, top up": ((0, 0, 1), (0, 1, 0)),            # the default in the protocol
    "screen in, top up": ((0, 0, -1), (0, 1, 0)),
    "screen out, top down": ((0, 0, 1), (0, -1, 0)),
    "screen out, top to the left": ((0, 0, 1), (-1, 0, 0)),
    "screen out, top to the right": ((0, 0, 1), (1, 0, 0)),
}


def phone_in_head(head, mount="screen out, top up", slope_deg=0.0, turned_right_deg=0.0, rolled_deg=0.0):
    """Fixed matrix P with phone axes = head pose @ P.

    slope_deg: the phone leans back with the forehead (its z axis points above the face direction).
    turned_right_deg: the phone is turned toward the person's right on the forehead.
    rolled_deg: the phone is rotated in its own plane.
    """
    zc, yc = MOUNTS[mount]
    z = head.H0 @ np.array(zc, float)
    y = head.H0 @ np.array(yc, float)
    x = np.cross(y, z)                                       # right-handed phone axes, in the world
    m0 = np.column_stack([x, y, z])
    off = rot(head.U0, -turned_right_deg) @ rot(head.R0, slope_deg) @ rot(head.F0, rolled_deg)
    return head.H0.T @ (off @ m0)


def _times(rate_hz, t_first, t_last, rng, jitter_s):
    t = np.arange(t_first, t_last, 1.0 / rate_hz)
    if jitter_s:
        t = np.sort(t + rng.uniform(-jitter_s, jitter_s, len(t)))
    return t


def record(head, p_mount, rates=None, starts=None, seed=0, jitter_s=0.0, gyro_bias_deg_s=(0.0, 0.0, 0.0),
           gyro_noise_deg_s=0.0, acc_noise=0.0, field_ut=50.0, dip_deg=60.0, sensors=("acc", "gyr", "mag", "att")):
    """Sensor samples for a scripted head. Returns {kind: (t, values)}."""
    rng = np.random.default_rng(seed)
    rates = dict({"acc": 100.0, "gyr": 100.0, "mag": 100.0, "att": 100.0}, **(rates or {}))
    starts = dict({"acc": 0.0, "gyr": 0.0, "mag": 0.0, "att": 0.0}, **(starts or {}))
    out = {}

    def phone(t):                                            # phone axes in the world, as columns
        return head.pose(t) @ p_mount

    if "acc" in sensors:
        t = _times(rates["acc"], starts["acc"], head.t, rng, jitter_s)
        up = np.array([0.0, 0.0, G])                         # at rest: +g along up, in phone axes
        v = np.einsum("nji,j->ni", phone(t), up)
        out["acc"] = (t, v + rng.normal(0.0, acc_noise, v.shape) if acc_noise else v)
    if "gyr" in sensors:
        t = _times(rates["gyr"], starts["gyr"], head.t, rng, jitter_s)
        h = 5e-4
        m = phone(t)
        dm = (phone(t + h) - phone(t - h)) / (2.0 * h)
        s = np.einsum("nji,njk->nik", m, dm)                 # M^T dM/dt = [omega]x, omega in phone axes
        v = np.column_stack([s[:, 2, 1], s[:, 0, 2], s[:, 1, 0]])
        v = v + np.radians(np.array(gyro_bias_deg_s))[None, :]
        if gyro_noise_deg_s:
            v = v + rng.normal(0.0, math.radians(gyro_noise_deg_s), v.shape)
        out["gyr"] = (t, v)
    if "mag" in sensors:
        t = _times(rates["mag"], starts["mag"], head.t, rng, jitter_s)
        d = math.radians(dip_deg)
        b = field_ut * np.array([0.0, math.cos(d), -math.sin(d)])   # north and down
        out["mag"] = (t, np.einsum("nji,j->ni", phone(t), b))
    if "att" in sensors:
        t = _times(rates["att"], starts["att"], head.t, rng, jitter_s)
        q = quat_from_matrix(phone(t))
        q = q * np.where(q[:, :1] < 0, -1.0, 1.0)            # phyphox exports w >= 0
        out["att"] = (t, q)
    return out


# ---------------------------------------------------------------------------
# Writing the samples the way phyphox does (taken from the phyphox source, see test_real_exports.py)
# ---------------------------------------------------------------------------

ANDROID = {
    "acc": ("Accelerometer", ["Time (s)", "Acceleration x (m/s^2)", "Acceleration y (m/s^2)", "Acceleration z (m/s^2)"]),
    "gyr": ("Gyroscope", ["Time (s)", "Gyroscope x (rad/s)", "Gyroscope y (rad/s)", "Gyroscope z (rad/s)"]),
    "mag": ("Magnetometer", ["Time (s)", "Magnetic field x (µT)", "Magnetic field y (µT)", "Magnetic field z (µT)"]),
    "att": ("Orientation", ["Time (s)", "w", "x", "y", "z", "Direct (°)", "Yaw (°)", "Pitch (°)", "Roll (°)"]),
}
IOS = {
    "acc": ("Accelerometer", ["Time (s)", "X (m/s^2)", "Y (m/s^2)", "Z (m/s^2)"]),
    "gyr": ("Gyroscope", ["Time (s)", "X (rad/s)", "Y (rad/s)", "Z (rad/s)"]),
    "mag": ("Magnetometer", ["Time (s)", "X (µT)", "Y (µT)", "Z (µT)"]),
    "att": ANDROID["att"],
}


def number(v):
    """Ten significant digits, exponent without sign padding: 9.810000000E0, like both phyphox apps."""
    if not math.isfinite(v):
        return "NaN"
    mant, exp = f"{v:.9E}".split("E")
    return f"{mant}E{int(exp)}"


def csv_text(kind, t, v, style="android", newline="\n", bom=False):
    """One export file as text. style 'ios' leaves the last attitude row unfilled, as phyphox 1.2.0 for iOS does."""
    _, header = (IOS if style == "ios" else ANDROID)[kind]
    cols = [t] + [v[:, k] for k in range(v.shape[1])]
    if kind == "att":
        zeros = np.zeros(len(t))                             # the Direct, Yaw, Pitch, Roll columns are not used by the tool
        cols += [zeros, zeros, zeros, zeros]
    lines = [",".join(f'"{h}"' for h in header)]
    for i in range(len(t)):
        lines.append(",".join(number(float(c[i])) for c in cols))
    if kind == "att" and style == "ios":
        lines.append(number(float(t[-1]) + 0.01) + ',""' * (len(cols) - 1))
    if kind == "att" and style == "android":
        lines.append(number(float(t[-1]) + 0.01) + ",NaN" * (len(cols) - 1))
    text = newline.join(lines) + ("" if style == "ios" else newline)
    return ("\ufeff" if bom else "") + text


def export_files(samples, style="android", newline="\n", bom=False, time_events=None):
    """The files of a phyphox-like CSV export as {name in the zip: text}: one CSV per set and a meta folder."""
    names = IOS if style == "ios" else ANDROID
    files = {f"{names[k][0]}.csv": csv_text(k, t, v, style, newline, bom) for k, (t, v) in samples.items()}
    files["meta/device.csv"] = '"property","value"\n"version","generated for a test"\n'
    events = time_events or [("START", 0.0), ("PAUSE", max(float(t[-1]) for t, _ in samples.values()))]
    files["meta/time.csv"] = '"event","experiment time","system time","system time text"\n' + "".join(
        f'"{ev}",{number(et)},1795000000.000,"2026-11-24 09:00:00.000 UTC+00:00"\n' for ev, et in events)
    return files


def write_files(files, path, as_folder=False):
    """Write {name: text or bytes} as a zip, or as a folder."""
    path = Path(path)
    blobs = {name: (data if isinstance(data, bytes) else data.encode("utf-8")) for name, data in files.items()}
    if as_folder:
        for name, blob in blobs.items():
            target = path / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(blob)
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
            for name, blob in blobs.items():
                zf.writestr(name, blob)
    return path


def write_export(samples, path, style="android", as_folder=False, newline="\n", bom=False, time_events=None):
    return write_files(export_files(samples, style, newline, bom, time_events), path, as_folder)


def hold_at(result, t_phyphox):
    """The detected hold that covers phyphox time t_phyphox (the time used in the scripts)."""
    t = t_phyphox - result["t0_phyphox_s"]                   # holds are listed in time since the calibration pose began
    for h in result["holds"]:
        if h["start_s"] <= t <= h["end_s"]:
            return h
    raise AssertionError(f"no hold covers session time {t:.1f} s; holds: "
                         + ", ".join(f"{h['start_s']:.1f}-{h['end_s']:.1f}" for h in result["holds"]))


def direction_errors(result, head, names=None):
    """Angle in degrees between each scripted hold's face direction and the detected hold at its midpoint."""
    out = {}
    for name in names or head.holds:
        t0, t1, pose = head.holds[name]
        h = hold_at(result, 0.5 * (t0 + t1))
        truth = head.bed_dir(pose[:, 2])
        cos = float(np.dot(truth, h["face_dir"]) / np.linalg.norm(h["face_dir"]))
        out[name] = math.degrees(math.acos(max(-1.0, min(1.0, cos))))
    return out


def analyze_head(name, head, p_mount, settings=None, targets=None, style="android", **record_args):
    samples = record(head, p_mount, **record_args)
    path = write_export(samples, tmp_dir() / f"{name}.zip", style=style)
    s = settings or an.Settings()
    return an.analyze(path, targets=targets, settings=s, write=False)


# ---------------------------------------------------------------------------
# Scripts
# ---------------------------------------------------------------------------

def simple_cases(heading_deg=30.0):
    """Sit, turn right 45, back, chin down 20, back, lie back face up, roll onto the left side."""
    h = Head(heading_deg)
    h.hold(6.0, "start")
    h.turn_right(45.0, 1.5).hold(5.0, "right 45")
    h.turn_right(-45.0, 1.5).hold(4.0, "front")
    h.chin_down(20.0, 1.0).hold(5.0, "chin down 20")
    h.chin_down(-20.0, 1.0).hold(4.0, "front again")
    h.lie_back(90.0, 3.0).hold(6.0, "lying face up")
    h.roll_to_left_side(90.0, 2.0).hold(6.0, "on the left side")
    return h


def with_nod_first(heading_deg=-70.0):
    """Start pose, three nods, still, then right 45, lie back 60 with the head still turned, sit up."""
    h = Head(heading_deg)
    h.hold(8.0, "start")
    h.nod(18.0, 3, 2.0).hold(5.0, "after nod")
    h.turn_right(45.0, 1.5).hold(6.0, "right 45")
    h.lie_back(60.0, 3.0).hold(6.0, "back 60")
    h.lie_back(-60.0, 3.0).turn_right(-45.0, 1.5).hold(6.0, "end")
    return h


def epley_right(hold_s=8.0, heading_deg=140.0):
    """Right-ear Epley from the wording of the guideline, each move a single turn of a known size.

    1  sit, head turned 45 degrees to the right                      (45 about the vertical)
    2  lie back with the head still turned, head hanging 20 degrees   (110 about the bed's left-right axis)
    3  turn the head 90 degrees to the left about its own long axis   (90 about the crown axis)
    4  roll onto the left side, face 45 degrees below the horizon toward the left, crown along the bed
    5  sit up, facing the foot of the bed
    """
    h = Head(heading_deg)
    h.hold(8.0, "start")
    h.nod(18.0, 3, 2.0).hold(5.0, "after nod")
    h.turn_right(45.0, 1.5).hold(hold_s, "step 1")
    h.lie_back(110.0, 3.5).hold(hold_s, "step 2")
    h.turn(h.crown(), 90.0, 2.5).hold(hold_s, "step 3")      # right-hand about the crown turns the face to its left
    h.go_to(on_left_side_face_45_down(h), 3.0).hold(hold_s, "step 4")
    h.go_to(h.H0, 4.0).hold(hold_s, "step 5")
    return h


def on_left_side_face_45_down(h):
    """Pose of step 4 for the right ear: lying on the left side, crown along the bed, face 45 degrees down."""
    return np.column_stack([
        (h.U0 - h.R0) / math.sqrt(2.0),                      # right ear: up and toward the bed's left
        -h.F0,                                               # crown: toward the head end of the bed
        (-h.R0 - h.U0) / math.sqrt(2.0),                     # face: toward the bed's left, 45 degrees down
    ])


def targets_file(head, names, name="fp-targets.json", tolerance=20.0, hold_s=5.0):
    """Targets for the right side taken from the scripted poses themselves (bed frame)."""
    steps = []
    for i, n in enumerate(names):
        f = head.bed_dir(head.holds[n][2][:, 2])
        steps.append({"step": i + 1, "name": n, "face_dir": [round(float(c), 6) for c in f],
                      "tolerance_deg": tolerance, "hold_s": hold_s})
    path = tmp_dir() / name
    path.write_text(json.dumps({"right": steps, "left": steps}), encoding="utf-8")
    return path


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class GeneratorSelfCheck(unittest.TestCase):
    """The generated sensor values against the hand calculations in the module text."""

    @classmethod
    def setUpClass(cls):
        cls.head = simple_cases()
        cls.s = record(cls.head, phone_in_head(cls.head))

    def window(self, kind, t0, t1):
        t, v = self.s[kind]
        return v[(t >= t0) & (t < t1)]

    def test_sitting_reads_plus_g_on_phone_y(self):
        np.testing.assert_allclose(self.window("acc", 1, 5).mean(axis=0), [0.0, G, 0.0], atol=1e-6)
        np.testing.assert_allclose(self.window("gyr", 1, 5), 0.0, atol=1e-6)

    def test_turning_right_is_negative_about_phone_y(self):
        w = self.window("gyr", 6.0, 7.5)
        self.assertLess(w[:, 1].max(), 1e-9)
        self.assertAlmostEqual(math.degrees(w[:, 1].sum() * 0.01), -45.0, delta=0.5)
        np.testing.assert_allclose(w[:, [0, 2]], 0.0, atol=1e-6)

    def test_chin_down_is_positive_about_phone_x(self):
        t0 = self.head.holds["front"][1]
        w = self.window("gyr", t0, t0 + 1.0)
        self.assertGreater(w[:, 0].min(), -1e-9)
        self.assertAlmostEqual(math.degrees(w[:, 0].sum() * 0.01), 20.0, delta=0.5)

    def test_lying_back_face_up_reads_plus_g_on_phone_z(self):
        t0, t1, _ = self.head.holds["lying face up"]
        np.testing.assert_allclose(self.window("acc", t0 + 0.5, t1 - 0.5).mean(axis=0), [0.0, 0.0, G], atol=1e-6)
        self.assertLess(self.window("gyr", t0 - 3.0, t0)[:, 0].max(), 1e-9)

    def test_lying_on_the_left_side_reads_minus_g_on_phone_x(self):
        t0, t1, _ = self.head.holds["on the left side"]
        np.testing.assert_allclose(self.window("acc", t0 + 0.5, t1 - 0.5).mean(axis=0), [-G, 0.0, 0.0], atol=1e-6)

    def test_field_points_north_and_down_through_the_attitude(self):
        t, q = self.s["att"]
        _, m = self.s["mag"]
        w, x, y, z = q[100]
        r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
                      [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
                      [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
        field_world = r @ m[100]
        self.assertAlmostEqual(field_world[0], 0.0, delta=1e-6)
        self.assertGreater(field_world[1], 0.0)
        self.assertLess(field_world[2], 0.0)


class SimpleCases(unittest.TestCase):
    """Default mounting, ideal sensors: signs and sizes of azimuth and elevation."""

    EXPECTED = {
        "start": (0.0, 0.0),
        "right 45": (45.0, 0.0),
        "front": (0.0, 0.0),
        "chin down 20": (0.0, -20.0),
        "front again": (0.0, 0.0),
        "lying face up": (None, 90.0),
        "on the left side": (-90.0, 0.0),
    }

    @classmethod
    def setUpClass(cls):
        cls.head = simple_cases()
        cls.r = analyze_head("fp-simple", cls.head, phone_in_head(cls.head))

    def check(self, r, head, expected, tol=1.0):
        for name, (az, el) in expected.items():
            t0, t1, _ = head.holds[name]
            h = hold_at(r, 0.5 * (t0 + t1))
            if az is None:
                self.assertGreater(h["elevation_deg"], 90.0 - 2.0, name)
                continue
            self.assertAlmostEqual(h["elevation_deg"], el, delta=tol, msg=name)
            self.assertAlmostEqual(h["azimuth_deg"], az, delta=tol, msg=name)

    def test_azimuth_and_elevation(self):
        self.check(self.r, self.head, self.EXPECTED)

    def test_every_hold_is_found(self):
        self.assertEqual(len(self.r["holds"]), len(self.head.holds))

    def test_no_nod_is_reported(self):
        self.assertFalse(self.r["nod"]["used"])
        self.assertTrue(any("No usable nod" in n for n in self.r["notes"]))

    def test_attitude_cross_check_agrees(self):
        for h in self.r["holds"]:
            self.assertLess(h["attitude_diff_deg"], 1.0, h)
        self.assertLess(self.r["attitude_up_vs_gravity_deg"], 0.5)

    def test_magnetometer_cross_check_agrees(self):
        for h in self.r["holds"]:
            self.assertLess(abs(h["mag_heading_diff_deg"]), 1.0, h)

    def test_same_answer_from_the_phone_attitude(self):
        r = analyze_head("fp-simple-att", self.head, phone_in_head(self.head), settings=an.Settings(source="attitude"))
        self.check(r, self.head, self.EXPECTED)

    def test_same_answer_from_an_ios_style_export(self):
        r = analyze_head("fp-simple-ios", self.head, phone_in_head(self.head), style="ios")
        self.check(r, self.head, self.EXPECTED)
        self.assertIn("Orientation (phone attitude)", r["sensors"])

    def test_same_answer_with_uneven_and_mismatched_sensor_clocks(self):
        r = analyze_head("fp-simple-rates", self.head, phone_in_head(self.head),
                         rates={"acc": 103.7, "gyr": 197.3, "mag": 49.1, "att": 61.0},
                         starts={"acc": 0.25, "gyr": 0.02, "mag": 0.2, "att": 0.03}, jitter_s=0.002, seed=4)
        self.check(r, self.head, self.EXPECTED, tol=1.5)

    def test_replay_samples_carry_face_and_crown_directions(self):
        # headpath.json: up_dir is the crown. Lying down it points to the head end of the bed, which is -z.
        samples = self.r["replay"]["samples"]
        for name, (t0, t1, pose) in self.head.holds.items():
            t_mid = 0.5 * (t0 + t1) - self.r["t0_phyphox_s"]
            smp = min(samples, key=lambda x: abs(x["t"] - t_mid))
            np.testing.assert_allclose(smp["face_dir"], self.head.bed_dir(pose[:, 2]), atol=0.02, err_msg=name)
            np.testing.assert_allclose(smp["up_dir"], self.head.bed_dir(pose[:, 1]), atol=0.02, err_msg=name)
            self.assertTrue(smp["still"], name)
        t0, t1, _ = self.head.holds["lying face up"]
        smp = min(samples, key=lambda x: abs(x["t"] - 0.5 * (t0 + t1)))
        np.testing.assert_allclose(smp["up_dir"], [0.0, 0.0, -1.0], atol=0.02)

    def test_forehead_slope_is_removed_by_the_calibration_pose_unless_calib_is_heading(self):
        p = phone_in_head(self.head, slope_deg=15.0)
        t0, t1, _ = self.head.holds["right 45"]
        full = hold_at(analyze_head("fp-simple-slope", self.head, p), 0.5 * (t0 + t1))
        self.assertAlmostEqual(full["azimuth_deg"], 45.0, delta=1.0)
        self.assertAlmostEqual(full["elevation_deg"], 0.0, delta=1.0)
        heading = hold_at(analyze_head("fp-simple-slope-h", self.head, p, settings=an.Settings(calib="heading")),
                          0.5 * (t0 + t1))
        self.assertAlmostEqual(heading["azimuth_deg"], 45.0, delta=1.0)
        self.assertAlmostEqual(heading["elevation_deg"], 15.0, delta=1.0)

    def test_bed_heading_does_not_matter(self):
        for heading in (0.0, 123.0, -95.0):
            head = simple_cases(heading)
            r = analyze_head(f"fp-simple-h{heading:.0f}", head, phone_in_head(head))
            self.check(r, head, self.EXPECTED)


class OtherMountings(unittest.TestCase):
    """The --mount examples of the protocol, each generated from its wording."""

    CASES = {
        "screen in, top up": "-z,+y",
        "screen out, top to the left": "+z,-x",
        "screen out, top to the right": "+z,+x",
    }

    def test_mount_option(self):
        for mount, option in self.CASES.items():
            head = simple_cases()
            r = analyze_head("fp-mount-" + option.replace(",", "").replace("+", "p").replace("-", "m"), head,
                             phone_in_head(head, mount), settings=an.Settings(mount=option))
            SimpleCases.check(self, r, head, SimpleCases.EXPECTED)


class NodCalibration(unittest.TestCase):
    """Phone leaning back with the forehead and turned sideways on it; the nod has to remove both."""

    @classmethod
    def setUpClass(cls):
        cls.head = with_nod_first()
        cls.p = phone_in_head(cls.head, slope_deg=17.0, turned_right_deg=9.0, rolled_deg=-4.0)
        cls.r = analyze_head("fp-nod", cls.head, cls.p)

    def expected(self):
        out = {}
        for name, (t0, t1, pose) in self.head.holds.items():
            out[name] = az_el(self.head.bed_dir(pose[:, 2]))
        return out

    def test_nod_is_used_and_reports_the_turn_of_the_phone(self):
        self.assertTrue(self.r["nod"]["used"])
        self.assertAlmostEqual(self.r["calibration"]["mount_yaw_deg"], 9.0, delta=1.0)

    def test_directions_with_the_nod(self):
        for name, (az, el) in self.expected().items():
            t0, t1, _ = self.head.holds[name]
            h = hold_at(self.r, 0.5 * (t0 + t1))
            self.assertAlmostEqual(h["azimuth_deg"], az, delta=1.5, msg=name)
            self.assertAlmostEqual(h["elevation_deg"], el, delta=1.5, msg=name)

    def test_without_the_nod_the_sideways_turn_stays_in_the_result(self):
        r = analyze_head("fp-nod-off", self.head, self.p, settings=an.Settings(nod="off"))
        # A still pose cannot show that the phone is turned 9 degrees on the forehead, so without the nod
        # the tool follows a direction 9 degrees to the side of the nose. A turn of the upright head does
        # not show it. Lying back does, which is why the protocol asks for the nod.
        t0, t1, _ = self.head.holds["right 45"]
        h = hold_at(r, 0.5 * (t0 + t1))
        self.assertAlmostEqual(h["azimuth_deg"], 45.0, delta=1.5)
        self.assertAlmostEqual(h["elevation_deg"], 0.0, delta=1.5)
        t0, t1, pose = self.head.holds["back 60"]
        h = hold_at(r, 0.5 * (t0 + t1))
        off = float(an.angle_deg(h["face_dir"], self.head.bed_dir(pose[:, 2])))
        self.assertGreater(off, 5.0)
        self.assertLess(off, 9.5)


class EpleyFromTheGuidelineWording(unittest.TestCase):
    """The whole right-side manoeuvre, scripted as single turns of known size."""

    @classmethod
    def setUpClass(cls):
        cls.head = epley_right()
        cls.names = ["step 1", "step 2", "step 3", "step 4", "step 5"]
        cls.targets = targets_file(cls.head, cls.names)
        cls.p = phone_in_head(cls.head, slope_deg=12.0, turned_right_deg=-6.0, rolled_deg=3.0)
        cls.r = analyze_head("fp-epley", cls.head, cls.p, targets=cls.targets,
                             gyro_bias_deg_s=(0.2, -0.15, 0.1), gyro_noise_deg_s=0.05, acc_noise=0.02, seed=2)

    def test_scripted_poses_are_the_guideline_targets(self):
        # hand calculation in clinical-spec.md Part 4.2: step 2 = (0.7071, 0.6645, -0.2418), step 4 = (-0.7071, -0.7071, 0)
        want = {"step 1": (0.7071, 0.0, 0.7071), "step 2": (0.7071, 0.6645, -0.2418),
                "step 3": (-0.7071, 0.6645, -0.2418), "step 4": (-0.7071, -0.7071, 0.0), "step 5": (0.0, 0.0, 1.0)}
        for name, f in want.items():
            np.testing.assert_allclose(self.head.bed_dir(self.head.holds[name][2][:, 2]), f, atol=1e-4, err_msg=name)

    def test_face_directions(self):
        for st in self.r["steps"]:
            self.assertIsNotNone(st["hold_index"], st["name"])
            self.assertLess(st["error_deg"], 2.0, st["name"])
            self.assertTrue(st["inside_tolerance"])

    def test_both_timers_accept_holds_of_8_s_against_5_s_needed(self):
        for st in self.r["steps"]:
            self.assertAlmostEqual(st["held_s"], 8.0, delta=0.6, msg=st["name"])
            self.assertTrue(st["plain_timer_accepts"], st["name"])
            self.assertTrue(st["head_timer_accepts"], st["name"])
            self.assertLess(st["refused_s"], 0.3, st["name"])

    def test_rotation_between_positions(self):
        # 45, 110 and 90 are the scripted single turns. Step 4 is the turn between the two scripted poses:
        # arccos((trace - 1) / 2) of pose4 @ pose3^T, worked out here from the poses, 91.7 degrees.
        p3, p4 = self.head.holds["step 3"][2], self.head.holds["step 4"][2]
        step4 = math.degrees(math.acos((np.trace(p4 @ p3.T) - 1.0) / 2.0))
        self.assertAlmostEqual(step4, 91.7, delta=0.1)
        for k, want in zip((1, 2, 3, 4), (45.0, 110.0, 90.0, step4)):
            p = next(p for p in self.r["published_measure"]["steps"] if p["step"] == k)
            self.assertAlmostEqual(p["rotation_deg"], want, delta=1.5, msg=f"step {k}")
            self.assertAlmostEqual(p["paper_signed_error_deg"], want - (45.0, 120.0, 90.0, 90.0)[k - 1], delta=1.5)

    def test_closure(self):
        self.assertLess(self.r["closure"]["angle_from_start_deg"], 2.0)


class TimerComparison(unittest.TestCase):
    """One hold that starts outside the tolerance and drifts into it without ever counting as a movement.

    Target: 45 degrees to the right, tolerance 20. The head holds 19 degrees right (26 off) for 4 s, turns
    slowly to 31 degrees right (14 off) over 2 s, at most 9 deg/s, and holds that for 6 s. The error passes
    20 degrees halfway through the slow turn. So: held 12 s, of which 6 + 1 = 7 s within tolerance, 5 s not.
    """

    @classmethod
    def setUpClass(cls):
        h = Head(55.0)
        h.hold(8.0, "start")
        h.nod(18.0, 3, 2.0).hold(5.0, "after nod")
        h.turn_right(19.0, 1.0).hold(4.0)
        h.turn_right(12.0, 2.0).hold(6.0)
        h.turn_right(-31.0, 1.5).hold(6.0, "front")
        cls.head = h
        cls.p = phone_in_head(h, slope_deg=10.0)

    def run_with(self, hold_s):
        s45 = math.sin(math.radians(45.0))
        path = tmp_dir() / f"fp-timer-{hold_s:g}.json"
        steps = [{"step": 1, "name": "right 45", "face_dir": [s45, 0.0, s45], "tolerance_deg": 20.0, "hold_s": hold_s},
                 {"step": 2, "name": "front", "face_dir": [0.0, 0.0, 1.0], "tolerance_deg": 20.0, "hold_s": 4.0}]
        path.write_text(json.dumps({"right": steps}), encoding="utf-8")
        r = analyze_head("fp-timer", self.head, self.p, targets=path)
        return r["steps"][0], r["steps"][1]

    def test_seconds_in_and_out_of_tolerance(self):
        st, _ = self.run_with(8.0)
        self.assertAlmostEqual(st["held_s"], 12.0, delta=0.5)
        self.assertAlmostEqual(st["in_tolerance_s"], 7.0, delta=0.3)
        self.assertAlmostEqual(st["longest_in_tolerance_s"], 7.0, delta=0.3)
        self.assertAlmostEqual(st["refused_s"], 5.0, delta=0.5)

    def test_plain_timer_accepts_and_head_aware_timer_refuses_when_8_s_are_needed(self):
        st, front = self.run_with(8.0)
        self.assertTrue(st["plain_timer_accepts"])
        self.assertFalse(st["head_timer_accepts"])
        self.assertTrue(front["plain_timer_accepts"])
        self.assertTrue(front["head_timer_accepts"])

    def test_both_accept_when_6_s_are_needed_and_both_refuse_when_13_s_are(self):
        st, _ = self.run_with(6.0)
        self.assertTrue(st["plain_timer_accepts"])
        self.assertTrue(st["head_timer_accepts"])
        st, _ = self.run_with(13.0)
        self.assertFalse(st["plain_timer_accepts"])
        self.assertFalse(st["head_timer_accepts"])

    def test_mean_direction_can_be_inside_while_the_head_aware_timer_refuses(self):
        # The "Inside" column scores the mean direction of the hold (here about 19 degrees off, inside 20);
        # the head-aware timer scores every sample. The two can disagree, as they do here.
        st, _ = self.run_with(8.0)
        self.assertAlmostEqual(st["error_deg"], 19.0, delta=1.0)
        self.assertTrue(st["inside_tolerance"])
        self.assertFalse(st["head_timer_accepts"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
