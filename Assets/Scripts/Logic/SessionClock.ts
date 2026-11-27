// The clock the session runs on, kept apart from the drawing so Node can test it.
//
// Device mode: session time is real time, except that a frame longer than
// MAX_FRAME_S only advances the session by MAX_FRAME_S. Without that, a stall
// hands the hold rule a jump of several seconds with the head on target, and the
// rule counts the whole jump as held time and reads the gap as stillness. A 5 s
// stall at step 1 would complete the step with no hold at all.
//
// Replay mode: session time advances in fixed steps of exactly 1 / FIXED_FPS,
// `speed` seconds of session time per second of real time. Each rendered frame
// runs every step that has come due, so the Lens asks the rule the same
// questions at the same times as the Node reference at 30 frames per second, and
// the control set's windows hold whatever the preview's own frame rate is. The
// same stall cap applies, scaled by the speed, so a stall cannot pour its whole
// duration into the session in one frame.
//
// This file uses only TypeScript that erases to JavaScript and touches no Lens
// Studio global, so Node can run it directly and the Lens can import it.

/** The rule is asked once per fixed step, at the Node reference's frame rate. */
export const FIXED_FPS = 30;
export const FIXED_STEP_S = 1 / FIXED_FPS;

/** The longest a single frame may advance the session, in session seconds. */
export const MAX_FRAME_S = 0.2;

export class SessionClock {
  readonly replay: boolean;
  /** Seconds of session time per second of real time. Replay mode only. */
  readonly speed: number;
  /** Session time the clock stops at, holding the frame. Negative is off. */
  readonly freezeAtS: number;

  /** Frames whose delta was capped, and the session seconds the cap dropped. */
  stalls = 0;
  stalledS = 0;

  private lastRealS: number;
  private startedAtS: number;
  private elapsedS = 0;
  private nextStep = 0;
  private atS = 0;
  private frozenNow = false;

  constructor(replay: boolean, startRealS: number, speed?: number, freezeAtS?: number) {
    this.replay = replay;
    this.speed = speed === undefined || !(speed > 0) ? 1 : speed;
    this.freezeAtS = freezeAtS === undefined || freezeAtS === null ? -1 : freezeAtS;
    this.lastRealS = startRealS;
    this.startedAtS = startRealS;
  }

  /** The latest session time the rule was asked about. */
  get timeS(): number {
    return this.atS;
  }

  /** True once a replay has reached freezeAtS: the clock and the frame stand still. */
  get frozen(): boolean {
    return this.frozenNow;
  }

  /**
   * Advance to this real time and return the session times to run the rule at,
   * in order. Device mode returns the one current time; replay mode returns
   * every fixed step that has come due, which may be none.
   */
  tick(realNowS: number): number[] {
    let dt = realNowS - this.lastRealS;
    if (dt < 0) {
      dt = 0;
    }
    const excess = dt - MAX_FRAME_S;
    if (excess > 0) {
      dt = MAX_FRAME_S;
      this.stalls += 1;
      this.stalledS += excess * (this.replay ? this.speed : 1);
    }
    this.lastRealS = realNowS;

    if (!this.replay) {
      // The session clock pauses through the stall: the time it dropped is added
      // to the start, so the hold rule never sees the gap.
      this.startedAtS += excess > 0 ? excess : 0;
      this.atS = realNowS - this.startedAtS;
      return [this.atS];
    }

    if (this.frozenNow) {
      return [];
    }
    this.elapsedS += dt * this.speed;
    if (this.freezeAtS >= 0 && this.elapsedS >= this.freezeAtS) {
      this.elapsedS = this.freezeAtS;
      this.frozenNow = true;
    }
    const due = Math.floor(this.elapsedS / FIXED_STEP_S + 1e-9) + 1;
    const out: number[] = [];
    for (let k = this.nextStep; k < due; k += 1) {
      out.push(k / FIXED_FPS);
    }
    this.nextStep = due;
    if (out.length > 0) {
      this.atS = out[out.length - 1];
    }
    return out;
  }
}
