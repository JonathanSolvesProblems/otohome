// Checks the clock the session runs on.
//
//   node tests/unit/sessionclock.test.mjs
//
// Four checks:
//   1. A replay hands the rule exactly the fixed steps k / 30, in order, once
//      each, however the frames fall, and runs at the speed it was given.
//   2. A frame longer than MAX_FRAME_S advances the session by no more than
//      MAX_FRAME_S, in device mode and, scaled by the speed, in replay.
//   3. freezeAtS stops the clock there and holds it.
//   4. The one this exists for: a stall no longer counts as held time. A 5 s
//      frame with the head on target used to hand the hold rule a dt of 5 s and
//      complete step 1 with no hold at all. The same frames through the clock
//      leave the step counting, and it finishes a hold time after it really
//      started, not when the stall ended.
//
// Exits non-zero on any mismatch.

import {
  FIXED_FPS,
  MAX_FRAME_S,
  SessionClock,
} from "../../Assets/Scripts/Logic/SessionClock.ts";
import { HoldRule, stepsFromRows } from "../../Assets/Scripts/Logic/HoldRule.ts";
import { HOLD_RULE, RIGHT_STEPS } from "../../Assets/Scripts/Logic/Targets.ts";

const FRAME_S = 1 / FIXED_FPS;

let failures = 0;
let checks = 0;

function fail(message) {
  failures += 1;
  console.log("  FAIL " + message);
}

function pass(message) {
  console.log("  ok   " + message);
}

function near(where, got, want, tol) {
  checks += 1;
  const d = Math.abs(got - want);
  if (!(d <= tol)) {
    fail(
      where + ": got " + got.toFixed(4) + ", want " + want.toFixed(4) + " within " + tol,
    );
    return false;
  }
  return true;
}

function exact(where, got, want) {
  checks += 1;
  if (got !== want) {
    fail(where + ": got " + JSON.stringify(got) + ", want " + JSON.stringify(want));
    return false;
  }
  return true;
}

function ok(where, condition) {
  checks += 1;
  if (!condition) {
    fail(where);
    return false;
  }
  return true;
}

// ------------------------------------------------- 1. the fixed steps

console.log("a replay hands the rule the fixed steps k / " + FIXED_FPS);
{
  // Frames that do not divide into the step, so the steps and the frames cannot
  // accidentally line up.
  const speed = 6;
  const clock = new SessionClock(true, 0, speed);
  const seen = [];
  let real = 0;
  for (let i = 0; i < 400; i += 1) {
    real += i % 3 === 0 ? 1 / 61 : 1 / 59;
    for (const t of clock.tick(real)) {
      seen.push(t);
    }
  }
  exact("the first step is t = 0", seen[0], 0);
  let gaps = 0;
  for (let i = 1; i < seen.length; i += 1) {
    if (Math.abs(seen[i] - i / FIXED_FPS) > 1e-12) {
      gaps += 1;
    }
  }
  exact("every step is k / " + FIXED_FPS + ", in order, once each", gaps, 0);
  // Session time keeps up with the speed it was given, inside one step.
  near("session time after " + real.toFixed(2) + " s of real time", clock.timeS, real * speed, FRAME_S);
  if (failures === 0) {
    pass(seen.length + " steps, last at " + clock.timeS.toFixed(3) + " s of session time");
  }
}

// ------------------------------------------------- 2. the cap on one frame

console.log("a long frame advances the session by at most " + MAX_FRAME_S + " s");
{
  const device = new SessionClock(false, 0);
  device.tick(FRAME_S);
  const before = device.timeS;
  device.tick(FRAME_S + 3);
  near("device: the session time a 3 s frame added", device.timeS - before, MAX_FRAME_S, 1e-9);
  exact("device: frames capped", device.stalls, 1);
  near("device: session seconds the cap dropped", device.stalledS, 3 - MAX_FRAME_S, 1e-9);

  const speed = 6;
  const replay = new SessionClock(true, 0, speed);
  replay.tick(FRAME_S);
  const replayBefore = replay.timeS;
  replay.tick(FRAME_S + 3);
  ok(
    "replay: a 3 s frame added at most " +
      (MAX_FRAME_S * speed).toFixed(2) +
      " s of session time, not " +
      (3 * speed).toFixed(2) +
      " (added " +
      (replay.timeS - replayBefore).toFixed(3) +
      ")",
    replay.timeS - replayBefore <= MAX_FRAME_S * speed + FRAME_S,
  );
  near("replay: session seconds the cap dropped", replay.stalledS, (3 - MAX_FRAME_S) * speed, 1e-9);
  if (failures === 0) {
    pass("the cap holds in both modes, and says how much it dropped");
  }
}

