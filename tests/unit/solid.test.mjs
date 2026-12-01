// Checks the solid forms of the ring and the grain against the flat textures
// they replace, and the brightness baked into them against its two limits.
//
//   node tests/unit/solid.test.mjs
//
// Six checks, in order:
//   1. Each form is a closed solid wound outward: every edge is shared by
//      exactly two triangles running opposite ways, and the volume is positive.
//   2. The sizes are devpost/visual-spec.md's own: the ring 32 cm across with a
//      6.4 cm tube, a 19.2 cm opening and a 6.4 cm slot, 6.4 cm deep; the grain
//      2.93 cm long.
//   3. Seen from the head, 1.5 m away along the ring's own axis, the outline of
//      each form is the outline of its texture: ring-open.png, ring-closed.png
//      and grain.png, to within a pixel or two of the preview.
//   4. The left ear's ring is the right ear's, mirrored, and both are the
//      gap-up ring turned 45 degrees.
//   5. Nothing can sort wrongly. The Lens draws these forms with no depth test,
//      so that the preview's room can never hide the ring. That is only right
//      if no surface facing the eye lies in front of another one, so this
//      counts, from the head, from each eye and from well to either side, the
//      places where two of them overlap. There must be none: within the ring,
//      within a grain, between neighbouring grains, and between a grain and
//      the ring.
//   6. The ramp never goes below 86% of the full colour or more than 15% of
//      the way to white, and rises all the way along. The floor is high
//      because the display only adds light, so a dim surface is a see-through
//      one: the dimmest Calcein drawn is (127, 200, 88) of 255. A grain's
//      lower facet is at the floor, and so is a surface facing straight
//      down. A grain's three showing facets are three steps, the upper
//      brightest and the lower dimmest, each at least 6.5% of the full colour
//      from the next. The tube's two cut faces are not shaded by the way they
//      face: both carry the brightness of the tube's own front.
//
// Exits non-zero on any mismatch.

import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  CUT_FACING,
  RAMP_STEPS,
  SHADE_FLOOR,
  SHADE_FLOOR_DEG,
  SHADE_LIFT,
  STRIDE,
  crystalForm,
  facing,
  rampBytes,
  rampColour,
  rampU,
  triangleCount,
  tubeForm,
} from "../../Assets/Scripts/Logic/Solid.ts";
import {
  GRAIN_LENGTH,
  GRAIN_SPOTS,
  INNER_RADIUS_OVER_OUTER,
  STROKE_OVER_DIAMETER,
} from "../../Assets/Scripts/Logic/GrainLayout.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// ---------------------------------------------------------------- the sizes

// devpost/visual-spec.md section 4: 32 cm across, 1.5 m from the head.
const RING_OUTER_CM = 32;
const RING_DISTANCE_CM = 150;
const GAP_FROM_UP_DEG = 45;
// How much of each texture its drawing spans, as Session.ts measures them.
const RING_TEX_SPAN = 0.9609;
const GRAIN_TEX_SPAN = 0.9648;
const GRAIN_FLAT_OVER_LENGTH = 0.492;
// The tessellation Session.ts asks for.
const TUBE_AROUND = 64;
const TUBE_SIDES = 16;

const STROKE_CM = RING_OUTER_CM * STROKE_OVER_DIAMETER;
const RING_RADIUS_CM = (RING_OUTER_CM - STROKE_CM) / 2;
const INNER_RADIUS_CM = (RING_OUTER_CM / 2) * INNER_RADIUS_OVER_OUTER;
const GRAIN_LEN_CM = GRAIN_LENGTH * INNER_RADIUS_CM;
const GRAIN_QUAD_W_CM = GRAIN_LEN_CM / GRAIN_TEX_SPAN;
const GRAIN_HEIGHT_CM = GRAIN_QUAD_W_CM / 2;

