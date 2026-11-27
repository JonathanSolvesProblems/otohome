"""Write the reference results the Lens's own hold rule is tested against.

  py -3 tools/holdrule/export_golden.py           write tools/holdrule/golden.json
  py -3 tools/holdrule/export_golden.py --check  exit 1 if golden.json is out of date

For every planted path in devpost/control-set.json, in both modes, at 30 frames per second, this
records the reference rule's per-step log: when each step started and completed, the seconds the
count ran, the seconds still but off target, the seconds moving, and each drift. The Lens's
TypeScript port reads the same keyframes, runs the same frames, and must give the same logs
(times within one frame, angles within 0.1 degree).

It also records, for a handful of directions, the values the port's vector helpers must return,
so a mistake in the interpolation shows up as a wrong number before it shows up as a wrong hold.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import control_paths as cp  # noqa: E402
from hold_rule import KeyframePath, angle_deg, az_el, dir_from_az_el, load_targets, run, slerp  # noqa: E402

FPS = 30.0
OUT = Path(__file__).resolve().parent / "golden.json"


def build():
    data = json.loads(cp.control_set_file().read_text(encoding="utf-8"))
    scenarios = []
    for sc in data["scenarios"]:
        if sc["kind"] != "path":
            continue
        steps, params = load_targets(sc["side"])
        path = KeyframePath(sc["keyframes"])
        entry = {"id": sc["id"], "side": sc["side"], "start_step": sc.get("start_step"), "modes": {}}
        for mode in ("head_aware", "timer_only"):
            logs, trace = run(path, steps, params, head_aware=(mode == "head_aware"), fps=FPS,
                              start_step=sc.get("start_step"))
            entry["modes"][mode] = {"frames": len(trace), "logs": [log.as_dict() for log in logs]}
        scenarios.append(entry)

    a, b = dir_from_az_el(45.0, 0.0), dir_from_az_el(-90.0, -45.0)
    vectors = {
        "dir_from_az_el": [{"az": az, "el": el, "dir": [round(c, 6) for c in dir_from_az_el(az, el)]}
                           for az, el in ((0, 0), (45, 0), (108.9, 41.6), (-90, -45), (180, 10))],
        "angle_deg": [{"a": [round(c, 6) for c in a], "b": [round(c, 6) for c in b], "deg": round(angle_deg(a, b), 6)}],
        "az_el": [{"dir": [0.7071, 0.6645, -0.2418], "az_el": [round(v, 4) for v in az_el((0.7071, 0.6645, -0.2418))]}],
        "slerp": [{"a": [round(c, 6) for c in a], "b": [round(c, 6) for c in b], "s": s,
                   "dir": [round(c, 6) for c in slerp(a, b, s)]} for s in (0.25, 0.5, 0.9)],
    }
    return {
        "about": ("Reference results for the Lens's hold rule, from tools/holdrule/hold_rule.py. Frames run at "
                  f"t = k / {FPS:g} s from 0 to the path's last keyframe. Compare per-step logs: times within one "
                  "frame, seconds within one frame, angles within 0.1 degree, drift counts exactly."),
        "fps": FPS,
        "hold_rule": data["hold_rule"],
        "vectors": vectors,
        "scenarios": scenarios,
    }


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    built = build()
    text = json.dumps(built, indent=1) + "\n"
    if "--check" in argv:
        same = OUT.exists() and json.loads(OUT.read_text(encoding="utf-8")) == built
        print("golden.json is up to date" if same else "golden.json is out of date: run export_golden.py")
        return 0 if same else 1
    OUT.write_text(text, encoding="utf-8", newline="\n")
    n = sum(len(s["modes"]["head_aware"]["logs"]) for s in built["scenarios"])
    print(f"wrote {OUT.name}: {len(built['scenarios'])} scenarios, {n} head-aware step logs, {len(text) // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
