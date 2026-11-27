"""Builds Otohome's brand assets from one set of numbers.

  py -3 .design/build_assets.py        (needs Pillow: pip install Pillow)

Writes into .design/brand/:
  tokens.json            colours, type and sizes (the Lens and the pages read these)
  mark.svg, mark-small.svg, wordmark.svg, favicon PNGs
  ring-open.svg, ring-closed.svg, grain.svg
  lens/ring-open.png, ring-closed.png, grain.png   white on transparent, tinted in the Lens
  lens/grain-layout.json   where each of the 30 grains settles inside the ring
  record-sample.svg      the ring record drawn from a sample log
  icons/*.svg            line icons on one 24 unit grid

Everything geometric is drawn here in code. Illustrations are made separately
(art-direction.md) and photographs are real.
"""

from __future__ import annotations

import json
import math
import random
import re
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
BRAND = HERE / "brand"
LENS = BRAND / "lens"
ICONS = BRAND / "icons"

# ---------------------------------------------------------------- tokens

TOKENS = {
    "colour": {
        "felt": "#3A3B2E",          # the specimen cloth, refs/fish-otolith-sagitta-0.jpg
        "felt_deep": "#26271E",
        "stone": "#E6E8DC",         # the stone's highlight, lifted
        "stone_dim": "#A9AD9B",
        "smoke": "#83817B",         # the rings in refs/otolith-thin-section-2.jpg
        "calcein": "#93E866",       # the dye that marks a day in an ear stone: the count
        "calcein_deep": "#3F6B1E",  # the same hue for marks on a light ground
        "alizarin": "#FF6B5C",      # the other dye: stop and drift only
        "alizarin_soft": "#FF8A7A",
    },
    "type": {
        "family": "Lexend",
        "weights": {"light": 300, "regular": 400, "semibold": 600},
        "scale_ratio": 1.25,
        "web_base_px": 18,
        "lens_min_dmm": 32,
    },
    "ring": {
        "stroke_over_diameter": 0.2,     # the Landolt ring (ISO 8596)
        "gap_over_diameter": 0.2,
        "gap_deg_from_up": 45,           # toward the ear being treated: +45 right ear, -45 left ear
        "lens_diameter_cm": 32.0,        # at 150 cm: 12.2 degrees across, so a grain is 1.4 degrees long
        "lens_distance_cm": 150.0,
        "grains_per_second": 1,
        "grain_capacity": 30,
    },
    "motion": {"appear_ms": 200, "fade_ms": 250, "grain_settle_mm": 4, "loops": False},
}

C = TOKENS["colour"]


# ---------------------------------------------------------------- geometry

def ring_path(cx, cy, R, is_open=True):
    """An annulus with the Landolt proportions; open means a gap at the top as wide as the stroke."""
    s = 2 * R * TOKENS["ring"]["stroke_over_diameter"]
    r = R - s
    if not is_open:
        return (f"M{cx - R:.3f},{cy:.3f} A{R:.3f},{R:.3f} 0 1 1 {cx + R:.3f},{cy:.3f} "
                f"A{R:.3f},{R:.3f} 0 1 1 {cx - R:.3f},{cy:.3f} Z "
                f"M{cx - r:.3f},{cy:.3f} A{r:.3f},{r:.3f} 0 1 0 {cx + r:.3f},{cy:.3f} "
                f"A{r:.3f},{r:.3f} 0 1 0 {cx - r:.3f},{cy:.3f} Z")
    g = 2 * R * TOKENS["ring"]["gap_over_diameter"] / 2
    yo = cy - math.sqrt(R * R - g * g)
    yi = cy - math.sqrt(r * r - g * g)
    return (f"M{cx + g:.3f},{yo:.3f} A{R:.3f},{R:.3f} 0 1 1 {cx - g:.3f},{yo:.3f} "
            f"L{cx - g:.3f},{yi:.3f} A{r:.3f},{r:.3f} 0 1 0 {cx + g:.3f},{yi:.3f} Z")


