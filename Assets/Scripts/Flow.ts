// The whole of a session, in the order devpost/design-brief.md puts it:
//
//   the clinician setup, once (ear, sessions a day)
//   → the two safety screens, before every session
//   → the lying-flat question, before the day's first session
//   → calibration: "Look straight along the bed." and the bed frame
//   → the five holds, which Session.ts draws
//   → the record card, and "Skip ahead" into the next session
//
// A "Yes" on any safety screen stops the session with its own message and no
// ring appears. Stop beside the ring ends the session and shows "Stopped."
//
// What the flow decides is kept here and the drawing is kept in Cards.ts and
// Session.ts, so a reading of the order is a reading of this file.

import { Cards, CardPress } from "./Cards";
import { Session } from "./Session";
import { Sound } from "./Sound";
import { BedFrame, HeadPose } from "./HeadPose";
import { buildQuad } from "./Draw";
import { nextSessionGuide } from "./Logic/HoldRule";
import {
  ANSWER_BACK,
  ANSWER_CLOSE,
  ANSWER_DONE,
  ANSWER_NONE,
  ANSWER_SKIP,
  ANSWER_START,
  ANSWER_YES,
  CALIBRATE_LINE,
  CardText,
  FLAT_QUESTION,
  HELD_SUBTITLE,
  RECORD_KEY,
  SAFETY_1,
  SAFETY_2,
  SETUP,
  STOPPED,
  STOP_CLINICIAN,
  STOP_EMERGENCY,
  STOP_FLAT,
  STOP_LABEL,
  driftRow,
  nextSessionRow,
  recordCard,
  sessionRow,
} from "./Logic/Words";
import {
  Store,
  flatQuestionDue,
  lastSession,
  nextSessionTime,
  recordDays,
  sessionIndex,
  sessionsToday,
} from "./Logic/Memory";
import { heldCount } from "./Logic/RecordRing";

const STAGE_IDLE = "idle";
const STAGE_SETUP = "setup";
const STAGE_SAFETY_1 = "safety-1";
const STAGE_SAFETY_2 = "safety-2";
const STAGE_FLAT = "flat";
const STAGE_STOPPED_SAFETY = "stopped-safety";
const STAGE_CALIBRATE = "calibrate";
const STAGE_RUN = "run";
const STAGE_RECORD = "record";
const STAGE_STOPPED = "stopped";

/** The head has to be this still for this long before the bed frame is set. */
const CALIBRATE_WINDOW_S = 1;
const CALIBRATE_STILL_DEG = 5;

/**
 * Frames between a button being pressed and the flow acting on it. The
 * interaction kit finishes a press over the next few frames, and taking the
 * button's scene object away inside the handler leaves it holding nothing.
 */
const PRESS_DELAY_FRAMES = 4;

@component
export class Flow extends BaseScriptComponent {
  @input cameraObject!: SceneObject;
  @input font!: Font;

  @input
  @hint("Solid light with no base texture: the stop frame, the list marks, the record")
  fillMat!: Material;

  @input
  @hint("The grain texture, Stone: the mark on a list item")
  grainMat!: Material;

  @input
  @allowUndefined
  @hint("One soft dry tick per grain, from the ring's place")
  tickTrack!: AudioTrackAsset;

  @input
  @allowUndefined
  @hint("One low chime when a hold is done")
  chimeTrack!: AudioTrackAsset;

  @input
  @hint("The preview build: the record card carries Skip ahead, which stands in for the clock")
  previewBuild: boolean = true;

  @input
  @hint("Run the flow as soon as the Lens does. Off leaves the Lens to a LEAF scenario")
  autoStart: boolean = true;

  private session!: Session;
  private cards!: Cards;
  private stopCards!: Cards;
  private sound!: Sound;
  private store!: Store;

  private stage = STAGE_IDLE;
  private day = 0;
  /** Which stop card a Close returns from. */
  private calibratePose: HeadPose | null = null;
  private calibrateFrom = 0;
  private stopControlUp = false;

