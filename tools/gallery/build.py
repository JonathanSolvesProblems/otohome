"""Build the project-page gallery slides from the project's own files.

  python tools/gallery/build.py          all slides into devpost/gallery/
  python tools/gallery/build.py 03       one slide
  python tools/gallery/build.py 08 --session results/session/epley-right-1-headpath --out /tmp/x

Every figure on a slide is read from a file at build time (devpost/published-errors.json,
devpost/epley-targets.json, devpost/control-set.json, the reference hold rule), so a changed number
re-renders the slide. Captions are not painted on the slides; they are in devpost/gallery/README.md,
in upload order, for the project page's caption field. Needs Playwright (local only, not in CI).
"""
from __future__ import annotations

import json
import math
import sys
import tempfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "holdrule"))

import control_paths as cp  # noqa: E402
from hold_rule import KeyframePath, load_targets, run  # noqa: E402

DEVPOST = ROOT / "devpost"
OUT = DEVPOST / "gallery"
BRAND = ROOT / ".design" / "brand"
W, H = 1500, 1000
C = json.loads((BRAND / "tokens.json").read_text(encoding="utf-8"))["colour"]


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ---------------------------------------------------------------- the frame every slide shares

def page(headline, badge, hero, script=""):
    uri = BRAND.as_uri()
    return f"""<!doctype html><html><head><meta charset="utf-8">
<style>
@font-face {{ font-family: Lexend; src: url("{uri}/fonts/Lexend%5Bwght%5D.ttf"); font-weight: 100 900; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; width: {W}px; height: {H}px; overflow: hidden; background: {C['felt']}; }}
body {{ font-family: Lexend, sans-serif; color: {C['stone']}; position: relative; }}
body::before {{ content: ""; position: absolute; inset: 0; opacity: 0.45; mix-blend-mode: soft-light; pointer-events: none;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' seed='4'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0'/></filter><rect width='240' height='240' filter='url(%23n)'/></svg>"); }}
.word {{ position: absolute; left: 72px; top: 60px; width: 190px; }}
.badge {{ position: absolute; right: 72px; top: 62px; font-size: 19px; font-weight: 400; color: {C['stone']};
  border: 2px solid rgba(230,232,220,0.5); border-radius: 22px; padding: 8px 18px; max-width: 760px; text-align: right; }}
h1 {{ position: absolute; left: 72px; top: 128px; margin: 0; font-size: 58px; line-height: 1.08; font-weight: 600;
  letter-spacing: -0.015em; max-width: 1180px; text-wrap: balance; }}
.hero {{ position: absolute; left: 72px; right: 72px; top: 300px; bottom: 64px; }}
.hero svg {{ width: 100%; height: 100%; display: block; overflow: visible; }}
.lab {{ font-family: Lexend, sans-serif; font-size: 22px; fill: {C['stone']}; }}
.dim {{ fill: {C['stone_dim']}; }}
.big {{ font-family: Lexend, sans-serif; font-weight: 600; fill: {C['stone']}; }}
</style></head><body>
<img class="word" src="{uri}/wordmark.svg" alt="">
<div class="badge">{esc(badge)}</div>
<h1>{esc(headline)}</h1>
<div class="hero">{hero}</div>
<script src="{uri}/device-data.js"></script><script src="{uri}/device.js"></script>
<script>{script}</script>
</body></html>"""


def svg(body, w=1356, h=636):
    return f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg">{body}</svg>'


# ---------------------------------------------------------------- slide: the published errors

