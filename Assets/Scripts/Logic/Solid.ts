// The solid forms of the ring and the grain, and the brightness baked into them.
//
// A semicircular canal is a tube with one way out, and an ear crystal is a
// six-sided barrel with a point at each end (.design/brand/CHARTER.md, laws 1
// and 8). The ring is that tube and the grain is that crystal. Nothing here
// decides anything: the footprint of each form is the footprint of the flat
// texture it replaces, and tests/unit/solid.test.mjs holds it to that.
//
// This file is numbers only, with no Lens Studio type in it, so the test can
// read it. Draw.ts turns a form into a mesh and the ramp into a texture.
//
// Every form is built in the frame it is drawn in: x to the wearer's right, y
// up (the room's up for the ring and its grains, the view's up for the trail,
// which is fixed to the view), z toward the wearer.
//
// How a form is lit. There is no light in the scene and nothing is dark, since
// the display adds light and cannot darken (law 13). Each vertex carries one
// number, how far its surface faces a fixed direction that is up in the room
// and toward the wearer, and that number is a place on a small ramp of the
// form's colour. It is worked out once from the surface's own direction, so it
// belongs to the object and not to the view: turning the head changes nothing,
// and nothing shimmers or slides.
//
// The direction is 60 degrees above the line to the wearer. That is the way
// the upper of a grain's three showing facets faces, so the three sit 0, 60 and
// 120 degrees from it, and the brightness falls evenly with that angle: the
// upper one brightest, the one facing the wearer next, the lower one dimmest,
// in two steps of about the same size. Nearer the wearer's line and the upper
// and the front facet come out almost alike, and the grain reads as flat again.
//
// The dimmest is not dim. On a display that only adds light a darker surface is
// a more see-through one, so a deep shadow is a part of the form that is not
// there: against a bright room the shadowed inner rim of the tube dissolved,
// and in a small video a grain's lower facet fell away. The floor is therefore
// high, and the three facets are spread over all the room it leaves.

const DEG = Math.PI / 180;

/** Position 3, normal 3, texture0 2: the layout Draw.ts builds every mesh with. */
export const STRIDE = 8;

/** The dimmest a surface gets, as a share of the full colour. */
export const SHADE_FLOOR = 0.86;
/**
 * How far from the lit direction a surface is when it reaches the floor, in
 * degrees. It is the way a grain's lower facet faces, so that facet is the
 * dimmest thing drawn and anything turned further away is no dimmer.
 */
export const SHADE_FLOOR_DEG = 120;
/** The most the brightest surfaces lift toward white. */
export const SHADE_LIFT = 0.15;
/** Columns of the ramp. One per level an 8-bit channel can show across it. */
export const RAMP_STEPS = 256;

