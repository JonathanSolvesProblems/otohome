// Where the three trail grains sit, and how they are kept off the line of text.
//
// The trail is three grains in a short straight row from the centre of the
// view toward the ring (devpost/visual-spec.md 6). The line of text is fixed
// to the view below its centre (section 7). When the ring is down by the floor
// the trail runs downward, and at its full length its last grain all but
// touched the line. The line does not move, so the trail is drawn a little
// shorter instead: just short enough that every grain clears the line's band
// by one grain's height. The three stay evenly spaced and all one size.
//
// This file is numbers only, with no Lens Studio type in it, so
// tests/unit/trail.test.mjs can read it.
//
// Everything is in the view's own frame, at the distance the ring and the line
// are drawn at: x to the wearer's right, y up, centimetres.

const DEG = Math.PI / 180;

/** The three trail grains, in degrees from where the trail starts. */
export const TRAIL_DEG = [3, 5.5, 8];

/** The line sits this far below the centre of the view. */
export const LINE_BELOW_DEG = 9;

/** The line's type size, in dmm: millimetres as seen from one metre. */
export const LINE_DMM = 24;

/** The height of the line's em square at a distance, in centimetres. */
export function lineEmCm(distanceCm: number): number {
  return (LINE_DMM / 10) * (distanceCm / 100);
}

/** Where the line's centre is, below the centre of the view. */
export function lineCentreY(distanceCm: number): number {
  return -distanceCm * Math.tan(LINE_BELOW_DEG * DEG);
}

/**
 * The top of the line's band: the top of its em square, which stands a little
 * above the tallest letter.
 */
export function lineBandTop(distanceCm: number): number {
  return lineCentreY(distanceCm) + lineEmCm(distanceCm) / 2;
}

/**
 * The lowest a trail grain's centre may sit: its lower edge one grain's height
 * above the line's band.
 */
export function trailFloorY(distanceCm: number, grainHeightCm: number): number {
  return lineBandTop(distanceCm) + grainHeightCm + grainHeightCm / 2;
}

/**
 * The share of its full length the trail is drawn at. One, unless its last
 * grain would come nearer the line than trailFloorY allows, and then just
 * enough less that it does not.
 *
 * `fromY` is where the trail starts and `ny` the upward part of its direction,
 * which is a unit vector. The trail always starts above the line: at the
 * centre of the view, or within the first grain's distance of it.
 */
export function trailScale(
  fromY: number,
  ny: number,
  distanceCm: number,
  grainHeightCm: number,
): number {
  const reach = distanceCm * Math.tan(TRAIL_DEG[TRAIL_DEG.length - 1] * DEG);
  const floor = trailFloorY(distanceCm, grainHeightCm);
  const end = fromY + ny * reach;
  if (end >= floor || fromY <= floor) {
    return 1;
  }
  return (fromY - floor) / (fromY - end);
}

/**
 * The three grains' places, as [x, y] each: from (`fromX`, `fromY`) along the
 * unit direction (`nx`, `ny`), at the trail's three distances, shortened where
 * the line is in the way.
 *
 * The Lens asks every frame the trail is up, so it hands in `into`, a list of
 * pairs to write the places into, and gets that same list back: nothing is
 * made per frame. With no list handed in a new one is made, which is what a
 * test wants.
 */
export function trailSpots(
  fromX: number,
  fromY: number,
  nx: number,
  ny: number,
  distanceCm: number,
  grainHeightCm: number,
  into?: number[][],
): number[][] {
  const scale = trailScale(fromY, ny, distanceCm, grainHeightCm);
  const out: number[][] = into === undefined ? [] : into;
  for (let i = 0; i < TRAIL_DEG.length; i += 1) {
    const r = distanceCm * Math.tan(TRAIL_DEG[i] * DEG) * scale;
    if (i >= out.length) {
      out.push([0, 0]);
    }
    out[i][0] = fromX + nx * r;
    out[i][1] = fromY + ny * r;
  }
  return out;
}