def grain_points(length, variant=0):
    """A long hexagon, the outline of an ear crystal. One clean shape: at the size it is seen, a grain
    drawn a little unevenly reads as a rendering fault, not as a hand."""
    w = length * 0.5
    tip = length * 0.26
    return [(-length / 2, 0.0), (-length / 2 + tip, -w / 2), (length / 2 - tip, -w / 2),
            (length / 2, 0.0), (length / 2 - tip, w / 2), (-length / 2 + tip, w / 2)]


def rounded_polygon_path(points, radius):
    """SVG path of a polygon with its corners rounded by quadratic curves."""
    n = len(points)
    parts = []
    for i in range(n):
        p0, p1, p2 = points[i - 1], points[i], points[(i + 1) % n]
        def toward(a, b, d):
            dx, dy = b[0] - a[0], b[1] - a[1]
            m = math.hypot(dx, dy)
            k = min(d, m / 2) / m
            return (a[0] + dx * k, a[1] + dy * k)
        a = toward(p1, p0, radius)
        b = toward(p1, p2, radius)
        parts.append(("M" if i == 0 else "L") + f"{a[0]:.3f},{a[1]:.3f}")
        parts.append(f"Q{p1[0]:.3f},{p1[1]:.3f} {b[0]:.3f},{b[1]:.3f}")
    return " ".join(parts) + " Z"


def grain_path(cx, cy, length, rot_deg=0.0, variant=0):
    a = math.radians(rot_deg)
    ca, sa = math.cos(a), math.sin(a)
    pts = [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in grain_points(length, variant)]
    return rounded_polygon_path(pts, length * 0.07)


def grain_layout(capacity=30):
    """Where each grain settles inside the ring's inner disc (radius 1, y up, centre 0,0).

    Lying grains on a staggered lattice with a clear gap all round, so they can be counted, kept only
    where the whole grain fits inside the disc: the rows follow the ring's inner curve. The 30 lowest
    places are used, lowest row first, each row filled from the middle outward. Returns the grain
    length and a list of {x, y, rot_deg, variant}.
    """
    margin = 0.06

    def places(length, y0):
        width = length * 0.5
        pitch_y, pitch_x = width * 1.30, length * 1.16
        out, k, y = [], 0, -1.0 + y0
        while y < 1.0:
            x = -3.0 * pitch_x + ((pitch_x / 2) if k % 2 else 0.0)
            while x < 2.0:
                corners = [(x + dx, y + dy) for dx, dy in ((-length / 2, 0), (length / 2, 0),
                           (-length * 0.24, width / 2), (length * 0.24, width / 2),
                           (-length * 0.24, -width / 2), (length * 0.24, -width / 2))]
                if all(math.hypot(cx, cy) <= 1.0 - margin for cx, cy in corners):
                    out.append((round(y, 5), round(x, 5), k))
                x += pitch_x
            y += pitch_y
            k += 1
        return out

    best = None
    length = 0.50
    while length > 0.18 and best is None:
        for step in range(0, 14):
            y0 = margin + length * 0.25 + step * length * 0.02
            cand = sorted(places(length, y0))
            if len(cand) >= capacity:
                lowest = cand[:capacity]
                score = (max(c[0] for c in lowest), cand[0][0])       # lowest top surface, then lowest first grain
                if best is None or score < best[0]:
                    best = (score, length, cand)
        length -= 0.005
    _, length, cand = best
    rows = {}
    for y, x, k in cand:
        rows.setdefault(y, []).append(x)
    grains = []
    for y in sorted(rows):
        for x in sorted(rows[y], key=lambda v: (round(abs(v), 3), v)):      # middle first, then outward
            if len(grains) < capacity:
                grains.append({"x": round(x, 4), "y": round(y, 4), "rot_deg": 0.0, "variant": 0})
    return round(length, 4), grains


# ---------------------------------------------------------------- SVG pieces

def svg(view, body, extra=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" {extra}>'
            f"{body}</svg>\n")


