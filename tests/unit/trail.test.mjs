// Checks that the trail of three grains keeps clear of the line of text.
//
//   node tests/unit/trail.test.mjs
//
// The trail is fixed to the view and runs from its centre toward the ring; the
// line is fixed to the view 9 degrees below its centre and does not move. When
// the ring is down by the floor the trail runs toward the line, and at its
// full length its last grain all but touched it. Assets/Scripts/Logic/Trail.ts
// draws the trail a little shorter where the line is in the way.
//
// Five checks:
//   1. The numbers are devpost/visual-spec.md's own: grains at 3, 5.5 and 8
//      degrees, the line 9 degrees down in 24 dmm type, all at 1.5 m.
//   2. In every direction, from the centre of the view and from wherever the
//      extra guide of hold rule 8 can start it, every grain's lower edge is at
//      least one grain's height above the line's band.
//   3. A trail the line is not in the way of is drawn exactly as before.
//   4. However much it is shortened, the three grains stay in a straight row,
//      evenly spaced, in order, and never on top of one another.
//   5. The Lens asks for the grains' places every frame the trail is up, so
//      it hands in the three pairs to be filled and gets the same ones back:
//      nothing is made per frame.
//
// Exits non-zero on any mismatch.

import {
  LINE_BELOW_DEG,
  LINE_DMM,
  TRAIL_DEG,
  lineBandTop,
  lineCentreY,
  lineEmCm,
  trailFloorY,
  trailScale,
  trailSpots,
} from "../../Assets/Scripts/Logic/Trail.ts";
import {
  GRAIN_LENGTH,
  INNER_RADIUS_OVER_OUTER,
} from "../../Assets/Scripts/Logic/GrainLayout.ts";

// As Session.ts sizes them: a 32 cm ring 1.5 m away, and the grain's outline
// half as tall as the quad its texture was drawn on.
const DISTANCE_CM = 150;
const RING_OUTER_CM = 32;
const GRAIN_TEX_SPAN = 0.9648;
const GRAIN_LEN_CM = GRAIN_LENGTH * (RING_OUTER_CM / 2) * INNER_RADIUS_OVER_OUTER;
const GRAIN_HEIGHT_CM = GRAIN_LEN_CM / GRAIN_TEX_SPAN / 2;

const DEG = Math.PI / 180;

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

// ---------------------------------------------------------------- 1

console.log("the numbers are the spec's");
{
  check(
    TRAIL_DEG.length === 3 && TRAIL_DEG[0] === 3 && TRAIL_DEG[1] === 5.5 && TRAIL_DEG[2] === 8,
    "the trail is at " + TRAIL_DEG.join(", ") + " degrees",
  );
  check(LINE_BELOW_DEG === 9, "the line is " + LINE_BELOW_DEG + " degrees down");
  check(LINE_DMM === 24, "the line is set in " + LINE_DMM + " dmm");
  near(lineEmCm(DISTANCE_CM), 3.6, 1e-9, "the line's em at 1.5 m, cm");
  near(lineCentreY(DISTANCE_CM), -23.758, 0.001, "the line's centre, cm below the view's");
  near(lineBandTop(DISTANCE_CM), -21.958, 0.001, "the top of the line's band, cm");
  near(GRAIN_HEIGHT_CM, 1.517, 0.001, "a grain's height, cm");
  near(
    trailFloorY(DISTANCE_CM, GRAIN_HEIGHT_CM),
    lineBandTop(DISTANCE_CM) + 1.5 * GRAIN_HEIGHT_CM,
    1e-9,
    "the lowest a grain's centre may sit, cm",
  );
  console.log(
    "  ok   the line's band tops out " +
      (-lineBandTop(DISTANCE_CM)).toFixed(2) +
      " cm below the centre of the view, and a grain is " +
      GRAIN_HEIGHT_CM.toFixed(2) +
      " cm tall",
  );
}

// ---------------------------------------------------------------- 2, 3, 4

/** Where a trail may start: the centre, and the extra guide's ring of starts. */
const starts = [[0, 0, "from the centre of the view"]];
{
  const r0 = DISTANCE_CM * Math.tan(TRAIL_DEG[0] * DEG);
  for (let a = 0; a < 360; a += 15) {
    starts.push([r0 * Math.cos(a * DEG), r0 * Math.sin(a * DEG), "from the guide's start at " + a]);
  }
}

