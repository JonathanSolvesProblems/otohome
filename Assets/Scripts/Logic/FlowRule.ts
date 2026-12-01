// What the flow decides: which card a start opens on, and what each answer
// leads to. Flow.ts draws what this file decides and runs the calibration and
// the session; nothing is decided there.
//
// It is kept apart from Flow.ts so that Node can run it. Flow.ts is a Lens
// Studio component, which only the Lens can load, and a rule that only the
// Lens can load is a rule only the preview can test. tests/unit/flowrule.test.mjs
// drives this file through the same calls the Lens makes: a start, a press, a
// frame.
//
// This file touches no Lens Studio global. It imports Memory.ts and Words.ts
// by name, so Node needs the small resolver at the top of its test.

import type { CardText } from "./Words";
import type { SessionRecord, Store } from "./Memory";
import {
  ANSWER_BACK,
  ANSWER_CLEAR,
  ANSWER_CLOSE,
  ANSWER_DONE,
  ANSWER_NONE,
  ANSWER_OK,
  ANSWER_SETUP_AGAIN,
  ANSWER_SKIP,
  ANSWER_SPINNING,
  ANSWER_START,
  ANSWER_YES,
  FLAT_QUESTION,
  SAFETY_1,
  SAFETY_2,
  SPIN_QUESTION,
  STOPPED,
  STOP_CLINICIAN,
  STOP_EMERGENCY,
  STOP_FLAT,
  WEEK_CARD,
  sessionsEndCard,
  stopCardById,
} from "./Words";
import {
  OPENS_END,
  OPENS_SPIN,
  OPENS_STOP,
  OPENS_WEEK,
  dateOfDay,
  flatQuestionDue,
  followUpDay,
  moreToday,
  opensOn,
  programmeDay,
  sessionsToday,
  stopHolding,
} from "./Memory";

export const STAGE_IDLE = "idle";
export const STAGE_SETUP = "setup";
export const STAGE_SPIN = "spin-question";
export const STAGE_WEEK = "week";
export const STAGE_ENDED = "ended";
export const STAGE_SAFETY_1 = "safety-1";
export const STAGE_SAFETY_2 = "safety-2";
export const STAGE_FLAT = "flat";
export const STAGE_STOPPED_SAFETY = "stopped-safety";
export const STAGE_CALIBRATE = "calibrate";
export const STAGE_RUN = "run";
export const STAGE_RECORD = "record";
export const STAGE_STOPPED = "stopped";

/**
 * Frames between a button being pressed and the flow acting on it. The
 * interaction kit finishes a press over the next few frames, and taking the
 * button's scene object away inside the handler leaves it holding nothing.
 */
export const PRESS_DELAY_FRAMES = 4;

/** What Cards.ts sends when a setup row's choice changes: redraw, nothing more. */
export const ANSWER_SETUP_CHANGED = "setup-changed";

/** The Stop control beside the ring, which Session.ts shows under this id. */
export const STOP_CONTROL_ID = "stop-control";

/** A press of a card's button, as Cards.ts reports it. */
export interface FlowPress {
  cardId: string;
  /** This showing of that card, so a press made on a card that has gone is known. */
  cardKey: string;
  answer: string;
  /** The setup card's rows, read at the moment of the press. */
  setup: { ear: string; sessionsADay: number };
}

/** What the rule asks of the Lens: the clock, and the drawing. */
export interface FlowHost {
  /** The local day, as the Lens counts days, read now. */
  today(): number;
  /** "Skip ahead" past the day's last session, which only Lens Studio has. */
  skipToTomorrow(): void;
  /** True where the card with this key is the one on screen. */
  isUp(cardKey: string): boolean;
  showCard(card: CardText): void;
  /** The clinician setup, with these two choices marked. */
  showSetup(ear: string, sessionsADay: number): void;
  /** Nothing up. */
  rest(): void;
  /** "Look straight along the bed.", and the session that follows it. */
  calibrate(): void;
  /** Stop pressed beside the ring. */
  stopSession(): void;
  log(line: string): void;
}

/**
 * True for the three answers that stop a session: "Yes, one of these" on
 * either safety screen, and "Yes" to the lying-flat question.
 */
function isSafetyYes(p: FlowPress): boolean {
  return (
    p.answer === ANSWER_YES &&
    (p.cardId === SAFETY_1.id || p.cardId === SAFETY_2.id || p.cardId === FLAT_QUESTION.id)
  );
}

