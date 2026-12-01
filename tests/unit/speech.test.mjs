// Checks when the Lens speaks, by running Assets/Scripts/Logic/Speech.ts over
// timelines of drawn frames, thirty a second, the way Session.ts asks it.
//
//   node tests/unit/speech.test.mjs
//
// A new line stops the one before it, so a line started in the same moment as
// another cuts that other off before a word of it is heard. This is about
// which frame each line starts on. What the lines say is tests/unit/voice.test.mjs.
//
// Six checks, in order:
//   1. A step's own line is not cut off by "Hold still." in the same moment:
//      "Hold still." is held back until the step's line has finished or for 2
//      seconds, whichever is sooner, and if the head has gone on to the count
//      by then it is not said at all.
//   2. Away from a step's own line "Hold still." is said on entering Hold
//      still, as before, and not again within 4 seconds.
//   3. "You moved. The count has waited for you." is said at most once every
//      6 seconds.
//   4. "Ten seconds left." once in a 30 second hold and never in the 5 second
//      one.
//   5. The guide's line stands in for the step's own, and is given the same
//      room.
//   6. Every step's line once, for the ear being treated, and a new session
//      starts again from nothing said.
//
// Exits non-zero on any mismatch.

import "../tools/ts-imports.mjs";

const LOGIC = "../../Assets/Scripts/Logic/";
const S = await import(LOGIC + "Speech.ts");
const W = await import(LOGIC + "Words.ts");

const { Speech, STATE_FIND, STATE_HOLD_STILL, STATE_COUNTING, STATE_MOVED, STATE_DONE } = S;
const FPS = 30;

let checks = 0;
let failures = 0;