// The preview draws the 32 cm ring 512 pixels across in a 1740 pixel capture.
const PREVIEW_PX_PER_CM = 512 / RING_OUTER_CM;

const CALCEIN = [0.5765, 0.9098, 0.4];
const STONE = [0.902, 0.9098, 0.8627];

const tube = (gapFromUpDeg) =>
  tubeForm(
    RING_RADIUS_CM,
    STROKE_CM / 2,
    gapFromUpDeg === null ? 0 : STROKE_CM / 2,
    gapFromUpDeg === null ? 0 : gapFromUpDeg,
    TUBE_AROUND,
    TUBE_SIDES,
  );

const ringRight = tube(GAP_FROM_UP_DEG);
const ringLeft = tube(-GAP_FROM_UP_DEG);
const ringUp = tube(0);
const ringWhole = tube(null);
const crystal = crystalForm(GRAIN_LEN_CM, GRAIN_HEIGHT_CM, GRAIN_LEN_CM * GRAIN_FLAT_OVER_LENGTH);

// ---------------------------------------------------------------- reporting

let comparisons = 0;
let failures = 0;

function check(ok, text) {
  comparisons += 1;
  if (!ok) {
    failures += 1;
    console.log("  FAILED  " + text);
  }
}

function near(got, want, within, text) {
  check(Math.abs(got - want) <= within, text + " = " + got + ", expected " + want);
}

// ---------------------------------------------------------------- geometry

const position = (form, v) => [
  form.vertices[v * STRIDE],
  form.vertices[v * STRIDE + 1],
  form.vertices[v * STRIDE + 2],
];
const normal = (form, v) => [
  form.vertices[v * STRIDE + 3],
  form.vertices[v * STRIDE + 4],
  form.vertices[v * STRIDE + 5],
];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A form's triangles as three points each, moved by an offset. */
function trianglesOf(form, offset = [0, 0, 0]) {
  const out = [];
  for (let i = 0; i < form.indices.length; i += 3) {
    const tri = [];
    for (let k = 0; k < 3; k += 1) {
      const p = position(form, form.indices[i + k]);
      tri.push([p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]]);
    }
    out.push(tri);
  }
  return out;
}

/** Closed, and wound outward: checks 1. */
function checkSolid(name, form) {
  const key = (p) => p.map((c) => Math.round(c * 1e6)).join(",");
  const edges = new Map();
  let volume = 0;
  let against = 0;
  for (let i = 0; i < form.indices.length; i += 3) {
    const ids = [form.indices[i], form.indices[i + 1], form.indices[i + 2]];
    const p = ids.map((v) => position(form, v));
    volume += dot(p[0], cross(p[1], p[2])) / 6;
    // The face's own direction must agree with the direction its vertices
    // carry, which is the direction the brightness was worked out from.
    const face = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    for (const v of ids) {
      if (dot(face, normal(form, v)) <= 0) {
        against += 1;
      }
    }
    for (let k = 0; k < 3; k += 1) {
      const e = key(p[k]) + ">" + key(p[(k + 1) % 3]);
      edges.set(e, (edges.get(e) || 0) + 1);
    }
  }
  let open = 0;
  for (const [e, n] of edges) {
    const back = e.split(">").reverse().join(">");
    if (n !== 1 || edges.get(back) !== 1) {
      open += 1;
    }
  }
  check(open === 0, name + ": " + open + " edges are not shared by exactly two triangles");
  check(against === 0, name + ": " + against + " corners face against their own triangle");
  check(volume > 0, name + ": volume " + volume + " is not positive, so it is wound inward");
  return volume;
}

// ---------------------------------------------------------------- the eye

/**
 * Triangles as the eye sees them: each point carried along its line to the eye
 * onto the ring's own plane, and whether the triangle faces the eye.
 */