// ------------------------------------------------- 3. the freeze

console.log("freezeAtS stops the clock there and holds it");
{
  const clock = new SessionClock(true, 0, 6, 10);
  let real = 0;
  let steps = 0;
  let framesAfterFreeze = 0;
  while (real < 20) {
    real += FRAME_S;
    const due = clock.tick(real);
    steps += due.length;
    if (clock.frozen) {
      framesAfterFreeze += 1;
      if (due.length > 0 && framesAfterFreeze > 1) {
        fail("the clock ran a step after it froze");
        break;
      }
    }
  }
  ok("the clock froze", clock.frozen);
  ok("it never passed freezeAtS (stopped at " + clock.timeS.toFixed(4) + ")", clock.timeS <= 10);
  near("it reached freezeAtS", clock.timeS, 10, FRAME_S);
  ok("it held for the rest of the run (" + framesAfterFreeze + " frames)", framesAfterFreeze > 100);
  if (failures === 0) {
    pass(steps + " steps to " + clock.timeS.toFixed(3) + " s, then still");
  }
}

// ------------------------------------------------- 4. a stall is not held time

console.log("a stall is not held time");
{
  const steps = stepsFromRows(RIGHT_STEPS);
  const onTarget = steps[0].faceDir; // step 1's target, held exactly and still

  /**
   * Frames of 1 / 30 s, then one frame 5 s long, then frames again. With
   * `capped` the session time comes from the clock; without it, it is plain
   * elapsed real time, which is what the bug was.
   */
  function run(capped) {
    const rule = new HoldRule(steps, HOLD_RULE, true, 1);
    const clock = new SessionClock(false, 0);
    let real = 0;
    let last = null;
    const deltas = [];
    for (let i = 0; i < 30; i += 1) {
      deltas.push(FRAME_S);
    }
    deltas.push(5);
    for (let i = 0; i < 300; i += 1) {
      deltas.push(FRAME_S);
    }
    let completedAtS = null;
    let completedRealS = null;
    let doneByTheStall = false;
    for (let i = 0; i < deltas.length; i += 1) {
      real += deltas[i];
      const times = capped ? clock.tick(real) : [real];
      for (const t of times) {
        last = rule.update(t, onTarget);
        if (last.completed_step === 1 && completedAtS === null) {
          completedAtS = t;
          completedRealS = real;
          doneByTheStall = i <= 30; // the stall is frame 30
        }
      }
    }
    return {
      last: last,
      completedAtS: completedAtS,
      completedRealS: completedRealS,
      doneByTheStall: doneByTheStall,
      clock: clock,
    };
  }

  const raw = run(false);
  ok(
    "without the cap the 5 s stall completes step 1 by itself, " +
      raw.completedRealS.toFixed(2) +
      " s in, after about 1 s of watching",
    raw.doneByTheStall,
  );

  const fixed = run(true);
  const hold = steps[0].holdS;
  ok("with the cap the stall does not complete the step", !fixed.doneByTheStall);
  ok(
    "the step serves its whole hold: " +
      fixed.completedRealS.toFixed(2) +
      " s of real time against " +
      raw.completedRealS.toFixed(2) +
      " without the cap",
    fixed.completedRealS - raw.completedRealS > 4,
  );
  // 0.5 s of it goes to seeing that the head is still, and the stall gives the
  // cap's 0.2 s and nothing more.
  near(
    "step 1 completes a hold time after the count really started",
    fixed.completedAtS,
    hold + HOLD_RULE.still_window_s + FRAME_S,
    3 * FRAME_S,
  );
  ok(
    "the clock paused through the stall: " +
      fixed.completedRealS.toFixed(2) +
      " s of real time for " +
      fixed.completedAtS.toFixed(2) +
      " s of session time",
    fixed.completedRealS - fixed.completedAtS > 4.5,
  );
  exact("one frame was capped", fixed.clock.stalls, 1);
  if (failures === 0) {
    pass(
      "a 5 s stall adds " +
        MAX_FRAME_S.toFixed(2) +
        " s to the count, not 5, and the step still needs its full hold",
    );
  }
}

console.log("");
console.log(checks + " comparisons, " + failures + " failures");
if (failures > 0) {
  console.log("THE SESSION CLOCK IS WRONG");
  process.exit(1);
}
console.log("the session clock holds");