def slide_errors():
    d = json.loads((DEVPOST / "published-errors.json").read_text(encoding="utf-8"))
    steps = d["steps"]
    x0, base, scale, group = 330, 560, 12.5, 250
    body = []
    s4 = next(s for s in steps if s["step"] == 4)
    body.append(f'<text x="0" y="250" class="big" font-size="150">{s4["alone_mean"]:.0f}°</text>')
    body.append(f'<text x="6" y="300" class="lab">off at position 4, done alone</text>')
    body.append(f'<text x="6" y="334" class="lab dim">{s4["guided_mean"]:.1f}° with guidance</text>')
    for i, s in enumerate(steps):
        gx = x0 + i * group
        for j, (key, colour) in enumerate((("alone", C["stone"]), ("guided", C["smoke"]))):
            v = s[f"{key}_mean"]
            h = v * scale
            x = gx + j * 82
            body.append(f'<rect x="{x}" y="{base - h:.1f}" width="70" height="{h:.1f}" rx="4" fill="{colour}"/>')
            body.append(f'<text x="{x + 35}" y="{base - h - 14:.1f}" text-anchor="middle" class="lab" '
                        f'font-weight="{600 if key == "alone" else 400}">{v:.1f}</text>')
        if s["target_range_deg"]:
            y = base - s["target_range_deg"] * scale
            body.append(f'<line x1="{gx - 14}" x2="{gx + 166}" y1="{y:.1f}" y2="{y:.1f}" stroke="{C["stone"]}" '
                        f'stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>')
        body.append(f'<text x="{gx + 76}" y="{base + 46}" text-anchor="middle" class="lab">Position {s["step"]}</text>')
    body.append(f'<line x1="{x0 - 30}" x2="{x0 + 4 * group - 60}" y1="{base}" y2="{base}" stroke="{C["stone_dim"]}" stroke-width="2"/>')
    ky = base + 94
    body.append(f'<rect x="{x0}" y="{ky - 18}" width="26" height="22" rx="3" fill="{C["stone"]}"/>'
                f'<text x="{x0 + 38}" y="{ky}" class="lab">alone, after instruction</text>'
                f'<rect x="{x0 + 330}" y="{ky - 18}" width="26" height="22" rx="3" fill="{C["smoke"]}"/>'
                f'<text x="{x0 + 368}" y="{ky}" class="lab">with real-time guidance</text>'
                f'<line x1="{x0 + 690}" x2="{x0 + 736}" y1="{ky - 7}" y2="{ky - 7}" stroke="{C["stone"]}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>'
                f'<text x="{x0 + 750}" y="{ky}" class="lab">the specialists\' range</text>')
    return ("Done alone, the last position of the Epley lands 34 degrees off",
            "Callejas Pastor et al. 2023, Scientific Reports 13:3169",
            svg("".join(body)),
            "Head-rotation error at each Epley position, degrees, mean of healthy adults aged 60 or over. "
            "Alone: after instruction, no feedback. Guided: real-time spoken guidance from a head-worn sensor. "
            "Dashed: the range drawn from specialists' own errors. Source: Callejas Pastor et al., Sci Rep 2023.")


# ---------------------------------------------------------------- slide: where the face must point

def slide_targets():
    t = json.loads((DEVPOST / "epley-targets.json").read_text(encoding="utf-8"))
    rows = t["right"]
    w, h = 1356, 636
    cx, cy, sx, sy = w / 2 + 40, 300, 4.4, 4.4     # one scale on both axes, so a tolerance circle looks like one
    body = [f'<line x1="{cx - 130 * sx}" x2="{cx + 130 * sx}" y1="{cy}" y2="{cy}" stroke="{C["smoke"]}" stroke-width="2"/>',
            f'<line x1="{cx}" x2="{cx}" y1="{cy - 62 * sy}" y2="{cy + 62 * sy}" stroke="{C["smoke"]}" stroke-width="2"/>',
            f'<text x="{cx + 10}" y="{cy - 52 * sy}" class="lab dim">up, the ceiling</text>',
            f'<text x="{cx + 10}" y="{cy + 58 * sy}" class="lab dim">down, the floor</text>',
            f'<text x="{cx + 128 * sx}" y="{cy - 12}" text-anchor="end" class="lab dim">the right</text>',
            f'<text x="{cx - 128 * sx}" y="{cy - 12}" class="lab dim">the left</text>',
            f'<text x="{cx - 14}" y="{cy + 42}" text-anchor="end" class="lab dim">along the bed</text>']
    script_rings = []
    for r in rows:
        x, y = cx + r["azimuth_deg"] * sx, cy - r["elevation_deg"] * sy
        if r.get("check") == "elevation":
            band = r["tolerance_deg"] * sy
            body.append(f'<rect x="{cx - 128 * sx}" y="{cy - band}" width="{256 * sx}" height="{2 * band}" fill="{C["stone"]}" opacity="0.06"/>')
        else:
            rx = r["tolerance_deg"] / max(0.2, math.cos(math.radians(r["elevation_deg"]))) * sx
            ry = r["tolerance_deg"] * sy
            body.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="none" stroke="{C["stone"]}" '
                        f'stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round" opacity="0.8"/>')
        script_rings.append((x, y, r["step"]))
        label_y = y + 62 if r["elevation_deg"] < 30 else y - 52
        if r["step"] == 5:
            label_y = y - 40
        body.append(f'<text x="{x:.1f}" y="{label_y:.1f}" text-anchor="middle" class="lab" font-weight="600">{r["step"]}</text>')
    js = "".join(f'document.getElementById("rings").innerHTML += OtoDraw.device({x:.1f}, {y:.1f}, 26, {{count: 0}});'
                 for x, y, s in script_rings)
    body.append('<g id="rings"></g>')
    return ("Four places to look, each where the guideline puts the face",
            "AAO-HNS guideline 2017, right ear · devpost/epley-targets.json",
            svg("".join(body)),
            "Where the face points at each Epley position for a right ear, as azimuth (left and right) and elevation (up and down) "
            "from sitting and looking along the bed. Dotted: each position's tolerance. Position 5, sitting up, checks only that the head is level. "
            "Targets derived from the 2017 AAO-HNS guideline in clinical-spec.md.", js)