function seenFrom(eye, triangles) {
  const out = [];
  for (const tri of triangles) {
    const face = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]));
    const front = dot(face, sub(eye, tri[0])) > 0;
    const flat = tri.map((p) => {
      const k = eye[2] / (eye[2] - p[2]);
      return [eye[0] + (p[0] - eye[0]) * k, eye[1] + (p[1] - eye[1]) * k];
    });
    out.push({ p: flat, front: front });
  }
  return out;
}

/**
 * How many triangles cover each sample of a square grid. A sample on an edge
 * counts for neither side, so two triangles that only share an edge never
 * count twice.
 */
function cover(seen, halfCm, pxPerCm, onlyFront) {
  const size = Math.ceil(2 * halfCm * pxPerCm);
  const counts = new Uint8Array(size * size);
  const toPx = (c) => (c + halfCm) * pxPerCm;
  for (const t of seen) {
    if (onlyFront && !t.front) {
      continue;
    }
    const [a, b, c] = t.p;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-12) {
      continue;
    }
    const x0 = Math.max(0, Math.floor(toPx(Math.min(a[0], b[0], c[0])) - 1));
    const x1 = Math.min(size - 1, Math.ceil(toPx(Math.max(a[0], b[0], c[0])) + 1));
    const y0 = Math.max(0, Math.floor(toPx(Math.min(a[1], b[1], c[1])) - 1));
    const y1 = Math.min(size - 1, Math.ceil(toPx(Math.max(a[1], b[1], c[1])) + 1));
    for (let y = y0; y <= y1; y += 1) {
      const sy = (y + 0.5) / pxPerCm - halfCm;
      for (let x = x0; x <= x1; x += 1) {
        const sx = (x + 0.5) / pxPerCm - halfCm;
        const w0 = ((b[0] - a[0]) * (sy - a[1]) - (b[1] - a[1]) * (sx - a[0])) / area;
        const w1 = ((c[0] - b[0]) * (sy - b[1]) - (c[1] - b[1]) * (sx - b[0])) / area;
        const w2 = ((a[0] - c[0]) * (sy - c[1]) - (a[1] - c[1]) * (sx - c[0])) / area;
        if (w0 > 1e-9 && w1 > 1e-9 && w2 > 1e-9) {
          counts[y * size + x] += 1;
        }
      }
    }
  }
  return { size: size, counts: counts };
}

// ---------------------------------------------------------------- the textures

/** The alpha of an 8-bit RGBA or grey-and-alpha png, one byte per pixel. */
function readAlpha(path) {
  const b = readFileSync(path);
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  const depth = b[24];
  const type = b[25];
  if (depth !== 8 || (type !== 6 && type !== 4) || b[28] !== 0) {
    throw new Error(path + ": not an 8-bit png with alpha, not interlaced");
  }
  const bpp = type === 6 ? 4 : 2;
  const idat = [];
  let off = 8;
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    if (b.toString("ascii", off + 4, off + 8) === "IDAT") {
      idat.push(b.subarray(off + 8, off + 8 + len));
    }
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  let pos = 0;
  for (let y = 0; y < h; y += 1) {
    const filter = raw[pos];
    pos += 1;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? px[y * stride + x - bpp] : 0;
      const up = y > 0 ? px[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= bpp ? px[(y - 1) * stride + x - bpp] : 0;
      let add = 0;
      if (filter === 1) {
        add = left;
      } else if (filter === 2) {
        add = up;
      } else if (filter === 3) {
        add = (left + up) >> 1;
      } else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        add = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      px[y * stride + x] = (raw[pos + x] + add) & 255;
    }
    pos += stride;
  }
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    alpha[i] = px[i * bpp + bpp - 1];
  }
  return { w: w, h: h, alpha: alpha };
}

/**
 * How far the form's outline strays from the texture's, in centimetres: for
 * every texture pixel the two disagree on, its distance to the nearest pixel
 * of the other kind in the texture, which is its distance from the texture's
 * own edge. `quadW` and `quadH` are the size the texture is drawn at.
 */