/** A mesh as plain numbers: interleaved vertices and a triangle list. */
export interface SolidForm {
  vertices: number[];
  indices: number[];
  /**
   * The first vertex of the tube's two cut faces. Every vertex before it is
   * shaded by the way its surface faces; these are not (see CUT_FACING). A form
   * with no cut faces carries its vertex count here.
   */
  cutFrom: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(v: number): number {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}

/** The fixed direction the forms are lit from, in each form's own frame. */
const LIGHT_UP = Math.sin(60 * DEG);
const LIGHT_NEAR = Math.cos(60 * DEG);

/**
 * How far a surface faces the lit direction, from its normal: 1 facing it
 * squarely, 0.75 facing the wearer squarely, 0.5 side on, and under 0.07 for an
 * underside. This is the number each vertex carries, as a place along the ramp.
 */
export function facing(nx: number, ny: number, nz: number): number {
  return clamp01(0.5 + 0.5 * (ny * LIGHT_UP + nz * LIGHT_NEAR));
}

/**
 * What the two cut faces of the open tube carry in place of their own facing:
 * that of a surface facing the wearer squarely, which is the front of the tube
 * itself. A cut face is flat and lies almost along the line of sight, so from
 * the head it is a sliver a few pixels wide beside the tube's front. Shaded by
 * its own direction, one of the two came out near the floor: a thin dark
 * stair-stepped edge on the gap. With the front's own brightness the sliver is
 * part of the front, and the gap's edge is the edge of the tube.
 */
export const CUT_FACING = facing(0, 0, 1);

/** Where on the ramp a facing value sits, kept on the centres of its columns. */
export function rampU(s: number): number {
  return (0.5 + clamp01(s) * (RAMP_STEPS - 1)) / RAMP_STEPS;
}

/**
 * The colour at one place on the ramp, as three shares of 1.
 *
 * The colour falls evenly with the angle between the surface and the lit
 * direction: all of itself on a surface facing that direction squarely, down
 * to SHADE_FLOOR of itself on one turned SHADE_FLOOR_DEG away, and no further
 * for one turned further. The surfaces that face more upward than a surface
 * facing the wearer also lift toward white, by at most SHADE_LIFT. The lift is
 * broad and low: the top of a slope, not a glint.
 */
export function rampColour(full: readonly number[], s: number): number[] {
  const t = 2 * clamp01(s) - 1;
  const awayDeg = Math.acos(t) / DEG;
  const level = 1 - (1 - SHADE_FLOOR) * clamp01(awayDeg / SHADE_FLOOR_DEG);
  const lift = SHADE_LIFT * smooth((t - LIGHT_NEAR) / (1 - LIGHT_NEAR));
  const out: number[] = [];
  for (let c = 0; c < 3; c += 1) {
    const lit = full[c] * level;
    out.push(lit + (1 - lit) * lift);
  }
  return out;
}

/**
 * The ramp as bytes, RGBA, one row of RAMP_STEPS columns. The rounding is held
 * inside the two limits, so no byte is below the floor or above the lift.
 */
export function rampBytes(full: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < RAMP_STEPS; i += 1) {
    const rgb = rampColour(full, i / (RAMP_STEPS - 1));
    for (let c = 0; c < 3; c += 1) {
      const whole = full[c] * 255;
      const lowest = Math.ceil(whole * SHADE_FLOOR - 1e-6);
      const highest = Math.floor(whole + (255 - whole) * SHADE_LIFT + 1e-6);
      out.push(Math.max(lowest, Math.min(highest, Math.round(rgb[c] * 255))));
    }
    out.push(255);
  }
  return out;
}

function put(
  vertices: number[],
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
): number {
  const index = vertices.length / STRIDE;
  vertices.push(x, y, z, nx, ny, nz, rampU(facing(nx, ny, nz)), 0.5);
  return index;
}

/** Stations between a cut end and the first evenly spaced one. */
const END_STEPS = 2;

/**
 * The canal: a torus, whole, or with a slot cut through it.
 *
 * `ringRadius` is the circle the tube's centre follows and `tubeRadius` the
 * tube's own, so the ring is 2 x (ringRadius + tubeRadius) across and
 * 2 x tubeRadius deep. A `gapHalfWidth` above zero cuts a slot of twice that
 * width, with flat ends parallel to the slot's centre line, which is the gap of
 * the eye chart's ring: as wide as the stroke, with square ends. The slot points
 * `gapFromUpDeg` from up, positive toward the wearer's right. Zero or less
 * leaves the ring whole.
 *
 * The gap is turned into the form rather than the form being turned when it is
 * drawn, because the brightness is worked out from each surface's direction in
 * the room, and a form turned afterwards would carry its light round with it.
 *
 * `around` is how many stations a whole circle has and `sides` how many the
 * tube's own section has. Both sections put a vertex on the outer and the inner
 * rim, so the outline seen from the front is the flat ring's to the width of a
 * chord.
 */