# ---------------------------------------------------------------- slides from the reference rule

def scenario(sid):
    data = json.loads(cp.control_set_file().read_text(encoding="utf-8"))
    return next(s for s in data["scenarios"] if s["id"] == sid)


def timeline(sid, step_no, headline, badge, caption, pad_before=2.0, pad_after=3.0):
    sc = scenario(sid)
    steps, params = load_targets(sc["side"])
    full = KeyframePath(sc["keyframes"])
    whole, _ = run(full, steps, params, head_aware=True, fps=30.0)
    shift = next(l for l in whole if l.step == step_no).started_s

    class Segment:                       # the same head path, with t = 0 when this step appears
        end_s = full.end_s - shift

        @staticmethod
        def at(t):
            return full.at(t + shift)

    path = Segment
    logs, trace = run(path, steps, params, head_aware=True, fps=30.0, start_step=step_no)
    plain, _ = run(path, steps, params, head_aware=False, fps=30.0, start_step=step_no)
    log = logs[0]
    plog = plain[0]
    step = next(s for s in steps if s.step == step_no)
    t0, t1 = log.started_s - pad_before, log.completed_s + pad_after
    w = 1356
    x0, x1 = 230, w - 30
    X = lambda t: x0 + (t - t0) / (t1 - t0) * (x1 - x0)  # noqa: E731
    ey0, eh, emax = 30, 230, 40.0
    Y = lambda e: ey0 + eh - min(e, emax) / emax * eh  # noqa: E731
    body = [f'<text x="0" y="{ey0 + 26}" class="lab">Degrees off</text>',
            f'<text x="0" y="{ey0 + 56}" class="lab">the ring</text>',
            f'<rect x="{x0}" y="{Y(step.tolerance_deg):.1f}" width="{x1 - x0}" height="{Y(0) - Y(step.tolerance_deg):.1f}" fill="{C["calcein"]}" opacity="0.10"/>',
            f'<text x="{x1 - 8}" y="{Y(step.tolerance_deg) - 10:.1f}" text-anchor="end" class="lab dim">within {step.tolerance_deg:.0f}° counts</text>',
            f'<line x1="{x0}" x2="{x1}" y1="{Y(0)}" y2="{Y(0)}" stroke="{C["smoke"]}" stroke-width="2"/>']
    # the error line, from the head path itself
    pts = []
    for k in range(int((t1 - t0) * 10) + 1):
        t = t0 + k / 10
        f = path.at(t)
        pts.append(f"{X(t):.1f},{Y(step.error_deg(f)):.1f}")
    body.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{C["stone"]}" stroke-width="4" stroke-linejoin="round"/>')
    for v in (0, 20, 40):
        body.append(f'<text x="{x0 - 14}" y="{Y(v) + 7:.1f}" text-anchor="end" class="lab dim">{v}</text>')

    # the two counts as bars of seconds
    def bar(y, label, sub, segments, colour, end_note):
        out = [f'<text x="0" y="{y + 26}" class="lab" font-weight="600">{label}</text>',
               f'<text x="0" y="{y + 56}" class="lab dim">{sub}</text>',
               f'<line x1="{x0}" x2="{x1}" y1="{y + 22}" y2="{y + 22}" stroke="{C["smoke"]}" stroke-width="2" stroke-dasharray="2 8"/>']
        for a, b in segments:
            a, b = max(a, t0), min(b, t1)
            out.append(f'<rect x="{X(a):.1f}" y="{y + 6}" width="{max(2.0, X(b) - X(a)):.1f}" height="32" rx="5" fill="{colour}"/>')
        out.append(f'<text x="{x1}" y="{y + 80}" text-anchor="end" class="lab">{end_note}</text>')
        return "".join(out)

    runs, start = [], None
    for f in trace:
        if f["step"] != step_no:
            continue
        if f["running"] and start is None:
            start = f["t"]
        if not f["running"] and start is not None:
            runs.append((start, f["t"]))
            start = None
    if start is not None:
        runs.append((start, log.completed_s or t1))
    plain_end = plog.completed_s if plog.completed_s is not None else t1
    plain_seg = [(plog.started_s, plain_end)]
    err_at_plain = next(s for s in steps if s.step == step_no).error_deg(path.at(plain_end)) if plog.completed_s else None
    body.append(bar(330, "Otohome", "counts only on the ring and still", runs, C["calcein"],
                    f"done at {log.completed_s - log.started_s:.0f} s, {log.timer_s:.0f} s counted" if log.completed_s else "not done"))
    if err_at_plain is None:
        plain_note = ""
    elif err_at_plain > step.tolerance_deg:
        plain_note = f"done at {plain_end - plog.started_s:.0f} s, with the face {err_at_plain:.0f}° off the ring"
    else:
        plain_note = f"done at {plain_end - plog.started_s:.0f} s; the drift is not in its record"
    body.append(bar(470, "A plain timer", "counts from the moment the step starts", plain_seg, C["stone_dim"], plain_note))
    for tick in range(0, int(t1 - log.started_s) + 1, 10):
        tx = X(log.started_s + tick)
        body.append(f'<text x="{tx:.1f}" y="{620}" text-anchor="middle" class="lab dim">{tick} s</text>')
    return headline, badge, svg("".join(body)), caption


