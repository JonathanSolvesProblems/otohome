// The ring record of devpost/visual-spec.md section 10: one whole ring per
// session, drawn outward from the centre, each quarter a position, sitting where
// that position's ring sat in the room.
//
// The same geometry as .design/brand/device.js `record()`, with its numbers
// unchanged: the lopsided radius, the radii and strokes as fractions of `size`,
// the quadrant map, the 5 degree gaps on a position not reached and the 4 and 6
// degree gaps on a drifted quarter. It differs from device.js in one way only:
// device.js draws into an SVG whose y runs down, and this returns y running up,
// because the room's up is +y. So its y is device.js's negated, which is the
// same picture.
//
// It returns strokes as polylines in centimetres from the record's centre, and
// the caller turns them into a mesh. Nothing here touches a Lens Studio global,
// so Node can run it directly.

// A type-only import, so this file erases to a module with no imports at all
// and Node can run it directly, as it runs HoldRule.ts.
import type { SessionRecord } from "./Memory";

/** Which quarter of the ring each position sits in, 0 up, clockwise. */
const QUADRANT: Record<string, number[]> = {
  // Right ear: 1 lower right, 2 upper right, 3 upper left, 4 lower left.
  right: [1, 0, 3, 2],
  left: [2, 3, 0, 1],
};

/** The growth rings of an ear stone: lopsided, all in the same way. */
const PHASE_1 = 0.9;
const PHASE_2 = 2.3;
const WOBBLE_1 = 0.055;
const WOBBLE_2 = 0.03;

/** As fractions of `size`, device.js's own numbers. */
const BASE_0 = 0.085;
const RING_STEP = 0.034;
const DAY_GAP = 0.014;
const WIDTH_LATEST = 0.016;
const WIDTH_EARLIER = 0.011;
const LABEL_GAP = 0.02;
const DASH_ON = 0.002;
const DASH_OFF = 0.026;

/** Points per quarter, as device.js steps its arcs. */
const STEPS = 24;

export const INK = "ink";
export const DIM = "dim";
export const DRIFT = "drift";

/** One stroke of the record: a polyline with one width and one colour. */
export interface Stroke {
  /** [x, y] in centimetres from the centre, y up. */
  points: number[][];
  width: number;
  colour: string;
}

export interface RecordLabel {
  text: string;
  x: number;
  y: number;
}

export interface RecordDrawing {
  strokes: Stroke[];
  labels: RecordLabel[];
  /** How wide the whole drawing is, so the card can place it. */
  span: number;
}

const DEG = Math.PI / 180;

function radiusAt(base: number, tRad: number): number {
  return (
    base *
    (1 + WOBBLE_1 * Math.cos(tRad - PHASE_1) + WOBBLE_2 * Math.cos(2 * tRad + PHASE_2))
  );
}

/** One arc of the lopsided ring, from a0 to a1 degrees clockwise from the top. */
function arc(base: number, a0: number, a1: number, width: number, colour: string): Stroke {
  const points: number[][] = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const t = (a0 + ((a1 - a0) * i) / STEPS) * DEG;
    const r = radiusAt(base, t);
    points.push([r * Math.sin(t), r * Math.cos(t)]);
  }
  return { points: points, width: width, colour: colour };
}

/**
 * A position not reached: heavy dots along its quarter. device.js draws one
 * dashed arc; the dash is far shorter than the stroke is wide, so with a round
 * cap each dash is a dot. Here each dot is its own one-point stroke, which the
 * mesh builder caps into the same disc.
 */
function dots(base: number, a0: number, a1: number, width: number, size: number): Stroke[] {
  const out: Stroke[] = [];
  const midRadius = radiusAt(base, ((a0 + a1) / 2) * DEG);
  const spanLength = midRadius * (a1 - a0) * DEG;
  const step = (DASH_ON + DASH_OFF) * size;
  const count = Math.max(2, Math.round(spanLength / step));
  for (let i = 0; i <= count; i += 1) {
    const t = (a0 + ((a1 - a0) * i) / count) * DEG;
    const r = radiusAt(base, t);
    out.push({
      points: [[r * Math.sin(t), r * Math.cos(t)]],
      width: width,
      colour: DIM,
    });
  }
  return out;
}

/**
 * The whole record. `days` is oldest first, each day's sessions in order; the
 * session just finished is the last of the last day and is drawn as the latest,
 * half again as thick and in Stone against Stone dim.
 *
 * `size` is device.js's viewBox side in centimetres. The drawing itself fills
 * about 41% of it, which is the `span` returned.
 */