export class FlowRule {
  stage = STAGE_IDLE;

  /**
   * The local day, as it was the last time the flow acted. It is read again at
   * every start, every answer and every session's end, and never carried from
   * one to the next: a card raised at 23:58 and answered at 00:01 is answered
   * on the new day, and that is the day its answer is written for.
   */
  day = 0;

  private store: Store;
  private host: FlowHost;

  /** A press waiting for the interaction kit to finish with its button. */
  private pending: FlowPress | null = null;
  private pendingFrames = 0;

  constructor(store: Store, host: FlowHost) {
    this.store = store;
    this.host = host;
    this.day = host.today();
  }

  /** The first thing a person sees: the setup once, then the safety screens. */
  begin(): void {
    if (!this.store.current.setupDone) {
      this.showSetup();
      return;
    }
    this.beginSession();
  }

  /** The setup the first time: the card with its defaults marked, as the spec draws it. */
  private showSetup(): void {
    this.stage = STAGE_SETUP;
    this.host.showSetup(this.store.current.ear, this.store.current.sessionsADay);
  }

  /**
   * The setup done again, from "Set up again with my clinician": the card with
   * no ear marked and no count marked, so both are chosen again on purpose.
   * Opening it lifts nothing. Start on it, with both chosen, is what does.
   */
  private showSetupAgain(): void {
    this.stage = STAGE_SETUP;
    this.host.showSetup("", 0);
  }

  /** Close: the card goes and nothing else changes. */
  private toRest(): void {
    this.stage = STAGE_IDLE;
    this.host.rest();
  }

  /**
   * Every session opens on the safety screens, three times a day, unless a
   * "Yes" already stopped the sessions: then it opens on that stop card again,
   * for the rest of the day it was answered on, or until the setup is done
   * again where the answer was the lying-flat one.
   *
   * With no stop standing, what comes before the safety screens is the
   * programme's end: the end card of a programme that has ended, the
   * day-without-spinning question once a day from the second day, and the
   * week card once a day from the eighth.
   *
   * The order is not written here. It is Memory.ts's opensOn, which
   * tests/unit/programme.test.mjs checks, and this draws what it names.
   */
  beginSession(): void {
    this.day = this.host.today();
    const memory = this.store.current;
    const opens = opensOn(memory, this.day);
    if (opens === OPENS_STOP) {
      const standing = stopHolding(memory, this.day);
      const card = stopCardById(standing);
      this.host.log("day " + this.day + ": " + standing + " is still standing");
      this.stage = STAGE_STOPPED_SAFETY;
      // The memory only ever keeps one of the three stop cards. Were it to
      // name another, the session still does not start: the clinician card
      // stands in for the one that cannot be found.
      this.host.showCard(card === null ? STOP_CLINICIAN : card);
      return;
    }
    if (opens === OPENS_END) {
      this.host.log("day " + this.day + ": the programme has ended");
      this.showEnd();
      return;
    }
    if (opens === OPENS_SPIN) {
      this.host.log(
        "day " +
          this.day +
          " is day " +
          programmeDay(memory, this.day) +
          " of the programme: the day-without-spinning question",
      );
      this.stage = STAGE_SPIN;
      this.host.showCard(SPIN_QUESTION);
      return;
    }
    if (opens === OPENS_WEEK) {
      this.host.log(
        "day " +
          this.day +
          " is day " +
          programmeDay(memory, this.day) +
          " of the programme: a week of sessions",
      );
      this.stage = STAGE_WEEK;
      this.host.showCard(WEEK_CARD);
      return;
    }
    this.stage = STAGE_SAFETY_1;
    this.host.showCard(SAFETY_1);
  }

  /**
   * "You can stop the sessions", with the follow-up visit's date: one month
   * after the day of the first session. The card is given today's date too,
   * because it is shown at every start while the programme stays ended, and
   * what it says about the date depends on whether the date has passed.
   */
  private showEnd(): void {
    const followUp = followUpDay(this.store.current);
    this.stage = STAGE_ENDED;
    this.host.showCard(
      sessionsEndCard(followUp < 0 ? null : dateOfDay(followUp), dateOfDay(this.day)),
    );
  }

  // ------------------------------------------------------------ the answers