function outlineGap(name, file, form, quadW, quadH) {
  const tex = readAlpha(join(ROOT, "Assets", "Textures", file));
  const pxPerCm = tex.w / quadW;
  const eye = [0, 0, RING_DISTANCE_CM];
  const seen = seenFrom(eye, trianglesOf(form));
  const inside = (x, y) => tex.alpha[y * tex.w + x] > 127;
  const covered = new Uint8Array(tex.w * tex.h);
  for (const t of seen) {
    const [a, b, c] = t.p;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-12) {
      continue;
    }
    const toX = (cm) => (cm + quadW / 2) * pxPerCm;
    const toY = (cm) => (quadH / 2 - cm) * pxPerCm;
    const x0 = Math.max(0, Math.floor(toX(Math.min(a[0], b[0], c[0])) - 1));
    const x1 = Math.min(tex.w - 1, Math.ceil(toX(Math.max(a[0], b[0], c[0])) + 1));
    const y0 = Math.max(0, Math.floor(toY(Math.max(a[1], b[1], c[1])) - 1));
    const y1 = Math.min(tex.h - 1, Math.ceil(toY(Math.min(a[1], b[1], c[1])) + 1));
    for (let y = y0; y <= y1; y += 1) {
      const sy = quadH / 2 - (y + 0.5) / pxPerCm;
      for (let x = x0; x <= x1; x += 1) {
        const sx = (x + 0.5) / pxPerCm - quadW / 2;
        const w0 = ((b[0] - a[0]) * (sy - a[1]) - (b[1] - a[1]) * (sx - a[0])) / area;
        const w1 = ((c[0] - b[0]) * (sy - b[1]) - (c[1] - b[1]) * (sx - b[0])) / area;
        const w2 = ((a[0] - c[0]) * (sy - c[1]) - (a[1] - c[1]) * (sx - c[0])) / area;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
          covered[y * tex.w + x] = 1;
        }
      }
    }
  }
  let differ = 0;
  let worst = 0;
  const reach = 24;
  for (let y = 0; y < tex.h; y += 1) {
    for (let x = 0; x < tex.w; x += 1) {
      const want = inside(x, y);
      if (want === (covered[y * tex.w + x] === 1)) {
        continue;
      }
      differ += 1;
      let nearest = reach;
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          const xx = x + dx;
          const yy = y + dy;
          const other = xx < 0 || yy < 0 || xx >= tex.w || yy >= tex.h ? false : inside(xx, yy);
          if (other !== want) {
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < nearest) {
              nearest = d;
            }
          }
        }
      }
      if (nearest > worst) {
        worst = nearest;
      }
    }
  }
  const worstCm = worst / pxPerCm;
  const worstPreviewPx = worstCm * PREVIEW_PX_PER_CM;
  check(
    worstPreviewPx <= 2,
    name + ": its outline is " + worstPreviewPx.toFixed(2) + " preview pixels from " + file + ", over 2",
  );
  return { file: file, differ: differ, worstCm: worstCm, worstPreviewPx: worstPreviewPx };
}

// ---------------------------------------------------------------- 1 and 2