function is(got, want, what) {
  checks += 1;
  if (got !== want) {
    failures += 1;
    console.log("  FAIL " + what + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
}

function block(title, body) {
  console.log(title);
  const before = failures;
  const said = body();
  if (failures === before) {
    console.log("  ok   " + said);
  }
}

/**
 * Run a timeline. Each span is [from, to, step, state, options]: the frames
 * from `from` up to but not including `to`, at thirty a second. Options:
 *   holdS      the step's hold, 30 unless given
 *   guiding    the extra guide is up
 *   timerFrom  the hold timer at the span's first frame; it then runs
 *   lineEndsS  the session time the step's own line's clip ends at; with none
 *              the line is still sounding, which is also how a line with no
 *              clip at all is treated
 * Returns what was said as "time id" strings, the time to two decimals.
 */
function run(speech, spans, side = "right") {
  const said = [];
  for (const [from, to, step, state, options = {}] of spans) {
    const first = Math.round(from * FPS);
    const last = Math.round(to * FPS);
    for (let k = first; k < last; k += 1) {
      const t = k / FPS;
      const timerS = options.timerFrom === undefined ? 0 : options.timerFrom + (t - from);
      const lineRunning = options.lineEndsS === undefined ? true : t < options.lineEndsS - 1e-9;
      const ids = speech.frame(
        step,
        options.holdS === undefined ? 30 : options.holdS,
        side,
        state,
        options.guiding === true,
        timerS,
        t,
        lineRunning,
      );
      for (const id of ids) {
        said.push(t.toFixed(2) + " " + id);
      }
    }
  }
  return said;
}

const list = (said) => said.join(", ");

/** True where two lines start on one frame: the second cuts the first off unheard. */
function sameMoment(said) {
  for (let i = 1; i < said.length; i += 1) {
    if (said[i].split(" ")[0] === said[i - 1].split(" ")[0]) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- 1. the step's own line

block('1. a step\'s own line is not cut off by "Hold still."', () => {
  // The ring before it closed with the head already on the next target, so the
  // next ring appears with the step already in Hold still: both lines are due
  // on one frame.
  {
    const said = run(new Speech(), [[40, 44, 3, STATE_HOLD_STILL]]);
    is(sameMoment(said), false, "the step's line and Hold still do not start in the same moment (" + list(said) + ")");
    is(list(said), "40.00 step-3-right, 42.00 hold-still", "Hold still waits 2 seconds for the step's line");
  }
  // The frame a line starts on is never also the frame Hold still starts on,
  // even where the clip has not had time to say that it is playing.
  {
    const speech = new Speech();
    const first = [...speech.frame(3, 30, "right", STATE_HOLD_STILL, false, 0, 40, false)];
    is(first.join(" "), "step-3-right", "on its first frame a line counts as running, whatever is reported");
  }
  // The line's clip ends sooner than that: Hold still follows it at once.
  {
    const said = run(new Speech(), [[40, 44, 3, STATE_HOLD_STILL, { lineEndsS: 40.9 }]]);
    is(list(said), "40.00 step-3-right, 40.90 hold-still", "a line that finishes in 0.9 seconds is followed at 0.9, not at 2");
  }
  // The head is still within the second: the count has begun before the
  // step's line is clear, and "Hold still." is never started.
  {
    const said = run(new Speech(), [
      [40, 41, 3, STATE_HOLD_STILL],
      [41, 44, 3, STATE_COUNTING],
    ]);
    is(list(said), "40.00 step-3-right", "Hold still that is over before the line is clear is not said, and not logged");
  }
  // The usual order: the line when the ring shows, the head arrives a second later.
  {
    const said = run(new Speech(), [
      [10, 11, 2, STATE_FIND],
      [11, 13.5, 2, STATE_HOLD_STILL],
    ]);
    is(list(said), "10.00 step-2-right, 12.00 hold-still", "arriving 1 second after the line began: Hold still at 2 seconds");
  }
  // It left Hold still and came back while the line was still being said.
  {
    const said = run(new Speech(), [
      [10, 10.5, 2, STATE_FIND],
      [10.5, 11, 2, STATE_HOLD_STILL],
      [11, 11.5, 2, STATE_FIND],
      [11.5, 14, 2, STATE_HOLD_STILL],
    ]);
    is(list(said), "10.00 step-2-right, 12.00 hold-still", "in and out and in again inside the 2 seconds: said once, when the line is clear");
  }
  return "Hold still waits for the step's line to finish, 2 seconds at most, and is dropped if the count has begun";
});

// ---------------------------------------------------------------- 2. Hold still, as before

block('2. away from a step\'s line, "Hold still." is said on entering Hold still', () => {
  {
    const said = run(new Speech(), [
      [10, 13, 2, STATE_FIND],
      [13, 15, 2, STATE_HOLD_STILL],
    ]);
    is(list(said), "10.00 step-2-right, 13.00 hold-still", "3 seconds after the line began: said on the frame it enters");
  }
  {
    const said = run(new Speech(), [
      [10, 13, 2, STATE_FIND],
      [13, 14, 2, STATE_HOLD_STILL],
      [14, 15, 2, STATE_FIND],
      [15, 16, 2, STATE_HOLD_STILL],
      [16, 17.5, 2, STATE_FIND],
      [17.5, 25, 2, STATE_HOLD_STILL],
    ]);
    is(
      list(said),
      "10.00 step-2-right, 13.00 hold-still, 17.50 hold-still",
      "again 2 seconds later: not said; again 4.5 seconds later: said",
    );
  }
  {
    // Entered inside the 4 seconds and then stayed: it is said on entering or not at all.
    const said = run(new Speech(), [
      [10, 13, 2, STATE_FIND],
      [13, 14, 2, STATE_HOLD_STILL],
      [14, 15, 2, STATE_FIND],
      [15, 24, 2, STATE_HOLD_STILL],
    ]);
    is(list(said), "10.00 step-2-right, 13.00 hold-still", "entered within the 4 seconds and held for 9: still not said again");
  }
  return "on entering, and not again within 4 seconds";
});

// ---------------------------------------------------------------- 3. Moved

block("3. the Moved line is said at most once every 6 seconds", () => {
  {
    const said = run(new Speech(), [
      [10, 13, 2, STATE_FIND],
      [13, 14, 2, STATE_HOLD_STILL],
      [14, 20, 2, STATE_COUNTING, { timerFrom: 0 }],
      [20, 21, 2, STATE_MOVED, { timerFrom: 6 }],
      [21, 23, 2, STATE_COUNTING, { timerFrom: 6 }],
      [23, 24, 2, STATE_MOVED, { timerFrom: 8 }],
      [24, 26.5, 2, STATE_COUNTING, { timerFrom: 8 }],
      [26.5, 27, 2, STATE_MOVED, { timerFrom: 10.5 }],
    ]).filter((line) => line.indexOf("moved") >= 0);
    is(list(said), "20.00 moved, 26.50 moved", "moved at 20, 23 and 26.5: said at 20 and 26.5, not at 23");
  }
  {
    const said = run(new Speech(), [
      [10, 20, 2, STATE_COUNTING, { timerFrom: 0 }],
      [20, 21, 2, STATE_MOVED],
      [21, 26, 2, STATE_COUNTING],
      [26, 27, 2, STATE_MOVED],
    ]).filter((line) => line.indexOf("moved") >= 0);
    is(list(said), "20.00 moved, 26.00 moved", "exactly 6 seconds apart is far enough");
  }
  {
    // The 6 seconds run across steps: it is one voice.
    const said = run(new Speech(), [
      [10, 20, 2, STATE_COUNTING, { timerFrom: 0 }],
      [20, 21, 2, STATE_MOVED],
      [21, 22, 2, STATE_COUNTING],
      [22, 23, 3, STATE_COUNTING],
      [23, 24, 3, STATE_MOVED],
    ]).filter((line) => line.indexOf("moved") >= 0);
    is(list(said), "20.00 moved", "moved again 3 seconds later on the next step: not said");
  }
  return "once, and not again within 6 seconds";
});

// ---------------------------------------------------------------- 4. ten seconds

block('4. "Ten seconds left." once in a 30 second hold, never in the 5 second one', () => {
  {
    const said = run(new Speech(), [
      [10, 13, 2, STATE_FIND],
      [13, 14, 2, STATE_HOLD_STILL],
      [14, 44, 2, STATE_COUNTING, { timerFrom: 0 }],
    ]).filter((line) => line.indexOf("ten-seconds") >= 0);
    is(list(said), "34.00 ten-seconds", "a 30 second hold that began at 14: said at 34, once");
  }
  {
    const said = run(new Speech(), [
      [0, 3, 1, STATE_FIND, { holdS: 5 }],
      [3, 8, 1, STATE_COUNTING, { holdS: 5, timerFrom: 0 }],
    ]).filter((line) => line.indexOf("ten-seconds") >= 0);
    is(list(said), "", "the 5 second hold never has 10 seconds left");
  }
  return "once at 10 seconds left, and only where there are 10";
});

// ---------------------------------------------------------------- 5. the guide

block("5. the guide's line stands in for the step's own, with the same room", () => {
  const said = run(new Speech(), [
    [50, 51, 3, STATE_FIND, { guiding: true }],
    [51, 54, 3, STATE_HOLD_STILL],
  ]);
  is(list(said), "50.00 guide, 52.00 hold-still", "the guide's line, then Hold still 2 seconds after it began");
  return "said in place of the step's line, and not cut off either";
});

// ---------------------------------------------------------------- 6. every step

block("6. every step's own line once, for the ear being treated", () => {
  const session = (side) => {
    const spans = [];
    for (let step = 1; step <= 5; step += 1) {
      const from = step * 40;
      spans.push([from, from + 3, step, STATE_FIND]);
      spans.push([from + 3, from + 4, step, STATE_HOLD_STILL]);
      spans.push([from + 4, from + 34, step, STATE_COUNTING, { timerFrom: 0 }]);
      spans.push([from + 34, from + 36, step, STATE_DONE]);
    }
    return spans;
  };
  for (const side of ["right", "left"]) {
    const speech = new Speech();
    const said = run(speech, session(side), side);
    const lines = said.map((line) => line.split(" ")[1]).filter((id) => id.indexOf("step-") === 0);
    const want = [1, 2, 3, 4, 5].map((step) => W.instructionSayId(step, side));
    is(lines.join(" "), want.join(" "), side + " ear: each step's line once, in order");
    is(said.filter((line) => line.indexOf("hold-still") >= 0).length, 5, side + " ear: Hold still once a step, 40 seconds apart");
    is(said.filter((line) => line.indexOf("ten-seconds") >= 0).length, 5, side + " ear: ten seconds once a hold");
    is(sameMoment(said), false, side + " ear: no two lines start in the same moment");

    // The same Speech, a new session: it starts from nothing said.
    speech.reset();
    const again = run(speech, session(side), side);
    is(list(again), list(said), side + " ear: after a reset the next session says the same lines at the same times");
  }
  {
    // A ring that is closing says nothing, and is not the next step's ring.
    const said = run(new Speech(), [[0, 2, 2, STATE_DONE]]);
    is(list(said), "", "nothing is said while a ring closes");
  }
  return "five lines an ear, in order, and the same again after a reset";
});

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  process.exit(1);
}
console.log("the Lens speaks when it should");