  /**
   * A press is acted on a few frames later, not inside the handler. Acting at
   * once destroys the button that is still being pressed, and the interaction
   * kit is then left holding a scene object that has gone.
   */
  pressed(p: FlowPress): void {
    // A "Yes" that is waiting to be acted on is not replaced. A press waits a
    // few frames, and until now a second press in those frames took its place:
    // "Yes, one of these" followed at once by "None of these" went on to the
    // ring. The Yes stands, and it is acted on when it was going to be: the
    // press that came after it does not start the wait again.
    if (this.pending !== null && isSafetyYes(this.pending)) {
      this.host.log(
        "a press on " + p.cardId + " came while a Yes on " + this.pending.cardId + " was waiting, and was ignored",
      );
      return;
    }
    this.pending = p;
    this.pendingFrames = PRESS_DELAY_FRAMES;
  }

  /**
   * One frame of the Lens. True while a press is waiting or has just been
   * acted on, which is a frame the flow does nothing else in.
   */
  frame(): boolean {
    if (this.pending === null) {
      return false;
    }
    this.pendingFrames -= 1;
    if (this.pendingFrames <= 0) {
      const p = this.pending;
      this.pending = null;
      this.act(p);
    }
    return true;
  }

  private act(p: FlowPress): void {
    // A press belongs to the card it was made on. The two safety screens carry
    // the same two answers in the same two places, so a second pinch inside the
    // few frames a press waits would otherwise answer the next screen as well
    // as this one, and two quick pinches would reach a ring with the second
    // screen unread.
    if (!this.host.isUp(p.cardKey)) {
      this.host.log("a press from " + p.cardKey + " arrived after that card went");
      return;
    }

    // A setup row only changes a choice: redraw that card and wait for Start.
    if (p.answer === ANSWER_SETUP_CHANGED) {
      this.host.showSetup(p.setup.ear, p.setup.sessionsADay);
      return;
    }
    // The day of the answer is the day it is acted on, whenever its card went
    // up. Read at beginSession only, a "Yes" pressed after midnight was stored
    // for the day before and a session could run on the day of the "Yes".
    this.day = this.host.today();
    this.host.log(this.stage + ": " + p.cardId + " -> " + p.answer);

    // Stop beside the ring ends the session wherever it had got to.
    if (p.cardId === STOP_CONTROL_ID) {
      this.host.stopSession();
      return;
    }
    if (this.stage === STAGE_SETUP && p.answer === ANSWER_START) {
      // Start means something only once both rows are chosen. That is what
      // lifts a lying-flat stop or an ended programme, and nothing else does.
      if (!this.store.setup(p.setup.ear, p.setup.sessionsADay)) {
        this.host.log("Start ignored: the ear and the sessions a day are not both chosen");
        return;
      }
      this.beginSession();
      return;
    }
    if (this.stage === STAGE_SPIN) {
      // Either answer is written before anything is done with it, so the
      // question is asked once a day whatever happens to the Lens next, and
      // an ended programme cannot be lost by closing its card.
      if (p.answer === ANSWER_CLEAR) {
        this.store.endProgramme(this.day);
        this.showEnd();
      } else if (p.answer === ANSWER_SPINNING) {
        this.store.markSpinAsked(this.day);
        this.beginSession();
      }
      return;
    }
    if (this.stage === STAGE_WEEK) {
      // A prompt, not a stop: its one button goes on to the safety screens.
      if (p.answer === ANSWER_OK) {
        this.store.markWeekShown(this.day);
        this.beginSession();
      }
      return;
    }
    if (this.stage === STAGE_ENDED) {
      // Close closes the card, and the next start shows it again. Doing the
      // setup again is what starts the programme again, and the way to it is
      // the card's second button, never Close.
      if (p.answer === ANSWER_CLOSE) {
        this.toRest();
      } else if (p.answer === ANSWER_SETUP_AGAIN) {
        this.showSetupAgain();
      }
      return;
    }
    if (this.stage === STAGE_SAFETY_1) {
      if (p.answer === ANSWER_YES) {
        this.stopForToday(STOP_EMERGENCY);
      } else if (p.answer === ANSWER_NONE) {
        this.stage = STAGE_SAFETY_2;
        this.host.showCard(SAFETY_2);
      }
      return;
    }
    if (this.stage === STAGE_SAFETY_2) {
      if (p.answer === ANSWER_YES) {
        this.stopForToday(STOP_CLINICIAN);
      } else if (p.answer === ANSWER_NONE) {
        this.afterSafety();
      }
      return;
    }
    if (this.stage === STAGE_FLAT) {
      // A Yes shows its card and is written down in the same breath, so it
      // cannot be lost by closing the card (clinical-spec.md 2.3: "stop the
      // Epley program and contact the clinician"). The card comes first: it
      // must be up whether or not the store takes the write.
      if (p.answer === ANSWER_YES) {
        this.showStop(STOP_FLAT);
        this.store.stopUntilSetupDone(STOP_FLAT.id, this.day);
      } else if (p.answer === ANSWER_NONE) {
        this.store.markFlatAsked(this.day);
        this.toCalibration();
      }
      return;
    }
    if (this.stage === STAGE_STOPPED_SAFETY) {
      // Close on a stop card. The session does not come back: the stop is
      // written down, and the next start shows the same card again. Only the
      // lying-flat stop has a way on, its second button, because doing the
      // setup again is what lifts that stop and no other.
      if (p.answer === ANSWER_CLOSE) {
        this.toRest();
      } else if (p.answer === ANSWER_SETUP_AGAIN && this.store.current.stopUntilSetup) {
        this.showSetupAgain();
      }
      return;
    }
    if (this.stage === STAGE_RECORD) {
      if (p.answer === ANSWER_SKIP) {
        this.skipAhead();
      } else if (p.answer === ANSWER_DONE) {
        this.toRest();
      }
      return;
    }
    if (this.stage === STAGE_STOPPED && p.answer === ANSWER_BACK) {
      this.beginSession();
    }
  }