def ring_with_grains(cx, cy, R, count, ring_colour, grain_colour, is_open=True, gap_deg=None):
    """The device: the ring and the first count grains of its pile. SVG y runs down.
    The gap sits gap_deg clockwise from up (toward the right ear by default); the grains stay level."""
    length, grains = grain_layout()
    r_in = R * (1 - 2 * TOKENS["ring"]["stroke_over_diameter"])
    gap_deg = TOKENS["ring"]["gap_deg_from_up"] if gap_deg is None else gap_deg
    turn = f' transform="rotate({gap_deg} {cx} {cy})"' if is_open and gap_deg else ""
    out = [f'<path d="{ring_path(cx, cy, R, is_open)}" fill="{ring_colour}" fill-rule="evenodd"{turn}/>']
    for g in grains[:count]:
        out.append(f'<path d="{grain_path(cx + g["x"] * r_in, cy - g["y"] * r_in, length * r_in, g["rot_deg"], g["variant"])}" '
                   f'fill="{grain_colour}"/>')
    return "".join(out)


def build_mark():
    body = ring_with_grains(50, 50, 46, 7, C["calcein"], C["calcein"])
    (BRAND / "mark.svg").write_text(svg("0 0 100 100", body, 'role="img" aria-label="Otohome"'), encoding="utf-8", newline="\n")
    # Redrawn for 16 px: a heavier ring and one large grain.
    R, s = 44, 44 * 2 * 0.24
    r = R - s
    g = 2 * R * 0.24 / 2
    yo, yi = 50 - math.sqrt(R * R - g * g), 50 - math.sqrt(r * r - g * g)
    d = (f"M{50 + g:.2f},{yo:.2f} A{R},{R} 0 1 1 {50 - g:.2f},{yo:.2f} L{50 - g:.2f},{yi:.2f} "
         f"A{r:.2f},{r:.2f} 0 1 0 {50 + g:.2f},{yi:.2f} Z")
    small = (f'<rect width="100" height="100" rx="22" fill="{C["felt"]}"/>'
             f'<path d="{d}" fill="{C["calcein"]}" transform="rotate({TOKENS["ring"]["gap_deg_from_up"]} 50 50)"/>'
             f'<path d="{grain_path(50, 60, 30, 0, 1)}" fill="{C["calcein"]}"/>')
    (BRAND / "mark-small.svg").write_text(svg("0 0 100 100", small, 'role="img" aria-label="Otohome"'), encoding="utf-8", newline="\n")


def build_wordmark():
    raw = (BRAND / "wordmark-raw.svg").read_text(encoding="utf-8")
    view = re.search(r'viewBox="([^"]+)"', raw).group(1)
    paths = re.findall(r'<path id="(g\d+)" data-char="(.)" d="([^"]+)"', raw)
    out = []
    for gid, ch, d in paths:
        if gid == "g0":
            nums = [float(v) for v in re.findall(r"-?\d+\.?\d*", d)]
            xs, ys = nums[0::2], nums[1::2]
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
            R = (max(xs) - min(xs)) / 2
            r_in = R * (1 - 2 * TOKENS["ring"]["stroke_over_diameter"])
            gap = TOKENS["ring"]["gap_deg_from_up"]
            out.append(f'<path id="g0" data-char="o" d="{ring_path(cx, cy, R, True)}" fill="{C["calcein"]}" '
                       f'transform="rotate({gap} {cx:.2f} {cy:.2f})"/>')
        else:
            out.append(f'<path id="{gid}" data-char="{ch}" d="{d}"/>')
    note = ("<!-- Lexend SemiBold. The first o is redrawn as the eye chart's ring: stroke and gap one fifth of the "
            "diameter, gap toward the upper right. -->")
    for name, ink in (("wordmark.svg", C["stone"]), ("wordmark-on-stone.svg", C["felt_deep"])):
        text = svg(view, note + "".join(out), f'role="img" aria-label="otohome" fill="{ink}"')
        if name.endswith("on-stone.svg"):
            text = text.replace(C["calcein"], C["calcein_deep"])
        (BRAND / name).write_text(text, encoding="utf-8", newline="\n")