console.log("each form is a closed solid, wound outward, at the spec's sizes");
{
  const vWhole = checkSolid("the whole ring", ringWhole);
  const vRight = checkSolid("the right ear's ring", ringRight);
  const vLeft = checkSolid("the left ear's ring", ringLeft);
  const vCrystal = checkSolid("the grain", crystal);

  // A torus holds 2 pi^2 R r^2. A faceted one holds a little less.
  const torus = 2 * Math.PI * Math.PI * RING_RADIUS_CM * (STROKE_CM / 2) * (STROKE_CM / 2);
  check(vWhole > torus * 0.96 && vWhole <= torus, "the whole ring holds " + vWhole + " cm3 of " + torus);
  check(vRight < vWhole && vRight > vWhole * 0.9, "the open ring holds " + vRight + " cm3");
  near(vLeft, vRight, 1e-6, "the left ring's volume against the right's");
  check(vCrystal > 0, "the grain holds " + vCrystal + " cm3");

  for (const [name, form] of [
    ["whole", ringWhole],
    ["right", ringRight],
    ["left", ringLeft],
  ]) {
    let outer = 0;
    let inner = Infinity;
    let front = -Infinity;
    let back = Infinity;
    for (let v = 0; v < form.vertices.length / STRIDE; v += 1) {
      const p = position(form, v);
      const r = Math.sqrt(p[0] * p[0] + p[1] * p[1]);
      outer = Math.max(outer, r);
      inner = Math.min(inner, r);
      front = Math.max(front, p[2]);
      back = Math.min(back, p[2]);
    }
    near(outer * 2, 32, 1e-9, "the " + name + " ring across, cm");
    near(inner * 2, 19.2, 1e-9, "the " + name + " ring's opening across, cm");
    near(front - back, 6.4, 1e-9, "the " + name + " ring's depth, cm");
    near(front + back, 0, 1e-9, "the " + name + " ring is centred on its plane");
  }

  // The slot: no part of the gap-up ring comes nearer its centre line than
  // half the stroke, on the gap's side, and its flat ends sit exactly there.
  let nearest = Infinity;
  for (let v = 0; v < ringUp.vertices.length / STRIDE; v += 1) {
    const p = position(ringUp, v);
    if (p[1] > 0) {
      nearest = Math.min(nearest, Math.abs(p[0]));
    }
  }
  near(nearest * 2, 6.4, 1e-9, "the slot's width, cm");

  let longest = 0;
  let tallest = 0;
  let deepest = 0;
  for (let v = 0; v < crystal.vertices.length / STRIDE; v += 1) {
    const p = position(crystal, v);
    longest = Math.max(longest, Math.abs(p[0]));
    tallest = Math.max(tallest, Math.abs(p[1]));
    deepest = Math.max(deepest, Math.abs(p[2]));
  }
  near(longest * 2, GRAIN_LEN_CM, 1e-9, "the grain's length, cm");
  near(GRAIN_LEN_CM, 2.93, 0.005, "which is the spec's 2.93 cm");
  near(tallest * 2, GRAIN_HEIGHT_CM, 1e-9, "the grain's height, cm");
  // A flat facet faces the wearer: the depth is the section flat to flat.
  near(deepest * 2, GRAIN_HEIGHT_CM * Math.cos(Math.PI / 6), 1e-9, "the grain's depth, cm");
  console.log(
    "  ok   the ring is 32 cm across, 6.4 cm deep, with a 19.2 cm opening and a 6.4 cm slot; the grain is " +
      (longest * 2).toFixed(2) +
      " by " +
      (tallest * 2).toFixed(2) +
      " by " +
      (deepest * 2).toFixed(2) +
      " cm",
  );
}

// ---------------------------------------------------------------- 3

console.log("seen from the head, each outline is its texture's");
{
  const ringQuad = RING_OUTER_CM / RING_TEX_SPAN;
  const gaps = [
    outlineGap("the open ring", "ring-open.png", ringUp, ringQuad, ringQuad),
    outlineGap("the whole ring", "ring-closed.png", ringWhole, ringQuad, ringQuad),
    outlineGap("the grain", "grain.png", crystal, GRAIN_QUAD_W_CM, GRAIN_HEIGHT_CM),
  ];
  for (const g of gaps) {
    console.log(
      "  ok   " +
        g.file +
        ": at most " +
        g.worstCm.toFixed(3) +
        " cm apart, " +
        g.worstPreviewPx.toFixed(2) +
        " of a preview pixel",
    );
  }
}

// ---------------------------------------------------------------- 4

