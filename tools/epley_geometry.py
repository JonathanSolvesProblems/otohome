"""Face-direction targets for the posterior-canal Epley manoeuvre.

Computes, for each held position and each affected ear, the unit vector of the
face direction (where the nose points) in the bed frame, with azimuth and
elevation, and checks the numbers.

Bed frame (left-handed: x right, y up, z forward):
  +x  the person's right while sitting at the start
  +y  up
  +z  toward the foot of the bed (the way the person faces while sitting at the start)
Lying back moves the head toward -z.
Lens Studio is right-handed and its camera looks along -Z, so a direction
(x, y, z) here is (x, y, -z) in a Lens Studio world whose forward is -Z.

Head axes at the start (sitting, looking straight ahead):
  face  F0 = (0, 0, 1)
  crown U0 = (0, 1, 0)
  right R0 = (1, 0, 0)

Angles (from the sources cited in ../clinical-spec.md):
  TURN_DEG = 45   head turn toward the affected ear      (AAO-HNS 2017, Table 10 step 1)
  EXT_DEG  = 20   neck extension below horizontal         (AAO-HNS 2017, KAS 1a and Table 10 step 2)
  STEP3    = 90   head turn toward the unaffected side    (AAO-HNS 2017, Table 10 step 3)
  STEP4    = 90   further turn, body to lateral decubitus (AAO-HNS 2017, Table 10 step 4)

Usage (from this folder or anywhere):
  py -3 epley_geometry.py           print the tables and check epley-targets.json
  py -3 epley_geometry.py --write   regenerate epley-targets.json, then check it
The file is ../epley-targets.json, or ../devpost/epley-targets.json when a devpost folder exists.
"""

import json
import sys
from pathlib import Path

import numpy as np

TURN_DEG = 45.0
EXT_DEG = 20.0
FURTHER_TURN_DEG = 90.0

# The targets file sits beside tools/ here, and in devpost/ once in the repo.
_ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = (_ROOT / "devpost" / "epley-targets.json") if (_ROOT / "devpost").is_dir() else (_ROOT / "epley-targets.json")

F0 = np.array([0.0, 0.0, 1.0])
U0 = np.array([0.0, 1.0, 0.0])
R0 = np.array([1.0, 0.0, 0.0])
WORLD_UP = np.array([0.0, 1.0, 0.0])