def build_ring_svgs():
    for name, is_open in (("ring-open.svg", True), ("ring-closed.svg", False)):
        (BRAND / name).write_text(svg("0 0 100 100", f'<path d="{ring_path(50, 50, 48, is_open)}" '
                                      f'fill="{C["calcein"]}" fill-rule="evenodd"/>'), encoding="utf-8", newline="\n")
    for stale in BRAND.glob("grain-*.svg"):
        stale.unlink()
    (BRAND / "grain.svg").write_text(
        svg("-55 -30 110 60", f'<path d="{grain_path(0, 0, 100, 0, 0)}" fill="{C["calcein"]}"/>'), encoding="utf-8", newline="\n")


# Where each position's arc sits in the record: where its ring sat in the room.
# Quadrants are numbered clockwise from the top: 0 upper right, 1 lower right, 2 lower left, 3 upper left.
QUADRANT = {"right": {1: 1, 2: 0, 3: 3, 4: 2}, "left": {1: 2, 2: 3, 3: 0, 4: 1}}


def record_svg(days, size=400, side="right"):
    """The ring record: one ring per session, three rings a day, growing outward.

    days: list of days, each a list of sessions; a session is {"held": [bool]*4, "drift": position or None}.
    Each ring is whole. A position's quarter of it sits where that position's ring sat in the room
    (right ear: 1 lower right, 2 upper right, 3 upper left, 4 lower left). A drifted quarter is drawn in
    alizarin with a break; a position not reached is dotted. The rings follow one lopsided outline, like
    the growth rings of an ear stone.
    """
    cx = cy = size / 2
    phase1, phase2 = 0.9, 2.3

    def radius(base, theta):
        return base * (1 + 0.055 * math.cos(theta - phase1) + 0.03 * math.cos(2 * theta + phase2))

    def arc(base, a0, a1, colour, width, dash=None):
        steps = 24
        pts = []
        for i in range(steps + 1):
            t = math.radians(a0 + (a1 - a0) * i / steps)
            r = radius(base, t)
            pts.append(f"{cx + r * math.sin(t):.2f},{cy - r * math.cos(t):.2f}")
        extra = f' stroke-dasharray="{dash}"' if dash else ""
        return (f'<polyline points="{" ".join(pts)}" fill="none" stroke="{colour}" stroke-width="{width}" '
                f'stroke-linecap="round" stroke-linejoin="round"{extra}/>')

    out = []
    total = sum(len(d) for d in days)
    base, k = size * 0.085, 0
    for day in days:
        for session in day:
            k += 1
            latest = k == total
            width = size * (0.016 if latest else 0.011)
            ink = C["stone"] if latest else C["stone_dim"]
            for position in (1, 2, 3, 4):
                q = QUADRANT[side][position]
                a0, a1 = q * 90, (q + 1) * 90
                if not session["held"][position - 1]:
                    out.append(arc(base, a0 + 5, a1 - 5, C["stone_dim"], width * 0.9, f"{size * 0.002:.2f} {size * 0.026:.2f}"))
                elif session.get("drift") == position:
                    mid = (a0 + a1) / 2
                    out.append(arc(base, a0 + 4, mid - 6, C["alizarin"], width * 1.15))
                    out.append(arc(base, mid + 6, a1 - 4, C["alizarin"], width * 1.15))
                else:
                    out.append(arc(base, a0, a1, ink, width))
            base += size * 0.034
        base += size * 0.014
    label_r = base + size * 0.02
    for position in (1, 2, 3, 4):
        t = math.radians(QUADRANT[side][position] * 90 + 45)
        out.append(f'<text x="{cx + label_r * math.sin(t):.1f}" y="{cy - label_r * math.cos(t) + size * 0.022:.1f}" '
                   f'text-anchor="middle" font-family="Lexend, sans-serif" font-size="{size * 0.064:.1f}" '
                   f'font-weight="400" fill="{C["stone_dim"]}">{position}</text>')
    return svg(f"0 0 {size} {size}", "".join(out), 'role="img" aria-label="Session record"')