console.log("the left ear's ring is the right ear's, mirrored");
{
  const n = ringRight.vertices.length / STRIDE;
  check(ringLeft.vertices.length === ringRight.vertices.length, "left and right differ in size");
  check(ringUp.vertices.length === ringRight.vertices.length, "gap-up and right differ in size");
  const c = Math.cos((GAP_FROM_UP_DEG * Math.PI) / 180);
  const s = Math.sin((GAP_FROM_UP_DEG * Math.PI) / 180);
  const have = (form) => {
    const set = new Set();
    for (let v = 0; v < form.vertices.length / STRIDE; v += 1) {
      set.add(position(form, v).map((x) => Math.round(x * 1e6)).join(","));
    }
    return set;
  };
  const left = have(ringLeft);
  let unmirrored = 0;
  let unturned = 0;
  let gapX = 0;
  let gapY = 0;
  for (let v = 0; v < n; v += 1) {
    const p = position(ringRight, v);
    if (!left.has([-p[0], p[1], p[2]].map((x) => Math.round(x * 1e6)).join(","))) {
      unmirrored += 1;
    }
    // The gap-up ring turned 45 degrees clockwise, as the wearer sees it.
    const u = position(ringUp, v);
    const turned = [u[0] * c + u[1] * s, -u[0] * s + u[1] * c, u[2]];
    if (Math.abs(turned[0] - p[0]) + Math.abs(turned[1] - p[1]) + Math.abs(turned[2] - p[2]) > 1e-9) {
      unturned += 1;
    }
    gapX += p[0];
    gapY += p[1];
  }
  check(unmirrored === 0, unmirrored + " points of the right ring have no mirror in the left");
  check(unturned === 0, unturned + " points of the right ring are not the gap-up ring turned");
  // The missing piece is up and to the wearer's right, so the rest of the ring
  // weighs down and to the left.
  check(gapX < 0 && gapY < 0, "the right ear's gap is not up and to the right");
  console.log("  ok   " + n + " points each, and the right ear's gap is upper right");
}

// ---------------------------------------------------------------- 5

console.log("no surface facing the eye lies in front of another");
{
  // The ring always faces the head, so the eye is always on or near its axis,
  // whether the ring is in the middle of the view or at its edge: turning the
  // head moves the picture, not the eye. The two eyes are 3.2 cm to either
  // side; the rest is margin.
  const eyes = [[0, 0, RING_DISTANCE_CM]];
  for (const d of [3.2, 8, 16]) {
    eyes.push([d, 0, RING_DISTANCE_CM], [-d, 0, RING_DISTANCE_CM]);
    eyes.push([0, d, RING_DISTANCE_CM], [0, -d, RING_DISTANCE_CM]);
    eyes.push([d, d, RING_DISTANCE_CM], [-d, -d, RING_DISTANCE_CM]);
  }
  const grains = [];
  for (const spot of GRAIN_SPOTS) {
    grains.push(...trianglesOf(crystal, [spot.x * INNER_RADIUS_CM, spot.y * INNER_RADIUS_CM, 0]));
  }
  let worst = 0;
  for (const [name, form] of [
    ["the whole ring with its 30 grains", ringWhole],
    ["the right ear's ring with its grains", ringRight],
    ["the left ear's ring with its grains", ringLeft],
  ]) {
    const all = trianglesOf(form).concat(grains);
    for (const eye of eyes) {
      const seen = cover(seenFrom(eye, all), 18, 40, true);
      let twice = 0;
      for (let i = 0; i < seen.counts.length; i += 1) {
        if (seen.counts[i] > 1) {
          twice += 1;
        }
      }
      worst = Math.max(worst, twice);
      check(
        twice === 0,
        name + " from eye " + eye.join(",") + ": " + twice + " places where two facing surfaces overlap",
      );
    }
  }
  console.log(
    "  ok   " + eyes.length + " eye positions up to 16 cm off the axis, three rings, " + worst + " overlaps",
  );
}