def slide_drift():
    return timeline("C5", 3, "Move off the ring and the count waits for you",
                    "devpost/control-set.json · planted path C5 · reference rule",
                    "A planted head path at position 3: on the ring for 15 s, 30 degrees off for 5 s, back on. "
                    "Otohome's count stops while the face is off and finishes after 30 s on the ring. A plain timer finishes at 30 s "
                    "whatever the head did. Run through the reference hold rule (tools/holdrule).")


def slide_short():
    d = json.loads((DEVPOST / "published-errors.json").read_text(encoding="utf-8"))
    return timeline("C2", 4, "Twenty-five degrees short, the hold never starts",
                    f"devpost/control-set.json · planted path C2 · the published average miss, {d['step4_signed_alone_mean']:.1f}°",
                    "A planted head path at position 4, rolled 25 degrees short of the target (the published average miss done alone is "
                    "24.8 degrees short) and held still for 60 s, then corrected. Otohome counts nothing until the correction. "
                    "A plain timer accepts the wrong position at 30 s.", pad_before=1.0, pad_after=2.0)


def slide_breaks():
    sys.path.insert(0, str(ROOT / "tools" / "holdrule"))
    import test_hold_rule as thr  # noqa: E402
    names = {
        "NoStillness": "Counts while the head is moving",
        "LooseStillness": "Calls anything under 50°/s still",
        "NoTarget": "Counts wherever the face points",
        "WiderTolerance": "A tolerance 2° wider",
        "NarrowerTolerance": "A tolerance 2° narrower",
        "NoHysteresis": "No 3° margin once on the ring",
        "WideHysteresis": "A 12° margin",
        "ResetOnLeaving": "Starts the count again after a drift",
        "DirectionCheckOnSitUp": "Checks the whole direction when sitting up",
        "NoDriftRecord": "Never records a drift",
    }
    t = thr.PlantedBreaks()
    rows = [(names[cls.__name__], t.failures(cls)) for cls in thr.BROKEN]
    clean = t.failures(thr.HoldRule)
    ids = [s["id"] for s in json.loads(cp.control_set_file().read_text(encoding="utf-8"))["scenarios"]
           if s["kind"] in ("path", "next_session")]
    x0, y0, cw, rh = 560, 40, 64, 52
    body = [f'<text x="{x0 + i * cw + cw / 2}" y="{y0}" text-anchor="middle" class="lab dim">{sid}</text>' for i, sid in enumerate(ids)]
    for r, (label, caught) in enumerate(rows):
        y = y0 + 30 + r * rh
        body.append(f'<text x="0" y="{y + 30}" class="lab">{esc(label)}</text>')
        for i, sid in enumerate(ids):
            cx, cyy = x0 + i * cw + cw / 2, y + 22
            if sid in caught:
                body.append(f'<circle cx="{cx}" cy="{cyy}" r="15" fill="{C["stone"]}"/>')
            else:
                body.append(f'<circle cx="{cx}" cy="{cyy}" r="4" fill="{C["smoke"]}"/>')
    yb = y0 + 30 + len(rows) * rh + 34
    body.append(f'<text x="0" y="{yb}" class="lab" font-weight="600">The rule as written</text>')
    for i, sid in enumerate(ids):
        body.append(f'<circle cx="{x0 + i * cw + cw / 2}" cy="{yb - 8}" r="4" fill="{C["smoke"]}"/>')
    body.append(f'<text x="{x0 + len(ids) * cw + 20}" y="{yb}" class="lab dim">{"passes all" if not clean else "fails " + ", ".join(clean)}</text>')
    caught_all = all(c for _, c in rows)
    head = (f"Ten ways to get the hold rule wrong, {'each one caught' if caught_all else 'not all caught'}")
    return (head, "tools/holdrule/test_hold_rule.py · devpost/control-set.json",
            svg("".join(body)),
            "Each row is a deliberately broken version of the hold rule; a filled dot is a planted head path whose expected decision it "
            "gets wrong. The rule as written passes every one. The expected decisions were committed before any Lens code.")