export function recordDrawing(
  days: readonly (readonly SessionRecord[])[],
  size: number,
  side: string,
): RecordDrawing {
  const quadrant = QUADRANT[side === "left" ? "left" : "right"];
  let total = 0;
  for (let d = 0; d < days.length; d += 1) {
    total += days[d].length;
  }

  const strokes: Stroke[] = [];
  let base = BASE_0 * size;
  let k = 0;
  for (let d = 0; d < days.length; d += 1) {
    for (let s = 0; s < days[d].length; s += 1) {
      const session = days[d][s];
      k += 1;
      const latest = k === total;
      const width = size * (latest ? WIDTH_LATEST : WIDTH_EARLIER);
      const ink = latest ? INK : DIM;
      for (let pos = 1; pos <= 4; pos += 1) {
        const q = quadrant[pos - 1];
        const a0 = q * 90;
        const a1 = (q + 1) * 90;
        if (!session.held[pos - 1]) {
          const made = dots(base, a0 + 5, a1 - 5, width * 0.9, size);
          for (let i = 0; i < made.length; i += 1) {
            strokes.push(made[i]);
          }
        } else if (session.driftPosition === pos) {
          // Broken in the middle, a little heavier, in Alizarin.
          const mid = (a0 + a1) / 2;
          strokes.push(arc(base, a0 + 4, mid - 6, width * 1.15, DRIFT));
          strokes.push(arc(base, mid + 6, a1 - 4, width * 1.15, DRIFT));
        } else {
          // Joined to its neighbours, so the ring reads as one line.
          strokes.push(arc(base, a0, a1, width, ink));
        }
      }
      base += size * RING_STEP;
    }
    base += size * DAY_GAP;
  }

  // Small numerals 1 to 4 outside the outermost ring, one per quarter.
  const labelRadius = base + size * LABEL_GAP;
  const labels: RecordLabel[] = [];
  for (let pos = 1; pos <= 4; pos += 1) {
    const t = (quadrant[pos - 1] * 90 + 45) * DEG;
    labels.push({
      text: String(pos),
      x: labelRadius * Math.sin(t),
      y: labelRadius * Math.cos(t),
    });
  }

  return { strokes: strokes, labels: labels, span: labelRadius * 2 };
}

/** How many days of rings the record card draws, newest last. */
export const RECORD_DAYS_SHOWN = 3;

/** The last `maxDays` days of a record, oldest first. */
export function lastDays(
  days: readonly (readonly SessionRecord[])[],
  maxDays: number,
): readonly (readonly SessionRecord[])[] {
  return days.slice(Math.max(0, days.length - maxDays));
}

/**
 * The record as the card draws it: the last RECORD_DAYS_SHOWN days, and no
 * wider than its column. Three sessions a day reach about 49 cm after three
 * days, which is wider than the card, so the drawing is scaled down to fit
 * rather than running over the rows beside it. Every radius is a fraction of
 * `size`, so the span scales with it exactly.
 */
export function recordDrawingFitted(
  days: readonly (readonly SessionRecord[])[],
  size: number,
  side: string,
  maxSpanCm: number,
): RecordDrawing {
  const shown = lastDays(days, RECORD_DAYS_SHOWN);
  const drawn = recordDrawing(shown, size, side);
  if (drawn.span <= maxSpanCm || drawn.span <= 0) {
    return drawn;
  }
  return recordDrawing(shown, size * (maxSpanCm / drawn.span), side);
}

/**
 * One mark of the record's key, drawn the way the record itself draws that
 * state (visual-spec.md 10): a line for a quarter held, the same line broken
 * and a little heavier for one the head drifted on, heavy dots for a position
 * not reached. The points run from (0, 0) to (widthCm, 0).
 */
export function keyMark(colour: string, widthCm: number, strokeCm: number): Stroke[] {
  if (colour === DRIFT) {
    const gap = widthCm * 0.22;
    return [
      { points: [[0, 0], [widthCm / 2 - gap, 0]], width: strokeCm * 1.15, colour: DRIFT },
      { points: [[widthCm / 2 + gap, 0], [widthCm, 0]], width: strokeCm * 1.15, colour: DRIFT },
    ];
  }
  if (colour === DIM) {
    const out: Stroke[] = [];
    const dots = 3;
    for (let i = 0; i < dots; i += 1) {
      out.push({
        points: [[(widthCm * i) / (dots - 1), 0]],
        width: strokeCm * 0.9,
        colour: DIM,
      });
    }
    return out;
  }
  return [{ points: [[0, 0], [widthCm, 0]], width: strokeCm, colour: INK }];
}

/** The colour of each key mark, in the order of RECORD_KEY_WORDS. */
export const KEY_COLOURS = [INK, DRIFT, DIM];

/** The positions held in a session, which is what the record card's title counts. */
export function heldCount(record: SessionRecord): number {
  let n = 0;
  for (let i = 0; i < record.held.length; i += 1) {
    if (record.held[i]) {
      n += 1;
    }
  }
  return n;
}