// ---------------------------------------------------------------- 6

console.log("the ramp stays inside its two limits");
{
  for (const [name, full] of [
    ["calcein", CALCEIN],
    ["stone", STONE],
  ]) {
    const bytes = rampBytes(full);
    check(bytes.length === RAMP_STEPS * 4, name + ": the ramp is " + bytes.length + " bytes");
    let lowest = 1;
    let lift = 0;
    let falls = 0;
    for (let i = 0; i < RAMP_STEPS; i += 1) {
      for (let c = 0; c < 3; c += 1) {
        const whole = full[c] * 255;
        const v = bytes[i * 4 + c];
        lowest = Math.min(lowest, v / whole);
        lift = Math.max(lift, (v - whole) / (255 - whole));
        if (i > 0 && v < bytes[(i - 1) * 4 + c]) {
          falls += 1;
        }
      }
      check(bytes[i * 4 + 3] === 255, name + ": column " + i + " is not opaque");
    }
    check(lowest >= SHADE_FLOOR - 1e-9, name + ": the dimmest is " + lowest + " of the full colour");
    check(lift <= SHADE_LIFT + 1e-9, name + ": the lift is " + lift + " of the way to white");
    check(falls === 0, name + ": the ramp falls " + falls + " times on the way up");

    // Straight down is the floor, and nothing that can be seen is below it.
    const under = rampColour(full, facing(0, -1, 0));
    near(under[1] / full[1], SHADE_FLOOR, 1e-9, name + ": an underside");
    // The floor is reached SHADE_FLOOR_DEG from the lit direction, and not
    // before: one degree nearer is still above it.
    const turned = (deg) => rampColour(full, 0.5 + 0.5 * Math.cos((deg * Math.PI) / 180));
    near(turned(SHADE_FLOOR_DEG)[1] / full[1], SHADE_FLOOR, 1e-9, name + ": at the floor's angle");
    check(
      turned(SHADE_FLOOR_DEG - 1)[1] / full[1] > SHADE_FLOOR + 1e-4,
      name + ": a surface a degree short of the floor's angle is already at the floor",
    );
    // Facing the lit direction squarely: the full colour, lifted all the way.
    const top = rampColour(full, 1);
    for (let c = 0; c < 3; c += 1) {
      near(top[c], full[c] + (1 - full[c]) * SHADE_LIFT, 1e-9, name + ": the brightest, channel " + c);
    }
    // Facing the wearer squarely: no lift, so the hue is the colour's own.
    const front = rampColour(full, facing(0, 0, 1));
    near(front[0] / full[0], front[2] / full[2], 1e-9, name + ": a surface facing the wearer keeps its hue");
    console.log(
      "  ok   " +
        name +
        ": from " +
        (lowest * 100).toFixed(1) +
        "% of the full colour to " +
        (lift * 100).toFixed(1) +
        "% of the way to white",
    );
  }

  // The dimmest Calcein the Lens draws, as the bytes of the ramp's first
  // column: about (130, 200, 92), where it was about (105, 159, 74).
  const dimmest = rampBytes(CALCEIN).slice(0, 3);
  check(
    dimmest[0] === 127 && dimmest[1] === 200 && dimmest[2] === 88,
    "the dimmest Calcein is (" + dimmest.join(", ") + "), expected (127, 200, 88)",
  );
  // The brightest is what it was before the floor was raised.
  const brightest = rampBytes(CALCEIN).slice((RAMP_STEPS - 1) * 4, (RAMP_STEPS - 1) * 4 + 3);
  check(
    brightest[0] === 163 && brightest[1] === 235 && brightest[2] === 124,
    "the brightest Calcein is (" + brightest.join(", ") + "), expected (163, 235, 124)",
  );

  // Every vertex sits on the centre of a ramp column or between two of them,
  // where the way its surface faces puts it. The two cut faces of an open ring
  // are the exception: they carry the brightness of a surface facing the
  // wearer, and they lie along the line of sight, flat in the ring's depth.
  let outside = 0;
  let cutVertices = 0;
  let cutWrong = 0;
  for (const form of [ringRight, ringLeft, ringWhole, crystal]) {
    for (let v = 0; v < form.vertices.length / STRIDE; v += 1) {
      const u = form.vertices[v * STRIDE + 6];
      const n = normal(form, v);
      if (u < 0.5 / RAMP_STEPS - 1e-12 || u > 1 - 0.5 / RAMP_STEPS + 1e-12) {
        outside += 1;
      }
      if (v >= form.cutFrom) {
        cutVertices += 1;
        if (Math.abs(u - rampU(CUT_FACING)) > 1e-12 || Math.abs(n[2]) > 1e-12) {
          cutWrong += 1;
        }
      } else if (Math.abs(u - rampU(facing(n[0], n[1], n[2]))) > 1e-12) {
        outside += 1;
      }
    }
  }
  check(outside === 0, outside + " vertices sit off the ramp, or not where their direction puts them");
  // Two faces to an open ring, each a centre and one point per side of the tube.
  check(
    cutVertices === 2 * 2 * (TUBE_SIDES + 1),
    cutVertices + " vertices on the cut faces, expected " + 2 * 2 * (TUBE_SIDES + 1),
  );
  check(
    ringWhole.cutFrom === ringWhole.vertices.length / STRIDE &&
      crystal.cutFrom === crystal.vertices.length / STRIDE,
    "the whole ring or the grain has a cut face",
  );
  check(cutWrong === 0, cutWrong + " cut-face vertices are not at the front's brightness");
  near(CUT_FACING, facing(0, 0, 1), 1e-12, "a cut face is as bright as a surface facing the wearer");
  console.log(
    "  ok   the gap's two cut faces, " +
      cutVertices / 2 +
      " vertices to a ring, are " +
      ((rampColour(CALCEIN, CUT_FACING)[1] / CALCEIN[1]) * 100).toFixed(1) +
      "% of the full colour, as the tube's front is",
  );

  // The three facets of a grain that show, top to bottom, and the tube's.
  const facet = (n) => {
    const rgb = rampColour(CALCEIN, facing(n[0], n[1], n[2]));
    return (rgb[1] / CALCEIN[1]) * 100;
  };
  const upper = facet([0, Math.sin(Math.PI / 3), Math.cos(Math.PI / 3)]);
  const front = facet([0, 0, 1]);
  const lower = facet([0, -Math.sin(Math.PI / 3), Math.cos(Math.PI / 3)]);
  check(
    upper - front >= 6.5 && front - lower >= 6.5,
    "the three facets are not three clear steps: " + upper + ", " + front + ", " + lower,
  );
  // The lower facet is the dimmest thing drawn, and it is exactly the floor.
  near(lower, SHADE_FLOOR * 100, 1e-9, "a grain's lower facet, in green");
  console.log(
    "  ok   a grain's three facets, in green: upper " +
      upper.toFixed(1) +
      "%, front " +
      front.toFixed(1) +
      "%, lower " +
      lower.toFixed(1) +
      "%",
  );
}

// ---------------------------------------------------------------- the count

const most = Math.max(
  // Done: the whole ring with all thirty grains.
  triangleCount(ringWhole) + GRAIN_SPOTS.length * triangleCount(crystal),
  // Moved: the open ring, every grain but the last, and the trail of three.
  triangleCount(ringRight) + (GRAIN_SPOTS.length - 1 + 3) * triangleCount(crystal),
);
console.log(
  "triangles: open ring " +
    triangleCount(ringRight) +
    ", whole ring " +
    triangleCount(ringWhole) +
    ", grain " +
    triangleCount(crystal) +
    ", at most " +
    most +
    " at once",
);

console.log("");
console.log(comparisons + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("the solid forms hold");