def slide_ring():
    body = ['<g id="r0"></g><g id="r1"></g><g id="r2"></g>']
    labels = [("Open", "Bring your face to it"), ("Counting", "18 grains, 18 seconds held"), ("Closed", "30 grains, done")]
    for i, (a, b) in enumerate(labels):
        x = 226 + i * 452
        body.append(f'<text x="{x}" y="560" text-anchor="middle" class="lab" font-weight="600">{a}</text>')
        body.append(f'<text x="{x}" y="596" text-anchor="middle" class="lab dim">{b}</text>')
    js = ('document.getElementById("r0").innerHTML = OtoDraw.device(226, 250, 190, {count: 0});'
          'document.getElementById("r1").innerHTML = OtoDraw.device(678, 250, 190, {count: 18});'
          'document.getElementById("r2").innerHTML = OtoDraw.device(1130, 250, 190, {count: 30, open: false});')
    return ("A grain settles for every second you hold",
            "devpost/visual-spec.md",
            svg("".join(body)),
            "The mark is the ring used to test eyesight, its gap toward the ear being treated. One grain settles in it for each "
            "second the hold counts, only while the face is on it and the head is still. Grains never move and never leave.", js)


def slide_timer():
    f = ROOT / "results" / "leaf" / "leaf-results.json"
    if not f.exists():
        return None
    r = json.loads(f.read_text(encoding="utf-8"))
    ab = r["ablation"]
    ha, to = ab["head_aware"], ab["timer_only"]
    wrong = to["cases"]
    body = []
    body.append(f'<text x="0" y="190" class="big" font-size="150">{to["holds_outside_tolerance"]}</text>')
    body.append('<text x="6" y="240" class="lab">holds a plain timer called done</text>')
    body.append('<text x="6" y="272" class="lab">with the face out of position</text>')
    body.append(f'<text x="6" y="330" class="lab dim">Otohome: {ha["holds_outside_tolerance"]} of {ha["holds_completed"]}</text>')

    def dots(y, n, bad, per_row=22):
        out = []
        for i in range(n):
            cx = 452 + (i % per_row) * 40
            cy = y + (i // per_row) * 40
            colour = C["alizarin"] if i < bad else C["calcein"]
            out.append(f'<circle cx="{cx}" cy="{cy}" r="13" fill="{colour}"/>')
        return out

    body.append(f'<text x="436" y="30" class="lab" font-weight="600">A plain timer</text>'
                f'<text x="620" y="30" class="lab dim">{to["holds_completed"]} holds called done</text>')
    body += dots(72, to["holds_completed"], to["holds_outside_tolerance"])
    body.append(f'<text x="436" y="196" class="lab" font-weight="600">Otohome</text>'
                f'<text x="560" y="196" class="lab dim">{ha["holds_completed"]} holds called done</text>')
    body += dots(238, ha["holds_completed"], ha["holds_outside_tolerance"])
    body.append('<text x="436" y="370" class="lab" font-weight="600">Where the timer passed a hold out of position</text>')
    for i, c in enumerate(wrong):
        col, row = divmod(i, 4)
        x, y = 436 + col * 464, 414 + row * 38
        body.append(f'<circle cx="{x + 8}" cy="{y - 8}" r="8" fill="{C["alizarin"]}"/>'
                    f'<text x="{x + 28}" y="{y}" class="lab">{esc(c["scenario"])} · position {c["step"]} · '
                    f'{c["error_deg"]:.0f}° off <tspan class="dim">(limit {c["tolerance_deg"]:.0f}°)</tspan></text>')
    n_paths = len({run.get("scenario", run.get("id")) for run in r["runs"]})
    return (f"A plain timer passed {to['holds_outside_tolerance']} holds out of position. "
            f"Otohome passed {'none' if ha['holds_outside_tolerance'] == 0 else ha['holds_outside_tolerance']}",
            f"results/leaf · {r['passed']} of {r['scenarios']} LEAF tests passing in the Lens Studio preview",
            svg("".join(body)),
            f"The {n_paths} planted head paths of the control set (committed before any Lens code), each replayed through the Lens "
            "twice in the Lens Studio preview with LEAF: once with Otohome's hold rule, once as a plain timer that counts from the "
            "moment a step appears. A hold is out of position when the face is outside the step's tolerance from the guideline "
            "target at the moment the hold is called done. The timer's largest misses (path C3) are steps it ran through while "
            "the head was still at the step before, which is what a printed sheet does. The Python reference gives the same "
            "counts, case for case.")


SHOTS = DEVPOST / "shots"
PREVIEW = "Lens Studio preview · SPECS 27 · Evening Room"


CROPS = Path(tempfile.mkdtemp(prefix="otohome-crops-"))


def capture(file, headline, badge, caption, focus="50% 50%", crop=None):
    """A slide around one preview capture from devpost/shots/, or None until the capture exists.

    focus: fill the frame and keep this point of the capture in view (rings, which sit mid-frame).
    crop: (left, top, right, bottom) as fractions of the capture; the box is shown whole, centred
    (cards, which are taller than the frame).
    """
    def build():
        shot = SHOTS / file
        if not shot.exists():
            return None
        if crop:
            from PIL import Image
            im = Image.open(shot)
            w, h = im.size
            out = CROPS / file
            im.crop((round(crop[0] * w), round(crop[1] * h), round(crop[2] * w), round(crop[3] * h))).save(out)
            hero = (f'<div style="width:100%;height:100%;border-radius:18px;overflow:hidden;background:#1d1716;'
                    f'display:flex;align-items:center;justify-content:center">'
                    f'<img src="{out.as_uri()}" alt="" style="max-width:100%;max-height:100%;display:block"></div>')
        else:
            hero = (f'<img src="{shot.as_uri()}" alt="" style="width:100%;height:100%;object-fit:cover;'
                    f'object-position:{focus};border-radius:18px;display:block">')
        return headline, f"{PREVIEW} · {badge}", hero, caption
    return build


slide_cover = capture(
    "cover-ceiling.png", "The count waits until your face is where a physio would put it", "position 2",
    "Otohome in the Lens Studio preview: position 2 of the Epley for the right ear. The ring sits on the ceiling where the "
    "face must point, its gap toward the ear being treated; 18 grains have settled, one for each second the face was on "
    "the ring and the head was still, and 12 seconds are left.", "50% 56%")
slide_floor = capture(
    "floor-step-4.png", "Position 4, the turn people miss alone, drawn where the face must point", "position 4",
    "Position 4 of the Epley, the roll to face the floor, which healthy adults doing it alone missed by 34 degrees on "
    "average (Callejas Pastor et al. 2023). The ring is placed along the guideline direction from wherever the head is, so "
    "it stays on target after the person lies down.", "50% 56%")
slide_replay = capture(
    "replay-step-4.png", "Twenty-five degrees short: nothing counts, the grains point the way",
    "planted path C2, replayed",
    "The planted path C2 replayed through the Lens at position 4 and frozen 30 seconds into a hold that never starts: the "
    "head is still but 25 degrees short of the target, the published average miss done alone. At that angle the ring is "
    "outside the view, so three grains point to it and the line says what to do; nothing has been counted. A plain timer "
    "would have finished the position by now.",
    "50% 62%")
slide_safety = capture(
    "safety-screen.png", "Before every session, the questions that stop it", "the first safety screen",
    "Before every session Otohome asks the questions the guideline and the clinical sources give for stopping a home "
    "Epley (devpost/clinical-spec.md, Part 2). A yes ends the session with the reason; no ring appears.",
    crop=(0.10, 0.33, 0.90, 0.95))
slide_record = capture(
    "record-card.png", "After the session, a record a physio can read", "the record card",
    "The record after a session in which every position was held: one quarter of the ring per position, placed where "
    "that position's ring was in the room, joined into one line; the drift row, which names the position and the "
    "degrees when the head drifted mid-hold; and when the next session is due. The record is kept between sessions.",
    crop=(0.08, 0.31, 0.88, 0.97))
slide_next = capture(
    "next-session-guide.png", "Next time, a guide where you drifted last time", "session 2, position 3",
    "Session 2 at position 3, the position where the head drifted most in session 1 (planted path C5). From the moment the "
    "position begins, a trail of grains leads toward its ring with the line \"Last time you drifted here.\" until the face "
    "is on the ring. The tolerances never change.", "50% 56%")


def find_session():
    """The analyzer's output folder for my recording: results/session/*-headpath, newest first."""
    if SESSION_DIR:
        return Path(SESSION_DIR)
    found = sorted((ROOT / "results" / "session").glob("*-headpath"), key=lambda p: p.stat().st_mtime, reverse=True)
    return found[0] if found else None


def slide_session():
    folder = find_session()
    if not folder or not (folder / "summary.json").exists():
        return None
    summ = json.loads((folder / "summary.json").read_text(encoding="utf-8"))
    rep = json.loads((folder / "replay.json").read_text(encoding="utf-8")) if (folder / "replay.json").exists() else None
    pm = {r["step"]: r for r in summ["published_measure"]["steps"]}
    pub = {r["step"]: r for r in json.loads((DEVPOST / "published-errors.json").read_text(encoding="utf-8"))["steps"]}
    x0, base, scale, group = 330, 470, 9.0, 250
    body = []
    four = pm.get(4, {})
    mine4 = four.get("paper_abs_error_deg")
    for i, step in enumerate((1, 2, 3, 4)):
        gx = x0 + i * group
        bars = [("me", pm.get(step, {}).get("paper_abs_error_deg"), C["stone"]),
                ("alone", pub[step]["alone_mean"], C["smoke"]),
                ("guided", pub[step]["guided_mean"], C["felt_deep"])]
        for j, (key, v, colour) in enumerate(bars):
            if v is None:
                continue
            h = min(v, 45) * scale
            x = gx + j * 62
            stroke = f' stroke="{C["stone_dim"]}" stroke-width="2"' if key == "guided" else ""
            body.append(f'<rect x="{x}" y="{base - h:.1f}" width="52" height="{h:.1f}" rx="4" fill="{colour}"{stroke}/>')
            body.append(f'<text x="{x + 26}" y="{base - h - 12:.1f}" text-anchor="middle" class="lab" '
                        f'font-weight="{600 if key == "me" else 400}">{v:.0f}</text>')
        body.append(f'<text x="{gx + 84}" y="{base + 44}" text-anchor="middle" class="lab">Position {step}</text>')
    body.append(f'<line x1="{x0 - 30}" x2="{x0 + 4 * group - 60}" y1="{base}" y2="{base}" stroke="{C["stone_dim"]}" stroke-width="2"/>')
    ky = base + 92
    body.append(f'<rect x="{x0}" y="{ky - 18}" width="26" height="22" rx="3" fill="{C["stone"]}"/><text x="{x0 + 38}" y="{ky}" class="lab">me, one session</text>'
                f'<rect x="{x0 + 260}" y="{ky - 18}" width="26" height="22" rx="3" fill="{C["smoke"]}"/><text x="{x0 + 298}" y="{ky}" class="lab">published, alone</text>'
                f'<rect x="{x0 + 540}" y="{ky - 18}" width="26" height="22" rx="3" fill="{C["felt_deep"]}" stroke="{C["stone_dim"]}" stroke-width="2"/><text x="{x0 + 578}" y="{ky}" class="lab">published, guided</text>')
    if mine4 is not None:
        body.append(f'<text x="0" y="200" class="big" font-size="150">{mine4:.0f}°</text>')
        body.append('<text x="6" y="250" class="lab">my error at position 4</text>')
    if rep:
        r4 = next((r for r in rep["steps"] if r["step"] == 4 and r.get("found")), None)
        if r4:
            body.append(f'<text x="6" y="300" class="lab dim">Otohome would have counted</text>'
                        f'<text x="6" y="332" class="lab dim">{r4["head_aware"]["counted_s"]:.0f} of my {r4["my_hold_s"]:.0f} seconds there</text>')
    rng = pub[4]["target_range_deg"]
    if mine4 is None:
        head = "My own Epley, measured"
    elif mine4 > rng:
        head = f"I followed the most-viewed video and missed position 4 by {mine4:.0f} degrees"
    else:
        head = f"I got position 4 within {mine4:.0f} degrees. Six in ten people alone do not"
    when = datetime.fromtimestamp((folder / "summary.json").stat().st_mtime).strftime("%d %B %Y").lstrip("0")
    return (head, f"My phone on my forehead (phyphox) · one session · {when}", svg("".join(body)),
            "My own head, recorded with a phone strapped to my forehead (phyphox) while I followed the most-viewed Epley video on "
            "YouTube, measured the way Callejas Pastor et al. 2023 measured theirs: the size of the head's rotation into each "
            "position against the guideline angle. One session of mine, beside the published means; it is not a study.")


SLIDES = [
    ("01-cover", slide_cover),
    ("02-the-miss", slide_errors),
    ("03-where-to-look", slide_targets),
    ("04-the-ring", slide_ring),
    ("05-the-count-waits", slide_drift),
    ("06-short-never-starts", slide_short),
    ("07-broken-rules-caught", slide_breaks),
    ("08-my-session", slide_session),
    ("09-timer-passes-wrong-holds", slide_timer),
    ("10-position-4", slide_floor),
    ("11-short-replayed", slide_replay),
    ("12-safety", slide_safety),
    ("13-record", slide_record),
    ("14-next-session", slide_next),
]
SESSION_DIR = None


def main(argv=None):
    from playwright.sync_api import sync_playwright
    global SESSION_DIR, OUT
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--session" in argv:
        i = argv.index("--session"); SESSION_DIR = argv[i + 1]; del argv[i:i + 2]
    if "--out" in argv:
        i = argv.index("--out"); OUT = Path(argv[i + 1]); del argv[i:i + 2]
    wanted = [s for s in SLIDES if not argv or any(s[0].startswith(a) for a in argv)]
    OUT.mkdir(parents=True, exist_ok=True)
    captions = {}
    cap_file = OUT / "captions.json"
    if cap_file.exists():
        captions = json.loads(cap_file.read_text(encoding="utf-8"))
    problems = []
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        browser = p.chromium.launch()
        pg = browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        for sid, fn in wanted:
            res = fn()
            if res is None:
                print("skipped", sid, "(no data yet)")
                continue
            headline, badge, hero, caption = res[:4]
            script = res[4] if len(res) > 4 else ""
            html = Path(tmp) / f"{sid}.html"
            html.write_text(page(headline, badge, hero, script), encoding="utf-8")
            pg.goto(html.as_uri())
            pg.evaluate("document.fonts.ready")
            pg.wait_for_timeout(250)
            over = pg.evaluate("""() => { const h = document.querySelector('h1').getBoundingClientRect();
              const hero = document.querySelector('.hero').getBoundingClientRect();
              return {h1: Math.round(h.bottom), hero: Math.round(hero.top), w: document.documentElement.scrollWidth,
                      ht: document.documentElement.scrollHeight}; }""")
            if over["h1"] > over["hero"] - 12 or over["w"] > W or over["ht"] > H:
                problems.append(f"{sid}: OVERFLOW {over}")
            pg.screenshot(path=str(OUT / f"{sid}.png"))
            captions[sid] = caption
            print("built", sid)
        browser.close()
    cap_file.write_text(json.dumps(dict(sorted(captions.items())), indent=1) + "\n", encoding="utf-8", newline="\n")
    lines = ["# Gallery", "", "Upload in this order. Each caption goes in the project page's caption field under its image.", ""]
    for sid, cap in sorted(captions.items()):
        lines += [f"## {sid}.png", "", cap, ""]
    (OUT / "README.md").write_text("\n".join(lines), encoding="utf-8", newline="\n")
    for pr in problems:
        print(pr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