console.log("every grain clears the line's band by a grain's height");
{
  const bandTop = lineBandTop(DISTANCE_CM);
  const full = TRAIL_DEG.map((d) => DISTANCE_CM * Math.tan(d * DEG));
  let tightest = Infinity;
  let shortened = 0;
  let unchanged = 0;
  let shortest = 1;
  for (const [fromX, fromY, name] of starts) {
    for (let a = 0; a < 360; a += 1) {
      const nx = Math.cos(a * DEG);
      const ny = Math.sin(a * DEG);
      const where = name + ", heading " + a + " degrees";
      const spots = trailSpots(fromX, fromY, nx, ny, DISTANCE_CM, GRAIN_HEIGHT_CM);
      const scale = trailScale(fromY, ny, DISTANCE_CM, GRAIN_HEIGHT_CM);
      check(spots.length === 3, where + ": " + spots.length + " grains");
      check(scale > 0 && scale <= 1, where + ": drawn at " + scale + " of its length");
      shortest = Math.min(shortest, scale);

      // 2. Lower edge to the band's top.
      for (let i = 0; i < spots.length; i += 1) {
        const gap = spots[i][1] - GRAIN_HEIGHT_CM / 2 - bandTop;
        tightest = Math.min(tightest, gap);
        check(
          gap >= GRAIN_HEIGHT_CM - 1e-9,
          where + ": grain " + (i + 1) + " is " + gap.toFixed(3) + " cm above the line's band",
        );
      }

      // 3. Untouched where the full trail was already clear.
      const fullEnd = fromY + ny * full[2];
      if (fullEnd - GRAIN_HEIGHT_CM / 2 - bandTop >= GRAIN_HEIGHT_CM) {
        unchanged += 1;
        check(scale === 1, where + ": shortened to " + scale + " with the line not in its way");
        for (let i = 0; i < 3; i += 1) {
          near(spots[i][0], fromX + nx * full[i], 1e-9, where + ": grain " + (i + 1) + " x");
          near(spots[i][1], fromY + ny * full[i], 1e-9, where + ": grain " + (i + 1) + " y");
        }
      } else {
        shortened += 1;
        // Shortened no more than it has to be: its last grain is on the limit.
        near(
          spots[2][1],
          trailFloorY(DISTANCE_CM, GRAIN_HEIGHT_CM),
          1e-9,
          where + ": the last grain's centre",
        );
      }

      // 4. Still a straight, even row, in order.
      const along = spots.map((s) => (s[0] - fromX) * nx + (s[1] - fromY) * ny);
      const across = spots.map((s) => (s[0] - fromX) * -ny + (s[1] - fromY) * nx);
      for (let i = 0; i < 3; i += 1) {
        near(across[i], 0, 1e-9, where + ": grain " + (i + 1) + " off the row");
        near(along[i], full[i] * scale, 1e-9, where + ": grain " + (i + 1) + " along the row");
      }
      check(along[0] > 0 && along[1] > along[0] && along[2] > along[1], where + ": out of order");
      // A grain is twice as long as it is tall, so along a level row the gap
      // between two centres has to be more than a grain's length, and along a
      // steep one more than its height.
      const step = along[1] - along[0];
      const room = Math.abs(nx) * GRAIN_LEN_CM + Math.abs(ny) * GRAIN_HEIGHT_CM;
      check(step > room, where + ": two grains " + step.toFixed(2) + " cm apart touch");
    }
  }
  console.log(
    "  ok   " +
      starts.length +
      " starts by 360 headings: " +
      unchanged +
      " trails drawn as before, " +
      shortened +
      " shortened, the shortest to " +
      (shortest * 100).toFixed(0) +
      "%; the nearest any grain comes to the band is " +
      tightest.toFixed(2) +
      " cm",
  );

  // The frame the comparison pointed at: step 4, the ring down and to the
  // right of the view, the trail from the centre.
  const down = trailScale(0, -1, DISTANCE_CM, GRAIN_HEIGHT_CM);
  near(down, 0.9337, 0.0005, "a trail heading straight down is drawn at");
  const was = -full[2] - GRAIN_HEIGHT_CM / 2 - bandTop;
  console.log(
    "  ok   heading straight down it is drawn at " +
      (down * 100).toFixed(1) +
      "% of its length; at full length its last grain stood " +
      was.toFixed(2) +
      " cm from the band",
  );
}

console.log("the grains' places are written into the arrays handed in");
{
  const into = [
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  const pairs = [into[0], into[1], into[2]];
  let same = true;
  let equal = true;
  let frames = 0;
  for (const [fromX, fromY] of starts) {
    for (let a = 0; a < 360; a += 15) {
      const nx = Math.cos(a * DEG);
      const ny = Math.sin(a * DEG);
      const fresh = trailSpots(fromX, fromY, nx, ny, DISTANCE_CM, GRAIN_HEIGHT_CM);
      const got = trailSpots(fromX, fromY, nx, ny, DISTANCE_CM, GRAIN_HEIGHT_CM, into);
      frames += 1;
      if (got !== into || got.length !== 3 || got[0] !== pairs[0] || got[1] !== pairs[1] || got[2] !== pairs[2]) {
        same = false;
      }
      for (let i = 0; i < 3; i += 1) {
        if (fresh[i][0] !== got[i][0] || fresh[i][1] !== got[i][1]) {
          equal = false;
        }
      }
    }
  }
  check(same, "over " + frames + " frames the list and its three pairs are the ones handed in, not new ones");
  check(equal, "and they hold the same places a fresh list would");
  // An empty list is filled out once and then used again.
  const grown = [];
  const first = trailSpots(0, 0, 0, 1, DISTANCE_CM, GRAIN_HEIGHT_CM, grown);
  const firstPair = first[0];
  const second = trailSpots(0, 0, 1, 0, DISTANCE_CM, GRAIN_HEIGHT_CM, grown);
  check(first === grown && grown.length === 3, "an empty list handed in is filled to three pairs");
  check(second === grown && second[0] === firstPair, "and those pairs are the ones written to the next time");
  if (same && equal) {
    console.log("  ok   the same three pairs every frame, holding what a fresh list would");
  }
}

console.log("");
console.log(comparisons + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("the trail keeps clear of the line");
