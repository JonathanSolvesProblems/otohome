// What the Lens says, and when (devpost/visual-spec.md 8, the Spoken column).
// Session.ts draws a frame and asks this file which lines that frame starts;
// Sound.ts plays their clips. Nothing here touches a Lens Studio global, so
// tests/unit/speech.test.mjs runs it as it is.
//
// Everything shown is also spoken, because the eyes may be shut while the room
// spins. A new line stops the one before it (Sound.ts), so the Lens never
// talks over itself, and that is why the timing here matters: a line started
// in the same moment as another is a line that cuts the other off.
//
//  - The step's own line, once, when its ring first shows. On the step that
//    drifted most last session the line on screen is the guide's, so the
//    guide's line is what is said, in place of the step's own.
//  - "Hold still." on entering Hold still, and not again within 4 seconds. It
//    is held back while the step's own line is still being said, for 2
//    seconds at most: a ring can appear with the head already on it, and
//    "Hold still." in that same moment cut the step's line off unheard. If
//    the count has begun by the time the line is clear, "Hold still." is not
//    said at all.
//  - "You moved. The count has waited for you." on entering Moved, at most
//    once every 6 seconds. A head wavering at the edge of the ring would
//    otherwise be told so again and again.
//  - "Ten seconds left." once, when a 30 second hold has 10 seconds left. The
//    5 second settle at step 1 never has that long, so it is never said there.
//
// A line is only ever handed back on the frame it starts on. A line that was
// held back and then dropped was never said, and is never logged as said.
//
// All times are session seconds, the clock the hold rule runs on.

import { SAY_GUIDE, SAY_HOLD_STILL, SAY_MOVED, SAY_TEN_SECONDS, instructionSayId } from "./Words";

/** The states a step is drawn in, as Session.ts names them. */
export const STATE_FIND = "Find";
export const STATE_HOLD_STILL = "Hold still";
export const STATE_COUNTING = "Counting";
export const STATE_MOVED = "Moved";
export const STATE_DONE = "Done";

/** "Hold still." is not said again within this long of the last time. */
export const HOLD_STILL_AGAIN_S = 4;
/** "Ten seconds left." is said once, when a hold longer than this has this long left. */
export const TEN_LEFT_S = 10;
/** The Moved line is not said again within this long of the last time. */
export const MOVED_AGAIN_S = 6;
/**
 * How long "Hold still." waits for the step's own line, at most. The line is
 * longer than this, so "Hold still." does cut it short then: a person on the
 * ring needs to hear it while it is still true.
 */
export const STEP_LINE_CLEAR_S = 2;

export class Speech {
  /** The step whose own line has been said, so it is said once. */
  private spokenStep = 0;
  /** When that line began, or -1. */
  private stepLineAtS = -1;
  /** The step "Ten seconds left." has been said for. */
  private tenSaidStep = 0;
  /** When "Hold still." was last said, or -1. */
  private holdStillSaidS = -1;
  /** True while "Hold still." is due and waiting for the step's line to be clear. */
  private holdStillWaiting = false;
  /** When the Moved line was last said, or -1. */
  private movedSaidS = -1;
  /** The state of the frame before this one. */
  private lastState = "";
  /** The lines this frame starts, in order. One list, used again every frame. */
  private out: string[] = [];

  /** A session begins: nothing has been said yet. */
  reset(): void {
    this.spokenStep = 0;
    this.stepLineAtS = -1;
    this.tenSaidStep = 0;
    this.holdStillSaidS = -1;
    this.holdStillWaiting = false;
    this.movedSaidS = -1;
    this.lastState = "";
    this.out.length = 0;
  }

  /**
   * The lines one drawn frame starts, in the order they are to be said. The
   * list is the same one every frame: read it before the next frame is asked.
   *
   * `step` is the step whose ring is on screen and `holdS` its hold, `state`
   * the state it is drawn in, `guiding` true while the extra guide of hold
   * rule 8 is up, `timerS` the hold timer and `t` the session time.
   *
   * `lineRunning` is true while the step's own line is still being said. A
   * line with no clip yet has nothing to finish, and is treated as still
   * running, so it is given the whole 2 seconds: the Lens then says the same
   * lines at the same times before the clips are recorded as after, every one
   * of them being longer than that.
   */
  frame(
    step: number,
    holdS: number,
    side: string,
    state: string,
    guiding: boolean,
    timerS: number,
    t: number,
    lineRunning: boolean,
  ): string[] {
    this.out.length = 0;
    // The frame a line starts on is a frame it is running on, whatever its
    // clip has had time to report.
    let lineStarted = false;
    if (state !== STATE_DONE && this.spokenStep !== step) {
      this.spokenStep = step;
      this.stepLineAtS = t;
      lineStarted = true;
      // A "Hold still." still waiting belongs to the step before.
      this.holdStillWaiting = false;
      this.out.push(guiding ? SAY_GUIDE : instructionSayId(step, side));
    }
    if (state !== this.lastState) {
      if (state === STATE_HOLD_STILL) {
        this.holdStillWaiting =
          this.holdStillSaidS < 0 || t - this.holdStillSaidS >= HOLD_STILL_AGAIN_S;
      } else {
        // It left Hold still before the line could be said: it is not said.
        this.holdStillWaiting = false;
        if (
          state === STATE_MOVED &&
          (this.movedSaidS < 0 || t - this.movedSaidS >= MOVED_AGAIN_S)
        ) {
          this.movedSaidS = t;
          this.out.push(SAY_MOVED);
        }
      }
    }
    if (this.holdStillWaiting && state === STATE_HOLD_STILL) {
      const heldBack =
        (lineStarted || lineRunning) &&
        this.stepLineAtS >= 0 &&
        t - this.stepLineAtS < STEP_LINE_CLEAR_S - 1e-9;
      if (!heldBack) {
        this.holdStillWaiting = false;
        this.holdStillSaidS = t;
        this.out.push(SAY_HOLD_STILL);
      }
    }
    if (
      state === STATE_COUNTING &&
      holdS > TEN_LEFT_S &&
      holdS - timerS <= TEN_LEFT_S &&
      this.tenSaidStep !== step
    ) {
      this.tenSaidStep = step;
      this.out.push(SAY_TEN_SECONDS);
    }
    this.lastState = state;
    return this.out;
  }

  /** The step whose own line was last said, or 0: Session.ts asks Sound.ts whether its clip is still playing. */
  get stepSpoken(): number {
    return this.spokenStep;
  }
}