def rx(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def az_el(v):
    """Azimuth from +z toward +x (right positive) and elevation above horizontal, degrees."""
    v = v / np.linalg.norm(v)
    az = np.degrees(np.arctan2(v[0], v[2]))
    el = np.degrees(np.arcsin(np.clip(v[1], -1.0, 1.0)))
    return az, el


def angle_between(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    return np.degrees(np.arccos(np.clip(np.dot(a, b), -1.0, 1.0)))


def rotation_angle(r):
    """Angle of the single rotation equivalent to matrix r, degrees."""
    return np.degrees(np.arccos(np.clip((np.trace(r) - 1.0) / 2.0, -1.0, 1.0)))


def preview_roll(rot):
    """Roll about the face axis between the real head pose and a camera that only
    yaws and pitches (its right axis stays horizontal) looking the same way.
    Signed by the right-hand rule about the face direction, degrees."""
    f = rot @ F0
    crown = rot @ U0
    right_cam = np.cross(WORLD_UP, f)
    n = np.linalg.norm(right_cam)
    if n < 1e-9:
        return float("nan")
    right_cam /= n
    up_cam = np.cross(f, right_cam)
    return np.degrees(np.arctan2(np.dot(f, np.cross(up_cam, crown)), np.dot(up_cam, crown)))


def poses(s, ext=EXT_DEG):
    """Rotation of the head from the start pose, per step. s = +1 right ear, -1 left ear.

    Rotations act on column vectors; the right-most factor is applied first.
    """
    lie_back = rx(-(90.0 + ext))  # trunk 90 deg back about +x, plus neck extension in the same plane
    return {
        # 1: sitting, head turned 45 deg toward the affected ear (yaw about the vertical)
        1: ry(s * TURN_DEG),
        # 2: lie back with the head still turned; supine plus 20 deg extension (Dix-Hallpike position)
        2: lie_back @ ry(s * TURN_DEG),
        # 3: head turned 90 deg toward the unaffected side about the neck axis, extension kept
        #    (equals pose 2 followed by ry(-s*90) in head coordinates; mirror of pose 2)
        3: lie_back @ ry(s * TURN_DEG - s * FURTHER_TURN_DEG),
        # 4: body rolled 90 deg about the bed's long axis onto the unaffected side,
        #    head kept turned 45 deg toward that side on the trunk, neck neutral
        #    (face 45 deg below horizontal: "nearly facedown")
        4: rz(s * 90.0) @ rx(-90.0) @ ry(-s * TURN_DEG),
        # 5: sitting up, head upright and facing forward
        5: np.eye(3),
    }


def step4_alternatives(s, ext=EXT_DEG):
    lie_back = rx(-(90.0 + ext))
    return {
        "body roll about bed axis, 20 deg extension kept": rz(s * 90.0) @ lie_back @ ry(-s * TURN_DEG),
        "head turned a further 90 deg about neck axis": lie_back @ ry(-s * (FURTHER_TURN_DEG + TURN_DEG)),
    }


STEP_META = {
    "right": {
        1: ("Sit, head turned 45 deg right", 15.0, 5,
            ["AAO-HNS 2017 Table 10 step 1", "Radtke 2004 patient sheet (reprint)",
             "Callejas Pastor 2023 (guided error 8.2 deg)", "hold: Lens settle time, no published hold"]),
        2: ("Lie back, right ear down, neck extended 20 deg", 20.0, 30,
            ["AAO-HNS 2017 KAS 1a and Table 10 step 2 (20 deg, 20-30 s)", "Radtke 2004 patient sheet, reprint (30 s)",
             "Callejas Pastor 2023 (target range 26.1 deg)"]),
        3: ("Head turned 90 deg to the left", 20.0, 30,
            ["AAO-HNS 2017 Table 10 step 3 (about 20 s)", "Radtke 2004 patient sheet, reprint (30 s)",
             "Callejas Pastor 2023 (target range 31.0 deg)"]),
        4: ("Roll onto left side, nose 45 deg down", 20.0, 30,
            ["AAO-HNS 2017 Table 10 step 4 (20-30 s)", "Radtke 2004 patient sheet, reprint (30 s)",
             "Callejas Pastor 2023 (target range 18.9 deg)"]),
        5: ("Sit up", 30.0, 30,
            ["AAO-HNS 2017 Table 10 step 5", "AAO-HNS 2017 KAS 1a (let nystagmus on sitting up resolve)",
             "hold: Lens choice, no published hold"]),
    },
}
# Left ear: same steps mirrored across the x axis.
STEP_META["left"] = {
    k: (name.replace("right", "@").replace("left", "right").replace("@", "left"), tol, hold, list(srcs))
    for k, (name, tol, hold, srcs) in STEP_META["right"].items()
}

FRAME = ("Bed frame: +x is the person's right while sitting at the start, +y is up, and +z points "
         "toward the foot of the bed (the way the person faces while sitting at the start), so lying "
         "back moves the head toward -z. This axis set is left-handed: a direction (x, y, z) here is "
         "(x, y, -z) in a Lens Studio world whose forward is -Z.")
ANGLES = ("azimuth_deg is the rotation of the face direction in the horizontal plane from +z toward +x "
          "(right positive, -180 to 180); elevation_deg is the angle of the face direction above the "
          "horizontal (negative below).")


# Hold rule defaults (design choices, not published figures; see ../control-set.md).
HOLD_RULE = {
    "hysteresis_deg": 3.0,     # once on target, off only when the error exceeds tolerance + this
    "still_deg_s": 10.0,       # still = the face direction's path speed is below this ...
    "still_window_s": 0.5,     # ... averaged over this trailing window
}
CHECKS = ("Per step, check says what is compared with tolerance_deg: direction = the angle between "
          "the face direction and face_dir; elevation = the absolute difference between the face "
          "direction's elevation and elevation_deg (azimuth ignored). crown_dir is where the top of the "
          "head points in the guideline pose. The hold rule does not use it: it is there so the glasses "
          "can tell lying from sitting (clinical-spec.md 4.5), which the preview cannot.")
ELEVATION_ONLY_STEPS = (5,)


def clean(x, nd):
    v = round(float(x), nd)
    return 0.0 if v == 0 else v


def build_targets():
    out = {"frame": FRAME, "angles": ANGLES, "checks": CHECKS, "hold_rule": dict(HOLD_RULE)}
    for ear, s in (("right", 1), ("left", -1)):
        rows = []
        for step, rot in poses(s).items():
            f = rot @ F0
            az, el = az_el(f)
            name, tol, hold, srcs = STEP_META[ear][step]
            rows.append({
                "step": step,
                "name": name,
                "face_dir": [clean(c, 4) for c in f],
                "crown_dir": [clean(c, 4) for c in rot @ U0],
                "azimuth_deg": clean(az, 1),
                "elevation_deg": clean(el, 1),
                "tolerance_deg": tol,
                "check": "elevation" if step in ELEVATION_ONLY_STEPS else "direction",
                "hold_s": hold,
                "sources": srcs,
            })
        out[ear] = rows
    return out


def check(targets):
    problems = []
    # 1. unit vectors and az/el consistent with face_dir
    for ear in ("right", "left"):
        for row in targets[ear]:
            f = np.array(row["face_dir"])
            if abs(np.linalg.norm(f) - 1.0) > 1e-3:
                problems.append(f"{ear} step {row['step']}: |face_dir| = {np.linalg.norm(f):.5f}")
            az, el = az_el(f)
            if abs(az - row["azimuth_deg"]) > 0.15 or abs(el - row["elevation_deg"]) > 0.15:
                problems.append(f"{ear} step {row['step']}: az/el do not match face_dir")
            crown = np.array(row.get("crown_dir", [0, 0, 0]), float)
            if abs(np.linalg.norm(crown) - 1.0) > 1e-3 or abs(float(np.dot(crown, f))) > 2e-3:
                problems.append(f"{ear} step {row['step']}: crown_dir is not a unit vector at right angles to face_dir")
    # 2. left is the mirror of right
    for r, l in zip(targets["right"], targets["left"]):
        fr, fl = np.array(r["face_dir"]), np.array(l["face_dir"])
        if not np.allclose(fl, fr * np.array([-1, 1, 1]), atol=1e-4):
            problems.append(f"step {r['step']}: left face_dir is not the mirror of right")
        if abs(l["azimuth_deg"] + r["azimuth_deg"]) > 0.05 or abs(l["elevation_deg"] - r["elevation_deg"]) > 0.05:
            problems.append(f"step {r['step']}: left az/el is not the mirror of right")
    # 3. clinical anchors
    p = poses(1)
    crown2 = p[2] @ U0
    _, crown_el2 = az_el(crown2)
    if abs(crown_el2 + EXT_DEG) > 1e-6:
        problems.append("step 2: head long axis is not 20 deg below horizontal")
    if abs(angle_between(p[2] @ F0 * np.array([-1, 1, 1]), p[3] @ F0)) > 1e-6:
        problems.append("step 3 is not the mirror (opposite-side Dix-Hallpike) of step 2")
    if abs(angle_between(p[4] @ F0, np.array([0, -1, 0])) - 45.0) > 1e-6:
        problems.append("step 4: face is not 45 deg from straight down")
    return problems


def report(targets):
    print("Face-direction targets (bed frame)")
    for ear, s in (("right", 1), ("left", -1)):
        print(f"\n{ear.upper()} ear")
        print(f"{'step':>4}  {'face_dir':>28}  {'az':>7}  {'el':>6}  {'tol':>4}  {'hold':>4}  "
              f"{'crown az/el':>14}  {'preview roll':>12}  name")
        for row, rot in zip(targets[ear], poses(s).values()):
            caz, cel = az_el(rot @ U0)
            fd = "(" + ", ".join(f"{c:7.4f}" for c in row["face_dir"]) + ")"
            print(f"{row['step']:>4}  {fd:>28}  {row['azimuth_deg']:7.1f}  {row['elevation_deg']:6.1f}  "
                  f"{row['tolerance_deg']:4.0f}  {row['hold_s']:4d}  {caz:6.1f}/{cel:6.1f}  "
                  f"{preview_roll(rot):12.1f}  {row['name']}")

    els = [row["elevation_deg"] for ear in ("right", "left") for row in targets[ear]]
    azs = [row["azimuth_deg"] for ear in ("right", "left") for row in targets[ear]]
    print(f"\nElevation range needed: {min(els):.1f} to {max(els):.1f} deg (span {max(els) - min(els):.1f})")
    print(f"Azimuth range needed:   {min(azs):.1f} to {max(azs):.1f} deg")

    p = poses(1)
    print("\nRotation between consecutive positions, right ear (compare Callejas Pastor 2023 targets 45/120/90/90):")
    prev = np.eye(3)
    for step in (1, 2, 3, 4, 5):
        print(f"  start/previous -> step {step}: {rotation_angle(p[step] @ prev.T):6.1f} deg")
        prev = p[step]

    print("\nSensitivity of steps 2 and 3 to neck extension (right ear):")
    base2, base3 = p[2] @ F0, p[3] @ F0
    for ext in (0.0, 20.0, 25.0, 30.0):
        q = poses(1, ext)
        f2, f3 = q[2] @ F0, q[3] @ F0
        a2, e2 = az_el(f2)
        print(f"  extension {ext:4.0f} deg: step 2 az {a2:6.1f} el {e2:5.1f} | "
              f"moves step 2 by {angle_between(f2, base2):4.1f} deg, step 3 by {angle_between(f3, base3):4.1f} deg")

    print("\nAlternative readings of step 4 (right ear), distance from the chosen target:")
    f4 = p[4] @ F0
    for label, rot in step4_alternatives(1).items():
        f = rot @ F0
        a, e = az_el(f)
        print(f"  {label}: az {a:6.1f} el {e:5.1f}, {angle_between(f, f4):4.1f} deg from target, "
              f"rotation from step 3 {rotation_angle(rot @ p[3].T):5.1f} deg")

    print("\nAlternative reading of steps 2 and 3: extension about the head's own ear axis after the turn")
    alt2 = rx(-90.0) @ ry(TURN_DEG) @ rx(-EXT_DEG)
    f = alt2 @ F0
    a, e = az_el(f)
    print(f"  step 2: az {a:6.1f} el {e:5.1f}, {angle_between(f, base2):4.1f} deg from target")

    print("\nSitting look-alikes (face direction reached without lying down):")
    for step in (2, 3, 4):
        f = p[step] @ F0
        a, e = az_el(f)
        look = ry(a) @ rx(-e)  # yaw then pitch, no roll: what a sitting person or the preview camera does
        caz, cel = az_el(look @ U0)
        _, tcel = az_el(p[step] @ U0)
        print(f"  step {step}: same face direction while sitting has crown elevation {cel:5.1f} deg; "
              f"lying target crown elevation {tcel:5.1f} deg")


def main():
    targets = build_targets()
    if "--write" in sys.argv:
        JSON_PATH.write_text(json.dumps(targets, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
        print(f"Wrote {JSON_PATH}")
    report(targets)

    problems = check(targets)
    if JSON_PATH.exists():
        on_disk = json.loads(JSON_PATH.read_text(encoding="utf-8"))
        problems += [f"on-disk JSON: {p}" for p in check(on_disk)]
        for ear in ("right", "left"):
            for a, b in zip(targets[ear], on_disk.get(ear, [])):
                for key in ("face_dir", "crown_dir", "azimuth_deg", "elevation_deg", "tolerance_deg", "check", "hold_s"):
                    if a[key] != b.get(key):
                        problems.append(f"on-disk JSON {ear} step {a['step']} {key}: {b.get(key)} != computed {a[key]}")
            if len(targets[ear]) != len(on_disk.get(ear, [])):
                problems.append(f"on-disk JSON {ear}: wrong number of steps")
        if on_disk.get("hold_rule") != targets["hold_rule"]:
            problems.append(f"on-disk JSON hold_rule: {on_disk.get('hold_rule')} != {targets['hold_rule']}")
    else:
        problems.append(f"{JSON_PATH} not found (run with --write)")

    print("\nChecks:", "all passed" if not problems else "")
    for p in problems:
        print("  FAIL", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
