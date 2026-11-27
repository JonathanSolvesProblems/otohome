"""The planted head paths of the control set, and what the hold rule must decide on each.

Builds control-set.json: for every scenario, the head path as keyframes
[t_s, azimuth_deg, elevation_deg] (great-circle interpolation between them, bed
frame as in epley-targets.json) and the expected outcome with head tracking and
with a plain timer. The Lens replays the same keyframes in its LEAF scenarios.

Every expected time is worked out from how the path was built (when the head
arrives, stops, leaves) and from the rule as written in control-set.md. None is
copied from a run.

  py -3 control_paths.py            compare control-set.json on disk with this builder, print the table
  py -3 control_paths.py --write    regenerate control-set.json
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from hold_rule import (KeyframePath, angle_deg, az_el, dir_from_az_el, find_targets_file, load_targets,
                       next_session_guide, run, toward, unit)

FORWARD = (0.0, 0.0, 1.0)       # sitting, looking along the bed
MOVE_DEG_S = 60.0               # speed of every planted move between positions
CIRCLE_KEY_HZ = 10.0            # keyframe rate while circling
LEAD_IN_S = 1.0                 # sitting still, looking ahead, before the first move
EXTRA_HOLD_S = 2.0              # a correct hold lasts the hold time plus this
SLACK_S = 1.0                   # a completion counts as on time within this of arrival + hold
TIMER_SLACK_S = 0.25            # a plain timer's completion, within this of the sum of hold times
VERSION = "control-set-v1"


def control_set_file():
    return find_targets_file().with_name("control-set.json")


class Builder:
    """Accumulates keyframes (t, direction)."""

    def __init__(self):
        self.t = 0.0
        self.dir = FORWARD
        self.keys = [(0.0, FORWARD)]

    def hold(self, seconds):
        self.t += seconds
        self.keys.append((self.t, self.dir))
        return self.t

    def move_to(self, direction, speed=MOVE_DEG_S):
        """Great-circle move at a constant speed. Returns the arrival time."""
        direction = unit(direction)
        self.t += angle_deg(self.dir, direction) / speed
        self.dir = direction
        self.keys.append((self.t, direction))
        return self.t

    def circle(self, centre, speed_deg_s, seconds):
        """Circle around centre at the current distance from it, at a constant path speed.
        Returns the time the circling stops."""
        c = unit(centre)
        r = math.radians(angle_deg(self.dir, c))
        d = sum(a * b for a, b in zip(self.dir, c))
        u = unit(tuple(a - d * b for a, b in zip(self.dir, c)))        # from the centre toward the start point
        v = (c[1] * u[2] - c[2] * u[1], c[2] * u[0] - c[0] * u[2], c[0] * u[1] - c[1] * u[0])
        turn_rate = math.radians(speed_deg_s) / math.sin(r)            # radians of the circle per second
        n = int(round(seconds * CIRCLE_KEY_HZ))
        t0 = self.t
        for k in range(1, n + 1):
            phi = turn_rate * (k / CIRCLE_KEY_HZ)
            p = tuple(math.cos(r) * c[i] + math.sin(r) * (math.cos(phi) * u[i] + math.sin(phi) * v[i])
                      for i in range(3))
            self.t = t0 + k / CIRCLE_KEY_HZ
            self.dir = unit(p)
            self.keys.append((self.t, self.dir))
        return self.t

    def keyframes(self):
        out = []
        for t, d in self.keys:
            az, el = az_el(d)
            out.append([round(t, 4), round(az, 3), round(el, 3)])
        return out


def _window(nominal, slack=SLACK_S):
    return [round(nominal, 2), round(nominal + slack, 2)]


def _around(value, half=0.5):
    return [round(value - half, 2), round(value + half, 2)]


def _correct_steps(b, steps, which, arrive):
    """Append a correct hold for each step in which; record the arrival times."""
    for s in steps:
        if s.step in which:
            arrive[s.step] = b.move_to(s.face_dir)
            b.hold(s.hold_s + EXTRA_HOLD_S)


def _timer_only_times(steps, upto):
    """A plain timer completes step k at the sum of the hold times up to k."""
    out, total = {}, 0.0
    for s in steps:
        total += s.hold_s
        if s.step <= upto:
            out[str(s.step)] = _window(total, TIMER_SLACK_S)
    return out


def _on_time(steps, arrive, which):
    return {str(s.step): _window(arrive[s.step] + s.hold_s) for s in steps if s.step in which}


def build(side_default="right"):
    scenarios = []

    def start(side):
        steps, params = load_targets(side)
        b = Builder()
        b.hold(LEAD_IN_S)
        return steps, {s.step: s.face_dir for s in steps}, {s.step: s.hold_s for s in steps}, b

    all_steps = (1, 2, 3, 4, 5)
    yes = lambda ks: {str(k): True for k in ks}
    zero = lambda ks: {str(k): 0 for k in ks}

    # C1 and C7: the correct path, right ear and left ear.
    for cid, side, title in (("C1", "right", "Correct path: every step at its target, still."),
                             ("C7", "left", "Left ear: the correct path with the side set to left.")):
        steps, F, H, b = start(side)
        arrive = {}
        _correct_steps(b, steps, all_steps, arrive)
        scenarios.append({
            "id": cid, "kind": "path", "side": side, "title": title,
            "keyframes": b.keyframes(),
            "expect": {
                "head_aware": {"completes": yes(all_steps), "complete_at_s": _on_time(steps, arrive, all_steps),
                               "drifts": zero(all_steps), "session_complete": True},
                "timer_only": {"completes": yes(all_steps), "complete_at_s": _timer_only_times(steps, 5),
                               "session_complete": True},
            },
        })
    scenarios.sort(key=lambda s: s["id"])
    c7 = scenarios.pop()            # keep the file in C1, C2, ... order; C7 goes back in below

    # C1b: the correct path, but sitting up over the side of the bed with the chin 20 degrees down.
    # Step 5 checks elevation only, so this must complete.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1, 2, 3, 4), arrive)
    arrive[5] = b.move_to(dir_from_az_el(-90.0, -20.0))
    b.hold(H[5] + EXTRA_HOLD_S)
    scenarios.append({
        "id": "C1b", "kind": "path", "side": "right",
        "title": "Correct path, sitting up facing the side of the bed with the chin 20 degrees down.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": yes(all_steps), "complete_at_s": _on_time(steps, arrive, all_steps),
                           "drifts": zero(all_steps), "session_complete": True},
            "timer_only": {"completes": yes(all_steps), "complete_at_s": _timer_only_times(steps, 5),
                           "session_complete": True},
        },
    })

    # C2: the typical self-done step 4, 25 degrees short, held 60 s, then corrected.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1, 2, 3), arrive)
    b.move_to(toward(F[4], F[3], 25.0))
    b.hold(60.0)
    arrive[4] = b.move_to(toward(F[4], F[3], 5.0))
    b.hold(35.0)
    _correct_steps(b, steps, (5,), arrive)
    scenarios.append({
        "id": "C2", "kind": "path", "side": "right",
        "title": "Step 4 rolled 25 degrees short (the published mean signed error), still, 60 s; then corrected.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": yes(all_steps), "complete_at_s": _on_time(steps, arrive, all_steps),
                           "timer_zero_until_s": {"4": round(arrive[4], 2)},
                           "still_off_target_s": {"4": [60.0, 62.5]},
                           "drifts": zero(all_steps), "session_complete": True},
            "timer_only": {"completes": yes(all_steps), "complete_at_s": _timer_only_times(steps, 5),
                           "error_at_complete_deg": {"4": _around(25.0)}, "session_complete": True},
        },
    })

    # C3: in the right place but still moving, then still.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1,), arrive)
    b.move_to(toward(F[2], F[1], 6.0))
    stop = b.circle(F[2], 20.0, 40.0)
    b.hold(32.0)
    _correct_steps(b, steps, (3, 4, 5), arrive)
    expect_at = _on_time(steps, arrive, (1, 3, 4, 5))
    expect_at["2"] = _window(stop + H[2])
    scenarios.append({
        "id": "C3", "kind": "path", "side": "right",
        "title": "Step 2 inside the cone (6 degrees off) but circling at 20 degrees per second for 40 s; then still.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": yes(all_steps), "complete_at_s": expect_at,
                           "timer_zero_until_s": {"2": round(stop, 2)},
                           "drifts": zero(all_steps), "session_complete": True},
            "timer_only": {"completes": yes(all_steps), "complete_at_s": _timer_only_times(steps, 5),
                           "moving_at_complete": {"2": True}, "session_complete": True},
        },
    })

    # C4: still, wrong place.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1,), arrive)
    b.move_to(toward(F[2], F[1], 35.0))
    end = b.hold(45.0)
    scenarios.append({
        "id": "C4", "kind": "path", "side": "right",
        "title": "Step 2 held still 35 degrees off for 45 s.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": {"1": True, "2": False}, "complete_at_s": _on_time(steps, arrive, (1,)),
                           "timer_zero_until_s": {"2": round(end, 2)}, "session_complete": False},
            "timer_only": {"completes": {"1": True, "2": True, "3": False},
                           "complete_at_s": _timer_only_times(steps, 2),
                           "error_at_complete_deg": {"2": _around(35.0)}, "session_complete": False},
        },
    })

    # C5: drift mid-hold.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1, 2), arrive)
    arrive[3] = b.move_to(F[3])
    b.hold(15.0)
    b.move_to(toward(F[3], F[2], 30.0))
    drift_mid = b.t + 2.5
    b.hold(5.0)
    back = b.move_to(F[3])
    b.hold(20.0)
    _correct_steps(b, steps, (4, 5), arrive)
    expect_at = _on_time(steps, arrive, (1, 2, 4, 5))
    # 15 s on target less the settle, 5 s away, then the rest of the 30 s: between 15 and 16.5 s after the return.
    expect_at["3"] = [round(back + 15.0, 2), round(back + 16.5, 2)]
    drifts = zero(all_steps)
    drifts["3"] = 1
    scenarios.append({
        "id": "C5", "kind": "path", "side": "right",
        "title": "Step 3 on target 15 s, 30 degrees off for 5 s, back on target.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": yes(all_steps), "complete_at_s": expect_at,
                           "timer_at": [{"step": 3, "t_s": round(drift_mid, 2), "between": [14.0, 15.5]}],
                           "drifts": drifts, "largest_drift_deg": {"3": _around(30.0)},
                           "session_complete": True},
            "timer_only": {"completes": yes(all_steps), "complete_at_s": _timer_only_times(steps, 5),
                           "session_complete": True},
        },
    })

    # C6: the tolerance edge at step 4 (20 degrees): 19 completes, 21 never starts.
    for cid, off, done in (("C6a", 19.0, True), ("C6b", 21.0, False)):
        steps, F, H, b = start("right")
        arrive = {}
        _correct_steps(b, steps, (1, 2, 3), arrive)
        arrive[4] = b.move_to(toward(F[4], F[3], off))
        end = b.hold(35.0)
        head = {"completes": {"1": True, "2": True, "3": True, "4": done},
                "complete_at_s": _on_time(steps, arrive, (1, 2, 3, 4) if done else (1, 2, 3)),
                "session_complete": False}
        if not done:
            head["timer_zero_until_s"] = {"4": round(end, 2)}
        scenarios.append({
            "id": cid, "kind": "path", "side": "right",
            "title": f"Step 4 held still {off:.0f} degrees off for 35 s (tolerance 20).",
            "keyframes": b.keyframes(),
            "expect": {
                "head_aware": head,
                "timer_only": {"completes": {"1": True, "2": True, "3": True, "4": True},
                               "complete_at_s": _timer_only_times(steps, 4),
                               "error_at_complete_deg": {"4": _around(off)}, "session_complete": False},
            },
        })

    # C6c: the 3 degree margin. On target at 19, eases out to 22 for 10 s, comes back. The hold keeps counting.
    steps, F, H, b = start("right")
    arrive = {}
    _correct_steps(b, steps, (1, 2, 3), arrive)
    arrive[4] = b.move_to(toward(F[4], F[3], 19.0))
    b.hold(10.0)
    b.move_to(toward(F[4], F[3], 22.0))
    b.hold(10.0)
    b.move_to(toward(F[4], F[3], 19.0))
    b.hold(15.0)
    scenarios.append({
        "id": "C6c", "kind": "path", "side": "right",
        "title": "Step 4 on target at 19 degrees off, eases out to 22 for 10 s (inside the 3 degree margin), back to 19.",
        "keyframes": b.keyframes(),
        "expect": {
            "head_aware": {"completes": {"1": True, "2": True, "3": True, "4": True},
                           "complete_at_s": _on_time(steps, arrive, (1, 2, 3, 4)),
                           "drifts": {"4": 0}, "session_complete": False},
            "timer_only": {"completes": {"1": True, "2": True, "3": True, "4": True},
                           "complete_at_s": _timer_only_times(steps, 4), "session_complete": False},
        },
    })

    scenarios.append(c7)

    scenarios.append({
        "id": "C8", "kind": "ui", "side": "right",
        "title": "Safety check: yes to any emergency question.",
        "expect": {
            "head_aware": "The session stops before step 1, the urgent-care message shows, no target appears.",
            "timer_only": "Same. The safety check is not part of the ablation.",
        },
    })
    scenarios.append({
        "id": "C9", "kind": "next_session", "side": "right", "after": "C5",
        "title": "Next session after C5: the step that drifted most carries the extra guide.",
        "expect": {
            "head_aware": {"guide": {"step": 3, "drift_deg": 30}},
            "timer_only": {"guide": None},
        },
    })
    scenarios.append({
        "id": "C10", "kind": "recorded", "side": "right",
        "title": "My recorded session, one step at a time.",
        "expect": {
            "head_aware": "Per step, written by replay_session.py into results/youtube-session.md before the Lens replay.",
            "timer_only": "The same file's plain-timer column.",
        },
    })

    steps, params = load_targets("right")
    return {
        "version": VERSION,
        "about": ("Planted head paths for the Otohome hold rule and the outcome expected from each, with head "
                  "tracking (head_aware) and with a plain timer (timer_only). Keyframes are [t_s, azimuth_deg, "
                  "elevation_deg] in the bed frame of epley-targets.json; between keyframes the face direction "
                  "follows the great circle at a constant rate. Times are seconds from the moment step 1 appears."),
        "hold_rule": {"hysteresis_deg": params.hysteresis_deg, "still_deg_s": params.still_deg_s,
                      "still_window_s": params.still_window_s},
        "planted": {"move_deg_s": MOVE_DEG_S, "lead_in_s": LEAD_IN_S, "circle_key_hz": CIRCLE_KEY_HZ},
        "scenarios": scenarios,
    }


# ---------------------------------------------------------------- checking a run against the expectations

def check_scenario(scenario, mode, fps=30.0, rule_cls=None):
    """Run one path scenario in one mode and return (problems, logs, trace)."""
    steps, params = load_targets(scenario["side"])
    path = KeyframePath(scenario["keyframes"])
    logs, trace = run(path, steps, params, head_aware=(mode == "head_aware"), fps=fps, rule_cls=rule_cls,
                      start_step=scenario.get("start_step"))
    by_step = {str(log.step): log for log in logs}
    exp = scenario["expect"][mode]
    problems = []

    for k, want in exp.get("completes", {}).items():
        got = k in by_step and by_step[k].completed_s is not None
        if got != want:
            problems.append(f"step {k}: completes = {got}, expected {want}")
    for k, (lo, hi) in exp.get("complete_at_s", {}).items():
        got = by_step[k].completed_s if k in by_step else None
        if got is None or not (lo - 1e-6 <= got <= hi + 1e-6):
            problems.append(f"step {k}: completed at {got}, expected {lo} to {hi}")
    for k, until in exp.get("timer_zero_until_s", {}).items():
        worst = max((f["timer_s"] for f in trace if f["step"] == int(k) and f["t"] <= until + 1e-6), default=0.0)
        if worst > 1e-9:
            problems.append(f"step {k}: timer reached {worst:.2f} s before {until}, expected 0")
    for item in exp.get("timer_at", []):
        frame = min(trace, key=lambda f: abs(f["t"] - item["t_s"]))
        lo, hi = item["between"]
        if frame["step"] != item["step"] or not (lo <= frame["timer_s"] <= hi):
            problems.append(f"step {item['step']}: at {item['t_s']} s the timer is {frame['timer_s']} "
                            f"(step {frame['step']}), expected {lo} to {hi}")
    for k, want in exp.get("drifts", {}).items():
        got = len(by_step[k].drifts) if k in by_step else None
        if got != want:
            problems.append(f"step {k}: {got} drift(s), expected {want}")
    for k, (lo, hi) in exp.get("largest_drift_deg", {}).items():
        got = by_step[k].largest_drift_deg if k in by_step else None
        if got is None or not (lo <= got <= hi):
            problems.append(f"step {k}: largest drift {got}, expected {lo} to {hi}")
    for k, (lo, hi) in exp.get("still_off_target_s", {}).items():
        got = by_step[k].still_off_target_s if k in by_step else None
        if got is None or not (lo <= got <= hi):
            problems.append(f"step {k}: still and off target for {got} s, expected {lo} to {hi}")
    for k, (lo, hi) in exp.get("timer_s", {}).items():
        got = by_step[k].timer_s if k in by_step else None
        if got is None or not (lo <= got <= hi):
            problems.append(f"step {k}: the timer counted {got} s, expected {lo} to {hi}")
    for k, (lo, hi) in exp.get("error_at_complete_deg", {}).items():
        got = by_step[k].error_at_complete_deg if k in by_step else None
        if got is None or not (lo <= got <= hi):
            problems.append(f"step {k}: error when it completed {got}, expected {lo} to {hi}")
    for k, want in exp.get("moving_at_complete", {}).items():
        got = None if k not in by_step or by_step[k].still_at_complete is None else not by_step[k].still_at_complete
        if got != want:
            problems.append(f"step {k}: moving when it completed = {got}, expected {want}")
    if "session_complete" in exp:
        got = all(log.completed_s is not None for log in logs) and len(logs) == len(steps)
        if got != exp["session_complete"]:
            problems.append(f"session complete = {got}, expected {exp['session_complete']}")
    return problems, logs, trace


def check_next_session(scenario, by_id, mode):
    source = by_id[scenario["after"]]
    steps, params = load_targets(source["side"])
    logs, _ = run(KeyframePath(source["keyframes"]), steps, params, head_aware=(mode == "head_aware"))
    got = next_session_guide(logs)
    want = scenario["expect"][mode]["guide"]
    return ([] if got == want else [f"guide = {got}, expected {want}"]), got


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    path = control_set_file()
    built = build()
    if "--write" in argv:
        path.write_text(json.dumps(built, indent=1, ensure_ascii=True) + "\n", encoding="utf-8")
        print(f"Wrote {path}")
    on_disk = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    failed = 0
    if on_disk != built:
        print("FAIL control-set.json on disk differs from this builder (run with --write)")
        failed += 1
    data = on_disk or built
    by_id = {s["id"]: s for s in data["scenarios"]}
    for sc in data["scenarios"]:
        for mode in ("head_aware", "timer_only"):
            if sc["kind"] == "path":
                problems, logs, _ = check_scenario(sc, mode)
                done = ", ".join(f"{log.step}@{log.completed_s:.1f}" if log.completed_s is not None
                                 else f"{log.step} not done" for log in logs)
                summary = f"steps {done}"
            elif sc["kind"] == "next_session":
                problems, got = check_next_session(sc, by_id, mode)
                summary = f"guide {got}"
            else:
                continue
            failed += bool(problems)
            print(f"{'ok  ' if not problems else 'FAIL'} {sc['id']:<4} {mode:<10} {summary}")
            for p in problems:
                print(f"       {p}")
    print("\nAll expectations hold." if not failed else f"\n{failed} check(s) failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