  /** Both safety screens answered: the once-a-day question, then calibration. */
  private afterSafety(): void {
    if (flatQuestionDue(this.store.current, this.day)) {
      this.stage = STAGE_FLAT;
      this.host.showCard(FLAT_QUESTION);
      return;
    }
    this.toCalibration();
  }

  /**
   * The last step before the ring. Whatever was answered on the way here, a
   * stop that is standing now is shown instead: a stop recorded at any moment
   * before the ring wins.
   */
  private toCalibration(): void {
    if (opensOn(this.store.current, this.day) === OPENS_STOP) {
      this.beginSession();
      return;
    }
    this.stage = STAGE_CALIBRATE;
    this.host.calibrate();
  }

  /**
   * A "Yes" on a safety screen: the card, then the stop written down. In that
   * order, so the card is up whether or not the write succeeds. The stop is in
   * the memory either way (Memory.ts, Store.change), so it holds for the rest
   * of the run and the next start shows the card again.
   */
  private stopForToday(card: CardText): void {
    this.showStop(card);
    this.store.stopForDay(card.id, this.day);
  }

  private showStop(card: CardText): void {
    this.stage = STAGE_STOPPED_SAFETY;
    this.host.showCard(card);
  }

  /**
   * "Skip ahead", which stands in for the clock inside Lens Studio. Past the
   * last session of the day it skips to tomorrow's first, so the day moves on
   * with it and the lying-flat question is asked again.
   */
  private skipAhead(): void {
    const memory = this.store.current;
    const done = sessionsToday(memory, this.day).length;
    if (!moreToday(memory.sessionsADay, done)) {
      this.host.skipToTomorrow();
    }
    this.beginSession();
  }

  // ------------------------------------------------------------ the session's ends

  /** The bed frame is set and the five holds have begun. */
  running(): void {
    this.stage = STAGE_RUN;
  }

  /**
   * After step 5: the session is written down, and the record card is next. It
   * is written for the day it finished on, so a session that ran past midnight
   * leaves the new day's lying-flat question still to be asked.
   */
  sessionDone(record: SessionRecord): void {
    this.day = this.host.today();
    this.store.add(this.day, record);
    this.stage = STAGE_RECORD;
  }

  /** Stop was pressed beside the ring: "Stopped.", and nothing recorded. */
  stopped(): void {
    this.stage = STAGE_STOPPED;
    this.host.showCard(STOPPED);
  }

  /** Nothing up and nothing begun, for a scenario that starts from the setup. */
  toIdle(): void {
    this.stage = STAGE_IDLE;
  }
}