export function tubeForm(
  ringRadius: number,
  tubeRadius: number,
  gapHalfWidth: number,
  gapFromUpDeg: number,
  around: number,
  sides: number,
): SolidForm {
  const vertices: number[] = [];
  const indices: number[] = [];
  const whole = gapHalfWidth <= 0;

  // Built gap up, then turned about z. A positive gapFromUpDeg is clockwise as
  // the wearer sees it, which is a negative turn about the axis that points at
  // them.
  const turn = -gapFromUpDeg * DEG;
  const cosT = Math.cos(turn);
  const sinT = Math.sin(turn);
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number =>
    put(
      vertices,
      x * cosT - y * sinT,
      x * sinT + y * cosT,
      z,
      nx * cosT - ny * sinT,
      nx * sinT + ny * cosT,
      nz,
    );

  // b is the angle round the ring from the gap's centre line, counter-clockwise
  // as the wearer sees it. f is the angle round the tube: 0 on the outer rim,
  // a quarter turn facing the wearer, a half turn on the inner rim.
  const onTube = (b: number, f: number): number => {
    const reach = ringRadius + tubeRadius * Math.cos(f);
    return add(
      -reach * Math.sin(b),
      reach * Math.cos(b),
      tubeRadius * Math.sin(f),
      -Math.cos(f) * Math.sin(b),
      Math.cos(f) * Math.cos(b),
      Math.sin(f),
    );
  };

  const step = (2 * Math.PI) / around;
  const tubeAngle = (j: number): number => (j * 2 * Math.PI) / sides;

  // Each station is one angle round the ring for each side of the tube. A
  // station on a cut end is not one angle: the flat end meets the outer rim
  // nearer the gap's centre line than it meets the inner rim.
  const stations: number[][] = [];
  if (whole) {
    for (let k = 0; k < around; k += 1) {
      const row: number[] = [];
      for (let j = 0; j < sides; j += 1) {
        row.push(k * step);
      }
      stations.push(row);
    }
  } else {
    const cut: number[] = [];
    for (let j = 0; j < sides; j += 1) {
      cut.push(Math.asin(gapHalfWidth / (ringRadius + tubeRadius * Math.cos(tubeAngle(j)))));
    }
    const deepest = Math.asin(gapHalfWidth / (ringRadius - tubeRadius));
    // The first even station clears the deepest part of the cut by half a step.
    const first = Math.ceil(deepest / step + 0.5);
    const even = first * step;
    for (let i = 0; i < END_STEPS; i += 1) {
      const row: number[] = [];
      for (let j = 0; j < sides; j += 1) {
        row.push(cut[j] + ((even - cut[j]) * i) / END_STEPS);
      }
      stations.push(row);
    }
    for (let k = first; k <= around - first; k += 1) {
      const row: number[] = [];
      for (let j = 0; j < sides; j += 1) {
        row.push(k * step);
      }
      stations.push(row);
    }
    for (let i = END_STEPS - 1; i >= 0; i -= 1) {
      const row: number[] = [];
      for (let j = 0; j < sides; j += 1) {
        row.push(2 * Math.PI - (cut[j] + ((even - cut[j]) * i) / END_STEPS));
      }
      stations.push(row);
    }
  }

  const grid: number[][] = [];
  for (let s = 0; s < stations.length; s += 1) {
    const row: number[] = [];
    for (let j = 0; j < sides; j += 1) {
      row.push(onTube(stations[s][j], tubeAngle(j)));
    }
    grid.push(row);
  }

  // Counter-clockwise seen from outside: round the ring, then round the tube.
  // Between two even stations the four corners lie flat. Beside a cut end they
  // do not, and a twisted quad folds one of two ways: as a ridge or as a
  // valley. It is split along the ridge, because a valley on the rim would put
  // one of its halves in front of the other for an eye off to the side.
  const at = (v: number, c: number): number => vertices[v * STRIDE + c];
  const spans = whole ? stations.length : stations.length - 1;
  for (let s = 0; s < spans; s += 1) {
    const next = (s + 1) % stations.length;
    for (let j = 0; j < sides; j += 1) {
      const k = (j + 1) % sides;
      const a = grid[s][j];
      const b = grid[next][j];
      const c = grid[s][k];
      const d = grid[next][k];
      const abx = at(b, 0) - at(a, 0);
      const aby = at(b, 1) - at(a, 1);
      const abz = at(b, 2) - at(a, 2);
      const acx = at(c, 0) - at(a, 0);
      const acy = at(c, 1) - at(a, 1);
      const acz = at(c, 2) - at(a, 2);
      const above =
        (aby * acz - abz * acy) * (at(d, 0) - at(a, 0)) +
        (abz * acx - abx * acz) * (at(d, 1) - at(a, 1)) +
        (abx * acy - aby * acx) * (at(d, 2) - at(a, 2));
      if (above > 1e-9) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  let cutFrom = -1;
  if (!whole) {
    // The two flat ends, each a fan from where the tube's centre line meets the
    // cut. Their vertices are their own and keep the end's own direction, which
    // is what says which way the face is wound. Their brightness is not worked
    // out from it: both carry CUT_FACING.
    const cutU = rampU(CUT_FACING);
    const addCut = (x: number, y: number, z: number, nx: number): number => {
      const index = add(x, y, z, nx, 0, 0);
      vertices[index * STRIDE + 6] = cutU;
      return index;
    };
    cutFrom = vertices.length / STRIDE;
    const middle = Math.sqrt(ringRadius * ringRadius - gapHalfWidth * gapHalfWidth);
    const last = stations.length - 1;
    for (let end = 0; end < 2; end += 1) {
      const side = end === 0 ? -1 : 1;
      const station = end === 0 ? 0 : last;
      const centre = addCut(side * gapHalfWidth, middle, 0, -side);
      const rim: number[] = [];
      for (let j = 0; j < sides; j += 1) {
        const b = stations[station][j];
        const f = tubeAngle(j);
        const reach = ringRadius + tubeRadius * Math.cos(f);
        rim.push(addCut(-reach * Math.sin(b), reach * Math.cos(b), tubeRadius * Math.sin(f), -side));
      }
      for (let j = 0; j < sides; j += 1) {
        const k = (j + 1) % sides;
        if (end === 0) {
          indices.push(centre, rim[j], rim[k]);
        } else {
          indices.push(centre, rim[k], rim[j]);
        }
      }
    }
  }

  return {
    vertices: vertices,
    indices: indices,
    cutFrom: cutFrom < 0 ? vertices.length / STRIDE : cutFrom,
  };
}

/**
 * The ear crystal: a six-sided barrel lying on its side, with a six-sided point
 * at each end.
 *
 * `length` is tip to tip along x and `height` is the outline's height, which is
 * the barrel's section corner to corner: a corner is up and a corner is down, so
 * a flat facet faces the wearer and three of the barrel's six show. `flat` is
 * how long the barrel is between its two points, which is the flat top edge of
 * the outline. Seen from the front the outline is the long hexagon of grain.png.
 *
 * Every facet has its own vertices and its own direction, so each is one even
 * brightness and the edges between them are sharp, as a crystal's are.
 */
export function crystalForm(length: number, height: number, flat: number): SolidForm {
  const vertices: number[] = [];
  const indices: number[] = [];
  const tip = length / 2;
  const shoulder = flat / 2;
  const corner = height / 2;
  const point = tip - shoulder;
  const inner = corner * Math.cos(30 * DEG);
  const slope = Math.sqrt(inner * inner + point * point);

  // The section's corners, by angle from the wearer's direction toward up. The
  // first facet runs from 30 degrees below to 30 above: the one facing the
  // wearer.
  const cornerY = (m: number): number => corner * Math.sin((-30 + 60 * m) * DEG);
  const cornerZ = (m: number): number => corner * Math.cos((-30 + 60 * m) * DEG);

  for (let m = 0; m < 6; m += 1) {
    const y0 = cornerY(m);
    const z0 = cornerZ(m);
    const y1 = cornerY(m + 1);
    const z1 = cornerZ(m + 1);
    const outY = Math.sin(60 * m * DEG);
    const outZ = Math.cos(60 * m * DEG);

    // The barrel's facet.
    const a = put(vertices, -shoulder, y0, z0, 0, outY, outZ);
    const b = put(vertices, shoulder, y0, z0, 0, outY, outZ);
    const c = put(vertices, shoulder, y1, z1, 0, outY, outZ);
    const d = put(vertices, -shoulder, y1, z1, 0, outY, outZ);
    indices.push(a, b, d, b, c, d);

    // The same side of each point. Its direction leans along the barrel by how
    // steep the point is.
    const alongX = inner / slope;
    const across = point / slope;
    const r0 = put(vertices, shoulder, y0, z0, alongX, outY * across, outZ * across);
    const r1 = put(vertices, tip, 0, 0, alongX, outY * across, outZ * across);
    const r2 = put(vertices, shoulder, y1, z1, alongX, outY * across, outZ * across);
    indices.push(r0, r1, r2);
    const l0 = put(vertices, -shoulder, y0, z0, -alongX, outY * across, outZ * across);
    const l1 = put(vertices, -shoulder, y1, z1, -alongX, outY * across, outZ * across);
    const l2 = put(vertices, -tip, 0, 0, -alongX, outY * across, outZ * across);
    indices.push(l0, l1, l2);
  }

  return { vertices: vertices, indices: indices, cutFrom: vertices.length / STRIDE };
}

/** How many triangles a form draws. */
export function triangleCount(form: SolidForm): number {
  return form.indices.length / 3;
}
