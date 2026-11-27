#!/usr/bin/env python3
"""Head path from a phyphox recording made with a phone worn on the forehead.

Reads a phyphox export (the CSV zip, a folder of its CSV files, or one CSV),
estimates the phone orientation over time, turns it into the direction the
face points in a bed frame, finds the holds (still periods) and compares each
hold with the guideline target for its step of the manoeuvre.

Bed frame, the same one the targets file uses:
  +x = the person's right while sitting at the start
  +y = up
  +z = toward the foot of the bed
This axis set is left-handed (like Unity). A Lens Studio camera looks along its
local -Z, so code that drives a Lens Studio camera from headpath.json has to
flip the z component when it converts these directions.

azimuth_deg   = horizontal rotation from +z toward +x (right positive)
elevation_deg = degrees above the horizontal

Outputs, in the folder given by --out:
  report.md     per-step table, timer comparison, all holds, checks
  headpath.json face direction samples at a fixed rate, for replay tests
  summary.json  the same numbers as report.md, machine readable

Example:
  py -3 analyze_session.py ../../session/epley-right-01.zip \
      --targets ../../epley-targets.json --side right

Only the Python standard library and numpy are used.
"""

from __future__ import annotations

import argparse
import datetime as _dt
import io
import json
import math
import re
import sys
import zipfile
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np

DEG = math.pi / 180.0
FORMAT_VERSION = "headpath-v1"
BED_FRAME_TEXT = (
    "bed frame: +x = the person's right while sitting at the start, +y = up, "
    "+z = toward the foot of the bed (a left-handed axis set)"
)
ANGLES_TEXT = (
    "azimuth_deg = horizontal rotation from +z toward +x (right positive); "
    "elevation_deg = degrees above horizontal"
)


class SessionError(Exception):
    """A problem with the recording or the settings that the user can fix."""


# Published error measure: Callejas Pastor et al. 2023, following Kwon et al. 2021.
# Rotation angle between the head orientation at consecutive positions (start pose = step 0),
# compared with a target rotation per step. Values from the paper's Fig. 3 and results table,
# as transcribed in ../../clinical-spec.md, Part 3.2.
PUBLISHED = {
    "label": "Callejas Pastor et al. 2023 (rotation measure following Kwon et al. 2021)",
    "target_deg": {1: 45.0, 2: 120.0, 3: 90.0, 4: 90.0},
    "range_deg": {2: 26.1, 3: 31.0, 4: 18.9},
    "mae_education_deg": {1: 14.24, 2: 18.04, 3: 24.85, 4: 33.98},
    "mae_guided_deg": {1: 8.23, 2: 6.52, 3: 7.10, 4: 8.67},
}
# Guideline-geometry rotations (clinical-spec.md, Part 4.3), used if ../epley_geometry.py cannot be loaded.
GUIDELINE_ROTATION_FALLBACK = {1: 45.0, 2: 110.0, 3: 90.0, 4: 91.7}


def guideline_rotations(side):
    """Rotation between consecutive guideline poses, from the model in ../epley_geometry.py."""
    geo_path = Path(__file__).resolve().parent.parent / "epley_geometry.py"
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("epley_geometry", geo_path)
        geo = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(geo)
        poses = geo.poses(1 if side == "right" else -1)
        out, prev = {}, np.eye(3)
        for k in (1, 2, 3, 4):
            out[k] = round(float(geo.rotation_angle(poses[k] @ prev.T)), 1)
            prev = poses[k]
        return out, "computed from the pose model in tools/epley_geometry.py"
    except Exception:  # the module is optional; the fallback holds the same numbers
        return dict(GUIDELINE_ROTATION_FALLBACK), "clinical-spec.md Part 4.3 (tools/epley_geometry.py not loaded)"


def rotation_between_deg(q_a, q_b):
    """Angle of R_rel = R_a^T R_b, as arccos((trace(R_rel) - 1) / 2), in degrees."""
    r = quat_to_matrix(q_a).T @ quat_to_matrix(q_b)
    return float(np.degrees(np.arccos(np.clip((np.trace(r) - 1.0) / 2.0, -1.0, 1.0))))


@dataclass
class Settings:
    side: str = "right"
    mount: str = "+z,+y"          # phone axis that points out of the face, phone axis toward the top of the head
    calib: str = "full"           # full: calibration pose defines the whole face frame; heading: only the heading
    nod: str = "auto"             # auto: use a nod right after the calibration pose to find the face's left-right axis; off
    mag: str = "check"            # check: gyro heading, magnetometer only compared; fuse: magnetometer corrects heading; off
    source: str = "fusion"        # fusion: own filter on raw sensors; attitude: the phone's Orientation quaternion
    still_deg_s: float = 10.0     # angular speed below which the head counts as still
    min_hold_s: float = 3.0       # shortest still period reported as a hold
    merge_gap_s: float = 2.0      # holds separated by a shorter movement ...
    merge_deg: float = 10.0       # ... and pointing within this angle are merged
    smooth_s: float = 0.5         # moving average applied to the angular speed
    calib_min_s: float = 2.0      # shortest still period accepted as the calibration pose
    fusion_hz: float = 100.0      # internal sample rate
    replay_hz: float = 30.0       # sample rate of headpath.json
    t_start: float | None = None  # optional window in phyphox time (s)
    t_end: float | None = None
    bias_updates: str = "holds"   # holds: gyro bias re-estimated in every long still period; start: calibration pose only
    bias_jump_deg_s: float = 0.5  # reject a gyro bias update that differs more than this from the previous one
    bias_min_s: float = 6.0       # shortest still period used for a gyro bias update (the calibration pose always is)
    acc_gain_still: float = 2.0   # 1/s, tilt correction strength while still
    acc_gain_move: float = 0.2    # 1/s, tilt correction strength while moving
    acc_gate: float = 0.10        # ignore the accelerometer when |a| differs from g by more than this fraction
    mag_gain: float = 0.1         # 1/s, heading correction strength in --mag fuse
    mag_gate_pct: float = 10.0    # --mag fuse ignores samples whose field strength differs more than this ...
    mag_gate_dip_deg: float = 5.0  # ... or whose dip angle differs more than this from the calibration pose


# ---------------------------------------------------------------------------
# Quaternions: (w, x, y, z), rotating phone-frame vectors into the world frame.
# ---------------------------------------------------------------------------

def qmul(a, b):
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    aw, ax, ay, az = np.moveaxis(a, -1, 0)
    bw, bx, by, bz = np.moveaxis(b, -1, 0)
    return np.stack([
        aw * bw - ax * bx - ay * by - az * bz,
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
    ], axis=-1)


def qconj(q):
    return np.asarray(q, float) * np.array([1.0, -1.0, -1.0, -1.0])


def qnorm(q):
    q = np.asarray(q, float)
    return q / np.linalg.norm(q, axis=-1, keepdims=True)


def qrot(q, v):
    """Rotate vector(s) v by quaternion(s) q."""
    q = np.asarray(q, float)
    v = np.asarray(v, float)
    w = q[..., :1]
    u = q[..., 1:]
    t = 2.0 * np.cross(u, v)
    return v + w * t + np.cross(u, t)


def qexp(rotvec):
    """Quaternion for a rotation vector (axis times angle in radians)."""
    rv = np.asarray(rotvec, float)
    ang = np.linalg.norm(rv, axis=-1, keepdims=True)
    half = 0.5 * ang
    safe = np.where(ang > 1e-12, ang, 1.0)
    s = np.where(ang > 1e-12, np.sin(half) / safe, 0.5)
    return np.concatenate([np.cos(half), rv * s], axis=-1)