SAMPLE_LOG = [
    [{"held": [True, True, True, True], "drift": 4}, {"held": [True, True, True, True], "drift": 4},
     {"held": [True, True, True, False], "drift": None}],
    [{"held": [True, True, True, True], "drift": 3}, {"held": [True, True, True, True], "drift": None},
     {"held": [True, True, True, True], "drift": 4}],
    [{"held": [True, True, True, True], "drift": None}, {"held": [True, True, True, True], "drift": None}],
]


def build_icons():
    """Line icons on a 24 unit grid: 2.2 stroke, round caps and joins, corners from the grain's hexagon."""
    s = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'
    hexagon = "M4,12 L8,5.5 L16,5.5 L20,12 L16,18.5 L8,18.5 Z"
    # The open ring at its true weight: stroke a fifth of the width, gap toward the upper right or left.
    thick = 'fill="none" stroke="currentColor" stroke-width="3.6"'
    ring_right = "M18.20,8.35 A7.2,7.2 0 1 1 15.65,5.80"
    ring_left = "M5.80,8.35 A7.2,7.2 0 1 0 8.35,5.80"
    icons = {
        "record": f'<circle cx="12" cy="12" r="9" {s}/><circle cx="12" cy="12" r="5.4" {s}/><circle cx="12" cy="12" r="1.8" {s}/>',
        "count": f'<path d="{hexagon}" {s}/>',
        "stop": f'<path d="{hexagon}" {s}/><path d="M9.5,12 L14.5,12" {s}/>',
        "this-way": (f'<path d="M1.5,12 L2.8,9.8 L5.2,9.8 L6.5,12 L5.2,14.2 L2.8,14.2 Z" {s}/>'
                     f'<path d="M8.5,12 L10.2,9 L13.3,9 L15,12 L13.3,15 L10.2,15 Z" {s}/>'
                     f'<path d="M16.5,12 L18.4,8.2 L20.6,8.2 L22.5,12 L20.6,15.8 L18.4,15.8 Z" {s}/>'),
        "left-ear": f'<path d="{ring_left}" {thick}/>',
        "right-ear": f'<path d="{ring_right}" {thick}/>',
    }
    for stale in ICONS.glob("*.svg") if ICONS.exists() else []:
        stale.unlink()
    ICONS.mkdir(parents=True, exist_ok=True)
    for name, body in icons.items():
        (ICONS / f"{name}.svg").write_text(svg("0 0 24 24", body), encoding="utf-8", newline="\n")
    return sorted(icons)


# ---------------------------------------------------------------- PNG textures for the Lens