  /** A press waiting for the interaction kit to finish with its button. */
  private pending: CardPress | null = null;
  private pendingFrames = 0;

  /** Set by a scenario: the planted path the next session replays. */
  private replayKeyframes: readonly (readonly number[])[] | null = null;
  private replaySpeed = 1;
  private replayEndS = -1;
  private replayHeadAware = true;

  // ------------------------------------------------------------ lifecycle

  onAwake(): void {
    const found = this.sceneObject.getComponent(Session.getTypeName());
    if (!found) {
      print("[otohome-flow] no Session component on " + this.sceneObject.name);
      return;
    }
    this.session = found as Session;

    const quad = buildQuad();
    this.cards = new Cards(
      this.cameraObject,
      this.font,
      this.fillMat,
      this.grainMat,
      quad,
      (p) => this.pressed(p),
    );
    // The Stop control gets its own Cards: it is up at the same time as nothing
    // else, and showing a card must not take it down or move it.
    this.stopCards = new Cards(
      this.cameraObject,
      this.font,
      this.fillMat,
      this.grainMat,
      quad,
      (p) => this.pressed(p),
    );
    this.sound = new Sound(
      this.cameraObject,
      this.tickTrack ? this.tickTrack : null,
      this.chimeTrack ? this.chimeTrack : null,
    );
    this.session.attach(this.sound, this.stopCards, () => this.afterStop());

    const system = global.persistentStorageSystem;
    this.store = new Store(system && system.store ? system.store : null);
    this.day = today();

    print(
      "[otohome-flow] ready memory=" +
        (this.store.persists ? "persistent" : "this run only") +
        " setup=" +
        (this.store.current.setupDone ? "done" : "not yet") +
        " ear=" +
        this.store.current.ear +
        " sessions_a_day=" +
        this.store.current.sessionsADay +
        " day=" +
        this.day +
        " sessions_today=" +
        sessionsToday(this.store.current, this.day).length +
        " sound=" +
        (this.sound.hasTick ? "tick" : "no tick") +
        "/" +
        (this.sound.hasChime ? "chime" : "no chime") +
        " speech=none",
    );

    this.createEvent("OnStartEvent").bind(() => {
      if (this.autoStart) {
        this.begin();
      }
    });
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  /** The first thing a person sees: the setup once, then the safety screens. */
  begin(): void {
    if (!this.store.current.setupDone) {
      this.go(STAGE_SETUP);
      this.cards.showSetup(SETUP, this.store.current.ear, this.store.current.sessionsADay);
      return;
    }
    this.beginSession();
  }

  /** Every session opens on the safety screens, three times a day. */
  beginSession(): void {
    this.go(STAGE_SAFETY_1);
    this.session.showLine("");
    this.cards.show(SAFETY_1);
  }

  // ------------------------------------------------------------ the answers

  /**
   * A press is acted on a few frames later, not inside the handler. Acting at
   * once destroys the button that is still being pressed, and the interaction
   * kit is then left holding a scene object that has gone.
   */
  private pressed(p: CardPress): void {
    this.pending = p;
    this.pendingFrames = PRESS_DELAY_FRAMES;
  }

  private act(p: CardPress): void {
    // A setup row only changes a choice: redraw that card and wait for Start.
    if (p.answer === "setup-changed") {
      this.cards.showSetup(SETUP, p.setup.ear, p.setup.sessionsADay);
      return;
    }
    print("[otohome-flow] " + this.stage + ": " + p.cardId + " -> " + p.answer);

    // Stop beside the ring ends the session wherever it had got to.
    if (p.cardId === "stop-control") {
      this.session.stopPressed();
      return;
    }
    if (this.stage === STAGE_SETUP && p.answer === ANSWER_START) {
      this.store.setup(p.setup.ear, p.setup.sessionsADay);
      this.beginSession();
      return;
    }
    if (this.stage === STAGE_SAFETY_1) {
      if (p.answer === ANSWER_YES) {
        this.stopHere(STOP_EMERGENCY);
      } else if (p.answer === ANSWER_NONE) {
        this.go(STAGE_SAFETY_2);
        this.cards.show(SAFETY_2);
      }
      return;
    }
    if (this.stage === STAGE_SAFETY_2) {
      if (p.answer === ANSWER_YES) {
        this.stopHere(STOP_CLINICIAN);
      } else if (p.answer === ANSWER_NONE) {
        this.afterSafety();
      }
      return;
    }
    if (this.stage === STAGE_FLAT) {
      this.store.markFlatAsked(this.day);
      if (p.answer === ANSWER_YES) {
        this.stopHere(STOP_FLAT);
      } else {
        this.startCalibration();
      }
      return;
    }
    if (this.stage === STAGE_STOPPED_SAFETY && p.answer === ANSWER_CLOSE) {
      // The session did not run. The next thing the Lens offers is the check it
      // always opens with, so a person who answered by mistake can answer again.
      this.beginSession();
      return;
    }
    if (this.stage === STAGE_RECORD) {
      if (p.answer === ANSWER_SKIP) {
        this.beginSession();
      } else if (p.answer === ANSWER_DONE) {
        this.go(STAGE_IDLE);
        this.cards.hide();
        this.session.showLine("");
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
      this.go(STAGE_FLAT);
      this.cards.show(FLAT_QUESTION);
      return;
    }
    this.startCalibration();
  }

  private stopHere(card: CardText): void {
    this.go(STAGE_STOPPED_SAFETY);
    this.cards.show(card);
  }

  // ------------------------------------------------------------ calibration

  /**
   * The person sits looking straight along the bed, and that moment sets the bed
   * frame: +y from the gravity-aligned up of device tracking, +z from the face
   * direction flattened to horizontal (clinical-spec.md 4.1). One line, and the
   * frame is set once the head has been still for a second.
   */
  private startCalibration(): void {
    this.go(STAGE_CALIBRATE);
    this.cards.hide();
    this.session.showLine(CALIBRATE_LINE);
    this.calibratePose = this.session.beginCalibration();
    this.calibrateFrom = getTime();
  }

  private onUpdate(): void {
    if (this.pending !== null) {
      this.pendingFrames -= 1;
      if (this.pendingFrames <= 0) {
        const p = this.pending;
        this.pending = null;
        this.act(p);
      }
      return;
    }
    if (this.stage === STAGE_CALIBRATE && this.calibratePose !== null) {
      this.calibratePose.sample();
      if (this.calibratePose.stillFor(CALIBRATE_WINDOW_S, CALIBRATE_STILL_DEG)) {
        const frame = this.calibratePose.measureBedFrame();
        this.calibratePose = null;
        this.startHolds(frame);
      }
      return;
    }
    if (this.stage === STAGE_RUN) {
      // The Stop control needs the ring's place, which the first drawn frame
      // sets, so it goes up on the frame after the session starts.
      if (!this.stopControlUp && this.session.isRunning()) {
        this.stopControlUp = true;
        this.session.showStopControl(STOP_LABEL);
      }
      if (!this.session.isRunning() && this.session.isComplete()) {
        this.showRecord();
      }
    }
  }

  private startHolds(frame: BedFrame): void {
    const memory = this.store.current;
    // Hold rule 8: the step that drifted most last session gets the extra guide.
    const previous = lastSession(memory);
    const guide =
      previous === null || previous.driftPosition === 0
        ? null
        : { step: previous.driftPosition, drift_deg: Math.round(previous.driftDeg) };
    this.go(STAGE_RUN);
    this.stopControlUp = false;
    print(
      "[otohome-flow] calibrated after " +
        (getTime() - this.calibrateFrom).toFixed(2) +
        " s still, bed forward=(" +
        frame.forward.x.toFixed(3) +
        ", " +
        frame.forward.y.toFixed(3) +
        ", " +
        frame.forward.z.toFixed(3) +
        ")",
    );
    if (this.replayKeyframes !== null) {
      const keyframes = this.replayKeyframes;
      this.replayKeyframes = null;
      this.session.startReplaySession(
        keyframes,
        0,
        memory.ear,
        1,
        this.replayHeadAware,
        this.replaySpeed,
        this.replayEndS,
        guide,
      );
      return;
    }
    this.session.startSession(memory.ear, 1, true, frame, guide);
  }

  // ------------------------------------------------------------ the record

  /** After step 5's "Sit up slowly." and its 30 seconds. */
  private showRecord(): void {
    const record = this.session.sessionRecord();
    this.store.add(this.day, record);
    const memory = this.store.current;
    const done = sessionsToday(memory, this.day).length;
    const nextTime = nextSessionTime(memory.sessionsADay, done);
    const rows = [
      sessionRow(done, memory.sessionsADay),
      driftRow(record.driftPosition, record.driftDeg),
      nextSessionRow(nextTime),
    ];
    this.go(STAGE_RECORD);
    this.session.showLine("");
    this.cards.showRecord(
      recordCard(nextTime, this.previewBuild),
      recordDays(memory),
      memory.ear,
      heldCount(record),
      4,
      HELD_SUBTITLE,
      RECORD_KEY,
      rows,
    );
    print(
      "[otohome-flow] record: " +
        heldCount(record) +
        " of 4 held, drift " +
        (record.driftPosition === 0
          ? "none"
          : "position " + record.driftPosition + " at " + Math.round(record.driftDeg) + " deg") +
        ", session " +
        done +
        " of " +
        memory.sessionsADay +
        ", next " +
        nextTime +
        ", guide next session=" +
        guideLine(this.session),
    );
  }

  private afterStop(): void {
    this.go(STAGE_STOPPED);
    this.session.showLine("");
    this.cards.show(STOPPED);
  }

  private go(stage: string): void {
    this.stage = stage;
  }

  // ------------------------------------------------------------ for the tests

  get stageNow(): string {
    return this.stage;
  }

  get cardsNow(): Cards {
    return this.cards;
  }

  get stopCardsNow(): Cards {
    return this.stopCards;
  }

  get storeNow(): Store {
    return this.store;
  }

  get sessionNow(): Session {
    return this.session;
  }

  /** The day the flow counts as today, so a scenario can move it. */
  setDay(day: number): void {
    this.day = day;
  }

  /**
   * A known starting point for a scenario: the memory forgotten, the clinician
   * setup already done with these settings, and the first session's safety
   * screens up. The flow then runs exactly as it does for a person.
   */
  restartForScenario(ear: string, sessionsADay: number, day: number): void {
    this.session.stop();
    this.cards.hide();
    this.stopCards.hide();
    this.store.reset();
    this.store.setup(ear, sessionsADay);
    this.day = day;
    this.beginSession();
  }

  /**
   * Replay a planted path as the session the flow starts after calibration,
   * instead of reading the camera. The safety screens, the lying-flat question
   * and the calibration are the real ones; only the head is planted.
   */
  useReplayForNextSession(
    keyframes: readonly (readonly number[])[],
    speed: number,
    endS: number,
    headAware: boolean,
  ): void {
    this.replayKeyframes = keyframes;
    this.replaySpeed = speed;
    this.replayEndS = endS;
    this.replayHeadAware = headAware;
  }
}

/** What hold rule 8 would guide next session, read off the session's own log. */
function guideLine(session: Session): string {
  const guide = nextSessionGuide(session.getLogs());
  return guide === null ? "none" : "step " + guide.step + " at " + guide.drift_deg + " deg";
}

/** Days since the epoch, so a record is kept per day on a device. */
function today(): number {
  return Math.floor(Date.now() / 86400000);
}
