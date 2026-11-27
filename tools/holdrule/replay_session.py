"""Runs a recorded session through the hold rule, one step at a time (control-set scenario C10).

  py -3 replay_session.py FOLDER

FOLDER is the analyzer's output folder for one recording (it holds headpath.json and
summary.json, written by tools/headpath/analyze_session.py). This writes, into the same folder:

  replay.json   one scenario per step, in the format of control-set.json: the keyframes the Lens
                replays (my recorded head path for that step, 10 per second) and the decision
                expected from it, with head tracking and with a plain timer
  replay.md     the same as a table, to paste into results/youtube-session.md

Why one step at a time: I paced the recording myself. Replayed as one piece, the Lens would still
be waiting at a step I had already left. So for each step the Lens starts at that step and replays
my path from the end of my previous hold to the end of my hold for this step.

These decisions are written before the replay runs in the Lens, and the Lens run is compared with them.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from hold_rule import KeyframePath, az_el, load_targets, run, unit  # noqa: E402

KEY_HZ = 10.0          # keyframes per second handed to the Lens
WINDOW_S = 1.0         # a replayed count matches when it is within this many seconds


def step_segments(summary):
    """For each step with a matched hold: (step, segment start, segment end, hold start, hold end)."""
    holds = {h["index"]: h for h in summary["holds"]}
    out = []
    for st in summary.get("steps", []):
        idx = st.get("hold_index")
        if idx is None or idx not in holds:
            out.append((st["step"], None))
            continue
        hold = holds[idx]
        prev = holds.get(idx - 1)
        seg_start = prev["end_s"] if prev else 0.0
        out.append((st["step"], (seg_start, hold["end_s"], hold["start_s"], hold["end_s"])))
    return out


def keyframes_between(samples, t0, t1):
    """The recorded samples from t0 to t1 as [t, azimuth, elevation], thinned to KEY_HZ.

    Time runs from 0 at the first sample kept. Returns (keyframes, the recording time of that sample)."""
    keys, last, base = [], None, None
    for smp in samples:
        t = smp["t"]
        if t < t0 - 1e-9 or t > t1 + 1e-9:
            continue
        if last is not None and t - last < 1.0 / KEY_HZ - 1e-6:
            continue
        if base is None:
            base = t
        if "azimuth_deg" in smp and "elevation_deg" in smp:
            az, el = smp["azimuth_deg"], smp["elevation_deg"]
        else:
            az, el = az_el(unit(smp["face_dir"]))
        keys.append([round(t - base, 3), round(az, 2), round(el, 2)])
        last = t
    return keys, base


def replay(summary, headpath, side=None, targets_path=None):
    side = side or headpath.get("side") or summary.get("side") or "right"
    steps, params = load_targets(side, targets_path)
    by_step = {s.step: s for s in steps}
    scenarios, rows = [], []
    for step_no, seg in step_segments(summary):
        step = by_step.get(step_no)
        if step is None:
            continue
        if seg is None:
            rows.append({"step": step_no, "name": step.name, "found": False})
            continue
        seg_start, seg_end, hold_start, hold_end = seg
        keys, base = keyframes_between(headpath["samples"], seg_start, seg_end)
        if len(keys) < 2:
            rows.append({"step": step_no, "name": step.name, "found": False})
            continue
        seg_start = base
        path = KeyframePath(keys)
        head_logs, head_trace = run(path, steps, params, head_aware=True, start_step=step_no)
        plain_logs, _ = run(path, steps, params, head_aware=False, start_step=step_no)
        head, plain = head_logs[0], plain_logs[0]
        in_hold = [f["error_deg"] for f in head_trace
                   if f["step"] == step_no and hold_start - seg_start <= f["t"] <= hold_end - seg_start]
        row = {
            "step": step_no, "name": step.name, "found": True,
            "tolerance_deg": step.tolerance_deg, "hold_needed_s": step.hold_s,
            "my_hold_s": round(hold_end - hold_start, 1),
            "segment_s": round(path.end_s, 1),
            "mean_error_in_my_hold_deg": round(sum(in_hold) / len(in_hold), 1) if in_hold else None,
            "head_aware": {
                "counted_s": round(head.timer_s, 1),
                "still_off_target_s": round(head.still_off_target_s, 1),
                "moving_s": round(head.moving_s, 1),
                "completed": head.completed_s is not None,
                "completed_at_s": None if head.completed_s is None else round(head.completed_s, 1),
                "drifts": len(head.drifts),
                "largest_drift_deg": None if head.largest_drift_deg is None else round(head.largest_drift_deg, 1),
            },
            "timer_only": {
                "counted_s": round(plain.timer_s, 1),
                "completed": plain.completed_s is not None,
                "error_at_complete_deg": None if plain.error_at_complete_deg is None
                else round(plain.error_at_complete_deg, 1),
            },
        }
        rows.append(row)
        scenarios.append({
            "id": f"C10.{step_no}", "kind": "path", "side": side, "start_step": step_no,
            "title": f"My recorded step {step_no} ({step.name}), replayed with the Lens started at this step.",
            "keyframes": keys,
            "expect": {
                "head_aware": {
                    "completes": {str(step_no): row["head_aware"]["completed"]},
                    "timer_s": {str(step_no): [round(max(0.0, head.timer_s - WINDOW_S), 2),
                                                round(head.timer_s + WINDOW_S, 2)]},
                    "still_off_target_s": {str(step_no): [round(max(0.0, head.still_off_target_s - WINDOW_S), 2),
                                                           round(head.still_off_target_s + WINDOW_S, 2)]},
                },
                "timer_only": {"completes": {str(step_no): row["timer_only"]["completed"]}},
            },
        })
    return {"version": "replay-v1", "side": side, "key_hz": KEY_HZ,
            "hold_rule": {"hysteresis_deg": params.hysteresis_deg, "still_deg_s": params.still_deg_s,
                          "still_window_s": params.still_window_s},
            "steps": rows, "scenarios": scenarios}


def render(result):
    lines = ["## My recorded session through the hold rule, one step at a time", "",
             "Written before the replay runs in the Lens. Head tracking counts a second only while the face is "
             "inside the step's tolerance and the head is still. A plain timer counts every second from the "
             "moment the step appears.", "",
             "| Step | Hold needed | I held | Mean error while I held | Counted with head tracking | Still but off target "
             "| Hold completes with head tracking | Counted by a plain timer | Plain timer completes |",
             "|---|---|---|---|---|---|---|---|---|"]
    for r in result["steps"]:
        if not r["found"]:
            lines.append(f"| {r['step']} {r['name']} | | no hold found in the recording | | | | | | |")
            continue
        h, p = r["head_aware"], r["timer_only"]
        err = "" if r["mean_error_in_my_hold_deg"] is None else f"{r['mean_error_in_my_hold_deg']:.1f} deg (tolerance {r['tolerance_deg']:.0f})"
        lines.append(f"| {r['step']} {r['name']} | {r['hold_needed_s']:.0f} s | {r['my_hold_s']:.1f} s | {err} | "
                     f"{h['counted_s']:.1f} s | {h['still_off_target_s']:.1f} s | {'yes' if h['completed'] else 'no'} | "
                     f"{p['counted_s']:.1f} s | {'yes' if p['completed'] else 'no'} |")
    lines += ["", "One session of mine, on my own bed. It shows what the rule decides on a real head path. "
              "It is not evidence about anyone else."]
    return "\n".join(lines) + "\n"


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        print(__doc__)
        return 2
    folder = Path(argv[0])
    try:
        summary = json.loads((folder / "summary.json").read_text(encoding="utf-8"))
        headpath = json.loads((folder / "headpath.json").read_text(encoding="utf-8"))
    except FileNotFoundError as e:
        print(f"{e.filename} not found. Run tools/headpath/analyze_session.py on the recording first.")
        return 1
    result = replay(summary, headpath)
    (folder / "replay.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    text = render(result)
    (folder / "replay.md").write_text(text, encoding="utf-8")
    print(text)
    print(f"Wrote {folder / 'replay.json'} and {folder / 'replay.md'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