def polygon_png(points, size, pad, path):
    """White on transparent, supersampled. points are in a box centred on 0,0."""
    ss = 4
    w, h = size
    img = Image.new("L", (w * ss, h * ss), 0)
    d = ImageDraw.Draw(img)
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    scale = min((w - 2 * pad) / (max(xs) - min(xs)), (h - 2 * pad) / (max(ys) - min(ys))) * ss
    pts = [(w * ss / 2 + x * scale, h * ss / 2 + y * scale) for x, y in points]
    d.polygon(pts, fill=255)
    rr = 0.07 * (max(xs) - min(xs)) * scale
    d.line(pts + [pts[0]], fill=255, width=int(rr), joint="curve")
    alpha = img.resize((w, h), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    out.putalpha(alpha)
    out.save(path)


def ring_png(is_open, size, path):
    ss = 4
    n = size * ss
    img = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(img)
    R = n * 0.48
    s = 2 * R * TOKENS["ring"]["stroke_over_diameter"]
    c = n / 2
    d.ellipse([c - R, c - R, c + R, c + R], fill=255)
    d.ellipse([c - R + s, c - R + s, c + R - s, c + R - s], fill=0)
    if is_open:
        g = 2 * R * TOKENS["ring"]["gap_over_diameter"] / 2
        d.rectangle([c - g, 0, c + g, c], fill=0)
    alpha = img.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    out.putalpha(alpha)
    out.save(path)


def build_lens_textures():
    LENS.mkdir(parents=True, exist_ok=True)
    ring_png(True, 1024, LENS / "ring-open.png")
    ring_png(False, 1024, LENS / "ring-closed.png")
    for stale in LENS.glob("grain-*.png"):
        stale.unlink()
    polygon_png(grain_points(100), (256, 128), 6, LENS / "grain.png")
    length, grains = grain_layout()
    stroke = TOKENS["ring"]["stroke_over_diameter"]
    layout = {
        "about": ("Where each grain settles inside the ring. Coordinates are in units of the ring's inner radius "
                  "(inner radius = outer radius x (1 - 2 x stroke_over_diameter)), origin at the ring's centre, "
                  "x to the right, y up in the room (the grains are not turned with the ring's gap). Grain i appears when the hold timer passes i seconds, "
                  "and stays. length is the grain's long axis in the same units; its texture (grain.png) is 2:1. "
                  "Every grain is the same shape and lies level."),
        "stroke_over_diameter": stroke,
        "inner_radius_over_outer": round(1 - 2 * stroke, 4),
        "grain_length": length,
        "grains": grains,
    }
    (LENS / "grain-layout.json").write_text(json.dumps(layout, indent=1) + "\n", encoding="utf-8", newline="\n")
    # The same data for the browser mock-ups, which cannot fetch a file opened from disk.
    data = {"layout": layout, "tokens": TOKENS, "sampleLog": SAMPLE_LOG,
            "grainPolys": [[[round(x / 100, 4), round(y / 100, 4)] for x, y in grain_points(100)]]}
    (BRAND / "device-data.js").write_text("window.OTOHOME = " + json.dumps(data) + ";\n", encoding="utf-8", newline="\n")
    return length, len(grains)


def build_favicons():
    """Rasterise mark-small at the icon sizes (drawn here with PIL, same geometry)."""
    for px in (32, 180, 192, 512):
        ss = 4
        n = px * ss
        img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        felt = tuple(int(C["felt"][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
        green = tuple(int(C["calcein"][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
        d.rounded_rectangle([0, 0, n - 1, n - 1], radius=n * 0.22, fill=felt)
        R, c = n * 0.44, n / 2
        s = 2 * R * 0.24
        d.ellipse([c - R, c - R, c + R, c + R], fill=green)
        d.ellipse([c - R + s, c - R + s, c + R - s, c + R - s], fill=felt)
        g = 2 * R * 0.24 / 2
        a = math.radians(TOKENS["ring"]["gap_deg_from_up"])
        box = [(-g, -R - 2), (g, -R - 2), (g, 0), (-g, 0)]
        d.polygon([(c + x * math.cos(a) - y * math.sin(a), c + x * math.sin(a) + y * math.cos(a)) for x, y in box], fill=felt)
        pts = [(c + x * n / 100, n * 0.60 + y * n / 100) for x, y in grain_points(30, 1)]
        d.polygon(pts, fill=green)
        img.resize((px, px), Image.LANCZOS).save(BRAND / f"icon-{px}.png")


def main():
    BRAND.mkdir(parents=True, exist_ok=True)
    (BRAND / "tokens.json").write_text(json.dumps(TOKENS, indent=2) + "\n", encoding="utf-8", newline="\n")
    build_mark()
    build_wordmark()
    build_ring_svgs()
    (BRAND / "record-sample.svg").write_text(record_svg(SAMPLE_LOG), encoding="utf-8", newline="\n")
    (BRAND / "record-sample-log.json").write_text(json.dumps(SAMPLE_LOG, indent=1) + "\n", encoding="utf-8", newline="\n")
    icons = build_icons()
    length, count = build_lens_textures()
    build_favicons()
    print(f"tokens, mark, wordmark, rings, grain, record sample, {len(icons)} icons, favicons")
    print(f"grain layout: {count} grains, length {length} of the inner radius")


if __name__ == "__main__":
    main()
