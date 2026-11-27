#!/usr/bin/env python3
"""Simulated phyphox recording of an Epley session, phone worn on the forehead.

Writes a zip laid out like a phyphox CSV export of a "simple experiment" with
Accelerometer, Gyroscope, Magnetometer and Attitude ticked: one CSV per set
(Accelerometer.csv, Gyroscope.csv, Magnetometer.csv, Orientation.csv) plus
meta/device.csv and meta/time.csv, quoted headers, numbers in the Java
"0.000000000E0" format that phyphox uses, each sensor on its own clock.

The person sits looking at the foot of the bed (calibration pose), then goes
through the steps of the targets file for one side, holding each position,
then sits looking at the start mark again (folded into the last step when that
step already faces forward), then takes the band off. A step's head pose comes
from its face_dir and, if present, an extra crown_dir field (direction of the
top of the head); the analyzer ignores crown_dir.

Simulated effects:
  - phone tilted on the forehead (forehead slope), slightly turned and rolled
  - a nod ("yes") after the calibration pose, then still again, as the
    protocol asks (--no-nod leaves it out)
  - small head sway during holds (breathing)
  - head translation between sitting and lying (linear acceleration)
  - gyro bias, slow bias drift, scale error and noise; accelerometer bias
    and noise; magnetometer noise and offset
  - a magnetic disturbance near the mattress (bed frame, springs) that grows
    as the head goes down; the phone's own attitude follows it in heading
  - optional deliberate errors per step: a tilt of the head (--error STEP:DEG)
    or a short or long rotation from the previous pose (--partial STEP:DEG)

A truth file (<zip>.truth.json) lists what was planted.

Example:
  py -3 make_synthetic.py --targets tests/test_targets.json --side right \
      --error 4:30 --out ../../session/synthetic-right.zip
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import zipfile
from dataclasses import asdict, dataclass, field
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analyze_session import (  # noqa: E402
    DEG, angle_deg, qalign, qconj, qexp, qfrom_matrix, qmul, qnorm, qrot, slerp, unit,
)

CSV_FORMATS = {
    "comma": (",", "."),
    "tab": ("\t", "."),
    "semicolon": (";", "."),
    "tab-comma": ("\t", ","),
    "semicolon-comma": (";", ","),
}
G = 9.81


@dataclass
class SimConfig:
    side: str = "right"
    seed: int = 1
    errors: dict = field(default_factory=dict)        # step number -> degrees, positive turns the face toward bed up
    partial: dict = field(default_factory=dict)       # step number -> degrees actually rotated from the previous pose
    magnetometer: bool = True
    attitude: bool = True
    disturbance: bool = True
    calib_s: float = 8.0
    nod: bool = True                                   # nod "yes" after the calibration pose, then still again
    nod_amp_deg: float = 15.0
    nod_cycles: int = 3
    nod_cycle_s: float = 2.0
    nod_axis_error_deg: float = 1.5                    # the nod axis is not exactly the face's left-right axis
    post_nod_s: float = 4.0
    hold_margin_s: float = 4.0                         # each hold lasts hold_s plus this
    min_hold_s: float = 6.0
    end_s: float = 8.0
    tail_s: float = 3.0
    bed_heading_deg: float = 37.0                      # bed forward direction, degrees east of magnetic north
    mount_pitch_deg: float = 15.0                      # forehead slope: phone forward axis tilted up
    mount_yaw_deg: float = 4.0
    mount_roll_deg: float = 3.0
    truth_hz: float = 400.0
    rate_acc_hz: float = 100.3
    rate_gyr_hz: float = 99.7
    rate_mag_hz: float = 50.0
    rate_att_hz: float = 100.0
    gyro_bias_deg_s: tuple = (0.35, -0.28, 0.21)
    gyro_drift_deg_s2: tuple = (0.0012, -0.0009, 0.0010)  # bias change per second
    gyro_scale: tuple = (0.004, -0.003, 0.005)
    gyro_noise_deg_s: float = 0.07
    acc_bias: tuple = (0.03, -0.02, 0.04)
    acc_noise: float = 0.02
    earth_field_ut: float = 52.0
    earth_dip_deg: float = 67.0
    mag_offset_ut: tuple = (0.8, -0.5, 0.3)
    mag_noise_ut: float = 0.4
    disturbance_ut: tuple = (7.0, -5.0, 9.0)            # world-frame field added when the head is down
    att_noise_deg: float = 0.15


def _smoothstep(s):
    return s * s * (3.0 - 2.0 * s)


def _bed_matrix(cfg):
    """Columns: bed +x (right), +y (up), +z (foot) in the world frame (x east, y north, z up)."""
    th = cfg.bed_heading_deg * DEG
    f = np.array([math.sin(th), math.cos(th), 0.0])
    u = np.array([0.0, 0.0, 1.0])
    r = np.cross(f, u)
    return np.column_stack([r, u, f])


def _head_quat(f_w, hint_w):
    """Head orientation (face right, up, back axes in world) from a forward direction and an up hint."""
    f = unit(f_w)
    u = unit(hint_w - np.dot(hint_w, f) * f)
    r = np.cross(f, u)
    return qfrom_matrix(np.column_stack([r, u, -f]))


def _sample_times(rate, t_lo, t_hi, rng):
    t = t_lo + rng.uniform(0.0, 0.01) + np.arange(0.0, t_hi - t_lo - 0.02, 1.0 / rate)
    t = t + rng.normal(0.0, 0.0005, len(t))
    t = np.sort(np.clip(t, t_lo, t_hi))
    keep = np.concatenate([[True], np.diff(t) > 1e-6])
    return t[keep]


def _interp(t_out, t_in, v):
    return np.column_stack([np.interp(t_out, t_in, v[:, k]) for k in range(v.shape[1])])


def simulate(targets_path, cfg: SimConfig):
    rng = np.random.default_rng(cfg.seed)
    data = json.loads(Path(targets_path).read_text(encoding="utf-8"))
    steps = data[cfg.side]
    M = _bed_matrix(cfg)
    up_w = np.array([0.0, 0.0, 1.0])
    head_end_w = M @ np.array([0.0, 0.0, -1.0])        # toward the head of the bed

    # key poses: name, head quaternion, head position (bed frame, m), lying, hold length.
    # A step's head orientation comes from its face_dir and, when the targets give one, its crown_dir
    # (top of the head). Without crown_dir, the crown points up when sitting and toward the head of
    # the bed when lying.
    keys = []
    f0 = M @ np.array([0.0, 0.0, 1.0])
    keys.append({"name": "calibration", "q": _head_quat(f0, up_w), "pos": np.array([0.0, 0.80, 0.0]),
                 "lying": False, "hold": cfg.calib_s})
    truth_steps = []
    for i, st in enumerate(steps):
        num = st.get("step", i + 1)
        target = unit(np.array(st["face_dir"], float))
        f_w = M @ target
        if st.get("crown_dir") is not None:
            crown = unit(np.array(st["crown_dir"], float))
            lying = bool(crown[1] < 0.5)
            hint = M @ crown
        else:
            lying = bool(abs(target[1]) >= 0.5)
            hint = head_end_w if lying else up_w
        q_key = _head_quat(f_w, hint)
        err = float(cfg.errors.get(num, 0.0))
        if err:
            ref = up_w if abs(np.dot(f_w, up_w)) < 0.98 else head_end_w
            axis = unit(np.cross(f_w, ref))
            q_key = qnorm(qmul(qexp(axis * err * DEG), q_key))
        partial = cfg.partial.get(num)
        if partial is not None:
            prev_q = keys[-1]["q"]
            full = 2.0 * math.degrees(math.acos(min(1.0, abs(float(np.dot(prev_q, q_key))))))
            q_key = slerp(prev_q, q_key, partial / full)[0]
        prev_q = keys[-1]["q"]
        rot = 2.0 * math.degrees(math.acos(min(1.0, abs(float(np.dot(prev_q, q_key))))))
        planted = M.T @ qrot(q_key, [0.0, 0.0, -1.0])
        hold = max(float(st.get("hold_s", 0.0)) + cfg.hold_margin_s, cfg.min_hold_s)
        pos = np.array([0.0, 0.30, -0.80]) if lying else np.array([0.0, 0.80, 0.0])
        keys.append({"name": st.get("name", f"step {num}"), "q": q_key, "pos": pos, "lying": lying, "hold": hold})
        truth_steps.append({"step": num, "name": st.get("name", ""), "target_face_dir": target.round(5).tolist(),
                            "planted_face_dir": planted.round(5).tolist(),
                            "planted_face_error_deg": round(float(angle_deg(planted, target)), 2),
                            "planted_rotation_from_previous_deg": round(rot, 2),
                            "hold_s_required": float(st.get("hold_s", 0.0)), "lying": lying})
    # end pose: sit looking at the start mark; folded into the last hold when the last step already does that
    last_face = qrot(keys[-1]["q"], [0.0, 0.0, -1.0])
    if keys[-1]["lying"] or float(angle_deg(last_face, f0)) > 10.0:
        keys.append({"name": "end pose", "q": _head_quat(f0, up_w), "pos": np.array([0.0, 0.80, 0.0]),
                     "lying": False, "hold": cfg.end_s})
    else:
        keys[-1]["hold"] += cfg.end_s

    # timeline: hold, transition, hold, ...
    segs = []
    t = 0.0
    for k, key in enumerate(keys):
        if k > 0:
            dq = abs(float(np.dot(keys[k - 1]["q"], key["q"])))
            turn = 2.0 * math.degrees(math.acos(min(1.0, dq)))
            dur = 1.0 + turn / 60.0
            segs.append(("move", t, t + dur, k))
            t += dur
        segs.append(("hold", t, t + key["hold"], k))
        key["hold_window"] = (t, t + key["hold"])
        t += key["hold"]
        if k == 0 and cfg.nod:
            dur = cfg.nod_cycles * cfg.nod_cycle_s
            segs.append(("nod", t, t + dur, 0))
            t += dur
            segs.append(("hold", t, t + cfg.post_nod_s, 0))
            t += cfg.post_nod_s
    t_tail0 = t
    total = t + cfg.tail_s

    dt = 1.0 / cfg.truth_hz
    tt = np.arange(0.0, total, dt)
    n = len(tt)
    qh = np.zeros((n, 4))
    pos = np.zeros((n, 3))
    for kind, a, b, k in segs:
        idx = (tt >= a) & (tt < b)
        if kind == "hold":
            qh[idx] = keys[k]["q"]
            pos[idx] = keys[k]["pos"]
        elif kind == "nod":
            # chin down and back up, about the head's left-right axis (head frame x), slightly misaligned
            e = cfg.nod_axis_error_deg * DEG
            axis = np.array([math.cos(e), 0.0, -math.sin(e)])
            ang = -cfg.nod_amp_deg * DEG * 0.5 * (1.0 - np.cos(2 * math.pi * (tt[idx] - a) / cfg.nod_cycle_s))
            qh[idx] = qmul(keys[k]["q"], qexp(axis[None, :] * ang[:, None]))
            pos[idx] = keys[k]["pos"]
        else:
            e = _smoothstep((tt[idx] - a) / (b - a))
            qh[idx] = slerp(keys[k - 1]["q"], keys[k]["q"], e)
            pos[idx] = keys[k - 1]["pos"] + e[:, None] * (keys[k]["pos"] - keys[k - 1]["pos"])

    # breathing sway in the head frame
    sway = np.column_stack([
        0.4 * DEG * np.sin(2 * math.pi * 0.25 * tt),
        0.3 * DEG * np.sin(2 * math.pi * 0.11 * tt + 1.0),
        0.2 * DEG * np.sin(2 * math.pi * 0.17 * tt + 2.0),
    ])
    qh = qmul(qh, qexp(sway))

    # taking the band off at the end: fast, irregular rotation and movement
    tail = tt >= t_tail0
    if tail.any():
        it = np.where(tail)[0]
        q = qh[it[0] - 1].copy()
        amp = rng.uniform(0.8, 1.6, 3)
        freq = rng.uniform(0.4, 1.2, 3)
        ph = rng.uniform(0, 2 * math.pi, 3)
        for j in it:
            tau = tt[j] - t_tail0
            w = amp * np.sin(2 * math.pi * freq * tau + ph) + 0.5 * amp
            q = qnorm(qmul(q, qexp(w * dt)))
            qh[j] = q
        tau = tt[it] - t_tail0
        pos[it] = pos[it[0] - 1] + 0.08 * np.column_stack([np.sin(2.1 * tau), np.sin(3.3 * tau + 1), np.sin(1.7 * tau + 2)])

    # phone on the forehead: default mount, phone z = face forward, phone y = head up
    q_mount_axes = qfrom_matrix(np.column_stack([[-1.0, 0, 0], [0, 1.0, 0], [0, 0, -1.0]]))
    q_offset = qmul(qmul(qexp([cfg.mount_pitch_deg * DEG, 0, 0]), qexp([0, cfg.mount_yaw_deg * DEG, 0])),
                    qexp([0, 0, cfg.mount_roll_deg * DEG]))
    qp = qalign(qmul(qmul(qh, q_offset), q_mount_axes))

    # motion signals
    pos_w = pos @ M.T
    acc_w = np.gradient(np.gradient(pos_w, dt, axis=0), dt, axis=0)
    f_phone = qrot(qconj(qp), acc_w + np.array([0.0, 0.0, G]))

    rel = qmul(qconj(qp[:-1]), qp[1:])
    vn = np.linalg.norm(rel[:, 1:], axis=1)
    ang = 2.0 * np.arctan2(vn, rel[:, 0])
    omega = np.where(vn[:, None] > 1e-15, rel[:, 1:] / np.where(vn > 1e-15, vn, 1.0)[:, None], 0.0) * (ang / dt)[:, None]
    t_mid = tt[:-1] + dt / 2

    dip = cfg.earth_dip_deg * DEG
    b_earth = cfg.earth_field_ut * np.array([0.0, math.cos(dip), -math.sin(dip)])
    if cfg.disturbance:
        factor = np.clip((0.55 - pos[:, 1]) / 0.25, 0.0, 1.0)
    else:
        factor = np.zeros(n)
    b_world = b_earth[None, :] + factor[:, None] * np.array(cfg.disturbance_ut)[None, :]
    b_phone = qrot(qconj(qp), b_world)

    # the phone's own attitude takes its heading from the (disturbed) field
    psi = np.arctan2(b_earth[0] * b_world[:, 1] - b_earth[1] * b_world[:, 0],
                     b_earth[0] * b_world[:, 0] + b_earth[1] * b_world[:, 1])
    alpha = dt / 2.0
    psi_lp = np.empty(n)
    acc_state = 0.0
    for j in range(n):
        acc_state += alpha * (psi[j] - acc_state)
        psi_lp[j] = acc_state
    q_att = qalign(qmul(qexp(np.column_stack([np.zeros(n), np.zeros(n), -psi_lp])), qp))

    # sensor samples
    t_lo, t_hi = t_mid[0], t_mid[-1]
    sensors = {}
    ts = _sample_times(cfg.rate_gyr_hz, t_lo, t_hi, rng)
    gyr = _interp(ts, t_mid, omega) * (1.0 + np.array(cfg.gyro_scale))[None, :]
    gyr += (np.array(cfg.gyro_bias_deg_s)[None, :] + ts[:, None] * np.array(cfg.gyro_drift_deg_s2)[None, :]) * DEG
    gyr += rng.normal(0.0, cfg.gyro_noise_deg_s * DEG, gyr.shape)
    sensors["Gyroscope"] = (ts, gyr)

    ts = _sample_times(cfg.rate_acc_hz, t_lo, t_hi, rng)
    acc = _interp(ts, tt, f_phone) + np.array(cfg.acc_bias)[None, :] + rng.normal(0.0, cfg.acc_noise, (len(ts), 3))
    sensors["Accelerometer"] = (ts, acc)

    if cfg.magnetometer:
        ts = _sample_times(cfg.rate_mag_hz, t_lo, t_hi, rng)
        mag = _interp(ts, tt, b_phone) + np.array(cfg.mag_offset_ut)[None, :]
        mag += rng.normal(0.0, cfg.mag_noise_ut, mag.shape)
        sensors["Magnetometer"] = (ts, mag)

    if cfg.attitude:
        ts = _sample_times(cfg.rate_att_hz, t_lo, t_hi, rng)
        qa = qnorm(_interp(ts, tt, q_att))
        qa = qnorm(qmul(qa, qexp(rng.normal(0.0, cfg.att_noise_deg * DEG, (len(ts), 3)))))
        qa *= np.where(qa[:, :1] < 0, -1.0, 1.0)
        w, x, y, z = qa.T
        direct = 2 * np.degrees(np.arccos(np.clip(w, -1, 1)))
        yaw = np.degrees(np.arctan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)))
        pitch = np.degrees(np.arcsin(np.clip(2 * (w * y - x * z), -1, 1)))
        roll = np.degrees(np.arctan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)))
        sensors["Orientation"] = (ts, np.column_stack([w, x, y, z, direct, yaw, pitch, roll]))

    for ts_k, key in zip(truth_steps, keys[1:1 + len(truth_steps)]):
        ts_k["hold_window_s"] = [round(key["hold_window"][0], 3), round(key["hold_window"][1], 3)]
    truth = {
        "side": cfg.side,
        "targets": str(targets_path),
        "config": {k: (list(v) if isinstance(v, tuple) else v) for k, v in asdict(cfg).items()},
        "calibration_window_s": [0.0, round(keys[0]["hold_window"][1], 3)],
        "separate_end_pose": len(keys) > len(truth_steps) + 1,
        "expected_holds": len(keys) + (1 if cfg.nod else 0),
        "steps": truth_steps,
        "duration_s": round(total, 3),
    }
    return sensors, truth


HEADERS = {
    "Accelerometer": ["Time (s)", "Acceleration x (m/s^2)", "Acceleration y (m/s^2)", "Acceleration z (m/s^2)"],
    "Gyroscope": ["Time (s)", "Gyroscope x (rad/s)", "Gyroscope y (rad/s)", "Gyroscope z (rad/s)"],
    "Magnetometer": ["Time (s)", "Magnetic field x (µT)", "Magnetic field y (µT)", "Magnetic field z (µT)"],
    "Orientation": ["Time (s)", "w", "x", "y", "z", "Direct (°)", "Yaw (°)", "Pitch (°)", "Roll (°)"],
}


def _jfmt(v):
    """Format like Java DecimalFormat("0.000000000E0"), which phyphox uses."""
    if not math.isfinite(v):
        return "NaN"
    mant, exp = f"{v:.9E}".split("E")
    return f"{mant}E{int(exp)}"


def write_phyphox_zip(sensors, path, csv_format="comma"):
    sep, dec = CSV_FORMATS[csv_format]
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    order = ["Accelerometer", "Gyroscope", "Magnetometer", "Orientation"]
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in order:
            if name not in sensors:
                continue
            t, v = sensors[name]
            lines = [sep.join(f'"{h}"' for h in HEADERS[name])]
            for i in range(len(t)):
                row = [_jfmt(float(t[i]))] + [_jfmt(float(c)) for c in v[i]]
                line = sep.join(row)
                if dec != ".":
                    line = line.replace(".", dec)
                lines.append(line)
            zf.writestr(f"{name}.csv", "\n".join(lines) + "\n")
        dev = [f'"property"{sep}"value"', f'"version"{sep}"synthetic"', f'"deviceModel"{sep}"make_synthetic.py"']
        zf.writestr("meta/device.csv", "\n".join(dev) + "\n")
        tm = [f'"event"{sep}"experiment time"{sep}"system time"{sep}"system time text"',
              f'"START"{sep}{_jfmt(0.0)}{sep}1795000000{dec}000{sep}"2026-11-24 09:00:00.000 UTC+00:00"']
        zf.writestr("meta/time.csv", "\n".join(tm) + "\n")
    return path


def _parse_step_deg(text):
    step, deg = text.split(":")
    return int(step), float(deg)


def main(argv=None):
    p = argparse.ArgumentParser(description="Write a simulated phyphox export of an Epley session.")
    p.add_argument("--targets", required=True, help="targets JSON with right and left step lists")
    p.add_argument("--side", choices=("right", "left"), default="right")
    p.add_argument("--out", required=True, help="zip file to write")
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--error", action="append", default=[], type=_parse_step_deg, metavar="STEP:DEG",
                   help="deliberate error: head at STEP tilted DEG degrees so the face moves toward bed up "
                        "(negative: away). Repeatable.")
    p.add_argument("--partial", action="append", default=[], type=_parse_step_deg, metavar="STEP:DEG",
                   help="deliberate under- or over-rotation: STEP is reached by rotating only DEG degrees from the "
                        "previous pose, along the same path (for example 4:60 for a short roll). Repeatable.")
    p.add_argument("--no-mag", action="store_true", help="leave the magnetometer out")
    p.add_argument("--no-attitude", action="store_true", help="leave the Orientation set out")
    p.add_argument("--no-disturbance", action="store_true", help="no magnetic disturbance near the mattress")
    p.add_argument("--no-nod", action="store_true", help="no nod after the calibration pose")
    p.add_argument("--csv-format", choices=sorted(CSV_FORMATS), default="comma")
    args = p.parse_args(argv)
    cfg = SimConfig(side=args.side, seed=args.seed, errors=dict(args.error), partial=dict(args.partial),
                    magnetometer=not args.no_mag,
                    attitude=not args.no_attitude, disturbance=not args.no_disturbance, nod=not args.no_nod)
    sensors, truth = simulate(args.targets, cfg)
    out = write_phyphox_zip(sensors, args.out, args.csv_format)
    truth_path = out.with_suffix(".truth.json")
    truth_path.write_text(json.dumps(truth, indent=2), encoding="utf-8")
    print(f"wrote {out} ({truth['duration_s']:.1f} s, {truth['expected_holds']} holds) and {truth_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