def qfrom_matrix(m):
    """Quaternion from a 3x3 rotation matrix whose columns are the rotated axes."""
    m = np.asarray(m, float)
    tr = m[0, 0] + m[1, 1] + m[2, 2]
    if tr > 0:
        s = math.sqrt(tr + 1.0) * 2
        q = [0.25 * s, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = [(m[2, 1] - m[1, 2]) / s, 0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s]
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = [(m[0, 2] - m[2, 0]) / s, (m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s]
    else:
        s = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = [(m[1, 0] - m[0, 1]) / s, (m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s]
    return qnorm(np.array(q))


def quat_to_matrix(q):
    w, x, y, z = (float(c) for c in qnorm(q))
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
        [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
        [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
    ])


def qfrom_two_vectors(a, b):
    """Shortest rotation that turns direction a into direction b."""
    a = np.asarray(a, float) / np.linalg.norm(a)
    b = np.asarray(b, float) / np.linalg.norm(b)
    d = float(np.dot(a, b))
    if d < -0.999999:
        axis = np.cross(a, [1.0, 0.0, 0.0])
        if np.linalg.norm(axis) < 1e-6:
            axis = np.cross(a, [0.0, 1.0, 0.0])
        axis /= np.linalg.norm(axis)
        return np.array([0.0, *axis])
    c = np.cross(a, b)
    return qnorm(np.array([1.0 + d, *c]))


def qalign(Q):
    """Flip signs so that consecutive quaternions lie in the same hemisphere."""
    Q = np.array(Q, float)
    if len(Q) < 2:
        return Q
    dots = np.sum(Q[1:] * Q[:-1], axis=1)
    flips = np.cumprod(np.where(dots < 0, -1.0, 1.0))
    Q[1:] *= flips[:, None]
    return Q


def qmean(Q):
    Q = np.asarray(Q, float)
    ref = Q[0]
    signs = np.where(Q @ ref < 0, -1.0, 1.0)
    return qnorm((Q * signs[:, None]).mean(axis=0))


def slerp(q0, q1, s):
    """Spherical interpolation between two quaternions, s may be an array."""
    q0 = np.asarray(q0, float)
    q1 = np.asarray(q1, float)
    if np.dot(q0, q1) < 0:
        q1 = -q1
    rel = qmul(qconj(q0), q1)
    w = np.clip(rel[0], -1.0, 1.0)
    vn = np.linalg.norm(rel[1:])
    ang = 2.0 * math.atan2(vn, w)
    axis = rel[1:] / vn if vn > 1e-12 else np.array([1.0, 0.0, 0.0])
    s = np.atleast_1d(np.asarray(s, float))
    steps = qexp(axis[None, :] * (ang * s)[:, None])
    return qmul(q0[None, :], steps)


# ---------------------------------------------------------------------------
# Small vector helpers
# ---------------------------------------------------------------------------

def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n > 0, n, 1.0)


def angle_deg(a, b):
    a = unit(a)
    b = unit(b)
    return np.degrees(np.arccos(np.clip(np.sum(a * b, axis=-1), -1.0, 1.0)))


def az_el(v):
    v = np.asarray(v, float)
    az = np.degrees(np.arctan2(v[..., 0], v[..., 2]))
    el = np.degrees(np.arcsin(np.clip(v[..., 1], -1.0, 1.0)))
    return az, el


def dir_from_az_el(az_deg, el_deg):
    az = az_deg * DEG
    el = el_deg * DEG
    return np.array([math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az)])


def parse_axis(text):
    m = re.fullmatch(r"\s*([+-]?)([xyzXYZ])\s*", text)
    if not m:
        raise SessionError(f"Cannot read axis '{text}'. Use a signed phone axis such as +z or -x.")
    v = np.zeros(3)
    v["xyz".index(m.group(2).lower())] = -1.0 if m.group(1) == "-" else 1.0
    return v


def parse_mount(text):
    parts = text.split(",")
    if len(parts) != 2:
        raise SessionError("--mount takes two signed phone axes, FORWARD,UP, for example +z,+y")
    fwd, up = parse_axis(parts[0]), parse_axis(parts[1])
    if abs(float(np.dot(fwd, up))) > 0.5:
        raise SessionError("--mount: the forward and up axes must be different phone axes")
    return fwd, up


# ---------------------------------------------------------------------------
# Reading a phyphox export
# ---------------------------------------------------------------------------

SET_NAMES = {
    "accelerometer": "acc",
    "acceleration": "acc",
    "gyroscope": "gyr",
    "magnetometer": "mag",
    "magnetic field": "mag",
    "orientation": "att",
    "attitude": "att",
    "gravity": "grav",
}
AXIS_RE = {a: re.compile(rf"(^|[\s_]){a}($|[\s(_])", re.IGNORECASE) for a in "xyz"}
SENSOR_LABEL = {
    "acc": "Accelerometer",
    "gyr": "Gyroscope",
    "mag": "Magnetometer",
    "att": "Orientation (phone attitude)",
    "grav": "Gravity",
}


def _junk_name(name):
    """Files a Mac adds when it zips or copies a folder. They end in .csv but are not phyphox data."""
    parts = name.replace("\\", "/").split("/")
    return "__MACOSX" in parts or parts[-1].startswith("._")


def _export_dir(path: Path):
    """The folder that holds the CSV files: the one given, or the only folder inside it that has some."""
    if any(not _junk_name(p.name) for p in path.glob("*.csv")):
        return path
    inner = sorted({p.parent for p in path.glob("*/*.csv")
                    if p.parent.name.lower() not in ("meta", "__macosx") and not _junk_name(p.name)})
    return inner[0] if len(inner) == 1 else path


def _export_tables(path: Path):
    """Yield (file name, text) for every data CSV in a phyphox export."""
    if path.is_dir():
        files = sorted(p for p in _export_dir(path).glob("*.csv") if not _junk_name(p.name))
        if not files:
            raise SessionError(f"No CSV files in folder {path}")
        for p in files:
            yield p.name, p.read_text(encoding="utf-8", errors="replace")
        return
    suffix = path.suffix.lower()
    if suffix in (".xlsx", ".xls"):
        raise SessionError("Excel exports are not supported. Export again and choose 'CSV (Comma, decimal point)'.")
    if suffix == ".zip":
        try:
            zf = zipfile.ZipFile(path)
        except zipfile.BadZipFile as exc:
            raise SessionError(f"{path} is not a zip file. Export again from phyphox as 'CSV (Comma, decimal point)' "
                               "and copy the file unchanged.") from exc
        with zf:
            for info in zf.infolist():
                name = info.filename.replace("\\", "/")
                if name.endswith("/") or not name.lower().endswith(".csv") or _junk_name(name):
                    continue
                if "meta" in [p.lower() for p in name.split("/")[:-1]]:
                    continue
                yield name.split("/")[-1], zf.read(info).decode("utf-8", errors="replace")
        return
    if suffix == ".csv":
        yield path.name, path.read_text(encoding="utf-8", errors="replace")
        return
    raise SessionError(f"Unknown input {path}: give the phyphox CSV zip, a folder of its CSV files, or one CSV file.")


def _time_events(path: Path):
    """(event, experiment time) rows of the export's meta/time.csv; [] when there is none or it cannot be read."""
    try:
        text = None
        if path.is_dir():
            f = _export_dir(path) / "meta" / "time.csv"
            if f.is_file():
                text = f.read_text(encoding="utf-8", errors="replace")
        elif path.suffix.lower() == ".zip":
            with zipfile.ZipFile(path) as zf:
                for info in zf.infolist():
                    name = info.filename.replace("\\", "/")
                    if name.lower().split("/")[-2:] == ["meta", "time.csv"] and not _junk_name(name):
                        text = zf.read(info).decode("utf-8", errors="replace")
                        break
        lines = [ln for ln in (text or "").splitlines() if ln.strip()]
        if len(lines) < 2:
            return []
        sep = max((",", "\t", ";"), key=lines[0].count)
        events = []
        for ln in lines[1:]:
            cells = ln.split(sep)
            when = cells[1] if sep == "," else cells[1].replace(",", ".")
            events.append((cells[0].strip().strip('"').upper(), _cell(when)))
        return events
    except (OSError, ValueError, IndexError, zipfile.BadZipFile):
        return []


def _header(text):
    """Column names and separator of a phyphox CSV, from its first line."""
    head = next((ln for ln in text.splitlines() if ln.strip()), "").strip().lstrip("\ufeff")
    sep = max((",", "\t", ";"), key=lambda s: head.count(f'"{s}"'))
    if head.count(f'"{sep}"') == 0:
        sep = max((",", "\t", ";"), key=head.count)
    names = [c.strip().strip('"').strip() for c in head.split(sep)] if head else []
    return names, sep


def _cell(text):
    """One CSV cell as a float. An empty cell, "" and NaN all mean that the value is missing.

    phyphox pads a column that is shorter than the others: the Android app writes NaN, the iOS app
    (1.2.0) writes "". The Orientation set of a simple experiment always ends with such a row.
    """
    c = text.strip().strip('"').strip()
    if not c or c.lower() == "nan" or "\u221e" in c:
        return math.nan
    return float(c.replace("\u2212", "-"))


def _parse_table(text, file_name="the file"):
    names, sep = _header(text)
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        return [], np.zeros((0, 0))
    body = lines[1:]
    if not body:
        return names, np.zeros((0, len(names)))
    if sep != "," and any("," in ln for ln in body[:5]):
        body = [ln.replace(",", ".") for ln in body]
    try:
        return names, np.loadtxt(io.StringIO("\n".join(body)), delimiter=sep, ndmin=2, dtype=float)
    except ValueError:
        pass  # a missing value, a short last line or an odd character: read it cell by cell below
    ncol = len(names)
    data = np.full((len(body), ncol), np.nan)
    for i, ln in enumerate(body):
        cells = ln.split(sep)
        if any(c.strip().strip('"').strip() for c in cells[ncol:]):
            raise SessionError(f"{file_name}, line {i + 2}: {len(cells)} values for {ncol} columns. Export again from "
                               "phyphox as 'CSV (Comma, decimal point)' and do not open the file in a spreadsheet.")
        for j, c in enumerate(cells[:ncol]):
            try:
                data[i, j] = _cell(c)
            except ValueError:
                raise SessionError(f"{file_name}, line {i + 2}: '{c.strip()[:30]}' is not a number. Export again from "
                                   "phyphox as 'CSV (Comma, decimal point)' and do not open the file in a "
                                   "spreadsheet.") from None
    return names, data


def _classify(file_name, names):
    stem = Path(file_name).stem.strip().lower()
    if stem in SET_NAMES:
        return SET_NAMES[stem]
    if stem.startswith("linear"):
        return None
    low = [n.strip().lower() for n in names]
    joined = " ".join(low)
    if len(low) >= 5 and low[1:5] == ["w", "x", "y", "z"]:
        return "att"
    if "linear" in joined:
        return None
    if "rad/s" in joined:
        return "gyr"
    if "µt" in joined or "μt" in joined or "ut)" in joined:
        return "mag"
    if "gravity" in joined:
        return "grav"
    if "m/s^2" in joined or "m/s²" in joined:
        return "acc"
    return None


def _extract(kind, names, data):
    ti = next((i for i, n in enumerate(names) if "time" in n.lower()), 0)
    if kind == "att":
        low = [n.strip().lower() for n in names]
        try:
            cols = [low.index(c) for c in "wxyz"]
        except ValueError as exc:
            raise SessionError("The Orientation file has no w, x, y, z columns.") from exc
    else:
        cols = []
        for a in "xyz":
            cols.append(next((i for i, n in enumerate(names) if i != ti and AXIS_RE[a].search(n)), None))
        if None in cols:
            cols = [ti + 1, ti + 2, ti + 3]
    if data.shape[1] <= max(cols + [ti]):
        raise SessionError(f"Too few columns in the {SENSOR_LABEL.get(kind, kind)} file.")
    t = data[:, ti]
    v = data[:, cols]
    ok = np.isfinite(t) & np.all(np.isfinite(v), axis=1)
    t, v = t[ok], v[ok]
    order = np.argsort(t, kind="stable")
    t, v = t[order], v[order]
    keep = np.concatenate([[True], np.diff(t) > 0])
    return t[keep], v[keep]


def load_export(path):
    """Read a phyphox export. Returns (sensors, info, notes)."""
    path = Path(path)
    if not path.exists():
        raise SessionError(f"Recording not found: {path}")
    sensors, info, notes = {}, {}, []
    for name, text in _export_tables(path):
        # the header decides whether the file is used, so a file of another sensor is never parsed
        kind = _classify(name, _header(text)[0])
        if kind is None:
            notes.append(f"Ignored {name} (not a sensor this tool uses).")
            continue
        if kind in sensors:
            notes.append(f"Ignored {name}: a {SENSOR_LABEL[kind]} file was already read.")
            continue
        names, data = _parse_table(text, name)
        if data.size == 0:
            notes.append(f"{name} has no data rows.")
            continue
        t, v = _extract(kind, names, data)
        if len(t) < 10:
            notes.append(f"{name} has fewer than 10 valid samples and was ignored.")
            continue
        incomplete = int((~np.all(np.isfinite(data), axis=1)).sum())
        if incomplete > max(2, 0.01 * len(data)):
            notes.append(f"{name}: {incomplete} of {len(data)} rows have missing values and were left out.")
        sensors[kind] = (t, v)
        rate = 1.0 / float(np.median(np.diff(t)))
        info[kind] = {"file": name, "samples": int(len(t)), "rate_hz": round(rate, 1),
                      "t_first_s": round(float(t[0]), 3), "t_last_s": round(float(t[-1]), 3)}
    if "acc" not in sensors and "grav" in sensors:
        sensors["acc"] = sensors["grav"]
        info["acc"] = dict(info["grav"], note="Gravity set used in place of the accelerometer")
        notes.append("No accelerometer file: the Gravity set gives the tilt instead.")
    sensors.pop("grav", None)
    info.pop("grav", None)
    starts = [t for event, t in _time_events(path) if event == "START"]
    if len(starts) > 1:
        notes.append(f"The recording was paused and started again {len(starts) - 1} time(s), at phyphox time "
                     + ", ".join(f"{t:.1f} s" for t in starts[1:]) + " (meta/time.csv). The sensors are off during "
                     "a pause and the time column skips it, so a head movement made then is missing and every "
                     "direction after it can be wrong. Record the session in one run.")
    return sensors, info, notes


# ---------------------------------------------------------------------------
# Resampling and still detection
# ---------------------------------------------------------------------------

def interval_mean(t, v, edges):
    """Mean of the piecewise linear signal v(t) over each interval between edges."""
    v = np.asarray(v, float)
    dt = np.diff(t)
    cum = np.vstack([np.zeros((1, v.shape[1])), np.cumsum(0.5 * (v[1:] + v[:-1]) * dt[:, None], axis=0)])
    e = np.clip(edges, t[0], t[-1])
    c = np.column_stack([np.interp(e, t, cum[:, k]) for k in range(v.shape[1])])
    width = np.diff(e)
    out = np.empty((len(edges) - 1, v.shape[1]))
    good = width > 1e-9
    out[good] = np.diff(c, axis=0)[good] / width[good, None]
    if not good.all():
        mid = 0.5 * (np.asarray(edges[1:]) + np.asarray(edges[:-1]))[~good]
        out[~good] = np.column_stack([np.interp(mid, t, v[:, k]) for k in range(v.shape[1])])
    return out


def resample_quat(t, q, tg):
    q = qalign(q)
    out = np.column_stack([np.interp(tg, t, q[:, k]) for k in range(4)])
    return qnorm(out)


def moving_average(x, n):
    n = max(1, int(n))
    if n == 1:
        return np.asarray(x, float)
    k = np.ones(n)
    num = np.convolve(x, k, mode="same")
    den = np.convolve(np.ones(len(x)), k, mode="same")
    return num / den


def runs_of(mask):
    """(start, end) index pairs of True runs, end exclusive."""
    d = np.diff(np.concatenate([[0], np.asarray(mask, int), [0]]))
    return list(zip(np.where(d == 1)[0].tolist(), np.where(d == -1)[0].tolist()))


def speed_from_quats(Q, fs):
    Q = qalign(Q)
    rel = qmul(qconj(Q[:-1]), Q[1:])
    ang = 2.0 * np.arctan2(np.linalg.norm(rel[:, 1:], axis=1), np.abs(rel[:, 0]))
    sp = np.degrees(ang) * fs
    return np.concatenate([sp, sp[-1:]])


# ---------------------------------------------------------------------------
# Orientation filter
# ---------------------------------------------------------------------------

def fuse(dt, gyr_int, acc, mag, still, q0, s: Settings, g_ref, mag_ref_w):
    """Complementary filter.

    Gyro rates (bias already removed) are integrated; the accelerometer pulls
    the estimate toward gravity (tilt only); with s.mag == "fuse" the
    magnetometer pulls the heading toward the heading of the field seen in the
    calibration pose, but only for samples whose field strength and dip angle
    match the calibration pose.
    """
    n = len(acc)
    Q = np.empty((n, 4))
    w, x, y, z = (float(c) for c in q0)
    acc_l = acc.tolist()
    gyr_l = gyr_int.tolist()
    still_l = np.asarray(still, bool).tolist()
    use_mag = mag is not None and s.mag == "fuse"
    mag_used = 0
    if use_mag:
        mag_l = mag.tolist()
        rx, ry, rz = (float(c) for c in mag_ref_w)
        ref_norm = math.sqrt(rx * rx + ry * ry + rz * rz)
        ref_dip = math.atan2(-rz, math.hypot(rx, ry))
        gate_n = s.mag_gate_pct / 100.0
        gate_d = s.mag_gate_dip_deg * DEG
    for k in range(n):
        ax, ay, az = acc_l[k]
        an = math.sqrt(ax * ax + ay * ay + az * az)
        if an > 0 and abs(an - g_ref) < s.acc_gate * g_ref:
            gain = (s.acc_gain_still if still_l[k] else s.acc_gain_move) * dt
            vx, vy, vz = ax / an, ay / an, az / an
            tx = 2 * (y * vz - z * vy)
            ty = 2 * (z * vx - x * vz)
            tz = 2 * (x * vy - y * vx)
            wx_ = vx + w * tx + (y * tz - z * ty)
            wy_ = vy + w * ty + (z * tx - x * tz)
            # world-frame rotation about (wy_, -wx_, 0) moves the measured up direction toward +z
            hx, hy = 0.5 * gain * wy_, -0.5 * gain * wx_
            w, x, y, z = (w - hx * x - hy * y, x + hx * w + hy * z, y - hx * z + hy * w, z + hx * y - hy * x)
        if use_mag:
            mx, my, mz = mag_l[k]
            tx = 2 * (y * mz - z * my)
            ty = 2 * (z * mx - x * mz)
            tz = 2 * (x * my - y * mx)
            ux = mx + w * tx + (y * tz - z * ty)
            uy = my + w * ty + (z * tx - x * tz)
            uz = mz + w * tz + (x * ty - y * tx)
            uh = math.hypot(ux, uy)
            un = math.sqrt(ux * ux + uy * uy + uz * uz)
            if uh > 1e-9 and abs(un / ref_norm - 1.0) < gate_n and abs(math.atan2(-uz, uh) - ref_dip) < gate_d:
                psi = math.atan2(rx * uy - ry * ux, rx * ux + ry * uy)
                hz = -0.5 * s.mag_gain * dt * psi
                w, x, y, z = (w - hz * z, x - hz * y, y + hz * x, z + hz * w)
                mag_used += 1
        nq = math.sqrt(w * w + x * x + y * y + z * z)
        w, x, y, z = w / nq, x / nq, y / nq, z / nq
        Q[k] = (w, x, y, z)
        if k < n - 1:
            ox, oy, oz = gyr_l[k]
            th = math.sqrt(ox * ox + oy * oy + oz * oz) * dt
            if th > 1e-12:
                c = math.cos(0.5 * th)
                sn = math.sin(0.5 * th) / (th / dt)
                bx, by, bz = ox * sn, oy * sn, oz * sn
                w, x, y, z = (w * c - x * bx - y * by - z * bz,
                              w * bx + x * c + y * bz - z * by,
                              w * by - x * bz + y * c + z * bx,
                              w * bz + x * by - y * bx + z * c)
    return Q, mag_used


# ---------------------------------------------------------------------------
# Face direction in the bed frame
# ---------------------------------------------------------------------------

def find_nod(gyr, still, qc, cal, fs, r_p, max_s=15.0):
    """Look for a nod ("yes") between the calibration pose and the next still period.

    The rotation axis of a nod is the head's left-right axis. In the phone frame it
    is the main axis of the gyro signal. Together with gravity in the calibration
    pose it fixes the face frame in the phone frame, including the phone's yaw on
    the forehead, which a single still pose cannot reveal.
    r_p is the person's right in phone coordinates as far as it is known before the nod
    (the --mount forward axis crossed with the measured up direction); it only settles the
    sign of the axis.
    Returns (axis in phone coordinates or None, info dict).
    """
    after = [r for r in runs_of(still) if r[0] >= cal[1] and (r[1] - r[0]) / fs >= 1.0]
    if not after:
        return None, {"reason": "no still period after the calibration pose"}
    # A small movement that ends where it began (a twitch, a swallow) is passed over, up to three
    # times, so that it does not hide the nod that follows it.
    a = cal[1]
    for k, nxt in enumerate(after[:4]):
        e1, info = _nod_window(gyr, a, nxt[0], qc, fs, r_p, max_s)
        info["next_still_index"] = int(nxt[0])
        if e1 is not None or not info.pop("passed_over", False) or k == 3:
            break
        a = nxt[1]
    info.pop("passed_over", None)
    return e1, info


def _nod_window(gyr, a, b, qc, fs, r_p, max_s):
    """Test the movement between samples a and b as a nod. See find_nod."""
    w = gyr[a:b]
    net_deg = float(np.degrees(np.linalg.norm(w.sum(axis=0)) / fs)) if b > a else 0.0
    if b - a < int(0.5 * fs):
        return None, {"reason": "no movement between the calibration pose and the next still period",
                      "passed_over": net_deg < 5.0}
    if (b - a) / fs > max_s:
        return None, {"reason": f"the first movement after the calibration pose lasted more than {max_s:g} s"}
    vals, vecs = np.linalg.eigh(w.T @ w)
    e1 = vecs[:, -1]
    if np.dot(e1, r_p) < 0:
        e1 = -e1
    planarity = float(vals[-1] / max(vals.sum(), 1e-12))
    swing = np.cumsum(w @ e1) / fs
    swing_deg = float(np.degrees(swing.max() - swing.min()))
    axis_tilt = float(np.degrees(np.arcsin(min(1.0, abs(qrot(qc, e1)[2])))))
    off = float(angle_deg(e1, r_p))
    # e1 is the person's right, and right cross face = up: a positive turn about it lifts the face
    info = {"start_s": a / fs, "end_s": b / fs, "planarity": round(planarity, 3), "swing_deg": round(swing_deg, 1),
            "axis_tilt_deg": round(axis_tilt, 1), "axis_from_mount_right_deg": round(off, 1),
            "face_up_deg": round(float(np.degrees(max(swing.max(), 0.0))), 1),
            "face_down_deg": round(float(np.degrees(max(-swing.min(), 0.0))), 1)}
    if swing_deg < 10 and net_deg < 5.0:
        info["passed_over"] = True
    problems = []
    if planarity < 0.85:
        problems.append(f"movement not about one axis (planarity {planarity:.2f} < 0.85)")
    if swing_deg < 10:
        problems.append(f"swing {swing_deg:.1f} deg < 10 deg")
    if axis_tilt > 25:
        problems.append(f"rotation axis {axis_tilt:.0f} deg from horizontal")
    if off > 40:
        problems.append(f"rotation axis {off:.0f} deg from the left-right axis given by --mount")
    if problems:
        info["reason"] = "; ".join(problems)
        return None, info
    return e1, info


def face_vectors(Q, cal, f_p, u_p, calib_mode, axes_ph=None):
    """Forward and up directions of the face in bed coordinates for every sample.

    axes_ph: optional (forward, up) of the face in phone coordinates, from the nod
    calibration; without it, forward is the --mount forward axis flattened to
    horizontal in the calibration pose.
    """
    qc = qmean(Q[cal[0]:cal[1]])
    f_nom = qrot(qc, f_p if axes_ph is None or calib_mode != "full" else axes_ph[0])
    horiz = np.array([f_nom[0], f_nom[1], 0.0])
    if np.linalg.norm(horiz) < 0.3:
        raise SessionError("In the calibration pose the phone's forward axis points almost straight up or down. "
                           "Check --mount and the calibration pose.")
    f_bed = horiz / np.linalg.norm(horiz)
    u_bed = np.array([0.0, 0.0, 1.0])
    r_bed = np.cross(f_bed, u_bed)
    if calib_mode == "full":
        f_ph = qrot(qconj(qc), f_bed)
        u_ph = qrot(qconj(qc), u_bed)
    else:
        f_ph, u_ph = np.asarray(f_p, float), np.asarray(u_p, float)
    basis = np.stack([r_bed, u_bed, f_bed])
    fwd = qrot(Q, f_ph) @ basis.T
    up = qrot(Q, u_ph) @ basis.T
    nominal = qrot(qc, f_p)
    yaw = math.degrees(math.atan2(nominal[0] * f_bed[1] - nominal[1] * f_bed[0], nominal[0] * f_bed[0] + nominal[1] * f_bed[1]))
    info = {
        "mount_forward_offset_deg": round(float(angle_deg(f_p, qrot(qconj(qc), f_bed))), 1),
        "mount_up_offset_deg": round(float(angle_deg(u_p, qrot(qconj(qc), u_bed))), 1),
        "mount_yaw_deg": round(abs(yaw), 1),
        "forward_elevation_in_calibration_deg": round(float(np.degrees(np.arcsin(np.clip(unit(nominal)[2], -1, 1)))), 1),
    }
    return unit(fwd), unit(up), info, qc


# ---------------------------------------------------------------------------
# Targets, hold matching and timers
# ---------------------------------------------------------------------------

def load_targets(path, side):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if side not in data or not isinstance(data[side], list) or not data[side]:
        raise SessionError(f"The targets file has no steps for side '{side}'.")
    steps = []
    for i, st in enumerate(data[side]):
        if "face_dir" in st and st["face_dir"] is not None:
            fd = unit(np.array(st["face_dir"], float))
        elif "azimuth_deg" in st and "elevation_deg" in st:
            fd = dir_from_az_el(float(st["azimuth_deg"]), float(st["elevation_deg"]))
        else:
            raise SessionError(f"Step {i + 1} for side '{side}' has neither face_dir nor azimuth/elevation.")
        az, el = az_el(fd)
        steps.append({
            "step": st.get("step", i + 1),
            "name": st.get("name", f"Step {i + 1}"),
            "face_dir": fd,
            "azimuth_deg": float(az),
            "elevation_deg": float(el),
            "tolerance_deg": float(st.get("tolerance_deg", 20.0)),
            "hold_s": float(st.get("hold_s", 0.0)),
            "tolerance_given": "tolerance_deg" in st,
            # direction: the angle to face_dir. elevation: only the elevation against the target's (sit up).
            "check": st.get("check", "direction"),
        })
    meta = {"frame": data.get("frame", ""), "angles": data.get("angles", "")}
    return steps, meta


def match_steps(steps, holds, min_hold_s, skip_cost=3.5):
    """Assign holds to steps, keeping their order.

    Cost of pairing a step with a hold: angular error / 90 deg plus the missing
    fraction of the step's hold time. Leaving a hold unassigned costs nothing;
    leaving a step without a hold costs skip_cost, which is more than any
    pairing, so every step gets a hold whenever there are enough holds. When
    the counts match, this is plain in-order matching.
    """
    n, m = len(steps), len(holds)
    cost = np.zeros((n, m))
    for i, st in enumerate(steps):
        need = max(st["hold_s"], min_hold_s)
        for j, h in enumerate(holds):
            if st.get("check") == "elevation":
                err = abs(float(h["elevation_deg"]) - st["elevation_deg"])
            else:
                err = float(angle_deg(h["face_dir"], st["face_dir"]))
            cost[i, j] = err / 90.0 + max(0.0, 1.0 - h["duration_s"] / need)
    D = np.full((n + 1, m + 1), np.inf)
    D[0, :] = 0.0
    back = np.zeros((n + 1, m + 1), int)
    for i in range(1, n + 1):
        D[i, 0] = i * skip_cost
        back[i, 0] = 2
        for j in range(1, m + 1):
            options = (D[i - 1, j - 1] + cost[i - 1, j - 1], D[i, j - 1], D[i - 1, j] + skip_cost)
            k = int(np.argmin(options))
            D[i, j] = options[k]
            back[i, j] = k
    assign = [None] * n
    i, j = n, m
    while i > 0:
        if j > 0 and back[i, j] == 0:
            assign[i - 1] = j - 1
            i, j = i - 1, j - 1
        elif j > 0 and back[i, j] == 1:
            j -= 1
        else:
            i -= 1
    return assign


def longest_true(mask):
    best = 0
    for a, b in runs_of(mask):
        best = max(best, b - a)
    return best


# ---------------------------------------------------------------------------
# Main analysis
# ---------------------------------------------------------------------------

def analyze(recording, targets=None, out_dir=None, settings: Settings | None = None, write=True):
    s = settings or Settings()
    if s.side not in ("right", "left"):
        raise SessionError("--side must be right or left")
    if s.bias_updates not in ("holds", "start"):
        raise SessionError("--bias-updates must be holds or start")
    f_p, u_p = parse_mount(s.mount)
    sensors, sensor_info, notes = load_export(recording)
    fs = float(s.fusion_hz)
    dt = 1.0 / fs

    have_gyr, have_acc = "gyr" in sensors, "acc" in sensors
    have_mag, have_att = "mag" in sensors, "att" in sensors
    if s.source == "fusion" and not (have_gyr and have_acc):
        missing = [SENSOR_LABEL[k] for k in ("acc", "gyr") if k not in sensors]
        hint = " Or use --source attitude, which needs the Orientation set." if have_att else ""
        raise SessionError("The recording lacks " + " and ".join(missing) + "." + hint)
    if s.source == "attitude" and not have_att:
        raise SessionError("--source attitude needs the Orientation set (tick Attitude in the phyphox experiment).")

    # common time grid
    used = [k for k in (("acc", "gyr") if s.source == "fusion" else ("att",))]
    if s.source == "attitude" and have_gyr:
        used.append("gyr")
    t_lo = max(sensors[k][0][0] for k in used)
    t_hi = min(sensors[k][0][-1] for k in used)
    if (t_lo - min(sensors[k][0][0] for k in used) > 1.0
            or max(sensors[k][0][-1] for k in used) - t_hi > 1.0):
        notes.append("The sensors do not cover the same time: "
                     + ", ".join(f"{SENSOR_LABEL[k]} {sensors[k][0][0]:.1f} to {sensors[k][0][-1]:.1f} s" for k in used)
                     + ". Only the part they share is analyzed, so the session may be cut short.")
    if s.t_start is not None:
        t_lo = max(t_lo, s.t_start)
    if s.t_end is not None:
        t_hi = min(t_hi, s.t_end)
    if t_hi - t_lo < 5.0:
        raise SessionError("Less than 5 s of data in the selected time window.")
    n = int(math.floor((t_hi - t_lo) * fs)) + 1
    tg = t_lo + dt * np.arange(n)
    centered = np.concatenate([tg - dt / 2, [tg[-1] + dt / 2]])

    # missing stretches of data: resampling bridges them in a straight line, which hides the problem
    for k in used:
        ts = sensors[k][0]
        ts = ts[(ts >= t_lo) & (ts <= t_hi)]
        if len(ts) < 3:
            continue
        gaps = np.diff(ts)
        limit = max(0.1, 5.0 * float(np.median(gaps)))
        if gaps.max() > limit:
            j = int(np.argmax(gaps))
            notes.append(f"{SENSOR_LABEL[k]}: {int((gaps > limit).sum())} gap(s) longer than {limit:.2f} s in the data, "
                         f"the longest {gaps[j]:.2f} s at phyphox time {ts[j]:.1f} s. The tool bridges a gap in a "
                         "straight line, so a head movement during it is partly lost and the directions after it "
                         "can be off. Keep the phyphox screen on and in front during the recording.")

    gyr_c = gyr_i = None
    if have_gyr:
        gt, gv = sensors["gyr"]
        gyr_c = interval_mean(gt, gv, centered)
        gyr_i = np.vstack([interval_mean(gt, gv, tg), np.zeros((1, 3))])
    acc_c = interval_mean(*sensors["acc"], centered) if have_acc else None
    mag_c = interval_mean(*sensors["mag"], centered) if have_mag else None
    att_g = resample_quat(*sensors["att"], tg) if have_att else None

    n_smooth = int(round(s.smooth_s * fs))
    if have_gyr:
        speed0 = moving_average(np.degrees(np.linalg.norm(gyr_c, axis=1)), n_smooth)
    else:
        speed0 = moving_average(speed_from_quats(att_g, fs), n_smooth)

    # calibration pose: the first still period of at least calib_min_s
    raw_runs = [r for r in runs_of(speed0 < s.still_deg_s) if (r[1] - r[0]) / fs >= min(1.0, s.calib_min_s)]
    cal_run = next((r for r in raw_runs if (r[1] - r[0]) / fs >= s.calib_min_s), None)
    if cal_run is None:
        raise SessionError(f"No still period of at least {s.calib_min_s:g} s was found. The recording must start "
                           "with the calibration pose: sitting, looking straight at the foot of the bed, still.")
    i0 = cal_run[0]
    cal_len = (cal_run[1] - cal_run[0]) / fs
    if tg[i0] - t_lo > 1.0 or cal_len < 4.0:
        why = (f"it comes after {tg[i0] - t_lo:.1f} s of movement" if tg[i0] - t_lo > 1.0
               else f"it lasts only {cal_len:.1f} s")
        notes.append(f"Calibration pose: the still period from phyphox time {tg[i0]:.1f} to {tg[cal_run[1] - 1]:.1f} s "
                     f"is used, and {why}. The protocol asks for 10 s of sitting still, looking at the mark, from "
                     "the first sample. If this period is something else (the phone still in the hand, a pause "
                     "while the band was adjusted), every direction in this report is measured from the wrong "
                     "pose: set --t-start to the time the start pose began.")

    # gyro bias: mean rate in each still period, accepted if close to the previous estimate
    bias_t, bias_v, rejected = [], [], 0
    gyr_i_other = None
    if have_gyr:
        trim = int(round(0.25 * fs))
        jump = s.bias_jump_deg_s * DEG
        for a, b in raw_runs:
            # short still periods are skipped: head sway (breathing) does not average out over a few seconds
            if a < i0 or (a != i0 and (b - a) / fs < s.bias_min_s):
                continue
            a2, b2 = (a + trim, b - trim) if b - a > 4 * trim else (a, b)
            est = gyr_c[a2:b2].mean(axis=0)
            if bias_v and np.linalg.norm(est - bias_v[-1]) > jump:
                rejected += 1
                continue
            bias_t.append(0.5 * (tg[a2] + tg[b2 - 1]))
            bias_v.append(est)
        bias_t, bias_v = np.array(bias_t), np.array(bias_v)

        def bias_at(tt, updates):
            if updates == "start":  # the value from the calibration pose, for the whole session
                return np.repeat(bias_v[:1], len(tt), axis=0)
            return np.column_stack([np.interp(tt, bias_t, bias_v[:, k]) for k in range(3)])

        # A still head is an assumption: a head that turns slowly during a hold looks exactly like a
        # bias change. The other treatment is kept so the report can say how much hangs on that.
        if len(bias_v) > 1:
            gyr_i_other = gyr_i - bias_at(tg + dt / 2, "start" if s.bias_updates == "holds" else "holds")
        gyr_c = gyr_c - bias_at(tg, s.bias_updates)
        gyr_i = gyr_i - bias_at(tg + dt / 2, s.bias_updates)

    # analysis starts at the calibration pose
    sl = slice(i0, n)
    t_sess = tg[sl] - tg[i0]
    m = len(t_sess)
    cal = (0, cal_run[1] - i0)
    gyr_c = gyr_c[sl] if gyr_c is not None else None
    gyr_i = gyr_i[sl] if gyr_i is not None else None
    gyr_i_other = gyr_i_other[sl] if gyr_i_other is not None else None
    acc_c = acc_c[sl] if acc_c is not None else None
    mag_c = mag_c[sl] if mag_c is not None else None
    att_s = att_g[sl] if att_g is not None else None

    if gyr_c is not None:
        speed = moving_average(np.degrees(np.linalg.norm(gyr_c, axis=1)), n_smooth)
    else:
        speed = moving_average(speed_from_quats(att_s, fs), n_smooth)
    still = speed < s.still_deg_s

    # orientation
    mag_mode = s.mag
    heading_note = ""
    g_ref = float(np.linalg.norm(acc_c[cal[0]:cal[1]].mean(axis=0))) if acc_c is not None else 9.81
    mag_ref_w = None
    mag_used = 0
    if s.source == "fusion":
        a_cal = acc_c[cal[0]:cal[1]].mean(axis=0)
        if g_ref < 5.0:
            raise SessionError(f"The accelerometer reads {g_ref:.2f} m/s2 in the calibration pose, so it does not "
                               "contain gravity. The tool needs the Accelerometer set (with g), not Linear "
                               "Acceleration.")
        q_init = qfrom_two_vectors(a_cal, [0.0, 0.0, 1.0])
        if have_mag:
            mag_ref_w = qrot(q_init, mag_c[cal[0]:cal[1]].mean(axis=0))
        if not have_mag and mag_mode == "fuse":
            notes.append("--mag fuse was asked for, but the recording has no magnetometer data.")
        Q, mag_used = fuse(dt, gyr_i, acc_c, mag_c if mag_mode == "fuse" else None, still, q_init, s, g_ref, mag_ref_w)
        bias_text = ("with zero-rate bias updates during holds" if s.bias_updates == "holds"
                     else "with the gyro bias measured in the calibration pose")
        if not have_mag:
            heading_note = ("No magnetometer data in the recording: heading is held from the gyroscope alone "
                            f"(integrated from the calibration pose, {bias_text}). "
                            "Heading drift cannot be cross-checked.")
        elif mag_mode == "fuse":
            heading_note = (f"Heading from the gyroscope, corrected by the magnetometer on {mag_used} of {m} samples "
                            f"(samples whose field differed from the calibration pose by more than {s.mag_gate_pct:g}% "
                            f"in strength or {s.mag_gate_dip_deg:g} deg in dip were ignored).")
        elif mag_mode == "check":
            heading_note = (f"Heading from the gyroscope (integrated from the calibration pose, {bias_text}). "
                            "The magnetometer is only compared with it, per hold, because a "
                            "bed frame or mattress springs can bend the field near the head.")
        else:
            heading_note = "Heading from the gyroscope; the magnetometer was not used (--mag off)."
    else:
        Q = att_s
        heading_note = ("Orientation taken from the phone's own attitude quaternion (Orientation set). On Android this "
                        "is the rotation vector sensor and on iOS Core Motion; both use the magnetometer for heading.")

    # nod calibration: face left-right axis from a nod right after the calibration pose
    axes_ph, nod_info = None, None
    if s.nod == "auto" and s.calib == "full" and gyr_c is not None:
        qc0 = qmean(Q[cal[0]:cal[1]])
        u_ph = qrot(qconj(qc0), [0.0, 0.0, 1.0])
        # The person's right is forward cross up. Up is taken from gravity, not from --mount, so a phone
        # worn upside down or sideways does not turn the nod axis, and with it the face, the wrong way.
        r_ref = np.cross(f_p, u_ph)
        r_ref = unit(r_ref) if np.linalg.norm(r_ref) > 0.3 else np.cross(f_p, u_p)
        e1, nod_info = find_nod(gyr_c, still, qc0, cal, fs, r_ref)
        if e1 is not None:
            r_ph = unit(e1 - np.dot(e1, u_ph) * u_ph)
            axes_ph = (np.cross(u_ph, r_ph), u_ph)
            nod_info["used"] = True
            if nod_info["face_up_deg"] >= 8.0 and nod_info["face_up_deg"] > 2.0 * nod_info["face_down_deg"]:
                notes.append(f"During the nod the face went up by {nod_info['face_up_deg']:.0f} deg and down by "
                             f"{nod_info['face_down_deg']:.0f} deg from the start pose, as seen with --mount "
                             f"{s.mount}. The protocol's nod goes chin down first. If you nodded that way, the "
                             "phone's forward axis is the opposite of --mount (screen against the forehead is "
                             "--mount -z,+y) and every elevation in this report has the wrong sign.")
        else:
            nod_info["used"] = False
            notes.append("No usable nod after the calibration pose (" + nod_info["reason"] + "). The face direction "
                         "assumes the phone faces straight ahead on the forehead; any sideways turn of the phone "
                         "on the forehead becomes a heading error.")
    elif s.nod == "auto" and s.calib == "full":
        notes.append("The nod calibration needs the gyroscope, which this recording lacks. The face direction "
                     "assumes the phone faces straight ahead on the forehead; any sideways turn of the phone on "
                     "the forehead becomes a heading error.")

    fwd, up, cal_info, qc = face_vectors(Q, cal, f_p, u_p, s.calib, axes_ph)
    if axes_ph is not None and cal_info["mount_yaw_deg"] > 15.0:
        notes.append(f"The nod puts the phone {cal_info['mount_yaw_deg']:.0f} deg sideways on the forehead. A band "
                     "rarely leaves it that far off, so the nod may not have been a straight up-and-down nod, and "
                     "an error in its axis goes straight into the directions measured while lying down. Compare "
                     "with --nod off, or record again.")
    if cal_info["mount_up_offset_deg"] > 60.0:
        notes.append(f"In the calibration pose the phone axis that --mount {s.mount} calls up pointed "
                     f"{cal_info['mount_up_offset_deg']:.0f} deg away from up. Either the phone is worn differently "
                     "from --mount, or the first still period is not the upright start pose.")

    # holds: still runs, merged when a short movement separates two near-identical directions
    min_merge_run = int(round(0.2 * fs))
    cand = [r for r in runs_of(still) if r[1] - r[0] >= min_merge_run]
    merged = []
    for a, b in cand:
        d = unit(fwd[a:b].mean(axis=0))
        if merged:
            pa, pb, pd = merged[-1]
            if (a - pb) / fs <= s.merge_gap_s and float(angle_deg(pd, d)) <= s.merge_deg:
                merged[-1] = (pa, b, unit(fwd[pa:b].mean(axis=0)))
                continue
        merged.append((a, b, d))
    holds = []
    for idx, (a, b, d) in enumerate(merged):
        is_cal = not holds and a < cal[1]
        if not is_cal and (b - a) / fs < s.min_hold_s:
            continue
        if not holds and not is_cal:
            notes.append("The first hold does not overlap the calibration pose; it is still treated as the calibration hold.")
        seg = fwd[a:b]
        dmean = unit(seg.mean(axis=0))
        spread = float(np.percentile(angle_deg(seg, dmean[None, :]), 95)) if b - a > 1 else 0.0
        az, el = az_el(dmean)
        holds.append({
            "index": len(holds),
            "i0": int(a), "i1": int(b),
            "start_s": round(float(t_sess[a]), 2),
            "end_s": round(float(t_sess[b - 1] + dt), 2),
            "duration_s": round((b - a) / fs, 2),
            "face_dir": [round(float(c), 4) for c in dmean],
            "azimuth_deg": round(float(az), 1),
            "elevation_deg": round(float(el), 1),
            "spread_deg": round(spread, 1),
            "role": "calibration" if not holds else "",
            "step": None,
        })
    if not holds:
        raise SessionError("No holds were found.")
    if nod_info and nod_info.get("used"):
        nxt = nod_info["next_still_index"]
        for h in holds[1:]:
            if h["i0"] <= nxt + int(0.5 * fs) and h["i1"] > nxt:
                h["role"] = "after nod"
                nod_info["return_to_start_deg"] = round(float(angle_deg(h["face_dir"], [0.0, 0.0, 1.0])), 1)
                break

    # magnetometer cross-check per hold
    if have_mag and mag_ref_w is not None:
        mw = qrot(Q, mag_c)
        rx, ry, rz = mag_ref_w
        psi = np.degrees(np.arctan2(rx * mw[:, 1] - ry * mw[:, 0], rx * mw[:, 0] + ry * mw[:, 1]))
        strength = np.linalg.norm(mw, axis=1) / np.linalg.norm(mag_ref_w) - 1.0
        for h in holds:
            p = psi[h["i0"]:h["i1"]] * DEG
            h["mag_heading_diff_deg"] = round(float(np.degrees(np.arctan2(np.sin(p).mean(), np.cos(p).mean()))), 1)
            h["mag_strength_change_pct"] = round(float(100 * strength[h["i0"]:h["i1"]].mean()), 1)

    # how much the hold directions hang on the treatment of the gyro bias
    bias_other = None
    if s.source == "fusion" and gyr_i_other is not None:
        q_other, _ = fuse(dt, gyr_i_other, acc_c, mag_c if mag_mode == "fuse" else None, still, q_init, s, g_ref,
                          mag_ref_w)
        fwd_other = face_vectors(q_other, cal, f_p, u_p, s.calib, axes_ph)[0]
        diffs = [float(angle_deg(h["face_dir"], unit(fwd_other[h["i0"]:h["i1"]].mean(axis=0)))) for h in holds]
        worst = int(np.argmax(diffs))
        bias_other = {"treatment": "start" if s.bias_updates == "holds" else "holds",
                      "max_change_deg": round(diffs[worst], 1), "hold_index": holds[worst]["index"]}
        if diffs[worst] > 3.0:
            notes.append(f"Gyro bias: with --bias-updates {bias_other['treatment']} the direction of hold "
                         f"#{bias_other['hold_index']} moves by {diffs[worst]:.1f} deg (the largest change of any "
                         "hold). Re-estimating the bias in every hold assumes a perfectly still head: a head that "
                         "turns slowly during a hold is read as bias, and its movement is removed. Keeping the "
                         "calibration-pose bias assumes the bias does not change during the session. The tool "
                         "cannot tell which holds here; the closure check and a magnetometer column that stays "
                         "near 0 show which treatment fits.")

    # phone attitude cross-check per hold
    att_check = None
    if have_att and acc_c is not None:
        z_phone = qrot(qconj(qmean(att_s[cal[0]:cal[1]])), [0.0, 0.0, 1.0])
        att_check = round(float(angle_deg(z_phone, acc_c[cal[0]:cal[1]].mean(axis=0))), 1)
        if att_check > 5:
            notes.append(f"The phone attitude's up axis is {att_check} deg from gravity in the calibration pose. "
                         "The Zero button in phyphox may have been pressed; "
                         + ("the attitude cross-check is not reliable." if s.source == "fusion" else
                            "with --source attitude the directions in this report are not reliable."))
    if have_att and s.source == "fusion":
        try:
            fwd_att = face_vectors(att_s, cal, f_p, u_p, s.calib, axes_ph)[0]
        except SessionError:  # only the cross-check is lost, the result does not use the attitude
            fwd_att = None
            notes.append("The phone attitude is not compared: seen through it, the phone's forward axis is "
                         "vertical in the calibration pose.")
        for h in holds if fwd_att is not None else []:
            d_att = unit(fwd_att[h["i0"]:h["i1"]].mean(axis=0))
            h["attitude_diff_deg"] = round(float(angle_deg(h["face_dir"], d_att)), 1)

    # targets
    steps_out, targets_meta = [], None
    if targets:
        steps, targets_meta = load_targets(targets, s.side)
        for st in steps:
            if not st["tolerance_given"]:
                notes.append(f"Step {st['step']} has no tolerance_deg; 20 deg was used.")
        candidates = [h for h in holds[1:] if not h["role"]]
        assign = match_steps(steps, candidates, s.min_hold_s)
        for st, j in zip(steps, assign):
            row = {
                "step": st["step"], "name": st["name"],
                "target_face_dir": [round(float(c), 4) for c in st["face_dir"]],
                "target_azimuth_deg": round(st["azimuth_deg"], 1),
                "target_elevation_deg": round(st["elevation_deg"], 1),
                "tolerance_deg": st["tolerance_deg"], "hold_s": st["hold_s"],
                "check": st["check"],
                "hold_index": None,
            }
            if j is not None:
                h = candidates[j]
                h["step"] = st["step"]
                seg = fwd[h["i0"]:h["i1"]]
                if st["check"] == "elevation":
                    seg_el = np.degrees(np.arcsin(np.clip(seg[:, 1], -1.0, 1.0)))
                    err_t = np.abs(seg_el - st["elevation_deg"])
                    err = abs(float(h["elevation_deg"]) - st["elevation_deg"])
                else:
                    err_t = angle_deg(seg, st["face_dir"][None, :])
                    err = float(angle_deg(h["face_dir"], st["face_dir"]))
                inside_t = err_t <= st["tolerance_deg"]
                in_tol = float(inside_t.sum()) / fs
                need = st["hold_s"]
                row.update({
                    "hold_index": h["index"],
                    "start_s": h["start_s"], "end_s": h["end_s"],
                    "held_s": h["duration_s"],
                    "measured_face_dir": h["face_dir"],
                    "measured_azimuth_deg": h["azimuth_deg"],
                    "measured_elevation_deg": h["elevation_deg"],
                    "error_deg": round(err, 1),
                    "inside_tolerance": bool(err <= st["tolerance_deg"]),
                    "plain_timer_accepts": bool(h["duration_s"] >= need),
                    "in_tolerance_s": round(in_tol, 2),
                    "longest_in_tolerance_s": round(longest_true(inside_t) / fs, 2),
                    "refused_s": round(h["duration_s"] - in_tol, 2),
                    "head_timer_accepts": bool(in_tol >= need and in_tol > 0),
                })
                if err > 2.0 * st["tolerance_deg"]:
                    notes.append(f"Step {st['step']} is matched to hold #{h['index']}, which points {err:.0f} deg from "
                                 "its target, more than twice the tolerance. Steps are matched to holds in order, "
                                 "so an extra pause or a step with no hold of its own shifts the ones after it: "
                                 "check in the All holds table that this hold belongs to this step.")
            steps_out.append(row)
        for h in candidates:
            h["role"] = "not matched" if h["step"] is None else f"step {h['step']}"

    # published measure: rotation between consecutive positions (start pose, steps 1 to 4).
    # The mount is a fixed rotation between phone and head, so the phone's relative rotation
    # has the same angle as the head's.
    published = None
    if steps_out:
        guide, guide_src = guideline_rotations(s.side)
        q_hold = {h["index"]: qmean(Q[h["i0"]:h["i1"]]) for h in holds}
        by_step = {st["step"]: st for st in steps_out}
        prev_q = q_hold[0]
        rows = []
        for k in (1, 2, 3, 4):
            st = by_step.get(k)
            cur_q = q_hold[st["hold_index"]] if st and st["hold_index"] is not None else None
            row = {"step": k, "name": st["name"] if st else "", "rotation_deg": None,
                   "paper_target_deg": PUBLISHED["target_deg"][k], "range_deg": PUBLISHED["range_deg"].get(k),
                   "guideline_target_deg": guide.get(k),
                   "paper_mae_education_deg": PUBLISHED["mae_education_deg"][k],
                   "paper_mae_guided_deg": PUBLISHED["mae_guided_deg"][k]}
            if cur_q is not None and prev_q is not None:
                theta = rotation_between_deg(prev_q, cur_q)
                row["rotation_deg"] = round(theta, 1)
                for key, tgt in (("paper", row["paper_target_deg"]), ("guideline", row["guideline_target_deg"])):
                    signed = theta - tgt
                    row[f"{key}_signed_error_deg"] = round(signed, 1)
                    row[f"{key}_abs_error_deg"] = round(abs(signed), 1)
                    row[f"{key}_within_range"] = None if row["range_deg"] is None else bool(abs(signed) <= row["range_deg"])
            rows.append(row)
            prev_q = cur_q
        done = [r for r in rows if r["rotation_deg"] is not None]
        published = {
            "source": PUBLISHED["label"],
            "guideline_source": guide_src,
            "steps": rows,
            "mean_abs_error_paper_target_deg": round(float(np.mean([r["paper_abs_error_deg"] for r in done])), 1) if done else None,
            "mean_abs_error_guideline_deg": round(float(np.mean([r["guideline_abs_error_deg"] for r in done])), 1) if done else None,
        }

    # closure: last hold against the calibration direction
    last = holds[-1]
    closure = None
    if len(holds) > 1:
        closure = {"hold_index": last["index"],
                   "angle_from_start_deg": round(float(angle_deg(last["face_dir"], [0.0, 0.0, 1.0])), 1),
                   "azimuth_deg": last["azimuth_deg"], "elevation_deg": last["elevation_deg"]}

    bias_info = None
    if have_gyr:
        bias_info = {
            "at_calibration_deg_s": [round(float(c), 3) for c in np.degrees(bias_v[0])],
            "updates_used": int(len(bias_v)),
            "updates_rejected": int(rejected),
            "change_over_session_deg_s": round(float(np.degrees(np.linalg.norm(bias_v[-1] - bias_v[0]))), 3),
            "updates": s.bias_updates,
            "other_treatment": bias_other,
        }

    result = {
        "format": FORMAT_VERSION,
        "recording": str(recording),
        "targets": str(targets) if targets else None,
        "targets_frame": targets_meta["frame"] if targets_meta else None,
        "side": s.side,
        "settings": asdict(s),
        "sensors": {SENSOR_LABEL[k]: v for k, v in sensor_info.items()},
        "heading_source": heading_note,
        "notes": notes,
        "t0_phyphox_s": round(float(tg[i0]), 3),
        "ignored_before_s": round(float(tg[i0] - t_lo), 2),
        "duration_s": round(float(t_sess[-1]), 2),
        "calibration": dict(cal_info, start_s=0.0, end_s=round(cal[1] / fs, 2), gravity_m_s2=round(g_ref, 3)),
        "nod": nod_info,
        "attitude_up_vs_gravity_deg": att_check,
        "gyro_bias": bias_info,
        "holds": [{k: v for k, v in h.items() if k not in ("i0", "i1")} for h in holds],
        "steps": steps_out,
        "published_measure": published,
        "closure": closure,
    }

    # replay samples
    tr = np.arange(0.0, t_sess[-1] + 1e-9, 1.0 / s.replay_hz)
    f_r = unit(np.column_stack([np.interp(tr, t_sess, fwd[:, k]) for k in range(3)]))
    u_r = unit(np.column_stack([np.interp(tr, t_sess, up[:, k]) for k in range(3)]))
    near = np.clip(np.round(tr * fs).astype(int), 0, m - 1)
    hold_of = np.full(m, -1)
    for h in holds:
        hold_of[h["i0"]:h["i1"]] = h["index"]
    az_r, el_r = az_el(f_r)
    samples = [{
        "t": round(float(tr[k]), 4),
        "face_dir": [round(float(c), 4) for c in f_r[k]],
        "up_dir": [round(float(c), 4) for c in u_r[k]],
        "azimuth_deg": round(float(az_r[k]), 2),
        "elevation_deg": round(float(el_r[k]), 2),
        "still": bool(still[near[k]]),
        "hold": int(hold_of[near[k]]) if hold_of[near[k]] >= 0 else None,
    } for k in range(len(tr))]
    replay = {
        "format": FORMAT_VERSION,
        "frame": BED_FRAME_TEXT,
        "angles": ANGLES_TEXT,
        "rate_hz": s.replay_hz,
        "t0_phyphox_s": result["t0_phyphox_s"],
        "side": s.side,
        "source": heading_note,
        "notes": "t is seconds since the start of the calibration pose. still = angular speed below "
                 f"{s.still_deg_s:g} deg/s. hold = index of the detected hold in report.md, or null.",
        "samples": samples,
    }

    if write:
        out = Path(out_dir) if out_dir else default_out_dir(recording)
        out.mkdir(parents=True, exist_ok=True)
        (out / "headpath.json").write_text(json.dumps(replay, separators=(",", ":")), encoding="utf-8")
        (out / "summary.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
        (out / "report.md").write_text(render_report(result), encoding="utf-8")
        result["output_dir"] = str(out)
    result["replay"] = replay
    return result


def default_out_dir(recording):
    p = Path(recording)
    base = p.name if p.is_dir() else p.stem
    return p.parent / f"{base}-headpath"


# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------

def _fmt(v, nd=1):
    if v is None:
        return "n/a"
    if isinstance(v, bool):
        return "yes" if v else "no"
    if isinstance(v, float):
        return f"{v:.{nd}f}"
    return str(v)


def render_report(r):
    L = []
    L.append("# Head path report")
    L.append("")
    L.append(f"- Recording: `{r['recording']}`")
    if r["targets"]:
        L.append(f"- Targets: `{r['targets']}` (side: {r['side']})")
        if r.get("targets_frame"):
            L.append(f"- Targets frame: {r['targets_frame']}")
    L.append(f"- Report frame: {BED_FRAME_TEXT}. {ANGLES_TEXT}.")
    L.append(f"- Written: {_dt.datetime.now().strftime('%Y-%m-%d %H:%M')}")
    L.append("")
    L.append("## Recording")
    L.append("")
    for name, inf in r["sensors"].items():
        L.append(f"- {name}: `{inf['file']}`, {inf['samples']} samples, about {inf['rate_hz']:g} Hz")
    L.append(f"- {r['heading_source']}")
    L.append(f"- Session time 0 is phyphox time {r['t0_phyphox_s']:.2f} s (start of the calibration pose); "
             f"{r['ignored_before_s']:.1f} s before it were ignored. Session length {r['duration_s']:.1f} s.")
    c = r["calibration"]
    L.append(f"- Calibration pose: 0.0 to {c['end_s']:.1f} s. Measured gravity {c['gravity_m_s2']:.2f} m/s2.")
    nod = r.get("nod")
    if nod and nod.get("used"):
        L.append(f"- Nod found at {nod['start_s']:.1f} to {nod['end_s']:.1f} s (swing {nod['swing_deg']:.0f} deg, "
                 f"planarity {nod['planarity']:.2f}, axis {nod['axis_tilt_deg']:.1f} deg from horizontal). It sets the "
                 f"face's left-right axis: the phone was turned {c['mount_yaw_deg']:.1f} deg sideways on the forehead.")
        if "return_to_start_deg" in nod:
            L.append(f"- After the nod the face came back to {nod['return_to_start_deg']:.1f} deg from the start "
                     "direction (that hold is not matched to a step).")
    elif nod:
        L.append("- No nod used: the phone is assumed to face straight ahead on the forehead.")
    if r["settings"]["calib"] == "full":
        L.append(f"- Phone on the forehead: its forward axis sat {c['mount_forward_offset_deg']:.1f} deg away from the "
                 f"face direction of the calibration pose (forehead slope and band position); this offset is removed.")
        if c["mount_forward_offset_deg"] > 35:
            L.append("- Warning: that offset is large. Check --mount, and that the calibration pose was upright and "
                     "looking straight ahead.")
    else:
        L.append(f"- Heading-only calibration: in the calibration pose the face pointed "
                 f"{c['forward_elevation_in_calibration_deg']:.1f} deg above horizontal.")
    if r["gyro_bias"]:
        b = r["gyro_bias"]
        if b.get("updates") == "start":
            L.append(f"- Gyro bias at calibration {b['at_calibration_deg_s']} deg/s, kept for the whole session "
                     "(--bias-updates start).")
        else:
            L.append(f"- Gyro bias at calibration {b['at_calibration_deg_s']} deg/s; {b['updates_used']} still periods "
                     f"used for bias updates, {b['updates_rejected']} rejected; bias changed by "
                     f"{b['change_over_session_deg_s']:.3f} deg/s over the session.")
        other = b.get("other_treatment")
        if other:
            L.append(f"- Gyro bias check: with --bias-updates {other['treatment']} the hold directions change by up "
                     f"to {other['max_change_deg']:.1f} deg (hold #{other['hold_index']}). A small value means the "
                     "result does not depend on whether the head was perfectly still during the holds.")
    if r["closure"]:
        cl = r["closure"]
        L.append(f"- Closure check: the last hold (#{cl['hold_index']}) points {cl['angle_from_start_deg']:.1f} deg from "
                 f"the calibration direction (azimuth {cl['azimuth_deg']:.1f}, elevation {cl['elevation_deg']:.1f}). "
                 "If you ended looking at the same mark as at the start, this is the accumulated drift plus pose "
                 "difference.")
    if r["attitude_up_vs_gravity_deg"] is not None:
        L.append(f"- Phone attitude up axis vs gravity in the calibration pose: {r['attitude_up_vs_gravity_deg']:.1f} deg.")
    for note in r["notes"]:
        L.append(f"- Note: {note}")
    L.append("")

    pm = r.get("published_measure")
    if pm:
        L.append("## (a) Published measure (rotation between positions, as in Callejas Pastor 2023)")
        L.append("")
        L.append("Angle of the single 3-D rotation of the head from the previous position (the calibration pose "
                 "for step 1) to the mean orientation of this step's hold: theta = arccos((trace(R_prev^T R) - 1) / 2). "
                 "Signed error = theta minus the target rotation (positive: too much rotation). The angle does not "
                 "depend on how the phone sits on the forehead. Paper targets and ranges: "
                 f"{pm['source']}, Fig. 3. Guideline-model targets: {pm['guideline_source']}.")
        L.append("")
        L.append("| Step | Name | Rotation (deg) | Paper target | Signed error | Absolute error | Target range (+/-) | "
                 "Within range | Guideline-model target | Signed error vs model | Absolute error vs model | "
                 "Within range vs model | Paper absolute error, education only (mean) | Paper absolute error, guided (mean) |")
        L.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
        for p in pm["steps"]:
            rng = f"{p['range_deg']:g}" if p["range_deg"] is not None else "none"
            if p["rotation_deg"] is None:
                L.append(f"| {p['step']} | {p['name']} | n/a | {p['paper_target_deg']:g} | n/a | n/a | {rng} | n/a | "
                         f"{p['guideline_target_deg']:g} | n/a | n/a | n/a | {p['paper_mae_education_deg']:.2f} | "
                         f"{p['paper_mae_guided_deg']:.2f} |")
                continue
            def within(v):
                return "no range" if v is None else _fmt(v)
            L.append(f"| {p['step']} | {p['name']} | {p['rotation_deg']:.1f} | {p['paper_target_deg']:g} | "
                     f"{p['paper_signed_error_deg']:+.1f} | {p['paper_abs_error_deg']:.1f} | {rng} | "
                     f"{within(p['paper_within_range'])} | {p['guideline_target_deg']:g} | "
                     f"{p['guideline_signed_error_deg']:+.1f} | {p['guideline_abs_error_deg']:.1f} | "
                     f"{within(p['guideline_within_range'])} | {p['paper_mae_education_deg']:.2f} | "
                     f"{p['paper_mae_guided_deg']:.2f} |")
        L.append("")
        if pm["mean_abs_error_paper_target_deg"] is not None:
            L.append(f"Mean absolute error over the steps measured: {pm['mean_abs_error_paper_target_deg']:.1f} deg "
                     f"against the paper's targets, {pm['mean_abs_error_guideline_deg']:.1f} deg against the guideline "
                     "model. The paper's figures are means over 16 healthy adults aged 60 or over; this session is one "
                     "person, one run.")
            L.append("")
        missing_rot = [str(p["step"]) for p in pm["steps"] if p["rotation_deg"] is None]
        if missing_rot:
            L.append("No rotation for step(s) " + ", ".join(missing_rot) + ": that step or the one before it has no "
                     "matched hold.")
            L.append("")

    if r["steps"]:
        tgt_name = Path(r["targets"]).name if r["targets"] else "the targets file"
        L.append(f"## (b) Lens measure (face direction against the target, half-angle tolerance from {tgt_name})")
        L.append("")
        L.append(f"Side: {r['side']}. Error = angle between the mean face direction of the hold and the target face "
                 "direction. Inside = error within the step's tolerance (half-angle of the cone around the target).")
        L.append("")
        L.append("| Step | Name | Hold | Time (s) | Held (s) | Needed (s) | Measured az / el | Target az / el | "
                 "Error (deg) | Tolerance (deg) | Inside | Plain timer | Head-aware timer | In tolerance (s) | Refused (s) |")
        L.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
        for st in r["steps"]:
            tgt = f"{st['target_azimuth_deg']:.1f} / {st['target_elevation_deg']:.1f}"
            if st["hold_index"] is None:
                L.append(f"| {st['step']} | {st['name']} | none | n/a | 0.0 | {st['hold_s']:g} | n/a | {tgt} | n/a | "
                         f"{st['tolerance_deg']:g} | n/a | no hold | no hold | 0.0 | n/a |")
                continue
            L.append(
                f"| {st['step']} | {st['name']} | #{st['hold_index']} | {st['start_s']:.1f} to {st['end_s']:.1f} | "
                f"{st['held_s']:.1f} | {st['hold_s']:g} | "
                f"{st['measured_azimuth_deg']:.1f} / {st['measured_elevation_deg']:.1f} | {tgt} | "
                f"{st['error_deg']:.1f} | {st['tolerance_deg']:g} | {_fmt(st['inside_tolerance'])} | "
                f"{'accepts' if st['plain_timer_accepts'] else 'too short'} | "
                f"{'accepts' if st['head_timer_accepts'] else 'refuses'} | "
                f"{st['in_tolerance_s']:.1f} | {st['refused_s']:.1f} |")
        L.append("")
        L.append("## Timer comparison (Lens measure)")
        L.append("")
        L.append("- Plain timer: counts every second of the hold, wherever the face points. It accepts a step when "
                 "the hold lasted at least the step's hold time.")
        L.append("- Head-aware timer: counts only the seconds of the hold when the face is within the step's "
                 "tolerance of the target direction (seconds add up if the face leaves and comes back). It accepts "
                 "a step when those seconds reach the hold time.")
        L.append("")
        total = len(r["steps"])
        plain = [st for st in r["steps"] if st.get("plain_timer_accepts")]
        head = [st for st in r["steps"] if st.get("head_timer_accepts")]
        L.append(f"A plain timer would have accepted {len(plain)} of {total} steps. "
                 f"A head-aware timer would have accepted {len(head)} of {total}.")
        L.append("")
        refused = [st for st in plain if not st.get("head_timer_accepts")]
        if refused:
            L.append("Steps the plain timer accepts but the head-aware timer refuses:")
            L.append("")
            for st in refused:
                L.append(f"- Step {st['step']} ({st['name']}): {st['refused_s']:.1f} s of {st['held_s']:.1f} s held "
                         f"were outside {st['tolerance_deg']:g} deg; mean error {st['error_deg']:.1f} deg; "
                         f"{st['in_tolerance_s']:.1f} s in tolerance against {st['hold_s']:g} s needed.")
            L.append("")
        missing = [st for st in r["steps"] if st["hold_index"] is None]
        if missing:
            L.append("Steps with no matching hold: " + ", ".join(str(st["step"]) for st in missing) + ".")
            L.append("")

    L.append("## All holds")
    L.append("")
    has_mag = any("mag_heading_diff_deg" in h for h in r["holds"])
    has_att = any("attitude_diff_deg" in h for h in r["holds"])
    head = "| # | Role | Time (s) | Duration (s) | Azimuth | Elevation | Spread (deg) |"
    sep = "|---|---|---|---|---|---|---|"
    if has_mag:
        head += " Magnetometer vs gyro heading (deg) | Field strength change (%) |"
        sep += "---|---|"
    if has_att:
        head += " Phone attitude vs this tool (deg) |"
        sep += "---|"
    L.append(head)
    L.append(sep)
    for h in r["holds"]:
        row = (f"| {h['index']} | {h['role'] or ''} | {h['start_s']:.1f} to {h['end_s']:.1f} | {h['duration_s']:.1f} | "
               f"{h['azimuth_deg']:.1f} | {h['elevation_deg']:.1f} | {h['spread_deg']:.1f} |")
        if has_mag:
            row += f" {_fmt(h.get('mag_heading_diff_deg'))} | {_fmt(h.get('mag_strength_change_pct'))} |"
        if has_att:
            row += f" {_fmt(h.get('attitude_diff_deg'))} |"
        L.append(row)
    L.append("")
    L.append("## How to read this")
    L.append("")
    L.append("- Spread: 95th percentile of the angle between the face direction and the hold's mean direction.")
    if has_mag:
        L.append("- Magnetometer vs gyro heading: how far the horizontal magnetic field, seen through this tool's "
                 "orientation, has turned since the calibration pose. Near 0 means gyro heading and magnetometer "
                 "agree. A large value together with a field strength change points to a local magnetic "
                 "disturbance (bed frame, springs); a large value with no strength change points to gyro drift.")
    if has_att:
        L.append("- Phone attitude vs this tool: angle between this tool's face direction and the one from the "
                 "phone's own attitude quaternion, which uses the magnetometer for heading.")
    L.append("- Steps are matched to holds in order. When there are more holds than steps, the extra holds are "
             "left unmatched where that costs least (angular error / 90 deg plus the missing share of the hold time).")
    L.append("")
    return "\n".join(L)


# ---------------------------------------------------------------------------
# Command line
# ---------------------------------------------------------------------------

def build_parser():
    d = Settings()
    p = argparse.ArgumentParser(description="Face direction per hold from a phyphox recording of a forehead-mounted phone.")
    p.add_argument("recording", help="phyphox CSV zip, a folder with its CSV files, or one CSV file")
    p.add_argument("--targets", help="targets JSON (steps with face_dir, tolerance_deg, hold_s)")
    p.add_argument("--side", choices=("right", "left"), default=d.side)
    p.add_argument("--out", help="output folder (default: next to the recording, <name>-headpath)")
    p.add_argument("--mount", default=d.mount,
                   help="FORWARD,UP phone axes: the axis that points out of the face and the axis toward the top of "
                        "the head. Default +z,+y = flat on the forehead, screen facing out, top of the phone up. "
                        "Screen against the forehead: -z,+y. Screen out, phone sideways with its top to your left: "
                        "+z,-x; top to your right: +z,+x.")
    p.add_argument("--calib", choices=("full", "heading"), default=d.calib,
                   help="full (default): the calibration pose defines forward, up and the phone's tilt on the "
                        "forehead. heading: only the heading; tilt comes from --mount as given.")
    p.add_argument("--nod", choices=("auto", "off"), default=d.nod,
                   help="auto (default): if the first movement after the calibration pose is a nod, use its axis "
                        "as the face's left-right axis (corrects a phone turned sideways on the forehead). off: "
                        "assume the phone faces straight ahead.")
    p.add_argument("--mag", choices=("check", "fuse", "off"), default=d.mag,
                   help="check (default): heading from the gyro, magnetometer compared per hold. fuse: magnetometer "
                        "corrects the heading where its field matches the calibration pose. off: ignore it.")
    p.add_argument("--source", choices=("fusion", "attitude"), default=d.source,
                   help="fusion (default): this tool's filter on the raw sensors. attitude: the phone's own "
                        "Orientation quaternion.")
    p.add_argument("--bias-updates", choices=("holds", "start"), default=d.bias_updates,
                   help="holds (default): the gyro bias is measured again in every still period of 6 s or more, "
                        "which assumes the head does not turn during a hold. start: only the calibration pose is "
                        "used, which assumes the bias stays the same. The report says how far the two differ.")
    p.add_argument("--still-deg-s", type=float, default=d.still_deg_s, help="angular speed threshold for a hold (deg/s)")
    p.add_argument("--min-hold-s", type=float, default=d.min_hold_s, help="shortest hold (s)")
    p.add_argument("--merge-gap-s", type=float, default=d.merge_gap_s)
    p.add_argument("--merge-deg", type=float, default=d.merge_deg)
    p.add_argument("--smooth-s", type=float, default=d.smooth_s)
    p.add_argument("--calib-min-s", type=float, default=d.calib_min_s)
    p.add_argument("--fusion-hz", type=float, default=d.fusion_hz)
    p.add_argument("--replay-hz", type=float, default=d.replay_hz)
    p.add_argument("--t-start", type=float, help="ignore data before this phyphox time (s)")
    p.add_argument("--t-end", type=float, help="ignore data after this phyphox time (s)")
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    s = Settings(side=args.side, mount=args.mount, calib=args.calib, nod=args.nod, mag=args.mag, source=args.source,
                 bias_updates=args.bias_updates, still_deg_s=args.still_deg_s, min_hold_s=args.min_hold_s, merge_gap_s=args.merge_gap_s,
                 merge_deg=args.merge_deg, smooth_s=args.smooth_s, calib_min_s=args.calib_min_s,
                 fusion_hz=args.fusion_hz, replay_hz=args.replay_hz, t_start=args.t_start, t_end=args.t_end)
    try:
        r = analyze(args.recording, targets=args.targets, out_dir=args.out, settings=s)
    except SessionError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(f"{len(r['holds'])} holds (including the calibration pose), session {r['duration_s']:.1f} s")
    for st in r["steps"]:
        if st["hold_index"] is None:
            print(f"  step {st['step']}: no hold found")
        else:
            print(f"  step {st['step']}: error {st['error_deg']:.1f} deg (tolerance {st['tolerance_deg']:g}), "
                  f"held {st['held_s']:.1f} s of {st['hold_s']:g} s, plain timer "
                  f"{'accepts' if st['plain_timer_accepts'] else 'too short'}, head-aware timer "
                  f"{'accepts' if st['head_timer_accepts'] else 'refuses'}")
    if r["published_measure"]:
        print("published measure (rotation from the previous position):")
        for p in r["published_measure"]["steps"]:
            if p["rotation_deg"] is None:
                print(f"  step {p['step']}: n/a")
            else:
                print(f"  step {p['step']}: {p['rotation_deg']:.1f} deg, signed error {p['paper_signed_error_deg']:+.1f} "
                      f"vs paper target {p['paper_target_deg']:g}, {p['guideline_signed_error_deg']:+.1f} vs guideline "
                      f"model {p['guideline_target_deg']:g}")
    print(f"written to {r['output_dir']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
